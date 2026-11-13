/**
 * 汽车 Framework 独立教程端到端校验（jsdom，无浏览器依赖）
 *   node scripts/car-framework/verify.cjs
 *
 * 覆盖：数据加载、首页与课程顺序、侧栏目录、单课教学闭环、流程动画、
 * 自测判分与进度、原目录合并对照、搜索、主题切换、键盘翻课。
 */
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.resolve(__dirname, '../..');
const HTML = path.join(ROOT, 'public/car-framework/index.html');

// 期望值集中在这里：加阶段/加课时只改这一处，其余断言全部引用它
const EXPECT = {
  stages: 25,   // 阶段数
  lessons: 465, // 合并后课程数
  rawSessions: 670, // 条目总数（阶段 16 为本专题知识点清单）
};

let pass = 0, fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.error('  ✗ ' + msg); }
};

(async () => {
  const jsdomErrors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => {
    // jsdom 未实现的 window.scrollTo / confirm 等不属于页面代码错误
    if (!/Not implemented/.test(e.message)) jsdomErrors.push(e.message);
  });
  vc.on('error', (e) => jsdomErrors.push(String(e)));

  const dom = await JSDOM.fromFile(HTML, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const w = dom.window;
  await new Promise((resolve, reject) => {
    if (w.document.readyState === 'complete') return resolve();
    w.addEventListener('load', resolve);
    setTimeout(() => reject(new Error('页面加载超时（15s）')), 15000);
  });
  // 给外部 script 与 load 事件留出执行时间
  await new Promise((r) => setTimeout(r, 120));
  const d = w.document;

  console.log('\n[1] 数据与首页');
  const C = w.FW_COURSE;
  ok(!!C, '课程数据 window.FW_COURSE 已加载');
  if (!C) { console.error('无法继续'); process.exit(1); }
  const total = C.meta.stats.lessons;
  ok(C.stages.length === EXPECT.stages, '共 ' + EXPECT.stages + ' 个阶段');
  ok(total === EXPECT.lessons, `合并后共 ${total} 课（期望 ${EXPECT.lessons}）`);
  ok(d.querySelectorAll('.road-item').length === EXPECT.stages, `顶部课程顺序 ${EXPECT.stages} 个阶段`);
  ok(d.querySelectorAll('.toc-item').length === total, `侧栏目录 ${total} 课`);
  ok(d.querySelectorAll('.stat').length === 5, '首页 5 个统计卡');
  ok(d.querySelectorAll('.stage-card').length === EXPECT.stages, `首页 ${EXPECT.stages} 张阶段卡`);
  ok(/千里马/.test(d.querySelector('.hero').textContent), '首页标明千里马课程来源');
  ok(/CarService/.test(d.querySelector('.hero').textContent), '首页说明车机与 AOSP 关系');

  console.log('\n[2] 单课教学闭环（s2-03 AIDL）');
  const nav = (hash) => { w.location.hash = hash; w.dispatchEvent(new w.Event('hashchange')); };
  nav('#s2-03');
  const lesson = C.stages[1].lessons.find((l) => l.id === 's2-03');
  ok(d.querySelector('.lesson-head h1').textContent === lesson.title, '课程标题正确');
  ok(/合并/.test(d.querySelector('.merge-from').textContent), '标注了原讲合并信息');
  ok(d.querySelectorAll('.point').length >= 3, '核心要点 >= 3 条');
  ok(!!d.querySelector('.analogy') && !!d.querySelector('.goal'), '直觉类比与学习目标都在');
  ok(d.querySelectorAll('.demo-node').length === lesson.flow.length, '流程动画节点数与步骤一致');
  ok(d.querySelectorAll('.demo-arrow').length === lesson.flow.length - 1, '流程箭头数正确');
  ok(!!d.querySelector('.car-box'), '车机视角区块存在');
  ok(d.querySelectorAll('.pitfall').length >= 2, '常见误区 >= 2 条');
  ok(d.querySelectorAll('.quiz-card').length === lesson.quiz.length, '自测题数与数据一致（' + lesson.quiz.length + ' 题）');
  ok(!!d.querySelector('.code-card'), '代码/命令区块存在');
  ok(!!d.querySelector('.task-box'), '动手任务存在');
  ok(!!d.querySelector('.pager .pager-mid'), '上一课/下一课分页存在');
  ok(/第 1 \/ \d+ 步/.test(d.querySelector('#flowCounter').textContent), '动画初始为第 1 步');

  console.log('\n[3] 交互：动画 / 自测 / 进度');
  d.querySelector('#flowNext').click();
  ok(/第 2 \/ /.test(d.querySelector('#flowCounter').textContent), '点击下一步后动画前进');
  ok(d.querySelectorAll('.demo-node.current').length === 1, '当前节点唯一高亮');
  d.querySelectorAll('.quiz-card').forEach((card, i) => {
    const a = lesson.quiz[i].a;
    card.querySelector('.quiz-opt[data-opt="' + a + '"]').click();
  });
  ok(d.querySelectorAll('.quiz-opt.correct').length === lesson.quiz.length, '全部题答案判为正确');
  ok(!d.querySelector('#lessonDone').hidden, '全对后显示「本节已学完」');
  ok(new RegExp('1 / ' + EXPECT.lessons).test(d.querySelector('#progressText').textContent), `学习进度写入 1 / ${EXPECT.lessons}`);
  d.querySelector('#quizReset').click();
  ok(d.querySelectorAll('.quiz-opt.correct').length === 0, '重做自测可清空判分');

  console.log('\n[4] 原目录与合并对照');
  nav('#index');
  const rows = d.querySelectorAll('.raw-table tbody tr');
  ok(rows.length === EXPECT.rawSessions, `原目录 ${rows.length} 条逐行列出（期望 ${EXPECT.rawSessions}）`);
  ok(d.querySelectorAll('.raw-table').length === EXPECT.stages, `${EXPECT.stages} 张阶段对照表`);
  ok(d.querySelectorAll('.raw-table tr.merged').length > 0, '合并行有标记');
  ok(d.querySelectorAll('.raw-table td.target a').length === rows.length, '每条原目录都能跳到合并后课程');

  console.log('\n[5] 搜索 / 主题 / 键盘');
  const search = d.getElementById('search');
  search.value = 'getevent';
  search.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(d.querySelectorAll('.search-hit').length > 0, '搜索 getevent 有结果');
  search.value = 'CarService';
  search.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(d.querySelectorAll('.search-hit').length > 0, '搜索车机术语有结果');
  d.getElementById('themeBtn').click();
  ok(d.documentElement.dataset.theme === 'dark', '深浅色切换生效');
  nav('#s4-05');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  ok(w.location.hash === '#s4-06', '键盘 → 可翻到下一课');

  console.log('\n[6] 运行时错误');
  ok(jsdomErrors.length === 0, '无 JS 运行时错误' + (jsdomErrors.length ? '：' + jsdomErrors.join(' | ') : ''));

  console.log(`\n结果：${pass} 项通过，${fail} 项失败`);
  dom.window.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error('校验异常：', e);
  process.exit(1);
});
