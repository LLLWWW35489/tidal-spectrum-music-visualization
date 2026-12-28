# 02_starter · 起始工程《潮汐频谱 TIDAL SPECTRUM》

本目录是「Visual Coding · 代码生成视频 / 音乐可视化（专家）」题目的**起始工程**：
素材、设计规格、DOM 壳、模块桩都已就位；要写的是 `src/` 里的 5 个模块（`config.js` 已给定，勿改数值），
最终做出一个 **1920×1080 · 30 fps · 96 s · 2880 帧** 的纯 Canvas 2D 音乐可视化短片页面。

## 目录

```
02_starter/
├─ index.html                  # 页面壳 + 控件（id 不得改；样式可自由调整）
├─ README.md                   # 本文件
├─ RUNBOOK.md                  # 实现与验收的操作手册（先读它）
├─ audio/tidal.wav             # 原创曲目《潮汐 TIDAL》96 s / 120 BPM / 44.1k / 16-bit 立体声（CC0）
├─ data/track_features.json    # 预计算特征（beats/onsets/rms/flux/bands）——浏览器内 DSP 的参考答案
├─ src/
│  ├─ config.js                # 【给定】META / SECTIONS / PALETTE / FONT / FONT_MONO / LAYOUT
│  ├─ dsp.js                   # 【待实现】parseWav / fft / hannWindow / r4 / analyzePcm / frameSpectrum
│  ├─ timeline.js              # 【待实现】clamp/lerp/ease*/smoothstep/frameAt/section*/beatInfoAt/energyAt/formatTime/hash01
│  ├─ render.js                # 【待实现】renderFrame(ctx,t,F,opts) / fallbackSpectrum
│  ├─ export.js                # 【待实现】frameFileName / triggerDownload / exportFramePng
│  └─ main.js                  # 【待实现】入口：素材加载 → DSP → 渲染循环 → 交互 → window.__TS__
├─ design/
│  ├─ tokens.json              # 设计 token（色板/渐变/字号/布局/动效/段落）
│  ├─ storyboard_spec.md       # 分镜脚本（5 段逐镜：时间/画面/公式/音乐/验收锚点）
│  ├─ design_reference.png     # 设计总览板（五段关键帧 + 色板 + 时间轴）
│  └─ reference/               # 4 张参考帧（01_moonrise t=8 · 02_tideline t=24 · 03_spectrum_range t=52 · 04_bloom_ebb t=70+t=90）
├─ docs/
│  ├─ design_spec.md           # 设计规格（逐元素坐标/公式/HUD/交互/测试接口/性能要点）
│  └─ data_dictionary.md       # 数据字典（wav / track_features.json 字段、帧↔采样、归一化约定、术语）
└─ tools/
   └─ make-track.mjs           # 曲目合成脚本（100% 程序合成，确定性）
```

## 三分钟上手

```bash
# 1) 在仓库根目录起静态服务器（必须 serve 仓库根：页面按 ../../02_starter/... 相对模块路径取素材）
python -m http.server 8080          # 或 npx serve -l 8080 .

# 2) 浏览器打开起始工程（此时显示「起始工程 · 待实现」）
http://localhost:8080/02_starter/index.html

# 3) 按 RUNBOOK.md 的顺序实现 src/*.js；成品对照 03_reference_solution/
#    （参考成品在 /03_reference_solution/index.html，验收脚本在 /03_reference_solution/verify）
```

## 交付目标（与 04_rubric/rubric.md 的 29 条对应）

- **V 视觉 32 分**：五段画面 + HUD 的 9 条像素级锚点（片名/月升/潮线/64 柱/暖光/片尾/五段差异/HUD）
- **F 功能 35 分**：干净启动、音频播放与结束、暂停冻结、滑块与键盘、音画同步、快捷键、URL 参数、段落导航、PNG 导出、帧确定性
- **Q 定量 18 分**：DSP 与 JSON 一致、拍点网格、帧时间轴、性能、频谱→柱高映射、节拍脉冲
- **P 交付 15 分**：目录齐全、单测通过、文档完整、许可清晰

通过线 85 分，6 条星标（★）关键项任一失败即一票否决。详见 `04_rubric/rubric.md`。