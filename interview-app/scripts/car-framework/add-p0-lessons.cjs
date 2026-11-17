// P0 三课：座舱互联 / Agent 工程化 / 音频全链路。幂等追加，不改已有课。
const fs = require('fs');
const path = require('path');

function add(stageNo, lesson, rawTitle, subtitleSuffix) {
  const file = path.resolve(__dirname, '../../public/car-framework/data/stage' + stageNo + '.json');
  const stage = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (stage.lessons.some((l) => l.id === lesson.id)) {
    console.log('stage' + stageNo, lesson.id, '已存在，跳过');
    return;
  }
  stage.lessons.push(lesson);
  stage.raw = stage.raw || [];
  stage.raw.push({ no: rawTitle.no, title: rawTitle.title });
  if (!stage.subtitle.includes(subtitleSuffix)) stage.subtitle += ' / ' + subtitleSuffix;
  fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
  console.log('stage' + stageNo, '追加', lesson.id, '当前', stage.lessons.length, '课');
}

const link = {
  id: 's9-36',
  title: '座舱互联三套协议：CarPlay、HiCar、CarLink 怎么接',
  from: [51],
  level: '高阶',
  minutes: 33,
  hook: 'CarPlay、HiCar、CarLink 都是手机投屏，但认证、链路、权限与输入回注完全不同。只会 scrcpy，接到量产互联项目连认证门槛都过不去。',
  scene: '同一台车机要同时支持 iPhone 的 CarPlay、华为的 HiCar、安卓多品牌的 CarLink。三套协议栈共存后，出现连接慢、投屏黑边、触摸错位、切换手机后断连。',
  analogy: '像三个国家的插座：功能都是供电，但插头、电压、认证标准不同。车机要做的是统一插座面板（LinkService），而不是给每个国家单独拉一根线。',
  goal: '能说清三套协议的发现、鉴权、投屏、输入四段差异；能设计统一的 LinkService 抽象；能定位连接、黑边、触摸错位与认证失败。',
  terms: [
    { k: 'CarPlay', v: 'Apple 的手机-车机互联，需 MFi 认证；无线走蓝牙配对 + Wi-Fi，投屏走 AirPlay/H.264。' },
    { k: 'HiCar', v: '华为的手机-车机互联，依赖华为生态与分布式能力，蓝牙发现 + Wi-Fi 投屏。' },
    { k: 'CarLink', v: 'ICCOA 国内车联标准，覆盖多品牌安卓手机，核心在发现、鉴权与投屏协议兼容。' },
  ],
  points: [
    '三套协议都分四段：发现与配对、鉴权与认证、投屏编码、触摸与音频回注；差别在认证体系与链路参数，不在「能不能投」。',
    'CarPlay 不是装个 APK 就能用：MFi 认证、AirPlay 证书、无线频段与蓝牙配对都有硬门槛，认证周期要以月计。',
    'HiCar 依赖华为侧 SDK 与审核，蓝牙发现后切 Wi-Fi，权限与能力受华为生态约束，不能照搬 CarPlay 流程。',
    'CarLink 走 ICCOA 标准，多品牌安卓手机兼容是关键；同一套代码要处理不同厂商的发现广播、编码能力与权限差异。',
    '车机侧必须抽象 LinkService：统一会话状态机、音视频通路、触摸回注、音频焦点与断连恢复，三套协议只做适配器。',
  ],
  steps: [
    { t: '识别手机与协议', d: '按 USB/蓝牙/Wi-Fi 发现结果判断走 CarPlay、HiCar 还是 CarLink。', from: 0, to: 1 },
    { t: '建链与鉴权', d: '完成配对、证书/密钥校验与能力协商，失败要给出可区分错误码。', from: 1, to: 2 },
    { t: '起投屏编码', d: '协商分辨率、编码格式与帧率，建虚拟屏与编码器，处理黑边与旋转。', from: 2, to: 3 },
    { t: '输入与音频回注', d: '触摸坐标按屏幕矩阵变换后注入，音频走独立焦点与路由。', from: 3, to: 4 },
    { t: '断连与认证', d: '处理拔线、切手机、休眠唤醒；认证问题按抓包与日志逐项闭环。', from: 4, to: 0 },
  ],
  actors: ['手机', 'LinkService', 'MediaProjection', 'InputManager', 'AudioFlinger'],
  code: {
    title: '互联问题的五条排查命令',
    body: `# 1) 看三套互联应用与服务是否在跑
adb shell pm list packages | grep -iE "carplay|hicar|carlink|link"
adb shell dumpsys activity services | grep -iE "carplay|hicar|carlink|link"

# 2) 看投屏会话与虚拟屏
adb shell dumpsys media.projection | head -40
adb shell dumpsys display | grep -iE "virtual|projection" | head -20

# 3) 看触摸注入与坐标
adb shell dumpsys input | grep -iE "touch|inject" | head -20
adb shell getevent -lt /dev/input/event* | head -30

# 4) 看音频焦点与路由
adb shell dumpsys audio | grep -iE "focus|route|device" | head -30

# 5) 抓互联日志
adb logcat -s CarPlay HiCar CarLink LinkService | head -80`,
    note: '面试按「发现→鉴权→投屏→输入/音频→断连」讲，再讲 LinkService 抽象；不要只说「用 CarPlay SDK 接一下」。',
  },
  car: '岚图、 中电金信等岗位把 CarPlay/CarLink/HiCar 写成独立模块，要求认证、平台化、Crash/ANR 治理与多手机兼容。车机量产要处理无线干扰、Wi-Fi 信道、USB 热插拔、休眠唤醒与多用户切换；认证问题通常要抓协议包、车机日志与手机侧日志三方对齐。',
  pitfalls: [
    '把 CarPlay 当普通投屏，忽略 MFi 认证与 AirPlay 证书。',
    '三套协议各写一套会话管理，切换手机后状态机互相踩。',
    '触摸直接透传坐标，不做屏幕矩阵与旋转变换，导致错位。',
    '只看车机日志，不抓手机侧与空口，认证失败无法闭环。',
  ],
  quiz: [
    { q: 'CarPlay 量产的硬门槛是什么？', o: ['MFi 认证与 AirPlay 证书', '只要安卓 APK', '只需要蓝牙'], a: 0, w: 'CarPlay 需要 MFi 认证与 AirPlay 证书。' },
    { q: '三套协议最应该统一抽象的是哪一层？', o: ['LinkService 会话与音视频/输入通路', '手机桌面', '应用图标'], a: 0, w: '协议做适配器，会话与通路统一到 LinkService。' },
  ],
  deep: [
    { h: '三套协议的认证与生态差异', p: 'CarPlay 是 Apple 闭环：MFi 认证、AirPlay 证书、无线配对流程都由 Apple 定义，车机厂商要过认证实验室，周期长、改动受约束。HiCar 是华为生态：手机侧能力通过华为 SDK 暴露，车机要接华为的发现与鉴权流程，权限与能力清单由华为审核。CarLink 走 ICCOA 标准，目标是多品牌安卓手机互通，但不同厂商在发现广播、编码能力、权限弹窗上仍有差异。三套协议不能共用一套鉴权代码，只能共用会话模型。' },
    { h: '投屏链路与输入回注', p: '投屏本质是「手机编码 → 车机解码 → 虚拟屏显示」。CarPlay 走 AirPlay，HiCar/CarLink 多走私有或标准投屏协议，编码常见 H.264/HEVC。车机侧用 MediaProjection 或厂商虚拟屏承载画面，再按分辨率、DPI、旋转做矩阵变换。触摸回注不是把坐标直接塞给 InputManager：要先从车机屏幕坐标映射到手机屏幕坐标，处理状态栏、黑边、缩放与多指 id，再通过协议通道回传手机。音频则要单独建焦点与路由，避免导航播报被媒体压掉。' },
    { h: 'LinkService 抽象与量产问题', p: 'LinkService 应该统一四件事：连接状态机（发现/配对/鉴权/投屏/断开）、会话能力协商（分辨率/编码/音频通道）、输入通道（触摸/按键/旋钮）、音频焦点与路由。三套协议只实现适配器，不各自管理 Activity 与音频。量产常见问题包括：Wi-Fi 2.4G 干扰导致花屏、USB 热插拔后会话未释放、休眠唤醒后虚拟屏未重建、切换手机后旧会话残留、认证失败缺少可读错误码。每个问题都要能落到「哪一段、哪条日志、哪个状态」。' },
  ],
  source: { ver: 'AOSP 13+（互联协议栈多为 vendor/第三方 SDK）', files: ['frameworks/base/media/java/android/media/projection/MediaProjection.java', 'frameworks/base/services/core/java/com/android/server/input/InputManagerService.java', 'frameworks/av/services/audioflinger/'], keys: ['ActivityManagerService', 'InputManagerService', 'AudioFlinger'], hint: 'CarPlay/HiCar/CarLink 协议栈不在 AOSP，AOSP 侧看投屏、输入与音频的承载点。' },
  practice: {
    cmds: ['adb shell pm list packages | grep -iE "carplay|hicar|carlink|link"', 'adb shell dumpsys media.projection 2>&1 | head -20', 'adb shell dumpsys audio 2>&1 | grep -iE "focus|route" | head -15'],
    expect: ['package', 'MediaProjection', 'focus'],
    goal: '能列出互联应用、读到投屏会话与音频焦点路由。',
  },
  official: {
    t: '三套互联协议的官方边界',
    p: [
      'CarPlay 由 Apple 定义，量产必须过 MFi 认证并使用 AirPlay 证书；无线 CarPlay 依赖蓝牙配对与 Wi-Fi 链路。',
      'HiCar 由华为定义，车机侧通过华为 SDK 接入，能力清单与审核由华为控制。',
      'CarLink 由 ICCOA 推动，目标是多品牌安卓手机互通；标准给出框架，厂商实现仍有差异。',
      '三套协议都涉及投屏编码、触摸回注与音频通道，车机侧应统一到 LinkService 抽象。',
    ],
    u: 'https://developer.apple.com/carplay/',
  },
  gap: {
    t: '车机 LinkService 的量产抽象',
    p: [
      '统一会话状态机：DISCOVERED / PAIRING / AUTHED / PROJECTING / SUSPENDED / DISCONNECTED。',
      '统一能力协商：分辨率、DPI、编码、帧率、音频通道、触摸协议。',
      '统一异常：认证失败、链路超时、黑屏、花屏、触摸错位、音频被抢占。',
      '面试落点：能画出三套协议适配器 + 一个 LinkService 的架构图，比背协议名更有说服力。',
    ],
    u: 'https://www.iccoa.org.cn/',
  },
  recap: ['三套协议都分发现、鉴权、投屏、输入四段。', 'CarPlay 要 MFi 认证，HiCar 受华为生态约束，CarLink 多品牌兼容。', '车机侧统一 LinkService，协议只做适配器。'],
  task: '画一张 CarPlay/HiCar/CarLink 共存架构图，标出 LinkService 的状态机、能力协商、输入与音频通道，并列出三类认证失败原因。',
};

