# 设计规格 DESIGN SPEC · 《潮汐频谱 TIDAL SPECTRUM》

> 本文档与 `design/tokens.json`、`design/storyboard_spec.md`、`design/design_reference.png`、`design/reference/*.png` 配套，
> 是「起始工程 → 参考成品」的唯一视觉 / 交互规格。数值与 `03_reference_solution/src/*.js` 完全一致，与 `04_rubric/rubric.md` 逐条对应。
> 所有坐标均为 **1920×1080 逻辑坐标**（原点在左上角）。

---

## 1. 作品一句话

用 Canvas 2D 把一首 96 秒、120 BPM 的原创电子曲《潮汐 TIDAL》做成一支 5 段式的代码生成音乐可视化短片：
**月升 → 潮线 → 频谱山脉 → 爆发 → 退潮**，全程无第三方运行时依赖，帧画面是 `(t, 特征 F, 频谱)` 的纯函数。

## 2. 全局硬约束（验收 V01 / F01 / F10 / Q04）

| 项 | 规格 |
|---|---|
| 画布 | `<canvas id="stage">` 1920×1080，`fps = 30`，`duration = 96 s`，`frames = 2880` |
| 渲染 | Canvas 2D；**不使用** WebGL / 外部库 / 远程资源（所有请求必须同源） |
| 确定性 | `renderFrame(ctx, t, F, opts)` 为纯函数；禁止 `Math.random` / `Date.now` / 全局可变状态；同 `t` 同像素 |
| 画质档 | `?q=low` 或 `#quality` 选 low：画布 `960×540`，用 `ctx.setTransform(0.5,0,0,0.5,0,0)` 缩放绘制（渲染代码不感知） |
| 性能预算 | 1920×1080 下 `renderFrame` 提交中位 ≤ 8 ms（Q04）；实测播放 ≥ 24 fps（30 fps 标称为目标，实测 60 fps 显示器上 60） |
| 画布上下文 | `canvas.getContext('2d', { alpha:false, willReadFrequently:true })` —— 软件光栅保证跨页面逐像素确定（F10） |

## 3. 调色板 / 字体（见 `design/tokens.json`）

- 核心色：`bg0 #03060e` · `bg1 #071226` · `ink #0a1c36` · `cyan #35e0d0` · `blue #3f8cff` · `amber #ffb454` · `coral #ff5d73` · `violet #7a5cff` · `white #eef7ff` · `dim #7f9bbd`
- 字体：正文 `"Segoe UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif`；等宽 `"Consolas","Cascadia Mono","Menlo",monospace`
- 字号阶梯：片名 120/700 · 副标 34/500 · 水印 30/500 · HUD 品牌 24/600 · 段名 26/700 · 规格行 20/400(m) · 时间码 24/500(m) · 帧号 22/400(m) · 片尾 84/700 · 片尾副标 32/500 · 片尾规格 28/400(m) · 片尾版权 24/400

## 4. 五段画面规格

### S1 月升 MOONRISE（0 – 16 s，帧 0–480）
- **背景**：一条竖向线性渐变一次铺满整屏（0,0 → 0,1080）：`#03060e @0` → `#07182e @0.60` → `#061a31 @0.665` → `#05172b @0.668` → `#020a14 @1`；叠加 150 颗闪烁星点（`y < 640`）
- **月亮**：圆心 `(960, cy)`，`cy = 470 − 170·easeOutCubic(t/16)`（即 470 → 300），半径 `r = 190`
  - 光晕：径向渐变（内 `r*0.5` → 外 `r*2`，`#9fe8ff` α≈0.26+0.10·pulse → `#3f8cff` α0.10 → 透明），画在 `(cx−2r, cy−2r, 4r, 4r)` 方框内
  - 月盘：径向渐变（中心 `(cx−0.30r, cy−0.32r)` 内 `0.08r` → 外 `(cx,cy)` 半径 `r`）：`#f6fdff @0` → `#b9ecff @0.55` → `#5fc4ea @0.88` → `#2f86b8 @1`
  - 验收锚点（V03）：`t=2 s` 月盘实体上缘（列 x=960 自上而下首个连续 24 行亮度 ≥ 100 的 y）≈ **224**（理论 223.9）；`t=12 s` ≈ **113**（理论 112.7）；上移 ≥ 80 px
