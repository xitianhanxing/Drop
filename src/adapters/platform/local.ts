import type { AdHooks, AdPlacement, Platform } from '../../ports/platform';

/**
 * 本地空平台：不接任何 SDK，广告请求一律返回"无广告"。
 * 上独立站时替换为 gamemonetize.ts / crazygames.ts，组装层只改一行。
 */
export class LocalPlatform implements Platform {
  readonly id = 'local';

  async init(): Promise<void> {
    // 本地无 SDK
  }

  showAd(_placement: AdPlacement, _hooks: AdHooks): boolean {
    return false;
  }
}
