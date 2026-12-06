"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key2, value) => key2 in obj ? __defProp(obj, key2, { enumerable: true, configurable: true, writable: true, value }) : obj[key2] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __publicField = (obj, key2, value) => __defNormalProp(obj, typeof key2 !== "symbol" ? key2 + "" : key2, value);

  // src/shims.ts
  var g = globalThis;
  var hasWx = typeof wx !== "undefined";
  function defineGlobal(key2, value) {
    try {
      const desc = Object.getOwnPropertyDescriptor(g, key2);
      if (desc && desc.get && !desc.set) return;
      if (desc && desc.configurable === false) return;
      g[key2] = value;
    } catch (e) {
    }
  }
  var sys = {};
  if (hasWx) {
    try {
      sys = typeof wx.getWindowInfo === "function" ? wx.getWindowInfo() : wx.getSystemInfoSync();
    } catch (e) {
      try {
        sys = wx.getSystemInfoSync();
      } catch (e2) {
      }
    }
  }
  var _a;
  var pixelRatio = (_a = sys.pixelRatio) != null ? _a : 1;
  var _a2;
  var viewportW = (_a2 = sys.windowWidth) != null ? _a2 : 375;
  var _a3;
  var viewportH = (_a3 = sys.windowHeight) != null ? _a3 : 667;
  var screen = { width: viewportW, height: viewportH, dpr: pixelRatio };
  function readLayout() {
    var _a7, _b, _c, _d, _e, _f;
    let safe = null;
    let statusBar = 0;
    try {
      const info = hasWx ? typeof wx.getWindowInfo === "function" ? wx.getWindowInfo() : wx.getSystemInfoSync() : {};
      safe = (_a7 = info.safeArea) != null ? _a7 : null;
      statusBar = (_b = info.statusBarHeight) != null ? _b : 0;
    } catch (e) {
    }
    const top = Math.max(statusBar, (_c = safe == null ? void 0 : safe.top) != null ? _c : 0);
    const bottom = (_d = safe == null ? void 0 : safe.bottom) != null ? _d : viewportH;
    const left = (_e = safe == null ? void 0 : safe.left) != null ? _e : 0;
    const right = (_f = safe == null ? void 0 : safe.right) != null ? _f : viewportW;
    let menu = null;
    try {
      if (hasWx && typeof wx.getMenuButtonBoundingClientRect === "function") {
        const m = wx.getMenuButtonBoundingClientRect();
        if (m && Number.isFinite(m.left) && m.right > m.left && m.bottom > m.top) {
          menu = { left: m.left, right: m.right, top: m.top, bottom: m.bottom };
        }
      }
    } catch (e) {
    }
    if (!menu) {
      menu = { left: viewportW - 92, right: viewportW - 10, top: top + 4, bottom: top + 36 };
    }
    return { left, top, right, bottom, statusBar, menu };
  }
  var layout = readLayout();
  function refreshLayout() {
    Object.assign(layout, readLayout());
    return layout;
  }
  if (!g.window) defineGlobal("window", g);
  defineGlobal("devicePixelRatio", pixelRatio);
  if (g.window && g.window !== g) {
    try {
      g.window.devicePixelRatio = pixelRatio;
    } catch (e) {
    }
  }
  if (!g.performance || typeof g.performance.now !== "function") {
    defineGlobal("performance", { now: () => Date.now() });
  }
  if (typeof g.requestAnimationFrame !== "function") {
    defineGlobal("requestAnimationFrame", (cb) => setTimeout(() => cb(g.performance.now()), 16));
  }
  if (typeof g.cancelAnimationFrame !== "function") {
    defineGlobal("cancelAnimationFrame", (id) => clearTimeout(id));
  }
  defineGlobal("localStorage", {
    getItem(key2) {
      try {
        if (!hasWx || typeof wx.getStorageSync !== "function") return null;
        const v = wx.getStorageSync(key2);
        return v === "" || v === void 0 || v === null ? null : String(v);
      } catch (e) {
        return null;
      }
    },
    setItem(key2, value) {
      try {
        if (hasWx && typeof wx.setStorageSync === "function") wx.setStorageSync(key2, String(value));
      } catch (e) {
      }
    },
    removeItem(key2) {
      try {
        if (hasWx && typeof wx.removeStorageSync === "function") wx.removeStorageSync(key2);
      } catch (e) {
      }
    }
  });
  if (hasWx && typeof wx.createWebAudioContext === "function") {
    const WxAudioContext = function() {
      const ctx2 = wx.createWebAudioContext();
      if (typeof ctx2.createDynamicsCompressor !== "function") {
        ctx2.createDynamicsCompressor = () => {
          const node = ctx2.createGain();
          Object.assign(node, {
            threshold: { value: 0 },
            knee: { value: 0 },
            ratio: { value: 0 },
            attack: { value: 0 },
            release: { value: 0 }
          });
          return node;
        };
      }
      return ctx2;
    };
    defineGlobal("AudioContext", WxAudioContext);
    if (g.window && g.window !== g) {
      try {
        g.window.AudioContext = WxAudioContext;
      } catch (e) {
      }
    }
  }
  function createOffscreenCanvas() {
    return wx.createCanvas();
  }
  var wxVisibility = {
    addListener(fn) {
      var _a7, _b;
      if (!hasWx) return;
      (_a7 = wx.onHide) == null ? void 0 : _a7.call(wx, () => fn(true));
      (_b = wx.onShow) == null ? void 0 : _b.call(wx, () => fn(false));
    }
  };
  function patchCanvas(canvas2, width, height) {
    canvas2.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height
    });
  }

  // src/i18n.ts
  var LANGS = [
    { code: "zh-CN", label: "\u4E2D\u6587\u7B80\u4F53" },
    { code: "en", label: "English" }
  ];
  function isLang(v) {
    return v === "zh-CN" || v === "en";
  }
  function defaultLangFor(platform2) {
    var _a7, _b;
    if (platform2.isWechat) return "zh-CN";
    try {
      const nav = globalThis;
      if ((_b = (_a7 = nav.navigator) == null ? void 0 : _a7.language) == null ? void 0 : _b.toLowerCase().startsWith("en")) return "en";
    } catch (e) {
    }
    return "zh-CN";
  }
  var zhCN = {
    // HUD / 选关
    title: "\u522B\u6389\u6D77\u91CC",
    levelSelect: "\u5173\u5361\u9009\u62E9",
    clearedProgress: "\u5DF2\u901A\u5173 {a}/{b}",
    swipeToSelect: "\u5DE6\u53F3\u6ED1\u52A8\u9009\u62E9\u5173\u5361",
    steps: "\u6B65\u6570 {n}",
    optimal: "\u6700\u4F18 {n}",
    coins: "\u91D1\u5E01",
    streak: "\u8FDE\u7B7E {n} \u5929",
    levelNo: "\u7B2C {n} \u5173",
    levelCleared: "\u2713 \u5DF2\u901A\u5173",
    levelClearedBest: "\u2713 \u5DF2\u901A\u5173 \xB7 {n} \u6B65",
    levelAvailable: "\u53EF\u6311\u6218",
    levelLocked: "\u672A\u89E3\u9501",
    startLocked: "\u672A\u89E3\u9501 \xB7 \u5148\u8FC7\u524D\u4E00\u5173",
    playAgain: "\u518D\u73A9\u4E00\u6B21",
    startLevel: "\u5F00\u59CB\u6311\u6218",
    back: "\u2190",
    // 底部控件 / 入口
    undo: "\u64A4\u9500",
    restart: "\u91CD\u6765",
    soundOn: "\u6709\u58F0",
    soundOff: "\u9759\u97F3",
    entrySign: "\u7B7E",
    entrySettings: "\u8BBE",
    // 签到面板
    signTitle: "\u6BCF\u65E5\u7B7E\u5230",
    signSubtitle: "\u6BCF\u5929\u6765\u9886\u91D1\u5E01 \xB7 \u8FDE\u7B7E 7 \u5929\u6709\u60CA\u559C",
    signStreakDays: "\u8FDE\u7EED\u7B7E\u5230\u5929\u6570",
    signDay: "\u7B2C{n}\u5929",
    signTotal: "\u7D2F\u8BA1\u7B7E\u5230 {a} \u5929\u3000\xB7\u3000\u91D1\u5E01 {b}",
    signClaimed: "\u4ECA\u65E5\u5DF2\u7B7E \xB7 \u660E\u5929\u518D\u6765",
    signClaim: "\u7ACB\u5373\u7B7E\u5230 +{n} \u91D1\u5E01",
    // 设置面板
    settingsTitle: "\u8BBE\u7F6E",
    settingsSubtitle: "\u97F3\u6548 \xB7 \u53CD\u9988 \xB7 \u8FDB\u5EA6",
    setSound: "\u6E38\u620F\u97F3\u6548",
    setVibrate: "\u9707\u52A8\u53CD\u9988",
    setTips: "\u6ED1\u52A8\u63D0\u793A",
    setLanguage: "\u754C\u9762\u8BED\u8A00",
    on: "\u5F00",
    off: "\u5173",
    settingsStat: "\u5DF2\u901A\u5173 {a} \u5173\u3000\xB7\u3000\u7D2F\u8BA1 {b} \u6B21\u8FC7\u5173",
    resetProgress: "\u6E05\u7A7A\u6240\u6709\u8FDB\u5EA6",
    resetConfirmTitle: "\u786E\u8BA4\u6E05\u7A7A\u8FDB\u5EA6\uFF1F",
    resetConfirmLine1: "\u5DF2\u901A\u5173\u5173\u5361\u3001\u91D1\u5E01\u548C\u7B7E\u5230\u8BB0\u5F55",
    resetConfirmLine2: "\u5C06\u88AB\u6C38\u4E45\u6E05\u7A7A\uFF0C\u4E14\u65E0\u6CD5\u6062\u590D\u3002",
    resetConfirmAction: "\u786E\u8BA4\u6E05\u7A7A",
    // 语言选择弹框
    langPickerTitle: "\u9009\u62E9\u754C\u9762\u8BED\u8A00",
    langPickerSubtitle: "\u9009\u62E9\u540E\u70B9\u51FB\u786E\u5B9A\u751F\u6548",
    langZhHans: "\u4E2D\u6587\u7B80\u4F53",
    langEn: "\u82F1\u6587",
    cancel: "\u53D6\u6D88",
    confirm: "\u786E\u5B9A",
    // 过关 / 复活面板
    winTitle: "\u8FC7\u5173\uFF01",
    winDesc: "\u7528 {a} \u6B65\u5B8C\u6210 \xB7 \u6700\u4F18 {b} \u6B65",
    nextLevel: "\u4E0B\u4E00\u5173",
    backToFirst: "\u56DE\u5230\u7B2C\u4E00\u5173",
    winReward: "\u2726 \u901A\u5173\u5956\u52B1 +{n} \u91D1\u5E01",
    winRewardDoubled: "\u2726 \u5DF2\u7FFB\u500D\u3000\u5171 +{n} \u91D1\u5E01",
    doubleClaimed: "\u5DF2\u9886\u53D6\u53CC\u500D\u5956\u52B1",
    doubleButton: "\u770B\u89C6\u9891\u91D1\u5E01\u7FFB\u500D",
    doubleOffer: "\u25B6 \u770B\u89C6\u9891\uFF0C\u91D1\u5E01\u7FFB\u500D (+{n})",
    reviveTitle: "\u6389\u8FDB\u6D77\u91CC\u4E86\uFF01",
    reviveSubtitle: "\u539F\u5730\u7EED\u73A9\uFF0C\u6216\u91CD\u5F00\u672C\u5173",
    reviveCoins: "\u5F53\u524D\u91D1\u5E01 \u2726 {n}",
    reviveWithCoins: "\u2726 \u6D88\u8017 {c} \u91D1\u5E01 \xB7 \u539F\u5730\u7EE7\u7EED",
    reviveNoCoins: "\u91D1\u5E01\u4E0D\u8DB3\uFF08\u9700\u8981 {c}\uFF09",
    reviveWithAd: "\u25B6 \u770B\u89C6\u9891 \xB7 \u514D\u8D39\u539F\u5730\u7EE7\u7EED",
    reviveAdButton: "\u770B\u89C6\u9891\u590D\u6D3B",
    reviveRestart: "\u91CD\u5F00\u672C\u5173",
    // toast
    toastAdUnavailable: "\u5E7F\u544A\u6682\u4E0D\u53EF\u7528",
    toastContinue: "\u7EE7\u7EED\u6E38\u620F\uFF01",
    toastSignIn: "\u7B7E\u5230\u6210\u529F +{n} \u91D1\u5E01",
    toastSignInStreak: "\u8FDE\u7B7E {a} \u5929\uFF01\u83B7\u5F97 {b} \u91D1\u5E01",
    toastCoinsDoubled: "\u91D1\u5E01\u7FFB\u500D +{n}",
    toastNotEnoughCoins: "\u91D1\u5E01\u4E0D\u8DB3",
    toastAdNotFinishedRevive: "\u672A\u770B\u5B8C\u89C6\u9891\uFF0C\u65E0\u6CD5\u590D\u6D3B",
    toastAdNotFinishedDouble: "\u672A\u770B\u5B8C\u89C6\u9891\uFF0C\u53CC\u500D\u5956\u52B1\u672A\u53D1\u653E",
    toastProgressReset: "\u8FDB\u5EA6\u5DF2\u6E05\u7A7A",
    toastLanguageChanged: "\u5DF2\u5207\u6362\u4E3A English"
  };
  var en = {
    title: "Don't Drop",
    levelSelect: "Level Select",
    clearedProgress: "Cleared {a}/{b}",
    swipeToSelect: "Swipe left / right to choose a level",
    steps: "Moves {n}",
    optimal: "Best {n}",
    coins: "Coins",
    streak: "{n}d streak",
    levelNo: "Level {n}",
    levelCleared: "\u2713 Cleared",
    levelClearedBest: "\u2713 Cleared \xB7 {n} moves",
    levelAvailable: "Available",
    levelLocked: "Locked",
    startLocked: "Locked \xB7 Clear the previous level",
    playAgain: "Play Again",
    startLevel: "Start",
    back: "\u2190",
    undo: "Undo",
    restart: "Restart",
    soundOn: "Sound",
    soundOff: "Muted",
    entrySign: "IN",
    entrySettings: "SET",
    signTitle: "Daily Check-in",
    signSubtitle: "Claim coins daily \xB7 7-day bonus",
    signStreakDays: "Day streak",
    signDay: "Day {n}",
    signTotal: "Total {a} days \xB7 Coins {b}",
    signClaimed: "Claimed today \xB7 Back tomorrow",
    signClaim: "Claim +{n} coins",
    settingsTitle: "Settings",
    settingsSubtitle: "Sound \xB7 Feedback \xB7 Progress",
    setSound: "Game sound",
    setVibrate: "Vibration",
    setTips: "Swipe hints",
    setLanguage: "Language",
    on: "On",
    off: "Off",
    settingsStat: "{a} cleared \xB7 {b} total wins",
    resetProgress: "Reset all progress",
    resetConfirmTitle: "Clear all progress?",
    resetConfirmLine1: "Cleared levels, coins and check-in records",
    resetConfirmLine2: "will be erased permanently.",
    resetConfirmAction: "Clear All",
    langPickerTitle: "Select Language",
    langPickerSubtitle: "Tap Confirm to apply",
    langZhHans: "Simplified Chinese",
    langEn: "English",
    cancel: "Cancel",
    confirm: "Confirm",
    winTitle: "Level Clear!",
    winDesc: "Done in {a} moves \xB7 Best {b}",
    nextLevel: "Next Level",
    backToFirst: "Back to Level 1",
    winReward: "\u2726 Clear reward +{n} coins",
    winRewardDoubled: "\u2726 Doubled \xB7 +{n} coins total",
    doubleClaimed: "Bonus claimed",
    doubleButton: "Watch ad for 2x coins",
    doubleOffer: "\u25B6 Watch ad, double coins (+{n})",
    reviveTitle: "Splash!",
    reviveSubtitle: "Continue where you were, or restart",
    reviveCoins: "Coins \u2726 {n}",
    reviveWithCoins: "\u2726 Spend {c} coins \xB7 Continue",
    reviveNoCoins: "Not enough coins (need {c})",
    reviveWithAd: "\u25B6 Watch ad \xB7 Continue for free",
    reviveAdButton: "Watch ad to revive",
    reviveRestart: "Restart Level",
    toastAdUnavailable: "Ad unavailable",
    toastContinue: "Continue!",
    toastSignIn: "Checked in +{n} coins",
    toastSignInStreak: "{a}-day streak! +{b} coins",
    toastCoinsDoubled: "Coins doubled +{n}",
    toastNotEnoughCoins: "Not enough coins",
    toastAdNotFinishedRevive: "Watch until the end to revive",
    toastAdNotFinishedDouble: "Watch until the end for the bonus",
    toastProgressReset: "Progress reset",
    toastLanguageChanged: "\u5DF2\u5207\u6362\u4E3A\u4E2D\u6587\u7B80\u4F53"
  };
  var DICTS = { "zh-CN": zhCN, en };
  var I18n = class {
    constructor(lang = "zh-CN") {
      this.lang = isLang(lang) ? lang : "zh-CN";
    }
    get current() {
      return this.lang;
    }
    setLang(lang) {
      if (isLang(lang)) this.lang = lang;
    }
    /** 翻译并替换 {name} 占位符；缺失 key 回退中文，绝不显示空白 */
    t(key2, params) {
      var _a7, _b;
      const template = (_b = (_a7 = DICTS[this.lang][key2]) != null ? _a7 : zhCN[key2]) != null ? _b : key2;
      if (!params) return template;
      return template.replace(/\{(\w+)\}/g, (whole, name) => {
        const v = params[name];
        return v === void 0 ? whole : String(v);
      });
    }
  };
  var LEVEL_NAMES_EN = {
    1: "First Roll",
    2: "The Corner",
    3: "Narrow Bridge",
    4: "Orange Alert",
    5: "The Gap",
    6: "Stand Up",
    7: "Two Cells Away",
    8: "Spiral",
    9: "Weightless Corner",
    10: "Tide",
    11: "Detour",
    12: "The Mechanism"
  };
  function levelName(name, id, lang) {
    var _a7;
    return lang === "en" ? (_a7 = LEVEL_NAMES_EN[id]) != null ? _a7 : name : name;
  }

  // src/ui.ts
  function roundRect(ctx2, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx2.beginPath();
    ctx2.moveTo(x + rr, y);
    ctx2.lineTo(x + w - rr, y);
    ctx2.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx2.lineTo(x + w, y + h - rr);
    ctx2.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx2.lineTo(x + rr, y + h);
    ctx2.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx2.lineTo(x, y + rr);
    ctx2.quadraticCurveTo(x, y, x + rr, y);
    ctx2.closePath();
  }
  function fitText(ctx2, text, maxWidth) {
    if (maxWidth <= 0) return "";
    if (ctx2.measureText(text).width <= maxWidth) return text;
    const chars = Array.from(text);
    for (let n = chars.length - 1; n > 0; n--) {
      const candidate = chars.slice(0, n).join("") + "\u2026";
      if (ctx2.measureText(candidate).width <= maxWidth) return candidate;
    }
    return "";
  }
  function headerBottom() {
    const menuBottom = layout.menu ? layout.menu.bottom : layout.top + 36;
    return Math.max(layout.top + 112, menuBottom + 8);
  }
  var BACK_STRIP = 30;
  function footerTop() {
    return layout.bottom - 96;
  }
  function computeInsets(h) {
    return { top: headerBottom() + BACK_STRIP, bottom: Math.max(0, h - footerTop()) };
  }
  function computeSelectInsets(h) {
    return {
      top: headerBottom() + 84,
      bottom: Math.max(0, h - layout.bottom + 80)
    };
  }
  var INK = "#e9f4f6";
  var SUB = "rgba(210,235,240,0.62)";
  var ACCENT = "#3fd0c9";
  var GOLD = "#ffcf5c";
  var PANEL = "rgba(6,24,32,0.94)";
  var BTN_BG = "rgba(12,48,60,0.92)";
  var BTN_DISABLED = "rgba(18,38,46,0.55)";
  var CanvasUi = class {
    constructor(ctx2, w, h, i18n2) {
      this.i18n = i18n2;
      this.buttons = [];
      this.toast = "";
      this.toastUntil = 0;
      this.swipe = null;
      /** 命中检测时记录当前面板，决定顶栏入口是否屏蔽 */
      this.currentPanel = "none";
      this.ctx = ctx2;
      this.w = w;
      this.h = h;
    }
    /** 翻译快捷方式，保持各绘制处简洁 */
    t(key2, params) {
      return this.i18n.t(key2, params);
    }
    resize(w, h) {
      this.w = w;
      this.h = h;
    }
    showToast(text, now) {
      this.toast = text;
      this.toastUntil = now + 1800;
    }
    setSwipe(x, y, dx, dy, triggered) {
      this.swipe = { x, y, dx, dy, dir: triggered };
    }
    clearSwipe() {
      this.swipe = null;
    }
    /** 触屏按下时命中检测；命中返回对应 Action */
    hitTest(x, y, won, panel2 = "none", langPicker2 = false, resetConfirm2 = false) {
      if (panel2 !== "none" && resetConfirm2) {
        const confirmActions = ["cancelReset", "confirmResetProgress"];
        for (const b of this.buttons) {
          if (!confirmActions.includes(b.action)) continue;
          if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
          if (!b.enabled) return null;
          return b.action;
        }
        return "cancelReset";
      }
      if (panel2 !== "none" && langPicker2) {
        const pickerActions = [
          "closeLangPicker",
          "pickLangZh",
          "pickLangEn",
          "confirmLang"
        ];
        for (const b of this.buttons) {
          if (!pickerActions.includes(b.action)) continue;
          if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
          if (!b.enabled) return null;
          return b.action;
        }
        return "closeLangPicker";
      }
      if (panel2 !== "none") {
        const panelActions = [
          "signinClaim",
          "setSound",
          "setVibrate",
          "setTips",
          "openLangPicker",
          "openResetConfirm",
          "reviveWithCoins",
          "reviveWithAd",
          "restart",
          "panelClose"
        ];
        for (const b of this.buttons) {
          if (!panelActions.includes(b.action)) continue;
          if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
          if (!b.enabled) return null;
          return b.action;
        }
        return panel2 === "revive" ? null : "panelClose";
      }
      for (const b of this.buttons) {
        if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
        if (!b.enabled) return null;
        if (won && b.action !== "next" && b.action !== "doubleCoins" && b.action !== "sound" && b.action !== "signin" && b.action !== "settings") {
          return null;
        }
        return b.action;
      }
      return null;
    }
    draw(s, now) {
      const { ctx: ctx2 } = this;
      this.buttons = [];
      this.currentPanel = s.panel;
      ctx2.save();
      ctx2.textBaseline = "middle";
      if (s.screen === "select") {
        this.drawTop(s, true);
        this.drawLevelSelect(s);
      } else {
        this.drawTop(s, false);
        this.drawControls(s);
        if (s.won) this.drawWin(s);
        this.drawSwipe();
      }
      if (s.panel === "signin") this.drawSignIn(s);
      if (s.panel === "settings") this.drawSettings(s);
      if (s.panel === "revive") this.drawRevive(s);
      if (s.panel === "settings" && s.langPicker) this.drawLangPicker(s);
      if (s.panel === "settings" && s.resetConfirm) this.drawResetConfirm();
      this.drawToast(now, s.screen === "battle");
      ctx2.restore();
    }
    /* ---------- 顶部信息 ---------- */
    drawTop(s, selectMode) {
      var _a7;
      const { ctx: ctx2, w } = this;
      const barTop = layout.top;
      const barBottom = headerBottom();
      const barH = barBottom - barTop;
      const px = layout.left + 14;
      ctx2.fillStyle = PANEL;
      ctx2.fillRect(0, barTop, w, barH);
      ctx2.fillStyle = "rgba(63,208,201,0.25)";
      ctx2.fillRect(0, barBottom - 1, w, 1);
      ctx2.textAlign = "left";
      ctx2.fillStyle = INK;
      ctx2.font = "bold 19px sans-serif";
      const titleText = this.t("title");
      const titleW = ctx2.measureText(titleText).width;
      ctx2.fillText(titleText, px, barTop + 18);
      ctx2.fillStyle = SUB;
      ctx2.font = "14px sans-serif";
      const subText = selectMode ? this.t("levelSelect") : s.levelName;
      const subGap = 12;
      const subMaxW = Math.max(0, w - 14 - px - titleW - subGap);
      ctx2.fillText(fitText(ctx2, subText, subMaxW), px + titleW + subGap, barTop + 18);
      const badgeY = barTop + 33;
      const badgeFont = "bold 15px sans-serif";
      ctx2.font = badgeFont;
      const badgeText = selectMode ? this.t("clearedProgress", { a: s.clearedCount, b: s.levelCount }) : s.levelText;
      const badgeW = Math.ceil(ctx2.measureText(badgeText).width) + 18;
      ctx2.fillStyle = "rgba(63,208,201,0.16)";
      roundRect(ctx2, px, badgeY, badgeW, 22, 11);
      ctx2.fill();
      ctx2.strokeStyle = "rgba(63,208,201,0.45)";
      ctx2.lineWidth = 1;
      roundRect(ctx2, px + 0.5, badgeY + 0.5, badgeW - 1, 21, 11);
      ctx2.stroke();
      ctx2.fillStyle = ACCENT;
      ctx2.textAlign = "left";
      ctx2.fillText(badgeText, px + 9, badgeY + 11);
      ctx2.textAlign = "left";
      ctx2.fillStyle = SUB;
      ctx2.font = "14px sans-serif";
      const statX = px + badgeW + 12;
      if (selectMode) {
        ctx2.fillText(this.t("swipeToSelect"), statX, badgeY + 11);
      } else {
        const stepsText = this.t("steps", { n: s.moves });
        ctx2.fillText(stepsText, statX, badgeY + 11);
        const movesW = ctx2.measureText(stepsText).width;
        ctx2.fillStyle = "rgba(210,235,240,0.45)";
        ctx2.fillText("\xB7", statX + movesW + 5, badgeY + 11);
        ctx2.fillStyle = SUB;
        ctx2.fillText(this.t("optimal", { n: (_a7 = s.best) != null ? _a7 : "\u2014" }), statX + movesW + 14, badgeY + 11);
      }
      const resY = barTop + 62;
      const resGap = 10;
      const goldText = `\u2726 ${s.signIn.coins} ${this.t("coins")}`;
      const streakText = this.t("streak", { n: s.signIn.streak });
      ctx2.font = "bold 14px sans-serif";
      const goldW = Math.ceil(ctx2.measureText(goldText).width) + 18;
      const streakW = Math.ceil(ctx2.measureText(streakText).width) + 18;
      ctx2.fillStyle = "rgba(255,207,92,0.12)";
      roundRect(ctx2, px, resY, goldW, 20, 10);
      ctx2.fill();
      ctx2.fillStyle = s.signIn.streak > 0 ? "rgba(255,207,92,0.12)" : "rgba(255,255,255,0.05)";
      roundRect(ctx2, px + goldW + resGap, resY, streakW, 20, 10);
      ctx2.fill();
      ctx2.textAlign = "left";
      ctx2.fillStyle = GOLD;
      ctx2.fillText(goldText, px + 9, resY + 10);
      ctx2.fillStyle = s.signIn.streak > 0 ? GOLD : SUB;
      ctx2.fillText(streakText, px + goldW + resGap + 9, resY + 10);
      const entryH = 22;
      if (selectMode) {
        const entryW = 40;
        const gap = 8;
        const entryY = barBottom - entryH;
        const right = layout.right - 14;
        const setX = right - entryW;
        const signX = setX - entryW - gap;
        this.addEntry("signin", signX, entryY, entryW, entryH, this.t("entrySign"), s.panel !== "signin");
        this.addEntry("settings", setX, entryY, entryW, entryH, this.t("entrySettings"), s.panel !== "settings");
        if (!s.signIn.claimedToday) {
          ctx2.fillStyle = "#ff6b5e";
          ctx2.beginPath();
          ctx2.arc(signX + entryW - 4, entryY + 4, 4.5, 0, Math.PI * 2);
          ctx2.fill();
        }
      }
      if (!selectMode) {
        this.addEntry("backToSelect", px, barBottom + 4, 34, entryH, "\u2190", s.panel === "none");
      }
    }
    /** 方形入口按钮 */
    addEntry(action, x, y, w, h, label, enabled) {
      const { ctx: ctx2 } = this;
      this.buttons.push({ action, x, y, w, h, label, enabled });
      ctx2.fillStyle = enabled ? BTN_BG : BTN_DISABLED;
      ctx2.fillRect(x, y, w, h);
      ctx2.strokeStyle = enabled ? "rgba(63,208,201,0.45)" : "rgba(255,255,255,0.06)";
      ctx2.lineWidth = 1;
      ctx2.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx2.textAlign = "center";
      ctx2.font = "bold 17px sans-serif";
      ctx2.fillStyle = enabled ? INK : "rgba(255,255,255,0.3)";
      ctx2.fillText(label, x + w / 2, y + h / 2);
    }
    /* ---------- 关卡选择界面 ---------- */
    /**
     * 关卡选择覆盖层。底层棋盘预览由 Renderer 画在当前选中关卡上，
     * 这里只画信息卡 / 左右切换 / 开始按钮 / 关卡圆点。
     */
    drawLevelSelect(s) {
      const { ctx: ctx2, w, h } = this;
      const card = s.selectedLevel;
      const previewTop = headerBottom() + 64;
      const previewBottom = layout.bottom - 96;
      const midY = (previewTop + previewBottom) / 2;
      const cardW = Math.min(280, w - 96);
      const cardX = (w - cardW) / 2;
      const cardY = headerBottom() + 12;
      const cardH = 66;
      ctx2.fillStyle = PANEL;
      roundRect(ctx2, cardX, cardY, cardW, cardH, 12);
      ctx2.fill();
      ctx2.strokeStyle = "rgba(63,208,201,0.5)";
      ctx2.lineWidth = 1.5;
      roundRect(ctx2, cardX + 0.75, cardY + 0.75, cardW - 1.5, cardH - 1.5, 12);
      ctx2.stroke();
      ctx2.textAlign = "left";
      ctx2.fillStyle = INK;
      ctx2.font = "bold 18px sans-serif";
      ctx2.fillText(this.t("levelNo", { n: card.index }), cardX + 14, cardY + 24);
      ctx2.fillStyle = SUB;
      ctx2.font = "11px sans-serif";
      ctx2.fillText(card.name, cardX + 14, cardY + 47);
      let statusText;
      let statusColor;
      if (card.cleared) {
        statusText = card.best != null ? this.t("levelClearedBest", { n: card.best }) : this.t("levelCleared");
        statusColor = "#8fe3b0";
      } else if (card.unlocked) {
        statusText = this.t("levelAvailable");
        statusColor = ACCENT;
      } else {
        statusText = this.t("levelLocked");
        statusColor = "rgba(210,235,240,0.45)";
      }
      ctx2.textAlign = "right";
      ctx2.font = "bold 12px sans-serif";
      const statusW = ctx2.measureText(statusText).width;
      const chipW = statusW + 18;
      const chipX = cardX + cardW - chipW - 12;
      ctx2.fillStyle = card.cleared ? "rgba(74,200,128,0.16)" : card.unlocked ? "rgba(63,208,201,0.16)" : "rgba(255,255,255,0.06)";
      roundRect(ctx2, chipX, cardY + 12, chipW, 22, 11);
      ctx2.fill();
      ctx2.fillStyle = statusColor;
      ctx2.fillText(statusText, chipX + chipW - 9, cardY + 23);
      const arrowSize = 46;
      const arrowY = midY - arrowSize / 2;
      const canPrev = card.index > 1;
      const canNext = card.index < s.levelCount;
      this.addBtn("selectPrev", layout.left + 10, arrowY, arrowSize, arrowSize, "", canPrev, "left");
      this.addBtn("selectNext", layout.right - 10 - arrowSize, arrowY, arrowSize, arrowSize, "", canNext, "right");
      const dotsY = cardY + cardH + 14;
      const maxDots = Math.min(s.levelCount, 12);
      const dotGap = Math.min(18, (w - 40) / maxDots);
      const dotsW = dotGap * (maxDots - 1);
      const dotsX = (w - dotsW) / 2;
      for (let i = 0; i < maxDots; i++) {
        const dx = dotsX + i * dotGap;
        const isCur = i + 1 === card.index;
        const isDone = this.levelAtIndexCleared(s, i + 1);
        const isOpen = this.levelAtIndexUnlocked(s, i + 1);
        ctx2.beginPath();
        ctx2.arc(dx, dotsY, isCur ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx2.fillStyle = isCur ? ACCENT : isDone ? "#8fe3b0" : isOpen ? "rgba(63,208,201,0.5)" : "rgba(255,255,255,0.16)";
        ctx2.fill();
      }
      const enabled = card.unlocked;
      const playLabel = enabled ? card.cleared ? this.t("playAgain") : this.t("startLevel") : this.t("startLocked");
      // 背景宽度随文案自适应：先量文字再加内边距；超过可用宽度时逐级缩小字号
      const maxW = w - 72;
      let labelFont = 16;
      ctx2.font = `bold ${labelFont}px sans-serif`;
      while (ctx2.measureText(playLabel).width + 40 > maxW && labelFont > 12) {
        labelFont -= 1;
        ctx2.font = `bold ${labelFont}px sans-serif`;
      }
      const bw = Math.min(Math.max(240, Math.ceil(ctx2.measureText(playLabel).width) + 40), maxW);
      const bh = 48;
      const bx = (w - bw) / 2;
      const by = layout.bottom - bh - 16;
      ctx2.fillStyle = enabled ? "rgba(63,208,201,0.92)" : BTN_DISABLED;
      roundRect(ctx2, bx, by, bw, bh, 10);
      ctx2.fill();
      ctx2.textAlign = "center";
      ctx2.font = `bold ${labelFont}px sans-serif`;
      ctx2.fillStyle = enabled ? "#04201f" : "rgba(255,255,255,0.35)";
      ctx2.fillText(playLabel, w / 2, by + bh / 2);
      this.buttons.push({ action: "selectPlay", x: bx, y: by, w: bw, h: bh, label: this.t("startLevel"), enabled });
    }
    /** 选关圆点用：第 idx 关是否已通关（由当前卡推导其余关状态） */
    levelAtIndexCleared(s, idx) {
      if (idx === s.selectedLevel.index) return s.selectedLevel.cleared;
      return idx < s.levelCount && idx <= s.clearedCount;
    }
    /** 选关圆点用：第 idx 关是否可挑战 */
    levelAtIndexUnlocked(s, idx) {
      if (idx === s.selectedLevel.index) return s.selectedLevel.unlocked;
      return idx <= s.clearedCount + 1;
    }
    /* ---------- 底部控件 ---------- */
    drawControls(s) {
      const { ctx: ctx2, w } = this;
      const base = layout.bottom - 10;
      const pad = layout.left + 12;
      const bw = 52;
      const bh = 36;
      const y = base - bh;
      this.addBtn("undo", pad, y, bw, bh, this.t("undo"), s.canUndo && !s.won && s.panel === "none");
      this.addBtn("restart", pad + bw + 8, y, bw, bh, this.t("restart"), !s.won && s.panel === "none");
      this.addBtn("sound", pad + (bw + 8) * 2, y, bw, bh, s.muted ? this.t("soundOff") : this.t("soundOn"), true);
      const cx = layout.right - 52;
      const cy = base - 42;
      const k = 34;
      const dirEnabled = !s.won && s.panel === "none";
      this.addBtn("up", cx - k / 2, cy - k - 8, k, k, "", dirEnabled, "up");
      this.addBtn("left", cx - k - 8, cy - k / 2, k, k, "", dirEnabled, "left");
      this.addBtn("right", cx + 8, cy - k / 2, k, k, "", dirEnabled, "right");
      this.addBtn("down", cx - k / 2, cy + 8, k, k, "", dirEnabled, "down");
    }
    addBtn(action, x, y, w, h, label, enabled, arrow, danger = false) {
      const { ctx: ctx2 } = this;
      const b = { action, x, y, w, h, label, enabled, arrow };
      this.buttons.push(b);
      ctx2.fillStyle = !enabled ? BTN_DISABLED : danger ? "rgba(160,50,50,0.65)" : BTN_BG;
      ctx2.fillRect(x, y, w, h);
      ctx2.strokeStyle = !enabled ? "rgba(255,255,255,0.06)" : danger ? "rgba(255,107,94,0.75)" : "rgba(63,208,201,0.35)";
      ctx2.lineWidth = 1;
      ctx2.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      if (arrow) {
        const mx = x + w / 2;
        const my = y + h / 2;
        const r = 7;
        ctx2.fillStyle = enabled ? INK : "rgba(255,255,255,0.25)";
        ctx2.beginPath();
        if (arrow === "up") {
          ctx2.moveTo(mx, my - r);
          ctx2.lineTo(mx + r, my + r * 0.6);
          ctx2.lineTo(mx - r, my + r * 0.6);
        } else if (arrow === "down") {
          ctx2.moveTo(mx, my + r);
          ctx2.lineTo(mx + r, my - r * 0.6);
          ctx2.lineTo(mx - r, my - r * 0.6);
        } else if (arrow === "left") {
          ctx2.moveTo(mx - r, my);
          ctx2.lineTo(mx + r * 0.6, my + r);
          ctx2.lineTo(mx + r * 0.6, my - r);
        } else {
          ctx2.moveTo(mx + r, my);
          ctx2.lineTo(mx - r * 0.6, my + r);
          ctx2.lineTo(mx - r * 0.6, my - r);
        }
        ctx2.closePath();
        ctx2.fill();
        return;
      }
      ctx2.textAlign = "center";
      ctx2.font = "13px sans-serif";
      ctx2.fillStyle = enabled ? INK : "rgba(255,255,255,0.3)";
      ctx2.fillText(label, x + w / 2, y + h / 2);
    }
    /* ---------- 通用面板骨架 ---------- */
    /** 画遮罩 + 面板，返回面板矩形供内容排版 */
    panelFrame(title, subtitle, ph, closeAction = "panelClose") {
      const { ctx: ctx2, w, h } = this;
      ctx2.fillStyle = "rgba(0,0,0,0.55)";
      ctx2.fillRect(0, 0, w, h);
      const pw = Math.min(320, w - 40);
      const px = (w - pw) / 2;
      const py = Math.max(20, h / 2 - ph / 2 - 10);
      ctx2.fillStyle = PANEL;
      ctx2.fillRect(px, py, pw, ph);
      ctx2.strokeStyle = "rgba(63,208,201,0.5)";
      ctx2.lineWidth = 1.5;
      ctx2.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      ctx2.textAlign = "center";
      ctx2.fillStyle = ACCENT;
      ctx2.font = "bold 20px sans-serif";
      ctx2.fillText(title, w / 2, py + 30);
      ctx2.fillStyle = SUB;
      ctx2.font = "11px sans-serif";
      ctx2.fillText(subtitle, w / 2, py + 52);
      const cs = 28;
      this.addBtn(closeAction, px + pw - cs - 8, py + 8, cs, cs, "\xD7", true);
      return { x: px, y: py, w: pw, h: ph };
    }
    /* ---------- 签到面板 ---------- */
    drawSignIn(s) {
      const { ctx: ctx2, w } = this;
      const info = s.signIn;
      const box = this.panelFrame(this.t("signTitle"), this.t("signSubtitle"), 330);
      const { x: px, y: py, w: pw, h: ph } = box;
      ctx2.textAlign = "center";
      ctx2.fillStyle = GOLD;
      ctx2.font = "bold 40px sans-serif";
      ctx2.fillText(String(info.streak), w / 2, py + 92);
      ctx2.fillStyle = SUB;
      ctx2.font = "11px sans-serif";
      ctx2.fillText(this.t("signStreakDays"), w / 2, py + 118);
      const cells2 = 7;
      const gap = 6;
      const cellW = (pw - 40 - gap * (cells2 - 1)) / cells2;
      const cellH = 52;
      const cy = py + 148;
      const baseX = px + 20;
      for (let i = 0; i < cells2; i++) {
        const cx = baseX + i * (cellW + gap);
        const done = i < info.weekSigned;
        const isToday = i === info.weekSigned && !info.claimedToday;
        ctx2.fillStyle = done ? "rgba(255,207,92,0.18)" : isToday ? "rgba(63,208,201,0.16)" : "rgba(255,255,255,0.05)";
        ctx2.fillRect(cx, cy, cellW, cellH);
        ctx2.strokeStyle = done ? "rgba(255,207,92,0.7)" : isToday ? "rgba(63,208,201,0.7)" : "rgba(255,255,255,0.1)";
        ctx2.lineWidth = 1;
        ctx2.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);
        ctx2.textAlign = "center";
        ctx2.font = "10px sans-serif";
        ctx2.fillStyle = SUB;
        ctx2.fillText(this.t("signDay", { n: i + 1 }), cx + cellW / 2, cy + 14);
        ctx2.font = "bold 12px sans-serif";
        ctx2.fillStyle = done ? GOLD : isToday ? ACCENT : "rgba(255,255,255,0.25)";
        ctx2.fillText(done ? "\u2713" : i === 6 ? "\u272650" : "\u272610", cx + cellW / 2, cy + 34);
      }
      ctx2.textAlign = "center";
      ctx2.fillStyle = SUB;
      ctx2.font = "11px sans-serif";
      ctx2.fillText(this.t("signTotal", { a: info.total, b: info.coins }), w / 2, py + ph - 76);
      const bw = Math.min(240, pw - 40);
      const bh = 42;
      const bx = w / 2 - bw / 2;
      const by = py + ph - bh - 18;
      const label = info.claimedToday ? this.t("signClaimed") : this.t("signClaim", { n: info.todayReward });
      const enabled = !info.claimedToday;
      ctx2.fillStyle = enabled ? "rgba(255,207,92,0.9)" : BTN_DISABLED;
      ctx2.fillRect(bx, by, bw, bh);
      ctx2.fillStyle = enabled ? "#1a1408" : "rgba(255,255,255,0.3)";
      ctx2.font = "bold 15px sans-serif";
      ctx2.fillText(label, w / 2, by + bh / 2);
      this.buttons.push({ action: "signinClaim", x: bx, y: by, w: bw, h: bh, label, enabled });
    }
    /* ---------- 设置面板 ---------- */
    drawSettings(s) {
      var _a7, _b;
      const { ctx: ctx2, w } = this;
      const info = s.settings;
      const box = this.panelFrame(this.t("settingsTitle"), this.t("settingsSubtitle"), 430);
      const { y: py, w: pw } = box;
      const rowX = box.x + 18;
      const rowW = pw - 36;
      const rowH = 48;
      const rowY = (i) => py + 74 + i * (rowH + 8);
      this.toggleRow("setSound", rowX, rowY(0), rowW, rowH, this.t("setSound"), info.muted ? this.t("off") : this.t("on"), !info.muted);
      this.toggleRow("setVibrate", rowX, rowY(1), rowW, rowH, this.t("setVibrate"), info.vibrate ? this.t("on") : this.t("off"), info.vibrate);
      this.toggleRow("setTips", rowX, rowY(2), rowW, rowH, this.t("setTips"), info.tips ? this.t("on") : this.t("off"), info.tips);
      const langLabel = (_b = (_a7 = LANGS.find((l) => l.code === info.language)) == null ? void 0 : _a7.label) != null ? _b : "\u4E2D\u6587\u7B80\u4F53";
      this.linkRow("openLangPicker", rowX, rowY(3), rowW, rowH, this.t("setLanguage"), langLabel);
      const sy = rowY(4) + 4;
      ctx2.fillStyle = "rgba(255,255,255,0.05)";
      ctx2.fillRect(rowX, sy, rowW, 46);
      ctx2.textAlign = "center";
      ctx2.fillStyle = INK;
      ctx2.font = "12px sans-serif";
      ctx2.fillText(this.t("settingsStat", { a: info.cleared, b: info.totalStars }), w / 2, sy + 23);
      const bw = rowW;
      const bh = 40;
      const by = py + box.h - bh - 16;
      const resetLabel = this.t("resetProgress");
      ctx2.fillStyle = "rgba(160,50,50,0.35)";
      ctx2.fillRect(rowX, by, bw, bh);
      ctx2.strokeStyle = "rgba(255,107,94,0.5)";
      ctx2.lineWidth = 1;
      ctx2.strokeRect(rowX + 0.5, by + 0.5, bw - 1, bh - 1);
      ctx2.fillStyle = "#ffb3aa";
      ctx2.font = "13px sans-serif";
      ctx2.textAlign = "center";
      ctx2.fillText(resetLabel, w / 2, by + bh / 2);
      this.buttons.push({ action: "openResetConfirm", x: rowX, y: by, w: bw, h: bh, label: resetLabel, enabled: true });
    }
    /** 语言单选弹框：单选只更新待选项，点确定才由外部应用语言并关闭弹框 */
    drawLangPicker(s) {
      const box = this.panelFrame(this.t("langPickerTitle"), this.t("langPickerSubtitle"), 290, "closeLangPicker");
      const { x: px, w: pw } = box;
      const rowX = px + 18;
      const rowW = pw - 36;
      const rowH = 52;
      const rowY0 = box.y + 84;
      this.radioRow("pickLangZh", rowX, rowY0, rowW, rowH, this.t("langZhHans"), s.pendingLang === "zh-CN");
      this.radioRow("pickLangEn", rowX, rowY0 + rowH + 10, rowW, rowH, this.t("langEn"), s.pendingLang === "en");
      const bh = 40;
      const by = box.y + box.h - bh - 16;
      const gap = 10;
      const bw = (rowW - gap) / 2;
      this.addBtn("closeLangPicker", rowX, by, bw, bh, this.t("cancel"), true);
      this.addBtn("confirmLang", rowX + bw + gap, by, bw, bh, this.t("confirm"), true);
    }
    /** 清空进度二次确认：只有点“确认清空”才会真正执行 */
    drawResetConfirm() {
      const { ctx: ctx2, w } = this;
      const box = this.panelFrame(this.t("resetConfirmTitle"), this.t("resetConfirmLine1"), 250, "cancelReset");
      const { x: px, y: py, w: pw } = box;
      ctx2.textAlign = "center";
      ctx2.fillStyle = "rgba(255,179,170,0.85)";
      ctx2.font = "13px sans-serif";
      ctx2.fillText(this.t("resetConfirmLine2"), w / 2, py + 92);
      const rowX = px + 18;
      const rowW = pw - 36;
      const gap = 10;
      const bw = (rowW - gap) / 2;
      const bh = 40;
      const by = py + box.h - bh - 16;
      this.addBtn("cancelReset", rowX, by, bw, bh, this.t("cancel"), true);
      this.addBtn("confirmResetProgress", rowX + bw + gap, by, bw, bh, this.t("resetConfirmAction"), true, void 0, true);
    }
    /** 单选行：左侧圆形单选标记 + 文字，整行可点 */
    radioRow(action, x, y, w, h, label, selected) {
      const { ctx: ctx2 } = this;
      ctx2.fillStyle = selected ? "rgba(63,208,201,0.16)" : BTN_BG;
      ctx2.fillRect(x, y, w, h);
      ctx2.strokeStyle = selected ? "rgba(63,208,201,0.75)" : "rgba(63,208,201,0.22)";
      ctx2.lineWidth = selected ? 2 : 1;
      ctx2.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      const cx = x + 24;
      const cy = y + h / 2;
      ctx2.beginPath();
      ctx2.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx2.strokeStyle = selected ? ACCENT : "rgba(210,235,240,0.45)";
      ctx2.lineWidth = 2;
      ctx2.stroke();
      if (selected) {
        ctx2.beginPath();
        ctx2.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx2.fillStyle = ACCENT;
        ctx2.fill();
      }
      ctx2.textAlign = "left";
      ctx2.fillStyle = selected ? INK : SUB;
      ctx2.font = "bold 15px sans-serif";
      ctx2.fillText(label, x + 46, cy);
      this.buttons.push({ action, x, y, w, h, label, enabled: true });
    }
    /** 带右箭头的可点行，用于语言切换等非开关型设置 */
    linkRow(action, x, y, w, h, label, value) {
      const { ctx: ctx2 } = this;
      ctx2.fillStyle = BTN_BG;
      ctx2.fillRect(x, y, w, h);
      ctx2.strokeStyle = "rgba(63,208,201,0.22)";
      ctx2.lineWidth = 1;
      ctx2.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx2.textAlign = "left";
      ctx2.fillStyle = INK;
      ctx2.font = "13px sans-serif";
      ctx2.fillText(label, x + 14, y + h / 2);
      ctx2.textAlign = "right";
      ctx2.fillStyle = ACCENT;
      ctx2.font = "bold 13px sans-serif";
      ctx2.fillText(`${value}  \u203A`, x + w - 14, y + h / 2);
      this.buttons.push({ action, x, y, w, h, label, enabled: true });
    }
    toggleRow(action, x, y, w, h, label, value, on) {
      const { ctx: ctx2 } = this;
      ctx2.fillStyle = BTN_BG;
      ctx2.fillRect(x, y, w, h);
      ctx2.strokeStyle = "rgba(63,208,201,0.22)";
      ctx2.lineWidth = 1;
      ctx2.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx2.textAlign = "left";
      ctx2.fillStyle = INK;
      ctx2.font = "13px sans-serif";
      ctx2.fillText(label, x + 14, y + h / 2);
      const sw = 46;
      const sh = 24;
      const sx = x + w - sw - 12;
      const sy = y + (h - sh) / 2;
      ctx2.fillStyle = on ? "rgba(63,208,201,0.35)" : "rgba(255,255,255,0.1)";
      ctx2.fillRect(sx, sy, sw, sh);
      ctx2.fillStyle = on ? ACCENT : "rgba(255,255,255,0.4)";
      ctx2.beginPath();
      ctx2.arc(on ? sx + sw - 12 : sx + 12, sy + sh / 2, 9, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.textAlign = "center";
      ctx2.font = "bold 11px sans-serif";
      ctx2.fillStyle = on ? "#04201f" : INK;
      ctx2.fillText(value, on ? sx + 11 : sx + sw - 11, sy + sh / 2);
      this.buttons.push({ action, x, y, w, h, label, enabled: true });
    }
    /* ---------- 过关面板 ---------- */
    drawWin(s) {
      const { ctx: ctx2, w, h } = this;
      const pw = Math.min(300, w - 48);
      const hasReward = s.winReward != null;
      const ph = hasReward ? 226 : 168;
      const px = (w - pw) / 2;
      const py = h / 2 - ph / 2 - 30;
      ctx2.fillStyle = "rgba(0,0,0,0.45)";
      ctx2.fillRect(0, 0, w, h);
      ctx2.fillStyle = PANEL;
      ctx2.fillRect(px, py, pw, ph);
      ctx2.strokeStyle = "rgba(63,208,201,0.5)";
      ctx2.lineWidth = 1.5;
      ctx2.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      ctx2.textAlign = "center";
      ctx2.fillStyle = ACCENT;
      ctx2.font = "bold 24px sans-serif";
      ctx2.fillText(this.t("winTitle"), w / 2, py + 34);
      ctx2.fillStyle = INK;
      ctx2.font = "13px sans-serif";
      ctx2.fillText(s.winText, w / 2, py + 62);
      if (hasReward) {
        const r = s.winReward;
        const total = r.base * (r.doubled ? 2 : 1);
        const boxY = py + 80;
        ctx2.fillStyle = "rgba(255,207,92,0.12)";
        roundRect(ctx2, px + 18, boxY, pw - 36, 44, 8);
        ctx2.fill();
        ctx2.fillStyle = GOLD;
        ctx2.font = "bold 13px sans-serif";
        ctx2.fillText(
          r.doubled ? this.t("winRewardDoubled", { n: total }) : this.t("winReward", { n: total }),
          w / 2,
          boxY + 22
        );
        const dw = pw - 36;
        const dh = 34;
        const dx = px + 18;
        const dy = boxY + 52;
        const doubled = r.doubled;
        ctx2.fillStyle = doubled ? BTN_DISABLED : "rgba(255,207,92,0.9)";
        roundRect(ctx2, dx, dy, dw, dh, 8);
        ctx2.fill();
        ctx2.fillStyle = doubled ? "rgba(255,255,255,0.35)" : "#1a1408";
        ctx2.font = "bold 13px sans-serif";
        ctx2.fillText(
          doubled ? this.t("doubleClaimed") : this.t("doubleOffer", { n: r.base }),
          w / 2,
          dy + dh / 2
        );
        this.buttons.push({
          action: "doubleCoins",
          x: dx,
          y: dy,
          w: dw,
          h: dh,
          label: doubled ? this.t("doubleClaimed") : this.t("doubleButton"),
          enabled: !doubled
        });
      }
      const bw = 160;
      const bh = 42;
      const bx = w / 2 - bw / 2;
      const by = py + ph - bh - 14;
      ctx2.fillStyle = BTN_BG;
      ctx2.fillRect(bx, by, bw, bh);
      ctx2.strokeStyle = "rgba(63,208,201,0.6)";
      ctx2.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      ctx2.fillStyle = INK;
      ctx2.font = "bold 15px sans-serif";
      ctx2.fillText(s.nextLabel, w / 2, by + bh / 2);
      this.buttons.push({ action: "next", x: bx, y: by, w: bw, h: bh, label: s.nextLabel, enabled: true });
    }
    /* ---------- 失败复活面板 ---------- */
    drawRevive(s) {
      const { ctx: ctx2, w } = this;
      const pw = Math.min(320, w - 40);
      const ph = 300;
      const box = this.panelFrame(this.t("reviveTitle"), this.t("reviveSubtitle"), ph);
      const { x: px, y: py, w: pW } = box;
      ctx2.textAlign = "center";
      ctx2.fillStyle = SUB;
      ctx2.font = "12px sans-serif";
      ctx2.fillText(this.t("reviveCoins", { n: s.coins }), w / 2, py + 72);
      const bw = pW - 40;
      const bx = w / 2 - bw / 2;
      const bh = 48;
      const gap = 12;
      let by = py + 92;
      const enough = s.coins >= s.reviveCost;
      const coinLabel = enough ? this.t("reviveWithCoins", { c: s.reviveCost }) : this.t("reviveNoCoins", { c: s.reviveCost });
      ctx2.fillStyle = enough ? "rgba(255,207,92,0.9)" : BTN_DISABLED;
      roundRect(ctx2, bx, by, bw, bh, 9);
      ctx2.fill();
      ctx2.fillStyle = enough ? "#1a1408" : "rgba(255,255,255,0.35)";
      ctx2.font = "bold 14px sans-serif";
      ctx2.fillText(coinLabel, w / 2, by + bh / 2);
      this.buttons.push({ action: "reviveWithCoins", x: bx, y: by, w: bw, h: bh, label: coinLabel, enabled: enough });
      by += bh + gap;
      ctx2.fillStyle = "rgba(63,208,201,0.9)";
      roundRect(ctx2, bx, by, bw, bh, 9);
      ctx2.fill();
      ctx2.fillStyle = "#04201f";
      ctx2.font = "bold 14px sans-serif";
      ctx2.fillText(this.t("reviveWithAd"), w / 2, by + bh / 2);
      this.buttons.push({ action: "reviveWithAd", x: bx, y: by, w: bw, h: bh, label: this.t("reviveAdButton"), enabled: true });
      by += bh + gap;
      ctx2.fillStyle = BTN_BG;
      roundRect(ctx2, bx, by, bw, bh, 9);
      ctx2.fill();
      ctx2.strokeStyle = "rgba(63,208,201,0.35)";
      ctx2.lineWidth = 1;
      roundRect(ctx2, bx + 0.5, by + 0.5, bw - 1, bh - 1, 9);
      ctx2.stroke();
      ctx2.fillStyle = INK;
      ctx2.font = "13px sans-serif";
      ctx2.fillText(this.t("reviveRestart"), w / 2, by + bh / 2);
      this.buttons.push({ action: "restart", x: bx, y: by, w: bw, h: bh, label: this.t("reviveRestart"), enabled: true });
    }
    /* ---------- 滑动指示线 ---------- */
    drawSwipe() {
      if (!this.swipe) return;
      const { ctx: ctx2 } = this;
      const { x, y, dx, dy } = this.swipe;
      const len = Math.hypot(dx, dy);
      if (len < 4) return;
      const ex = x + dx;
      const ey = y + dy;
      ctx2.strokeStyle = this.swipe.dir ? ACCENT : "rgba(233,244,246,0.55)";
      ctx2.lineWidth = this.swipe.dir ? 3 : 2;
      ctx2.lineCap = "round";
      ctx2.beginPath();
      ctx2.moveTo(x, y);
      ctx2.lineTo(ex, ey);
      ctx2.stroke();
      const a = Math.atan2(dy, dx);
      ctx2.beginPath();
      ctx2.moveTo(ex, ey);
      ctx2.lineTo(ex - 10 * Math.cos(a - 0.45), ey - 10 * Math.sin(a - 0.45));
      ctx2.moveTo(ex, ey);
      ctx2.lineTo(ex - 10 * Math.cos(a + 0.45), ey - 10 * Math.sin(a + 0.45));
      ctx2.stroke();
    }
    /* ---------- 提示条 ---------- */
    drawToast(now, battle) {
      if (!this.toast || now >= this.toastUntil) return;
      const { ctx: ctx2, w } = this;
      const left = this.toastUntil - now < 300 ? (this.toastUntil - now) / 300 : 1;
      ctx2.globalAlpha = Math.max(0, left);
      const tw = 240;
      const x = (w - tw) / 2;
      const y = headerBottom() + (battle ? BACK_STRIP + 4 : 10);
      ctx2.fillStyle = "rgba(180,86,26,0.94)";
      ctx2.fillRect(x, y, tw, 32);
      ctx2.fillStyle = "#fff";
      ctx2.font = "13px sans-serif";
      ctx2.textAlign = "center";
      ctx2.fillText(this.toast, w / 2, y + 16);
      ctx2.globalAlpha = 1;
    }
  };

  // src/loading.ts
  var TITLE = "Don't Drop";
  var ADVISORY = "\u5065\u5EB7\u6E38\u620F\u5FE0\u544A\uFF1A\u62B5\u5236\u4E0D\u826F\u6E38\u620F\uFF0C\u62D2\u7EDD\u76D7\u7248\u6E38\u620F\u3002\u6CE8\u610F\u81EA\u6211\u4FDD\u62A4\uFF0C\u8C28\u9632\u53D7\u9A97\u4E0A\u5F53\u3002\u9002\u5EA6\u6E38\u620F\u76CA\u8111\uFF0C\u6C89\u8FF7\u6E38\u620F\u4F24\u8EAB\u3002\u5408\u7406\u5B89\u6392\u65F6\u95F4\uFF0C\u4EAB\u53D7\u5065\u5EB7\u751F\u6D3B\u3002";
  // 网页版面向海外平台，不显示中国内地法定健康忠告；微信小游戏包保留原文案。
  // 需要恢复时把 false 改成 true 即可，无需改动其它代码。
  var SHOW_ADVISORY = false;
  function roundRect2(ctx2, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx2.beginPath();
    ctx2.moveTo(x + rr, y);
    ctx2.lineTo(x + w - rr, y);
    ctx2.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx2.lineTo(x + w, y + h - rr);
    ctx2.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx2.lineTo(x + rr, y + h);
    ctx2.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx2.lineTo(x, y + rr);
    ctx2.quadraticCurveTo(x, y, x + rr, y);
    ctx2.closePath();
  }
  var LoadingScreen = class {
    constructor(ctx2, w, h) {
      /** 背景图（wx.createImage 返回对象），未就绪时退化为纯色底 */
      this.bg = null;
      this.ctx = ctx2;
      this.w = w;
      this.h = h;
      this.scale = w / 375;
    }
    resize(w, h) {
      this.w = w;
      this.h = h;
      this.scale = w / 375;
    }
    setBackground(img) {
      this.bg = img;
    }
    /** alpha 用于淡出：加载完成后叠在已画好的游戏画面上，从 1 渐变到 0 */
    draw(progress2, alpha) {
      const { ctx: ctx2, w, h, scale: s } = this;
      const pct = Math.max(0, Math.min(100, Math.round(progress2)));
      ctx2.save();
      ctx2.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx2.fillStyle = "#062734";
      ctx2.fillRect(0, 0, w, h);
      if (this.bg && (this.bg.width || this.bg.naturalWidth)) {
        const iw = this.bg.width || this.bg.naturalWidth;
        const ih = this.bg.height || this.bg.naturalHeight;
        const k = Math.max(w / iw, h / ih);
        const dw = iw * k;
        const dh = ih * k;
        ctx2.drawImage(this.bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      const shade2 = ctx2.createLinearGradient(0, h * 0.45, 0, h);
      shade2.addColorStop(0, "rgba(0,0,0,0)");
      shade2.addColorStop(0.45, "rgba(2,16,24,0.15)");
      shade2.addColorStop(1, "rgba(2,12,18,0.55)");
      ctx2.fillStyle = shade2;
      ctx2.fillRect(0, h * 0.45, w, h * 0.55);
      this.drawTitle();
      this.drawAgeBadge();
      this.drawProgress(pct);
      if (SHOW_ADVISORY) this.drawAdvisory();
      ctx2.restore();
    }
    /** 橙金渐变 + 白描边 + 深色投影的立体标题，逐字排版以模拟字间距 */
    drawTitle() {
      const { ctx: ctx2, w, h, scale: s } = this;
      const fontSize = 42 * s;
      const spacing = 2 * s;
      const cy = h * 0.6;
      ctx2.save();
      ctx2.font = `900 ${fontSize}px "HYZhongHeiTi-197", "Dengb", "Microsoft YaHei", sans-serif`;
      ctx2.textAlign = "left";
      ctx2.textBaseline = "middle";
      ctx2.lineJoin = "round";
      const chars = Array.from(TITLE);
      const widths = chars.map((c) => ctx2.measureText(c).width);
      const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
      let cursor = w / 2 - total / 2;
      const xs = widths.map((cw, i) => {
        const x = cursor + cw / 2;
        cursor += cw + spacing;
        return x;
      });
      ctx2.shadowColor = "rgba(0,16,24,0.85)";
      ctx2.shadowBlur = 5 * s;
      ctx2.shadowOffsetY = 5 * s;
      ctx2.strokeStyle = "#0a2a32";
      ctx2.lineWidth = 14 * s;
      xs.forEach((x, i) => ctx2.strokeText(chars[i], x, cy));
      ctx2.shadowColor = "transparent";
      ctx2.shadowBlur = 0;
      ctx2.shadowOffsetY = 0;
      ctx2.strokeStyle = "#ffffff";
      ctx2.lineWidth = 8 * s;
      xs.forEach((x, i) => ctx2.strokeText(chars[i], x, cy));
      const gold = ctx2.createLinearGradient(0, cy - fontSize / 2, 0, cy + fontSize / 2);
      gold.addColorStop(0, "#fff7c2");
      gold.addColorStop(0.35, "#ffd863");
      gold.addColorStop(0.7, "#ffa22c");
      gold.addColorStop(1, "#ef7610");
      ctx2.fillStyle = gold;
      ctx2.strokeStyle = "#fff3c0";
      ctx2.lineWidth = 1 * s;
      xs.forEach((x, i) => {
        ctx2.strokeText(chars[i], x, cy);
        ctx2.fillText(chars[i], x, cy);
      });
      ctx2.restore();
    }
    /** 右侧绿色 8+ CADPA 标签 + 白色「适龄提示」条 */
    drawAgeBadge() {
      const { ctx: ctx2, w, h, scale: s } = this;
      const bw = 62 * s;
      const bh = 66 * s;
      const x = w - 22 * s - bw;
      const y = h * 0.7;
      ctx2.save();
      ctx2.shadowColor = "rgba(0,0,0,0.4)";
      ctx2.shadowBlur = 6 * s;
      ctx2.shadowOffsetY = 2 * s;
      const green = ctx2.createLinearGradient(0, y, 0, y + bh);
      green.addColorStop(0, "#7ed957");
      green.addColorStop(1, "#4caf2f");
      ctx2.fillStyle = green;
      roundRect2(ctx2, x, y, bw, bh, 6 * s);
      ctx2.fill();
      ctx2.shadowColor = "transparent";
      ctx2.shadowBlur = 0;
      ctx2.shadowOffsetY = 0;
      ctx2.textAlign = "center";
      ctx2.textBaseline = "middle";
      ctx2.fillStyle = "#ffffff";
      ctx2.font = `bold ${30 * s}px Arial, sans-serif`;
      ctx2.fillText("8+", x + bw / 2, y + bh / 2 - 8 * s);
      ctx2.font = `bold ${11 * s}px Arial, sans-serif`;
      ctx2.fillText("CADPA", x + bw / 2, y + bh / 2 + 16 * s);
      const ly = y + bh + 3 * s;
      ctx2.fillStyle = "#ffffff";
      roundRect2(ctx2, x, ly, bw, 18 * s, 2 * s);
      ctx2.fill();
      ctx2.fillStyle = "#333333";
      ctx2.font = `bold ${10 * s}px Arial, sans-serif`;
      ctx2.fillText("AGES 8+", x + bw / 2, ly + 9 * s);
      ctx2.restore();
    }
    /** 百分比数字 + 青色高光进度条 */
    drawProgress(pct) {
      const { ctx: ctx2, w, h, scale: s } = this;
      ctx2.save();
      ctx2.textAlign = "center";
      ctx2.textBaseline = "alphabetic";
      ctx2.font = `800 ${27 * s}px "Microsoft YaHei", sans-serif`;
      ctx2.fillStyle = "#eaf6f8";
      ctx2.shadowColor = "rgba(0,0,0,0.7)";
      ctx2.shadowBlur = 6 * s;
      ctx2.shadowOffsetY = 2 * s;
      ctx2.fillText(`${pct}%`, w / 2, h - 154 * s);
      const barW = 150 * s;
      const barH = 3 * s;
      const bx = w / 2 - barW / 2;
      const by = h - 140 * s - barH;
      ctx2.shadowColor = "transparent";
      ctx2.shadowBlur = 0;
      ctx2.shadowOffsetY = 0;
      ctx2.fillStyle = "rgba(255,255,255,0.18)";
      roundRect2(ctx2, bx, by, barW, barH, 2 * s);
      ctx2.fill();
      if (pct > 0) {
        ctx2.fillStyle = "#3fd0c9";
        ctx2.shadowColor = "#3fd0c9";
        ctx2.shadowBlur = 6 * s;
        roundRect2(ctx2, bx, by, Math.max(barH, barW * pct / 100), barH, 2 * s);
        ctx2.fill();
      }
      ctx2.restore();
    }
    /** 健康游戏忠告：自动换行，非末行两端对齐 */
    drawAdvisory() {
      const { ctx: ctx2, w, h, scale: s } = this;
      const font = 12 * s;
      const maxW = w - 32 * s;
      const lineH = font * 1.7;
      const left = 16 * s;
      ctx2.save();
      ctx2.font = `500 ${font}px "Microsoft YaHei", sans-serif`;
      ctx2.textAlign = "left";
      ctx2.textBaseline = "alphabetic";
      ctx2.fillStyle = "rgba(233,244,246,0.88)";
      ctx2.shadowColor = "rgba(0,0,0,0.8)";
      ctx2.shadowBlur = 3 * s;
      ctx2.shadowOffsetY = 1 * s;
      const lines = wrapText(ctx2, ADVISORY, maxW);
      const lastY = h - 40 * s;
      lines.forEach((line, i) => {
        const y = lastY - (lines.length - 1 - i) * lineH;
        const chars = Array.from(line);
        const textW = chars.reduce((sum, c) => sum + ctx2.measureText(c).width, 0);
        const last = i === lines.length - 1;
        const gap = !last && chars.length > 1 ? (maxW - textW) / (chars.length - 1) : 0;
        let x = left;
        chars.forEach((c) => {
          ctx2.fillText(c, x, y);
          x += ctx2.measureText(c).width + gap;
        });
      });
      ctx2.restore();
    }
  };
  function wrapText(ctx2, text, maxW) {
    const lines = [];
    let line = "";
    for (const ch of Array.from(text)) {
      const test = line + ch;
      if (line && ctx2.measureText(test).width > maxW) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  // src/profile.ts
  var KEY = "profile.v1";
  function dayKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function yesterdayKey() {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - 1);
    return dayKey(d);
  }
  function defaults() {
    return {
      coins: 0,
      streak: 0,
      totalSignDays: 0,
      lastSignDate: "",
      clearedIds: [],
      totalStars: 0,
      muted: false,
      vibrate: true,
      tips: true
    };
  }
  function load() {
    const base = defaults();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        coins: Number.isFinite(parsed.coins) ? Math.max(0, Number(parsed.coins)) : base.coins,
        streak: Number.isFinite(parsed.streak) ? Math.max(0, Math.floor(Number(parsed.streak))) : base.streak,
        totalSignDays: Number.isFinite(parsed.totalSignDays) ? Math.max(0, Math.floor(Number(parsed.totalSignDays))) : base.totalSignDays,
        lastSignDate: typeof parsed.lastSignDate === "string" ? parsed.lastSignDate : base.lastSignDate,
        clearedIds: Array.isArray(parsed.clearedIds) ? parsed.clearedIds.filter((v) => typeof v === "number") : base.clearedIds,
        totalStars: Number.isFinite(parsed.totalStars) ? Math.max(0, Math.floor(Number(parsed.totalStars))) : base.totalStars,
        muted: typeof parsed.muted === "boolean" ? parsed.muted : base.muted,
        vibrate: typeof parsed.vibrate === "boolean" ? parsed.vibrate : base.vibrate,
        tips: typeof parsed.tips === "boolean" ? parsed.tips : base.tips,
        lang: isLang(parsed.lang) ? parsed.lang : void 0
      };
    } catch (e) {
      return base;
    }
  }
  var Profile = class {
    /** 无存档时采用的默认语言，由平台判断给出（微信小游戏为中文） */
    constructor(defaultLang = "zh-CN") {
      this.defaultLang = defaultLang;
      this.data = load();
    }
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
      } catch (e) {
      }
    }
    /** 当前金币余额 */
    get coins() {
      return this.data.coins;
    }
    /** 增加金币，返回增加后的余额。n 必须是正整数 */
    addCoins(n) {
      if (!Number.isFinite(n) || n <= 0) return this.data.coins;
      this.data.coins += Math.floor(n);
      this.save();
      return this.data.coins;
    }
    /**
     * 消耗金币。余额不足返回 false 且不扣款；足够则扣款并返回 true。
     * 所有资格判断都在这里做，调用方只管结果，避免多处重复判定。
     */
    spendCoins(n) {
      if (!Number.isFinite(n) || n <= 0) return false;
      const cost = Math.floor(n);
      if (this.data.coins < cost) return false;
      this.data.coins -= cost;
      this.save();
      return true;
    }
    get muted() {
      return this.data.muted;
    }
    setMuted(v) {
      this.data.muted = v;
      this.save();
    }
    get vibrate() {
      return this.data.vibrate;
    }
    setVibrate(v) {
      this.data.vibrate = v;
      this.save();
    }
    get tips() {
      return this.data.tips;
    }
    setTips(v) {
      this.data.tips = v;
      this.save();
    }
    /** 界面语言：未持久化过则取平台默认 */
    get lang() {
      var _a7;
      return (_a7 = this.data.lang) != null ? _a7 : this.defaultLang;
    }
    setLang(lang) {
      if (!isLang(lang)) return;
      this.data.lang = lang;
      this.save();
    }
    /** 签到奖励：日常 10，每轮第 7 天 50（含 40 连签奖励） */
    rewardFor(nextStreak) {
      const cycleDay = nextStreak % 7 === 0 ? 7 : nextStreak % 7;
      return cycleDay === 7 ? { reward: 50, bonus: true } : { reward: 10, bonus: false };
    }
    /** 本轮已签天数（0-7） */
    weekSigned() {
      const s = this.data.streak;
      return s === 0 ? 0 : s % 7 === 0 ? 7 : s % 7;
    }
    signIn() {
      const today = dayKey(/* @__PURE__ */ new Date());
      if (this.data.lastSignDate === today) return null;
      const isStreak = this.data.lastSignDate === yesterdayKey();
      const nextStreak = isStreak ? this.data.streak + 1 : 1;
      const { reward, bonus } = this.rewardFor(nextStreak);
      this.data.streak = nextStreak;
      this.data.totalSignDays += 1;
      this.data.coins += reward;
      this.data.lastSignDate = today;
      this.save();
      return { ok: true, reward, streak: nextStreak, bonus };
    }
    signInInfo() {
      const claimedToday = this.data.lastSignDate === dayKey(/* @__PURE__ */ new Date());
      const previewStreak = claimedToday ? this.data.streak : this.data.streak + 1;
      return {
        streak: this.data.streak,
        total: this.data.totalSignDays,
        coins: this.data.coins,
        claimedToday,
        todayReward: this.rewardFor(previewStreak).reward,
        weekSigned: this.weekSigned()
      };
    }
    settingsInfo() {
      return {
        muted: this.data.muted,
        vibrate: this.data.vibrate,
        tips: this.data.tips,
        language: this.lang,
        cleared: this.data.clearedIds.length,
        totalStars: this.data.totalStars
      };
    }
    recordClear(levelId) {
      if (!this.data.clearedIds.includes(levelId)) this.data.clearedIds.push(levelId);
      this.data.totalStars += 1;
      this.save();
    }
    /** 指定关卡（1 起）是否已通关 */
    isCleared(levelId) {
      return this.data.clearedIds.includes(levelId);
    }
    /**
     * 已解锁的最大关卡序号（1 起）：最新连续通关关 + 1（下一关可挑战）。
     * 只按「连续」通关推进，防止跳关解锁；返回值可能超过关卡总数，由调用方裁剪。
     */
    highestUnlocked() {
      let n = 1;
      while (this.data.clearedIds.includes(n)) n++;
      return n;
    }
    /** 清空档案（关卡最佳步数由共享 Progress 单独清）。语言属于界面偏好，予以保留 */
    reset() {
      const lang = this.data.lang;
      this.data = defaults();
      this.data.lang = lang;
      this.save();
    }
  };

  // src/platform.ts
  var AD_UNIT = {
    interstitial: "",
    rewarded: ""
  };
  function adUnitId(placement) {
    var _a7;
    const g2 = globalThis;
    const override = (_a7 = g2.__wxAdUnit) == null ? void 0 : _a7[placement];
    return typeof override === "string" && override ? override : AD_UNIT[placement];
  }
  var WxPlatform = class {
    constructor() {
      this.id = "wechat-minigame";
      this.ads = /* @__PURE__ */ new Map();
      this.current = /* @__PURE__ */ new Map();
    }
    async init() {
    }
    showAd(placement, hooks) {
      var _a7;
      const id = adUnitId(placement);
      if (!id || typeof wx === "undefined") return false;
      let ad;
      try {
        const found = (_a7 = this.ads.get(placement)) != null ? _a7 : this.create(placement, id);
        if (!found) return false;
        ad = found;
      } catch (e) {
        return false;
      }
      let settled = false;
      const settle = (completed) => {
        if (settled) return;
        settled = true;
        hooks.onClose(completed);
      };
      try {
        hooks.onOpen();
        void ad.show().catch(() => settle(false));
        this.current.set(placement, settle);
        return true;
      } catch (e) {
        settle(false);
        return false;
      }
    }
    create(placement, id) {
      var _a7, _b;
      const ad = placement === "rewarded" ? wx.createRewardedVideoAd({ adUnitId: id }) : wx.createInterstitialAd({ adUnitId: id });
      if (!ad) return null;
      (_a7 = ad.onError) == null ? void 0 : _a7.call(ad, () => {
        var _a8;
        return (_a8 = this.current.get(placement)) == null ? void 0 : _a8(false);
      });
      (_b = ad.onClose) == null ? void 0 : _b.call(ad, (r) => {
        var _a8;
        (_a8 = this.current.get(placement)) == null ? void 0 : _a8(true);
        void r;
      });
      this.ads.set(placement, ad);
      return ad;
    }
  };

  // src/platform-info.ts
  function detectPlatform() {
    var _a7;
    const g2 = globalThis;
    const wx2 = g2.wx;
    const isWx = !!wx2 && typeof wx2.createCanvas === "function";
    if (!isWx) {
      return { kind: "browser", isWechat: false, isDevtools: false };
    }
    let isDevtools = false;
    try {
      const info = (_a7 = wx2.getSystemInfoSync) == null ? void 0 : _a7.call(wx2);
      isDevtools = (info == null ? void 0 : info.platform) === "devtools";
    } catch (e) {
    }
    return { kind: "wechat-minigame", isWechat: true, isDevtools };
  }

  // ../block-roll/src/audio/sfx.ts
  var STORE_KEY = "block-roll.muted.v1";
  var MASTER_GAIN = 0.72;
  var browserVisibility = {
    addListener(fn) {
      document.addEventListener("visibilitychange", () => fn(document.hidden));
    }
  };
  var Sfx = class {
    constructor(visibility = browserVisibility) {
      __publicField(this, "visibility", visibility);
      __publicField(this, "ctx", null);
      __publicField(this, "master", null);
      __publicField(this, "noise", null);
      __publicField(this, "muted", false);
      /** 广告期间被强制静音，与用户主动静音分开记录，免得互相覆盖 */
      __publicField(this, "ducked", false);
      __publicField(this, "lastRollAt", 0);
      try {
        this.muted = localStorage.getItem(STORE_KEY) === "1";
      } catch (e) {
      }
      this.visibility.addListener((hidden) => {
        if (!this.ctx) return;
        if (hidden) void this.ctx.suspend();
        else if (!this.muted) void this.ctx.resume();
      });
    }
    get isMuted() {
      return this.muted;
    }
    /**
     * 建上下文 / 恢复上下文。必须在用户手势里调用，否则 Chrome 会把上下文
     * 挂在 suspended 上，之后所有调度都不发声。
     * 可重复调用，成本极低。
     */
    unlock() {
      var _a7;
      if (!this.ctx) {
        const Ctor = (_a7 = window.AudioContext) != null ? _a7 : window.webkitAudioContext;
        if (!Ctor) return;
        const ctx2 = new Ctor();
        const master = ctx2.createGain();
        const comp = ctx2.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 6;
        comp.ratio.value = 4;
        comp.attack.value = 3e-3;
        comp.release.value = 0.12;
        master.gain.value = this.muted ? 0 : MASTER_GAIN;
        master.connect(comp).connect(ctx2.destination);
        this.ctx = ctx2;
        this.master = master;
        this.noise = this.makeNoise(ctx2);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    }
    setMuted(m) {
      this.muted = m;
      try {
        localStorage.setItem(STORE_KEY, m ? "1" : "0");
      } catch (e) {
      }
      this.applyGain();
    }
    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }
    /** 接广告 SDK 时调用：广告播放期间不允许有游戏声音 */
    pauseForAd() {
      this.ducked = true;
      this.applyGain();
    }
    resumeFromAd() {
      this.ducked = false;
      this.applyGain();
      this.unlock();
    }
    /* ---------------- 对外音效 ---------------- */
    /** 滚动：起转的摩擦噪声 + 压下去的木腔低频 + 落定的轻撞 */
    roll(dir) {
      const now = performance.now();
      if (now - this.lastRollAt < 40) return;
      this.lastRollAt = now;
      const pan = dir === "left" ? -0.32 : dir === "right" ? 0.32 : 0;
      const k = 1 + (Math.random() * 0.12 - 0.06);
      this.burst({ dur: 0.055, gain: 0.09, freq: 1500 * k, q: 0.9, pan });
      this.blip({ type: "sine", freq: 172 * k, to: 94 * k, dur: 0.1, gain: 0.22, pan });
      this.burst({ at: 0.1, dur: 0.05, gain: 0.08, freq: 540 * k, q: 1.2, pan });
      this.blip({ type: "triangle", freq: 122 * k, to: 76 * k, at: 0.1, dur: 0.05, gain: 0.14, pan });
    }
    /** 前方是洞 / 滚出板外：下坠的气流声，接在落水声之前 */
    fall() {
      this.blip({ type: "sine", freq: 430, to: 88, dur: 0.26, gain: 0.11 });
      this.burst({ dur: 0.24, gain: 0.055, freq: 900, freqTo: 190, q: 0.8 });
    }
    /** 落水：宽频噪声从高处扫下来（溅起）+ 一层闷响（砸进水里） */
    splash() {
      this.burst({ dur: 0.34, gain: 0.14, freq: 2400, freqTo: 300, q: 0.55 });
      this.burst({ at: 0.02, dur: 0.24, gain: 0.075, freq: 780, freqTo: 240, q: 1.1 });
      this.blip({ type: "sine", freq: 172, to: 58, dur: 0.22, gain: 0.17 });
    }
    /** 竖立压上脆格：碎裂。三段短噪声 + 一层下坠的闷响 */
    crack() {
      for (let i = 0; i < 3; i++) {
        this.burst({
          at: i * 0.034,
          dur: 0.05,
          gain: 0.085 - i * 0.02,
          freq: 2700 - i * 520,
          q: 2.4
        });
      }
      this.blip({ type: "sine", freq: 124, to: 58, dur: 0.13, gain: 0.17 });
    }
    /** 踩下开关、机关桥展开。delay 秒后起音（用音频时钟排程，不占主线程定时器） */
    switchOn(delay = 0) {
      this.blip({ type: "square", freq: 72, to: 52, dur: 0.09, gain: 0.09, at: delay });
      this.burst({ dur: 0.07, gain: 0.06, freq: 720, q: 1, at: delay });
      this.blip({ type: "triangle", freq: 659.25, at: delay + 0.06, dur: 0.16, gain: 0.12 });
      this.blip({ type: "triangle", freq: 987.77, at: delay + 0.16, dur: 0.24, gain: 0.1 });
    }
    /** 撤销：反向的短滑音，暗示"退回去" */
    undo() {
      this.blip({ type: "triangle", freq: 520, to: 262, dur: 0.13, gain: 0.11 });
      this.burst({ dur: 0.1, gain: 0.04, freq: 820, freqTo: 300, q: 0.9 });
    }
    /** 重来：一声下沉的呼气 */
    restart() {
      this.blip({ type: "sine", freq: 310, to: 148, dur: 0.18, gain: 0.09 });
      this.burst({ dur: 0.16, gain: 0.045, freq: 1200, freqTo: 320, q: 0.7 });
    }
    /** 通关：四音上行 + 低音铺底 + 尾音闪光。整段只在这里出现，不容易听腻 */
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.blip({ type: "triangle", freq: f, at: i * 0.085, dur: 0.34, gain: 0.15 });
        this.blip({ type: "sine", freq: f * 2, at: i * 0.085, dur: 0.2, gain: 0.045 });
      });
      this.blip({ type: "sine", freq: 130.81, at: 0.02, dur: 0.7, gain: 0.09 });
      this.burst({ at: 0.33, dur: 0.45, gain: 0.04, freq: 5400, q: 0.7, filter: "highpass" });
    }
    /** 界面按钮的轻点 */
    click() {
      this.blip({ type: "sine", freq: 1560, dur: 0.032, gain: 0.045 });
    }
    /* ---------------- 合成底层 ---------------- */
    applyGain() {
      if (!this.ctx || !this.master) return;
      const target = this.muted || this.ducked ? 0 : MASTER_GAIN;
      const g2 = this.master.gain;
      g2.cancelScheduledValues(this.ctx.currentTime);
      g2.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
    /** 1 秒白噪声，所有打击声复用同一份，避免每次新建 buffer */
    makeNoise(ctx2) {
      const buf = ctx2.createBuffer(1, ctx2.sampleRate, ctx2.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }
    /** 指数包络：起音极快、指数衰减，接近真实的撞击 */
    env(g2, t0, peak, attack, dur) {
      g2.gain.setValueAtTime(1e-4, t0);
      g2.gain.exponentialRampToValueAtTime(Math.max(peak, 5e-4), t0 + attack);
      g2.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
    }
    blip(o) {
      var _a7, _b, _c, _d;
      const ctx2 = this.ctx;
      const master = this.master;
      if (!ctx2 || !master) return;
      const t0 = ctx2.currentTime + ((_a7 = o.at) != null ? _a7 : 0);
      const dur = (_b = o.dur) != null ? _b : 0.15;
      const osc = ctx2.createOscillator();
      const g2 = ctx2.createGain();
      osc.type = (_c = o.type) != null ? _c : "sine";
      osc.frequency.setValueAtTime(o.freq, t0);
      if (o.to !== void 0 && o.to !== o.freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(o.to, 20), t0 + dur);
      }
      this.env(g2, t0, (_d = o.gain) != null ? _d : 0.15, 4e-3, dur);
      osc.connect(g2);
      this.output(g2, master, o.pan);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    burst(o) {
      var _a7, _b, _c, _d, _e, _f;
      const ctx2 = this.ctx;
      const master = this.master;
      if (!ctx2 || !master || !this.noise) return;
      const t0 = ctx2.currentTime + ((_a7 = o.at) != null ? _a7 : 0);
      const dur = (_b = o.dur) != null ? _b : 0.1;
      const src = ctx2.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx2.createBiquadFilter();
      f.type = (_c = o.filter) != null ? _c : "bandpass";
      f.frequency.setValueAtTime((_d = o.freq) != null ? _d : 1200, t0);
      if (o.freqTo !== void 0) {
        f.frequency.exponentialRampToValueAtTime(Math.max(o.freqTo, 40), t0 + dur);
      }
      f.Q.value = (_e = o.q) != null ? _e : 1;
      const g2 = ctx2.createGain();
      this.env(g2, t0, (_f = o.gain) != null ? _f : 0.1, 2e-3, dur);
      src.connect(f).connect(g2);
      this.output(g2, master, o.pan);
      src.start(t0, Math.random() * 0.5);
      src.stop(t0 + dur + 0.02);
    }
    /** 接声像（老浏览器没有 StereoPanner 就直连），再接到 master */
    output(g2, master, pan) {
      const ctx2 = this.ctx;
      if (pan && ctx2 && typeof ctx2.createStereoPanner === "function") {
        const p = ctx2.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        g2.connect(p).connect(master);
        return;
      }
      g2.connect(master);
    }
  };

  // ../block-roll/src/app/storage.ts
  var PREFIX = "block-roll.";
  function loadJSON(key2, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key2);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function saveJSON(key2, value) {
    try {
      localStorage.setItem(PREFIX + key2, JSON.stringify(value));
    } catch (e) {
    }
  }

  // ../block-roll/src/app/progress.ts
  var KEY2 = "progress.v1";
  var LEGACY = {
    bests: "block-roll.best.v1",
    tip: "block-roll.swipe-tip.v1"
  };
  function migrate() {
    const fresh = loadJSON(KEY2, null);
    if (fresh) return fresh;
    const data = {
      bests: loadJSON("bests.v0", {}),
      muted: false,
      tipSeen: false
    };
    try {
      const raw = localStorage.getItem(LEGACY.bests);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") data.bests = __spreadValues(__spreadValues({}, parsed), data.bests);
        localStorage.removeItem(LEGACY.bests);
      }
    } catch (e) {
    }
    try {
      if (localStorage.getItem(LEGACY.tip) === "1") {
        data.tipSeen = true;
        localStorage.removeItem(LEGACY.tip);
      }
    } catch (e) {
    }
    saveJSON(KEY2, data);
    return data;
  }
  var Progress = class {
    constructor() {
      __publicField(this, "data", migrate());
    }
    bestFor(levelId) {
      return this.data.bests[levelId];
    }
    /** 记录成绩。返回是否刷新了纪录 */
    recordBest(levelId, moves) {
      const prev = this.data.bests[levelId];
      if (prev !== void 0 && prev <= moves) return false;
      this.data.bests[levelId] = moves;
      saveJSON(KEY2, this.data);
      return true;
    }
    get muted() {
      return this.data.muted;
    }
    setMuted(m) {
      this.data.muted = m;
      saveJSON(KEY2, this.data);
    }
    get tipSeen() {
      return this.data.tipSeen;
    }
    markTipSeen() {
      if (this.data.tipSeen) return;
      this.data.tipSeen = true;
      saveJSON(KEY2, this.data);
    }
    /** 清空所有进度：最好步数、音效偏好、滑动提示全部回到初始状态 */
    reset() {
      this.data = { bests: {}, muted: false, tipSeen: false };
      saveJSON(KEY2, this.data);
    }
  };

  // ../block-roll/src/app/actions.ts
  var moveAction = (dir) => ({ type: "move", dir });
  var UNDO = { type: "undo" };
  var RESTART = { type: "restart" };
  var NEXT_LEVEL = { type: "nextLevel" };
  var TOGGLE_SOUND = { type: "toggleSound" };

  // ../block-roll/src/core/geometry.ts
  function cells(b) {
    if (b.o === "up") return [[b.x, b.y]];
    if (b.o === "lyingX") return [[b.x, b.y], [b.x + 1, b.y]];
    return [[b.x, b.y], [b.x, b.y + 1]];
  }
  function boxOf(b) {
    if (b.o === "up") return { min: [b.x, b.y, 0], size: [1, 1, 2] };
    if (b.o === "lyingX") return { min: [b.x, b.y, 0], size: [2, 1, 1] };
    return { min: [b.x, b.y, 0], size: [1, 2, 1] };
  }

  // ../block-roll/src/core/level.ts
  var LEGEND = {
    ".": "void",
    "#": "normal",
    o: "goal",
    x: "fragile",
    S: "switch",
    "=": "bridge",
    B: "start"
  };
  function parseLevel(def) {
    const rows = def.map.length;
    if (rows === 0) throw new Error(`\u5173\u5361 ${def.name} \u6CA1\u6709\u5185\u5BB9`);
    const cols = def.map[0].length;
    def.map.forEach((line, y) => {
      if (line.length !== cols) {
        throw new Error(`\u5173\u5361 ${def.name} \u7B2C ${y} \u884C\u957F\u5EA6 ${line.length}\uFF0C\u5E94\u4E3A ${cols}`);
      }
    });
    const tiles = new Array(cols * rows).fill("void");
    let start = null;
    let goal = null;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const ch = def.map[y][x];
        const kind = LEGEND[ch];
        if (!kind) throw new Error(`\u5173\u5361 ${def.name} \u51FA\u73B0\u672A\u77E5\u5B57\u7B26 "${ch}" (${x},${y})`);
        if (kind === "start") {
          start = { x, y, o: "up" };
          tiles[y * cols + x] = "normal";
        } else {
          tiles[y * cols + x] = kind;
          if (kind === "goal") goal = [x, y];
        }
      }
    }
    if (!start) throw new Error(`\u5173\u5361 ${def.name} \u7F3A\u5C11\u51FA\u751F\u70B9 B`);
    return { cols, rows, tiles, start, goal };
  }
  function tileAt(board, x, y) {
    if (x < 0 || y < 0 || x >= board.cols || y >= board.rows) return "void";
    return board.tiles[y * board.cols + x];
  }
  function isSolid(board, x, y, bridgesOn) {
    const t = tileAt(board, x, y);
    if (t === "void") return false;
    if (t === "bridge") return bridgesOn;
    return true;
  }
  function canHold(board, b, bridgesOn) {
    let supported = 0;
    for (const [x, y] of cells(b)) {
      if (x < 0 || y < 0 || x >= board.cols || y >= board.rows) return false;
      if (isSolid(board, x, y, bridgesOn)) {
        supported++;
        if (b.o === "up" && tileAt(board, x, y) === "fragile") return false;
      } else if (b.o === "up") {
        return false;
      }
    }
    return supported > 0;
  }

  // ../block-roll/src/core/rules.ts
  var DIRS = ["left", "right", "up", "down"];
  function roll(b, d) {
    const o = b.o;
    if (o === "up") {
      switch (d) {
        case "right":
          return { x: b.x + 1, y: b.y, o: "lyingX" };
        case "left":
          return { x: b.x - 2, y: b.y, o: "lyingX" };
        case "down":
          return { x: b.x, y: b.y + 1, o: "lyingY" };
        case "up":
          return { x: b.x, y: b.y - 2, o: "lyingY" };
      }
    }
    if (o === "lyingX") {
      switch (d) {
        case "right":
          return { x: b.x + 2, y: b.y, o: "up" };
        case "left":
          return { x: b.x - 1, y: b.y, o: "up" };
        case "down":
          return { x: b.x, y: b.y + 1, o: "lyingX" };
        case "up":
          return { x: b.x, y: b.y - 1, o: "lyingX" };
      }
    }
    switch (d) {
      case "down":
        return { x: b.x, y: b.y + 2, o: "up" };
      case "up":
        return { x: b.x, y: b.y - 1, o: "up" };
      case "right":
        return { x: b.x + 1, y: b.y, o: "lyingY" };
      case "left":
        return { x: b.x - 1, y: b.y, o: "lyingY" };
    }
  }

  // ../block-roll/src/core/game.ts
  function blockReason(board, next) {
    for (const [x, y] of cells(next)) {
      if (x < 0 || y < 0 || x >= board.cols || y >= board.rows) return "edge";
    }
    if (next.o === "up") {
      for (const [x, y] of cells(next)) {
        if (tileAt(board, x, y) === "fragile") return "fragile";
      }
    }
    return "void";
  }
  var Game = class {
    constructor(board) {
      __publicField(this, "board");
      __publicField(this, "block");
      __publicField(this, "bridgesOn", false);
      __publicField(this, "moves", 0);
      __publicField(this, "history", []);
      this.board = board;
      this.block = __spreadValues({}, board.start);
    }
    /** 方块此刻能不能停在这个姿态上 */
    canHold(b, bridgesOn = this.bridgesOn) {
      return canHold(this.board, b, bridgesOn);
    }
    /** 某方向是否可走。不改变状态，供 UI 提示与测试使用 */
    canMove(d) {
      return this.canHold(roll(this.block, d));
    }
    /**
     * 尝试滚动。被挡住时状态完全不变，不会产生脏历史；
     * 站进终点后再调用返回 finished。
     */
    tryMove(d) {
      if (this.won) return { status: "finished" };
      const from = this.block;
      const to = roll(from, d);
      if (!this.canHold(to)) return { status: "blocked", reason: blockReason(this.board, to) };
      const switchTriggered = to.o === "up" && tileAt(this.board, to.x, to.y) === "switch" && !this.bridgesOn;
      this.history.push({ block: from, bridgesOn: this.bridgesOn, moves: this.moves });
      this.block = to;
      this.moves++;
      if (switchTriggered) this.bridgesOn = true;
      return { status: "moved", from, to, switchTriggered };
    }
    undo() {
      const prev = this.history.pop();
      if (!prev) return null;
      this.block = prev.block;
      this.bridgesOn = prev.bridgesOn;
      this.moves = prev.moves;
      return prev;
    }
    restart() {
      this.block = __spreadValues({}, this.board.start);
      this.bridgesOn = false;
      this.moves = 0;
      this.history = [];
    }
    /** 终点是派生状态：竖立站在 goal 格上即胜。不存字段，永不漏更新 */
    get won() {
      if (this.block.o !== "up") return false;
      const g2 = this.board.goal;
      return !!g2 && this.block.x === g2[0] && this.block.y === g2[1];
    }
    get canUndo() {
      return this.history.length > 0;
    }
  };

  // ../block-roll/src/app/session.ts
  var DEFAULT_TIMING = {
    animMs: 150,
    fallRollMs: 160,
    fallHangMs: 70,
    fallDropMs: 440,
    splashAt: 0.22,
    splashSec: 0.85
  };
  var easeOut = (p) => 1 - Math.pow(1 - p, 3);
  var Session = class {
    constructor(board, levelIndex, optimal, timing = DEFAULT_TIMING, autoRestartOnFall = true) {
      __publicField(this, "timing", timing);
      __publicField(this, "autoRestartOnFall", autoRestartOnFall);
      __publicField(this, "game");
      __publicField(this, "board");
      __publicField(this, "levelIndex", 0);
      __publicField(this, "optimal", 0);
      __publicField(this, "state", "ready");
      __publicField(this, "paused", false);
      __publicField(this, "anim", null);
      __publicField(this, "animT", 0);
      __publicField(this, "fall", null);
      __publicField(this, "fallRoll", 0);
      __publicField(this, "fallDrop", 0);
      __publicField(this, "splash", null);
      /** 上一次 update 的时间（已扣除暂停段） */
      __publicField(this, "now", 0);
      __publicField(this, "timeShift", 0);
      this.board = board;
      this.levelIndex = levelIndex;
      this.optimal = optimal;
      this.game = new Game(board);
    }
    /** 失败后原地复活续玩：失败那一步未写入 Game，方块仍在落水前的位置 */
    revive() {
      if (this.state !== "failed") return;
      this.splash = null;
      this.state = "ready";
    }
    /** 切换关卡。清空全部表现状态，回到可操作 */
    loadLevel(index, board, optimal) {
      this.levelIndex = index;
      this.optimal = optimal;
      this.board = board;
      this.game = new Game(board);
      this.anim = null;
      this.fall = null;
      this.splash = null;
      this.state = "ready";
      this.paused = false;
    }
    /**
     * 唯一的输入入口。返回本次要播放/刷新的事件序列；
     * 不被接受的 Action 返回空数组，输入源无需自己判断门禁。
     */
    dispatch(action) {
      if (this.paused) return [];
      switch (action.type) {
        case "move":
          return this.tryStep(action.dir);
        case "undo":
          return this.doUndo();
        case "restart":
          return this.doRestart();
        case "nextLevel":
        case "toggleSound":
          return [];
      }
    }
    /** 推进时间轴。返回动画过程中产生的事件（whoosh / splash / fell / win） */
    update(now) {
      if (this.paused) return [];
      this.now = now - this.timeShift;
      const events = [];
      if (this.anim) {
        const p = Math.min(1, (this.now - this.anim.start) / this.timing.animMs);
        this.animT = easeOut(p);
        if (p >= 1) {
          this.anim = null;
          if (this.game.won) {
            this.state = "won";
            events.push({ kind: "win", moves: this.game.moves });
          } else {
            this.state = "ready";
          }
        }
      }
      if (this.fall) {
        const t = this.timing;
        const f = this.fall;
        const e = this.now - f.start;
        if (e < t.fallRollMs) {
          this.fallRoll = easeOut(e / t.fallRollMs);
        } else {
          this.fallRoll = 1;
          if (e < t.fallRollMs + t.fallHangMs) {
          } else {
            const p = Math.min(1, (e - t.fallRollMs - t.fallHangMs) / t.fallDropMs);
            this.fallDrop = p;
            if (!f.whooshed) {
              f.whooshed = true;
              events.push({ kind: "whoosh" });
            }
            if (!f.splashed && p >= t.splashAt) {
              f.splashed = true;
              this.splash = { x: f.water.x, y: f.water.y, start: this.now };
              events.push({ kind: "splash", x: f.water.x, y: f.water.y });
            }
            if (p >= 1) events.push(...this.finishFall());
          }
        }
      }
      if (this.splash) {
        const p = (this.now - this.splash.start) / 1e3 / this.timing.splashSec;
        if (p >= 1) this.splash = null;
      }
      return events;
    }
    /**
     * 广告 / 切后台时冻结时间轴，恢复时无缝续播。
     * now 参数默认取真实时钟；测试可传入模拟时间。
     * resume 的时间基准平移以"冻结时刻的虚拟时间"为锚，
     * 保证恢复后画面从暂停瞬间的进度继续，而不是跳到墙钟时刻。
     */
    pause(_now = performance.now()) {
      if (this.paused) return;
      this.paused = true;
    }
    resume(now = performance.now()) {
      if (!this.paused) return;
      this.paused = false;
      this.timeShift += now - this.now;
    }
    get canUndo() {
      return this.game.canUndo;
    }
    get moves() {
      return this.game.moves;
    }
    view() {
      const splash = this.splash ? {
        x: this.splash.x,
        y: this.splash.y,
        p: Math.max(0, (this.now - this.splash.start) / 1e3 / this.timing.splashSec)
      } : null;
      return {
        state: this.state,
        block: this.game.block,
        anim: this.anim ? { from: this.anim.from, dir: this.anim.dir, t: this.animT } : null,
        fall: this.fall ? { from: this.fall.from, dir: this.fall.dir, roll: this.fallRoll, drop: this.fallDrop } : null,
        splash: splash && splash.p < 1 ? splash : null,
        bridgesOn: this.game.bridgesOn,
        won: this.game.won
      };
    }
    /* ---------- 内部转移 ---------- */
    tryStep(d) {
      if (this.state !== "ready") return [];
      const res = this.game.tryMove(d);
      if (res.status === "finished") return [];
      if (res.status === "blocked") return this.startFall(d, res.reason);
      const events = [{ kind: "roll", dir: d }];
      if (res.switchTriggered) events.push({ kind: "switch" });
      if (this.timing.animMs <= 0) {
        if (this.game.won) {
          this.state = "won";
          events.push({ kind: "win", moves: this.game.moves });
        }
      } else {
        this.anim = { from: res.from, dir: d, start: this.now };
        this.animT = 0;
        this.state = "rolling";
      }
      return events;
    }
    /** 走不通：顺着操作方向翻出去、坠水、重开本关 */
    startFall(d, reason) {
      const from = this.game.block;
      const events = [];
      if (reason === "fragile") events.push({ kind: "crack" });
      events.push({ kind: "roll", dir: d }, { kind: "fallStart" });
      if (this.timing.fallDropMs <= 0) {
        return [...events, ...this.finishFall()];
      }
      const geo = boxOf(roll(from, d));
      this.fall = {
        from,
        dir: d,
        start: this.now,
        water: { x: geo.min[0] + geo.size[0] / 2, y: geo.min[1] + geo.size[1] / 2 },
        whooshed: false,
        splashed: false
      };
      this.fallRoll = 0;
      this.fallDrop = 0;
      this.state = "falling";
      return events;
    }
    finishFall() {
      this.fall = null;
      if (this.autoRestartOnFall) {
        this.game.restart();
        this.state = "ready";
      } else {
        this.state = "failed";
      }
      return [{ kind: "fell" }];
    }
    doUndo() {
      if (this.state === "rolling" || this.state === "falling" || this.state === "failed") return [];
      if (!this.game.undo()) return [];
      this.state = "ready";
      return [{ kind: "undo" }];
    }
    doRestart() {
      if (this.state === "rolling" || this.state === "falling") return [];
      this.game.restart();
      this.splash = null;
      this.state = "ready";
      return [{ kind: "restart" }];
    }
  };

  // ../block-roll/src/core/levels.ts
  var LEVELS = [
    {
      id: 1,
      name: "\u7B2C\u4E00\u6B21\u7FFB\u6EDA",
      map: [
        "#####",
        "o.###",
        "#.##B",
        "####."
      ]
    },
    {
      id: 2,
      name: "\u8F6C\u89D2",
      map: [
        "o#..#",
        "##.#B",
        "##.##",
        "#####",
        "#####"
      ]
    },
    {
      id: 3,
      name: "\u7A84\u6865",
      map: [
        "##.###",
        ".#####",
        "#.#.#.",
        "ox.###",
        "#####B"
      ]
    },
    {
      id: 4,
      name: "\u6A59\u8272\u8B66\u544A",
      map: [
        "###..#",
        ".x####",
        "###.##",
        "o....#",
        ".#....",
        "##.#B#"
      ]
    },
    {
      id: 5,
      name: "\u65AD\u70B9",
      map: [
        "###.###",
        "##.###x",
        "o...###",
        ".#..###",
        ".##B##.",
        "#.###..",
        "####x.#"
      ]
    },
    {
      id: 6,
      name: "\u7ACB\u8D77\u6765",
      map: [
        ".#.#..x",
        "S.#.##.",
        "#.#####",
        "....###",
        "#o..#..",
        "=x.#.B.",
        ".#.####"
      ]
    },
    {
      id: 7,
      name: "\u4E24\u683C\u4E4B\u5916",
      map: [
        "#####..#",
        "###.#.#o",
        "###...#x",
        "######.#",
        ".##.x#.#",
        "....x#.#",
        "..#B#..#"
      ]
    },
    {
      id: 8,
      name: "\u56DE\u65CB",
      map: [
        "##.#..#",
        "#B##.##",
        "#..#.##",
        "x...#ox",
        ".#.##.#",
        "##.#.##"
      ]
    },
    {
      id: 9,
      name: "\u5931\u91CD\u7684\u89D2\u843D",
      map: [
        "########",
        "###....#",
        "x.##...#",
        "##x#..#o",
        ".###..#x",
        "##....#.",
        "...#####",
        "#.B.#..."
      ]
    },
    {
      id: 10,
      name: "\u6F6E\u6C50",
      map: [
        "####.#.x",
        "##Bx.##.",
        ".#.#...#",
        "###...#.",
        "#...#.#.",
        "..=.#S#.",
        "#.x#.#.#",
        ".o##...#"
      ]
    },
    {
      id: 11,
      name: "\u7ED5\u884C",
      map: [
        "x.#...x..",
        "...#B##.#",
        ".x##...##",
        "#.#.....#",
        "=.#..####",
        "#..##.##.",
        "#S.#.#.##",
        "o..x.####"
      ]
    },
    {
      id: 12,
      name: "\u673A\u5173",
      map: [
        ".#..#.x##",
        "#.#..#.o#",
        "###x.#.#.",
        "####..##.",
        ".x..#...#",
        ".#...#...",
        "..x#.#.#B",
        "...#.###.",
        ".###..###"
      ]
    }
  ];

  // ../block-roll/src/core/solver.ts
  function key(n) {
    return `${n.x},${n.y},${n.o},${n.bridge}`;
  }
  function solve(board, limit = 4e5) {
    const start = {
      x: board.start.x,
      y: board.start.y,
      o: board.start.o,
      bridge: 0
    };
    const queue = [start];
    const prev = /* @__PURE__ */ new Map();
    prev.set(key(start), null);
    let head = 0;
    while (head < queue.length) {
      if (prev.size > limit) return null;
      const cur = queue[head++];
      const b = { x: cur.x, y: cur.y, o: cur.o };
      if (b.o === "up") {
        const g2 = board.goal;
        if (g2 && b.x === g2[0] && b.y === g2[1]) {
          return { moves: backtrack(prev, key(cur)), path: pathOf(prev, key(cur)) };
        }
      }
      for (const d of DIRS) {
        const nb = roll(b, d);
        if (!canHold(board, nb, cur.bridge === 1)) continue;
        const bridge = cur.bridge === 1 || nb.o === "up" && board.tiles[nb.y * board.cols + nb.x] === "switch" ? 1 : 0;
        const next = { x: nb.x, y: nb.y, o: nb.o, bridge };
        const k = key(next);
        if (prev.has(k)) continue;
        prev.set(k, { from: key(cur), dir: d });
        queue.push(next);
      }
    }
    return null;
  }
  function pathOf(prev, endKey) {
    const out = [];
    let k = endKey;
    while (k) {
      const node = prev.get(k);
      if (!node) break;
      out.push(node.dir);
      k = node.from;
    }
    return out.reverse();
  }
  function backtrack(prev, endKey) {
    return pathOf(prev, endKey).length;
  }

  // ../block-roll/src/data/themes.ts
  var THEMES = [
    {
      id: "sunny",
      name: "\u6674",
      tile: "#d9bb8d",
      tileAlt: "#cfae7c",
      fragile: "#e08a3c",
      switchColor: "#4a90d9",
      bridge: "#8d6b46",
      goalRing: "#3fd0c9",
      goalHole: "#06171f",
      block: "#b4763f",
      glow: "rgba(63,208,201,0.55)",
      sea: {
        deep: "#062734",
        mid: "#0b4a60",
        shallow: "#146b84",
        crest: "rgba(158,240,255,0.9)",
        foam: "rgba(236,252,255,0.95)"
      }
    },
    {
      id: "rainy",
      name: "\u96E8",
      tile: "#8ea2b6",
      tileAlt: "#8396aa",
      fragile: "#d4703a",
      switchColor: "#5fa8e8",
      bridge: "#5d6f80",
      goalRing: "#7fe3ff",
      goalHole: "#050d13",
      block: "#7d5c45",
      glow: "rgba(127,227,255,0.5)",
      sea: {
        deep: "#05131c",
        mid: "#0a2733",
        shallow: "#123c4e",
        crest: "rgba(150,200,225,0.75)",
        foam: "rgba(214,238,248,0.8)"
      }
    },
    {
      id: "snowy",
      name: "\u96EA",
      tile: "#dde8f2",
      tileAlt: "#d0dde9",
      fragile: "#e08a3c",
      switchColor: "#5a9ee0",
      bridge: "#a0b5c7",
      goalRing: "#8fd6ff",
      goalHole: "#08131c",
      block: "#a8663a",
      glow: "rgba(143,214,255,0.5)",
      sea: {
        deep: "#07202c",
        mid: "#0e3d52",
        shallow: "#1a5c74",
        crest: "rgba(205,246,255,0.9)",
        foam: "rgba(245,253,255,0.95)"
      }
    }
  ];
  function themeFor(levelId) {
    return THEMES[Math.floor((levelId - 1) / 4) % THEMES.length];
  }

  // ../block-roll/src/render/iso.ts
  var TW = 64;
  var TH = 32;
  var TZ = 30;
  function project(x, y, z, cam) {
    return [
      cam.ox + (x - y) * (TW / 2) * cam.scale,
      cam.oy + ((x + y) * (TH / 2) - z * TZ) * cam.scale
    ];
  }
  function axisUnit(dx, dy) {
    const [x0, y0] = project(0, 0, 0, { ox: 0, oy: 0, scale: 1 });
    const [x1, y1] = project(dx, dy, 0, { ox: 0, oy: 0, scale: 1 });
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    return [(x1 - x0) / len, (y1 - y0) / len];
  }
  var SCREEN_DIR = {
    right: axisUnit(1, 0),
    left: axisUnit(-1, 0),
    down: axisUnit(0, 1),
    up: axisUnit(0, -1)
  };
  function dirFromScreen(dx, dy) {
    const ax = dx * SCREEN_DIR.right[0] + dy * SCREEN_DIR.right[1];
    const ay = dx * SCREEN_DIR.down[0] + dy * SCREEN_DIR.down[1];
    if (Math.abs(ax) >= Math.abs(ay)) return ax >= 0 ? "right" : "left";
    return ay >= 0 ? "down" : "up";
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round((n >> 16 & 255) * k));
    const g2 = Math.min(255, Math.round((n >> 8 & 255) * k));
    const b = Math.min(255, Math.round((n & 255) * k));
    return `rgb(${r},${g2},${b})`;
  }
  function pathOf2(ctx2, pts) {
    ctx2.beginPath();
    pts.forEach(([x, y], i) => i === 0 ? ctx2.moveTo(x, y) : ctx2.lineTo(x, y));
    ctx2.closePath();
  }
  function drawBox(ctx2, cam, min, size, base, opts = {}) {
    var _a7;
    const [x0, y0, z0] = min;
    const x1 = x0 + size[0];
    const y1 = y0 + size[1];
    const z1 = z0 + size[2];
    const wet = opts.wet;
    const canWet = !!wet && wet.z > z0 && wet.z < z1;
    ctx2.globalAlpha = (_a7 = opts.alpha) != null ? _a7 : 1;
    pathOf2(ctx2, [project(x0, y1, z0, cam), project(x1, y1, z0, cam), project(x1, y1, z1, cam), project(x0, y1, z1, cam)]);
    ctx2.fillStyle = shade(base, 0.72);
    ctx2.fill();
    if (canWet && wet.y) fillWetBand(ctx2, cam, x0, x1, y1, y1, z0, wet.z, wet.color);
    pathOf2(ctx2, [project(x1, y0, z0, cam), project(x1, y1, z0, cam), project(x1, y1, z1, cam), project(x1, y0, z1, cam)]);
    ctx2.fillStyle = shade(base, 0.86);
    ctx2.fill();
    if (canWet && wet.x) fillWetBand(ctx2, cam, x1, x1, y0, y1, z0, wet.z, wet.color);
    pathOf2(ctx2, [project(x0, y0, z1, cam), project(x1, y0, z1, cam), project(x1, y1, z1, cam), project(x0, y1, z1, cam)]);
    ctx2.fillStyle = shade(base, 1.06);
    ctx2.fill();
    if (opts.outline) {
      ctx2.strokeStyle = opts.outline;
      ctx2.lineWidth = 0.8;
      ctx2.stroke();
    }
    ctx2.globalAlpha = 1;
  }
  function fillWetBand(ctx2, cam, ax0, ax1, ay0, ay1, zBottom, waterZ, color) {
    pathOf2(ctx2, [
      project(ax0, ay0, zBottom, cam),
      project(ax1, ay1, zBottom, cam),
      project(ax1, ay1, waterZ, cam),
      project(ax0, ay0, waterZ, cam)
    ]);
    ctx2.fillStyle = color;
    ctx2.fill();
  }
  function rotateAboutY(p, pivot, a) {
    const dx = p[0] - pivot[0];
    const dz = p[2] - pivot[2];
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [pivot[0] + dx * c - dz * s, p[1], pivot[2] + dx * s + dz * c];
  }
  function rotateAboutX(p, pivot, a) {
    const dy = p[1] - pivot[1];
    const dz = p[2] - pivot[2];
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [p[0], pivot[1] + dy * c - dz * s, pivot[2] + dy * s + dz * c];
  }
  var LIGHT = (() => {
    const v = [0.45, 0.32, 0.83];
    const len = Math.hypot(...v);
    return [v[0] / len, v[1] / len, v[2] / len];
  })();
  function drawBlock(ctx2, cam, from, dir, t, base, fall) {
    const geo = boxOf(from);
    const corners = [];
    for (let i = 0; i < 8; i++) {
      const dx = i >> 2 & 1;
      const dy = i >> 1 & 1;
      const dz = i & 1;
      corners.push([
        geo.min[0] + geo.size[0] * dx,
        geo.min[1] + geo.size[1] * dy,
        geo.min[2] + geo.size[2] * dz
      ]);
    }
    let pts = corners;
    if (dir && t > 0) {
      const angle = Math.PI / 2 * t;
      pts = corners.map((p) => {
        switch (dir) {
          case "right":
            return rotateAboutY(p, [geo.min[0] + geo.size[0], 0, 0], -angle);
          case "left":
            return rotateAboutY(p, [geo.min[0], 0, 0], angle);
          case "down":
            return rotateAboutX(p, [0, geo.min[1] + geo.size[1], 0], -angle);
          case "up":
            return rotateAboutX(p, [0, geo.min[1], 0], angle);
        }
      });
    }
    if (fall) {
      let ax = 0;
      let ay = 0;
      let az = 0;
      for (const p of pts) {
        ax += p[0];
        ay += p[1];
        az += p[2];
      }
      const c = [ax / 8, ay / 8, az / 8];
      pts = pts.map((p) => {
        let q = p;
        if (dir && fall.spin !== 0) {
          switch (dir) {
            case "right":
              q = rotateAboutY(p, c, -fall.spin);
              break;
            case "left":
              q = rotateAboutY(p, c, fall.spin);
              break;
            case "down":
              q = rotateAboutX(p, c, -fall.spin);
              break;
            case "up":
              q = rotateAboutX(p, c, fall.spin);
              break;
          }
        }
        return [q[0], q[1], q[2] + fall.dz];
      });
      ctx2.globalAlpha = fall.alpha;
    }
    const faces = [
      [0, 2, 6, 4],
      // z-
      [1, 5, 7, 3],
      // z+
      [0, 1, 3, 2],
      // x-
      [4, 6, 7, 5],
      // x+
      [0, 4, 5, 1],
      // y-
      [2, 3, 7, 6]
      // y+
    ];
    const order = faces.map((f) => {
      const depth = f.reduce((s, i) => s + pts[i][0] + pts[i][1] + pts[i][2], 0) / 4;
      return { f, depth };
    }).sort((a, b) => a.depth - b.depth);
    for (const { f } of order) {
      const p0 = pts[f[0]];
      const p1 = pts[f[1]];
      const p2 = pts[f[2]];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const lambert = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      const k = 0.62 + 0.52 * lambert;
      pathOf2(ctx2, f.map((i) => project(pts[i][0], pts[i][1], pts[i][2], cam)));
      ctx2.fillStyle = shade(base, k);
      ctx2.fill();
      ctx2.strokeStyle = "rgba(0,0,0,0.22)";
      ctx2.lineWidth = 0.7;
      ctx2.stroke();
    }
    if (fall) ctx2.globalAlpha = 1;
  }
  function blockShadow(cam, b) {
    const geo = boxOf(b);
    const cx = geo.min[0] + geo.size[0] / 2;
    const cy = geo.min[1] + geo.size[1] / 2;
    const [sx, sy] = project(cx, cy, 0, cam);
    const w = (geo.size[0] + geo.size[1]) / 2 * (TW / 2) * cam.scale * 1.15;
    return [sx, sy, w];
  }
  function fitCamera(cols, rows, width, height, padding = 56, insets2 = { top: 0, bottom: 0 }) {
    const zLow = -0.4;
    const zHigh = 2.1;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const x of [0, cols]) {
      for (const y of [0, rows]) {
        for (const z of [zLow, zHigh]) {
          const [sx, sy] = project(x, y, z, { ox: 0, oy: 0, scale: 1 });
          minX = Math.min(minX, sx);
          maxX = Math.max(maxX, sx);
          minY = Math.min(minY, sy);
          maxY = Math.max(maxY, sy);
        }
      }
    }
    const top = Math.max(0, insets2.top || 0);
    const bottom = Math.max(0, insets2.bottom || 0);
    const scale = Math.min(
      (width - padding * 2) / (maxX - minX),
      (height - padding * 2 - top - bottom) / (maxY - minY)
    );
    const ox = width / 2 - (minX + maxX) / 2 * scale;
    const oy = height / 2 + (top - bottom) / 2 - (minY + maxY) / 2 * scale;
    return { ox, oy, scale };
  }

  // ../block-roll/src/render/water.ts
  var WATER_Z = -0.12;
  var AXIS_UNIT = Math.hypot(TW / 2, TH / 2);
  function enterPlane(ctx2, cam, zw) {
    const sx = TW / 2 * cam.scale;
    const sy = TH / 2 * cam.scale;
    ctx2.transform(sx, sy, -sx, sy, cam.ox, cam.oy - zw * TZ * cam.scale);
  }
  function worldBounds(cam, w, h, zw) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const corners = [
      [0, 0],
      [w, 0],
      [0, h],
      [w, h]
    ];
    for (const [sx, sy] of corners) {
      const u = (sx - cam.ox) / (cam.scale * (TW / 2));
      const v = ((sy - cam.oy) / cam.scale + zw * TZ) / (TH / 2);
      const x = (u + v) / 2;
      const y = (v - u) / 2;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    return { minX, maxX, minY, maxY };
  }
  function waveLayer(ctx2, cam, b, time, color, axis, phase) {
    const GAP = 2;
    const AMP = 0.14;
    const speed = axis === "x" ? 0.5 : 0.36;
    const from = axis === "x" ? b.minY : b.minX;
    const to = axis === "x" ? b.maxY : b.maxX;
    const step = axis === "x" ? b.minX : b.minY;
    const stepEnd = axis === "x" ? b.maxX : b.maxY;
    ctx2.strokeStyle = color;
    ctx2.lineWidth = 1.1 / (AXIS_UNIT * cam.scale);
    for (let base = Math.floor(from / GAP) * GAP; base <= to + GAP; base += GAP) {
      ctx2.globalAlpha = 0.2 + 0.1 * (0.5 + 0.5 * Math.sin(base * 0.83 + time * 0.35 + phase));
      ctx2.beginPath();
      let drawing = false;
      for (let s = step - 1.5; s <= stepEnd + 1.5; s += 0.5) {
        const wob = Math.sin(s * 0.44 + time * speed + base * 0.31 + phase) * AMP;
        const crest = Math.sin(s * 2.1 + time * speed * 1.9 + base * 0.51 + phase) + 0.6 * Math.sin(s * 3.7 - time * 0.8 + base * 0.13);
        const on = crest > 1.05;
        const px = axis === "x" ? s : base + wob;
        const py = axis === "x" ? base + wob : s;
        if (on) {
          if (!drawing) {
            ctx2.moveTo(px, py);
            drawing = true;
          } else {
            ctx2.lineTo(px, py);
          }
        } else {
          drawing = false;
        }
      }
      ctx2.stroke();
    }
    ctx2.globalAlpha = 1;
  }
  function paintSeaBase(ctx2, w, h, sea) {
    const g2 = ctx2.createLinearGradient(0, 0, 0, h);
    g2.addColorStop(0, sea.deep);
    g2.addColorStop(0.45, sea.mid);
    g2.addColorStop(1, sea.shallow);
    ctx2.fillStyle = g2;
    ctx2.fillRect(0, 0, w, h);
    const v = ctx2.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.78);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.3)");
    ctx2.fillStyle = v;
    ctx2.fillRect(0, 0, w, h);
  }
  function paintWaves(ctx2, cam, w, h, time, sea) {
    const b = worldBounds(cam, w, h, WATER_Z);
    ctx2.save();
    enterPlane(ctx2, cam, WATER_Z);
    ctx2.lineCap = "round";
    waveLayer(ctx2, cam, b, time, sea.crest, "x", 0);
    waveLayer(ctx2, cam, b, time, sea.crest, "y", 2.3);
    ctx2.restore();
  }
  function drawIslandShadow(ctx2, center, radius, alpha) {
    const [cx, cy] = center;
    const g2 = ctx2.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
    g2.addColorStop(0, `rgba(2,12,20,${alpha})`);
    g2.addColorStop(0.6, `rgba(2,12,20,${alpha * 0.5})`);
    g2.addColorStop(1, "rgba(2,12,20,0)");
    ctx2.fillStyle = g2;
    ctx2.beginPath();
    ctx2.ellipse(cx, cy, radius, radius * 0.5, 0, 0, Math.PI * 2);
    ctx2.fill();
  }
  function drawRipples(ctx2, cam, cx, cy, time, color) {
    const COUNT = 3;
    const DUR = 7.5;
    const MAX_R = 6.5;
    ctx2.save();
    enterPlane(ctx2, cam, WATER_Z);
    ctx2.strokeStyle = color;
    for (let i = 0; i < COUNT; i++) {
      const p = (time / DUR + i / COUNT) % 1;
      const r = 2.2 + p * MAX_R;
      const a = (1 - p) * (1 - p) * 0.16;
      if (a < 0.012) continue;
      ctx2.globalAlpha = a;
      ctx2.lineWidth = (0.8 + p * 1.6) / (AXIS_UNIT * cam.scale);
      ctx2.beginPath();
      ctx2.arc(cx, cy, r, 0, Math.PI * 2);
      ctx2.stroke();
    }
    ctx2.restore();
  }
  function drawSplash(ctx2, cam, cx, cy, p, color) {
    if (p <= 0 || p >= 1) return;
    ctx2.save();
    enterPlane(ctx2, cam, WATER_Z);
    ctx2.strokeStyle = color;
    const rings = [
      { r0: 0.3, r1: 2.4, a: 0.6, dur: 1 },
      { r0: 0.2, r1: 1.3, a: 0.42, dur: 0.68 }
    ];
    for (const ring of rings) {
      const q = Math.min(1, p / ring.dur);
      if (q >= 1) continue;
      const r = ring.r0 + (ring.r1 - ring.r0) * (1 - Math.pow(1 - q, 2.6));
      ctx2.globalAlpha = ring.a * (1 - q) * (1 - q);
      ctx2.lineWidth = (2 + q * 2.4) / (AXIS_UNIT * cam.scale);
      ctx2.beginPath();
      ctx2.arc(cx, cy, r, 0, Math.PI * 2);
      ctx2.stroke();
    }
    const f = Math.max(0, 1 - p / 0.45);
    if (f > 0) {
      ctx2.globalAlpha = f * f * 0.75;
      ctx2.fillStyle = color;
      ctx2.beginPath();
      ctx2.arc(cx, cy, 0.5 * f + 0.05, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
  }
  function openSeaMask(board, bridgesOn) {
    const solid = (x, y) => {
      const t = tileAt(board, x, y);
      if (t === "void") return false;
      if (t === "bridge" && !bridgesOn) return false;
      return true;
    };
    const reached = /* @__PURE__ */ new Set();
    const queue = [];
    for (let y = 0; y < board.rows; y++) {
      for (let x = 0; x < board.cols; x++) {
        if ((x === 0 || y === 0 || x === board.cols - 1 || y === board.rows - 1) && !solid(x, y)) {
          reached.add(`${x},${y}`);
          queue.push([x, y]);
        }
      }
    }
    while (queue.length > 0) {
      const [x, y] = queue.pop();
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]) {
        const nx2 = x + dx;
        const ny2 = y + dy;
        if (nx2 < 0 || ny2 < 0 || nx2 >= board.cols || ny2 >= board.rows) continue;
        const k = `${nx2},${ny2}`;
        if (!reached.has(k) && !solid(nx2, ny2)) {
          reached.add(k);
          queue.push([nx2, ny2]);
        }
      }
    }
    return reached;
  }
  function coastEdges(board, bridgesOn) {
    const solid = (x, y) => {
      const t = tileAt(board, x, y);
      if (t === "void") return false;
      if (t === "bridge" && !bridgesOn) return false;
      return true;
    };
    const reached = openSeaMask(board, bridgesOn);
    const openSea = (x, y) => x < 0 || y < 0 || x >= board.cols || y >= board.rows || reached.has(`${x},${y}`);
    const out = [];
    for (let y = 0; y < board.rows; y++) {
      for (let x = 0; x < board.cols; x++) {
        if (!solid(x, y)) continue;
        if (!solid(x + 1, y))
          out.push({ x0: x + 1, y0: y, x1: x + 1, y1: y + 1, nx: 1, ny: 0, exterior: openSea(x + 1, y) });
        if (!solid(x, y + 1))
          out.push({ x0: x, y0: y + 1, x1: x + 1, y1: y + 1, nx: 0, ny: 1, exterior: openSea(x, y + 1) });
        if (!solid(x, y - 1))
          out.push({ x0: x, y0: y, x1: x + 1, y1: y, nx: 0, ny: -1, exterior: openSea(x, y - 1) });
        if (!solid(x - 1, y))
          out.push({ x0: x, y0: y, x1: x, y1: y + 1, nx: -1, ny: 0, exterior: openSea(x - 1, y) });
      }
    }
    return out;
  }
  function interiorHoles(board, bridgesOn) {
    const solid = (x, y) => {
      const t = tileAt(board, x, y);
      if (t === "void") return false;
      if (t === "bridge" && !bridgesOn) return false;
      return true;
    };
    const reached = openSeaMask(board, bridgesOn);
    const holes = [];
    for (let y = 0; y < board.rows; y++) {
      for (let x = 0; x < board.cols; x++) {
        if (!solid(x, y) && !reached.has(`${x},${y}`)) holes.push([x, y]);
      }
    }
    return holes;
  }
  function clipWaterOpenings(ctx2, cam, edges) {
    const tiles = /* @__PURE__ */ new Set();
    for (const e of edges) {
      const wx2 = e.x0 + (e.nx === -1 ? -1 : 0);
      const wy = e.y0 + (e.ny === -1 ? -1 : 0);
      tiles.add(`${wx2},${wy}`);
    }
    ctx2.beginPath();
    for (const key2 of tiles) {
      const comma = key2.indexOf(",");
      const wx2 = Number(key2.slice(0, comma));
      const wy = Number(key2.slice(comma + 1));
      const pts = [
        project(wx2, wy, 0, cam),
        project(wx2 + 1, wy, 0, cam),
        project(wx2 + 1, wy + 1, 0, cam),
        project(wx2, wy + 1, 0, cam)
      ];
      pts.forEach(([px, py], i) => i === 0 ? ctx2.moveTo(px, py) : ctx2.lineTo(px, py));
      ctx2.closePath();
    }
    ctx2.clip();
  }
  function drawHoleWater(ctx2, cam, holes, color) {
    if (holes.length === 0) return;
    const set = new Set(holes.map(([x, y]) => `${x},${y}`));
    const seen = /* @__PURE__ */ new Set();
    const diamond = (x, y, z) => {
      const pts = [
        project(x, y, z, cam),
        project(x + 1, y, z, cam),
        project(x + 1, y + 1, z, cam),
        project(x, y + 1, z, cam)
      ];
      pts.forEach(([px, py], i) => i === 0 ? ctx2.moveTo(px, py) : ctx2.lineTo(px, py));
      ctx2.closePath();
    };
    for (const [x0, y0] of holes) {
      const start = `${x0},${y0}`;
      if (seen.has(start)) continue;
      const cluster = [];
      const stack = [[x0, y0]];
      seen.add(start);
      while (stack.length > 0) {
        const [x, y] = stack.pop();
        cluster.push([x, y]);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ]) {
          const k = `${x + dx},${y + dy}`;
          if (set.has(k) && !seen.has(k)) {
            seen.add(k);
            stack.push([x + dx, y + dy]);
          }
        }
      }
      ctx2.save();
      ctx2.beginPath();
      for (const [x, y] of cluster) diamond(x, y, 0);
      ctx2.clip();
      ctx2.beginPath();
      for (const [x, y] of cluster) diamond(x, y, WATER_Z);
      ctx2.fillStyle = color;
      ctx2.globalAlpha = 0.88;
      ctx2.fill();
      ctx2.restore();
    }
  }
  function drawFoam(ctx2, cam, edges, time, color) {
    const visible = edges.filter((e) => (e.nx === 1 || e.ny === 1) && e.exterior);
    if (visible.length === 0) return;
    ctx2.save();
    clipWaterOpenings(ctx2, cam, edges);
    enterPlane(ctx2, cam, WATER_Z);
    ctx2.lineCap = "round";
    ctx2.strokeStyle = color;
    for (const pass of [0, 1]) {
      ctx2.globalAlpha = pass === 0 ? 0.18 : 0.55;
      ctx2.lineWidth = (pass === 0 ? 5.5 : 1.7) / (AXIS_UNIT * cam.scale);
      ctx2.beginPath();
      visible.forEach((e, i) => {
        const off = 0.085 + Math.sin(time * 1.25 + i * 1.7) * 0.045;
        const ax = e.x0 + e.nx * off;
        const ay = e.y0 + e.ny * off;
        const bx = e.x1 + e.nx * off;
        const by = e.y1 + e.ny * off;
        ctx2.moveTo(ax, ay);
        ctx2.lineTo(bx, by);
      });
      ctx2.stroke();
    }
    ctx2.restore();
  }

  // ../block-roll/src/render/renderer.ts
  var THICK = 0.36;
  var WET_COLOR = "rgba(3,26,38,0.62)";
  var FALL_DZ = 2.4;
  var WAVES_FPS = 12;
  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  var Renderer = class {
    constructor(canvas2, createCanvas = () => document.createElement("canvas")) {
      __publicField(this, "canvas", canvas2);
      __publicField(this, "createCanvas", createCanvas);
      __publicField(this, "ctx");
      __publicField(this, "dpr", 1);
      /** 不带起伏的相机，海面用它，保证水是静的 */
      __publicField(this, "baseCam", { ox: 0, oy: 0, scale: 1 });
      /** 关卡（板子与方块）用的相机，每帧叠加浮沉偏移 */
      __publicField(this, "cam", { ox: 0, oy: 0, scale: 1 });
      __publicField(this, "board", null);
      __publicField(this, "theme", null);
      __publicField(this, "w", 1);
      __publicField(this, "h", 1);
      /** HUD 占用的上下留白；棋盘在剩余可用区里居中，避免被顶栏 / 底栏遮挡 */
      __publicField(this, "insets", { top: 0, bottom: 0 });
      /** 关卡代际：换关即失效地格层，避免"同尺寸不同关卡"复用脏缓存 */
      __publicField(this, "bakeSeq", 0);
      __publicField(this, "coastKey", "");
      __publicField(this, "coast", []);
      __publicField(this, "holes", []);
      /** 与外海连通的水格（key = "x,y"），用于判断墙面是否浸水 */
      __publicField(this, "openSea", /* @__PURE__ */ new Set());
      __publicField(this, "goalCells", []);
      __publicField(this, "seaLayer", null);
      __publicField(this, "seaKey", "");
      __publicField(this, "wavesLayer", null);
      __publicField(this, "wavesKey", "");
      __publicField(this, "tileLayer", null);
      __publicField(this, "tileKey", "");
      __publicField(this, "glowLayer", null);
      __publicField(this, "glowKey", "");
      const ctx2 = canvas2.getContext("2d");
      if (!ctx2) throw new Error("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 Canvas 2D");
      this.ctx = ctx2;
      this.resize();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(1, rect.width);
      this.h = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.board) {
        this.baseCam = fitCamera(this.board.cols, this.board.rows, this.w, this.h, 56, this.insets);
        this.cam = this.baseCam;
      }
    }
    /** 设置 HUD 占用的上下留白，棋盘会重新居中避让；web 版不调用则行为不变 */
    setInsets(top, bottom) {
      this.insets = { top: Math.max(0, top), bottom: Math.max(0, bottom) };
      if (this.board) {
        this.baseCam = fitCamera(this.board.cols, this.board.rows, this.w, this.h, 56, this.insets);
        this.cam = this.baseCam;
      }
    }
    setLevel(board, theme) {
      this.board = board;
      this.theme = theme;
      this.bakeSeq++;
      this.baseCam = fitCamera(board.cols, board.rows, this.w, this.h, 56, this.insets);
      this.cam = this.baseCam;
      this.coastKey = "";
      this.goalCells = [];
      this.ctx.clearRect(0, 0, this.w, this.h);
    }
    /** 海岸线、内部洞、外海水格只在盘面或机关状态变化时重算，避免每帧分配 */
    coastOf(bridgesOn) {
      if (!this.board) return [];
      const key2 = `${this.bakeSeq}:${bridgesOn ? 1 : 0}`;
      if (key2 !== this.coastKey) {
        this.coast = coastEdges(this.board, bridgesOn);
        this.holes = interiorHoles(this.board, bridgesOn);
        this.openSea = openSeaMask(this.board, bridgesOn);
        this.goalCells = [];
        for (let y = 0; y < this.board.rows; y++) {
          for (let x = 0; x < this.board.cols; x++) {
            if (tileAt(this.board, x, y) === "goal") this.goalCells.push([x, y]);
          }
        }
        this.coastKey = key2;
      }
      return this.coast;
    }
    /** (x,y) 是否为与外海连通的水格（出界也算外海） */
    isOpenSea(x, y) {
      const b = this.board;
      return x < 0 || y < 0 || x >= b.cols || y >= b.rows || this.openSea.has(`${x},${y}`);
    }
    /* ---------- 离屏层管理 ---------- */
    makeLayer() {
      const cv = this.createCanvas();
      cv.width = Math.round(this.w * this.dpr);
      cv.height = Math.round(this.h * this.dpr);
      const ctx2 = cv.getContext("2d");
      ctx2.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      return { cv, ctx: ctx2 };
    }
    blit(layer, yOffset = 0) {
      this.ctx.drawImage(layer.cv, 0, yOffset, this.w, this.h);
    }
    seaOf(theme) {
      const key2 = `${this.w}x${this.h}@${this.dpr}:${theme.id}`;
      if (!this.seaLayer || key2 !== this.seaKey) {
        this.seaLayer = this.makeLayer();
        paintSeaBase(this.seaLayer.ctx, this.w, this.h, theme.sea);
        this.seaKey = key2;
      }
      return this.seaLayer;
    }
    wavesOf(theme, time) {
      const bucket = Math.floor(time * WAVES_FPS);
      const key2 = `${this.w}x${this.h}@${this.dpr}:${theme.id}:${bucket}`;
      if (!this.wavesLayer || key2 !== this.wavesKey) {
        if (!this.wavesLayer) this.wavesLayer = this.makeLayer();
        const { ctx: ctx2 } = this.wavesLayer;
        ctx2.clearRect(0, 0, this.w, this.h);
        paintWaves(ctx2, this.baseCam, this.w, this.h, bucket / WAVES_FPS, theme.sea);
        this.wavesKey = key2;
      }
      return this.wavesLayer;
    }
    glowOf(theme) {
      if (!this.glowLayer || this.glowKey !== theme.id) {
        if (!this.glowLayer) this.glowLayer = this.makeLayer();
        const { ctx: ctx2 } = this.glowLayer;
        ctx2.clearRect(0, 0, this.w, this.h);
        const S = 128;
        const g2 = ctx2.createRadialGradient(this.w / 2, this.h / 2, 2, this.w / 2, this.h / 2, S / 2);
        g2.addColorStop(0, hexAlpha(theme.goalRing, 0.9));
        g2.addColorStop(0.55, hexAlpha(theme.goalRing, 0.35));
        g2.addColorStop(1, hexAlpha(theme.goalRing, 0));
        ctx2.fillStyle = g2;
        ctx2.fillRect(this.w / 2 - S / 2, this.h / 2 - S / 2, S, S);
        this.glowKey = theme.id;
      }
      return this.glowLayer;
    }
    tileLayerOf(bridgesOn) {
      const theme = this.theme;
      const key2 = `${this.bakeSeq}:${bridgesOn ? 1 : 0}:${this.w}x${this.h}@${this.dpr}:${theme.id}`;
      if (!this.tileLayer || key2 !== this.tileKey) {
        if (!this.tileLayer) this.tileLayer = this.makeLayer();
        const { ctx: ctx2 } = this.tileLayer;
        ctx2.clearRect(0, 0, this.w, this.h);
        this.bakeTiles(ctx2, bridgesOn);
        this.tileKey = key2;
      }
      return this.tileLayer;
    }
    /* ---------- 地格层烘焙 ---------- */
    /** 画家序一次性烘焙全部地格。桥的虚线预览是动态层，不进这里 */
    bakeTiles(ctx2, bridgesOn) {
      const board = this.board;
      const theme = this.theme;
      const cam = this.baseCam;
      const order = [];
      for (let y = 0; y < board.rows; y++) {
        for (let x = 0; x < board.cols; x++) order.push([x, y]);
      }
      order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
      for (const [x, y] of order) {
        const kind = tileAt(board, x, y);
        if (kind === "void") continue;
        if (kind === "bridge" && !bridgesOn) continue;
        const checker = (x + y) % 2 === 0;
        let base = checker ? theme.tile : theme.tileAlt;
        if (kind === "fragile") base = theme.fragile;
        if (kind === "bridge") base = theme.bridge;
        const wetX = this.isOpenSea(x + 1, y);
        const wetY = this.isOpenSea(x, y + 1);
        drawBox(ctx2, cam, [x, y, -THICK], [1, 1, THICK], base, {
          outline: "rgba(0,0,0,0.13)",
          wet: wetX || wetY ? { x: wetX, y: wetY, z: WATER_Z, color: WET_COLOR } : void 0
        });
        if (kind === "fragile") this.bakeCracks(ctx2, cam, x, y);
        if (kind === "switch") {
          drawBox(
            ctx2,
            cam,
            [x + 0.2, y + 0.2, 0],
            [0.6, 0.6, bridgesOn ? 0.04 : 0.1],
            bridgesOn ? shade(theme.switchColor, 0.55) : theme.switchColor,
            { outline: "rgba(0,0,0,0.25)" }
          );
        }
        if (kind === "goal") this.bakeGoal(ctx2, cam, x, y, theme);
      }
    }
    bakeCracks(ctx2, cam, x, y) {
      const p = topPoints(x, y, cam);
      ctx2.save();
      ctx2.strokeStyle = "rgba(60,20,0,0.45)";
      ctx2.lineWidth = 1.4;
      ctx2.beginPath();
      ctx2.moveTo(p[0][0] + (p[2][0] - p[0][0]) * 0.3, p[0][1] + (p[2][1] - p[0][1]) * 0.5);
      ctx2.lineTo(p[1][0] + (p[3][0] - p[1][0]) * 0.35, p[1][1] + (p[3][1] - p[1][1]) * 0.35);
      ctx2.lineTo(p[1][0] + (p[3][0] - p[1][0]) * 0.75, p[1][1] + (p[3][1] - p[1][1]) * 0.7);
      ctx2.stroke();
      ctx2.restore();
    }
    /** 目标坑与静止的光环。脉动光晕每帧单独 blit（见 drawGlow） */
    bakeGoal(ctx2, cam, x, y, theme) {
      ctx2.save();
      for (const inset of [0, 0.14]) {
        ctx2.beginPath();
        topPoints(x, y, cam, inset).forEach(
          ([px, py], i) => i === 0 ? ctx2.moveTo(px, py) : ctx2.lineTo(px, py)
        );
        ctx2.closePath();
        ctx2.fillStyle = theme.goalHole;
        ctx2.fill();
      }
      ctx2.strokeStyle = theme.goalRing;
      ctx2.lineWidth = 2;
      ctx2.stroke();
      ctx2.restore();
    }
    /** 目标格脉动光晕：预渲染贴图 + 透明度动画，替代逐帧 shadowBlur */
    drawGlow(theme, time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      const glow = this.glowOf(theme);
      const s = TW * this.baseCam.scale * 2.4;
      this.ctx.globalAlpha = 0.3 + 0.4 * pulse;
      for (const [x, y] of this.goalCells) {
        const [cx, cy] = project(x + 0.5, y + 0.5, 0, this.cam);
        this.ctx.drawImage(glow.cv, this.w / 2 - 64, this.h / 2 - 64, 128, 128, cx - s / 2, cy - s / 2, s, s);
      }
      this.ctx.globalAlpha = 1;
    }
    /* ---------- 每帧绘制 ---------- */
    draw(v, time) {
      const { board, theme, ctx: ctx2 } = this;
      if (!board || !theme) return;
      const base = this.baseCam;
      const bob = (Math.sin(time * 1.1) * 2 + Math.sin(time * 0.63 + 1.4) * 1.1) * base.scale;
      this.cam = { ox: base.ox, oy: base.oy + bob, scale: base.scale };
      this.blit(this.seaOf(theme));
      this.blit(this.wavesOf(theme, time));
      const midX = board.cols / 2;
      const midY = board.rows / 2;
      const [shx, shy] = project(midX + 0.3, midY + 0.3, WATER_Z, base);
      const radius = (board.cols + board.rows) / 2 * (TW / 2) * base.scale * 0.86;
      const lift = bob / Math.max(base.scale, 1e-3);
      drawIslandShadow(ctx2, [shx, shy], radius, 0.36 - lift * 0.022);
      drawRipples(ctx2, base, midX, midY, time, theme.sea.crest);
      this.blit(this.tileLayerOf(v.bridgesOn), bob);
      this.drawGlow(theme, time);
      const coast = this.coastOf(v.bridgesOn);
      drawFoam(ctx2, this.cam, coast, time, theme.sea.foam);
      drawHoleWater(ctx2, this.cam, this.holes, theme.sea.deep);
      if (!v.bridgesOn) this.drawGhostBridges();
      if (v.splash) {
        drawSplash(ctx2, this.cam, v.splash.x, v.splash.y, v.splash.p, theme.sea.foam);
      }
      const fall = v.fall;
      const shown = v.anim ? v.anim.from : fall ? fall.from : v.block;
      const shadowAlpha = fall ? Math.max(0, 1 - fall.roll) : 1;
      if (shadowAlpha > 0.01) {
        const [sx, sy2, sw] = blockShadow(this.cam, shown);
        ctx2.save();
        const g2 = ctx2.createRadialGradient(sx, sy2, 1, sx, sy2, sw);
        g2.addColorStop(0, "rgba(0,0,0,0.45)");
        g2.addColorStop(1, "rgba(0,0,0,0)");
        ctx2.globalAlpha = shadowAlpha;
        ctx2.fillStyle = g2;
        ctx2.beginPath();
        ctx2.ellipse(sx, sy2, sw, sw * 0.5, 0, 0, Math.PI * 2);
        ctx2.fill();
        ctx2.restore();
      }
      if (fall) {
        const p = fall.drop;
        drawBlock(ctx2, this.cam, fall.from, fall.dir, fall.roll, theme.block, {
          // 平方曲线 = 自由落体的加速感，匀速掉下去会像电梯
          dz: -FALL_DZ * p * p,
          // 继续朝同方向翻，掩饰"刚好停在 90°"这一帧
          spin: p * 0.95,
          // 越过水面之后渐隐：海是画在方块下面的，不减透明度会像浮在半空
          alpha: 1 - smoothstep(0.3, 0.85, p)
        });
      } else {
        const from = v.anim ? v.anim.from : v.block;
        drawBlock(ctx2, this.cam, from, v.anim ? v.anim.dir : null, v.anim ? v.anim.t : 0, theme.block);
      }
      if (v.won) this.drawWin(time);
    }
    /** 未开启的机关桥虚线。数量少（每关至多几格），直接画比进烘焙层干净 */
    drawGhostBridges() {
      const board = this.board;
      const theme = this.theme;
      const { ctx: ctx2 } = this;
      ctx2.save();
      ctx2.setLineDash([5, 5]);
      ctx2.strokeStyle = shade(theme.bridge, 0.85);
      ctx2.globalAlpha = 0.45;
      ctx2.lineWidth = 1.2;
      for (let y = 0; y < board.rows; y++) {
        for (let x = 0; x < board.cols; x++) {
          if (tileAt(board, x, y) !== "bridge") continue;
          ctx2.beginPath();
          topPoints(x, y, this.cam, 0.08).forEach(
            ([px, py], i) => i === 0 ? ctx2.moveTo(px, py) : ctx2.lineTo(px, py)
          );
          ctx2.closePath();
          ctx2.stroke();
        }
      }
      ctx2.restore();
    }
    drawWin(time) {
      const { ctx: ctx2, theme, board } = this;
      if (!theme || !board) return;
      const t = time * 1.6 % 1;
      const center = project(board.cols / 2, board.rows / 2, 0, this.cam);
      ctx2.save();
      ctx2.strokeStyle = theme.goalRing;
      ctx2.globalAlpha = 1 - t;
      ctx2.lineWidth = 2.5;
      ctx2.beginPath();
      ctx2.ellipse(center[0], center[1], 40 + t * 140, 20 + t * 70, 0, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.restore();
    }
  };
  function topPoints(x, y, cam, inset = 0) {
    const a = inset;
    const b = 1 - inset;
    return [
      project(x + a, y + a, 0, cam),
      project(x + b, y + a, 0, cam),
      project(x + b, y + b, 0, cam),
      project(x + a, y + b, 0, cam)
    ];
  }
  function hexAlpha(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }

  // src/main.ts
  var TIMING = __spreadValues({}, DEFAULT_TIMING);
  var WIN_COINS = 10;
  var REVIVE_COST = 5;
  var gameScreen = "select";
  var selectedLevel = 0;
  var canvas = wx.createCanvas();
  patchCanvas(canvas, screen.width, screen.height);
  var ctx = canvas.getContext("2d");
  var renderer = new Renderer(canvas, createOffscreenCanvas);
  var platformInfo = detectPlatform();
  var profile = new Profile(defaultLangFor(platformInfo));
  var i18n = new I18n(profile.lang);
  var ui = new CanvasUi(ctx, screen.width, screen.height, i18n);
  renderer.setInsets(...insets());
  function insets() {
    const v = gameScreen === "select" ? computeSelectInsets(screen.height) : computeInsets(screen.height);
    return [v.top, v.bottom];
  }
  var loading = new LoadingScreen(ctx, screen.width, screen.height);
  var LOAD_MIN_MS = 1300;
  var FADE_MS = 380;
  var loadPhase = "loading";
  var loadElapsed = 0;
  var loadProgress = 0;
  var fadeAlpha = 1;
  var lastFrame = 0;
  var bgStarted = false;
  var bgSettled = false;
  var prewarmIndex = 0;
  function startBackgroundLoad() {
    if (bgStarted) return;
    bgStarted = true;
    const settle = () => {
      bgSettled = true;
    };
    if (typeof wx.createImage !== "function") {
      settle();
      return;
    }
    try {
      const img = wx.createImage();
      img.onload = () => {
        loading.setBackground(img);
        settle();
      };
      img.onerror = settle;
      img.src = "assets/loading-bg.jpg";
      setTimeout(settle, 2e3);
    } catch (e) {
      settle();
    }
  }
  function realLoadProgress() {
    const bg = bgSettled ? 0.45 : 0;
    const prewarm = 0.55 * (prewarmIndex / LEVELS.length);
    return bg + prewarm;
  }
  var sfx = new Sfx(wxVisibility);
  var progress = new Progress();
  var platform = new WxPlatform();
  void platform.init();
  var firstDef = LEVELS[0];
  var session = new Session(parseLevel(firstDef), 0, 0, TIMING, false);
  var wonInfo = { text: "", nextLabel: "" };
  var winReward = null;
  var audioUnlocked = false;
  var panel = "none";
  var langPicker = false;
  var pendingLang = i18n.current;
  var resetConfirm = false;
  function buzz() {
    var _a7;
    if (!profile.vibrate) return;
    try {
      (_a7 = wx.vibrateShort) == null ? void 0 : _a7.call(wx, { type: "light" });
    } catch (e) {
    }
  }
  function setPanel(next) {
    panel = next;
    langPicker = false;
    resetConfirm = false;
    pendingLang = i18n.current;
    if (next !== "none") {
      session.pause();
      sfx.pauseForAd();
    } else {
      session.resume();
      sfx.resumeFromAd();
    }
  }
  function loadLevel(i) {
    const index = Math.max(0, Math.min(LEVELS.length - 1, i));
    const def = LEVELS[index];
    const board = parseLevel(def);
    const sol = solve(board);
    session.loadLevel(index, board, sol ? sol.moves : 0);
    renderer.setLevel(board, themeFor(def.id));
    ui.clearSwipe();
    winReward = null;
  }
  function playRewarded(onCompleted, failMsgKey, failParams) {
    const opened = platform.showAd("rewarded", {
      onOpen: () => {
        session.pause();
        sfx.pauseForAd();
      },
      onClose: (completed) => {
        session.resume();
        sfx.resumeFromAd();
        if (completed) {
          buzz();
          onCompleted();
        } else {
          ui.showToast(i18n.t(failMsgKey, failParams), performance.now());
        }
      }
    });
    if (!opened) ui.showToast(i18n.t("toastAdUnavailable"), performance.now());
  }
  function reviveAndContinue() {
    session.revive();
    setPanel("none");
    ui.showToast(i18n.t("toastContinue"), performance.now());
  }
  function unlockedMax() {
    return Math.min(LEVELS.length, profile.highestUnlocked());
  }
  function isUnlocked(i) {
    return i + 1 <= unlockedMax();
  }
  function showLevelSelect(focusIndex) {
    gameScreen = "select";
    panel = "none";
    const target = focusIndex != null ? focusIndex : selectedLevel;
    selectedLevel = Math.max(0, Math.min(LEVELS.length - 1, target));
    loadLevel(selectedLevel);
    session.pause();
    renderer.setInsets(...insets());
    ui.clearSwipe();
  }
  function startSelectedLevel() {
    if (!isUnlocked(selectedLevel)) return;
    gameScreen = "battle";
    loadLevel(selectedLevel);
    session.resume();
    renderer.setInsets(...insets());
    buzz();
  }
  function shiftLevel(delta) {
    const next = Math.max(0, Math.min(LEVELS.length - 1, selectedLevel + delta));
    if (next === selectedLevel) return;
    selectedLevel = next;
    loadLevel(selectedLevel);
    session.pause();
    buzz();
  }
  function selectedLevelInfo() {
    var _a7;
    const def = LEVELS[selectedLevel];
    const best = (_a7 = progress.bestFor(def.id)) != null ? _a7 : null;
    return {
      index: selectedLevel + 1,
      name: levelName(def.name, def.id, i18n.current),
      best,
      cleared: profile.isCleared(def.id),
      unlocked: isUnlocked(selectedLevel),
      selected: true
    };
  }
  function handleEvent(ev) {
    switch (ev.kind) {
      case "roll":
        sfx.roll(ev.dir);
        break;
      case "switch":
        sfx.switchOn(0.13);
        break;
      case "crack":
        sfx.crack();
        break;
      case "whoosh":
        sfx.fall();
        break;
      case "splash":
        sfx.splash();
        break;
      case "fell":
        setPanel("revive");
        break;
      case "win": {
        const def = LEVELS[session.levelIndex];
        progress.recordBest(def.id, ev.moves);
        profile.recordClear(def.id);
        profile.addCoins(WIN_COINS);
        winReward = { base: WIN_COINS, doubled: false };
        buzz();
        const isLast = session.levelIndex === LEVELS.length - 1;
        wonInfo = {
          text: i18n.t("winDesc", { a: ev.moves, b: session.optimal }),
          nextLabel: i18n.t(isLast ? "backToFirst" : "nextLevel")
        };
        sfx.win();
        break;
      }
      case "undo":
        sfx.undo();
        break;
      case "restart":
        sfx.restart();
        break;
      case "fallStart":
        break;
    }
  }
  function handleAction(a) {
    if (a.type === "toggleSound") {
      const muted = sfx.toggleMute();
      progress.setMuted(muted);
      profile.setMuted(muted);
      return;
    }
    if (a.type === "nextLevel") {
      const isLast = session.levelIndex === LEVELS.length - 1;
      showLevelSelect(isLast ? 0 : session.levelIndex + 1);
      return;
    }
    for (const ev of session.dispatch(a)) handleEvent(ev);
  }
  function applyLang(lang) {
    i18n.setLang(lang);
    profile.setLang(lang);
    if (gameScreen === "battle" && session.state === "won") {
      const isLast = session.levelIndex === LEVELS.length - 1;
      wonInfo = {
        text: i18n.t("winDesc", { a: session.moves, b: session.optimal }),
        nextLabel: i18n.t(isLast ? "backToFirst" : "nextLevel")
      };
    }
    ui.showToast(i18n.t("toastLanguageChanged"), performance.now());
  }
  function uiAction(a) {
    switch (a) {
      case "undo":
        handleAction(UNDO);
        break;
      case "restart":
        if (panel === "revive") setPanel("none");
        handleAction(RESTART);
        break;
      case "sound":
        handleAction(TOGGLE_SOUND);
        break;
      case "next":
        handleAction(NEXT_LEVEL);
        break;
      case "signin":
        setPanel("signin");
        break;
      case "settings":
        setPanel("settings");
        break;
      case "panelClose":
        // 复活面板的 × = 放弃本局，回到选关界面（showLevelSelect 内部会关闭面板、
        // 重载当前关并把 session 从 failed 恢复为可再次进入的状态）。
        // 签到 / 设置面板仍只是关闭面板。
        if (panel === "revive") {
          showLevelSelect(session.levelIndex);
        } else {
          setPanel("none");
        }
        break;
      case "signinClaim": {
        const result = profile.signIn();
        if (result) {
          buzz();
          ui.showToast(
            result.bonus ? i18n.t("toastSignInStreak", { a: result.streak, b: result.reward }) : i18n.t("toastSignIn", { n: result.reward }),
            performance.now()
          );
        }
        break;
      }
      case "setSound":
        handleAction(TOGGLE_SOUND);
        break;
      case "setVibrate":
        profile.setVibrate(!profile.vibrate);
        buzz();
        break;
      case "setTips":
        profile.setTips(!profile.tips);
        break;
      case "openLangPicker":
        langPicker = true;
        pendingLang = i18n.current;
        break;
      case "closeLangPicker":
        langPicker = false;
        pendingLang = i18n.current;
        break;
      case "pickLangZh":
        pendingLang = "zh-CN";
        break;
      case "pickLangEn":
        pendingLang = "en";
        break;
      case "confirmLang":
        applyLang(pendingLang);
        langPicker = false;
        break;
      case "openResetConfirm":
        resetConfirm = true;
        break;
      case "cancelReset":
        resetConfirm = false;
        break;
      case "confirmResetProgress": {
        resetConfirm = false;
        progress.reset();
        profile.reset();
        void sfx.setMuted(profile.muted);
        setPanel("none");
        selectedLevel = 0;
        showLevelSelect(0);
        ui.showToast(i18n.t("toastProgressReset"), performance.now());
        break;
      }
      case "selectPrev":
        shiftLevel(-1);
        break;
      case "selectNext":
        shiftLevel(1);
        break;
      case "selectPlay":
        startSelectedLevel();
        break;
      case "backToSelect":
        showLevelSelect(session.levelIndex);
        break;
      case "reviveWithCoins":
        if (profile.spendCoins(REVIVE_COST)) {
          reviveAndContinue();
        } else {
          ui.showToast(i18n.t("toastNotEnoughCoins"), performance.now());
        }
        break;
      case "reviveWithAd":
        playRewarded(reviveAndContinue, "toastAdNotFinishedRevive");
        break;
      case "doubleCoins": {
        if (!winReward || winReward.doubled) break;
        const bonus = winReward.base;
        playRewarded(() => {
          if (winReward && !winReward.doubled) {
            profile.addCoins(bonus);
            winReward = __spreadProps(__spreadValues({}, winReward), { doubled: true });
            ui.showToast(i18n.t("toastCoinsDoubled", { n: bonus }), performance.now());
          }
        }, "toastAdNotFinishedDouble");
        break;
      }
      default:
        if (gameScreen !== "battle") break;
        handleAction(moveAction(a));
        break;
    }
  }
  var SWIPE_MIN = 26;
  var touch = null;
  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    sfx.unlock();
  }
  wx.onTouchStart((e) => {
    var _a7;
    unlockAudio();
    if (loadPhase !== "ready") return;
    const t = (_a7 = e.touches) == null ? void 0 : _a7[0];
    if (!t || touch) return;
    const hit = ui.hitTest(t.clientX, t.clientY, session.state === "won", panel, langPicker, resetConfirm);
    if (hit) {
      uiAction(hit);
      return;
    }
    if (gameScreen === "select") return;
    if (panel !== "none" || session.state === "won" || session.state === "falling") return;
    touch = { x: t.clientX, y: t.clientY, used: false };
    ui.setSwipe(t.clientX, t.clientY, 0, 0, false);
  });
  wx.onTouchMove((e) => {
    var _a7;
    const t = (_a7 = e.touches) == null ? void 0 : _a7[0];
    if (!touch || !t) return;
    const dx = t.clientX - touch.x;
    const dy = t.clientY - touch.y;
    const dist = Math.hypot(dx, dy);
    ui.setSwipe(touch.x, touch.y, dx, dy, touch.used);
    if (touch.used || dist < SWIPE_MIN) return;
    touch.used = true;
    handleAction(moveAction(dirFromScreen(dx, dy)));
    progress.markTipSeen();
    ui.setSwipe(touch.x, touch.y, dx, dy, true);
  });
  wx.onTouchEnd(() => {
    touch = null;
    ui.clearSwipe();
  });
  wx.onTouchCancel(() => {
    touch = null;
    ui.clearSwipe();
  });
  var _a4;
  (_a4 = wx.onHide) == null ? void 0 : _a4.call(wx, () => {
    session.pause();
    sfx.pauseForAd();
  });
  var _a5;
  (_a5 = wx.onShow) == null ? void 0 : _a5.call(wx, () => {
    session.resume();
    sfx.resumeFromAd();
  });
  var _a6;
  (_a6 = wx.onWindowResize) == null ? void 0 : _a6.call(wx, () => {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    refreshLayout();
    renderer.resize();
    renderer.setInsets(...insets());
    ui.resize(info.windowWidth, info.windowHeight);
    loading.resize(info.windowWidth, info.windowHeight);
  });
  function drawGameFrame(now, advance) {
    const selecting = gameScreen === "select";
    if (advance && !selecting) {
      for (const ev of session.update(now)) handleEvent(ev);
    }
    renderer.draw(session.view(), now / 1e3);
    const def = LEVELS[session.levelIndex];
    ui.draw(
      {
        screen: gameScreen,
        levelText: i18n.t("levelNo", { n: `${session.levelIndex + 1} / ${LEVELS.length}` }),
        levelName: levelName(def.name, def.id, i18n.current),
        moves: session.moves,
        best: session.optimal > 0 ? session.optimal : null,
        canUndo: session.canUndo,
        muted: sfx.isMuted,
        won: !selecting && session.state === "won",
        winText: wonInfo.text,
        nextLabel: wonInfo.nextLabel,
        panel,
        langPicker,
        pendingLang,
        resetConfirm,
        signIn: profile.signInInfo(),
        settings: __spreadProps(__spreadValues({}, profile.settingsInfo()), { muted: sfx.isMuted }),
        levelCount: LEVELS.length,
        clearedCount: profile.settingsInfo().cleared,
        selectedLevel: selectedLevelInfo(),
        coins: profile.coins,
        reviveCost: REVIVE_COST,
        winReward: !selecting && session.state === "won" ? winReward : null
      },
      now
    );
  }
  function frame(now) {
    const dt = lastFrame ? Math.min(64, now - lastFrame) : 16;
    lastFrame = now;
    if (loadPhase === "loading") {
      loadElapsed += dt;
      startBackgroundLoad();
      if (prewarmIndex < LEVELS.length) {
        solve(parseLevel(LEVELS[prewarmIndex]));
        prewarmIndex++;
      }
      const timeP = Math.min(1, loadElapsed / LOAD_MIN_MS);
      loadProgress = Math.min(timeP, realLoadProgress()) * 100;
      if (timeP >= 1 && realLoadProgress() >= 1) {
        loadPhase = "fading";
      }
      loading.draw(loadProgress, 1);
    } else if (loadPhase === "fading") {
      fadeAlpha -= dt / FADE_MS;
      drawGameFrame(now, false);
      loading.draw(100, Math.max(0, fadeAlpha));
      if (fadeAlpha <= 0) loadPhase = "ready";
    } else {
      drawGameFrame(now, true);
    }
    requestAnimationFrame(frame);
  }
  globalThis.__blockRollDebug = () => ({
    moves: session.moves,
    state: session.state,
    level: session.levelIndex,
    muted: sfx.isMuted,
    canUndo: session.canUndo,
    block: __spreadValues({}, session.game.block),
    won: session.game.won,
    panel,
    langPicker,
    pendingLang,
    resetConfirm,
    screen: gameScreen,
    selectedLevel: selectedLevel + 1,
    unlockedMax: unlockedMax(),
    selectedUnlocked: isUnlocked(selectedLevel),
    platform: platformInfo.kind,
    language: i18n.current,
    uiProbe: i18n.t("startLevel"),
    signIn: profile.signInInfo(),
    settings: profile.settingsInfo(),
    coins: profile.coins,
    reviveCost: REVIVE_COST,
    winReward: winReward ? __spreadValues({}, winReward) : null,
    loading: { phase: loadPhase, progress: Math.round(loadProgress) }
  });
  void sfx.setMuted(profile.muted);
  if (profile.muted !== progress.muted) progress.setMuted(profile.muted);
  selectedLevel = Math.min(unlockedMax() - 1, LEVELS.length - 1);
  showLevelSelect(selectedLevel);
  requestAnimationFrame(frame);
})();
