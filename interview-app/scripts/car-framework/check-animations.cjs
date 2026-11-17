/**
 * 动画 / probe / 官方口径一致性检查。
 * 用法：node scripts/car-framework/check-animations.cjs
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'public/car-framework');
const course = JSON.parse(fs.readFileSync(path.join(DATA, 'course.json'), 'utf8'));

function load(file) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DATA, file), 'utf8'), ctx);
  return ctx.window;
}

const F = load('lab/flow-scenes.js').FLOW_SCENES || {};
const W = load('lab/wm-scenes.js').WM_SCENES || [];
const N = load('lab/nest-scenes.js').NEST_SCENES || {};
const P = load('lab/probes.js').PROBES || {};
const CM = JSON.parse(fs.readFileSync(path.join(DATA, 'data/classmap.json'), 'utf8'));
const wmIds = new Set(W.map((x) => x.id));
const errors = [];
const stats = { lessons: 0, wm: 0, flow: 0, nest: 0, official: 0, gap: 0, guessed: 0, source: 0, practice: 0 };

course.stages.forEach((st) => {
  st.lessons.forEach((l) => {
    stats.lessons++;
    if (l.official) {
      stats.official++;
      if (!l.official.t || !Array.isArray(l.official.p) || !l.official.p.length || !/^https?:\/\//.test(l.official.u)) {
        errors.push(`${l.id} official 字段不完整`);
      }
    }
    if (l.source) stats.source++;
    if (l.practice) stats.practice++;
    if (l.gap) {
      stats.gap++;
      if (!l.gap.t || !Array.isArray(l.gap.p) || !l.gap.p.length || !/^https?:\/\//.test(l.gap.u)) {
        errors.push(`${l.id} gap 字段不完整`);
      }
    }
    if (CM[l.id] && CM[l.id].guessed) stats.guessed++;
    if (!CM[l.id]) errors.push(`${l.id} 缺类/进程映射`);
    else {
      if (!Array.isArray(CM[l.id].klass) || CM[l.id].klass.length < 3) errors.push(`${l.id} 类少于 3 个`);
      if (!Array.isArray(CM[l.id].procs) || CM[l.id].procs.length < 2) errors.push(`${l.id} 进程少于 2 个`);
    }

    if (wmIds.has(l.id)) stats.wm++;
    else if (F[l.id]) stats.flow++;
    else if (N[l.id]) stats.nest++;
    else errors.push(`${l.id} 没有任何动画场景`);
  });
});

const probeKinds = { flow: 0, wm: 0, nest: 0 };
Object.entries(P).forEach(([id, pr]) => {
  let steps = null;
  if (wmIds.has(id)) {
    probeKinds.wm++;
    steps = W.find((x) => x.id === id).phases;
  } else if (F[id]) {
    probeKinds.flow++;
    steps = F[id].s;
  } else if (N[id]) {
    probeKinds.nest++;
    steps = N[id].s;
  }
  if (!steps) {
    errors.push(`${id} probe 找不到对应播放器`);
  } else if (!Number.isInteger(pr.s) || pr.s < 0 || pr.s >= steps.length) {
    errors.push(`${id} probe 步骤越界：${pr.s} / ${steps.length}`);
  }
  if (!pr.c || !Array.isArray(pr.o) || !pr.o.length) errors.push(`${id} probe 输出为空`);
  if (!pr.n || !pr.n.includes('非本机实测')) errors.push(`${id} probe 缺少「非本机实测」标注`);
});

console.log('动画覆盖', stats.lessons, '=', stats.wm, 'wm +', stats.flow, 'flow +', stats.nest, 'nest');
console.log('probe 绑定', Object.keys(P).length, probeKinds);
console.log('官方口径', stats.official, '车载延伸', stats.gap, '源码坐标', stats.source, '跟做任务', stats.practice, '类仍推测', stats.guessed);
if (errors.length) {
  console.error('发现', errors.length, '个问题：');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('一致性检查通过：0 个问题');
