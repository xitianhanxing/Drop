import { loadJSON, saveJSON } from './storage';

/**
 * 玩家进度与偏好，全部收敛到这里。
 * 旧版本分散的 key 在首次读取时迁移，之后统一走 versioned key。
 */
interface ProgressData {
  /** 每关最少步数，key 是关卡 id */
  bests: Record<number, number>;
  /** 音效开关（true = 静音） */
  muted: boolean;
  /** 触屏滑动提示是否已经展示过 */
  tipSeen: boolean;
}

const KEY = 'progress.v1';
/** 旧版本的散落 key，读到后并入并删除 */
const LEGACY = {
  bests: 'block-roll.best.v1',
  tip: 'block-roll.swipe-tip.v1',
} as const;

function migrate(): ProgressData {
  // 新 key 优先
  const fresh = loadJSON<ProgressData | null>(KEY, null);
  if (fresh) return fresh;

  const data: ProgressData = {
    bests: loadJSON<Record<number, number>>('bests.v0', {}),
    muted: false,
    tipSeen: false,
  };

  // 迁移旧 bests（旧 key 直接存的就是这个结构）
  try {
    const raw = localStorage.getItem(LEGACY.bests);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<number, number>;
      if (parsed && typeof parsed === 'object') data.bests = { ...parsed, ...data.bests };
      localStorage.removeItem(LEGACY.bests);
    }
  } catch {
    // 旧数据坏了就丢弃
  }

  try {
    if (localStorage.getItem(LEGACY.tip) === '1') {
      data.tipSeen = true;
      localStorage.removeItem(LEGACY.tip);
    }
  } catch {
    // 同上
  }

  saveJSON(KEY, data);
  return data;
}

export class Progress {
  private data: ProgressData = migrate();

  bestFor(levelId: number): number | undefined {
    return this.data.bests[levelId];
  }

  /** 记录成绩。返回是否刷新了纪录 */
  recordBest(levelId: number, moves: number): boolean {
    const prev = this.data.bests[levelId];
    if (prev !== undefined && prev <= moves) return false;
    this.data.bests[levelId] = moves;
    saveJSON(KEY, this.data);
    return true;
  }

  get muted(): boolean {
    return this.data.muted;
  }

  setMuted(m: boolean): void {
    this.data.muted = m;
    saveJSON(KEY, this.data);
  }

  get tipSeen(): boolean {
    return this.data.tipSeen;
  }

  markTipSeen(): void {
    if (this.data.tipSeen) return;
    this.data.tipSeen = true;
    saveJSON(KEY, this.data);
  }

  /** 清空所有进度：最好步数、音效偏好、滑动提示全部回到初始状态 */
  reset(): void {
    this.data = { bests: {}, muted: false, tipSeen: false };
    saveJSON(KEY, this.data);
  }
}
