#!/usr/bin/env node
/* make-track.mjs —— 合成原创曲目《潮汐 TIDAL》 <audio/tidal.wav>
 * ---------------------------------------------------------------------------
 * 100% 程序合成（无第三方采样、无外部素材）：
 *   44.1 kHz · 立体声 · 16-bit PCM · 96.0 s = 48 小节 @ 120 BPM · A 小调
 * 段落：0-16 月升 / 16-40 潮线 / 40-64 频谱山脉 / 64-80 爆发 / 80-96 退潮
 *
 * 用法：node tools/make-track.mjs [输出 wav 路径]
 * 输出确定性：所有随机（噪声/琶音音高）均由固定种子的 mulberry32 生成，重复运行逐字节一致。
 * 授权：本脚本与生成的音频为本包原创，CC0 1.0（见 05_sources/SOURCES_AND_LICENSE.md）。
 * ---------------------------------------------------------------------------
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.resolve(HERE, '..', 'audio', 'tidal.wav');

export const TRACK_META = {
  title: '潮汐 TIDAL', titleEn: 'TIDAL', bpm: 120, sampleRate: 44100, channels: 2,
  bits: 16, bars: 48, beatsPerBar: 4, durationSec: 96, sectionBoundaries: [0, 16, 40, 64, 80, 96],
  sections: ['月升', '潮线', '频谱山脉', '爆发', '退潮']
};

const SR = 44100;
const BPM = 120;
const BEAT = 60 / BPM;      // 0.5 s
const BAR = BEAT * 4;       // 2 s
const BARS = 48;
const DUR = BARS * BAR;     // 96 s
const N = Math.round(SR * DUR); // 4233600

const L = new Float32Array(N);
const R = new Float32Array(N);

/* ---------- 确定性随机 ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261228);
let noiseState = 123456789;
function noise() { // 快速白噪声（LCG）
  noiseState = (Math.imul(noiseState, 1664525) + 1013904223) | 0;
  return ((noiseState >>> 8) & 0xFFFFFF) / 0x800000 - 1;
}

/* ---------- 基础振荡器与包络 ---------- */
const TAU = Math.PI * 2;

function addOsc(t0, dur, freq, o = {}) {
  const { type = 'sine', amp = 0.2, a = 0.01, d = 0.08, s = 0.7, r = 0.08, pan = 0, detune = 0, vibRate = 0, vibDepth = 0 } = o;
  const i0 = Math.max(0, Math.round(t0 * SR));
  const n = Math.min(N - i0, Math.round(dur * SR));
  if (n <= 0) return;
  const f = freq * Math.pow(2, detune / 1200);
  // 等功率声像
  const ang = (pan + 1) * Math.PI / 4;
  const gl = amp * Math.cos(ang), gr = amp * Math.sin(ang);
  const relStart = Math.max(0, dur - r);
  // 谐波数量（避免混叠）
  let K = 1;
  if (type === 'saw') K = Math.max(1, Math.min(18, Math.floor(7000 / f)));
  else if (type === 'square') K = Math.max(1, Math.min(15, Math.floor(6000 / f)));
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    // ADSR 包络（线性）
    let env;
    if (tt < a) env = tt / a;
    else if (tt < a + d) env = 1 - (1 - s) * ((tt - a) / d);
    else if (tt < relStart) env = s;
    else env = s * Math.max(0, 1 - (tt - relStart) / r);
    // 振荡
    let v = 0;
    let ph = TAU * f * tt;
    if (vibRate > 0) ph += Math.sin(TAU * vibRate * tt) * vibDepth * 0.08;
    if (type === 'sine') v = Math.sin(ph);
    else if (type === 'tri') v = (2 / Math.PI) * Math.asin(Math.sin(ph));
    else if (type === 'saw') { for (let k = 1; k <= K; k++) v += Math.sin(ph * k) / k; v *= 0.6; }
    else if (type === 'square') { for (let k = 1; k <= K; k += 2) v += Math.sin(ph * k) / k; v *= 0.8; }
    const s2 = v * env;
    L[i0 + i] += s2 * gl;
    R[i0 + i] += s2 * gr;
  }
}

