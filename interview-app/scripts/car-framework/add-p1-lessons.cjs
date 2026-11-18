// P1 三课：QNX 开发实战 / Agent 框架 / 音频 ASoC 驱动。幂等追加。
const fs = require('fs');
const path = require('path');

function add(stageNo, lesson, rawTitle, subtitleSuffix) {
  const file = path.resolve(__dirname, '../../public/car-framework/data/stage' + stageNo + '.json');
  const stage = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (stage.lessons.some((l) => l.id === lesson.id)) {
    console.log('stage' + stageNo, lesson.id, '已存在，跳过');
    return;
  }
  lesson.diagram = {
    kind: 'seq',
    title: lesson.title,
    actors: lesson.actors,
    steps: lesson.steps.map((s) => ({ label: s.t, detail: s.d, from: s.from, to: s.to })),
  };
  stage.lessons.push(lesson);
  stage.raw = stage.raw || [];
  stage.raw.push({ no: rawTitle.no, title: rawTitle.title });
  if (!stage.subtitle.includes(subtitleSuffix)) stage.subtitle += ' / ' + subtitleSuffix;
  fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
  console.log('stage' + stageNo, '追加', lesson.id, '当前', stage.lessons.length, '课');
}

const qnx = {
  id: 's16-19',
  title: 'QNX 开发实战：Neutrino、Momentics 与跨域通信',
  from: [21],
  level: '高阶',
  minutes: 36,
  hook: '只会说 QNX 是微内核不够：岗位要能写资源管理器、配启动脚本、用 Momentics/qcc 编译，还能让 Android 通过 host-server 调过来。',
  scene: '仪表温度服务要跑在 QNX 侧，Android 中控要实时读取；出现服务起不来、路径打不开、跨域调用超时、共享内存踩踏。你要从进程、资源管理器、启动脚本与跨域链路逐层排。',
  analogy: '像一栋双塔楼：QNX 是安全塔，Android 是生态塔，Hypervisor 是地基，host-server 是连廊。塔内 IPC 走通道，跨塔走连廊，不能把两套电梯混用。',
  goal: '能写一个 QNX 资源管理器服务；能用 qcc/Momentics 编译并配启动顺序；能打通 Android↔QNX 的 host-server 调用；能用 slog2/pidin 定位跨域问题。',
  terms: [
    { k: 'Neutrino / procnto', v: 'QNX 微内核与进程管理器合一，负责调度、IPC、路径管理与进程创建。' },
    { k: '资源管理器', v: '用 resmgr_attach 把服务暴露成 /dev/xxx 路径，客户端用 open/read/devctl 访问。' },
    { k: 'Momentics / qcc', v: 'QNX 的 IDE 与编译器，qcc 按目标架构生成 aarch64le 等平台二进制。' },
  ],
  points: [
    'QNX 进程间通信靠 Channel + MsgSend/MsgReceive/MsgReply，优先级继承决定实时性；共享内存只做大数据，控制面仍走消息。',
    '资源管理器用 dispatch + resmgr_attach 注册路径，把 read/write/devctl 映射到服务逻辑；权限与安全域决定谁能打开。',
    '编译用 qcc/Momentics，启动用 .build/启动脚本按 order 拉起；服务依赖没起来，客户端就会 open 失败。',
    '跨域通信走 host-server、共享内存或虚拟网卡；Android 与 QNX 时钟域不同，日志与超时必须先对齐。',
    '调试靠 pidin、slog2info、top、dumper；共享内存踩踏要看地址、长度与生命周期，不能只看应用日志。',
  ],
  steps: [
    { t: '建 QNX 服务', d: '用 Channel 与消息循环建服务，定义请求/回复结构与超时。', from: 0, to: 1 },
    { t: '注册资源路径', d: '用 resmgr_attach 暴露 /dev/xxx，处理 open/read/devctl 与权限。', from: 1, to: 2 },
    { t: '编译与启动', d: 'qcc 编 aarch64le，配启动脚本与 order，确认依赖服务先起。', from: 2, to: 3 },
    { t: '打通跨域', d: 'host-server/共享内存建链路，Android 侧封装客户端并做超时与重试。', from: 3, to: 4 },
    { t: '调试与量产', d: '用 pidin/slog2info/dumper 定位，补看门狗、降级与日志回传。', from: 4, to: 0 },
  ],
  actors: ['QNX 服务', 'procnto', 'Android 客户端', 'host-server', '仪表'],
  code: {
    title: 'QNX 服务与跨域排查命令',
    body: `# 1) 看进程、线程与优先级
pidin ar
pidin th
top

# 2) 看资源管理器路径与权限
ls -l /dev/
cat /proc/mounts

# 3) 编译（Momentics 里等价配置）
qcc -V gcc_ntoaarch64le -o temp_service temp_service.c

# 4) 看启动脚本与服务顺序
cat /proc/boot/.build
cat /proc/1/cmdline

# 5) 日志与崩溃
slog2info -w
slog2info -b 200
ls /tmp/*.core

# 6) Android 侧看跨域客户端
adb shell dumpsys activity services | grep -iE "host|qnx|tempservice"
adb logcat -s HostServer QnxClient | head -60`,
    note: '面试按「进程→资源管理器→编译启动→跨域链路→调试」讲；只说 QNX 微内核，会被追问有没有写过 resmgr。',
  },
  car: '仪表、HUD、倒车影像常跑在 QNX 安全域，中控生态在 Android。QNX 侧服务要满足实时性与功能安全，启动顺序错会导致仪表黑屏；跨域共享内存踩踏会同时影响两个系统，必须做边界校验与生命周期管理。量产还要考虑看门狗、core dump 回传与安全启动。',
  pitfalls: [
    '把 QNX 当 Linux 用，直接依赖 fork/exec 与文件锁。',
    '资源管理器路径注册了但权限不对，客户端 open 失败还查应用。',
    '启动脚本没写 order，客户端比服务先起。',
    '共享内存不做长度与生命周期校验，双系统一起崩。',
  ],
  quiz: [
    { q: 'QNX 资源管理器对外暴露服务靠什么？', o: ['resmgr_attach 注册路径', 'Activity', 'Binder'], a: 0, w: '资源管理器把服务映射成 /dev 路径。' },
    { q: 'QNX 跨域调用超时，第一步先看什么？', o: ['服务是否启动、路径与权限', '屏幕分辨率', '字体'], a: 0, w: '先确认服务在跑、路径存在、权限允许。' },
  ],
  deep: [
    { h: 'Neutrino 的 IPC 与实时性', p: 'QNX 的核心是微内核 procnto：调度、消息传递、路径管理都在内核里，驱动与服务在用户态。客户端用 MsgSend 发到服务端 Channel，服务端 MsgReceive 后 MsgReply；优先级继承可以避免高优先级客户端被低优先级服务拖住。共享内存适合传大块图像/音频，但控制面仍要走消息，否则生命周期与权限无法管理。实时性调优要看线程优先级、调度策略、中断延迟与锁竞争，不是只看 CPU 占用。' },
    { h: '资源管理器与启动', p: '资源管理器用 dispatch 循环 + resmgr_attach 把 /dev/xxx 暴露给客户端，open/read/write/devctl 分别落到回调。权限由 QNX 安全域与路径权限共同决定，Android 侧看到的是 host-server 封装后的接口。启动由 .build 与启动脚本按顺序拉起，服务依赖必须显式排序；仪表类服务起晚了，显示端会先报错。编译用 qcc 指定目标架构，Momentics 只是 IDE 外壳，产物仍是 QNX 二进制。' },
    { h: '跨域通信与调试', p: 'Android↔QNX 常见三条链路：host-server（消息）、共享内存（大数据）、虚拟网卡（网络协议）。跨域第一坑是时钟：两个系统时基不同，日志与超时必须换算。第二坑是共享内存：长度、对齐、生命周期、谁释放都要约定；一端重启会导致另一端踩空。调试用 pidin 看进程线程，slog2info 看 QNX 日志，dumper 抓 core；Android 侧 logcat 只能看到客户端，必须两边日志一起对齐。' },
  ],
  source: { ver: 'QNX 7.x/8.0（以平台 BSP 为准）', files: ['QNX SDK: services/system/', 'QNX SDK: libs/resmgr/', 'vendor/qnx/boot/'], keys: ['procnto', 'CarService', 'VehicleHal'], hint: 'QNX 源码在 QNX SDK/BSP，不在 AOSP；交叉点看 host-server 与共享内存封装。' },
  practice: {
    cmds: ['pidin ar 2>&1 | head -20', 'slog2info -b 50 2>&1 | tail -20', 'ls -l /dev/ 2>&1 | head -20'],
    expect: ['procnto', 'slog2', 'dev'],
    goal: '能列出 QNX 进程、读到 slog2 日志、确认资源路径存在。',
  },
  official: {
    t: 'QNX Neutrino 与资源管理器官方口径',
    p: [
      'QNX Neutrino 是微内核 RTOS，procnto 负责调度、IPC、路径管理与进程创建。',
      '资源管理器通过 resmgr_attach 把服务暴露为路径，客户端用 POSIX open/read/devctl 访问。',
      'Momentics 是 IDE，qcc 是编译器；目标架构决定产物，如 gcc_ntoaarch64le。',
      '跨域通信常用 host-server、共享内存与虚拟网卡；时钟、权限与生命周期必须先约定。',
    ],
    u: 'https://www.qnx.com/developers/docs/',
  },
  gap: {
    t: '仪表 QNX 服务与 Android 中控的跨域落地',
    p: [
      '服务启动顺序：procnto → 基础服务 → host-server → 仪表服务 → Android 客户端。',
      '接口约定：请求/回复结构、超时、错误码、版本号；共享内存另附长度与校验。',
      '异常处理：QNX 侧重启、Android 侧重连、共享内存失效后的降级与提示。',
      '面试落点：能画出「QNX 服务→host-server→Android」三段链路，比背 QNX 概念更有说服力。',
    ],
    u: 'https://www.qnx.com/developers/docs/',
  },
  recap: ['QNX 用 Channel + 消息做 IPC，资源管理器暴露路径。', 'qcc 编译、启动脚本定顺序，依赖必须先起。', '跨域先对齐时钟与共享内存契约，再谈性能。'],
  task: '设计一个仪表温度服务：QNX 侧资源路径、消息结构、启动顺序、Android 客户端超时与降级，写成一张跨域链路图。',
};

