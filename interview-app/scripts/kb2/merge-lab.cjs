/* 把 scripts/kb2/lab/*.md 按文件名(seq) 合并进 src/data/knowledge.json 的 framework 条目 lab 字段 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const dataPath = path.join(root, 'src/data/knowledge.json');
const labDir = path.join(__dirname, 'lab');

const kb = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
if (!Array.isArray(kb.framework)) throw new Error('knowledge.json 缺少 framework 数组');

const files = fs.readdirSync(labDir).filter((f) => f.endsWith('.md'));
const bySeq = new Map();
for (const f of files) {
  const seq = f.replace(/\.md$/, '');
  bySeq.set(seq, fs.readFileSync(path.join(labDir, f), 'utf8').trim());
}

let hit = 0;
const missing = [];
for (const [seq, text] of bySeq) {
  const item = kb.framework.find((x) => x.seq === seq);
  if (!item) {
    missing.push(seq);
    continue;
  }
  item.lab = text;
  hit++;
}

fs.writeFileSync(dataPath, JSON.stringify(kb, null, 2) + '\n', 'utf8');

const withLab = kb.framework.filter((x) => x.lab);
console.log(`lab 文件 ${files.length} 个，命中 ${hit} 条`);
if (missing.length) console.log('未匹配 seq:', missing.join(', '));
console.log(`framework 共 ${kb.framework.length} 条，其中带 lab ${withLab.length} 条`);
console.log(`lab 总字数 ${withLab.reduce((s, x) => s + x.lab.length, 0)}`);
withLab.forEach((x) => console.log(`  ${x.seq}  ${x.lab.length} 字  ${x.question}`));
