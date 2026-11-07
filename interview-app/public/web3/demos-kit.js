/* Web3 教程 · 动画版式工具（第 0、2~8 阶段共用）
 *
 * 与 demos.js 的播放引擎配套：往同一个 window.WEB3_DEMOS 注册表里追加条目即可，
 * 引擎的 markup() / mount() 会自动渲染，不需要改动 demos.js 本身。
 * 元素上的 data-at / data-until / data-hi / data-err 语义与第 1 阶段完全一致。
 */
(function () {
  'use strict';

  var DEMOS = window.WEB3_DEMOS || (window.WEB3_DEMOS = {});

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function R(x, y, w, h, cls) {
    return '<rect class="' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="9"/>';
  }
  function T(x, y, s, cls, size, center) {
    return '<text class="' + (cls || 'd-tx') + (center === false ? '' : ' d-center') +
      '" x="' + x + '" y="' + y + '"' + (size ? ' font-size="' + size + '"' : '') +
      '>' + esc(s) + '</text>';
  }
  function A(x1, y1, x2, y2, cls) {
    var ang = Math.atan2(y2 - y1, x2 - x1), L = 7;
    var bx = x2 - L * Math.cos(ang), by = y2 - L * Math.sin(ang);
    var p1x = bx - L * 0.55 * Math.sin(ang), p1y = by + L * 0.55 * Math.cos(ang);
    var p2x = bx + L * 0.55 * Math.sin(ang), p2y = by - L * 0.55 * Math.cos(ang);
    return '<path class="' + cls + '" d="M' + x1 + ' ' + y1 + ' L' + bx + ' ' + by + '"/>' +
      '<path class="' + cls + '" d="M' + p1x + ' ' + p1y + ' L' + x2 + ' ' + y2 + ' L' + p2x + ' ' + p2y + '"/>';
  }
  function C(x, y, r, cls) {
    return '<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
  }
  function attrs(o) {
    var a = [];
    if (o.at !== undefined) a.push('data-at="' + o.at + '"');
    if (o.until !== undefined) a.push('data-until="' + o.until + '"');
    if (o.hi !== undefined) a.push('data-hi="' + o.hi + '"');
    if (o.err !== undefined) a.push('data-err="' + o.err + '"');
    return a.join(' ');
  }
  function G(a, inner) { return a ? '<g ' + a + '>' + inner + '</g>' : inner; }

  /* 把若干版式片段合成一个场景描述 */
  function merge() {
    var r = { boxes: [], lines: [], texts: [], dots: [], h: 270 };
    for (var i = 0; i < arguments.length; i++) {
      var p = arguments[i];
      if (!p) continue;
      if (p.h) r.h = p.h;
      ['boxes', 'lines', 'texts', 'dots'].forEach(function (k) {
        if (p[k]) r[k] = r[k].concat(p[k]);
      });
    }
    return r;
  }

  /* 统一渲染：boxes 支持 label / sub 两行；texts 默认居中；lines 为带箭头连线 */
  function scene(def) {
    var out = '';
    (def.boxes || []).forEach(function (b) {
      var inner = R(b.x, b.y, b.w, b.h, b.cls || 'd-db');
      if (b.label) {
        inner += T(b.x + b.w / 2, b.y + (b.sub ? b.h / 2 - 4 : b.h / 2 + 5),
          b.label, b.tcls || 'd-tx d-center', b.size || 13);
      }
      if (b.sub) inner += T(b.x + b.w / 2, b.y + b.h / 2 + 15, b.sub, 'd-ts d-center', 11);
      out += G(attrs(b), inner);
    });
    (def.lines || []).forEach(function (l) {
      out += G(attrs(l), A(l.x1, l.y1, l.x2, l.y2, l.cls || 'd-ln'));
    });
    (def.dots || []).forEach(function (d) {
      out += G(attrs(d), C(d.x, d.y, d.r || 6, d.cls || 'd-dot'));
    });
    (def.texts || []).forEach(function (t) {
      out += G(attrs(t), T(t.x, t.y, t.s, t.cls || 'd-ts', t.size || 12, t.left ? false : true));
    });
    /* 第 0 步的引导：多数图形从第 1 步才点亮，避免自动播放时出现一帧全白 */
    out += G('class="demo-intro" data-at="0" data-until="0"',
      T(340, Math.round(def.h / 2), '点击「下一步」或等待自动播放，逐层看这张图 ↓', 'd-ts d-center', 12));
    return '<svg class="demo-svg" viewBox="0 0 680 ' + def.h + '" role="img" preserveAspectRatio="xMidYMid meet">' + out + '</svg>';
  }

  /* 横向流程：盒子按步逐个点亮，箭头随下一步出现 */
  function flow(labels, y, o) {
    o = o || {};
    var n = labels.length, w = o.w || 110, h = o.h || 48, gap = o.gap || 20;
    var x0 = o.x0 !== undefined ? o.x0 : (680 - (n * w + (n - 1) * gap)) / 2;
    var start = o.start === undefined ? 1 : o.start;
    var boxes = [], lines = [];
    labels.forEach(function (label, i) {
      var x = x0 + i * (w + gap);
      boxes.push({
        x: x, y: y, w: w, h: h, label: label,
        sub: o.subs ? o.subs[i] : null,
        cls: o.cls || 'd-db', tcls: o.tcls, at: start + i,
        hi: o.hi === undefined ? undefined : (o.hi === i ? start + i : undefined)
      });
      if (i < n - 1) {
        lines.push({
          x1: x + w + 3, y1: y + h / 2, x2: x + w + gap - 3, y2: y + h / 2,
          cls: o.lineCls || 'd-la', at: start + i + 1
        });
      }
    });
    return { boxes: boxes, lines: lines };
  }

  /* 纵向分层：从上到下逐层出现 */
  function layers(rows, o) {
    o = o || {};
    var x = o.x || 90, w = o.w || 500, h = o.h || 40, gap = o.gap || 10;
    var y0 = o.y === undefined ? 40 : o.y;
    var start = o.start === undefined ? 1 : o.start;
    var boxes = [], texts = [];
    rows.forEach(function (row, i) {
      var y = y0 + i * (h + gap);
      boxes.push({
        x: x, y: y, w: w, h: h, label: row.t, sub: row.s || null,
        cls: row.cls || 'd-db', at: start + i, hi: o.hi === undefined ? undefined : start + i
      });
      if (row.tag) texts.push({ x: x + w + 12, y: y + h / 2 + 4, s: row.tag, cls: 'd-ts', size: 11, at: start + i, left: true });
    });
    return { boxes: boxes, texts: texts };
  }

  /* n 列对比卡片：title + body 两行，逐个点亮 */
  function columns(items, o) {
    o = o || {};
    var n = items.length, w = o.w || 196, h = o.h || 118, gap = o.gap || 18;
    var x0 = (680 - (n * w + (n - 1) * gap)) / 2;
    var y = o.y === undefined ? 44 : o.y;
    var start = o.start === undefined ? 1 : o.start;
    var boxes = [], texts = [];
    items.forEach(function (it, i) {
      var x = x0 + i * (w + gap);
      boxes.push({ x: x, y: y, w: w, h: h, cls: o.cls || 'd-frame', at: start + i });
      texts.push({ x: x + w / 2, y: y + 26, s: it.t, cls: 'd-title', size: 14, at: start + i });
      (it.b || []).forEach(function (line, k) {
        texts.push({ x: x + w / 2, y: y + 51 + k * 19, s: line, cls: k === 0 ? 'd-tx' : 'd-ts', size: k === 0 ? 12 : 11, at: start + i });
      });
    });
    return { boxes: boxes, texts: texts };
  }

  /* 注册一台动画；steps 为逐步讲解，svg 由 scene() 生成 */
  function add(id, title, caption, steps, svg, speed) {
    DEMOS[id] = [{
      id: 'd-' + id, title: title, caption: caption || '',
      steps: steps, svg: svg, speed: speed || 1700
    }];
  }

  function note(s, at, cls, y) {
    return { texts: [{ x: 340, y: y || 236, s: s, cls: cls || 'd-ta', size: 12, at: at }] };
  }

  window.WEB3_DEMO_KIT = {
    merge: merge, scene: scene, flow: flow, layers: layers, columns: columns,
    add: add, note: note, box: function (o) { return { boxes: [o] }; },
    txt: function (o) { return { texts: [o] }; },
    line: function (o) { return { lines: [o] }; },
    dot: function (o) { return { dots: [o] }; }
  };
})();
