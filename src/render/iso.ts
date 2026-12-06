import type { Block, Dir } from '../core/types';
import { boxOf } from '../core/geometry';
import type { V3 } from '../core/geometry';

/** 单格在屏幕上的宽度（缩放前），高宽比 2:1 是经典等距投影 */
export const TW = 64;
export const TH = 32;
/** 1 个高度单位对应的屏幕像素 */
export const TZ = 30;

export interface Camera {
  ox: number;
  oy: number;
  scale: number;
}

/** 世界坐标 → 屏幕坐标。z 轴朝上 */
export function project(x: number, y: number, z: number, cam: Camera): [number, number] {
  return [
    cam.ox + (x - y) * (TW / 2) * cam.scale,
    cam.oy + ((x + y) * (TH / 2) - z * TZ) * cam.scale,
  ];
}

/**
 * 水平轴上取 (dx, dy) 方向投影到屏幕后的单位向量。
 * cam 的平移和缩放是各向同性的，不改变方向，所以这里用单位相机算。
 */
function axisUnit(dx: number, dy: number): [number, number] {
  const [x0, y0] = project(0, 0, 0, { ox: 0, oy: 0, scale: 1 });
  const [x1, y1] = project(dx, dy, 0, { ox: 0, oy: 0, scale: 1 });
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  return [(x1 - x0) / len, (y1 - y0) / len];
}

/**
 * 四个游戏方向在屏幕上各自的指向。
 * 等距投影下它们是向右下、左下、左上、右上四条斜线，不是上下左右。
 */
export const SCREEN_DIR: Record<Dir, [number, number]> = {
  right: axisUnit(1, 0),
  left: axisUnit(-1, 0),
  down: axisUnit(0, 1),
  up: axisUnit(0, -1),
};

/**
 * 屏幕滑动向量 → 游戏方向。
 *
 * 关键：不能只看 dx/dy 的正负。等距投影把世界的 +x 画到了右下、
 * +y 画到了左下，四个方向在屏幕上都是斜的；直接按屏幕正负判断，
 * 玩家往右滑，方块却滚向右下，手感会明显"错位"。
 * 正确做法是把滑动向量投影到两条世界轴上，取分量更大的那条（等价于取夹角最近的方向），
 * 这样玩家往哪个方向滑，方块就往哪个方向滚。
 */
export function dirFromScreen(dx: number, dy: number): Dir {
  const ax = dx * SCREEN_DIR.right[0] + dy * SCREEN_DIR.right[1];
  const ay = dx * SCREEN_DIR.down[0] + dy * SCREEN_DIR.down[1];
  if (Math.abs(ax) >= Math.abs(ay)) return ax >= 0 ? 'right' : 'left';
  return ay >= 0 ? 'down' : 'up';
}

/** 颜色明暗调整，k>1 变亮，k<1 变暗 */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
  const b = Math.min(255, Math.round((n & 255) * k));
  return `rgb(${r},${g},${b})`;
}

