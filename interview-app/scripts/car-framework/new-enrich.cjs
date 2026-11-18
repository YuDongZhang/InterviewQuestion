// 给阶段 26–30 补「官方口径」与「车载延伸」两类可核对卡片。
// 只按课号挂载，不改讲解主体；重复执行幂等。
const OFFICIAL = {
  's26-01': {
    t: 'dumpsys gfxinfo framestats 官方怎么读掉帧',
    p: [
      '官方把一帧拆成 IntendedVsync、Vsync、HandleInputStart、AnimationStart、PerformTraversalsStart、DrawStart、SyncStart、IssueDrawCommandsStart、SwapBuffers、FrameCompleted 等时间点。',
      '判定掉帧看 FrameCompleted 与 IntendedVsync 的差值：超过一个刷新周期就是 jank；官方建议看 90/95/99 分位，不看平均值。',
      'framestats 只保留最近一段帧数据，长期问题要用 Perfetto 抓 trace，不能只靠一次 dumpsys。',
      '车机落点：中控 60Hz 一帧 16.6ms，仪表 30Hz 一帧 33.3ms，两套阈值不能混用。',
    ],
    u: 'https://developer.android.com/tools/dumpsys?hl=zh-cn',
  },
  's26-08': {
    t: 'simpleperf 官方采集口径',
    p: [
      '官方推荐命令是 simpleperf record -p <pid> -f 1000 -g --duration 10，采样频率 1000Hz，-g 记录调用图。',
      'release 包默认不可剖析，需要 android:profileable="true" 或 debuggable 变体；否则只能采到空报告。',
      '报告先看 simpleperf report --sort dso,symbol 找热点库与符号，再看 -g 的调用链，不要一上来就盯函数名。',
      '车机落点：system_server 需要 eng/userdebug 版本；量产用户版本改用 Perfetto 的系统级 trace。',
    ],
    u: 'https://developer.android.com/ndk/guides/simpleperf?hl=zh-cn',
  },
  's26-12': {
    t: 'Perfetto / CPU Profiler / MAT 官方口径',
    p: [
      '官方已把 Systrace 并入 Perfetto：atrace 仍提供 category，采集与分析统一走 Perfetto，旧 systrace.py 不再维护。',
      'CPU Profiler 提供 Sample Java/Kotlin、Trace Java/Kotlin、Sample C/C++ 与 System Trace 四种模式；方法级 Traceview 已被取代。',
      'Memory Profiler 可抓 Java/Kotlin 与 native 堆；MAT 用于离线分析 hprof，看 Dominator Tree、GC Root 与 retained size。',
      '官方 bugreport 是一次性打包系统状态、日志、trace 与 dumpsys 的全局证据，适合先定时间窗再下钻。',
    ],
    u: 'https://developer.android.com/studio/command-line/perfetto?hl=zh-cn',
  },
  's26-13': {
    t: 'native 崩溃与 ftrace 官方口径',
    p: [
      'Android native 崩溃由 debuggerd 生成 tombstone，包含 signal、abort message、backtrace、寄存器与 memory map；符号化需要与设备构建匹配的未 strip ELF。',
      'NDK 官方提供 ndk-stack 批量翻译 tombstone，addr2line 用于单地址核对；两者都依赖符号文件，stripped release 库只能得到 ??。',
      'ftrace 官方入口是 tracefs：先写 current_tracer，再用 set_ftrace_filter 限定函数，function_graph 看调用耗时，sched/irq/block 事件看调度、中断与 IO。',
      '全量 function trace 开销很大，会改变时序；抓取前设 buffer_size_kb，抓完先 tracing_on=0 再读 trace，避免缓冲区被冲掉。',
    ],
    u: 'https://source.android.com/docs/core/tests/debug/native-crash',
  },
  's27-11': {
    t: 'SAE J1939 官方定义',
    p: [
      'J1939 基于 29 位扩展帧，用 PGN 定义参数组、SPN 定义具体信号，源地址 SA 标识发送 ECU。',
      'PGN 计算规则：PF 小于 240 时 PGN 不包含 PS；PF 大于等于 240 时 PGN 才把 PS 并入。',
      '超过 8 字节的参数组走 TP（BAM 或 CMDT）分包，接收端按包序号重组，丢包必须整组丢弃。',
      'J1939 管应用层参数，UDS 管诊断服务，两套协议可以共存，不是替代关系。',
    ],
    u: 'https://www.sae.org/standards/content/j1939_202208/',
  },
  's27-12': {
    t: 'IEEE 802.1AS 与 TSN 官方分工',
    p: [
      '802.1AS（gPTP）负责时间同步：grandmaster 发 sync 与 follow-up，桥用透明时钟累加驻留时间。',
      '802.1Qbv 负责时间感知调度，用门控列表按时间窗放行不同优先级队列，解决确定性，不解决对时。',
      '802.1CB 负责帧复制与消除，提供冗余路径；它和 AS、Qbv 是三件不同的事。',
      '车载落点：摄像头、音频、域控必须在同一时基上打时间戳，硬件时间戳是微秒级同步的前提。',
    ],
    u: 'https://standards.ieee.org/standard/802_1AS-2020.html',
  },
  's27-13': {
    t: 'AUTOSAR SecOC 官方机制',
    p: [
      'SecOC 在原始 PDU 后追加新鲜度值（Freshness Value）与消息认证码（MAC），接收端用共享密钥重算并比对。',
      '新鲜度值防止旧报文重放，MAC 防止内容篡改；只验其中一个都不算完整保护。',
      '密钥通常放在 HSM/SHE 中，MAC 会按带宽预算截断到 24–64 位，新鲜度同步失败要按策略降级。',
      'E2E 保护端到端信号链路，常用 CRC 加计数器；SecOC 保护逐跳报文，两者互补。',
    ],
    u: 'https://www.autosar.org/standards/classic-platform/',
  },
  's28-02': {
    t: 'AOSP A/B 无缝更新官方流程',
    p: [
      'A/B 设备有两个槽位，当前运行槽只读；更新在后台写入另一个槽，不阻塞用户使用。',
      '更新完成后设置 active slot，重启由 bootloader 切换；新槽启动失败会回退到旧槽。',
      'bootcontrol HAL 提供槽位查询、标记启动成功、设置 active 等接口，应用不直接改分区。',
      '车机落点：驻车且电量足够才允许切换，避免行车中重启或低电量变砖。',
    ],
    u: 'https://source.android.google.cn/docs/core/ota/ab?hl=zh-cn',
  },
  's28-07': {
    t: 'Android Verified Boot 官方校验链',
    p: [
      'verified boot 从不可变 bootloader 开始，逐级校验 boot、vbmeta、system 等分区，任何一级失败都按策略处理。',
      'ro.boot.verifiedbootstate 取值 green/yellow/orange：green 表示完整校验通过，yellow 表示仅校验公钥，orange 表示已解锁。',
      'dm-verity 负责运行时的块级完整性，和启动时的签名校验是两层，不是同一件事。',
      '车机落点：量产必须锁回 green 状态；售后刷写要有签名包与诊断口鉴权，不能靠解锁绕过。',
    ],
    u: 'https://source.android.google.cn/docs/security/verifiedboot?hl=zh-cn',
  },
  's29-04': {
    t: 'Camera HAL3 官方 request/result 模型',
    p: [
      'camera3 用 request/result 流水线：应用提交 capture request，HAL 返回 metadata 与图像 buffer。',
      '3A（自动曝光、自动白平衡、自动对焦）在 HAL 或更底层完成，应用通过 metadata 读结果，不直接控制 sensor 寄存器。',
      'buffer 由 gralloc 分配，HAL 与相机服务共享；格式、 stride、usage 配错会直接黑屏或花屏。',
      '车机落点：DMS/OMS 要同时拿预览流与分析流，注意并发流组合与带宽上限，不是路数越多越好。',
    ],
    u: 'https://source.android.google.cn/docs/core/camera/camera3?hl=zh-cn',
  },
  's30-05': {
    t: 'CTS / VTS / GTS / GAS 官方边界',
    p: [
      'CTS 验证 Android API 与运行时兼容性，VTS 验证 HAL、内核与供应商接口，两者关注点不同。',
      'GTS 验证 GMS 应用与服务；GAS 是 Google Automotive Services，属于商业授权，不在 AOSP 里。',
      '车机还要跑 CTS Verifier 的人工项与 Automotive 专属测试，不能只跑自动化套件。',
      '量产落点：认证失败先看是 API 行为、HAL 接口还是 GMS 依赖，三类问题的责任团队不同。',
    ],
    u: 'https://source.android.google.cn/docs/compatibility/cts?hl=zh-cn',
  },
  's30-06': {
    t: 'ISO 26262 官方范围',
    p: [
      'ISO 26262 覆盖道路车辆功能安全，按 ASIL A–D 分级，D 级要求最严。',
      '安全生命周期包含概念、系统、硬件、软件、生产运行各阶段，每阶段都有对应的确认与验证活动。',
      'ASIL 分解、安全机制、故障注入与诊断覆盖率是面试常问的四个入口。',
      '座舱落点：仪表、HUD 等安全相关显示通常按 ASIL B 设计，中控娱乐域多为 QM，但跨域信号要单独评估。',
    ],
    u: 'https://www.iso.org/standard/68383.html',
  },
  's30-07': {
    t: 'Automotive SPICE 官方模型',
    p: [
      'ASPICE 用 V 模型组织过程：左侧需求与设计，右侧集成与测试，过程 ID 如 SWE.1–SWE.6、SYS.1–SYS.5。',
      '能力等级从 0 到 5，主机厂通常要求供应商达到 Level 2 或 Level 3，并看过程证据而不是只看证书。',
      '评估关注双向追溯、变更管理、测试覆盖与问题闭环，文档只是证据之一。',
      '座舱落点：Framework 团队即使不主导评估，也要能提供需求链接、单元测试记录与缺陷闭环数据。',
    ],
    u: 'https://vda-qmc.de/en/automotive-spice/',
  },
  's30-09': {
    t: '座舱架构评审的官方抓手',
    p: [
      'ISO 26262 要求从危害分析导出 ASIL，再做安全目标、技术安全需求与验证；分解不降低整体风险。',
      'FFI 要做时间、空间、通信、执行四类隔离；共享 CPU、内存与外设都必须有证据。',
      'E2E 与 SecOC 分别保护通信完整性/真实性与总线消息，关键信号不能只靠应用层判断。',
      'ASPICE 用 SYS.2–SYS.5 管系统需求到集成验证，架构评审要把需求链接与验证证据一起看。',
    ],
    u: 'https://www.iso.org/standard/68383.html',
  },
};

