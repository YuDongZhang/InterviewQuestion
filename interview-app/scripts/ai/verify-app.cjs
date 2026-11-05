/* 在 jsdom 里挂载整个 App，切到「知识学习」→ 点「AI」，验证条目真实渲染。
   期望条数从数据文件读取，增删条目不用改断言 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..', '..');
const KDATA = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8')).ai;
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
  outfile: path.join(root, '.tmp-app-ai.cjs'),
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

const App = require(path.join(root, '.tmp-app-ai.cjs')).default;

const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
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
  check('知识学习侧边栏含 AI', navLabels.includes('AI'), navLabels.join('/'));
  check('知识学习不再显示面试题库的分类', !navLabels.some((l) => l.includes('车载')), navLabels.join('/'));

  // 3. 点 AI
  const kBtn = [...rootEl.querySelectorAll('.nav-item')].find((b) => b.textContent.trim() === 'AI');
  await click(kBtn);

  // AI 走的是「课程讲义」视图，不是题目列表：正文直接展开，没有折叠和「查看详解」
  const items = [...rootEl.querySelectorAll('.course-section')];
  check(`渲染出 ${EXPECT} 节 AI 课程`, items.length === EXPECT, `实际 ${items.length}`);
  check('不再渲染成面试题条目', rootEl.querySelectorAll('.question-item').length === 0);

  const statsText = rootEl.querySelector('.course-stats')?.textContent || '';
  check('顶部统计同步节数', statsText.includes(String(EXPECT)), statsText);

  // 4. 序号
  const seqs = items.map((i) => i.querySelector('.course-section-seq')?.textContent.trim()).filter(Boolean);
  check(`${EXPECT} 节都有序号`, seqs.length === EXPECT, `有 ${seqs.length} 个`);
  check('序号从 0-1 开头', seqs[0] === '0-1', seqs[0]);
  check(`末位序号是 ${KDATA[EXPECT - 1].seq}`, seqs[seqs.length - 1] === KDATA[EXPECT - 1].seq, seqs[seqs.length - 1]);
  check('序号无重复', new Set(seqs).size === EXPECT, `${new Set(seqs).size} 个唯一`);

  // 5. 每节都是陈述式标题 + 有导语
  const titles = items.map((i) => i.querySelector('h3')?.textContent.trim()).filter(Boolean);
  check('每节都有标题', titles.length === EXPECT, `${titles.length} 个`);
  check('标题不是问句（不是面试题口气）', titles.every((t) => !t.includes('？') && !t.includes('?')), titles.join(' | ').slice(0, 80));
  const leads = items.map((i) => i.querySelector('.course-lead')?.textContent.trim()).filter(Boolean);
  check('每节都有导语', leads.length === EXPECT, `${leads.length} 个`);

  // 6. 目录导航
  const tocItems = [...rootEl.querySelectorAll('.toc-item')];
  check(`目录有 ${EXPECT} 项`, tocItems.length === EXPECT, `实际 ${tocItems.length}`);
  const chapterTitles = [...new Set([...rootEl.querySelectorAll('.toc-chapter')].map((e) => e.textContent.trim()))];
  check(`目录分 ${EXPECT_CHAPTERS} 章`, chapterTitles.length === EXPECT_CHAPTERS, chapterTitles.join(' | '));

  // 7. 正文：markdown、表格、mermaid、3D 演示位
  const last = items[items.length - 1];
  check('正文直接展开（不需要点击）', !!last.querySelector('.markdown-body'));
  check('正文渲染出 markdown 结构', !!last.querySelector('h2, h3, p'));
  check('正文里有表格', !!last.querySelector('table'));
  const codeBlocks = rootEl.querySelectorAll('pre code');
  check('正文里有代码块', codeBlocks.length > 0, `${codeBlocks.length} 个`);

  const mermaidCount = rootEl.querySelectorAll('.mermaid-chart').length;
  check('有 mermaid 图表', mermaidCount > 0, `${mermaidCount} 个`);
  const demoSlots = rootEl.querySelectorAll('.concept-demo').length;
  // 期望值从内容里数，别写死：漏渲染一个演示也要能报出来
  const demoExpect = KDATA.reduce(
    (n, it) => n + ((it.detail || '').match(/^```demo-/gm) || []).length,
    0,
  );
  check(`有 ${demoExpect} 个演示区块`, demoSlots === demoExpect, `实际 ${demoSlots} 个`);

  // SVG 图示演示：不依赖 WebGL，任何环境都得画出来，而且必须有标题和说明
  const svgDemos = [...rootEl.querySelectorAll('.concept-demo')].filter((el) => el.querySelector('svg.demo-svg'));
  check('SVG 图示演示都渲染出了 svg', svgDemos.length === 117, `实际 ${svgDemos.length} 个`);
  check('每个 SVG 演示都有标题', svgDemos.every((el) => (el.querySelector('.concept-demo-head strong') || {}).textContent));
  check('每个 SVG 演示都有说明文字', svgDemos.every((el) => (el.querySelector('.concept-demo-hint') || {}).textContent));
  check('SVG 演示都有自己的读数或图例', svgDemos.every((el) => el.querySelector('.demo-legend, .demo-readout, .demo-controls')));
  const withViewBox = svgDemos.filter((el) => (el.querySelector('svg.demo-svg').getAttribute('viewBox') || '').startsWith('0 0 880'));
  check('SVG 演示统一 880 宽的画布', withViewBox.length === svgDemos.length, `${withViewBox.length}/${svgDemos.length}`);

  const proseText = [...rootEl.querySelectorAll('.course-section p, .course-section li, .course-section td, .course-section th, .course-section h2, .course-section h3')]
    .map((e) => e.textContent)
    .join('\n');
  check('正文无残留加粗星号', !proseText.includes('**'));
  check('正文无残留代码围栏', !proseText.includes('```'));
  check('正文无未解析的表格分隔行', !/\|\s*-{3,}/.test(proseText));
  // 演示块语法不应该漏到页面上
  check('演示标记未漏出', !rootEl.textContent.includes('demo-'));

  // 7. 全文不能有裸 HTML 标签漏出
  const allText = rootEl.textContent || '';
  const leak = allText.match(/<\/?(strong|em|code|table)\b/g);
  check('页面无 HTML 标签漏出', !leak, leak ? leak.slice(0, 5).join(' ') : '');

  // 8. 三级折叠：章 → 整节 → 正文小标题
  const foldAllBtn = rootEl.querySelector('.toc-fold-all');
  check('目录上有「全部收起/展开」按钮', !!foldAllBtn);

  const chapterHeads = [...rootEl.querySelectorAll('.course-chapter-head')];
  const chapterBodies = [...rootEl.querySelectorAll('.course-chapter-body')];
  check(`有 ${EXPECT_CHAPTERS} 个可折叠的章标题行`, chapterHeads.length === EXPECT_CHAPTERS, `${chapterHeads.length} 个`);
  check('每章都有可隐藏的正文容器', chapterBodies.length === EXPECT_CHAPTERS, `${chapterBodies.length} 个`);
  check('章默认展开', chapterBodies.every((b) => !b.hasAttribute('hidden')));

  const chPill = chapterHeads[0].querySelector('.course-chapter-pill');
  check('章标题右侧有「展开/收起」按钮', !!chPill);
  check('展开时章按钮文案是「收起」', /收起/.test(chPill?.textContent || ''), chPill?.textContent);
  await click(chPill);
  check('点章按钮收起整章', chapterBodies[0].hasAttribute('hidden'));
  check('章收起后按钮文案变「展开」', /展开/.test(chPill.textContent || ''), chPill.textContent);
  check('章收起时 aria-expanded 变 false', chapterHeads[0].getAttribute('aria-expanded') === 'false');
  check('只收起点过的那一章', rootEl.querySelectorAll('.course-chapter-body[hidden]').length === 1,
    `${rootEl.querySelectorAll('.course-chapter-body[hidden]').length} 章`);
  check(
    '章收起不会改动节自己的开合状态',
    rootEl.querySelectorAll('.course-section-body[hidden]').length === 0,
  );
  await click(chPill);
  check('再点章按钮恢复展开', !chapterBodies[0].hasAttribute('hidden'));

  // 章标题行本身也可点
  await click(chapterHeads[0]);
  check('点章标题行也能收起整章', chapterBodies[0].hasAttribute('hidden'));
  await click(chapterHeads[0]);
  check('再点章标题行恢复展开', !chapterBodies[0].hasAttribute('hidden'));

  // 跳目录到别的章的节：该章要自动打开，不能跳过去看见一片空白
  const otherChIdx = chapterBodies.findIndex((_, i) => chapterHeads[i] !== chapterHeads[0]);
  await click(chapterHeads[otherChIdx].querySelector('.course-chapter-pill'));
  check('先收起后面某一章', chapterBodies[otherChIdx].hasAttribute('hidden'));
  const targetSeq = chapterBodies[otherChIdx].querySelector('[data-seq]').dataset.seq;
  const tocBtn = [...rootEl.querySelectorAll('.toc-item')].find((b) => b.textContent.includes(targetSeq));
  await click(tocBtn);
  check('点目录跳到收起的章，章会自动展开', !chapterBodies[otherChIdx].hasAttribute('hidden'));

  const sectionBodies = [...rootEl.querySelectorAll('.course-section-body')];
  check(`${EXPECT} 节都有可折叠的正文容器`, sectionBodies.length === EXPECT, `${sectionBodies.length} 个`);
  check('进页面默认全部展开', sectionBodies.every((b) => !b.hasAttribute('hidden')), '有节默认是收起的');

  // 正文里的 ## / ### 应该各配一个可折叠头
  const headingCount = KDATA.reduce(
    (n, it) => n + ((it.detail || '').match(/^#{2,3}\s+/gm) || []).length,
    0,
  );
  const mdFolds = rootEl.querySelectorAll('.md-fold');
  check(`正文 ${headingCount} 个小标题都可折叠`, mdFolds.length === headingCount, `实际 ${mdFolds.length}`);
  check(
    '小标题默认全部展开',
    [...rootEl.querySelectorAll('.md-fold-body')].every((b) => !b.hasAttribute('hidden')),
  );

  // 点节标题 → 整节收起；再点 → 恢复
  const firstHead = items[0].querySelector('.course-section-head');
  const firstBody = items[0].querySelector('.course-section-body');
  await click(firstHead);
  check('点节标题收起整节', firstBody.hasAttribute('hidden'));
  check('收起后 aria-expanded 变 false', firstHead.getAttribute('aria-expanded') === 'false', firstHead.getAttribute('aria-expanded'));
  await click(firstHead);
  check('再点一次恢复展开', !firstBody.hasAttribute('hidden'));

  // 节标题行末的文字按钮：点它只切换一次，不能被冒泡到行上再切回来
  const secPill = items[0].querySelector('.course-section-pill');
  check('节标题右侧有「展开/收起」按钮', !!secPill);
  check('展开时节按钮文案是「收起」', /收起/.test(secPill?.textContent || ''), secPill?.textContent);
  await click(secPill);
  check('点节按钮收起整节（没被冒泡切回）', firstBody.hasAttribute('hidden'));
  check('节按钮收起后文案变「展开」', /展开/.test(secPill.textContent || ''), secPill.textContent);
  await click(secPill);
  check('再点节按钮恢复展开', !firstBody.hasAttribute('hidden'));

  // 点小标题 → 只收这一段
  const mdToggle = items[0].querySelector('.md-fold-toggle');
  const mdBody = items[0].querySelector('.md-fold-body');
  check('正文小标题是按钮（可点）', !!mdToggle);
  await click(mdToggle);
  check('点小标题收起这一段', mdBody.hasAttribute('hidden'));
  check('只收起点过的那一段', rootEl.querySelectorAll('.md-fold-body[hidden]').length === 1,
    `${rootEl.querySelectorAll('.md-fold-body[hidden]').length} 段`);
  await click(mdToggle);
  check('再点一次恢复', !mdBody.hasAttribute('hidden'));

  // 小标题右侧还挂了一枚文字按钮，点它同样能收放
  const mdPill = items[0].querySelector('.md-fold-pill');
  check('小标题右侧有「展开/收起」按钮', !!mdPill);
  check('展开时按钮文案是「收起」', /收起/.test(mdPill?.textContent || ''), mdPill?.textContent);
  await click(mdPill);
  check('点右侧按钮也能收起这一段', mdBody.hasAttribute('hidden'));
  check('收起后按钮文案变「展开」', /展开/.test(mdPill.textContent || ''), mdPill.textContent);
  await click(mdPill);
  check('再点右侧按钮恢复展开', !mdBody.hasAttribute('hidden'));
  check('按钮 aria-expanded 跟着变', mdPill.getAttribute('aria-expanded') === 'true', mdPill.getAttribute('aria-expanded'));

  // 「全部收起 / 全部展开」要同时管住三级
  await click(foldAllBtn);
  check('「全部收起」收起所有章',
    rootEl.querySelectorAll('.course-chapter-body[hidden]').length === EXPECT_CHAPTERS,
    `${rootEl.querySelectorAll('.course-chapter-body[hidden]').length} 章`);
  check('「全部收起」收起所有节',
    rootEl.querySelectorAll('.course-section-body[hidden]').length === EXPECT,
    `${rootEl.querySelectorAll('.course-section-body[hidden]').length} 节`);
  check('「全部收起」同时收起所有小标题',
    rootEl.querySelectorAll('.md-fold-body[hidden]').length === headingCount,
    `${rootEl.querySelectorAll('.md-fold-body[hidden]').length} 段`);

  await click(foldAllBtn);
  check('「全部展开」恢复所有章', rootEl.querySelectorAll('.course-chapter-body[hidden]').length === 0);
  check('「全部展开」恢复所有节', rootEl.querySelectorAll('.course-section-body[hidden]').length === 0);
  check('「全部展开」恢复所有小标题', rootEl.querySelectorAll('.md-fold-body[hidden]').length === 0);

  // 展开就是「展开全部」：展开 h2 要连带它下面的 h3
  const secWithH3 = [...rootEl.querySelectorAll('.course-section')]
    .find((s) => s.querySelector('.md-fold-l3'));
  check('找到含 ### 小节的章节', !!secWithH3);
  const folds = [...secWithH3.querySelectorAll('.md-fold')];
  const h2i = folds.findIndex(
    (f, i) => f.classList.contains('md-fold-l2') && folds[i + 1]?.classList.contains('md-fold-l3'),
  );
  check('找到 h2 下面挂着 h3 的位置', h2i >= 0);
  const h2 = folds[h2i];
  const h2Body = h2.querySelector('.md-fold-body');
  const childBody = folds[h2i + 1].querySelector('.md-fold-body');

  await click(folds[h2i + 1].querySelector('.md-fold-pill'));
  check('先收起下层 h3', childBody.hasAttribute('hidden'));
  await click(h2.querySelector('.md-fold-pill'));
  check('再收起上层 h2', h2Body.hasAttribute('hidden'));

  const h2PillText = (h2.querySelector('.md-fold-pill').textContent || '').trim();
  check('挂着子标题的 h2，按钮写「展开全部」', /展开全部/.test(h2PillText), h2PillText);
  const h3PillText = (folds[h2i + 1].querySelector('.md-fold-pill').textContent || '').trim();
  check('没有子标题的 h3，按钮只写「展开」', /^展开$/.test(h3PillText), h3PillText);

  await click(h2.querySelector('.md-fold-pill'));
  check('展开 h2 时自己恢复', !h2Body.hasAttribute('hidden'));
  check('展开 h2 时下层 h3 也一起展开', !childBody.hasAttribute('hidden'));

  // 整节展开：这一节里的 ## / ### 一起展开，别的节不受影响
  await click(foldAllBtn);
  const secBody = secWithH3.querySelector('.course-section-body');
  await click(secWithH3.querySelector('.course-section-pill'));
  check('点节按钮展开这一节', !secBody.hasAttribute('hidden'));
  check(
    '整节展开时该节内所有小标题一起展开',
    [...secWithH3.querySelectorAll('.md-fold-body')].every((b) => !b.hasAttribute('hidden')),
    `${secWithH3.querySelectorAll('.md-fold-body[hidden]').length} 段仍收起`,
  );
  const otherHidden = rootEl.querySelectorAll('.course-section-body[hidden]').length;
  check('只影响这一节，其余节仍收起', otherHidden === EXPECT - 1, `${otherHidden} 节`);

  await click(foldAllBtn);
  check('恢复全展开', rootEl.querySelectorAll('.course-section-body[hidden]').length === 0);

  console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => {
  console.error('运行出错:', e.message);
  process.exit(1);
});
