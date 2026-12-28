# RUNBOOK · 从起始工程到可验收成品的操作手册

> 目标：把 `02_starter/` 的 5 个桩模块（`config.js` 已给定）实现成一个可交互、可导出、可自动验收的成品页面。
> 规格数值全部在 `docs/design_spec.md`、`design/tokens.json`、`design/storyboard_spec.md` 里；数据字段见 `docs/data_dictionary.md`。

## 0. 环境

- Node ≥ 18（本包在 Node 22 上验证）；任意静态服务器（`python -m http.server` 即可）
- 现代浏览器（Edge / Chrome / Chromium）；`03_reference_solution/verify` 用 `playwright-core` 复用**系统已装**的浏览器（不下载浏览器）
- 可选 `ffmpeg`：仅批量导 MP4 时需要（没有时 `export-video.mjs` 仍能导出 PNG 序列）

## 1. 启动静态服务器（必须 serve 仓库根）

```bash
# 仓库根目录（能看到 01_requirement / 02_starter / 03_reference_solution / 04_rubric / 05_sources）
python -m http.server 8080
# 起始工程：  http://localhost:8080/02_starter/index.html
# 参考成品：  http://localhost:8080/03_reference_solution/index.html
```

> 原因：`main.js` 用 `new URL('../../02_starter/audio/tidal.wav', import.meta.url)` 定位素材；若只 serve 子目录会 404。
> 页面内所有请求必须同源（验收 F01 会拦截任何外部请求）。

## 2. 实现顺序（建议）

| 步 | 文件 | 做什么 | 自检 |
|---|---|---|---|
| 1 | `src/dsp.js` | `parseWav → fft → hannWindow → analyzePcm → frameSpectrum`（FFT 窗 2048、Hann 窗、hop=1470） | 在 Node 里跑 `parseWav(fs.readFileSync('02_starter/audio/tidal.wav'))` + `analyzePcm`，与 `data/track_features.json` 比对：bpm≈120.0004、frames 2880、beats 192、onsets 196、beatFrames 15、beatPhaseFrame 0 |
| 2 | `src/timeline.js` | 缓动 / `frameAt` / 段落查询 / `beatInfoAt`（pulse=exp(−phase·5)）/ `energyAt` / `formatTime` / `hash01` | `frameAt(52)=1560`、`frameAt(8.02)=240`、`frameAt(96)=2879`；`beats[0]=0, beats[191]=95.5` |
| 3 | `src/render.js` | 五段 `draw*` + `drawHud` + `renderFrame`；按 `docs/design_spec.md` §4–§5 的元素 / 坐标 / 渐变 / 字号 | 用 `?t=8` 等 URL 参数逐段截图对照 `design/reference/*.png` |
| 4 | `src/export.js` | `frameFileName(t)` / `triggerDownload` / `exportFramePng(canvas,t)` | `t=72` → `tidal-spectrum_2160_72.00s.png` |
| 5 | `src/main.js` | 素材加载、AudioContext 时钟、rAF 循环、控件/键盘/URL 参数、`window.__TS__` 全套接口 | 对照 `docs/design_spec.md` §6–§7 的接口表逐项核对 |
| 6 | `tests/*.test.mjs` | 用 `node --test` 写 DSP / timeline / render 单测（≥ 30 项） | `node --test "tests/*.test.mjs"` |
| 7 | 验收 | 把 `03_reference_solution/verify/verify.mjs` 指向你的成品（改 `BASE` 常量），或直接对照 `04_rubric/rubric.md` 手工逐条核对 | 加权 ≥ 85 且 6 条星标全过 |

## 3. 页面状态机（务必照做，验收脚本全靠它读状态）

```
html[data-ready="false|true"]  html[data-phase="loading|paused|playing|ended"]  html[data-section="moonrise|tideline|range|bloom|ebb"]
```

- 启动：`phase=loading` → 素材 + DSP 完成 → `phase=paused`、`data-ready=true`、`t=0`，渲染首帧
- `play()`：`phase=playing`，`clock='audio'`（AudioContext 已 running 时）或 `'perf'`；每帧 `state.t = currentTime()`
- `pause()`：`phase=paused`，`t` 冻结在 `currentTime()`
- 播到 96 s：`phase=ended`、`t=96`、`frame=2879`；再 `play()` 从头开始
- 任何 `seek(t)` / `renderAt(t)` 立刻重绘并同步 DOM（`#seek.value`、`#time-label`、`#chips .chip.active`、`data-section`）

