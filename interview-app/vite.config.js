import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createRequire } from 'module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const { splitAll, readConfig, SRC_DIR } = require('./scripts/split-data.cjs')
const { spawn } = require('child_process')

// 必须先把 Buffer 收齐再一次性转字符串。
// 以前是每收到一个 chunk 就 chunk.toString() 再拼起来，汉字一旦跨在 chunk 边界上，
// 两半会各自变成 U+FFFD 替换字符——题库里累计的 150 多个乱码就是这样来的。
const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

const sendJson = (res, statusCode, payload) => {
  res.setHeader('Content-Type', 'application/json')
  res.statusCode = statusCode
  res.end(JSON.stringify(payload))
}

/**
 * 保存一个分类。
 * 前端只传被改的那一份（以前是整包 0.9MB / 2MB）；
 * 服务端把它合并回 src/data/<set>.json（内容流水线的真源），
 * 同时刷新 public/data/<set>/<cat>.json（浏览器按需取的那份）。
 */
const saveCategoryHandler = async (req, res) => {
  try {
    const raw = await readBody(req)
    const { set, category, items } = JSON.parse(raw)

    const config = readConfig()
    const setConfig = config[set]
    if (!setConfig) return sendJson(res, 400, { error: `未知集合：${set}` })

    const declared = setConfig.categories.find((c) => c.id === category)
    if (!declared) return sendJson(res, 400, { error: `分类 ${category} 未在配置里声明` })
    if (declared.kind === 'component') return sendJson(res, 400, { error: `分类 ${category} 是组件，没有数据文件` })
    if (!Array.isArray(items)) return sendJson(res, 400, { error: 'items 必须是数组' })

    // 路径由配置拼出，不接受外部传入的路径片段
    const srcFile = path.join(SRC_DIR, `${set}.json`)
    const shardFile = path.join(__dirname, 'public', 'data', setConfig.dir, `${declared.id}.json`)

    const originalText = fs.existsSync(srcFile) ? fs.readFileSync(srcFile, 'utf8') : ''
    // 保持源文件原有的行尾，否则 git 会把每次保存都当成整文件重写
    const eol = originalText.includes('\r\n') ? '\r\n' : '\n'

    const full = originalText ? JSON.parse(originalText) : {}
    full[declared.id] = items
    fs.writeFileSync(srcFile, JSON.stringify(full, null, 2).replace(/\n/g, eol), 'utf8')

    fs.mkdirSync(path.dirname(shardFile), { recursive: true })
    fs.writeFileSync(shardFile, JSON.stringify(items, null, 2), 'utf8')

    sendJson(res, 200, {
      success: true,
      saved: path.relative(__dirname, shardFile).replace(/\\/g, '/'),
      count: items.length,
    })
  } catch (error) {
    console.error('[api] save-category 失败:', error)
    sendJson(res, 500, { error: error.message })
  }
}

/**
 * 过渡期兼容：重启 dev server 之前还开着的旧页面仍在用整包接口。
 * 收下整包后按分类拆开落盘，避免那个标签页点保存时报「保存失败」。
 * 旧页面关掉之后这两条路由可以删。
 */
const LEGACY_ENDPOINTS = { '/api/save-questions': 'questions', '/api/save-knowledge': 'knowledge' }

const legacySaveHandler = async (req, res, setId) => {
  try {
    const raw = await readBody(req)
    const data = JSON.parse(raw)
    const config = readConfig()
    const setConfig = config[setId]

    const srcFile = path.join(SRC_DIR, `${setId}.json`)
    const originalText = fs.existsSync(srcFile) ? fs.readFileSync(srcFile, 'utf8') : ''
    const eol = originalText.includes('\r\n') ? '\r\n' : '\n'
    fs.writeFileSync(srcFile, JSON.stringify(data, null, 2).replace(/\n/g, eol), 'utf8')

    for (const cat of setConfig.categories) {
      if (cat.kind === 'component' || !Array.isArray(data[cat.id])) continue
      const shard = path.join(__dirname, 'public', 'data', setConfig.dir, `${cat.id}.json`)
      fs.mkdirSync(path.dirname(shard), { recursive: true })
      fs.writeFileSync(shard, JSON.stringify(data[cat.id], null, 2), 'utf8')
    }

    sendJson(res, 200, { success: true, legacy: true })
  } catch (error) {
    console.error('[api] 兼容保存失败:', error)
    sendJson(res, 500, { error: error.message })
  }
}

