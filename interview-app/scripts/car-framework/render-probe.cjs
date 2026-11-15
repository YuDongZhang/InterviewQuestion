/**
 * 无 GUI 渲染探针：用项目自带的 jsdom 跑 car-framework 页面，
 * 校验某一课实际渲染出哪些区块（流程动画节点数、代码块、详细讲解等）。
 *
 * 用法：node scripts/car-framework/render-probe.cjs [lessonId]
 * 默认探测 s1-01；多个 id 用逗号分隔：node ... s1-01,s3-05
 */
const fs = require('fs');
const path = require('path');

const JSDOM_ROOT = path.resolve(__dirname, '../../node_modules/jsdom');
const { JSDOM } = require(JSDOM_ROOT);

const PAGE_DIR = path.resolve(__dirname, '../../public/car-framework');
const targets = (process.argv[2] || 's1-01').split(',').map((s) => s.trim()).filter(Boolean);

const html = fs.readFileSync(path.join(PAGE_DIR, 'index.html'), 'utf8');
const courseJs = fs.readFileSync(path.join(PAGE_DIR, 'data/course-data.js'), 'utf8');
const appJs = fs.readFileSync(path.join(PAGE_DIR, 'app.js'), 'utf8');

function probe(lessonId) {
  const page = html
    .replace('<script src="data/course-data.js"></script>', `<script>${courseJs}</script>`)
    .replace('<script src="app.js"></script>', '');
  const dom = new JSDOM(page.replace('</body>', `<script>${appJs}</script></body>`), {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    url: 'http://localhost/car-framework/index.html#' + lessonId,
  });
  const { window } = dom;
  const doc = window.document;

  const svg = doc.querySelector('.demo-svg');
  const nodes = svg ? svg.querySelectorAll('.demo-node').length : 0;
  const arrows = svg ? svg.querySelectorAll('.demo-arrow').length : 0;
  const codeCard = doc.querySelector('.code-card');
  const codeLen = codeCard ? codeCard.querySelectorAll('code').item(0).textContent.length : 0;
  const deepSecs = doc.querySelectorAll('.deep-sec').length;
  const deepCodes = doc.querySelectorAll('.deep-code').length;
  const inlineCodes = doc.querySelectorAll('.deep-sec p code').length;
  const blocks = [...doc.querySelectorAll('.block')].map((b) => b.querySelector('.block-label').textContent.trim());
  const caption = doc.getElementById('flowCaption');

  // 图解探针：步骤按钮数、图上节点/箭头数，并真实点一下第 3 步看高亮有没有生效
  const dgSteps = doc.querySelectorAll('.dg-step').length;
  const dgNodes = doc.querySelectorAll('.dg-node').length;
  const dgMsgs = doc.querySelectorAll('.dg-msg').length;
  let dgClickOk = null;
  let dgOnAfterClick = 0;
  if (dgSteps >= 3) {
    const btn = doc.querySelectorAll('.dg-step')[2];
    btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    dgOnAfterClick = doc.querySelectorAll('.dg-node.on').length + doc.querySelectorAll('.dg-msg.on').length;
    const cap = doc.getElementById('dgCaption');
    dgClickOk = cap ? cap.textContent.trim().slice(0, 46) : null;
  }

  return {
    id: lessonId,
    renderedLesson: doc.querySelector('.lesson-head h1')?.textContent || '(未渲染成课程页)',
    flowNodes: nodes,
    flowArrows: arrows,
    flowMax: caption ? caption.textContent.slice(0, 40) : null,
    codeBlock: !!codeCard,
    codeChars: codeLen,
    deepSections: deepSecs,
    deepCodeBlocks: deepCodes,
    inlineCodes,
    dgSteps,
    dgNodes,
    dgMsgs,
    dgOnAfterClick,
    dgClickOk,
    blocks,
  };
}

const results = targets.map(probe);
for (const r of results) {
  console.log('==== ' + r.id + ' ====');
  console.log('课程标题：' + r.renderedLesson);
  console.log('流程动画节点：' + r.flowNodes + ' 个，箭头：' + r.flowArrows + ' 条，caption：' + r.flowMax);
  console.log('代码块：' + (r.codeBlock ? '有（' + r.codeChars + ' 字符）' : '没有'));
  console.log('详细讲解小节：' + r.deepSections + ' 节，其中源码块 ' + r.deepCodeBlocks + ' 个，行内代码 ' + r.inlineCodes + ' 处');
  if (r.dgSteps) {
    console.log('图解：步骤 ' + r.dgSteps + ' 个，图上节点 ' + r.dgNodes + ' 个，箭头 ' + r.dgMsgs + ' 条；'
      + '点第 3 步后高亮 ' + r.dgOnAfterClick + ' 个 → ' + r.dgClickOk);
  } else {
    console.log('图解：无');
  }
  console.log('区块顺序：' + r.blocks.join(' / '));
  console.log('');
}
