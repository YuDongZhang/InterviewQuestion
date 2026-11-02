/* 生成 ai 知识条目的静态预览页：真实 index.css + marked + mermaid UMD，供无头截图核对 */
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const root = path.resolve(__dirname, '..', '..');
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
const kb = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8'));
const mermaidJs = path.join(root, 'node_modules/mermaid/dist/mermaid.min.js');

const ids = (process.argv[2] || kb.ai.map((x) => x.seq).join(',')).split(',');

const cards = ids.map((seq) => {
  const item = kb.ai.find((x) => x.seq === seq);
  if (!item) throw new Error('找不到 seq=' + seq);
  const detailHtml = marked.parse(item.detail, { breaks: true, gfm: true });
  const answerHtml = marked.parse(item.answer, { breaks: true, gfm: true });
  return `<div class="question-item open">
  <div class="question-header">
    <span class="q-seq q-level-${item.level}">${item.seq}</span>
    <h3 class="question-title">${item.question}</h3>
  </div>
  <div class="question-content">
    <div class="q-meta">
      <span class="q-meta-chapter">${item.chapter}</span>
      <span class="q-meta-level q-level-${item.level}">${item.level}</span>
      <span class="q-meta-prereq">前置：${item.prereq}</span>
    </div>
    <div class="answer-section">
      <div class="answer-header"><h4>参考答案：</h4></div>
      <div class="answer-text"><div class="answer-html">${answerHtml}</div></div>
    </div>
    <div class="detail-section-wrapper">
      <button class="detail-toggle-btn">收起详解</button>
      <div class="detail-content"><h4>详解：</h4><div class="markdown-body">${detailHtml}</div></div>
    </div>
  </div>
</div>`;
}).join('\n');

const out = path.join(root, '.tmp-ai-preview.html');
fs.writeFileSync(out, `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<style>${css}</style>
<style>
body{height:auto;overflow:auto;background:#f1f5f9;}
.wrap{padding:1.2rem;max-width:940px;margin:0 auto;}
.question-item{background:#fff;border:1px solid var(--border-color,#e2e8f0);border-radius:.75rem;padding:1.25rem;margin-bottom:1.5rem;}
.question-title{font-size:1.05rem;margin:0;}
.q-meta{display:flex !important;flex-wrap:wrap;gap:.4rem;margin:.5rem 0;}
.mermaid-chart{background:#fff;border:1px solid #e2e8f0;border-radius:7px;padding:12px;width:fit-content;margin:.5rem auto;}
</style>
<script src="file://${mermaidJs.replace(/\\/g, '/')}"></script>
</head><body><div class="wrap">${cards}</div>
<script>
mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'loose',
  theme: 'base',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  themeVariables: {
    background:'#ffffff', primaryColor:'#eaf0ff', primaryBorderColor:'#4a67e8',
    primaryTextColor:'#111a2e', lineColor:'#7b8aa3', secondaryColor:'#f4f7fe',
    tertiaryColor:'#eaf3fd', fontSize:'16px', clusterBkg:'#f7f9fd',
    clusterBorder:'#cbd6e8', edgeLabelBackground:'#ffffff',
  },
  flowchart: { curve:'basis', htmlLabels:true, padding:12, wrappingWidth:320, nodeSpacing:34, rankSpacing:52, useMaxWidth:false },
  sequence: { actorMargin:26, boxMargin:12, messageMargin:36, mirrorActors:false, wrap:true, width:178, actorFontSize:17, messageFontSize:16 },
});
// 把 marked 渲染出的 mermaid 代码块替换成图表容器
document.querySelectorAll('pre > code.language-mermaid').forEach(function (code) {
  const wrap = document.createElement('div');
  wrap.className = 'mermaid-chart';
  const inner = document.createElement('div');
  inner.className = 'mermaid';
  inner.textContent = code.textContent;
  wrap.appendChild(inner);
  code.parentElement.replaceWith(wrap);
});
window.__done = false;
mermaid.run({ querySelector: '.mermaid' }).then(function () { window.__done = true; })
  .catch(function (e) { console.error('mermaid run failed', e); window.__done = true; });
</script>
</body></html>`, 'utf8');

console.log('written', out, ids.join(','));