// ai-lab 教程页「看配套代码」只读接口：白名单目录 + 白名单后缀，防路径穿越
const LAB_CODE_ROOTS = ['local-lab', 'stage0-lab']
const LAB_CODE_EXT = new Set(['.py', '.md', '.json', '.jsonl', '.txt', '.yml', '.yaml', '.dockerignore', '.ps1'])

const labFileHandler = (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const rel = (url.searchParams.get('p') || '').replace(/\\/g, '/').replace(/^\/+/, '')
  const root = LAB_CODE_ROOTS.find((r) => rel === r || rel.startsWith(r + '/'))
  if (!root || rel.includes('..')) {
    sendJson(res, 400, { ok: false, error: '路径不在白名单' })
    return
  }
  const abs = path.join(__dirname, '..', rel)
  const ext = path.extname(abs) || (rel.endsWith('.dockerignore') ? '.dockerignore' : '')
  if (!LAB_CODE_EXT.has(ext)) {
    sendJson(res, 400, { ok: false, error: '后缀不允许' })
    return
  }
  try {
    const stat = fs.statSync(abs)
    if (!stat.isFile() || stat.size > 400 * 1024) {
      sendJson(res, 400, { ok: false, error: '文件不存在或过大' })
      return
    }
    const text = fs.readFileSync(abs, 'utf8')
    sendJson(res, 200, { ok: true, path: rel, ext, bytes: stat.size, text })
  } catch (error) {
    sendJson(res, 404, { ok: false, error: '读取失败：' + error.message })
  }
}

const LAB_RUN_MAX_MS = 180000
const LAB_RUN_MAX_BYTES = 600 * 1024
const LAB_RUN_LOCK = { busy: false }

const labRunHandler = async (req, res) => {
  let payload
  try {
    payload = JSON.parse(await readBody(req))
  } catch {
    sendJson(res, 400, { ok: false, error: '请求体不是 JSON' })
    return
  }
  const rel = String(payload.p || '').replace(/\\/g, '/').replace(/^\/+/, '')
  if (!rel.startsWith('local-lab/') || rel.includes('..') || !rel.endsWith('.py')) {
    sendJson(res, 400, { ok: false, error: '只允许运行 local-lab 下的 .py 教学脚本' })
    return
  }
  const abs = path.join(__dirname, '..', rel)
  if (!fs.existsSync(abs)) {
    sendJson(res, 404, { ok: false, error: '脚本不存在：' + rel })
    return
  }
  if (LAB_RUN_LOCK.busy) {
    sendJson(res, 429, { ok: false, error: '上一个脚本还在跑，等它结束再来' })
    return
  }
  const py = path.join(__dirname, '..', 'local-lab', '.venv', 'Scripts', 'python.exe')
  if (!fs.existsSync(py)) {
    sendJson(res, 500, { ok: false, error: '找不到 local-lab 的 venv python：' + py })
    return
  }

  const mode = payload.mode === 'real' ? 'real' : 'fast'
  const env = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', LAB_BACKEND: mode === 'real' ? 'hf' : 'ollama' }
  LAB_RUN_LOCK.busy = true
  const t0 = Date.now()
  const child = spawn(py, [abs], { cwd: path.join(__dirname, '..', 'local-lab'), env, windowsHide: true })

  let out = ''
  let err = ''
  let truncated = false
  let timedOut = false
  const append = (s, chunk) => {
    if (s.length >= LAB_RUN_MAX_BYTES) {
      truncated = true
      return s
    }
    const next = s + chunk
    if (next.length > LAB_RUN_MAX_BYTES) {
      truncated = true
      return next.slice(0, LAB_RUN_MAX_BYTES)
    }
    return next
  }

  child.stdout.on('data', (d) => { out = append(out, d.toString('utf8')) })
  child.stderr.on('data', (d) => { err = append(err, d.toString('utf8')) })
  const timer = setTimeout(() => { timedOut = true; child.kill() }, LAB_RUN_MAX_MS)
  child.on('close', (code, signal) => {
    clearTimeout(timer)
    LAB_RUN_LOCK.busy = false
    sendJson(res, 200, {
      ok: code === 0, code, signal, ms: Date.now() - t0, truncated, timedOut, mode, path: rel, stdout: out, stderr: err,
    })
  })
  child.on('error', (e) => {
    clearTimeout(timer)
    LAB_RUN_LOCK.busy = false
    sendJson(res, 500, { ok: false, error: e.message })
  })
}