const GAP = {
  's26-01': {
    t: '性能基线在车机上怎么落成发布门禁',
    p: [
      '同一车型要按温度、电量、存储磨损分层建基线，不能拿台架数据直接卡量产。',
      '冷启动、掉帧、内存、IO、功耗五项各有一个采集命令与阈值，超阈值自动阻断版本发布。',
      '基线要随硬件批次更新，老基线套新平台会把正常差异判成回归。',
      '面试落点：能说出「谁采集、什么条件、超了怎么办」三件事，比背指标名更有说服力。',
    ],
    u: 'https://developer.android.com/tools/dumpsys?hl=zh-cn',
  },
  's26-12': {
    t: '座舱三类性能问题的工具组合',
    p: [
      '冷启动慢：bugreport 定时间窗 → Perfetto 看 IO/调度/Binder → simpleperf 看 system_server 与 Launcher 热点。',
      '滑动掉帧：Perfetto 的 FrameTimeline 看 expected/actual present → SurfaceFlinger 与 HWC 轨道 → GPU 频率与合成方式。',
      '内存缓涨：meminfo 看 PSS 结构 → hprof + MAT 找 Java 支配对象 → native 段用 heapprofd 抓分配栈。',
      '面试落点：先讲「用哪个工具回答哪个问题」，再讲命令；工具名背得再全，边界说不清也会被追问。',
    ],
    u: 'https://developer.android.com/studio/profile/memory-profiler?hl=zh-cn',
  },
  's26-13': {
    t: '车机 native HAL 崩溃怎么落地排查',
    p: [
      'Camera/Audio HAL 与第三方 .so 崩溃时，先按 build id 找同批次的 vendor 符号库，不能用整机版本号代替模块版本。',
      'tombstone 与 dmesg、logcat 一起回传；量产车走 dropbox 或 TBOX 摘要，保留 PC、模块偏移与 build id 三段即可初步定位。',
      '冷启动卡顿用 ftrace 的 block/irq/thermal 事件补 Perfetto 空白段：先看 IO 等待，再看中断抖动，最后看降频。',
      '面试落点：能说清「没有符号怎么办、版本不匹配怎么办、在线 attach 的风险」，比背 gdb 命令更能体现实战。',
    ],
    u: 'https://docs.kernel.org/trace/ftrace.html',
  },
  's27-11': {
    t: '商用车座舱的 J1939 链路',
    p: [
      '座舱通常不直接挂 J1939，而是网关把 PGN 转成以太网信号或 Android 属性。',
      '要确认订阅的 PGN、源地址过滤、TP 重组三件事，任何一项错，仪表都显示默认值。',
      'J1939 的 250kbps 与乘用车 500kbps 不同，抓包接口速率配错会全是错误帧。',
      '面试落点：能画出「ECU→CAN→网关→VHAL→仪表」四跳，并指出每跳能查什么。',
    ],
    u: 'https://www.sae.org/standards/content/j1939_202208/',
  },
  's27-12': {
    t: '环视四路摄像头为什么会对不齐',
    p: [
      '四个摄像头曝光时刻不同，拼接缝在高速行驶时最明显；先对时，再谈算法。',
      'gPTP 负责统一时基，Qbv 保证图像帧不被大流量压后，两者缺一不可。',
      '应用层要用硬件时间戳做帧选择，不能拿到哪帧用哪帧。',
      '面试落点：能把「曝光同步、传输调度、拼接选帧」三段时间拆开，就是工程思维。',
    ],
    u: 'https://standards.ieee.org/standard/802_1AS-2020.html',
  },
  's27-13': {
    t: '挡位显示被伪造时座舱怎么处理',
    p: [
      '挡位、车速、车门这类信号如果启用 SecOC，VHAL 之前就会校验；失败不能静默接受。',
      '安全策略通常是保持上一有效值、切安全默认值或进入故障态，并点亮对应提示。',
      '诊断要区分 MAC 失败、新鲜度超窗、密钥未同步，否则售后只能看到「偶发故障」。',
      '面试落点：先说降级策略，再说诊断码，最后说重放测试，顺序就是安全工程顺序。',
    ],
    u: 'https://www.autosar.org/standards/classic-platform/',
  },
  's28-09': {
    t: '低电量与驻车条件怎么卡 OTA',
    p: [
      '升级前检查电量、挡位、驻车制动与充电状态，任何一项不满足都不进入安装阶段。',
      '安装中掉电要能续传或回退，不能留下半写槽位；A/B 的价值就在这里。',
      '车机还要考虑用户正在用车、后备箱开启、诊断会话占用等场景，不能只看电量。',
      '面试落点：能列出「进入条件、进行中保护、失败恢复」三段，比只说 A/B 更完整。',
    ],
    u: 'https://source.android.google.cn/docs/core/ota/ab?hl=zh-cn',
  },
  's29-06': {
    t: 'DVR 取证对时间与完整性的要求',
    p: [
      'DVR 视频要带可靠时间戳与事件标记，事故取证时才能和总线数据对齐。',
      '循环覆盖要考虑事故锁定，碰撞信号触发后把当前片段标记为不可覆盖。',
      '存储要防篡改与防拔卡，关键片段写校验值，导出时验证完整性。',
      '面试落点：能说清「录制、锁定、导出、校验」四步，就知道 DVR 不只是 Camera 存文件。',
    ],
    u: 'https://source.android.google.cn/docs/core/camera/camera3?hl=zh-cn',
  },
  's30-09': {
    t: '架构方案怎么被主机厂评审通过',
    p: [
      '先给域间接口矩阵：服务、方向、周期/延迟、带宽、安全等级与失效策略，一条不能少。',
      '再给安全证据：ASIL 分解、FFI 隔离、E2E/SecOC、看门狗与降级路径，对应到具体模块。',
      '再给资源预算：CPU/GPU/DDR/带宽/启动时序/热预算，附测量方法与验收阈值。',
      '最后给平台化证据：复用率、配置化、变型车差异与供应商接口边界；评审问的是证据，不是分层图。',
    ],
    u: 'https://www.iso.org/standard/68383.html',
  },
};

module.exports = function applyExtra(lessons) {
  lessons.forEach((l) => {
    if (OFFICIAL[l.id]) l.official = OFFICIAL[l.id];
    if (GAP[l.id]) l.gap = GAP[l.id];
  });
  return lessons;
};
