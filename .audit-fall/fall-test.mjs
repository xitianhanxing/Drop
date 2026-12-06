/**
 * 掉落重开的浏览器验证。
 *
 * 第 1 关出生点 (3,2) 竖立，可走的方向只有一个：左。
 *  左 → {1,2,lyingX}；右 → 回 {3,2,up}；再右 → {4,2,lyingX} 占 (5,2)，出界 = 掉海。
 *  上 → 占 (3,0)(3,1)，(3,1) 是洞 = 落洞。
 *
 * 时序：滚一格 160ms → 悬空 70ms → 下坠 440ms，共约 670ms。
 */

const PORT = 9333;
const URL_BASE = 'http://localhost:5180/?level=';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findPage() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch {
      // 等浏览器起来
    }
    await sleep(250);
  }
  throw new Error('找不到可调试的页面');
}

const page = await findPage();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});

let seq = 0;
const pending = new Map();
const errors = [];

ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(JSON.stringify(msg.error)));
    else res(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails?.exception?.description ?? 'exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  }
};

function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) => pending.set(id, { res, rej }));
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' :: ' + expression);
  return r.result.value;
}

async function shot(name) {
  const rect = await evaluate(`(() => {
    const r = document.querySelector('.stage').getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  })()`);
  const r = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 },
  });
  const { writeFileSync } = await import('node:fs');
  writeFileSync(new URL(`./${name}.png`, import.meta.url), Buffer.from(r.data, 'base64'));
}

const state = () =>
  evaluate(`(() => {
    const stage = document.querySelector('.stage');
    const toast = document.querySelector('#toast');
    return {
      moves: document.querySelector('#moves').textContent,
      busy: stage.getAttribute('aria-busy'),
      toast: toast.hidden ? null : toast.textContent,
      undoDisabled: document.querySelector('#btn-undo').disabled,
    };
  })()`);

const press = (key) =>
  evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true })), 'ok'`);

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 1000,
  height: 760,
  deviceScaleFactor: 1.4,
  mobile: false,
});

const out = {};

/* ---------- 场景 A：先走两步，再滚出板外掉海 ---------- */
await send('Page.navigate', { url: `${URL_BASE}1` });
await sleep(1200);
out.a0_start = await state();
await shot('a0-start');

await press('ArrowLeft');
await sleep(320);
await press('ArrowRight');
await sleep(320);
out.a1_twoLegalMoves = await state();

await press('ArrowRight'); // 出界
await sleep(70);
out.a2_rolling = await state();
await shot('a2-roll');

await sleep(200); // ≈270ms：刚离开板面
await shot('a3-drop-early');

await sleep(150); // ≈420ms：正在入水
out.a4_state = await state();
await shot('a4-splash');

await sleep(500); // ≈920ms：掉落结束，应已重开
out.a5_afterRestart = await state();
await shot('a5-restart');

// 重开后再往左仍应可走，证明方块确实回到了出生姿态
await press('ArrowLeft');
await sleep(260);
out.a6_leftWorksAgain = await state();

/* ---------- 场景 B：滚进板子里的洞 ---------- */
await send('Page.navigate', { url: `${URL_BASE}1` });
await sleep(1200);
await press('ArrowUp'); // (3,1) 是洞
await sleep(80);
out.b1_rolling = await state();
await sleep(260); // ≈340ms：落洞中
await shot('b2-hole-drop');
await sleep(600);
out.b3_afterRestart = await state();

/* ---------- 场景 C：掉落过程中输入必须被忽略 ---------- */
await send('Page.navigate', { url: `${URL_BASE}1` });
await sleep(1200);
await press('ArrowUp'); // 触发掉落
await sleep(100);
for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'z', 'r']) {
  await press(k);
  await sleep(40);
}
out.c_midFallAfterMash = await state();
await sleep(800);
out.c_afterRestart = await state();

out.pageErrors = errors;
console.log(JSON.stringify(out, null, 2));
ws.close();
