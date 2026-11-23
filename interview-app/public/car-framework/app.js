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
        diagram: l.diagram || null,
        cls: l.cls || null,
        source: l.source || null,
        practice: l.practice || null,
        official: l.official || null,
        gap: l.gap || null,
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
          '<br><strong>本次范围：</strong>共 ' + st.stages + ' 个阶段、' + st.lessons + ' 课、' + st.rawSessions + ' 个条目。前 9 个阶段是 AOSP 通用机制与项目线；10~15 阶段补上编译预置、Car Launcher、USB、SOA、蓝牙 BLE、多屏显示；第 16 阶段补上 QNX 与一芯双系统这套底座。17~25 阶段是《Android 车载操作系统开发揭秘》的补充线：EEA 与车载 OS 版图、AAOS 构建与内核、启动链与 CarService、车载音频与多音区、LMKD 查杀、图形缓冲与 VSync、Car App Library 应用开发、FDBus 分层服务发现、AAOS 通知与分发测试。26~30 阶段补上量产落地那一段：性能与稳定性专项、CAN/LIN/以太网与诊断、OTA 与升级安全、座舱感知（Camera / DVR / AVM / HUD）、平台适配与量产合规。阶段 16 的条目为专题知识点整理（QNX 微内核与 Hypervisor 部分资料未覆盖，依官方文档补充），条目前缀标注了来源。后续新增资料只需再加一个阶段数据文件，页面会自动扩展。' +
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

  // 详细讲解里的简易表格：连续以 | 开头的行 → 表头 + 数据行（--- 分隔行自动丢弃）
  // 小节正文里允许两种最常用的标记：`行内代码` 与 **加粗**，其余一律转义
  function inlineMd(s) {
    return esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  }
  function deepTable(lines) {
    var rows = lines.map(function (ln) {
      return ln.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (c) { return c.trim(); });
    }).filter(function (r) {
      return !r.every(function (c) { return /^:?-{2,}:?$/.test(c); });
    });
    if (rows.length < 2) return '';
    var head = rows[0], body = rows.slice(1);
    var cell = function (c, tag) {
      return '<' + tag + '>' + inlineMd(c) + '</' + tag + '>';
    };
    return '<div class="deep-table-wrap"><table class="deep-table"><thead><tr>' +
      head.map(function (c) { return cell(c, 'th'); }).join('') +
      '</tr></thead><tbody>' +
      body.map(function (r) {
        return '<tr>' + r.map(function (c) { return cell(c, 'td'); }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function deepBlock(seg) {
    var lines = seg.split(/\r?\n/);
    var meaningful = lines.filter(function (ln) { return ln.replace(/\s+/g, '') !== ''; });
    var isTable = meaningful.length >= 2 && meaningful.every(function (ln) { return /^\s*\|/.test(ln); });
    if (isTable) {
      var t = deepTable(meaningful);
      if (t) return t;
    }
    return '<p>' + inlineMd(seg).replace(/\n/g, '<br>') + '</p>';
  }
  // 详细讲解正文：支持 ```lang 代码块（渲染成代码卡片，源码不挤在段落里）
  // 与 `行内代码`；其余按空行分段、单换行保留，全部转义后输出
  function deepHtml(src) {
    var codes = [];
    var text = String(src == null ? '' : src).replace(/```([\w+#.\-]*)\r?\n?([\s\S]*?)```/g, function (m, lang, body) {
      codes.push({
        lang: (lang || 'text').toLowerCase(),
        body: String(body).replace(/\r/g, '').replace(/^\n/, '').replace(/\s+$/, '')
      });
      return '\u0001' + (codes.length - 1) + '\u0001';
    });
    var parts = text.split(/\u0001(\d+)\u0001/);
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (i % 2 === 1) {
        var c = codes[Number(parts[i])] || { lang: 'text', body: '' };
        out += '<div class="deep-code"><div class="deep-code-head">' + esc(c.lang) + '</div>' +
          '<pre><code>' + esc(c.body) + '</code></pre></div>';
        continue;
      }
      var seg = parts[i].replace(/^\s+|\s+$/g, '');
      if (!seg) continue;
      out += seg.split(/\n{2,}/).map(deepBlock).join('');
    }
    return out;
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

  /* ---------- 图解：时序图 / 结构树，点一步、高亮一步 ---------- */
  var dgDia = null;
  var dgIdx = 0;
  var dgRO = null;

  function dgAllSteps(d) {
    var out = (d && Array.isArray(d.steps)) ? d.steps.slice() : [];
    if (d && d.commit) {
      out.push({
        label: d.commit.label, detail: d.commit.detail, nodes: d.commit.nodes || [],
        from: d.commit.from, to: d.commit.to, commit: true
      });
    }
    return out;
  }

  // 中文按 1 个字宽、英文数字按 0.56，用来估算换行位置（不依赖测量，file:// 下同样准）
  function dgCharW(ch, fs) { return /[\x00-\xff]/.test(ch) ? fs * 0.56 : fs; }
  function dgTextW(t, fs) {
    var w = 0;
    for (var i = 0; i < t.length; i++) w += dgCharW(t.charAt(i), fs);
    return w;
  }
  function dgLines(t, maxW, fs, maxLines) {
    var tokens = String(t == null ? '' : t).match(/[A-Za-z0-9_.\/#+\-]+|\s+|[\s\S]/g) || [];
    var lines = [], cur = '';
    tokens.forEach(function (tk) {
      if (cur && dgTextW(cur + tk, fs) > maxW) {
        lines.push(cur.replace(/\s+$/, ''));
        cur = (tk === ' ') ? '' : tk;
      } else {
        cur += tk;
      }
    });
    if (cur.replace(/\s+$/, '')) lines.push(cur.replace(/\s+$/, ''));
    if (!lines.length) lines.push(String(t || ''));
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1] + '…';
    }
    return lines;
  }
  function dgTreeModel(d) {
    var children = {}, byId = {}, order = [];
    (d.nodes || []).forEach(function (n) {
      byId[n.id] = n;
      var p = n.parent || '__root';
      (children[p] = children[p] || []).push(n);
    });
    (function walk(pid, depth) {
      (children[pid] || []).forEach(function (n) {
        order.push({ node: n, depth: depth });
        walk(n.id, depth + 1);
      });
    })('__root', 0);
    return { order: order, byId: byId };
  }

  function dgTreeSvg(d, avail) {
    var A = Math.max(320, Math.round(avail || 820));
    var model = dgTreeModel(d);
    var allSteps = dgAllSteps(d);
    var commitAt = (d.commit && allSteps.length) ? allSteps.length - 1 : -1;
    // 每个节点被哪些步骤作用：图上一眼能看出「这一步动的是谁」，不点也能读
    var refMap = {};
    allSteps.forEach(function (st, si) {
      (st.nodes || []).forEach(function (id) {
        (refMap[id] = refMap[id] || []).push(si);
      });
    });
    var PAD = 16, IND = 28, NH = 50, VGAP = 9;
    var rows = model.order;
    var H = PAD * 2 + rows.length * NH + Math.max(0, rows.length - 1) * VGAP;
    var rowOf = {};
    var out = '';
    rows.forEach(function (r, i) {
      rowOf[r.node.id] = i;
      var x = PAD + r.depth * IND;
      var y = PAD + i * (NH + VGAP);
      var w = A - PAD * 2 - r.depth * IND;
      if (i > 0) {
        var parent = r.node.parent && model.byId[r.node.parent];
        if (parent) {
          var pi = rowOf[parent.id];
          if (pi !== undefined) {
            var px = PAD + rows[pi].depth * IND + 15;
            var py = PAD + pi * (NH + VGAP) + NH;
            out += '<polyline class="dg-link" points="' + px + ',' + py + ' ' + px + ',' + (y + NH / 2) + ' ' + (x - 9) + ',' + (y + NH / 2) + '"></polyline>';
          }
        }
      }
      var refs = refMap[r.node.id] || [];
      var label = r.node.label || r.node.id;
      var hasNote = !!r.node.note;
      var labelMax = w - 26 - refs.length * 18;
      var labelLines = dgLines(label, Math.max(60, labelMax), 12.5, hasNote ? 1 : 2);
      var labelY = hasNote ? y + 21 : y + NH / 2 - (labelLines.length - 1) * 7 + 4;
      out += '<g class="dg-node" data-id="' + esc(r.node.id) + '">' +
        '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + NH + '" rx="9"></rect>' +
        '<text class="dg-node-label" x="' + (x + 13) + '" y="' + labelY + '">' +
        labelLines.map(function (ln, li) {
          return '<tspan x="' + (x + 13) + '" dy="' + (li === 0 ? 0 : 15) + '">' + esc(ln) + '</tspan>';
        }).join('') + '</text>';
      if (hasNote) {
        var noteLines = dgLines(r.node.note, Math.max(60, labelMax), 10.5, 1);
        out += '<text class="dg-node-note" x="' + (x + 13) + '" y="' + (y + 38) + '">' + esc(noteLines[0]) + '</text>';
      }
      if (refs.length) {
        var bx = x + w - 13;
        for (var ri = refs.length - 1; ri >= 0; ri--) {
          var sti = refs[ri];
          var isCommit = sti === commitAt;
          bx -= 18;
          out += '<g class="dg-badge' + (isCommit ? ' commit' : '') + '">' +
            '<rect x="' + (bx - 8) + '" y="' + (y + NH / 2 - 8) + '" width="16" height="16" rx="' + (isCommit ? 4 : 8) + '"></rect>' +
            '<text text-anchor="middle" x="' + bx + '" y="' + (y + NH / 2 + 3.5) + '">' +
            (isCommit ? 'C' : String(sti + 1)) + '</text></g>';
        }
      }
      out += '</g>';
    });
    return '<svg class="dg-svg" viewBox="0 0 ' + A + ' ' + H + '" preserveAspectRatio="xMidYMid meet" ' +
      'style="width:100%;height:auto;max-width:' + A + 'px" role="img" aria-label="' + esc(d.title || '结构图') + '">' + out + '</svg>';
  }

  function dgSeqSvg(d, avail) {
    var A = Math.max(320, Math.round(avail || 820));
    var actors = d.actors || [];
    var steps = dgAllSteps(d);
    var n = Math.max(1, actors.length);
    var PAD = 14, colW = (A - PAD * 2) / n;
    var HEAD = 52, TOP = HEAD + 44, ROW = 66;
    var H = TOP + steps.length * ROW + 18;
    var xs = actors.map(function (a, i) { return PAD + colW * i + colW / 2; });
    var out = '';
    out += '<defs><marker id="dgArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
      '<path d="M 0 0 L 10 5 L 0 10 z"></path></marker></defs>';
    actors.forEach(function (name, i) {
      var bw = Math.min(colW - 2, 190);
      var fs = bw >= 168 ? 11 : bw >= 130 ? 10.2 : 9.2;
      var nameLines = dgLines(name, bw - 10, fs, 2);
      var baseY = nameLines.length > 1 ? 23 : 31;
      out += '<g class="dg-actor">' +
        '<rect x="' + (xs[i] - bw / 2) + '" y="6" width="' + bw + '" height="40" rx="8"></rect>' +
        '<text text-anchor="middle" style="font-size:' + fs + 'px" x="' + xs[i] + '" y="' + baseY + '">' +
        nameLines.map(function (ln, li) {
          return '<tspan x="' + xs[i] + '" dy="' + (li === 0 ? 0 : 13) + '">' + esc(ln) + '</tspan>';
        }).join('') + '</text></g>';
      out += '<line class="dg-lifeline" x1="' + xs[i] + '" y1="46" x2="' + xs[i] + '" y2="' + (H - 10) + '"></line>';
    });
    steps.forEach(function (st, i) {
      var y = TOP + i * ROW;
      var from = Math.max(0, Math.min(xs.length - 1, st.from == null ? 0 : st.from));
      var to = Math.max(0, Math.min(xs.length - 1, st.to == null ? 0 : st.to));
      var x1 = xs[from], x2 = xs[to];
      var body = '';
      if (from === to) {
        body += '<path class="dg-arrow" marker-end="url(#dgArrow)" d="M ' + (x1 + 6) + ',' + (y - 8) +
          ' C ' + (x1 + 46) + ',' + (y - 8) + ' ' + (x1 + 46) + ',' + (y + 20) + ' ' + (x1 + 14) + ',' + (y + 20) + '"></path>';
      } else {
        var dir = x2 > x1 ? 1 : -1;
        body += '<line class="dg-arrow" marker-end="url(#dgArrow)" x1="' + (x1 + dir * 4) + '" y1="' + y +
          '" x2="' + (x2 - dir * 6) + '" y2="' + y + '"></line>';
      }
      var labelMax = Math.max(120, Math.min(A - 40, Math.abs(x2 - x1) - 30));
      if (labelMax < 160) labelMax = Math.max(colW * 1.5, 160);
      var lines = dgLines(st.label || '', labelMax, 11.5, 2);
      var midX = (x1 + x2) / 2;
      var labelY = y - 10 - (lines.length - 1) * 14;
      body += '<text class="dg-msg-label' + (st.commit ? ' commit' : '') + '" text-anchor="middle" x="' + midX + '" y="' + labelY + '">' +
        lines.map(function (ln, li) {
          return '<tspan x="' + midX + '" dy="' + (li === 0 ? 0 : 14) + '">' + esc(ln) + '</tspan>';
        }).join('') + '</text>';
      if (st.commit) {
        body += '<circle class="dg-commit-dot" cx="' + (PAD + 2) + '" cy="' + y + '" r="4"></circle>';
      }
      out += '<g class="dg-msg' + (st.commit ? ' commit' : '') + '" data-at="' + i + '">' + body + '</g>';
    });
    return '<svg class="dg-svg dg-seq" viewBox="0 0 ' + A + ' ' + H + '" preserveAspectRatio="xMidYMid meet" ' +
      'style="width:100%;height:auto;max-width:' + A + 'px" role="img" aria-label="' + esc(d.title || '时序图') + '">' + out + '</svg>';
  }

  // 状态机图：状态纵排，迁移用左右两条通道画箭头，箭头旁挂步骤编号
  function dgStateSvg(d, avail) {
    var A = Math.max(360, Math.round(avail || 820));
    var PAD = 16, NH = 58, GAP = 52, CH = 58;
    var nodes = d.nodes || [];
    var allSteps = dgAllSteps(d);
    var commitAt = (d.commit && allSteps.length) ? allSteps.length - 1 : -1;
    var refMap = {}, iOf = {};
    nodes.forEach(function (nd, i) { iOf[nd.id] = i; });
    var edges = [], edgeBy = {};
    allSteps.forEach(function (st, si) {
      var ns = st.nodes || [];
      ns.forEach(function (id) { (refMap[id] = refMap[id] || []).push(si); });
      if (ns.length === 2 && ns[0] !== ns[1]) {
        var key = ns[0] + '>' + ns[1];
        var e = edgeBy[key];
        if (!e) { e = edgeBy[key] = { from: ns[0], to: ns[1], steps: [] }; edges.push(e); }
        e.steps.push(si);
      }
    });
    var x0 = PAD + CH, W = A - 2 * (PAD + CH);
    var H = PAD * 2 + nodes.length * NH + Math.max(0, nodes.length - 1) * GAP;
    var out = '<defs><marker id="dgArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
      '<path d="M 0 0 L 10 5 L 0 10 z"></path></marker></defs>';
    var yOf = function (i) { return PAD + i * (NH + GAP); };
    edges.forEach(function (e) {
      var i = iOf[e.from], j = iOf[e.to];
      if (i === undefined || j === undefined) return;
      var sy = yOf(i) + NH / 2, ty = yOf(j) + NH / 2, down = j > i;
      var cx = down ? PAD + 26 : A - PAD - 26;
      var sx = down ? x0 - 12 : x0 + W + 12;
      var ex = down ? x0 - 8 : x0 + W + 8;
      var on = e.steps.indexOf(dgIdx) >= 0;
      var past = !on && e.steps.some(function (si) { return si < dgIdx; });
      out += '<g class="dg-edge' + (on ? ' on' : past ? ' past' : '') + '" data-steps="' + e.steps.join(',') + '">' +
        '<path class="dg-edge-path" marker-end="url(#dgArrow)" d="M ' + sx + ' ' + sy +
        ' L ' + cx + ' ' + sy + ' L ' + cx + ' ' + ty + ' L ' + ex + ' ' + ty + '"></path>';
      var by = (sy + ty) / 2;
      e.steps.forEach(function (si, k) {
        var yy = by + k * 19 - (e.steps.length - 1) * 9.5;
        var isC = si === commitAt;
        out += '<g class="dg-badge' + (isC ? ' commit' : '') + '" transform="translate(' + cx + ',' + (yy - 8) + ')">' +
          '<rect x="-8" y="0" width="16" height="16" rx="' + (isC ? 4 : 8) + '"></rect>' +
          '<text text-anchor="middle" x="0" y="11.5">' + (isC ? 'C' : String(si + 1)) + '</text></g>';
      });
      out += '</g>';
    });
    nodes.forEach(function (nd, i) {
      var y = yOf(i);
      var refs = refMap[nd.id] || [];
      var labelMax = W - 30 - refs.length * 18;
      out += '<g class="dg-node dg-state" data-id="' + esc(nd.id) + '">' +
        '<rect x="' + x0 + '" y="' + y + '" width="' + W + '" height="' + NH + '" rx="10"></rect>' +
        '<text class="dg-node-label" x="' + (x0 + 15) + '" y="' + (nd.note ? y + 24 : y + NH / 2 + 5) + '">' +
        esc(dgLines(nd.label || nd.id, Math.max(70, labelMax), 13, 1)[0]) + '</text>';
      if (nd.note) {
        out += '<text class="dg-node-note" x="' + (x0 + 15) + '" y="' + (y + 42) + '">' +
          esc(dgLines(nd.note, Math.max(70, labelMax), 10.5, 1)[0]) + '</text>';
      }
      if (refs.length) {
        var bx = x0 + W - 13;
        for (var ri = refs.length - 1; ri >= 0; ri--) {
          var si = refs[ri], isC = si === commitAt;
          bx -= 18;
          out += '<g class="dg-badge' + (isC ? ' commit' : '') + '">' +
            '<rect x="' + (bx - 8) + '" y="' + (y + NH / 2 - 8) + '" width="16" height="16" rx="' + (isC ? 4 : 8) + '"></rect>' +
            '<text text-anchor="middle" x="' + bx + '" y="' + (y + NH / 2 + 3.5) + '">' +
            (isC ? 'C' : String(si + 1)) + '</text></g>';
        }
      }
      out += '</g>';
    });
    return '<svg class="dg-svg dg-state-svg" viewBox="0 0 ' + A + ' ' + H + '" preserveAspectRatio="xMidYMid meet" ' +
      'style="width:100%;height:auto;max-width:' + A + 'px" role="img" aria-label="' + esc(d.title || '状态机图') + '">' + out + '</svg>';
  }

  // 嵌套结构树：穿插在详细讲解里，只读不改（不参与点步骤高亮）
  // 颜色按「层深 + 同层序号」取色，同一课里不同分支不同色，不做统一色板
  var DG_NEST_COLORS = ['#0f766e', '#4338ca', '#b45309', '#be123c', '#6d28d9',
    '#0369a1', '#4d7c0f', '#c2410c', '#0e7490', '#7c2d12'];
  function dgNestSvg(d, avail) {
    var A = Math.max(300, Math.round(avail || 740));
    var model = dgTreeModel(d);
    var PAD = 13, IND = 26, NH = 44, VGAP = 8;
    var rows = model.order;
    var H = PAD * 2 + rows.length * NH + Math.max(0, rows.length - 1) * VGAP;
    var sibIdx = {}, seen = {};
    (d.nodes || []).forEach(function (n) {
      var p = n.parent || '__root';
      seen[p] = (seen[p] || 0);
      sibIdx[n.id] = seen[p]++;
    });
    var rowOf = {}, out = '';
    rows.forEach(function (r, i) {
      rowOf[r.node.id] = i;
      var x = PAD + r.depth * IND;
      var y = PAD + i * (NH + VGAP);
      var w = A - PAD * 2 - r.depth * IND;
      var color = DG_NEST_COLORS[(r.depth * 3 + (sibIdx[r.node.id] || 0)) % DG_NEST_COLORS.length];
      if (i > 0 && r.node.parent && model.byId[r.node.parent]) {
        var pi = rowOf[r.node.parent];
        if (pi !== undefined) {
          var px = PAD + rows[pi].depth * IND + 14;
          var py = PAD + pi * (NH + VGAP) + NH;
          out += '<polyline class="dg-nest-link" points="' + px + ',' + py + ' ' + px + ',' +
            (y + NH / 2) + ' ' + (x - 8) + ',' + (y + NH / 2) + '"></polyline>';
        }
      }
      var label = r.node.label || r.node.id;
      var hasNote = !!r.node.note;
      var labelLines = dgLines(label, Math.max(60, w - 30), 12, hasNote ? 1 : 2);
      var labelY = hasNote ? y + 19 : y + NH / 2 - (labelLines.length - 1) * 7 + 4;
      out += '<g class="dg-nest-node" data-id="' + esc(r.node.id) + '">' +
        '<rect class="dg-nest-rect" x="' + x + '" y="' + y + '" width="' + w + '" height="' + NH + '" rx="8" ' +
        'style="stroke:' + color + '"></rect>' +
        '<rect class="dg-nest-bar" x="' + x + '" y="' + y + '" width="4" height="' + NH + '" rx="2" ' +
        'style="fill:' + color + '"></rect>' +
        '<text class="dg-nest-label" x="' + (x + 13) + '" y="' + labelY + '">' +
        labelLines.map(function (ln, li) {
          return '<tspan x="' + (x + 13) + '" dy="' + (li === 0 ? 0 : 14) + '">' + esc(ln) + '</tspan>';
        }).join('') + '</text>';
      if (hasNote) {
        out += '<text class="dg-nest-note" x="' + (x + 13) + '" y="' + (y + 33) + '">' +
          esc(dgLines(r.node.note, Math.max(60, w - 30), 10, 1)[0]) + '</text>';
      }
      out += '</g>';
    });
    return '<div class="deep-nest"><div class="deep-nest-head">' + esc(d.title || '结构图') + '</div>' +
      '<svg class="dg-svg dg-nest-svg" viewBox="0 0 ' + A + ' ' + H + '" preserveAspectRatio="xMidYMid meet" ' +
      'style="width:100%;height:auto;max-width:' + A + 'px" role="img" aria-label="' + esc(d.title || '结构图') + '">' +
      out + '</svg></div>';
  }

  function dgDraw(avail) {
    var box = document.getElementById('dgCanvas');
    if (!box || !dgDia) return;
    box.innerHTML = dgDia.kind === 'tree' ? dgTreeSvg(dgDia, avail)
      : dgDia.kind === 'state' ? dgStateSvg(dgDia, avail)
        : dgSeqSvg(dgDia, avail);
    setDgStep(dgIdx);
  }
  function dgSetCaption(html) {
    var cap = document.getElementById('dgCaption');
    if (cap) cap.innerHTML = html;
  }
  function setDgStep(i) {
    if (!dgDia) return;
    var steps = dgAllSteps(dgDia);
    dgIdx = Math.max(0, Math.min(steps.length - 1, i));
    var st = steps[dgIdx];
    document.querySelectorAll('.dg-step').forEach(function (b) {
      b.classList.toggle('on', Number(b.dataset.i) === dgIdx);
    });
    if (dgDia.kind === 'tree' || dgDia.kind === 'state') {
      var model = dgDia.kind === 'tree' ? dgTreeModel(dgDia) : null;
      var on = {}, ctx = {};
      (st.nodes || []).forEach(function (id) {
        on[id] = 1;
        if (!model) return;
        var p = model.byId[id] && model.byId[id].parent;
        while (p && model.byId[p]) { ctx[p] = 1; p = model.byId[p].parent; }
      });
      document.querySelectorAll('.dg-node').forEach(function (g) {
        var id = g.dataset.id;
        g.classList.toggle('on', !!on[id]);
        g.classList.toggle('ctx', !!ctx[id] && !on[id]);
      });
      document.querySelectorAll('.dg-edge').forEach(function (g) {
        var ss = (g.dataset.steps || '').split(',').map(Number);
        var here = ss.indexOf(dgIdx) >= 0;
        g.classList.toggle('on', here);
        g.classList.toggle('past', !here && ss.some(function (s) { return s < dgIdx; }));
      });
    }
    document.querySelectorAll('.dg-msg').forEach(function (g) {
      var at = Number(g.dataset.at);
      g.classList.toggle('on', at === dgIdx);
      g.classList.toggle('past', at < dgIdx);
    });
    dgSetCaption('<b>第 ' + (dgIdx + 1) + ' / ' + steps.length + ' 步</b>　<span class="dg-cap-t">' +
      esc(st.label || '') + '</span><span class="dg-cap-d">' + esc(st.detail || '') + '</span>');
  }
  function dgFocusNode(id) {
    if (!dgDia || (dgDia.kind !== 'tree' && dgDia.kind !== 'state')) return;
    var chain = {}, node = null;
    if (dgDia.kind === 'tree') {
      var model = dgTreeModel(dgDia);
      node = model.byId[id];
      if (!node) return;
      var p = node.parent;
      while (p && model.byId[p]) { chain[p] = 1; p = model.byId[p].parent; }
    } else {
      (dgDia.nodes || []).forEach(function (nd) { if (nd.id === id) node = nd; });
      if (!node) return;
    }
    document.querySelectorAll('.dg-step').forEach(function (b) { b.classList.remove('on'); });
    document.querySelectorAll('.dg-node').forEach(function (g) {
      g.classList.toggle('on', g.dataset.id === id);
      g.classList.toggle('ctx', !!chain[g.dataset.id]);
    });
    dgSetCaption('<b>' + (dgDia.kind === 'state' ? '状态' : '节点') + '</b>　<span class="dg-cap-t">' + esc(node.label || id) + '</span>' +
      '<span class="dg-cap-d">' + esc(node.note || '（这个容器没有被单列说明）') + '</span>');
  }
  function dgMount() {
    var box = document.getElementById('dgCanvas');
    if (!box || !dgDia) return;
    var w = Math.round(box.clientWidth || 0);
    dgDraw(w > 240 ? w : 820);
    if (typeof ResizeObserver !== 'undefined') {
      if (dgRO) { dgRO.disconnect(); dgRO = null; }
      var lastW = w;
      dgRO = new ResizeObserver(function (entries) {
        var nw = Math.round(entries[0].contentRect.width);
        if (!nw || Math.abs(nw - lastW) < 24) return;
        lastW = nw;
        dgDraw(nw);
      });
      dgRO.observe(box);
    }
  }
  /* ---------- 分层图：左「操作序列」+ 右「彩色嵌套容器」+ 底部一次提交 ---------- */
  var NF_PALETTE = [
    { line: '#6d28d9', bg: '#f6f4ff' }, { line: '#1d4ed8', bg: '#f1f5ff' },
    { line: '#0f766e', bg: '#effbf7' }, { line: '#b45309', bg: '#fffaf0' },
    { line: '#0369a1', bg: '#f0f9ff' }, { line: '#4d7c0f', bg: '#f8fee9' },
    { line: '#7c3aed', bg: '#f7f3ff' }, { line: '#0e7490', bg: '#edfeff' },
    { line: '#a16207', bg: '#fefce8' }, { line: '#3f6212', bg: '#f9fbe9' }
  ];
  function nfBuild(d) {
    var steps = dgAllSteps(d);
    var all = (d.nodes || []).slice();
    var byId = {};
    all.forEach(function (nd) { byId[nd.id] = nd; });
    var root = { id: '@root', label: '', note: '', children: [], badges: [], depth: 0 };
    var push = function (parent, nd, depth) {
      var n = { id: nd.id, label: nd.label || nd.id, note: nd.note || '', children: [], badges: [], depth: depth };
      parent.children.push(n);
      byId[nd.id] = byId[nd.id] || nd;
      return n;
    };
    if (d.kind === 'tree') {
      var kids = all.filter(function (nd) { return !nd.parent; });
      // 只有一个根节点时，直接用它当最外层框，不再套一层标题（避免和标题条重复）
      if (kids.length === 1) {
        root = { id: '@root', originId: kids[0].id, label: kids[0].label || kids[0].id, note: kids[0].note || '', children: [], badges: [], depth: 0 };
        var wrapRoot = function (parent, node, depth) {
          all.filter(function (x) { return x.parent === node.id; }).forEach(function (c) {
            var w = push(parent, c, depth);
            wrapRoot(w, c, depth + 1);
          });
        };
        wrapRoot(root, kids[0], 1);
      } else {
        root.label = d.title || '容器树';
        root.note = '层级归属 · ' + steps.length + ' 步';
        var walk = function (parent, node, depth) {
          var wrapped = push(parent, node, depth);
          all.filter(function (x) { return x.parent === node.id; }).forEach(function (c) {
            walk(wrapped, c, depth + 1);
          });
        };
        kids.forEach(function (k) { walk(root, k, 1); });
      }
      var idOf = {};
      var flatten = function (n) { if (n.id !== '@root') idOf[n.id] = n; else if (n.originId) idOf[n.originId] = n; n.children.forEach(flatten); };
      flatten(root);
      steps.forEach(function (st, si) {
        (st.nodes || []).forEach(function (id) {
          if (idOf[id]) idOf[id].badges.push(si);
        });
      });
    } else if (d.kind === 'state') {
      root.label = '状态机';
      root.note = (d.nodes || []).length + ' 个状态 · ' + steps.length + ' 步迁移';
      var ids = {};
      (d.nodes || []).forEach(function (nd) { var w = push(root, nd, 1); ids[nd.id] = w; });
      steps.forEach(function (st, si) {
        var ns = st.nodes || [];
        var target = ns.length > 1 ? ns[1] : ns[0];
        if (ids[target]) {
          ids[target].badges.push(si);
          var leaf = { id: 'st' + si, label: '第 ' + (si + 1) + ' 步 · ' + nfClean(st.label), note: nfTrim(st.detail), children: [], badges: [si], depth: 2 };
          ids[target].children.push(leaf);
        } else if (ids[ns[0]]) {
          ids[ns[0]].badges.push(si);
        }
      });
    } else {
      var actors = d.actors || [];
      root.label = '整条链路';
      root.note = actors.length + ' 个参与者 · ' + steps.length + ' 步（左列的每一步落在右边哪个模块）';
      var anodes = {};
      actors.forEach(function (name, i) {
        var w = push(root, { id: 'a' + i, label: name, note: '参与者' }, 1);
        anodes[i] = w;
      });
      steps.forEach(function (st, si) {
        var to = st.to == null ? st.from : st.to;
        var from = st.from == null ? to : st.from;
        [from, to].forEach(function (ix) {
          if (ix != null && anodes[ix] && anodes[ix].badges.indexOf(si) < 0) anodes[ix].badges.push(si);
        });
        var host = anodes[to] || anodes[from];
        if (!host) return;
        host.children.push({
          id: 'st' + si,
          label: '第 ' + (si + 1) + ' 步 · ' + nfClean(st.label),
          note: nfTrim(st.detail),
          children: [], badges: [si], depth: 2
        });
      });
    }
    var paint = function (n) {
      var p = NF_PALETTE[((n.depth || 0) * 3 + n.children.length) % NF_PALETTE.length];
      n.cls = p;
      n.children.forEach(paint);
    };
    paint(root);
    return { root: root, steps: steps };
  }
  function nfClean(t) {
    return String(t || '').replace(/^[①-⑳㉑-㉟\s]+/, '').replace(/^第\s*\d+\s*步[：:·\s]*/, '').trim();
  }
  function nfTrim(t) {
    var s = String(t || '').replace(/\s+/g, ' ').trim();
    return s.length > 60 ? s.slice(0, 58) + '…' : s;
  }
  function nfNodeHtml(n) {
    var badge = n.badges.map(function (si) {
      var st = nfModelRef.steps[si];
      var isC = st && st.commit;
      return '<span class="nf-badge' + (isC ? ' commit' : '') + '">' + (isC ? 'C' : String(si + 1)) + '</span>';
    }).join('');
    var kids = n.children.length ? '<div class="nf-children">' + n.children.map(nfNodeHtml).join('') + '</div>' : '';
    return '<div class="nf-node nf-d' + n.depth + '" data-id="' + esc(n.id) + '" data-badges="' + n.badges.join(',') + '"' +
      ' style="--nf-line:' + n.cls.line + ';--nf-bg:' + n.cls.bg + '">' +
      '<div class="nf-head"><span class="nf-label">' + esc(n.label) + '</span>' +
      (badge ? '<span class="nf-badges">' + badge + '</span>' : '') + '</div>' +
      (n.note ? '<div class="nf-note">' + esc(n.note) + '</div>' : '') + kids + '</div>';
  }
  var nfModelRef = null;
  // 详细讲解里的嵌套树也用同一套彩色容器框，整站视觉统一
  function nstHtml(nest) {
    var model = nfBuild({ kind: 'tree', nodes: nest.nodes || [], title: nest.title || '', steps: [] });
    // nfNodeHtml 通过 nfModelRef 取步骤信息；这里只在渲染期间临时替换，
    // 结束后必须还原成主图解的 model，否则 nfSetStep 会拿到一个 0 步模型。
    var saved = nfModelRef;
    nfModelRef = model;
    var html = '<div class="nf-embed"><div class="nf-embed-head">' + esc(nest.title || '结构') + '</div>' +
      '<div class="nf-tree">' + nfNodeHtml(model.root) + '</div></div>';
    nfModelRef = saved;
    return html;
  }
  function nfHtml(l) {
    var d = l.diagram;
    var model = nfBuild(d);
    nfModelRef = model;
    var steps = model.steps;
    return '<div class="block"><div class="block-label"><i>图</i> 图解 · 点左侧一步，右侧节点亮起来' +
      '<span class="dg-kind">' + (d.kind === 'tree' ? '容器树' : d.kind === 'state' ? '状态机' : '链路分层') + '</span></div>' +
      '<div class="nf-card">' +
        '<div class="nf-title">' + esc(d.title || '') +
        '<span class="nf-kicker">点左侧步骤 → 高亮右侧节点</span></div>' +
        '<div class="nf-body">' +
          '<div class="nf-left">' +
            '<div class="nf-left-head">操作序列' + (d.subtitle ? '<span class="nf-sub">（' + esc(d.subtitle) + '）</span>' : '') + '</div>' +
            steps.map(function (st, i) {
              return '<button type="button" class="nf-step' + (st.commit ? ' commit' : '') + '" data-i="' + i + '">' +
                '<span class="nf-no">' + (st.commit ? 'C' : i + 1) + '</span>' +
                '<span class="nf-t">' + esc(nfClean(st.label)) + '</span></button>';
            }).join('') +
          '</div>' +
          '<div class="nf-right">' +
            '<div class="nf-right-head">层级结构 <span class="nf-legend"><i></i>红色 = 当前这一步动的节点</span></div>' +
            '<div class="nf-tree" id="nfTree">' + nfNodeHtml(model.root) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="nf-cap" id="dgCaption"></div>' +
      '</div></div>';
  }
  function nfSetStep(i) {
    if (!nfModelRef || !nfModelRef.steps || !nfModelRef.steps.length) return;
    var steps = nfModelRef.steps;
    var idx = Math.max(0, Math.min(steps.length - 1, i));
    nfIdx = idx;
    var st = steps[idx];
    document.querySelectorAll('.nf-step').forEach(function (b) {
      b.classList.toggle('on', Number(b.dataset.i) === idx);
    });
    document.querySelectorAll('.nf-node').forEach(function (el) {
      var bs = (el.dataset.badges || '').split(',').filter(Boolean).map(Number);
      el.classList.toggle('on', bs.indexOf(idx) >= 0);
      el.classList.remove('ctx');
    });
    document.querySelectorAll('.nf-node.on').forEach(function (el) {
      var p = el.parentElement ? el.parentElement.closest('.nf-node') : null;
      while (p) { p.classList.add('ctx'); p = p.parentElement ? p.parentElement.closest('.nf-node') : null; }
    });
    dgSetCaption('<b>第 ' + (idx + 1) + ' / ' + steps.length + ' 步</b>　<span class="dg-cap-t">' +
      esc(nfClean(st.label)) + '</span>' + (st.commit ? '<span class="nf-commit-tag">一次提交</span>' : '') +
      '<span class="dg-cap-d">' + esc(st.detail || '') + '</span>');
  }
  var nfIdx = 0;

  function dgHtml(l) {
    var d = l.diagram;
    var steps = dgAllSteps(d);
    return '<div class="block"><div class="block-label"><i>图</i> 图解 · 点一步，看一步' +
      '<span class="dg-kind">' + (d.kind === 'tree' ? '容器树' : d.kind === 'state' ? '状态机' : '时序图') + '</span></div>' +
      '<div class="dg-card">' +
        '<div class="dg-title">' + esc(d.title || '') + '</div>' +
        '<div class="dg-body">' +
          '<div class="dg-steps" id="dgSteps">' + steps.map(function (st, i) {
            return '<button type="button" class="dg-step' + (st.commit ? ' commit' : '') + '" data-i="' + i + '">' +
              '<span class="dg-no">' + (st.commit ? 'C' : i + 1) + '</span>' +
              '<span class="dg-name">' + esc(st.label || '') + '</span></button>';
          }).join('') + '</div>' +
          '<div class="dg-canvas" id="dgCanvas"></div>' +
        '</div>' +
        '<div class="dg-caption" id="dgCaption"></div>' +
      '</div></div>';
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

  function activityFigs() {
    var base = 'assets/activity/';
    var article = 'https://juejin.cn/post/6878190001012604936';
    return '<div class="act-figs">' +
      '<figure class="act-fig"><a href="' + base + 'activity-launch-flow-hd.webp" target="_blank" rel="noopener">' +
        '<img src="' + base + 'activity-launch-flow-hd.webp" alt="Activity 启动主链路：Launcher 到 ATMS，再到新 App 进程" loading="lazy">' +
      '</a><figcaption><b>图 1 · 进程启动主链路</b><i>原尺寸 · 可左右滑动 · 点图放大</i>Launcher → ActivityManagerProxy → ActivityManagerService / ATMS → ActivityStackSupervisor → ApplicationThreadProxy → 新进程 ActivityThread。图中两处红色虚线都是跨进程 Binder 调用。</figcaption></figure>' +
      '<figure class="act-fig"><a href="' + base + 'activity-ipc-hd.webp" target="_blank" rel="noopener">' +
        '<img src="' + base + 'activity-ipc-hd.webp" alt="Activity 启动涉及的进程间通信：Binder 与 Socket" loading="lazy">' +
      '</a><figcaption><b>图 2 · 启动涉及的进程间通信</b><i>原尺寸 · 可左右滑动 · 点图放大</i>Launcher 与 AMS 走 Binder；system_server 与 Zygote 走 Socket；Zygote fork 出新 App 进程后，App 再通过 Binder 回到 AMS。</figcaption></figure>' +
      '<figure class="act-fig"><a href="' + base + 'activity-binder-hd.webp" target="_blank" rel="noopener">' +
        '<img src="' + base + 'activity-binder-hd.webp" alt="attachApplication：App 获取 AMS 代理并传 ApplicationThread Binder" loading="lazy">' +
      '</a><figcaption><b>图 3 · attachApplication 的两次 Binder</b><i>原尺寸 · 可左右滑动 · 点图放大</i>App 先用 ActivityManager.getService() 拿到 AMS 代理，再调用 attachApplication(mAppThread) 把自己的 ApplicationThread Binder 交给 AMS，AMS 将它存进 ProcessRecord。</figcaption></figure>' +
      '<div class="act-src">图源：<a href="' + article + '" target="_blank" rel="noopener">掘金《Activity 启动流程》 · 佐佐佑佑</a>（基于 Android 10 源码整理，版权归原作者；仅作课程参考）<br>窄屏可左右滑动查看，点图可打开原图。</div>' +
      '</div>';
  }


  // 阶段 6 的动画入口（lab/wm.html，每课一个场景）
  function animHtml(id) {    return '<div class="anim-card">' +
      '<iframe src="lab/wm.html?embed=1&amp;id=' + id + '&amp;t=0" loading="lazy" title="' + id + ' 动画"></iframe>' +
      '<div class="anim-cap"><span>播放 / 暂停 / 拖进度条 / 点阶段直接跳；窗口的 bounds 在设备屏里实时变形</span>' +
      '<span class="anim-links"><a href="lab/wm.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a>' +
      '<a href="lab/wm.html" target="_blank" rel="noopener">阶段 6 全部 31 课 →</a></span></div>' +
      '</div>';
  }

  // 其余章节的流程动画入口（lab/flow.html，从图解步骤自动生成，424 课）
  function inputHtml(id) {
    if (id === 's4-01') return flowHtml(id);
    return '<div class="anim-card input">' +
      '<iframe src="lab/input.html?embed=1&amp;id=' + id + '" loading="lazy" title="' + id + ' Input 分层动画"></iframe>' +
      '<div class="anim-cap"><span>浅色分层：点一步，看当前环节高亮；链路地图、方法、数据形态和进程边界都跟着换。</span>' +
      '<span class="anim-links"><a href="lab/input.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a></span></div>' +
      '</div>';
  }

  function archHtml() {
    return '<div class="anim-card arch">' +
      '<iframe src="lab/input-arch.html?embed=1" loading="lazy" title="Input 客户端服务端架构动画"></iframe>' +
      '<div class="anim-cap"><span>按参考架构重绘：设备 → EventHub → Reader → Dispatcher → Socket 对 → App；点步骤看高亮和回执。</span>' +
      '<span class="anim-links"><a href="lab/input-arch.html" target="_blank" rel="noopener">新窗口打开 →</a></span></div>' +
      '</div>';
  }

  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type !== 'fw-frame-height') return;
    var frames = document.querySelectorAll('.anim-card.input iframe, .anim-card.arch iframe');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) {
        frames[i].style.height = Math.max(560, parseInt(d.height, 10) || 0) + 'px';
      }
    }
  });

  function flowHtml(id) {
    if (id === 's4-01') {
      return '<div class="anim-card touch">' +
        '<iframe src="lab/touch.html?embed=1&amp;id=s4-01" loading="lazy" title="s4-01 触摸七层链路"></iframe>' +
        '<div class="anim-cap"><span>七层、六次转译：黄点从触摸 IC 逐层落到 App；每一步都显示“这一层输入什么、输出什么、在哪个进程”。</span>' +
        '<span class="anim-links"><a href="lab/touch.html?id=s4-01" target="_blank" rel="noopener">新窗口打开 →</a></span></div>' +
        '</div>';
    }
    return '<div class="anim-card">' +
      '<iframe src="lab/flow.html?embed=1&amp;id=' + id + '" loading="lazy" title="' + id + ' 流程动画"></iframe>' +
      '<div class="anim-cap"><span>消息一颗一颗飞过去：黄点是这次调用，起点是发起方、终点是接收方；参数 / 类 / 方法随步骤变</span>' +
      '<span class="anim-links"><a href="lab/flow.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a>' +
      '<a href="lab/flow.html" target="_blank" rel="noopener">全站 424 课流程动画 →</a></span></div>' +
      '</div>';
  }

  // 容器树 / 状态机课：逐层展开、逐状态跳转（lab/nest.html，16 课）
  function nestHtml(id) {
    return '<div class="anim-card">' +
      '<iframe src="lab/nest.html?embed=1&amp;id=' + id + '" loading="lazy" title="' + id + ' 结构动画"></iframe>' +
      '<div class="anim-cap"><span>容器树课看嵌套层级与同层顺序，状态机课看一次迁移怎么把状态换掉；参数条给层级深度 / 父容器 / 当前状态</span>' +
      '<span class="anim-links"><a href="lab/nest.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a>' +
      '<a href="lab/nest.html" target="_blank" rel="noopener">全部 16 课结构动画 →</a></span></div>' +
      '</div>';
  }

  // 第三章：开机链每一课都画成“进程框 + 内部组件 + 真实连接”，而不是通用时序图
  function bootFlowHtml(id) {
    return '<div class="anim-card bootflow">' +
      '<iframe src="lab/boot-flow.html?embed=1&amp;id=' + id + '" loading="lazy" title="' + id + ' 开机链进程图"></iframe>' +
      '<div class="anim-cap"><span>三列进程横向排开：框里是真正干活的类 / 服务，框与框之间是 Binder、Socket、属性或 EGL 连接；点一步只亮这一步的组件和连线。</span>' +
      '<span class="anim-links"><a href="lab/boot-flow.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a>' +
      '<a href="lab/boot-flow.html" target="_blank" rel="noopener">第三章 18 课开机链 →</a></span></div>' +
      '</div>';
  }

  // 其他章节：参与者确实是进程的课，同样画成“进程框 + 内部组件 + 真实连接”（lab/proc-scenes.js 手写）
  function procFlowHtml(id) {
    return '<div class="anim-card bootflow">' +
      '<iframe src="lab/proc-flow.html?embed=1&amp;id=' + id + '" loading="lazy" title="' + id + ' 进程、组件与连接"></iframe>' +
      '<div class="anim-cap"><span>进程横向排开：框里是真正干活的类 / 方法，框与框之间是 Binder、Socket 或图层连接；编号 = 跨进程调用，灰色细线 = 进程内部调用。</span>' +
      '<span class="anim-links"><a href="lab/proc-flow.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a></span></div>' +
      '</div>';
  }

  // 第七章：多屏互动画成「两块物理屏 + 屏间真实移动的窗口 + 每屏图层栈」（lab/screen-scenes.js 手写）
  function screenFlowHtml(id) {
    return '<div class="anim-card screenflow">' +
      '<iframe src="lab/screen-flow.html?embed=1&amp;id=' + id + '" loading="lazy" title="' + id + ' 多屏画布动画"></iframe>' +
      '<div class="anim-cap"><span>两块屏摆在一起，窗口真实地在屏间移动：虚线橙框是临时父图层，绿虚线框是预存终点或占位窗口；每块屏下沿是该屏当前的 SurfaceFlinger 图层栈（左为上层），底部一行是这一步的状态读数。</span>' +
      '<span class="anim-links"><a href="lab/screen-flow.html?id=' + id + '" target="_blank" rel="noopener">新窗口打开 →</a></span></div>' +
      '</div>';
  }

  // 系统内置应用课：一次车速读取跨了哪些进程，进程内部组件与 Binder 连接
  function sysAppFlowHtml() {
    return '<div class="anim-card sysapp">' +
      '<iframe src="lab/system-app-flow.html?embed=1" loading="lazy" title="系统内置应用：进程与 Binder 连接"></iframe>' +
      '<div class="anim-cap"><span>三个进程横向排开：APP 里的代理 → system_server 的 CarPropertyService / 权限校验 → Vehicle HAL；Socket fork 加四条 Binder，箭头锚在真实组件上。</span>' +
      '<span class="anim-links"><a href="lab/system-app-flow.html" target="_blank" rel="noopener">新窗口打开 →</a></span></div>' +
      '</div>';
  }

  // 车载延伸：这一课没讲到、但上车必须知道的知识点
  function gapHtml(g) {
    return '<div class="gap-card">' +
      '<div class="gap-t">' + esc(g.t) + '</div>' +
      '<ul class="gap-list">' + (g.p || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      (g.u ? '<a class="off-src" href="' + esc(g.u) + '" target="_blank" rel="noopener">官方原文 ↗</a>' : '') +
      '</div>';
  }

  // 官方口径：AOSP/Automotive/Developer 文档怎么说，附原文链接
  function offHtml(o) {
    return '<div class="off-card">' +
      '<div class="off-t">' + esc(o.t) + '</div>' +
      '<ul class="off-list">' + (o.p || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      (o.u ? '<a class="off-src" href="' + esc(o.u) + '" target="_blank" rel="noopener">官方原文 ↗</a>' : '') +
      '</div>';
  }

  // 源码坐标：AOSP 版本口径 + 真源文件路径 + 类名（不编行号）
  function srcHtml(s) {
    return '<div class="src-card">' +
      '<div class="src-ver">' + esc(s.ver) + '</div>' +
      (s.files && s.files.length
        ? '<div class="src-files">' + s.files.map(function (f) { return '<code>' + esc(f) + '</code>'; }).join('') + '</div>'
        : '') +
      '<div class="src-keys">' + (s.keys || []).map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('') + '</div>' +
      '<div class="src-hint">' + esc(s.hint) + '</div>' +
      '</div>';
  }

  // 跟做任务：本课代码里抽出来的可执行命令 + 预期关键词
  function pracHtml(p) {
    return '<div class="pr-card"><ol>' + (p.cmds || []).map(function (c, i) {
      return '<li><code>' + esc(c) + '</code>' +
        (p.expect && p.expect[i] ? '<span class="pr-exp">预期看到：' + esc(p.expect[i]) + '</span>' : '') + '</li>';
    }).join('') + '</ol>' +
      (p.goal ? '<div class="pr-goal">做完要能回答：' + esc(p.goal) + '</div>' : '') + '</div>';
  }

  // 「进程 · 类」速查：这课的动作落在哪个进程、由哪个类执行
  function clsHtml(cls) {    var procs = cls.procs || [];
    var labelOf = {};
    procs.forEach(function (p) { labelOf[p.k] = p.n; });
    var procHtml = procs.map(function (p) {
      return '<div class="cl-proc"><b>' + esc(p.n) + '</b><span>' + esc(p.r) + '</span></div>';
    }).join('');
    var klassHtml = (cls.klass || []).map(function (k) {
      var tag = labelOf[k.p];
      return '<div class="cl-item">' +
        '<div class="cl-name">' + esc(k.n) + '</div>' +
        '<div class="cl-role">' + esc(k.r) + '</div>' +
        (tag ? '<div class="cl-tag">@ ' + esc(tag) + '</div>' : '') +
        '</div>';
    }).join('');
    var hint = cls.guessed
      ? '<div class="cls-hint">本课是实操/排障类，正文没有点名具体类，下面是这条链路里必然要经过的环节——按名字去源码里搜，能对上你手上的问题。</div>'
      : '';
    return '<div class="cls-card">' +
      '<div class="cls-col cls-col-p">' +
        '<div class="cls-head">这些动作落在哪些进程</div>' +
        '<div class="cls-procs">' + procHtml + '</div>' +
      '</div>' +
      '<div class="cls-col cls-col-k">' +
        '<div class="cls-head">动手的类（按名字去源码里搜）</div>' +
        '<div class="cls-klass">' + klassHtml + '</div>' +
      '</div>' +
      hint +
    '</div>';
  }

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

    var isInputStage = /^s4-\d+$/.test(l.id || '');
    if (isInputStage) {
      html += block('配套动画 · 点一步，看一层', inputHtml(l.id));
      if (l.id === 's4-12') html += block('架构总览 · 客户端 / 服务端怎么配对', archHtml());
    }
    else {
      if (l.diagram && l.id !== 's1-08') html += nfHtml(l);
      if (/^s6-\d+$/.test(l.id || '')) html += block('配套动画 · 一步步看它怎么变', animHtml(l.id));
      if (/^s3-\d+$/.test(l.id || '')) html += block('配套动画 · 进程、组件与连接', bootFlowHtml(l.id));
      else if (window.SCREEN_SCENES && window.SCREEN_SCENES[l.id]) html += block('配套动画 · 多屏画布：窗口在屏间怎么动', screenFlowHtml(l.id));
      else if (window.PROC_SCENES && window.PROC_SCENES[l.id]) html += block('配套动画 · 进程、组件与连接', procFlowHtml(l.id));
      else if (l.diagram && l.diagram.kind === 'seq' && l.id !== 's1-02' && l.id !== 's1-08') html += block('配套动画 · 消息怎么走', flowHtml(l.id));
      else if (l.id === 's1-11') html += block('配套动画 · 进程与 Binder 连接', sysAppFlowHtml());
      else if (l.diagram && (l.diagram.kind === 'tree' || l.diagram.kind === 'state')) html += block('配套动画 · 逐层展开 / 逐状态跳转', nestHtml(l.id));
    }
    if (l.id === 's1-08') html += block('参考图 · 启动链与进程通信', activityFigs());
    if (l.cls) html += block('谁在干这活 · 进程与类', clsHtml(l.cls));
    if (l.source) html += block('源码坐标 · 去哪个文件看', srcHtml(l.source));
    if (l.official) html += block('官方口径 · 文档怎么说', offHtml(l.official));
    if (l.gap) html += block('车载延伸 · 这一课没讲到的', gapHtml(l.gap));
    if (l.practice) html += block('跟做任务 · 跑一遍才算学会', pracHtml(l.practice));

    if (l.deep && l.deep.length) {
      html += block('详细讲解 · 把机制讲透',
        '<div class="deep">' + l.deep.map(function (sec) {
          return '<section class="deep-sec">' +
            (sec.h ? '<h3>' + esc(sec.h) + '</h3>' : '') + deepHtml(sec.p) +
            (sec.nest ? nstHtml(sec.nest) : '') + '</section>';
        }).join('') + '</div>');
    }

    if (l.id !== 's1-08') html += block('流程动画 · 一步步走一遍',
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
    dgDia = l.diagram || null;
    dgIdx = 0;
    nfSetStep(0);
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
    if (dgRO) { dgRO.disconnect(); dgRO = null; }   // 图解同理，避免监听已移除的节点
    dgDia = null;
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
    var nstep = t.closest('.nf-step');
    if (nstep && nfModelRef) { nfSetStep(Number(nstep.dataset.i)); return; }
    var nnode = t.closest('.nf-node');
    if (nnode && nfModelRef) {
      var el = nnode;
      nfSetStep(Number(nstep ? nstep.dataset.i : nfIdx));
      el.classList.add('on');
      var lab = el.querySelector('.nf-label');
      dgSetCaption('<b>节点</b>　<span class="dg-cap-t">' + esc(lab ? lab.textContent : '') + '</span>' +
        '<span class="dg-cap-d">' + esc((el.querySelector('.nf-note') || {}).textContent || '（这个容器没有单列说明）') + '</span>');
      return;
    }
    var dstep = t.closest('.dg-step');
    if (dstep && dgDia) { setDgStep(Number(dstep.dataset.i)); return; }
    var dnode = t.closest('.dg-node');
    if (dnode && dgDia && dgDia.kind === 'tree') { dgFocusNode(dnode.dataset.id); return; }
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
