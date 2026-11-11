/**
 * 真实浏览器多宽度实测：验证流程动画不会横向溢出、一屏能看完
 * 用 Edge headless + CDP（Node 22 内置 WebSocket）
 */
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const PAGE = 'file:///' + path.resolve(__dirname, '../../public/car-framework/index.html').replace(/\\/g, '/');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { reject(new Error('bad json: ' + d.slice(0, 200))); }
      });
    }).on('error', reject);
  });
}

(async () => {
  const proc = spawn(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + path.resolve(__dirname, '../../.tmp-edge-profile'),
    PAGE,
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    try {
      const list = await getJson(`http://127.0.0.1:${PORT}/json/list`);
      target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (target) break;
    } catch (e) { /* 还没起来 */ }
  }
  if (!target) { console.error('无法连接 Edge'); proc.kill(); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let msgId = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));

  await send('Page.enable');
  await send('Runtime.enable');

  // 显式导航到本地页面（新标签页可能是 about:blank）
  await send('Page.navigate', { url: PAGE });
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    const u = await send('Runtime.evaluate', { expression: 'location.href', returnByValue: true });
    const href = u.result && u.result.result && u.result.result.value;
    if (href && href.indexOf('car-framework') >= 0) break;
  }
  await sleep(600);

  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (!r.result) throw new Error('CDP 错误：' + JSON.stringify(r.error) + ' / expr 头：' + expr.slice(0, 80));
    if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result.result.value;
  };

  // 被测课：步数最多的几课
  const CASES = [
    { id: 's4-12', name: '事件分发（10 步）' },
    { id: 's3-15', name: 'SystemServer（10 步）' },
    { id: 's4-08', name: 'InputReader（9 步）' },
    { id: 's2-01', name: 'Binder 开篇（短流程对照）' },
    { id: 's4-24', name: 'ACTION_CANCEL（7 步）' },
    { id: 's9-11', name: '切片发送（7 步，新阶段）' },
    { id: 's9-32', name: '音频框架（6 步，新阶段）' },
  ];
  const WIDTHS = [1440, 1200, 1024, 900, 760, 420];

  const rows = [];
  for (const w of WIDTHS) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: w, height: 900, deviceScaleFactor: 1, mobile: w <= 480,
    });
    for (const c of CASES) {
      const r = await evaluate(`(async () => {
        history.replaceState(null, '', '#${c.id}');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
        await new Promise(r => setTimeout(r, 300));
        const doc = document.documentElement;
        const card = document.querySelector('.flow-box');
        const svg = document.querySelector('.flow-box svg');
        const nodes = document.querySelectorAll('.demo-node').length;
        const cap = document.querySelector('.flow-caption');
        const horiz = doc.scrollWidth - doc.clientWidth;
        const cardOver = card ? card.scrollWidth - card.clientWidth : null;
        // 检查所有节点矩形是否在 svg viewBox 内
        let outCount = 0, rowsSeen = new Set(), svgH = 0;
        if (svg) {
          const vb = svg.viewBox.baseVal;
          svgH = Math.round(vb.height);
          svg.querySelectorAll('.demo-node').forEach(n => {
            const b = n.getBBox();
            if (b.x < -0.5 || b.x + b.width > vb.width + 0.5 || b.y < -0.5 || b.y + b.height > vb.height + 0.5) outCount++;
            rowsSeen.add(Math.round(b.y));
          });
        }
        return {
          docOverflowX: horiz, cardOverflowX: cardOver, nodes, nodeOutsideSvg: outCount,
          svgHeight: svgH, rows: rowsSeen.size,
          capHasDesc: cap ? !!cap.querySelector('.cap-desc') : false,
        };
      })()`.replace('${c.id}', c.id));
      rows.push({ w, id: c.id, name: c.name, ...r });
    }
  }

  // 顺带量一下整页高度与主流宽度下的首屏信息
  const summary = await evaluate(`(() => {
    const doc = document.documentElement;
    return { docHeight: doc.scrollHeight, hasFlowCaption: !!document.querySelector('.flow-caption') };
  })()`);

  console.log('宽度   课程            节点  行数  SVG高  文档横向溢出  卡片横向溢出  出界节点  说明行');
  console.log('-'.repeat(94));
  let bad = 0;
  for (const r of rows) {
    const okX = r.docOverflowX <= 0 && (r.cardOverflowX === null || r.cardOverflowX <= 0);
    const okN = r.nodeOutsideSvg === 0;
    if (!okX || !okN || r.nodes === 0) bad++;
    console.log(
      String(r.w).padEnd(6) +
      r.id.padEnd(16) +
      String(r.nodes).padEnd(6) +
      String(r.rows).padEnd(5) +
      String(r.svgHeight).padEnd(7) +
      String(r.docOverflowX).padEnd(14) +
      String(r.cardOverflowX).padEnd(14) +
      String(r.nodeOutsideSvg).padEnd(10) +
      (r.capHasDesc ? '有' : '无') +
      (okX && okN && r.nodes > 0 ? '' : '   ← 异常')
    );
  }
  console.log('-'.repeat(94));
  console.log('异常行数：' + bad + (bad === 0 ? '（全部通过：无横向滚动、节点无出界）' : ''));

  ws.close();
  proc.kill();
  process.exit(bad === 0 ? 0 : 2);
})().catch((e) => { console.error('失败：', e.message); process.exit(1); });
