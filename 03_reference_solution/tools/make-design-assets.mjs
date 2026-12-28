#!/usr/bin/env node
/* make-design-assets.mjs —— 生成 02_starter/design 下的参考帧与设计总览板
 * ---------------------------------------------------------------------------
 * 产物：
 *   02_starter/design/reference/01_moonrise.png       t=8 s  (1920×1080)
 *   02_starter/design/reference/02_tideline.png       t=24 s (1920×1080)
 *   02_starter/design/reference/03_spectrum_range.png t=52 s (1920×1080)
 *   02_starter/design/reference/04_bloom_ebb.png      t=70 上 / t=90 下 拼版 (1920×1080)
 *   02_starter/design/design_reference.png            设计总览板 (1920×1080)
 * 做法：无头浏览器打开 03_reference_solution/index.html，__TS__.exportFrameDataUrl(t) 取帧，
 *       在浏览器内用 <canvas> 拼版 → toDataURL → 写文件。
 * 用法：cd 03_reference_solution && node tools/make-design-assets.mjs
 * ---------------------------------------------------------------------------
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOLUTION_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(SOLUTION_DIR, '..');
const DESIGN_DIR = path.join(ROOT, '02_starter', 'design');
const REF_DIR = path.join(DESIGN_DIR, 'reference');

async function loadPlaywright() {
  try { const m = await import('playwright-core'); if (m && m.chromium) return m; if (m && m.default && m.default.chromium) return m.default; } catch (e) { /* 继续找 */ }
  const local = path.join(SOLUTION_DIR, 'verify', 'node_modules', 'playwright-core', 'index.js');
  if (fs.existsSync(local)) { const m = await import(pathToFileURL(local).href); return m.chromium ? m : (m.default || m); }
  console.error('未找到 playwright-core：请先在 03_reference_solution/verify 执行 npm install');
  process.exit(2);
}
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
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.wav': 'audio/wav' };
function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const fp = path.normalize(path.join(ROOT, urlPath));
        if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.writeHead(500); res.end(); }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

