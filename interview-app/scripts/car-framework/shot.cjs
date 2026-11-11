/**
 * 真实浏览器截图：目检单课观感
 * 用法：node scripts/car-framework/shot.cjs s4-12 1440
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9334;
const PAGE = 'file:///' + path.resolve(__dirname, '../../public/car-framework/index.html').replace(/\\/g, '/');
const LESSON = process.argv[2] || 's4-12';
const WIDTH = parseInt(process.argv[3] || '1440', 10);
const OUT = path.resolve(__dirname, `../../.tmp-shot-${LESSON}-${WIDTH}.png`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = (url) => new Promise((res, rej) => {
  http.get(url, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
});

(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.resolve(__dirname, '../../.tmp-edge-shot'), 'about:blank'], { stdio: 'ignore' });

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

  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: PAGE });
  await sleep(1200);
  await send('Runtime.evaluate', {
    expression: `history.replaceState(null,'','#${LESSON}');window.dispatchEvent(new HashChangeEvent('hashchange'));`,
  });
  await sleep(700);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  const data = shot.result && shot.result.data;
  if (!data) { console.error('截图失败', JSON.stringify(shot).slice(0, 300)); proc.kill(); process.exit(1); }
  fs.writeFileSync(OUT, Buffer.from(data, 'base64'));
  console.log('已保存：' + OUT);
  ws.close(); proc.kill(); process.exit(0);
})().catch((e) => { console.error('失败：', e.message); process.exit(1); });
