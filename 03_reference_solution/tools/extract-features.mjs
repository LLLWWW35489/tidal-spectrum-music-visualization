#!/usr/bin/env node
/* extract-features.mjs —— 从 02_starter/audio/tidal.wav 计算 <02_starter/data/track_features.json>
 * 用法：node tools/extract-features.mjs [wav 路径] [输出 json 路径]
 * 与参考成品运行时使用同一份 src/dsp.js（同输入 → 同输出）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWav, analyzePcm, r4 } from '../src/dsp.js';
import { META, SECTIONS } from '../src/config.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const WAV = process.argv[2] || path.join(ROOT, '02_starter', 'audio', 'tidal.wav');
const OUT = process.argv[3] || path.join(ROOT, '02_starter', 'data', 'track_features.json');

const raw = fs.readFileSync(WAV);
const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
const wav = parseWav(ab);
const f = analyzePcm(wav.chL, wav.chR, wav.sampleRate, { fps: META.fps });

const out = {
  meta: {
    work: META.workTitle,
    track: '潮汐 TIDAL',
    bpm: r4(f.bpm),
    fps: f.fps,
    sampleRate: f.sampleRate,
    channels: wav.channels,
    bits: wav.bits,
    durationSec: f.durationSec,
    frames: f.frames,
    beatSec: f.beatSec,
    beatFrames: f.beatFrames,
    beatPhaseFrame: f.beatPhaseFrame,
    beatCount: f.beats.length,
    onsetCount: f.onsets.length,
    analyzedFrom: '02_starter/audio/tidal.wav',
    analyzer: '03_reference_solution/src/dsp.js#analyzePcm (fftSize=2048, hop=1470)'
  },
  sections: SECTIONS,
  beats: f.beats,
  onsets: f.onsets,
  rms: f.rms,
  flux: f.flux,
  bands: f.bands
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('WROTE', OUT, fs.statSync(OUT).size, 'bytes');
console.log(JSON.stringify({ ...out.meta, firstBeats: f.beats.slice(0, 4), lastBeats: f.beats.slice(-2), firstOnsets: f.onsets.slice(0, 5) }));