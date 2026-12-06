/**
 * 方块的几何描述。
 * 这是"方块占哪些格、占哪块空间"的唯一定义，
 * 规则判定（core）、掉落落点（app）、渲染（adapters/canvas）都从这里取，
 * 不允许任何模块再抄一份。
 */
import type { Block } from './types';

/** 世界坐标三元组，z 轴朝上 */
export type V3 = [number, number, number];

/** 轴对齐包围盒：min 是最小角，size 是三轴尺寸 */
export interface Box {
  min: V3;
  size: V3;
}

/** 方块占用的格子列表（网格坐标）。竖立占 1 格；平躺占 2 格 */
export function cells(b: Block): Array<[number, number]> {
  if (b.o === 'up') return [[b.x, b.y]];
  if (b.o === 'lyingX') return [[b.x, b.y], [b.x + 1, b.y]];
  return [[b.x, b.y], [b.x, b.y + 1]];
}

/** 占地尺寸（俯视平面），渲染层用它决定底面大小 */
export function footprint(b: Block): [number, number] {
  if (b.o === 'up') return [1, 1];
  if (b.o === 'lyingX') return [2, 1];
  return [1, 2];
}

/**
 * 方块在三维空间中的包围盒（单位为格）。
 * z 轴向上，高度只在竖立时才是 2。
 */
export function boxOf(b: Block): Box {
  if (b.o === 'up') return { min: [b.x, b.y, 0], size: [1, 1, 2] };
  if (b.o === 'lyingX') return { min: [b.x, b.y, 0], size: [2, 1, 1] };
  return { min: [b.x, b.y, 0], size: [1, 2, 1] };
}