const agent = {
  id: 's24-12',
  title: '座舱 Agent 工程化：意图、工具调用与多轮兜底',
  from: [12],
  level: '高阶',
  minutes: 32,
  hook: '接了大模型不等于能做座舱 Agent：用户说「有点冷」，系统要拆成调温、风量、座椅加热，还要在权限不足、行车受限、工具超时时给出可解释的兜底。',
  scene: '语音助手接入大模型后，用户说「我有点冷，副驾调高两度，再放点轻音乐」。要同时调车控与媒体，副驾无人、行车状态受限、音乐服务超时，三个问题一起出现。',
  analogy: '像餐厅服务员：先听懂几个人、点什么菜，再拆单下单，遇到缺菜要换菜或说明，不能把整桌单子一起退掉。',
  goal: '能把自然语言拆成结构化意图与槽位；能把工具目录与 s24-11 原子能力对齐；能处理多工具编排、权限校验、多轮上下文与失败兜底。',
  terms: [
    { k: '意图与槽位', v: '意图是用户要做什么，槽位是执行所需参数，如分区、温度、媒体类型。' },
    { k: '工具调用', v: 'Agent 按 schema 选择原子能力并传参，车控/导航/媒体都通过工具目录暴露。' },
    { k: '兜底', v: '澄清、拒绝、降级、转人工四类策略，保证失败时用户能听懂、系统可恢复。' },
  ],
  points: [
    '意图识别先输出结构化结果：intent、slots、confidence、missing_slots，不能直接把自然语言丢给执行层。',
    '工具目录用 JSON Schema 描述参数、范围、单位、权限与错误码，与 s24-11 的原子能力一一对应。',
    '多工具编排要定义依赖与事务边界：调温失败不能回滚已播放的音乐，媒体失败也不该阻止安全相关车控。',
    '权限、用户 profile、UXR 在调用前统一校验；安全相关车控必须二次确认，不能只靠模型判断。',
    '多轮上下文只保留必要状态，敏感信息不入日志；每次调用留 trace id，失败要能解释、重试或降级。',
  ],
  steps: [
    { t: '解析意图', d: '把自然语言拆成 intent、slots、置信度与缺失槽位，先澄清再执行。', from: 0, to: 1 },
    { t: '匹配工具', d: '按工具目录与 schema 选择原子能力，校验参数范围与单位。', from: 1, to: 2 },
    { t: '权限与编排', d: '校验权限、profile、UXR；按依赖顺序编排多工具，划清事务边界。', from: 2, to: 3 },
    { t: '执行与兜底', d: '处理超时、冲突、部分失败；按澄清/拒绝/降级/转人工四类策略收口。', from: 3, to: 4 },
    { t: '回传与学习', d: '返回结果码、trace id 与可解释文案；沉淀失败样本用于评测。', from: 4, to: 0 },
  ],
  actors: ['语音/LLM', 'Agent 编排', '工具目录', 'CarService', '媒体服务'],
  code: {
    title: 'Agent 工具目录与调用链',
    body: `# 1) 工具 schema（示意）：与 s24-11 原子能力对齐
{
  "name": "set_hvac_temperature",
  "params": { "zone": "DRIVER|PASSENGER|REAR", "celsius": {"min": 16, "max": 32} },
  "permission": "car.control.hvac",
  "timeout_ms": 3000,
  "idempotent": true
}

# 2) 调用前校验驾驶状态
adb shell dumpsys car_service | grep -iE "uxr|driving" | head -10

# 3) 看语音/Agent 服务
adb shell dumpsys activity services | grep -iE "voice|assistant|agent" | head -20

# 4) 抓编排日志
adb logcat -s Agent Intent ToolCall | head -80

# 5) 看车控执行结果
adb shell dumpsys car_service | grep -iE "property|hvac" | head -20`,
    note: '面试先讲「意图→工具→权限→编排→兜底」，再讲大模型；只讲 prompt 不讲工具 schema，会被追问怎么保证车控安全。',
  },
  car: '座舱语音助手、AI 助手、手机远程车控都会走 Agent 编排。车控是安全相关能力，必须受 UXR、用户 profile 与权限三重约束；大模型可能产生不存在的工具或越界参数，执行层必须再做 schema 校验。端侧模型可做意图与简单工具调用，复杂任务走云端，但要设计断网降级与隐私边界。',
  pitfalls: [
    '让大模型直接生成属性 ID 或 CAN 信号，绕过原子能力层。',
    '多工具执行没有事务边界，媒体失败把车控回滚。',
    '只做成功路径，没有澄清、拒绝、降级与转人工。',
    '把对话原文与敏感参数全量写日志。',
  ],
  quiz: [
    { q: 'Agent 调用车控前必须校验什么？', o: ['权限、用户 profile 与 UXR', '屏幕分辨率', '字体大小'], a: 0, w: '车控是安全相关能力，三层校验缺一不可。' },
    { q: '多工具编排为什么要划事务边界？', o: ['避免一个工具失败回滚全部动作', '为了减少日志', '为了让模型更快'], a: 0, w: '车控与媒体应独立收口，部分失败不能整体回滚。' },
  ],
  deep: [
    { h: '意图与槽位', p: '座舱 Agent 的第一步不是调用模型，而是把用户话术转成可执行结构：intent、slots、confidence、missing_slots。比如「有点冷」没有明确分区与温度，应该先追问或使用默认策略；「副驾调高两度」要解析出 PASSENGER、当前温度 +2、单位摄氏度。槽位要有类型、范围、单位与默认值，缺失时澄清，冲突时让用户确认。置信度低时不要猜，尤其是车窗、车门、后备箱这类安全相关能力。' },
    { h: '工具调用与 schema', p: '工具目录是 Agent 与车控服务之间的合同：每个工具要有 name、参数 schema、权限、超时、幂等语义与错误码。schema 要与 s24-11 的原子能力一一对应，不能把 CarPropertyManager 的属性 ID 直接暴露给模型。执行层要做二次校验：模型给的 zone 是否合法、温度是否越界、当前 UXR 是否允许。工具返回要结构化，成功给结果，失败给错误码与可解释原因，Agent 才能决定重试、降级还是向用户说明。' },
    { h: '多轮、兜底与可观测', p: '多轮上下文只保留任务必要状态：当前意图、已确认槽位、已执行工具、失败原因。不要把所有对话原文与账号信息塞进上下文。兜底分四类：信息不足要澄清；权限/行车状态不允许要拒绝并解释；工具超时或部分失败要降级，比如只调温不启动座椅；复杂问题转人工或引导到设置页。每次调用留 trace id、工具名、耗时、结果码与调用方，才能做评测、回放与线上问题定位。评测集要覆盖否定、指代、多人同时说话与安全相关表达，模型升级前先跑回归，不能拿用户当测试。' },
  ],
  source: { ver: 'AOSP 13+（Agent 层多为车厂/语音供应商自研）', files: ['packages/services/Car/car-lib/src/android/car/hardware/CarPropertyManager.java', 'packages/services/Car/service/src/com/android/car/CarService.java'], keys: ['CarService', 'CarPropertyService', 'ActivityManagerService'], hint: 'Agent 编排不在 AOSP，落地时对接 CarService 的原子能力与 Android 的语音/媒体服务。' },
  practice: {
    cmds: ['adb shell dumpsys car_service | grep -iE "uxr|driving" | head -10', 'adb shell dumpsys activity services | grep -iE "voice|assistant|agent" | head -10', 'adb logcat -s Agent Intent ToolCall 2>&1 | head -20'],
    expect: ['uxr', 'voice', 'Agent'],
    goal: '能读出 UXR 状态、找到语音/Agent 服务，并抓到一次工具调用日志。',
  },
  official: {
    t: '座舱 Agent 的能力边界',
    p: [
      'Agent 的工具调用必须经过权限、用户 profile 与驾驶状态校验，安全相关车控还要二次确认。',
      '工具 schema 要版本化，参数范围、单位、默认值与错误码写清楚，模型不能绕过执行层校验。',
      '多轮上下文只保留任务必要状态；敏感信息不入日志，端云协同要明确数据边界。',
      '失败要有澄清、拒绝、降级、转人工四类兜底，不能只返回「执行失败」。',
    ],
    u: 'https://developer.android.com/automotive',
  },
  gap: {
    t: '座舱 Agent 的量产评测',
    p: [
      '建意图/槽位评测集：覆盖口音、省略、指代、否定、多意图与安全相关表达。',
      '建工具调用评测：参数越界、权限不足、UXR 限制、超时、部分失败、重复调用。',
      '线上留 trace 与失败样本，按周回放；模型升级前先跑回归，不拿用户当测试。',
      '面试落点：能说清「怎么证明 Agent 不会乱开车控」，比会调 API 更重要。',
    ],
    u: 'https://developer.android.com/automotive',
  },
  recap: ['意图先结构化，槽位缺失要澄清。', '工具 schema 与原子能力对齐，执行层二次校验。', '多工具划事务边界，失败按四类兜底。'],
  task: '写一份座舱 Agent 工具目录：三个车控 + 两个媒体工具，列 schema、权限、超时、幂等与失败兜底。',
};

