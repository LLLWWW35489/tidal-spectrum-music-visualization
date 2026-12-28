# 评分表 RUBRIC · 《潮汐频谱 TIDAL SPECTRUM》

| 项 | 值 |
|---|---|
| 版本 | 1.0.0（2026-12-28 冻结） |
| 条目 | **29 条**：视觉 V 9 条 32 分 · 功能 F 10 条 35 分 · 定量 Q 6 条 18 分 · 交付 P 4 条 15 分 |
| 满分 / 通过线 | 100 / **85** |
| 星标（★）关键项 | 6 条：V01、F01、F02、F09、Q04、Q05 —— 任一未通过即**一票否决**（最终得分记 ≤ 84，判 FAIL） |
| 判定方式 | `03_reference_solution/verify/verify.mjs`（无头浏览器自动判定，逐条 ✓/✗ → `verify-report.json`）；人工复核用 `PLAYTEST_PLAYBOOK.md` |
| 机读版 | `04_rubric/rubric.json`（与本文件同源同值） |

**计分**：`score = Σ(通过项权重)`；`pass = 无星标失败 && 无任何失败项 && score ≥ 85`。
每条都是**是 / 否**二值判定：下面每条给出「通过条件（是）」与「不通过条件（否）」，均可由脚本或人工独立复核。

---

## 0. 总览

| 组 | 条目 | 权重 | 关注点 |
|---|---|---|---|
| V 视觉 Visual | 9 | 32 | 五段画面与 HUD 在 1920×1080 画布上的像素级锚点（片名/月升/潮线/64 柱/暖光/片尾/段间差异/HUD） |
| F 功能 Functional | 10 | 35 | 启动、音频播放、暂停、时间轴、音画同步、快捷键、URL 参数、段落导航、导出、确定性 |
| Q 定量 Quantitative | 6 | 18 | DSP 与 JSON 一致、拍点网格、帧时间轴、性能、频谱→柱高映射、节拍脉冲 |
| P 交付 Package | 4 | 15 | 目录与文件齐全、单测、文档、许可 |

---

## 1. V 视觉（9 条，32 分）

| ID | ★ | 条目 | 权重 | 通过条件（是） | 不通过（否） | 验证方法 / 实测基准 |
|---|---|---|---|---|---|---|
| **V01** | ★ | 画布规格：1920×1080 @30fps，全片 96 s = 2880 帧 | 5 | `snapshot().canvas` = 1920×1080 且 `fps=30、duration=96`、`meta.frames=2880` | 任一项不符 | verify V01（实测 canvas 1920×1080 · 30 fps · 2880 帧） |
| **V02** | | S1 片名「潮汐」：t=8s 亮像素 ≥1500；t=15.5s <300 | 4 | t=8 区域 (840..1080, 537..645) 亮度≥180 像素 ≥1500；t=15.5 同区 <300 | t=8 <1500 或 t=15.5 ≥300 | verify V02（实测 12811 → 1） |
| **V03** | | S1 月升：月盘顶边 t=2→224±6、t=12→113±6，上移 ≥80 px | 4 | 列 x=960 自上而下首个「连续 24 行亮度 ≥100」的 y：t=2∈[218,230] 且 t=12∈[107,119] 且 y(2)−y(12)≥80 | 任一越界或上移 <80 | verify V03（实测 224 → 113，上移 111） |
| **V04** | | S2 潮线：t=24 列 x=400 细亮段 ≥12 条（宽 ≤6 px）且 0.5 s 后位置变化 | 4 | t=24 列 x=400 亮度≥30 连续段宽 ≤6 的 ≥12 条；t=24 与 t=24.5 段集合不同 | 细亮段 <12 或两时刻相同 | verify V04（实测 22/22 条宽 1–5 px，位置变化） |
| **V05** | | S3 频谱山脉：t=52 行 y=790 恰 64 根柱（宽 15–23、间隔 4–9） | 4 | 亮段（亮度≥60）恰 64 段，每段宽 15..23 px，相邻间隔 4..9 px | 柱数≠64 或宽/间隔越界 | verify V05（实测 64 段，宽 19–20，间隔 6–7，起点 x=124） |
| **V06** | | S4 爆发：t=70 暖色像素 ≥20000、核心均亮 ≥180、0.25 s 后帧变化 | 4 | 全屏暖色(R≥100 且 R−B≥40) ≥20000；核心 (950..970,530..550) 均亮 ≥180；t=70 与 70.25 全帧均亮差 ≥0.3 | 任一项不满足 | verify V06（实测 41299 / 231.68 / 9.66→8.48） |
| **V07** | | S5 退潮：t=90 片尾标题区 ≥4000（t=82 <300）；t=95.9 全帧均亮 <20 | 3 | 区域 (480..1440, 390..480) 亮度≥180：t=90 ≥4000、t=82 <300；t=95.9 全帧均亮 <20 | 任一项不满足 | verify V07（实测 0 → 13557；t=95.9 均亮 1.41） |
| **V08** | | 五段差异：t=8/24/52/70/90 哈希互异、均亮两两差 ≥0.5、S4 最暖 | 2 | 5 帧 `pixelHashAt` 互异；5 帧全帧均亮两两差 ≥0.5；暖色像素 S4 最大 | 同哈希 / 均亮太近 / S4 非最大 | verify V08（均亮 29.5/17.7/22.1/9.7/16.3；暖色 1024/742/10888/41299/1141） |
| **V09** | | HUD：t=8 时间码区 ≥200、帧号区 ≥150、进度条区 ≥300 亮像素 | 2 | 区域 (120..360,1035..1062) 亮≥120 像素 ≥200；区域 (1590..1805,1035..1062) ≥150；区域 (120..290,1006..1016) 亮≥100 像素 ≥300 | 任一区域不达标 | verify V09（实测 1060 / 792 / 541） |

