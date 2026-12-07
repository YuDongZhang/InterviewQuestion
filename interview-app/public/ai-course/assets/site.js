/* AI 应用工程 · 静态网页版 交互层
   页面内容全在 HTML 里，这里只做四件事：
   1) 图解逐步点亮   2) 流程播放/单步   3) 自测判分   4) 一二级标题就地改名
   没有任何数据请求，也没有整页重渲染。 */
(function () {
  'use strict';

  var EDIT_KEY = 'ai-course-titles-v1';
  var MODE_KEY = 'ai-course-editmode-v1';

  // ---------- 标题改名 ----------
  var titles = readTitles();

  function readTitles() {
    try {
      var raw = localStorage.getItem(EDIT_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) {
      return {};
    }
  }

  function saveTitles() {
    try { localStorage.setItem(EDIT_KEY, JSON.stringify(titles)); } catch (e) { /* 忽略 */ }
  }

  function applyTitles() {
    document.querySelectorAll('[data-edit]').forEach(function (el) {
      var id = el.getAttribute('data-edit');
      el.textContent = titles[id] || el.getAttribute('data-def') || el.textContent;
    });
  }

  function setEditing(on) {
    document.body.classList.toggle('editing', on);
    var btn = document.getElementById('editBtn');
    if (btn) {
      btn.classList.toggle('on', on);
      btn.textContent = on ? '退出编辑' : '编辑标题';
    }
    var hint = document.getElementById('editHint');
    if (hint) hint.hidden = !on;
    try { localStorage.setItem(MODE_KEY, on ? '1' : '0'); } catch (e) { /* 忽略 */ }
  }

  function bindPencils() {
    document.querySelectorAll('.ed-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        // summary 里点铅笔不能顺手把课展开
        e.preventDefault();
        e.stopPropagation();
        startEdit(btn);
      });
    });
  }

  function startEdit(btn) {
    var holder = btn.parentNode.querySelector('[data-edit]');
    if (!holder || holder.querySelector('input')) return;
    var id = holder.getAttribute('data-edit');
    var input = document.createElement('input');
    input.className = 'ed-input';
    input.value = holder.textContent;
    holder.textContent = '';
    holder.appendChild(input);
    input.focus();
    input.select();

    var done = false;
    function commit(save) {
      if (done) return;
      done = true;
      var val = input.value.trim();
      var def = holder.getAttribute('data-def') || '';
      if (save && val && val !== def) titles[id] = val;
      else delete titles[id];
      holder.textContent = titles[id] || def;
      saveTitles();
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      if (e.key === 'Escape') { e.preventDefault(); commit(false); }
    });
    input.addEventListener('blur', function () { commit(true); });
    input.addEventListener('click', function (e) { e.stopPropagation(); });
  }

  function exportTitles() {
    var blob = new Blob([JSON.stringify(titles, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ai-course-titles.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function resetTitles() {
    if (!Object.keys(titles).length) return;
    if (!confirm('恢复成页面里原本的标题？改过的名字会丢掉。')) return;
    titles = {};
    saveTitles();
    applyTitles();
  }

  // ---------- 图解：点一步，亮一步 ----------
  function bindDiagram(dg) {
    var setStep = function (i) {
      dg.querySelectorAll('[data-on]').forEach(function (el) {
        var list = el.getAttribute('data-on').split(',');
        el.classList.toggle('on', list.indexOf(String(i)) >= 0);
      });
      dg.querySelectorAll('.dg-step').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-i') === String(i));
      });
      dg.querySelectorAll('.dg-note').forEach(function (n) {
        n.hidden = n.getAttribute('data-note') !== String(i);
      });
      dg.setAttribute('data-cur', i);
    };
    dg.addEventListener('click', function (e) {
      var b = e.target.closest('.dg-step');
      if (!b) return;
      setStep(parseInt(b.getAttribute('data-i'), 10));
    });
    setStep(0);
  }

  // ---------- 流程：上一步 / 下一步 / 播放 ----------
  function bindFlow(fl) {
    var nodes = fl.querySelectorAll('.fl-node');
    var notes = fl.querySelectorAll('.fl-note');
    var bar = fl.querySelector('.fl-bar > span');
    var pos = fl.querySelector('.fl-pos');
    var playBtn = fl.querySelector('[data-fl-play]');
    var last = nodes.length - 1;
    var cur = 0;
    var timer = null;

    function paint() {
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].classList.toggle('done', i < cur);
        nodes[i].classList.toggle('now', i === cur);
      }
      for (var j = 0; j < notes.length; j++) notes[j].hidden = j !== cur;
      if (bar) bar.style.width = Math.round(((cur + 1) / nodes.length) * 100) + '%';
      if (pos) pos.textContent = (cur + 1) + ' / ' + nodes.length;
      if (nodes[cur]) nodes[cur].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      if (playBtn) playBtn.textContent = '播放';
    }

    function go(to) {
      cur = Math.max(0, Math.min(last, to));
      paint();
    }

    fl.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-fl-prev]')) { stop(); go(cur - 1); return; }
      if (t.closest('[data-fl-next]')) { stop(); go(cur + 1); return; }
      if (t.closest('[data-fl-play]')) {
        if (timer) { stop(); return; }
        go(0);
        if (playBtn) playBtn.textContent = '暂停';
        timer = setInterval(function () {
          if (cur >= last) { stop(); return; }
          go(cur + 1);
        }, 1700);
        return;
      }
      var node = t.closest('.fl-node');
      if (node) { stop(); go(parseInt(node.getAttribute('data-i'), 10)); }
    });

    paint();
  }

  // ---------- 自测：选一次，对错立刻出 ----------
  function bindQuiz(root) {
    root.querySelectorAll('.qz-item').forEach(function (item) {
      item.addEventListener('click', function (e) {
        var opt = e.target.closest('.qz-opt');
        if (!opt || item.getAttribute('data-done')) return;
        item.setAttribute('data-done', '1');
        var ok = opt.getAttribute('data-ok') === '1';
        opt.classList.add(ok ? 'right' : 'wrong');
        if (!ok) item.querySelector('.qz-opt[data-ok="1"]').classList.add('right');
        var exp = item.querySelector('.qz-exp');
        if (exp) exp.hidden = false;
      });
    });
  }

  // ---------- 锚点：先展开，再滚过去 ----------
  function openTarget(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var d = el.closest('details');
    if (d) d.open = true;
    return el;
  }

  function jumpTo(id, smooth) {
    var el = openTarget(id);
    if (!el) return;
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    if (!id || !document.getElementById(id)) return;
    e.preventDefault();
    jumpTo(id, true);
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  });

  // ---------- 启动 ----------
  applyTitles();

  var mode = null;
  try { mode = localStorage.getItem(MODE_KEY); } catch (e) { /* 忽略 */ }
  setEditing(mode === '1');

  document.querySelectorAll('.dg').forEach(bindDiagram);
  document.querySelectorAll('.fl').forEach(bindFlow);
  bindQuiz(document);
  bindPencils();

  var editBtn = document.getElementById('editBtn');
  if (editBtn) editBtn.addEventListener('click', function () { setEditing(!document.body.classList.contains('editing')); });
  var expBtn = document.getElementById('exportBtn');
  if (expBtn) expBtn.addEventListener('click', exportTitles);
  var rstBtn = document.getElementById('resetBtn');
  if (rstBtn) rstBtn.addEventListener('click', resetTitles);

  if (location.hash.length > 1) {
    setTimeout(function () { jumpTo(location.hash.slice(1), false); }, 30);
  }
})();