/* ============================ 浏览器内拼版函数（在页面里执行） ============================ */
function composeInPage(payload) {
  const { frames, mode } = payload;
  const load = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
  const roundRect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const FONT = '"Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif';
  const MONO = '"Consolas", "Cascadia Mono", monospace';

  if (mode === 'bloom_ebb') {
    return (async () => {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
      const a = await load(frames.t70), b = await load(frames.t90);
      x.drawImage(a, 0, 0, 1920, 540); x.drawImage(b, 0, 540, 1920, 540);
      x.fillStyle = '#35e0d0'; x.fillRect(0, 538, 1920, 4);
      const tag = (txt, px, py) => {
        x.font = '600 26px ' + FONT; const w = x.measureText(txt).width + 32;
        x.fillStyle = 'rgba(3,8,18,0.72)'; roundRect(x, px, py, w, 44, 10); x.fill();
        x.fillStyle = '#eaf6ff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(txt, px + 16, py + 23);
      };
      tag('04 爆发 BLOOM · t=70.0 s', 28, 22); tag('05 退潮 EBB · t=90.0 s', 28, 562);
      return c.toDataURL('image/png');
    })();
  }

  if (mode === 'board') {
    return (async () => {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
      x.fillStyle = '#05070d'; x.fillRect(0, 0, 1920, 1080);
      // 头部
      x.textBaseline = 'alphabetic'; x.textAlign = 'left';
      x.fillStyle = '#eef7ff'; x.font = '700 42px ' + FONT; x.fillText('潮汐频谱 TIDAL SPECTRUM · 设计参考板 DESIGN REFERENCE', 72, 78);
      x.fillStyle = '#7f9bbd'; x.font = '400 22px ' + FONT; x.fillText('1920×1080 · 30 fps · 96 s · 2880 帧 · 120 BPM · A 小调 · Canvas 2D 零依赖 · 五段式音乐可视化', 72, 116);
      x.fillStyle = '#7f9bbd'; x.font = '400 20px ' + MONO; x.textAlign = 'right'; x.fillText('v1.0.0 · 2026', 1848, 78); x.textAlign = 'left';

      const TW = 576, TH = 324, GAP = 24, X0 = 72, Y1 = 150, Y2 = 514;
      const items = [
        [frames.t8, '01 月升 MOONRISE · t=8s', X0, Y1], [frames.t24, '02 潮线 TIDELINE · t=24s', X0 + TW + GAP, Y1], [frames.t52, '03 频谱山脉 SPECTRUM RANGE · t=52s', X0 + 2 * (TW + GAP), Y1],
        [frames.t70, '04 爆发 BLOOM · t=70s', X0, Y2], [frames.t90, '05 退潮 EBB · t=90s', X0 + TW + GAP, Y2]
      ];
      for (const [url, label, px, py] of items) {
        const im = await load(url);
        x.drawImage(im, px, py, TW, TH);
        x.strokeStyle = 'rgba(53,224,208,0.35)'; x.lineWidth = 1.5; x.strokeRect(px + 0.75, py + 0.75, TW - 1.5, TH - 1.5);
        x.fillStyle = '#cfe8ff'; x.font = '500 21px ' + FONT; x.fillText(label, px + 2, py + TH + 28);
      }
      // 右下：调色板 + 字号
      const PX = X0 + 2 * (TW + GAP), PY = Y2;
      x.fillStyle = '#0b1322'; roundRect(x, PX, PY, TW, TH + 44, 12); x.fill();
      x.fillStyle = '#eef7ff'; x.font = '600 22px ' + FONT; x.fillText('调色板 PALETTE', PX + 20, PY + 34);
      const cols = ['#03060e', '#071226', '#0a1c36', '#35e0d0', '#3f8cff', '#ffb454', '#ff5d73', '#7a5cff', '#eef7ff', '#7f9bbd'];
      for (let i = 0; i < cols.length; i++) {
        const cx = PX + 20 + (i % 5) * 108, cy = PY + 50 + Math.floor(i / 5) * 66;
        x.fillStyle = cols[i]; roundRect(x, cx, cy, 96, 40, 6); x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 1; x.stroke();
        x.fillStyle = '#7f9bbd'; x.font = '400 15px ' + MONO; x.fillText(cols[i], cx, cy + 56);
      }
      x.fillStyle = '#eef7ff'; x.font = '600 20px ' + FONT; x.fillText('字号阶梯 TYPE', PX + 20, PY + 196);
      x.fillStyle = '#cfe8ff'; x.font = '700 34px ' + FONT; x.fillText('潮汐', PX + 20, PY + 236);
      x.fillStyle = '#7f9bbd'; x.font = '400 16px ' + MONO; x.fillText('片名 120 · 副标 34 · 字幕 84/32', PX + 96, PY + 224);
      x.fillText('HUD 24–26 · 时间码 24m · 帧号 22m', PX + 20, PY + 264);
      x.fillStyle = '#35e0d0'; x.font = '500 16px ' + MONO; x.fillText('h = 18 + spec^1.25·470·(0.85+0.15·bass)', PX + 20, PY + 292);

      // 底部：时间轴
      const TY = 962, TX0 = 72, TX1 = 1848, TWd = TX1 - TX0;
      const secs = [['01 月升 MOONRISE', 0, 16, '#9fe8ff'], ['02 潮线 TIDELINE', 16, 40, '#35e0d0'], ['03 频谱山脉 SPECTRUM RANGE', 40, 64, '#ffb454'], ['04 爆发 BLOOM', 64, 80, '#ff5d73'], ['05 退潮 EBB', 80, 96, '#7a5cff']];
      for (const [name, a, b, col] of secs) {
        const sx = TX0 + TWd * a / 96, sw = TWd * (b - a) / 96;
        x.fillStyle = col; x.globalAlpha = 0.85; roundRect(x, sx + 2, TY, sw - 4, 34, 6); x.fill(); x.globalAlpha = 1;
        x.fillStyle = '#05070d'; x.font = '700 17px ' + FONT; x.textBaseline = 'middle'; x.fillText(name, sx + 12, TY + 18);
        x.fillStyle = '#7f9bbd'; x.font = '400 15px ' + MONO; x.fillText(a + '–' + b + ' s', sx + sw - 74, TY + 54);
      }
      x.fillStyle = '#7f9bbd'; x.font = '400 17px ' + FONT; x.textBaseline = 'alphabetic'; x.fillText('时间轴 0–96 s（拍 = 0.5 s = 15 帧 · 小节 = 2 s = 60 帧 · 48 小节）', TX0, 1052);
      x.textAlign = 'right'; x.fillText('参考帧由 03_reference_solution 参考成品导出 · 仅作设计对照', TX1, 1052);
      return c.toDataURL('image/png');
    })();
  }
  throw new Error('unknown mode ' + mode);
}

/* ============================ 主流程 ============================ */
const t0 = Date.now();
const { chromium } = await loadPlaywright();
const exe = findBrowser();
if (!exe) { console.error('未找到 Edge/Chrome，请设置 CHROME_PATH'); process.exit(2); }
const { server, port } = await startServer();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
page.on('pageerror', (e) => console.error('[pageerror]', e.message));

try {
  await page.goto(`http://127.0.0.1:${port}/03_reference_solution/index.html?t=0`);
  await page.waitForFunction(() => window.__TS__ && window.__TS__.ready === true, null, { timeout: 90000 });
  const frames = {};
  for (const t of [8, 24, 52, 70, 90]) frames['t' + t] = await page.evaluate((tt) => window.__TS__.exportFrameDataUrl(tt), t);

  fs.mkdirSync(REF_DIR, { recursive: true });
  const writeUrl = (fp, url) => { fs.writeFileSync(fp, Buffer.from(url.split(',')[1], 'base64')); console.log('WROTE', path.relative(ROOT, fp), fs.statSync(fp).size); };

  writeUrl(path.join(REF_DIR, '01_moonrise.png'), frames.t8);
  writeUrl(path.join(REF_DIR, '02_tideline.png'), frames.t24);
  writeUrl(path.join(REF_DIR, '03_spectrum_range.png'), frames.t52);
  writeUrl(path.join(REF_DIR, '04_bloom_ebb.png'), await page.evaluate(composeInPage, { frames, mode: 'bloom_ebb' }));
  writeUrl(path.join(DESIGN_DIR, 'design_reference.png'), await page.evaluate(composeInPage, { frames, mode: 'board' }));
} catch (e) {
  console.error('生成失败：', e && e.stack || e);
  process.exitCode = 1;
} finally {
  await browser.close(); server.close();
  console.log('done in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}