- **海平线**：`y = 718`，`#9fe0ff` α0.35，高 3 px；**月光倒影柱**：16 条横条，自 `y=728` 起每 21 px 一条，宽 `150+46·sin(1.7t)` 随深度收窄，α 随 `bass` 与 `pulse` 呼吸
- **五条缓波线**：基线 `800, 854, 908, 962, 1016`，振幅 9 px、波长 `2π/0.0072`，`#35e0d0` α0.16，线宽 2
- **片名**：`「潮汐」` 120px/700，居中 `(960, 642)` 基线；副标 `「T I D A L   ·   代码生成音乐可视化短片」` 34px/500 居中 `(960, 700)`（`rgba(191,232,255,0.92)`）
  - `alpha = smoothstep(2.6, 4.4, t) · (1 − smoothstep(13.4, 15.6, t))`（V02：t=8 标题区亮像素 ≥1500；t=15.5 <300）

### S2 潮线 TIDELINE（16 – 40 s，帧 480–1200）
- **背景**：竖向渐变 `#040c1a → #03131f`
- **右上小月**：`(1680, 205)` 半径 110 径向渐变（`rgba(240,252,255,0.95) @0` → `rgba(140,220,245,0.55) @0.42` → 透明）
- **22 条潮线**：`j = 0..21`，基线 `base = 330 + 30j`，`x ∈ [0,1920]` 每 40 px 取点：
  `y = base + A1·sin(0.0052x + t·(0.7 + 0.22·(j mod 5)) + 1.9j) + A2·sin(0.013x − 0.8t + 0.7j)`
  其中 `A1 = (14 + 30·bass)·(0.45 + 0.55·hash01(7j+1))`，`A2 = (4 + 10·mid)·hash01(3j+5)`；
  偶数 j 用青色 `#35e0d0` α`0.22+0.20·bass` 线宽 2.1；奇数 j 用蓝色 `#3f8cff` α`0.10+0.20·bass` 线宽 1.5（两族各合并为一次 stroke）
- **浪花粒子**：180 颗小方点沿潮线随流漂移；**水印**：`「潮 线 · T I D E L I N E」` 30px/500 居中 `(960, 270)`，`alpha = smoothstep(17,19.5,t)·(1−smoothstep(24,27,t))·0.9`
- 验收锚点（V04）：`t=24 s` 列 `x=400` 自上而下数亮度 ≥30 的细亮段 ≥ 12 条（实测 22 条、宽 1–5 px）；`t=24.5 s` 亮段位置必须变化（流动）

### S3 频谱山脉 SPECTRUM RANGE（40 – 64 s，帧 1200–1920）
- **背景**：竖向渐变 `#05070f → #08182b`
- **64 根频谱柱**：`N=64`，`X0=120`，`X1=1800`，`pitch=(1800−120)/64=26.25`，`baseY=806`
  - 柱高（**Q05 核心映射**）：`h[j] = 18 + spec[j]^1.25 · 470 · (0.85 + 0.15·bass)`，`spec = frameSpectrum(mono, 44100, frame, 30, 64)` ∈ [0,1]^64
  - 柱体：`rect(X0 + j·pitch + 3.5, baseY − h[j], pitch − 7, h[j])`（宽 19.25），64 根合并为一条路径、单次竖向渐变填充：`#ffb454 @0`（`y=baseY−480`）→ `#35e0d0 @0.42` → `#1b5d78 @1`（`y=baseY`）
  - 山体剪影：柱顶包络下的多边形填充 `rgba(16,74,104,0.55)`；柱顶描边折线：`rgba(255,224,160,0.9)` 线宽 3
  - 倒影：`rect(..., baseY+2, pitch−7, h[j]·0.30)` 填充 `rgba(53,224,208,0.10)`；峰顶亮点：`spec[j] > 0.72` 时在 `(xc, baseY−h[j]−12)` 画 r=5 圆点 `#ffd88a`；基线 `y=806` 高 2 px `rgba(140,220,240,0.5)`
  - 验收锚点（V05）：`t=52 s` 行 `y=790` 亮段（亮度 ≥60）恰 **64** 段，宽 15–23 px，间隔 4–9 px（实测宽 19–20、间隔 6–7、起点 x=124）

