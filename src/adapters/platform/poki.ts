/**
 * Poki 平台适配器：SDK 生命周期事件 + 插屏广告。
 *
 * 设计要点：
 *  - SDK 由 index.html 的官方 script 引入（构建里唯一的外部请求，Poki 自身 CSP 例外）。
 *  - 拿不到 window.PokiSDK（本地开发 / 离线 / 非 Poki 域名）或 init 失败时整体降级成
 *    "无广告"，行为等同 LocalPlatform：同一份构建既能投稿给 Poki，也能本地直接打开。
 *  - 事件状态机保证 gameplayStart / gameplayStop 不会连续重复，广告期间不发任何事件。
 *  - 只实现插屏（关卡切换）；本游戏没有激励视频入口，不实现 rewardedBreak。
 */
import type { AdHooks, AdPlacement, Platform } from '../../ports/platform';

/** 官方 HTML5 SDK 用到的最小接口（其余方法按需再补） */
export interface PokiSDKApi {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(onStart?: () => void): Promise<void>;
}

declare global {
  interface Window {
    PokiSDK?: PokiSDKApi;
  }
}

/** head 里的 defer 脚本可能比模块脚本晚就绪；最多等 2s，绝不阻塞游戏启动 */
const SDK_WAIT_MS = 2000;
const SDK_POLL_MS = 50;

function waitForSdk(): Promise<PokiSDKApi | null> {
  // 本地预览 / 自动化测试用 ?nosdk=1 直接跳过 SDK，不等 2s 轮询
  if (window.location?.search.includes('nosdk')) return Promise.resolve(null);
  if (window.PokiSDK) return Promise.resolve(window.PokiSDK);
  return new Promise((resolve) => {
    let waited = 0;
    const tick = (): void => {
      if (window.PokiSDK) {
        resolve(window.PokiSDK);
        return;
      }
      waited += SDK_POLL_MS;
      if (waited >= SDK_WAIT_MS) {
        resolve(null);
        return;
      }
      window.setTimeout(tick, SDK_POLL_MS);
    };
    window.setTimeout(tick, SDK_POLL_MS);
  });
}

export class PokiPlatform implements Platform {
  readonly id = 'poki';

  private sdk: PokiSDKApi | null = null;
  private ready = false;
  private degraded = false;
  private queue: Array<() => void> = [];
  private playing = false;
  private inAd = false;
  private loadingReported = false;

  async init(): Promise<void> {
    const sdk = await waitForSdk();
    if (!sdk) {
      this.degraded = true;
      this.queue.length = 0;
      return;
    }
    this.sdk = sdk;
    try {
      await sdk.init();
      this.ready = true;
    } catch {
      // 官方要求：init 失败也照常加载游戏，只是不再尝试 SDK 事件
      this.ready = true;
      this.degraded = true;
    }
    this.flush();
  }

  /** 加载完成事件，整局只发一次 */
  gameLoadingFinished(): void {
    if (this.loadingReported) return;
    this.loadingReported = true;
    this.send((sdk) => sdk.gameLoadingFinished());
  }

  /** 玩家第一次输入，或从暂停 / 广告回到游玩时调用；重复调用由状态机吞掉 */
  gameplayStart(): void {
    if (this.playing || this.inAd) return;
    this.playing = true;
    this.send((sdk) => sdk.gameplayStart());
  }

  /** 关卡结束、暂停、打开菜单等任何 gameplay 中断时调用 */
  gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.send((sdk) => sdk.gameplayStop());
  }

  /**
   * 从通关面板进入下一关前请求插屏。
   * 返回 true 表示流程已被 SDK 接管，onOpen / onClose 必然成对出现。
   */
  showAd(placement: AdPlacement, hooks: AdHooks): boolean {
    if (placement !== 'interstitial' || this.inAd || this.degraded || !this.sdk) return false;

    // 广告属于 gameplay 中断：先停事件，再冻结时间轴与音效
    this.gameplayStop();
    this.inAd = true;
    hooks.onOpen(); // 立即冻结，不管 SDK 最终是否真的展示广告

    const sdk = this.sdk;
    const finish = (): void => {
      if (!this.inAd) return; // SDK 同时 resolve/reject 时只恢复一次
      this.inAd = false;
      hooks.onClose(false);
    };
    const fire = (): void => {
      if (this.degraded) {
        finish();
        return;
      }
      try {
        // 广告真正开始时再兜底一次静音/冻结（hooks.onOpen 幂等）
        void sdk.commercialBreak(() => hooks.onOpen()).then(finish, finish);
      } catch {
        finish();
      }
    };

    if (!this.ready) this.queue.push(fire);
    else fire();
    return true;
  }

  /** SDK 事件统一出口：未就绪先排队（此时 sdk 可能还没赋值）；SDK 抛错不能影响游戏主流程 */
  private send(fn: (sdk: PokiSDKApi) => void): void {
    if (this.degraded) return;
    if (!this.ready) {
      this.queue.push(() => this.send(fn));
      return;
    }
    if (!this.sdk) return;
    try {
      fn(this.sdk);
    } catch {
      // 忽略：本地 mock / 旧版 SDK 缺方法都不该让游戏崩
    }
  }

  private flush(): void {
    const tasks = this.queue.splice(0);
    for (const task of tasks) task();
  }
}
