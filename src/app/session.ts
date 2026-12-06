import { Game } from '../core/game';
import type { BlockReason } from '../core/game';
import type { Board } from '../core/level';
import { boxOf } from '../core/geometry';
import { roll } from '../core/rules';
import type { Block, Dir } from '../core/types';
import type { Action } from './actions';

/**
 * 一局游戏的应用层：拥有规则状态（Game）与全部表现状态（翻滚/掉落/水花），
 * 对外只暴露 dispatch（收 Action、发事件）与 update（推时间轴）、view（取快照）。
 *
 * 设计约束：
 *  - 不碰 DOM、不碰 AudioContext、不定 setTimeout——所有副作用都以事件形式
 *    返回给组装层，因此这里可以在 Node 里单元测试；
 *  - 输入门禁只有一处：dispatch 里按状态裁决，输入源无需各自判断；
 *  - 时间轴统一用 update 传入的 now，暂停通过平移时间基准实现。
 */

/**
 * 会话状态。ready 可操作；rolling 翻滚动画中；falling 掉落中；won 已通关；
 * failed 已落水、等待外部决定（复活续玩 / 重开）。仅 autoRestartOnFall=false 时出现。
 */
export type SessionState = 'ready' | 'rolling' | 'falling' | 'failed' | 'won';

/** 全部动画时长（毫秒）。测试与录屏可传零值跳过动画 */
export interface Timing {
  animMs: number;
  fallRollMs: number;
  fallHangMs: number;
  fallDropMs: number;
  /** 下坠进度到多少时触发水花（0..1） */
  splashAt: number;
  /** 水花视觉时长（秒） */
  splashSec: number;
}

export const DEFAULT_TIMING: Timing = {
  animMs: 150,
  fallRollMs: 160,
  fallHangMs: 70,
  fallDropMs: 440,
  splashAt: 0.22,
  splashSec: 0.85,
};

/** 表现层订阅的事件。每条都对应一个音效或一次 UI 刷新 */
export type SessionEvent =
  | { kind: 'roll'; dir: Dir }
  | { kind: 'switch' }
  | { kind: 'crack' }
  | { kind: 'fallStart' }
  | { kind: 'whoosh' }
  | { kind: 'splash'; x: number; y: number }
  | { kind: 'fell' }
  | { kind: 'win'; moves: number }
  | { kind: 'undo' }
  | { kind: 'restart' };

/** 渲染层需要的会话快照（与 DOM、音频完全解耦） */
export interface SessionView {
  state: SessionState;
  block: Block;
  anim: { from: Block; dir: Dir; t: number } | null;
  /** roll 是翻滚进度、drop 是下坠进度，均为 0..1 */
  fall: { from: Block; dir: Dir; roll: number; drop: number } | null;
  /** 落水水花：世界坐标 + 进度 0..1 */
  splash: { x: number; y: number; p: number } | null;
  bridgesOn: boolean;
  won: boolean;
}

interface RollAnim {
  from: Block;
  dir: Dir;
  start: number;
}

interface FallAnim {
  from: Block;
  dir: Dir;
  start: number;
  /** 落点（世界坐标），水花和入水声都锚在这里 */
  water: { x: number; y: number };
  whooshed: boolean;
  splashed: boolean;
}

interface Splash {
  x: number;
  y: number;
  start: number;
}

const easeOut = (p: number): number => 1 - Math.pow(1 - p, 3);

export class Session {
  game: Game;
  board: Board;
  levelIndex = 0;
  optimal = 0;
  state: SessionState = 'ready';
  paused = false;

  private anim: RollAnim | null = null;
  private animT = 0;
  private fall: FallAnim | null = null;
  private fallRoll = 0;
  private fallDrop = 0;
  private splash: Splash | null = null;
  /** 上一次 update 的时间（已扣除暂停段） */
  private now = 0;
  private timeShift = 0;