### S4 爆发 BLOOM（64 – 80 s，帧 1920–2400）
- **背景**：纯色 `#07030b`
- **暖色泛光**：径向渐变 `(960,540)` 半径 0→450，画在 `(510,90,900,900)` 方框内（方框边界 α 已归零，无硬边）
- **3 圈冲击波**：`rr = (2t + k/3) mod 1`，半径 `40 + 700·rr`，色 `#ff5d73` α `(1−rr)²·0.55`，线宽 `1.5 + 6(1−rr)`
- **20 道旋转光芒**：角度 `i/20·2π + 0.18t`，`r0=130` → `r1 = 330 + 170·bass + 60·sin(4.2t + i)`，`#ffb454` α `0.13+0.10·pulse`，线宽 2.5
- **280 颗爆发粒子**：极坐标 `ang = 2.39996i + 0.25·sin(0.6t + 0.7i)`，`prog = ((t−64)·sp·0.9 + hash01(7i+2)) mod 1`，`r = 50 + 640·prog`（y 方向压扁 0.68），色循环 `[coral, amber, #ffe3b0]`，α `0.35+0.6(1−prog)`
- **核心**：径向渐变（r 0 → `96+26·pulse`）：`rgba(255,246,225,1) @0` → `rgba(255,150,90,0.85) @0.45` → `rgba(255,93,115,0) @1`，圆半径 `100+26·pulse`
- `pulse = exp(−phase·5)`，`phase = (t − 上一个拍点)/0.5`（每 0.5 s 一次拍，S4 共 16 拍）
- 验收锚点（V06）：`t=70 s` 暖色像素（R≥100 且 R−B≥40）≥ 20000（实测 41299）；核心区 20×20 平均亮度 ≥ 180（实测 231.7）；`t=70.25 s` 帧须与 `t=70` 不同（Q06：16 个拍点的平均亮度 16/16 高于拍后 0.25 s）

### S5 退潮 EBB（80 – 96 s，帧 2400–2880）
- **背景**：竖向渐变 `#03060e @0 → #05101d @0.695 → #051526 @0.703 → #02080f @1`；120 颗星（`y<620`）
- **低月**：`(320, 590)` 径向渐变半径 0→150：`rgba(235,250,255,0.92) @0` → `rgba(130,205,235,0.5) @0.40` → 透明；海平线 `y=758` 高 2 px
- **4 条退潮波线**：基线 `830, 886, 942, 998`，振幅 7 px，`#35e0d0` α0.13，线宽 2
- **片尾字幕**（`alpha = smoothstep(86, 88.5, t)`，居中）：
  - `「潮汐 TIDAL」` 84px/700 @ `(960, 470)` `#f2fbff`
  - `「代码生成音乐可视化短片」` 32px/500 @ `(960, 540)` `rgba(191,232,255,0.92)`
  - `「120 BPM · 96.0 s · 2880 帧 · 1920×1080 · 30 FPS」` 28px/400 等宽 @ `(960, 596)` `rgba(159,198,223,0.9)`
  - `「《潮汐频谱 TIDAL SPECTRUM》 · MIT + CC0 · 2026」` 24px/400 @ `(960, 654)` `rgba(127,155,189,0.9)`
