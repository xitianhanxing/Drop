import { $ } from './dom';
import type { Progress } from '../app/progress';

/**
 * 首次滑动提示：只在触屏设备上出现（桌面有键盘，多一句提示是噪音），
 * 手势真正触发一次或超时后收起，并记住不再打扰。
 */
export class SwipeTip {
  private el = $<HTMLDivElement>('#swipe-tip');
  private timer = 0;
  private done = false;

  constructor(private progress: Progress) {
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    if (!isCoarse || progress.tipSeen) return;
    this.el.hidden = false;
    this.timer = window.setTimeout(() => this.dismiss(), 6000);
  }

  /** 手势真正触发了一次移动后调用 */
  dismiss(): void {
    if (this.done) return;
    this.done = true;
    window.clearTimeout(this.timer);
    this.progress.markTipSeen();
    if (this.el.hidden) return;
    this.el.classList.add('leaving');
    this.timer = window.setTimeout(() => {
      this.el.hidden = true;
    }, 420);
  }
}
