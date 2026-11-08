/* Web3 独立教程 · 渲染与交互
 *
 * 数据约定（data/part*.js）：
 *   window.WEB3_PARTS = [ { id, title, subtitle, sections: [...] }, ... ]
 *   section = { id, title, level, minutes, summary, points[], code?{lang,label,body},
 *               table?{head[],rows[][]}, quiz?{q,options[],answer,why}, glossary?[[term,desc]],
 *               checklist?[string], refs?[{label,url}], tip? }
 *
 * 这里刻意只用原生 DOM + 普通 script：不依赖打包器，file:// 双击 index.html 也能用。
 */
(function () {
  'use strict';

  var STAGES = window.WEB3_PARTS || [];
  var SECTIONS = [];
  STAGES.forEach(function (stage) {
    stage.sections.forEach(function (sec) {
      SECTIONS.push(Object.assign({}, sec, { _stage: stage }));
    });
  });

  var KEYS = {
    read: 'web3-course-read-v1',
    checks: 'web3-course-checks-v1',
    quiz: 'web3-course-quiz-v1',
    lquiz: 'web3-course-lquiz-v1',
    theme: 'web3-course-theme-v1',
    collapsed: 'web3-course-collapsed-v1'
  };

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* file:// 下可能不可用 */ }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var read = load(KEYS.read, []);
  var checks = load(KEYS.checks, {});
  var quizAnswers = load(KEYS.quiz, {});
  var lquizAnswers = load(KEYS.lquiz, {});
  var collapsed = load(KEYS.collapsed, {});
  var readSet = {};
  read.forEach(function (id) { readSet[id] = true; });

  var $ = function (id) { return document.getElementById(id); };
  var contentEl = $('content');

  /* ---------------- 主题 ---------------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }
  applyTheme(load(KEYS.theme, null) || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  /* ---------------- 目录 ---------------- */
  function renderToc() {
    var html = '';
    STAGES.forEach(function (stage, si) {
      var isCollapsed = !!collapsed[stage.id];
      html += '<div class="toc-stage' + (isCollapsed ? ' collapsed' : '') + '" data-stage="' + esc(stage.id) + '">';
      html += '<button type="button" class="stage-head" data-toggle="' + esc(stage.id) + '">' +
        '<span>' + esc(stage.title) + '</span><span class="chev">▼</span></button>';
      html += '<div class="stage-items">';
      stage.sections.forEach(function (sec) {
        html += '<button type="button" class="toc-item' + (readSet[sec.id] ? ' read' : '') + '" data-goto="' + esc(sec.id) + '" data-item="' + esc(sec.id) + '">' +
          '<span class="dot"></span><span class="num">' + esc(sec.id) + '</span><span>' + esc(sec.title) + '</span></button>';
      });
      html += '</div></div>';
    });
    $('toc').innerHTML = html;
  }

  function syncToc(currentId) {
    var items = document.querySelectorAll('.toc-item');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var id = item.getAttribute('data-item');
      item.classList.toggle('active', id === currentId);
      item.classList.toggle('read', !!readSet[id]);
    }
  }

  function updateProgress() {
    var total = SECTIONS.length;
    var done = Object.keys(readSet).length;
    $('progressText').textContent = done + ' / ' + total;
    $('progressFill').style.width = (total ? (done / total * 100) : 0).toFixed(1) + '%';
  }

  /* ---------------- 章节渲染 ---------------- */
  function renderPoints(points) {
    if (!points || !points.length) return '';
    return '<h2 class="section-title">核心要点</h2><ul class="points">' +
      points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
  }

  function renderTable(table) {
    if (!table) return '';
    var head = '<tr>' + table.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var rows = table.rows.map(function (row) {
      return '<tr>' + row.map(function (cell) { return '<td>' + esc(cell) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<h2 class="section-title">对照表</h2><div class="table-wrap"><table><thead>' + head +
      '</thead><tbody>' + rows + '</tbody></table></div>';
  }

  function renderCode(code) {
    if (!code) return '';
    return '<h2 class="section-title">代码 / 结构示意</h2><div class="code-block">' +
      '<div class="code-head"><span>' + esc(code.label || '示例') + '</span>' +
      '<span class="lang">' + esc(code.lang || 'text') + '</span>' +
      '<button type="button" class="copy-btn">复制</button></div>' +
      '<pre><code>' + esc(code.body) + '</code></pre></div>';
  }

  function renderQuiz(sec) {
    if (!sec.quiz) return '';
    var q = sec.quiz;
    var chosen = quizAnswers[sec.id];
    var html = '<div class="quiz" data-quiz="' + esc(sec.id) + '"><h3>随堂自测</h3><div class="q">' + esc(q.q) + '</div><div class="opts">';
    q.options.forEach(function (opt, i) {
      var cls = '';
      if (chosen !== undefined) {
        if (i === q.answer) cls = ' correct';
        else if (i === chosen) cls = ' wrong';
      }
      html += '<button type="button" class="quiz-opt' + cls + '" data-idx="' + i + '"' +
        (chosen !== undefined ? ' disabled' : '') + '><span class="key">' +
        String.fromCharCode(65 + i) + '.</span><span>' + esc(opt) + '</span></button>';
    });
    html += '</div><div class="quiz-why"' + (chosen === undefined ? ' hidden' : '') + '>' +
      esc(q.why) + '</div></div>';
    return html;
  }

  /* ---------------- 教学层：教 → 演 → 练 → 测 ---------------- */
  function lessonOf(sec) {
    if (!sec) return null;
    return (window.WEB3_LESSONS || {})[sec.id] || null;
  }

  function renderLessonMap(sec) {
    if (!lessonOf(sec)) return '';
    var items = [
      ['l-intuition', '① 建立直觉'], ['l-points', '② 核心要点'],
      ['l-demos', '③ 动画演示'], ['l-walk', '④ 逐步推演'],
      ['l-pitfalls', '⑤ 常见误区'], ['l-check', '⑥ 本节自检'],
      ['l-tryit', '⑦ 动手任务']
    ];
    return '<div class="lesson-map"><span>本节路线</span>' + items.map(function (it) {
      return '<button type="button" data-scroll="' + it[0] + '">' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  }

  function renderIntuition(sec) {
    var l = lessonOf(sec);
    if (!l) return '';
    return '<h2 class="section-title">先建立直觉</h2><div class="intuition">' +
      '<h2>把新概念挂到已知事物上</h2>' +
      '<p class="analogy">' + esc(l.analogy) + '</p>' +
      '<p class="model"><b>心智模型</b>' + esc(l.model) + '</p>' +
      '<p class="goal"><b>学完你能</b>' + esc(l.goal) + '</p></div>';
  }

  function renderWalk(sec) {
    var l = lessonOf(sec);
    if (!l || !l.walk.length) return '';
    return '<h2 class="section-title">跟着走一遍 · 四步推演</h2><ol class="walk">' +
      l.walk.map(function (w) {
        return '<li><h3>' + esc(w.t) + '</h3><p>' + esc(w.d) + '</p>' +
          (w.eg ? '<p class="eg"><b>例</b>' + esc(w.eg) + '</p>' : '') + '</li>';
      }).join('') + '</ol>';
  }

  function renderPitfalls(sec) {
    var l = lessonOf(sec);
    if (!l || !l.pitfalls.length) return '';
    return '<h2 class="section-title">常见误区 · 为什么错</h2>' +
      l.pitfalls.map(function (p) {
        return '<div class="pitfall"><div class="wrong">✕ ' + esc(p.wrong) + '</div>' +
          '<div class="why"><b>为什么错</b>' + esc(p.why) + '</div>' +
          '<div class="right"><b>正确理解</b>' + esc(p.right) + '</div></div>';
      }).join('');
  }

  function renderLessonQuiz(sec) {
    var l = lessonOf(sec);
    if (!l || !l.check.length) return '';
    var html = '<h2 class="section-title">本节自检 · 先答再看解析</h2>' +
      '<div class="lquiz" data-lquiz="' + esc(sec.id) + '">';
    l.check.forEach(function (c, qi) {
      var chosen = lquizAnswers[sec.id + ':' + qi];
      html += '<div class="lq" data-lq="' + qi + '"><div class="q"><span class="no">Q' +
        (qi + 1) + '</span>' + esc(c.q) + '</div><div class="opts">';
      c.options.forEach(function (opt, i) {
        var cls = '';
        if (chosen !== undefined) {
          if (i === c.answer) cls = ' correct';
          else if (i === chosen) cls = ' wrong';
        }
        html += '<button type="button" class="lquiz-opt' + cls + '" data-lidx="' + i + '"' +
          (chosen !== undefined ? ' disabled' : '') + '><span class="key">' +
          String.fromCharCode(65 + i) + '.</span><span>' + esc(opt) + '</span></button>';
      });
      html += '</div><div class="lq-why"' + (chosen === undefined ? ' hidden' : '') + '>' +
        esc(c.why) + '</div></div>';
    });
    return html + '</div>';
  }

  function renderTryIt(sec) {
    var l = lessonOf(sec);
    if (!l || !l.tryIt) return '';
    return '<h2 class="section-title">动手任务</h2><div class="tryit">' +
      '<h3>' + esc(l.tryIt.title) + '</h3><p>' + esc(l.tryIt.task) + '</p>' +
      '<p class="expect"><b>验收</b>' + esc(l.tryIt.expect) + '</p></div>';
  }

  function renderGlossary(sec) {
    if (!sec.glossary) return '';
    var items = sec.glossary.map(function (g) {
      return '<div data-term="' + esc((g[0] + ' ' + g[1]).toLowerCase()) + '">' +
        '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd></div>';
    }).join('');
    return '<h2 class="section-title">术语速查</h2><div class="glossary-filter">' +
      '<input type="search" placeholder="过滤术语…" data-glossary-filter aria-label="过滤术语" /></div>' +
      '<dl class="glossary">' + items + '</dl>';
  }

  function renderChecklist(sec) {
    if (!sec.checklist) return '';
    var html = '<h2 class="section-title">逐条核对</h2><ul class="checklist">';
    sec.checklist.forEach(function (text, i) {
      var key = sec.id + ':' + i;
      html += '<li><label><input type="checkbox" data-check="' + esc(key) + '"' +
        (checks[key] ? ' checked' : '') + ' /><span>' + esc(text) + '</span></label></li>';
    });
    return html + '</ul>';
  }

  function renderRefs(refs) {
    if (!refs || !refs.length) return '';
    return '<h2 class="section-title">一手资料</h2><ul class="ref-list">' +
      refs.map(function (r) {
        return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' +
          esc(r.label) + ' ↗</a></li>';
      }).join('') + '</ul>';
  }

  function renderArticle(sec) {
    $('crumb').innerHTML = '<strong>' + esc(sec._stage.title) + '</strong> &nbsp;/&nbsp; ' + esc(sec.id);
    $('levelBadge').textContent = sec.level || '';
    document.title = sec.title + ' · Web3 学习教程';

    var html = '<article class="article">';
    html += '<div class="eyebrow">' + esc(sec._stage.title) + '</div>';
    html += '<h1>' + esc(sec.title) + '</h1>';
    html += '<div class="meta"><span>' + esc(sec.level || '教程') + '</span><span>约 ' +
      esc(sec.minutes || 10) + ' 分钟</span><span>' + esc(sec.id) + '</span></div>';
    if (sec.summary) html += '<p class="lead">' + esc(sec.summary) + '</p>';
    html += renderLessonMap(sec);
    html += '<div id="l-intuition">' + renderIntuition(sec) + '</div>';
    html += '<div id="l-points">' + renderPoints(sec.points) + '</div>';
    html += '<div id="l-demos">' + (window.WEB3_DEMO_API ? window.WEB3_DEMO_API.markup(sec.id) : '') + '</div>';
    html += '<div id="l-walk">' + renderWalk(sec) + '</div>';
    html += renderTable(sec.table);
    html += renderCode(sec.code);
    html += renderGlossary(sec);
    html += renderChecklist(sec);
    html += '<div id="l-pitfalls">' + renderPitfalls(sec) + '</div>';
    html += renderQuiz(sec);
    html += '<div id="l-check">' + renderLessonQuiz(sec) + '</div>';
    html += '<div id="l-tryit">' + renderTryIt(sec) + '</div>';
    html += renderRefs(sec.refs);
    if (sec.tip) html += '<div class="tip"><b>提示</b><span>' + esc(sec.tip) + '</span></div>';
    html += '</article>';
    contentEl.innerHTML = html;
    if (window.WEB3_DEMO_API) window.WEB3_DEMO_API.mount(contentEl, sec.id);
    renderPager(sec);
  }

  function renderPager(sec) {
    var idx = SECTIONS.findIndex(function (s) { return s.id === sec.id; });
    var prev = SECTIONS[idx - 1];
    var next = SECTIONS[idx + 1];
    $('pager').innerHTML =
      '<button type="button" data-goto="' + esc(prev ? prev.id : '') + '"' + (prev ? '' : ' disabled') + '>' +
      '<small>上一节</small>' + esc(prev ? prev.id + ' ' + prev.title : '已是第一节') + '</button>' +
      '<button type="button" class="next" data-goto="' + esc(next ? next.id : '') + '"' + (next ? '' : ' disabled') + '>' +
      '<small>下一节</small>' + esc(next ? next.id + ' ' + next.title : '已是最后一节') + '</button>';
  }

  /* ---------------- 概览 ---------------- */
  function renderOverview() {
    $('crumb').innerHTML = '<strong>课程概览</strong>';
    $('levelBadge').textContent = '独立教程';
    document.title = 'Web3 学习教程 · 从入门到精通';

    var quizCount = SECTIONS.reduce(function (n, s) {
      var l = lessonOf(s);
      return n + (s.quiz ? 1 : 0) + (l ? l.check.length : 0);
    }, 0);
    var lessonCount = SECTIONS.filter(function (s) { return !!lessonOf(s); }).length;
    var demoCount = Object.keys(window.WEB3_DEMOS || {}).reduce(function (n, k) {
      return n + window.WEB3_DEMOS[k].length;
    }, 0);
    var html = '<article class="article"><div class="hero">';
    html += '<div class="eyebrow">独立课程 · 不依赖现有题库体系</div>';
    html += '<h1>Web3 从入门到精通</h1>';
    html += '<p class="sub">从哈希与签名讲起，一路到智能合约、DeFi 状态机、安全审计、Rollup、Restaking 共享安全、比特币 L2 与账户抽象，最后拆解 2026 年最热的机器支付、AI Agent 钱包、RWA、ZK、FHE 隐私计算与协议路线图。只讲可验证的技术原理与工程实践。</p>';
    html += '<div class="stat-row">';
    html += '<div class="stat"><b>' + STAGES.length + '</b><span>阶段</span></div>';
    html += '<div class="stat"><b>' + SECTIONS.length + '</b><span>小节</span></div>';
    html += '<div class="stat"><b>' + demoCount + '</b><span>动画</span></div>';
    html += '<div class="stat"><b>' + quizCount + '</b><span>自测题</span></div>';
    html += '<div class="stat"><b>' + lessonCount + '</b><span>教学闭环</span></div>';
    html += '</div>';
    html += '<a class="start-btn" href="#0-1" data-goto="0-1">从第 0 阶段开始 →</a>';
    html += '<h2 class="section-title">课程地图</h2><div class="stage-grid">';
    STAGES.forEach(function (stage, i) {
      html += '<button type="button" class="stage-card" data-goto="' + esc(stage.sections[0].id) + '">' +
        '<div class="idx">STAGE ' + i + '</div><h3>' + esc(stage.title) + '</h3>' +
        '<p>' + esc(stage.subtitle) + '</p>' +
        '<div class="count">' + stage.sections.length + ' 节 · ' +
        esc(stage.sections[0].id) + ' 起</div></button>';
    });
    html += '</div>';
    html += '<div class="notice">定位说明：本教程仅用于学习公开的区块链与密码学工程原理，全部实验在本地沙箱完成，不涉及资产买卖、收益或发行指引。带「截至 2026 年」字样的内容请以官方规范与路线图为准。</div>';
    html += '<h2 class="section-title">使用方式</h2><ul class="points">' +
      '<li>每一节都按「建立直觉 → 核心要点 → 两台动画 → 四步推演 → 常见误区 → 本节自检 → 动手任务」编排，顶部路线条可一键跳到任一环节。</li>' +
      '<li>动画分两层：先用概念速览建立整体印象，再用 12 步精讲流程动画跟着「状态快照」看字段与数值逐步变化；建议先暂停，手动点「下一步」逐帧看。</li>' +
      '<li>自检题每题带解析，答完即判分并记在本机；误区卡片写清「为什么错」，比只记正确结论更能迁移到陌生场景。</li>' +
      '<li>左侧目录按阶段分组可折叠；顶部搜索框覆盖全部教学文字与术语，按 <kbd>/</kbd> 快速聚焦；支持 <kbd>←</kbd> <kbd>→</kbd> 翻节与深浅色切换。</li>' +
      '<li>代码可直接复制，附录检查清单可逐条勾选，刷新不丢；页面为纯静态文件，双击 index.html 也能离线学习。</li>' +
      '</ul></div></article>';
    contentEl.innerHTML = html;
    if (window.WEB3_DEMO_API) window.WEB3_DEMO_API.unmountAll();
    $('pager').innerHTML =
      '<button type="button" disabled><small>上一节</small>课程概览</button>' +
      '<button type="button" class="next" data-goto="0-1"><small>开始学习</small>0-1 这门课怎么学</button>';
  }

  /* ---------------- 路由 ---------------- */
  function currentId() {
    try { return decodeURIComponent(location.hash.replace(/^#/, '')); } catch (e) { return location.hash.slice(1); }
  }
  function findSection(id) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i];
    return null;
  }
  function goto(id) {
    if (!id) return;
    if (currentId() === id) render();
    else location.hash = id;
  }
  function render() {
    var sec = findSection(currentId());
    if (sec) {
      if (!readSet[sec.id]) {
        readSet[sec.id] = true;
        save(KEYS.read, Object.keys(readSet));
      }
      renderArticle(sec);
    } else {
      renderOverview();
    }
    syncToc(sec ? sec.id : '');
    updateProgress();
    contentEl.scrollTop = 0;
    closeSidebar();
  }

  /* ---------------- 搜索 ---------------- */
  function doSearch(keyword) {
    var box = $('searchResults');
    var kw = keyword.trim().toLowerCase();
    if (!kw) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = [];
    SECTIONS.forEach(function (s) {
      var l = lessonOf(s);
      var extra = l ? [
        l.analogy, l.model, l.goal,
        l.walk.map(function (w) { return w.t + ' ' + w.d + ' ' + w.eg; }).join(' '),
        l.pitfalls.map(function (p) { return p.wrong + ' ' + p.why + ' ' + p.right; }).join(' '),
        l.check.map(function (c) { return c.q + ' ' + c.options.join(' '); }).join(' '),
        l.tryIt.title + ' ' + l.tryIt.task
      ].join(' ') : '';
      var hay = [s.title, s.summary, s.id, (s.points || []).join(' '),
        (s.glossary || []).map(function (g) { return g.join(' '); }).join(' '),
        extra].join(' ').toLowerCase();
      var pos = hay.indexOf(kw);
      if (pos < 0) return;
      var snip = hay.replace(/\s+/g, ' ').slice(Math.max(0, pos - 26), pos + 52);
      hits.push({ id: s.id, title: s.title, stage: s._stage.title, snip: snip });
    });
    var html = hits.slice(0, 20).map(function (h) {
      return '<button type="button" data-goto="' + esc(h.id) + '"><b>' + esc(h.id + ' ' + h.title) +
        '</b><small>' + esc(h.stage) + ' · ' + esc(h.snip) + '…</small></button>';
    }).join('');
    box.innerHTML = html || '<div class="search-empty">没有匹配的知识点，换个关键词试试</div>';
    box.hidden = false;
  }

  /* ---------------- 移动侧栏 ---------------- */
  function closeSidebar() {
    $('sidebar').classList.remove('open');
    $('scrim').classList.remove('show');
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-goto]');
    if (el) {
      e.preventDefault();
      var id = el.getAttribute('data-goto');
      $('search').value = '';
      $('searchResults').hidden = true;
      goto(id);
      return;
    }

    var jump = e.target.closest('[data-scroll]');
    if (jump) {
      var target = document.getElementById(jump.getAttribute('data-scroll'));
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    var toggle = e.target.closest('[data-toggle]');
    if (toggle) {
      var sid = toggle.getAttribute('data-toggle');
      collapsed[sid] = !collapsed[sid];
      save(KEYS.collapsed, collapsed);
      toggle.parentNode.classList.toggle('collapsed', !!collapsed[sid]);
      return;
    }

    var copy = e.target.closest('.copy-btn');
    if (copy) {
      var code = copy.parentNode.parentNode.querySelector('pre code');
      var text = code ? code.textContent : '';
      var done = function () { copy.textContent = '已复制'; setTimeout(function () { copy.textContent = '复制'; }, 1400); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
      } else fallbackCopy(text, done);
      return;
    }

    var opt = e.target.closest('.quiz-opt');
    if (opt) {
      var wrap = opt.closest('[data-quiz]');
      var secId = wrap.getAttribute('data-quiz');
      var sec = findSection(secId);
      var idx = Number(opt.getAttribute('data-idx'));
      quizAnswers[secId] = idx;
      save(KEYS.quiz, quizAnswers);
      var buttons = wrap.querySelectorAll('.quiz-opt');
      Array.prototype.forEach.call(buttons, function (b, i) {
        b.disabled = true;
        b.classList.toggle('correct', i === sec.quiz.answer);
        b.classList.toggle('wrong', i === idx && idx !== sec.quiz.answer);
      });
      wrap.querySelector('.quiz-why').hidden = false;
      return;
    }

    var lopt = e.target.closest('.lquiz-opt');
    if (lopt) {
      var lq = lopt.closest('[data-lq]');
      var lwrap = lopt.closest('[data-lquiz]');
      if (!lq || !lwrap) return;
      var lsecId = lwrap.getAttribute('data-lquiz');
      var lesson = lessonOf(findSection(lsecId));
      if (!lesson) return;
      var c = lesson.check[Number(lq.getAttribute('data-lq'))];
      var lidx = Number(lopt.getAttribute('data-lidx'));
      lquizAnswers[lsecId + ':' + lq.getAttribute('data-lq')] = lidx;
      save(KEYS.lquiz, lquizAnswers);
      Array.prototype.forEach.call(lq.querySelectorAll('.lquiz-opt'), function (b, i) {
        b.disabled = true;
        b.classList.toggle('correct', i === c.answer);
        b.classList.toggle('wrong', i === lidx && lidx !== c.answer);
      });
      lq.querySelector('.lq-why').hidden = false;
      return;
    }

    if (e.target.closest('#resetBtn')) {
      readSet = {}; checks = {}; quizAnswers = {}; lquizAnswers = {};
      save(KEYS.read, []); save(KEYS.checks, {}); save(KEYS.quiz, {}); save(KEYS.lquiz, {});
      render();
      return;
    }
    if (e.target.closest('#themeBtn')) {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next); save(KEYS.theme, next);
      return;
    }
    if (e.target.closest('#menuBtn')) {
      $('sidebar').classList.add('open'); $('scrim').classList.add('show');
      return;
    }
    if (e.target.closest('#scrim')) { closeSidebar(); return; }
  });

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* 忽略 */ }
    document.body.removeChild(ta);
  }

  document.addEventListener('input', function (e) {
    if (e.target.id === 'search') { doSearch(e.target.value); return; }
    if (e.target.hasAttribute('data-glossary-filter')) {
      var kw = e.target.value.trim().toLowerCase();
      var nodes = document.querySelectorAll('dl.glossary > div');
      Array.prototype.forEach.call(nodes, function (n) {
        n.style.display = !kw || n.getAttribute('data-term').indexOf(kw) >= 0 ? '' : 'none';
      });
    }
  });

  document.addEventListener('change', function (e) {
    if (!e.target.hasAttribute('data-check')) return;
    var key = e.target.getAttribute('data-check');
    checks[key] = e.target.checked;
    save(KEYS.checks, checks);
  });

  document.addEventListener('keydown', function (e) {
    var inField = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (e.key === 'Escape') {
      if (inField) { e.target.blur(); $('searchResults').hidden = true; }
      closeSidebar();
      return;
    }
    if (e.key === '/' && !inField) { e.preventDefault(); $('search').focus(); return; }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !inField) {
      var sec = findSection(currentId());
      if (!sec) return;
      var idx = SECTIONS.findIndex(function (s) { return s.id === sec.id; });
      var target = SECTIONS[idx + (e.key === 'ArrowRight' ? 1 : -1)];
      if (target) { e.preventDefault(); goto(target.id); }
    }
  });

  window.addEventListener('hashchange', render);

  // file:// 下「返回知识库」没有意义，隐藏它
  if (location.protocol === 'file:') $('backLink').style.display = 'none';

  renderToc();
  render();
})();
