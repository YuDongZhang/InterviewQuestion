// 把 scripts/java/course.md 编译成 src/data/knowledge.json 的 java 分类
//
// 为什么要有这个文件：knowledge.json 已经 1MB+，在里面直接翻找 / 编辑一两节
// 既容易碰坏别的数据，也容易在保存时引入 U+FFFD（历史上发生过 202 个）。
// 所以 Java 课程以 markdown 为「内容真源」，这里只做一件事：**只替换 java 数组这一块**，
// 其他分类的字节保持原样，行尾也保持 LF。
//
// 用法：npm run java:build
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..', '..')
const SRC = path.join(__dirname, 'course.md')
const DATA = path.join(ROOT, 'src', 'data', 'knowledge.json')

const LEVELS = new Set(['路线', '入门', '进阶', '深入', '实战', '高阶'])
const errors = []

function parseCourse() {
  const text = fs.readFileSync(SRC, 'utf8')
  const chunks = text.split(/^@@J /m).slice(1) // 丢掉文件头注释
  const items = []
  const seen = new Set()

  chunks.forEach((chunk, ci) => {
    const lines = chunk.split('\n')
    const meta = lines.shift().split('|').map((s) => s.trim())
    const [seq, chapter, level, prereq] = meta
    const where = `第 ${ci + 1} 节(${seq || '无 seq'})`

    const fields = {}
    let cur = null
    let buf = []
    const flush = () => {
      if (cur) fields[cur] = buf.join('\n').replace(/^\n+/, '').replace(/\n+$/, '')
      buf = []
    }
    lines.forEach((line) => {
      const m = /^([QADL]):\s*$/.exec(line)
      if (m) {
        flush()
        cur = m[1]
      } else {
        buf.push(line)
      }
    })
    flush()

    if (!seq || !/^\d+-\d+$/.test(seq)) errors.push(`${where}: seq 格式不对`)
    if (seen.has(seq)) errors.push(`${where}: seq 重复`)
    seen.add(seq)
    if (!chapter) errors.push(`${where}: 缺 chapter`)
    if (!LEVELS.has(level)) errors.push(`${where}: level「${level}」没有对应样式`)
    for (const k of ['Q', 'A', 'D']) {
      if (!fields[k] || !fields[k].trim()) errors.push(`${where}: ${k} 为空`)
    }
    if (!fields.Q || fields.Q.indexOf('\n') >= 0) errors.push(`${where}: 标题必须是单行`)
    if ((fields.Q || '') === '新题目') errors.push(`${where}: 还是占位标题`)

    const all = [fields.Q, fields.A, fields.D, fields.L].filter(Boolean).join('\n')
    if (/\uFFFD/.test(all)) errors.push(`${where}: 含 U+FFFD 乱码`)
    if (/\\\*\\\*/.test(all)) errors.push(`${where}: 含转义星号 \\*\\*，详解里会露出字面星号`)
    if (/<\/?details|<\/?summary/i.test(all)) errors.push(`${where}: 含原生 HTML 折叠块，当前 MarkdownView 不渲染`)
    const fences = (all.match(/^\s*```/gm) || []).length
    if (fences % 2 !== 0) errors.push(`${where}: 代码围栏不成对（${fences} 个）`)

    const item = {
      question: fields.Q,
      answer: fields.A,
      detail: fields.D,
      chapter,
      level,
      seq
    }
    if (prereq) item.prereq = prereq
    if (fields.L && fields.L.trim()) item.lab = fields.L
    items.push(item)
  })

  return items
}

function main() {
  const items = parseCourse()
  const original = fs.readFileSync(DATA, 'utf8')
  // git 在 Windows 上可能把工作区文件转成 CRLF；统一按 LF 处理，写回时恢复原风格
  const eol = original.indexOf('\r\n') >= 0 ? '\r\n' : '\n'
  const raw = original.replace(/\r\n/g, '\n')
  const marker = '  "java": ['
  const at = raw.indexOf(marker)
  const tail = '\n  ]\n}\n'
  if (at < 0) throw new Error('knowledge.json 里找不到 "  \\"java\\": ["')
  if (!raw.endsWith(tail)) throw new Error('knowledge.json 结尾结构变了，java 必须是最后一个分类')

  const before = raw.slice(0, at)
  const arrText = JSON.stringify(items, null, 2)
    .split('\n')
    .map((line, i) => (i === 0 ? line : '  ' + line))
    .join('\n')
  const next = before + '  "java": ' + arrText + '\n}\n'

  // 写盘前自检：JSON 合法、键集合不变、除 java 外其他分类逐字一致
  const oldData = JSON.parse(raw)
  const newData = JSON.parse(next)
  const oldKeys = Object.keys(oldData)
  const newKeys = Object.keys(newData)
  if (oldKeys.join(',') !== newKeys.join(',')) throw new Error('分类顺序或数量被改动')
  for (const k of oldKeys) {
    if (k !== 'java' && JSON.stringify(oldData[k]) !== JSON.stringify(newData[k])) {
      throw new Error(`分类 ${k} 的内容被意外改动`)
    }
  }
  if (errors.length) {
    console.error('内容源校验未通过：')
    errors.forEach((e) => console.error(' ✗', e))
    process.exit(1)
  }

  fs.writeFileSync(DATA, eol === '\r\n' ? next.replace(/\n/g, '\r\n') : next, 'utf8')

  const chars = items.reduce((n, it) => n + it.answer.length + it.detail.length + (it.lab || '').length, 0)
  const labs = items.filter((it) => it.lab).length
  const tables = items.filter((it) => /^\|.*\|/m.test(it.detail)).length
  const codes = items.filter((it) => it.detail.indexOf('```') >= 0).length
  const mermaids = items.filter((it) => it.detail.indexOf('```mermaid') >= 0).length
  console.log(`Java 课程已写入 knowledge.json：${items.length} 节 / ${chars} 字符`)
  console.log(`  ${new Set(items.map((i) => i.chapter)).size} 章 | ${labs} 节含动手验证 | ${tables} 节含表格 | ${codes} 节含代码 | ${mermaids} 节含流程图`)
  console.log(`  文件 ${(fs.statSync(DATA).size / 1024).toFixed(0)} KB；其他分类逐字未变`)
}

main()
