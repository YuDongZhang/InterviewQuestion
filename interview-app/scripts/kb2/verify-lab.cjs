/* 用 jsdom 真实挂载 QuestionItem，断言「动手验证」区块的折叠/展开行为与内容渲染 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '../..');

const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.MutationObserver = dom.window.MutationObserver;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true;

// 先把 JSX 打成 cjs，避免 Node 直接 require jsx
require('esbuild').buildSync({
  entryPoints: [path.join(root, 'src/components/QuestionItem.jsx')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  outfile: path.join(root, '.tmp-qi.cjs'),
  external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'mermaid'],
  logLevel: 'error',
});

const React = require('react');
const { createRoot } = require('react-dom/client');
const { act } = require('react');
const QuestionItem = require(path.join(root, '.tmp-qi.cjs')).default;

const kb = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8'));
const withLab = kb.framework.filter((x) => x.lab);
const withoutLab = kb.framework.filter((x) => !x.lab);

let failed = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '  OK  ' : ' FAIL '} ${name}${cond ? '' : '  <<< ' + extra}`);
  if (!cond) failed++;
};

async function render(item) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const rootObj = createRoot(container);
  await act(async () => {
    rootObj.render(React.createElement(QuestionItem, {
      data: item, onUpdate() {}, onDelete() {}, onInsert() {},
      isBatchMode: false, isSelected: false, onSelect() {},
    }));
  });
  // 展开整个条目
  const header = container.querySelector('.question-item');
  await act(async () => { header.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
  return { container, rootObj };
}

(async () => {
  console.log(`带 lab 的条目 ${withLab.length} 条 / 无 lab 的 ${withoutLab.length} 条\n`);

  // 1. 有 lab 的条目：应有徽标 + 按钮，默认不展开
  const a = withLab.find((x) => x.seq === '3-10');
  const { container: c1 } = await render(a);
  check('meta 徽标「含动手验证」存在', !!c1.querySelector('.q-meta-lab'));
  const btn = c1.querySelector('.lab-toggle-btn');
  check('lab 切换按钮存在', !!btn);
  check('按钮默认文案为「查看动手验证」', btn?.textContent === '查看动手验证', btn?.textContent);
  check('默认不渲染 lab 内容', !c1.querySelector('.lab-content'));

  // 2. 点击后展开，且 markdown 渲染成真 DOM
  await act(async () => { btn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
  const lab = c1.querySelector('.lab-content');
  check('点击后渲染出 lab 内容区', !!lab);
  check('按钮文案变为「收起动手验证」', c1.querySelector('.lab-toggle-btn')?.textContent === '收起动手验证');
  check('lab 内有代码块', !!lab?.querySelector('pre code'));
  check('lab 内有表格', !!lab?.querySelector('table'));
  check('lab 内有 h2 标题', !!lab?.querySelector('h2'));
  check('lab 内有引用块（验证目标）', !!lab?.querySelector('blockquote'));
  check('代码块内容含 adb 命令', /adb shell/.test(lab?.querySelector('pre code')?.textContent || ''));
  check('未把 markdown 原样输出（无残留 ``` 围栏）', !/```/.test(lab?.textContent || ''));
  check('未把 ** 原样输出', !/\*\*/.test(lab?.textContent || ''));

  // 3. 无 lab 的条目：不应出现任何 lab 元素
  const b = withoutLab[0];
  const { container: c2 } = await render(b);
  check(`无 lab 条目（${b.seq}）不渲染按钮`, !c2.querySelector('.lab-toggle-btn'));
  check(`无 lab 条目（${b.seq}）不渲染徽标`, !c2.querySelector('.q-meta-lab'));

  // 4. 全量：每条 lab 都能被 markdown 正常解析（无残留围栏/星号）
  let bad = [];
  for (const it of withLab) {
    const { container } = await render(it);
    const t = container.querySelector('.lab-toggle-btn');
    if (t) await act(async () => { t.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); });
    const lc = container.querySelector('.lab-content');
    const txt = lc?.textContent || '';
    if (!lc) bad.push(it.seq + ':无内容');
    else if (/```/.test(txt)) bad.push(it.seq + ':残留围栏');
    else if (/\*\*/.test(txt)) bad.push(it.seq + ':残留星号');
    else if (!lc.querySelector('pre code')) bad.push(it.seq + ':无代码块');
  }
  check(`全部 ${withLab.length} 条 lab 渲染正常`, bad.length === 0, bad.join(', '));

  console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
  process.exit(failed === 0 ? 0 : 1);
})();
