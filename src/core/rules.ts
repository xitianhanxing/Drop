import type { Block, Dir, Orient } from './types';

/** 四个方向，顺序固定，便于生成 UI 与调试 */
export const DIRS: Dir[] = ['left', 'right', 'up', 'down'];

/**
 * 滚动后的新姿态。
 *
 * 推导依据是"绕接触边翻转"：
 *  - 竖立时朝 +x 翻，重心越过 x+1 处的棱，落点基址变成 x+1；
 *  - 平躺沿长轴翻会立起来，落点基址是远端棱；
 *  - 平躺沿短轴翻只是横向滚一格，姿态不变。
 *
 * 这套映射是 Bloxorz 类玩法的标准物理，改任何一条都会让关卡参数失效，
 * 所以此处不做"优化"，保持与物理直觉一致。
 */
export function roll(b: Block, d: Dir): Block {
  const o: Orient = b.o;
  if (o === 'up') {
    switch (d) {
      case 'right': return { x: b.x + 1, y: b.y, o: 'lyingX' };
      case 'left': return { x: b.x - 2, y: b.y, o: 'lyingX' };
      case 'down': return { x: b.x, y: b.y + 1, o: 'lyingY' };
      case 'up': return { x: b.x, y: b.y - 2, o: 'lyingY' };
    }
  }
  if (o === 'lyingX') {
    switch (d) {
      case 'right': return { x: b.x + 2, y: b.y, o: 'up' };
      case 'left': return { x: b.x - 1, y: b.y, o: 'up' };
      case 'down': return { x: b.x, y: b.y + 1, o: 'lyingX' };
      case 'up': return { x: b.x, y: b.y - 1, o: 'lyingX' };
    }
  }
  switch (d) {
    case 'down': return { x: b.x, y: b.y + 2, o: 'up' };
    case 'up': return { x: b.x, y: b.y - 1, o: 'up' };
    case 'right': return { x: b.x + 1, y: b.y, o: 'lyingY' };
    case 'left': return { x: b.x - 1, y: b.y, o: 'lyingY' };
  }
}

/** 状态唯一键，求解器做去重用 */
export function stateKey(b: Block, extra = 0): string {
  return `${b.x},${b.y},${b.o},${extra}`;
}
