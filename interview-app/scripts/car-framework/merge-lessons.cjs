/**
 * 把一批课程（JSON 数组文件）合并进某阶段的真源 stageN.json
 *
 *   node scripts/car-framework/merge-lessons.cjs stage1 /path/to/part.json          # 追加
 *   node scripts/car-framework/merge-lessons.cjs stage1 /path/to/part.json --reset  # 先清空再写
 *
 * 用途：课程内容按批重写时，一次只写 2~3 课，避免单个 JSON 过大、出错难定位。
 * 已存在同 id 的课会被整条替换（便于反复改同一课）。
 */
const fs = require('fs');
const path = require('path');

const [, , stageName, partFile, flag] = process.argv;
if (!stageName || !partFile) {
  console.error('用法：node scripts/car-framework/merge-lessons.cjs stage1 <part.json> [--reset]');
  process.exit(1);
}

const DATA_DIR = path.resolve(__dirname, '../../public/car-framework/data');
const target = path.join(DATA_DIR, stageName + '.json');
if (!fs.existsSync(target)) {
  console.error('找不到真源文件：' + target);
  process.exit(1);
}

const readJson = (f) => {
  const text = fs.readFileSync(f, 'utf8');
  if (text.includes('\uFFFD')) throw new Error(f + ' 含乱码 U+FFFD');
  return JSON.parse(text);
};

const stage = readJson(target);
let incoming;
try {
  incoming = readJson(partFile);
} catch (e) {
  console.error('片段文件解析失败：' + e.message);
  process.exit(1);
}
if (!Array.isArray(incoming)) {
  console.error('片段文件必须是课程数组');
  process.exit(1);
}

if (flag === '--reset') stage.lessons = [];

const index = new Map(stage.lessons.map((l, i) => [l.id, i]));
let added = 0, replaced = 0, appended = 0;
for (const lesson of incoming) {
  if (!lesson.id) { console.error('有课程缺 id'); process.exit(1); }
  if (index.has(lesson.id)) {
    stage.lessons[index.get(lesson.id)] = lesson;
    replaced++;
  } else {
    stage.lessons.push(lesson);
    index.set(lesson.id, stage.lessons.length - 1);
    appended++;
  }
  added++;
}

fs.writeFileSync(target, JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log(`${stageName}.json：新增 ${appended} 课，替换 ${replaced} 课，现有 ${stage.lessons.length} 课`);
