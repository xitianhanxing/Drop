import type { Dir } from '../core/types';
import { SCREEN_DIR } from '../render/iso';

/**
 * 滑动指示线：手指未触发前跟随原始角度，触发后吸附到世界轴。
 * 只管画，方向判定与手势状态归输入层。
 */
export class SwipeIndicator {
  private el!: HTMLDivElement;
  /** 指示线的视觉长度上限，超过就不再变长，免得横贯整个画面 */
  private static MAX = 90;

  constructor() {
    const el = document.querySelector<HTMLDivElement>('#swipe-line');
    if (!el) throw new Error('缺少 DOM 元素 #swipe-line');
    this.el = el;
  }

  /** 跟随手势的原始方向（不吸附） */
  track(ox: number, oy: number, dx: number, dy: number): void {
    const dist = Math.hypot(dx, dy);
    if (dist <= 4) return;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    this.place(ox, oy, Math.min(dist, SwipeIndicator.MAX), deg);
    this.el.style.opacity = '1';
  }

  /** 触发后吸附到实际会走的那条轴，玩家能看清自己滑中的是哪个方向 */
  snap(ox: number, oy: number, dir: Dir, dist: number): void {
    const [ux, uy] = SCREEN_DIR[dir];
    const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
    this.place(ox, oy, Math.min(dist, SwipeIndicator.MAX), deg);
    this.el.classList.add('hit');
  }

  hide(): void {
    this.el.style.opacity = '0';
    this.el.classList.remove('hit');
  }

  private place(ox: number, oy: number, len: number, deg: number): void {
    this.el.style.width = `${len}px`;
    this.el.style.transform = `translate(${ox}px, ${oy - 1.5}px) rotate(${deg}deg)`;
  }
}
