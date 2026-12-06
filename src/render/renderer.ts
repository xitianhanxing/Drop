import type { Board } from '../core/level';
import { tileAt } from '../core/level';
import type { SessionView } from '../app/session';
import type { Theme } from '../data/themes';
import { TW, blockShadow, drawBlock, drawBox, fitCamera, project, shade } from './iso';
import type { Camera } from './iso';
import {
  WATER_Z,
  coastEdges,
  drawFoam,
  drawHoleWater,
  drawIslandShadow,
  drawRipples,
  drawSplash,
  interiorHoles,
  openSeaMask,
  paintSeaBase,
  paintWaves,
} from './water';
import type { CoastEdge } from './water';

/** 地格厚度，纯视觉，不影响规则 */
const THICK = 0.36;
/** 浸水色：覆盖在墙面水下段上的半透明深色 */
const WET_COLOR = 'rgba(3,26,38,0.62)';
/** 下坠总深度（世界单位），远大于水面到地板的落差，足以沉下去 */
const FALL_DZ = 2.4;
/** 波纹层的时间量化频率。水波本来就慢，12fps 与逐帧画肉眼无差，成本降 80% */
const WAVES_FPS = 12;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 一张与主画布同尺寸（含 dpr）的离屏层 */
interface Layer {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

/**
 * 离屏画布工厂。浏览器默认用 document.createElement；
 * 无 DOM 的环境（微信小游戏）注入 wx.createCanvas 即可，渲染器本身不碰全局。
 */
export type CanvasFactory = () => HTMLCanvasElement;

/**
 * Canvas 渲染器。
 *
 * 性能模型：主画布每帧只做 blit 与少量动态绘制；
 * 三个最贵的部分全部烘焙到离屏层——
 *  - 静态海面（渐变 + 压暗）：尺寸 / 主题变化才重烘；
 *  - 波纹层：时间按 12fps 量化重烘（此前每帧上万次 Math.sin）；
 *  - 地格层：关卡 / 机关状态 / 尺寸变化才重烘（此前每帧几百次 fill + 每帧排序）。
 * 目标格的发光从逐帧 shadowBlur 换成预渲染光晕贴图（Canvas2D 阴影在移动端极贵）。
 */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  /** 不带起伏的相机，海面用它，保证水是静的 */
  private baseCam: Camera = { ox: 0, oy: 0, scale: 1 };
  /** 关卡（板子与方块）用的相机，每帧叠加浮沉偏移 */
  private cam: Camera = { ox: 0, oy: 0, scale: 1 };
  private board: Board | null = null;
  private theme: Theme | null = null;
  private w = 1;
  private h = 1;
  /** HUD 占用的上下留白；棋盘在剩余可用区里居中，避免被顶栏 / 底栏遮挡 */
  private insets: { top: number; bottom: number } = { top: 0, bottom: 0 };
  /** 关卡代际：换关即失效地格层，避免"同尺寸不同关卡"复用脏缓存 */
  private bakeSeq = 0;

  private coastKey = '';
  private coast: CoastEdge[] = [];
  private holes: Array<[number, number]> = [];
  /** 与外海连通的水格（key = "x,y"），用于判断墙面是否浸水 */
  private openSea = new Set<string>();
  private goalCells: Array<[number, number]> = [];

  private seaLayer: Layer | null = null;
  private seaKey = '';
  private wavesLayer: Layer | null = null;
  private wavesKey = '';
  private tileLayer: Layer | null = null;
  private tileKey = '';
  private glowLayer: Layer | null = null;
  private glowKey = '';

