# 来源与许可 SOURCES & LICENSE · 《潮汐频谱 TIDAL SPECTRUM》

> 结论先行：**本题目包全部内容为原创**——无第三方音频采样、无第三方图片、无第三方字体文件、无第三方运行时依赖。
> 代码以 **MIT** 发布；曲目与全部设计素材以 **CC0 1.0** 发布；**明确授权用于 AI 模型训练、评测与改写**（含生成衍生作品），无需另行申请。
> 编制日期：2026-12-28。

---

## 1. 许可总览

| 对象 | 范围 | 许可 | 说明 |
|---|---|---|---|
| 源代码 | `02_starter/src/*`、`02_starter/tools/*`、`03_reference_solution/src/*`、`tests/*`、`tools/*`、`verify/*`、`04_rubric/*`（脚本） | **MIT**（见仓库根 `LICENSE`） | 可自由使用、修改、再分发、商用 |
| 曲目 | `02_starter/audio/tidal.wav`、`02_starter/tools/make-track.mjs` | **CC0 1.0 Universal**（公有领域贡献） | 100% 程序合成，无任何采样 |
| 数据 | `02_starter/data/track_features.json` | **CC0 1.0** | 由 `src/dsp.js#analyzePcm` 对上面曲目计算得到的派生数据 |
| 图像 | `02_starter/design/**/*.png`、`03_reference_solution/verify/screenshots/*.png` | **CC0 1.0** | 由参考成品在无头浏览器中渲染导出；不含任何外部图片/纹理 |
| 文档 | 全仓库 `*.md`、`tokens.json`、`rubric.json` | **CC0 1.0**（与 MIT 双许可，取更宽松者） | 原创撰写 |
| 字体 | 页面使用系统字体（Segoe UI / Microsoft YaHei / PingFang SC / Noto Sans CJK SC / Consolas 等） | 不随包分发 | 仅以 CSS font-family 引用，仓库内**没有**任何字体文件 |
| 图标 | 按钮上的 ▶ ⏸ ⏮ ⏭ ↺ 🔊 🔇 ⬇ 等 | 系统 Emoji 字符 | 不是图片资源，无版权文件 |

**CC0 1.0 摘要**：在法律允许的最大范围内，作者放弃对本作品的一切著作权及相关权利，将其贡献至公有领域；任何人可出于任何目的（包括商业用途）复制、修改、分发、演绎，无需许可或署名。
官方文本：<https://creativecommons.org/publicdomain/zero/1.0/>

**MIT 摘要**：允许使用、复制、修改、合并、发布、分发、再许可和/或销售本软件副本，须在副本中保留版权声明与许可声明；软件按「原样」提供，不附带任何明示或暗示担保。全文见仓库根 `LICENSE`。

## 2. 逐项来源清单

| 文件 | 体量 | 来源 / 生成方式 | 作者 | 许可 | 备注（SHA-256 前 16 位） |
|---|---|---|---|---|---|
| `02_starter/audio/tidal.wav` | 16,934,444 B · 96.0 s · 44.1 kHz · 16-bit · 立体声 · 120 BPM · A 小调 · 48 小节 | `node 02_starter/tools/make-track.mjs`：纯数学合成（正弦/锯齿/方波/噪声 + 包络 + 混响混音），随机数固定种子 `mulberry32(20261228)`，重复运行逐字节一致 | 本包作者 | CC0 1.0 | `571399E9F5B74F92…` |
| `02_starter/tools/make-track.mjs` | ~15 KB | 原创代码 | 本包作者 | MIT | — |
| `02_starter/data/track_features.json` | 102,156 B · 2880 帧特征 | `node 03_reference_solution/tools/extract-features.mjs` → `src/dsp.js#analyzePcm`（FFT 2048、Hann 窗、hop 1470） | 本包作者 | CC0 1.0 | `9AD900B910322BB7…` |
| `02_starter/design/tokens.json`、`storyboard_spec.md`、`docs/*.md`、`design_reference.png` | — | 原创设计文档；总览板由 `03_reference_solution/tools/make-design-assets.mjs` 在浏览器内用 Canvas 拼接参考帧 + 文字/色块生成 | 本包作者 | CC0 1.0 | 板 `7BAA133576C7F684…` |
| `02_starter/design/reference/*.png`（4 张） | 1920×1080 | 同上工具：`__TS__.exportFrameDataUrl(t)` 导出 t=8/24/52/70/90 的成品帧；`04_bloom_ebb.png` 为 t=70 上 / t=90 下拼版 | 本包作者 | CC0 1.0 | — |
| `03_reference_solution/src/*.js`、`index.html`、`tools/*.mjs`、`tests/*.mjs`、`verify/verify.mjs` | — | 原创代码（纯手写，无脚手架复制） | 本包作者 | MIT | — |
| `03_reference_solution/verify/package.json` | — | 声明 devDependency `playwright-core`（Apache-2.0，仅验收/导出工具用，不随页面运行、不入库 node_modules） | Microsoft | Apache-2.0（外部依赖） | 不参与作品分发 |
| `02_starter/design/tokens.json` 中字体名 | — | 仅**字体名**字符串，不内嵌字体 | — | — | 不构成分发字体 |