- **渐黑**：`t > 94` 时整屏黑遮罩 α`= (t−94)/2`
- 验收锚点（V07）：`t=90 s` 标题区 `(480..1440, 390..480)` 亮像素 ≥ 4000（实测 13557）；`t=82 s` < 300（0）；`t=95.9 s` 全帧平均亮度 < 20（1.41）

## 5. HUD（五段共用，画在每帧最上层）

| 位置 | 内容 | 规格 |
|---|---|---|
| 左上 `(120, 72)` 左对齐 | `潮汐频谱 · TIDAL SPECTRUM` | 24px/600，`rgba(234,246,255,0.62)` |
| 右上 `(1800, 70)` 右对齐 | `NN 段名 NAMEEN`（如 `01 月升 MOONRISE`） | 26px/700，`rgba(234,246,255,0.90)` |
| 右上 `(1800, 102)` 右对齐 | `120 BPM · 4/4 · A MINOR · 30 FPS` | 20px/400 等宽，`rgba(159,198,223,0.70)` |
| 进度条 `y=1010`，`x: 120→1800` | 轨道 3 px `rgba(255,255,255,0.16)`；已播段 `#35e0d0` 宽 `1680·t/96`；刻度 `[0,16,40,64,80]` 处 2×20 px `rgba(255,255,255,0.38)`；白色 knob r=7 位于 `(120 + 1680·t/96, 1011.5)` |
| 左下 `(120, 1056)` 左对齐 | `mm:ss.d / 01:36.0`（如 `01:12.0 / 01:36.0`） | 24px/500 等宽 `rgba(220,239,255,0.88)` |
| 右下 `(1800, 1056)` 右对齐 | `FRAME 0240 / 2880` | 22px/400 等宽 `rgba(159,198,223,0.80)` |

- 开场遮罩：`t < 0.4` 时整屏黑遮罩 α`= 1 − t/0.4`
- 验收锚点（V09）：`t=8 s` 时间码区 `(120..360, 1035..1062)` 亮像素 ≥200；帧号区 `(1590..1805, 1035..1062)` ≥150；进度条区 `(120..290, 1006..1016)` ≥300

## 6. 交互与控制（验收 F02–F09）

- **状态机**：`loading → paused → playing → ended`（写在 `<html data-phase>`；同时 `<html data-ready="true">`、`<html data-section="<段 id>">`）
- **播放**：`#btn-play` / Space → `play()`：AudioContext 已 running 时以 `AudioBufferSourceNode` 起播并从 `audioCtx.currentTime` 推时间（`snapshot().clock === 'audio'`、`stats().audioState === 'running'`）；否则退回 `performance.now()`（`clock='perf'`）。R3 音画同步：`|t − audioTime()| ≤ 1/30 s`
- **暂停**：`pause()` 冻结 `t`；`#btn-play` 再点继续
- **结束**：播到 96 s → `ended`：`t=96`、`frame=2879`、`phase='ended'`；再 `play()` 从头开始
- **时间轴滑块** `#seek`（range 0..96 step 0.1）：`input` 事件 → `seek(value)`；`t=72` → `frame=2160`、`section='bloom'`、`#time-label` 文本 `01:12.0 / 01:36.0`
- **键盘**（`e.target` 为 INPUT/SELECT/TEXTAREA 时不拦截）：`Space` 播放↔暂停 · `←/→` ±1 s · `Home/End` 首尾 · `1–5` 跳到第 N 段（1→0 s、2→16 s、3→40 s、4→64 s、5→80 s）· `M` 静音切换
- **段落导航**：`#btn-next` → 下一段起点（20 s 时 → 40 s，section `range`）；`#btn-prev` → 上一段起点（40 s 时 → 16 s，`tideline`）；`#chips .chip`（5 个，`data-i=0..4`，由 `SECTIONS` 动态生成）点第 4 个 → 64 s `bloom`；当前段 chip 加 `.active`
- **URL 参数**：`?t=72`（就绪后停在该时刻，paused）· `?autoplay=1`（就绪后自动播）· `?mute=1` · `?q=low`（画布 960×540）· `?section=<id>`
- **导出**：`#btn-export` → 把 `state.t` 写入 `canvas.toDataURL('image/png')` → 触发 `a[download]` 下载，文件名 `tidal-spectrum_<4位帧号>_<t.toFixed(2)>s.png`，`#toast` 显示 `已导出 tidal-spectrum_2160_72.00s.png（约 802 KB）`；`window.__TS__.exportFrameDataUrl(t)` 返回同一 PNG 的 dataURL
- **静音**：`#btn-mute` / `M` → gain 0，按钮文案 `🔇 已静音` ↔ `🔊 有声`