function pathOf(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

export interface WetFace {
  /** 要浸水染色的侧面：+x 朝右下、+y 朝左下（都是朝向观察者的面） */
  x?: boolean;
  y?: boolean;
  /** 水面高度（世界 z），介于格子底和顶之间才有效果 */
  z: number;
  /** 覆盖在水下段上的颜色（半透明） */
  color: string;
}

/**
 * 画一块轴对齐的长方体（用于地格）。
 * 只画朝向观察者的三个面：+x、+y、顶面。
 * opts.wet：把侧面在水面高度分成"水上 / 水下"两段，水下段叠加浸水色。
 * 直接在面自身上分段，浸水着色和墙面几何完全一致——
 * 贴片式方案（另画一个同形状四边形盖上去）在凹凸角处必然溢出或漏染。
 */
export function drawBox(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  min: V3,
  size: V3,
  base: string,
  opts: { alpha?: number; outline?: string; wet?: WetFace } = {},
): void {
  const [x0, y0, z0] = min;
  const x1 = x0 + size[0];
  const y1 = y0 + size[1];
  const z1 = z0 + size[2];
  const wet = opts.wet;
  const canWet = !!wet && wet.z > z0 && wet.z < z1;

  ctx.globalAlpha = opts.alpha ?? 1;

  // +y 面（朝左下）
  pathOf(ctx, [project(x0, y1, z0, cam), project(x1, y1, z0, cam), project(x1, y1, z1, cam), project(x0, y1, z1, cam)]);
  ctx.fillStyle = shade(base, 0.72);
  ctx.fill();
  if (canWet && wet!.y) fillWetBand(ctx, cam, x0, x1, y1, y1, z0, wet!.z, wet!.color);

  // +x 面（朝右下）
  pathOf(ctx, [project(x1, y0, z0, cam), project(x1, y1, z0, cam), project(x1, y1, z1, cam), project(x1, y0, z1, cam)]);
  ctx.fillStyle = shade(base, 0.86);
  ctx.fill();
  if (canWet && wet!.x) fillWetBand(ctx, cam, x1, x1, y0, y1, z0, wet!.z, wet!.color);

  // 顶面
  pathOf(ctx, [project(x0, y0, z1, cam), project(x1, y0, z1, cam), project(x1, y1, z1, cam), project(x0, y1, z1, cam)]);
  ctx.fillStyle = shade(base, 1.06);
  ctx.fill();

  if (opts.outline) {
    ctx.strokeStyle = opts.outline;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
}

/** 在竖直墙面上叠加 zBottom→waterZ 的浸水色带（沿线段 (ax0,ay0)→(ax1,ay1)） */
function fillWetBand(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  ax0: number,
  ax1: number,
  ay0: number,
  ay1: number,
  zBottom: number,
  waterZ: number,
  color: string,
): void {
  pathOf(ctx, [
    project(ax0, ay0, zBottom, cam),
    project(ax1, ay1, zBottom, cam),
    project(ax1, ay1, waterZ, cam),
    project(ax0, ay0, waterZ, cam),
  ]);
  ctx.fillStyle = color;
  ctx.fill();
}

function rotateAboutY(p: V3, pivot: V3, a: number): V3 {
  const dx = p[0] - pivot[0];
  const dz = p[2] - pivot[2];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [pivot[0] + dx * c - dz * s, p[1], pivot[2] + dx * s + dz * c];
}

function rotateAboutX(p: V3, pivot: V3, a: number): V3 {
  const dy = p[1] - pivot[1];
  const dz = p[2] - pivot[2];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], pivot[1] + dy * c - dz * s, pivot[2] + dy * s + dz * c];
}

const LIGHT: V3 = (() => {
  const v: V3 = [0.45, 0.32, 0.83];
  const len = Math.hypot(...v);
  return [v[0] / len, v[1] / len, v[2] / len];
})();

/** 掉落姿态：在滚动姿态之上继续翻滚并整体下坠 */
export interface FallPose {
  /** 额外垂直位移（世界单位，负值为下坠） */
  dz: number;
  /** 绕自身中心继续翻滚的角度（弧度），方向与本次滚动一致 */
  spin: number;
  /** 整体透明度，沉入水下时渐隐 */
  alpha: number;
}