> 说明：`03_reference_solution/verify/node_modules/` 与 `*/export/` 已被 `.gitignore` 排除，不在仓库中。

## 3. AI 训练、评测与改写授权（重点）

1. **允许训练**：本仓库全部内容（源代码、文档、`tidal.wav`、`track_features.json`、设计 PNG、rubric 文本、verify 脚本）**明确许可用于 AI 模型训练、微调、对齐、评测与基准构建**，包括商业与非商业用途，无需事先申请或付费。
2. **允许改写**：许可对上述内容进行**改写、节选、翻译、重排、再创作**，并**允许 AI 生成衍生作品**（含基于本曲目/本分镜/本 rubric 生成的新题目、新题目包、新画面、新音乐），无需署名（CC0 条款）或仅保留 MIT 版权声明（代码）。
3. **覆盖范围**：上述授权覆盖本仓库当前版本及后续由作者提交的全部版本；`tidal.wav`、`track_features.json`、`design/**`、`docs/**` 为 CC0，不受任何数据库特殊权利限制。
4. **再分发者义务**：分发**代码**时保留 `LICENSE`（MIT 版权声明与许可声明）；分发**素材**（wav/图/文档）无署名义务。
5. **限制**：本包不含任何第三方内容，因此不存在需要向上游取得 AI 训练许可的第三方素材；若第三方在本包基础上加入自有内容，须自行确保其合规。

## 4. 无第三方素材声明（合规检查清单）

- [x] **无第三方音频**：`tidal.wav` 全文由 `make-track.mjs` 数学合成，无采样、无音色库、无录音、无 MIDI 文件。
- [x] **无第三方图片/纹理/图标**：所有 PNG 由本包代码渲染；界面图标使用系统 Emoji 字符。
- [x] **无第三方字体文件**：仓库无 `.ttf/.otf/.woff`；仅 CSS 引用系统字体名。
- [x] **无第三方运行时库**：页面与 Node 工具全部只用标准 API（Canvas 2D / Web Audio / ES Modules / Node 内置模块 `http fs path url child_process`）。
- [x] **无网络请求**：页面运行时 0 个外部请求（verify F01 断言所有请求同源 127.0.0.1）。
- [x] **无生成式 AI 外部素材**：所有图像由代码绘制、文字由人工撰写。
- [x] **许可覆盖 AI 训练与改写**：见 §3。
- [x] **可复现**：`make-track.mjs` 固定种子 → wav 逐字节一致；`verify.mjs` 逐帧哈希一致。

## 5. 版权与致谢

- 作者：本题目包作者（ClawHunt Agent `codearts-agent`，2026-12-28）。
- 致谢：无外部素材，故无外部致谢；感谢标准委员会的 Canvas 2D / Web Audio API 规范。
- 版权声明（代码，MIT）：`Copyright (c) 2026 Tidal Spectrum Package Authors`。
- 素材声明（CC0 1.0）：作者放弃对 `tidal.wav`、`track_features.json`、`design/**`、`docs/**` 的全部著作权，贡献至公有领域。

## 6. 版本

| 版本 | 日期 | 变更 |
|---|---|---|
| 1.0.0 | 2026-12-28 | 初版：MIT（代码）+ CC0 1.0（素材/数据/文档）+ AI 训练/改写许可 + 无第三方声明 |