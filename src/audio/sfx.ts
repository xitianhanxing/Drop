/**
 * 程序化音效引擎。
 *
 * 全部声音用 Web Audio 实时合成，不加载任何音频文件。三个理由：
 *  1) 体积 —— 零资源字节。海外门户对包体卡得很死（Poki 建议 5–8MB），
 *     一段像样的木块音效 mp3 也要几十 KB，十几个音加起来就上百 KB；
 *  2) 合规 —— Poki 禁止游戏发起任何外部请求，纯合成天然没有网络请求；
 *  3) 手感 —— 每次滚动的音高、声像可以随方向随机微调。同一段采样连点十次
 *     会变成机关枪，合成音不会。
 *
 * 使用方式：第一次用户交互时调用 unlock()（浏览器自动播放策略要求），
 * 之后直接调 play 系列方法即可，未解锁时所有方法静默返回。
 */

type Dir = 'left' | 'right' | 'up' | 'down';

const STORE_KEY = 'block-roll.muted.v1';
const MASTER_GAIN = 0.72;

/**
 * 页面可见性源。浏览器用 document，微信小游戏用 wx.onHide/onShow。
 * 注入而非直接读全局，让音频层能在无 DOM 的环境里原样复用。
 */
export interface VisibilitySource {
  addListener(fn: (hidden: boolean) => void): void;
}