## 2. F 功能（10 条，35 分）

| ID | ★ | 条目 | 权重 | 通过条件（是） | 不通过（否） | 验证方法 / 实测基准 |
|---|---|---|---|---|---|---|
| **F01** | ★ | 干净启动：≤20 s 就绪、phase=paused、零错误、同源 | 5 | ≤20 s 内 `data-ready=true`、`phase=paused`、`t=0`；console.error=0 且 pageerror=0；所有请求为 127.0.0.1 同源 | 超时 / 有错误 / 外链请求 | verify F01（实测就绪 ~1.3 s，9 个请求全本机） |
| **F02** | ★ | 音频播放：#btn-play → playing、clock=audio、AudioContext running；0.9 s 前进 ≥0.5 s；seek(95.3) → ended（t=96, frame=2879） | 4 | 点 #btn-play 后 phase=playing、`clock='audio'`、`stats().audioState='running'`；0.9 s 后 t≥0.5；`seek(95.3)` 后 6 s 内 phase=ended 且 t=96、frame=2879 | 任一项不满足 | verify F02（实测 0.9 s 后 t=0.88；ended t=96/frame 2879） |
| **F03** | | 暂停/继续：暂停 350 ms 内 Δt ≤0.02；继续 600 ms 前进 ≥0.3 | 4 | 暂停后 350 ms |Δt| ≤0.02 s；继续后 600 ms 前进 ≥0.3 s | 任一不满足 | verify F03（实测 Δt=0.000；前进 0.56 s） |
| **F04** | | 时间轴：滑块→72/frame 2160/bloom/01:12.0；→73，←72；seek(33.3)→999 | 4 | 对 #seek value=72 派发 input 后 t=72、frame=2160、section=bloom、#time-label=`01:12.0 / 01:36.0`；ArrowRight→73、ArrowLeft→72；seek(33.3)→frame 999（tideline） | 任一项不符 | verify F04 |
| **F05** | | 音画同步：8 次采样 |t − audioTime()| 中位 ≤1/30 s、最大 ≤2/30 s | 3 | clock 恒为 'audio'；中位 ≤0.0333 s、最大 ≤0.0667 s | clock 非 audio 或误差超限 | verify F05（实测中位 0.0107、最大 0.0107） |
| **F06** | | 快捷键：空格、4→bloom(64)、5→ebb(80)、M 静音 | 3 | '4'→t=64 bloom；'5'→t=80 ebb；'m' 切 muted 且再按恢复；Space→playing 且 0.35 s 前进 >0.1，再 Space→paused | 任一按键无效/结果错 | verify F06 |
| **F07** | | URL 参数：?t=72 定格；?t=72&autoplay=1 自动播 t>72.3；?q=low 960×540 | 4 | ?t=72→t=72 paused frame 2160 bloom；autoplay→playing 且 0.6 s 后 t>72.3；?q=low→quality=low、canvas 960×540 且渲染正常；子页面零报错 | 任一参数无效 | verify F07（实测 autoplay 0.6 s 后 t=72.61） |
| **F08** | | 段落导航：#btn-next→40、#btn-prev→16、5 个 chip 点第 4 个→64 bloom | 3 | seek(20)→#btn-next→t=40 range→#btn-prev→t=16 tideline；.chip 共 5 个；点第 4 个→t=64、section=bloom、data-section=bloom | 任一步不符 | verify F08 |
| **F09** | ★ | 导出：exportFrameDataUrl(72) 合法 1920×1080 PNG（>100 KB）；#btn-export toast；export-video.mjs 导出 PNG 序列 | 3 | dataURL PNG 签名正确、IHDR 1920×1080、>100000 字节；点 #btn-export 后 #toast 含「已导出」与 `tidal-spectrum_2160_72.00s.png`；`node tools/export-video.mjs --from=0 --to=1 --no-mp4` 退出码 0 且 2 个 PNG | 任一项不满足 | verify F09（实测 802 KB PNG；导出 2 帧成功） |
| **F10** | | 帧确定性：hash(8) 两次一致；8/52/70 互异；新页面重载 hash(8) 不变 | 2 | 同页两次 pixelHashAt(8) 相等；h(8)/h(52)/h(70) 互异；新开页面 hash(8) 与首次相同 | 任一哈希漂移 | verify F10（实测 hash(8)=8b39d40f、hash(52)=adce756e、hash(70)=4b0dd6b1） |

