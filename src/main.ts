/**
 * 组装层（composition root）：只负责创建各层实例并把它们接起来，
 * 不含游戏逻辑、不含动画状态、不含 UI 状态。
 * 所有跨模块的副作用都通过 Session 事件流经这里分发。
 */
import './style.css';
import { Sfx } from './audio/sfx';
import { PokiPlatform } from './adapters/platform/poki';
import { AutoPlayer } from './app/autoplay';
import type { Action } from './app/actions';
import { DEFAULT_TIMING, Session } from './app/session';
import type { SessionEvent, Timing } from './app/session';
import { Progress } from './app/progress';
import { parseLevel } from './core/level';
import { LEVELS } from './core/levels';
import { solve } from './core/solver';
import { themeFor } from './data/themes';
import { attachButtons } from './input/buttons';
import { attachKeyboard } from './input/keyboard';
import { attachSwipe } from './input/pointer';
import { Renderer } from './render/renderer';
import { Hud } from './ui/hud';
import { Overlay } from './ui/overlay';
import { SoundToggle } from './ui/sound-toggle';
import { SwipeIndicator } from './ui/swipe-indicator';
import { SwipeTip } from './ui/swipe-tip';
import { $ } from './ui/dom';

/* ---------- 启动参数 ---------- */

const params = new URLSearchParams(window.location.search);
/** 跳过全部动画，供自动化测试与录屏使用（不依赖 rAF 推进状态） */
const FAST = params.has('fast');
/** ?slow=N 把掉落动画放慢 N 倍，游玩节奏不受影响 */
const SLOW = Math.max(1, Number(params.get('slow') ?? 1) || 1);

const TIMING: Timing = FAST
  ? { ...DEFAULT_TIMING, animMs: 0, fallRollMs: 0, fallHangMs: 0, fallDropMs: 0 }
  : {
      ...DEFAULT_TIMING,
      fallRollMs: Math.round(DEFAULT_TIMING.fallRollMs * SLOW),
      fallHangMs: Math.round(DEFAULT_TIMING.fallHangMs * SLOW),
      fallDropMs: Math.round(DEFAULT_TIMING.fallDropMs * SLOW),
      splashSec: DEFAULT_TIMING.splashSec * SLOW,
    };

/* ---------- 实例组装 ---------- */

const canvas = $<HTMLCanvasElement>('#game');
const stage = $<HTMLElement>('.stage');
const renderer = new Renderer(canvas);
const sfx = new Sfx();
const progress = new Progress();
const platform = new PokiPlatform();
void platform.init();

/** 广告期间锁住全部输入，避免广告播放时游戏还在响应按键 */
let inputBlocked = false;
let firstInputSeen = false;

/** gameplayStart 必须在玩家第一次输入时发，不能在加载时发 */
function noteFirstInput(): void {
  if (firstInputSeen) return;
  firstInputSeen = true;
  platform.gameplayStart();
}
window.addEventListener('pointerdown', noteFirstInput, { passive: true });
window.addEventListener('keydown', noteFirstInput);

const hud = new Hud();
const overlay = new Overlay();
const soundToggle = new SoundToggle(progress.muted);
const indicator = new SwipeIndicator();
const swipeTip = new SwipeTip(progress);

const firstDef = LEVELS[0];
const firstBoard = parseLevel(firstDef);
const session = new Session(firstBoard, 0, 0, TIMING);
const autoplay = new AutoPlayer(handleAction, () => session.state, FAST ? 30 : 190);

/* ---------- 关卡装载 ---------- */

function loadLevel(i: number): void {
  const index = Math.max(0, Math.min(LEVELS.length - 1, i));
  const def = LEVELS[index];
  const board = parseLevel(def);
  const sol = solve(board);
  session.loadLevel(index, board, sol ? sol.moves : 0);
  renderer.setLevel(board, themeFor(def.id));
  overlay.hideWin();
  stage.removeAttribute('aria-busy');
  syncHud();
}

function gotoLevel(i: number): void {
  autoplay.stop();
  // 广告是唯一异步关口：SDK 接管时先暂停游戏与音效，关掉后再装关卡。
  // 本地平台永远返回 false，直接继续。
  const opened = platform.showAd('interstitial', {
    onOpen: () => {
      inputBlocked = true;
      session.pause();
      sfx.pauseForAd();
    },
    onClose: () => {
      inputBlocked = false;
      session.resume();
      sfx.resumeFromAd();
      // 广告结束且玩家明确点了"下一关"，重新进入 gameplay
      platform.gameplayStart();
      loadLevel(i);
    },
  });
  if (!opened) {
    platform.gameplayStart();
    loadLevel(i);
  }
}

