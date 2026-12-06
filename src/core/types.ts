/**
 * 领域模型定义。
 * 这里只描述"游戏是什么"，不包含任何渲染或输入逻辑，
 * 便于后续替换渲染层（Canvas / Laya / WebGL）时复用。
 */

/** 地格类型 */
export type TileKind =
  | 'void' // 空洞，不可站立
  | 'normal' // 普通地板
  | 'goal' // 终点洞口，必须竖立进入
  | 'fragile' // 橙色脆格，竖立时会塌
  | 'switch' // 开关，竖立踩下后永久开启机关桥
  | 'bridge'; // 机关桥，开关未触发时是洞

/** 方块朝向：立方体是 1×1×2，只有三种姿态 */
export type Orient = 'up' | 'lyingX' | 'lyingY';

/**
 * 方块位置。
 * x / y 始终记录"占格的最小坐标"，这样每种朝向只有一个合法基址，
 * 求解器和状态哈希都依赖这个约束。
 */
export interface Block {
  x: number;
  y: number;
  o: Orient;
}

/** 滚动方向，与屏幕方向一致 */
export type Dir = 'left' | 'right' | 'up' | 'down';

/** 关卡原始定义，用字符画表达，方便手写与版本管理 */
export interface LevelDef {
  id: number;
  name: string;
  /** 每行等长；字符含义见 level.ts 的 LEGEND */
  map: string[];
}
