# 工程日志 DEVLOG · 《潮汐频谱 TIDAL SPECTRUM》

> 记录从需求到交付的关键决策、实测数据、踩坑与修复。所有数字均为 2026-12-28 在本机（Windows 11 · Edge 159 · Node v22.23.2 · 无 ffmpeg）实测。

---

## 1. 结构与需求冻结（v0.1 → v1.0）

- 先把「音乐可视化 · 代码生成视频 · 专家」拆成可判定项：视频规格（V01）、五段画面（V02–V08）、HUD（V09）、交互与导出（F01–F10）、定量指标（Q01–Q06）、交付物（P01–P04）＝ 29 条、权重 100、通过线 85、6 条星标。
- 8 处冲突在 `01_requirement/requirement.md` §6 裁决（C-01…C-08），其中对实现影响最大的 3 条：
  - **C-01**：帧网格固定 30 fps（2880 帧），但实时回放用连续 `audioCtx.currentTime` 推 `t`（不锁 30 帧步进）→ 60 Hz 屏上跑 60 fps，音画不漂。
  - **C-02**：低画质 `?q=low` 只换画布像素（960×540）+ `setTransform(0.5)`，渲染代码始终用 1920×1080 逻辑坐标。
  - **C-04**：无 ffmpeg 时 `export-video.mjs` 导出 PNG 序列后以退出码 3 结束并打印合成命令。
- 目录一次搭好：`01_requirement / 02_starter / 03_reference_solution / 04_rubric / 05_sources`。

## 2. 曲目合成 `02_starter/tools/make-track.mjs`

- 100% 程序合成：44.1 kHz / 16-bit / 立体声 / 48 小节 @ 120 BPM / A 小调 = 96.0 s（4,233,600 采样/声道，wav 16,934,444 字节）。
- 结构对齐五段（0–16 / 16–40 / 40–64 / 64–80 / 80–96）：铺底 + 稀疏钟声 → 八分琶音 + 浪噪 → 主旋律 + 底鼓加密 → 全编制高潮 → 伴奏抽离。
- 所有随机（噪声 LCG、琶音音高）固定种子 `mulberry32(20261228)` → 重复运行逐字节一致。
- 三个依赖点都从它来：拍点网格（0.5 s = 15 帧）、能量曲线（bass/mid/treble 随段落起伏）、起音（onsets 196 个）。

## 3. 浏览器内 DSP `03_reference_solution/src/dsp.js`

- `parseWav`（RIFF 块扫描，PCM16 小端 → Float32）→ `fft`（迭代 radix-2 原位）→ `hannWindow`（对称，`0.5−0.5cos(2πi/(N−1))`）。
- `analyzePcm`：hop = 1470（= 44100/30），窗 2048；帧级 rms / flux / 三频段（20–250 / 250–2000 / 2000–8000 Hz）；拍点由能量包络自相关 + 相位对齐得 `bpm=120.0004、beatSec 0.5、beatFrames 15、beatPhaseFrame 0、beats 192（0…95.5）`；起音 196 个；数组各自归一化后 `r4` 取 4 位小数。
- `frameSpectrum(mono, sr, frame, 30, 64)`：单帧 64 频段幅度谱 → 除以帧内最大值 → 0..1。
- 结果写 `02_starter/data/track_features.json`（102,156 B），页面运行时用同一份 `dsp.js` 重算并 `jsonCheck` 比对（Q01）。
- 调参插曲：最初拍点检测因 2048 窗的前瞻偏移让拍点晚约 2 帧（0.067 s）→ 相位对齐时补偿窗中心偏移，`beatPhaseFrame` 归 0，`beats[0]=0` 精确成立。

## 4. 参考成品

### 4.1 模块划分
`config.js`（唯一数值真相，与 `design/tokens.json` 对应）→ `dsp.js`（纯函数）→ `timeline.js`（帧/段/拍/能量/缓动）→ `render.js`（五段 + HUD，纯函数）→ `export.js` → `main.js`（加载、时钟、rAF、交互、`window.__TS__`）。

