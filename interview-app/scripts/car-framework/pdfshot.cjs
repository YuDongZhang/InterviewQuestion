/**
 * 把 PDF 指定页渲染成 PNG（用 Edge headless 自带 PDF 阅读器）
 * 用法：node pdfshot.cjs <pdf路径> <页码> <输出png> [宽度]
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9341;
const PDF = path.resolve(process.argv[2]);
const PAGE = process.argv[3] || '1';
const OUT = path.resolve(process.argv[4] || './page.png');
const WIDTH = parseInt(process.argv[5] || '1240', 10);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = (url) => new Promise((res, rej) => {
  http.get(url, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
});

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run',
    '--allow-file-access-from-files', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + path.resolve(__dirname, '../../.tmp-edge-pdf'), 'about:blank'], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    try { const l = await getJson(`http://127.0.0.1:${PORT}/json/list`); target = l.find((t) => t.type === 'page'); if (target) break; } catch (e) {}
  }
  if (!target) { console.error('无法连接'); proc.kill(); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 1754, deviceScaleFactor: 1.5, mobile: false });
  const url = 'file:///' + PDF.replace(/\\/g, '/') + '#page=' + PAGE + '&zoom=page-width';
  await send('Page.navigate', { url });
  await sleep(3500);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const data = shot.result && shot.result.data;
  if (!data) { console.error('截图失败', JSON.stringify(shot).slice(0, 200)); proc.kill(); process.exit(1); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(data, 'base64'));
  console.log('已保存 ' + OUT + '  ' + (fs.statSync(OUT).size / 1024).toFixed(0) + 'KB');
  ws.close(); proc.kill(); process.exit(0);
})().catch((e) => { console.error('失败：', e.message); process.exit(1); });