function addPad(t0, dur, freqs, amp = 0.12) {
  // 柔和 pad：每个音 3 个分音（基频 + 八度 + 十二度），左右轻微 detune 产生宽度
  for (const f of freqs) {
    addOsc(t0, dur, f, { type: 'sine', amp: amp * 0.62, a: 1.2, d: 0.6, s: 0.85, r: 1.6, pan: -0.35, detune: -4 });
    addOsc(t0, dur, f, { type: 'sine', amp: amp * 0.62, a: 1.3, d: 0.6, s: 0.85, r: 1.6, pan: 0.35, detune: 4 });
    addOsc(t0, dur, f * 2, { type: 'sine', amp: amp * 0.20, a: 1.6, d: 0.6, s: 0.8, r: 1.4, pan: 0.1, detune: 3 });
    addOsc(t0, dur, f * 3, { type: 'sine', amp: amp * 0.08, a: 1.8, d: 0.6, s: 0.7, r: 1.2, pan: -0.1, detune: -3 });
  }
}

function addKick(t0, amp = 0.5) {
  const i0 = Math.round(t0 * SR);
  const n = Math.min(N - i0, Math.round(0.30 * SR));
  if (n <= 0) return;
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 44 + 110 * Math.exp(-tt * 28);
    ph += TAU * f / SR;
    let v = Math.sin(ph) * Math.exp(-tt * 7.5);
    if (tt < 0.004) v += (noise() * 0.35) * (1 - tt / 0.004);
    const s2 = v * amp;
    L[i0 + i] += s2 * 0.707; R[i0 + i] += s2 * 0.707;
  }
}

function addHat(t0, amp = 0.08, decay = 55, open = false) {
  const i0 = Math.round(t0 * SR);
  const dur = open ? 0.16 : 0.055;
  const n = Math.min(N - i0, Math.round(dur * SR));
  if (n <= 0) return;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const w = noise();
    const hp = w - prev; prev = w;         // 一阶高通
    const v = hp * Math.exp(-tt * decay) * amp;
    const p = (i % 2 === 0) ? 0.72 : 0.45; // 轻微左右差异（金属感）
    L[i0 + i] += v * p; R[i0 + i] += v * (1.05 - p);
  }
}

function addClap(t0, amp = 0.22) {
  const i0 = Math.round(t0 * SR);
  const n = Math.min(N - i0, Math.round(0.20 * SR));
  if (n <= 0) return;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    // 三个 12ms 间隔的噪声脉冲 + 尾巴
    let env = 0;
    for (const d of [0, 0.012, 0.026]) if (tt >= d) env += Math.exp(-(tt - d) * 90) * 0.55;
    env += Math.exp(-tt * 18) * 0.20;
    const w = noise() * env * amp;
    L[i0 + i] += w * 0.68; R[i0 + i] += w * 0.62;
  }
}

function addImpact(t0, amp = 0.3) {
  // 段落转折的重音：低频 boom + 噪声扫尾
  const i0 = Math.round(t0 * SR);
  const n = Math.min(N - i0, Math.round(1.8 * SR));
  if (n <= 0) return;
  let ph = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    ph += TAU * (38 + 30 * Math.exp(-tt * 8)) / SR;
    const boom = Math.sin(ph) * Math.exp(-tt * 2.6) * 0.9;
    const w = noise(); const hp = w - prev; prev = w;
    const hiss = hp * Math.exp(-tt * 3.2) * 0.55;
    const v = (boom + hiss) * amp;
    L[i0 + i] += v * 0.7; R[i0 + i] += v * 0.7;
  }
}

