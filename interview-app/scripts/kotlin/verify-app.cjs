/* 在 jsdom 里挂载整个 App，切到「知识学习」→ 点「Kotlin」，验证条目真实渲染。
   期望条数从数据文件读取，增删条目不用改断言 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..', '..');
const KDATA = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8')).kotlin;
const EXPECT = KDATA.length;
const EXPECT_CHAPTERS = new Set(KDATA.map((x) => x.chapter)).size;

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
  outfile: path.join(root, '.tmp-app-kotlin.cjs'),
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

const App = require(path.join(root, '.tmp-app-kotlin.cjs')).default;

const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  await settle();
};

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

  // 1. 默认进面试题库，显示 Android
  const defaultItems = rootEl.querySelectorAll('.question-item').length;
  check('默认进入「面试题库 / Android」', defaultItems > 0, `渲染 ${defaultItems} 条`);

  // 2. 切到知识学习
  const toggles = [...rootEl.querySelectorAll('.toggle-btn')];
  const knBtn = toggles.find((b) => b.textContent.includes('知识学习'));
  check('存在「知识学习」切换按钮', !!knBtn);
  await click(knBtn);

  const navLabels = [...rootEl.querySelectorAll('.nav-item')].map((b) => b.textContent.trim());
  check('知识学习侧边栏含 Kotlin', navLabels.includes('Kotlin'), navLabels.join('/'));
  check('知识学习不再显示面试题库的分类', !navLabels.some((l) => l.includes('车载')), navLabels.join('/'));

  // 3. 点 Kotlin
  const kBtn = [...rootEl.querySelectorAll('.nav-item')].find((b) => b.textContent.trim() === 'Kotlin');
  await click(kBtn);

  const items = [...rootEl.querySelectorAll('.question-item')];
  check(`渲染出 ${EXPECT} 条 Kotlin 知识`, items.length === EXPECT, `实际 ${items.length}`);

  const countText = rootEl.querySelector('.list-header .count')?.textContent || '';
  check('列表头计数同步', countText.includes(String(EXPECT)), countText);

  // 4. 序号徽标（列表态就有）
  const seqs = items.map((i) => i.querySelector('.q-seq')?.textContent.trim()).filter(Boolean);
  check(`${EXPECT} 条都有序号徽标`, seqs.length === EXPECT, `有 ${seqs.length} 个`);
  check('序号从 0-1 开头', seqs[0] === '0-1', seqs[0]);
  check(`末位序号是 ${KDATA[EXPECT - 1].seq}`, seqs[seqs.length - 1] === KDATA[EXPECT - 1].seq, seqs[seqs.length - 1]);
  check('序号无重复', new Set(seqs).size === EXPECT, `${new Set(seqs).size} 个唯一`);

  // 5. 展开全部条目，检查章节 / 难度 meta（这两个标签只在展开后渲染）
  for (const it of items) {
    const head = it.querySelector('.question-header');
    if (head) await click(head);
  }
  const chapters = items.map((i) => i.querySelector('.q-meta-chapter')?.textContent.trim()).filter(Boolean);
  check('每条都有章节标签', chapters.length === EXPECT, `${chapters.length} 条有`);
  const chapterSet = [...new Set(chapters)];
  check(`共 ${EXPECT_CHAPTERS} 个章节`, chapterSet.length === EXPECT_CHAPTERS, chapterSet.join(" | "));

  const levels = items.map((i) => i.querySelector('.q-meta-level')?.textContent.trim()).filter(Boolean);
  check('每条都有难度标签', levels.length === EXPECT, `${levels.length} 条有`);
  check('难度值都在枚举内', levels.every((l) => ['路线', '入门', '进阶', '深入', '实战', '高阶'].includes(l)), [...new Set(levels)].join('/'));

  // 6. 打开最后一条的详解，检查 markdown + mermaid
  const lastBtn = items[items.length - 1].querySelector('.detail-toggle-btn');
  check('有「查看详解」按钮', !!lastBtn);
  await click(lastBtn);

  const detail = items[items.length - 1].querySelector('.detail-content');
  check('展开后出现详解区', !!detail);
  check('详解渲染出 markdown 结构', !!detail?.querySelector('h2, h3, p'));
  check('详解里有代码块', !!detail?.querySelector('pre code'));
  check('详解里有 mermaid 容器', !!detail?.querySelector('.mermaid-chart'));

  const detailText = detail?.textContent || '';
  check('详解无残留加粗星号', !detailText.includes('**'));
  check('详解无残留代码围栏', !detailText.includes('```'));
  check('详解无未解析的表格分隔行', !/\|\s*-{3,}/.test(detailText));

  // 7. 全文不能有裸 HTML 标签漏出
  const allText = rootEl.textContent || '';
  const leak = allText.match(/<\/?(strong|em|code|table)\b/g);
  check('页面无 HTML 标签漏出', !leak, leak ? leak.slice(0, 5).join(' ') : '');

  console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => {
  console.error('运行出错:', e.message);
  process.exit(1);
});
