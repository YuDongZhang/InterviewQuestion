/* 在 jsdom 里挂载整个 App，点击「Flutter 面试题」，验证真实列表渲染出 68 条 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..', '..');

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
dom.window.HTMLElement.prototype.scrollIntoView = () => {};

// 数据现在按分类 fetch，jsdom 里用本地文件桩住
global.fetch = async (input) => {
  const rel = String(input).replace(/^https?:\/\/[^/]+/, '').replace(/^\//, '');
  const file = path.join(root, 'public', rel);
  if (!fs.existsSync(file)) return { ok: false, status: 404, json: async () => ({}) };
  const text = fs.readFileSync(file, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text };
};
dom.window.fetch = global.fetch;


require('esbuild').buildSync({
  entryPoints: [path.join(root, 'src/App.jsx')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  outfile: path.join(root, '.tmp-app.cjs'),
  external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'mermaid'],
  loader: { '.css': 'empty', '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl' },
  logLevel: 'error',
});

const React = require('react');
const { createRoot } = require('react-dom/client');
const { act } = require('react');

// 数据是异步取的：点完要等 React 把新状态刷进 DOM
const settle = async (ms = 60) => {
  await act(async () => { await new Promise((res) => setTimeout(res, ms)); });
};

const App = require(path.join(root, '.tmp-app.cjs')).default;

(async () => {
  const rootEl = document.getElementById('root');
  const r = createRoot(rootEl);
  await act(async () => { r.render(React.createElement(App)); });
  await settle();

  let failed = 0;
  const check = (n, c, e = '') => {
    console.log(`${c ? '  OK  ' : ' FAIL '} ${n}${c ? '' : '  <<< ' + e}`);
    if (!c) failed++;
  };

  // 默认是 Android
  const androidCount = rootEl.querySelectorAll('.question-item').length;
  check('默认进入 Android 分类并渲染题目', androidCount > 0, `渲染 ${androidCount}`);

  // 点 Flutter
  const btns = [...rootEl.querySelectorAll('.nav-item')];
  const flutterBtn = btns.find((b) => b.textContent.includes('Flutter'));
  check('侧边栏有「Flutter 面试题」', !!flutterBtn);

  await act(async () => {
    flutterBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  await settle();

  const items = [...rootEl.querySelectorAll('.question-item')];
  check('点击后渲染出 68 条题目', items.length === 68, `实际 ${items.length}`);

  const firstTitle = items[0]?.querySelector('.question-title')?.textContent || '';
  check('第 1 题标题正确', firstTitle.includes('Flutter 是什么'), firstTitle);

  const lastTitle = items[67]?.querySelector('.question-title')?.textContent || '';
  check('第 68 题标题正确', lastTitle.includes('架构分层'), lastTitle);

  // 展开第一条，检查答案 markdown 已渲染
  await act(async () => {
    items[0].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  await settle();
  const answerBox = rootEl.querySelector('.answer-html');
  check('展开后出现答案区', !!answerBox);
  check('答案里有表格', !!answerBox?.querySelector('table'));
  check('答案里有加粗', !!answerBox?.querySelector('strong'));
  const answerText = answerBox?.textContent || '';
  check('答案无残留星号', !answerText.includes('**'));

  console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => {
  console.error('运行出错:', e.message);
  process.exit(1);
});
