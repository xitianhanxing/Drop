/**
 * 海面渲染。
 *
 * 核心技巧：等距投影是仿射变换，所以可以直接用 ctx.transform 把画布坐标系
 * 切成"世界水平面"，之后所有绘制都用世界坐标——画圆就是水面上的圆环，
 * 画正弦线就是顺着透视方向荡漾的波纹，透视自动正确。
 * 如果老老实实在屏幕空间画横线，水看起来会像贴在屏幕上的一张纸。
 */

import type { Board } from '../core/level';
import { tileAt } from '../core/level';
import type { Sea } from '../data/themes';
import { TH, TW, TZ, project } from './iso';
import type { Camera } from './iso';

/** 水面高度（世界坐标 z）。略低于地板顶面，让板子有一圈露出水面 */
export const WATER_Z = -0.12;

/** 一条世界轴在屏幕上的像素长度，用来把"屏幕上几像素"换算成世界单位的线宽 */
const AXIS_UNIT = Math.hypot(TW / 2, TH / 2);

/** 进入世界水平面坐标系。调用前后必须成对使用 ctx.save() / ctx.restore() */
function enterPlane(ctx: CanvasRenderingContext2D, cam: Camera, zw: number): void {
  const sx = (TW / 2) * cam.scale;
  const sy = (TH / 2) * cam.scale;
  // x' = sx*x - sx*y + ox
  // y' = sy*x + sy*y + oy - zw*TZ*scale
  ctx.transform(sx, sy, -sx, sy, cam.ox, cam.oy - zw * TZ * cam.scale);
}

