/* 全量校验 flutter 68 道面试题的 markdown 渲染结果 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..', '..');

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
global.MutationObserver = dom.window.MutationObserver;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);
global.IS_REACT_ACT_ENVIRONMENT = true;

require('esbuild').buildSync({
  entryPoints: [path.join(root, 'src/components/QuestionItem.jsx')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  outfile: path.join(root, '.tmp-qi-flutter.cjs'),
  external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'mermaid'],
  logLevel: 'error',
});

const React = require('react');
const { createRoot } = require('react-dom/client');
const { act } = require('react');
const QuestionItem = require(path.join(root, '.tmp-qi-flutter.cjs')).default;

const q = JSON.parse(fs.readFileSync(path.join(root, 'src/data/questions.json'), 'utf8'));
const list = q.flutter;

let failed = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '  OK  ' : ' FAIL '} ${name}${cond ? '' : '  <<< ' + extra}`);
  if (!cond) failed++;
};

async function render(item) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const r = createRoot(container);
  await act(async () => {
    r.render(React.createElement(QuestionItem, {
      data: item, onUpdate() {}, onDelete() {}, onInsert() {},
      isBatchMode: false, isSelected: false, onSelect() {},
    }));
  });
  // 点击展开
  const el = container.querySelector('.question-item');
  if (el) {
    await act(async () => {
      el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    });
  }
  return container;
}

(async () => {
  console.log(`flutter 共 ${list.length} 题\n`);

  // ---- 逐条检查 ----
  const problems = [];
  let totalPre = 0, totalTable = 0, totalH2 = 0, noCode = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const container = await render(item);
    const box = container.querySelector('.answer-html');
    const tag = `#${i + 1}`;

    if (!box) { problems.push(`${tag} 无 .answer-html`); continue; }

    // 代码块里的 ** 是真实代码（如 CI 配置的 glob），不算残留，先从副本里剔除
    const clone = box.cloneNode(true);
    clone.querySelectorAll('pre, code').forEach((n) => n.remove());
    const txt = clone.textContent || '';

    if (/```/.test(txt)) problems.push(`${tag} 残留代码围栏`);
    if (/\*\*/.test(txt)) {
      const p = txt.indexOf('**');
      problems.push(`${tag} 残留 ** 星号 → ...${txt.slice(Math.max(0, p - 30), p + 30).replace(/\n/g, ' ')}`);
    }
    // 未解析的表格行（以 | 开头且含 |---）
    if (/\|\s*-{3,}/.test(txt)) problems.push(`${tag} 表格未解析`);
    // 未解析的标题
    if (/^#{2,4}\s/m.test(txt)) problems.push(`${tag} 标题未解析`);
    // 答案里出现字面量 <br> / <p> 说明被当纯文本
    if (/<br>|<p>/.test(txt)) problems.push(`${tag} 出现字面标签`);

    const pre = box.querySelectorAll('pre code').length;
    const table = box.querySelectorAll('table').length;
    const h2 = box.querySelectorAll('h2, h3').length;
    totalPre += pre; totalTable += table; totalH2 += h2;
    if (/\n {2,}\S/.test('') ) {} // noop
    if ((item.answer.match(/```/g) || []).length >= 2 && pre === 0) noCode.push(tag + ':' + item.question.slice(0, 24));
  }

  check(`全部 ${list.length} 题渲染出答案容器`, problems.filter((p) => p.includes('无 .answer-html')).length === 0);
  check('无 markdown 残留（围栏/星号/表格/标题/字面标签）', problems.length === 0, problems.slice(0, 12).join(' | '));

  // ---- 泛型尖括号是否被吞 ----
  // 挑几条含泛型的，检查文本里仍能看到 <Counter> <User> 等
  const genericCases = [
    [5, '<Counter>'],
    [6, '<T>'],
    [27, '<User>'],
    [60, '<deviceId>'],
    [65, '<VoidCallback>'],
  ];
  const genericBad = [];
  for (const [no, needle] of genericCases) {
    const container = await render(list[no - 1]);
    const txt = container.querySelector('.answer-html')?.textContent || '';
    if (!txt.includes(needle)) genericBad.push(`#${no} 丢了 ${needle}`);
  }
  check('泛型尖括号未被 HTML 吞掉（5 处抽样）', genericBad.length === 0, genericBad.join(', '));

  // ---- 汇总 ----
  console.log(`\n统计：代码块 ${totalPre} 个 / 表格 ${totalTable} 个 / 标题 ${totalH2} 个`);
  check('至少有代码块', totalPre > 30, `只有 ${totalPre}`);
  check('至少 5 个表格', totalTable >= 5, `只有 ${totalTable}`);
  check('所有含代码围栏的题都渲染出 <pre><code>', noCode.length === 0, noCode.join(', '));

  // ---- 结构检查 ----
  const empty = list.filter((x) => !x.answer || !x.answer.trim());
  check('无空答案', empty.length === 0, `${empty.length} 条空`);
  const nums = list.map((x) => parseInt((x.question.match(/^(\d+)\./) || [])[1], 10));
  const seqOk = nums.every((n, i) => n === i + 1);
  check('题号 1..N 连续', seqOk, nums.slice(0, 5).join(','));
  const dup = new Set();
  const dups = [];
  list.forEach((x) => {
    const k = x.question.replace(/^\d+\.\s*/, '');
    if (dup.has(k)) dups.push(k.slice(0, 20)); else dup.add(k);
  });
  check('无重复题目', dups.length === 0, dups.join(','));

  console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
  process.exit(failed === 0 ? 0 : 1);
})();
