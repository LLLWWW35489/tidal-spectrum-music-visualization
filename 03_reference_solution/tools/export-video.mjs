#!/usr/bin/env node
/* export-video.mjs —— 《潮汐频谱》逐帧 PNG 序列 + MP4 合成脚本
 * ---------------------------------------------------------------------------
 * 做什么：无头浏览器打开 03_reference_solution/index.html，逐帧调用 __TS__.exportFrameDataUrl(t)
 *         把 1920×1080@30fps 的 2880 帧写成 PNG 序列；若本机有 ffmpeg，再与 02_starter/audio/tidal.wav
 *         合成 MP4（H.264 + AAC）。
 *
 * 用法（在 03_reference_solution 目录下）：
 *   node tools/export-video.mjs                       # 全片：PNG 序列 → export/frames → export/tidal_spectrum_1080p30.mp4
 *   node tools/export-video.mjs --from=0 --to=29      # 只导前 30 帧（冒烟）
 *   node tools/export-video.mjs --no-mp4              # 只导 PNG 序列
 *   node tools/export-video.mjs --frames-dir=export/frames --out=export/tidal.mp4 --crf=18 --keep-frames
 *
 * 依赖：Node ≥ 18、playwright-core（优先用 verify/node_modules 里那份）、系统 Edge/Chrome、ffmpeg（可选，合成 MP4 用）
 * 退出码：0 成功；2 参数/环境错误；3 PNG 序列已导出但未找到 ffmpeg（无法合成 MP4）
 * ---------------------------------------------------------------------------
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOLUTION_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(SOLUTION_DIR, '..');

/* ------------------------------ 参数 ------------------------------ */
const args = {};
for (const a of process.argv.slice(2)) {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  if (m) args[m[1]] = m[2] === undefined ? true : m[2];
}
const FPS = 30, TOTAL = 2880;
const from = args.from !== undefined ? Math.max(0, parseInt(args.from, 10) || 0) : 0;
const to = args.to !== undefined ? Math.min(TOTAL - 1, parseInt(args.to, 10) || 0) : TOTAL - 1;
const step = Math.max(1, parseInt(args.step || '1', 10));
const framesDir = path.resolve(SOLUTION_DIR, String(args['frames-dir'] || 'export/frames'));
const outMp4 = path.resolve(SOLUTION_DIR, String(args.out || 'export/tidal_spectrum_1080p30.mp4'));
const crf = String(args.crf || '18');
const noMp4 = !!args['no-mp4'];
if (from > to) { console.error('参数错误：--from > --to'); process.exit(2); }

/* ------------------------------ 找 playwright-core ------------------------------ */
async function loadPlaywright() {
  try { const m = await import('playwright-core'); if (m && m.chromium) return m; if (m && m.default && m.default.chromium) return m.default; } catch (e) { /* 继续找 */ }
  const local = path.join(SOLUTION_DIR, 'verify', 'node_modules', 'playwright-core', 'index.js');
  if (fs.existsSync(local)) { const m = await import(pathToFileURL(local).href); return m.chromium ? m : (m.default || m); }
  console.error('未找到 playwright-core：请先在 03_reference_solution/verify 执行 npm install（不会下载浏览器，复用系统 Edge/Chrome）');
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

function hasFfmpeg() {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  return r.status === 0;
}

/* ------------------------------ 主流程 ------------------------------ */
const t0 = Date.now();
const { chromium } = await loadPlaywright();
const exe = findBrowser();
if (!exe) { console.error('未找到 Edge/Chrome 浏览器，请设置 CHROME_PATH'); process.exit(2); }
const { server, port } = await startServer();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
page.on('pageerror', (e) => console.error('[pageerror]', e.message));

try {
  await page.goto(`http://127.0.0.1:${port}/03_reference_solution/index.html?t=0`);
  await page.waitForFunction(() => window.__TS__ && window.__TS__.ready === true, null, { timeout: 90000 });
  fs.mkdirSync(framesDir, { recursive: true });

  const list = [];
  for (let f = from; f <= to; f += step) list.push(f);
  console.log(`导出 PNG 序列：帧 ${from}..${to}（step ${step}，共 ${list.length} 帧）→ ${framesDir}`);

  const CHUNK = 24;
  let written = 0;
  for (let i = 0; i < list.length; i += CHUNK) {
    const chunk = list.slice(i, i + CHUNK);
    const urls = await page.evaluate((frames) => frames.map((f) => window.__TS__.exportFrameDataUrl(f / 30)), chunk);
    for (let k = 0; k < chunk.length; k++) {
      const b64 = urls[k].split(',')[1];
      const name = 'frame_' + String(chunk[k]).padStart(5, '0') + '.png';
      fs.writeFileSync(path.join(framesDir, name), Buffer.from(b64, 'base64'));
      written++;
    }
    if (written % (CHUNK * 4) === 0 || i + CHUNK >= list.length) {
      process.stdout.write(`  ${written}/${list.length} 帧  ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
    }
  }
  console.log(`PNG 序列完成：${written} 帧，${((Date.now() - t0) / 1000).toFixed(1)}s`);

  if (noMp4 || step !== 1 || from !== 0 || to !== TOTAL - 1) {
    if (!noMp4) console.log('（非全片范围，跳过 MP4 合成；全片请用默认参数运行）');
    await browser.close(); server.close();
    process.exit(0);
  }

  if (!hasFfmpeg()) {
    console.error('未找到 ffmpeg（PATH 中）：PNG 序列已导出，可用以下命令手工合成 MP4：');
    console.error(`  ffmpeg -y -framerate 30 -i "${path.join(framesDir, 'frame_%05d.png')}" -i "${path.join(ROOT, '02_starter', 'audio', 'tidal.wav')}" ` +
      `-c:v libx264 -preset medium -crf ${crf} -pix_fmt yuv420p -c:a aac -b:a 192k -shortest "${outMp4}"`);
    await browser.close(); server.close();
    process.exit(3);
  }

  fs.mkdirSync(path.dirname(outMp4), { recursive: true });
  const ff = ['-y', '-framerate', String(FPS), '-start_number', '0', '-i', path.join(framesDir, 'frame_%05d.png'),
    '-i', path.join(ROOT, '02_starter', 'audio', 'tidal.wav'),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outMp4];
  console.log('ffmpeg ' + ff.join(' '));
  execFileSync('ffmpeg', ff, { stdio: 'inherit' });
  console.log('MP4 完成：' + outMp4);
  if (!args['keep-frames']) { fs.rmSync(framesDir, { recursive: true, force: true }); console.log('已清理 PNG 序列（--keep-frames 可保留）'); }
} finally {
  try { await browser.close(); } catch (e) { /* ignore */ }
  try { server.close(); } catch (e) { /* ignore */ }
}