import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderFrame, fallbackSpectrum } from '../src/render.js';
import { META, SECTIONS } from '../src/config.js';
import { frameAt, energyAt } from '../src/timeline.js';

const F = JSON.parse(fs.readFileSync(new URL('../../02_starter/data/track_features.json', import.meta.url), 'utf8'));

/** 记录型 mock Canvas2D 上下文：不需要真实 canvas 即可对「画了什么」做断言 */
function mockCtx() {
  const rec = { fillRect: [], rect: [], fillText: [], fill: 0, stroke: 0, arc: 0, lineTo: 0 };
  const grad = { addColorStop() {} };
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1,
    createLinearGradient() { return grad; },
    createRadialGradient() { return grad; },
    fillRect(x, y, w, h) { rec.fillRect.push([x, y, w, h, typeof ctx.fillStyle === 'string' ? ctx.fillStyle : 'grad']); },
    rect(x, y, w, h) { rec.rect.push([x, y, w, h]); },
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() { rec.lineTo++; }, arc() { rec.arc++; },
    fill() { rec.fill++; }, stroke() { rec.stroke++; },
    fillText(s) { rec.fillText.push(String(s)); },
    save() {}, restore() {}, setTransform() {}
  };
  return { ctx, rec };
}
const area = (rec) => rec.fillRect.reduce((s, f) => s + Math.abs(f[2] * f[3]), 0);
/** 只统计「小面积」图元（排除整屏背景/渐暗遮罩），用于比较段内细节的绘制量 */
const smallArea = (rec) => rec.fillRect.filter((f) => Math.abs(f[2] * f[3]) < 100000).reduce((s, f) => s + Math.abs(f[2] * f[3]), 0);

test('renderFrame：五个段落的入口时刻正确路由', () => {
  const cases = [[0, 'moonrise'], [15.9, 'moonrise'], [16, 'tideline'], [39.9, 'tideline'], [40, 'range'], [63.9, 'range'], [64, 'bloom'], [79.9, 'bloom'], [80, 'ebb'], [95.9, 'ebb']];
  for (const [t, id] of cases) {
    const { ctx } = mockCtx();
    const info = renderFrame(ctx, t, F);
    assert.equal(info.section, id, 't=' + t);
    assert.equal(info.frame, frameAt(t));
  }
});

test('renderFrame：同一时刻两次调用 → 绘制记录完全一致（确定性）', () => {
  for (const t of [3, 20, 52, 70, 90]) {
    const a = mockCtx(), b = mockCtx();
    renderFrame(a.ctx, t, F, { spectrum: fallbackSpectrum(energyAt(t, F)) });
    renderFrame(b.ctx, t, F, { spectrum: fallbackSpectrum(energyAt(t, F)) });
    assert.equal(a.rec.fillRect.length, b.rec.fillRect.length);
    assert.equal(a.rec.rect.length, b.rec.rect.length);
    assert.equal(area(a.rec), area(b.rec));
    assert.deepEqual(a.rec.fillText, b.rec.fillText);
    assert.equal(a.rec.stroke, b.rec.stroke);
  }
});

test('HUD：全片都有作品名 / 段标签 / 时间码 / 帧号', () => {
  const { ctx, rec } = mockCtx();
  renderFrame(ctx, 8, F);
  assert.ok(rec.fillText.includes('潮汐频谱 · TIDAL SPECTRUM'));
  assert.ok(rec.fillText.includes('01 月升 MOONRISE'));
  assert.ok(rec.fillText.includes('00:08.0 / 01:36.0'));
  assert.ok(rec.fillText.includes('FRAME 0240 / 2880'));

  const b = mockCtx();
  renderFrame(b.ctx, 70, F);
  assert.ok(b.rec.fillText.includes('04 爆发 BLOOM'));
  assert.ok(b.rec.fillText.includes('01:10.0 / 01:36.0'));
  assert.ok(b.rec.fillText.includes('FRAME 2100 / 2880'));
});

test('S1 月升：片名「潮汐」只在标题时间窗内出现（2.6s 淡入 → 15.6s 前淡出）', () => {
  const has = (t) => { const { ctx, rec } = mockCtx(); renderFrame(ctx, t, F); return rec.fillText.includes('潮汐'); };
  assert.equal(has(1), false);
  assert.equal(has(8), true);
  assert.equal(has(14), true);
  assert.equal(has(16), false);
});

test('S2 潮线：22 条潮线（2 次批量 stroke）+ 180 颗浪花粒子', () => {
  const { ctx, rec } = mockCtx();
  renderFrame(ctx, 20, F);
  assert.ok(rec.fillRect.length >= 180, 'fillRect=' + rec.fillRect.length);
  assert.equal(rec.stroke, 2, 'stroke=' + rec.stroke);
  assert.ok(rec.lineTo >= 22 * 48, 'lineTo=' + rec.lineTo);
  assert.ok(rec.fillText.includes('02 潮线 TIDELINE'));
});