## 3. Q 定量（6 条，18 分）

| ID | ★ | 条目 | 权重 | 通过条件（是） | 不通过（否） | 验证方法 / 实测基准 |
|---|---|---|---|---|---|---|
| **Q01** | | DSP 一致性：bpm=120.0004、frames 2880、beats 192、onsets 196、beatFrames 15、beatPhaseFrame 0，与 track_features.json 一致 | 3 | `featuresMeta()` 六个数值命中（bpm 容差 0.01）；`stats().jsonCheck` bpm/beats/frames 与 JSON 一致（bpm 差 <0.001）；JSON 文件 meta.bpm≈120、beatCount 192、onsets 196 | 任一项不符 | verify Q01（实测 bpm 120.0004、frames 2880、beats 192、onsets 196） |
| **Q02** | | 拍点网格：192 个，首 0、末 95.5，间隔 0.5±0.01 s | 3 | `beatTimes()` 长度 192；[0]=0；末位=95.5；相邻间隔最大偏差 ≤0.01 s | 长度/端点/间隔不符 | verify Q02（实测最大偏差 0.00000） |
| **Q03** | | 帧时间轴：52→1560、8→240、8.02→240、95.9→2877、96→2879、0→0 | 3 | `renderAt(t).frame` 与上述逐一相等（另含 1/30→1） | 任一不符 | verify Q03 |
| **Q04** | ★ | 性能：benchmark(30) submit 中位 ≤8 ms；实测播放 ≥24 fps | 4 | `benchmark(30).submitMedianMs ≤ 8`；`playFps(2.5).fps ≥ 24` | 任一项不达标 | verify Q04（实测提交中位 0.4 ms；播放 60.3 fps） |
| **Q05** | ★ | 频谱→柱高映射：t=52 实测 64 柱高 vs 预测式 Pearson ≥0.95、最高柱同下标、最大误差 ≤25 px | 3 | 预测 `h[j]=18+spec[j]^1.25·470·(0.85+0.15·bass)`（spec=`spectrumAt(1560)`，bass=snapshot.energy.bass）；从画布实测 64 柱高：Pearson ≥0.95、argmax 相同、max|diff| ≤25 | 任一项不满足 | verify Q05（实测 Pearson 0.9996、argmax 14、maxDiff 16.9 px、bass 0.854） |
| **Q06** | | 节拍脉冲：S4 段 16 拍帧平均亮度 16/16 高于拍后 0.25 s 帧 | 2 | t=64+0.5k 与 +0.25 s 全帧平均亮度比较：前者大于后者 16/16，且均值更高 | 未达 16/16 或均值未更高 | verify Q06（实测 16/16；均值 9.57 vs 8.49） |

