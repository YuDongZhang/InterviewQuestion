/* 生成一个静态预览页，用真实 index.css + 真实 lab markdown 渲染，供无头截图核对排版 */
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const root = path.resolve(__dirname, '../..');
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
const kb = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8'));

const seq = process.argv[2] || '3-10';
const item = kb.framework.find((x) => x.seq === seq);
if (!item) throw new Error('找不到 seq=' + seq);

const labHtml = marked.parse(item.lab, { breaks: true, gfm: true });
const detailHtml = marked.parse((item.detail || '').replace(/```mermaid[\s\S]*?```/g, '*(mermaid 图略)*'), { gfm: true });

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<style>${css}</style>
<style>body{height:auto;overflow:auto;background:#f8fafc;}
.wrap{padding:1.5rem;max-width:1100px;margin:0 auto;}
.question-item{background:#fff;border:1px solid var(--border-color);border-radius:.75rem;padding:1.25rem;}
.q-meta{display:flex !important;}
</style></head>
<body><div class="wrap">
<div class="question-item open">
  <div class="question-header"><span class="q-seq q-level-${item.level}">${item.seq}</span><h3 class="question-title">${item.question}</h3></div>
  <div class="question-content">
    <div class="q-meta">
      <span class="q-meta-chapter">${item.chapter}</span>
      <span class="q-meta-level q-level-${item.level}">${item.level}</span>
      <span class="q-meta-prereq">前置：${item.prereq || '无'}</span>
      <span class="q-meta-lab">含动手验证</span>
    </div>
    <div class="answer-section">
      <div class="answer-header"><h4>参考答案：</h4></div>
      <div class="answer-text"><div class="answer-html"><p>${item.answer.slice(0, 160)}…</p></div></div>
    </div>
    <div class="detail-section-wrapper">
      <button class="detail-toggle-btn">收起详解</button>
      <div class="detail-content"><h4>详解：</h4><div class="markdown-body">${detailHtml}</div></div>
    </div>
    <div class="lab-section-wrapper">
      <button class="lab-toggle-btn">收起动手验证</button>
      <div class="lab-content"><h4>动手验证：</h4><div class="markdown-body">${labHtml}</div></div>
    </div>
  </div>
</div>
</div></body></html>`;

const out = path.join(root, process.argv[3] === 'lab' ? '.tmp-lab-only.html' : '.tmp-lab-preview.html');
fs.writeFileSync(out, process.argv[3] === 'lab'
  ? `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style>
<style>body{height:auto;overflow:auto;background:#f8fafc}.wrap{padding:1.2rem;max-width:880px;margin:0 auto}</style></head>
<body><div class="wrap"><div class="question-item open"><div class="question-content">
<div class="q-meta"><span class="q-meta-chapter">${item.chapter}</span><span class="q-meta-level q-level-${item.level}">${item.level}</span><span class="q-meta-lab">含动手验证</span></div>
<div class="lab-section-wrapper"><button class="lab-toggle-btn">收起动手验证</button>
<div class="lab-content"><h4>动手验证：</h4><div class="markdown-body">${labHtml}</div></div></div>
</div></div></div></body></html>`
  : html, 'utf8');
console.log('written', out, html.length, 'bytes');