test('S3 频谱山脉：64 根柱，柱高随频谱能量单调增大', () => {
  const low = new Float32Array(64).fill(0.1), high = new Float32Array(64).fill(0.9);
  const A = mockCtx(), B = mockCtx();
  renderFrame(A.ctx, 50, F, { spectrum: low });
  renderFrame(B.ctx, 50, F, { spectrum: high });
  const barsOf = (rec) => rec.rect.filter((f) => f[2] > 15 && f[2] < 24);
  const barsA = barsOf(A.rec), barsB = barsOf(B.rec);
  assert.equal(barsA.length, 128);   // 64 柱 + 64 倒影
  assert.equal(barsB.length, 128);
  // 逐柱比较：高能量谱的每一根柱都应不矮于低能量谱
  for (let j = 0; j < 64; j++) assert.ok(barsB[j][3] >= barsA[j][3]);
  assert.ok(barsB[0][3] > barsA[0][3] * 3);
  assert.ok(smallArea(B.rec) >= smallArea(A.rec));
});

test('S3 频谱山脉：能量尖峰在哪一段，哪一根柱就最高（柱顶 = 频谱映射）', () => {
  const spike = new Float32Array(64).fill(0.05);
  spike[30] = 1;
  const { ctx, rec } = mockCtx();
  renderFrame(ctx, 50, F, { spectrum: spike });
  const bars = rec.rect.filter((f) => f[2] > 15 && f[2] < 24).slice(0, 64);
  let top = bars[0];
  for (const b of bars) if (b[3] > top[3]) top = b;
  const pitch = (1800 - 120) / 64;
  const expectX = 120 + 30 * pitch + 3.5;
  assert.ok(Math.abs(top[0] - expectX) < 0.01, `top bar x=${top[0]} expect=${expectX}`);
  // 最高柱高度应接近 18 + 470*0.85 ≈ 417（bass 影响 0.85–1.0）
  assert.ok(top[3] > 380 && top[3] < 500, 'top h=' + top[3]);
});

test('S3 频谱山脉：不传 spectrum 时回退解析谱，不抛错', () => {
  const { ctx, rec } = mockCtx();
  const info = renderFrame(ctx, 50, F);
  assert.equal(info.section, 'range');
  assert.equal(rec.rect.length, 128);
});

test('S4 爆发：≥ 280 颗粒子 + 3 圈冲击波（arc ≥ 3）', () => {
  const { ctx, rec } = mockCtx();
  renderFrame(ctx, 70, F);
  assert.ok(rec.fillRect.length >= 280, 'fillRect=' + rec.fillRect.length);
  assert.ok(rec.arc >= 3, 'arc=' + rec.arc);
  assert.ok(rec.fillText.includes('04 爆发 BLOOM'));
  // 粒子/冲击波随拍相位变化：相隔 0.25 s 的两个时刻，细节绘制量应不同
  const a = mockCtx();
  renderFrame(a.ctx, 70, F);
  const b = mockCtx();
  renderFrame(b.ctx, 70.25, F);
  assert.notEqual(smallArea(a.rec), smallArea(b.rec));
});

test('S5 退潮：片尾字幕 86s 起淡入，且 94s 后画面整体渐暗', () => {
  const at = (t) => { const m = mockCtx(); renderFrame(m.ctx, t, F); return m.rec; };
  assert.equal(at(82).fillText.includes('潮汐 TIDAL'), false);
  assert.equal(at(90).fillText.includes('潮汐 TIDAL'), true);
  assert.ok(at(90).fillText.includes('120 BPM · 96.0 s · 2880 帧 · 1920×1080 · 30 FPS'));
  const r95 = at(95.5);
  const overlay = r95.fillRect.find((f) => f[2] === 1920 && f[3] === 1080 && String(f[4]).startsWith('rgba(0,0,0,'));
  assert.ok(overlay, 'fade overlay rect expected');
  assert.ok(String(overlay[4]).startsWith('rgba(0,0,0,0.7'), 'fade overlay color ' + overlay[4]);
  // 94 s 前没有整屏渐暗遮罩
  const r90 = at(90);
  assert.equal(r90.fillRect.some((f) => f[2] === 1920 && f[3] === 1080 && String(f[4]).startsWith('rgba(0,0,0,')), false);
});

test('越界时间被夹紧：t<0 等价 t=0，t>96 等价 t=96', () => {
  const a = mockCtx(), b = mockCtx();
  const ia = renderFrame(a.ctx, -3, F); const ib = renderFrame(b.ctx, 0, F);
  assert.equal(ia.t, 0); assert.equal(ib.t, 0);
  assert.equal(a.rec.fillRect.length, b.rec.fillRect.length);
  const c = mockCtx(), d = mockCtx();
  const ic = renderFrame(c.ctx, 500, F); const id = renderFrame(d.ctx, 96, F);
  assert.equal(ic.t, 96); assert.equal(id.t, 96);
  assert.equal(ic.frame, 2879);
  assert.equal(ic.section, 'ebb');
});

test('全片 2880 帧冒烟：逐帧 renderFrame 不抛错，段落覆盖 5 段', () => {
  const { ctx } = mockCtx();
  const seen = new Set();
  for (let f = 0; f < META.frames; f++) {
    const info = renderFrame(ctx, f / META.fps, F);
    assert.equal(info.frame, f);
    seen.add(info.section);
  }
  assert.equal(seen.size, SECTIONS.length);
});

test('fallbackSpectrum：输出 64 段、0..1、随 mid 能量放大', () => {
  const lo = fallbackSpectrum({ mid: 0.1, rms: 0.1 });
  const hi = fallbackSpectrum({ mid: 0.9, rms: 0.9 });
  assert.equal(lo.length, 64);
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  assert.ok(sum(hi) > sum(lo));
  for (const v of hi) assert.ok(v >= 0 && v <= 1);
});