/* render.js —— 《潮汐频谱 TIDAL SPECTRUM》逐帧渲染器（Canvas 2D，纯函数式：只依赖 t / F / opts）
 * ---------------------------------------------------------------------------
 * 入口：renderFrame(ctx, t, F, opts) → 返回本帧统计（供测试与验收）
 *   ctx       CanvasRenderingContext2D（以 1920×1080 逻辑坐标绘制；低画质档由调用方 setTransform 缩放）
 *   t         时间（秒，0..96）
 *   F         特征对象（analyzePcm 或 track_features.json）：beats / rms / flux / bands{bass,mid,treble}
 *   opts      { spectrum: Float32Array(64) | null }  —— S3「频谱山脉」用的当前帧 64 段频谱
 * 确定性：不使用 Math.random / Date.now / 全局可变状态；同 (t, F, spectrum) 必得同像素。
 * 五段主视觉：S1 月升 / S2 潮线 / S3 频谱山脉 / S4 爆发 / S5 退潮；所有段共用底部 HUD。
 */
import { META, PALETTE, FONT, FONT_MONO, LAYOUT } from './config.js';
import {
  clamp, easeOutCubic, smoothstep, sectionAt, beatInfoAt, energyAt,
  frameAt, formatTime, hash01
} from './timeline.js';

const W = META.width, H = META.height;
const TAU = Math.PI * 2;

/* ---------- 颜色工具 ---------- */
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(a, 0, 1).toFixed(3) + ')';
}

/* ---------- 通用 ---------- */
function drawStars(ctx, t, count, yMax, alpha) {
  for (let i = 0; i < count; i++) {
    const x = hash01(i * 3 + 11) * W;
    const y = hash01(i * 7 + 29) * yMax;
    const tw = 0.45 + 0.55 * Math.sin(t * (0.8 + hash01(i) * 2.2) + i * 1.7);
    const s = 1.6 + hash01(i * 5 + 3) * 1.8;
    ctx.fillStyle = rgba('#cfeaff', alpha * (0.35 + 0.5 * tw));
    ctx.fillRect(x, y, s, s);
  }
}

/* ============================ S1 月升 MOONRISE（0–16 s） ============================ */
function drawMoonrise(ctx, t, e, beat) {
  // 夜空 → 海平线（y=720）→ 海面：一条竖向渐变一次铺满（省一次整屏绘制）
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#03060e');
  g.addColorStop(0.60, '#07182e');
  g.addColorStop(0.665, '#061a31');
  g.addColorStop(0.668, '#05172b');
  g.addColorStop(1, '#020a14');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawStars(ctx, t, 150, 640, 1);

  // 月亮：480 → 300 缓慢升起
  const u = easeOutCubic(clamp(t / 16, 0, 1));
  const cx = 960, cy = 470 - 170 * u, r = 190;

  // 光晕（半径 2r，渐变在方框四角之外已归零 → 无方边）
  g = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 2);
  g.addColorStop(0, rgba('#9fe8ff', 0.26 + 0.10 * beat.pulse));
  g.addColorStop(0.5, rgba('#3f8cff', 0.10));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4);

  // 月盘
  g = ctx.createRadialGradient(cx - r * 0.30, cy - r * 0.32, r * 0.08, cx, cy, r);
  g.addColorStop(0, '#f6fdff');
  g.addColorStop(0.55, '#b9ecff');
  g.addColorStop(0.88, '#5fc4ea');
  g.addColorStop(1, '#2f86b8');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();

  // 海平线
  ctx.fillStyle = rgba('#9fe0ff', 0.35); ctx.fillRect(0, 718, W, 3);

  // 月光倒影柱（随 bass 呼吸）
  const bw = 150 + 46 * Math.sin(t * 1.7);
  for (let i = 0; i < 16; i++) {
    const yy = 728 + i * 21;
    const w = bw * (1 - i / 26) * (0.7 + 0.3 * Math.sin(t * 2.1 + i * 0.8));
    ctx.fillStyle = rgba('#a9e6ff', (1 - i / 16) * (0.10 + 0.22 * e.bass) * (0.7 + 0.3 * beat.pulse));
    ctx.fillRect(cx - w / 2, yy, w, 9);
  }

  // 五条缓波线（合并为一次 stroke）
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const yb = 800 + i * 54;
    for (let k = 0; k <= 48; k++) {
      const x = k * 40;
      const y = yb + 9 * Math.sin(x * 0.0072 + t * (0.85 + i * 0.17) + i * 1.3);
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  }
  ctx.strokeStyle = rgba(PALETTE.cyan, 0.16);
  ctx.lineWidth = 2;
  ctx.stroke();

  // 片名：2.6s 淡入 → 13.6s 淡出
  const aTitle = smoothstep(2.6, 4.4, t) * (1 - smoothstep(13.4, 15.6, t));
  if (aTitle > 0.003) {
    ctx.save();
    ctx.globalAlpha = aTitle;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f2fbff';
    ctx.font = '700 120px ' + FONT;
    ctx.fillText('潮汐', 960, 642);
    ctx.fillStyle = rgba('#bfe8ff', 0.92);
    ctx.font = '500 34px ' + FONT;
    ctx.fillText('T I D A L   ·   代码生成音乐可视化短片', 960, 700);
    ctx.restore();
  }
}

