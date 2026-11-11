#!/usr/bin/env node
/**
 * 课程内容密度审计
 * 目的：把「编得不好」这种主观判断变成可复现的数字与清单。
 *
 * 用法：
 *   node scripts/car-framework/audit.cjs          只报告，不阻断
 *   node scripts/car-framework/audit.cjs --strict 有不合规项时退出码 1
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '../../public/car-framework/course.json')
const course = JSON.parse(fs.readFileSync(ROOT, 'utf8'))
const lessons = course.stages.flatMap((s) => s.lessons.map((l) => ({ ...l, stageId: s.id })))

const SRC_TITLE = /源码|流程|驱动|结构|绘制/
// 明显凑数的选项：一眼就能排除，等于送分
const LAZY_OPT = /关闭设备|重启线程池|以上都不对|以上都对|完全无关|不知道|随便填/
// code 区块应当含有可核对的东西：源码路径、shell 命令、结构体或 #include
const REAL_CODE = /(\/|adb |struct |#include|gl[A-Z]|ioctl|trace)/

const issues = []

// 1. 标题声称源码/流程，却没有代码区块
const fakeSrc = lessons.filter((l) => SRC_TITLE.test(l.title) && !l.code)
fakeSrc.forEach((l) => issues.push({ level: 'high', id: l.id, msg: '标题是源码/流程类，但没有 code 区块' }))

// 2. code 区块内容太空
lessons.filter((l) => l.code).forEach((l) => {
  const body = String(l.code.body || '')
  if (body.length < 120) issues.push({ level: 'mid', id: l.id, msg: 'code 区块过短（' + body.length + ' 字符）' })
  if (!REAL_CODE.test(body)) issues.push({ level: 'mid', id: l.id, msg: 'code 区块里没有可核对的路径/命令/结构体' })
  if (!l.code.note) issues.push({ level: 'low', id: l.id, msg: 'code 区块缺少 note（读法/坑点提示）' })
})

// 3. 自测送分
lessons.forEach((l) => {
  ;(l.quiz || []).forEach((q, i) => {
    const hit = (q.o || []).filter((o) => LAZY_OPT.test(o))
    if (hit.length) issues.push({ level: 'high', id: l.id, msg: '第 ' + (i + 1) + ' 题存在凑数选项：' + hit.join(' / ') })
    if ((q.o || []).length < 2) issues.push({ level: 'high', id: l.id, msg: '第 ' + (i + 1) + ' 题选项不足' })
    if (!q.w || q.w.length < 8) issues.push({ level: 'mid', id: l.id, msg: '第 ' + (i + 1) + ' 题缺解析' })
  })
})

// 4. 讲解厚度（概念课的最低要求）
lessons.forEach((l) => {
  const body = [l.analogy, l.goal, ...(l.points || []), ...(l.pitfalls || []), l.car].join('')
  if (body.length < 420) issues.push({ level: 'mid', id: l.id, msg: '讲解偏薄（' + body.length + ' 字符）' })
  if ((l.points || []).length < 4) issues.push({ level: 'low', id: l.id, msg: '核心要点少于 4 条' })
  if ((l.pitfalls || []).length < 2) issues.push({ level: 'low', id: l.id, msg: '常见误区少于 2 条' })
})

// 5. 讲课闭环（教学友好度）：一句话本质 / 场景 / 术语卡 / 三句话带走 / 分步讲解
const TEACH = ['hook', 'scene', 'terms', 'recap']
lessons.forEach((l) => {
  const miss = TEACH.filter((k) => !l[k] || (Array.isArray(l[k]) && !l[k].length))
  if (miss.length) issues.push({ level: 'mid', id: l.id, msg: '讲课闭环缺：' + miss.join('/') })
  if (l.hook && l.hook.length < 16) issues.push({ level: 'low', id: l.id, msg: 'hook 偏短（' + l.hook.length + ' 字）' })
  if (l.scene && l.scene.length < 60) issues.push({ level: 'low', id: l.id, msg: '场景代入偏短（' + l.scene.length + ' 字）' })
  if (l.recap && l.recap.length !== 3) issues.push({ level: 'mid', id: l.id, msg: 'recap 不是 3 句' })
  const thin = (l.steps || []).filter((s) => !s.d || s.d.length < 12)
  if (thin.length === (l.steps || []).length && (l.steps || []).length) {
    issues.push({ level: 'mid', id: l.id, msg: '流程每步都没有讲解（仍是旧版只有标题）' })
  } else if (thin.length) {
    issues.push({ level: 'low', id: l.id, msg: '有 ' + thin.length + ' 步缺讲解' })
  }
})

const codeN = lessons.filter((l) => l.code).length
const quizN = lessons.reduce((a, l) => a + (l.quiz || []).length, 0)
const pct = Math.round((codeN / lessons.length) * 100)
const teachN = lessons.filter((l) => TEACH.every((k) => l[k] && (!Array.isArray(l[k]) || l[k].length))).length
const charN = Math.round(lessons.reduce((a, l) => a + JSON.stringify(l).length, 0) / lessons.length)
const stepN = lessons.reduce((a, l) => a + (l.steps || []).filter((s) => s.d).length, 0)
const stepAll = lessons.reduce((a, l) => a + (l.steps || []).length, 0)

console.log('课程内容密度审计')
console.log('----------------------------------------')
console.log('课程总数        ' + lessons.length)
console.log('带源码/命令区块  ' + codeN + ' / ' + lessons.length + '（' + pct + '%）')
console.log('讲课闭环完整    ' + teachN + ' / ' + lessons.length + '（hook+场景+术语+三句带走）')
console.log('分步讲解覆盖    ' + stepN + ' / ' + stepAll + ' 步有说明')
console.log('单课平均体量    ' + charN + ' 字符')
console.log('自测题总数      ' + quizN)
console.log('源码类缺 code   ' + fakeSrc.length)
console.log('不合规条目      ' + issues.length)
console.log('----------------------------------------')

const byLevel = { high: [], mid: [], low: [] }
issues.forEach((i) => byLevel[i.level].push(i))
for (const k of ['high', 'mid', 'low']) {
  if (!byLevel[k].length) continue
  console.log('\n[' + k.toUpperCase() + '] ' + byLevel[k].length + ' 条')
  byLevel[k].forEach((i) => console.log('  ' + i.id.padEnd(7) + i.msg))
}

// 合并课标题标记一致性
const noMark = lessons.filter((l) => l.from.length > 1 && !/合并/.test(l.title))
if (noMark.length) console.log('\n合并课标题未标注：' + noMark.map((l) => l.id).join(' '))

const strict = process.argv.includes('--strict')
if (strict && issues.filter((i) => i.level === 'high').length) {
  console.log('\n严格模式：存在 high 级问题，退出码 1')
  process.exit(1)
}
console.log('\n审计完成' + (strict ? '（严格模式）' : '（仅报告）'))
