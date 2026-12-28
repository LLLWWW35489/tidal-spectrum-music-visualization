/* main.js —— 参考成品入口：加载素材 → 浏览器内 DSP → 渲染循环 → 交互 / 导出 / 测试接口
 * 运行：在仓库根目录起静态服务器（如 `python -m http.server 8080`），访问 /03_reference_solution/index.html
 * URL 参数：?t=72（定格）  ?autoplay=1  ?mute=1  ?q=low  ?section=bloom
 */
import { META, SECTIONS } from './config.js';
import { parseWav, analyzePcm, frameSpectrum } from './dsp.js';
import { renderFrame } from './render.js';
import { clamp, frameAt, sectionIndexAt, formatTime, energyAt } from './timeline.js';
import { exportFramePng } from './export.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

const state = {
  t: 0,
  playing: false,
  phase: 'loading',            // loading | paused | playing | ended
  muted: params.get('mute') === '1',
  quality: params.get('q') === 'low' ? 'low' : 'high',
  dragging: false
};

let F = null, WAV = null, mono = null;
let canvas = null, ctx = null;
let audioCtx = null, audioBuf = null, gainNode = null, sourceNode = null;
let audioClock = null, perfClock = null;
let specFrame = -1, specCache = null;
let lastInfo = null;
let featJsonCheck = null;
let toastTimer = 0;

const stats = { renders: 0, lastRenderMs: 0, clock: null };

/* ------------------------------ 时钟 ------------------------------ */
function currentTime() {
  if (audioClock && audioCtx) return audioClock.tStart + Math.max(0, audioCtx.currentTime - audioClock.ctxStart);
  if (perfClock) return perfClock.tStart + (performance.now() - perfClock.perfStart) / 1000;
  return state.t;
}

function stopSource() {
  if (sourceNode) {
    try { sourceNode.onended = null; sourceNode.stop(); } catch (e) { /* 已停止 */ }
    try { sourceNode.disconnect(); } catch (e) { /* ignore */ }
    sourceNode = null;
  }
  audioClock = null;
}

/** 从 t0 开始起播；返回实际使用的时钟类型 'audio' | 'perf' */
function startSource(t0) {
  stopSource();
  perfClock = null;
  if (!audioCtx || !audioBuf || audioCtx.state !== 'running') {
    perfClock = { perfStart: performance.now(), tStart: t0 };
    return 'perf';
  }
  try {
    const node = audioCtx.createBufferSource();
    node.buffer = audioBuf;
    node.connect(gainNode);
    const when = audioCtx.currentTime + 0.03;
    node.start(when, Math.max(0, t0));
    sourceNode = node;
    audioClock = { ctxStart: when, tStart: t0 };
    return 'audio';
  } catch (e) {
    perfClock = { perfStart: performance.now(), tStart: t0 };
    return 'perf';
  }
}

/* ------------------------------ 播放控制 ------------------------------ */
async function play() {
  if (!F) return false;
  if (state.phase === 'ended' || state.t >= META.durationSec - 1e-3) state.t = 0;
  if (audioCtx && audioCtx.state === 'suspended') { try { await audioCtx.resume(); } catch (e) { /* 无音频仍可播放 */ } }
  state.playing = true;
  state.phase = 'playing';
  stats.clock = startSource(state.t);
  syncDom();
  return true;
}

function pause() {
  if (!state.playing) return;
  const t = clamp(currentTime(), 0, META.durationSec);
  stopSource(); perfClock = null;
  state.playing = false;
  state.t = t;
  state.phase = t >= META.durationSec ? 'ended' : 'paused';
  renderNow();
}

function finish() {
  stopSource(); perfClock = null;
  state.playing = false;
  state.t = META.durationSec;
  state.phase = 'ended';
  renderNow();
}

function seek(t) {
  t = clamp(Number(t) || 0, 0, META.durationSec);
  state.t = t;
  if (state.playing) {
    stats.clock = startSource(t);
  } else if (state.phase !== 'loading') {
    state.phase = t >= META.durationSec ? 'ended' : 'paused';
  }
  if (F) renderNow(); else syncDom();
}

function gotoSection(i) { seek(SECTIONS[clamp(i | 0, 0, SECTIONS.length - 1)].startSec); }

function setMuted(m) {
  state.muted = !!m;
  if (gainNode) gainNode.gain.value = state.muted ? 0 : 0.9;
  syncDom();
}