const browserVisibility: VisibilitySource = {
  addListener(fn) {
    document.addEventListener('visibilitychange', () => fn(document.hidden));
  },
};

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;
  /** 广告期间被强制静音，与用户主动静音分开记录，免得互相覆盖 */
  private ducked = false;
  private lastRollAt = 0;

  constructor(private visibility: VisibilitySource = browserVisibility) {
    try {
      this.muted = localStorage.getItem(STORE_KEY) === '1';
    } catch {
      // 隐私模式下读不了，按默认开启处理
    }
    this.visibility.addListener((hidden) => {
      if (!this.ctx) return;
      // 切到后台就挂起，省电；回来时由下一次手势里的 unlock() 恢复
      if (hidden) void this.ctx.suspend();
      else if (!this.muted) void this.ctx.resume();
    });
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /**
   * 建上下文 / 恢复上下文。必须在用户手势里调用，否则 Chrome 会把上下文
   * 挂在 suspended 上，之后所有调度都不发声。
   * 可重复调用，成本极低。
   */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return; // 极端老环境，直接放弃音效，不影响游玩

      const ctx = new Ctor();
      const master = ctx.createGain();
      // 压缩器兜底：通关琶音和滚动音叠在一起时不会削波
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 6;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      master.gain.value = this.muted ? 0 : MASTER_GAIN;
      master.connect(comp).connect(ctx.destination);

      this.ctx = ctx;
      this.master = master;
      this.noise = this.makeNoise(ctx);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try {
      localStorage.setItem(STORE_KEY, m ? '1' : '0');
    } catch {
      // 写不进去也不影响本次会话
    }
    this.applyGain();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** 接广告 SDK 时调用：广告播放期间不允许有游戏声音 */
  pauseForAd(): void {
    this.ducked = true;
    this.applyGain();
  }

  resumeFromAd(): void {
    this.ducked = false;
    this.applyGain();
    this.unlock();
  }

  /* ---------------- 对外音效 ---------------- */

  /** 滚动：起转的摩擦噪声 + 压下去的木腔低频 + 落定的轻撞 */
  roll(dir: Dir): void {
    const now = performance.now();
    // 连点保护：40ms 内的重复触发直接丢掉，否则会糊成一片
    if (now - this.lastRollAt < 40) return;
    this.lastRollAt = now;

    const pan = dir === 'left' ? -0.32 : dir === 'right' ? 0.32 : 0;
    // 音高 ±6% 随机，避免同一段声音反复出现
    const k = 1 + (Math.random() * 0.12 - 0.06);

    this.burst({ dur: 0.055, gain: 0.09, freq: 1500 * k, q: 0.9, pan });
    this.blip({ type: 'sine', freq: 172 * k, to: 94 * k, dur: 0.1, gain: 0.22, pan });
    // 动画 150ms，撞击点落在 100ms 附近听感最贴画面
    this.burst({ at: 0.1, dur: 0.05, gain: 0.08, freq: 540 * k, q: 1.2, pan });
    this.blip({ type: 'triangle', freq: 122 * k, to: 76 * k, at: 0.1, dur: 0.05, gain: 0.14, pan });
  }

  /** 前方是洞 / 滚出板外：下坠的气流声，接在落水声之前 */
  fall(): void {
    this.blip({ type: 'sine', freq: 430, to: 88, dur: 0.26, gain: 0.11 });
    this.burst({ dur: 0.24, gain: 0.055, freq: 900, freqTo: 190, q: 0.8 });
  }

  /** 落水：宽频噪声从高处扫下来（溅起）+ 一层闷响（砸进水里） */
  splash(): void {
    this.burst({ dur: 0.34, gain: 0.14, freq: 2400, freqTo: 300, q: 0.55 });
    this.burst({ at: 0.02, dur: 0.24, gain: 0.075, freq: 780, freqTo: 240, q: 1.1 });
    this.blip({ type: 'sine', freq: 172, to: 58, dur: 0.22, gain: 0.17 });
  }

  /** 竖立压上脆格：碎裂。三段短噪声 + 一层下坠的闷响 */
  crack(): void {
    for (let i = 0; i < 3; i++) {
      this.burst({
        at: i * 0.034,
        dur: 0.05,
        gain: 0.085 - i * 0.02,
        freq: 2700 - i * 520,
        q: 2.4,
      });
    }
    this.blip({ type: 'sine', freq: 124, to: 58, dur: 0.13, gain: 0.17 });
  }

  /** 踩下开关、机关桥展开。delay 秒后起音（用音频时钟排程，不占主线程定时器） */
  switchOn(delay = 0): void {
    this.blip({ type: 'square', freq: 72, to: 52, dur: 0.09, gain: 0.09, at: delay });
    this.burst({ dur: 0.07, gain: 0.06, freq: 720, q: 1, at: delay });
    this.blip({ type: 'triangle', freq: 659.25, at: delay + 0.06, dur: 0.16, gain: 0.12 });
    this.blip({ type: 'triangle', freq: 987.77, at: delay + 0.16, dur: 0.24, gain: 0.1 });
  }

  /** 撤销：反向的短滑音，暗示"退回去" */
  undo(): void {
    this.blip({ type: 'triangle', freq: 520, to: 262, dur: 0.13, gain: 0.11 });
    this.burst({ dur: 0.1, gain: 0.04, freq: 820, freqTo: 300, q: 0.9 });
  }

  /** 重来：一声下沉的呼气 */
  restart(): void {
    this.blip({ type: 'sine', freq: 310, to: 148, dur: 0.18, gain: 0.09 });
    this.burst({ dur: 0.16, gain: 0.045, freq: 1200, freqTo: 320, q: 0.7 });
  }

  /** 通关：四音上行 + 低音铺底 + 尾音闪光。整段只在这里出现，不容易听腻 */
  win(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.blip({ type: 'triangle', freq: f, at: i * 0.085, dur: 0.34, gain: 0.15 });
      this.blip({ type: 'sine', freq: f * 2, at: i * 0.085, dur: 0.2, gain: 0.045 });
    });
    this.blip({ type: 'sine', freq: 130.81, at: 0.02, dur: 0.7, gain: 0.09 });
    this.burst({ at: 0.33, dur: 0.45, gain: 0.04, freq: 5400, q: 0.7, filter: 'highpass' });
  }

  /** 界面按钮的轻点 */
  click(): void {
    this.blip({ type: 'sine', freq: 1560, dur: 0.032, gain: 0.045 });
  }

  /* ---------------- 合成底层 ---------------- */

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    const target = this.muted || this.ducked ? 0 : MASTER_GAIN;
    const g = this.master.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    // 15ms 时间常数，静音切换不会有咔哒声
    g.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  /** 1 秒白噪声，所有打击声复用同一份，避免每次新建 buffer */
  private makeNoise(ctx: AudioContext): AudioBuffer {
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** 指数包络：起音极快、指数衰减，接近真实的撞击 */
  private env(g: GainNode, t0: number, peak: number, attack: number, dur: number): void {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0005), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  private blip(o: {
    type?: OscillatorType;
    freq: number;
    to?: number;
    at?: number;
    dur?: number;
    gain?: number;
    pan?: number;
  }): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;

    const t0 = ctx.currentTime + (o.at ?? 0);
    const dur = o.dur ?? 0.15;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to !== undefined && o.to !== o.freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(o.to, 20), t0 + dur);
    }
    this.env(g, t0, o.gain ?? 0.15, 0.004, dur);

    osc.connect(g);
    this.output(g, master, o.pan);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private burst(o: {
    at?: number;
    dur?: number;
    gain?: number;
    freq?: number;
    freqTo?: number;
    q?: number;
    filter?: BiquadFilterType;
    pan?: number;
  }): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noise) return;

    const t0 = ctx.currentTime + (o.at ?? 0);
    const dur = o.dur ?? 0.1;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;

    const f = ctx.createBiquadFilter();
    f.type = o.filter ?? 'bandpass';
    f.frequency.setValueAtTime(o.freq ?? 1200, t0);
    if (o.freqTo !== undefined) {
      f.frequency.exponentialRampToValueAtTime(Math.max(o.freqTo, 40), t0 + dur);
    }
    f.Q.value = o.q ?? 1;

    const g = ctx.createGain();
    this.env(g, t0, o.gain ?? 0.1, 0.002, dur);

    src.connect(f).connect(g);
    this.output(g, master, o.pan);
    // 随机起始位置，同一个 buffer 复用时不会听出循环
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  /** 接声像（老浏览器没有 StereoPanner 就直连），再接到 master */
  private output(g: GainNode, master: GainNode, pan?: number): void {
    const ctx = this.ctx;
    if (pan && ctx && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p).connect(master);
      return;
    }
    g.connect(master);
  }
}
