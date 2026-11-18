/**
 * 汽车（车机）Android Framework 独立教程：数据同步与校验
 *
 * 真源：public/car-framework/data/stage1.json ~ stage4.json（按截图目录顺序）
 * 产物：
 *   public/car-framework/course.json          完整课程数据（可复用、可下载）
 *   public/car-framework/data/course-data.js  window.FW_COURSE（普通 script，file:// 可用）
 *
 * 用法：
 *   node scripts/car-framework/sync.cjs          校验 + 生成
 *   node scripts/car-framework/sync.cjs --check  只校验，不写文件
 *
 * 追加新截图时：新增 stage5.json 并把文件名加入 STAGE_FILES，重新跑本脚本即可，
 * 页面与目录会自动扩展，不需要改 HTML / app.js。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA_DIR = path.join(ROOT, 'public/car-framework/data');
const OUT_DIR = path.join(ROOT, 'public/car-framework');
const STAGE_FILES = ['stage1.json', 'stage2.json', 'stage3.json', 'stage4.json', 'stage5.json', 'stage6.json', 'stage7.json', 'stage8.json', 'stage9.json', 'stage10.json', 'stage11.json', 'stage12.json', 'stage13.json', 'stage14.json', 'stage15.json', 'stage16.json', 'stage17.json', 'stage18.json', 'stage19.json', 'stage20.json', 'stage21.json', 'stage22.json', 'stage23.json', 'stage24.json', 'stage25.json', 'stage26.json', 'stage27.json', 'stage28.json', 'stage29.json', 'stage30.json'];
const CHECK_ONLY = process.argv.includes('--check');

const errors = [];
const missingTeach = [];
const fail = (msg) => errors.push(msg);
const readJson = (file) => {
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('\uFFFD')) fail(`${path.basename(file)} 含乱码字符 U+FFFD`);
  try {
    return JSON.parse(text);
  } catch (e) {
    fail(`${path.basename(file)} JSON 解析失败：${e.message}`);
    return null;
  }
};

const REQUIRED = ['id', 'title', 'from', 'level', 'minutes', 'analogy', 'goal', 'points', 'car', 'pitfalls', 'quiz', 'task'];
// 教学闭环新增字段：先写进 stage*.json，缺的课会被 audit.cjs 记为待重写
const TEACH_KEYS = ['hook', 'scene', 'steps', 'terms', 'recap'];
const TYPOS = ['Parce l', 'AL OGD', 'binder 之外的驱动', 'U+FFFD'];

const deepStats = [];          // 带「详细讲解」的课：{ id, stage, len }
const diagramStats = [];       // 带「图解」的课：{ id, stage, kind, steps }
const clsStats = [];           // 带「进程 · 类」速查的课：{ id, stage, procs, klass }

// 进程/类速查由 gen-classes.cjs 生成，这里只负责挂到每课并校验
const CLASSMAP_FILE = path.join(DATA_DIR, 'classmap.json');
const CLASSMAP = fs.existsSync(CLASSMAP_FILE)
  ? JSON.parse(fs.readFileSync(CLASSMAP_FILE, 'utf8'))
  : {};


const stages = STAGE_FILES.map((name, i) => {
  const file = path.join(DATA_DIR, name);
  if (!fs.existsSync(file)) {
    fail(`缺少真源文件 ${name}`);
    return null;
  }
  const stage = readJson(file);
  if (!stage) return null;

  if (stage.no !== i + 1) fail(`${name} 的 no 应为 ${i + 1}`);
  if (!stage.title || !stage.subtitle || !stage.source || !stage.why) fail(`${name} 缺少阶段标题/来源/说明`);
  if (!Array.isArray(stage.raw) || !stage.raw.length) fail(`${name} 缺少原目录清单 raw`);
  if (!Array.isArray(stage.lessons) || !stage.lessons.length) fail(`${name} 缺少课程 lessons`);

  const rawNos = new Set((stage.raw || []).map((r) => r.no));
  if (rawNos.size !== (stage.raw || []).length) fail(`${name} 原目录编号重复`);
  const covered = new Map();
  const seenIds = new Set();

  for (const lesson of stage.lessons || []) {
    const tag = `${name} / ${lesson.id || '(无 id)'}`;

    // 分步讲解：steps 是流程动画的真源（每步含「谁做了什么、为什么」），flow 由它派生
    if (Array.isArray(lesson.steps) && lesson.steps.length) {
      for (const [si, st] of lesson.steps.entries()) {
        if (!st || typeof st.t !== 'string' || !st.t.trim()) fail(`${tag} steps 第 ${si + 1} 步缺标题 t`);
        if (typeof st.d !== 'string' || st.d.trim().length < 8) fail(`${tag} steps 第 ${si + 1} 步讲解 d 过短`);
      }
      if (lesson.steps.length < 4) fail(`${tag} steps 少于 4 步`);
      lesson.flow = lesson.steps.map((st) => st.t);
    } else {
      lesson.steps = (lesson.flow || []).map((t) => ({ t, d: '' }));
    }

    for (const key of REQUIRED) {
      if (lesson[key] === undefined || lesson[key] === '') fail(`${tag} 缺字段 ${key}`);
    }
    if (seenIds.has(lesson.id)) fail(`${tag} 课程 id 重复`);
    seenIds.add(lesson.id);

    if (!Array.isArray(lesson.from) || !lesson.from.length) {
      fail(`${tag} from 为空`);
    } else {
      for (const no of lesson.from) {
        if (!rawNos.has(no)) fail(`${tag} from 含不存在的原编号 ${no}`);
        if (covered.has(no)) fail(`${name} 原编号 ${no} 被 ${covered.get(no)} 与 ${lesson.id} 重复认领`);
        covered.set(no, lesson.id);
      }
    }
    if (!Array.isArray(lesson.points) || lesson.points.length < 3) fail(`${tag} 核心要点少于 3 条`);
    if (!Array.isArray(lesson.flow) || lesson.flow.length < 4) fail(`${tag} 流程步骤少于 4 步`);

    for (const k of TEACH_KEYS) {
      if (lesson[k] === undefined || lesson[k] === '') missingTeach.push(`${lesson.id}.${k}`);
    }
    if (Array.isArray(lesson.terms)) {
      for (const [ti, tm] of lesson.terms.entries()) {
        if (!tm || !tm.k || !tm.v) fail(`${tag} terms 第 ${ti + 1} 项缺 k/v`);
      }
    }
    if (Array.isArray(lesson.recap) && lesson.recap.length && lesson.recap.length !== 3) {
      fail(`${tag} recap 应为 3 句`);
    }

    if (!Array.isArray(lesson.pitfalls) || lesson.pitfalls.length < 2) fail(`${tag} 常见误区少于 2 条`);

    // 详细讲解（可选）：存在时必须是「小节标题 + 成段正文」，且总长有下限
    if (lesson.deep !== undefined) {
      if (!Array.isArray(lesson.deep) || !lesson.deep.length) fail(`${tag} deep 必须是非空数组`);
      let deepLen = 0;
      for (const [di, sec] of lesson.deep.entries()) {
        if (!sec || typeof sec.h !== 'string' || !sec.h.trim()) fail(`${tag} deep 第 ${di + 1} 节缺小节标题 h`);
        if (typeof sec.p !== 'string' || sec.p.trim().length < 80) fail(`${tag} deep 第 ${di + 1} 节正文 p 过短`);
        deepLen += sec.p.replace(/\s/g, '').length;
      }
      if (lesson.deep.length < 2) fail(`${tag} deep 少于 2 个小节`);
      if (deepLen < 600) fail(`${tag} deep 正文合计仅 ${deepLen} 字，至少要 600 字`);
      deepStats.push({ id: lesson.id, stage: stage.no, len: deepLen });
    }

    // 图解（可选）：时序图 seq / 容器树 tree。每一步都必须能落到图上的箭头或节点，
    // 否则「点一步看一步」这个交互就名存实亡。
    if (lesson.diagram !== undefined) {
      const dg = lesson.diagram;
      const sTag = `${tag} diagram`;
      if (!dg || typeof dg !== 'object') {
        fail(`${sTag} 必须是对象`);
      } else {
        if (dg.kind !== 'seq' && dg.kind !== 'tree' && dg.kind !== 'state') fail(`${sTag}.kind 只能是 seq / tree / state`);
        if (typeof dg.title !== 'string' || dg.title.trim().length < 6) fail(`${sTag} 缺 title`);
        if (!Array.isArray(dg.steps) || dg.steps.length < 3) fail(`${sTag}.steps 少于 3 步`);
        const ids = new Set();
        if (dg.kind === 'tree' || dg.kind === 'state') {
          if (!Array.isArray(dg.nodes) || dg.nodes.length < 3) {
            fail(`${sTag} ${dg.kind === 'tree' ? '容器树' : '状态机'}至少 3 个节点`);
          }
          for (const nd of dg.nodes || []) {
            if (!nd || !nd.id || !nd.label) fail(`${sTag} 节点缺 id 或 label`);
            else if (ids.has(nd.id)) fail(`${sTag} 节点 id 重复 ${nd.id}`);
            else ids.add(nd.id);
          }
          if (dg.kind === 'tree') {
            for (const nd of dg.nodes || []) {
              if (nd && nd.parent && !ids.has(nd.parent)) fail(`${sTag} 节点 ${nd.id} 的 parent 不存在：${nd.parent}`);
            }
          }
        } else if (!Array.isArray(dg.actors) || dg.actors.length < 2) {
          fail(`${sTag} 时序图至少 2 个参与者`);
        }
        const checkRef = (st, at) => {
          if (dg.kind === 'tree' || dg.kind === 'state') {
            if (!Array.isArray(st.nodes) || !st.nodes.length) fail(`${sTag} ${at} 没有绑定节点`);
            for (const nid of st.nodes || []) if (!ids.has(nid)) fail(`${sTag} ${at} 指向不存在的节点 ${nid}`);
          } else {
            for (const k of ['from', 'to']) {
              const v = st[k];
              if (!Number.isInteger(v) || v < 0 || v >= dg.actors.length) fail(`${sTag} ${at} 的 ${k} 非法：${v}`);
            }
          }
        };
        (dg.steps || []).forEach((st, si) => {
          if (!st || typeof st.label !== 'string' || !st.label.trim()) fail(`${sTag} 第 ${si + 1} 步缺 label`);
          if (typeof st.detail !== 'string' || st.detail.trim().length < 12) fail(`${sTag} 第 ${si + 1} 步讲解过短`);
          checkRef(st || {}, `第 ${si + 1} 步`);
        });
        if (dg.commit) {
          if (typeof dg.commit.label !== 'string' || !dg.commit.label.trim()) fail(`${sTag} commit 缺 label`);
          if (typeof dg.commit.detail !== 'string' || dg.commit.detail.trim().length < 12) fail(`${sTag} commit 讲解过短`);
          checkRef(dg.commit, 'commit');
        }
        diagramStats.push({
          id: lesson.id, stage: stage.no, kind: dg.kind,
          steps: (dg.steps || []).length + (dg.commit ? 1 : 0)
        });
      }
    }

    // 进程 · 类速查（由 gen-classes.cjs 生成，缺了就报出来）
    const cls = CLASSMAP[lesson.id];
    if (!cls) {
      fail(`${tag} 缺少进程/类速查（跑 node scripts/car-framework/gen-classes.cjs）`);
    } else {
      if (!Array.isArray(cls.klass) || cls.klass.length < 2) fail(`${tag} 类速查少于 2 个类`);
      for (const k of cls.klass || []) {
        if (!k || !k.n || !k.p) fail(`${tag} 类速查条目缺类名或进程`);
        if (typeof k.r !== 'string' || k.r.trim().length < 6) fail(`${tag} 类 ${k.n} 的职责说明过短`);
      }
      if (!Array.isArray(cls.procs) || !cls.procs.length) fail(`${tag} 进程速查为空`);
      for (const p of cls.procs || []) {
        if (!p || !p.n || typeof p.r !== 'string' || p.r.trim().length < 6) fail(`${tag} 进程条目缺名字或说明`);
      }
      lesson.cls = cls;
      clsStats.push({ id: lesson.id, stage: stage.no, procs: cls.procs.length, klass: cls.klass.length });
    }

    if (!Array.isArray(lesson.quiz) || lesson.quiz.length < 2) fail(`${tag} 自测题少于 2 题`);    for (const [qi, q] of (lesson.quiz || []).entries()) {
      if (!q.q || !Array.isArray(q.o) || q.o.length !== 3) fail(`${tag} 第 ${qi + 1} 题选项不是 3 个`);
      if (!Number.isInteger(q.a) || q.a < 0 || q.a > 2) fail(`${tag} 第 ${qi + 1} 题答案下标非法`);
      if (!q.w) fail(`${tag} 第 ${qi + 1} 题缺解析`);
    }
    const text = JSON.stringify(lesson);
    for (const typo of TYPOS) if (text.includes(typo)) fail(`${tag} 疑似错字「${typo}」`);
  }

  const missing = [...rawNos].filter((no) => !covered.has(no));
  if (missing.length) fail(`${name} 有 ${missing.length} 讲没有被任何课程覆盖：${missing.join(', ')}`);

  return stage;
}).filter(Boolean);

if (errors.length) {
  console.error('校验未通过：');
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}

const rawCount = stages.reduce((n, s) => n + s.raw.length, 0);
const lessonCount = stages.reduce((n, s) => n + s.lessons.length, 0);
const quizCount = stages.reduce((n, s) => n + s.lessons.reduce((m, l) => m + l.quiz.length, 0), 0);
const mergedCount = stages.reduce((n, s) => n + s.lessons.filter((l) => l.from.length > 1).length, 0);

const course = {
  meta: {
    title: '千里马 · 汽车（车机）Android Framework 体系课',
    subtitle: '按网盘课程顺序整理 · 同名分集合并 · 每课讲透并落到车机场景',
    headline: '从「会用 Android」到「能改车机系统」',
    intro: '整站 30 个阶段，来自「千里马」车机 Android 系统课程的九张目录截图，加上后续补充的七套配套资料，以及《Android 车载操作系统开发揭秘》全书。前九个阶段打地基：入门与开发环境、Binder 与跨进程、开机启动链、Input 输入子系统、WMS 窗口系统、分屏/PIP/自由窗口、车载多屏互动实战、Framework 底层与显示、手机车机互联投屏——前四个讲「系统怎么跑起来、事件怎么进来」，中间两个讲「画面怎么摆上去」，第七个是一条多屏互动项目线，第八个一路下沉到 HAL、SurfaceFlinger、VSYNC 与硬件合成，第九个横跨两台设备，把画面、声音、触摸在手机与车机之间搬来搬去。后六个阶段补上真正「上车」才需要的那部分：编译 AOSP 并把自研 App 预置进系统镜像、按车机场景重写 Launcher、用 USB 与 U 盘/外设通信并逐字节读 FAT32、在 QNX 与 Android 混合座舱里用 SOA/FDBus 做跨系统调用、用蓝牙 BLE 连车钥匙与胎压计、以及从 Surface 到 SurfaceFlinger 再到 VSYNC 与 Fence 的多屏显示链路。十五层连起来，就是一台车机从开机、到画面显示、到与手机和外设通信的完整路径。第十六个阶段回到最底层：Android 在座舱里从来不是单独运行的，它和 QNX 一起被装在同一颗芯片上，中间隔着一层 Hypervisor。这一层讲 QNX 微内核怎么用消息传递把驱动赶到用户态、Hypervisor 怎么用 stage-2 页表把一颗芯片切成两个互不可见的世界、两个系统又怎么靠 host-server 把服务列表互相打通。再往后的九个阶段，来自《Android 车载操作系统开发揭秘》全书 537 页的逐页转写：先讲整车 EEA 从分布式 ECU 走向中央集中式与 SOA，把线束从 5 公里压到 100 米的那笔账算清楚；再进 AAOS 本体——repo 构建与内核配置、init 三段式到 CarServiceHelperService 的启动链、车载音频的多可用区与焦点矩阵、Android 12 上基于 PSI 的 LMKD 查杀；然后下沉到图形：BufferQueue 三端状态机、BLASTBufferQueue 的反向释放链、Gralloc 四级架构、GraphicBuffer 跨进程共享、VSync 三件套与 EventThread；最后转向应用与通信：Car App Library 的模型/模板/主机三角与 5 个模板配额、Android Auto 与 AAOS 的分发双轨要求、FDBus 从节点到车云一体的四层服务发现。最后五个阶段转向量产落地：性能与稳定性专项怎么把启动、帧率、内存与功耗量化治理，CAN/LIN/车载以太网与 UDS 诊断怎么从总线信号走到整车服务，OTA 与升级安全怎么保证刷写可回退、可验证、不被降级攻击，座舱感知把 Camera、DVR、AVM 与 HUD 串成一条采集与显示链，平台适配与量产合规收口到不同芯片平台的移植、认证与产线要求。车机 Android 就是 AOSP + 汽车扩展（CarService / Vehicle HAL），这些基础机制与手机完全同源；每一课都额外给出「车机视角」，把机制对应到真实座舱场景。',
    note: '课程标题按原目录（截图与配套资料文档）抄录并按顺序编号；标题相同、分多讲的内容已合并为一课，并在每课标注「原第 X 讲」；原目录完整清单保留在「原目录与合并对照」页。少量截图字迹模糊的条目按 Android 术语语境做了规范化还原。阶段 16（QNX 与一芯双系统）的条目是本专题的知识点清单：资料只覆盖到「QNX 是仪表 OS」「Hypervisor 让一个 SOC 上出现两个节点」这一层，QNX 微内核 API、shell 命令与 Hypervisor 原理资料中并未展开，已依据 QNX Neutrino / QNX Hypervisor 官方文档与 ARMv8 虚拟化架构补充编写，条目前缀 [资料] / [QNX] / [Hypervisor] / [行业] 标明每条的真实来源。',
    sourceNote: '内容为依据课程目录重新编写的教学讲解，不是视频逐字稿；源码路径与机制以 AOSP 主干为参照，不同 Android 版本细节会有差异。',
    stats: {
      stages: stages.length,
      rawSessions: rawCount,
      lessons: lessonCount,
      mergedLessons: mergedCount,
      savedSessions: rawCount - lessonCount,
      quizzes: quizCount,
    },
  },
  order: stages.map((s) => ({ no: s.no, id: s.id, title: s.title, subtitle: s.subtitle, why: s.why })),
  stages,
};

const jsonText = JSON.stringify(course, null, 2) + '\n';
const jsText = '/* 由 scripts/car-framework/sync.cjs 从 stage*.json 生成，请勿直接编辑 */\n' +
  'window.FW_COURSE = ' + JSON.stringify(course) + ';\n';

