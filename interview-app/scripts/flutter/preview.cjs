/* 生成 flutter 面试题的静态预览页（真实 index.css + 真实 marked 渲染），供无头截图核对排版 */
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const root = path.resolve(__dirname, '..', '..');
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
const q = JSON.parse(fs.readFileSync(path.join(root, 'src/data/questions.json'), 'utf8'));

// 参数：题号，可多个，逗号分隔
const ids = (process.argv[2] || '68').split(',').map((s) => parseInt(s, 10));

const cards = ids.map((n) => {
  const item = q.flutter[n - 1];
  if (!item) throw new Error('找不到第 ' + n + ' 题');
  const html = marked.parse(item.answer, { breaks: true, gfm: true });
  return `<div class="question-item open">
  <div class="question-header"><h3 class="question-title">${item.question}</h3></div>
  <div class="question-content">
    <div class="answer-section">
      <div class="answer-header"><h4>参考答案：</h4></div>
      <div class="answer-text"><div class="answer-html">${html}</div></div>
    </div>
  </div>
</div>`;
}).join('\n');

const out = path.join(root, '.tmp-flutter-preview.html');
fs.writeFileSync(out, `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<style>${css}</style>
<style>
body{height:auto;overflow:auto;background:#f1f5f9;}
.wrap{padding:1.2rem;max-width:920px;margin:0 auto;}
.question-item{background:#fff;border:1px solid var(--border-color,#e2e8f0);border-radius:.75rem;padding:1.25rem;margin-bottom:1.5rem;}
.question-title{font-size:1rem;margin:0 0 .75rem;}
</style></head><body><div class="wrap">${cards}</div></body></html>`, 'utf8');

console.log('written', out, ids.join(','));
