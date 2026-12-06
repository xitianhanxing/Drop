/**
 * localStorage 的统一出入口。
 * 三个原则：
 *  - 所有 key 走同一前缀，方便整体清理与版本迁移；
 *  - 读 / 写都包 try-catch：iframe、隐私模式下 storage 可能被禁用，
 *    存不进去不应该影响游玩；
 *  - 以后接云存档只需要换掉这一个文件。
 */
const PREFIX = 'block-roll.';

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 存不进去就当无持久化，静默降级
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // 同上
  }
}
