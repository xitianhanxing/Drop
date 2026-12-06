import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';

const PORT = 9333;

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
  throw new Error('no target');
}

const page = await findPage();
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
await new Promise((res) => ws.addEventListener('open', res));
const send = (method, params = {}) => {
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
};
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.result?.value;
};

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 880, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'http://localhost:5180/?level=1' });
await sleep(1400);

// 按住向左上拖，停在触发之后、抬手之前，截图看吸附后的指示线指向
await evaluate(`
  (() => {
    const stage = document.querySelector('.stage');
    const r = stage.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const mk = (t, x, y) => new PointerEvent(t, { pointerId: 3, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y });
    stage.dispatchEvent(mk('pointerdown', cx, cy));
    stage.dispatchEvent(mk('pointermove', cx - 80, cy - 40));
    return 'held';
  })()
`);
await sleep(120);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('.audit3/snap.png', Buffer.from(shot.result.data, 'base64'));
console.log('saved');
ws.close();
