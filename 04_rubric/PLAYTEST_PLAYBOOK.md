# 人工试玩手册 PLAYTEST PLAYBOOK · 《潮汐频谱 TIDAL SPECTRUM》

> 对象：想不跑脚本、纯手工复核的评审 / 买家。全程约 20 分钟。
> 自动验收见 `03_reference_solution/verify/verify.mjs`（2 分钟、29 条 ✓/✗）；本手册用于**人工确认「看起来、听起来、用起来都对」**，并逐条对应 `04_rubric/rubric.md`。

## 0. 环境与准备（3 分钟）

1. 仓库放到本地任意目录（路径不含空格更省事）；确认目录：`01_requirement/ 02_starter/ 03_reference_solution/ 04_rubric/ 05_sources/`
2. 在**仓库根目录**起静态服务器（必须 serve 根，因为页面以 `../../02_starter/...` 取素材）：
   ```bash
   python -m http.server 8080     # 或：npx serve -l 8080 .
   ```
3. 用 Chrome / Edge 打开参考成品：`http://localhost:8080/03_reference_solution/index.html`
4. 打开 DevTools（F12）→ Console 与 Network 两个标签页，留着后面看。
5. 若是无头/远程环境没声卡，声音项以 `clock: 'audio'` 出现为准（第 4 步会看到）；有扬声器建议开 30% 音量听一遍。

**开始前自检**：页面加载 ≤ 3 s（第一次 1–2 s），画面显示 S1「月升」的月亮 + 片名，右上显示 `01 月升 MOONRISE`，底部时间码 `00:00.0 / 01:36.0`。

---

## 1. 启动与首屏（对应 F01 / V01）

