import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  clamp, lerp, easeOutCubic, smoothstep, frameAt, sectionIndexAt, sectionAt, sectionProgressAt,
  beatInfoAt, energyAt, formatTime, hash01, mulberry32
} from '../src/timeline.js';
import { META, SECTIONS } from '../src/config.js';

const F = JSON.parse(fs.readFileSync(new URL('../../02_starter/data/track_features.json', import.meta.url), 'utf8'));

test('config：五个段落首尾相接、覆盖全片 2880 帧', () => {
  assert.equal(SECTIONS.length, 5);
  assert.equal(SECTIONS[0].startSec, 0);
  assert.equal(SECTIONS[4].endSec, META.durationSec);
  for (let i = 0; i < SECTIONS.length; i++) {
    const s = SECTIONS[i];
    assert.equal(s.startFrame, s.startSec * META.fps);
    assert.equal(s.endFrame, s.endSec * META.fps);
    if (i > 0) { assert.equal(s.startSec, SECTIONS[i - 1].endSec); assert.equal(s.startFrame, SECTIONS[i - 1].endFrame); }
  }
  assert.equal(META.frames, META.durationSec * META.fps);
});

test('sectionIndexAt：边界落入正确段落', () => {
  const cases = [[0, 0], [7.9, 0], [15.99, 0], [16, 1], [39.99, 1], [40, 2], [63.99, 2], [64, 3], [79.99, 3], [80, 4], [95.99, 4]];
  for (const [t, i] of cases) assert.equal(sectionIndexAt(t), i, 't=' + t);
  assert.equal(sectionAt(50).id, 'range');
  assert.equal(sectionAt(70).nameEn, 'BLOOM');
});

test('sectionProgressAt：段内 0→1', () => {
  assert.equal(sectionProgressAt(0), 0);
  assert.ok(Math.abs(sectionProgressAt(8) - 0.5) < 1e-9);
  assert.ok(Math.abs(sectionProgressAt(52) - 0.5) < 1e-9);
  assert.ok(Math.abs(sectionProgressAt(95.99) - (95.99 - 80) / 16) < 1e-9);
  assert.ok(sectionProgressAt(95.99) > 0.999 && sectionProgressAt(95.99) < 1);
});

test('frameAt：0..2879，越界夹紧', () => {
  assert.equal(frameAt(0), 0);
  assert.equal(frameAt(1 / 30), 1);
  assert.equal(frameAt(8), 240);
  assert.equal(frameAt(95.99), 2879);
  assert.equal(frameAt(96), 2879);
  assert.equal(frameAt(500), 2879);
  assert.equal(frameAt(-3), 0);
});

test('formatTime：mm:ss.d', () => {
  assert.equal(formatTime(0), '00:00.0');
  assert.equal(formatTime(8), '00:08.0');
  assert.equal(formatTime(42), '00:42.0');
  assert.equal(formatTime(96), '01:36.0');
  assert.equal(formatTime(59.96), '00:59.9');
  assert.equal(formatTime(90), '01:30.0');
});

test('clamp / lerp / easeOutCubic / smoothstep', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(lerp(2, 4, 0.25), 2.5);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.8 && easeOutCubic(0.5) < 0.9);
  assert.equal(smoothstep(0, 1, -1), 0);
  assert.equal(smoothstep(0, 1, 2), 1);
  assert.ok(Math.abs(smoothstep(0, 1, 0.5) - 0.5) < 1e-12);
});

test('beatInfoAt：拍点相位 0→1，pulse 自 1 指数衰减', () => {
  // 全片拍点：0, 0.5, 1.0, ... 95.5
  const b0 = beatInfoAt(0, F);
  assert.equal(b0.index, 0); assert.equal(b0.phase, 0); assert.equal(b0.pulse, 1);
  const bq = beatInfoAt(0.25, F);
  assert.equal(bq.index, 0); assert.ok(Math.abs(bq.phase - 0.5) < 1e-9);
  assert.ok(Math.abs(bq.pulse - Math.exp(-2.5)) < 1e-9);
  const b1 = beatInfoAt(0.5, F);
  assert.equal(b1.index, 1); assert.equal(b1.phase, 0); assert.equal(b1.pulse, 1);
  const mid = beatInfoAt(52.1, F);
  assert.equal(mid.index, 104);
  assert.ok(Math.abs(mid.phase - 0.2) < 1e-6);
  assert.ok(mid.pulse < 0.4 && mid.pulse > 0.3);
  const last = beatInfoAt(95.99, F);
  assert.equal(last.index, F.beats.length - 1);
  assert.ok(last.phase > 0.9 && last.phase <= 1);
  // 拍点之前（t < 0）不应崩
  assert.equal(beatInfoAt(-1, F).index, -1);
});

test('beatInfoAt：每个拍点处 pulse 都回到 1', () => {
  for (const bt of [0, 16, 32, 64, 80, 95.5]) {
    const b = beatInfoAt(bt, F);
    assert.ok(Math.abs(b.pulse - 1) < 1e-9, 't=' + bt + ' pulse=' + b.pulse);
    assert.ok(b.phase < 1e-9);
    assert.ok(Math.abs(F.beats[b.index] - bt) < 1e-9);
  }
});

test('energyAt：与 features 数组逐帧对齐', () => {
  const e8 = energyAt(8, F);
  assert.equal(e8.rms, F.rms[240]);
  assert.equal(e8.bass, F.bands.bass[240]);
  assert.equal(e8.mid, F.bands.mid[240]);
  assert.equal(e8.treble, F.bands.treble[240]);
  assert.equal(e8.flux, F.flux[240]);
  // 段落响度趋势：S4 爆发段 bass 均值 > S1 月升段均值
  const mean = (a, b, arr) => { let s = 0; for (let i = a; i < b; i++) s += arr[i]; return s / (b - a); };
  assert.ok(mean(1920, 2400, F.bands.bass) > mean(0, 480, F.bands.bass) * 1.15);
});

test('hash01：确定性、落在 [0,1)、分布不结块', () => {
  const seen = new Set();
  let sum = 0;
  for (let i = 0; i < 2000; i++) {
    const v = hash01(i);
    assert.ok(v >= 0 && v < 1);
    assert.equal(v, hash01(i));
    seen.add(v); sum += v;
  }
  assert.ok(seen.size > 1990);
  const mean = sum / 2000;
  assert.ok(mean > 0.42 && mean < 0.58, 'mean=' + mean);
});

test('mulberry32：同种子同序列', () => {
  const a = mulberry32(20261228), b = mulberry32(20261228), c = mulberry32(7);
  const sa = [], sb = [], sc = [];
  for (let i = 0; i < 10; i++) { sa.push(a()); sb.push(b()); sc.push(c()); }
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  for (const v of sa) assert.ok(v >= 0 && v < 1);
});