/* ---------- HUD ---------- */

function syncHud(): void {
  const def = LEVELS[session.levelIndex];
  hud.update({
    levelText: `第 ${session.levelIndex + 1} / ${LEVELS.length} 关`,
    levelName: def.name,
    moves: session.moves,
    best: session.optimal > 0 ? session.optimal : null,
    canUndo: session.canUndo,
  });
}

/* ---------- 事件 → 表现 ---------- */

function handleEvent(ev: SessionEvent): void {
  switch (ev.kind) {
    case 'roll':
      sfx.roll(ev.dir);
      break;
    case 'switch':
      // 开关音在方块压上开关之后一点再响，用音频时钟排程
      sfx.switchOn(FAST ? 0 : 0.13);
      break;
    case 'crack':
      sfx.crack();
      break;
    case 'fallStart':
      stage.setAttribute('aria-busy', 'true');
      break;
    case 'whoosh':
      sfx.fall();
      break;
    case 'splash':
      sfx.splash();
      break;
    case 'fell':
      stage.removeAttribute('aria-busy');
      overlay.hideWin();
      overlay.showToast('掉进水里了 · 重新开始');
      syncHud();
      break;
    case 'win': {
      const def = LEVELS[session.levelIndex];
      // 关卡结束属于 gameplay 中断，必须先停事件再弹面板
      platform.gameplayStop();
      progress.recordBest(def.id, ev.moves);
      const isLast = session.levelIndex === LEVELS.length - 1;
      overlay.showWin(
        `用 ${ev.moves} 步完成 · 最优 ${session.optimal} 步`,
        isLast ? '回到第一关' : '下一关',
      );
      sfx.win();
      syncHud();
      break;
    }
    case 'undo':
      sfx.undo();
      overlay.hideWin();
      syncHud();
      break;
    case 'restart':
      sfx.restart();
      overlay.hideWin();
      syncHud();
      break;
  }
}

/* ---------- Action 分发（唯一的输入出口） ---------- */

function handleAction(a: Action): void {
  if (inputBlocked) return;
  // 从通关面板撤销 / 重来，等于回到游玩；状态机保证不会连发两次 start
  if (a.type === 'undo' || a.type === 'restart') platform.gameplayStart();
  if (a.type === 'toggleSound') {
    const muted = sfx.toggleMute();
    progress.setMuted(muted);
    soundToggle.set(muted);
    if (!muted) sfx.click();
    return;
  }
  if (a.type === 'nextLevel') {
    const isLast = session.levelIndex === LEVELS.length - 1;
    gotoLevel(isLast ? 0 : session.levelIndex + 1);
    return;
  }
  for (const ev of session.dispatch(a)) handleEvent(ev);
  syncHud();
}

/* ---------- 输入源（只产出 Action） ---------- */

attachKeyboard(handleAction);
attachButtons(handleAction);
attachSwipe(stage, indicator, handleAction, {
  isBlocked: () => session.state === 'won' || session.state === 'falling',
  onGestureUsed: () => swipeTip.dismiss(),
});

/* ---------- 音频上下文唤醒 ---------- */

// 浏览器要求音频必须由用户手势启动；切后台回来或系统中断后，下一次操作自动恢复
const wakeAudio = (): void => sfx.unlock();
window.addEventListener('pointerdown', wakeAudio, { passive: true });
window.addEventListener('keydown', wakeAudio);

/* ---------- 渲染循环 ---------- */

function frame(now: number): void {
  for (const ev of session.update(now)) handleEvent(ev);
  renderer.draw(session.view(), now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => renderer.resize()).observe(canvas);

const requested = Number(params.get('level') ?? '1');
loadLevel(Number.isFinite(requested) ? requested - 1 : 0);
platform.gameLoadingFinished();
if (params.has('play')) autoplay.start(session.game.board);

// Poki 里游戏在 iframe 中，方向键 / 空格 / 滚轮会带着父页面滚动
window.addEventListener('keydown', (ev) => {
  if (['ArrowDown', 'ArrowUp', ' '].includes(ev.key)) ev.preventDefault();
});
window.addEventListener('wheel', (ev) => ev.preventDefault(), { passive: false });

requestAnimationFrame(frame);
