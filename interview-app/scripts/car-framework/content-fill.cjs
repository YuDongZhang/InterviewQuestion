// 内容密度补足：要点不足 4 条时补「车机落地」；整体讲解不足 420 字时补「验收口径」；场景过短补一句结论要求。
const fillPoints = (points, lesson) => {
  const out = points.length >= 4 ? [...points] : [...points, `车机落地：${lesson.car}`];
  const bodyLen = [lesson.analogy, lesson.goal, ...out, ...(lesson.pitfalls || []), lesson.car].join('').length;
  if (bodyLen < 430) out.push(`验收口径：${lesson.goal}`);
  return out;
};
const fillScene = (scene) => {
  if (scene.replace(/\s/g, '').length >= 65) return scene;
  return `${scene} 排查结论必须落到具体层与证据上，不能停在现象描述。`;
};
module.exports = { fillPoints, fillScene };