/* ------------------------------ 渲染 ------------------------------ */
function curSection() { return SECTIONS[sectionIndexAt(state.t)]; }

function getSpectrum(frame) {
  if (frame === specFrame && specCache) return specCache;
  specCache = frameSpectrum(mono, WAV.sampleRate, frame, META.fps, 64);
  specFrame = frame;
  return specCache;
}

function renderNow() {
  const t0 = performance.now();
  const frame = frameAt(state.t);
  const spec = getSpectrum(frame);
  lastInfo = renderFrame(ctx, state.t, F, { spectrum: spec });
  stats.renders++;
  stats.lastRenderMs = performance.now() - t0;
  syncDom();
}

function setQuality(q) {
  state.quality = q === 'low' ? 'low' : 'high';
  const k = state.quality === 'low' ? 0.5 : 1;
  canvas.width = Math.round(META.width * k);
  canvas.height = Math.round(META.height * k);
  ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  ctx.setTransform(k, 0, 0, k, 0, 0);
  specFrame = -1; specCache = null;
  if (F) renderNow();
}

/* ------------------------------ DOM 同步 ------------------------------ */
let chipEls = [];
function syncDom() {
  const sec = curSection();
  if (root.dataset.phase !== state.phase) root.dataset.phase = state.phase;
  if (root.dataset.section !== sec.id) root.dataset.section = sec.id;
  const seekEl = $('seek');
  if (seekEl && !state.dragging) seekEl.value = String(Math.round(state.t * 10) / 10);
  const tl = $('time-label');
  if (tl) tl.textContent = formatTime(state.t) + ' / ' + formatTime(META.durationSec);
  const pb = $('btn-play');
  if (pb) pb.textContent = state.playing ? '⏸ 暂停' : '▶ 播放';
  const mb = $('btn-mute');
  if (mb) mb.textContent = state.muted ? '🔇 已静音' : '🔊 有声';
  const idx = sectionIndexAt(state.t);
  for (let i = 0; i < chipEls.length; i++) chipEls[i].classList.toggle('active', i === idx);
}

function setStatus(msg) { const el = $('status'); if (el) el.textContent = msg; }
function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ------------------------------ 导出 / 测试辅助 ------------------------------ */
function exportFrameDataUrl(t) {
  if (state.playing) pause();
  state.t = clamp(Number(t) || 0, 0, META.durationSec);
  renderNow();
  return canvas.toDataURL('image/png');
}

function pixelHashAt(t) {
  if (state.playing) pause();
  state.t = clamp(Number(t) || 0, 0, META.durationSec);
  renderNow();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const u32 = new Uint32Array(img.data.buffer);
  let h = 0x811c9dc5;
  for (let i = 0; i < u32.length; i++) { h ^= u32[i]; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function benchmark(n) {
  if (state.playing) pause();
  const savedT = state.t;
  const submit = [], frame = [];
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.37) * META.durationSec) / n;
    const fr = frameAt(t);
    const spec = frameSpectrum(mono, WAV.sampleRate, fr, META.fps, 64);
    const t0 = performance.now();
    renderFrame(ctx, t, F, { spectrum: spec });
    const t1 = performance.now();
    ctx.getImageData(0, 0, 1, 1);          // 强制刷新光栅化：frame = 提交 + 光栅
    const t2 = performance.now();
    submit.push(t1 - t0); frame.push(t2 - t0);
  }
  state.t = savedT;
  renderNow();
  submit.sort((a, b) => a - b); frame.sort((a, b) => a - b);
  const pick = (arr, p) => +(arr[Math.min(n - 1, Math.floor(n * p))]).toFixed(2);
  return {
    n,
    submitMedianMs: pick(submit, 0.5), submitP95Ms: pick(submit, 0.95),
    frameMedianMs: pick(frame, 0.5), frameP95Ms: pick(frame, 0.95), frameMaxMs: +frame[n - 1].toFixed(2)
  };
}