const handleRequest = (req, res) => {
  if (req.url === '/api/save-category' && req.method === 'POST') {
    saveCategoryHandler(req, res)
    return true
  }
  if (req.url.startsWith('/api/lab-file') && req.method === 'GET') {
    labFileHandler(req, res)
    return true
  }
  if (req.url === '/api/lab-run' && req.method === 'POST') {
    labRunHandler(req, res)
    return true
  }
  const legacySet = LEGACY_ENDPOINTS[req.url]
  if (legacySet && req.method === 'POST') {
    legacySaveHandler(req, res, legacySet)
    return true
  }
  return false
}

// dev 下把 /ai-lab/ 目录请求直接落到静态教程总览页，避免被 SPA 回退成 React 题库壳
const aiLabFallback = (req, res) => {
  const pathname = req.url.replace(/\?.*/, '')
  if (pathname === '/ai-lab/' || pathname === '/ai-lab') {
    const html = fs.readFileSync(path.join(__dirname, 'public', 'ai-lab', 'index.html'), 'utf8')
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(html)
    return true
  }
  return false
}

// 启动时把 src/data 同步成 public/data，并在流水线改动 src/data 时自动重拆
const dataSyncPlugin = () => {
  let timer = null
  const resplit = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      try {
        const { rows, problems } = splitAll({ write: true })
        const total = rows.reduce((sum, r) => sum + r.count, 0)
        console.log(`[data] 已同步 ${rows.length} 个分类 / ${total} 条`)
        problems.forEach((p) => console.warn('[data] ' + p))
      } catch (err) {
        console.error('[data] 拆分失败：', err.message)
      }
    }, 300)
  }

  return {
    name: 'data-sync',
    // 分片是构建产物，必须在拷贝 public 目录之前就位
    enforce: 'pre',
    buildStart() {
      const { rows, problems } = splitAll({ write: true })
      const total = rows.reduce((sum, r) => sum + r.count, 0)
      this.info(`同步 ${rows.length} 个分类 / ${total} 条数据到 public/data`)
      problems.forEach((p) => this.warn(p))
    },
    configureServer(server) {
      resplit()
      server.watcher.add(SRC_DIR)
      server.watcher.on('change', (file) => {
        if (path.resolve(file).startsWith(path.resolve(SRC_DIR)) && file.endsWith('.json')) resplit()
      })
    },
  }
}

const apiPlugin = () => ({
  name: 'api-plugin',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (handleRequest(req, res)) return
      if (aiLabFallback(req, res)) return
      next()
    })
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      if (handleRequest(req, res)) return
      if (aiLabFallback(req, res)) return
      next()
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), dataSyncPlugin(), apiPlugin()],
  server: {
    host: '0.0.0.0',
  },
})
