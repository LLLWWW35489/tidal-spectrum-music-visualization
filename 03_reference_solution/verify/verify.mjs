#!/usr/bin/env node
/* 《潮汐频谱 TIDAL SPECTRUM》自动验收脚本 verify.mjs
 * ---------------------------------------------------------------------------
 * 做什么：用无头浏览器（系统已装 Edge / Chrome / Chromium，不下载浏览器）打开
 *         03_reference_solution/index.html，通过页面测试接口 window.__TS__、真实点击 / 键盘事件、
 *         以及对 1920×1080 画布的像素统计（亮度 / 亮段 / 颜色 / 柱高），逐条验证
 *         04_rubric/rubric.md 的 V(视觉 9) / F(功能 10) / Q(定量 6) / P(交付 4) 共 29 条，
 *         输出 verify-report.json 与 screenshots/*.png。
 *
 * 用法：
 *   cd 03_reference_solution/verify
 *   npm install            # 只装 playwright-core（复用系统 Edge / Chrome）
 *   node verify.mjs
 *
 * 可选环境变量：CHROME_PATH=/path/to/chrome（手动指定浏览器）；VERIFY_HEADFUL=1（有头调试）
 * 退出码：全部 29 条通过（加权 100 ≥ 85，无星标否决）→ 0；否则 1。
 * ---------------------------------------------------------------------------
 */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOLUTION_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(SOLUTION_DIR, '..');
const SHOTS = path.join(__dirname, 'screenshots');
const REPORT_PATH = path.join(__dirname, 'verify-report.json');
const BASE = '/03_reference_solution/index.html';
fs.mkdirSync(SHOTS, { recursive: true });

/* ============================ 评分表（与 04_rubric/rubric.md、rubric.json 一致；权重合计 100） ============================ */
const RUBRIC = {
  V01: { w: 5, star: true, name: '画布规格：1920×1080 @30fps，全片 96 s = 2880 帧' },
  V02: { w: 4, name: 'S1 片名「潮汐」：t=8s 中部标题区亮像素 ≥ 1500；t=15.5s 淡出后 < 300' },
  V03: { w: 4, name: 'S1 月升：月盘顶边 t=2s→224±6、t=12s→113±6（上移 ≥ 80 px，符合 cy=470−170·easeOutCubic(t/16)）' },
  V04: { w: 4, name: 'S2 潮线：t=24s 列 x=400 检出 ≥ 12 条细亮段（22 条潮线，宽 ≤ 6 px）且 0.5 s 后位置变化（流动）' },
  V05: { w: 4, name: 'S3 频谱山脉：t=52s 行 y=790 恰好 64 根柱（宽 15–23 px、间隔 4–9 px）' },
  V06: { w: 4, name: 'S4 爆发：t=70s 暖色像素 ≥ 20000、核心区平均亮度 ≥ 180，且 0.25 s 后帧变化' },
  V07: { w: 3, name: 'S5 退潮：t=90s 片尾标题区亮像素 ≥ 4000（t=82s < 300）；t=95.9s 全帧平均亮度 < 20（渐黑）' },
  V08: { w: 2, name: '五段差异：t=8/24/52/70/90 五帧哈希互异，平均亮度两两差 ≥ 0.5，S4 暖色像素最多' },
  V09: { w: 2, name: 'HUD：t=8s 时间码区亮像素 ≥ 200、帧号区 ≥ 150、进度条区 ≥ 300' },

  F01: { w: 5, star: true, name: '干净启动：≤ 20 s 就绪（dataset.ready=true / phase=paused），零 console.error / pageerror，资源全为本机' },
  F02: { w: 4, star: true, name: '音频播放：#btn-play → playing、clock=audio、AudioContext running；播 0.9 s 前进 ≥ 0.5 s；seek(95.3) 后进入 ended（t=96, frame=2879）' },
  F03: { w: 4, name: '暂停/继续：暂停后 350 ms 内 t 不变（≤0.02 s）；再播 600 ms 前进 ≥ 0.3 s' },
  F04: { w: 4, name: '时间轴：滑块 input→t=72 / frame 2160 / 段 bloom / 时间码 01:12.0；→ 键 73，← 键 72；seek(33.3)→frame 999' },
  F05: { w: 3, name: '音画同步：播放中 8 次采样 |t − AudioContext 时钟| 中位 ≤ 1/30 s、最大 ≤ 2/30 s（clock=audio）' },
  F06: { w: 3, name: '快捷键：空格切播放/暂停；4→bloom(64)；5→ebb(80)；M 切换静音' },
  F07: { w: 4, name: 'URL 参数：?t=72 → 定格 72 s；?t=72&autoplay=1 → 自动播放 t>72.3；?q=low → 画布 960×540' },
  F08: { w: 3, name: '段落导航：#btn-next→40；#btn-prev→16；5 个段落 chip，点第 4 个→64 且 data-section=bloom' },
  F09: { w: 3, star: true, name: '导出：exportFrameDataUrl(72) 为合法 1920×1080 PNG（>100 KB）；#btn-export 触发下载 toast；tools/export-video.mjs 可导出 PNG 序列' },
  F10: { w: 2, name: '帧确定性：pixelHashAt(8) 两次一致；8/52/70 哈希互异；新开页面重载后 hash(8) 不变' },

  Q01: { w: 3, name: 'DSP 一致性：浏览器内算得 bpm=120.0004、frames 2880、beats 192、onsets 196、beatFrames 15、beatPhaseFrame 0，与 track_features.json 一致' },
  Q02: { w: 3, name: '拍点网格：192 个拍点，首拍 0、末拍 95.5，相邻间隔 0.5 ± 0.01 s' },
  Q03: { w: 3, name: '帧时间轴：renderAt → frame 映射正确（52→1560、8→240、8.02→240、95.9→2877、96→2879、0→0）' },
  Q04: { w: 4, star: true, name: '性能：benchmark(30) 的 renderFrame 提交中位 ≤ 8 ms；实测播放帧率 ≥ 24 fps（30 fps 为标称）' },
  Q05: { w: 3, name: '频谱→柱高映射：t=52s 画布实测 64 柱高与预测式 18+spec^1.25·470·(0.85+0.15·bass) 的 Pearson ≥ 0.95、最高柱下标一致、最大误差 ≤ 25 px' },
  Q06: { w: 2, name: '节拍脉冲：S4 段 16 个拍点帧平均亮度全部高于同拍 +0.25 s 帧（16/16）' },

  P01: { w: 5, name: '四部分齐全：01 需求 / 02 起始工程（含设计素材、数据字典、RUNBOOK）/ 03 参考成品（含测试、verify、导出工具）/ 04 rubric / 05 来源，文件齐全非空' },
  P02: { w: 4, name: '单元测试：node --test tests/*.test.mjs 全部通过（≥ 30 项、0 失败）' },
  P03: { w: 3, name: '文档：requirement.md 含 FR/NFR 编号 ≥ 20 条 + 冲突裁决表 + 双向映射；rubric.json 29 条 / 权重和 100 / 通过线 85 且与 rubric.md 一致' },
  P04: { w: 3, name: '来源与授权：LICENSE=MIT；SOURCES_AND_LICENSE.md 声明原创合成 CC0、覆盖 AI 训练与改写、无第三方素材' }
};
const ORDER = Object.keys(RUBRIC);

