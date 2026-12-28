/* export.js —— 导出工具：当前帧 PNG（dataURL + 浏览器下载）与逐帧批量导出
 * 说明：批量导出为「逐帧回调」式（不把 2880 张 dataURL 同时留在内存里）。
 *       完整的「PNG 序列 → MP4/WebM」封装见 tools/export-video.mjs。
 */
import { META } from './config.js';
import { frameAt, clamp } from './timeline.js';

export function frameFileName(t) {
  const tc = clamp(t, 0, META.durationSec);
  const f = frameAt(tc);
  return 'tidal-spectrum_' + String(f).padStart(4, '0') + '_' + tc.toFixed(2) + 's.png';
}

/** 触发浏览器下载（a[download] + dataURL，无需服务器） */
export function triggerDownload(fileName, url) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** 导出当前画布为 PNG 并触发下载；返回 { fileName, dataUrl, bytes } */
export function exportFramePng(canvas, t) {
  const dataUrl = canvas.toDataURL('image/png');
  const fileName = frameFileName(t);
  triggerDownload(fileName, dataUrl);
  return { fileName, dataUrl, bytes: Math.round(dataUrl.length * 0.75) };
}

/**
 * 逐帧批量导出。
 * @param {object} o
 *   from, to, step   帧范围（默认 0..2879，step 1）
 *   renderAt(t)      → dataURL 字符串（由调用方负责渲染指定时刻）
 *   onFrame({frame,t,dataUrl})  每帧回调（写盘 / 推送）
 *   delayEvery      每多少帧让出一次事件循环（默认 60）
 */
export async function exportFrameSequence(o = {}) {
  const from = o.from == null ? 0 : o.from;
  const to = o.to == null ? META.frames - 1 : o.to;
  const step = o.step || 1;
  const delayEvery = o.delayEvery || 60;
  let count = 0;
  for (let f = from; f <= to; f += step) {
    const t = f / META.fps;
    const dataUrl = await o.renderAt(t);
    if (o.onFrame) o.onFrame({ frame: f, t, dataUrl });
    count++;
    if (count % delayEvery === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return { count, from, to, step };
}