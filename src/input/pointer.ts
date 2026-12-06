import { moveAction } from '../app/actions';
import type { Action } from '../app/actions';
import { dirFromScreen } from '../render/iso';
import type { SwipeIndicator } from '../ui/swipe-indicator';

/** 触发一步所需的最小位移。太小会把误触和手指抖动当成滑动 */
const SWIPE_MIN = 26;

interface Gesture {
  id: number;
  /** 按下的位置，用来算位移 */
  x: number;
  y: number;
  /** 相对 stage 的位置，用来定位指示线 */
  ox: number;
  oy: number;
  /** 本次手势是否已经触发过移动 */
  used: boolean;
}

export interface SwipeHooks {
  /** 过关面板开着或方块正在掉落时，不接手势 */
  isBlocked(): boolean;
  /** 手势真正触发了一次移动（用于收起首滑提示） */
  onGestureUsed(): void;
}

/**
 * 滑动手势。一次手势只走一步——解谜游戏里多滚一步可能直接把局面走死，
 * 宁可让玩家抬手重滑，也不做"拖得久就多滚几格"的加速。
 * 等距方向判定由 dirFromScreen 完成（投影到世界轴），这里不掺和几何。
 */
export function attachSwipe(
  stage: HTMLElement,
  indicator: SwipeIndicator,
  dispatch: (a: Action) => void,
  hooks: SwipeHooks,
): void {
  let swipe: Gesture | null = null;

  const end = (e: PointerEvent): void => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const moved = swipe.used;
    swipe = null;
    indicator.hide();
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    if (moved) hooks.onGestureUsed();
  };

  stage.addEventListener('pointerdown', (e) => {
    if (hooks.isBlocked()) return;
    // 第一根手指还没松，忽略后续触点，避免双手操作打架
    if (swipe) return;
    // 面板上的按钮是点击目标，不能当成滑动
    if (e.target instanceof Element && e.target.closest('button')) return;

    const r = stage.getBoundingClientRect();
    swipe = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      ox: e.clientX - r.left,
      oy: e.clientY - r.top,
      used: false,
    };
    // 捕获指针：手指滑出画布范围也能继续收到 move/up
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // 合成事件或已释放的 pointerId 会抛错，不影响主流程
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    const dist = Math.hypot(dx, dy);

    if (!swipe.used) indicator.track(swipe.ox, swipe.oy, dx, dy);
    if (swipe.used || dist < SWIPE_MIN) return;

    swipe.used = true;
    const dir = dirFromScreen(dx, dy);
    indicator.snap(swipe.ox, swipe.oy, dir, dist);
    dispatch(moveAction(dir));
  });

  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
}
