import { solve } from '../core/solver';
import type { Board } from '../core/level';
import type { Action } from './actions';
import { moveAction } from './actions';
import type { SessionState } from './session';
import type { Dir } from '../core/types';

/**
 * 自动按最优解演示，供录屏和关卡验收用，正式游玩不会触发。
 * 走的是与玩家完全相同的 Action 通道，音效、HUD 与真实操作一致。
 */
export class AutoPlayer {
  private path: Dir[] = [];
  private timer = 0;
  private running = false;

  constructor(
    private dispatch: (a: Action) => void,
    /** 读会话状态，用于在掉落 / 过关时终止演示 */
    private readState: () => SessionState,
    private stepMs: number,
  ) {}

  /** 返回是否成功排上演示 */
  start(board: Board, initialDelayMs = 400): boolean {
    const sol = solve(board);
    if (!sol) return false;
    this.path = [...sol.path];
    this.running = true;
    this.schedule(initialDelayMs);
    return true;
  }

  stop(): void {
    this.running = false;
    this.path = [];
    window.clearTimeout(this.timer);
  }

  private schedule(ms: number): void {
    this.timer = window.setTimeout(this.step, ms);
  }

  private step = (): void => {
    if (!this.running) return;
    const d = this.path.shift();
    // 掉落 / 过关即停，避免自动演示在重开局后乱走
    const s = this.readState();
    if (!d || s === 'falling' || s === 'won') {
      this.running = false;
      return;
    }
    this.dispatch(moveAction(d));
    this.schedule(this.stepMs);
  };
}