  constructor(
    board: Board,
    levelIndex: number,
    optimal: number,
    private timing: Timing = DEFAULT_TIMING,
    /**
     * 落水后是否自动重开本关。默认 true 保持网页版既有行为。
     * 小游戏设为 false：落水后停在 failed，由组装层弹出复活面板决定去向。
     */
    private autoRestartOnFall = true,
  ) {
    this.board = board;
    this.levelIndex = levelIndex;
    this.optimal = optimal;
    this.game = new Game(board);
  }

  /** 失败后原地复活续玩：失败那一步未写入 Game，方块仍在落水前的位置 */
  revive(): void {
    if (this.state !== 'failed') return;
    this.splash = null;
    this.state = 'ready';
  }

  /** 切换关卡。清空全部表现状态，回到可操作 */
  loadLevel(index: number, board: Board, optimal: number): void {
    this.levelIndex = index;
    this.optimal = optimal;
    this.board = board;
    this.game = new Game(board);
    this.anim = null;
    this.fall = null;
    this.splash = null;
    this.state = 'ready';
    this.paused = false;
  }

  /**
   * 唯一的输入入口。返回本次要播放/刷新的事件序列；
   * 不被接受的 Action 返回空数组，输入源无需自己判断门禁。
   */
  dispatch(action: Action): SessionEvent[] {
    if (this.paused) return [];
    switch (action.type) {
      case 'move':
        return this.tryStep(action.dir);
      case 'undo':
        return this.doUndo();
      case 'restart':
        return this.doRestart();
      case 'nextLevel':
      case 'toggleSound':
        return []; // 关卡目录与音效开关不属于会话，由组装层处理
    }
  }

  /** 推进时间轴。返回动画过程中产生的事件（whoosh / splash / fell / win） */
  update(now: number): SessionEvent[] {
    // 暂停期间时间完全冻结：不推进 this.now，恢复时才不会跳帧
    if (this.paused) return [];
    this.now = now - this.timeShift;
    const events: SessionEvent[] = [];

    if (this.anim) {
      const p = Math.min(1, (this.now - this.anim.start) / this.timing.animMs);
      this.animT = easeOut(p);
      if (p >= 1) {
        this.anim = null;
        if (this.game.won) {
          this.state = 'won';
          events.push({ kind: 'win', moves: this.game.moves });
        } else {
          this.state = 'ready';
        }
      }
    }

    if (this.fall) {
      const t = this.timing;
      const f = this.fall;
      const e = this.now - f.start;
      if (e < t.fallRollMs) {
        this.fallRoll = easeOut(e / t.fallRollMs);
      } else {
        this.fallRoll = 1;
        if (e < t.fallRollMs + t.fallHangMs) {
          // 悬空停顿：掉下去要有重量感
        } else {
          const p = Math.min(1, (e - t.fallRollMs - t.fallHangMs) / t.fallDropMs);
          this.fallDrop = p;
          if (!f.whooshed) {
            f.whooshed = true;
            events.push({ kind: 'whoosh' });
          }
          if (!f.splashed && p >= t.splashAt) {
            f.splashed = true;
            this.splash = { x: f.water.x, y: f.water.y, start: this.now };
            events.push({ kind: 'splash', x: f.water.x, y: f.water.y });
          }
          if (p >= 1) events.push(...this.finishFall());
        }
      }
    }

    if (this.splash) {
      const p = (this.now - this.splash.start) / 1000 / this.timing.splashSec;
      if (p >= 1) this.splash = null;
    }

    return events;
  }

  /**
   * 广告 / 切后台时冻结时间轴，恢复时无缝续播。
   * now 参数默认取真实时钟；测试可传入模拟时间。
   * resume 的时间基准平移以"冻结时刻的虚拟时间"为锚，
   * 保证恢复后画面从暂停瞬间的进度继续，而不是跳到墙钟时刻。
   */
  pause(_now: number = performance.now()): void {
    if (this.paused) return;
    this.paused = true;
  }

