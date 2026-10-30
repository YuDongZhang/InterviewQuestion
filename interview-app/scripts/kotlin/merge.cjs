#!/usr/bin/env node
/**
 * 把 scripts/kotlin/ch*.txt 合并进 src/data/knowledge.json 的 kotlin 分类。
 *
 * 文件格式（一条一段）：
 *   @@Q 题目
 *   @@SEQ 1-1
 *   @@CHAPTER 第 1 章 · 类型系统的高阶用法
 *   @@LEVEL 进阶
 *   @@PREREQ 前置知识
 *   @@ANSWER
 *   一句话答案（可多行）
 *   @@DETAIL
 *   markdown + ```mermaid 图
 *
 * 校验：seq 唯一、必填字段非空、题号连续、mermaid 块成对、detail 有实质内容。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'scripts', 'kotlin');
const OUT = path.join(ROOT, 'src', 'data', 'knowledge.json');

const KEYS = {
  '@@Q ': 'question',
  '@@SEQ ': 'seq',
  '@@CHAPTER ': 'chapter',
  '@@LEVEL ': 'level',
  '@@PREREQ ': 'prereq',
};
const BLOCKS = { '@@ANSWER': 'answer', '@@DETAIL': 'detail' };

function parse(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const items = [];
  let cur = null;
  let block = null;

  for (const line of lines) {
    // 新题开始：先把上一条入栈
    if (line.startsWith('@@Q ')) {
      if (cur && cur.question) items.push(cur);
      cur = { question: line.slice(4).trim() };
      block = null;
      continue;
    }

    let matched = false;
    for (const [p, field] of Object.entries(KEYS)) {
      if (line.startsWith(p)) {
        if (!cur) cur = {};
        cur[field] = line.slice(p.length).trim();
        block = null;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    if (BLOCKS[line.trim()]) {
      block = BLOCKS[line.trim()];
      if (!cur) cur = {};
      cur[block] = cur[block] || '';
      continue;
    }

    if (line.trim() === '@@END') {
      if (cur) { items.push(cur); cur = null; }
      block = null;
      continue;
    }

    if (cur && block) {
      cur[block] += (cur[block] ? '\n' : '') + line;
    } else if (cur && line.startsWith('@@Q')) {
      // 下一题开始但缺 @@END：容忍
      items.push(cur);
      cur = null;
    }
  }
  if (cur) items.push(cur);

  return items.map((it) => ({
    question: it.question || '',
    answer: (it.answer || '').trim(),
    detail: (it.detail || '').trim(),
    chapter: it.chapter || '',
    level: it.level || '',
    prereq: it.prereq || '',
    seq: it.seq || '',
  }));
}

function main() {
  const files = fs
    .readdirSync(SRC)
    .filter((f) => /^ch\d+\.txt$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));

  if (!files.length) {
    console.error('没有 ch*.txt');
    process.exit(1);
  }

  let all = [];
  for (const f of files) {
    const items = parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
    console.log(`  ${f}: ${items.length} 条`);
    all = all.concat(items);
  }

  // 校验
  const problems = [];
  const seqs = new Set();
  const chapters = new Map();
  const levels = new Set(['路线', '入门', '进阶', '深入', '实战', '高阶']);

  all.forEach((it, i) => {
    const tag = `#${i + 1}(${it.seq || '无 seq'})`;
    if (!it.question) problems.push(`${tag} 缺 question`);
    if (!it.seq) problems.push(`${tag} 缺 seq`);
    if (!it.chapter) problems.push(`${tag} 缺 chapter`);
    if (!it.level) problems.push(`${tag} 缺 level`);
    if (it.level && !levels.has(it.level)) problems.push(`${tag} level "${it.level}" 不在枚举内`);
    if (!it.answer) problems.push(`${tag} 答案为空`);
    if (!it.detail) problems.push(`${tag} 详解为空`);
    if (it.detail && it.detail.length < 400) problems.push(`${tag} 详解过短(${it.detail.length})`);
    if (seqs.has(it.seq)) problems.push(`${tag} seq 重复`);
    seqs.add(it.seq);
    // mermaid 围栏成对
    const fence = (it.detail.match(/```mermaid/g) || []).length;
    const allFence = (it.detail.match(/```/g) || []).length;
    if (allFence % 2 !== 0) problems.push(tag + ' 代码围栏不成对(总围栏 ' + allFence + ')');
    if (fence === 0) problems.push(`${tag} 没有 mermaid 图`);
    // 章节连续性：同一章内 seq 序号递增
    const m = it.seq.match(/^(\d+)-(\d+)$/);
    if (!m) problems.push(`${tag} seq 格式错误（应如 1-1）`);
    else {
      const ch = +m[1];
      const idx = +m[2];
      if (!chapters.has(ch)) chapters.set(ch, []);
      chapters.get(ch).push(idx);
    }
  });

  for (const [ch, idxs] of [...chapters].sort((a, b) => a[0] - b[0])) {
    const sorted = [...idxs].sort((a, b) => a - b);
    sorted.forEach((n, i) => {
      if (n !== i + 1) problems.push(`第 ${ch} 章序号不连续：期望 ${i + 1}，实际 ${n}`);
    });
  }

  // CommonMark flanking 检查：** 紧邻中文标点会导致加粗失效、屏幕上残留星号
  const PUNCT = '、。，：；！？（）【】《》「」“”‘’,.!:;?()[]{}' + '"' + "'";
  const isP = (c) => PUNCT.includes(c);
  const isW = (c) => c === '' || /\s/.test(c);
  for (const it of all) {
    for (const field of ['answer', 'detail']) {
      let inFence = false;
      it[field].split('\n').forEach((line, ln) => {
        if (/^```/.test(line.trim())) { inFence = !inFence; return; }
        if (inFence) return;
        const idx = [];
        let p = -1;
        while ((p = line.indexOf('**', p + 1)) !== -1) idx.push(p);
        for (let k = 0; k + 1 < idx.length; k += 2) {
          const o = idx[k], c = idx[k + 1];
          const before = line[o - 1] || '', ao = line[o + 2] || '';
          const bc = line[c - 1] || '', after = line[c + 2] || '';
          const openOk = !isW(ao) && (!isP(ao) || isW(before) || isP(before));
          const closeOk = !isW(bc) && (!isP(bc) || isW(after) || isP(after));
          if (!openOk || !closeOk) {
            problems.push(`${it.seq} ${field} 第 ${ln + 1} 行加粗会失效：${line.trim().slice(0, 60)}`);
          }
        }
      });
    }
  }

  if (problems.length) {
    console.error('\n校验失败：');
    problems.forEach((p) => console.error('  - ' + p));
    process.exit(1);
  }

  const kb = JSON.parse(fs.readFileSync(OUT, 'utf8'));
  const before = Array.isArray(kb.kotlin) ? kb.kotlin.length : 0;
  kb.kotlin = all;

  // 放到 framework 之后，保持阅读顺序：framework → kotlin → compose …
  const ordered = {};
  const keys = Object.keys(kb).filter((k) => k !== 'kotlin');
  let inserted = false;
  for (const k of keys) {
    ordered[k] = kb[k];
    if (k === 'framework' && !inserted) { ordered.kotlin = kb.kotlin; inserted = true; }
  }
  if (!inserted) ordered.kotlin = kb.kotlin;

  fs.writeFileSync(OUT, JSON.stringify(ordered, null, 2) + '\n', 'utf8');

  const chars = all.reduce((s, x) => s + x.detail.length, 0);
  const figs = all.reduce((s, x) => s + (x.detail.match(/```mermaid/g) || []).length, 0);
  console.log(`\n写入完成：kotlin ${before} 条 -> ${all.length} 条`);
  console.log(`详解总字数 ${chars}，图 ${figs} 张，章 ${chapters.size} 个`);
  console.log('分类顺序：' + Object.keys(ordered).map((k) => `${k}(${ordered[k].length})`).join(' → '));
}

main();
