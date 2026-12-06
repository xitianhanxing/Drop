import type { Board } from './level';
import { canHold as holds, tileAt } from './level';
import { cells } from './geometry';
import { roll } from './rules';
import type { Block, Dir } from './types';

/** 走不动的原因。只用于反馈（音效、提示），不参与规则判定 */
export type BlockReason = 'edge' | 'void' | 'fragile';

/** tryMove 的结果。判别式联合，调用方不需要再二次询问原因 */
export type MoveOutcome =
  | { status: 'moved'; from: Block; to: Block; switchTriggered: boolean }
  | { status: 'blocked'; reason: BlockReason }
  | { status: 'finished' }; // 已经站进终点，再操作是无效输入

interface Snapshot {
  block: Block;
  bridgesOn: boolean;
  moves: number;
}

/**
 * 走不动时是撞在哪儿。
 * 判定顺序即优先级：越界 > 空洞 > 脆格。脆格必须排在最后，
 * 因为竖立压脆格时两格都是脆格，只有确认脚下有地才谈得上"塌"。
 */
function blockReason(board: Board, next: Block): BlockReason {
  for (const [x, y] of cells(next)) {
    if (x < 0 || y < 0 || x >= board.cols || y >= board.rows) return 'edge';
  }
  if (next.o === 'up') {
    for (const [x, y] of cells(next)) {
      if (tileAt(board, x, y) === 'fragile') return 'fragile';
    }
  }
  return 'void';
}

/**
 * 一局游戏的状态机。
 * 所有规则变更都走 tryMove，外部只读状态，
 * 这样 undo / 求解器 / 回放可以共用同一套逻辑。
 */
export class Game {
  readonly board: Board;
  block: Block;
  bridgesOn = false;
  moves = 0;

  private history: Snapshot[] = [];

  constructor(board: Board) {
    this.board = board;
    this.block = { ...board.start };
  }

  /** 方块此刻能不能停在这个姿态上 */
  canHold(b: Block, bridgesOn = this.bridgesOn): boolean {
    return holds(this.board, b, bridgesOn);
  }

  /** 某方向是否可走。不改变状态，供 UI 提示与测试使用 */
  canMove(d: Dir): boolean {
    return this.canHold(roll(this.block, d));
  }

  /**
   * 尝试滚动。被挡住时状态完全不变，不会产生脏历史；
   * 站进终点后再调用返回 finished。
   */
  tryMove(d: Dir): MoveOutcome {
    if (this.won) return { status: 'finished' };

    const from = this.block;
    const to = roll(from, d);
    if (!this.canHold(to)) return { status: 'blocked', reason: blockReason(this.board, to) };

    const switchTriggered =
      to.o === 'up' && tileAt(this.board, to.x, to.y) === 'switch' && !this.bridgesOn;

    this.history.push({ block: from, bridgesOn: this.bridgesOn, moves: this.moves });

    this.block = to;
    this.moves++;
    if (switchTriggered) this.bridgesOn = true;

    return { status: 'moved', from, to, switchTriggered };
  }

  undo(): Snapshot | null {
    const prev = this.history.pop();
    if (!prev) return null;
    this.block = prev.block;
    this.bridgesOn = prev.bridgesOn;
    this.moves = prev.moves;
    return prev;
  }

  restart(): void {
    this.block = { ...this.board.start };
    this.bridgesOn = false;
    this.moves = 0;
    this.history = [];
  }

  /** 终点是派生状态：竖立站在 goal 格上即胜。不存字段，永不漏更新 */
  get won(): boolean {
    if (this.block.o !== 'up') return false;
    const g = this.board.goal;
    return !!g && this.block.x === g[0] && this.block.y === g[1];
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }
}
