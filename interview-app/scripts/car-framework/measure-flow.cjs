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

  // 被测课：自动从 course.json 挑「最危险」的课
  //   ① 步骤最多的（节点多易挤）  ② 单步标题最长的（文字长易溢出）
  //   ③ 步骤最少的（短流程做对照） 保证每个阶段都被抽到至少一课
  const fs = require('fs');
  const course = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '../../public/car-framework/course.json'), 'utf8')
  );
  const flat = course.stages.flatMap((s) =>
    s.lessons.map((l) => ({
      id: l.id,
      stage: s.no,
      steps: (l.steps || []).length,
      maxTitle: Math.max(0, ...(l.steps || []).map((x) => (x.t || '').length)),
    }))
  );
  const picked = new Map();
  const add = (l, why) => {
    if (!l || picked.has(l.id)) return;
    picked.set(l.id, { id: l.id, name: l.steps + ' 步 / 最长标题 ' + l.maxTitle + ' 字（' + why + '）' });
  };
  flat
    .slice()
    .sort((a, b) => b.steps - a.steps)
    .slice(0, 6)
    .forEach((l) => add(l, '步骤最多'));
  flat
    .slice()
    .sort((a, b) => b.maxTitle - a.maxTitle)
    .slice(0, 5)
    .forEach((l) => add(l, '标题最长'));
  // 每个阶段挑一课步数最多的，确保 15 个阶段全覆盖
  for (const s of course.stages) {
    const best = s.lessons
      .map((l) => ({ id: l.id, steps: (l.steps || []).length, maxTitle: Math.max(0, ...(l.steps || []).map((x) => (x.t || '').length)) }))
      .sort((a, b) => b.steps - a.steps)[0];
    add(best, '阶段 ' + s.no + ' 代表');
  }
  flat
    .slice()
    .sort((a, b) => a.steps - b.steps)
    .slice(0, 1)
    .forEach((l) => add(l, '短流程对照'));
  const CASES = [...picked.values()];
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
        // 溢出时定位最宽的几个元素，直接告诉我们是谁把页面撑开了
        // 注意：被 overflow 容器裁剪的元素（如顶部可横向滚动的阶段条）不算，
        // 它们的矩形本来就会跑到视口外，属于设计内行为
        let off = [];
        if (horiz > 0) {
          const cw = doc.clientWidth;
          const clipped = (el) => {
            let p = el.parentElement;
            while (p && p !== document.body) {
              const ox = getComputedStyle(p).overflowX;
              if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return true;
              p = p.parentElement;
            }
            return false;
          };
          document.querySelectorAll('body *').forEach(el => {
            const b = el.getBoundingClientRect();
            if (b.width === 0 || b.height === 0) return;
            const over = Math.round(b.right - cw);
            if (over <= 1) return;
            if (clipped(el)) return;
            off.push({
              tag: el.tagName.toLowerCase(),
              cls: (el.getAttribute('class') || '').slice(0, 46),
              over, w: Math.round(b.width),
              txt: (el.textContent || '').trim().slice(0, 40).replace(/\\s+/g, ' '),
            });
          });
          off.sort((a, b) => b.over - a.over);
          off = off.slice(0, 3);
        }
        return {
          docOverflowX: horiz, cardOverflowX: cardOver, nodes, nodeOutsideSvg: outCount,
          svgHeight: svgH, rows: rowsSeen.size, offenders: off,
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
  // 溢出定位：把撑开页面的元素列出来
  const withOff = rows.filter((r) => r.offenders && r.offenders.length);
  if (withOff.length) {
    console.log('\n溢出定位（最右侧越界的元素）：');
    for (const r of withOff) {
      console.log('  ' + r.w + 'px / ' + r.id + '：');
      r.offenders.forEach((o) =>
        console.log('    <' + o.tag + ' class="' + o.cls + '"> 越界 ' + o.over + 'px，宽 ' + o.w + 'px，文本「' + o.txt + '」')
      );
    }
  }

  ws.close();
  proc.kill();
  process.exit(bad === 0 ? 0 : 2);
})().catch((e) => { console.error('失败：', e.message); process.exit(1); });
