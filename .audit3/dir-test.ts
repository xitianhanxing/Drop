import { SCREEN_DIR, dirFromScreen, project } from '../src/render/iso';

const deg = (v: [number, number]): number => Math.round((Math.atan2(v[1], v[0]) * 180) / Math.PI * 10) / 10;

let fail = 0;
function expect(label: string, got: string, want: string): void {
  const ok = got === want;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label.padEnd(34)} got=${got.padEnd(5)} want=${want}`);
}

console.log('--- 屏幕轴向量（度，正 y 向下）---');
for (const d of ['right', 'left', 'up', 'down'] as const) {
  console.log(`  ${d.padEnd(5)} → 屏幕角度 ${deg(SCREEN_DIR[d])}°  分量 ${SCREEN_DIR[d].map((n) => n.toFixed(3)).join(',')}`);
}

console.log('\n--- 沿各方向的滑动应回到同名方向 ---');
for (const d of ['right', 'left', 'up', 'down'] as const) {
  const [ux, uy] = SCREEN_DIR[d];
  expect(`沿 ${d} 的屏幕方向滑 120px`, dirFromScreen(ux * 120, uy * 120), d);
}

console.log('\n--- 任意长度缩放不应改变结果 ---');
for (const d of ['right', 'left', 'up', 'down'] as const) {
  const [ux, uy] = SCREEN_DIR[d];
  expect(`沿 ${d} 滑 30px`, dirFromScreen(ux * 30, uy * 30), d);
  expect(`沿 ${d} 滑 300px`, dirFromScreen(ux * 300, uy * 300), d);
}

console.log('\n--- 旧实现会判错的用例 ---');
// 这些是等距视角下"往方块实际滚动方向滑"的关键样本
expect('右上 26.6° 滑动 (80,-40)', dirFromScreen(80, -40), 'up');
expect('右下 26.6° 滑动 (80,+40)', dirFromScreen(80, 40), 'right');
expect('左下 26.6° 滑动 (-80,+40)', dirFromScreen(-80, 40), 'down');
expect('左上 26.6° 滑动 (-80,-40)', dirFromScreen(-80, -40), 'left');

console.log('\n--- 45° 对角滑动（取夹角更近的轴）---');
expect('(60,60) 右下 45°', dirFromScreen(60, 60), 'right');
expect('(-60,60) 左下 45°', dirFromScreen(-60, 60), 'down');
expect('(60,-60) 右上 45°', dirFromScreen(60, -60), 'up');
expect('(-60,-60) 左上 45°', dirFromScreen(-60, -60), 'left');

console.log('\n--- 正上/正下/正左/正右（等距下必然落在两轴中间，取确定性平局规则）---');
for (const [label, dx, dy] of [
  ['正右', 100, 0],
  ['正左', -100, 0],
  ['正下', 0, 100],
  ['正上', 0, -100],
] as const) {
  const d = dirFromScreen(dx, dy);
  console.log(`  ${label} → ${d}（平局时确定，不会随抖动来回跳）`);
}

// 验证 SCREEN_DIR 与 project 的实际投影一致
console.log('\n--- SCREEN_DIR 与 project 一致性 ---');
const cam = { ox: 40, oy: 70, scale: 1.37 };
const p0 = project(2, 2, 0, cam);
const pR = project(3, 2, 0, cam);
const pD = project(2, 3, 0, cam);
const nR = [pR[0] - p0[0], pR[1] - p0[1]];
const nD = [pD[0] - p0[0], pD[1] - p0[1]];
const angR = Math.atan2(nR[1], nR[0]) * 180 / Math.PI;
const angD = Math.atan2(nD[1], nD[0]) * 180 / Math.PI;
const wantR = Math.atan2(SCREEN_DIR.right[1], SCREEN_DIR.right[0]) * 180 / Math.PI;
const wantD = Math.atan2(SCREEN_DIR.down[1], SCREEN_DIR.down[0]) * 180 / Math.PI;
console.log(`  +x 屏幕角 ${angR.toFixed(2)}° vs 常量 ${wantR.toFixed(2)}° → ${Math.abs(angR - wantR) < 0.01 ? 'PASS' : 'FAIL'}`);
console.log(`  +y 屏幕角 ${angD.toFixed(2)}° vs 常量 ${wantD.toFixed(2)}° → ${Math.abs(angD - wantD) < 0.01 ? 'PASS' : 'FAIL'}`);
if (Math.abs(angR - wantR) > 0.01 || Math.abs(angD - wantD) > 0.01) fail++;

console.log(`\n${fail === 0 ? '全部通过' : fail + ' 项失败'}`);