### 4.2 时钟与状态机（`main.js`）
- `loading → paused → playing → ended`，写到 `<html data-phase>`；`data-ready`/`data-section` 同步。
- `play()`：`await audioCtx.resume()` → `createBufferSource().start(ctx.currentTime + 0.03, t0)`，`audioClock = { ctxStart, tStart }`，`currentTime() = tStart + (ctx.currentTime − ctxStart)` → `clock='audio'`；AudioContext 不可用时退回 `performance.now()`（`clock='perf'`）。
- `pause()` 把 `t` 冻结在 `currentTime()`；播到 96 s → `finish()`：`t=96、frame=2879、phase=ended`，帧循环停止；`play()` 在 ended 时从 0 重来。
- `seek(t)` 播放中会重新 `startSource(t)`；`renderAt(t)` 先 `pause()` 再渲染（测试接口）。
- `--autoplay-policy=no-user-gesture-required --mute-audio` 下无头也会走 `audio` 时钟（无 audio 设备时才会 perf）。

### 4.3 画面实现要点
- S1：夜空+海面合成**一条**竖向渐变；月亮 `cy=470−170·easeOutCubic(t/16)`、r=190、光晕半径 2r（方框 4r×4r，边界透明）；片名/副标用 `globalAlpha` 做 `smoothstep(2.6,4.4)·(1−smoothstep(13.4,15.6))`。
- S2：22 条正弦线按青/蓝两族各合并一次 `stroke`（2 次）；180 粒子 `fillRect`；小月径向渐变 r=110。
- S3：`h[j]=18+spec[j]^1.25·470·(0.85+0.15·bass)`；64 根柱用 `ctx.rect()` 子路径 + 一次渐变 `fill`；柱顶折线一次 `stroke`；倒影一次 `fill`；峰值亮点（spec>0.72）画 r=5 圆点。
- S4：`pulse=exp(−phase·5)`；泛光径向渐变 r=450 画在 900×900 方框内（边界 alpha 归 0，无硬边）；3 冲击波、20 光芒（合并 stroke）、280 粒子、核心 `100+26·pulse`。
- S5：夜空海面一条渐变；低月 `(320,590)` r=150；4 条波线合并 stroke；字幕 `smoothstep(86,88.5)`；`t>94` 黑遮罩 `(t−94)/2`。
- HUD：品牌 (120,72)、段名 (1800,70)、规格行 (1800,102)、进度条 y=1010（120→1800，刻度 0/16/40/64/80，knob r=7）、时间码 (120,1056)、帧号 (1800,1056)。`t<0.4` 开场黑遮罩。

## 5. 单元测试（34 项）

`tests/{dsp,timeline,render}.test.mjs`，`node --test "tests/*.test.mjs"` → 34 pass / 0 fail。
踩过的 6 个小坑（均已修）：
1. `hannWindow` 中点因浮点略小于 1（改为断言 `w[32] > 0.999`，不再要求精确 1）。
2. 对称下标写成 `w[10] ↔ w[53]`（N=64 时对称是 `i ↔ 63−i`，即 10↔53，修正了索引表达）。
3. 合成 120 BPM 点击轨的拍点检测受 2048 窗前瞻偏移约 2 帧（容差放到 0.1 s，且生产代码已做相位补偿）。
4. render.test 的 mock ctx 初版没记录 `rect`/`lineTo` → S3 合并路径后统计不到柱，补了 `rect` 子路径与 `smallArea` 记录。
5. S3 柱面积断言改为在 rect 记录上算（不再依赖 fill 次数）。
6. `sectionProgressAt(95.99) = 0.999375`（不是 1，因为段末是 96）→ 断言按此修正。

## 6. 性能剖析（关键一轮）

首测 `benchmark(30)`：**提交中位 9.2 ms、P95 56 ms** → 不达标（预算 ≤ 8 ms）。逐段拆解（软件光栅）：