  constructor(
    private canvas: HTMLCanvasElement,
    private createCanvas: CanvasFactory = () => document.createElement('canvas'),
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器不支持 Canvas 2D');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.board) {
      this.baseCam = fitCamera(this.board.cols, this.board.rows, this.w, this.h, 56, this.insets);
      this.cam = this.baseCam;
    }
    // 尺寸变化后所有层都要重烘；key 里带 w/h/dpr，无需显式清空
  }

  /** 设置 HUD 占用的上下留白，棋盘会重新居中避让；web 版不调用则行为不变 */
  setInsets(top: number, bottom: number): void {
    this.insets = { top: Math.max(0, top), bottom: Math.max(0, bottom) };
    if (this.board) {
      this.baseCam = fitCamera(this.board.cols, this.board.rows, this.w, this.h, 56, this.insets);
      this.cam = this.baseCam;
    }
  }

  setLevel(board: Board, theme: Theme): void {
    this.board = board;
    this.theme = theme;
    this.bakeSeq++;
    this.baseCam = fitCamera(board.cols, board.rows, this.w, this.h, 56, this.insets);
    this.cam = this.baseCam;
    this.coastKey = '';
    this.goalCells = [];
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  /** 海岸线、内部洞、外海水格只在盘面或机关状态变化时重算，避免每帧分配 */
  private coastOf(bridgesOn: boolean): CoastEdge[] {
    if (!this.board) return [];
    const key = `${this.bakeSeq}:${bridgesOn ? 1 : 0}`;
    if (key !== this.coastKey) {
      this.coast = coastEdges(this.board, bridgesOn);
      this.holes = interiorHoles(this.board, bridgesOn);
      this.openSea = openSeaMask(this.board, bridgesOn);
      this.goalCells = [];
      for (let y = 0; y < this.board.rows; y++) {
        for (let x = 0; x < this.board.cols; x++) {
          if (tileAt(this.board, x, y) === 'goal') this.goalCells.push([x, y]);
        }
      }
      this.coastKey = key;
    }
    return this.coast;
  }

  /** (x,y) 是否为与外海连通的水格（出界也算外海） */
  private isOpenSea(x: number, y: number): boolean {
    const b = this.board!;
    return x < 0 || y < 0 || x >= b.cols || y >= b.rows || this.openSea.has(`${x},${y}`);
  }

  /* ---------- 离屏层管理 ---------- */

  private makeLayer(): Layer {
    const cv = this.createCanvas();
    cv.width = Math.round(this.w * this.dpr);
    cv.height = Math.round(this.h * this.dpr);
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return { cv, ctx };
  }

  private blit(layer: Layer, yOffset = 0): void {
    this.ctx.drawImage(layer.cv, 0, yOffset, this.w, this.h);
  }

  private seaOf(theme: Theme): Layer {
    const key = `${this.w}x${this.h}@${this.dpr}:${theme.id}`;
    if (!this.seaLayer || key !== this.seaKey) {
      this.seaLayer = this.makeLayer();
      paintSeaBase(this.seaLayer.ctx, this.w, this.h, theme.sea);
      this.seaKey = key;
    }
    return this.seaLayer;
  }

  private wavesOf(theme: Theme, time: number): Layer {
    const bucket = Math.floor(time * WAVES_FPS);
    const key = `${this.w}x${this.h}@${this.dpr}:${theme.id}:${bucket}`;
    if (!this.wavesLayer || key !== this.wavesKey) {
      if (!this.wavesLayer) this.wavesLayer = this.makeLayer();
      const { ctx } = this.wavesLayer;
      ctx.clearRect(0, 0, this.w, this.h);
      paintWaves(ctx, this.baseCam, this.w, this.h, bucket / WAVES_FPS, theme.sea);
      this.wavesKey = key;
    }
    return this.wavesLayer;
  }

  private glowOf(theme: Theme): Layer {
    if (!this.glowLayer || this.glowKey !== theme.id) {
      if (!this.glowLayer) this.glowLayer = this.makeLayer();
      const { ctx } = this.glowLayer;
      ctx.clearRect(0, 0, this.w, this.h);
      // 只在层中央放一小块光晕贴图，blit 时按格子尺寸取局部
      const S = 128;
      const g = ctx.createRadialGradient(this.w / 2, this.h / 2, 2, this.w / 2, this.h / 2, S / 2);
      g.addColorStop(0, hexAlpha(theme.goalRing, 0.9));
      g.addColorStop(0.55, hexAlpha(theme.goalRing, 0.35));
      g.addColorStop(1, hexAlpha(theme.goalRing, 0));
      ctx.fillStyle = g;
      ctx.fillRect(this.w / 2 - S / 2, this.h / 2 - S / 2, S, S);
      this.glowKey = theme.id;
    }
    return this.glowLayer;
  }

  private tileLayerOf(bridgesOn: boolean): Layer {
    const theme = this.theme!;
    const key = `${this.bakeSeq}:${bridgesOn ? 1 : 0}:${this.w}x${this.h}@${this.dpr}:${theme.id}`;
    if (!this.tileLayer || key !== this.tileKey) {
      if (!this.tileLayer) this.tileLayer = this.makeLayer();
      const { ctx } = this.tileLayer;
      ctx.clearRect(0, 0, this.w, this.h);
      this.bakeTiles(ctx, bridgesOn);
      this.tileKey = key;
    }
    return this.tileLayer;
  }

  /* ---------- 地格层烘焙 ---------- */

  /** 画家序一次性烘焙全部地格。桥的虚线预览是动态层，不进这里 */
  private bakeTiles(ctx: CanvasRenderingContext2D, bridgesOn: boolean): void {
    const board = this.board!;
    const theme = this.theme!;
    const cam = this.baseCam;

    const order: Array<[number, number]> = [];
    for (let y = 0; y < board.rows; y++) {
      for (let x = 0; x < board.cols; x++) order.push([x, y]);
    }
    order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));

    for (const [x, y] of order) {
      const kind = tileAt(board, x, y);
      if (kind === 'void') continue;
      if (kind === 'bridge' && !bridgesOn) continue; // 虚线预览留给动态绘制

      const checker = (x + y) % 2 === 0;
      let base = checker ? theme.tile : theme.tileAlt;
      if (kind === 'fragile') base = theme.fragile;
      if (kind === 'bridge') base = theme.bridge;

      // 面向 +x / +y 一侧的邻格是外海水时，该侧面下半段浸在水里
      const wetX = this.isOpenSea(x + 1, y);
      const wetY = this.isOpenSea(x, y + 1);
      drawBox(ctx, cam, [x, y, -THICK], [1, 1, THICK], base, {
        outline: 'rgba(0,0,0,0.13)',
        wet: wetX || wetY ? { x: wetX, y: wetY, z: WATER_Z, color: WET_COLOR } : undefined,
      });

      if (kind === 'fragile') this.bakeCracks(ctx, cam, x, y);
      if (kind === 'switch') {
        drawBox(ctx, cam, [x + 0.2, y + 0.2, 0], [0.6, 0.6, bridgesOn ? 0.04 : 0.1],
          bridgesOn ? shade(theme.switchColor, 0.55) : theme.switchColor,
          { outline: 'rgba(0,0,0,0.25)' });
      }
      if (kind === 'goal') this.bakeGoal(ctx, cam, x, y, theme);
    }
  }

  private bakeCracks(ctx: CanvasRenderingContext2D, cam: Camera, x: number, y: number): void {
    const p = topPoints(x, y, cam);
    ctx.save();
    ctx.strokeStyle = 'rgba(60,20,0,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p[0][0] + (p[2][0] - p[0][0]) * 0.3, p[0][1] + (p[2][1] - p[0][1]) * 0.5);
    ctx.lineTo(p[1][0] + (p[3][0] - p[1][0]) * 0.35, p[1][1] + (p[3][1] - p[1][1]) * 0.35);
    ctx.lineTo(p[1][0] + (p[3][0] - p[1][0]) * 0.75, p[1][1] + (p[3][1] - p[1][1]) * 0.7);
    ctx.stroke();
    ctx.restore();
  }

  /** 目标坑与静止的光环。脉动光晕每帧单独 blit（见 drawGlow） */
  private bakeGoal(ctx: CanvasRenderingContext2D, cam: Camera, x: number, y: number, theme: Theme): void {
    ctx.save();
    for (const inset of [0, 0.14]) {
      ctx.beginPath();
      topPoints(x, y, cam, inset).forEach(([px, py], i) =>
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py),
      );
      ctx.closePath();
      ctx.fillStyle = theme.goalHole;
      ctx.fill();
    }
    ctx.strokeStyle = theme.goalRing;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  /** 目标格脉动光晕：预渲染贴图 + 透明度动画，替代逐帧 shadowBlur */
  private drawGlow(theme: Theme, time: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    const glow = this.glowOf(theme);
    const s = TW * this.baseCam.scale * 2.4;
    this.ctx.globalAlpha = 0.3 + 0.4 * pulse;
    for (const [x, y] of this.goalCells) {
      const [cx, cy] = project(x + 0.5, y + 0.5, 0, this.cam);
      this.ctx.drawImage(glow.cv, this.w / 2 - 64, this.h / 2 - 64, 128, 128, cx - s / 2, cy - s / 2, s, s);
    }
    this.ctx.globalAlpha = 1;
  }

  /* ---------- 每帧绘制 ---------- */

  draw(v: SessionView, time: number): void {
    const { board, theme, ctx } = this;
    if (!board || !theme) return;

    const base = this.baseCam;
    // 岛随浪起伏，水不动。只有两者相对运动，才有"浮在水上"的感觉；
    // 整体一起上下动的话看起来只是镜头在抖。
    const bob = (Math.sin(time * 1.1) * 2.0 + Math.sin(time * 0.63 + 1.4) * 1.1) * base.scale;
    this.cam = { ox: base.ox, oy: base.oy + bob, scale: base.scale };

    // 海：静态底 + 量化波纹，两次 drawImage 搞定
    this.blit(this.seaOf(theme));
    this.blit(this.wavesOf(theme, time));

    const midX = board.cols / 2;
    const midY = board.rows / 2;

    // 岛压在水面上的影子：浮得越高，影子越大越淡
    const [shx, shy] = project(midX + 0.3, midY + 0.3, WATER_Z, base);
    const radius = ((board.cols + board.rows) / 2) * (TW / 2) * base.scale * 0.86;
    const lift = bob / Math.max(base.scale, 0.001);
    drawIslandShadow(ctx, [shx, shy], radius, 0.36 - lift * 0.022);
    drawRipples(ctx, base, midX, midY, time, theme.sea.crest);

    // 地格层：烘焙一次，整层随浮沉平移
    this.blit(this.tileLayerOf(v.bridgesOn), bob);
    this.drawGlow(theme, time);

    // 水线浪花是"浮着"的关键之一；内部挖洞补真水体；
    // 浸水着色已在烘焙的 drawBox 里按墙面几何分段完成
    const coast = this.coastOf(v.bridgesOn);
    drawFoam(ctx, this.cam, coast, time, theme.sea.foam);
    drawHoleWater(ctx, this.cam, this.holes, theme.sea.deep);
    // 机关桥的虚线预览画在水体之后，否则会被洞里的水淹没
    if (!v.bridgesOn) this.drawGhostBridges();

    // 水花属于水面，画在方块之前，方块才能挡住它而不是被它盖住
    if (v.splash) {
      drawSplash(ctx, this.cam, v.splash.x, v.splash.y, v.splash.p, theme.sea.foam);
    }

    const fall = v.fall;
    const shown = v.anim ? v.anim.from : fall ? fall.from : v.block;
    // 悬空之后就不该再有落在地板上的影子了；翻滚阶段让它随翻转淡出
    const shadowAlpha = fall ? Math.max(0, 1 - fall.roll) : 1;
    if (shadowAlpha > 0.01) {
      const [sx, sy2, sw] = blockShadow(this.cam, shown);
      ctx.save();
      const g = ctx.createRadialGradient(sx, sy2, 1, sx, sy2, sw);
      g.addColorStop(0, 'rgba(0,0,0,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = shadowAlpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sx, sy2, sw, sw * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (fall) {
      const p = fall.drop;
      drawBlock(ctx, this.cam, fall.from, fall.dir, fall.roll, theme.block, {
        // 平方曲线 = 自由落体的加速感，匀速掉下去会像电梯
        dz: -FALL_DZ * p * p,
        // 继续朝同方向翻，掩饰"刚好停在 90°"这一帧
        spin: p * 0.95,
        // 越过水面之后渐隐：海是画在方块下面的，不减透明度会像浮在半空
        alpha: 1 - smoothstep(0.3, 0.85, p),
      });
    } else {
      const from = v.anim ? v.anim.from : v.block;
      drawBlock(ctx, this.cam, from, v.anim ? v.anim.dir : null, v.anim ? v.anim.t : 0, theme.block);
    }

    if (v.won) this.drawWin(time);
  }

  /** 未开启的机关桥虚线。数量少（每关至多几格），直接画比进烘焙层干净 */
  private drawGhostBridges(): void {
    const board = this.board!;
    const theme = this.theme!;
    const { ctx } = this;
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = shade(theme.bridge, 0.85);
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.2;
    for (let y = 0; y < board.rows; y++) {
      for (let x = 0; x < board.cols; x++) {
        if (tileAt(board, x, y) !== 'bridge') continue;
        ctx.beginPath();
        topPoints(x, y, this.cam, 0.08).forEach(([px, py], i) =>
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py),
        );
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawWin(time: number): void {
    const { ctx, theme, board } = this;
    if (!theme || !board) return;
    const t = (time * 1.6) % 1;
    const center = project(board.cols / 2, board.rows / 2, 0, this.cam);
    ctx.save();
    ctx.strokeStyle = theme.goalRing;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(center[0], center[1], 40 + t * 140, 20 + t * 70, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** 格子顶面四角投影（inset 用于内缩的同心形状） */
function topPoints(x: number, y: number, cam: Camera, inset = 0): Array<[number, number]> {
  const a = inset;
  const b = 1 - inset;
  return [
    project(x + a, y + a, 0, cam),
    project(x + b, y + a, 0, cam),
    project(x + b, y + b, 0, cam),
    project(x + a, y + b, 0, cam),
  ];
}

/** '#rrggbb' → 'rgba(r,g,b,a)' */
function hexAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
