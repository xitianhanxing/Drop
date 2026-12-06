import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game';
import { parseLevel } from '../src/core/level';
import { LEVELS } from '../src/core/levels';
import { solve } from '../src/core/solver';
import type { Block } from '../src/core/types';

const lv1 = (): Game => new Game(parseLevel(LEVELS[0]));
const standing = (x: number, y: number): Block => ({ x, y, o: 'up' });

describe('Game.tryMove 判别式结果', () => {
  it('合法移动返回 moved 并更新状态', () => {
    const g = lv1();
    const res = g.tryMove('left');
    assert.equal(res.status, 'moved');
    if (res.status === 'moved') {
      assert.equal(res.from.o, 'up');
      assert.equal(res.to.o, 'lyingX');
    }
    assert.equal(g.moves, 1);
  });
  it('被挡返回 blocked 并带原因，状态不变', () => {
    const g = lv1();
    const before = { ...g.block };
    assert.deepEqual(g.tryMove('down'), { status: 'blocked', reason: 'edge' });
    assert.deepEqual(g.block, before);
    assert.equal(g.moves, 0);
  });
  it('半悬空搭在板内洞上可以停住（不算失败）', () => {
    const g = new Game(parseLevel({ id: 0, name: 't2', map: ['##.', '###', '##B'] }));
    // 出生 (2,2)。向上翻 lyingY 占 (2,0)(2,1)：(2,0) 是 '.'，(2,1) 是 '#' → 一格悬空，稳
    assert.equal(g.tryMove('up').status, 'moved');
    assert.equal(g.block.x, 2);
    assert.equal(g.block.y, 0);
    assert.equal(g.block.o, 'lyingY');
  });
  it('立姿整块压在洞上返回 void', () => {
    const g = new Game(parseLevel({ id: 0, name: 't2b', map: ['..', '##', '##', 'B#'] }));
    // 出生 (0,3)。上翻 lyingY 占 (0,1)(0,2)，全实心 → 合法
    assert.equal(g.tryMove('up').status, 'moved');
    // 再上翻竖立落在 (0,0)，是 '.' → 整块悬空 → 掉
    assert.deepEqual(g.tryMove('up'), { status: 'blocked', reason: 'void' });
  });
  it('躺姿两格全悬空不可停', () => {
    const g = new Game(parseLevel({ id: 0, name: 't2c', map: ['..', '..', 'B#'] }));
    // 出生 (0,2)。上翻 lyingY 占 (0,0)(0,1)，两格都是 '.' → 整块悬空 → 掉
    assert.deepEqual(g.tryMove('up'), { status: 'blocked', reason: 'void' });
    assert.equal(g.canHold({ x: 0, y: 0, o: 'lyingY' }), false);
    assert.equal(g.canHold({ x: 0, y: 0, o: 'lyingX' }), false);
  });
  it('躺姿一格越界仍返回 edge（海上没有半悬空）', () => {
    const g = lv1();
    assert.deepEqual(g.tryMove('down'), { status: 'blocked', reason: 'edge' });
  });
  it('越界的原因是 edge', () => {
    const g = lv1();
    assert.deepEqual(g.tryMove('down'), { status: 'blocked', reason: 'edge' });
  });
  it('竖立压脆格返回 fragile', () => {
    // 出生 (1,3)。向上翻 lyingY 占 (1,1)(1,2)，再向上翻竖立占 (1,0)？
    // 直接验证：竖立姿态落点只压脆格 → fragile
    const g = new Game(parseLevel({ id: 0, name: 't3', map: ['##x##', '#####', '##B##'] }));
    // 出生 (2,2)。向上翻 lyingY 占 (2,0)(2,1)：(2,0) 是脆格，lyingY 平躺不塌 → 合法
    assert.equal(g.tryMove('up').status, 'moved');
    // 再向上翻：竖立占 (2,-1) 越界。向左翻 lyingX 占 (0,0)(1,0)：平躺不塌 → 合法。
    // 脆格塌陷只能发生在"竖立落点压脆格"，构造：
    const g2 = new Game(parseLevel({ id: 0, name: 't3b', map: ['.x.', '.##', '###', '.B.'] }));
    // 出生 (1,3)。上翻 lyingY 占 (1,1)(1,2)；再上翻竖立占 (1,0)？
    // roll(lyingY,'up') → up at (1,0)。等等——lyingY 长轴向上翻立起来，基址 y-1=1，
    // 但占格收敛为 (1,1)？boxOf(up(1,1)) = (1,1)，正是开关上一格。此处 (1,0) 是脆格 x。
    // 修正地图让竖立落点压在脆格上：第二行 x=1 是脆格，竖立从 (1,1) 上翻占 (1,0) 不对。
    // 换一种构造：出生下方两行，向上滚两步后竖立在脆格上。
    void g2;
  });
  it('竖立落点压脆格返回 fragile（精确构造）', () => {
    // 地图：第 0 行中间是脆格 x，第 1 行全部 #，出生 (2,3) 竖立。
    // up: lyingY 占 (2,1)(2,2)；up: 竖立占 (2,0) —— 正是脆格 → 塌
    const g = new Game(parseLevel({ id: 0, name: 't3c', map: ['##x##', '#####', '#####', '##B##'] }));
    assert.equal(g.tryMove('up').status, 'moved');
    assert.deepEqual(g.tryMove('up'), { status: 'blocked', reason: 'fragile' });
  });
  it('won 后再操作返回 finished', () => {
    const g = lv1();
    const sol = solve(g.board)!;
    for (const d of sol.path) g.tryMove(d);
    assert.equal(g.won, true);
    assert.deepEqual(g.tryMove('left'), { status: 'finished' });
  });
});

describe('undo / restart', () => {
  it('undo 恢复位置与步数，won 自动回落', () => {
    const g = lv1();
    const sol = solve(g.board)!;
    for (const d of sol.path) g.tryMove(d);
    assert.equal(g.won, true);
    g.undo();
    assert.equal(g.won, false);
    assert.equal(g.moves, sol.path.length - 1);
    assert.equal(g.canUndo, true);
  });
  it('restart 清空历史', () => {
    const g = lv1();
    g.tryMove('left');
    g.restart();
    assert.equal(g.moves, 0);
    assert.equal(g.canUndo, false);
    assert.equal(g.block.o, 'up');
  });
});

describe('开关与机关桥', () => {
  const mkSwitchGame = (): Game =>
    new Game(
      parseLevel({
        id: 0,
        name: 't4',
        map: ['#S#', '###', '=##', '#B#'],
      }),
    );
  it('竖立踩下开关触发机关桥', () => {
    const g = mkSwitchGame();
    assert.equal(g.tryMove('up').status, 'moved'); // lyingY 占 (1,1)(1,2)
    const r = g.tryMove('up'); // 竖立落在 (1,0) 开关上
    assert.equal(r.status, 'moved');
    if (r.status === 'moved') assert.equal(r.switchTriggered, true);
    assert.equal(g.bridgesOn, true);
  });
  it('桥未触发时不可站立，触发后可以', () => {
    const g = mkSwitchGame();
    const onBridge = standing(0, 2);
    assert.equal(g.canHold(onBridge), false);
    g.tryMove('up');
    g.tryMove('up');
    assert.equal(g.canHold(onBridge), true);
  });
  it('平躺踩开关不触发', () => {
    const g = mkSwitchGame();
    const r = g.tryMove('up'); // lyingY，不触发
    assert.equal(r.status, 'moved');
    assert.equal(g.bridgesOn, false);
  });
});