/* ------------------------------ 测试接口 window.__TS__ ------------------------------ */
const TS = {
  meta: META,
  sections: SECTIONS,
  get ready() { return !!F; },
  snapshot() {
    const sec = curSection();
    const en = F ? energyAt(state.t, F) : null;
    return {
      ready: !!F, t: state.t, frame: frameAt(state.t), playing: state.playing, phase: state.phase,
      muted: state.muted, quality: state.quality, section: sec.id, sectionIndex: sec.index, sectionName: sec.name,
      timecode: formatTime(state.t), duration: META.durationSec, fps: META.fps, bpm: F ? F.bpm : null,
      beats: F ? F.beats.length : 0, onsets: F ? F.onsets.length : 0,
      energy: en, canvas: { width: canvas ? canvas.width : 0, height: canvas ? canvas.height : 0 },
      renders: stats.renders, clock: stats.clock
    };
  },
  seek(t) { seek(t); return TS.snapshot(); },
  play() { return play(); },
  pause() { pause(); return TS.snapshot(); },
  toggle() { if (state.playing) pause(); else play(); return TS.snapshot(); },
  setMuted(m) { setMuted(m); return TS.snapshot(); },
  gotoSection(i) { gotoSection(i); return TS.snapshot(); },
  renderAt(t) { if (state.playing) pause(); state.t = clamp(Number(t) || 0, 0, META.durationSec); renderNow(); return TS.snapshot(); },
  spectrumAt(frame) { return Array.from(getSpectrum(clamp(frame | 0, 0, META.frames - 1))); },
  beatTimes() { return F ? F.beats.slice() : []; },
  onsetTimes() { return F ? F.onsets.slice() : []; },
  pixelHashAt(t) { return pixelHashAt(t); },
  audioTime() { return audioClock && audioCtx ? audioClock.tStart + Math.max(0, audioCtx.currentTime - audioClock.ctxStart) : null; },
  exportFrameDataUrl(t) { return exportFrameDataUrl(t); },
  benchmark(n) { return benchmark(n || 30); },
  /** 实测播放帧率：从 20 s 起播 seconds 秒，用 stats.renders 增量 / 墙钟计时（验证 Q04 用） */
  async playFps(seconds) {
    const sec = seconds || 2.5;
    seek(20);
    await play();
    const r0 = stats.renders, t0 = performance.now();
    await new Promise((r) => setTimeout(r, sec * 1000));
    const r1 = stats.renders, t1 = performance.now();
    const snap = TS.snapshot();
    pause();
    return { fps: +((r1 - r0) / ((t1 - t0) / 1000)).toFixed(1), frames: r1 - r0, seconds: +((t1 - t0) / 1000).toFixed(2), t: snap.t, clock: snap.clock };
  },
  setQuality(q) { setQuality(q); return TS.snapshot(); },
  featuresMeta() {
    if (!F) return null;
    return {
      bpm: F.bpm, bpmRounded: F.bpmRounded, beatSec: F.beatSec, beatFrames: F.beatFrames, beatPhaseFrame: F.beatPhaseFrame,
      frames: F.frames, sampleRate: F.sampleRate, durationSec: F.durationSec, beats: F.beats.length, onsets: F.onsets.length,
      firstBeats: F.beats.slice(0, 5), lastBeats: F.beats.slice(-3), lastOnsets: F.onsets.slice(-3)
    };
  },
  stats() {
    return {
      renders: stats.renders, lastRenderMs: +stats.lastRenderMs.toFixed(2), clock: stats.clock,
      audioState: audioCtx ? audioCtx.state : 'none', jsonCheck: featJsonCheck
    };
  }
};
window.__TS__ = TS;

/* ------------------------------ 交互绑定 ------------------------------ */
function wireUi() {
  const chipsEl = $('chips');
  if (chipsEl) {
    chipsEl.innerHTML = SECTIONS.map((s, i) =>
      '<button class="chip" data-i="' + i + '" title="' + s.startSec + '–' + s.endSec + ' s">' +
      '<b>' + s.index + '</b> ' + s.name + '</button>').join('');
    chipEls = Array.from(chipsEl.querySelectorAll('.chip'));
    chipsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (b) gotoSection(Number(b.dataset.i));
    });
  }
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('btn-play', () => { if (state.playing) pause(); else play(); });
  on('btn-prev', () => gotoSection(sectionIndexAt(state.t) - 1));
  on('btn-next', () => gotoSection(sectionIndexAt(state.t) + 1));
  on('btn-restart', () => seek(0));
  on('btn-mute', () => setMuted(!state.muted));
  on('btn-export', () => {
    if (!F) return;
    if (state.playing) pause();
    const res = exportFramePng(canvas, state.t);
    toast('已导出 ' + res.fileName + '（约 ' + Math.round(res.bytes / 1024) + ' KB）');
  });
  const qs = $('quality');
  if (qs) { qs.value = state.quality; qs.addEventListener('change', () => setQuality(qs.value)); }
  const seekEl = $('seek');
  if (seekEl) {
    seekEl.addEventListener('input', () => { state.dragging = true; seek(parseFloat(seekEl.value)); });
    seekEl.addEventListener('change', () => { state.dragging = false; dumpState(); });
  }
  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); if (state.playing) pause(); else play(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(state.t - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seek(state.t + 1); }
    else if (e.key === 'Home') { e.preventDefault(); seek(0); }
    else if (e.key === 'End') { e.preventDefault(); seek(META.durationSec); }
    else if (e.key === 'm' || e.key === 'M') setMuted(!state.muted);
    else if (e.key >= '1' && e.key <= '5') gotoSection(Number(e.key) - 1);
  });
}
function dumpState() { TS.snapshot(); }

