/**
 * 关卡生成器（开发期工具，不参与打包）。
 *
 * 手工画图很难保证「可解 + 步数合理 + 机关真的有用」，
 * 所以这里全部用求解器做验收：
 *   1. BFS 必须有解
 *   2. 最少步数落在设定区间
 *   3. 机关关卡的桥必须是「不触发开关就过不去」的瓶颈
 *
 * 运行：npm run gen
 */
import { parseLevel } from '../src/core/level';
import type { Board } from '../src/core/level';
import { reachableCells, replay, solve } from '../src/core/solver';
import type { Block, Dir } from '../src/core/types';
import { roll } from '../src/core/rules';
import { writeFileSync } from 'node:fs';

/* ---------- 伪随机，保证可复现 ---------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- 基础工具 ---------- */

function toMap(grid: string[][]): string[] {
  return grid.map((r) => r.join(''));
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function buildBoard(map: string[]): Board | null {
  try {
    return parseLevel({ id: 0, name: 'tmp', map });
  } catch {
    return null;
  }
}

/** 完整走一遍解法路径，返回经过的格子和占据的格子集合 */
function pathCells(map: string[], path: Dir[]): Array<[number, number]> {
  const board = buildBoard(map);
  if (!board) return [];
  let b: Block = { ...board.start };
  const out: Array<[number, number]> = [[b.x, b.y]];
  for (const d of path) {
    b = roll(b, d);
    out.push([b.x, b.y]);
  }
  return out;
}

/* ---------- 生成一块随机地基 ---------- */

interface Cfg {
  cols: number;
  rows: number;
  holeRate: number;
  minMoves: number;
  maxMoves: number;
  fragile: number;
  wantSwitch: boolean;
}

function randomBase(cfg: Cfg, rnd: () => number): string[][] | null {
  const g: string[][] = [];
  for (let y = 0; y < cfg.rows; y++) {
    const row: string[] = [];
    for (let x = 0; x < cfg.cols; x++) {
      row.push(rnd() < cfg.holeRate ? '.' : '#');
    }
    g.push(row);
  }

  const solid = solidCells(g);
  if (solid.length < 8) return null;

  // 起点和终点要拉开距离，否则开局一步就通关
  const s = pick(solid, rnd);
  const far = solid.filter(([x, y]) => Math.abs(x - s[0]) + Math.abs(y - s[1]) >= 5);
  if (far.length === 0) return null;
  const goal = pick(far, rnd);

  g[s[1]][s[0]] = 'B';
  g[goal[1]][goal[0]] = 'o';
  return g;
}

function solidCells(g: string[][]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[y].length; x++) {
      if (g[y][x] === '#') out.push([x, y]);
    }
  }
  return out;
}

function pick<T>(arr: T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length)];
}

/* ---------- 验收 ---------- */

function accept(map: string[], cfg: Cfg): { solvable: boolean; moves: number } {
  const board = buildBoard(map);
  if (!board) return { solvable: false, moves: 0 };
  const sol = solve(board);
  if (!sol) return { solvable: false, moves: 0 };
  if (!replay(board, sol.path)) return { solvable: false, moves: 0 };
  if (sol.moves < cfg.minMoves || sol.moves > cfg.maxMoves) {
    return { solvable: false, moves: sol.moves };
  }
  // 走不到的格子太多说明在浪费画布
  const solid = solidCells(map.map((r) => r.split('')));
  if (reachableCells(board) < Math.max(4, solid.length * 0.55)) {
    return { solvable: false, moves: sol.moves };
  }
  return { solvable: true, moves: sol.moves };
}

/* ---------- 生成单张关卡 ---------- */

interface Made {
  map: string[];
  moves: number;
  hasSwitch: boolean;
}

function makeOne(cfg: Cfg, rnd: () => number, attempts = 400): Made | null {
  for (let a = 0; a < attempts; a++) {
    const g = randomBase(cfg, rnd);
    if (!g) continue;
    let map = toMap(g);

    let res = accept(map, cfg);
    if (!res.solvable) continue;

    // 撒脆格：加了之后必须依然有解，否则撤回
    if (cfg.fragile > 0) {
      let placed = 0;
      for (let t = 0; t < 12 && placed < cfg.fragile; t++) {
        const cand = solidCells(g).filter(([x, y]) => g[y][x] === '#');
        if (cand.length === 0) break;
        const [x, y] = pick(cand, rnd);
        const before = g[y][x];
        g[y][x] = 'x';
        const m2 = toMap(g);
        if (accept(m2, cfg).solvable) {
          placed++;
        } else {
          g[y][x] = before;
        }
      }
      map = toMap(g);
      res = accept(map, cfg);
      if (!res.solvable) continue;
    }

    if (!cfg.wantSwitch) {
      return { map, moves: res.moves, hasSwitch: false };
    }

    // 机关桥：把解法路径上的一格改成桥，前面再放一个开关，
    // 然后验证「没开关就过不去」——这一步是整个生成器的价值所在。
    const board = buildBoard(map);
    if (!board) continue;
    const sol = solve(board);
    if (!sol) continue;
    const visited = pathCells(map, sol.path);
    if (visited.length < 8) continue;

    for (let t = 0; t < 40; t++) {
      const i = 2 + Math.floor(rnd() * Math.max(1, visited.length - 5));
      const j = Math.min(visited.length - 1, i + 2 + Math.floor(rnd() * 3));
      const sw = visited[i];
      const br = visited[j];
      if (!sw || !br) continue;
      if (sw[0] === br[0] && sw[1] === br[1]) continue;

      const g2 = clone(g);
      if (g2[sw[1]][sw[0]] !== '#') continue;
      if (g2[br[1]][br[0]] !== '#') continue;

      g2[br[1]][br[0]] = '=';
      g2[sw[1]][sw[0]] = 'S';
      const withSwitch = toMap(g2);
      const okWith = accept(withSwitch, cfg);
      if (!okWith.solvable) continue;

      const g3 = clone(g2);
      g3[sw[1]][sw[0]] = '#'; // 去掉开关，桥就永远是洞
      const withoutSwitch = toMap(g3);
      if (accept(withoutSwitch, cfg).solvable) continue;

      return { map: withSwitch, moves: okWith.moves, hasSwitch: true };
    }
  }
  return null;
}