| 操作 | 耗时（ms/帧） |
|---|---|
| S1 整屏径向渐变 / 光晕大半径 | ~12.6 |
| S3 64 个渐变 `fillRect` | ~8.9 |
| S2 22 次 `polyline` stroke | ~5.7 |
| 整屏 `drawImage` 离屏贴图（试过，**弃用**） | ~33 |

优化措施：
1. S1/S5 的夜空+海面合成一条竖向渐变（1 次 `fillRect`）；光晕半径缩到 2r（方框 4r×4r）。
2. S2 22 条线按两族各合并 1 次 stroke；S1 5 条波线 1 次 stroke；S4 20 道光芒 1 次 stroke。
3. S3 64 根柱 `ctx.rect()` 子路径 + 单次渐变 `fill`；柱顶折线合并；倒影合并；峰值点合并。
4. S4 泛光改为纯色底 + 900×900 方框内的径向渐变（半径 = 方框半宽），并修掉了初版半径 600 产生的方框硬边。
5. 删除只服务 S1–S3 的 `backdrop()` 辅助（曾残留调用报 `backdrop is not defined`）。

优化后：`benchmark(30)` 提交中位 **0.4–0.5 ms**、P95 0.7–0.9 ms；含 `getImageData(0,0,1,1)` 强制光栅刷新的中位 6.3–7.6 ms、P95 16–21 ms；**实测播放 3 s：181 帧 ≈ 59.96 fps，audioLag 0，clock='audio'**。
`benchmark` 与 `playFps` 的返回结构在本轮定型（`benchmark` 多返回 `frameMedianMs/frameP95Ms/frameMaxMs`；`playFps` 从 20 s 起播、按 `stats.renders` 增量/墙钟算 fps）。`snapshot()` 增加 `energy:{rms,bass,mid,treble,flux}`；新增 `beatTimes()/onsetTimes()`。

## 7. 交互冒烟（无头 Edge + playwright-core）

- 就绪 ~1.0 s；`audioState 'running'`；浏览器内 `analyzePcm` 与 JSON 一致（120.0004 / 2880 / 192 / 196）。
- `pause` 冻结 dt=0；滑块 input 到 72 → t=72 / frame 2160 / bloom / `01:12.0 / 01:36.0`；键 `1` → moonrise；空格 → playing；`exportFrameDataUrl(72)` PNG 1.29M chars；`seek(95.2)+play` → 进入 `ended`（t=96、frame 2879）。
- favicon 404 用 `<link rel="icon" href="data:,">` 消除（console 仅剩一条无害的 info 提示）。
- 目视检查 5 张关键帧（`verify/screenshots/*`）确认五段观感。

## 8. verify.mjs 设计与标定

先写标定脚本（临时文件，交付前已删）测量各锚点的真实值，再定阈值：

| 项 | 标定测量 | 阈值 |
|---|---|---|
| V02 | 标题区 (780..1140, 515..660) t=1 亮 16648（被月亮占）、t=8 14052、t=15.5 已淡出 → 改区 (840..1080, 537..645) t=8 实测 12811、t=15.5 为 1 | t=8 ≥1500，t=15.5 <300 |
| V03 | 质心法失败（标题/裁切干扰）→ 改「列 x=960 自上而下」；thr 200 只能测到内圈（256/145），thr=100 命中月盘外缘 224/113（理论 223.9/112.7） | 224±6 / 113±6，上移 ≥80 |
| V04 | t=24 列 x=400 亮段 22 段（宽 1–5 px），t=24.5 有 17 段且起点不同 | ≥12 段、宽 ≤6、两时刻不同 |
| V05 | t=52 行 y=790 亮段 64 个、宽 19–20、首段 x=124、末段 1777 | 64、宽 15–23、间隔 4–9 |
| Q05 | 预测 `18+spec^1.25·470·(0.85+0.15·bass)`（bass 0.854）：Pearson 0.9996、argmax 14 一致、maxdiff 16.9 px | ≥0.95 / 同 argmax / ≤25 px |
| V06 | t=70 暖色 41299、核心均亮 231.68、均亮 9.66→8.48（70.25） | ≥20000 / ≥180 / 差 ≥0.3 |
| V07 | t=82 片尾区 0、t=90 13557、t=95.9 均亮 1.41 | t=90 ≥4000 / t=82 <300 / 95.9 <20 |
| V08 | 均亮 29.5 / 17.74 / 22.09 / 9.66 / 16.31；暖色 1024/742/10888/41299/1141（S3 也偏暖，故只要求 S4 最大） | 哈希互异、两两差 ≥0.5、S4 最暖 |
| V09 | t=8 时间码 1060 / 帧号 792 / 进度条 541 | ≥200 / ≥150 / ≥300 |
| Q06 | S4 16 拍 meanLum 9.57 vs 拍后 8.50，16/16 拍更高；全片 meanLum 与 rms 相关仅 0.023（不可用作定量项） | 16/16 且均值更高 |

