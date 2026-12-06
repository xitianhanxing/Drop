import test from 'node:test';
import assert from 'node:assert/strict';

import { PokiPlatform } from '../src/adapters/platform/poki';
import type { PokiSDKApi } from '../src/adapters/platform/poki';

/**
 * Poki SDK 事件状态机回归。
 * 这些正是 Poki QA 会检查的点：不连续重复、第一次输入才 start、
 * 关卡结束 stop、广告期间不发任何事件、hooks 成对。
 */

interface FakeWindow {
  PokiSDK?: PokiSDKApi;
  location: { search: string };
  setTimeout: (cb: () => void, ms: number) => ReturnType<typeof setTimeout>;
}

const globalRef = globalThis as unknown as { window?: unknown };
const realWindow = globalRef.window;

function installWindow(fake: FakeWindow): void {
  globalRef.window = fake;
}

function restoreWindow(): void {
  globalRef.window = realWindow;
}

function fakeWindow(sdk?: PokiSDKApi, search = ''): FakeWindow {
  return {
    ...(sdk ? { PokiSDK: sdk } : {}),
    location: { search },
    setTimeout: (cb, ms) => setTimeout(cb, ms),
  };
}

function makeSdk(log: string[], initFails = false): PokiSDKApi {
  return {
    init: async () => {
      log.push('init');
      if (initFails) throw new Error('SDK unavailable');
    },
    gameLoadingFinished: () => {
      log.push('gameLoadingFinished');
    },
    gameplayStart: () => {
      log.push('gameplayStart');
    },
    gameplayStop: () => {
      log.push('gameplayStop');
    },
    commercialBreak: async (onStart?: () => void) => {
      log.push('commercialBreak');
      onStart?.();
    },
  };
}

const sdkCalls = (log: string[]): string[] =>
  log.filter((x) =>
    ['init', 'gameLoadingFinished', 'gameplayStart', 'gameplayStop', 'commercialBreak'].includes(x),
  );

test('拿不到 SDK 时完全降级：不发事件、showAd 返回 false', async () => {
  const log: string[] = [];
  installWindow(fakeWindow(undefined, '?nosdk=1'));
  try {
    const platform = new PokiPlatform();
    await platform.init();
    platform.gameLoadingFinished();
    platform.gameplayStart();
    platform.gameplayStop();
    const opened = platform.showAd('interstitial', { onOpen() {}, onClose() {} });
    assert.equal(opened, false);
    assert.deepEqual(log, []);
  } finally {
    restoreWindow();
  }
});

test('init 失败也继续游戏，但不再发任何 SDK 事件', async () => {
  const log: string[] = [];
  installWindow(fakeWindow(makeSdk(log, true)));
  try {
    const platform = new PokiPlatform();
    await platform.init();
    platform.gameplayStart();
    assert.equal(platform.showAd('interstitial', { onOpen() {}, onClose() {} }), false);
    assert.deepEqual(log, ['init']);
  } finally {
    restoreWindow();
  }
});

test('init 未就绪时事件排队，就绪后按序 flush', async () => {
  const log: string[] = [];
  const gate: { release?: () => void } = {};
  const base = makeSdk(log);
  const sdk: PokiSDKApi = {
    ...base,
    init: () =>
      new Promise<void>((resolve) => {
        log.push('init');
        gate.release = resolve;
      }),
  };
  installWindow(fakeWindow(sdk));
  try {
    const platform = new PokiPlatform();
    const pending = platform.init();
    // 真实时序：init() 内第一个 await 还没回来，sdk 尚未赋值，事件必须先排队而不是被丢弃
    platform.gameLoadingFinished();
    platform.gameplayStart();
    assert.deepEqual(log, []);
    await Promise.resolve(); // 让 init() 走到 sdk.init()，但故意不 resolve
    assert.deepEqual(log, ['init']);
    assert.ok(gate.release);
    gate.release();
    await pending;
    assert.deepEqual(log, ['init', 'gameLoadingFinished', 'gameplayStart']);
  } finally {
    restoreWindow();
  }
});

test('start/stop 去重、广告期间静默、hooks 成对、广告后重新 start', async () => {
  const log: string[] = [];
  installWindow(fakeWindow(makeSdk(log)));
  try {
    const platform = new PokiPlatform();
    await platform.init();

    platform.gameLoadingFinished();
    platform.gameLoadingFinished(); // 只发一次
    platform.gameplayStart();
    platform.gameplayStart(); // 连续 start 被吞
    platform.gameplayStop();
    platform.gameplayStop(); // 连续 stop 被吞

    let openCount = 0;
    let closeCount = 0;
    const opened = platform.showAd('interstitial', {
      onOpen: () => {
        openCount++;
      },
      onClose: () => {
        closeCount++;
      },
    });
    assert.equal(opened, true);
    platform.gameplayStart(); // 广告期间不允许发事件
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.ok(openCount >= 1);
    assert.equal(closeCount, 1);
    assert.deepEqual(sdkCalls(log), [
      'init',
      'gameLoadingFinished',
      'gameplayStart',
      'gameplayStop',
      'commercialBreak',
    ]);

    platform.gameplayStart(); // 玩家明确继续 → 重新进入 gameplay
    assert.equal(log.at(-1), 'gameplayStart');
  } finally {
    restoreWindow();
  }
});