/* ============================ 记录 / 断言 ============================ */
const results = [];
const METRICS = {};
function record(id, pass, detail) {
  const r = RUBRIC[id];
  results.push({ id, group: id[0], name: r.name, weight: r.w, star: !!r.star, pass: !!pass, detail: String(detail == null ? '' : detail).slice(0, 900) });
  console.log((pass ? '  ✓ ' : '  ✗ ') + id + ' [' + r.w + (r.star ? '★' : '') + '] ' + r.name + (detail ? ' — ' + String(detail).slice(0, 220) : ''));
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
async function test(id, fn) {
  try { const d = await fn(); record(id, true, d == null ? '' : d); }
  catch (e) { record(id, false, 'FAIL: ' + (e && e.message ? e.message : e)); }
}

/* ============================ 静态服务器（仓库根目录） ============================ */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.wav': 'audio/wav', '.md': 'text/markdown; charset=utf-8', '.css': 'text/css; charset=utf-8' };
function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let fp = path.normalize(path.join(ROOT, urlPath));
        if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
        if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
        if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.writeHead(500); res.end('server error'); }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

/* ============================ 浏览器定位（系统 Edge / Chrome） ============================ */
function findBrowser() {
  const cands = [];
  if (process.env.CHROME_PATH) cands.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env['LOCALAPPDATA'] || '';
    cands.push(path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    if (local) cands.push(path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  } else if (process.platform === 'darwin') {
    cands.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
  } else {
    cands.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge');
  }
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  return null;
}

/* ============================ 画布像素测量（注入页面：window.__M__） ============================ */
function installMeasure() {
  const cv = document.getElementById('stage');
  const cx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const read = () => cx.getImageData(0, 0, W, H).data;
  const L = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  window.__M__ = {
    region(x0, y0, x1, y1, thr) {
      const d = read(); let n = 0, sum = 0, bright = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; const l = L(d, i); sum += l; n++; if (l >= thr) bright++; }
      return { n, mean: +(sum / n).toFixed(2), bright };
    },
    meanAll() { const d = read(); let s = 0; for (let i = 0; i < d.length; i += 4) s += L(d, i); return +(s / (W * H)).toFixed(2); },
    topBrightY(x, y0, y1, thr) { const d = read(); for (let y = y0; y < y1; y++) { if (L(d, (y * W + x) * 4) >= thr) return y; } return -1; },
    // 自上而下首个「连续 run 行亮度都 ≥ thr」的 y（过滤孤立星点，定位月盘实体上缘）
    topSolidY(x, y0, y1, thr, run) {
      const d = read();
      for (let y = y0; y < y1; y++) {
        let ok = true;
        for (let k = 0; k < run; k++) { if (L(d, ((y + k) * W + x) * 4) < thr) { ok = false; break; } }
        if (ok) return y;
      }
      return -1;
    },
    colRuns(x, y0, y1, thr) {
      const d = read(); const runs = []; let cur = 0;
      for (let y = y0; y <= y1; y++) { const l = L(d, (y * W + x) * 4); if (l >= thr) cur++; else { if (cur > 0) runs.push([y - cur, cur]); cur = 0; } }
      if (cur > 0) runs.push([y1 - cur + 1, cur]);
      return runs;
    },
    rowRuns(y, x0, x1, thr) {
      const d = read(); const runs = []; let cur = 0;
      for (let x = x0; x <= x1; x++) { const l = L(d, (y * W + x) * 4); if (l >= thr) cur++; else { if (cur > 0) runs.push([x - cur, cur]); cur = 0; } }
      if (cur > 0) runs.push([x1 - cur + 1, cur]);
      return runs;
    },
    warm(x0, y0, x1, y1) {
      const d = read(); let n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; if (d[i] >= 100 && d[i] - d[i + 2] >= 40) n++; }
      return n;
    },
    barHeights() {
      const d = read(); const out = [];
      for (let j = 0; j < 64; j++) {
        const xc = Math.round(120 + j * 26.25 + 13.125);
        let y = 804;
        while (y > 340) { if (L(d, (y * W + xc) * 4) < 60) break; y--; }
        out.push(806 - (y + 1));
      }
      return out;
    }
  };
}