/* ---------- 批量生产 ---------- */

const NAMES = [
  '第一次翻滚', '转角', '窄桥', '橙色警告', '回旋', '断点', '立起来', '两格之外',
  '潮汐', '失重的角落', '绕行', '机关', '细线', '台阶', '过桥', '最后一步',
  '孤岛', '交错', '边缘', '沉没', '拉锯', '缝隙', '对称', '守望',
];

function main() {
  const out: Array<{ id: number; name: string; map: string[]; moves: number }> = [];
  const seen = new Set<string>();

  const plan: Cfg[] = [
    // 前几关极小，当作教学
    { cols: 5, rows: 4, holeRate: 0.12, minMoves: 3, maxMoves: 8, fragile: 0, wantSwitch: false },
    { cols: 5, rows: 5, holeRate: 0.16, minMoves: 5, maxMoves: 10, fragile: 0, wantSwitch: false },
    { cols: 6, rows: 5, holeRate: 0.2, minMoves: 7, maxMoves: 14, fragile: 1, wantSwitch: false },
    { cols: 6, rows: 6, holeRate: 0.24, minMoves: 9, maxMoves: 16, fragile: 1, wantSwitch: false },
    { cols: 7, rows: 6, holeRate: 0.24, minMoves: 10, maxMoves: 18, fragile: 2, wantSwitch: false },
    { cols: 7, rows: 7, holeRate: 0.26, minMoves: 12, maxMoves: 20, fragile: 2, wantSwitch: false },
    { cols: 7, rows: 7, holeRate: 0.26, minMoves: 13, maxMoves: 22, fragile: 2, wantSwitch: true },
    { cols: 8, rows: 7, holeRate: 0.28, minMoves: 15, maxMoves: 24, fragile: 3, wantSwitch: false },
    { cols: 8, rows: 8, holeRate: 0.28, minMoves: 16, maxMoves: 26, fragile: 3, wantSwitch: true },
    { cols: 8, rows: 8, holeRate: 0.3, minMoves: 18, maxMoves: 28, fragile: 3, wantSwitch: false },
    { cols: 9, rows: 8, holeRate: 0.3, minMoves: 20, maxMoves: 30, fragile: 4, wantSwitch: true },
    { cols: 9, rows: 9, holeRate: 0.32, minMoves: 22, maxMoves: 34, fragile: 4, wantSwitch: false },
  ];

  for (let i = 0; i < plan.length; i++) {
    const cfg = plan[i];
    let made: Made | null = null;
    for (let seed = 1; seed < 60000 && !made; seed++) {
      const rnd = mulberry32(seed * 7919 + i * 104729);
      const m = makeOne(cfg, rnd);
      if (m) {
        const sig = m.map.join('|');
        if (!seen.has(sig)) {
          seen.add(sig);
          made = m;
        }
      }
    }
    if (!made) {
      console.error(`关卡 ${i + 1} 生成失败，放宽参数重试`);
      continue;
    }
    out.push({ id: out.length + 1, name: NAMES[i % NAMES.length], map: made.map, moves: made.moves });
    console.error(
      `#${out.length} ${NAMES[i % NAMES.length]}  ${made.map[0].length}x${made.map.length}  最少 ${made.moves} 步  ${made.hasSwitch ? '含机关' : ''}`,
    );
  }

  // 按最少步数重排，保证难度单调上升
  out.sort((a, b) => a.moves - b.moves);
  out.forEach((l, i) => (l.id = i + 1));

  const body = out
    .map(
      (l) =>
        `  {\n    id: ${l.id},\n    name: '${l.name}',\n    map: [\n` +
        l.map.map((r) => `      '${r}',`).join('\n') +
        `\n    ],\n  },`,
    )
    .join('\n');

  const file = `// 由 tools/gen-levels.ts 自动生成，请勿手改。
// 每张图都已通过 BFS 校验：有解、步数达标、机关桥为必需。
import type { LevelDef } from './types';

export const LEVELS: LevelDef[] = [
${body}
];
`;

  writeFileSync(new URL('../src/core/levels.ts', import.meta.url), file, 'utf8');
  console.error(`\n已写入 src/core/levels.ts，共 ${out.length} 关`);
}

main();