  resume(now: number = performance.now()): void {
    if (!this.paused) return;
    this.paused = false;
    this.timeShift += now - this.now;
  }

  get canUndo(): boolean {
    return this.game.canUndo;
  }

  get moves(): number {
    return this.game.moves;
  }

  view(): SessionView {
    const splash = this.splash
      ? {
          x: this.splash.x,
          y: this.splash.y,
          p: Math.max(0, (this.now - this.splash.start) / 1000 / this.timing.splashSec),
        }
      : null;
    return {
      state: this.state,
      block: this.game.block,
      anim: this.anim ? { from: this.anim.from, dir: this.anim.dir, t: this.animT } : null,
      fall: this.fall
        ? { from: this.fall.from, dir: this.fall.dir, roll: this.fallRoll, drop: this.fallDrop }
        : null,
      splash: splash && splash.p < 1 ? splash : null,
      bridgesOn: this.game.bridgesOn,
      won: this.game.won,
    };
  }

  /* ---------- 内部转移 ---------- */

  private tryStep(d: Dir): SessionEvent[] {
    if (this.state !== 'ready') return [];
    const res = this.game.tryMove(d);
    if (res.status === 'finished') return [];
    if (res.status === 'blocked') return this.startFall(d, res.reason);

    const events: SessionEvent[] = [{ kind: 'roll', dir: d }];
    if (res.switchTriggered) events.push({ kind: 'switch' });

    if (this.timing.animMs <= 0) {
      // 零时长模式（自动化测试）：直接落定，不依赖 rAF 推进
      if (this.game.won) {
        this.state = 'won';
        events.push({ kind: 'win', moves: this.game.moves });
      }
    } else {
      this.anim = { from: res.from, dir: d, start: this.now };
      this.animT = 0;
      this.state = 'rolling';
    }
    return events;
  }

  /** 走不通：顺着操作方向翻出去、坠水、重开本关 */
  private startFall(d: Dir, reason: BlockReason): SessionEvent[] {
    const from = this.game.block;
    const events: SessionEvent[] = [];
    // 竖立压上脆格时先碎一声，再掉下去；洞和板外的下坠声放到真正开始下坠时
    if (reason === 'fragile') events.push({ kind: 'crack' });
    events.push({ kind: 'roll', dir: d }, { kind: 'fallStart' });

    if (this.timing.fallDropMs <= 0) {
      return [...events, ...this.finishFall()];
    }

    // 落点取翻滚终点姿态的中心：可能是洞，也可能是板外的海面
    const geo = boxOf(roll(from, d));
    this.fall = {
      from,
      dir: d,
      start: this.now,
      water: { x: geo.min[0] + geo.size[0] / 2, y: geo.min[1] + geo.size[1] / 2 },
      whooshed: false,
      splashed: false,
    };
    this.fallRoll = 0;
    this.fallDrop = 0;
    this.state = 'falling';
    return events;
  }

  private finishFall(): SessionEvent[] {
    this.fall = null;
    if (this.autoRestartOnFall) {
      // 水花故意保留：板子重开时涟漪还在扩散，衔接更自然
      this.game.restart();
      this.state = 'ready';
    } else {
      // 交给组装层弹复活面板；Game 未被污染，复活只需 state 回到 ready
      this.state = 'failed';
    }
    return [{ kind: 'fell' }];
  }

  private doUndo(): SessionEvent[] {
    if (this.state === 'rolling' || this.state === 'falling' || this.state === 'failed') return [];
    if (!this.game.undo()) return [];
    this.state = 'ready';
    return [{ kind: 'undo' }];
  }

  private doRestart(): SessionEvent[] {
    if (this.state === 'rolling' || this.state === 'falling') return [];
    this.game.restart();
    this.splash = null;
    this.state = 'ready';
    return [{ kind: 'restart' }];
  }
}
