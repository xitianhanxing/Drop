const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r0 = await fetch(`http://127.0.0.1:${PORT}/json/list`);
const page = (await r0.json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m.result); } };
const send = (method, params = {}) => { const id = ++seq; ws.send(JSON.stringify({ id, method, params })); return new Promise((res) => pending.set(id, res)); };
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:5180/?level=1' });
await sleep(1200);

// 探针挂在 AudioContext 原型的工厂方法上（节点不是构造器创建的）。
// 掉落全程应触发：滚动(2 osc + 2 noise) + 下坠气流(1 osc + 1 noise) + 水花(1 osc + 2 noise)
await evaluate(`
  window.__probe = { osc: 0, noise: 0 };
  const proto = (window.AudioContext || window.webkitAudioContext).prototype;
  const oo = proto.createOscillator, bb = proto.createBufferSource;
  proto.createOscillator = function (...a) { window.__probe.osc++; return oo.apply(this, a); };
  proto.createBufferSource = function (...a) { window.__probe.noise++; return bb.apply(this, a); };
  'ok'
`);
await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })), 'ok'`);
await sleep(1500);
const out = await evaluate(`JSON.stringify({ ...window.__probe, moves: document.querySelector('#moves').textContent, toast: document.querySelector('#toast').textContent })`);
console.log(out);
ws.close();
