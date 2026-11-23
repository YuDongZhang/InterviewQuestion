// Web3 教程守门人：把 data/part*.js、demos*.js、flow-kit.js、lessons-*.js 按 index.html 的顺序加载，
// 检查「能解析但内容坏了」的问题：引用缺失、答案越界、表格错列、编码损坏、动画帧号越界等。
// 用法：node scripts/web3/verify.cjs [--verbose]
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const ROOT = path.join(__dirname, '..', '..')
const DIR = path.join(ROOT, 'public', 'web3')
const verbose = process.argv.includes('--verbose')

// 与 index.html 中的 <script> 顺序保持一致
const FILES = [
  'data/part1.js', 'data/part2.js', 'data/part3.js', 'data/part4.js',
  'demos.js', 'demos-kit.js', 'demos-a.js', 'demos-b.js', 'demos-c.js',
  'flow-kit.js',
  'lessons-1.js', 'lessons-2.js', 'lessons-3.js', 'lessons-4.js',
  'lessons-5.js', 'lessons-6.js', 'lessons-7.js'
]

const errors = []
const warns = []
const E = (m) => errors.push(m)
const W = (m) => warns.push(m)

// demos.js 顶层会挂全局事件、读 matchMedia：给最小 DOM 桩，只为把数据注册跑完
const noop = () => {}
const stubEl = () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop, appendChild: noop, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] })
const sandbox = {
  window: { matchMedia: () => ({ matches: false }), addEventListener: noop },
  document: { addEventListener: noop, createElement: stubEl, querySelector: () => null, querySelectorAll: () => [], documentElement: stubEl(), body: stubEl() },
  console: { log() {}, warn() {}, error() {} }
}
sandbox.self = sandbox.window
sandbox.window.document = sandbox.document
vm.createContext(sandbox)
for (const f of FILES) {
  const p = path.join(DIR, f)
  if (!fs.existsSync(p)) { E(`缺少文件 ${f}`); continue }
  const src = fs.readFileSync(p, 'utf8')
  try { vm.runInContext(src, sandbox, { filename: f }) } catch (err) { E(`${f} 执行失败：${err.message}`) }
}
const W3 = sandbox.window
const PARTS = W3.WEB3_PARTS || []
const LESSONS = W3.WEB3_LESSONS || {}
const DEMOS = W3.WEB3_DEMOS || {}
if (!PARTS.length) E('WEB3_PARTS 为空')

/* ---------- 1. 编码与杂字符 ---------- */
let fffd = 0, cyr = 0
for (const f of FILES.concat(['app.js', 'index.html', 'style.css'])) {
  const p = path.join(DIR, f)
  if (!fs.existsSync(p)) continue
  const src = fs.readFileSync(p, 'utf8')
  const n = (src.match(/\uFFFD/g) || []).length
  if (n) { E(`${f} 含 ${n} 个 U+FFFD 损坏字符`); fffd += n }
  const c = src.match(/[\u0400-\u04FF]+/g)
  if (c) { W(`${f} 含西里尔字母（疑似误入）：${[...new Set(c)].slice(0, 5).join(', ')}`); cyr += c.length }
}

