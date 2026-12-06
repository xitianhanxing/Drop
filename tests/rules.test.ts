import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { boxOf, cells, footprint } from '../src/core/geometry';
import { DIRS, roll, stateKey } from '../src/core/rules';
import type { Block } from '../src/core/types';

const up = (x: number, y: number): Block => ({ x, y, o: 'up' });

describe('几何 cells / footprint / boxOf', () => {
  it('竖立占 1 格、高 2', () => {
    assert.deepEqual(cells(up(3, 2)), [[3, 2]]);
    assert.deepEqual(footprint(up(3, 2)), [1, 1]);
    assert.deepEqual(boxOf(up(3, 2)), { min: [3, 2, 0], size: [1, 1, 2] });
  });
  it('lyingX 占两格横向', () => {
    const b: Block = { x: 2, y: 3, o: 'lyingX' };
    assert.deepEqual(cells(b), [[2, 3], [3, 3]]);
    assert.deepEqual(footprint(b), [2, 1]);
    assert.deepEqual(boxOf(b).size, [2, 1, 1]);
  });
  it('lyingY 占两格纵向', () => {
    const b: Block = { x: 2, y: 3, o: 'lyingY' };
    assert.deepEqual(cells(b), [[2, 3], [2, 4]]);
    assert.deepEqual(footprint(b), [1, 2]);
    assert.deepEqual(boxOf(b).size, [1, 2, 1]);
  });
});

describe('roll：绕接触棱翻转的 12 种情形', () => {
  it('竖立向右/左翻出 lyingX，基址跨两格', () => {
    assert.deepEqual(roll(up(5, 5), 'right'), { x: 6, y: 5, o: 'lyingX' });
    assert.deepEqual(roll(up(5, 5), 'left'), { x: 3, y: 5, o: 'lyingX' });
  });
  it('竖立向下/上翻出 lyingY', () => {
    assert.deepEqual(roll(up(5, 5), 'down'), { x: 5, y: 6, o: 'lyingY' });
    assert.deepEqual(roll(up(5, 5), 'up'), { x: 5, y: 3, o: 'lyingY' });
  });
  it('lyingX 沿长轴翻立起，沿短轴横滚', () => {
    const b: Block = { x: 2, y: 2, o: 'lyingX' };
    assert.deepEqual(roll(b, 'right'), up(4, 2));
    assert.deepEqual(roll(b, 'left'), up(1, 2));
    assert.deepEqual(roll(b, 'down'), { x: 2, y: 3, o: 'lyingX' });
    assert.deepEqual(roll(b, 'up'), { x: 2, y: 1, o: 'lyingX' });
  });
  it('lyingY 沿长轴翻立起，沿短轴纵滚', () => {
    const b: Block = { x: 2, y: 2, o: 'lyingY' };
    assert.deepEqual(roll(b, 'down'), up(2, 4));
    assert.deepEqual(roll(b, 'up'), up(2, 1));
    assert.deepEqual(roll(b, 'right'), { x: 3, y: 2, o: 'lyingY' });
    assert.deepEqual(roll(b, 'left'), { x: 1, y: 2, o: 'lyingY' });
  });
  it('翻滚 4 次回到原姿态（竖立绕一圈回到自身）', () => {
    let b = up(4, 4);
    b = roll(b, 'right');
    b = roll(b, 'right');
    b = roll(b, 'left');
    b = roll(b, 'left');
    assert.deepEqual(b, up(4, 4));
  });
});

describe('stateKey / DIRS', () => {
  it('状态键包含开关位', () => {
    assert.equal(stateKey(up(1, 1), 0), '1,1,up,0');
    assert.equal(stateKey(up(1, 1), 1), '1,1,up,1');
  });
  it('四个方向顺序固定', () => {
    assert.deepEqual(DIRS, ['left', 'right', 'up', 'down']);
  });
});
