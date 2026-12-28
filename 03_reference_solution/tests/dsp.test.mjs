import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseWav, fft, hannWindow, analyzePcm, frameSpectrum, r4, BAND_EDGES } from '../src/dsp.js';

const WAV_PATH = new URL('../../02_starter/audio/tidal.wav', import.meta.url);
const FEAT_PATH = new URL('../../02_starter/data/track_features.json', import.meta.url);
const raw = fs.readFileSync(WAV_PATH);
const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
const wav = parseWav(ab);
const J = JSON.parse(fs.readFileSync(FEAT_PATH, 'utf8'));

test('parseWav：格式头 44100 Hz / 2 声道 / 16 bit / 96 s', () => {
  assert.equal(wav.sampleRate, 44100);
  assert.equal(wav.channels, 2);
  assert.equal(wav.bits, 16);
  assert.equal(wav.frames, 96 * 44100);
  assert.equal(r4(wav.durationSec), 96);
  assert.equal(wav.chL.length, wav.frames);
  assert.equal(wav.chR.length, wav.frames);
});

test('parseWav：响度有余量（峰值 0.7–0.999，不削波）且为立体声', () => {
  let peak = 0, diff = 0;
  for (let i = 0; i < wav.frames; i += 7) {
    const a = Math.abs(wav.chL[i]); if (a > peak) peak = a;
    diff += Math.abs(wav.chL[i] - wav.chR[i]);
  }
  assert.ok(peak > 0.7 && peak < 0.999, 'peak=' + peak);
  assert.ok(diff / (wav.frames / 7) > 0.005, 'stereo content expected');
});

test('parseWav：非法输入抛错', () => {
  assert.throws(() => parseWav(new ArrayBuffer(32)));
});

test('fft：单位冲击 → 全 1 平谱', () => {
  const re = new Float64Array(16), im = new Float64Array(16);
  re[0] = 1; fft(re, im);
  for (let i = 0; i < 16; i++) {
    assert.ok(Math.abs(re[i] - 1) < 1e-9);
    assert.ok(Math.abs(im[i]) < 1e-9);
  }
});

test('fft：余弦 → 单峰（k=5）', () => {
  const N = 64, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = Math.cos(2 * Math.PI * 5 * i / N);
  fft(re, im);
  const mag = (k) => Math.hypot(re[k], im[k]);
  let arg = 1;
  for (let k = 2; k < N / 2; k++) if (mag(k) > mag(arg)) arg = k;
  assert.equal(arg, 5);
  assert.ok(mag(5) > 20);
  assert.ok(mag(3) < 1e-6 && mag(7) < 1e-6);
});

test('hannWindow：端点 0、中点≈1、对称', () => {
  const w = hannWindow(64);
  assert.ok(Math.abs(w[0]) < 1e-12 && Math.abs(w[63]) < 1e-12);
  assert.ok(w[32] > 0.999 && w[32] <= 1);   // N 为偶数时中点略小于 1（cos 分母 N-1）
  assert.ok(Math.abs(w[10] - w[53]) < 1e-12);
});

function clickTrack(bpm, sr, durSec) {
  const n = sr * durSec, L = new Float32Array(n), R = new Float32Array(n);
  const period = 60 / bpm;
  for (let k = 0; k * period < durSec; k++) {
    const s0 = Math.round(k * period * sr);
    const len = Math.round(0.02 * sr);
    for (let i = 0; i < len && s0 + i < n; i++) {
      const env = Math.exp(-i / (0.004 * sr));
      const v = 0.8 * env * Math.sin(2 * Math.PI * 110 * i / sr) + 0.4 * env * Math.sin(2 * Math.PI * 1500 * i / sr);
      L[s0 + i] += v; R[s0 + i] += v;
    }
  }
  return { L, R };
}

test('analyzePcm：120 BPM 节拍点击轨 → 检出 120±1 BPM、拍周期 0.5 s', () => {
  const sr = 22050;
  const ct = clickTrack(120, sr, 12);
  const a = analyzePcm(ct.L, ct.R, sr, { fps: 30 });
  assert.equal(a.frames, 360);
  assert.ok(Math.abs(a.bpmRounded - 120) <= 1, 'bpmRounded=' + a.bpmRounded);
  assert.ok(a.beats.length >= 20 && a.beats.length <= 26, 'beats=' + a.beats.length);
  assert.ok(a.beats[0] >= 0 && a.beats[0] < 0.5, 'first beat ' + a.beats[0]);
  const d1 = a.beats[1] - a.beats[0];
  assert.ok(Math.abs(d1 - 0.5) < 0.05, 'beat period ' + d1);
  // 拍点应落在真实点击位置（0.5 s 整数倍）附近：本实现的谱通量峰有 2 帧（≈67ms）的窗前瞻偏移
  for (const b of a.beats) {
    const d = Math.abs(b - Math.round(b / 0.5) * 0.5);
    assert.ok(d < 0.1, 'beat ' + b + ' off grid by ' + d);
  }
  assert.ok(a.onsets.length >= 20 && a.onsets.length <= 26, 'onsets=' + a.onsets.length);
  assert.equal(a.rms.length, 360);
  assert.equal(a.bands.bass.length, 360);
  assert.ok(Math.abs(Math.max(...a.rms) - 1) < 1e-6);
  for (const k of ['bass', 'mid', 'treble']) {
    for (const v of a.bands[k]) assert.ok(v >= 0 && v <= 1.0001);
  }
});

