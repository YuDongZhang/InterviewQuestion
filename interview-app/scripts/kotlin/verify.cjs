/* 校验 kotlin 知识库：mermaid 语法 + 真实组件渲染 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..', '..');
const kb = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8'));
const list = kb.kotlin || [];

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.SVGElement = dom.window.SVGElement;
global.MutationObserver = dom.window.MutationObserver;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true;
global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

let failed = 0;
const check = (n, c, e = '') => {
  console.log(`${c ? '  OK  ' : ' FAIL '} ${n}${c ? '' : '  <<< ' + e}`);
  if (!c) failed++;
};

function extractMermaid(detail) {
  const out = [];
  const re = /```mermaid\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(detail))) out.push(m[1].trim());
  return out;
}

(async () => {
  console.log(`kotlin 共 ${list.length} 条\n`);

  // ---- 1. mermaid 语法 ----
  const mermaid = (await import('mermaid')).default;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'loose' });

  const diagrams = [];
  list.forEach((it) => extractMermaid(it.detail).forEach((code) => diagrams.push({ seq: it.seq, code })));

  const bad = [];
  for (const d of diagrams) {
    try {
      await mermaid.parse(d.code);
    } catch (e) {
      bad.push(`${d.seq}: ${(e.message || String(e)).split('\n')[0].slice(0, 120)}`);
    }
  }
  check(`${diagrams.length} 张 mermaid 图语法全部通过`, bad.length === 0, bad.slice(0, 6).join(' | '));

  // ---- 2. 数据结构 ----
  const noFig = list.filter((x) => extractMermaid(x.detail).length === 0);
  check('每条都有图', noFig.length === 0, noFig.map((x) => x.seq).join(','));
  const empty = list.filter((x) => !x.question || !x.answer || !x.detail);
  check('必填字段完整', empty.length === 0, empty.map((x) => x.seq).join(','));
  const seqs = new Set();
  const dup = [];
  list.forEach((x) => { if (seqs.has(x.seq)) dup.push(x.seq); seqs.add(x.seq); });
  check('seq 唯一', dup.length === 0, dup.join(','));

  // ---- 3. 真实组件渲染 ----
  require('esbuild').buildSync({
    entryPoints: [path.join(root, 'src/components/QuestionItem.jsx')],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    outfile: path.join(root, '.tmp-kb-kotlin.cjs'),
    external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'mermaid'],
    logLevel: 'error',
  });

  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const { act } = require('react');
  const QuestionItem = require(path.join(root, '.tmp-kb-kotlin.cjs')).default;

  const render = async (item) => {
    const c = document.createElement('div');
    document.body.appendChild(c);
    const r = createRoot(c);
    await act(async () => {
      r.render(React.createElement(QuestionItem, {
        data: item, onUpdate() {}, onDelete() {}, onInsert() {},
        isBatchMode: false, isSelected: false, onSelect() {},
      }));
    });
    const el = c.querySelector('.question-item');
    if (el) await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
    // 打开详解
    const btn = [...c.querySelectorAll('button')].find((b) => b.textContent.includes('查看详解'));
    if (btn) await act(async () => { btn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
    return c;
  };

  const first = await render(list[1]); // 1-1
  check('渲染出题目条目', !!first.querySelector('.question-item'));
  check('显示 seq 徽标', !!first.querySelector('.q-seq'));
  check('显示章节 meta', !!first.querySelector('.q-meta-chapter'));
  check('显示 level meta', !!first.querySelector('.q-meta-level'));
  const md = first.querySelector('.markdown-body');
  check('详解用 markdown 渲染', !!md);
  check('详解里有表格', !!md?.querySelector('table'));
  check('详解里有代码块', !!md?.querySelector('pre code'));
  check('渲染出 mermaid 图表容器', !!first.querySelector('.mermaid-chart, .mermaid-container, [class*="mermaid"]'));

  // 全量：无 markdown 残留（详解 + 答案两个区都查）
  const problems = [];
  for (const it of list) {
    const c = await render(it);
    const boxes = [
      ['详解', c.querySelector('.markdown-body')],
      ['答案', c.querySelector('.answer-html')],
    ];
    for (const [name, body] of boxes) {
      if (!body) { problems.push(it.seq + ':无' + name + '区'); continue; }
      const clone = body.cloneNode(true);
      clone.querySelectorAll('pre, code').forEach((n) => n.remove());
      const txt = clone.textContent || '';
      if (/```/.test(txt)) problems.push(it.seq + ':' + name + '残留围栏');
      if (/\*\*/.test(txt)) {
        const p = txt.indexOf('**');
        problems.push(it.seq + ':' + name + '残留星号 →' + txt.slice(Math.max(0, p - 25), p + 25).replace(/\n/g, ' '));
      }
      if (/^#{2,4}\s/m.test(txt)) problems.push(it.seq + ':' + name + '标题未解析');
      if (/\|\s*-{3,}/.test(txt)) problems.push(it.seq + ':' + name + '表格未解析');
    }
  }
  check(`${list.length} 条详解与答案 markdown 全部正常`, problems.length === 0, problems.slice(0, 8).join(' | '));

  const chars = list.reduce((s, x) => s + x.detail.length, 0);
  console.log(`\n统计：${list.length} 条 / ${chars} 字 / ${diagrams.length} 图`);

  console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => {
  console.error('运行出错:', e.message);
  process.exit(1);
});
