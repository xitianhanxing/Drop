import { $ } from './dom';

/**
 * 过关面板与提示条。面板显隐只由这里控制，
 * 游戏状态变化通过方法进来，不再有人到处写 winpanel.hidden = xxx。
 */
export class Overlay {
  private winpanel = $<HTMLDivElement>('#winpanel');
  private winText = $('#win-text');
  private btnNext = $<HTMLButtonElement>('#btn-next');
  private toastEl = $<HTMLDivElement>('#toast');

  private toastTimer = 0;
  private hideTimer = 0;

  showWin(text: string, nextLabel: string): void {
    this.winText.textContent = text;
    this.btnNext.textContent = nextLabel;
    this.winpanel.hidden = false;
  }

  hideWin(): void {
    this.winpanel.hidden = true;
  }

  /** 底部提示条。连续调用会重置计时并重播入场动画 */
  showToast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastEl.classList.remove('leaving');
    // 强制回流，连续两次掉落也能重播入场动画
    void this.toastEl.offsetWidth;
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.hideTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('leaving');
      this.hideTimer = window.setTimeout(() => {
        this.toastEl.hidden = true;
      }, 400);
    }, 1400);
  }
}