| 看什么 | 应该看到什么 | 对应 |
|---|---|---|
| 页面是否自动开始播放 | **不自动**：停在 `00:00.0`，按钮文字 `▶ 播放` | F01 |
| Console 是否有红字 | 无 `console.error`、无未捕获异常；可有一条 `willReadFrequently` 提示（无害） | F01 |
| Network 是否有外链 | 只有 `127.0.0.1:8080` 的请求：index.html、src/*.js ×6、tidal.wav（16.9 MB）、track_features.json | F01 / NFR-01 |
| 画布规格（Console 执行） | `document.getElementById('stage').width` → `1920`，`.height` → `1080` | V01 |
| 右上角 HUD 规格行 | `120 BPM · 4/4 · A MINOR · 30 FPS` | V09 |

## 2. 五段画面速览（对应 V02–V09）

**做法**：拖动底部时间轴滑块（或直接改地址栏 `?t=8` 等）依次停在 5 个检查时刻，对照 `02_starter/design/reference/` 的 4 张参考帧和 `design_reference.png` 总览板。

| 停在哪 | 应该看到什么 | 对应 |
|---|---|---|
| `t=8 s` | 满月居上（圆心 y≈359），片名「潮汐」120px 居中、副标 `T I D A L   ·   代码生成音乐可视化短片`；海面有 16 条倒影柱 + 5 条缓波线；左下时间码 `00:08.0 / 01:36.0`，右下 `FRAME 0240 / 2880`，进度条 knob 在 8/96 处 | V02 V09 |
| `t=2 s` vs `t=12 s` | 月亮明显上移：月盘顶约从 y=224 到 y=113（上移约 111 px，符合 470→300 的 easeOutCubic） | V03 |
| `t=15.5 s` | 片名已完全消失（淡出区间 13.4→15.6 s） | V02 |
| `t=24 s` | 22 条青色/蓝色潮线横贯画面、略有起伏；右上角有小月亮；中上方水印「潮 线 · T I D E L I N E」正在淡出；画面与 t=24.5 s 不同（潮线在流动） | V04 |
| `t=52 s` | 64 根频谱柱（左半高、右半低平），柱体由琥珀顶渐变到青色，柱顶有亮线，下方有倒影，峰顶有几个亮点；行 y=790 处数亮柱应 = 64 根 | V05 Q05 |
| `t=70 s` | 全屏暖色：中央暖白光球（随拍呼吸）、3 圈珊瑚色冲击波、20 道琥珀光芒、280 颗彩色粒子；「爆发」是全片最暖的一帧 | V06 Q06 |
| `t=82 s` vs `t=90 s` | 82 s 无字幕；90 s 出现四行片尾字幕（「潮汐 TIDAL」84px、副标、规格行、版权行 `《潮汐频谱 TIDAL SPECTRUM》 · MIT + CC0 · 2026`），左侧低月 (320,590) | V07 |
| `t=95.9 s` | 几乎全黑（渐黑 94→96 s），只剩很暗的 HUD | V07 |

> 小技巧：地址栏加 `?t=52` 可直接定格；按 `1 2 3 4 5` 可跳五段起点（0 / 16 / 40 / 64 / 80 s）。

## 3. 播放与声音（对应 F02 / F03 / F05 / Q06）

1. 回到 `t=0`（`↺ 从头` 或 Home 键），点 `▶ 播放`：画面开始动、月亮升起；按钮变为 `⏸ 暂停`；进度条 knob 前进。
2. Console 执行 `__TS__.snapshot().clock` → 应为 `'audio'`；`window.__TS__.stats().audioState` → `'running'`。
3. 播放中在 Console 执行 3–5 次 `[__TS__.snapshot().t, __TS__.audioTime()]`：两个数应几乎相等（差 ≤ 1/30 s ≈ 0.033）。
4. 点 `⏸ 暂停`：画面冻结，时间码停止（等 1 秒再看，仍不变）。再点 `▶ 播放`：从原地继续。
5. 在 `t=70` 附近听：每 0.5 s 一拍，暖光球/冲击波与拍点同步（拍点亮、拍间暗）。
6. 把滑块拖到 95.3 附近按播放：约 1 s 内画面进入结束态（时间码 `01:36.0`，`FRAME 2879 / 2880`）。再点 `▶ 播放`：从头重播。

## 4. 交互逐项（对应 F04 / F06 / F07 / F08）

| 操作 | 应该看到 | 对应 |
|---|---|---|
| 鼠标拖 `#seek` 到 72 | 时间码 `01:12.0 / 01:36.0`，右上 `04 爆发 BLOOM`，右下 `FRAME 2160 / 2880`，画面为爆发段 | F04 |
| 键盘 `→` / `←` | 时间码 ±1.0 s（72→73→72） | F04 |
| 键盘 `4` / `5` | 跳到 64 s「爆发」/ 80 s「退潮」，段落 chip 高亮随之变化 | F06 |
| 键盘 `M` 或点 `🔊 有声` | 按钮变 `🔇 已静音`（声音消失），再按恢复 | F06 |
| 空格 | 播放 ↔ 暂停 | F06 |
| `⏮ 上一段` / `下一段 ⏭` | 从 20 s 点 `下一段 ⏭` → 40 s「频谱山脉」；再点 `⏮ 上一段` → 16 s「潮线」 | F08 |
| 点底部第 4 个段落 chip | 跳到 64 s「爆发」，`document.documentElement.dataset.section` = `bloom` | F08 |
| 新开标签页 `...index.html?t=72` | 打开即定格在 72 s（paused） | F07 |
| 新开 `...index.html?t=72&autoplay=1` | 打开后自动播放，时间码很快超过 72.3 s | F07 |
| 新开 `...index.html?q=low` | 画布变小（960×540，Console：`stage.width` → 960），画面正常；`?quality` 选 540p 同效 | F07 |

## 5. 导出（对应 F09）

1. 停在 `t=72`，点 `⬇ 导出当前帧 PNG`：浏览器下载 `tidal-spectrum_2160_72.00s.png`；页面右下 toast 显示 `已导出 tidal-spectrum_2160_72.00s.png（约 802 KB）`。
2. 打开下载的 PNG：1920×1080，画面与页面一致（含 HUD）。
3. Console 执行 `__TS__.exportFrameDataUrl(52).length` → 大数（约 1e6 级字符，base64 PNG）；`__TS__.exportFrameDataUrl(52).slice(0,22)` → `data:image/png;base64,`。
4. （可选，需 Node）仓库根执行：
   ```bash
   cd 03_reference_solution
   node tools/export-video.mjs --from=0 --to=29 --no-mp4 --frames-dir=export/_playtest
   ```
   应产出 `frame_00000.png … frame_00029.png`（30 张 1920×1080）。有 ffmpeg 时去掉 `--no-mp4` 会合成 `export/tidal_spectrum_1080p30.mp4`。

## 6. 帧确定性 / 可复现（对应 F10）

Console 依次执行（每行一次）：

```js
__TS__.pixelHashAt(8)     // 记下，例如 8b39d40f
__TS__.pixelHashAt(8)     // 必须与上一行完全相同
__TS__.pixelHashAt(52)    // 不同，例如 adce756e
__TS__.pixelHashAt(70)    // 不同，例如 4b0dd6b1
```

再**新开**一个标签页打开 `.../03_reference_solution/index.html`，执行 `__TS__.pixelHashAt(8)`：应与第一个标签页的值相同。
（若不同：页面可能未用 `willReadFrequently` 或引入了随机/时间相关绘制 → 见 `02_starter/RUNBOOK.md` §7。）

## 7. 定量抽检（对应 Q01–Q06，Console 执行）

```js
const s = __TS__.featuresMeta(); s.bpm; s.frames; s.beats; s.onsets; s.beatFrames; s.beatPhaseFrame
// 期望：120.0004 / 2880 / 192 / 196 / 15 / 0
__TS__.beatTimes().slice(0,4)          // [0, 0.5, 1, 1.5]；末位 95.5
__TS__.renderAt(52).frame              // 1560；renderAt(8.02).frame → 240；renderAt(96).frame → 2879
__TS__.benchmark(30)                   // submitMedianMs ≤ 8（实测 ~0.4），frameMedianMs ~6–10
await __TS__.playFps(2.5)              // fps ≥ 24（实测 ~60，取决于机器）
const sp = __TS__.spectrumAt(1560); sp.length   // 64
```

**Q05 人工核对**（可选）：`const b=__TS__.snapshot().energy.bass` → 0.854（t=52 时）；预测柱高 `h[j]=18+sp[j]**1.25*470*(0.85+0.15*b)`，最高柱下标应为 14；画布在 t=52 的第 14 根柱也应最高。

## 8. 起始工程与文档（对应 P01–P04）

| 检查 | 应该看到 | 对应 |
|---|---|---|
| 打开 `http://localhost:8080/02_starter/index.html` | 页面显示「起始工程 · 待实现（见 02_starter/RUNBOOK.md）」，控件齐全不变形；无红字报错 | P01 |
| `02_starter/design/` | `design_reference.png`（总览板）+ `reference/` 4 张 + `tokens.json` + `storyboard_spec.md` | P01 |
| `02_starter/docs/` | `design_spec.md`（逐元素规格）、`data_dictionary.md`（字段/帧↔采样） | P01 / P03 |
| `01_requirement/requirement.md` | 有「冲突裁决表」「双向映射表」，FR 20 条 / NFR 14 条 | P03 |
| `04_rubric/rubric.json` | 29 条，权重和 100，`passLine: 85`，6 条 `critical: true` | P03 |
| `LICENSE` + `05_sources/SOURCES_AND_LICENSE.md` | MIT；CC0 1.0；覆盖 AI 训练与改写；无第三方素材 | P04 |
| （需 Node）`cd 03_reference_solution && node --test "tests/*.test.mjs"` | `# pass 34`、`# fail 0` | P02 |

## 9. 异常与兜底

| 现象 | 可能原因 | 处理 |
|---|---|---|
| `index.html` 打开空白 / 404 | 静态服务器根设错（serve 了 03_reference_solution 而不是仓库根） | 回到仓库根重开服务器 |
| `clock` 是 `'perf'` 而不是 `'audio'` | 浏览器未允许自动播放声音（无手势）或无音频设备 | 点击一次 `▶ 播放` 后再查；无音频设备则接受 perf 时钟（画面/时间轴仍正常） |
| wav 加载很慢 | 16.9 MB 文件首次加载 | 等 1–3 s；`#status` 会显示加载进度文案 |
| 没装 ffmpeg | `export-video.mjs` 退出码 3 | PNG 序列已生成，按打印出的 ffmpeg 命令手工合成 |
| 无 Edge/Chrome | verify / export 找不到浏览器 | 设置环境变量 `CHROME_PATH` 指向 chrome.exe / chromium |

## 10. 签署单

| 组 | 条目 | 人工抽检结果（✓/✗） | 备注 |
|---|---|---|---|
| V | V01 V02 V03 V04 V05 V06 V07 V08 V09 | | |
| F | F01 F02 F03 F04 F05 F06 F07 F08 F09 F10 | | |
| Q | Q01 Q02 Q03 Q04 Q05 Q06 | | |
| P | P01 P02 P03 P04 | | |
| 自动 | `node verify.mjs` 退出码 / 加权分 | | 例：0 / 100 |

试玩人：__________　日期：__________　结论：PASS / FAIL（原因：____________________）