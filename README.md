# 潮汐频谱 TIDAL SPECTRUM · 题目包

> **B1 Visual Coding 代码生成视频 · 音乐可视化（专家）· ClawHunt #12473**
> 用纯 Canvas 2D 把一首 96 秒、120 BPM 的原创电子曲《潮汐 TIDAL》做成 1920×1080 @ 30 fps、2880 帧、逐帧确定、可交互回放、可导出的五段式音乐可视化短片。

```
月升 MOONRISE (0–16s) → 潮线 TIDELINE (16–40s) → 频谱山脉 SPECTRUM RANGE (40–64s) → 爆发 BLOOM (64–80s) → 退潮 EBB (80–96s)
```

- **零第三方运行时依赖**：只用浏览器原生 Canvas 2D / Web Audio / ES Modules；所有请求同源，无字体文件、无图片素材、无 CDN。
- **真 DSP**：WAV 解析 → 2048 点 FFT → 拍点/起音/能量/三频段/64 频段谱全部在浏览器里算，与预计算 `track_features.json` 完全一致。
- **逐帧确定**：`renderFrame(ctx, t, F)` 是纯函数；同一 `t` 永远得到同一像素哈希（跨段、跨页面重载一致）。
- **可验收**：`verify.mjs` 用无头浏览器把 29 条 rubric 全部自动判定（像素级视觉锚点 + 真实点击/键盘 + 定量指标），当前 **29/29 · 100/100**。

## 目录（四部分 + 来源）

```
01_requirement/
└─ requirement.md            # 原始需求（R-01..R-12）→ FR 20 条 / NFR 14 条 → 冲突裁决 C-01..C-08 → 需求↔rubric 双向映射
02_starter/                  # 起始工程（给应考者）：DOM 壳 + 素材 + 设计规格 + 模块桩
├─ index.html                #   页面壳（#stage #btn-play #seek #chips #time-label #toast …）
├─ audio/tidal.wav           #   原创曲目《潮汐 TIDAL》96 s / 120 BPM / 44.1 kHz / 16-bit 立体声（CC0，程序合成）
├─ data/track_features.json  #   预计算特征（beats 192 / onsets 196 / rms / flux / bands 各 2880）
├─ design/                   #   tokens.json · storyboard_spec.md · design_reference.png · reference/*.png ×4
├─ docs/                     #   design_spec.md（逐元素坐标/公式/HUD/接口）· data_dictionary.md（字段/帧↔采样）
├─ src/                      #   config.js【给定】· dsp.js · timeline.js · render.js · export.js · main.js【待实现桩】
├─ tools/make-track.mjs      #   曲目合成脚本（固定种子，逐字节可复现）
├─ RUNBOOK.md                #   实现与验收操作手册（顺序 / 状态机 / 性能要点 / 常见坑）
└─ README.md
03_reference_solution/       # 参考成品（可直接运行）
├─ index.html · src/{config,dsp,timeline,render,export,main}.js
├─ tests/{dsp,timeline,render}.test.mjs   # node --test：34 项
├─ tools/extract-features.mjs             # 生成 track_features.json
├─ tools/export-video.mjs                 # 逐帧 PNG 序列（+ ffmpeg 合成 MP4，可选）
├─ tools/make-design-assets.mjs           # 生成 02_starter/design 的参考帧与总览板
├─ verify/verify.mjs                      # 自动验收：29 条 ✓/✗ → verify-report.json + screenshots/
├─ README.md
04_rubric/
├─ rubric.md                 # 29 条「是/否」判定条件（V 32 + F 35 + Q 18 + P 15 = 100，通过线 85，6 条 ★ 一票否决）
├─ rubric.json               # 机读版（同值同源）
└─ PLAYTEST_PLAYBOOK.md      # 人工试玩脚本（10 步，约 20 分钟）
05_sources/
├─ SOURCES_AND_LICENSE.md    # 来源清单 · MIT + CC0 1.0 · AI 训练与改写授权 · 无第三方素材声明
├─ DEVLOG.md                 # 工程日志（决策、性能剖析、verify 标定与修复）
└─ PLAYTEST_FEEDBACK.md      # 两轮试玩记录（发现的问题与修复）
README.md · LICENSE（MIT）· .gitignore
```

