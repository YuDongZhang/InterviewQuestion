/* 全量体检「进程 · 类」速查块
 *   node scripts/car-framework/scan-classes.cjs              # 汇总
 *   node scripts/car-framework/scan-classes.cjs --list       # 逐课明细（可疑课优先）
 *   node scripts/car-framework/scan-classes.cjs --stage 6    # 只看某阶段
 * 判定依据：正文里这个名字真实出现过几次（boundary 匹配，允许词尾 s）。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..', 'public', 'car-framework');
const course = JSON.parse(fs.readFileSync(path.join(ROOT, 'course.json'), 'utf8'));
const classmap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'classmap.json'), 'utf8'));

const args = process.argv.slice(2);
const LIST = args.includes('--list');
const STAGE_ONLY = args.includes('--stage') ? args[args.indexOf('--stage') + 1] : null;

function texts(l) {
  const out = [l.title || ''];
  (l.terms || []).forEach((t) => out.push(t.k, t.v || ''));
  (l.points || []).forEach((p) => out.push(p));
  (l.steps || []).forEach((s) => out.push(s.t || '', s.d || ''));
  (l.flow || []).forEach((f) => out.push(f.t || '', f.d || ''));
  if (typeof l.code === 'string') out.push(l.code);
  else if (Array.isArray(l.code)) l.code.forEach((c) => out.push(c.code || c.lang || ''));
  else if (l.code) out.push(l.code.title || '', l.code.body || '');
  if (l.deep) {
    JSON.stringify(l.deep, (k, v) => { if (typeof v === 'string') out.push(v); return v; });
  }
  return out.join('\n');
}

function countOf(hay, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^A-Za-z0-9_.])${esc}s?([^A-Za-z0-9_]|$)`, 'g');
  let n = 0;
  while (re.exec(hay)) { n += 1; if (re.lastIndex > hay.length) break; }
  return n;
}

const rows = [];
course.stages.forEach((st) => {
  if (STAGE_ONLY && String(st.no) !== String(STAGE_ONLY)) return;
  st.lessons.forEach((l) => {
    const cls = classmap[l.id];
    if (!cls) { rows.push({ id: l.id, no: st.no, title: l.title, miss: true }); return; }
    const hay = texts(l);
    const hits = cls.klass.map((k) => countOf(hay, k.n));
    const real = hits.filter((h) => h > 0).length;
    rows.push({
      id: l.id, no: st.no, title: l.title,
      procs: cls.procs.length,
      klass: cls.klass.map((k, i) => `${k.n}(${hits[i]})`).join(' '),
      real, total: cls.klass.length,
    });
  });
});

const missing = rows.filter((r) => r.miss);
const ok = rows.filter((r) => !r.miss);
const dist = (fn) => {
  const d = {};
  ok.forEach((r) => { const k = fn(r); d[k] = (d[k] || 0) + 1; });
  return Object.keys(d).sort().map((k) => `${k}:${d[k]}`).join('  ');
};

console.log(`课程总数：${rows.length}　有速查块：${ok.length}　缺块：${missing.length}`);
console.log(`类命中（正文真实出现的个数）：${dist((r) => `${r.real}/${r.total}`)}`);
console.log(`进程数分布：${dist((r) => r.procs)}`);
const weak = ok.filter((r) => r.real === 0);
console.log(`\n零命中（全靠标题域/阶段兜底）：${weak.length} 课`);
weak.slice(0, 60).forEach((r) => console.log(`  s${r.no} ${r.id}  ${r.title}\n      → ${r.klass}`));
if (weak.length > 60) console.log(`  …还有 ${weak.length - 60} 课`);
const thin = ok.filter((r) => r.real === 1);
console.log(`\n只有 1 个类真命中（另 2 个是兜底）：${thin.length} 课`);
thin.slice(0, 40).forEach((r) => console.log(`  s${r.no} ${r.id}  ${r.title}\n      → ${r.klass}`));
if (thin.length > 40) console.log(`  …还有 ${thin.length - 40} 课`);

if (LIST) {
  console.log('\n---- 逐课明细 ----');
  ok.forEach((r) => console.log(`s${r.no}\t${r.id}\t${r.title}\t[${r.procs}进程]\t${r.klass}`));
}
if (missing.length) {
  console.log('\n缺块课程：');
  missing.forEach((r) => console.log(`  ${r.id} ${r.title}`));
}