const agentFramework = {
  id: 's24-13',
  title: '座舱 Agent 框架：工具注册、多 Agent 编排与可观测',
  from: [13],
  level: '高阶',
  minutes: 34,
  hook: '单体 Agent 能 demo，框架才能量产：工具由不同团队接入、多个领域 Agent 要协作、线上要能解释「为什么没执行」。这些都不是 prompt 能解决的。',
  scene: '语音、车控、导航、媒体四个领域 Agent 要协作；工具由不同团队按插件接入；线上出现「该调温却没调」「导航 Agent 和媒体 Agent 互相等」。你要设计一套可扩展、可观测的 Agent 框架。',
  analogy: '像医院分诊：总台（路由 Agent）先判断去哪个科，各科（领域 Agent）用统一检查单（工具 schema），病历（Trace）全程可查，不能每个科自己写一套系统。',
  goal: '能设计工具注册表与插件接入；能实现顺序/并行/条件/循环编排；能处理多 Agent 冲突、超时与降级；能搭 Trace、Prompt 版本与评测闭环。',
  terms: [
    { k: '工具注册表', v: '统一登记工具名、schema、权限、超时、版本与测试桩，业务方按插件接入。' },
    { k: '多 Agent 编排', v: '路由 Agent 分诊，领域 Agent 执行，编排引擎负责顺序、并行、条件、循环与冲突消解。' },
    { k: '可观测', v: 'Trace、交互日志、Prompt 版本、模拟回放与指标，用来解释行为并做回归。' },
  ],
  points: [
    '工具注册表要声明式：name、schema、权限、超时、幂等、版本、测试桩；禁止业务方直接塞一个函数进来。',
    '状态分三层：会话短期、任务中期、用户长期；敏感信息隔离，上下文只带任务必要字段。',
    '编排引擎支持顺序、并行、条件分支、循环；每个节点有超时、重试、降级与优先级。',
    '多 Agent 要有路由与仲裁：路由 Agent 分诊，领域 Agent 执行，冲突由仲裁器按安全优先级裁决。',
    '可观测是框架的一部分：trace id、工具调用链、Prompt 版本、模拟回放、完成率/时延/兜底率指标。',
  ],
  steps: [
    { t: '注册工具', d: '业务方按插件提交 schema、权限、超时与测试桩，框架统一校验。', from: 0, to: 1 },
    { t: '路由分诊', d: '路由 Agent 判意图与领域，选择领域 Agent 与工具集合。', from: 1, to: 2 },
    { t: '编排执行', d: '按顺序/并行/条件/循环执行，节点级超时、重试、降级与优先级。', from: 2, to: 3 },
    { t: '冲突仲裁', d: '多 Agent 争同一能力时按安全与用户意图仲裁，避免死循环。', from: 3, to: 4 },
    { t: '观测与回归', d: '记录 Trace、Prompt 版本与指标，模拟回放做模型升级回归。', from: 4, to: 0 },
  ],
  actors: ['路由 Agent', '领域 Agent', '工具注册表', '编排引擎', '可观测平台'],
  code: {
    title: '工具注册与编排骨架',
    body: `# 1) 工具注册（示意）
{
  "name": "set_hvac_temperature",
  "version": "1.2",
  "schema": { "zone": "enum", "celsius": {"min":16,"max":32} },
  "permission": "car.control.hvac",
  "timeout_ms": 3000,
  "idempotent": true,
  "test_stub": "stub/hvac_set_temp.json"
}

# 2) 编排节点（示意）
{
  "node": "hvac_then_media",
  "mode": "sequential",
  "steps": ["set_hvac_temperature", "play_media"],
  "on_failure": { "hvac": "abort", "media": "degrade" }
}

# 3) 看 Agent 服务与编排日志
adb shell dumpsys activity services | grep -iE "agent|assistant|voice" | head -20
adb logcat -s AgentTrace ToolRegistry Orchestrator | head -100

# 4) 看车控执行结果
adb shell dumpsys car_service | grep -iE "hvac|property" | head -20`,
    note: '面试先讲注册表与编排，再讲多 Agent；只讲 prompt 与模型，会被追问「工具谁准入、失败谁负责」。',
  },
  car: '座舱 Agent 要同时接语音、车控、导航、媒体、账号；工具由不同供应商接入，权限与版本必须统一管理。多 Agent 协作要防止循环调用与资源争抢，安全相关车控必须由仲裁器优先。端云协同要设计断网降级、上下文压缩与流式输出，量产还要有 Prompt 版本与回放能力。',
  pitfalls: [
    '工具注册没有 schema 与权限，业务方直接暴露内部接口。',
    '多 Agent 互相调用没有深度限制，形成死循环。',
    '编排没有节点级超时，一个媒体工具卡住整条任务。',
    '只存最终日志，没有 trace 与 Prompt 版本，线上无法复现。',
  ],
  quiz: [
    { q: '工具注册表必须包含什么？', o: ['schema、权限、超时、版本与测试桩', '只有函数名', '只有描述'], a: 0, w: '没有 schema/权限/超时，框架无法保证安全与可测。' },
    { q: '多 Agent 编排最关键的非功能能力是？', o: ['超时、降级、优先级与冲突仲裁', '更多动画', '更大字体'], a: 0, w: '多 Agent 必须有超时、降级与仲裁，否则会互相拖死。' },
  ],
  deep: [
    { h: '工具注册与插件化', p: '工具注册表是 Agent 框架的准入层：每个工具要有 name、version、schema、权限、超时、幂等语义与测试桩。业务方以插件方式提交，框架统一做 schema 校验、权限映射与版本兼容，不能直接暴露内部接口。注册表还要支持灰度与下线：旧版本工具保留兼容期，新版本先跑测试桩与模拟回放。工具描述要能让路由器理解适用场景，但不能替代执行层的参数校验。' },
    { h: '多 Agent 编排与仲裁', p: '编排引擎把任务拆成节点，支持顺序、并行、条件分支与循环；每个节点有超时、重试、降级与优先级。路由 Agent 负责分诊，领域 Agent 负责执行，仲裁器负责冲突：安全相关车控优先于媒体，用户显式指令优先于猜测。多 Agent 调用要有深度上限与循环检测，避免 A 调 B、B 又调 A。并行节点要定义共享状态与合并策略，否则两个 Agent 同时改同一槽位会互相覆盖。' },
    { h: '可观测、版本与评测', p: '框架必须内置 Trace：每次请求有 trace id，记录路由决策、工具调用、参数、耗时、结果码与降级原因。Prompt 要版本化，模型升级前用固定评测集与模拟环境跑回归；线上失败样本定期回放。指标至少包括任务完成率、首响时延、工具成功率、兜底率与用户打断率。没有这些，Agent 的行为无法解释，也无法证明模型升级没有变差。' },
  ],
  source: { ver: 'AOSP 13+（Agent 框架多为自研/供应商）', files: ['packages/services/Car/car-lib/src/android/car/hardware/CarPropertyManager.java', 'packages/services/Car/service/src/com/android/car/CarService.java'], keys: ['CarService', 'CarPropertyService', 'ActivityManagerService'], hint: '框架层不在 AOSP；落地时对接 CarService 原子能力、语音服务与媒体服务。' },
  practice: {
    cmds: ['adb shell dumpsys activity services | grep -iE "agent|assistant|voice" | head -15', 'adb shell dumpsys car_service | grep -iE "hvac|property" | head -15', 'adb logcat -s AgentTrace ToolRegistry 2>&1 | head -20'],
    expect: ['agent', 'hvac', 'AgentTrace'],
    goal: '能找到 Agent 服务、车控属性与编排日志入口。',
  },
  official: {
    t: '座舱 Agent 框架的工程边界',
    p: [
      '工具必须通过注册表准入，schema、权限、超时、版本与测试桩缺一不可。',
      '多 Agent 编排要有节点级超时、降级、优先级与冲突仲裁，安全车控优先。',
      'Prompt 与工具都要版本化；模型升级前用固定评测集与模拟环境回归。',
      'Trace 要覆盖路由、工具调用、参数、耗时、结果码与兜底原因。',
    ],
    u: 'https://developer.android.com/automotive',
  },
  gap: {
    t: '座舱多 Agent 的量产评测',
    p: [
      '任务级评测：多意图、否定、指代、跨领域协作、用户中途打断。',
      '工具级评测：参数越界、权限不足、UXR 限制、超时、部分失败、重复调用。',
      '框架级评测：路由准确率、编排成功率、兜底率、首响时延、死循环检测。',
      '面试落点：能说清「框架怎么证明自己不会乱调车控」，比会写 prompt 更重要。',
    ],
    u: 'https://developer.android.com/automotive',
  },
  recap: ['工具注册表是准入层，schema/权限/超时/版本缺一不可。', '多 Agent 要路由、仲裁、超时与循环检测。', 'Trace + Prompt 版本 + 评测集，才能量产迭代。'],
  task: '画一张座舱 Agent 框架图：注册表、路由 Agent、领域 Agent、编排引擎、仲裁器、可观测平台，标出三层超时与降级策略。',
};