if (!CHECK_ONLY) {
  fs.writeFileSync(path.join(OUT_DIR, 'course.json'), jsonText, 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'course-data.js'), jsText, 'utf8');
}

console.log(`校验通过：${stages.length} 个阶段，原目录 ${rawCount} 讲 → 合并后 ${lessonCount} 课`);
console.log(`  合并课 ${mergedCount} 个（减少 ${rawCount - lessonCount} 讲），自测题 ${quizCount} 道`);
for (const s of stages) {
  const merged = s.lessons.filter((l) => l.from.length > 1).length;
  console.log(`  阶段 ${s.no} ${s.title}：${s.raw.length} 讲 → ${s.lessons.length} 课（合并 ${merged} 组）`);
}
if (CHECK_ONLY) console.log('  --check 模式：未写文件');
else console.log('  已生成 course.json 与 data/course-data.js');

const teachTotal = lessonCount * TEACH_KEYS.length;
const teachMiss = missingTeach.length;
console.log(`  讲课闭环字段：${teachTotal - teachMiss}/${teachTotal} 就绪（缺 ${teachMiss} 处）`);
if (deepStats.length) {
  const total = deepStats.reduce((a, d) => a + d.len, 0);
  const byStage = {};
  for (const d of deepStats) byStage[d.stage] = (byStage[d.stage] || 0) + 1;
  console.log(`  详细讲解：${deepStats.length}/${lessonCount} 课已补，合计 ${total} 字，`
    + `平均 ${Math.round(total / deepStats.length)} 字/课`);
  console.log('  覆盖分布：' + Object.entries(byStage).map(([k, v]) => `阶段${k}:${v}课`).join(' '));
}
if (diagramStats.length) {
  const seqN = diagramStats.filter((d) => d.kind === 'seq').length;
  const treeN = diagramStats.filter((d) => d.kind === 'tree').length;
  const stateN = diagramStats.filter((d) => d.kind === 'state').length;
  const stepN = diagramStats.reduce((a, d) => a + d.steps, 0);
  const byStage = {};
  for (const d of diagramStats) byStage[d.stage] = (byStage[d.stage] || 0) + 1;
  console.log(`  图解：${diagramStats.length}/${lessonCount} 课已配图（时序图 ${seqN} · 容器树 ${treeN} · 状态机 ${stateN}），`
    + `共 ${stepN} 个可点击步骤`);
  console.log('  配图分布：' + Object.entries(byStage).map(([k, v]) => `阶段${k}:${v}课`).join(' '));
}
if (clsStats.length) {
  const klassTotal = clsStats.reduce((a, d) => a + d.klass, 0);
  const byStage = {};
  for (const d of clsStats) byStage[d.stage] = (byStage[d.stage] || 0) + 1;
  console.log(`  进程/类速查：${clsStats.length}/${lessonCount} 课已补，共 ${klassTotal} 个类（平均 `
    + `${(klassTotal / clsStats.length).toFixed(1)} 个/课）`);
  console.log('  速查分布：' + Object.entries(byStage).map(([k, v]) => `阶段${k}:${v}课`).join(' '));
}
if (teachMiss) {  const byStage = {};
  for (const m of missingTeach) {
    const sid = m.split('.')[0].split('-')[0];
    byStage[sid] = (byStage[sid] || 0) + 1;
  }
  console.log('  待重写分布：' + Object.entries(byStage).map(([k, v]) => `${k}:${v}`).join(' '));
}
