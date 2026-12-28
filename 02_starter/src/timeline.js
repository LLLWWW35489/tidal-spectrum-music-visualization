/* timeline.js —— 【待实现】时间轴 / 缓动 / 节拍能量查询（纯函数）
 *
 * 验收要点（Q02 / Q03）：
 *   - frameAt(t) = clamp(floor(t*30 + 1e-9), 0, 2879)：8→240、8.02→240、52→1560、95.9→2877、96→2879
 *   - 拍点：F.beats 共 192 个，[0]=0，[191]=95.5，相邻间隔 0.5 s
 *   - beatInfoAt(t,F) 返回 { index, phase(0..1 拍内相位), pulse(建议 exp(−phase*5)), sinceBeat }
 *   - energyAt(t,F) 返回 { rms, bass, mid, treble, flux }（取 frameAt(t) 所在帧）
 *   - formatTime(t) → 'mm:ss.d'（如 72 → '01:12.0'，96 → '01:36.0'）
 */
import { META, SECTIONS } from './config.js';

export function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
export function lerp(a, b, u) { return a + (b - a) * u; }
export function easeOutCubic(u) { const p = 1 - clamp(u, 0, 1); return 1 - p * p * p; }
export function easeInCubic(u) { const p = clamp(u, 0, 1); return p * p * p; }
export function smoothstep(a, b, x) { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }

export function frameAt(t) { throw new Error('timeline.frameAt 未实现'); }
export function sectionIndexAt(t) { throw new Error('timeline.sectionIndexAt 未实现'); }
export function sectionAt(t) { throw new Error('timeline.sectionAt 未实现'); }
export function sectionProgressAt(t) { throw new Error('timeline.sectionProgressAt 未实现'); }
export function beatInfoAt(t, F) { throw new Error('timeline.beatInfoAt 未实现'); }
export function energyAt(t, F) { throw new Error('timeline.energyAt 未实现'); }
export function formatTime(t) { throw new Error('timeline.formatTime 未实现'); }

/* 确定性伪随机（禁止 Math.random —— 同 t 必须得到同像素，见 F10） */
export function mulberry32(seed) { throw new Error('timeline.mulberry32 未实现'); }
export function hash01(i) { throw new Error('timeline.hash01 未实现'); }