import { Game } from './game';
import type { Board } from './level';
import { canHold } from './level';
import { cells } from './geometry';
import { DIRS, roll } from './rules';
import type { Block, Dir, Orient } from './types';

/**
 * 轻量状态，专供 BFS 使用。
 * 不构造 Game 实例，避免每次扩展都分配历史栈。
 */
interface Node {
  x: number;
  y: number;
  o: Orient;
  bridge: 0 | 1;
}

function key(n: Node): string {
  return `${n.x},${n.y},${n.o},${n.bridge}`;
}

export interface Solution {
  moves: number;
  path: Dir[];
}

/**
 * 宽度优先搜索最少步数解。
 *
 * 状态空间 = 位置 × 3 种姿态 × 开关状态，
 * 对一个 10×10 的盘面最多几万个状态，毫秒级就能搜完。
 * 关卡生成器靠它保证"每张图真的有解"。
 */
export function solve(board: Board, limit = 400_000): Solution | null {
  const start: Node = {
    x: board.start.x,
    y: board.start.y,
    o: board.start.o,
    bridge: 0,
  };

  const queue: Node[] = [start];
  // 用 Map 存前驱，既去重又能回溯路径
  const prev = new Map<string, { from: string; dir: Dir } | null>();
  prev.set(key(start), null);

  let head = 0;
  while (head < queue.length) {
    if (prev.size > limit) return null;
    const cur = queue[head++];
    const b: Block = { x: cur.x, y: cur.y, o: cur.o };

    if (b.o === 'up') {
      const g = board.goal;
      if (g && b.x === g[0] && b.y === g[1]) {
        return { moves: backtrack(prev, key(cur)), path: pathOf(prev, key(cur)) };
      }
    }

    for (const d of DIRS) {
      const nb = roll(b, d);
      if (!canHold(board, nb, cur.bridge === 1)) continue;
      const bridge: 0 | 1 =
        cur.bridge === 1 || (nb.o === 'up' && board.tiles[nb.y * board.cols + nb.x] === 'switch')
          ? 1
          : 0;
      const next: Node = { x: nb.x, y: nb.y, o: nb.o, bridge };
      const k = key(next);
      if (prev.has(k)) continue;
      prev.set(k, { from: key(cur), dir: d });
      queue.push(next);
    }
  }
  return null;
}

function pathOf(
  prev: Map<string, { from: string; dir: Dir } | null>,
  endKey: string,
): Dir[] {
  const out: Dir[] = [];
  let k: string | undefined = endKey;
  while (k) {
    const node = prev.get(k);
    if (!node) break;
    out.push(node.dir);
    k = node.from;
  }
  return out.reverse();
}

function backtrack(prev: Map<string, { from: string; dir: Dir } | null>, endKey: string): number {
  return pathOf(prev, endKey).length;
}

/** 用真实 Game 回放一遍，确保求解路径可执行（防止两套规则漂移） */
export function replay(board: Board, path: Dir[]): boolean {
  const g = new Game(board);
  for (const d of path) {
    if (g.tryMove(d).status !== 'moved') return false;
  }
  return g.won;
}

/** 可达格子数量，用来筛掉"看着大其实一半走不到"的废图 */
export function reachableCells(board: Board): number {
  const seen = new Set<string>();
  const q: Block[] = [{ ...board.start }];
  seen.add(`${board.start.x},${board.start.y},${board.start.o}`);
  let head = 0;
  while (head < q.length) {
    const b = q[head++];
    for (const d of DIRS) {
      const nb = roll(b, d);
      if (!canHold(board, nb, true)) continue;
      const k = `${nb.x},${nb.y},${nb.o}`;
      if (seen.has(k)) continue;
      seen.add(k);
      q.push(nb);
    }
  }
  const cellSet = new Set<string>();
  for (const k of seen) {
    const [x, y, o] = k.split(',');
    for (const [cx, cy] of cells({ x: +x, y: +y, o: o as Orient })) {
      cellSet.add(`${cx},${cy}`);
    }
  }
  return cellSet.size;
}