## 7. 测试接口 `window.__TS__`（verify.mjs 逐项调用）

| 成员 | 说明 |
|---|---|
| `meta`, `sections` | 与 `config.js` 的 `META` / `SECTIONS` 相同 |
| `get ready` | `!!F`（DSP 完成） |
| `snapshot()` | `{ ready, t, frame, playing, phase, muted, quality, section, sectionIndex, sectionName, timecode, duration, fps, bpm, beats, onsets, energy:{rms,bass,mid,treble,flux}, canvas:{width,height}, renders, clock }` |
| `seek(t)` / `renderAt(t)` | 定位后渲染并返回 `snapshot()`；`renderAt` 在 playing 时先暂停；`frameAt(t)=clamp(floor(t*30+1e-9),0,2879)` |
| `play()` / `pause()` / `toggle()` / `setMuted(m)` / `gotoSection(i)` / `setQuality(q)` | 交互控制 |
| `spectrumAt(frame)` | 长度 64 的数组（`frameSpectrum` 结果，可 JSON 序列化） |
| `beatTimes()` / `onsetTimes()` | `F.beats`（192 个）/ `F.onsets`（196 个）副本 |
| `pixelHashAt(t)` | 渲染 t 后对 `getImageData` 的 `Uint32Array` 视图做 FNV-1a（`h=0x811c9dc5; h^=u32[i]; h=imul(h,0x01000193)`），返回 8 位 hex |
| `audioTime()` | 当前音频时钟 t（未在播返回 `null`） |
| `exportFrameDataUrl(t)` | `'data:image/png;base64,...'` |
| `benchmark(n)` | `{ n, submitMedianMs, submitP95Ms, frameMedianMs, frameP95Ms, frameMaxMs }`；`submit = renderFrame 调用耗时`，`frame = 额外 getImageData(0,0,1,1) 强制光栅刷新` |
| `playFps(seconds)` | `seek(20) → play() → 计 stats.renders 增量/墙钟 → pause()`，返回 `{ fps, frames, seconds, t, clock }` |
| `featuresMeta()` | `{ bpm, bpmRounded, beatSec, beatFrames, beatPhaseFrame, frames, sampleRate, durationSec, beats, onsets, firstBeats, lastBeats, lastOnsets }` |
| `stats()` | `{ renders, lastRenderMs, clock, audioState, jsonCheck:{ bpmJson, bpmComputed, beatsJson, framesJson } }` |

## 8. 性能与实现要点

- **软件光栅很贵**：不要整屏 `drawImage` 离屏贴图；用「合并路径 + 单次渐变填充」代替逐元素 fill（S3 64 根柱 1 次 fill、S2 22 条线 2 次 stroke、S1 5 条波线 1 次 stroke）
- 渐变半径外必须归零（光晕/S4 泛光），否则出现方框硬边
- 每帧 `fillRect` 整屏铺底一次；`spectrum` 按帧缓存（`specFrame/specCache`）
- 目标：`renderFrame` 提交中位 ≤ 8 ms；含光栅中位 ≈ 6–10 ms；播放 60 fps