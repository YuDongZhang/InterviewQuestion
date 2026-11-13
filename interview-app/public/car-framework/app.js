/* 汽车 Framework 体系课 · 页面逻辑（普通 script，零依赖，file:// 可用） */
(function () {
  'use strict';

  var COURSE = window.FW_COURSE;
  var content = document.getElementById('content');
  if (!COURSE) {
    content.innerHTML = '<div class="hero-note">课程数据未加载：请确认 data/course-data.js 存在，或运行 <b>node scripts/car-framework/sync.cjs</b> 重新生成。</div>';
    return;
  }

  var stages = COURSE.stages;
  var meta = COURSE.meta;
  var flat = [];
  stages.forEach(function (s, si) {
    s.lessons.forEach(function (l, li) {
      flat.push({
        id: l.id, title: l.title, from: l.from, level: l.level, minutes: l.minutes,
        hook: l.hook || '', scene: l.scene || '', analogy: l.analogy, goal: l.goal,
        terms: l.terms || [], points: l.points, flow: l.flow, steps: l.steps || [],
        code: l.code || null, car: l.car, pitfalls: l.pitfalls, quiz: l.quiz, task: l.task,
        recap: l.recap || [], deep: l.deep || [],
        stage: s, stageIndex: si, lessonIndex: li, globalIndex: flat.length
      });
    });
  });
  var byId = Object.create(null);
  flat.forEach(function (l) { byId[l.id] = l; });

  var LS_DONE = 'car-fw-progress-v1';
  var LS_THEME = 'car-fw-theme-v1';
  var done = new Set();
  var openStages = new Set();
  var quizAnswers = {};
  var flowTimer = null;
  var flowIndex = 0;
  var flowMax = 0;
  var flowSteps = [];
  var flowDetails = [];
  var currentLesson = null;

  try {
    var saved = JSON.parse(localStorage.getItem(LS_DONE) || '[]');
    if (Array.isArray(saved)) done = new Set(saved);
  } catch (e) { /* file:// 或隐私模式下忽略 */ }

  function saveDone() {
    try { localStorage.setItem(LS_DONE, JSON.stringify([...done])); } catch (e) { /* ignore */ }
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatFrom(arr) {
    var nums = arr.slice().sort(function (a, b) { return a - b; });
    var parts = [], start = nums[0], prev = nums[0];
    for (var i = 1; i <= nums.length; i++) {
      if (i < nums.length && nums[i] === prev + 1) { prev = nums[i]; continue; }
      parts.push(start === prev ? String(start) : start + '–' + prev);
      if (i < nums.length) { start = prev = nums[i]; }
    }
    return parts.join('、');
  }
  function attrNum(n) { return Number(n) || 0; }

  /* ---------- 主题 ---------- */
  function applyTheme(t) {
    document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(LS_THEME, t); } catch (e) { /* ignore */ }
  }
  try { applyTheme(localStorage.getItem(LS_THEME) || 'light'); } catch (e) { applyTheme('light'); }

  /* ---------- 顶部课程顺序 ---------- */
  function renderRoadmap(activeStageId) {
    var label = '<span class="road-label">课程顺序 · ' + stages.length + ' 阶段</span>';
    document.getElementById('roadmap').innerHTML = label + COURSE.order.map(function (o) {
      var s = stages.find(function (x) { return x.id === o.id; });
      var first = s.lessons[0].id;
      return '<a class="road-item' + (o.id === activeStageId ? ' active' : '') + '" href="#' + esc(first) + '">' +
        '<span class="road-no">' + o.no + '</span>' +
        '<span class="road-body"><strong>' + esc(o.title) + '</strong>' +
        '<small>' + s.raw.length + ' 讲 → ' + s.lessons.length + ' 课</small></span></a>';
    }).join('');
  }

  /* ---------- 侧栏目录 ---------- */
  function renderToc(activeStageId, activeId) {
    if (activeStageId) openStages.add(activeStageId);
    else if (openStages.size === 0) openStages.add(stages[0].id); // 首页默认展开第一阶段，便于看到课程列表
    document.getElementById('toc').innerHTML = stages.map(function (s) {
      var open = openStages.has(s.id) ? ' open' : '';
      return '<details class="toc-stage" data-stage="' + esc(s.id) + '"' + open + '>' +
        '<summary><span class="toc-no">' + s.no + '</span>' + esc(s.title) +
        '<span class="toc-count">' + s.raw.length + '→' + s.lessons.length + '</span></summary>' +
        '<ul class="toc-list">' + s.lessons.map(function (l, i) {
          var merged = l.from.length > 1;
          return '<li class="toc-item" data-id="' + esc(l.id) + '">' +
            '<a href="#' + esc(l.id) + '"' + (l.id === activeId ? ' class="active"' : '') + '>' +
            '<span class="toc-idx">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span>' + esc(l.title) +
            (merged ? '<span class="toc-merge">合' + l.from.length + '</span>' : '') + '</a>' +
            '<span class="toc-done">' + (done.has(l.id) ? '✓' : '') + '</span></li>';
        }).join('') + '</ul></details>';
    }).join('');
  }

  function updateProgress() {
    var pct = flat.length ? Math.round(done.size / flat.length * 100) : 0;
    document.getElementById('progressText').textContent = done.size + ' / ' + flat.length + ' 课';
    document.getElementById('progressFill').style.width = pct + '%';
    document.querySelectorAll('.toc-item').forEach(function (li) {
      var c = li.querySelector('.toc-done');
      if (c) c.textContent = done.has(li.dataset.id) ? '✓' : '';
    });
  }

  /* ---------- 首页 ---------- */
  function renderHome() {
    var st = meta.stats;
    document.getElementById('crumb').innerHTML = '<strong>课程总览</strong> · 按阶段顺序组织';
    document.getElementById('pager').innerHTML = '';
    content.innerHTML =
      '<div class="hero">' +
        '<span class="eyebrow">千里马 · 汽车（车机）Android Framework</span>' +
        '<h1>' + esc(meta.headline) + '</h1>' +
        '<p class="lede">' + esc(meta.subtitle) + '</p>' +
        '<div class="hero-note"><strong>这是什么：</strong>' + esc(meta.intro) +
          '<br><strong>关于「汽车」：</strong>原目录名多为「Android 手机大厂…」「高级架构师系列」，是 AOSP 通用基础专题；车机 Framework 正是建立在这套机制之上，CarService / Vehicle HAL 属于上层扩展。因此本教程保留原课程顺序，并给每一课补上「车机视角」，告诉你它在真实座舱里对应什么。' +
          '<br><strong>本次范围：</strong>共 ' + st.stages + ' 个阶段、' + st.lessons + ' 课、' + st.rawSessions + ' 个条目。前 9 个阶段是 AOSP 通用机制与项目线；10~15 阶段补上编译预置、Car Launcher、USB、SOA、蓝牙 BLE、多屏显示；第 16 阶段补上 QNX 与一芯双系统这套底座。17~25 阶段是《Android 车载操作系统开发揭秘》的补充线：EEA 与车载 OS 版图、AAOS 构建与内核、启动链与 CarService、车载音频与多音区、LMKD 查杀、图形缓冲与 VSync、Car App Library 应用开发、FDBus 分层服务发现、AAOS 通知与分发测试。阶段 16 的条目为专题知识点整理（QNX 微内核与 Hypervisor 部分资料未覆盖，依官方文档补充），条目前缀标注了来源。后续新增资料只需再加一个阶段数据文件，页面会自动扩展。' +
        '</div>' +
        '<div class="stat-grid">' +
          '<div class="stat"><b>' + st.stages + '</b><span>阶段</span></div>' +
          '<div class="stat"><b>' + st.rawSessions + '</b><span>条目总数</span></div>' +
          '<div class="stat"><b>' + st.lessons + '</b><span>合并后课程</span></div>' +
          '<div class="stat"><b>' + st.mergedLessons + '</b><span>合并组</span></div>' +
          '<div class="stat"><b>' + st.quizzes + '</b><span>自测题</span></div>' +
        '</div>' +
      '</div>' +

      '<h2 class="section-title">课程顺序（最上面这条路线会一直跟着你）</h2>' +
      '<div class="stage-cards">' + stages.map(function (s) {
        return '<a class="stage-card" href="#' + esc(s.lessons[0].id) + '">' +
          '<div class="sc-head"><span class="sc-no">' + s.no + '</span><h3>' + esc(s.title) + '</h3></div>' +
          '<p class="sc-sub">' + esc(s.subtitle) + '</p>' +
          '<p class="sc-why">' + esc(s.why) + '</p>' +
          '<p class="sc-meta">' + s.raw.length + ' 讲合并为 ' + s.lessons.length + ' 课 · 点击进入 →</p></a>';
      }).join('') + '</div>' +

      '<h2 class="section-title">每一课怎么讲（教育家式闭环）</h2>' +
      '<div class="howto">' +
        '<div><b>① 直觉类比</b>先用生活里的场景建立直觉，不背术语。</div>' +
        '<div><b>② 要点 + 流程动画</b>拆出核心要点，再用可播放的调用链动画一步步走。</div>' +
        '<div><b>③ 源码与车机视角</b>给出关键类/命令，并说明它在座舱里对应的真实功能。</div>' +
        '<div><b>④ 误区 + 自测 + 动手</b>先指出常见坑，再判分检验，最后留一个可执行的任务。</div>' +
      '</div>' +

      '<div class="cta-row">' +
        '<a class="btn" href="#' + esc(flat[0].id) + '">从第 1 课开始 →</a>' +
        '<a class="btn ghost" href="#index">看原目录与合并对照</a>' +
      '</div>' +
      '<p class="index-intro" style="margin-top:18px">' + esc(meta.note) + '<br>' + esc(meta.sourceNote) + '</p>';
  }

  /* ---------- 流程动画 ---------- */
  function stepHead(step) {
    var idx = step.search(/[：:]/);
    return idx > 0 ? step.slice(0, idx) : step;
  }
  // 按「显示宽度」换行：中文按 1 个单位、英数按 0.56；
  // 截断与换行都落在 token 边界上，不会把 Java / Service 这类单词劈成两半。
  function charUnits(ch) { return /[\x00-\xff]/.test(ch) ? 0.56 : 1; }
  function tokenWidth(t) {
    var w = 0;
    for (var j = 0; j < t.length; j++) w += charUnits(t.charAt(j));
    return w;
  }
  // 每行能放几个字由节点宽度决定：MAX 约为字号的倒数，随 NW 等比伸缩
  // 超长标识符：优先在 . _ / 与驼峰处断开（不加连字符），实在切不开才按字符硬切（加 - 表示续行）
  function splitLongToken(t, MAX) {
    var out = [], cur = '';
    var flush = function (hyphen) { if (cur) { out.push(cur + (hyphen ? '-' : '')); cur = ''; } };
    var segs = t.match(/[^._\/]+[._\/]?|[._\/]+/g) || [t];
    segs.forEach(function (seg) {
      if (tokenWidth(cur + seg) <= MAX) { cur += seg; return; }
      flush(false);
      if (tokenWidth(seg) <= MAX) { cur = seg; return; }
      var camel = seg.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|[0-9]+|[^A-Za-z0-9]+/g) || [seg];
      camel.forEach(function (c) {
        if (tokenWidth(c) > MAX - 0.8) {
          var buf = '';
          for (var i = 0; i < c.length; i++) {
            if (buf && tokenWidth(buf + c.charAt(i)) > MAX - 0.8) { out.push(buf + '-'); buf = ''; }
            buf += c.charAt(i);
          }
          cur = buf;
          return;
        }
        if (tokenWidth(cur + c) <= MAX) { cur += c; }
        else { flush(false); cur = c; }
      });
    });
    flush(false);
    return out.length ? out : [t];
  }
  function nodeLines(head, maxUnits) {
    var MAX = maxUnits || 15.2, CAP = MAX * 2 - 1.6;
    var raw = head.match(/[A-Za-z0-9_.\/+\-]+|\s+|[\s\S]/g) || [];
    // 单个 token 本身就宽过节点时先拆开，否则会顶出边框
    var tokens = [];
    raw.forEach(function (t) {
      if (tokenWidth(t) <= MAX) tokens.push(t);
      else splitLongToken(t, MAX).forEach(function (x) { tokens.push(x); });
    });
    var total = 0, cut = 0, truncated = false;
    for (var i = 0; i < tokens.length; i++) {
      var tw = tokenWidth(tokens[i]);
      if (total + tw > CAP) { truncated = true; break; }
      total += tw; cut = i + 1;
    }
    var lines = [], cur = '', w = 0;
    for (var k = 0; k < cut; k++) {
      var t = tokens[k], tkw = tokenWidth(t);
      if (w + tkw > MAX && cur.trim()) {
        if (lines.length >= 2) { truncated = true; break; }
        lines.push(cur.trim()); cur = ''; w = 0;
      }
      cur += t; w += tkw;
    }
    if (cur.trim() && lines.length < 2) lines.push(cur.trim());
    if (!lines.length) lines = [head];
    if (truncated) {
      var li = lines.length - 1;
      lines[li] = lines[li].replace(/\s+$/, '') + '…';
    }
    return lines;
  }
  // 按「可用宽度」分行（蛇形折返），保证一屏内看完、永远不需要横向滑动
  function flowLayout(count, avail) {
    var MINW = 112, MAXW = 232, GAP = 30, VGAP = 26, PAD = 8, NH = 64;
    var A = Math.max(260, Math.round(avail || 900));
    var inner = A - PAD * 2;
    var cols = Math.max(1, Math.min(count, Math.floor((inner + GAP) / (MINW + GAP))));
    var rows = Math.ceil(count / cols);
    var perRow = Math.ceil(count / rows);           // 每行数量尽量均分，避免出现「5+1」这种尾巴
    var NW = (inner - (perRow - 1) * GAP) / perRow;
    NW = Math.max(MINW, Math.min(MAXW, NW));
    var used = perRow * NW + (perRow - 1) * GAP;
    var x0 = PAD + Math.max(0, (inner - used) / 2);  // 节点没撑满时水平居中
    return { A: A, perRow: perRow, rows: rows, NW: NW, GAP: GAP, VGAP: VGAP, PAD: PAD, NH: NH, x0: x0 };
  }
  function flowSvg(steps, avail) {
    var L = flowLayout(steps.length, avail);
    var perRow = L.perRow, NW = L.NW, GAP = L.GAP, NH = L.NH, x0 = L.x0;
    var H = L.PAD * 2 + L.rows * NH + (L.rows - 1) * L.VGAP;
    var MAXU = Math.max(6.4, (NW - 20) / 11.6);
    var out = '<defs><marker id="arrowHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
      '<path d="M 0 0 L 10 5 L 0 10 z" fill="var(--accent)"></path></marker></defs>';
    var pos = [];
    steps.forEach(function (s, i) {
      var r = Math.floor(i / perRow), j = i % perRow;
      var col = (r % 2 === 0) ? j : (perRow - 1 - j);  // 奇数行从右往左，形成折返
      pos.push({ x: x0 + col * (NW + GAP), y: L.PAD + r * (NH + L.VGAP), r: r, j: j });
    });
    steps.forEach(function (s, i) {
      var p = pos[i];
      if (i > 0) {
        var q = pos[i - 1];
        if (p.r === q.r) {                              // 同一行：水平箭头，按行方向取正反
          var midY = p.y + NH / 2;
          var line = (p.x > q.x)
            ? 'x1="' + (q.x + NW + 5) + '" y1="' + midY + '" x2="' + (p.x - 5) + '" y2="' + midY + '"'
            : 'x1="' + (q.x - 5) + '" y1="' + midY + '" x2="' + (p.x + NW + 5) + '" y2="' + midY + '"';
          out += '<line class="demo-arrow" data-at="' + i + '" marker-end="url(#arrowHead)" ' + line + '></line>';
        } else {                                        // 换行：垂直箭头，两节点同列对齐
          var cx = p.x + NW / 2;
          out += '<line class="demo-arrow" data-at="' + i + '" marker-end="url(#arrowHead)" x1="' + cx + '" y1="' + (p.y - L.VGAP + 3) +
            '" x2="' + cx + '" y2="' + (p.y - 5) + '"></line>';
        }
      }
      var lines = nodeLines(stepHead(s), MAXU);
      var ty = p.y + NH / 2 - (lines.length - 1) * 8 + 4;
      out += '<g class="demo-node" data-at="' + i + '" data-step="' + i + '">' +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + NW + '" height="' + NH + '" rx="11"></rect>' +
        '<text class="demo-num" x="' + (p.x + 8) + '" y="' + (p.y + 15) + '">' + (i + 1) + '</text>' +
        '<text x="' + (p.x + NW / 2) + '" y="' + ty + '" text-anchor="middle">' +
        lines.map(function (ln, li2) {
          return '<tspan x="' + (p.x + NW / 2) + '" dy="' + (li2 === 0 ? 0 : 15) + '">' + esc(ln) + '</tspan>';
        }).join('') + '</text></g>';
    });
    return '<svg class="demo-svg" viewBox="0 0 ' + L.A + ' ' + H + '" preserveAspectRatio="xMidYMid meet" ' +
      'style="width:100%;height:auto;max-width:' + L.A + 'px" role="img" aria-label="流程步骤动画">' + out + '</svg>';
  }

  // 按容器实测宽度画流程；容器变宽变窄（窗口缩放、侧栏折叠）自动重画
  function drawFlow(avail) {
    var box = document.getElementById('flowBox');
    if (!box) return;
    box.innerHTML = flowSvg(flowSteps, avail);
    setFlowStep(flowIndex);
  }
  var flowRO = null;
  function watchFlowResize() {
    if (typeof ResizeObserver === 'undefined') return;
    var box = document.getElementById('flowBox');
    if (flowRO) { flowRO.disconnect(); flowRO = null; }
    if (!box) return;
    var lastW = 0;
    flowRO = new ResizeObserver(function (entries) {
      var w = Math.round(entries[0].contentRect.width);
      if (!w || Math.abs(w - lastW) < 24) return;
      lastW = w;
      drawFlow(w);
    });
    flowRO.observe(box);
  }
  function mountFlow() {
    var box = document.getElementById('flowBox');
    if (!box) return;
    var w = Math.round(box.clientWidth || 0);
    drawFlow(w > 240 ? w : 900);   // 无布局环境下（如离线校验）用 900 兜底
    watchFlowResize();
  }

  function setFlowStep(n) {
    flowIndex = n;
    var svg = content.querySelector('.demo-svg');
    if (!svg) return;
    svg.querySelectorAll('[data-at]').forEach(function (el) {
      var at = attrNum(el.dataset.at);
      el.classList.toggle('on', at <= n);
      if (el.classList.contains('demo-node')) el.classList.toggle('current', at === n);
    });
    var step = flowSteps[n] || '';
    var detail = flowDetails[n] || null;
    var cap = document.getElementById('flowCaption');
    if (cap) {
      cap.innerHTML = '<b>第 ' + (n + 1) + ' 步 / ' + flowMax + '</b>　' +
        (detail && detail.d
          ? '<span class="cap-title">' + esc(detail.t) + '</span><span class="cap-desc">' + esc(detail.d) + '</span>'
          : esc(step));
    }
    var counter = document.getElementById('flowCounter');
    if (counter) counter.textContent = '第 ' + (n + 1) + ' / ' + flowMax + ' 步';
  }
  function stopFlow() {
    if (flowTimer) { clearInterval(flowTimer); flowTimer = null; }
    var btn = document.getElementById('flowPlay');
    if (btn) btn.textContent = '▶ 自动播放';
  }
  function toggleFlow() {
    if (flowTimer) { stopFlow(); return; }
    if (flowIndex >= flowMax - 1) flowIndex = -1;
    setFlowStep(flowIndex + 1);
    var btn = document.getElementById('flowPlay');
    if (btn) btn.textContent = '⏸ 暂停';
    flowTimer = setInterval(function () {
      if (flowIndex >= flowMax - 1) { stopFlow(); return; }
      setFlowStep(flowIndex + 1);
    }, 1700);
  }
  function stepFlow(delta) {
    stopFlow();
    setFlowStep(Math.max(0, Math.min(flowMax - 1, flowIndex + delta)));
  }

  /* ---------- 自测 ---------- */
  function quizHtml(l) {
    return l.quiz.map(function (q, i) {
      return '<div class="quiz-card" data-qi="' + i + '">' +
        '<div class="quiz-q"><span class="qn">Q' + (i + 1) + '</span>' + esc(q.q) + '</div>' +
        '<div class="quiz-opts">' + q.o.map(function (o, oi) {
          return '<button type="button" class="quiz-opt" data-opt="' + oi + '">' +
            'ABC'.charAt(oi) + '. ' + esc(o) + '</button>';
        }).join('') + '</div>' +
        '<div class="quiz-why" hidden></div></div>';
    }).join('');
  }

  function onQuizClick(l, btn) {
    var card = btn.closest('.quiz-card');
    if (!card || btn.disabled) return;
    var qi = attrNum(card.dataset.qi);
    var q = l.quiz[qi];
    var chosen = attrNum(btn.dataset.opt);
    card.querySelectorAll('.quiz-opt').forEach(function (b) { b.disabled = true; });
    btn.classList.add(chosen === q.a ? 'correct' : 'wrong');
    if (chosen !== q.a) {
      var right = card.querySelector('.quiz-opt[data-opt="' + q.a + '"]');
      if (right) right.classList.add('correct');
    }
    var why = card.querySelector('.quiz-why');
    why.innerHTML = '<b>解析：</b>' + esc(q.w) +
      (chosen === q.a ? ' <span style="color:var(--ok)">回答正确</span>' : '　正确答案：' + 'ABC'.charAt(q.a));
    why.hidden = false;
    quizAnswers[qi] = chosen === q.a;

    var result = document.getElementById('quizResult');
    var answered = Object.keys(quizAnswers).length;
    if (answered === l.quiz.length) {
      var allRight = Object.keys(quizAnswers).every(function (k) { return quizAnswers[k]; });
      if (result) result.textContent = allRight ? '✔ 全部答对，本节已标记学完' : '有题目答错，可重做一遍再看解析';
      if (allRight) markDone(l.id);
    } else if (result) {
      result.textContent = '已答 ' + answered + ' / ' + l.quiz.length + ' 题';
    }
  }

  function markDone(id) {
    if (!done.has(id)) { done.add(id); saveDone(); updateProgress(); }
    var box = document.getElementById('lessonDone');
    if (box) box.hidden = false;
  }

  /* ---------- 单课 ---------- */
  function renderLesson(l) {
    currentLesson = l;
    quizAnswers = {};
    flowSteps = l.flow || [];
    flowDetails = l.steps || [];
    flowMax = flowSteps.length;
    flowIndex = 0;
    var merged = l.from.length > 1;

    document.getElementById('crumb').innerHTML = '<strong>' + esc(l.stage.title) + '</strong> · 第 ' +
      (l.lessonIndex + 1) + ' 课 / 共 ' + l.stage.lessons.length + ' 课';

    var n = 0;
    var block = function (title, body) {
      n += 1;
      return '<div class="block"><div class="block-label"><i>' + n + '</i> ' + title + '</div>' + body + '</div>';
    };

    var html =
      '<div class="lesson-head">' +
        '<div class="lesson-meta">' +
          '<span class="badge lv">' + esc(l.level) + '</span>' +
          '<span>阶段 ' + l.stage.no + ' · ' + esc(l.stage.title) + '</span>' +
          '<span>约 ' + l.minutes + ' 分钟</span>' +
          (merged ? '<span class="badge merge">合并 ' + l.from.length + ' 讲</span>' : '') +
          '<span class="badge">第 ' + (l.globalIndex + 1) + ' / ' + flat.length + ' 课</span>' +
        '</div>' +
        '<h1>' + esc(l.title) + '</h1>' +
        '<div class="merge-from">' + (merged
          ? '原目录第 ' + formatFrom(l.from) + ' 讲标题相同／连续，已合并为一课精讲'
          : '对应原目录第 ' + l.from[0] + ' 讲') + '</div>' +
        (l.hook ? '<p class="hook">' + esc(l.hook) + '</p>' : '') +
      '</div>';

    if (l.scene) {
      html += block('先在脑子里放个场景',
        '<div class="scene"><span class="scene-tag">场景</span><p>' + esc(l.scene) + '</p></div>');
    }

    html += block('打个比方', '<div class="analogy">' + esc(l.analogy) + '</div>');
    html += block('学完你能做到什么', '<div class="goal">' + esc(l.goal) + '</div>');

    if (l.terms && l.terms.length) {
      html += block('先认几个词',
        '<div class="terms">' + l.terms.map(function (t) {
          return '<div class="term"><b>' + esc(t.k) + '</b><span>' + esc(t.v) + '</span></div>';
        }).join('') + '</div>');
    }

    html += block('核心要点',
      '<div class="points">' + l.points.map(function (p, i) {
        return '<div class="point"><span class="pn">' + (i + 1) + '</span><p>' + esc(p) + '</p></div>';
      }).join('') + '</div>');

    if (l.deep && l.deep.length) {
      html += block('详细讲解 · 把机制讲透',
        '<div class="deep">' + l.deep.map(function (sec) {
          var paras = String(sec.p).split(/\n{2,}/).map(function (para) {
            return '<p>' + esc(para).replace(/\n/g, '<br>') + '</p>';
          }).join('');
          return '<section class="deep-sec">' +
            (sec.h ? '<h3>' + esc(sec.h) + '</h3>' : '') + paras + '</section>';
        }).join('') + '</div>');
    }

    html += block('流程动画 · 一步步走一遍',
      '<div class="flow-card"><div class="flow-box" id="flowBox"></div>' +
      '<div class="flow-caption" id="flowCaption"></div>' +
      '<div class="flow-controls">' +
        '<button type="button" id="flowPrev">← 上一步</button>' +
        '<button type="button" id="flowPlay">▶ 自动播放</button>' +
        '<button type="button" id="flowNext">下一步 →</button>' +
        '<span class="flow-step" id="flowCounter"></span>' +
      '</div></div>');

    if (l.code) {
      html += block('代码 / 命令',
        '<div class="code-card"><div class="code-head">' + esc(l.code.title) + '</div>' +
        '<pre><code>' + esc(l.code.body) + '</code></pre>' +
        '<div class="code-note">' + esc(l.code.note) + '</div></div>');
    }

    html += block('车机视角（这一课在座舱里对应什么）',
      '<div class="car-box"><span class="car-tag">CAR / VEHICLE</span>' + esc(l.car) + '</div>');

    html += block('常见误区',
      '<div class="pitfalls">' + l.pitfalls.map(function (p) {
        return '<div class="pitfall"><span>' + esc(p) + '</span></div>';
      }).join('') + '</div>');

    html += block('自检（答对自动记录进度）',
      '<div class="quiz-list" id="quizList">' + quizHtml(l) + '</div>' +
      '<div class="quiz-foot"><span class="quiz-result" id="quizResult"></span>' +
      '<button type="button" class="quiz-reset" id="quizReset">重做本节自测</button></div>' +
      '<div class="lesson-done" id="lessonDone"' + (done.has(l.id) ? '' : ' hidden') + '>✓ 本节已学完，可以继续下一课了</div>');

    html += block('动手任务',
      '<div class="task-box"><span class="tk">DO IT</span>' + esc(l.task) + '</div>');

    if (l.recap && l.recap.length) {
      html += block('三句话带走',
        '<div class="recap">' + l.recap.map(function (r, i) {
          return '<div class="recap-item"><span class="rn">' + (i + 1) + '</span><p>' + esc(r) + '</p></div>';
        }).join('') + '</div>');
    }

    content.innerHTML = html;
    mountFlow();
    setFlowStep(0);
    renderPager(l);
  }

  function renderPager(l) {
    var pager = document.getElementById('pager');
    if (!l) { pager.innerHTML = ''; return; }
    var prev = flat[l.globalIndex - 1], next = flat[l.globalIndex + 1];
    pager.innerHTML =
      (prev ? '<a href="#' + esc(prev.id) + '">← 上一课<strong>' + esc(prev.title) + '</strong></a>' : '<span></span>') +
      '<span class="pager-mid">第 ' + (l.globalIndex + 1) + ' / ' + flat.length + ' 课 · ' + esc(l.stage.title) + '</span>' +
      (next ? '<a href="#' + esc(next.id) + '" style="text-align:right">下一课 →<strong>' + esc(next.title) + '</strong></a>' : '<span></span>');
  }

  /* ---------- 原目录与合并对照 ---------- */
  function renderIndex() {
    document.getElementById('crumb').innerHTML = '<strong>目录 / 合并对照</strong> · ' + meta.stats.stages + ' 个阶段逐条核对';
    document.getElementById('pager').innerHTML = '';
    var html = '<div class="lesson-head"><div class="lesson-meta">' +
      '<span class="badge lv">目录核对</span><span>' + meta.stats.rawSessions + ' 个条目 → ' + meta.stats.lessons + ' 课</span>' +
      '</div><h1>目录与合并对照</h1>' +
      '<div class="merge-from">按阶段与原始编号顺序排列；标题相同或连续分讲的内容合并到同一课，点课程名可直接跳过去。阶段 16 的条目是 QNX / Hypervisor 专题知识点，前缀标明来自资料还是官方文档补充。</div></div>' +
      '<p class="index-intro">' + esc(meta.note) + '</p>';

    stages.forEach(function (s) {
      html += '<table class="raw-table"><caption>阶段 ' + s.no + ' · ' + esc(s.title) +
        '　<span style="font-weight:400;font-size:11.5px;color:var(--muted)">' + esc(s.source) + '</span></caption>' +
        '<thead><tr><th>编号</th><th>原目录 / 资料里的标题</th><th>合并后课程</th></tr></thead><tbody>' +
        s.raw.map(function (r) {
          var target = s.lessons.find(function (x) { return x.from.indexOf(r.no) >= 0; });
          var isMerged = target && target.from.length > 1;
          return '<tr class="' + (isMerged ? 'merged' : '') + '"><td class="no">' + r.no + '</td>' +
            '<td>' + esc(r.title) + '</td><td class="target">' +
            (target ? '<a href="#' + esc(target.id) + '">' + esc(target.title) + '</a>' : '—') +
            (isMerged ? ' <span class="badge merge">合并</span>' : '') + '</td></tr>';
        }).join('') + '</tbody></table>';
    });
    content.innerHTML = html;
    watchFlowResize();   // 离开单课页时断开流程尺寸监听
  }

  /* ---------- 搜索 ---------- */
  function doSearch(q) {
    var box = document.getElementById('searchResults');
    q = q.trim().toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = [];
    flat.forEach(function (l) {
      var hay = [l.title, l.analogy, l.goal, l.car, l.task]
        .concat(l.points, l.flow, l.pitfalls, l.quiz.map(function (x) { return x.q; }))
        .join(' ').toLowerCase();
      if (hay.indexOf(q) >= 0) hits.push({ id: l.id, title: l.title, sub: l.stage.title + ' · ' + l.level });
    });
    if (hits.length < 12) {
      stages.forEach(function (s) {
        s.raw.forEach(function (r) {
          if (r.title.toLowerCase().indexOf(q) < 0) return;
          var target = s.lessons.find(function (x) { return x.from.indexOf(r.no) >= 0; });
          if (!target) return;
          var label = '原目录：' + r.title;
          if (!hits.some(function (h) { return h.sub === label; })) {
            hits.push({ id: target.id, title: target.title, sub: label });
          }
        });
      });
    }
    box.innerHTML = hits.length
      ? hits.slice(0, 20).map(function (h) {
          return '<button type="button" class="search-hit" data-target="' + esc(h.id) + '">' +
            esc(h.title) + '<small>' + esc(h.sub) + '</small></button>';
        }).join('')
      : '<div class="search-empty">没找到相关内容，换个术语试试（如 binder、getevent、CarService）。</div>';
    box.hidden = false;
  }

  /* ---------- 路由 ---------- */
  function render() {
    stopFlow();
    var key = decodeURIComponent(location.hash.slice(1)) || 'home';
    var activeStageId = null;
    currentLesson = null;
    if (key === 'index') {
      renderIndex();
    } else if (byId[key]) {
      renderLesson(byId[key]);
      activeStageId = byId[key].stage.id;
    } else {
      renderHome();
    }
    renderRoadmap(activeStageId);
    renderToc(activeStageId, byId[key] ? key : null);
    updateProgress();
    document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
  }

  /* ---------- 事件 ---------- */
  document.getElementById('toc').addEventListener('toggle', function (e) {
    var d = e.target;
    if (d.tagName !== 'DETAILS' || !d.dataset.stage) return;
    if (d.open) openStages.add(d.dataset.stage); else openStages.delete(d.dataset.stage);
  }, true);

  document.getElementById('search').addEventListener('input', function (e) { doSearch(e.target.value); });
  document.getElementById('searchResults').addEventListener('click', function (e) {
    var b = e.target.closest('.search-hit');
    if (!b) return;
    location.hash = '#' + b.dataset.target;
    document.getElementById('searchResults').hidden = true;
    document.getElementById('search').value = '';
  });

  content.addEventListener('click', function (e) {
    var t = e.target;
    var node = t.closest('.demo-node');
    if (node) { stopFlow(); setFlowStep(attrNum(node.dataset.step)); return; }
    if (t.closest('#flowPlay')) { toggleFlow(); return; }
    if (t.closest('#flowPrev')) { stepFlow(-1); return; }
    if (t.closest('#flowNext')) { stepFlow(1); return; }
    var opt = t.closest('.quiz-opt');
    if (opt && currentLesson) { onQuizClick(currentLesson, opt); return; }
    if (t.closest('#quizReset') && currentLesson) {
      quizAnswers = {};
      document.getElementById('quizList').innerHTML = quizHtml(currentLesson);
      document.getElementById('quizResult').textContent = '';
      return;
    }
  });

  document.getElementById('themeBtn').addEventListener('click', function () {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  document.getElementById('menuBtn').addEventListener('click', function () {
    document.body.classList.toggle('nav-open');
  });
  document.getElementById('scrim').addEventListener('click', function () {
    document.body.classList.remove('nav-open');
  });
  document.getElementById('resetBtn').addEventListener('click', function () {
    if (!window.confirm('清空全部学习进度？')) return;
    done.clear(); saveDone(); updateProgress(); render();
  });
  document.getElementById('exportBtn').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(COURSE, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'car-framework-course.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
  document.querySelector('.brand').addEventListener('click', function () { location.hash = '#home'; });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if (e.key === '/' && !typing) {
      e.preventDefault(); document.getElementById('search').focus(); return;
    }
    if (e.key === 'Escape') {
      document.getElementById('searchResults').hidden = true;
      document.getElementById('search').blur();
      document.body.classList.remove('nav-open');
      return;
    }
    if (typing || !currentLesson) return;
    var gi = currentLesson.globalIndex;
    if (e.key === 'ArrowLeft' && flat[gi - 1]) { location.hash = '#' + flat[gi - 1].id; }
    if (e.key === 'ArrowRight' && flat[gi + 1]) { location.hash = '#' + flat[gi + 1].id; }
  });

  window.addEventListener('hashchange', render);
  render();
})();