## 4. P 交付（4 条，15 分）

| ID | ★ | 条目 | 权重 | 通过条件（是） | 不通过（否） | 验证方法 |
|---|---|---|---|---|---|---|
| **P01** | | 四部分齐全（01 需求 / 02 起始工程 / 03 参考成品 / 04 rubric / 05 来源） | 5 | verify 清单 47 个关键文件全部存在且大小 ≥ 门槛 | 任一缺失或过小 | verify P01（47 项 REQUIRED 清单） |
| **P02** | | 单元测试：node --test tests/*.test.mjs 通过（≥30 项、0 失败） | 4 | `node --test "tests/*.test.mjs"`（cwd=03_reference_solution）退出码 0，# pass ≥30，# fail = 0 | 退出码非 0 / pass<30 / fail>0 | verify P02（实测 34 通过 / 0 失败） |
| **P03** | | 文档：requirement.md 含 FR/NFR ≥20 条 + 冲突裁决 + 双向映射；rubric.json 29 条/权重 100/通过线 85 与 rubric.md 一致 | 3 | 唯一 FR 编号 ≥12 且 NFR 编号 ≥8；requirement.md 含「冲突裁决」「双向」；rubric.json items=29、权重和 100、passLine 85、分组 9/32·10/35·6/18·4/15；29 个 id 全在 rubric.md 中出现 | 任一项不满足 | verify P03（实测 FR 20 条 + NFR 14 条） |
| **P04** | | 来源与授权：LICENSE=MIT；SOURCES_AND_LICENSE.md 含 CC0 / AI 训练 / 改写 / 无第三方 | 3 | LICENSE 含 `MIT License` 与 `Permission is hereby granted`；SOURCES_AND_LICENSE.md 含 `CC0`、`AI`、`训练`、`改写`、`无第三方` | 任一缺失 | verify P04 |

---

## 5. 怎么用这份 rubric

### 5.1 自动判定（推荐，约 2 分钟）

```bash
cd 03_reference_solution/verify
npm install          # 只装 playwright-core（复用系统 Edge/Chrome）
node verify.mjs      # 逐条打印 ✓/✗；退出码 0 = PASS；写 verify-report.json + screenshots/
```

- 控制台最后会打印：`条目 29/29 通过；加权分 100/100；通过线 85 → PASS`（或列出未通过项与原因）
- `verify-report.json` 结构：`items[{id, group, name, weight, star, pass, detail}]` + `summary{total, passed, failed, rawScore, score, veto, pass, byGroup}` + `metrics{...}`
- `verify/screenshots/`：`00_export_t72.png`、`01_moonrise_t08.png` … `05_ebb_t90.png`（由 `exportFrameDataUrl` 直接导出，供人工对照 `02_starter/design/reference/*.png`）

### 5.2 人工抽检（可选）

见 `04_rubric/PLAYTEST_PLAYBOOK.md`：12 步手工脚本（每步写清「看什么 / 应该看到什么 / 对应哪条 rubric」），约 20 分钟。

### 5.3 评分口径示例

- 若 29 条全过 → 100 分，PASS。
- 若 V03 与 Q02 失败（其余全过）→ 100 − 4 − 3 = 93 ≥ 85 且无星标失败 → 仍 PASS。
- 若 Q04 失败（星标）→ 一票否决，score 记 ≤84 → FAIL。
- 若有任何失败项 → `pass=false`（即使 ≥85，也要求 failed = 0；见 verify 的 `summary.pass`）。

### 5.4 判定依据与版本

- 全部阈值在 `03_reference_solution/verify/verify.mjs` 顶部 `RUBRIC` 与各 `test(...)` 内，与本文档、`rubric.json` 三处同值。
- 修改任一条目须同步三处（rubric.md / rubric.json / verify.mjs）并升版本号。