/* ============================ S2 潮线 TIDELINE（16–40 s） ============================ */
function tidelineY(j, x, t, bass, mid) {
  const amp = (14 + 30 * bass) * (0.45 + 0.55 * hash01(j * 7 + 1));
  const amp2 = (4 + 10 * mid) * hash01(j * 3 + 5);
  return amp * Math.sin(x * 0.0052 + t * (0.7 + (j % 5) * 0.22) + j * 1.9) + amp2 * Math.sin(x * 0.013 - t * 0.8 + j * 0.7);
}
function drawTideline(ctx, t, e, beat) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#040c1a'); bg.addColorStop(1, '#03131f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // 远处的月（小）
  let g = ctx.createRadialGradient(1680, 205, 8, 1680, 205, 110);
  g.addColorStop(0, 'rgba(240,252,255,0.95)'); g.addColorStop(0.42, 'rgba(140,220,245,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(1680, 205, 110, 0, TAU); ctx.fill();

  // 22 条潮线（左右贯穿的流动正弦线；按青/蓝两族各合并为一次 stroke）
  for (let grp = 0; grp < 2; grp++) {
    ctx.beginPath();
    for (let j = grp; j < 22; j += 2) {
      const base = 330 + j * 30;
      for (let k = 0; k <= 48; k++) {
        const x = k * 40;
        const y = base + tidelineY(j, x, t, e.bass, e.mid);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = grp === 0
      ? rgba(PALETTE.cyan, 0.22 + 0.20 * e.bass)
      : rgba(PALETTE.blue, 0.10 + 0.20 * e.bass);
    ctx.lineWidth = grp === 0 ? 2.1 : 1.5;
    ctx.stroke();
  }

  // 浪花粒子（贴着潮线随流移动）
  for (let i = 0; i < 180; i++) {
    const j = i % 22;
    const base = 330 + j * 30;
    const vx = 40 + 60 * hash01(i * 5 + 2);
    const px = (hash01(i * 3 + 1) * W + t * vx) % W;
    const py = base + tidelineY(j, px, t, e.bass, e.mid) + (hash01(i * 11 + 3) - 0.5) * 46;
    const s = 1.6 + 2.4 * hash01(i * 13 + 7);
    ctx.fillStyle = rgba('#c9f2ff', 0.22 + 0.5 * hash01(i * 17 + 3));
    ctx.fillRect(px, py, s, s);
  }

  // 中段标题水印
  const a = smoothstep(17, 19.5, t) * (1 - smoothstep(24, 27, t));
  if (a > 0.003) {
    ctx.save();
    ctx.globalAlpha = a * 0.9; ctx.textAlign = 'center';
    ctx.fillStyle = rgba('#9fe8ff', 0.55); ctx.font = '500 30px ' + FONT;
    ctx.fillText('潮 线 · T I D E L I N E', 960, 270);
    ctx.restore();
  }
}

/* ============================ S3 频谱山脉 SPECTRUM RANGE（40–64 s） ============================ */
export function fallbackSpectrum(e) {
  const a = new Float32Array(64);
  for (let j = 0; j < 64; j++) {
    a[j] = clamp(0.25 + 0.65 * e.mid * (0.5 + 0.5 * Math.sin(j * 0.63 + e.rms * 4)) * (1 - j / 110), 0, 1);
  }
  return a;
}

function drawRange(ctx, t, e, beat, spec) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#05070f'); bg.addColorStop(1, '#08182b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const N = 64, X0 = 120, X1 = 1800, pitch = (X1 - X0) / N, baseY = 806;
  const sp = spec || fallbackSpectrum(e);

  const hs = new Array(N);
  for (let j = 0; j < N; j++) {
    hs[j] = 18 + Math.pow(clamp(sp[j], 0, 1), 1.25) * 470 * (0.85 + 0.15 * e.bass);
  }

  // 山的剪影（柱顶包络下的填充）
  ctx.beginPath();
  ctx.moveTo(X0, baseY);
  for (let j = 0; j < N; j++) ctx.lineTo(X0 + j * pitch + pitch / 2, baseY - hs[j]);
  ctx.lineTo(X1, baseY); ctx.closePath();
  ctx.fillStyle = 'rgba(16,74,104,0.55)';
  ctx.fill();

  // 频谱柱（64 根，自下而上 青 → 琥珀）：合并为一个路径、一次渐变填充（少 63 次 draw call）
  const grad = ctx.createLinearGradient(0, baseY - 480, 0, baseY);
  grad.addColorStop(0, '#ffb454'); grad.addColorStop(0.42, '#35e0d0'); grad.addColorStop(1, '#1b5d78');
  ctx.beginPath();
  for (let j = 0; j < N; j++) ctx.rect(X0 + j * pitch + 3.5, baseY - hs[j], pitch - 7, hs[j]);
  ctx.fillStyle = grad;
  ctx.fill();

  // 柱顶描边
  ctx.beginPath();
  for (let j = 0; j < N; j++) {
    const x = X0 + j * pitch + pitch / 2, y = baseY - hs[j];
    if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,224,160,0.9)'; ctx.lineWidth = 3; ctx.stroke();

  // 倒影（合并路径、一次填充）
  ctx.beginPath();
  for (let j = 0; j < N; j++) ctx.rect(X0 + j * pitch + 3.5, baseY + 2, pitch - 7, hs[j] * 0.30);
  ctx.fillStyle = 'rgba(53,224,208,0.10)';
  ctx.fill();

  // 峰值亮点（一次路径）
  ctx.fillStyle = '#ffd88a';
  ctx.beginPath();
  for (let j = 0; j < N; j++) {
    if (sp[j] > 0.72) { const x = X0 + j * pitch + pitch / 2; ctx.moveTo(x + 5, baseY - hs[j] - 12); ctx.arc(x, baseY - hs[j] - 12, 5, 0, TAU); }
  }
  ctx.fill();

  // 基线
  ctx.fillStyle = 'rgba(140,220,240,0.5)'; ctx.fillRect(X0, baseY, X1 - X0, 2);
}

/* ============================ S4 爆发 BLOOM（64–80 s） ============================ */
function drawBloom(ctx, t, e, beat) {
  ctx.fillStyle = '#07030b'; ctx.fillRect(0, 0, W, H);
  const cx = 960, cy = 540;

  // 暖色泛光：渐变半径 450 正好落在 900×900 方框边中点 → 方框边界处 alpha 已归零，无硬边
  let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 450);
  g.addColorStop(0, rgba('#ff6a4d', 0.10 + 0.20 * e.bass + 0.10 * beat.pulse));
  g.addColorStop(0.55, rgba('#7a2a4a', 0.10));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - 450, cy - 450, 900, 900);

  // 3 圈冲击波（每拍一波）
  for (let k = 0; k < 3; k++) {
    const rr = ((t * 2 + k / 3) % 1 + 1) % 1;
    const rad = 40 + rr * 700;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU);
    ctx.strokeStyle = rgba(PALETTE.coral, Math.pow(1 - rr, 2) * 0.55);
    ctx.lineWidth = 1.5 + 6 * (1 - rr);
    ctx.stroke();
  }

  // 20 道旋转光芒（合并一次 stroke）
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * TAU + t * 0.18;
    const r0 = 130, r1 = 330 + 170 * e.bass + 60 * Math.sin(t * 4.2 + i);
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
  }
  ctx.strokeStyle = rgba('#ffb454', 0.13 + 0.10 * beat.pulse);
  ctx.lineWidth = 2.5; ctx.stroke();

  // 280 颗爆发粒子
  const PAL = [PALETTE.coral, PALETTE.amber, '#ffe3b0'];
  for (let i = 0; i < 280; i++) {
    const ang = i * 2.39996 + 0.25 * Math.sin(t * 0.6 + i * 0.7);
    const sp = 0.55 + 0.45 * hash01(i * 3 + 1);
    const prog = ((t - 64) * sp * 0.9 + hash01(i * 7 + 2)) % 1;
    const r = 50 + prog * 640;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r * 0.68;
    const s = 1.5 + (1 - prog) * 6.5;
    ctx.fillStyle = rgba(PAL[i % 3], 0.35 + 0.6 * (1 - prog));
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }

  // 核心
  g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 96 + 26 * beat.pulse);
  g.addColorStop(0, 'rgba(255,246,225,1)'); g.addColorStop(0.45, 'rgba(255,150,90,0.85)'); g.addColorStop(1, 'rgba(255,93,115,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 100 + 26 * beat.pulse, 0, TAU); ctx.fill();
}

