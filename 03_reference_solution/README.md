# 03_reference_solution · 参考成品《潮汐频谱 TIDAL SPECTRUM》

> 可直接运行的参考实现：`index.html` + 6 个 ES 模块（约 1200 行，零第三方运行时依赖）+ 34 项单测 + 29 条自动验收 + 2 个 Node 工具。
> 逐条对应 `01_requirement/requirement.md` 的 FR/NFR，也是 `04_rubric/rubric.md` 全部 29 条的被测对象。

## 运行

```bash
# 在仓库根目录（能看到 02_starter / 03_reference_solution 的那一层）
python -m http.server 8080
# 打开 http://localhost:8080/03_reference_solution/index.html
```

> 素材用 `new URL('../../02_starter/audio/tidal.wav', import.meta.url)` 定位，所以**静态服务器必须 serve 仓库根**。

打开后：自动加载 wav + 特征并做浏览器内 DSP（`#status` 文案变为就绪），停在 `t=0`（`data-phase=paused`），点 `▶ 播放` 开始。
如果非要看到「无音频」降级路径：浏览器禁止自动播放且 `resume()` 失败时，时钟退回 `performance.now()`（`__TS__.snapshot().clock === 'perf'`），画面与时间轴照常工作。

## 文件

| 文件 | 行数规模 | 职责 |
|---|---|---|
| `index.html` | ~75 行 | DOM 壳 + 深色 UI 样式；`#stage`(1920×1080) `#btn-play/#btn-prev/#btn-next/#btn-restart/#btn-mute/#btn-export` `#quality` `#seek` `#chips` `#time-label` `#status` `#toast` |
| `src/config.js` | ~45 行 | `META`（1920×1080 / 30 fps / 96 s / 2880 帧 / 120 BPM / 48 小节）、`SECTIONS`×5、`PALETTE`、`FONT`/`FONT_MONO`、`LAYOUT` —— 唯一数值真相 |
| `src/dsp.js` | ~250 行 | `parseWav`（RIFF PCM16）· `fft`（迭代 radix-2）· `hannWindow` · `analyzePcm`（bpm 估计、拍点网格、起音、rms、flux、bass/mid/treble）· `frameSpectrum`（64 频段归一化幅度谱）· `BAND_EDGES` |
| `src/timeline.js` | ~110 行 | `clamp/lerp/easeOutCubic/easeInCubic/smoothstep` · `frameAt` · `sectionIndexAt/sectionAt/sectionProgressAt` · `beatInfoAt`（`pulse=exp(−phase·5)`）· `energyAt` · `formatTime` · `mulberry32/hash01` |
| `src/render.js` | ~405 行 | `renderFrame(ctx,t,F,opts)`：五段 `drawMoonrise/drawTideline/drawRange/drawBloom/drawEbb` + `drawHud` + 开场遮罩；`fallbackSpectrum`；全纯函数、确定性绘制 |
| `src/export.js` | ~40 行 | `frameFileName(t)`（`tidal-spectrum_<frame4>_<t2>s.png`）· `triggerDownload` · `exportFramePng(canvas,t)` · `exportFrameSequence` |
| `src/main.js` | ~410 行 | 素材加载 → DSP → 首帧 → rAF 循环（音频时钟优先）→ 控件 / 键盘 / URL 参数 / 静音 / 画质档 → `window.__TS__` 测试接口 |
| `tests/dsp.test.mjs` | ~150 行 | parseWav / fft / hann / analyzePcm 一致性 / frameSpectrum / bpm / 拍点 / 起音等断言 |
| `tests/timeline.test.mjs` | ~140 行 | 缓动、frameAt、段索引、beatInfo 相位与脉冲、energyAt、formatTime、hash01 确定性 |
| `tests/render.test.mjs` | ~260 行 | 用 mock ctx 记录绘制调用：五段元素数量/坐标/渐变、HUD 文本、边界夹取、确定性、fallbackSpectrum |
| `tools/extract-features.mjs` | ~50 行 | 从 `02_starter/audio/tidal.wav` 计算 `02_starter/data/track_features.json`（`node tools/extract-features.mjs`） |
| `tools/export-video.mjs` | ~200 行 | 无头浏览器逐帧 `exportFrameDataUrl(frame/30)` → PNG 序列；有 ffmpeg 时合成 MP4（`--from --to --step --frames-dir --out --crf --no-mp4 --keep-frames`）；无 ffmpeg 退出码 3 |
| `tools/make-design-assets.mjs` | ~210 行 | 生成 `02_starter/design/reference/*.png`（t=8/24/52/70/90 及拼版）与 `design_reference.png` 总览板 |
| `verify/verify.mjs` | ~600 行 | 自动验收 29 条（见下） |
| `verify/package.json` | — | `type: module`，devDependency `playwright-core ^1.66.1`（复用系统 Edge/Chrome，不下载浏览器） |

## 画面（每段一句话）

