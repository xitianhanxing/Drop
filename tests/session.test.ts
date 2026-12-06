import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { moveAction, RESTART, UNDO } from '../src/app/actions';
import { Session } from '../src/app/session';
import type { Timing } from '../src/app/session';
import { parseLevel } from '../src/core/level';
import { LEVELS } from '../src/core/levels';
import { solve } from '../src/core/solver';
import type { SessionEvent } from '../src/app/session';

const lv1 = () => parseLevel(LEVELS[0]);
const kinds = (evs: SessionEvent[]) => evs.map((e) => e.kind);

const instantTiming = (): Timing => ({
  animMs: 0,
  fallRollMs: 0,
  fallHangMs: 0,
  fallDropMs: 0,
  splashAt: 0.22,
  splashSec: 0.85,
});

describe('Session：输入门禁', () => {
  it('ready 状态接受移动', () => {
    const s = new Session(lv1(), 0, 0, instantTiming());
    s.update(0);
    const evs = s.dispatch(moveAction('left'));
    assert.deepEqual(kinds(evs), ['roll']);
    assert.equal(s.state, 'ready'); // 零时长动画立即落定
    assert.equal(s.moves, 1);
  });
  it('rolling 期间忽略移动（animMs>0 时）', () => {
    const s = new Session(lv1(), 0, 0);
    s.update(0);
    s.dispatch(moveAction('left'));
    assert.equal(s.state, 'rolling');
    assert.deepEqual(s.dispatch(moveAction('left')), []);
    assert.equal(s.moves, 1);
  });
  it('won 状态移动返回空，undo 仍可用', () => {
    const s = new Session(lv1(), 0, 0, instantTiming());
    s.update(0);
    const sol = solve(s.game.board)!;
    for (const d of sol.path) s.dispatch(moveAction(d));
    assert.equal(s.state, 'won');
    assert.deepEqual(s.dispatch(moveAction('left')), []);
    const evs = s.dispatch(UNDO);
    assert.deepEqual(kinds(evs), ['undo']);
    assert.equal(s.state, 'ready');
  });
  it('falling 期间 undo / restart / move 全部忽略', () => {
    const s = new Session(lv1(), 0, 0, instantTiming());
    s.update(0);
    s.dispatch(moveAction('down')); // 出界 → 掉落
    assert.equal(s.state, 'ready'); // 零时长掉落立即完成
    const s2 = new Session(lv1(), 0, 0);
    s2.update(0);
    s2.dispatch(moveAction('down'));
    assert.equal(s2.state, 'falling');
    assert.deepEqual(s2.dispatch(moveAction('left')), []);
    assert.deepEqual(s2.dispatch(UNDO), []);
    assert.deepEqual(s2.dispatch(RESTART), []);
  });
});

