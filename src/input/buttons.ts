import { moveAction, NEXT_LEVEL, RESTART, TOGGLE_SOUND, UNDO } from '../app/actions';
import type { Action } from '../app/actions';
import type { Dir } from '../core/types';

/** 屏幕按钮：方向键盘 + 工具按钮。全部只产出 Action */
export function attachButtons(dispatch: (a: Action) => void): void {
  document.querySelectorAll<HTMLButtonElement>('.pad').forEach((btn) => {
    const dir = btn.dataset.dir as Dir | undefined;
    if (!dir) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dispatch(moveAction(dir));
    });
  });

  const on = (sel: string, action: Action): void => {
    const el = document.querySelector<HTMLButtonElement>(sel);
    if (!el) throw new Error(`缺少按钮 ${sel}`);
    el.addEventListener('click', () => dispatch(action));
  };
  on('#btn-undo', UNDO);
  on('#btn-restart', RESTART);
  on('#btn-replay', RESTART);
  on('#btn-next', NEXT_LEVEL);
  on('#btn-sound', TOGGLE_SOUND);
}
