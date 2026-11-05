#!/usr/bin/env node
/**
 * src/data/<set>.json  ⇄  public/data/<set>/<cat>.json
 *
 *   node scripts/split-data.cjs            # 拆分，并打印每个分类的体积
 *   node scripts/split-data.cjs --check    # 只校验分类配置与数据是否对齐，不写文件
 *   node scripts/split-data.cjs --merge    # 反向合并回 src/data/<set>.json（回滚用）
 *
 * 为什么拆：入口包 5.26MB / gzip 1.75MB，其中数据占 62%，而进站只用得上一个分类。
 * src/data 仍然是内容流水线（merge / verify / figcheck）读写的唯一真源，
 * public/data 只是给浏览器按分类取用的产物，两者由本脚本保持同步。
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src', 'data');
const OUT_ROOT = path.join(ROOT, 'public', 'data');
const CONFIG_PATH = path.join(ROOT, 'src', 'config', 'categories.json');

const kb = (n) => (n < 1024 ? n + ' B' : Math.round(n / 1024) + ' KB');
const gzSize = (buf) => zlib.gzipSync(buf, { level: 9 }).length;
const pad = (s, n) => String(s).padEnd(n);

function readConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

/** 检查某个集合的分类配置与数据是否对得上 */
function checkSet(setId, data, config) {
  const problems = [];
  const set = config[setId];
  const dataIds = Object.keys(data);
  const configIds = set.categories.map((c) => c.id);

  const extra = dataIds.filter((id) => !configIds.includes(id));
  if (extra.length) problems.push(`${setId}：数据里有配置未声明的分类 ${extra.join(', ')}（会漏拆）`);

  const missing = set.categories
    .filter((c) => c.kind !== 'component' && !dataIds.includes(c.id))
    .map((c) => c.id);
  if (missing.length) problems.push(`${setId}：配置声明了但数据里没有 ${missing.join(', ')}（按空数组处理）`);

  for (const [id, items] of Object.entries(data)) {
    if (!Array.isArray(items)) problems.push(`${setId}.${id} 不是数组`);
  }
  return problems;
}

/**
 * 把 src/data 拆成 public/data。
 * @param {{ write?: boolean, config?: object }} options write=false 时只统计不落盘
 */
function splitAll({ write = true, config = readConfig() } = {}) {
  const rows = [];
  const problems = [];

  for (const setId of Object.keys(config)) {
    const set = config[setId];
    const srcFile = path.join(SRC_DIR, `${setId}.json`);
    if (!fs.existsSync(srcFile)) continue;

    const data = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
    problems.push(...checkSet(setId, data, config));

    for (const cat of set.categories) {
      if (cat.kind === 'component') continue;
      const items = data[cat.id] || [];
      const buf = Buffer.from(JSON.stringify(items, null, 2), 'utf8');
      if (write) writeJson(path.join(OUT_ROOT, set.dir, `${cat.id}.json`), items);
      rows.push({
        set: setId,
        id: cat.id,
        label: cat.label,
        hidden: !!cat.hidden,
        count: items.length,
        raw: buf.length,
        gz: gzSize(buf),
      });
    }
  }

  return { rows, problems };
}

function printReport(rows, problems) {
  console.log('');
  console.log(`${pad('集合', 12)}${pad('分类', 12)}${pad('条数', 6)}${pad('raw', 10)}${pad('gzip', 10)}备注`);
  console.log('-'.repeat(64));
  let raw = 0;
  let gzSum = 0;
  for (const r of rows) {
    raw += r.raw;
    gzSum += r.gz;
    console.log(
      `${pad(r.set, 12)}${pad(r.id, 12)}${pad(r.count, 6)}${pad(kb(r.raw), 10)}${pad(kb(r.gz), 10)}${
        r.hidden ? '隐藏' : ''
      }`
    );
  }
  console.log('-'.repeat(64));
  console.log(`${pad('合计', 24)}${pad('', 6)}${pad(kb(raw), 10)}${pad(kb(gzSum), 10)}`);

  const biggest = rows.slice().sort((a, b) => b.gz - a.gz)[0];
  if (biggest) {
    console.log(`\n最大单类：${biggest.set}/${biggest.id} ${kb(biggest.gz)} gzip`);
    console.log(`进站只需要这一个分类，而不是全部 ${kb(gzSum)}。`);
  }

  if (problems.length) {
    console.log('\n校验问题：');
    problems.forEach((p) => console.log('  - ' + p));
  } else {
    console.log('\n校验通过：分类配置与数据完全对齐。');
  }
}

/** 从分片合并回 src/data/<set>.json（回滚用；分片缺失的分类保留原样） */
function mergeAll({ config = readConfig() } = {}) {
  for (const setId of Object.keys(config)) {
    const set = config[setId];
    const target = path.join(SRC_DIR, `${setId}.json`);
    const prev = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : {};
    const data = {};

    for (const cat of set.categories) {
      if (cat.kind === 'component') continue;
      const file = path.join(OUT_ROOT, set.dir, `${cat.id}.json`);
      if (fs.existsSync(file)) data[cat.id] = JSON.parse(fs.readFileSync(file, 'utf8'));
      else data[cat.id] = prev[cat.id] || [];
    }

    writeJson(target, data);
    console.log(`${setId}.json  <- ${Object.keys(data).length} 个分类，${kb(fs.statSync(target).size)}`);
  }
  console.log('\n已合并回 src/data/。');
}

module.exports = { splitAll, mergeAll, readConfig, checkSet, SRC_DIR, OUT_ROOT };

if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.includes('--merge')) {
    mergeAll();
  } else if (args.includes('--check')) {
    console.log('\n校验（不写文件）');
    const { rows, problems } = splitAll({ write: false });
    printReport(rows, problems);
    if (problems.length) process.exitCode = 1;
  } else {
    console.log('\n拆分');
    const { rows, problems } = splitAll({ write: true });
    printReport(rows, problems);
    if (problems.length) process.exitCode = 1;
  }
}
