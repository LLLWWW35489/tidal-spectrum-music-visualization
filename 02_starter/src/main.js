/* main.js —— 【待实现】入口：加载素材 → 浏览器内 DSP → 渲染循环 → 交互 / 导出 / 测试接口
 *
 * 本文件是起始工程的占位实现：只把页面状态标成「起始工程 · 待实现」。
 * 请按 RUNBOOK.md 的顺序把它替换为完整实现，并满足下列「可被自动验收检查」的契约：
 *
 * ── DOM 契约（index.html 已给出，id 不得改）─────────────────────────────────────────────
 *   html[data-ready="true|false"]  html[data-phase="loading|paused|playing|ended"]  html[data-section="<段 id>"]
 *   #stage(canvas 1920×1080)  #btn-play  #btn-prev  #btn-next  #btn-restart  #btn-mute  #btn-export
 *   #quality(high|low)  #seek(range 0..96 step 0.1)  #chips(.chip ×5，由 SECTIONS 动态生成，data-i=0..4)
 *   #time-label('mm:ss.d / 01:36.0')  #status  #toast
 *
 * ── URL 参数 ─────────────────────────────────────────────────────────────────────────
 *   ?t=72 定格 72 s（paused）   ?autoplay=1 就绪后自动播放   ?mute=1 静音   ?q=low 画布 960×540   ?section=<id>
 *
 * ── 键盘 ─────────────────────────────────────────────────────────────────────────────
 *   Space 播放/暂停 · ← → ±1 s · Home/End 首尾 · 1–5 跳到第 N 段 · M 静音（输入控件聚焦时不拦截）
 *
 * ── 音频时钟（验收 F02/F05）────────────────────────────────────────────────────────────
 *   播放以 AudioContext.currentTime 为准（clock='audio'）；无音频上下文时退回 performance.now()（clock='perf'）。
 *   暂停后 t 冻结；播到 96 s 进入 ended（t=96, frame=2879）；ended 后再 play 从头开始。
 *
 * ── 测试接口 window.__TS__（verify.mjs 逐项调用，必须全部实现）──────────────────────────
 *   meta, sections, get ready
 *   snapshot() → { ready,t,frame,playing,phase,muted,quality,section,sectionIndex,sectionName,timecode,
 *                  duration,fps,bpm,beats,onsets,energy:{rms,bass,mid,treble,flux},canvas:{width,height},renders,clock }
 *   seek(t) play() pause() toggle() setMuted(m) gotoSection(i) renderAt(t)→snapshot
 *   spectrumAt(frame) → 64 个数数组（可 JSON 序列化）
 *   beatTimes() → 192 个；onsetTimes() → 196 个
 *   pixelHashAt(t) → 8 位 hex（对 getImageData 的 Uint32 视图做 FNV-1a；见参考成品 main.js）
 *   audioTime() → 当前音频时钟 t（未在播时返回 null）
 *   exportFrameDataUrl(t) → 'data:image/png;base64,...'（1920×1080）
 *   benchmark(n) → { n, submitMedianMs, submitP95Ms, frameMedianMs, frameP95Ms, frameMaxMs }
 *   playFps(seconds) → { fps, frames, seconds, t, clock }（从 20 s 起播 seconds 秒，用 stats.renders 增量 / 墙钟）
 *   setQuality('high'|'low') featuresMeta() stats() → { renders, lastRenderMs, clock, audioState, jsonCheck }
 *
 * ── 素材相对路径（必须用 import.meta.url 解析到仓库根，静态服务器要 serve 仓库根）──────────────
 *   new URL('../../02_starter/audio/tidal.wav', import.meta.url)
 *   new URL('../../02_starter/data/track_features.json', import.meta.url)
 */
import { META, SECTIONS } from './config.js';

const root = document.documentElement;
const statusEl = document.getElementById('status');
if (statusEl) statusEl.textContent = '起始工程 · 待实现（见 02_starter/RUNBOOK.md）';
root.dataset.ready = 'false';
root.dataset.phase = 'loading';
root.dataset.section = SECTIONS[0].id;

window.__TS__ = {
  meta: META,
  sections: SECTIONS,
  get ready() { return false; },
  snapshot() { throw new Error('起始工程：main.js 尚未实现（见 02_starter/RUNBOOK.md）'); }
};