test('frameSpectrum：1 kHz 正弦 → 峰值落在含 1 kHz 的对数频段，归一化到 1', () => {
  const sr = 44100, mono = new Float32Array(sr);
  for (let i = 0; i < sr; i++) mono[i] = Math.sin(2 * Math.PI * 1000 * i / sr);
  const sp = frameSpectrum(mono, sr, 5, 30, 64);
  assert.equal(sp.length, 64);
  let arg = 0;
  for (let b = 1; b < 64; b++) if (sp[b] > sp[arg]) arg = b;
  const lo = 30 * Math.pow(12000 / 30, arg / 64);
  const hi = 30 * Math.pow(12000 / 30, (arg + 1) / 64);
  assert.ok(lo <= 1000 && hi >= 1000, `peak band ${arg} = ${lo.toFixed(0)}–${hi.toFixed(0)} Hz`);
  assert.ok(Math.max(...sp) > 0.999 && Math.max(...sp) <= 1.0001);
  assert.ok(sp[0] < 0.2);
});

test('track_features.json：字段齐全、数值自洽', () => {
  const m = J.meta;
  assert.equal(m.fps, 30);
  assert.equal(m.frames, 2880);
  assert.equal(m.durationSec, 96);
  assert.equal(m.sampleRate, 44100);
  assert.equal(m.beatFrames, 15);
  assert.equal(m.beatPhaseFrame, 0);
  assert.equal(m.beatCount, 192);
  assert.equal(m.onsetCount, 196);
  assert.equal(J.beats.length, 192);
  assert.equal(J.onsets.length, 196);
  assert.equal(J.rms.length, 2880);
  assert.equal(J.flux.length, 2880);
  for (const k of ['bass', 'mid', 'treble']) assert.equal(J.bands[k].length, 2880);
  assert.equal(J.sections.length, 5);
  assert.deepEqual(J.sections.map((s) => s.id), ['moonrise', 'tideline', 'range', 'bloom', 'ebb']);
  assert.deepEqual(J.sections.map((s) => s.startSec), [0, 16, 40, 64, 80]);
  assert.equal(J.beats[0], 0);
  assert.equal(J.beats[J.beats.length - 1], 95.5);
  for (let i = 1; i < J.beats.length; i++) {
    const d = J.beats[i] - J.beats[i - 1];
    assert.ok(Math.abs(d - 0.5) < 0.02, 'beat step ' + d);
  }
  for (const arr of [J.rms, J.flux, J.bands.bass, J.bands.mid, J.bands.treble]) {
    let mx = 0; for (const v of arr) { assert.ok(v >= 0 && v <= 1.0001); if (v > mx) mx = v; }
    assert.ok(Math.abs(mx - 1) < 1e-6);
  }
  assert.ok(BAND_EDGES.bass[1] === 250 && BAND_EDGES.mid[1] === 2000);
});

test('track_features.json 与现场 analyzePcm(wav) 完全一致（非陈旧缓存）', () => {
  const a = analyzePcm(wav.chL, wav.chR, wav.sampleRate, { fps: 30 });
  assert.equal(a.frames, J.meta.frames);
  assert.ok(Math.abs(a.bpm - J.meta.bpm) < 0.001, `bpm ${a.bpm} vs ${J.meta.bpm}`);
  assert.equal(a.beats.length, J.beats.length);
  for (let i = 0; i < a.beats.length; i++) assert.ok(Math.abs(a.beats[i] - J.beats[i]) < 1e-4);
  assert.equal(a.onsets.length, J.onsets.length);
  let maxRms = 0, maxBass = 0;
  for (let i = 0; i < a.frames; i++) {
    maxRms = Math.max(maxRms, Math.abs(a.rms[i] - J.rms[i]));
    maxBass = Math.max(maxBass, Math.abs(a.bands.bass[i] - J.bands.bass[i]));
  }
  assert.ok(maxRms < 1e-3, 'rms diff ' + maxRms);
  assert.ok(maxBass < 1e-3, 'bass diff ' + maxBass);
});