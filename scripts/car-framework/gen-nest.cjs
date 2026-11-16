// 把「容器树 / 状态机」型图解压成动画场景（16 课）
// 用法：node scripts/car-framework/gen-nest.cjs
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../interview-app/public/car-framework');
const course = JSON.parse(fs.readFileSync(path.join(ROOT, 'course.json'), 'utf8'));

const CLIP = (s, n) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
function methodsOf(body) {
  const out = [];
  const re = /([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*){0,2})\s*\(/g;
  let m, n = 0;
  while ((m = re.exec(body)) && n < 8) {
    const v = m[1];
    if (v.length < 4 || ['if', 'for', 'while', 'switch', 'catch', 'return'].includes(v)) continue;
    if (!out.includes(v)) { out.push(v); n++; }
  }
  return out;
}

const scenes = {};
let treeN = 0, stateN = 0, stepN = 0;

course.stages.forEach((st, si) => {
  st.lessons.forEach((l) => {
    const d = l.diagram;
    if (!d || d.kind === 'seq') return;
    if (!d.nodes || !d.steps) return;
    const kind = d.kind === 'state' ? 'st' : 'tree';

    // 计算每个节点的深度与同层序号
    const byId = {};
    d.nodes.forEach((n) => (byId[n.id] = n));
    const depthOf = (id, guard) => {
      let n = byId[id], d2 = 0, g = guard || 0;
      while (n && n.parent && byId[n.parent] && g++ < 12) { d2++; n = byId[n.parent]; }
      return d2;
    };
    const sibOf = (id) => {
      const n = byId[id];
      const same = d.nodes.filter((x) => (x.parent || '') === ((n && n.parent) || ''));
      return same.findIndex((x) => x.id === id);
    };

    const ns = d.nodes.slice(0, 12).map((n) => [
      n.id,
      CLIP(n.label, 30),
      n.parent && byId[n.parent] ? n.parent : '',
      CLIP(n.note, 70),
      depthOf(n.id),
      Math.max(0, sibOf(n.id)),
      n.parent && byId[n.parent] ? CLIP((byId[n.parent].label || ''), 18) : '',
    ]);

    const ss = d.steps.slice(0, 10).map((s2) => [
      CLIP(s2.label, 36),
      CLIP(s2.detail, 140),
      (s2.nodes || []).filter((x) => byId[x]).slice(0, 3),
    ]);

    scenes[l.id] = {
      i: l.id,
      n: CLIP(l.title, 36),
      st: si + 1,
      k: kind,
      ns,
      s: ss,
      kls: ((l.cls && l.cls.klass) || []).slice(0, 6).map((k) => [CLIP(k.n, 26), CLIP(k.r, 44)]),
      m: methodsOf((l.code && l.code.body) || ''),
    };
    kind === 'tree' ? treeN++ : stateN++;
    stepN += ss.length;
  });
});

const out = '/* 自动生成，勿手改：node scripts/car-framework/gen-nest.cjs */\n' +
  'window.NEST_SCENES = ' + JSON.stringify(scenes) + ';\n';
fs.writeFileSync(path.join(ROOT, 'lab/nest-scenes.js'), out, 'utf8');
console.log('容器树', treeN, '状态机', stateN, '步数', stepN, '产物', Math.round(out.length / 1024) + 'KB');
console.log('课：', Object.keys(scenes).join(' '));