/* ---------- 2. 章节结构与字段 ---------- */
const secIds = []
const seen = new Set()
let quizN = 0, codeN = 0, tableN = 0, refN = 0, glossN = 0
for (const st of PARTS) {
  if (!st.id || !st.title) E(`阶段缺少 id/title：${JSON.stringify(st).slice(0, 60)}`)
  if (!Array.isArray(st.sections) || !st.sections.length) E(`阶段 ${st.id} 没有小节`)
  for (const s of st.sections || []) {
    if (!s.id) { E(`阶段 ${st.id} 有无 id 的小节`); continue }
    if (seen.has(s.id)) E(`小节 id 重复：${s.id}`)
    seen.add(s.id); secIds.push(s.id)
    if (!s.title) E(`${s.id} 缺 title`)
    if (!s.summary) W(`${s.id} 缺 summary`)
    const hasList = Array.isArray(s.checklist) && s.checklist.length
    if (!Array.isArray(s.points) || (!s.points.length && !hasList)) E(`${s.id} 既没有 points 也没有 checklist`)
    ;(s.points || []).forEach((p, i) => { if (typeof p !== 'string' || !p.trim()) E(`${s.id} points[${i}] 为空`) })
    if (typeof s.minutes !== 'number' || s.minutes <= 0) W(`${s.id} minutes 异常：${s.minutes}`)
    if (s.quiz) {
      quizN++
      const q = s.quiz
      if (!q.q) E(`${s.id} quiz 缺题干`)
      if (!Array.isArray(q.options) || q.options.length < 2) E(`${s.id} quiz 选项少于 2`)
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) E(`${s.id} quiz answer 越界：${q.answer}`)
      if (!q.why) W(`${s.id} quiz 缺解析`)
      if (new Set(q.options || []).size !== (q.options || []).length) E(`${s.id} quiz 选项重复`)
    }
    if (s.code) {
      codeN++
      if (!s.code.body || !s.code.body.trim()) E(`${s.id} code.body 为空`)
      if (!s.code.lang) W(`${s.id} code 缺 lang`)
    }
    if (s.table) {
      tableN++
      const h = s.table.head || [], rows = s.table.rows || []
      if (!h.length || !rows.length) E(`${s.id} table 空表`)
      rows.forEach((r, i) => { if (r.length !== h.length) E(`${s.id} table 第 ${i + 1} 行 ${r.length} 列，表头 ${h.length} 列`) })
    }
    if (s.glossary) { glossN++; s.glossary.forEach((g, i) => { if (!Array.isArray(g) || g.length !== 2) E(`${s.id} glossary[${i}] 不是 [术语, 释义]`) }) }
    if (s.checklist) s.checklist.forEach((c, i) => { if (typeof c !== 'string' || !c.trim()) E(`${s.id} checklist[${i}] 为空`) })
    if (s.refs) s.refs.forEach((r, i) => {
      refN++
      if (!r.label || !r.url) E(`${s.id} refs[${i}] 缺 label/url`)
      else if (!/^https?:\/\//.test(r.url)) E(`${s.id} refs[${i}] url 非法：${r.url}`)
    })
  }
}

/* ---------- 3. 精讲层与章节的对应 ---------- */
const lessonIds = Object.keys(LESSONS)
for (const id of secIds) if (!LESSONS[id]) W(`${id} 没有精讲层（只有正文）`)
for (const id of lessonIds) if (!seen.has(id)) E(`精讲层 ${id} 没有对应小节（孤儿）`)
for (const id of lessonIds) {
  const l = LESSONS[id]
  for (const k of ['analogy', 'model', 'goal']) if (!l[k] || !String(l[k]).trim()) E(`${id} 精讲缺 ${k}`)
  if (!Array.isArray(l.walk) || !l.walk.length) E(`${id} 精讲 walk 为空`)
  ;(l.walk || []).forEach((w, i) => { if (!w.t || !w.d) E(`${id} walk[${i}] 缺 t/d`) })
  if (!Array.isArray(l.pitfalls) || !l.pitfalls.length) W(`${id} 精讲 pitfalls 为空`)
  ;(l.pitfalls || []).forEach((p, i) => { if (!p.wrong || !p.why || !p.right) E(`${id} pitfalls[${i}] 缺 wrong/why/right`) })
  if (!Array.isArray(l.check) || !l.check.length) E(`${id} 精讲 check 为空`)
  ;(l.check || []).forEach((c, i) => {
    quizN++
    if (!c.q) E(`${id} check[${i}] 缺题干`)
    if (!Array.isArray(c.options) || c.options.length < 2) E(`${id} check[${i}] 选项少于 2`)
    if (!Number.isInteger(c.answer) || c.answer < 0 || c.answer >= (c.options || []).length) E(`${id} check[${i}] answer 越界：${c.answer}`)
    if (new Set(c.options || []).size !== (c.options || []).length) E(`${id} check[${i}] 选项重复`)
    if (!c.why) W(`${id} check[${i}] 缺解析`)
  })
  if (!l.tryIt || !l.tryIt.task) E(`${id} 精讲缺 tryIt.task`)
}