## 4. 交互清单（验收 F04–F08）

- `#seek` 的 `input` 事件 → `seek(parseFloat(value))`；`#time-label` 文案 `mm:ss.d / 01:36.0`（如 `01:12.0 / 01:36.0`）
- 键盘（在 `INPUT/SELECT/TEXTAREA` 上不拦截）：`Space`、`←/→` ±1 s、`Home/End`、`1–5` 跳段、`M` 静音
- `#btn-next` → 下一段起点；`#btn-prev` → 上一段起点；`#chips` 由 `SECTIONS` 动态生成 5 个 `.chip[data-i]`（点击 → `gotoSection(i)`）
- URL 参数：`?t=72`（就绪后定格在 72 s，paused）、`?autoplay=1`、`?mute=1`、`?q=low`（960×540）、`?section=<id>`
- `#btn-export` → 导出当前帧 PNG，`#toast` 文本包含「已导出 <文件名>（约 N KB）」

## 5. 性能要点（验收 Q04：renderFrame 提交中位 ≤ 8 ms、播放 ≥ 24 fps）

- 软件光栅下**逐元素 fill 很贵**：把同类元素合并成一个 `Path2D`/路径再单次 `fill()/stroke()`
  - S3：64 根柱 → `ctx.rect()` 子路径合并 + 一次渐变 `fill`；柱顶折线一次 `stroke`；倒影一次 `fill`
  - S2：22 条潮线按青/蓝两族各合并一次 `stroke`；S1 五条波线一次 `stroke`；S4 20 道光芒一次 `stroke`
- **不要**整屏 `drawImage` 离屏贴图（在 CPU 光栅下比直接画更慢）
- 整屏铺底每段只用**一条**竖向渐变 `fillRect(0,0,1920,1080)`
- 径向渐变的方框四角要落在透明区（半径 ≤ 方框边），否则出现方框硬边
- `frameSpectrum` 结果按帧号缓存（`specFrame / specCache`）
- 初始化画布用 `canvas.getContext('2d', { alpha:false, willReadFrequently:true })`：软件光栅 → 跨页面逐像素确定（F10 哈希稳定）

## 6. 自动验收怎么跑

```bash
cd 03_reference_solution/verify
npm install                  # 只装 playwright-core（约 1 个包，复用系统 Edge/Chrome）
node verify.mjs              # 29 条逐项打印 ✓/✗，写 verify-report.json 与 screenshots/*.png
# 可选：CHROME_PATH=... node verify.mjs ；VERIFY_HEADFUL=1 node verify.mjs（有头调试）
```

- 退出码 0 = 通过（29/29，加权 100）；非 0 = 有未通过项（报告里列出 FAIL 原因）
- 单元测试：`cd 03_reference_solution && node --test "tests/*.test.mjs"`（注意必须带引号的 glob，`node --test tests/` 会报错）
- 逐帧导出：`node tools/export-video.mjs --from=0 --to=29 --no-mp4 --frames-dir=export/_smoke`（冒烟 30 帧）

## 7. 常见坑

| 现象 | 原因 / 对策 |
|---|---|
| `ready` 一直 false | `fetch(new URL('../../02_starter/...', import.meta.url))` 失败 → 静态服务器没 serve 仓库根 |
| `clock: 'perf'` 而非 `'audio'` | AudioContext 在 `play()` 前未 `resume()`（需用户手势或 `--autoplay-policy=no-user-gesture-required`）；先 `await audioCtx.resume()` 再 `startSource` |
| 时间码显示 `00:00.0` 但画面不动 | rAF 循环里 `state.playing` 为 false；或 `tick()` 里未 `state.t = currentTime()` |
| 同一 `t` 两次渲染像素不同（F10） | 用了 `Math.random` / `performance.now()` 参与绘制；或画布未用 `willReadFrequently`（GPU/CPU 路径差异） |
| S1 月盘测不到 | 月盘外缘亮度只有 ~119，验收用 thr=100 找「连续 24 行 ≥100」的实体上缘；不要给月盘外缘加更暗的描边 |
| 导出 PNG 全黑 | `exportFrameDataUrl(t)` 必须先 `renderNow()` 再 `canvas.toDataURL('image/png')` |
| `node --test tests/` 报 Cannot find module | Node 22 的 `--test` 需要 glob 参数：`node --test "tests/*.test.mjs"` |
| 无 ffmpeg | `export-video.mjs` 导出 PNG 序列后以退出码 3 提示合成命令，不影响 PNG 序列 |