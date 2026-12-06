import { $ } from './dom';

/** 音效开关按钮的视觉状态（aria + 图标斜线由 CSS 按 .off 切换） */
export class SoundToggle {
  private btn = $<HTMLButtonElement>('#btn-sound');

  constructor(initialMuted: boolean) {
    this.set(initialMuted);
  }

  set(muted: boolean): void {
    this.btn.classList.toggle('off', muted);
    this.btn.setAttribute('aria-pressed', String(!muted));
    this.btn.title = muted ? '音效已关闭（M）' : '音效已开启（M）';
  }
}
