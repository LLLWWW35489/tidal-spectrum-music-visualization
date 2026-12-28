# 试玩记录 PLAYTEST FEEDBACK · 《潮汐频谱 TIDAL SPECTRUM》

> 按 `04_rubric/PLAYTEST_PLAYBOOK.md` 的 10 步手工脚本 + 自动 `verify.mjs` 进行的试玩记录。
> 环境：Windows 11 · Edge 159（headless 与有头各一轮）· Node v22.23.2 · 1440×1000 视口 · 无 ffmpeg。
> 试玩人：本包作者（自测）；性质：提交前自检。

---

## 第 1 轮 · 2026-12-28（首跑自动验收 + 冒烟）

**结果**：26/29 通过，加权 89/100 → FAIL（3 项未过：V03、F10，以及尚未写入的文档 P01/P03/P04 另计）。

| 编号 | 现象 | 定位 | 处理 | 复测 |
|---|---|---|---|---|
| V03 | `t=2` 月盘顶边测得 y=256（预期 223.9），`t=12` 得 145（预期 112.7） | 初版用「亮度 ≥200 的首个像素」——月盘外缘渐变色 `#2f86b8` 亮度只有 ≈119，阈值 200 只能命中更亮的内部（低了 32 px） | 改用 thr=100 且要求**连续 24 行 ≥100**（过滤孤立星点），直接命中月盘实体上缘 | `t=2` → 224，`t=12` → 113，上移 111 px ✓ |
| F10 | 同一页面 `pixelHashAt(8)` 两次一致，但**访问过 t=52 后再回 t=8**、或新开页面时哈希漂移（29873093 ↔ 8b39d40f） | 画布默认走 GPU 加速路径，Chromium 在整屏渐变上采用不同的舍入/抖动（逐像素 ±1，约 119 万像素有差）；首帧与后续帧走的光栅路径不一致 | `canvas.getContext('2d', { alpha:false, willReadFrequently:true })` 强制 CPU 光栅 → 跨页面逐像素一致 | 同页两次、跨段、新页面重载 hash(8) 全部 `8b39d40f` ✓；`verify/screenshots/*.png` 与 `design/reference/*.png` 逐字节相同 |
| P01/P03/P04 | 文件缺失（文档与起始工程尚未写完） | — | 补齐 01/02/04/05 全部文档与素材 | 见第 2 轮 |

**其它观察（非缺陷）**

- 首帧扫描时偶发星点落在测量列上：V03 加「连续 24 行」约束后解决。
- `?q=low` 页面用 `pixelHashAt(52)` 正常（渲染逻辑与画质无关）。

## 第 2 轮 · 2026-12-28（补齐后按 PLAYBOOK 复测）

**自动验收**：`cd 03_reference_solution/verify && node verify.mjs` → **29/29 通过，加权 100/100，退出码 0**（约 75 s）。
`verify-report.json` 关键 metrics：loadMs ≈ 1.3 s；unitTests 34 通过 / 0 失败；v02 12811→1；v03 224→113；v04 22/22；v06 41299 / 231.68；v07 0→13557，t=95.9 均亮 1.41；f05 中位 0.0107 s；f09 PNG 802 KB；q04 提交中位 0.4 ms、播放 60.3 fps；q05 Pearson 0.9996 / argmax 14 / maxDiff 16.9 px；q06 16/16（9.57 vs 8.49）。

**按 PLAYBOOK 逐项人工复核（有头 Edge）**

| 步骤 | 检查内容 | 结果 | 备注 |
|---|---|---|---|
| 1 | 启动与首屏：不自动播、零 console.error、9 个请求全本机、canvas 1920×1080 | ✓ | 有一行 `willReadFrequently` 的 info 级提示，无害 |
| 2 | 五段速览：t=2/8/12/15.5/24/24.5/52/70/82/90/95.9 逐点核对 | ✓ | 与 `design/reference/*.png` 对照一致；`04_bloom_ebb.png` 拼版方便一眼看两段 |
| 3 | 播放与声音：clock=audio、audioState=running、|t−audioTime|≤0.033、暂停冻结、播完 ended、重播 | ✓ | 无音频设备的 headless 轮次里 clock=audio 仍成立（系统有虚拟输出） |
| 4 | 交互：滑块 72、← →、4/5 跳段、M、Space、上一段/下一段、chip 4、?t=72、?autoplay=1、?q=low | ✓ | 点 chip 后 `data-section=bloom`；?q=low 画布 960×540 |
| 5 | 导出：#btn-export 下载 `tidal-spectrum_2160_72.00s.png`（802 KB）+ toast；export-video 2 帧 PNG | ✓ | 无 ffmpeg：退出码 3 时已打印合成命令，不影响 PNG 序列 |
| 6 | 确定性：hash(8) 两次 = 8b39d40f；hash(52)=adce756e；hash(70)=4b0dd6b1；新页面 hash(8)=8b39d40f | ✓ | 第 1 轮曾失败，修复见上 |
| 7 | 定量抽检：featuresMeta / beatTimes / renderAt / benchmark / playFps / spectrumAt(1560) | ✓ | bpm 120.0004、frames 2880、beats 192、onsets 196、beatFrames 15、beatPhaseFrame 0 |
| 8 | 起始工程 `02_starter/index.html`：显示「起始工程 · 待实现」，无红字；设计素材/文档/rubric/LICENSE 齐全 | ✓ | `node --test "tests/*.test.mjs"` → 34 pass |
| 9 | 异常兜底演练：故意用子目录起服务器 → 页面 `#status` 报错、`data-ready` 保持 false | ✓ | 符合 NFR-12 |
| 10 | 签署单 | ✓ 通过 | 见 `verify-report.json` |

## 发现过的改进点（已全部处理）

1. **V03 阈值**：由「首亮像素 thr 200」改为「连续 24 行 ≥100」——月盘外缘亮度只有 ~119，旧阈值测的是内圈。
2. **F10 跨页面确定性**：`getContext('2d', { alpha:false, willReadFrequently:true })`，并把这条写进 `RUNBOOK.md` 常见坑与 `docs/design_spec.md` §2。
3. **F02 叙述**：测试前先 `seek(0)`，让「0.9 s 后 t」读数是 0.88 而不是接着上一步的 8.87（数值本身无错，只为可读）。
4. **`willReadFrequently` 提示**：验证它只是 Chromium 的 info 提示（非 error），不影响 F01。

## 遗留 / 已知限制（诚实披露）

- 无 ffmpeg 的机器上 `export-video.mjs` 只能导出 PNG 序列（退出码 3 并给出合成命令），不会自动产出 MP4；这是 C-04 的裁决结果。
- 帧率与 `benchmark` 数值依赖机器（本次 60 fps 显示器、CPU 光栅；低端机可能 30–40 fps，验收线 24 fps）。
- 音频时长/节拍与 `tidal.wav` 强绑定；换曲需重跑 `make-track.mjs` 类似逻辑并重新 `extract-features.mjs`。
- 画面使用系统字体（CJK 依赖系统装有中文字体；无中文字体的 Linux 环境会缺字，本项目验收环境为 Windows）。
- `03_reference_solution/verify/node_modules`（playwright-core）需 `npm install` 获取，不入库。

## 复测命令

```bash
cd 03_reference_solution/verify && npm install && node verify.mjs          # 自动 29 条
cd 03_reference_solution && node --test "tests/*.test.mjs"                  # 单测 34 条
cd 03_reference_solution && node tools/export-video.mjs --from=0 --to=9 --no-mp4 --frames-dir=export/_smoke   # 冒烟 10 帧
```