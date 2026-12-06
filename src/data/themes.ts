/**
 * 主题与配色数据。
 * 纯数据，不含任何绘制逻辑——渲染层按字段取色，换主题不改代码。
 */

/** 海面配色 */
export interface Sea {
  /** 远处 / 深处的水色 */
  deep: string;
  /** 中间过渡 */
  mid: string;
  /** 近处的水色 */
  shallow: string;
  /** 波纹高光 */
  crest: string;
  /** 岸边浪花 */
  foam: string;
}

export interface Theme {
  id: string;
  name: string;
  tile: string;
  tileAlt: string;
  fragile: string;
  switchColor: string;
  bridge: string;
  goalRing: string;
  goalHole: string;
  block: string;
  glow: string;
  sea: Sea;
}

/** 三套配色，对应原作的晴 / 雨 / 雪三种场景 */
export const THEMES: Theme[] = [
  {
    id: 'sunny',
    name: '晴',
    tile: '#d9bb8d',
    tileAlt: '#cfae7c',
    fragile: '#e08a3c',
    switchColor: '#4a90d9',
    bridge: '#8d6b46',
    goalRing: '#3fd0c9',
    goalHole: '#06171f',
    block: '#b4763f',
    glow: 'rgba(63,208,201,0.55)',
    sea: {
      deep: '#062734',
      mid: '#0b4a60',
      shallow: '#146b84',
      crest: 'rgba(158,240,255,0.9)',
      foam: 'rgba(236,252,255,0.95)',
    },
  },
  {
    id: 'rainy',
    name: '雨',
    tile: '#8ea2b6',
    tileAlt: '#8396aa',
    fragile: '#d4703a',
    switchColor: '#5fa8e8',
    bridge: '#5d6f80',
    goalRing: '#7fe3ff',
    goalHole: '#050d13',
    block: '#7d5c45',
    glow: 'rgba(127,227,255,0.5)',
    sea: {
      deep: '#05131c',
      mid: '#0a2733',
      shallow: '#123c4e',
      crest: 'rgba(150,200,225,0.75)',
      foam: 'rgba(214,238,248,0.8)',
    },
  },
  {
    id: 'snowy',
    name: '雪',
    tile: '#dde8f2',
    tileAlt: '#d0dde9',
    fragile: '#e08a3c',
    switchColor: '#5a9ee0',
    bridge: '#a0b5c7',
    goalRing: '#8fd6ff',
    goalHole: '#08131c',
    block: '#a8663a',
    glow: 'rgba(143,214,255,0.5)',
    sea: {
      deep: '#07202c',
      mid: '#0e3d52',
      shallow: '#1a5c74',
      crest: 'rgba(205,246,255,0.9)',
      foam: 'rgba(245,253,255,0.95)',
    },
  },
];

export function themeFor(levelId: number): Theme {
  return THEMES[Math.floor((levelId - 1) / 4) % THEMES.length];
}
