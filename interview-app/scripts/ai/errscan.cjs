/* AI 课程「真错误」扫描：错别字、自指、数字对不上、跨章引用错位
 * 只做高置信度检出，避免误报干扰。
 */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8')).ai || [];

const hits = [];
const add = (seq, kind, ctx) => hits.push({ seq, kind, ctx: ctx.replace(/\n/g, ' ').slice(0, 150) });

// 1. 高置信度错别字/病句（人工确认过的词表）
const TYPOS = [
  ['天热语料', '天然语料'], ['天热分布', '天然分布'],
  ['既使', '即使'], ['做为', '作为'], ['的话说', ''],
  ['的的', '重复「的」'], ['了了', '重复「了」'], ['是是', '重复「是」'],
  ['在在', '重复「在」'], ['和和', '重复「和」'],
  ['按装', '安装'], ['部暑', '部署'], ['份子', '分子'],
  ['梯渡', '梯度'], ['像似', '相似'],
  ['编碼', '编码'], ['詞', '词'],
];

// 2. 自指：在自己这一节里引用「X-Y 那台演示 / 第 X-Y 节」
list.forEach((it) => {
  const all = (it.answer || '') + '\n' + (it.detail || '');
  TYPOS.forEach(([bad, good]) => {
    let i = all.indexOf(bad);
    while (i >= 0) {
      if (good !== '') add(it.seq, `错别字 ${bad}→${good}`, all.slice(Math.max(0, i - 40), i + 40));
      else add(it.seq, `疑似病句 ${bad}`, all.slice(Math.max(0, i - 40), i + 40));
      i = all.indexOf(bad, i + 1);
    }
  });
  // 自指节号
  const selfRe = new RegExp(`(?<![\\d-])${it.seq.replace('-', '\\-')}(?![\\d-])`, 'g');
  let m;
  while ((m = selfRe.exec(all))) {
    const around = all.slice(Math.max(0, m.index - 30), m.index + 40);
    if (/(那台|这台|演示|节里|一节|见|参见|回到)/.test(around)) add(it.seq, '自指节号', around);
  }
});

// 3. demo 块引用的组件是否真实存在（注册表在 ConceptDemo.jsx，键不带 demo- 前缀）
const regFile = path.join(root, 'src/components/concepts/ConceptDemo.jsx');
const regSet = new Set();
if (fs.existsSync(regFile)) {
  const s = fs.readFileSync(regFile, 'utf8');
  const re = /^\s{2}(['"]?)([\w-]+)\1:\s*\{/gm; let mm;
  while ((mm = re.exec(s))) regSet.add(mm[2]);
}
list.forEach((it) => {
  const re = /```demo-([\w-]+)\n([\s\S]*?)```/g; let m;
  while ((m = re.exec(it.detail || ''))) {
    if (regSet.size && !regSet.has(m[1])) add(it.seq, `demo未注册 ${m[1]}`, m[2].slice(0, 60));
  }
});

// 4. 表格列数不齐
list.forEach((it) => {
  const lines = (it.detail || '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|.*\|\s*$/.test(lines[i]) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const n = lines[i].split('|').length;
      let j = i + 2;
      while (j < lines.length && /^\s*\|.*\|\s*$/.test(lines[j])) {
        if (lines[j].split('|').length !== n) add(it.seq, '表格列数不齐', lines[j]);
        j++;
      }
      i = j;
    }
  }
});

const byKind = {};
hits.forEach((h) => { const k = h.kind.split(' ')[0]; byKind[k] = (byKind[k] || 0) + 1; });
console.log(`扫描 ${list.length} 节，命中 ${hits.length} 处`);
console.log('分类：', JSON.stringify(byKind, null, 0));
console.log('');
hits.forEach((h) => console.log(`${h.seq.padEnd(6)} | ${h.kind.padEnd(22)} | ${h.ctx}`));
fs.writeFileSync(path.join(process.env.TEMP || '.', 'ai-errors.json'), JSON.stringify(hits, null, 1), 'utf8');