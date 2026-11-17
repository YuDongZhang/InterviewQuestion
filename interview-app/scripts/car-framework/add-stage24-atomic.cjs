// 阶段 24 追加：车控服务原子化（可重复执行，已存在则跳过）。
const fs = require('fs');
const path = require('path');
const DATA = path.resolve(__dirname, '../../public/car-framework/data/stage24.json');
const stage = JSON.parse(fs.readFileSync(DATA, 'utf8'));

if (stage.lessons.some((l) => l.id === 's24-11')) {
  console.log('s24-11 已存在，跳过');
  process.exit(0);
}

const lesson = {
  id: 's24-11',
  title: '车控服务原子化：从 CarService 到 AI Agent 可调用接口',
  from: [11],
  level: '高阶',
  minutes: 30,
  hook: '语音助手说「把空调调到 24 度」，背后要跨语音、Agent、车控服务、VHAL 四层。上层不该直接碰 CarService 的属性 ID，更不该碰 CAN 信号，需要的是一组稳定、可授权、可重试的原子接口。',
  scene: '语音 Agent 要控制空调、车窗、座椅加热。直接调 CarPropertyManager 时，属性 ID 随平台变化，权限与驾驶状态也没人管，三个应用并发还会互相覆盖。你要设计一层原子能力接口。',
  analogy: '像餐厅点菜：Agent 是顾客，原子接口是菜单，CarService 是后厨，CAN 是供应链。菜单只写菜名、口味、价格，不能把后厨的锅碗瓢盆全暴露给顾客。',
  goal: '能说清原子能力的四要素；能设计「能力名 + schema + 权限 + 超时/幂等」的接口；能处理驾驶限制、并发互斥与调用可观测。',
  terms: [
    { k: '原子能力', v: '语义单一、可组合、可重试的车控接口，如「设置某分区温度」，而不是「写某个属性 ID」。' },
    { k: '能力注册', v: '把服务名、版本、参数 schema、权限与错误码注册到统一目录，供 Agent 发现。' },
    { k: '调用链', v: 'Agent → Binder/AIDL → 车控服务 → CarService/VHAL → CAN/以太网。' },
  ],
  points: [
    '原子接口四要素：语义单一、参数 schema、权限声明、超时与幂等；缺一项就不适合给 Agent 调用。',
    '不要直接暴露 CarPropertyManager 的属性 ID：上层依赖能力名与版本，平台差异由车控服务内部消化。',
    '权限要叠三层：应用权限、用户 profile、驾驶状态（UXR）；安全相关车控还要二次确认。',
    '并发要串行化或按优先级互斥：多个应用同时调空调/车窗，不能最后写入者覆盖安全策略。',
    '每次调用留 trace id、耗时、结果码与失败原因，Agent 才能决定重试、降级还是向用户解释。',
  ],
  steps: [
    { t: '列原子能力', d: '按用户语义列能力：调温、风量、车窗、座椅加热；一个能力只做一件事。', from: 0, to: 1 },
    { t: '定 schema 与错误码', d: '定义参数类型、范围、单位、默认值与错误码，版本化后冻结兼容。', from: 1, to: 2 },
    { t: '接 CarService', d: '车控服务内部把能力映射到属性/CAN，处理平台差异，不把属性 ID 漏给上层。', from: 2, to: 3 },
    { t: '加权限与限流', d: '校验应用权限、用户 profile、UXR 与驾驶状态，敏感操作加二次确认。', from: 3, to: 4 },
    { t: '回传与观测', d: '返回结果码、耗时与 trace id；失败要可重试或可降级，并记录调用链。', from: 4, to: 0 },
  ],
  code: {
    title: '看车控服务、Binder 调用与 UXR',
    body: `# 1) 当前车控服务与属性
adb shell service list | grep -i car
adb shell dumpsys car_service | grep -i property | head -20

# 2) Binder 调用耗时（高频车控要关注）
adb shell dumpsys binder_calls_stats | grep -i car | head -20

# 3) 原子接口的 AIDL 定义（示意）
# frameworks/base/packages/Car/.../ICarControlService.aidl
interface ICarControlService {
  CapabilityResult setHvacTemperature(int zone, float celsius);
}

# 4) 驾驶状态限制
adb shell dumpsys car_service | grep -iE "uxr|driving" | head -10

# 5) 失败调用与错误码
adb shell logcat -d | grep -iE "CarControl|capability" | tail -20`,
    note: '面试里先讲「能力名与 schema」，再讲权限与 UXR，最后讲并发与可观测，顺序就是接口设计顺序。',
  },
  car: '座舱语音助手、AI Agent、手机端远程车控都会走这层。车控服务要屏蔽平台差异：同一句「调温」在 8155 与 8295 上映射的属性可能不同，但能力名与参数不能变。失败时给 Agent 明确错误码，例如权限不足、行车受限、执行超时，Agent 才能选择解释、降级或让用户确认。',
  pitfalls: [
    '把 CarPropertyManager 的属性 ID 直接当 API，平台一换就全改。',
    '没有幂等与超时，Agent 重试一次就重复开窗或重复调温。',
    '绕过 UXR 与用户 profile，行车中也能执行被限制的车控。',
  ],
  quiz: [
    { q: '原子能力接口的四要素是什么？', o: ['语义、schema、权限、超时/幂等', '界面、动画、颜色、字体', 'CPU、GPU、内存、IO'], a: 0, w: '四要素缺一项就不适合给 Agent 调用。' },
    { q: '为什么不能把属性 ID 直接暴露给上层？', o: ['平台差异会让接口不稳定', '属性 ID 太长', 'Binder 不支持'], a: 0, w: '能力名与 schema 才能跨平台稳定。' },
  ],
  task: '设计三个车控原子能力（调温、车窗、座椅加热），写出方法签名、参数范围、权限、错误码与失败降级策略。',
  recap: ['原子接口 = 语义 + schema + 权限 + 超时/幂等。', '上层依赖能力名，不依赖属性 ID。', '并发、UXR、可观测三项决定能不能量产。'],
  diagram: {
    kind: 'seq',
    title: '车控服务原子化：从 CarService 到 AI Agent 可调用接口',
    actors: ['AI Agent', '原子能力层', 'CarService', 'VHAL', 'CAN/以太网'],
    steps: [
      { label: '列原子能力', detail: '按用户语义列能力，一个能力只做一件事。', from: 0, to: 1 },
      { label: '定 schema 与错误码', detail: '参数类型、范围、单位、默认值与错误码版本化。', from: 1, to: 2 },
      { label: '接 CarService', detail: '能力映射到属性/CAN，平台差异在内部消化。', from: 2, to: 3 },
      { label: '加权限与限流', detail: '应用权限、用户 profile、UXR、二次确认。', from: 3, to: 4 },
      { label: '回传与观测', detail: '结果码、耗时、trace id，失败可重试或降级。', from: 4, to: 0 },
    ],
  },
  deep: [
    { h: '原子化的边界', p: '原子能力不是把每个属性都包一层，而是按用户语义切：调温是「设置某分区目标温度」，不是「写 HVAC_TEMPERATURE_SET」。能力内部可以组合多个属性与 CAN 信号，对外只暴露一个稳定方法。schema 要写清类型、范围、单位、默认值与版本；能力名一旦发布就冻结，平台差异通过内部适配层消化。这样 Agent 不需要知道 8155 与 8295 的属性差异，也不需要知道 CAN 帧长什么样。' },
    { h: '权限、profile 与 UXR', p: '一次车控调用至少过三道门：应用是否有权限、当前用户 profile 是否允许、车辆状态是否允许。UXR 在行车中会限制部分操作，安全相关车控（车窗、车门、后备箱）还要二次确认。权限不能只查 manifest，还要看用户是否登录、是否儿童 profile、是否代驾模式。失败要返回可区分的错误码，而不是统一「失败」，否则 Agent 只能反复重试。' },
    { h: '并发、幂等与可观测', p: '多个应用同时调同一个能力，必须有串行化或优先级：安全相关请求优先，普通请求排队，冲突时返回明确冲突码。每个能力要定义幂等语义，例如「设置温度」天然幂等，「切换车窗」要带目标状态而不是 toggle。可观测包括 trace id、调用方、耗时、结果码与失败原因；没有这些，Agent 无法判断该重试、降级还是向用户解释，售后也无法复盘。落地时先把能力目录、schema 校验、权限矩阵与错误码四件事做成模板，再谈 Agent 编排；否则每接一个能力都要重新定义接口，规模化会失控，测试也无法复用。接口评审还要拉上安全、法务与座舱产品，确认哪些能力允许被语音/远程调用，哪些只能车内确认。' },
  ],
  source: {
    ver: 'AOSP 13+（CarService 以 vendor 树为准）',
    files: [
      'packages/services/Car/car-lib/src/android/car/hardware/CarPropertyManager.java',
      'packages/services/Car/service/src/com/android/car/CarService.java',
      'hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal',
    ],
    keys: ['CarPropertyManager', 'CarService', 'VehicleHal'],
    hint: '原子能力层通常由车厂/Tier1 自研，AOSP 只提供 CarService 与 VHAL 的底座。',
  },
  practice: {
    cmds: ['adb shell service list | grep -i car', 'adb shell dumpsys car_service | grep -i property | head -10', 'adb shell dumpsys car_service | grep -iE "uxr|driving" | head -10'],
    expect: ['car', 'property'],
    goal: '能列出车控服务、当前属性与 UXR 状态，说明原子能力层要屏蔽哪些差异。',
  },
};

stage.lessons.push(lesson);
stage.raw = stage.raw || [];
stage.raw.push({ no: 11, title: '十一、车控服务原子化：从 CarService 到 AI Agent 可调用接口' });
stage.subtitle = stage.subtitle + ' / 车控服务原子化 / AI Agent 接口';
fs.writeFileSync(DATA, JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('stage24 追加 s24-11，当前', stage.lessons.length, '课');