/* ------------------------------ 主循环 ------------------------------ */
let rafId = 0;
function tick() {
  rafId = requestAnimationFrame(tick);
  if (!state.playing) return;
  const t = currentTime();
  if (t >= META.durationSec) { state.t = META.durationSec; finish(); return; }
  state.t = t;
  renderNow();
}

/* ------------------------------ 启动 ------------------------------ */
async function boot() {
  canvas = $('stage');
  wireUi();
  // 画质档（low = 960×540，用 transform 0.5 缩放绘制）
  const k = state.quality === 'low' ? 0.5 : 1;
  canvas.width = Math.round(META.width * k);
  canvas.height = Math.round(META.height * k);
  ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  ctx.setTransform(k, 0, 0, k, 0, 0);

  setStatus('加载音频与特征…');
  const wavUrl = new URL('../../02_starter/audio/tidal.wav', import.meta.url).href;
  const featUrl = new URL('../../02_starter/data/track_features.json', import.meta.url).href;
  const wavResp = await fetch(wavUrl);
  if (!wavResp.ok) throw new Error('无法加载音频 ' + wavUrl + '（HTTP ' + wavResp.status + '）');
  const wavBuf = await wavResp.arrayBuffer();
  let featJson = null;
  try { const fr = await fetch(featUrl); if (fr.ok) featJson = await fr.json(); } catch (e) { featJson = null; }

  WAV = parseWav(wavBuf);
  F = analyzePcm(WAV.chL, WAV.chR, WAV.sampleRate, { fps: META.fps });
  F.sections = SECTIONS;
  mono = new Float32Array(WAV.frames);
  for (let i = 0; i < WAV.frames; i++) mono[i] = (WAV.chL[i] + WAV.chR[i]) * 0.5;

  if (featJson && featJson.meta) {
    featJsonCheck = {
      bpmJson: featJson.meta.bpm, bpmComputed: Math.round(F.bpm * 10000) / 10000,
      framesJson: featJson.meta.frames, framesComputed: F.frames,
      beatsJson: featJson.beats.length, beatsComputed: F.beats.length
    };
  }

  // WebAudio 播放链（创建 AudioBuffer：与 WAV 同采样率，不走 decodeAudioData 重采样）
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
    audioBuf = audioCtx.createBuffer(2, WAV.frames, WAV.sampleRate);
    audioBuf.copyToChannel(WAV.chL, 0);
    audioBuf.copyToChannel(WAV.chR, 1);
    gainNode = audioCtx.createGain();
    gainNode.gain.value = state.muted ? 0 : 0.9;
    gainNode.connect(audioCtx.destination);
  } catch (e) { audioCtx = null; audioBuf = null; }

  // URL 参数
  if (params.has('t')) state.t = clamp(parseFloat(params.get('t')) || 0, 0, META.durationSec);
  if (params.has('section')) {
    const i = SECTIONS.findIndex((s) => s.id === params.get('section'));
    if (i >= 0) state.t = SECTIONS[i].startSec;
  }
  state.phase = state.t >= META.durationSec ? 'ended' : 'paused';

  renderNow();
  root.dataset.ready = 'true';
  setStatus('就绪 · 2880 帧 · 1920×1080 @30 · ' + F.bpm.toFixed(2) + ' BPM · 空格播放');
  rafId = requestAnimationFrame(tick);

  if (params.get('autoplay') === '1') await play();
}

boot().catch((err) => {
  console.error(err);
  root.dataset.ready = 'error';
  root.dataset.phase = 'error';
  window.__TS_ERROR__ = String(err && err.stack || err);
  setStatus('加载失败：' + (err && err.message ? err.message : err));
});