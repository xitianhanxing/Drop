import { moveAction, RESTART, TOGGLE_SOUND, UNDO } from '../app/actions';
import type { Action } from '../app/actions';
import type { Dir } from '../core/types';

const KEYMAP: Record<string, Dir> = {
  arrowleft: 'left',
  arrowright: 'right',
  arrowup: 'up',
  arrowdown: 'down',
  a: 'left',
  d: 'right',
  w: 'up',
  s: 'down',
};

/** 键盘：方向键 / WASD 移动，Z 撤销，R 重来，M 静音。只产出 Action */
export function attachKeyboard(dispatch: (a: Action) => void): void {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'z') return dispatch(UNDO);
    if (k === 'r') return dispatch(RESTART);
    if (k === 'm') return dispatch(TOGGLE_SOUND);
    const d = KEYMAP[k];
    if (!d) return;
    e.preventDefault();
    dispatch(moveAction(d));
  });
}
