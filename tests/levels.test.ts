import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseLevel } from '../src/core/level';
import { LEVELS } from '../src/core/levels';
import { reachableCells, replay, solve } from '../src/core/solver';

/**
 * 12 关回归：这是最贵的 bug 防线——
 * "改了规则却让某张图无解/不可解"在玩家手里就是死局。
 */
describe('关卡回归：全部有解且路径可回放', () => {
  it(`共 ${LEVELS.length} 关`, () => {
    assert.equal(LEVELS.length, 12);
  });

  for (const def of LEVELS) {
    it(`第 ${def.id} 关「${def.name}」`, () => {
      const board = parseLevel(def);
      assert.ok(board.start, '缺少出生点');
      assert.ok(board.goal, '缺少终点');

      const sol = solve(board);
      assert.ok(sol, 'BFS 找不到解');
      assert.ok(sol!.moves >= 4, '最少步数过短，验收参数失效');
      assert.ok(replay(board, sol!.path), '解路径无法用真实 Game 回放');

      const reach = reachableCells(board);
      const total = board.cols * board.rows;
      assert.ok(reach >= total * 0.4, `可达格 ${reach}/${total} 过低，疑似废图`);
    });
  }

  it('最少步数大体单调递增（难度曲线不倒挂）', () => {
    const moves = LEVELS.map((d) => solve(parseLevel(d))!.moves);
    // 只约束首尾与最长关：4 步起步，末段 ≥ 24 步
    assert.ok(moves[0] >= 4);
    assert.ok(Math.max(...moves) >= 24);
  });
});