**首跑 26/29（89 分）**，两个真问题：
1. **V03**：thr=200 命中不了月盘外缘（`#2f86b8` 亮度 ≈119）→ 改 thr=100 + 「连续 24 行 ≥100」（过滤孤立星点）→ 224/113 命中。
2. **F10**：同页两次 `pixelHashAt(8)` 一致，但**渲染过 t=52 再回 t=8** 或**新开页面**时哈希漂移（29873093 ↔ 8b39d40f），PNG 也逐像素差 ±1（约 119 万像素）。定位为 Chromium 画布 GPU/CPU 光栅路径对整屏渐变的舍入差 → `canvas.getContext('2d', { alpha:false, willReadFrequently:true })` 强制 CPU 光栅 → 同页/跨段/跨页面全部 `8b39d40f`，两页面导出的 PNG 逐字节相同（803,720 B）。

## 9. 设计素材生成 `tools/make-design-assets.mjs`

- 无头浏览器打开参考成品 → `__TS__.exportFrameDataUrl(t)` 取 t=8/24/52/70/90 → 写 `02_starter/design/reference/01_moonrise.png … 03_spectrum_range.png`，并在浏览器内用 `<canvas>` 拼 `04_bloom_ebb.png`（t=70 上 / t=90 下，1920×1080）与 `design_reference.png`（总览板：五段缩略图 + 调色板 + 字号 + 时间轴）。全程 6.4 s。

## 10. 文档与 rubric

- `01_requirement/requirement.md`：R-01..R-12 → FR 20 条 / NFR 14 条 → 冲突裁决 C-01..C-08 → 需求↔rubric 双向映射（29 条全覆盖）→ 术语表 → 变更记录。
- `02_starter/docs/design_spec.md`、`data_dictionary.md`、`design/tokens.json`、`design/storyboard_spec.md`、`RUNBOOK.md`、`README.md`。
- `04_rubric/rubric.md`（人读）+ `rubric.json`（机读，29 条、权重和 100、passLine 85、6 条 critical）+ `PLAYTEST_PLAYBOOK.md`。
- `05_sources/SOURCES_AND_LICENSE.md`（MIT + CC0 + AI 训练/改写授权 + 无第三方声明）、本 DEVLOG、`PLAYTEST_FEEDBACK.md`。

## 11. 最终验收（2026-12-28）

```
cd 03_reference_solution/verify && node verify.mjs
条目 29/29 通过；加权分 100/100；通过线 85 → PASS（退出码 0）
分组：V 9/9 项 32/32 分；F 10/10 项 35/35 分；Q 6/6 项 18/18 分；P 4/4 项 15/15 分
```

- 就绪 ~1.3 s；`benchmark(30)` 提交中位 0.4–0.5 ms；`playFps(2.5)` ≈ 60 fps；音画误差中位 0.0107 s；哈希 `8b39d40f / adce756e / 4b0dd6b1`。
- 单测 34 通过；`verify-report.json` 与 `verify/screenshots/`（6 张）已随包提交。
- 清理：临时标定脚本 `_scratch*`、`_dbg*`、`export/_smoke` 全部删除；`node_modules`、`export/` 入 `.gitignore`。