/* ---------- 4. 动画 ---------- */
let demoN = 0, flowN = 0, frameN = 0
for (const id of Object.keys(DEMOS)) {
  if (!seen.has(id)) E(`动画挂在不存在的小节上：${id}`)
  const arr = DEMOS[id]
  if (!Array.isArray(arr) || !arr.length) { E(`${id} 动画列表为空`); continue }
  arr.forEach((d, di) => {
    demoN++
    const tag = `${id}#${di + 1}`
    if (String(d.id || '').startsWith('flow-')) flowN++
    if (!d.title) W(`${tag} 动画缺 title`)
    if (!d.svg || !/<svg/.test(d.svg)) { E(`${tag} 没有 svg`); return }
    if (!/viewBox=/.test(d.svg)) E(`${tag} svg 缺 viewBox`)
    const steps = (d.steps || []).length
    if (!steps) { E(`${tag} 没有步骤说明`); return }
    const ats = [...d.svg.matchAll(/data-at="(-?\d+)"/g)].map(m => +m[1])
    const untils = [...d.svg.matchAll(/data-until="(-?\d+)"/g)].map(m => +m[1])
    frameN += ats.length
    ats.forEach(a => { if (a < 0 || a >= steps) E(`${tag} data-at=${a} 越界（共 ${steps} 步）`) })
    untils.forEach(u => { if (u < 0 || u >= steps) E(`${tag} data-until=${u} 越界（共 ${steps} 步）`) })
    // 每一步都要有可见内容
    for (let k = 0; k < steps; k++) if (!ats.includes(k)) W(`${tag} 第 ${k + 1} 步没有任何 data-at 元素`)
    // 未闭合标签的粗检
    const open = (d.svg.match(/<(g|text|tspan)\b/g) || []).length
    const close = (d.svg.match(/<\/(g|text|tspan)>/g) || []).length
    if (open !== close) E(`${tag} svg 标签不配对：开 ${open} 闭 ${close}`)
  })
}
for (const id of secIds) if (!DEMOS[id]) W(`${id} 没有动画`)

/* ---------- 汇总 ---------- */
console.log(`阶段 ${PARTS.length} · 小节 ${secIds.length} · 精讲 ${lessonIds.length} · 动画 ${demoN}（精讲流程 ${flowN}）· 动画帧引用 ${frameN}`)
console.log(`自测题 ${quizN} · 代码块 ${codeN} · 表格 ${tableN} · 术语 ${glossN} 组小节 · 外链 ${refN}`)
if (verbose) {
  console.log('各阶段小节数：' + PARTS.map(p => `${p.id}=${(p.sections || []).length}`).join(' '))
  console.log('缺精讲：' + (secIds.filter(i => !LESSONS[i]).join(', ') || '无'))
  console.log('缺动画：' + (secIds.filter(i => !DEMOS[i]).join(', ') || '无'))
}
if (warns.length) { console.log(`\n提示 ${warns.length} 条：`); warns.slice(0, verbose ? warns.length : 12).forEach(w => console.log('  · ' + w)); if (!verbose && warns.length > 12) console.log(`  …（另有 ${warns.length - 12} 条，加 --verbose 看全部）`) }
if (errors.length) { console.log(`\n错误 ${errors.length} 条：`); errors.forEach(e => console.log('  ✗ ' + e)); process.exit(1) }
console.log('\n结果：0 错误' + (fffd ? '' : '，编码干净'))