/* ============================ S5 退潮 EBB（80–96 s） ============================ */
function drawEbb(ctx, t, e, beat) {
  // 夜空 → 海平线（y=758）→ 海面：一条竖向渐变一次铺满
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#03060e');
  g.addColorStop(0.695, '#05101d');
  g.addColorStop(0.703, '#051526');
  g.addColorStop(1, '#02080f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawStars(ctx, t, 120, 620, 0.8);

  // 低垂的月
  g = ctx.createRadialGradient(320, 590, 10, 320, 590, 150);
  g.addColorStop(0, 'rgba(235,250,255,0.92)'); g.addColorStop(0.40, 'rgba(130,205,235,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(320, 590, 150, 0, TAU); ctx.fill();

  // 海平线
  ctx.fillStyle = rgba('#9fe0ff', 0.22); ctx.fillRect(0, 758, W, 2);

  // 4 条退潮波线（合并一次 stroke）
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const yb = 830 + i * 56;
    for (let k = 0; k <= 48; k++) {
      const x = k * 40;
      const y = yb + 7 * Math.sin(x * 0.006 + t * (0.55 + i * 0.1) + i * 1.1);
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  }
  ctx.strokeStyle = rgba(PALETTE.cyan, 0.13);
  ctx.lineWidth = 2; ctx.stroke();

  // 片尾字幕（86 s 起淡入）
  const a = smoothstep(86, 88.5, t);
  if (a > 0.003) {
    ctx.save();
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.fillStyle = '#f2fbff'; ctx.font = '700 84px ' + FONT;
    ctx.fillText('潮汐 TIDAL', 960, 470);
    ctx.fillStyle = rgba('#bfe8ff', 0.92); ctx.font = '500 32px ' + FONT;
    ctx.fillText('代码生成音乐可视化短片', 960, 540);
    ctx.fillStyle = rgba('#9fc6df', 0.9); ctx.font = '400 28px ' + FONT_MONO;
    ctx.fillText('120 BPM · 96.0 s · 2880 帧 · 1920×1080 · 30 FPS', 960, 596);
    ctx.fillStyle = rgba('#7f9bbd', 0.9); ctx.font = '400 24px ' + FONT;
    ctx.fillText('《潮汐频谱 TIDAL SPECTRUM》 · MIT + CC0 · 2026', 960, 654);
    ctx.restore();
  }

  // 94 → 96 s 渐黑
  if (t > 94) {
    ctx.fillStyle = 'rgba(0,0,0,' + clamp((t - 94) / 2, 0, 1).toFixed(4) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

/* ============================ HUD（所有段共用） ============================ */
function drawHud(ctx, t, sec, beat) {
  const LX = LAYOUT.marginX, RX = LAYOUT.progressX1, PY = LAYOUT.progressY;

  // 左上：作品名
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = rgba('#eaf6ff', 0.62); ctx.font = '600 24px ' + FONT;
  ctx.fillText('潮汐频谱 · TIDAL SPECTRUM', LX, 72);

  // 右上：段号 + 段名 + BPM
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba('#eaf6ff', 0.9); ctx.font = '700 26px ' + FONT;
  const idx = String(sec.index).padStart(2, '0');
  ctx.fillText(idx + ' ' + sec.name + ' ' + sec.nameEn, RX, 70);
  ctx.fillStyle = rgba('#9fc6df', 0.7); ctx.font = '400 20px ' + FONT_MONO;
  ctx.fillText('120 BPM · 4/4 · A MINOR · ' + META.fps + ' FPS', RX, 102);

  // 底部进度条（含 5 段刻度）
  const prog = clamp(t / META.durationSec, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(LX, PY, RX - LX, 3);
  ctx.fillStyle = '#35e0d0'; ctx.fillRect(LX, PY, (RX - LX) * prog, 3);
  const blocks = [0, 16, 40, 64, 80];
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  for (const s of blocks) ctx.fillRect(LX + (RX - LX) * (s / META.durationSec), PY - 9, 2, 20);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(LX + (RX - LX) * prog, PY + 1.5, 7, 0, TAU); ctx.fill();

  // 底部时间码 / 帧号
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba('#dcefff', 0.88); ctx.font = '500 24px ' + FONT_MONO;
  ctx.fillText(formatTime(t) + ' / ' + formatTime(META.durationSec), LX, 1056);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba('#9fc6df', 0.8); ctx.font = '400 22px ' + FONT_MONO;
  ctx.fillText('FRAME ' + String(frameAt(t)).padStart(4, '0') + ' / ' + META.frames, RX, 1056);
}

/* ============================ 主入口 ============================ */
export function renderFrame(ctx, t, F, opts = {}) {
  const tc = clamp(t, 0, META.durationSec);
  const sec = sectionAt(tc);
  const beat = beatInfoAt(tc, F);
  const e = energyAt(tc, F);
  switch (sec.id) {
    case 'moonrise': drawMoonrise(ctx, tc, e, beat); break;
    case 'tideline': drawTideline(ctx, tc, e, beat); break;
    case 'range':    drawRange(ctx, tc, e, beat, opts.spectrum || null); break;
    case 'bloom':    drawBloom(ctx, tc, e, beat); break;
    case 'ebb':      drawEbb(ctx, tc, e, beat); break;
  }
  // 开场 0→0.4 s 的淡入
  if (tc < 0.4) {
    ctx.fillStyle = 'rgba(0,0,0,' + clamp(1 - tc / 0.4, 0, 1).toFixed(4) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  drawHud(ctx, tc, sec, beat);
  return {
    t: tc, frame: frameAt(tc), section: sec.id, sectionIndex: sec.index,
    beat: beat.index, beatPhase: Math.round(beat.phase * 1000) / 1000, pulse: Math.round(beat.pulse * 1000) / 1000,
    bass: e.bass, mid: e.mid, treble: e.treble, rms: e.rms
  };
}