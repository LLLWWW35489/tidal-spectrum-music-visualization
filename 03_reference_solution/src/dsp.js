/* dsp.js —— 《潮汐频谱 TIDAL SPECTRUM》参考实现的自研 DSP 链（零依赖，Node 与浏览器共用）
 * ---------------------------------------------------------------------------
 * 提供：
 *   parseWav(arrayBuffer)                  → { sampleRate, channels, bits, frames, durationSec, chL, chR }
 *   fft(re, im)                             → 原地基-2 复数 FFT（长度须为 2 的幂）
 *   hannWindow(n)                           → Hann 窗
 *   analyzePcm(chL, chR, sampleRate, opts)  → 特征对象 { bpm, beatSec, beats[], onsets[], rms[], bands{bass,mid,treble}, flux[] }
 *   frameSpectrum(mono, sampleRate, frame, fps, nBands, fftSize) → 当前帧 64 段对数频谱（0..1）
 *   r4(x)                                   → 四舍五入到 4 位小数（输出稳定性）
 * 全部函数是纯函数：同输入必得同输出（无 Date/随机数）。
 * ---------------------------------------------------------------------------
 */

export const BAND_EDGES = { bass: [20, 250], mid: [250, 2000], treble: [2000, 8000] };

/** 解析 16-bit PCM WAV → Float32 声道 */
export function parseWav(arrayBuffer) {
  const dv = new DataView(arrayBuffer);
  const tag = (o) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a RIFF/WAVE file');
  let off = 12, fmt = null, dataOff = -1, dataLen = 0;
  while (off + 8 <= dv.byteLength) {
    const id = tag(off), size = dv.getUint32(off + 4, true);
    if (id === 'fmt ') fmt = { format: dv.getUint16(off + 8, true), channels: dv.getUint16(off + 10, true), sampleRate: dv.getUint32(off + 12, true), bits: dv.getUint16(off + 22, true) };
    else if (id === 'data') { dataOff = off + 8; dataLen = size; }
    off += 8 + size + (size % 2);
  }
  if (!fmt || dataOff < 0) throw new Error('missing fmt/data chunk');
  if (fmt.format !== 1 || fmt.bits !== 16) throw new Error('only 16-bit PCM supported');
  const n = Math.floor(dataLen / (2 * fmt.channels));
  const chs = [];
  for (let c = 0; c < fmt.channels; c++) chs.push(new Float32Array(n));
  let p = dataOff;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < fmt.channels; c++) { chs[c][i] = dv.getInt16(p, true) / 32768; p += 2; }
  }
  return { sampleRate: fmt.sampleRate, channels: fmt.channels, bits: fmt.bits, frames: n, durationSec: n / fmt.sampleRate, chL: chs[0], chR: chs[1] || chs[0] };
}

/** 原地基-2 复数 FFT */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

export function hannWindow(n) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return w;
}

export function r4(x) { return Math.round(x * 10000) / 10000; }
function norm(arr) { let m = 0; for (let i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i]; if (m > 0) for (let i = 0; i < arr.length; i++) arr[i] /= m; return m; }
function r4arr(a) { const o = new Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.round(a[i] * 10000) / 10000; return o; }

const FFT_SIZE = 2048;

/**
 * 从 PCM 计算全片特征。
 * 帧率 fps=30 → 每帧 hop = sampleRate / fps 个采样（44.1k → 1470）。
 * 返回数组中 rms / bands / flux 已归一化到 0..1 并保留 4 位小数。
 */
