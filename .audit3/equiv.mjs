import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 9333;
const GAME = 'http://localhost:5180/?level=1';

async function findPage() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch {
      /* 等浏览器 */
    }
    await sleep(250);
  }
  throw new Error('devtools 端点没起来');
}

const page = await findPage();
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
const errors = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    errors.push(d.exception?.description ?? d.text);
  }
});

await new Promise((res, rej) => {
  ws.addEventListener('open', res);
  ws.addEventListener('error', rej);
});

function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) {
    throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval failed');
  }
  return r.result?.result?.value;
}

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 880, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: GAME });
await sleep(1500);

// 页内工具：键盘走一串方向 / 按同样的方向滑动走一串，记录每一步是否成功（1 走成，0 走不动）
await evaluate(`
  window.__runSeq = async (mode, seq) => {
    const m = await import('/src/render/iso.ts');
    const KEY = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
    const moves = () => Number(document.querySelector('#moves').textContent);
    const out = [];
    for (const d of seq) {
      const before = moves();
      if (mode === 'key') {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: KEY[d], bubbles: true }));
      } else {
        const stage = document.querySelector('.stage');
        const r = stage.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const [ux, uy] = m.SCREEN_DIR[d];
        const mk = (type, x, y) => new PointerEvent(type, {
          pointerId: 11, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y,
        });
        stage.dispatchEvent(mk('pointerdown', cx, cy));
        stage.dispatchEvent(mk('pointermove', cx + ux * 90, cy + uy * 90));
        stage.dispatchEvent(mk('pointerup', cx + ux * 90, cy + uy * 90));
      }
      await new Promise((res) => setTimeout(res, 240));
      out.push(moves() - before);
    }
    return JSON.stringify(out);
  };
  window.__reset = () => { document.querySelector('#btn-restart').click(); return document.querySelector('#moves').textContent; };
  'ok'
`);

const SEQ = ['left', 'up', 'up', 'right', 'down', 'down', 'left', 'right', 'up', 'left'];

await evaluate('window.__reset()');
await sleep(200);
const byKey = JSON.parse(await evaluate(`window.__runSeq('key', ${JSON.stringify(SEQ)})`));

await evaluate('window.__reset()');
await sleep(200);
const bySwipe = JSON.parse(await evaluate(`window.__runSeq('swipe', ${JSON.stringify(SEQ)})`));

// 每个方向单独再验一次：沿该方向的屏幕向量滑动，结果必须与按同名方向键一致
const singles = [];
for (const d of ['left', 'right', 'up', 'down']) {
  await evaluate('window.__reset()');
  await sleep(200);
  const k = JSON.parse(await evaluate(`window.__runSeq('key', ${JSON.stringify([d])})`))[0];
  await evaluate('window.__reset()');
  await sleep(200);
  const s = JSON.parse(await evaluate(`window.__runSeq('swipe', ${JSON.stringify([d])})`))[0];
  singles.push({ dir: d, byKey: k, bySwipe: s, match: k === s });
}

const same = JSON.stringify(byKey) === JSON.stringify(bySwipe);
console.log(
  JSON.stringify(
    {
      序列: SEQ.join(' → '),
      键盘逐步结果: byKey,
      滑动逐步结果: bySwipe,
      序列完全一致: same,
      单步对照: singles,
      页面报错: errors,
    },
    null,
    2,
  ),
);

ws.close();