function addRiser(t0, dur, amp = 0.16) {
  // 白噪上升（能量爬坡）扫频感：噪声 * 逐渐增强的包络
  const i0 = Math.round(t0 * SR);
  const n = Math.min(N - i0, Math.round(dur * SR));
  if (n <= 0) return;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const w = noise(); const hp = w - prev; prev = w;
    const v = hp * (p * p) * amp;
    L[i0 + i] += v * (0.55 + 0.25 * p); R[i0 + i] += v * (0.75 - 0.2 * p);
  }
}

/* ---------- 音高 ---------- */
const NOTE = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
function hz(name, oct) { // 例 hz('A', 3) = 220 Hz
  const semis = NOTE[name] + (oct - 4) * 12; // 以 A4=440 为基准：A4 -> 0
  return 440 * Math.pow(2, semis / 12);
}
// 和弦（根音低八度用于 bass；三和弦用于 pad/arp）
const CHORDS = {
  Am: { pad: [hz('A', 3), hz('C', 4), hz('E', 4)], bass: hz('A', 2), tones: [hz('A', 3), hz('C', 4), hz('E', 4), hz('A', 4), hz('E', 4), hz('C', 5)] },
  F: { pad: [hz('F', 3), hz('A', 3), hz('C', 4)], bass: hz('F', 2), tones: [hz('F', 3), hz('A', 3), hz('C', 4), hz('F', 4), hz('C', 4), hz('A', 4)] },
  C: { pad: [hz('C', 4), hz('E', 4), hz('G', 4)], bass: hz('C', 3), tones: [hz('C', 4), hz('E', 4), hz('G', 4), hz('C', 5), hz('G', 4), hz('E', 5)] },
  G: { pad: [hz('G', 3), hz('B', 3), hz('D', 4)], bass: hz('G', 2), tones: [hz('G', 3), hz('B', 3), hz('D', 4), hz('G', 4), hz('D', 4), hz('B', 4)] }
};
const PROG = ['Am', 'F', 'C', 'G']; // 每 2 小节换一个和弦（4 s）

function chordAt(bar) { // bar: 0-based
  return PROG[Math.floor(bar / 2) % 4];
}

/* ============================ 编排 ============================ */
// 段落（bar 区间，0-based，含首不含尾）
const SEC = [
  { id: 'moonrise', from: 0, to: 8 },
  { id: 'tideline', from: 8, to: 20 },
  { id: 'range', from: 20, to: 32 },
  { id: 'bloom', from: 32, to: 40 },
  { id: 'ebb', from: 40, to: 48 }
];

// 全曲 pad
for (let bar = 0; bar < BARS; bar += 2) {
  const c = CHORDS[chordAt(bar)];
  let amp = 0.115;
  if (bar >= 32 && bar < 40) amp = 0.07;       // 爆发段 pad 让位
  if (bar >= 40) amp = 0.12;
  if (bar >= 44) amp *= Math.max(0.15, 1 - (bar - 43) * 0.28); // 末尾渐弱
  addPad(bar * BAR, BAR * 2 + 0.35, c.pad, amp);
}

// ---------- S1 月升 (bar 0..7) ----------
addImpact(0, 0.22);
for (let bar = 2; bar < 8; bar++) {
  const c = CHORDS[chordAt(bar)];
  for (let e = 0; e < 8; e++) {
    // 稀疏琶音（后半拍进入），八分音符
    const t = bar * BAR + e * BEAT / 2;
    if (e % 2 === 1 && bar < 4) continue;
    const f = c.tones[(e * 3 + bar) % c.tones.length];
    addOsc(t, 0.42, f, { type: 'tri', amp: 0.06 + 0.01 * (bar - 2), a: 0.01, d: 0.12, s: 0.45, r: 0.2, pan: (e % 2 ? 0.25 : -0.25) });
  }
}

