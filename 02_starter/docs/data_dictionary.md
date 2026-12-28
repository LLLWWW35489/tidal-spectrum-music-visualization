# 数据字典 DATA DICTIONARY · 《潮汐频谱 TIDAL SPECTRUM》

> 起始工程里跟数据有关的素材只有三件：`audio/tidal.wav`（曲目）、`data/track_features.json`（预计算特征）、`design/*`（设计素材）。
> 本文件说明它们的字段、单位、范围与生成方式。**所有「帧」下标 f ∈ [0, 2879]，对应时间 t = f / 30 s。**

---

## 1. `audio/tidal.wav`

| 项 | 值 |
|---|---|
| 文件大小 | 16,934,444 字节 = 44 字节 RIFF 头 + 4,233,600 帧 × 4 字节 |
| 容器 | RIFF WAVE，16-bit PCM，立体声（2 声道），44.1 kHz |
| 时长 | 96.0 s → 每声道 4,233,600 采样点 |
| 节拍 | 120 BPM，4/4 拍，A 小调；拍长 0.5 s = 15 帧；小节 2 s = 60 帧；共 48 小节 |
| 段落边界 | 0 s 月升 / 16 s 潮线 / 40 s 频谱山脉 / 64 s 爆发 / 80 s 退潮 / 96 s 结束 |
| 生成 | `02_starter/tools/make-track.mjs`（100% 程序合成，固定种子 `mulberry32(20261228)`，重复运行逐字节一致） |
| 授权 | 原创，CC0 1.0（见 `05_sources/SOURCES_AND_LICENSE.md`） |

WAV 解析（`dsp.parseWav`）：按 RIFF 块顺序找 `fmt `（audioFormat=1、numChannels=2、sampleRate=44100、bitsPerSample=16）与 `data`（长度 16,934,400），16-bit 小端有符号 → `Float32Array` 归一化到 [−1, 1)。
```js
const i16 = dv.getInt16(offset, true);
chL[i] = i16 / 32768; // 偶数字节到左声道，奇数字节到右声道（交错存储）
```

## 2. `data/track_features.json`

由 `03_reference_solution/tools/extract-features.mjs`（即 `src/dsp.js#analyzePcm`）从 `tidal.wav` 计算，是**浏览器内 DSP 的参考答案**：页面里必须自己用 `analyzePcm` 重算，并与之逐项一致（验收 Q01）。

| 键 | 类型 | 维度 | 说明 |
|---|---|---|---|
| `meta` | object | — | 见下表 |
| `sections` | array | 5 | 与 `src/config.js` 的 `SECTIONS` 相同（index/id/name/nameEn/startSec/endSec/startFrame/endFrame/bars） |
| `beats` | number[] | 192 | 拍点时刻（秒）：`0, 0.5, 1, …, 95.5`；首拍 0、末拍 95.5、间隔恒 0.5 |
| `onsets` | number[] | 196 | 起音时刻（秒）：16–32 s 每 1 s 一个（16…32），之后随乐段加密（如 32.5、57.2333…），尾部 79.5, 79.7333, 80, 82, 84, 86 |
| `rms` | number[] | 2880 | 每帧能量（均方根，按全曲最大值归一化到 [0,1]，4 位小数；最小 0.0001，最大 1） |
| `flux` | number[] | 2880 | 每帧谱通量（相邻帧幅度谱正差之和，归一化到 [0,1]） |
| `bands.bass` | number[] | 2880 | 20–250 Hz 能量占比（归一化 [0,1]） |
| `bands.mid` | number[] | 2880 | 250–2000 Hz 能量占比（归一化 [0,1]） |
| `bands.treble` | number[] | 2880 | 2000–8000 Hz 能量占比（归一化 [0,1]） |

`meta` 字段：

