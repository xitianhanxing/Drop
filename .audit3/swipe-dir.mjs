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

await evaluate(`
  window.__probe = async () => {
    const m = await import('/src/render/iso.ts');
    return JSON.stringify([
      ['(80,-40)', m.dirFromScreen(80, -40)],
      ['(80,40)', m.dirFromScreen(80, 40)],
      ['(-80,-40)', m.dirFromScreen(-80, -40)],
      ['(60,-60)', m.dirFromScreen(60, -60)],
    ]);
  };
  window.__swipe = (dx, dy) => {
    const stage = document.querySelector('.stage');
    const r = stage.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const mk = (type, x, y) => new PointerEvent(type, {
      pointerId: 11, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true,
      clientX: x, clientY: y,
    });
    stage.dispatchEvent(mk('pointerdown', cx, cy));
    stage.dispatchEvent(mk('pointermove', cx + dx, cy + dy));
    const line = document.querySelector('#swipe-line');
    const angle = line.style.transform.match(/rotate\\(([-\\d.]+)deg\\)/);
    // 在抬手之前读状态，否则 endSwipe 会清掉 hit 标记
    const snap = {
      angle: angle ? Math.round(Number(angle[1]) * 10) / 10 : null,
      hit: line.classList.contains('hit'),
      opacity: line.style.opacity,
      blocked: stage.classList.contains('blocked'),
    };
    stage.dispatchEvent(mk('pointerup', cx + dx, cy + dy));
    return snap;
  };
  window.__moves = () => Number(document.querySelector('#moves').textContent);
  'ok'
`);

const moduleAnswers = await evaluate('window.__probe()');

const results = [];

// 往右上滑：屏幕上 +x 是右下、-y 是右上，所以 (80,-40) 必须判成 up
results.push({
  gesture: '右上滑 (80,-40) → 期望 up',
  indicator: await evaluate('JSON.stringify(window.__swipe(80, -40))'),
});
await sleep(300);
results.push({ movesAfterUpRight: await evaluate('window.__moves()') });

// 往右下滑 (80,+40) → right
results.push({
  gesture: '右下滑 (80,40) → 期望 right',
  indicator: await evaluate('JSON.stringify(window.__swipe(80, 40))'),
});
await sleep(300);
results.push({ movesAfterDownRight: await evaluate('window.__moves()') });

// 往左上滑 (-80,-40) → left
results.push({
  gesture: '左上滑 (-80,-40) → 期望 left',
  indicator: await evaluate('JSON.stringify(window.__swipe(-80, -40))'),
});
await sleep(300);
results.push({ movesAfterUpLeft: await evaluate('window.__moves()') });

// 旧实现下会判成 right 的样本：右上滑 45° (60,-60)
results.push({
  gesture: '右上 45° (60,-60) → 期望 up',
  indicator: await evaluate('JSON.stringify(window.__swipe(60, -60))'),
});
await sleep(300);
results.push({ movesAfterDiagonal: await evaluate('window.__moves()') });

console.log(JSON.stringify({ moduleAnswers: JSON.parse(moduleAnswers), results, pageErrors: errors }, null, 2));
ws.close();