// ---------- S2 潮线 (bar 8..19) ----------
for (let bar = 8; bar < 20; bar++) {
  const c = CHORDS[chordAt(bar)];
  const t0 = bar * BAR;
  // kick: 1、3 拍
  addKick(t0, 0.42); addKick(t0 + 2 * BEAT, 0.40);
  // bass: 1、3 拍长音
  addOsc(t0, BEAT * 1.6, c.bass, { type: 'saw', amp: 0.28, a: 0.012, d: 0.15, s: 0.6, r: 0.12 });
  addOsc(t0 + 2 * BEAT, BEAT * 1.6, c.bass, { type: 'saw', amp: 0.26, a: 0.012, d: 0.15, s: 0.6, r: 0.12 });
  // hat 八分反拍
  for (let e = 0; e < 8; e++) if (e % 2 === 1) addHat(t0 + e * BEAT / 2, 0.05);
  // 琶音八分
  for (let e = 0; e < 8; e++) {
    const f = c.tones[(e + bar * 2) % c.tones.length];
    addOsc(t0 + e * BEAT / 2, 0.24, f, { type: 'tri', amp: 0.075, a: 0.008, d: 0.09, s: 0.35, r: 0.12, pan: e % 2 ? 0.3 : -0.3 });
  }
}
// S2 后半（bar 16..19）加入 clap
for (let bar = 16; bar < 20; bar++) {
  addClap(bar * BAR + BEAT, 0.16); addClap(bar * BAR + 3 * BEAT, 0.16);
}
addRiser(19 * BAR + BEAT * 2, BAR - BEAT * 2, 0.10);

// ---------- S3 频谱山脉 (bar 20..31) ----------
addImpact(20 * BAR, 0.24);
for (let bar = 20; bar < 32; bar++) {
  const c = CHORDS[chordAt(bar)];
  const t0 = bar * BAR;
  for (let b = 0; b < 4; b++) addKick(t0 + b * BEAT, 0.46);                 // 四踩
  addClap(t0 + BEAT, 0.2); addClap(t0 + 3 * BEAT, 0.2);                      // 2、4 拍
  // bass 八分（根音 / 高低交替）
  for (let e = 0; e < 8; e++) {
    const f = (e % 2 === 0) ? c.bass : c.bass * 2;
    addOsc(t0 + e * BEAT / 2, 0.2, f, { type: 'saw', amp: 0.24, a: 0.008, d: 0.08, s: 0.5, r: 0.07 });
  }
  // hat 十六分
  for (let s = 0; s < 16; s++) addHat(t0 + s * BEAT / 4, s % 4 === 2 ? 0.075 : 0.035, 70);
  // 琶音十六分
  for (let s = 0; s < 16; s++) {
    const f = c.tones[(s * 2 + bar) % c.tones.length];
    addOsc(t0 + s * BEAT / 4, 0.12, f, { type: 'tri', amp: 0.07, a: 0.004, d: 0.05, s: 0.35, r: 0.05, pan: s % 2 ? 0.32 : -0.32 });
  }
  // 主旋律：每 2 小节一句（长音）
  if (bar % 2 === 0) {
    const mel = [[0, c.tones[3], 1.5], [1.5, c.tones[4], 0.5], [2, c.tones[5] || c.tones[2], 1.0], [3, c.tones[2], 1.0]];
    for (const [off, f, len] of mel) addOsc(t0 + off * BEAT, len * BEAT, f, { type: 'square', amp: 0.075, a: 0.02, d: 0.12, s: 0.55, r: 0.15, vibRate: 5, vibDepth: 0.5, pan: 0.05 });
  }
}
addRiser(31 * BAR + BEAT * 2, BAR - BEAT * 2, 0.13);