const asoc = {
  id: 's20-15',
  title: '音频 ASoC 驱动与调音：Machine、Platform、Codec 与 mixer_paths',
  from: [15],
  level: '高阶',
  minutes: 36,
  hook: '系统层看到的是 PCM，驱动层看到的是 DAI、DAPM 与 mixer 控件。不会 ASoC，底噪、POP 音、通话回声就只能靠换板子猜。',
  scene: '8155 平台换了一颗 Codec 与数字功放后，媒体有声但导航无声；急加速时出现 POP 音，通话还有回声。你要从 dts、ASoC 三层、mixer_paths 与 A2B 逐层查。',
  analogy: '像调音台：Machine 是接线图，Platform 是传送带，Codec 是话筒与功放，DAPM 是电源开关顺序，mixer_paths 是旋钮与路由。',
  goal: '能说清 ASoC 的 Machine/Platform/Codec 三层；能读 dts 与 mixer_paths 配通路；能用 tinyalsa/amixer 验证 PCM 与控件；能定位底噪、POP 音与回声。',
  terms: [
    { k: 'ASoC 三层', v: 'Machine 绑 CPU DAI 与 Codec DAI，Platform 管 DMA/DAI，Codec 管寄存器、增益与 DAPM。' },
    { k: 'DAPM / mixer_paths', v: 'DAPM 管上下电顺序，mixer_paths 配路由与增益，决定声音走哪条通路。' },
    { k: 'A2B / SoundWire', v: '车载音频总线，A2B 常接功放与麦克风，SoundWire 传控制与音频数据。' },
  ],
  points: [
    'ASoC 三层分工：Machine 描述板级连接，Platform 管 DMA 与 CPU DAI，Codec 管 Codec DAI、寄存器与增益。',
    'dts 定义 sound card、CPU DAI、Codec、功放与 A2B；mixer_paths 配 route 与 gain，改错就出现「有设备无声」。',
    '总线时序要看 I2S/TDM/PDM/SLIMBus/SoundWire 的时钟、slot、DMA；TDM slot 错会导致声道错位。',
    'tinyalsa/libasound 验证 PCM 与控件：/proc/asound、tinypcminfo、tinymix、amixer 是驱动层的第一手证据。',
    '底噪/POP/回声分开查：底噪看增益与地，POP 看 DAPM 上下电顺序，回声看麦克风通路与 AEC 参考信号。',
  ],
  steps: [
    { t: '读 dts 与声卡', d: '确认 sound card、CPU DAI、Codec、功放与 A2B 的连接关系。', from: 0, to: 1 },
    { t: '查 ASoC 三层', d: '看 Machine/Platform/Codec 驱动是否 probe 成功，DAI link 是否匹配。', from: 1, to: 2 },
    { t: '配 mixer_paths', d: '按场景配 route 与 gain，确认 DAPM 上下电顺序正确。', from: 2, to: 3 },
    { t: '验证 PCM 与控件', d: '用 /proc/asound、tinypcminfo、tinymix、amixer 验证通路与增益。', from: 3, to: 4 },
    { t: '查底噪与 POP', d: '分底噪、POP、回声三条线，查增益、上下电、A2B 与 AEC 参考。', from: 4, to: 0 },
  ],
  actors: ['Machine driver', 'Platform DMA', 'Codec', 'A2B/功放', 'Audio HAL'],
  code: {
    title: 'ASoC 与调音的六条命令',
    body: `# 1) 声卡与 PCM
adb shell cat /proc/asound/cards
adb shell cat /proc/asound/pcm

# 2) PCM 能力与参数
adb shell tinypcminfo -D 0 -d 0

# 3) mixer 控件与路由
adb shell tinymix -D 0
adb shell amixer -c 0 controls

# 4) 看 ASoC probe 与 DAI link
adb shell dmesg | grep -iE "asoc|dai|codec|a2b" | tail -60

# 5) 看 mixer_paths 配置
adb shell cat /vendor/etc/mixer_paths.xml | head -80

# 6) 播放/录音验证
adb shell tinyplay /data/local/tmp/test.wav -D 0 -d 0
adb shell tinycap /data/local/tmp/rec.wav -D 0 -d 0 -c 2`,
    note: '面试按「dts→三层 probe→mixer_paths→PCM 验证→底噪/POP」讲；只讲 AudioFlinger 会被认为没下过驱动层。',
  },
  car: '8155/8295 座舱常有多 Codec、数字功放、A2B 麦克风阵列与 ANC/AVAS。换 Codec 或功放要同步改 dts 与 mixer_paths；A2B 链路要关注节点上下电与时钟。底噪多来自增益过大或地环路，POP 音多来自 DAPM 上下电顺序，回声要查 AEC 参考信号是否走对通路。',
  pitfalls: [
    '只改 mixer_paths 不改 dts，DAI link 对不上。',
    'TDM slot/clock 配错，声道错位还怪应用。',
    'POP 音靠加延时掩盖，不查 DAPM 上下电顺序。',
    '底噪直接换功放，不先看增益与地环路。',
  ],
  quiz: [
    { q: 'ASoC 的 Machine driver 主要负责什么？', o: ['绑定 CPU DAI 与 Codec DAI 的板级连接', 'UI 绘制', '网络协议'], a: 0, w: 'Machine 描述板级连接与 DAI link。' },
    { q: 'POP 音优先查什么？', o: ['DAPM 上下电顺序与增益', '屏幕刷新率', '蓝牙版本'], a: 0, w: 'POP 多与上下电顺序和增益突变有关。' },
  ],
  deep: [
    { h: 'ASoC 三层与 dts', p: 'ASoC 把音频驱动拆成 Machine、Platform、Codec。Machine 描述板级连接：哪个 CPU DAI 接哪个 Codec DAI、用 I2S 还是 TDM、谁做 clock master；Platform 管 DMA、DMA buffer 与 CPU DAI；Codec 管寄存器、增益、DAPM 与 jack。dts 里 sound card 节点把 cpu-dai、codec-dai、mclk、fmt 串起来，A2B/功放也作为链路节点。dts 与驱动不匹配，probe 就会失败或 DAI link 找不到。' },
    { h: 'mixer_paths、DAPM 与调音', p: 'mixer_paths 是场景化路由表：媒体、导航、通话、语音助手各走哪条 FE/BE、经过哪个 mixer、增益多少。DAPM 根据路径自动上下电，顺序错就会 POP；增益过大底噪明显，过小信噪比不够。调音不是把音量拉满，而是按场景做增益分级、避免频繁上下电、保证 AEC 参考信号正确。验证要用 tinymix/amixer 看控件真实值，不能只看上层音量条。' },
    { h: 'A2B、SoundWire 与故障定位', p: 'A2B 是车载音频总线，功放、麦克风、ANC 常挂在上面；SoundWire 传控制与音频数据，SLIMBus/PDM 也有各自场景。A2B 关注节点枚举、上下电、时钟与延迟；SoundWire 关注 frame/slot 与中断。底噪先查增益与地，POP 查 DAPM 与功放 enable 时序，回声查麦克风通路与 AEC 参考；断流查 DMA 与总线时钟。每类问题落到不同层，不能都归因于 Codec。' },
  ],
  source: { ver: 'Linux 5.x/6.x ASoC + vendor BSP', files: ['sound/soc/soc-core.c', 'sound/soc/soc-dapm.c', 'external/tinyalsa/'], keys: ['AudioFlinger', 'AudioPolicyService', 'AudioRecord'], hint: 'ASoC 在 kernel/sound/soc，HAL 在 hardware/interfaces/audio，调音配置在 vendor。' },
  practice: {
    cmds: ['adb shell cat /proc/asound/cards 2>&1 | head -10', 'adb shell tinymix -D 0 2>&1 | head -20', 'adb shell dmesg 2>&1 | grep -iE "asoc|codec|dai" | tail -20'],
    expect: ['card', 'Mixer', 'asoc'],
    goal: '能列出声卡、读出 mixer 控件、看到 ASoC probe 日志。',
  },
  official: {
    t: 'ASoC 与 ALSA 官方分层',
    p: [
      'ASoC 将驱动分为 Machine、Platform、Codec 三层，Machine 负责板级 DAI link，Platform 负责 DMA/DAI，Codec 负责寄存器与 DAPM。',
      'dts 的 sound card 节点描述 CPU DAI、Codec DAI、clock 与格式；mixer_paths 描述场景路由与增益。',
      'tinyalsa 提供 tinymix/tinypcminfo/tinyplay/tinycap，用于用户态验证 PCM 与控件。',
      'DAPM 负责音频路径的动态上下电，顺序与增益直接影响 POP 与底噪。',
    ],
    u: 'https://source.android.com/docs/core/audio',
  },
  gap: {
    t: '车机换 Codec/功放后的 bring-up 顺序',
    p: [
      '先改 dts：sound card、CPU DAI、Codec DAI、clock master、A2B/功放节点。',
      '再确认 ASoC 三层 probe 与 DAI link，看 dmesg 是否有 asoc/codec 报错。',
      '再配 mixer_paths：媒体、导航、通话、语音助手各一条 route 与增益。',
      '最后用 tinyplay/tinycap 验证，再查底噪、POP 与回声；不要先调应用音量。',
    ],
    u: 'https://source.android.com/docs/core/audio',
  },
  recap: ['ASoC 三层：Machine 连接、Platform DMA、Codec 寄存器与 DAPM。', 'dts 定链路，mixer_paths 定路由与增益。', '底噪查增益/地，POP 查 DAPM 顺序，回声查 AEC 参考。'],
  task: '画一张 ASoC 音频链路图：CPU DAI→Machine→Codec→A2B/功放→扬声器，标出 dts 节点、mixer 控件与三条故障定位路径。',
};

add(16, qnx, { no: 21, title: '二十一、QNX 开发实战：Neutrino、Momentics 与跨域通信' }, 'QNX 开发实战');
add(24, agentFramework, { no: 13, title: '十三、座舱 Agent 框架：工具注册、多 Agent 编排与可观测' }, 'Agent 框架');
add(20, asoc, { no: 15, title: '十五、音频 ASoC 驱动与调音：Machine、Platform、Codec 与 mixer_paths' }, '音频 ASoC 驱动与调音');
