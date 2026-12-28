/* export.js —— 【待实现】单帧 PNG 导出 / 批量导出
 *
 * 契约（验收 F09）：
 *   - frameFileName(t) → 'tidal-spectrum_<4位帧号>_<t 两位小数>s.png'，如 t=72 → 'tidal-spectrum_2160_72.00s.png'
 *   - triggerDownload(fileName, url) → 触发浏览器下载
 *   - exportFramePng(canvas, t) → { fileName, dataUrl, bytes }，dataUrl 为 canvas.toDataURL('image/png')
 *   - exportFrameSequence(...)：批量导出（可留空，参考实现由 tools/export-video.mjs 在 Node 侧驱动）
 */
import { META } from './config.js';

export function frameFileName(t) { throw new Error('export.frameFileName 未实现'); }
export function triggerDownload(fileName, url) { throw new Error('export.triggerDownload 未实现'); }
export function exportFramePng(canvas, t) { throw new Error('export.exportFramePng 未实现'); }