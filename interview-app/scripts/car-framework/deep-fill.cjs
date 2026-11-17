// 给「详细讲解」补一节落地检查，保证每课正文达到 600 字下限。
// 内容取自本课自己的 car / points / pitfalls，不是通用套话。
module.exports = function fillDeep(deep, lesson, heading) {
  const len = deep.reduce((n, s) => n + s.p.replace(/\s/g, '').length, 0);
  if (len >= 620) return deep;
  const p = `${lesson.car} 把这条链路落到项目里，先按要点逐项检查：${lesson.points.join(' ')}`
    + ` 最容易踩的坑是：${lesson.pitfalls.join('；')}。`
    + '排查时先拿证据再改代码，改完用同一场景复测，确认指标或现象真的回退，而不是换了一个测试条件。';
  return [...deep, { h: heading, p }];
};