| 字段 | 示例 / 实际值 | 说明 |
|---|---|---|
| `work` | `潮汐频谱 TIDAL SPECTRUM` | 作品名 |
| `track` | `潮汐 TIDAL` | 曲名 |
| `bpm` | `120.0004` | 由拍点间隔与自相关估计得到（≈120） |
| `fps` | `30` | 帧率 |
| `sampleRate` | `44100` | 采样率 |
| `channels` / `bits` | `2` / `16` | WAV 格式 |
| `durationSec` | `96` | 时长 |
| `frames` | `2880` | 总帧数 |
| `beatSec` | `0.5` | 拍长（秒） |
| `beatFrames` | `15` | 拍长（帧）= 0.5 × 30 |
| `beatPhaseFrame` | `0` | 首拍所在帧（0 表示拍点与帧网格对齐） |
| `beatCount` | `192` | 拍点总数 |
| `onsetCount` | `196` | 起音总数 |
| `analyzedFrom` | `02_starter/audio/tidal.wav` | 来源文件 |
| `analyzer` | `03_reference_solution/src/dsp.js#analyzePcm (fftSize=2048, hop=1470)` | 生成器说明 |

### 2.1 帧 ↔ 采样 对应关系（`frameSpectrum` 与 `analyzePcm` 共用）
- `hop = round(sampleRate / fps) = 1470` 采样/帧（= 1/30 s）
- 帧 f 的窗口起点 = `f * 1470`；窗长 `FFT_SIZE = 2048`；Hann 窗 `w[i] = 0.5 − 0.5·cos(2πi/(N−1))`
- 单帧 64 频段幅度谱 `frameSpectrum(mono, 44100, frame, 30, 64)`：`mono[i] = (chL[i]+chR[i])/2`，FFT 幅度按 64 个对数/线性频带聚合后除以帧内最大值 → 返回 `Float32Array(64)` ∈ [0,1]^64
- 验收 Q05 的柱高预测式（用 `spectrumAt(frame)` 与 `snapshot().energy.bass`）：`h[j] = 18 + spec[j]^1.25 · 470 · (0.85 + 0.15·bass)`

### 2.2 归一化与取整约定
- 所有特征数组写 JSON 前 `Math.round(x * 10000) / 10000`
- 每个数组整体除以该数组最大值 → 最大值为 1（`bass/mid/treble/rms/flux` 各自独立归一化）
- 浏览器内 `analyzePcm` 的结果应与 JSON 完全一致到 4 位小数（`stats().jsonCheck` 会比对 bpm/beats/frames）

## 3. `design/` 设计素材

| 文件 | 说明 |
|---|---|
| `design/tokens.json` | 设计 token：色板、渐变停靠点、字号阶梯、布局坐标、动效关键帧、五段元数据、S3 映射式 |
| `design/storyboard_spec.md` | 分镜脚本：5 段 × 逐镜（时间/画面/动画/音乐动机/验收锚点） |
| `design/design_reference.png` | 设计总览板（1920×1080）：五段关键帧拼版 + 色板条 + 字号标注 |
| `design/reference/01_moonrise.png` | S1 参考帧 t=8 s（1920×1080） |
| `design/reference/02_tideline.png` | S2 参考帧 t=24 s（1920×1080） |
| `design/reference/03_spectrum_range.png` | S3 参考帧 t=52 s（1920×1080） |
| `design/reference/04_bloom_ebb.png` | S4 t=70 s 与 S5 t=90 s 上下拼版（1920×1080） |

> 参考帧由 `03_reference_solution` 的成品在对应时刻导出，仅作「设计目标」对照；像素级细节允许合理再创作，
> 但 `04_rubric/rubric.md` 中 V 组列出的定量锚点（亮度/亮段/柱数等）必须命中。详见 `docs/design_spec.md`。

## 4. 术语表

| 术语 | 含义 |
|---|---|
| 帧 f / frame | 输出视频的帧序号 0..2879，t = f/30 s；`frameAt(t)=clamp(floor(t*30+1e-9),0,2879)` |
| 拍 phase / pulse | `phase=(t−上一拍)/0.5 ∈ [0,1)`；`pulse=exp(−phase·5)` 为该拍的衰减脉冲（拍点处 = 1） |
| energy | `{ rms, bass, mid, treble, flux }` 五个 [0,1] 标量，取 `frameAt(t)` 帧 |
| 高画质 / 低画质 | 画布 1920×1080 / 960×540（`ctx.setTransform(0.5)` 缩放，渲染坐标不变） |
| 段（section） | 五个固定区间：moonrise / tideline / range / bloom / ebb，`data-section` 与 `snapshot().section` 取值 |