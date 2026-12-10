/* 把 scripts/ai-course/course.json 生成成纯静态网页：
     public/ai-course/index.html   首页（章节目录）
     public/ai-course/ch1..chN.html  每章一页，课是 <details>，内容直接写在 HTML 里
   页面运行时不再加载任何数据文件，所以打开就是内容。
   改了 course.json 后执行： node scripts/ai-course/build-pages.cjs */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(__dirname, 'course.json');
const OUT = path.join(ROOT, 'public', 'ai-course');

const DATA = JSON.parse(fs.readFileSync(SRC, 'utf8'));

// ---------------- 基础工具 ----------------
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clip(s, n) {
  s = String(s || '');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// 估算文字宽度：中文字约一个字宽，ASCII 约 0.6 个
function textW(s, size) {
  size = size || 10.5;
  let w = 0;
  for (const ch of String(s || '')) {
    w += /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? size : size * 0.6;
  }
  return w;
}

// 按像素宽度折行，最多 maxLines 行；超出的部分在最后一行截断成省略号
function wrap(s, maxW, size, maxLines) {
  const chars = Array.from(String(s || ''));
  const lines = [];
  let cur = '', curW = 0;
  for (const ch of chars) {
    const w = textW(ch, size);
    if (cur && curW + w > maxW) { lines.push(cur); cur = ''; curW = 0; }
    cur += ch; curW += w;
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const keep = lines.slice(0, maxLines - 1);
  const ellW = textW('…', size);
  let acc = '', accW = 0;
  for (const ch of Array.from(lines[maxLines - 1])) {
    const w = textW(ch, size);
    if (accW + w + ellW > maxW) break;
    acc += ch; accW += w;
  }
  keep.push(acc + '…');
  return keep;
}

// 节点盒子的文字排版：标题最多 2 行，注释最多 3 行，高度按实际行数算
const NODE_LABEL_SIZE = 12, NODE_NOTE_SIZE = 10;
function nodeBox(n, w) {
  const inner = Math.max(30, w - 20);
  const labelLines = wrap(n.label, inner, NODE_LABEL_SIZE, 2);
  const noteLines = n.note ? wrap(n.note, inner, NODE_NOTE_SIZE, 3) : [];
  const h = 10 + labelLines.length * 16 + (noteLines.length ? 2 + noteLines.length * 13 : 0) + 8;
  return { labelLines: labelLines, noteLines: noteLines, h: h };
}

function nodeTextSvg(box, x, y) {
  let s = '';
  box.labelLines.forEach((t, i) => {
    s += '<text x="' + (x + 10) + '" y="' + (y + 22 + i * 16) + '">' + esc(t) + '</text>';
  });
  if (box.noteLines.length) {
    const ny = y + 10 + box.labelLines.length * 16 + 12;
    box.noteLines.forEach((t, i) => {
      s += '<text class="sub" x="' + (x + 10) + '" y="' + (ny + i * 13) + '">' + esc(t) + '</text>';
    });
  }
  return s;
}

function inlineMd(text) {
  let s = esc(text);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return '\u0001' + (codes.length - 1) + '\u0002';
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => '<code>' + codes[+i] + '</code>');
  return s;
}

function splitRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

// 极简 Markdown → HTML，支持标题/列表/表格/代码围栏/引用/分隔线
function md(src) {
  const lines = String(src || '').split('\n');
  const out = [];
  let i = 0;
  let para = [];

  const flushPara = () => {
    if (para.length) {
      out.push('<p>' + inlineMd(para.join(' ')) + '</p>');
      para = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*```/.test(line)) {
      flushPara();
      const lang = line.replace(/^\s*```/, '').trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      out.push('<pre><code' + (lang ? ' class="lang-' + esc(lang) + '"' : '') + '>' + esc(buf.join('\n')) + '</code></pre>');
      continue;
    }

    const hm = /^(#{2,4})\s+(.*)$/.exec(line);
    if (hm) {
      flushPara();
      out.push('<h3>' + inlineMd(hm[2]) + '</h3>');
      i++;
      continue;
    }

    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      flushPara();
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
      let html = '<table><thead><tr>' + head.map((h) => '<th>' + inlineMd(h) + '</th>').join('') + '</tr></thead><tbody>';
      rows.forEach((r) => {
        html += '<tr>' + r.map((c) => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>';
      });
      out.push(html + '</tbody></table>');
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push('<li>' + inlineMd(lines[i].replace(/^\s*[-*+]\s+/, '')) + '</li>');
        i++;
      }
      out.push('<ul>' + items.join('') + '</ul>');
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push('<li>' + inlineMd(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>');
        i++;
      }
      out.push('<ol>' + items.join('') + '</ol>');
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      flushPara();
      out.push('<blockquote>' + inlineMd(line.replace(/^\s*>\s?/, '')) + '</blockquote>');
      i++;
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) {
      flushPara();
      out.push('<hr />');
      i++;
      continue;
    }

    if (!line.trim()) { flushPara(); i++; continue; }

    para.push(line.trim());
    i++;
  }
  flushPara();
  return out.join('\n');
}

// ---------------- 图解 SVG（构建时算好坐标，运行时只切 class） ----------------
function onList(fn, len) {
  const arr = [];
  for (let i = 0; i < len; i++) if (fn(i)) arr.push(i);
  return arr.join(',');
}

function onAttr(list) {
  return ' data-on="' + list + '"' + (list.split(',').indexOf('0') >= 0 ? ' class="on"' : '');
}

function seqSvg(d) {
  const actors = d.actors || [];
  if (!actors.length) return '';
  const W = 620, pad = 18;
  const colW = (W - pad * 2) / actors.length;
  const top = 34, gap = 46;
  const H = top + gap * (d.steps.length + 1) + 18;

  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(d.title || '') + '">';

  actors.forEach((a, i) => {
    const cx = pad + colW * i + colW / 2;
    const list = onList((k) => d.steps[k].from === i || d.steps[k].to === i, d.steps.length);
    // class 可能被 onAttr 写成 class="on"，actor 自身需要 dg-actor
    s += '<g class="dg-actor' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '">' +
      '<rect x="' + (cx - colW / 2 + 6) + '" y="6" width="' + (colW - 12) + '" height="26" rx="7" />' +
      '<text x="' + cx + '" y="23" text-anchor="middle">' + esc(a) + '</text></g>';
    s += '<line class="dg-life" x1="' + cx + '" y1="32" x2="' + cx + '" y2="' + (H - 10) + '" />';
  });

  d.steps.forEach((st, i) => {
    const y = top + gap * (i + 1);
    const x1 = pad + colW * st.from + colW / 2;
    const x2 = pad + colW * st.to + colW / 2;
    s += '<g class="dg-msg' + (i === 0 ? ' on' : '') + '" data-on="' + i + '">';
    if (st.from === st.to) {
      // 自调用：靠左就画在右边，靠右就镜像到左边，标签永远不出画布
      const w = textW(st.label);
      const dir = (x1 + 26 + 8 + w <= W - 6) ? 1 : -1;
      const lx = x1 + dir * 32;
      s += '<path d="M ' + x1 + ' ' + (y - 8) + ' h ' + (dir * 26) + ' v 16 h ' + (-dir * 26) + '" />' +
        '<text x="' + lx + '" y="' + (y + 4) + '"' + (dir < 0 ? ' text-anchor="end"' : '') + '>' +
        esc(clip(st.label, 18)) + '</text>';
    } else {
      const dir = x2 > x1 ? 1 : -1;
      const bx = x2 - dir * 7;
      const mid = (x1 + x2) / 2;
      const w = textW(st.label);
      const half = Math.min(w, Math.abs(x2 - x1) - 24) / 2;
      const tx = Math.max(pad + half, Math.min(W - pad - half, mid));
      s += '<line x1="' + x1 + '" y1="' + y + '" x2="' + bx + '" y2="' + y + '" />' +
        '<path d="M ' + x2 + ' ' + y + ' l ' + (-dir * 7) + ' -4 l 0 8 z" fill="currentColor" stroke="none" />' +
        '<text x="' + tx + '" y="' + (y - 5) + '" text-anchor="middle">' +
        esc(clip(st.label, Math.max(6, Math.floor((Math.abs(x2 - x1) - 18) / 6)))) + '</text>';
    }
    s += '</g>';
  });

  return s + '</svg>';
}

function hotIds(d, step) {
  const set = {};
  ((d.steps[step] && d.steps[step].nodes) || []).forEach((n) => { set[n] = true; });
  return set;
}

function stateSvg(d) {
  const nodes = d.nodes || [];
  if (!nodes.length) return '';
  const cols = Math.min(2, nodes.length);
  const W = 620, pad = 14, gap = 12;
  const bw = (W - pad * 2 - gap * (cols - 1)) / cols;
  const boxes = {};
  nodes.forEach((n) => { boxes[n.id] = nodeBox(n, bw); });

  // 每行高度取该行里最高的盒子
  const rows = Math.ceil(nodes.length / cols);
  const rowH = [];
  for (let r = 0; r < rows; r++) {
    let h = 0;
    nodes.slice(r * cols, (r + 1) * cols).forEach((n) => { h = Math.max(h, boxes[n.id].h); });
    rowH.push(h);
  }
  const H = rowH.reduce((a, b) => a + b, 0) + (rows - 1) * gap + pad * 2;

  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(d.title || '') + '">';
  let y = pad;
  nodes.forEach((n, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    if (col === 0 && row > 0) y += rowH[row - 1] + gap;
    const x = pad + col * (bw + gap);
    const list = onList((k) => !!hotIds(d, k)[n.id], d.steps.length);
    s += '<g class="dg-node' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '">' +
      '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + rowH[row] + '" rx="9" />' +
      nodeTextSvg(boxes[n.id], x, y) +
      '</g>';
  });
  return s + '</svg>';
}

function treeSvg(d) {
  const nodes = d.nodes || [];
  if (!nodes.length) return '';
  const byId = {};
  nodes.forEach((n) => { byId[n.id] = n; });

  const kids = {};
  const roots = [];
  nodes.forEach((n) => {
    if (n.parent && byId[n.parent]) (kids[n.parent] = kids[n.parent] || []).push(n.id);
    else roots.push(n.id);
  });

  const levels = [];
  let cursor = roots.slice();
  while (cursor.length) {
    levels.push(cursor.slice());
    const next = [];
    cursor.forEach((id) => (kids[id] || []).forEach((k) => next.push(k)));
    cursor = next;
  }

  // 一层最多排 6 个，超过就换行；盒子宽度按本层个数算，永远不会互相压住
  const W = 620, pad = 12, gx = 12, vgap = 30, perRow = 6;
  const pos = {};
  const boxes = {};
  let y = pad;

  levels.forEach((ids) => {
    const cols = Math.min(ids.length, perRow);
    const rows = Math.ceil(ids.length / perRow);
    const bw = (W - pad * 2 - gx * (cols - 1)) / cols;
    for (let r = 0; r < rows; r++) {
      const rowIds = ids.slice(r * perRow, (r + 1) * perRow);
      let h = 0;
      rowIds.forEach((id) => { boxes[id] = nodeBox(byId[id], bw); h = Math.max(h, boxes[id].h); });
      const rowW = rowIds.length * bw + (rowIds.length - 1) * gx;
      rowIds.forEach((id, c) => {
        const x = (W - rowW) / 2 + c * (bw + gx);
        pos[id] = { x: x, y: y, w: bw, h: h, cx: x + bw / 2, top: y, bottom: y + h };
      });
      y += h + vgap;
    }
  });

  const H = y - vgap + pad;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(d.title || '') + '">';

  nodes.forEach((n) => {
    if (!n.parent || !pos[n.parent]) return;
    const p = pos[n.parent], c = pos[n.id];
    const list = onList((k) => {
      const hot = hotIds(d, k);
      return !!hot[n.id] || !!hot[n.parent];
    }, d.steps.length);
    // 折线走法：父底 → 公共横向总线 → 子顶，比曲线更干净
    const busY = p.bottom + vgap / 2;
    s += '<path class="dg-edge' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '" d="M ' + p.cx + ' ' + p.bottom +
      ' V ' + busY + ' H ' + c.cx + ' V ' + c.top + '" />';
  });

  nodes.forEach((n) => {
    const p = pos[n.id];
    if (!p) return;
    const list = onList((k) => !!hotIds(d, k)[n.id], d.steps.length);
    s += '<g class="dg-node' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '">' +
      '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" rx="9" />' +
      nodeTextSvg(boxes[n.id], p.x, p.y) +
      '</g>';
  });

  return s + '</svg>';
}

// 覆盖链：一排盒子 + 箭头，表达「谁盖过谁」
function chainSvg(d) {
  const nodes = d.nodes || [];
  if (!nodes.length) return '';
  const W = 620, pad = 12, gx = 26;
  const perRow = Math.min(nodes.length, 5);
  const rows = Math.ceil(nodes.length / perRow);
  const bw = (W - pad * 2 - gx * (perRow - 1)) / perRow;
  const vgap = 40;

  const boxes = {};
  nodes.forEach((n) => { boxes[n.id] = nodeBox(n, bw); });
  const rowH = [];
  for (let r = 0; r < rows; r++) {
    let h = 0;
    nodes.slice(r * perRow, (r + 1) * perRow).forEach((n) => { h = Math.max(h, boxes[n.id].h); });
    rowH.push(h);
  }
  const H = pad * 2 + rowH.reduce((a, b) => a + b, 0) + (rows - 1) * vgap;

  const pos = {};
  let y = pad;
  nodes.forEach((n, i) => {
    const r = Math.floor(i / perRow), c = i % perRow;
    if (c === 0 && r > 0) y += rowH[r - 1] + vgap;
    const inRow = Math.min(perRow, nodes.length - r * perRow);
    const rowW = inRow * bw + (inRow - 1) * gx;
    const x = (W - rowW) / 2 + c * (bw + gx);
    pos[n.id] = { x: x, y: y, w: bw, h: rowH[r], cx: x + bw / 2, mid: y + rowH[r] / 2 };
  });

  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(d.title || '') + '">';

  // 箭头：同一行里相邻两个盒子之间；换行时画一条折线，从行尾底部绕到下一行开头
  nodes.forEach((n, i) => {
    const next = nodes[i + 1];
    if (!next) return;
    const a = pos[n.id], b = pos[next.id];
    const list = onList((k) => {
      const hot = hotIds(d, k);
      return !!hot[n.id] && !!hot[next.id];
    }, d.steps.length);
    if (a.y === b.y) {
      const x1 = a.x + a.w, x2 = b.x;
      s += '<g class="dg-msg' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '">' +
        '<line x1="' + (x1 + 3) + '" y1="' + a.mid + '" x2="' + (x2 - 6) + '" y2="' + a.mid + '" />' +
        '<path d="M ' + (x2 - 2) + ' ' + a.mid + ' l -7 -4 l 0 8 z" fill="currentColor" stroke="none" />' +
        '</g>';
    } else {
      const y1 = a.y + a.h, y2 = b.y, busY = y1 + vgap / 2;
      s += '<g class="dg-msg' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '">' +
        '<path d="M ' + a.cx + ' ' + y1 + ' V ' + busY + ' H ' + b.cx + ' V ' + (y2 - 7) + '" />' +
        '<path d="M ' + b.cx + ' ' + (y2 - 2) + ' l -4 -7 l 8 0 z" fill="currentColor" stroke="none" />' +
        '</g>';
    }
  });

  nodes.forEach((n) => {
    const p = pos[n.id];
    const list = onList((k) => !!hotIds(d, k)[n.id], d.steps.length);
    s += '<g class="dg-node' + (list.indexOf('0') >= 0 ? ' on' : '') + '" data-on="' + list + '">' +
      '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" rx="9" />' +
      nodeTextSvg(boxes[n.id], p.x, p.y) +
      '</g>';
  });

  return s + '</svg>';
}

function diagramSvg(d) {
  if (d.kind === 'seq') return seqSvg(d);
  if (d.kind === 'tree') return treeSvg(d);
  if (d.kind === 'chain') return chainSvg(d);
  return stateSvg(d);
}

function diagramHtml(l) {
  const d = l.diagram;
  if (!d || !d.steps || !d.steps.length) return '';

  const steps = d.steps.map((s, i) =>
    '<button type="button" class="dg-step' + (i === 0 ? ' on' : '') + '" data-i="' + i + '"><i>' + (i + 1) + '</i><span>' +
    esc(s.label) + '</span></button>').join('');

  const notes = d.steps.map((s, i) =>
    '<div class="dg-note" data-note="' + i + '"' + (i === 0 ? '' : ' hidden') + '>' + esc(s.detail || '') + '</div>').join('');

  const kindText = d.kind === 'seq' ? '时序' : d.kind === 'tree' ? '层级' : d.kind === 'chain' ? '覆盖顺序' : '状态';

  return block('图解',
    '<div class="dg" data-dg="' + esc(l.id) + '" data-cur="0">' +
    '<div class="dg-head"><span class="dg-title">' + esc(d.title || '图解') + '</span>' +
    '<span class="dg-hint">' + d.steps.length + ' 步 · ' + kindText + '</span></div>' +
    '<div class="dg-main"><div class="dg-steps">' + steps + '</div>' +
    '<div class="dg-stage">' + diagramSvg(d) + notes + '</div></div>' +
    '</div>', '点左边任意一步，右侧跟着亮');
}

// ---------------- 流程 / 自测 / 代码 ----------------
function flowHtml(l) {
  const steps = l.flow && l.flow.steps;
  if (!steps || steps.length < 2) return '';

  const track = steps.map((st, i) =>
    '<div class="fl-node' + (i === 0 ? ' now' : '') + '" data-i="' + i + '"><b>' + (i + 1) + '</b>' + esc(clip(st.t, 18)) + '</div>').join('');

  const notes = steps.map((st, i) =>
    '<div class="fl-note" data-fl-note="' + i + '"' + (i === 0 ? '' : ' hidden') + '><b>' + esc(st.t) + '</b>　' +
    inlineMd(st.d || '') + '</div>').join('');

  return block('流程演示',
    '<div class="fl">' +
    '<div class="fl-track">' + track + '</div>' +
    '<div class="fl-bar"><span style="width:' + Math.round(100 / steps.length) + '%"></span></div>' +
    notes +
    '<div class="fl-ctrl">' +
    '<button type="button" class="fl-btn" data-fl-prev>上一步</button>' +
    '<button type="button" class="fl-btn primary" data-fl-play>播放</button>' +
    '<button type="button" class="fl-btn" data-fl-next>下一步</button>' +
    '<span class="fl-pos">1 / ' + steps.length + '</span>' +
    '</div></div>', '可以播放，也可以单步走');
}

function quizHtml(l) {
  if (!l.quiz || !l.quiz.length) return '';
  const items = l.quiz.map((q, qi) => {
    const opts = q.o.map((o, oi) =>
      '<button type="button" class="qz-opt" data-ok="' + (oi === q.a ? '1' : '0') + '"><i>' +
      String.fromCharCode(65 + oi) + '</i><span>' + esc(o) + '</span></button>').join('');
    const exp = q.e ? '<div class="qz-exp" hidden>' + inlineMd(q.e) + '</div>' : '';
    return '<div class="qz-item"><div class="qz-q">' + (qi + 1) + '. ' + inlineMd(q.q) + '</div>' + opts + exp + '</div>';
  }).join('');
  return block('自测', '<div class="qz">' + items + '</div>', '点选项看对错与解析');
}

function codeHtml(l) {
  if (!l.code || !l.code.body) return '';
  return block('命令 / 代码',
    '<div class="md"><pre><code>' + esc(l.code.body) + '</code></pre></div>' +
    (l.code.title ? '<p class="block-tip" style="margin-top:6px">' + esc(l.code.title) + '</p>' : ''),
    '可以直接跑');
}

function block(title, body, tip) {
  return '<section class="block"><div class="block-head">' + esc(title) +
    (tip ? '<span class="block-tip">' + esc(tip) + '</span>' : '') +
    '</div>' + body + '</section>';
}

// ---------------- 课 ----------------
function lessonBody(l) {
  let out = '';

  if (l.goal) out += '<div class="lesson-goal"><b>学完能做什么</b>' + esc(l.goal) + '</div>';
  if (l.answer) out += '<div class="lead">' + inlineMd(l.answer) + '</div>';
  if (l.detail) out += block('详细讲解', '<div class="md">' + md(l.detail) + '</div>', '按小节读，每节一个结论');
  out += diagramHtml(l);
  out += flowHtml(l);
  if (l.field) out += block('放到真实系统里', '<div class="md"><p>' + inlineMd(l.field) + '</p></div>', '图是简化过的');
  out += codeHtml(l);

  if (l.pitfalls && l.pitfalls.length) {
    out += block('常见坑', '<ul class="pit">' + l.pitfalls.map((p) => '<li>' + inlineMd(p) + '</li>').join('') + '</ul>',
      '这些是真实项目里最常见的走偏');
  }
  out += quizHtml(l);
  if (l.task) out += block('动手', '<div class="task">' + inlineMd(l.task) + '</div>', '不做一遍，前面讲的就还只是听懂了');

  if (l.recap && l.recap.length) {
    out += '<div class="lesson-foot">' + l.recap.map((r) => '<span>' + esc(r) + '</span>').join('') + '</div>';
  }
  return out;
}

function lessonHtml(l, index) {
  return '<details class="lesson" id="' + esc(l.id) + '"' + (index === 0 ? ' open' : '') + '>' +
    '<summary class="lesson-header">' +
    '<span class="lesson-no">' + esc(l.no) + '</span>' +
    '<span class="lesson-title" data-edit="' + esc(l.id) + '" data-def="' + esc(l.title) + '">' + esc(l.title) + '</span>' +
    (l.minutes ? '<span class="lesson-tag">' + esc(l.minutes) + ' 分钟</span>' : '') +
    '<span class="ed-btn" title="改课名">✎</span>' +
    '<span class="lesson-caret">›</span>' +
    '</summary>' +
    '<div class="lesson-body">' + lessonBody(l) + '</div>' +
    '</details>';
}

// ---------------- 页面 ----------------
function shell(title, bodyClass, bodyHtml, extraScript) {
  return '<!doctype html>\n<html lang="zh-CN">\n<head>\n' +
    '<meta charset="UTF-8" />\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '<title>' + esc(title) + '</title>\n' +
    '<link rel="stylesheet" href="assets/site.css" />\n' +
    '</head>\n<body class="' + bodyClass + '">\n' + bodyHtml + '\n<script src="assets/site.js"></script>\n' +
    (extraScript || '') + '</body>\n</html>\n';
}

// 章节首屏：three.js 场景 + HTML 图例（3D 里不放字）
function heroHtml(ch) {
  const h = ch.hero;
  if (!h || !h.kind) return '';
  const legend = (h.legend || []).map((t, i) =>
    '<li class="hero-step' + (i === 0 ? ' on' : '') + '"><i>' + (i + 1) + '</i>' + esc(t) + '</li>').join('');
  return '<section class="hero" data-hero="' + esc(h.kind) + '" aria-label="本章主线动画">' +
    '<div class="hero-stage"><canvas aria-hidden="true"></canvas></div>' +
    '<div class="hero-side">' +
    '<p class="hero-cap">' + esc(h.caption || '') + '</p>' +
    '<ol class="hero-steps">' + legend + '</ol>' +
    '<button type="button" class="hero-toggle" aria-pressed="false">暂停</button>' +
    '</div></section>';
}

function sidebar(activeId) {
  const items = DATA.chapters.map((c) => {
    const active = c.id === activeId;
    let html = '<li>' +
      '<a class="nav-item' + (active ? ' active' : '') + '" href="' + esc(c.file) + '">' +
      '<span class="nav-no">' + esc(c.no) + '</span>' +
      '<span class="nav-label" data-edit="' + esc(c.id) + '" data-def="' + esc(c.title) + '">' + esc(c.title) + '</span>' +
      '<span class="nav-count">' + c.lessons.length + '</span>' +
      '<span class="ed-btn" title="改章名">✎</span>' +
      '</a>';
    if (active) {
      html += '<ul class="nav-sub">' + c.lessons.map((l) =>
        '<li><a href="#' + esc(l.id) + '"><b>' + esc(l.no) + '</b><span>' + esc(l.title) + '</span></a></li>').join('') + '</ul>';
    }
    return html + '</li>';
  }).join('');

  const total = DATA.chapters.reduce((a, c) => a + c.lessons.length, 0);

  return '<aside class="sidebar">' +
    '<div class="sidebar-header"><h2>AI 应用工程</h2>' +
    '<p class="sidebar-sub">一章一条主线，一课一个结论</p></div>' +
    '<div class="sidebar-tools">' +
    '<button type="button" id="editBtn" class="tool-btn">编辑标题</button>' +
    '<button type="button" id="exportBtn" class="tool-btn" title="导出改过的标题">导出</button>' +
    '<button type="button" id="resetBtn" class="tool-btn ghost" title="恢复原始标题">还原</button>' +
    '</div>' +
    '<p class="edit-hint" id="editHint" hidden>编辑模式下，点章名或课名右侧的 ✎ 直接改；回车保存，Esc 取消。</p>' +
    '<nav class="sidebar-nav" aria-label="章节目录"><ul>' + items + '</ul></nav>' +
    '<div class="sidebar-foot">共 ' + DATA.chapters.length + ' 章 · ' + total + ' 课<br>静态网页，内容在 HTML 里</div>' +
    '</aside>';
}

function chapterPage(ch) {
  const main = '<main class="main-content">' +
    '<div class="list-header"><div class="list-head-left">' +
    '<div class="list-kicker">第 ' + esc(ch.no) + ' 章</div>' +
    '<h1>' + esc(ch.title) + '</h1>' +
    (ch.intro ? '<p class="list-intro">' + esc(ch.intro) + '</p>' : '') +
    (ch.why ? '<p class="list-why">' + esc(ch.why) + '</p>' : '') +
    '</div><div class="list-meta">共 ' + ch.lessons.length + ' 课</div></div>' +
    heroHtml(ch) +
    '<div class="list-content">' + ch.lessons.map(lessonHtml).join('') + '</div>' +
    '</main>';

  return shell(ch.title + ' · AI 应用工程', 'page-chapter',
    '<div class="app-container">' + sidebar(ch.id) + main + '</div>',
    '<script type="module" src="assets/hero3d.js"></script>\n');
}

function indexPage() {
  const cards = DATA.chapters.map((c) => {
    const mins = c.lessons.reduce((a, l) => a + (Number(l.minutes) || 0), 0);
    return '<a class="ch-card" href="' + esc(c.file) + '">' +
      '<span class="ch-no">' + esc(String(c.no).padStart(2, '0')) + '</span>' +
      '<span class="ch-title" data-edit="' + esc(c.id) + '" data-def="' + esc(c.title) + '">' + esc(c.title) + '</span>' +
      (c.intro ? '<p class="ch-intro">' + esc(c.intro) + '</p>' : '<p class="ch-intro"></p>') +
      '<span class="ch-meta">' + c.lessons.length + ' 课' + (mins ? ' · 约 ' + mins + ' 分钟' : '') + '</span>' +
      '<span class="ch-arrow" aria-hidden="true">›</span>' +
      '</a>';
  }).join('');

  const total = DATA.chapters.reduce((a, c) => a + c.lessons.length, 0);

  const body = '<div class="landing-wrap">' +
    '<div class="landing-kicker">AI 应用工程 · 学习作战图</div>' +
    '<h1>把大模型做成<br><em>能交付的系统</em></h1>' +
    '<p class="landing-sub">一章一条主线，一课一个能验收的结论。每节课都是一张完整的页面：先看一句话结论，再拆过程，最后自己判断一次。</p>' +
    '<p class="landing-note">全站 ' + DATA.chapters.length + ' 章 · ' + total + ' 课。整站是静态页面，打开就是内容，' +
    '不加载任何数据；章名和课名可以直接在页面上改。</p>' +
    '<div class="ch-grid">' + cards + '</div>' +
    '<div class="landing-foot">读法：从第一章顺着读，每课先看那句话结论，再点图解走一遍，最后做一次自测。</div>' +
    '</div>';

  return shell('AI 应用工程 · 学习作战图', 'landing', body);
}

// ---------------- 输出 ----------------
function main() {
  DATA.chapters.forEach((c, i) => {
    if (!c.file) c.file = 'ch' + (i + 1) + '.html';
  });

  fs.mkdirSync(OUT, { recursive: true });

  DATA.chapters.forEach((ch) => {
    fs.writeFileSync(path.join(OUT, ch.file), chapterPage(ch), 'utf8');
  });
  fs.writeFileSync(path.join(OUT, 'index.html'), indexPage(), 'utf8');

  const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.html'));
  const size = files.reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
  console.log('pages:', files.join(', '));
  console.log('html total:', (size / 1024).toFixed(1) + ' KB');
  console.log('chapters:', DATA.chapters.length, 'lessons:', DATA.chapters.reduce((a, c) => a + c.lessons.length, 0));
}

main();
