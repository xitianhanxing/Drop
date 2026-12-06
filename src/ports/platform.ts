/**
 * 平台能力端口（对接外部 SDK 的唯一通道）。
 * 广告、云存档、排行榜都从这里走；本地空实现见 adapters/platform/local.ts，
 * 上 GameMonetize / CrazyGames 时新增一个 adapter 实现、组装层换一行即可。
 */

export type AdPlacement = 'interstitial' | 'rewarded';

export interface AdHooks {
  /** 广告即将展示：暂停游戏与音效 */
  onOpen(): void;
  /** 广告关闭（或加载失败）。completed 仅对激励视频有意义 */
  onClose(completed: boolean): void;
}

export interface Platform {
  readonly id: string;
  /** SDK 初始化。实现方自行兜底，不向调用方抛错 */
  init(): Promise<void>;
  /**
   * 请求展示广告。
   * 返回 false 表示当前无广告可放，调用方直接继续，不触发 hooks；
   * 返回 true 表示已接手流程，onOpen 与 onClose 必然成对出现。
   */
  showAd(placement: AdPlacement, hooks: AdHooks): boolean;
}
