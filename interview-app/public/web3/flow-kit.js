/* Web3 教程 · 精讲流程动画生成器
 *
 * 目的：把「概括动画」升级成「可跟着走一遍的流程推演」。
 * 与 demos.js / demos-kit.js 共用同一个 WEB3_DEMOS 注册表，但用 push 追加，
 * 因此每节会同时保留原有的概念速览动画与本文件生成的精讲流程动画，互不覆盖。
 *
 * 版式分区（严格固定坐标，保证同一帧内文字零重叠）：
 *   y=22   标题（左对齐）
 *   y=44   流程节点（最多 6 个，逐步点亮 + 当前步高亮圈）
 *   y=112  状态快照面板：每步一组 1~3 行数值/状态，data-at=n data-until=n 独占
 *   y=232  当前步讲解（同帧只有一条）
 *   y=266  结论（仅最后一步）
 *
 * 纯声明式 SVG，无外部依赖，file:// 双击可用。
 */
(function () {
  'use strict';

  var DEMOS = window.WEB3_DEMOS || (window.WEB3_DEMOS = {});

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function R(x, y, w, h, cls) {
    return '<rect class="' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="9"/>';
  }
  function T(x, y, s, cls, center) {
    return '<text class="' + (cls || 'd-tx') + (center === false ? '' : ' d-center') +
      '" x="' + x + '" y="' + y + '">' + esc(s) + '</text>';
  }
  function A(x1, y1, x2, y2, cls) {
    var ang = Math.atan2(y2 - y1, x2 - x1), L = 7;
    var bx = x2 - L * Math.cos(ang), by = y2 - L * Math.sin(ang);
    var p1x = bx - L * 0.55 * Math.sin(ang), p1y = by + L * 0.55 * Math.cos(ang);
    var p2x = bx + L * 0.55 * Math.sin(ang), p2y = by - L * 0.55 * Math.cos(ang);
    return '<path class="' + cls + '" d="M' + x1 + ' ' + y1 + ' L' + bx + ' ' + by + '"/>' +
      '<path class="' + cls + '" d="M' + p1x + ' ' + p1y + ' L' + x2 + ' ' + y2 + ' L' + p2x + ' ' + p2y + '"/>';
  }
  function G(a, inner) { return a ? '<g ' + a + '>' + inner + '</g>' : inner; }

  /* cfg = { title, caption, nodes[<=6], speed, final, steps:[{t,s:[..],focus,err}] } */
  function build(cfg) {
    var nodes = cfg.nodes || [];
    var steps = cfg.steps || [];
    var last = steps.length - 1;
    var H = 286;
    var n = nodes.length;
    var w = 94, gap = 16;
    var x0 = (680 - (n * w + (n - 1) * gap)) / 2;
    var ny = 44, nh = 42;
    var out = '';

    out += G('data-at="0"', T(24, 22, cfg.title, 'd-title', false));

    nodes.forEach(function (label, i) {
      var x = x0 + i * (w + gap);
      out += G('data-at="' + (i + 1) + '"',
        R(x, ny, w, nh, 'd-db') + T(x + w / 2, ny + 27, label, 'd-node'));
      if (i < n - 1) {
        out += G('data-at="' + (i + 2) + '"',
          A(x + w + 3, ny + nh / 2, x + w + gap - 3, ny + nh / 2, 'd-la'));
      }
    });

    /* 当前步高亮圈：只描边、不含文字，避免与节点文字重叠 */
    steps.forEach(function (st, k) {
      if (st.focus === undefined || st.focus === null) return;
      if (st.focus < 0 || st.focus >= n) return;
      var x = x0 + st.focus * (w + gap);
      out += G('class="demo-frame" data-at="' + k + '" data-until="' + k + '"',
        R(x - 3, ny - 3, w + 6, nh + 6, st.err ? 'd-hierr' : 'd-hi'));
    });

    out += G('data-at="0"',
      R(24, 112, 632, 96, 'd-frame') + T(36, 134, '状态快照', 'd-title', false));

    steps.forEach(function (st, k) {
      var lines = (st.s || []).slice(0, 3);
      if (!lines.length) return;
      var inner = '';
      lines.forEach(function (line, j) {
        var cls = st.err ? 'd-terr' : (j === 0 ? 'd-tx' : 'd-ts');
        inner += T(340, 156 + j * 20, line, cls);
      });
      out += G('class="demo-frame" data-at="' + k + '" data-until="' + k + '"', inner);
    });

    steps.forEach(function (st, k) {
      out += G('class="demo-frame" data-at="' + k + '" data-until="' + k + '"',
        T(340, 232, st.t, k === last ? 'd-tok' : 'd-ta'));
    });

    if (cfg.final) {
      out += G('data-at="' + last + '"', T(340, 266, cfg.final, 'd-tok'));
    }

    return '<svg class="demo-svg" viewBox="0 0 680 ' + H + '" role="img" preserveAspectRatio="xMidYMid meet">' + out + '</svg>';
  }

  /* 追加一台精讲动画；不覆盖已有的概念速览动画 */
  function add(id, cfg) {
    var demo = {
      id: 'flow-' + id,
      title: '精讲流程 · ' + cfg.title,
      caption: cfg.caption || '逐步状态推演，可暂停 / 单步',
      speed: cfg.speed || 2100,
      steps: cfg.steps.map(function (s, k) {
        return '第 ' + (k + 1) + ' 步｜' + s.t;
      }),
      svg: build(cfg)
    };
    if (!DEMOS[id]) DEMOS[id] = [];
    DEMOS[id].push(demo);
    return demo;
  }

  window.WEB3_FLOW_KIT = { add: add, build: build };
})();
