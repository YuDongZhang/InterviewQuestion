const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../../public/car-framework/data/stage4.json');
const stage = JSON.parse(fs.readFileSync(file, 'utf8'));
const l = stage.lessons.find((x) => x.id === 's4-01');
if (!l) throw new Error('s4-01 not found');

const fix = (s) => s
  .replace(/五道转译/g, '六次转译')
  .replace(/五层链路图/g, '七层链路图')
  .replace(/五层链路/g, '七层链路')
  .replace(/完整五层/g, '完整七层')
  .replace(/这五条不要一起跑/g, '这些命令不要一起跑');

l.hook = fix(l.hook);
l.goal = fix(l.goal);
l.task = fix(l.task);
l.recap = l.recap.map(fix);
l.code.title = '七层链路，分层验证命令';
l.code.note = fix(l.code.note);
l.deep.forEach((d) => { d.p = fix(d.p); });

l.points[0] = '完整七层，从上往下：触摸屏 / 触摸 IC 把电容变化判成一次按下 → 内核 input 驱动把坐标、压力、时间戳写成 input_event 塞进 /dev/input/eventX → EventHub 读取并做设备发现（热插拔也归它管）→ InputReader 把原始事件映射成 KeyEvent/MotionEvent（涉及坐标变换、多指、去抖）→ InputDispatcher 按焦点与窗口区域选目标并投递 → InputChannel 通过一对 socket 送进 App 进程 → ViewRootImpl 收到后通过 DecorView 向 View 树分发。每一层的输入输出格式都不同，这是排查时定位层次的基础。';

l.steps = [
  { t: '触摸 IC 判成按下，驱动写成 input_event', d: '电容变化超过阈值，触摸 IC 拉中断；内核驱动把坐标、压力、时间戳写成 input_event 塞进 /dev/input/eventX。' },
  { t: 'EventHub 从 /dev/input 读出 RawEvent', d: 'EventHub 打开设备节点、读取原始事件，并负责设备热插拔的发现与移除。' },
  { t: 'InputReader 翻译成 NotifyMotionArgs', d: '把原始码翻译成 KeyEvent/MotionEvent 语义，做坐标变换、多指合成、去抖。' },
  { t: 'InputDispatcher 选目标窗口', d: '按焦点窗口与触摸区域决定事件给谁，并负责超时检测（超时就是 ANR 的来源之一）。' },
  { t: 'InputChannel 跨进程送进 App', d: '通过一对 socket 把事件送到应用侧，App 的 InputEventReceiver 收下。注意这里不是 Binder。' },
  { t: 'ViewRootImpl 分发到 View 树', d: 'ViewRootImpl 收到后交给 DecorView，再沿 View 树 dispatchTouchEvent 逐层下传，最后到 onClick。' },
];

l.diagram = {
  kind: 'seq',
  title: '一次触摸走过七层：六次转译，谁把坐标交给谁',
  steps: [
    { label: '触摸 IC 判成按下，拉中断', detail: '电容变化超过阈值，触摸 IC 把物理变化判成一次按下，通知内核。', from: 0, to: 1 },
    { label: '驱动写成 input_event', detail: '内核 input 驱动把坐标、压力、时间戳写进 /dev/input/eventX。', from: 1, to: 2 },
    { label: 'EventHub 读出 RawEvent', detail: 'EventHub 打开设备节点、读取原始事件，也负责热插拔发现。', from: 2, to: 3 },
    { label: 'InputReader 翻成 NotifyMotionArgs', detail: '做坐标变换、多指合成、去抖，把原始码翻译成系统语义。', from: 3, to: 4 },
    { label: 'InputDispatcher 选目标窗口', detail: '按焦点窗口与触摸区域选择目标，并做超时检测。', from: 4, to: 5 },
    { label: 'InputChannel 送进 App，View 树分发', detail: 'socketpair 跨进程送出 MotionEvent，ViewRootImpl 再逐层分发到 onClick。', from: 5, to: 6 },
  ],
  actors: ['触摸屏 / IC', '内核 input 驱动', 'EventHub', 'InputReader', 'InputDispatcher', 'InputChannel', 'App / View 树'],
};

// 深度文里的一句话模型补上触摸 IC，避免“七层”却从内核讲起
l.deep.forEach((d) => {
  d.p = d.p.replace('完整七层，从上往下：内核', '完整七层，从上往下：触摸屏 / IC 判成按下 → 内核');
  d.p = d.p.replace('**第 1 步 · 内核驱动上报 input_event**', '**第 1 步 · 触摸 IC 判成按下，驱动写成 input_event**');
});

// 结构卡也换成同一套六步标签，避免和上面的动画打架
const nest = l.deep.find((d) => d.nest && d.nest.nodes);
if (nest) {
  const labels = [
    '1. 触摸 IC 判成按下，驱动写成 input_event',
    '2. EventHub 读出 RawEvent',
    '3. InputReader 翻译成 NotifyMotionArgs',
    '4. InputDispatcher 选目标窗口',
    '5. InputChannel 跨进程送进 App',
    '6. ViewRootImpl 分发到 View 树',
  ];
  nest.nest.nodes.filter((n) => /^st\d/.test(n.id)).forEach((n, i) => { if (labels[i]) n.label = labels[i]; });
}

fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('patched s4-01:', l.diagram.actors.length, 'actors', l.diagram.steps.length, 'steps');