1. **月升 0–16 s**：夜空 + 150 星 + 月亮自海平线升起（`cy = 470 − 170·easeOutCubic(t/16)`，r=190，光晕 2r）+ 16 条倒影柱 + 5 条缓波线；片名「潮汐」120px 居中 `(960,642)`，`smoothstep(2.6,4.4)` 入 / `smoothstep(13.4,15.6)` 出。
2. **潮线 16–40 s**：22 条横向流动正弦线（青/蓝两族，按族各一次 stroke）+ 180 浪花粒子 + 右上小月 `(1680,205)` + 水印 `「潮 线 · T I D E L I N E」`。
3. **频谱山脉 40–64 s**：64 根柱 `h[j]=18+spec[j]^1.25·470·(0.85+0.15·bass)`（合并单路径单次渐变填充：琥珀→青）+ 山体剪影 + 柱顶折线 + 倒影 + 峰顶亮点。
4. **爆发 64–80 s**：暖色泛光（径向渐变 r=450，方框 900² 边界 α=0）+ 3 圈冲击波 + 20 道光芒 + 280 粒子 + 核心 `100+26·pulse`。
5. **退潮 80–96 s**：低月 `(320,590)` + 4 条退潮波线 + 四行片尾字幕（86→88.5 s 淡入）+ 94→96 s 渐黑。
6. **HUD**：左上作品名、右上段名与规格行、进度条（5 刻度 + knob）、左下时间码、右下帧号；0→0.4 s 开场黑遮罩。

逐元素坐标、渐变停靠点、字号、公式见 `02_starter/docs/design_spec.md` 与 `02_starter/design/tokens.json`。

## 测试与验收

```bash
cd 03_reference_solution
node --test "tests/*.test.mjs"          # 34 通过 / 0 失败（注意 --test 后要带引号的 glob）
cd verify && npm install && node verify.mjs   # 29/29 ✓ · 加权 100/100 · 退出码 0
```

`verify/verify.mjs` 做的事：
- 起一个只读静态服务器（serve 仓库根，`127.0.0.1` 随机端口），`playwright-core` 启动系统 Edge（`headless`，`--autoplay-policy=no-user-gesture-required --mute-audio`）
- **V 视觉 9 条**：注入 `window.__M__`（region/meanAll/topSolidY/colRuns/rowRuns/warm/barHeights），对 1920×1080 画布做亮度/亮段/暖色/柱高统计
- **F 功能 10 条**：真实 `click` / `keyboard.press` / `input` 事件 / 新开页面（?t / autoplay / q=low）/ PNG 字节校验 / 子进程 `export-video.mjs`
- **Q 定量 6 条**：`featuresMeta()`、`beatTimes()`、`renderAt()` 帧映射、`benchmark(30)`、`playFps(2.5)`、柱高 Pearson、S4 拍点亮度对比
- **P 交付 4 条**：47 个关键文件清单、`node --test` 子进程、requirement/rubric 一致性、LICENSE/来源关键词
- 输出：控制台逐条 `✓/✗`；`verify/verify-report.json`（items + summary + metrics）；`verify/screenshots/*.png`（`exportFrameDataUrl` 导出 6 张）
- 退出码：`0` 通过 / `1` 未通过

**实测（2026-12-28，Edge 159，Windows 11，Node 22）**：29/29 · 加权 100 · 就绪 ~1.3 s · `renderFrame` 提交中位 0.4 ms（P95 0.7 ms）· 含光栅中位 ~6 ms · 实测播放 60.3 fps · 音画误差中位 0.0107 s · Q05 Pearson 0.9996 / argMax 14 / maxDiff 16.9 px。

## 性能做法（软件光栅下的关键优化）

| 反例（慢） | 做法（快） |
|---|---|
| 每个元素单独 `fillStyle` 渐变 + `fill()`（64 根柱 64 次渐变） | 合并为一条路径 + 单次渐变 `fill()`；同类折线合并 `stroke()`（S2 22 条线 2 次、S4 20 道光芒 1 次） |
| 整屏 `drawImage` 离屏缓存贴图（实测 ~33 ms/帧） | 直接绘制（整屏竖向渐变 1 次 `fillRect`） |
| 径向渐变半径大于绘制方框 → 方框硬边 | 方框 = 2×半径，边界 α 归零 |
| 每帧重新 FFT | `frameSpectrum` 按帧号缓存（`specFrame/specCache`） |
| 默认 GPU 加速画布（跨页面舍入漂移 → 哈希不稳定） | `getContext('2d', { alpha:false, willReadFrequently:true })` 软件光栅，逐像素确定 |

## 已知限制

- 逐帧导出 2880 帧 PNG 约 3–4 分钟（本机），全片 MP4 需本机 ffmpeg；仓库不包含导出的帧/视频（`.gitignore` 排除 `export/`）。
- 画面依赖系统字体（Windows/macOS 自带中文字体；精简 Linux 可能缺字）。
- `?q=low` 下 `pixelHashAt` 的数值与 high 档不同（画布尺寸不同），但同一档内确定。
- 本目录 `verify/node_modules` 不入库，需 `npm install`。