export function analyzePcm(chL, chR, sampleRate, opts = {}) {
  const fps = opts.fps || 30;
  const fftSize = FFT_SIZE;
  const n = chL.length;
  const frames = Math.floor((n / sampleRate) * fps + 1e-9);
  const hop = sampleRate / fps;
  const mono = new Float32Array(n);
  if (chR && chR !== chL) for (let i = 0; i < n; i++) mono[i] = (chL[i] + chR[i]) * 0.5; else mono.set(chL);
  const win = hannWindow(fftSize);
  const re = new Float64Array(fftSize), im = new Float64Array(fftSize);
  let prevMag = new Float32Array(fftSize / 2);
  const mags = new Float32Array(fftSize / 2);
  const rms = new Float32Array(frames), bass = new Float32Array(frames), mid = new Float32Array(frames), treble = new Float32Array(frames), flux = new Float32Array(frames);
  const hzPerBin = sampleRate / fftSize;
  const binOf = (hz) => Math.round(hz / hzPerBin);
  const b0 = binOf(BAND_EDGES.bass[0]), b1 = binOf(BAND_EDGES.bass[1]);
  const m0 = b1, m1 = binOf(BAND_EDGES.mid[1]);
  const t0 = m1, t1 = binOf(BAND_EDGES.treble[1]);
  const fluxEnd = Math.min(t1 + 40, fftSize / 2 - 1);

  for (let f = 0; f < frames; f++) {
    const start = Math.round(f * hop);
    let sum = 0;
    for (let i = 0; i < hop; i++) { const v = mono[start + i] || 0; sum += v * v; }
    rms[f] = Math.sqrt(sum / hop);
    for (let i = 0; i < fftSize; i++) { const v = (start + i < n ? mono[start + i] : 0); re[i] = v * win[i]; im[i] = 0; }
    fft(re, im);
    let eB = 0, eM = 0, eT = 0, fl = 0;
    for (let k = 1; k < fftSize / 2; k++) {
      const mg = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / (fftSize / 4);
      mags[k] = mg;
      if (k >= b0 && k <= b1) eB += mg * mg; else if (k > b1 && k <= m1) eM += mg * mg; else if (k > m1 && k <= t1) eT += mg * mg;
      if (k <= fluxEnd) { const d = mg - prevMag[k]; if (d > 0) fl += d; }
    }
    bass[f] = Math.sqrt(eB); mid[f] = Math.sqrt(eM); treble[f] = Math.sqrt(eT); flux[f] = fl;
    prevMag.set(mags.subarray(0, fftSize / 2));
  }
  norm(rms); norm(bass); norm(mid); norm(treble); norm(flux);

  /* ---- 速度（自相关）---- */
  const maxLag = Math.round((60 / 60) * fps);   // 60 BPM
  const minLag = Math.round((60 / 180) * fps);  // 180 BPM
  const acf = new Float64Array(maxLag + 2);
  let acf0 = 0;
  for (let i = 0; i < frames; i++) acf0 += flux[i] * flux[i];
  for (let lag = minLag - 2; lag <= maxLag + 1; lag++) {
    if (lag <= 0) continue;
    let s = 0;
    for (let i = 0; i + lag < frames; i++) s += flux[i] * flux[i + lag];
    acf[lag] = s / acf0;
  }
  let bestLag = minLag, bestVal = -1;
  for (let lag = minLag; lag <= maxLag; lag++) if (acf[lag] > bestVal) { bestVal = acf[lag]; bestLag = lag; }
  // 取「最早且达到峰值 78% 的局部峰」避免把 2 倍周期当拍
  let lag = bestLag;
  for (let cand = minLag; cand <= maxLag; cand++) {
    const isPeak = acf[cand] >= acf[cand - 1] && acf[cand] >= acf[cand + 1];
    if (isPeak && acf[cand] >= bestVal * 0.78) { lag = cand; break; }
  }
  // 抛物线插值
  const y0 = acf[lag - 1] || 0, y1 = acf[lag], y2 = acf[lag + 1] || 0;
  const denom = (y0 - 2 * y1 + y2);
  const delta = Math.abs(denom) > 1e-12 ? 0.5 * (y0 - y2) / denom : 0;
  const lagRef = lag + Math.max(-0.5, Math.min(0.5, delta));
  const bpmRaw = (60 * fps) / lagRef;
  const bpm = Math.round(bpmRaw);

  /* ---- 拍点相位（对齐到 onset 通量最大处）---- */
  const lagI = Math.round((60 / bpm) * fps);
  let bestP = 0, bestS = -1;
  for (let p = 0; p < lagI; p++) {
    let s = 0;
    for (let k = 0; p + k * lagI < frames; k++) s += flux[p + k * lagI];
    if (s > bestS) { bestS = s; bestP = p; }
  }
  const beatSec = 60 / bpm;
  const beats = [];
  for (let k = 0; ; k++) { const t = (bestP + k * lagI) / fps; if (t >= frames / fps - 1e-6) break; beats.push(r4(t)); }

  /* ---- onset（谱通量局部峰）---- */
  const onsets = [];
  let lastOn = -10;
  for (let i = 2; i < frames - 2; i++) {
    if (flux[i] > 0.16 && flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1] && flux[i] > flux[i - 2] && flux[i] >= flux[i + 2] && i - lastOn >= 3) {
      onsets.push(r4(i / fps)); lastOn = i;
    }
  }

  return {
    fps, sampleRate, frames, durationSec: r4(frames / fps),
    bpm: bpmRaw, bpmRounded: bpm, beatSec: r4(beatSec), beatFrames: lagI, beatPhaseFrame: bestP,
    beats, onsets,
    rms: r4arr(rms), flux: r4arr(flux),
    bands: { bass: r4arr(bass), mid: r4arr(mid), treble: r4arr(treble) }
  };
}

/** 当前帧 64 段对数频谱（0..1）——供「频谱山脉」渲染与验证使用；与 analyzePcm 使用同一 FFT 设置 */
export function frameSpectrum(mono, sampleRate, frame, fps = 30, nBands = 64, fftSize = FFT_SIZE) {
  const hop = Math.round(sampleRate / fps);
  const start = frame * hop;
  const n = mono.length;
  const win = hannWindow(fftSize);
  const re = new Float64Array(fftSize), im = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) { const v = (start + i < n ? mono[start + i] : 0); re[i] = v * win[i]; im[i] = 0; }
  fft(re, im);
  const out = new Float32Array(nBands);
  const fLo = 30, fHi = 12000;
  const hzPerBin = sampleRate / fftSize;
  for (let b = 0; b < nBands; b++) {
    const lo = fLo * Math.pow(fHi / fLo, b / nBands);
    const hi = fLo * Math.pow(fHi / fLo, (b + 1) / nBands);
    let k0 = Math.max(1, Math.floor(lo / hzPerBin)), k1 = Math.max(k0, Math.ceil(hi / hzPerBin) - 1);
    let e = 0, cnt = 0;
    for (let k = k0; k <= k1 && k < fftSize / 2; k++) { e += re[k] * re[k] + im[k] * im[k]; cnt++; }
    const amp = cnt ? Math.sqrt(e / cnt) / (fftSize / 4) : 0;
    out[b] = amp;
  }
  // 归一：固定参考幅度（与音频响度无关的稳定刻度），再做 gamma
  let m = 0; for (let b = 0; b < nBands; b++) if (out[b] > m) m = out[b];
  const ref = Math.max(0.05, m);
  for (let b = 0; b < nBands; b++) out[b] = Math.pow(Math.min(1, out[b] / ref), 0.75);
  return out;
}