/** 屏幕四角反解回该高度上的世界坐标范围，用来决定波浪画到多远 */
function worldBounds(
  cam: Camera,
  w: number,
  h: number,
  zw: number,
): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const corners: Array<[number, number]> = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ];
  for (const [sx, sy] of corners) {
    const u = (sx - cam.ox) / (cam.scale * (TW / 2)); // x - y
    const v = ((sy - cam.oy) / cam.scale + zw * TZ) / (TH / 2); // x + y
    const x = (u + v) / 2;
    const y = (v - u) / 2;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

/**
 * 一层沿某个世界轴推进的波纹。
 * axis='x' 画的是"x 变化、y 固定"的线，屏幕上是一条向右下的斜线；
 * 两组正交的波纹叠起来，交叉处会自然形成等距视角该有的菱形水纹。
 */
function waveLayer(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  b: { minX: number; maxX: number; minY: number; maxY: number },
  time: number,
  color: string,
  axis: 'x' | 'y',
  phase: number,
): void {
  const GAP = 2.0; // 行距（世界单位）
  const AMP = 0.14; // 行本身的起伏
  const speed = axis === 'x' ? 0.5 : 0.36;
  const from = axis === 'x' ? b.minY : b.minX;
  const to = axis === 'x' ? b.maxY : b.maxX;
  const step = axis === 'x' ? b.minX : b.minY;
  const stepEnd = axis === 'x' ? b.maxX : b.maxY;

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1 / (AXIS_UNIT * cam.scale);

  for (let base = Math.floor(from / GAP) * GAP; base <= to + GAP; base += GAP) {
    // 每行的透明度略微不同，避免看起来像均匀的条纹
    ctx.globalAlpha = 0.2 + 0.1 * (0.5 + 0.5 * Math.sin(base * 0.83 + time * 0.35 + phase));
    ctx.beginPath();
    let drawing = false;
    for (let s = step - 1.5; s <= stepEnd + 1.5; s += 0.5) {
      // 行本身的轻微起伏
      const wob = Math.sin(s * 0.44 + time * speed + base * 0.31 + phase) * AMP;
      // 波峰门控：两个不同频率的波叠加过阈值，得到断续且不规则的亮痕。
      // 画通长的线交叉后会像网格，一眼就是假的；只有波峰处断续出现才像水
      const crest =
        Math.sin(s * 2.1 + time * speed * 1.9 + base * 0.51 + phase) +
        0.6 * Math.sin(s * 3.7 - time * 0.8 + base * 0.13);
      const on = crest > 1.05;
      const px = axis === 'x' ? s : base + wob;
      const py = axis === 'x' ? base + wob : s;
      if (on) {
        if (!drawing) {
          ctx.moveTo(px, py);
          drawing = true;
        } else {
          ctx.lineTo(px, py);
        }
      } else {
        drawing = false;
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** 整片海的静态底：底色渐变 + 边缘压暗。与时间无关，按尺寸/主题烘焙一次 */
export function paintSeaBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sea: Sea,
): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, sea.deep);
  g.addColorStop(0.45, sea.mid);
  g.addColorStop(1, sea.shallow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 边缘压暗，把视线收拢到板子上
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/**
 * 两组交叉波纹。这是全游戏最贵的绘制（每帧上万次三角函数），
 * 调用方必须把时间量化后烘焙到离屏层，禁止在主画布上逐帧调用。
 */
export function paintWaves(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  w: number,
  h: number,
  time: number,
  sea: Sea,
): void {
  const b = worldBounds(cam, w, h, WATER_Z);
  ctx.save();
  enterPlane(ctx, cam, WATER_Z);
  ctx.lineCap = 'round';
  waveLayer(ctx, cam, b, time, sea.crest, 'x', 0);
  waveLayer(ctx, cam, b, time, sea.crest, 'y', 2.3);
  ctx.restore();
}

/** 板子压在水面上的影子。岛浮得越高，影子越大越淡 */
export function drawIslandShadow(
  ctx: CanvasRenderingContext2D,
  center: [number, number],
  radius: number,
  alpha: number,
): void {
  const [cx, cy] = center;
  const g = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
  g.addColorStop(0, `rgba(2,12,20,${alpha})`);
  g.addColorStop(0.6, `rgba(2,12,20,${alpha * 0.5})`);
  g.addColorStop(1, 'rgba(2,12,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 从岛向外扩散的涟漪环。在世界平面里画正圆，投影后自然是等距的椭圆环 */
export function drawRipples(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  cx: number,
  cy: number,
  time: number,
  color: string,
): void {
  const COUNT = 3;
  const DUR = 7.5;
  const MAX_R = 6.5;
  ctx.save();
  enterPlane(ctx, cam, WATER_Z);
  ctx.strokeStyle = color;
  for (let i = 0; i < COUNT; i++) {
    const p = (time / DUR + i / COUNT) % 1;
    const r = 2.2 + p * MAX_R;
    const a = (1 - p) * (1 - p) * 0.16;
    if (a < 0.012) continue;
    ctx.globalAlpha = a;
    ctx.lineWidth = (0.8 + p * 1.6) / (AXIS_UNIT * cam.scale);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 方块落水的水花。p 是 0..1 的进度。
 * 一圈快速外扩的主环 + 一层更小的内环 + 中心迅速收掉的白沫。
 * 在世界平面里画正圆，投影后自然是贴着水面的等距椭圆环。
 */
export function drawSplash(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  cx: number,
  cy: number,
  p: number,
  color: string,
): void {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  enterPlane(ctx, cam, WATER_Z);
  ctx.strokeStyle = color;

  // 两条环的扩散速度不同，看起来才像被溅起来的水，而不是雷达扫描
  const rings = [
    { r0: 0.3, r1: 2.4, a: 0.6, dur: 1 },
    { r0: 0.2, r1: 1.3, a: 0.42, dur: 0.68 },
  ];
  for (const ring of rings) {
    const q = Math.min(1, p / ring.dur);
    if (q >= 1) continue;
    // 先快后慢，符合水环扩散的衰减
    const r = ring.r0 + (ring.r1 - ring.r0) * (1 - Math.pow(1 - q, 2.6));
    ctx.globalAlpha = ring.a * (1 - q) * (1 - q);
    ctx.lineWidth = (2 + q * 2.4) / (AXIS_UNIT * cam.scale);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 入水瞬间鼓起的白沫，0.45 进度内收完
  const f = Math.max(0, 1 - p / 0.45);
  if (f > 0) {
    ctx.globalAlpha = f * f * 0.75;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 0.5 * f + 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface CoastEdge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 朝外的法线，只有 +x / +y 两个方向是朝向观察者的可见面 */
  nx: number;
  ny: number;
  /**
   * 非实心一侧是否连通外部海水。
   * 板子内部封死的洞（挖掉的 void 格）虽然也是"水"，但洞口就一格大，
   * 往里面画浪花会变成一根横穿洞口的亮条，非常穿帮；这类边不画浪花。
   */
  exterior: boolean;
}

/**
 * 洪泛出与外海连通的水格（key = "x,y"）。
 * 板子内部封死的洞不会被打标，它们和外海要区别对待：
 * 外海要浪花和浸水染色，内部洞只需要一格安静的水面。
 */
export function openSeaMask(board: Board, bridgesOn: boolean): Set<string> {
  const solid = (x: number, y: number): boolean => {
    const t = tileAt(board, x, y);
    if (t === 'void') return false;
    if (t === 'bridge' && !bridgesOn) return false;
    return true;
  };
  const reached = new Set<string>();
  const queue: Array<[number, number]> = [];
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.cols; x++) {
      if ((x === 0 || y === 0 || x === board.cols - 1 || y === board.rows - 1) && !solid(x, y)) {
        reached.add(`${x},${y}`);
        queue.push([x, y]);
      }
    }
  }
  while (queue.length > 0) {
    const [x, y] = queue.pop() as [number, number];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx2 = x + dx;
      const ny2 = y + dy;
      if (nx2 < 0 || ny2 < 0 || nx2 >= board.cols || ny2 >= board.rows) continue;
      const k = `${nx2},${ny2}`;
      if (!reached.has(k) && !solid(nx2, ny2)) {
        reached.add(k);
        queue.push([nx2, ny2]);
      }
    }
  }
  return reached;
}

/**
 * 岛屿的海岸线：所有"实心格子"与"非实心格子"之间的公共边。
 * 机关桥在未开启时是洞，所以这里也要按当前状态算，否则会多出一圈浪花。
 */
export function coastEdges(board: Board, bridgesOn: boolean): CoastEdge[] {
  const solid = (x: number, y: number): boolean => {
    const t = tileAt(board, x, y);
    if (t === 'void') return false;
    if (t === 'bridge' && !bridgesOn) return false;
    return true;
  };
  const reached = openSeaMask(board, bridgesOn);
  const openSea = (x: number, y: number): boolean =>
    x < 0 || y < 0 || x >= board.cols || y >= board.rows || reached.has(`${x},${y}`);

  const out: CoastEdge[] = [];
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.cols; x++) {
      if (!solid(x, y)) continue;
      if (!solid(x + 1, y))
        out.push({ x0: x + 1, y0: y, x1: x + 1, y1: y + 1, nx: 1, ny: 0, exterior: openSea(x + 1, y) });
      if (!solid(x, y + 1))
        out.push({ x0: x, y0: y + 1, x1: x + 1, y1: y + 1, nx: 0, ny: 1, exterior: openSea(x, y + 1) });
      if (!solid(x, y - 1))
        out.push({ x0: x, y0: y, x1: x + 1, y1: y, nx: 0, ny: -1, exterior: openSea(x, y - 1) });
      if (!solid(x - 1, y))
        out.push({ x0: x, y0: y, x1: x, y1: y + 1, nx: -1, ny: 0, exterior: openSea(x - 1, y) });
    }
  }
  return out;
}

/** 板子内部封死的洞（不与外海连通的 void / 未开启桥格） */
export function interiorHoles(board: Board, bridgesOn: boolean): Array<[number, number]> {
  const solid = (x: number, y: number): boolean => {
    const t = tileAt(board, x, y);
    if (t === 'void') return false;
    if (t === 'bridge' && !bridgesOn) return false;
    return true;
  };
  const reached = openSeaMask(board, bridgesOn);
  const holes: Array<[number, number]> = [];
  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.cols; x++) {
      if (!solid(x, y) && !reached.has(`${x},${y}`)) holes.push([x, y]);
    }
  }
  return holes;
}

/**
 * 把裁剪区设为所有与海岸相邻的水格开口（z=0 菱形）的并集。
 * 浪花是贴着岸线画的长线段，在凹角处尖端会越界扫到下游实心格的顶面上，
 * 裁到水体开口并集后，水面上的部分完整保留，压砖的部分被裁掉。
 */
function clipWaterOpenings(ctx: CanvasRenderingContext2D, cam: Camera, edges: CoastEdge[]): void {
  const tiles = new Set<string>();
  for (const e of edges) {
    // 每条边的水格 = 实心格 + 法线方向。nx/ny=1 时水格恰在 (x0,y0)，
    // nx/ny=-1（背面）时在 (x0-1,y0) / (x0,y0-1)，也要收进来：
    // 浪花和浸水带在转角处会延伸进相邻水格的开口。
    const wx = e.x0 + (e.nx === -1 ? -1 : 0);
    const wy = e.y0 + (e.ny === -1 ? -1 : 0);
    tiles.add(`${wx},${wy}`);
  }
  ctx.beginPath();
  for (const key of tiles) {
    const comma = key.indexOf(',');
    const wx = Number(key.slice(0, comma));
    const wy = Number(key.slice(comma + 1));
    const pts = [
      project(wx, wy, 0, cam),
      project(wx + 1, wy, 0, cam),
      project(wx + 1, wy + 1, 0, cam),
      project(wx, wy + 1, 0, cam),
    ];
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
  }
  ctx.clip();
}

/**
 * [已退役] 原先的浸水带用"贴片四边形"叠在墙面上，但贴片在凹角会溢出压到
 * 地砖上（穿帮楔形），在凸角对角水格处又会漏染出未着色的墙脚。
 * 浸水着色现在由 drawBox 的 opts.wet 直接在墙面几何上分段完成，天然无溢出。
 */

/**
 * 板子内部挖洞的水面。
 *
 * 洞口在 z=0，水面在 WATER_Z，比洞口低一点：
 * 裁剪区设成洞口菱形（水面绝不会溢到邻格地砖上），再在水面高度填充水体。
 * 洞口上缘露出的细缝正好由邻格箱体的侧壁（洞的内壁）填上——看起来就是
 * "露出一条内壁、下面是水"的真凹坑，而不是贴了个黑贴片。
 *
 * 相邻的洞归为同一片湖，整片一次裁剪、一次填充：
 * 分格画的话共享边上两半各自抗锯齿，会留下一圈发丝亮缝（穿帮）；
 * 单次 fill 的多个子路径在栅格化时合并卷绕，天然无缝。
 */
export function drawHoleWater(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  holes: Array<[number, number]>,
  color: string,
): void {
  if (holes.length === 0) return;

  const set = new Set(holes.map(([x, y]) => `${x},${y}`));
  const seen = new Set<string>();
  const diamond = (x: number, y: number, z: number): void => {
    const pts = [
      project(x, y, z, cam),
      project(x + 1, y, z, cam),
      project(x + 1, y + 1, z, cam),
      project(x, y + 1, z, cam),
    ];
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
  };

  for (const [x0, y0] of holes) {
    const start = `${x0},${y0}`;
    if (seen.has(start)) continue;

    // 洪泛出这片连通的湖
    const cluster: Array<[number, number]> = [];
    const stack: Array<[number, number]> = [[x0, y0]];
    seen.add(start);
    while (stack.length > 0) {
      const [x, y] = stack.pop() as [number, number];
      cluster.push([x, y]);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const k = `${x + dx},${y + dy}`;
        if (set.has(k) && !seen.has(k)) {
          seen.add(k);
          stack.push([x + dx, y + dy]);
        }
      }
    }

    ctx.save();
    // 裁剪 = 整片湖的洞口（z=0）并集
    ctx.beginPath();
    for (const [x, y] of cluster) diamond(x, y, 0);
    ctx.clip();
    // 水面（z=WATER_Z）整片一次填充
    ctx.beginPath();
    for (const [x, y] of cluster) diamond(x, y, WATER_Z);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.restore();
  }
}

/** 贴着水线的一圈浪花。两层线：外层柔、内层亮，比 shadowBlur 便宜很多 */
export function drawFoam(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  edges: CoastEdge[],
  time: number,
  color: string,
): void {
  // 只画与外海连通的岸线。板子内部挖掉的洞虽然四周也有"岸"，
  // 但往洞口里画浪花会变成一根横穿洞口的亮条（穿帮），所以排除。
  const visible = edges.filter((e) => (e.nx === 1 || e.ny === 1) && e.exterior);
  if (visible.length === 0) return;

  ctx.save();
  // 浪花只画在水面上（裁到水体开口并集），凹角处尖端不会再扫到地砖上
  clipWaterOpenings(ctx, cam, edges);
  enterPlane(ctx, cam, WATER_Z);
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;

  for (const pass of [0, 1]) {
    ctx.globalAlpha = pass === 0 ? 0.18 : 0.55;
    // 外层粗而淡，内层细而亮
    ctx.lineWidth = (pass === 0 ? 5.5 : 1.7) / (AXIS_UNIT * cam.scale);
    ctx.beginPath();
    visible.forEach((e, i) => {
      // 浪花轻轻呼吸，每条边的相位错开，看起来是被水推着
      const off = 0.085 + Math.sin(time * 1.25 + i * 1.7) * 0.045;
      const ax = e.x0 + e.nx * off;
      const ay = e.y0 + e.ny * off;
      const bx = e.x1 + e.nx * off;
      const by = e.y1 + e.ny * off;
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    });
    ctx.stroke();
  }
  ctx.restore();
}
