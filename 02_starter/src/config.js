/* config.js —— 《潮汐频谱 TIDAL SPECTRUM》全局常量（已给定，请勿改动数值）
 * 所有模块（dsp / timeline / render / main / export）都从这里取数，禁止散落魔数。
 * 与 02_starter/design/tokens.json 一一对应（tokens.json 是设计侧真相，本文件是代码侧真相）。
 */
export const META = {
  id: 'tidal-spectrum',
  title: '潮汐',
  titleEn: 'TIDAL',
  workTitle: '潮汐频谱 TIDAL SPECTRUM',
  version: '1.0.0',
  bpm: 120,
  fps: 30,
  width: 1920,
  height: 1080,
  durationSec: 96,
  frames: 2880,
  beatSec: 0.5,
  barSec: 2,
  bars: 48
};

/* 五个段落：0-16 月升 / 16-40 潮线 / 40-64 频谱山脉 / 64-80 爆发 / 80-96 退潮 */
export const SECTIONS = [
  { index: 1, id: 'moonrise', name: '月升', nameEn: 'MOONRISE', startSec: 0,  endSec: 16, startFrame: 0,   endFrame: 480,  bars: [1, 8] },
  { index: 2, id: 'tideline', name: '潮线', nameEn: 'TIDELINE', startSec: 16, endSec: 40, startFrame: 480, endFrame: 1200, bars: [9, 20] },
  { index: 3, id: 'range',    name: '频谱山脉', nameEn: 'SPECTRUM RANGE', startSec: 40, endSec: 64, startFrame: 1200, endFrame: 1920, bars: [21, 32] },
  { index: 4, id: 'bloom',    name: '爆发', nameEn: 'BLOOM', startSec: 64, endSec: 80, startFrame: 1920, endFrame: 2400, bars: [33, 40] },
  { index: 5, id: 'ebb',      name: '退潮', nameEn: 'EBB', startSec: 80, endSec: 96, startFrame: 2400, endFrame: 2880, bars: [41, 48] }
];

/* 调色板（与 02_starter/design/tokens.json 保持一致） */
export const PALETTE = {
  bg0: '#03060e', bg1: '#071226', ink: '#0a1c36',
  cyan: '#35e0d0', blue: '#3f8cff', amber: '#ffb454', coral: '#ff5d73', violet: '#7a5cff',
  white: '#eef7ff', dim: '#7f9bbd'
};

export const FONT = '"Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
export const FONT_MONO = '"Consolas", "Cascadia Mono", "Menlo", monospace';

export const LAYOUT = {
  marginX: 120,
  hudTopY: 72,
  progressY: 1010,
  progressX0: 120,
  progressX1: 1800
};