/* ============================ 小工具 ============================ */
const easeOutCubic = (u) => { const p = 1 - Math.max(0, Math.min(1, u)); return 1 - p * p * p; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
function pearson(a, b) {
  const ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return n / Math.sqrt(da * db);
}
const fnv = (buf) => { let h = 0x811c9dc5; for (let i = 0; i < buf.length; i++) { h ^= buf[i]; h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };

/* ============================ 主流程 ============================ */
let browser = null, server = null, port = 0, context = null, exePath = '', browserVersion = '';
let mainPage = null, mainBucket = null;
const requests = [];
const duration0 = Date.now();

async function openPage(urlPathAndQuery) {
  const bucket = { consoleErrors: [], pageErrors: [] };
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') bucket.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => bucket.pageErrors.push(String((e && e.message) || e).slice(0, 300)));
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(`http://127.0.0.1:${port}${urlPathAndQuery}`);
  return { page, bucket };
}
const waitReady = (page, timeout = 30000) => page.waitForFunction(() => window.__TS__ && window.__TS__.ready === true, null, { timeout });
const snap = () => mainPage.evaluate(() => window.__TS__.snapshot());
const at = async (t) => { await mainPage.evaluate((tt) => window.__TS__.renderAt(tt), t); };
const M = async (fn, ...args) => mainPage.evaluate(([f, a]) => window.__M__[f](...a), [fn, args]);
const clickAndWaitPhase = async (sel, phase, timeout = 6000) => {
  await mainPage.click(sel);
  await mainPage.waitForFunction((ph) => document.documentElement.dataset.phase === ph, phase, { timeout });
};

try {
  /* ======================= P 交付（文件系统，无需浏览器） ======================= */
  const REQUIRED = {
    '01_requirement/requirement.md': 4000,
    '02_starter/index.html': 500, '02_starter/audio/tidal.wav': 16000000, '02_starter/data/track_features.json': 50000,
    '02_starter/design/tokens.json': 300, '02_starter/design/storyboard_spec.md': 2000,
    '02_starter/design/reference/01_moonrise.png': 10000, '02_starter/design/reference/02_tideline.png': 10000,
    '02_starter/design/reference/03_spectrum_range.png': 10000, '02_starter/design/reference/04_bloom_ebb.png': 10000,
    '02_starter/design/design_reference.png': 10000,
    '02_starter/docs/data_dictionary.md': 1500, '02_starter/docs/design_spec.md': 1500,
    '02_starter/src/config.js': 100, '02_starter/src/dsp.js': 100, '02_starter/src/timeline.js': 100,
    '02_starter/src/render.js': 100, '02_starter/src/export.js': 100, '02_starter/src/main.js': 100,
    '02_starter/tools/make-track.mjs': 1000, '02_starter/RUNBOOK.md': 1000, '02_starter/README.md': 800,
    '03_reference_solution/index.html': 1000,
    '03_reference_solution/src/config.js': 500, '03_reference_solution/src/dsp.js': 3000, '03_reference_solution/src/timeline.js': 1500,
    '03_reference_solution/src/render.js': 8000, '03_reference_solution/src/export.js': 1000, '03_reference_solution/src/main.js': 6000,
    '03_reference_solution/tests/dsp.test.mjs': 2000, '03_reference_solution/tests/timeline.test.mjs': 1500, '03_reference_solution/tests/render.test.mjs': 2000,
    '03_reference_solution/tools/extract-features.mjs': 800, '03_reference_solution/tools/export-video.mjs': 2000,
    '03_reference_solution/verify/verify.mjs': 5000, '03_reference_solution/verify/verify-report.json': 1000, '03_reference_solution/verify/package.json': 200,
    '03_reference_solution/README.md': 1500,
    '04_rubric/rubric.md': 3000, '04_rubric/rubric.json': 2000, '04_rubric/PLAYTEST_PLAYBOOK.md': 1500,
    '05_sources/SOURCES_AND_LICENSE.md': 1500, '05_sources/DEVLOG.md': 1000, '05_sources/PLAYTEST_FEEDBACK.md': 800,
    'README.md': 2000, 'LICENSE': 1000, '.gitignore': 50
  };

  await test('P01', async () => {
    const missing = [], tiny = [];
    for (const [rel, min] of Object.entries(REQUIRED)) {
      const fp = path.join(ROOT, rel);
      if (!fs.existsSync(fp)) { missing.push(rel); continue; }
      const st = fs.statSync(fp);
      if (st.size < min) tiny.push(rel + '(' + st.size + '<' + min + ')');
    }
    assert(missing.length === 0, '缺失文件: ' + missing.join(', '));
    assert(tiny.length === 0, '文件过小: ' + tiny.join(', '));
    return Object.keys(REQUIRED).length + ' 个关键文件齐全且非空（02_starter / 03_reference_solution / 04_rubric / 05_sources / 01_requirement）';
  });

  await test('P02', async () => {
    const r = spawnSync(process.execPath, ['--test', 'tests/*.test.mjs'], { cwd: SOLUTION_DIR, encoding: 'utf8', timeout: 180000 });
    const out = (r.stdout || '') + '\n' + (r.stderr || '');
    const pass = Number((out.match(/# pass (\d+)/) || [])[1] || 0);
    const fail = Number((out.match(/# fail (\d+)/) || [])[1] || -1);
    METRICS.unitTests = { pass, fail, exit: r.status };
    assert(r.status === 0 && fail === 0 && pass >= 30, `exit=${r.status} pass=${pass} fail=${fail}`);
    return `node --test：${pass} 通过 / ${fail} 失败（exit ${r.status}）`;
  });

  await test('P03', async () => {
    const req = fs.readFileSync(path.join(ROOT, '01_requirement/requirement.md'), 'utf8');
    const fr = new Set(req.match(/FR-\d+/g) || []), nfr = new Set(req.match(/NFR-\d+/g) || []);
    assert(fr.size >= 12, 'FR 编号 ' + fr.size + ' < 12');
    assert(nfr.size >= 8, 'NFR 编号 ' + nfr.size + ' < 8');
    assert(req.includes('冲突裁决'), 'requirement.md 缺「冲突裁决」表');
    assert(req.includes('双向'), 'requirement.md 缺「双向映射」');
    const rj = JSON.parse(fs.readFileSync(path.join(ROOT, '04_rubric/rubric.json'), 'utf8'));
    const rmd = fs.readFileSync(path.join(ROOT, '04_rubric/rubric.md'), 'utf8');
    const items = rj.items || [];
    assert(items.length === 29, 'rubric.json items=' + items.length);
    const sumW = items.reduce((s, it) => s + it.weight, 0);
    assert(sumW === 100, '权重和 ' + sumW);
    assert(rj.passLine === 85, 'passLine=' + rj.passLine);
    const g = { V: [0, 0], F: [0, 0], Q: [0, 0], P: [0, 0] };
    for (const it of items) { g[it.id[0]][0]++; g[it.id[0]][1] += it.weight; }
    assert(g.V[0] === 9 && g.V[1] === 32 && g.F[0] === 10 && g.F[1] === 35 && g.Q[0] === 6 && g.Q[1] === 18 && g.P[0] === 4 && g.P[1] === 15,
      '分组权重不符: ' + JSON.stringify(g));
    const missingIds = items.filter((it) => !rmd.includes(it.id)).map((it) => it.id);
    assert(missingIds.length === 0, 'rubric.md 缺条目: ' + missingIds.join(','));
    return `requirement：FR ${fr.size} 条 + NFR ${nfr.size} 条，含冲突裁决与双向映射；rubric.json 29 条 / 权重 100 / 通过线 85，与 rubric.md 一致`;
  });

  await test('P04', async () => {
    const lic = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
    const src = fs.readFileSync(path.join(ROOT, '05_sources/SOURCES_AND_LICENSE.md'), 'utf8');
    assert(lic.includes('MIT License') && lic.includes('Permission is hereby granted'), 'LICENSE 非 MIT');
    for (const kw of ['CC0', 'AI', '训练', '改写', '无第三方']) assert(src.includes(kw), 'SOURCES_AND_LICENSE.md 缺关键词: ' + kw);
    return 'LICENSE=MIT；来源声明含 CC0 / AI 训练 / 改写许可 / 无第三方素材';
  });

  /* ======================= 启动浏览器 ======================= */
  exePath = findBrowser();
  assert(exePath, '未找到 Edge/Chrome，可用 CHROME_PATH 指定');
  const started = await startServer(); server = started.server; port = started.port;
  browser = await chromium.launch({
    executablePath: exePath, headless: !process.env.VERIFY_HEADFUL,
    args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling']
  });
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  browserVersion = browser.version();
  console.log('浏览器：' + path.basename(exePath) + ' ' + browserVersion + '（headless=' + (!process.env.VERIFY_HEADFUL) + '）');

  /* ======================= F01：干净启动 ======================= */
  await test('F01', async () => {
    const t0 = Date.now();
    const o = await openPage(BASE);
    mainPage = o.page; mainBucket = o.bucket;
    await waitReady(mainPage, 30000);
    METRICS.loadMs = Date.now() - t0;
    const d = await mainPage.evaluate(() => ({ ds: { ...document.documentElement.dataset }, s: window.__TS__.snapshot(), err: window.__TS_ERROR__ || null }));
    assert(d.err === null, '__TS_ERROR__: ' + d.err);
    assert(d.ds.ready === 'true', 'dataset.ready=' + d.ds.ready);
    assert(d.s.phase === 'paused' && d.s.t === 0, 'phase=' + d.s.phase + ' t=' + d.s.t);
    assert(mainBucket.consoleErrors.length === 0, 'console.error: ' + mainBucket.consoleErrors.join(' | '));
    assert(mainBucket.pageErrors.length === 0, 'pageerror: ' + mainBucket.pageErrors.join(' | '));
    const ext = requests.filter((u) => !u.startsWith('http://127.0.0.1:' + port) && !u.startsWith('data:'));
    assert(ext.length === 0, '外部请求: ' + ext.join(', '));
    await mainPage.evaluate(installMeasure);
    return `就绪 ${METRICS.loadMs} ms；dataset.ready=true / phase=paused；console.error + pageerror = 0；${requests.length} 个请求全为本机静态资源`;
  });

  /* ======================= V 视觉（像素统计） ======================= */
  await test('V01', async () => {
    const r = await mainPage.evaluate(() => ({ s: window.__TS__.snapshot(), m: window.__TS__.meta }));
    assert(r.s.canvas.width === 1920 && r.s.canvas.height === 1080, 'canvas ' + JSON.stringify(r.s.canvas));
    assert(r.s.fps === 30 && r.s.duration === 96 && r.m.frames === 2880 && r.m.width === 1920 && r.m.height === 1080, 'meta 不符');
    return 'canvas 1920×1080 · fps 30 · 96 s · frames 2880';
  });

  await test('V02', async () => {
    await at(8); const a = await M('region', 840, 537, 1080, 645, 180);
    await at(15.5); const b = await M('region', 840, 537, 1080, 645, 180);
    METRICS.v02 = { t8: a.bright, t155: b.bright };
    assert(a.bright >= 1500, 't=8 亮像素 ' + a.bright + ' < 1500');
    assert(b.bright < 300, 't=15.5 亮像素 ' + b.bright + ' ≥ 300（应已淡出）');
    return `t=8s 标题区亮像素 ${a.bright}（≥1500）；t=15.5s 淡出后 ${b.bright}（<300）`;
  });

  await test('V03', async () => {
    // 月盘外缘渐变色 #2f86b8 亮度 ≈ 119：取 thr=100 定位月盘实体上缘（连续 24 行 ≥ 100 才算，过滤星点）
    await at(2); const y2 = await M('topSolidY', 960, 40, 760, 100, 24);
    await at(12); const y12 = await M('topSolidY', 960, 40, 760, 100, 24);
    const exp2 = 470 - 170 * easeOutCubic(2 / 16) - 190;
    const exp12 = 470 - 170 * easeOutCubic(12 / 16) - 190;
    METRICS.v03 = { y2, y12, exp2: +exp2.toFixed(1), exp12: +exp12.toFixed(1) };
    assert(Math.abs(y2 - exp2) <= 6, `t=2 月盘顶 ${y2} vs 预期 ${exp2.toFixed(1)}`);
    assert(Math.abs(y12 - exp12) <= 6, `t=12 月盘顶 ${y12} vs 预期 ${exp12.toFixed(1)}`);
    assert(y2 - y12 >= 80, '上移 ' + (y2 - y12) + ' px < 80');
    return `月盘顶边 y：t=2s ${y2}（预期 ${exp2.toFixed(1)}）→ t=12s ${y12}（预期 ${exp12.toFixed(1)}），上移 ${y2 - y12} px`;
  });

  await test('V04', async () => {
    await at(24); const a = await M('colRuns', 400, 300, 1000, 30);
    await at(24.5); const b = await M('colRuns', 400, 300, 1000, 30);
    const thin = a.filter((r) => r[1] <= 6);
    METRICS.v04 = { runs24: a.length, runs245: b.length };
    assert(thin.length >= 12, 't=24 细亮段 ' + thin.length + ' < 12');
    assert(JSON.stringify(a) !== JSON.stringify(b), 't=24 与 t=24.5 亮段位置完全相同（未流动）');
    return `t=24s 列 x=400 检出 ${thin.length}/${a.length} 条细亮段（宽 ≤ 6 px，来自 22 条潮线）；t=24.5s 亮段位置已变化 → 流动`;
  });

  await test('V05', async () => {
    await at(52);
    const runs = await M('rowRuns', 790, 100, 1820, 60);
    assert(runs.length === 64, '柱数 ' + runs.length + ' ≠ 64');
    const widths = runs.map((r) => r[1]);
    const gaps = runs.slice(1).map((r, i) => r[0] - (runs[i][0] + runs[i][1]));
    assert(widths.every((w) => w >= 15 && w <= 23), '柱宽异常: ' + widths.join(','));
    assert(gaps.every((g) => g >= 4 && g <= 9), '柱间隔异常: ' + gaps.join(','));
    return `行 y=790：${runs.length} 根柱，宽 ${Math.min(...widths)}–${Math.max(...widths)} px，间隔 ${Math.min(...gaps)}–${Math.max(...gaps)} px，起点 x=${runs[0][0]}`;
  });

  await test('V06', async () => {
    await at(70);
    const warm = await M('warm', 0, 0, 1920, 1080);
    const core = await M('region', 950, 530, 970, 550, 180);
    const m1 = await M('meanAll');
    await at(70.25);
    const m2 = await M('meanAll');
    METRICS.v06 = { warm, core: core.mean, m1, m2 };
    assert(warm >= 20000, '暖色像素 ' + warm + ' < 20000');
    assert(core.mean >= 180, '核心区平均亮度 ' + core.mean + ' < 180');
    assert(Math.abs(m1 - m2) >= 0.3, 't=70 与 70.25 平均亮度几乎相同（' + m1 + ' / ' + m2 + '）');
    return `t=70s 暖色像素 ${warm}（≥20000）；核心区平均亮度 ${core.mean}（≥180）；平均亮度 70.00→${m1} / 70.25→${m2}（拍相位变化）`;
  });

  await test('V07', async () => {
    await at(82); const a = await M('region', 480, 390, 1440, 480, 180);
    await at(90); const b = await M('region', 480, 390, 1440, 480, 180);
    await at(95.9); const m = await M('meanAll');
    METRICS.v07 = { t82: a.bright, t90: b.bright, m959: m };
    assert(a.bright < 300, 't=82 标题区亮像素 ' + a.bright + '（应未出现）');
    assert(b.bright >= 4000, 't=90 标题区亮像素 ' + b.bright + ' < 4000');
    assert(m < 20, 't=95.9 平均亮度 ' + m + ' ≥ 20');
    return `片尾标题区亮像素：t=82s ${a.bright}（<300）→ t=90s ${b.bright}（≥4000）；t=95.9s 全帧平均亮度 ${m}（<20）`;
  });

  await test('V08', async () => {
    const rows = [];
    for (const t of [8, 24, 52, 70, 90]) {
      const hash = await mainPage.evaluate((tt) => window.__TS__.pixelHashAt(tt), t);
      const meanLum = await M('meanAll');
      const warm = await M('warm', 0, 0, 1920, 1080);
      rows.push({ t, hash, meanLum, warm });
    }
    METRICS.v08 = rows;
    assert(new Set(rows.map((r) => r.hash)).size === 5, '存在相同哈希: ' + rows.map((r) => r.hash).join(','));
    let minDiff = Infinity;
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) minDiff = Math.min(minDiff, Math.abs(rows[i].meanLum - rows[j].meanLum));
    assert(minDiff >= 0.5, '平均亮度两两差最小仅 ' + minDiff);
    const w = rows.map((r) => r.warm);
    assert(w[3] === Math.max(...w), 'S4 暖色像素不是最多: ' + w.join(','));
    return '五帧哈希互异；平均亮度 ' + rows.map((r) => r.meanLum).join(' / ') + '（两两差 ≥ ' + minDiff.toFixed(2) + '）；暖色像素 S4=' + w[3] + ' 为五段最高';
  });

  await test('V09', async () => {
    await at(8);
    const tc = await M('region', 120, 1035, 360, 1062, 120);
    const fr = await M('region', 1590, 1035, 1805, 1062, 120);
    const pr = await M('region', 120, 1006, 290, 1016, 100);
    METRICS.v09 = { tc: tc.bright, fr: fr.bright, pr: pr.bright };
    assert(tc.bright >= 200, '时间码区 ' + tc.bright + ' < 200');
    assert(fr.bright >= 150, '帧号区 ' + fr.bright + ' < 150');
    assert(pr.bright >= 300, '进度条区 ' + pr.bright + ' < 300');
    return `t=8s：时间码 ${tc.bright} / 帧号 ${fr.bright} / 进度条 ${pr.bright} 亮像素`;
  });

  /* ======================= F 功能 ======================= */
  await test('F02', async () => {
    await mainPage.evaluate(() => window.__TS__.seek(0));
    await clickAndWaitPhase('#btn-play', 'playing', 5000);
    await mainPage.waitForTimeout(900);
    const s = await snap();
    const st = await mainPage.evaluate(() => window.__TS__.stats());
    assert(s.playing && s.t >= 0.5, 't=' + s.t);
    assert(s.clock === 'audio', 'clock=' + s.clock);
    assert(st.audioState === 'running', 'audioState=' + st.audioState);
    await mainPage.evaluate(() => window.__TS__.seek(95.3));
    await mainPage.waitForFunction(() => document.documentElement.dataset.phase === 'ended', null, { timeout: 6000 });
    const e = await snap();
    assert(e.phase === 'ended' && e.t === 96 && e.frame === 2879, `ended: t=${e.t} frame=${e.frame}`);
    METRICS.f02 = { tAfter900ms: s.t, clock: s.clock };
    return `点 #btn-play → playing（clock=audio，audioState=running），0.9 s 后 t=${s.t.toFixed(2)}；seek(95.3) 后进入 ended：t=96 / frame 2879`;
  });

  await test('F03', async () => {
    // 当前处于 ended：先重播 → 暂停 → 冻结检查 → 再继续
    await clickAndWaitPhase('#btn-play', 'playing', 5000);
    await mainPage.waitForTimeout(400);
    await clickAndWaitPhase('#btn-play', 'paused', 3000);
    const p0 = await snap();
    await mainPage.waitForTimeout(350);
    const p1 = await snap();
    assert(p1.phase === 'paused' && Math.abs(p1.t - p0.t) <= 0.02, `暂停后 t 漂移 ${(p1.t - p0.t).toFixed(3)}`);
    await clickAndWaitPhase('#btn-play', 'playing', 3000);
    await mainPage.waitForTimeout(600);
    const p2 = await snap();
    assert(p2.t - p1.t >= 0.3, '继续后 600 ms 仅前进 ' + (p2.t - p1.t).toFixed(2));
    await clickAndWaitPhase('#btn-play', 'paused', 3000);
    return `暂停后 350 ms 内 Δt=${(p1.t - p0.t).toFixed(3)}（≤0.02）；继续 600 ms 前进 ${(p2.t - p1.t).toFixed(2)} s（≥0.3）`;
  });

  await test('F04', async () => {
    await mainPage.evaluate(() => { const s = document.getElementById('seek'); s.value = '72'; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); });
    let s = await snap();
    const label = await mainPage.evaluate(() => document.getElementById('time-label').textContent);
    assert(s.t === 72 && s.frame === 2160 && s.section === 'bloom', `滑块→ t=${s.t} frame=${s.frame} section=${s.section}`);
    assert(label === '01:12.0 / 01:36.0', 'time-label=' + label);
    await mainPage.keyboard.press('ArrowRight');
    const s2 = await snap();
    assert(Math.abs(s2.t - 73) < 1e-9, 'ArrowRight → t=' + s2.t);
    await mainPage.keyboard.press('ArrowLeft');
    const s3 = await snap();
    assert(Math.abs(s3.t - 72) < 1e-9, 'ArrowLeft → t=' + s3.t);
    await mainPage.evaluate(() => window.__TS__.seek(33.3));
    s = await snap();
    assert(s.frame === 999 && s.section === 'tideline', `seek(33.3)→ frame=${s.frame} section=${s.section}`);
    return `滑块 input → t=72 / frame 2160 / bloom / 时间码「${label}」；→ 键 73、← 键 72；seek(33.3) → frame 999（tideline）`;
  });

  await test('F05', async () => {
    await mainPage.evaluate(() => window.__TS__.seek(30));
    await clickAndWaitPhase('#btn-play', 'playing', 5000);
    const lags = [], clocks = [];
    for (let i = 0; i < 8; i++) {
      const r = await mainPage.evaluate(() => { const s = window.__TS__.snapshot(); return { t: s.t, a: window.__TS__.audioTime(), clock: s.clock }; });
      clocks.push(r.clock);
      lags.push(r.a == null ? NaN : Math.abs(r.t - r.a));
      await mainPage.waitForTimeout(110);
    }
    await clickAndWaitPhase('#btn-play', 'paused', 3000);
    METRICS.f05 = { lags: lags.map((v) => +v.toFixed(4)), clocks };
    assert(clocks.every((c) => c === 'audio'), 'clock 非 audio: ' + clocks.join(','));
    assert(lags.every((v) => Number.isFinite(v)), 'audioTime() 返回 null');
    const sorted = [...lags].sort((a, b) => a - b);
    const med = sorted[Math.floor(sorted.length / 2)], max = sorted[sorted.length - 1];
    assert(med <= 1 / 30, '中位误差 ' + med.toFixed(4) + ' > 1/30');
    assert(max <= 2 / 30, '最大误差 ' + max.toFixed(4) + ' > 2/30');
    return `8 次采样 |t − audioTime|：中位 ${med.toFixed(4)} s（≤1/30=0.0333）、最大 ${max.toFixed(4)} s（≤2/30）；clock=audio`;
  });

  await test('F06', async () => {
    await mainPage.keyboard.press('4');
    let s = await snap();
    assert(s.t === 64 && s.section === 'bloom', "'4' → t=" + s.t + ' ' + s.section);
    await mainPage.keyboard.press('5');
    s = await snap();
    assert(s.t === 80 && s.section === 'ebb', "'5' → t=" + s.t + ' ' + s.section);
    await mainPage.keyboard.press('m');
    s = await snap();
    assert(s.muted === true, "'m' 未静音");
    await mainPage.keyboard.press('m');
    s = await snap();
    assert(s.muted === false, "再按 'm' 未恢复");
    const before = s.t;
    await mainPage.keyboard.press('Space');
    await mainPage.waitForFunction(() => document.documentElement.dataset.phase === 'playing', null, { timeout: 3000 });
    await mainPage.waitForTimeout(350);
    s = await snap();
    assert(s.playing && s.t > before + 0.1, '空格后未前进');
    await mainPage.keyboard.press('Space');
    await mainPage.waitForFunction(() => document.documentElement.dataset.phase === 'paused', null, { timeout: 3000 });
    return "4→bloom(64)、5→ebb(80)、M 静音切换 ✓；空格 playing→paused ✓（0.35 s 前进 " + (s.t - before).toFixed(2) + " s）";
  });

  await test('F07', async () => {
    const p1 = await openPage(BASE + '?t=72');
    await waitReady(p1.page);
    const s1 = await p1.page.evaluate(() => window.__TS__.snapshot());
    assert(s1.t === 72 && s1.phase === 'paused' && s1.frame === 2160 && s1.section === 'bloom', '?t=72 → ' + JSON.stringify({ t: s1.t, phase: s1.phase, frame: s1.frame }));
    await p1.page.close();

    const p2 = await openPage(BASE + '?t=72&autoplay=1');
    await waitReady(p2.page);
    await p2.page.waitForFunction(() => document.documentElement.dataset.phase === 'playing', null, { timeout: 5000 });
    await p2.page.waitForTimeout(600);
    const s2 = await p2.page.evaluate(() => window.__TS__.snapshot());
    assert(s2.playing && s2.t > 72.3 && s2.t < 76, '?autoplay=1 → t=' + s2.t);
    await p2.page.close();

    const p3 = await openPage(BASE + '?q=low');
    await waitReady(p3.page);
    const s3 = await p3.page.evaluate(() => ({ s: window.__TS__.snapshot(), w: document.getElementById('stage').width, h: document.getElementById('stage').height }));
    assert(s3.s.quality === 'low' && s3.w === 960 && s3.h === 540, '?q=low → ' + JSON.stringify({ q: s3.s.quality, w: s3.w, h: s3.h }));
    const h3 = await p3.page.evaluate(() => window.__TS__.pixelHashAt(52));
    assert(typeof h3 === 'string' && h3.length === 8, 'low 画质渲染失败');
    await p3.page.close();

    const errs = [...p1.bucket.consoleErrors, ...p1.bucket.pageErrors, ...p2.bucket.consoleErrors, ...p2.bucket.pageErrors, ...p3.bucket.consoleErrors, ...p3.bucket.pageErrors];
    assert(errs.length === 0, '子页面报错: ' + errs.join(' | '));
    return '?t=72 → t=72/paused/frame 2160；?t=72&autoplay=1 → playing（0.6 s 后 t=' + s2.t.toFixed(2) + '）；?q=low → 960×540 且渲染正常';
  });

  await test('F08', async () => {
    await mainPage.evaluate(() => window.__TS__.seek(20));
    await mainPage.click('#btn-next');
    let s = await snap();
    assert(s.t === 40 && s.section === 'range', '#btn-next → ' + s.t + ' ' + s.section);
    await mainPage.click('#btn-prev');
    s = await snap();
    assert(s.t === 16 && s.section === 'tideline', '#btn-prev → ' + s.t + ' ' + s.section);
    const chips = await mainPage.evaluate(() => document.querySelectorAll('#chips .chip').length);
    assert(chips === 5, 'chips=' + chips);
    await mainPage.click('#chips .chip:nth-child(4)');
    s = await snap();
    const ds = await mainPage.evaluate(() => document.documentElement.dataset.section);
    assert(s.t === 64 && s.section === 'bloom' && ds === 'bloom', 'chip4 → t=' + s.t + ' ' + s.section + ' ds=' + ds);
    return '#btn-next→40（range）、#btn-prev→16（tideline）；5 个 chip，点第 4 个 → t=64 且 data-section=bloom';
  });

  await test('F09', async () => {
    const url = await mainPage.evaluate(() => window.__TS__.exportFrameDataUrl(72));
    assert(url.startsWith('data:image/png;base64,'), '非 PNG dataURL');
    const buf = Buffer.from(url.split(',')[1], 'base64');
    assert(buf.length > 100000, 'PNG 仅 ' + buf.length + ' 字节');
    assert(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a, 'PNG 签名错误');
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    assert(w === 1920 && h === 1080, 'PNG 尺寸 ' + w + '×' + h);
    fs.writeFileSync(path.join(SHOTS, '00_export_t72.png'), buf);

    await mainPage.evaluate(() => window.__TS__.seek(72));
    await mainPage.click('#btn-export');
    await mainPage.waitForTimeout(150);
    const toast = await mainPage.evaluate(() => document.getElementById('toast').textContent);
    assert(toast.includes('已导出') && toast.includes('tidal-spectrum_2160_72.00s.png'), 'toast=' + toast);

    const tmpFrames = path.join(__dirname, '_tmp_frames');
    fs.rmSync(tmpFrames, { recursive: true, force: true });
    const r = spawnSync(process.execPath, ['tools/export-video.mjs', '--from=0', '--to=1', '--no-mp4', '--frames-dir=' + tmpFrames], { cwd: SOLUTION_DIR, encoding: 'utf8', timeout: 180000 });
    const files = fs.existsSync(tmpFrames) ? fs.readdirSync(tmpFrames).filter((f) => f.endsWith('.png')) : [];
    assert(r.status === 0 && files.length === 2, 'export-video.mjs exit=' + r.status + ' files=' + files.length + ' stderr=' + String(r.stderr || '').slice(0, 200));
    fs.rmSync(tmpFrames, { recursive: true, force: true });
    METRICS.f09 = { pngBytes: buf.length, toast: toast.slice(0, 60) };
    return `exportFrameDataUrl(72) → ${Math.round(buf.length / 1024)} KB PNG（${w}×${h}，签名校验通过）；#btn-export → toast「${toast.slice(0, 44)}…」；export-video.mjs 导出 ${files.length} 帧 PNG 序列`;
  });

  await test('F10', async () => {
    const h1 = await mainPage.evaluate(() => window.__TS__.pixelHashAt(8));
    const h1b = await mainPage.evaluate(() => window.__TS__.pixelHashAt(8));
    const h52 = await mainPage.evaluate(() => window.__TS__.pixelHashAt(52));
    const h70 = await mainPage.evaluate(() => window.__TS__.pixelHashAt(70));
    assert(h1 === h1b, '同 t 两次哈希不同: ' + h1 + ' vs ' + h1b);
    assert(new Set([h1, h52, h70]).size === 3, '不同 t 哈希重复: ' + [h1, h52, h70].join(','));
    const p = await openPage(BASE);
    await waitReady(p.page);
    const h1c = await p.page.evaluate(() => window.__TS__.pixelHashAt(8));
    await p.page.close();
    assert(h1c === h1, '重载后 hash(8) 变化: ' + h1c + ' vs ' + h1);
    return `hash(8)=${h1} 两次一致；hash(52)=${h52}、hash(70)=${h70} 互异；新页面重载后 hash(8) 仍为 ${h1c}`;
  });

  /* ======================= Q 定量 ======================= */
  await test('Q01', async () => {
    const fm = await mainPage.evaluate(() => window.__TS__.featuresMeta());
    const st = await mainPage.evaluate(() => window.__TS__.stats());
    const J = JSON.parse(fs.readFileSync(path.join(ROOT, '02_starter/data/track_features.json'), 'utf8'));
    assert(Math.abs(fm.bpm - 120) <= 0.01, 'bpm=' + fm.bpm);
    assert(fm.frames === 2880 && fm.beats === 192 && fm.onsets === 196, JSON.stringify(fm));
    assert(fm.beatFrames === 15 && fm.beatPhaseFrame === 0, 'beatFrames/phase ' + fm.beatFrames + '/' + fm.beatPhaseFrame);
    assert(st.jsonCheck && Math.abs(st.jsonCheck.bpmJson - st.jsonCheck.bpmComputed) < 0.001 && st.jsonCheck.beatsJson === 192 && st.jsonCheck.framesJson === 2880, 'jsonCheck ' + JSON.stringify(st.jsonCheck));
    assert(Math.abs(J.meta.bpm - 120) <= 0.01 && J.meta.beatCount === 192 && J.onsets.length === 196, 'track_features.json 不符');
    METRICS.q01 = { bpm: fm.bpm, jsonCheck: st.jsonCheck };
    return `浏览器内 analyzePcm：bpm=${fm.bpm.toFixed(4)}、frames ${fm.frames}、beats ${fm.beats}、onsets ${fm.onsets}、beatFrames 15、beatPhaseFrame 0；与 track_features.json（bpm ${J.meta.bpm}）一致`;
  });

  await test('Q02', async () => {
    const beats = await mainPage.evaluate(() => window.__TS__.beatTimes());
    assert(beats.length === 192, 'beats=' + beats.length);
    assert(beats[0] === 0 && beats[beats.length - 1] === 95.5, '首/末拍 ' + beats[0] + ' / ' + beats[beats.length - 1]);
    let maxDev = 0;
    for (let i = 1; i < beats.length; i++) maxDev = Math.max(maxDev, Math.abs(beats[i] - beats[i - 1] - 0.5));
    assert(maxDev <= 0.01, '最大间隔偏差 ' + maxDev);
    return `192 个拍点：首 0 / 末 95.5，相邻间隔 0.5 s，最大偏差 ${maxDev.toFixed(5)} s（≤0.01）`;
  });

  await test('Q03', async () => {
    const cases = [[52, 1560], [8, 240], [8.02, 240], [95.9, 2877], [96, 2879], [0, 0], [1 / 30, 1]];
    const got = [];
    for (const [t, f] of cases) {
      const s = await mainPage.evaluate((tt) => window.__TS__.renderAt(tt), t);
      got.push(`${t}→${s.frame}`);
      assert(s.frame === f, `renderAt(${t}) → frame ${s.frame} ≠ ${f}`);
    }
    return 'renderAt 帧号映射：' + got.join('、');
  });

  await test('Q04', async () => {
    const bench = await mainPage.evaluate(() => window.__TS__.benchmark(30));
    const fpsInfo = await mainPage.evaluate(() => window.__TS__.playFps(2.5));
    METRICS.q04 = { bench, fpsInfo };
    assert(bench.submitMedianMs <= 8, 'submitMedianMs=' + bench.submitMedianMs);
    assert(fpsInfo.fps >= 24, 'fps=' + fpsInfo.fps);
    return `benchmark(30)：renderFrame 提交中位 ${bench.submitMedianMs} ms（≤8）、P95 ${bench.submitP95Ms} ms；含光栅刷新中位 ${bench.frameMedianMs} ms；实测播放 ${fpsInfo.fps} fps（${fpsInfo.frames} 帧 / ${fpsInfo.seconds} s，clock=${fpsInfo.clock}）`;
  });

  await test('Q05', async () => {
    await at(52);
    const spec = await mainPage.evaluate(() => window.__TS__.spectrumAt(1560));
    const s = await snap();
    const hs = await M('barHeights');
    const bass = s.energy.bass;
    const pred = spec.map((v) => 18 + Math.pow(Math.min(1, v), 1.25) * 470 * (0.85 + 0.15 * bass));
    const corr = pearson(hs, pred);
    const argH = hs.indexOf(Math.max(...hs)), argP = pred.indexOf(Math.max(...pred));
    const maxDiff = Math.max(...hs.map((h, i) => Math.abs(h - pred[i])));
    METRICS.q05 = { corr: +corr.toFixed(4), argH, argP, maxDiff: +maxDiff.toFixed(2), bass };
    assert(corr >= 0.95, 'Pearson=' + corr.toFixed(4));
    assert(argH === argP, `最高柱下标 实测 ${argH} ≠ 预测 ${argP}`);
    assert(maxDiff <= 25, '最大绝对误差 ' + maxDiff.toFixed(1) + ' px');
    return `t=52s：画布实测 64 柱高 vs 预测式 Pearson=${corr.toFixed(4)}（≥0.95），最高柱下标 ${argH} 一致（spec 峰），最大误差 ${maxDiff.toFixed(1)} px（≤25）；bass=${bass.toFixed(3)}`;
  });

  await test('Q06', async () => {
    const beatMeans = [], offMeans = [];
    for (let k = 0; k < 16; k++) {
      await at(64 + k * 0.5); beatMeans.push(await M('meanAll'));
      await at(64 + k * 0.5 + 0.25); offMeans.push(await M('meanAll'));
    }
    const higher = beatMeans.filter((v, i) => v > offMeans[i]).length;
    METRICS.q06 = { beatMean: +mean(beatMeans).toFixed(2), offMean: +mean(offMeans).toFixed(2), higher };
    assert(higher === 16, '拍点比拍间亮的次数 ' + higher + '/16');
    assert(mean(beatMeans) > mean(offMeans), '均值未高于拍间');
    return `S4 段 16 个拍点帧平均亮度 全部 > 同拍 +0.25 s 帧（16/16）：均值 ${mean(beatMeans).toFixed(2)} vs ${mean(offMeans).toFixed(2)}`;
  });

  /* ======================= 截图（来自画布导出） ======================= */
  const SHOT_LIST = [[8, '01_moonrise_t08'], [24, '02_tideline_t24'], [52, '03_range_t52'], [70, '04_bloom_t70'], [90, '05_ebb_t90']];
  for (const [t, name] of SHOT_LIST) {
    const u = await mainPage.evaluate((tt) => window.__TS__.exportFrameDataUrl(tt), t);
    fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log('截图已写入 ' + SHOTS);

} catch (e) {
  console.error('verify 异常中止: ' + (e && e.stack || e));
  for (const id of ORDER) if (!results.some((r) => r.id === id)) record(id, false, '未执行（前序异常: ' + String(e && e.message || e).slice(0, 200) + '）');
} finally {
  try { if (browser) await browser.close(); } catch (e) { /* ignore */ }
  try { if (server) server.close(); } catch (e) { /* ignore */ }
}

/* ============================ 汇总 / 报告 ============================ */
for (const id of ORDER) if (!results.some((r) => r.id === id)) record(id, false, '未执行');
results.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

const rawScore = results.filter((r) => r.pass).reduce((s, r) => s + r.weight, 0);
const veto = results.some((r) => r.star && !r.pass);
const failed = results.filter((r) => !r.pass);
const score = veto ? Math.min(rawScore, 84) : rawScore;
const pass = !veto && failed.length === 0 && rawScore >= 85;
const byGroup = {};
for (const id of ORDER) {
  const g = id[0]; const r = RUBRIC[id];
  byGroup[g] = byGroup[g] || { items: 0, weight: 0, passedWeight: 0, passed: 0 };
  byGroup[g].items++; byGroup[g].weight += r.w;
  const res = results.find((x) => x.id === id);
  if (res && res.pass) { byGroup[g].passedWeight += r.w; byGroup[g].passed++; }
}
const report = {
  tool: 'tidal-spectrum verify.mjs',
  title: '《潮汐频谱 TIDAL SPECTRUM》自动验收报告',
  generatedAt: new Date().toISOString(),
  node: process.version,
  browser: path.basename(exePath || ''),
  browserVersion,
  headless: !process.env.VERIFY_HEADFUL,
  durationMs: Date.now() - duration0,
  passLine: 85,
  scoreRule: '加权分 = Σ(通过项权重)，满分 100；星标（★）关键项任一失败 → 一票否决（score 记 ≤ 84）',
  items: results,
  summary: { total: results.length, passed: results.length - failed.length, failed: failed.length, rawScore, score, veto, pass, byGroup },
  metrics: METRICS
};
fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');

console.log('\n================ 汇总 ================');
console.log('条目 ' + (results.length - failed.length) + '/' + results.length + ' 通过；加权分 ' + rawScore + '/100' + (veto ? '（★ 一票否决）' : '') + '；通过线 85 → ' + (pass ? 'PASS' : 'FAIL'));
console.log('分组：' + Object.entries(byGroup).map(([g, v]) => `${g} ${v.passed}/${v.items} 项 ${v.passedWeight}/${v.weight} 分`).join('；'));
if (failed.length) console.log('未通过：' + failed.map((f) => f.id + ' ' + f.detail).join('\n         '));
console.log('报告：' + REPORT_PATH);
process.exit(pass ? 0 : 1);