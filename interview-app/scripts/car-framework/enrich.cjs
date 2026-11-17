/**
 * 课程增强（写回真源 stage*.json）：
 *   1) source   源码坐标：AOSP 版本口径 + 从代码/讲解里真实出现的源码路径 + 类名
 *   2) practice 跟做任务：从本课代码里挑可执行命令（adb / rg / dumpsys / fastboot）+ 预期看到的关键词
 *   3) deep 导语去重：同阶段里反复出现的总纲段只保留一次
 * 用法：node scripts/car-framework/enrich.cjs [--check]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA_DIR = path.join(ROOT, 'public/car-framework/data');
const CHECK = process.argv.includes('--check');
const STAGE_FILES = Array.from({ length: 30 }, (_, i) => `stage${i + 1}.json`);

const CLASSMAP = fs.existsSync(path.join(DATA_DIR, 'classmap.json'))
  ? JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'classmap.json'), 'utf8')) : {};

const PATH_RE = /\b(?:frameworks|packages|system|hardware|vendor|external|kernel|device|libcore|bionic|art|cts|bootable)\/[A-Za-z0-9_\-./]+/g;
const CMD_RE = /^\s*(adb(?:\s+shell)?|rg|fastboot|dumpsys|getprop|logcat|setprop|am|pm|cat\s+\/proc|grep\s+-R)\b/;

function filesOf(l) {
  const text = ((l.code && l.code.body) || '') + '\n' + (l.deep || []).map((d) => d.p).join('\n') + '\n' + (l.steps || []).map((s) => s.d).join('\n');
  const hits = text.match(PATH_RE) || [];
  const seen = [];
  hits.forEach((h) => {
    const v = h.replace(/[.,;:，。]$/, '');
    if (v.split('/').length < 2) return;
    if (!seen.includes(v)) seen.push(v);
  });
  return seen.slice(0, 5);
}

function practiceOf(l) {
  const body = (l.code && l.code.body) || '';
  const lines = body.split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'));
  const cmds = [];
  lines.forEach((ln) => {
    if (CMD_RE.test(ln) && !cmds.includes(ln)) cmds.push(ln.replace(/`/g, ''));
  });
  const picks = cmds.slice(0, 3);
  const expect = (l.terms || []).slice(0, 2).map((t) => t.k);
  if (!picks.length) return null;
  return { cmds: picks, expect, goal: l.goal ? String(l.goal).slice(0, 90) : '' };
}

// 深文分段：按空行拆，找同阶段高频出现的总纲段
function dedupeDeep(lessons) {
  const freq = new Map();
  const parasOf = (l) => (l.deep || []).flatMap((d) => String(d.p || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean));
  lessons.forEach((l) => {
    const set = new Set(parasOf(l));
    set.forEach((p) => {
      if (p.length < 40 || p.length > 420) return;
      freq.set(p, (freq.get(p) || 0) + 1);
    });
  });
  const boiler = new Set([...freq.entries()].filter(([, n]) => n >= 4).map(([p]) => p));
  let removed = 0, lessonsTouched = 0;
  lessons.forEach((l) => {
    if (!Array.isArray(l.deep) || !l.deep.length) return;
    let hit = false;
    l.deep.forEach((d) => {
      const parts = String(d.p || '').split(/\n{2,}/);
      const keep = parts.filter((p) => !boiler.has(p.trim()));
      if (keep.length !== parts.length) { d.p = keep.join('\n\n').trim(); removed += parts.length - keep.length; hit = true; }
    });
    if (hit) lessonsTouched++;
  });
  return { removed, lessonsTouched, boiler: boiler.size };
}

let totalSource = 0, totalPractice = 0, totalDedupe = 0;
for (const name of STAGE_FILES) {
  const file = path.join(DATA_DIR, name);
  if (!fs.existsSync(file)) continue;
  const stage = JSON.parse(fs.readFileSync(file, 'utf8'));
  const lessons = stage.lessons || [];

  for (const l of lessons) {
    const files = filesOf(l);
    const keys = ((CLASSMAP[l.id] || {}).klass || []).slice(0, 4).map((k) => k.n);
    l.source = {
      ver: 'AOSP 13+（车机 ROM 以 vendor 树为准，方法名可能随版本漂移）',
      files,
      keys,
      hint: files.length ? '按路径去源码树里打开，再搜右边的类名定位。' : '本课偏实操：用下面的命令在真机上验证，不必硬找源码文件。',
    };
    totalSource++;

    const pr = practiceOf(l);
    if (pr) { l.practice = pr; totalPractice++; } else delete l.practice;
  }

  const dd = dedupeDeep(lessons);
  totalDedupe += dd.removed;
  if (!CHECK) fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
  console.log(`${name}: source=${lessons.length} practice=${lessons.filter((l) => l.practice).length} 去重段=${dd.removed}（涉及 ${dd.lessonsTouched} 课，重复段 ${dd.boiler}）`);
}
console.log('合计：源码坐标', totalSource, '跟做任务', totalPractice, '删除重复段', totalDedupe, CHECK ? '（仅检查，未写盘）' : '（已写回真源）');
