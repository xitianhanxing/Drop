import type { Dir } from '../core/types';

/**
 * 用户意图。所有输入源（键盘、按钮、滑动、手柄、自动演示）
 * 只产出 Action，绝不直接改游戏状态；
 * 能不能执行由 Session.dispatch 统一裁决。
 */
export type Action =
  | { type: 'move'; dir: Dir }
  | { type: 'undo' }
  | { type: 'restart' }
  | { type: 'nextLevel' }
  | { type: 'toggleSound' };

/** 四个方向 Action 的便捷常量 */
export const moveAction = (dir: Dir): Action => ({ type: 'move', dir });
export const UNDO: Action = { type: 'undo' };
export const RESTART: Action = { type: 'restart' };
export const NEXT_LEVEL: Action = { type: 'nextLevel' };
export const TOGGLE_SOUND: Action = { type: 'toggleSound' };