describe('Session：掉落时间轴', () => {
  it('完整走完 翻滚→悬空→下坠→水花→重开', () => {
    const s = new Session(lv1(), 0, 0);
    s.update(0);
    const evs1 = s.dispatch(moveAction('down')); // blocked → 开始掉落
    assert.deepEqual(kinds(evs1), ['roll', 'fallStart']);
    assert.equal(s.state, 'falling');

    assert.deepEqual(s.update(80), []); // 翻滚阶段（0..160）
    assert.deepEqual(s.update(200), []); // 悬空阶段（160..230）
    assert.deepEqual(kinds(s.update(300)), ['whoosh']); // 进入下坠
    const evs = s.update(400); // p≈0.386 ≥ 0.22 → 水花
    const splash = evs.find((e) => e.kind === 'splash');
    assert.ok(splash && splash.kind === 'splash');
    assert.deepEqual(s.update(500), []); // 已炸过水花，不重复

    const evsEnd = s.update(1000); // p≥1 → 重开
    assert.deepEqual(kinds(evsEnd), ['fell']);
    assert.equal(s.state, 'ready');
    assert.equal(s.moves, 0); // 已重开
    assert.equal(s.canUndo, false);
  });
  it('零时长模式不产生水花事件，直接落定', () => {
    const s = new Session(lv1(), 0, 0, instantTiming());
    s.update(0);
    // fast 模式跳过整个掉落表现（与旧行为一致），水花只在真实时长下出现
    assert.deepEqual(kinds(s.dispatch(moveAction('down'))), ['roll', 'fallStart', 'fell']);
    assert.equal(s.state, 'ready');
  });
  it('水花事件坐标在落点中心', () => {
    // 固定地图，不随关卡数据变动：出生 (2,2)，向下出界
    const board = parseLevel({ id: 0, name: 'sp', map: ['###', '###', '##B'] });
    const s = new Session(board, 0, 0);
    s.update(0);
    // 翻滚终点 lyingY 占 (2,3)(2,4) → box 中心 x=2.5, y=4
    s.dispatch(moveAction('down'));
    const evs = s.update(400); // p≈0.386 ≥ 0.22 → 水花
    const splash = evs.find((e) => e.kind === 'splash');
    assert.ok(splash && splash.kind === 'splash');
    assert.ok(Math.abs(splash.x - 2.5) < 1e-9);
    assert.ok(Math.abs(splash.y - 4) < 1e-9);
  });
  it('半悬空搭在板内洞上不触发掉落，直接落定', () => {
    const board = parseLevel({ id: 0, name: 'half', map: ['##.', '###', '##B'] });
    const s = new Session(board, 0, 0, instantTiming());
    s.update(0);
    // 向上翻后一格悬在洞上：只有 roll 事件，没有 fallStart / fell
    const evs = s.dispatch(moveAction('up'));
    assert.deepEqual(kinds(evs), ['roll']);
    assert.equal(s.state, 'ready');
    assert.equal(s.moves, 1);
  });
  it('脆格先碎再掉（crack 在 roll 之前）', () => {
    // 构造：出生上方滚两步后竖立压脆格
    const board = parseLevel({ id: 0, name: 't', map: ['##x##', '#####', '#####', '##B##'] });
    const s = new Session(board, 0, 0, instantTiming());
    s.update(0);
    s.dispatch(moveAction('up'));
    const evs = s.dispatch(moveAction('up')); // 竖立压脆格 → crack + 掉落
    assert.deepEqual(kinds(evs), ['crack', 'roll', 'fallStart', 'fell']);
  });
});

