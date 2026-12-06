import type { Block, LevelDef, TileKind } from './types';
import { cells } from './geometry';

/**
 * 字符画图例：
 *   .  空洞
 *   #  普通地板
 *   o  终点洞（必须竖立进入）
 *   x  橙色脆格（竖立会塌）
 *   S  开关（竖立踩下后永久开启机关桥）
 *   =  机关桥（开关触发前视为洞）
 *   B  出生点（同时也是普通地板，方块初始竖立于此）
 */
export const LEGEND: Record<string, TileKind | 'start'> = {
  '.': 'void',
  '#': 'normal',
  o: 'goal',
  x: 'fragile',
  S: 'switch',
  '=': 'bridge',
  B: 'start',
};

export interface Board {
  cols: number;
  rows: number;
  /** 行优先存储，长度 = cols * rows */
  tiles: TileKind[];
  start: Block;
  goal: [number, number] | null;
}

/** 把字符画解析成棋盘。行列不齐或缺少出生点会直接抛错，避免带病关卡上线 */
export function parseLevel(def: LevelDef): Board {
  const rows = def.map.length;
  if (rows === 0) throw new Error(`关卡 ${def.name} 没有内容`);
  const cols = def.map[0].length;
  def.map.forEach((line, y) => {
    if (line.length !== cols) {
      throw new Error(`关卡 ${def.name} 第 ${y} 行长度 ${line.length}，应为 ${cols}`);
    }
  });

  const tiles: TileKind[] = new Array(cols * rows).fill('void');
  let start: Block | null = null;
  let goal: [number, number] | null = null;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = def.map[y][x];
      const kind = LEGEND[ch];
      if (!kind) throw new Error(`关卡 ${def.name} 出现未知字符 "${ch}" (${x},${y})`);
      if (kind === 'start') {
        start = { x, y, o: 'up' };
        tiles[y * cols + x] = 'normal';
      } else {
        tiles[y * cols + x] = kind;
        if (kind === 'goal') goal = [x, y];
      }
    }
  }

  if (!start) throw new Error(`关卡 ${def.name} 缺少出生点 B`);
  return { cols, rows, tiles, start, goal };
}

/** 越界一律视为洞，省掉调用方的边界判断 */
export function tileAt(board: Board, x: number, y: number): TileKind {
  if (x < 0 || y < 0 || x >= board.cols || y >= board.rows) return 'void';
  return board.tiles[y * board.cols + x];
}

/** 该格当前是否可以承载方块 */
export function isSolid(board: Board, x: number, y: number, bridgesOn: boolean): boolean {
  const t = tileAt(board, x, y);
  if (t === 'void') return false;
  if (t === 'bridge') return bridgesOn;
  return true;
}

/**
 * 方块能否停在该姿态上。
 * 独立成自由函数，方便 Game 与求解器共用同一份判定，避免两处规则漂移。
 *
 * 支撑规则：
 *  - 任何一格越出盘面（海）→ 必然掉落；
 *  - 立姿整块压在洞 / 未触发的桥上 → 必然掉落；
 *  - 躺姿两格中至少一格有支撑即可稳住——半悬空搭在板内洞上不算失败，
 *    只有整块悬空才掉。这也是"借洞搭桥"走法的来源。
 */
export function canHold(board: Board, b: Block, bridgesOn: boolean): boolean {
  let supported = 0;
  for (const [x, y] of cells(b)) {
    if (x < 0 || y < 0 || x >= board.cols || y >= board.rows) return false;
    if (isSolid(board, x, y, bridgesOn)) {
      supported++;
      // 脆格只承受平躺，竖立压上去会塌
      if (b.o === 'up' && tileAt(board, x, y) === 'fragile') return false;
    } else if (b.o === 'up') {
      return false;
    }
  }
  return supported > 0;
}
