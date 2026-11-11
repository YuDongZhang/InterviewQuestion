#!/usr/bin/env node
/**
 * 长截图分段：Edge headless + CDP
 * 用法：node crop-long.cjs <图片绝对路径> <总高> <段高> <输出前缀> [起始y]
 * 产物：<前缀>0.png、<前缀>1.png ...
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9340 + Math.floor(Math.random() * 40);

const imgPath = process.argv[2];
const totalH = parseInt(process.argv[3] || '0', 10);
const segH = parseInt(process.argv[4] || '1400', 10);
const outPrefix = process.argv[5];
const startY = parseInt(process.argv[6] || '0', 10);
const IMG_W = 1080;

if (!imgPath || !outPrefix) {
  console.error('用法：node crop-long.cjs <图片> <总高> <段高> <输出前缀> [起始y]');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = (u) =>
  new Promise((res, rej) => {
    http
      .get(u, (r) => {
        let d = '';
        r.on('data', (c) => (d += c));
        r.on('end', () => {
          try {
            res(JSON.parse(d));
          } catch (e) {
            rej(e);
          }
        });
      })
      .on('error', rej);
  });

const fileUrl =
  'file:///' + imgPath.replace(/\\/g, '/').replace(/ /g, '%20');

(async () => {
  const prof = path.resolve('C:/Users/W10206/AppData/Local/Temp/wb-ocr/edge-crop-' + Date.now());
  const proc = spawn(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--allow-file-access-from-files',
      '--remote-debugging-port=' + PORT,
      '--user-data-dir=' + prof,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let t = null;
  for (let i = 0; i < 50; i++) {
    await sleep(300);
    try {
      const l = await getJson(`http://127.0.0.1:${PORT}/json/list`);
      t = l.find((x) => x.type === 'page');
      if (t) break;
    } catch (e) {}
  }
  if (!t) {
    console.error('未找到调试目标');
    proc.kill();
    process.exit(1);
  }

  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0;
  const pend = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) {
      pend.get(m.id)(m);
      pend.delete(m.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      pend.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: IMG_W,
    height: segH,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const html =
    '<html><head><style>*{margin:0;padding:0}body{margin:0;background:#fff}' +
    'img{display:block;width:' + IMG_W + 'px;height:auto}</style></head>' +
    '<body><img src="' + fileUrl + '"></body></html>';
  const htmlPath = path.resolve(
    'C:/Users/W10206/AppData/Local/Temp/wb-ocr/cropview-' + Date.now() + '.html'
  );
  fs.writeFileSync(htmlPath, html, 'utf8');

  await send('Page.navigate', { url: 'file:///' + htmlPath.replace(/\\/g, '/') });
  await sleep(1500);

  const info = await send('Runtime.evaluate', {
    expression:
      "(()=>{const i=document.querySelector('img');return JSON.stringify({w:i.naturalWidth,h:i.naturalHeight})})()",
    returnByValue: true,
  });
  const nat = JSON.parse(info.result.result.value);
  const H = totalH || nat.h;
  console.log('图片实际尺寸 ' + nat.w + 'x' + nat.h + '，本次处理高度 ' + H);

  const n = Math.ceil((H - startY) / segH);
  for (let i = 0; i < n; i++) {
    const y = startY + i * segH;
    await send('Runtime.evaluate', { expression: `window.scrollTo(0, ${y})` });
    await sleep(320);
    const real = await send('Runtime.evaluate', {
      expression: 'Math.round(window.scrollY)',
      returnByValue: true,
    });
    const sy = real.result.result.value;
    const h = Math.min(segH, H - sy);
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: sy, width: IMG_W, height: h, scale: 1 },
    });
    const out = outPrefix + i + '.png';
    fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
    console.log(out + '  y=' + sy + ' h=' + h);
  }

  ws.close();
  proc.kill();
  process.exit(0);
})().catch((e) => {
  console.error('失败：' + e.message);
  process.exit(1);
});
