/* timeline.js —— 时间轴 / 节拍 / 能量查询（纯函数，Node 与浏览器共用）
 * 所有函数只依赖入参（t、F），不读时钟、不读随机数 → 可被单测覆盖。
 */
import { META, SECTIONS } from './config.js';

export function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
export function lerp(a, b, u) { return a + (b - a) * u; }
export function easeOutCubic(u) { const p = 1 - clamp(u, 0, 1); return 1 - p * p * p; }
export function easeInCubic(u) { const p = clamp(u, 0, 1); return p * p * p; }
export function smoothstep(a, b, x) { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }

/** 帧号（0..2879） */
export function frameAt(t) { return clamp(Math.floor(t * META.fps + 1e-9), 0, META.frames - 1); }

/** 当前段落下标 0..4 */
export function sectionIndexAt(t) {
  const tc = clamp(t, 0, META.durationSec - 1e-9);
  for (let i = 0; i < SECTIONS.length; i++) if (tc < SECTIONS[i].endSec) return i;
  return SECTIONS.length - 1;
}
export function sectionAt(t) { return SECTIONS[sectionIndexAt(t)]; }

/** 当前段内进度 0..1 */
export function sectionProgressAt(t) {
  const s = sectionAt(t);
  return clamp((t - s.startSec) / (s.endSec - s.startSec), 0, 1);
}

/**
 * 节拍信息：以 features.beats 为准。
 * 返回 { index, phase(0..1), pulse(1→0 指数衰减), sinceBeat }
 */
export function beatInfoAt(t, F) {
  const beats = F.beats;
  // 二分：最后一个 <= t 的拍
  let lo = 0, hi = beats.length - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid] <= t + 1e-9) { idx = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (idx < 0) return { index: -1, phase: 0, pulse: 0, sinceBeat: 0 };
  const since = t - beats[idx];
  const phase = clamp(since / META.beatSec, 0, 1);
  return { index: idx, phase, pulse: Math.exp(-phase * 5), sinceBeat: since };
}

/** 当前帧的能量特征（0..1） */
export function energyAt(t, F) {
  const f = frameAt(t);
  return { rms: F.rms[f], bass: F.bands.bass[f], mid: F.bands.mid[f], treble: F.bands.treble[f], flux: F.flux[f] };
}

/** mm:ss.d（例：42.0 → "00:42.0"） */
export function formatTime(t) {
  const tc = clamp(t, 0, 3599.94);
  const m = Math.floor(tc / 60);
  const s = tc - m * 60;
  const sec = Math.floor(s);
  const d = Math.floor((s - sec) * 10);
  const p2 = (n) => String(n).padStart(2, '0');
  return p2(m) + ':' + p2(sec) + '.' + d;
}

/** 确定性随机（mulberry32） */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 整数 → [0,1) 的确定性散列（给「第 i 个粒子/星点」用，不依赖随机数状态） */
export function hash01(i) {
  let x = (i | 0) * 2654435761 % 4294967296;
  x = Math.imul(x ^ (x >>> 15), 2246822519);
  x = Math.imul(x ^ (x >>> 13), 3266489917);
  x ^= x >>> 16;
  return ((x >>> 0) % 1000003) / 1000003;
}