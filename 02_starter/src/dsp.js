/* dsp.js —— 【待实现】音频特征提取（纯函数、可移植到 Node）
 *
 * 实现契约（验收 Q01 会核对以下数值与 02_starter/data/track_features.json 一致）：
 *   - 输入：02_starter/audio/tidal.wav（44.1 kHz / 16-bit PCM / 立体声 / 96 s / 120 BPM）
 *   - FFT 窗长 2048（FFT_SIZE），Hann 窗，帧移 hop = sampleRate / fps = 1470
 *   - 输出对象 F 至少含：bpm(≈120.0004), beatSec, beatFrames(15), beatPhaseFrame(0),
 *       frames(2880), sampleRate(44100), durationSec(96), beats(192 个, 0..95.5, 间隔 0.5),
 *       onsets(196 个), rms[2880], flux[2880], bands:{ bass[2880], mid[2880], treble[2880] }
 *   - 频段划分 BAND_EDGES：bass 20–250 Hz，mid 250–2000 Hz，treble 2000–8000 Hz
 *   - 所有数组归一化到 [0,1]，保留 4 位小数（与 track_features.json 的值可直接比对）
 *
 * 参考：03_reference_solution/src/dsp.js（本题包只给出契约，不给实现）
 */

export const FFT_SIZE = 2048;
export const BAND_EDGES = { bass: [20, 250], mid: [250, 2000], treble: [2000, 8000] };

/** 解析 16-bit PCM WAV → { sampleRate, channels, frames, chL:Float32Array, chR:Float32Array } */
export function parseWav(arrayBuffer) {
  throw new Error('dsp.parseWav 未实现（见 02_starter/docs/data_dictionary.md）');
}

/** 迭代式 radix-2 FFT（原地） */
export function fft(re, im) {
  throw new Error('dsp.fft 未实现');
}

/** 对称 Hann 窗 */
export function hannWindow(n) {
  throw new Error('dsp.hannWindow 未实现');
}

/** 四舍五入到 4 位小数 */
export function r4(x) { return Math.round(x * 10000) / 10000; }

/** 整曲分析 → 特征对象 F（见文件头契约） */
export function analyzePcm(chL, chR, sampleRate, opts = {}) {
  throw new Error('dsp.analyzePcm 未实现');
}

/** 单帧 64 频段归一化幅度谱（0..1），供 S3 频谱山脉逐柱映射 */
export function frameSpectrum(mono, sampleRate, frame, fps = 30, nBands = 64, fftSize = FFT_SIZE) {
  throw new Error('dsp.frameSpectrum 未实现');
}