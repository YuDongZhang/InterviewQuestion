#!/usr/bin/env node
/**
 * 把 scripts/flutter/q/ch*.txt 合并进 src/data/questions.json 的 flutter 分类。
 *
 * 文件格式：
 *   @@Q 1. 题目文本
 *   @@ANSWER
 *   多行 markdown 答案
 *   @@Q 2. ...
 *
 * 行为：
 *   - 按文件名自然序读取 ch1.txt ch2.txt ...
 *   - 校验题号从 1 开始连续递增
 *   - 覆盖式写入 flutter 分类（旧的手写条目会被替换，空壳「新题目」被清除）
 *   - 保留 questions.json 其他分类原样
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const QDIR = path.join(ROOT, 'scripts', 'flutter', 'q');
const QJSON = path.join(ROOT, 'src', 'data', 'questions.json');

function parseFile(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const items = [];
  let cur = null;
  let mode = null; // 'answer'

  for (const line of lines) {
    if (line.startsWith('@@Q ')) {
      if (cur) items.push(cur);
      cur = { question: line.slice(4).trim(), answer: '', detail: '' };
      mode = null;
    } else if (line.trim() === '@@ANSWER') {
      mode = 'answer';
    } else if (line.startsWith('@@')) {
      mode = null;
    } else if (cur && mode === 'answer') {
      cur.answer += (cur.answer ? '\n' : '') + line;
    }
  }
  if (cur) items.push(cur);

  return items.map((it) => ({
    question: it.question,
    answer: it.answer.trim(),
    detail: '',
  }));
}

function main() {
  const files = fs
    .readdirSync(QDIR)
    .filter((f) => /^ch\d+\.txt$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));

  if (files.length === 0) {
    console.error('没有找到 ch*.txt');
    process.exit(1);
  }

  let all = [];
  for (const f of files) {
    const items = parseFile(fs.readFileSync(path.join(QDIR, f), 'utf8'));
    console.log(`  ${f}: ${items.length} 题`);
    all = all.concat(items);
  }

  // 校验题号连续 + 无空答案
  const problems = [];
  all.forEach((it, i) => {
    const n = parseInt((it.question.match(/^(\d+)\./) || [])[1], 10);
    if (n !== i + 1) problems.push(`第 ${i + 1} 项题号是 ${n || '(无)'}，应为 ${i + 1}`);
    if (!it.answer) problems.push(`第 ${i + 1} 题答案为空：${it.question.slice(0, 30)}`);
  });
  // 重复题目
  const seen = new Map();
  all.forEach((it, i) => {
    const k = it.question.replace(/^\d+\.\s*/, '');
    if (seen.has(k)) problems.push(`题目重复（第 ${seen.get(k) + 1} 与第 ${i + 1}）：${k.slice(0, 30)}`);
    else seen.set(k, i);
  });

  if (problems.length) {
    console.error('\n校验失败：');
    problems.forEach((p) => console.error('  - ' + p));
    process.exit(1);
  }

  const json = JSON.parse(fs.readFileSync(QJSON, 'utf8'));
  const before = (json.flutter || []).length;
  json.flutter = all;

  // 保持分类顺序：把 flutter 放回原来位置（若存在），否则追加
  fs.writeFileSync(QJSON, JSON.stringify(json, null, 2) + '\n', 'utf8');

  const chars = all.reduce((s, x) => s + x.answer.length, 0);
  console.log(`\n写入完成：flutter ${before} 条 -> ${all.length} 条`);
  console.log(`答案总字数：${chars}`);
  console.log(`分类列表：${Object.keys(json).map((k) => `${k}(${json[k].length})`).join(', ')}`);
}

main();