describe('Session：失败待复活（autoRestartOnFall=false）', () => {
  it('落水后停在 failed，不自动重开、Game 状态未被污染', () => {
    const s = new Session(lv1(), 0, 0, instantTiming(), false);
    s.update(0);
    const before = { ...s.game.block }; // 出生姿态（moves=0）

    s.dispatch(moveAction('down')); // 出生点向下出界 → 落水
    assert.equal(s.state, 'failed');
    // 失败那一步没有写入 Game：方块仍在落水前的位置、步数不变
    assert.deepEqual(s.game.block, before);
    assert.equal(s.moves, 0);
  });

  it('failed 期间移动/撤销被忽略，但 restart 可用于"重开本关"', () => {
    const s = new Session(lv1(), 0, 0, instantTiming(), false);
    s.update(0);
    s.dispatch(moveAction('down'));
    assert.equal(s.state, 'failed');
    assert.deepEqual(s.dispatch(moveAction('left')), []);
    assert.deepEqual(s.dispatch(UNDO), []);
    const evs = s.dispatch(RESTART);
    assert.deepEqual(kinds(evs), ['restart']);
    assert.equal(s.state, 'ready');
    assert.equal(s.moves, 0);
  });

  it('revive 原地续玩：回到 ready，方块与步数保持失败前状态', () => {
    const s = new Session(lv1(), 0, 0, instantTiming(), false);
    s.update(0);
    // 先走一步有效移动，构造"失败前已有进度"的场景
    s.dispatch(moveAction('left'));
    const before = { ...s.game.block };
    const movesBefore = s.moves;
    // 从当前位置找一个会出界的方向触发落水
    const escape = (['up', 'down', 'left', 'right'] as const).find((d) => !s.game.canMove(d));
    assert.ok(escape, '应存在一个走不通的方向');
    s.dispatch(moveAction(escape));
    assert.equal(s.state, 'failed');

    s.revive();
    assert.equal(s.state, 'ready');
    assert.deepEqual(s.game.block, before);
    assert.equal(s.moves, movesBefore);
    // 复活后重新可操作：沿刚才失败的反方向或任意可走方向应产生 roll
    const ok = (['up', 'down', 'left', 'right'] as const).find((d) => s.game.canMove(d));
    assert.ok(ok && kinds(s.dispatch(moveAction(ok))).includes('roll'));
  });

  it('revive 在非 failed 状态是空操作', () => {
    const s = new Session(lv1(), 0, 0, instantTiming(), false);
    s.update(0);
    s.revive();
    assert.equal(s.state, 'ready');
  });

  it('真实时长下落水也停在 failed（end 帧发 fell 后不重开）', () => {
    const s = new Session(lv1(), 0, 0, undefined, false);
    s.update(0);
    s.dispatch(moveAction('down'));
    // 一次推进到末帧会同时补发 whoosh/splash/fell；只关心 fell 与最终状态
    const all = kinds(s.update(1000));
    assert.ok(all.includes('fell'), `应含 fell，实际 ${all}`);
    assert.equal(s.state, 'failed');
    assert.equal(s.moves, 0);
  });
});

describe('Session：过关', () => {
  it('动画结束时才发 win 事件', () => {
    const s = new Session(lv1(), 0, 0);
    let t = 0;
    s.update(t);
    const sol = solve(s.game.board)!;
    for (let i = 0; i < sol.path.length - 1; i++) {
      s.dispatch(moveAction(sol.path[i]));
      t += 200; // rolling 期间 dispatch 会被门禁拒绝，必须先走完动画
      s.update(t);
    }
    // 最后一走：进入 rolling，win 还没发
    const evs = s.dispatch(moveAction(sol.path.at(-1)!));
    assert.deepEqual(kinds(evs), ['roll']);
    assert.equal(s.state, 'rolling');
    // 动画结束帧才发 win
    const evs2 = s.update(t + 200);
    const win = evs2.find((e) => e.kind === 'win');
    assert.ok(win && win.kind === 'win' && win.moves === sol.path.length);
    assert.equal(s.state, 'won');
  });
});

describe('Session：暂停（广告挂起）', () => {
  it('暂停期间 update 冻结、dispatch 拒绝，恢复后从冻结点续播', () => {
    const s = new Session(lv1(), 0, 0);
    s.update(0);
    s.dispatch(moveAction('left')); // 动画起点 0
    s.update(50); // 动画走到 50ms
    s.pause(1000); // 广告开始
    assert.deepEqual(s.update(1500), []); // 冻结：不推进任何状态
    assert.deepEqual(s.dispatch(moveAction('left')), []); // 广告期间操作无效
    s.resume(2000); // 广告结束：时间基准锚回冻结点
    s.update(2050); // 有效动画时间 100ms → 仍在滚动
    assert.equal(s.state, 'rolling');
    s.update(2150); // 有效 200ms → 动画结束
    assert.equal(s.state, 'ready');
  });
});

describe('Session：loadLevel 重置', () => {
  it('换关清空步数与状态', () => {
    const s = new Session(lv1(), 0, 0, instantTiming());
    s.update(0);
    s.dispatch(moveAction('left'));
    s.loadLevel(2, lv1(), 9);
    assert.equal(s.levelIndex, 2);
    assert.equal(s.moves, 0);
    assert.equal(s.state, 'ready');
    assert.equal(s.canUndo, false);
  });
});
