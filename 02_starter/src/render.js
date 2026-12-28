/* render.js —— 【待实现】五段画面 + HUD 的纯函数渲染器
 *
 * 契约：export function renderFrame(ctx, t, F, opts = {}) → info
 *   - 画布逻辑坐标固定 1920×1080（低画质由调用方 ctx.setTransform(0.5) 缩放，本模块不感知）
 *   - 纯函数：同 (t, F, spectrum) 必得同像素；禁止 Math.random / Date.now / 全局可变状态（验收 F10）
 *   - opts.spectrum：长度 64 的 Float32Array（frameSpectrum 的结果）；缺省用 fallbackSpectrum(e)
 *   - 返回 { t, frame, section, sectionIndex, beat, beatPhase, pulse, bass, mid, treble, rms }
 *
 * 画面结构（细节与锚点见 02_starter/docs/design_spec.md 与 design/storyboard_spec.md）：
 *   S1 moonrise 0–16s   ：夜空 + 月亮沿 cy(t)=470−170·easeOutCubic(t/16) 升起（r=190）→ 海面倒影 → 片名「潮汐」120px 在 (960,642)，2.6–4.4 s 淡入、13.4–15.6 s 淡出
 *   S2 tideline 16–40s  ：22 条横向流动潮线（base=330+j*30）+ 浪花粒子 + 右上小月；t=24 s 水印「潮 线 · T I D E L I N E」在 (960,270)
 *   S3 range 40–64s     ：64 根频谱柱（X0=120, pitch=26.25, baseY=806），柱高 h=18+spec[j]^1.25·470·(0.85+0.15·bass)；暖→青竖向渐变，柱顶描边，水面倒影
 *   S4 bloom 64–80s     ：暖色泛光（半径 450 径向渐变）+ 3 圈冲击波（每拍一波）+ 20 道光芒 + 280 粒子 + 核心（随 beat.pulse 呼吸）
 *   S5 ebb 80–96s       ：低月 + 4 条退潮波线；片尾字幕 86→88.5 s 淡入（「潮汐 TIDAL」84px 在 (960,470)）；94→96 s 渐黑
 *   HUD（所有段）：左上作品名 (120,72)、右上「NN 段名 NAMEEN」+BPM 行、进度条 (120..1800, y=1010) 含 5 段刻度与白色 knob、
 *                 左下 'mm:ss.d / 01:36.0' (120,1056)、右下 'FRAME NNNN / 2880' (1800,1056)
 *   开场 0→0.4 s 整屏黑遮罩淡出。
 */
import { META, SECTIONS, PALETTE, FONT, FONT_MONO, LAYOUT } from './config.js';

/** 无频谱时的兜底 64 频段（仅为不崩；S3 验收 Q05 用真实 frameSpectrum） */
export function fallbackSpectrum(e) {
  throw new Error('render.fallbackSpectrum 未实现');
}

export function renderFrame(ctx, t, F, opts = {}) {
  throw new Error('render.renderFrame 未实现（见 02_starter/docs/design_spec.md）');
}