// ---------- S4 爆发 (bar 32..39) ----------
addImpact(32 * BAR, 0.34);
for (let bar = 32; bar < 40; bar++) {
  const c = CHORDS[chordAt(bar)];
  const t0 = bar * BAR;
  for (let b = 0; b < 4; b++) addKick(t0 + b * BEAT, 0.50);
  addClap(t0 + BEAT, 0.24); addClap(t0 + 3 * BEAT, 0.24);
  addHat(t0 + 1.5 * BEAT, 0.08, 30, true); addHat(t0 + 3.5 * BEAT, 0.08, 30, true); // 反拍 open hat
  for (let s = 0; s < 16; s++) addHat(t0 + s * BEAT / 4, s % 4 === 0 ? 0.07 : 0.03, 80);
  // bass：八分 + 反拍八度
  for (let e = 0; e < 8; e++) {
    const f = (e % 4 === 3) ? c.bass * 2 : c.bass;
    addOsc(t0 + e * BEAT / 2, 0.19, f, { type: 'saw', amp: 0.28, a: 0.006, d: 0.07, s: 0.55, r: 0.06 });
  }
  // 琶音十六分（高八度）
  for (let s = 0; s < 16; s++) {
    const f = c.tones[(s * 3 + bar) % c.tones.length] * 2;
    addOsc(t0 + s * BEAT / 4, 0.1, f, { type: 'square', amp: 0.06, a: 0.004, d: 0.04, s: 0.3, r: 0.05, pan: s % 2 ? 0.35 : -0.35 });
  }
  // 主旋律（每小节 4 音，高音区）
  const leadSeq = [0, 2, 4, 2, 0, 2, 4, 5];
  for (let q = 0; q < 4; q++) {
    const f = c.tones[leadSeq[(q + (bar % 2) * 4) % 8] % c.tones.length] * 2;
    addOsc(t0 + q * BEAT, BEAT * 0.92, f, { type: 'saw', amp: 0.09, a: 0.01, d: 0.1, s: 0.5, r: 0.1, vibRate: 6, vibDepth: 0.6 });
  }
}

// ---------- S5 退潮 (bar 40..47) ----------
addImpact(40 * BAR, 0.26);
for (let bar = 40; bar < 48; bar++) {
  const c = CHORDS[chordAt(bar)];
  const t0 = bar * BAR;
  if (bar < 46) {
    for (let e = 0; e < 8; e++) {
      if (bar >= 44 && e % 2 === 1) continue;   // 后半稀疏
      const f = c.tones[(e + bar) % c.tones.length];
      addOsc(t0 + e * BEAT / 2, 0.5, f, { type: 'tri', amp: 0.07 - (bar - 40) * 0.007, a: 0.02, d: 0.15, s: 0.4, r: 0.3, pan: e % 2 ? 0.28 : -0.28 });
    }
  }
  if (bar < 44) { addKick(t0, 0.3); addOsc(t0, BEAT * 2.5, c.bass, { type: 'saw', amp: 0.2, a: 0.03, d: 0.3, s: 0.5, r: 0.4 }); }
}
// 尾声：最后的长音 A（Am）在 94s 后渐出由 pad release 完成

/* ---------- 母带：归一化 + 缓慢淡入淡出 ---------- */
let peak = 0;
for (let i = 0; i < N; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > peak) peak = a; if (b > peak) peak = b; }
const gain = 0.89 / (peak || 1);
const fadeIn = Math.round(0.05 * SR), fadeOut = Math.round(1.2 * SR);
for (let i = 0; i < N; i++) {
  let g = gain;
  if (i < fadeIn) g *= i / fadeIn;
  if (i > N - fadeOut) g *= Math.max(0, (N - i) / fadeOut);
  L[i] *= g; R[i] *= g;
}

/* ---------- 写 WAV ---------- */
const dataBytes = N * 2 * 2;
const buf = Buffer.alloc(44 + dataBytes);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataBytes, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2 * 2, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(dataBytes, 40);
let off = 44;
for (let i = 0; i < N; i++) {
  let a = Math.max(-1, Math.min(1, L[i]));
  let b = Math.max(-1, Math.min(1, R[i]));
  buf.writeInt16LE(Math.round(a * 32767), off); off += 2;
  buf.writeInt16LE(Math.round(b * 32767), off); off += 2;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, buf);
console.log('WROTE', OUT, buf.length, 'bytes', 'peak(raw)=', peak.toFixed(4), 'gain=', gain.toFixed(4));