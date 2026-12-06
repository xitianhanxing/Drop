import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';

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
await send('Emulation.setDeviceMetricsOverride', {
  width: 420,
  height: 880,
  deviceScaleFactor: 2,
  mobile: true,
});
await send('Page.navigate', { url: GAME });
await sleep(1500);

// 手势工具注入：以 stage 中心为基准派发指针事件
await evaluate(`
  window.__pe = (type, dx, dy) => {
    const stage = document.querySelector('.stage');
    const r = stage.getBoundingClientRect();
    const ev = new PointerEvent(type, {
      pointerId: 7, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true,
      clientX: r.left + r.width / 2 + dx,
      clientY: r.top + r.height / 2 + dy,
    });
    stage.dispatchEvent(ev);
  };
  window.__moves = () => Number(document.querySelector('#moves').textContent);
  'ok'
`);

const tipHidden = await evaluate(`document.querySelector('#swipe-tip').hidden`);
const legalDirs = await evaluate(`(() => {
  // 第一关从竖立状态：向左、向上可走，向右、向下越界
  return '见 levels.ts: B 在 (3,2)，左/上合法';
})()`);

// 手势 1：向左滑 90px，拖动中截图，然后抬手
await evaluate(`window.__pe('pointerdown', 0, 0); window.__pe('pointermove', -40, -4); window.__pe('pointermove', -90, -6); 'drag'`);
await sleep(120);
const dragStyle = await evaluate(`(() => {
  const el = document.querySelector('#swipe-line');
  return JSON.stringify({ opacity: el.style.opacity, width: el.style.width, transform: el.style.transform, hit: el.classList.contains('hit') });
})()`);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('.audit2/drag.png', Buffer.from(shot.result.data, 'base64'));
await evaluate(`window.__pe('pointerup', -90, -6); 'up'`);
await sleep(280);
const afterLeft = await evaluate('window.__moves()');

// 手势 2：向上滑
await evaluate(`
  window.__pe('pointerdown', 0, 0);
  window.__pe('pointermove', 2, -80);
  window.__pe('pointerup', 2, -80);
  'done'
`);
await sleep(300);
const afterUp = await evaluate('window.__moves()');

// 手势 3：位移不足阈值，应被忽略
await evaluate(`
  window.__pe('pointerdown', 0, 0);
  window.__pe('pointermove', 9, 4);
  window.__pe('pointerup', 9, 4);
  'done'
`);
await sleep(250);
const afterTiny = await evaluate('window.__moves()');

// 手势 4：一次手势内拖很远，只应走一步（不抬手继续拖不叠加）
await evaluate(`
  window.__pe('pointerdown', 0, 0);
  window.__pe('pointermove', -90, 0);
  window.__pe('pointermove', -260, 0);
  window.__pe('pointermove', -380, 0);
  window.__pe('pointerup', -380, 0);
  'done'
`);
await sleep(320);
const afterLong = await evaluate('window.__moves()');

// 手势 5：在按钮上按下不应被当成滑动
const beforeBtn = await evaluate('window.__moves()');
await evaluate(`
  (() => {
    const b = document.querySelector('#btn-restart');
    const r = b.getBoundingClientRect();
    const opts = { pointerId: 9, isPrimary: true, pointerType: 'touch', bubbles: true, clientX: r.left + 5, clientY: r.top + 5 };
    b.dispatchEvent(new PointerEvent('pointerdown', opts));
    const stage = document.querySelector('.stage');
    stage.dispatchEvent(new PointerEvent('pointermove', { ...opts, clientX: r.left - 120 }));
    stage.dispatchEvent(new PointerEvent('pointerup', opts));
  })();
  'done'
`);
await sleep(200);
const afterBtn = await evaluate('window.__moves()');

console.log(
  JSON.stringify(
    {
      tipHiddenOnDesktop: tipHidden,
      legalDirs,
      dragIndicator: JSON.parse(dragStyle),
      stepAfterLeftSwipe: afterLeft,
      stepAfterUpSwipe: afterUp,
      stepAfterTinyMove: afterTiny,
      stepAfterLongDrag: afterLong,
      stepAfterButtonDrag: { before: beforeBtn, after: afterBtn },
      pageErrors: errors,
    },
    null,
    2,
  ),
);

ws.close();