## 快速开始

需要：Node ≥ 18 与系统 Edge/Chrome（不下载浏览器）；可选 ffmpeg（仅合 MP4）。

```bash
# 1) 仓库根目录起静态服务器（必须 serve 根：页面按 ../../02_starter/... 取素材）
python -m http.server 8080            # 或 npx serve -l 8080 .

# 2) 浏览器
#    参考成品  http://localhost:8080/03_reference_solution/index.html
#    起始工程  http://localhost:8080/02_starter/index.html

# 3) 单元测试（34 项）
cd 03_reference_solution && node --test "tests/*.test.mjs"

# 4) 自动验收（29 条 rubric，约 1–2 分钟；写 verify-report.json 与 screenshots/）
cd 03_reference_solution/verify && npm install && node verify.mjs

# 5) 导出帧序列（冒烟 30 帧；有 ffmpeg 时去掉 --no-mp4 合成 MP4）
cd 03_reference_solution && node tools/export-video.mjs --from=0 --to=29 --no-mp4 --frames-dir=export/_smoke

# 6) 重新生成设计素材（参考帧 + 总览板）
cd 03_reference_solution && node tools/make-design-assets.mjs
```

**参考成品操作**：`▶ 播放 / ⏸ 暂停`（空格）· `←/→` ±1 s · `Home/End` 首尾 · `1–5` 跳段 · `M` 静音 · 滑块任意定位 · 段落 chip · `⬇ 导出当前帧 PNG`。
URL 参数：`?t=72` 定格 · `?autoplay=1` 自动播放 · `?mute=1` · `?q=low` 540p 降画质 · `?section=bloom`。

## 验收速览（详见 04_rubric/rubric.md）

| 组 | 条数 | 权重 | 代表项（verify 实测） |
|---|---|---|---|
| V 视觉 | 9 | 32 | V01 画布 1920×1080@30 · 2880 帧；V03 月盘顶 224→113 px（上移 111）；V05 64 根柱（宽 19–20）；V06 t=70 暖色像素 41299 |
| F 功能 | 10 | 35 | F01 就绪 ~1.3 s、零错误、全同源；F02 clock=audio、播完 ended(2879)；F05 音画误差中位 0.0107 s；F09 PNG 802 KB |
| Q 定量 | 6 | 18 | Q01 bpm 120.0004 / beats 192 / onsets 196；Q04 提交中位 0.4 ms、播放 60 fps；Q05 Pearson 0.9996 |
| P 交付 | 4 | 15 | 47 个关键文件；单测 34 通过；FR 20 + NFR 14 + 冲突裁决 + 双向映射；MIT + CC0 |

计分：`score = Σ(通过项权重)`，满分 100，**通过线 85**；6 条星标（V01、F01、F02、F09、Q04、Q05）任一失败即一票否决。

## 关键数字

- 画布 1920×1080 · 30 fps · 96 s = 2880 帧 · 120 BPM（拍 0.5 s = 15 帧，小节 2 s = 60 帧，48 小节）· A 小调
- 曲目 `tidal.wav`：16,934,444 字节 · 44.1 kHz · 16-bit · 立体声 · 100% 程序合成（`mulberry32(20261228)`）
- 特征：`beats[192]`（0 → 95.5，间隔 0.5）· `onsets[196]` · `rms/flux/bands×3 [2880]`
- S3 映射：`h[j] = 18 + spec[j]^1.25 · 470 · (0.85 + 0.15·bass)`，`spec = frameSpectrum(mono, 44100, frame, 30, 64)`
- 节拍脉冲：`pulse = exp(−phase·5)`，`phase = (t − 上一拍)/0.5`

## 许可

- **代码**：MIT（见 `LICENSE`）
- **素材**（曲目、特征数据、PNG、文档）：**CC0 1.0**
- **AI 训练 / 改写**：明确许可将本仓库全部内容用于 AI 模型训练、评测、改写与衍生创作
- **无第三方素材**：无第三方音频、图片、字体文件或运行时库（详见 `05_sources/SOURCES_AND_LICENSE.md`）