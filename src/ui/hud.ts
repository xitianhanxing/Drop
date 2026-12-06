import { $ } from './dom';

/** HUD 的一次完整快照。update 是纯函数式的：给状态，刷 DOM，别的方式不允许 */
export interface HudState {
  levelText: string;
  levelName: string;
  moves: number;
  /** 最优步数；null 显示占位符 */
  best: number | null;
  canUndo: boolean;
}

/** 顶部信息 + 步数区。避免散落各处的 textContent 更新 */
export class Hud {
  private elLevelNo = $<HTMLElement>('#level-no');
  private elLevelName = $<HTMLElement>('#level-name');
  private elMoves = $<HTMLElement>('#moves');
  private elBest = $<HTMLElement>('#best');
  private btnUndo = $<HTMLButtonElement>('#btn-undo');

  update(s: HudState): void {
    this.elLevelNo.textContent = s.levelText;
    this.elLevelName.textContent = s.levelName;
    this.elMoves.textContent = String(s.moves);
    this.elBest.textContent = s.best !== null ? String(s.best) : '—';
    this.btnUndo.disabled = !s.canUndo;
  }
}