/**
 * 画方块。t=0 是起点姿态，t=1 是终点姿态。
 * 中间过程真的绕接触棱旋转，而不是插值缩放，所以翻滚看起来是"翻"过去的。
 * fall：滚到终点后继续朝同一方向翻并下坠，用于滚出板外 / 落洞。
 */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  from: Block,
  dir: Dir | null,
  t: number,
  base: string,
  fall?: FallPose,
): void {
  const geo = boxOf(from);

  // 1) 起点 8 个角点
  const corners: V3[] = [];
  for (let i = 0; i < 8; i++) {
    const dx = (i >> 2) & 1;
    const dy = (i >> 1) & 1;
    const dz = i & 1;
    corners.push([
      geo.min[0] + geo.size[0] * dx,
      geo.min[1] + geo.size[1] * dy,
      geo.min[2] + geo.size[2] * dz,
    ]);
  }

  // 2) 绕接触棱旋转 t * 90°
  let pts = corners;
  if (dir && t > 0) {
    const angle = (Math.PI / 2) * t;
    pts = corners.map((p) => {
      switch (dir) {
        case 'right':
          return rotateAboutY(p, [geo.min[0] + geo.size[0], 0, 0], -angle);
        case 'left':
          return rotateAboutY(p, [geo.min[0], 0, 0], angle);
        case 'down':
          return rotateAboutX(p, [0, geo.min[1] + geo.size[1], 0], -angle);
        case 'up':
          return rotateAboutX(p, [0, geo.min[1], 0], angle);
      }
    });
  }

  // 2.5) 掉落：绕自身中心继续朝同方向翻，同时整体下坠
  if (fall) {
    let ax = 0;
    let ay = 0;
    let az = 0;
    for (const p of pts) {
      ax += p[0];
      ay += p[1];
      az += p[2];
    }
    const c: V3 = [ax / 8, ay / 8, az / 8];
    pts = pts.map((p) => {
      let q = p;
      if (dir && fall.spin !== 0) {
        switch (dir) {
          case 'right':
            q = rotateAboutY(p, c, -fall.spin);
            break;
          case 'left':
            q = rotateAboutY(p, c, fall.spin);
            break;
          case 'down':
            q = rotateAboutX(p, c, -fall.spin);
            break;
          case 'up':
            q = rotateAboutX(p, c, fall.spin);
            break;
        }
      }
      return [q[0], q[1], q[2] + fall.dz] as V3;
    });
    ctx.globalAlpha = fall.alpha;
  }

  // 3) 六个面，按深度从远到近画（画家算法）
  const faces: Array<[number, number, number, number]> = [
    [0, 2, 6, 4], // z-
    [1, 5, 7, 3], // z+
    [0, 1, 3, 2], // x-
    [4, 6, 7, 5], // x+
    [0, 4, 5, 1], // y-
    [2, 3, 7, 6], // y+
  ];

  const order = faces
    .map((f) => {
      const depth = f.reduce((s, i) => s + pts[i][0] + pts[i][1] + pts[i][2], 0) / 4;
      return { f, depth };
    })
    .sort((a, b) => a.depth - b.depth);

  for (const { f } of order) {
    const p0 = pts[f[0]];
    const p1 = pts[f[1]];
    const p2 = pts[f[2]];
    // 面法线 = (p1-p0) × (p2-p0)
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    const lambert = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    const k = 0.62 + 0.52 * lambert;

    pathOf(ctx, f.map((i) => project(pts[i][0], pts[i][1], pts[i][2], cam)));
    ctx.fillStyle = shade(base, k);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  if (fall) ctx.globalAlpha = 1;
}

/** 方块底面投影，用来画落地阴影 */
export function blockShadow(cam: Camera, b: Block): [number, number, number] {
  const geo = boxOf(b);
  const cx = geo.min[0] + geo.size[0] / 2;
  const cy = geo.min[1] + geo.size[1] / 2;
  const [sx, sy] = project(cx, cy, 0, cam);
  const w = ((geo.size[0] + geo.size[1]) / 2) * (TW / 2) * cam.scale * 1.15;
  return [sx, sy, w];
}

/** 根据盘面范围自动算缩放，保证整张图完整可见 */
export interface CameraInsets {
  top: number;
  bottom: number;
}

export function fitCamera(
  cols: number,
  rows: number,
  width: number,
  height: number,
  padding = 56,
  insets: CameraInsets = { top: 0, bottom: 0 },
): Camera {
  const zLow = -0.4;
  const zHigh = 2.1;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const x of [0, cols]) {
    for (const y of [0, rows]) {
      for (const z of [zLow, zHigh]) {
        const [sx, sy] = project(x, y, z, { ox: 0, oy: 0, scale: 1 });
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
    }
  }
  const top = Math.max(0, insets.top || 0);
  const bottom = Math.max(0, insets.bottom || 0);
  const scale = Math.min(
    (width - padding * 2) / (maxX - minX),
    (height - padding * 2 - top - bottom) / (maxY - minY),
  );
  // 棋盘在「除掉上下留白后的可用区」里居中：可用区中心相对整屏下移 (top-bottom)/2
  const ox = width / 2 - ((minX + maxX) / 2) * scale;
  const oy = height / 2 + (top - bottom) / 2 - ((minY + maxY) / 2) * scale;
  return { ox, oy, scale };
}
