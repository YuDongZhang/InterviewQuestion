// 扫全量课程，把「时序型图解」压成可播放动画的紧凑场景数据
// 用法：node scripts/car-framework/gen-flow.cjs [--stat]
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../interview-app/public/car-framework');
const course = JSON.parse(fs.readFileSync(path.join(ROOT, 'course.json'), 'utf8'));

const CLIP = (s, n) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

// 从代码片段里抠方法名
function methodsOf(body) {
  const out = [];
  const re = /([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*){0,2})\s*\(/g;
  let m, n = 0;
  while ((m = re.exec(body)) && n < 10) {
    const v = m[1];
    if (v.length < 4) continue;
    if (['if', 'for', 'while', 'switch', 'catch', 'return'].includes(v)) continue;
    if (!out.includes(v)) { out.push(v); n++; }
  }
  return out;
}

// actor 名里挑出对应进程（用 cls.procs 的名字去包含匹配 + 常见别名）
const ALIAS = [
  [/system_server|systemserver/i, 'system_server'],
  [/surfaceflinger|sf\b|SF/i, 'surfaceflinger'],
  [/zygote/i, 'zygote'],
  [/\binit\b|1 号进程/i, 'init'],
  [/launcher/i, 'launcher'],
  [/servicemanager/i, 'servicemanager'],
  [/logd/i, 'logd'],
  [/app 进程|app进程|应用进程|App 进程|应用/i, 'app'],
];
function procOf(actorName, procs) {
  const low = String(actorName || '');
  for (const p of procs) {
    const key = ((p.k || p.n || '') + '').replace(/（.*?）/g, '').trim().toLowerCase();
    if (key.length >= 3 && low.toLowerCase().includes(key)) return p.n;
  }
  for (const [re, hint] of ALIAS) {
    if (re.test(low)) {
      const hit = procs.find((p) => ((p.k || p.n || '') + '').toLowerCase().includes(hint.split('_')[0]));
      if (hit) return hit.n;
      return hint;
    }
  }
  return '';
}

const scenes = {};
const stat = { total: 0, used: 0, steps: 0, skipTree: 0, skipStage6: 0, actorsMax: 0, tagged: 0 };
const byStage = {};

course.stages.forEach((st, si) => {
  st.lessons.forEach((l) => {
    stat.total++;
    const d = l.diagram;
    if (!d || d.kind !== 'seq' || !d.actors || !d.steps) { stat.skipTree++; return; }
    if (/^s6-\d+$/.test(l.id)) { stat.skipStage6++; return; } // 阶段 6 用窗口 bounds 动画

    const procs = (l.cls && l.cls.procs) || [];
    const actors = d.actors.map((a) => {
      const name = typeof a === 'string' ? a : (a.n || a.name || '');
      return [CLIP(name, 16), procOf(name, procs)];
    });
    const steps = d.steps.map((s2) => {
      const lab = CLIP(s2.label, 40);
      const det = CLIP(s2.detail, 150);
      // 这步是不是跨进程：优先采用数据里显式标注，否则按正文措辞判断
      const cross = s2.cross === true ? 1 : (s2.cross === false ? 0 :
        (/binder|跨进程|ipc|ioctl|socket|hwbinder|aidl/i.test((s2.detail || '') + ' ' + lab) ? 1 : 0));
      return [lab, det, Number(s2.from) || 0, Number(s2.to) || 0, cross];
    });
    const kls = ((l.cls && l.cls.klass) || []).slice(0, 6).map((k) => [CLIP(k.n, 26), CLIP(k.r, 44)]);
    const code = methodsOf((l.code && l.code.body) || '');

    scenes[l.id] = {
      i: l.id,
      n: CLIP(l.title, 38),
      st: si + 1,
      a: actors,
      s: steps,
      k: kls,
      m: code,
    };
    stat.used++;
    stat.steps += steps.length;
    stat.actorsMax = Math.max(stat.actorsMax, actors.length);
    stat.tagged = (stat.tagged || 0) + actors.filter((a) => a[1]).length;
    byStage[si + 1] = (byStage[si + 1] || 0) + 1;
  });
});

const out = '/* 自动生成，勿手改：node scripts/car-framework/gen-flow.cjs */\n' +
  'window.FLOW_SCENES = ' + JSON.stringify(scenes) + ';\n';
fs.writeFileSync(path.join(ROOT, 'lab/flow-scenes.js'), out, 'utf8');

console.log('课总数', stat.total, '接入动画', stat.used, '步数合计', stat.steps);
console.log('跳过：容器树/状态机', stat.skipTree, '阶段6(另有窗口动画)', stat.skipStage6);
console.log('带进程标记的参与方', stat.tagged, '单课最多 actor', stat.actorsMax, '分阶段', JSON.stringify(byStage));
console.log('产物', Math.round(out.length / 1024) + 'KB');