const audio = {
  id: 's20-14',
  title: '车载音频全链路：Android Audio → HAL → ALSA → QNX → aDSP',
  from: [14],
  level: '高阶',
  minutes: 35,
  hook: '只会看 audio policy 不够：声音从 App 到扬声器要跨 AudioFlinger、Audio HAL、ALSA、QNX io-audio 与 aDSP 五层，任何一层路由错，表现都是「没声音」或「杂音」。',
  scene: '多音区车型上，导航播报、媒体、后排通话同时进行，出现提示音被压低、后排耳机无声、倒车雷达提示延迟。你要判断问题在焦点、路由、HAL、ALSA 还是 DSP。',
  analogy: '像自来水系统：AudioFlinger 是水厂，AudioPolicy 是调度阀，Audio HAL 是接口，ALSA 是管道阀门，QNX/aDSP 是净水与加压，最后才到水龙头。',
  goal: '能画出 App→AudioTrack→AudioFlinger→AudioPolicy→Audio HAL→ALSA→QNX/aDSP→功放的全链路；能按层用命令定位焦点、路由、通路与 DSP 问题。',
  terms: [
    { k: 'AudioFlinger / AudioPolicy', v: 'AudioFlinger 负责混音与输出，AudioPolicy 决定声音走哪条设备与通路。' },
    { k: 'Audio HAL / ALSA', v: 'Audio HAL 是 Android 与 vendor 的边界，ALSA 的 card/device/pcm/control 是底层通路。' },
    { k: 'QNX io-audio / aDSP', v: 'QNX 侧音频服务管安全域与仪表音频，aDSP 跑低延迟、音效与多音区处理。' },
  ],
  points: [
    '全链路顺序：App→AudioTrack→AudioFlinger→AudioPolicy→Audio HAL→ALSA→QNX io-audio/aDSP→功放→扬声器。',
    'Audio HAL 是边界：audio_policy_configuration.xml 定义设备、路由与混音，HAL 实现决定能不能打开对应 PCM。',
    'ALSA 管 card/device/pcm/control；`/proc/asound`、`tinymix`、`amixer` 能验证通路与增益，不依赖上层日志。',
    'QNX 侧 csd/io-audio 管安全域音频，aDSP 管低延迟与音效；Android 与 QNX 的音频路由要跨系统协商。',
    '定位按层打点：先看焦点与路由，再看 HAL 是否打开 PCM，再看 ALSA 通路，最后看 DSP 状态与功放。',
  ],
  steps: [
    { t: '看焦点与路由', d: 'dumpsys audio 看焦点栈、设备与路由，确认声音应该去哪。', from: 0, to: 1 },
    { t: '看混音与音轨', d: 'dumpsys media.audio_flinger 看 track、线程与输出设备。', from: 1, to: 2 },
    { t: '看 HAL 与配置', d: '核对 audio_policy_configuration 与 HAL 打开的 PCM/设备。', from: 2, to: 3 },
    { t: '看 ALSA 通路', d: '用 /proc/asound、tinymix、amixer 验证 card、pcm、增益与 mute。', from: 3, to: 4 },
    { t: '看 QNX/aDSP', d: '查 io-audio/csd 与 DSP 状态，确认低延迟、音效与多音区处理。', from: 4, to: 0 },
  ],
  actors: ['App/AudioTrack', 'AudioFlinger', 'Audio HAL', 'ALSA', 'QNX/aDSP'],
  code: {
    title: '音频五层定位命令',
    body: `# 1) 焦点、设备与路由
adb shell dumpsys audio | grep -iE "focus|device|route" | head -40

# 2) 混音与音轨
adb shell dumpsys media.audio_flinger | head -60

# 3) 音频策略与配置
adb shell dumpsys media.audio_policy | head -60
adb shell cat /vendor/etc/audio_policy_configuration.xml | head -60

# 4) ALSA 通路
adb shell cat /proc/asound/cards
adb shell tinymix -D 0
adb shell amixer -c 0 controls

# 5) DSP / QNX 侧（平台相关）
adb shell ps -A | grep -iE "io-audio|csd|audiod"
adb logcat -s AudioFlinger AudioPolicyManager AudioHAL | head -80`,
    note: '面试按「焦点→路由→HAL→ALSA→DSP」讲，每层给一条验证命令；不要只说「audio policy 配一下」。',
  },
  car: '多音区要同时处理主驾导航、副驾媒体、后排通话与提示音；主动降噪、AVAS、KTV 还要接 aDSP。车机 audio_policy_configuration 常由 vendor 定制，Android 与 QNX 安全域之间的路由要单独协商。定位「提示音延迟」时先看焦点与 ducking，再看 HAL 打开耗时，最后看 DSP 处理链。',
  pitfalls: [
    '只看 dumpsys audio，不看 AudioFlinger 的 track 与输出线程。',
    'audio_policy_configuration 改了但 HAL 没重新加载，路由不生效。',
    'ALSA 通路 mute 或增益为 0，却在上层反复查焦点。',
    '忽略 QNX/aDSP，安全域音频与 Android 音频抢同一功放。',
  ],
  quiz: [
    { q: 'Android 与 vendor 音频的边界在哪一层？', o: ['Audio HAL', 'Activity', 'SurfaceFlinger'], a: 0, w: 'Audio HAL 是 Android 与 vendor 的接口边界。' },
    { q: '验证 ALSA 通路最直接的命令组合是？', o: ['/proc/asound + tinymix/amixer', 'dumpsys window', 'logcat -s Input'], a: 0, w: 'ALSA 的 card/pcm/control 要看 /proc/asound 与 mixer 工具。' },
  ],
  deep: [
    { h: 'Android 音频栈与多音区', p: 'App 通过 AudioTrack 写入 PCM，AudioFlinger 按线程混音，AudioPolicy 决定输出设备与路由。多音区不是简单调音量：每个音区要有独立设备、独立焦点栈与路由策略，提示音要能 ducking 媒体但不能打断通话。audio_policy_configuration.xml 定义 device port、mix port、route 与 attached devices，vendor 常按车型裁剪。焦点问题看 dumpsys audio 的 focus stack，路由问题看 policy 的 output device 与 patch。' },
    { h: 'HAL、ALSA 与通路验证', p: 'Audio HAL 把 Android 的 stream 映射到 ALSA PCM；HAL 实现通常在 vendor 侧，接口在 hardware/interfaces/audio。ALSA 层看 card、device、pcm、control：/proc/asound/cards 列声卡，/proc/asound/pcm 列出 PCM，tinymix/amixer 看控件与增益。常见故障是 route 配了但 mixer path 没开、PCM 被独占、增益为 0 或 mute。验证顺序是先看 HAL 是否成功 open output stream，再看 ALSA PCM 是否 running，最后看 mixer 控件。' },
    { h: 'QNX io-audio 与 aDSP', p: '一芯双系统座舱里，QNX 管仪表与安全域音频，Android 管信息娱乐；两侧可能共享功放或通过 SPDIF/A2B 连接。QNX 侧 io-audio/csd 管设备与路由，aDSP 跑低延迟、主动降噪、AVAS、音效与多音区混音。Android 侧听到「没声音」不一定是 Android 的问题：要确认 QNX 是否占用功放、DSP 是否报错、跨系统路由是否建立。量产还要看 DSP 负载与温度，音效链路过长会带来延迟。' },
  ],
  source: { ver: 'AOSP 13+ / QNX 7.x（vendor 差异大）', files: ['frameworks/av/services/audioflinger/', 'hardware/interfaces/audio/', 'external/tinyalsa/'], keys: ['AudioFlinger', 'AudioPolicyService', 'AudioRecord'], hint: 'Android 侧看 AudioFlinger/AudioPolicy 与 Audio HAL；ALSA 与 QNX/aDSP 在 vendor 侧。' },
  practice: {
    cmds: ['adb shell dumpsys audio 2>&1 | grep -iE "focus|route" | head -20', 'adb shell dumpsys media.audio_flinger 2>&1 | head -20', 'adb shell cat /proc/asound/cards 2>&1 | head -10'],
    expect: ['focus', 'AudioFlinger', 'card'],
    goal: '能读出焦点/路由、AudioFlinger 输出与 ALSA 声卡列表。',
  },
  official: {
    t: 'Android Audio 与 ALSA 的官方分层',
    p: [
      'Android 音频栈由 AudioTrack/AudioRecord、AudioFlinger、AudioPolicyService 与 Audio HAL 组成，HAL 接口在 hardware/interfaces/audio。',
      'audio_policy_configuration.xml 定义设备、混音端口与路由；修改后要确认 HAL 重新加载。',
      'ALSA 用 card/device/pcm/control 描述硬件，tinyalsa 提供 tinymix/tinypcm 等用户态工具。',
      'QNX 侧 io-audio/csd 与 aDSP 属于 vendor 域，AOSP 文档不覆盖，需以平台文档为准。',
    ],
    u: 'https://source.android.com/docs/core/audio',
  },
  gap: {
    t: '多音区车机的音频定位顺序',
    p: [
      '提示音被压低：先看焦点栈与 ducking，再看 policy 的 strategy 与 volume group。',
      '后排无声：先看音区设备是否 attached，再看 route 与 HAL PCM，最后看 QNX/功放。',
      '倒车雷达延迟：看 HAL open 耗时、DSP 处理链与跨系统路由，不要只查 App。',
      '面试落点：能按五层各给一条命令，并说清「哪层错会表现成什么」。',
    ],
    u: 'https://source.android.com/docs/core/audio',
  },
  recap: ['全链路五层：AudioFlinger、AudioPolicy、Audio HAL、ALSA、QNX/aDSP。', 'HAL 是边界，ALSA 看 card/pcm/control。', '定位按焦点→路由→HAL→ALSA→DSP 逐层打点。'],
  task: '画一张多音区音频全链路图，标出五层、每层一条验证命令，并给出「提示音延迟、后排无声、倒车雷达延迟」三个现象的定位顺序。',
};

for (const l of [link, agent, audio]) {\n  l.diagram = { kind: 'seq', title: l.title, actors: l.actors, steps: l.steps.map((s) => ({ label: s.t, detail: s.d, from: s.from, to: s.to })) };\n}\n\nadd(9, link, { no: 51, title: '五十一、座舱互联三套协议：CarPlay、HiCar、CarLink 怎么接' }, 'CarPlay · HiCar · CarLink');
add(24, agent, { no: 12, title: '十二、座舱 Agent 工程化：意图、工具调用与多轮兜底' }, 'Agent 工程化');
add(20, audio, { no: 14, title: '十四、车载音频全链路：Android Audio → HAL → ALSA → QNX → aDSP' }, '音频全链路 ALSA · QNX · aDSP');
