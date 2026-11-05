// 数据守门人：跑在 build 之前，拦住「能正常解析但内容是坏的」这类问题
//
// 背景：题库里曾积累 202 个 U+FFFD（保存接口逐 chunk 解码把汉字劈开）。
// 这类损坏 JSON 完全合法、页面也能打开，只是正文里出现黑块，
// 一路混过了好几轮提交。所以这里把「编码」当成硬性断言。
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/config/categories.json'), 'utf8'))

const FIELDS = ['question', 'answer', 'detail']
const errors = []
const warnings = []

for (const setId of Object.keys(CONFIG)) {
  const set = CONFIG[setId]
  const file = path.join(ROOT, 'src/data', `${setId}.json`)

  if (!fs.existsSync(file)) {
    errors.push(`缺少数据文件 ${path.relative(ROOT, file)}`)
    continue
  }

  let data
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (err) {
    errors.push(`${setId}.json 不是合法 JSON：${err.message}`)
    continue
  }

  const declared = set.categories.filter((c) => c.kind !== 'component').map((c) => c.id)
  const actual = Object.keys(data).filter((k) => Array.isArray(data[k]))
  for (const id of actual) {
    if (!declared.includes(id)) errors.push(`${setId}: 分类 ${id} 在数据里但没有在 categories.json 声明`)
  }
  for (const id of declared) {
    if (!actual.includes(id)) errors.push(`${setId}: 分类 ${id} 声明了但没有数据（会渲染成空列表）`)
  }

  let items = 0
  let holes = 0
  const holeSpots = []
  for (const cat of actual) {
    const seen = new Map()
    data[cat].forEach((item, i) => {
      items++
      const where = `${setId}/${cat}[${i}]`
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`${where} 不是对象`)
        return
      }
      for (const f of FIELDS) {
        const v = item[f]
        if (v === undefined) continue
        if (typeof v !== 'string') {
          errors.push(`${where}.${f} 不是字符串`)
          continue
        }
        const n = (v.match(/\uFFFD/g) || []).length
        if (n) {
          holes += n
          if (holeSpots.length < 10) holeSpots.push(`${where}.${f} ×${n}`)
        }
      }
      if (!item.question || !item.question.trim()) errors.push(`${where} 没有题干`)

      const title = (item.question || '').trim()
      if (title) {
        if (seen.has(title)) warnings.push(`${setId}/${cat}: 第 ${seen.get(title) + 1} 与第 ${i + 1} 题同名「${title.slice(0, 24)}」`)
        else seen.set(title, i)
      }
      if (title === '新题目') warnings.push(`${where} 还是「新题目」占位（${cat}）`)
    })
  }

  if (holes) {
    errors.push(`${setId}.json 有 ${holes} 个 U+FFFD（${holeSpots.join('、')}${holeSpots.length >= 10 ? ' …' : ''}）`)
  }
  console.log(`${setId.padEnd(10)} ${String(items).padStart(4)} 条 / ${actual.length} 类 / ${(fs.statSync(file).size / 1024).toFixed(0)} KB`)
}

for (const w of warnings) console.log('提示:', w)
if (errors.length) {
  console.error('\n数据校验未通过：')
  for (const e of errors) console.error(' ✗', e)
  process.exit(1)
}
console.log(`\n数据校验通过${warnings.length ? `（${warnings.length} 条提示）` : ''}。`)
