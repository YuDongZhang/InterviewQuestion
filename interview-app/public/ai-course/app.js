/* AI 独立教程 · 骨架渲染
 *
 * 这一版只负责：主题、目录占位、正文空状态、移动端抽屉。
 * 等 course-data.js 里填了 stages，再把渲染补上（结构见该文件的注释）。
 */
(function () {
  'use strict';

  var KEY_THEME = 'ai-course-theme-v1';
  var $ = function (id) { return document.getElementById(id); };

  function load(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* file:// 下可能禁用 */ }
  }

  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
  }

  function render() {
    var data = window.AI_COURSE || { stages: [] };
    var stages = data.stages || [];
    var total = stages.reduce(function (s, st) { return s + (st.sections || []).length; }, 0);

    if (!total) {
      $('content').innerHTML =
        '<div class="empty">' +
          '<div class="empty-mark">AI</div>' +
          '<h1>AI · 从入门到精通</h1>' +
          '<p class="empty-sub">这门课按四条轨道展开：原理、应用、工程、端侧。' +
          '现在只搭好了骨架，章节与内容还没写进来。</p>' +
          '<ul class="empty-list">' +
            '<li><b>原理轨道</b>数学直觉、机器学习、深度学习、Transformer、训练与对齐</li>' +
            '<li><b>应用轨道</b>Prompt、RAG、Agent、工具调用、多模态</li>' +
            '<li><b>工程轨道</b>微调、量化、推理部署、评估、成本</li>' +
            '<li><b>端侧轨道</b>TFLite / ONNX Runtime / MediaPipe / 端侧小模型</li>' +
          '</ul>' +
          '<p class="empty-foot">内容会按章分批补进来，目录与搜索到时一起接上。</p>' +
        '</div>';
    }
  }

  // 主题
  applyTheme(load(KEY_THEME, null) ||
    (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  // 移动端目录抽屉
  $('menuBtn').addEventListener('click', function () {
    $('sidebar').classList.add('open');
    $('scrim').classList.add('show');
  });
  $('scrim').addEventListener('click', function () {
    $('sidebar').classList.remove('open');
    $('scrim').classList.remove('show');
  });

  // 深浅色切换
  $('themeBtn').addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    save(KEY_THEME, next);
  });

  // file:// 下「返回知识库」没有意义，隐藏它
  if (location.protocol === 'file:') $('backLink').style.display = 'none';

  render();
})();