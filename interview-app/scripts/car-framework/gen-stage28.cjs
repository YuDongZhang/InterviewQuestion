const fs = require('fs');
const path = require('path');
const fillDeep = require('./deep-fill.cjs');
const { fillPoints, fillScene } = require('./content-fill.cjs');

const stage = {
  no: 28,
  id: 's28',
  title: 'OTA 与升级安全',
  subtitle: 'OTA 全景 / A-B 分区 / 差分 payload / 回滚恢复 / 安全启动 / SELinux 兼容 / ISO 21434 / 包校验防刷 / 电源与 Garage Mode',
  source: '按当前在招 JD 补写：光庭「安全启动、A/B 差分升级及回滚」、奔驰 OTA 架构师「OTA 与 wired update、ASPICE」、富晟 OTA「UDS/DoIP 刷写」的要求，结合 AOSP UpdateEngine、BootControl HAL、AVB 与 ISO 21434 整理',
  why: 'OTA 是量产项目的生命线：升不上去、升完起不来、降级被刷机，任何一类事故都比功能 bug 严重。这个阶段把「包怎么做、槽怎么切、失败怎么回、启动怎么验、策略怎么不破」五件事讲成一条链。',
};

const lessons = [
  {
    id: 's28-01',
    title: 'OTA 全景：云、管、端、ECU 四段各管什么',
    level: '进阶',
    minutes: 26,
    hook: 'OTA 不是「下载一个包然后安装」。它横跨云端打包、车端下载、座舱升级、ECU 刷写、失败恢复五段，任何一段没有幂等与回滚，都会把车变成砖。',
    scene: '项目要上线第一次整车 OTA。你要在评审里说清：谁打包、谁下发、谁安装、失败谁负责、用户看到什么。五个问题答不全，方案就过不了。',
    analogy: '像换轮胎：云端是仓库，TBOX 是物流，座舱是举升机，ECU 是四个轮子，回滚是备胎。任何一环缺工具，车就趴在路上。',
    goal: '能画出 OTA 四段链路与责任边界；能区分整车包、座舱包、ECU 包三类升级；能说清每段的失败处理与用户可见状态。',
    terms: [
      { k: '整车包', v: '包含多个 ECU 与座舱镜像的升级包，由 OTA 主控编排。' },
      { k: 'TBOX', v: '车联网盒子，负责与云端通信、下载包并唤醒座舱。' },
      { k: '编排', v: '按依赖顺序安排各 ECU 与座舱的升级，失败可整体回滚。' },
    ],
    points: [
      'OTA 四段：云端打包与下发、TBOX 下载与缓存、座舱安装与编排、ECU 刷写与校验。',
      '三类包粒度不同：整车包强调整体一致性，座舱包可以独立升级，ECU 包按零件号匹配。',
      '每段都必须幂等：重复下载、重复安装、断电续传都不能把状态弄坏。',
    ],
    steps: [
      ['云端打包', '按车型与零件号生成差分包，签名并生成清单。', 0, 1],
      ['下发与下载', '云端按 VIN 灰度下发，TBOX 下载并校验，缓存到本地。', 1, 2],
      ['座舱安装', '座舱校验包、写非活动槽、切换槽位并重启。', 2, 3],
      ['ECU 刷写', '按依赖顺序刷写各 ECU，失败则回滚或重试。', 3, 4],
      ['验证与上报', '启动后自检、上报结果、清理旧包与日志。', 4, 0],
    ],
    actors: ['云端', 'TBOX', '座舱', 'ECU', '用户'],
    code: {
      title: 'OTA 四段与责任边界',
      body: `# 云端
# - 按 VIN / 车型 / 零件号生成包
# - 签名、清单、灰度策略、回滚包

# TBOX
# - 下载、断点续传、校验
# - 唤醒座舱、上报进度

# 座舱
# - UpdateEngine 写非活动槽
# - 编排 ECU 刷写（UDS/DoIP）
# - 处理电源、驻车、用户确认

# ECU
# - 进入编程会话、擦写、校验、复位
# - 失败重试与回滚

# 用户可见
# - 下载中 / 可安装 / 安装中 / 成功 / 失败原因`,
      note: '面试里问 OTA，先画四段再讲失败处理，比只说 UpdateEngine 更完整。',
    },
    car: '整车 OTA 必须保证「座舱与 ECU 版本配套」：座舱升级了但 ECU 没升，可能出现协议不兼容。编排要按依赖顺序，先升 ECU 再升座舱，或者整体回滚。',
    pitfalls: [
      '只做座舱 OTA，忽略 ECU 版本配套。',
      '下载与安装不幂等，断电后状态错乱。',
      '失败没有回滚包，只能返厂。',
    ],
    quiz: [
      { q: 'OTA 四段中谁负责下载与缓存？', o: ['TBOX', 'ECU', '应用'], a: 0, w: 'TBOX 负责与云端通信并缓存升级包。' },
      { q: '整车 OTA 为什么强调版本配套？', o: ['座舱与 ECU 协议可能不兼容', '为了省流量', '为了好看'], a: 0, w: '版本不配套会导致协议与功能异常。' },
    ],
    deep: [
      { h: '四段链路', p: '云端负责打包、签名、灰度与回滚包；TBOX 负责下载、断点续传、校验与唤醒座舱；座舱负责写非活动槽、切换、编排 ECU 刷写、处理电源与用户确认；ECU 负责进入编程会话、擦写、校验与复位。四段各有失败模式：云端包错、TBOX 下载不完整、座舱写槽失败、ECU 刷写中断。每段都要有幂等与重试，否则一次断电就可能留下半升级状态。' },
      { h: '三类包的粒度', p: '整车包包含多个 ECU 与座舱镜像，强调整体一致性，适合大版本；座舱包只含 Android 镜像，可以独立灰度，适合应用与 HMI 更新；ECU 包按零件号匹配，刷错零件号会直接变砖。粒度不同，回滚策略也不同：整车包整体回滚，座舱包切回旧槽，ECU 包需要保留备份区或支持重刷。' },
      { h: '用户可见状态', p: '用户不需要知道 A/B 槽，但需要知道「现在能不能开车、还要多久、失败了怎么办」。状态机至少五态：下载中、可安装、安装中、成功、失败。安装中要禁止行车，失败要给出原因与重试入口。车机上还要考虑熄火：安装可以在驻车时进行，但不能在行车中重启座舱。把状态机设计好，比堆技术细节更影响体验。' },
    ],
    source: { files: ['frameworks/base/core/java/android/os/UpdateEngine.java', 'hardware/interfaces/boot/1.2/IBootControl.hal'], keys: ['UpdateEngine', 'BootControl', 'RecoverySystem'], hint: 'UpdateEngine 在 frameworks/base/core/java/android/os，BootControl 在 hardware/interfaces/boot。' },
    practice: {
      cmds: ['adb shell dumpsys package | grep -i update | head', 'adb shell getprop | grep -iE "slot|ota" | head', 'adb shell cmd update_engine --help 2>&1 | head'],
      expect: ['slot', 'update'],
      goal: '能读出当前槽位与 OTA 相关属性，说明设备支持 A/B 还是传统分区。',
    },
    recap: ['OTA 四段：云、管、端、ECU，每段都要幂等。', '整车包、座舱包、ECU 包粒度不同，回滚策略不同。', '用户状态机五态，安装中必须禁止行车。'],
    task: '画一张整车 OTA 链路图，标出四段、三类包、五个用户状态与每段的失败处理。',
  },
  {
    id: 's28-02',
    title: 'A/B 分区：升级时车还能不能开',
    level: '进阶',
    minutes: 27,
    hook: '传统 OTA 要停车几十分钟，因为系统分区被原地改写。A/B 分区让升级在后台写另一个槽，写完切一次槽，重启即完成，车不用停那么久。',
    scene: '产品问「能不能边开车边升级」。你要回答：可以下载和写非活动槽，但不能在行车中切换与重启；切换必须驻车。',
    analogy: '像酒店换房：你住 A 房，保洁在 B 房打扫，打扫完你直接搬过去；A 房保留着，万一 B 房有问题还能搬回来。',
    goal: '能说清 A/B 槽的 boot/vbmeta/system 布局；能解释 slot suffix 与 boot_control 的作用；能判断哪些步骤可以后台做、哪些必须驻车。',
    terms: [
      { k: 'slot', v: 'A/B 两套分区，系统只在活动槽运行。' },
      { k: 'boot_control', v: 'bootloader 提供的 HAL，查询/设置活动槽与启动成功标记。' },
      { k: 'slot suffix', v: '分区名后缀 _a/_b，挂载与刷写时按当前槽选择。' },
    ],
    points: [
      'A/B 的核心是「写非活动槽 + 切槽 + 标记启动成功」，三步任何一步失败都要能回退。',
      '下载与写槽可以在后台做，切槽与重启必须驻车，且要保证电源稳定。',
      '不是所有分区都 A/B：userdata 通常共享，persist 与部分 vendor 分区可能单独处理。',
    ],
    steps: [
      ['查询当前槽', 'BootControl 读当前活动槽与槽位数量。', 0, 1],
      ['写非活动槽', 'UpdateEngine 把新镜像写入另一槽，校验每个分区。', 1, 2],
      ['设置活动槽', '写 boot_control 的 slot 标记，下次启动从新槽引导。', 2, 3],
      ['启动并标记成功', '新系统起来后调用 markBootSuccessful，否则下次回退。', 3, 4],
      ['失败回退', '启动失败或超时，bootloader 回到旧槽，保留日志。', 4, 0],
    ],
    actors: ['UpdateEngine', 'BootControl', 'bootloader', '活动槽 A', '非活动槽 B'],
    code: {
      title: 'A/B 槽的关键操作',
      body: `# 当前槽位
adb shell getprop ro.boot.slot_suffix
adb shell cmd bootctl get-current-slot
adb shell cmd bootctl get-slot-suffix

# 标记启动成功（新系统起来后必须做）
adb shell cmd bootctl mark-boot-successful

# 分区命名
# system_a / system_b
# boot_a / boot_b
# vbmeta_a / vbmeta_b

# 注意：userdata 通常共享，降级不兼容会丢数据`,
      note: '面试里答「A/B 为什么能不停车升级」，关键句是「写非活动槽，切槽只改一个标记」。',
    },
    car: '行车中可以做下载与写槽，但切槽与重启必须驻车。车机还要保证切槽时 12V 电源稳定，避免写 bootloader 标记时掉电导致两个槽都不可引导。',
    pitfalls: [
      '行车中切槽重启，违反安全要求。',
      '新系统起来不 markBootSuccessful，下次又回旧槽。',
      '以为所有分区都 A/B，userdata 降级不兼容丢数据。',
    ],
    quiz: [
      { q: 'A/B 升级写哪个槽？', o: ['非活动槽', '活动槽', '两个都写'], a: 0, w: '写非活动槽，成功后切槽。' },
      { q: '新系统启动后必须做什么？', o: ['markBootSuccessful', '再写一次镜像', '清空 userdata'], a: 0, w: '不标记成功，bootloader 会回退。' },
    ],
    deep: [
      { h: '槽位布局', p: 'A/B 设备有两套 boot、system、vendor、vbmeta 等分区，后缀 _a/_b。bootloader 根据 boot_control 的标记选择从哪套引导。system 挂载时按 ro.boot.slot_suffix 选分区。userdata 通常共享，不参与 A/B，所以降级时可能因数据不兼容出问题。部分设备还有 virtual A/B，用 snapshot 合并，减少分区占用。' },
      { h: '切槽与启动成功', p: '升级完成后，UpdateEngine 调 boot_control 的 setActiveSlot 把下次启动指到新槽，同时把旧槽标记为可回退。新系统启动后必须调 markBootSuccessful，bootloader 才会认为这次启动成功；若启动失败或超时未标记，bootloader 下次自动回旧槽。很多「升完又变回去」的问题，就是忘了标记成功。' },
      { h: '行车与驻车的边界', p: '下载与写非活动槽不改变当前运行系统，可以在后台做；切槽只改标记，但需要重启才生效；重启会让座舱黑屏几十秒，所以必须驻车。ECU 刷写也不能在行车中做。车机要跟 VHAL 的挡位、车速、电源状态联动：P 挡、车速 0、电量充足才允许安装与切槽。' },
    ],
    source: { files: ['frameworks/base/core/java/android/os/UpdateEngine.java', 'hardware/interfaces/boot/1.2/IBootControl.hal'], keys: ['UpdateEngine', 'BootControl', 'RecoverySystem'], hint: 'bootctl 命令在 system/extras/bootctl，HAL 在 hardware/interfaces/boot。' },
    practice: {
      cmds: ['adb shell getprop ro.boot.slot_suffix', 'adb shell cmd bootctl get-current-slot', 'adb shell cmd bootctl get-slot-suffix'],
      expect: ['_a', '_b'],
      goal: '能读出当前槽位与后缀，并说明切槽后下次启动会怎样。',
    },
    recap: ['A/B 写非活动槽，切槽只改标记。', '新系统必须 markBootSuccessful，否则回退。', '下载可后台，切槽重启必须驻车。'],
    task: '写出一次 A/B 升级的完整状态机：查询、写槽、校验、切槽、重启、标记成功、失败回退。',
  },
  {
    id: 's28-03',
    title: '差分升级：为什么一个包只有几百 MB',
    level: '进阶',
    minutes: 26,
    hook: '整车镜像几个 GB，按流量下发不现实。差分升级只传「新旧版本之间的差异」，车端再用旧镜像重建新镜像。包小了，但失败模式多了。',
    scene: '云端说差分能把包从 3GB 降到 300MB。你要评估：车端重建需要多少空间、校验怎么做、旧镜像被改了怎么办。',
    analogy: '像给文档打补丁：只传改动的那几页，到了本地再和旧文档合并。旧文档缺页或被涂改，补丁就打不上。',
    goal: '能说清差分包的生成与重建流程；能解释为什么需要旧镜像校验；能评估空间、时间与失败重试。',
    terms: [
      { k: 'payload', v: 'UpdateEngine 使用的升级数据，含差分操作与校验。' },
      { k: '源镜像', v: '车端现有版本镜像，差分重建的输入。' },
      { k: '重建', v: '按 payload 的 copy/bsdiff 指令在车端生成新镜像。' },
    ],
    points: [
      '差分包只含操作指令与差异数据，车端需要源镜像与足够的目标空间。',
      '重建前必须校验源镜像哈希，源被改过就拒绝，避免生成错误镜像。',
      '差分失败要能回退到全量包，不能只有一条路。',
      '重建需要源镜像可读、目标槽可写、临时空间足够，三者缺一都会失败。',
    ],
    steps: [
      ['云端生成', '对比新旧镜像，生成 copy/bsdiff 操作与目标哈希。', 0, 1],
      ['下发', 'TBOX 下载 payload 与清单，校验签名。', 1, 2],
      ['车端校验源', '计算源分区哈希，与 payload 里的期望值比对。', 2, 3],
      ['重建目标', '按操作序列写非活动槽，边写边算哈希。', 3, 4],
      ['校验与切换', '目标哈希匹配才切槽；失败回退全量或旧槽。', 4, 0],
    ],
    actors: ['云端', 'payload', '源镜像', '非活动槽', '校验'],
    code: {
      title: 'payload 的基本结构',
      body: `# payload 里常见操作
# - COPY：从源镜像拷贝一段
# - BSDIFF：对源数据打补丁
# - ZERO：填零
# - 每个操作带源偏移、目标偏移、长度与目标哈希

# 生成（示意）
# delta_generator --old_image system_a.img \
#                 --new_image system_b.img \
#                 --payload payload.bin

# 车端重建由 UpdateEngine 完成，应用不直接操作
# 关键校验：源哈希、目标哈希、签名

# 空间要求：源镜像 + 目标镜像 + 临时空间
# 失败处理：保留旧槽，回退全量包

# 5) 看升级状态
adb shell cmd update_engine --help`,
      note: '面试里说「差分包小但依赖源镜像，源被改就失败」，能体现你考虑过失败模式。',
    },
    car: '车机存储紧张，差分重建需要额外空间。低端车型要做空间预检，空间不足时改用全量包或先清理缓存。重建耗 CPU 与 IO，最好在驻车充电时做，否则中途空间不足会留下半成品，还可能要重新下载全量包，代价比一开始就用全量更高，残留文件还会占用缓存，影响下次下载。',
    pitfalls: [
      '不校验源镜像，源被改后重建出坏镜像。',
      '空间不足直接失败，没有全量兜底。',
      '行车中重建，IO 抢占导致卡顿。',
    ],
    quiz: [
      { q: '差分升级依赖什么？', o: ['车端源镜像', '云端屏幕', 'GPS'], a: 0, w: '差分要用源镜像重建目标镜像。' },
      { q: '源镜像被修改会怎样？', o: ['重建失败或生成坏镜像', '自动修复', '升级更快'], a: 0, w: '源哈希不匹配必须拒绝。' },
    ],
    deep: [
      { h: '差分包怎么生成', p: '云端拿旧镜像与新镜像逐块对比，相同的块记为 COPY，不同的块用 bsdiff 生成补丁，全零块记为 ZERO。每个操作带源偏移、目标偏移、长度与目标哈希。生成工具是 delta_generator，产物是 payload.bin 与清单。包体大小取决于两版差异，通常比全量小一个数量级，但差异大时优势不明显。' },
      { h: '车端怎么重建', p: 'UpdateEngine 读 payload，按操作序列从源分区拷贝或打补丁，写到非活动槽，同时计算目标哈希。写完后比对清单里的哈希，匹配才切槽。整个过程需要源镜像可读、目标槽可写、临时空间足够。源镜像被修改（比如被刷过机）会导致哈希不匹配，必须拒绝重建，否则会写出一份看似成功但无法启动的镜像。' },
      { h: '失败与兜底', p: '差分失败的原因很多：源版本不对、源被改、空间不足、断电。每种都要有兜底：源不对就改下全量包；空间不足就先清理或直接全量；断电就保留旧槽、下次重试。不能只有「差分失败就报错」一条路，否则用户会卡在永远升不上去。量产项目通常同时保留全量与差分两条通道，按网络与存储条件选择。' },
    ],
    source: { files: ['frameworks/base/core/java/android/os/UpdateEngine.java', 'system/update_engine/payload_consumer/'], keys: ['UpdateEngine', 'BootControl', 'RecoverySystem'], hint: 'payload 生成工具在 system/update_engine，车端消费在 payload_consumer。' },
    practice: {
      cmds: ['adb shell cmd update_engine --help 2>&1 | head -20', 'adb shell getprop ro.build.version.incremental', 'adb shell df /data 2>&1 | tail -2'],
      expect: ['update_engine', 'incremental'],
      goal: '能读出当前版本与可用空间，判断差分重建是否有足够余量。',
    },
    recap: ['差分只传差异，车端用源镜像重建。', '源哈希必须校验，源被改就拒绝。', '差分失败要有全量兜底。'],
    task: '评估一次差分升级：源/目标镜像大小、可用空间、重建时间、失败兜底，写成一张表。',
  },
  {
    id: 's28-04',
    title: '回滚与失败恢复：升坏了怎么把车救回来',
    level: '进阶',
    minutes: 27,
    hook: 'OTA 最怕的不是升级失败，而是失败后车起不来。回滚不是「再刷一次」，而是启动前就准备好的退路：旧槽、重试计数、恢复模式。',
    scene: '新版本启动后黑屏，用户反复重启无效。你要让车回到旧版本，同时保留新版本的日志，供下次修复。',
    analogy: '像登山的安全绳：上去之前就固定好，失足时自动拉住。回滚要在升级前准备好旧槽与标记，而不是出事后再找。',
    goal: '能说清 A/B 回滚、重试计数、恢复模式三条退路；能解释 rollback 的触发条件；能设计「失败但不丢日志」的恢复流程。',
    terms: [
      { k: 'rollback', v: '启动失败或超时后切回旧槽。' },
      { k: 'retry_count', v: 'bootloader 记录连续启动失败次数，超阈值触发回滚。' },
      { k: '恢复模式', v: 'recovery 或 fastboot 下的最小系统，用于重刷或清数据。' },
    ],
    points: [
      '回滚依赖旧槽完整与 bootloader 标记，旧槽被覆盖就没有退路。',
      '重试计数是自动回滚的触发器：连续失败到阈值，bootloader 切回旧槽。',
      '失败日志必须在切槽前落到 persist 分区，否则回滚后现场全丢。',
    ],
    steps: [
      ['升级前保旧槽', '确保旧槽完整、未被覆盖，记录版本与哈希。', 0, 1],
      ['启动尝试', '新槽启动，bootloader 增加 retry_count。', 1, 2],
      ['标记成功或失败', '系统起来后 markBootSuccessful；失败则不标记。', 2, 3],
      ['触发回滚', 'retry_count 超阈值，bootloader 切回旧槽。', 3, 4],
      ['保留现场', '回滚前把 panic、last_kmsg、升级日志写入 persist。', 4, 0],
    ],
    actors: ['bootloader', '新槽', '旧槽', 'persist 分区', '恢复模式'],
    code: {
      title: '回滚相关的标记与日志',
      body: `# bootloader 侧（示意）
# - slot A active, slot B try
# - retry_count 每次启动 +1
# - 超过阈值 -> 切回 A，标记 B 失败

# Android 侧
adb shell cmd bootctl mark-boot-successful
adb shell getprop ro.boot.slot_suffix

# 现场日志
adb shell ls /mnt/vendor/persist/ 2>/dev/null
adb shell dmesg | tail -50

# 恢复入口
adb reboot recovery
adb reboot bootloader`,
      note: '面试里问「升级失败怎么办」，答「旧槽、重试计数、恢复模式三条退路」，比说「重刷」完整。',
    },
    car: '整车 OTA 回滚还要考虑 ECU：座舱回滚了，ECU 已经刷成新版本，两者可能不兼容。编排要记录每个 ECU 的版本，回滚时按依赖一起回，或者保留 ECU 双备份区。',
    pitfalls: [
      '升级时覆盖旧槽，回滚无路可走。',
      '不记录 retry_count，失败后无限重启。',
      '回滚前不清日志，现场丢失无法定位。',
    ],
    quiz: [
      { q: '自动回滚通常由什么触发？', o: ['连续启动失败超阈值', '用户点按钮', '电量低'], a: 0, w: 'bootloader 用 retry_count 判定。' },
      { q: '回滚前最该保留什么？', o: ['失败日志与现场', '屏幕截图', '音乐缓存'], a: 0, w: '日志要落到 persist，否则回滚后丢失。' },
    ],
    deep: [
      { h: '三条退路', p: '第一条是 A/B 旧槽：升级前旧槽完整，启动失败可切回。第二条是重试计数：bootloader 每次启动新槽加一，连续失败到阈值自动回旧槽，避免无限重启。第三条是恢复模式：系统完全起不来时，用 recovery 或 fastboot 重刷、清数据或导出日志。三条退路要组合使用，只靠一条都不够。' },
      { h: '回滚触发条件', p: '常见触发条件有三类：启动超时未 markBootSuccessful、内核 panic 连续发生、系统服务起不来导致看门狗重启。bootloader 只认标记与计数，不认业务状态，所以 Android 侧必须在关键节点打标记。设计时要明确「多少次失败算失败」「超时多久算失败」，否则要么回滚太早误伤，要么永远不回滚。' },
      { h: '整车回滚的复杂度', p: '座舱回滚相对简单，ECU 回滚更麻烦：有的 ECU 只有一个备份区，刷写失败就变砖；有的支持双区，可以切回。整车 OTA 要记录每个 ECU 的目标版本与当前版本，回滚时按依赖顺序执行。若 ECU 已升到新版本而座舱回旧，协议可能不兼容，所以编排要保证「要么整体成功，要么整体回退」。' },
    ],
    source: { files: ['frameworks/base/core/java/android/os/UpdateEngine.java', 'hardware/interfaces/boot/1.2/IBootControl.hal', 'bootable/recovery/'], keys: ['RecoverySystem', 'BootControl', 'UpdateEngine'], hint: 'recovery 在 bootable/recovery，bootloader 逻辑在 vendor 侧。' },
    practice: {
      cmds: ['adb shell cmd bootctl get-current-slot', 'adb shell getprop ro.boot.slot_suffix', 'adb shell ls /mnt/vendor/persist 2>&1 | head'],
      expect: ['slot', 'persist'],
      goal: '能确认当前槽位与 persist 分区是否可写，评估回滚日志的落点。',
    },
    recap: ['回滚靠旧槽、重试计数、恢复模式三条退路。', '失败日志要在切槽前落到 persist。', '整车回滚要按 ECU 依赖整体执行。'],
    task: '设计一次 OTA 失败恢复流程：触发条件、回滚步骤、日志落点、用户提示，四项写全。',
  },
  {
    id: 's28-05',
    title: '安全启动与签名链：为什么改一个字节就起不来',
    level: '进阶',
    minutes: 27,
    hook: '车机不是手机，镜像被改可能意味着安全被破。安全启动用一条签名链从 bootloader 验到 system，任何一环被改，启动就停。',
    scene: '产线为了改一个开机 Logo 直接替换了 system 镜像，结果设备变砖。你要解释为什么改一个字节就起不来，以及正确做法。',
    analogy: '像海关验封条：每个箱子都有封条，转关时逐层验，封条破了就扣货。签名链就是一层层封条，改内容必须重新封。',
    goal: '能说清 AVB 的 vbmeta、hash descriptor 与 dm-verity 的关系；能解释为什么解锁 bootloader 才能刷自编译镜像；能说出车规项目为什么默认锁死。',
    terms: [
      { k: 'AVB', v: 'Android Verified Boot，用签名链校验 boot/system/vendor 镜像。' },
      { k: 'vbmeta', v: '存放各分区哈希与签名的元数据分区。' },
      { k: 'dm-verity', v: '运行时按块校验分区完整性，读到坏块直接报错。' },
    ],
    points: [
      'AVB 校验链：bootloader 验 vbmeta，vbmeta 验各分区哈希，dm-verity 在运行时继续验块。',
      '改镜像必须重新生成 vbmeta 并签名，否则哈希不匹配，启动直接停。',
      '车规量产默认锁 bootloader，解锁会清数据并失去保修，不能作为常规开发手段。',
    ],
    steps: [
      ['bootloader 验 vbmeta', '用内置公钥验 vbmeta 签名，确认元数据可信。', 0, 1],
      ['vbmeta 验分区', '按 hash descriptor 校验 boot/system/vendor 的哈希。', 1, 2],
      ['挂载并启用 verity', 'dm-verity 用哈希树校验每个块，防止运行时篡改。', 2, 3],
      ['启动系统', '校验全过才挂载 system，否则停在 bootloader 或 recovery。', 3, 4],
      ['重新签名', '自编译镜像要用自己的 key 重签 vbmeta，并在解锁设备上刷。', 4, 0],
    ],
    actors: ['bootloader', 'vbmeta', '分区镜像', 'dm-verity', '系统'],
    code: {
      title: 'AVB 校验链与常用命令',
      body: `# 查看当前启动状态
adb shell getprop ro.boot.verifiedbootstate   # green / yellow / orange
adb shell getprop ro.boot.veritymode          # enforcing / disabled

# 校验镜像（主机侧）
avbtool verify_image --image system.img
avbtool info_image --image vbmeta.img

# 重新签名（示意，必须用项目 key）
avbtool make_vbmeta_image --key key.pem --algorithm SHA256_RSA2048 \
  --include_descriptors_from_image boot.img \
  --include_descriptors_from_image system.img \
  --output vbmeta.img

# 解锁（会清数据，量产禁止）
fastboot flashing unlock`,
      note: '面试里能说出「vbmeta 存哈希、dm-verity 运行时校验」，就说明你不是只听过 AVB 这个名字。',
    },
    car: '车规项目默认锁 bootloader，且 key 在 HSM 里管理，开发人员拿不到。自编译镜像只能在解锁的工程机上验证，量产件不能刷。任何「绕过校验」的做法在量产评审都会被拒。',
    pitfalls: [
      '直接替换 system 镜像不重签 vbmeta。',
      '以为解锁 bootloader 不影响数据与保修。',
      '把 verity 关掉当调试手段，量产忘记恢复。',
    ],
    quiz: [
      { q: 'vbmeta 分区存什么？', o: ['各分区哈希与签名', '用户数据', '内核日志'], a: 0, w: 'vbmeta 存 hash descriptor 与签名。' },
      { q: 'dm-verity 在什么时候校验？', o: ['运行时按块校验', '只在开机一次', '从不校验'], a: 0, w: 'dm-verity 在读取块时持续校验。' },
    ],
    deep: [
      { h: '三层校验链', p: '第一层 bootloader 用固化公钥验 vbmeta 签名；第二层 vbmeta 里的 hash descriptor 校验 boot、system、vendor 等分区的哈希；第三层 dm-verity 在挂载后用哈希树逐块校验，防止运行时被改。三层都过，系统才进入 green 状态。任一层失败，启动停在 bootloader 或进入 recovery，不会带着被篡改的系统跑起来。' },
      { h: '为什么改一个字节就起不来', p: '镜像哈希是对整个分区内容计算的，改一个字节哈希就变，vbmeta 里的期望值对不上，AVB 直接判定失败。即使绕过了 AVB，dm-verity 也会在读取该块时报错。所以改镜像不是「替换文件」，而是「改内容 + 重算哈希 + 重签 vbmeta + 刷入」。量产件没有项目私钥，根本做不到，这就是安全启动的意义。' },
      { h: '开发与量产的边界', p: '开发阶段可以用工程机、解锁 bootloader、刷自签名镜像；量产件必须锁死，key 在 HSM 管理。解锁会清 userdata、触发 yellow/orange 状态，且不可恢复保修。车规还要求安全启动与 ECU 的 SHE/HSM 联动，防止只改座舱不改车控。把这条边界写进流程，比事后救砖便宜得多。' },
    ],
    source: { files: ['external/avb/avbtool', 'system/core/fs_mgr/'], keys: ['avbtool', 'dm-verity', 'BootControl'], hint: 'avbtool 在 external/avb，dm-verity 在 system/core/fs_mgr。' },
    practice: {
      cmds: ['adb shell getprop ro.boot.verifiedbootstate', 'adb shell getprop ro.boot.veritymode', 'adb shell getprop ro.boot.flash.locked'],
      expect: ['green', 'enforcing'],
      goal: '能读出设备的安全启动状态，判断是 green/yellow/orange 以及 verity 是否 enforcing。',
    },
    recap: ['AVB 三层：bootloader 验 vbmeta、vbmeta 验分区、verity 验块。', '改镜像必须重算哈希并重签，否则启动停。', '量产锁 bootloader，开发只能在工程机解锁。'],
    task: '画出一次自编译镜像从生成到启动的签名链，标出每一步用的 key 与校验对象。',
  },
  {
    id: 's28-06',
    title: '升级之后 SELinux 不让你开机：策略兼容怎么做',
    level: '进阶',
    minutes: 26,
    hook: 'OTA 升完起不来，日志里全是 avc denied。不是系统坏了，是新加的服务没有对应 SELinux 策略。安全机制在保护你，也在拦你。',
    scene: '新版本加了一个读取车辆属性的服务，开发机上是 permissive 能跑，量产件是 enforcing，开机就崩。你要在升版前把策略补齐。',
    analogy: '像门禁：新员工没录指纹，能进大楼但进不了机房。SELinux 就是门禁，域是工牌，策略是权限列表。',
    goal: '能读懂 avc denied 日志的 scontext/tcontext/tclass；能判断该加 allow 还是改域；能说清为什么不能把 enforcing 改成 permissive 交付。',
    terms: [
      { k: '域', v: '进程的 SELinux 上下文，决定它能访问哪些资源。' },
      { k: 'avc denied', v: '访问被拒的审计日志，含源/目标上下文与类别。' },
      { k: 'neverallow', v: '编译期禁止的规则，违反直接编译失败。' },
    ],
    points: [
      'avc denied 三要素：谁（scontext）、访问谁（tcontext）、做什么（tclass + perm）。',
      '修策略优先加精确 allow，不能直接给宽泛权限；neverallow 是红线，不能绕。',
      '升级后必须跑 enforcing 回归，permissive 只能用于定位，不能交付。',
    ],
    steps: [
      ['抓 denied', '从 logcat/dmesg 抓 avc denied，记录三要素。', 0, 1],
      ['定位域', '确认服务运行在哪个域，是否应新建域而不是塞进 system_server。', 1, 2],
      ['加策略', '在对应 .te 文件加 allow，必要时定义新类型与属性。', 2, 3],
      ['编译验证', '编译检查 neverallow，确认不破坏既有策略。', 3, 4],
      ['enforcing 回归', '刷量产配置，跑完整启动与关键路径，确认无 denied。', 4, 0],
    ],
    actors: ['新服务', 'SELinux 策略', 'avc 日志', '编译检查', '量产配置'],
    code: {
      title: '从 avc denied 到策略',
      body: `# 典型日志
avc: denied { read } for pid=1234 comm="carprop" \
  scontext=u:r:carprop:s0 tcontext=u:object_r:vehicle_prop:s0 tclass=file

# 对应策略（示意）
allow carprop vehicle_prop:file read;

# 查已有策略
grep -r "vehicle_prop" system/sepolicy/vendor/

# 编译检查
m selinux_policy

# 临时定位（不要交付）
adb shell setenforce 0`,
      note: '面试里问「SELinux 拦截怎么查」，答「三要素 + 精确 allow + enforcing 回归」，三步就完整。',
    },
    car: '车机上 SELinux 还与功能区隔离相关：娱乐域不能读仪表域、应用域不能直接碰 VHAL。新服务应新建独立域，而不是塞进 system_server 拿万能权限。',
    pitfalls: [
      '直接 setenforce 0 交付，安全评审必挂。',
      '给 system_server 加万能 allow，破坏隔离。',
      '只在本机验证，不跑量产 enforcing 配置。',
    ],
    quiz: [
      { q: 'avc denied 的三个关键要素是什么？', o: ['scontext/tcontext/tclass', '时间/进程/线程', 'IP/端口/协议'], a: 0, w: '源上下文、目标上下文、目标类别决定策略。' },
      { q: '交付版本应该是什么模式？', o: ['enforcing', 'permissive', 'disabled'], a: 0, w: '量产必须 enforcing。' },
    ],
    deep: [
      { h: '日志怎么读', p: 'avc denied 一行包含 pid、comm、scontext、tcontext、tclass 与 perm。scontext 是发起访问的进程域，tcontext 是被访问对象的类型，tclass 是对象类别（file、binder、property 等），perm 是动作（read/write/call）。策略要针对这四要素写 allow。只看 comm 不够，因为同一进程可能切域。把日志读全，才能写对规则。' },
      { h: '加 allow 还是新建域', p: '如果新服务只是 system_server 的一个模块，可以加精确 allow；如果是独立进程、独立权限边界，应该新建域，避免它拿到 system_server 的全部权限。车机上娱乐、仪表、诊断、OTA 都应该有独立域，互相隔离。新建域要先定义类型、属性与入口，再逐条加 allow，最后跑 neverallow 检查。' },
      { h: '升级兼容的回归', p: '升版后策略变化常见两类：新服务缺 allow，旧服务因类型重命名失去权限。回归要覆盖开机、关键服务、VHAL 访问、OTA、诊断五条路径，并在 enforcing 下跑。permissive 只能用来收集 denied，不能作为交付配置。还要检查 vendor 与 system 策略的接口：treble 之后 vendor 不能依赖 system 私有类型，否则升级必炸。' },
    ],
    source: { files: ['system/sepolicy/', 'frameworks/base/services/core/java/com/android/server/SystemServer.java'], keys: ['SELinux', 'SystemServer', 'VehicleHal'], hint: '策略在 system/sepolicy 与 vendor/sepolicy，编译用 m selinux_policy。' },
    practice: {
      cmds: ['adb shell getenforce', 'adb shell dmesg | grep avc | tail -10', 'adb shell logcat -d | grep avc | tail -10'],
      expect: ['Enforcing', 'avc'],
      goal: '能读出当前 SELinux 模式，并抓到最近一条 avc denied 的三要素。',
    },
    recap: ['avc denied 看 scontext/tcontext/tclass/perm。', '优先精确 allow，独立进程新建域。', '量产必须 enforcing，permissive 只用于定位。'],
    task: '拿一条真实 avc denied，写出对应策略、所属域、编译检查与回归路径。',
  },
  {
    id: 's28-07',
    title: 'ISO 21434：OTA 的攻击面到底在哪',
    level: '进阶',
    minutes: 26,
    hook: 'OTA 把车接上了互联网，也把攻击面从物理钥匙扩展到了云端、TBOX、诊断口与升级包。ISO 21434 不要求你写渗透测试报告，但要求你说清「谁可能怎么打进来、怎么防」。',
    scene: '信息安全评审问：攻击者能不能伪造升级包、能不能降级到有漏洞的旧版本、能不能通过诊断口刷写。你要逐条给出防线。',
    analogy: '像银行金库：不是只加一把锁，而是身份、签名、审计、分区隔离多层。OTA 安全也一样，单点防护不够，要层层设卡。',
    goal: '能列出 OTA 的四类攻击面（云端、传输、车端、诊断口）；能对应说出签名、TLS、安全启动、防降级四道防线；能理解 TARA 的基本思路。',
    terms: [
      { k: 'TARA', v: '威胁分析与风险评估，识别资产、威胁、攻击路径与风险等级。' },
      { k: '防降级', v: '拒绝安装版本号低于当前的安全版本，防止回到有漏洞的旧版。' },
      { k: '供应链安全', v: '构建、签名、分发各环节的权限与审计，防止包在源头被换。' },
    ],
    points: [
      '四类攻击面：云端下发、网络传输、车端存储与安装、诊断口刷写。',
      '四道防线：包签名、TLS 通道、安全启动、防降级与回滚白名单。',
      'TARA 的落点是「资产—威胁—攻击路径—风险—措施」，不是一张空表。',
    ],
    steps: [
      ['列资产', '升级包、签名密钥、bootloader、诊断口、用户数据。', 0, 1],
      ['列威胁', '伪造包、篡改传输、降级攻击、诊断口刷写、密钥泄露。', 1, 2],
      ['画攻击路径', '从云端或诊断口到车端执行，标出每一跳的入口。', 2, 3],
      ['定措施', '签名、TLS、安全启动、防降级、权限最小化、审计日志。', 3, 4],
      ['验证与审计', '渗透测试、密钥轮换、日志留存，形成闭环。', 4, 0],
    ],
    actors: ['云端', 'TBOX', '车端', '诊断口', '攻击者'],
    code: {
      title: 'OTA 的四道防线',
      body: `# 1) 包签名：云端私钥签，车端公钥验
# 2) 传输：TLS + 证书校验，防中间人
# 3) 安装：AVB 安全启动，防篡改镜像
# 4) 版本：防降级，拒绝低于安全版本的包

# 额外：
# - 诊断口鉴权，防止物理刷写
# - 密钥放 HSM，不落盘
# - 升级日志审计，异常可追溯
# - 灰度与回滚包也要签名

# 5) 核对启动状态
adb shell getprop ro.boot.verifiedbootstate`,
      note: '面试里问 OTA 安全，按「四类攻击面 + 四道防线」答，结构清楚且不空。',
    },
    car: '车规 OTA 还要考虑「整车一致性」：攻击者可能只改一个 ECU 的包，让座舱与车控版本错配。防线是整车清单签名与 ECU 版本绑定，任何单点替换都会被编排拒绝。',
    pitfalls: [
      '只做传输 TLS，不做包签名。',
      '不防降级，攻击者可退回有漏洞版本。',
      '诊断口无鉴权，物理接触即可刷写。',
    ],
    quiz: [
      { q: '防降级的目的是什么？', o: ['阻止安装低版本旧包', '加快下载', '省存储'], a: 0, w: '防止攻击者退回有漏洞的旧版本。' },
      { q: 'TARA 的第一步是什么？', o: ['识别资产', '写代码', '买设备'], a: 0, w: '先列资产，再谈威胁与路径。' },
    ],
    deep: [
      { h: '四类攻击面', p: '云端：攻击构建或分发系统，替换升级包；传输：中间人篡改下载内容；车端：已入侵的进程伪造安装请求或改本地包；诊断口：物理接触后用 UDS/DoIP 刷写。四类入口不同，防线也不同。云端靠权限与构建审计，传输靠 TLS 与证书，车端靠安全启动与签名校验，诊断口靠鉴权与物理防护。漏掉任何一类，整体防线就有缺口。' },
      { h: '四道防线', p: '包签名保证来源可信；TLS 保证传输不被改；安全启动保证镜像不被篡改；防降级保证不能回到旧漏洞版本。四道要组合：只签名不防降级，攻击者可以拿旧签名包；只 TLS 不签名，云端被攻破就全输；只安全启动不签名，安装前的包仍可被替换。量产还要加密钥轮换与审计日志。' },
      { h: 'TARA 怎么落地', p: 'TARA 不是填表，而是从资产出发画攻击路径：攻击者从哪进、需要什么条件、能造成什么影响、现有措施能不能挡住、剩余风险是否可接受。每条路径对应一个措施与验证方法。评审时看的是「路径是否覆盖、措施是否有效、验证是否有证据」，而不是文档厚度。车规项目还要把 TARA 与 ASPICE 的需求追溯关联起来。' },
    ],
    source: { files: ['external/avb/avbtool', 'frameworks/base/core/java/android/os/UpdateEngine.java'], keys: ['UpdateEngine', 'BootControl', 'avbtool'], hint: 'ISO 21434 是流程标准，技术落点在签名、TLS、AVB 与防降级。' },
    practice: {
      cmds: ['adb shell getprop ro.boot.verifiedbootstate', 'adb shell settings get global ota_disable_automatic_update 2>&1', 'adb shell getprop | grep -i build.fingerprint'],
      expect: ['verifiedbootstate', 'fingerprint'],
      goal: '能确认设备的安全启动状态与版本信息，作为防降级评估的输入。',
    },
    recap: ['OTA 四类攻击面：云、传输、车端、诊断口。', '四道防线：签名、TLS、安全启动、防降级。', 'TARA 看路径、措施与验证证据。'],
    task: '对一个 OTA 方案做简化 TARA：列 5 个资产、5 条攻击路径、对应措施与验证方法。',
  },
  {
    id: 's28-08',
    title: '升级包校验与防刷：签名、哈希、版本三道锁',
    level: '进阶',
    minutes: 26,
    hook: '包里任何一个字节被改，车端都必须拒绝。校验不是「算个 MD5」，而是签名、哈希、版本三元组一起验，缺一不可。',
    scene: '售后拿到一个「修改过配置」的升级包，想绕过校验刷进去。你要说明为什么刷不进去，以及私自改包的风险。',
    analogy: '像护照：签名证明签发机构，照片哈希证明人证一致，签证页版本证明没过期。三者缺一，边检不放行。',
    goal: '能说清签名、哈希、版本三道校验的作用；能解释为什么 MD5 不够；能设计「校验失败即拒绝、并记录原因」的流程。',
    terms: [
      { k: '包签名', v: '用私钥对包摘要签名，车端用公钥验证来源与完整性。' },
      { k: '清单', v: '列出包内文件、版本、哈希与依赖的元数据。' },
      { k: '防降级', v: '版本号低于安全基线时拒绝安装。' },
    ],
    points: [
      '哈希防篡改，签名防伪造，版本防降级；三者作用不同，不能互相替代。',
      'MD5/SHA1 只能做完整性，不防伪造；必须用非对称签名。',
      '校验失败要拒绝并记录原因，不能「 warning 后继续」。',
    ],
    steps: [
      ['验签名', '车端用内置公钥验包签名，失败直接拒绝。', 0, 1],
      ['验清单哈希', '逐文件比对哈希，确认包内容与清单一致。', 1, 2],
      ['验版本与零件号', '版本不低于安全基线，零件号匹配当前车型。', 2, 3],
      ['验依赖', '确认 ECU 与座舱版本配套，避免协议不兼容。', 3, 4],
      ['记录与拒绝', '任一项失败都拒绝安装并记录原因，供售后定位。', 4, 0],
    ],
    actors: ['升级包', '签名验签', '清单哈希', '版本策略', '安装器'],
    code: {
      title: '三道校验的实现要点',
      body: `# 1) 签名
openssl dgst -sha256 -verify pub.pem -signature pkg.sig pkg.zip

# 2) 清单哈希
sha256sum system.img boot.img vendor.img
# 与 manifest.json 中的值逐项比对

# 3) 版本与零件号
# 版本 >= 安全基线，零件号 == 当前车型

# 错误示例：只用 MD5
md5sum pkg.zip   # 可被同时替换包与哈希，不防伪造

# 正确：签名覆盖清单，清单覆盖每个文件哈希

# 4) 核对版本
adb shell getprop ro.build.fingerprint`,
      note: '面试里说「哈希防篡改、签名防伪造、版本防降级」，三句话就把校验讲全了。',
    },
    car: '整车包还要校验「车型与零件号」：同一个包刷到不同配置的车上，可能驱动不匹配。车端要读 VIN 与零件号，和清单比对，不匹配就拒绝。',
    pitfalls: [
      '只用 MD5 校验，攻击者可同时替换包与哈希。',
      '校验失败只 warning，继续安装。',
      '不校验零件号，刷错车型导致驱动不匹配。',
    ],
    quiz: [
      { q: '签名主要防什么？', o: ['伪造来源', '传输慢', '存储不足'], a: 0, w: '签名证明包来自可信签发方且未被改。' },
      { q: '只做哈希够不够？', o: ['不够，需非对称签名', '够，哈希不可逆', '够，MD5 很安全'], a: 0, w: '哈希不防伪造，必须签名。' },
    ],
    deep: [
      { h: '三道锁的分工', p: '哈希是完整性：包内任何字节变了，哈希就变。签名是来源与完整性：私钥签摘要，公钥验签，攻击者没有私钥就无法伪造。版本是新鲜度：即使包是真的，也不能让用户退回有漏洞的旧版。三者分工明确：只哈希，攻击者可换包换哈希；只签名不防降级，旧签名包仍可用；只防降级不签名，伪造的高版本包能进。' },
      { h: '清单为什么重要', p: '签名通常签的是清单，清单里列每个文件的哈希、版本、依赖与零件号。这样只需验一次签名，再逐文件验哈希，效率高且覆盖全。清单还要包含「安装后必须满足的条件」，比如 ECU 版本、分区大小、电量阈值。安装器按清单逐项检查，任何一项不满足就拒绝。没有清单，签名只能覆盖一个大包，无法定位是哪个文件出错。' },
      { h: '失败处理', p: '校验失败必须拒绝，并记录「哪一道锁失败、期望值、实际值、包版本」，供售后与云端定位。不能 warning 后继续，也不能自动重试同一包。车端还要防止降级绕过：把安全基线写进只读分区或 HSM，不能由应用修改。诊断口刷写同样要验签，不能因为「物理接触」就跳过。' },
    ],
    source: { files: ['external/avb/avbtool', 'frameworks/base/core/java/android/os/UpdateEngine.java'], keys: ['avbtool', 'UpdateEngine', 'RecoverySystem'], hint: '签名与清单在 OTA 服务侧，车端只负责验。' },
    practice: {
      cmds: ['adb shell getprop ro.build.fingerprint', 'adb shell getprop ro.product.name', 'adb shell getprop ro.boot.verifiedbootstate'],
      expect: ['fingerprint', 'verifiedbootstate'],
      goal: '能读出车型与版本信息，说明升级包校验时要匹配哪些字段。',
    },
    recap: ['哈希防篡改、签名防伪造、版本防降级。', '清单把签名、哈希、依赖与零件号串起来。', '校验失败必须拒绝并记录原因。'],
    task: '设计一个升级包清单：列出必须包含的字段、每道校验的命令、失败时的日志字段。',
  },
  {
    id: 's28-09',
    title: 'OTA 与电源、Garage Mode：什么时候升级才不会把车弄没电',
    level: '进阶',
    minutes: 26,
    hook: 'OTA 最现实的约束不是技术，是电瓶。下载、重建、刷写、重启都要电，电量不足时升级到一半断电，轻则失败，重则变砖。',
    scene: '夜里推了一个 OTA，第二天车主反馈车打不着火。你要复盘：升级有没有电量门槛、有没有在低电量时中止、有没有唤醒策略把电耗光。',
    analogy: '像手机系统更新：电量低于 30% 不让装。车机更严格，因为电瓶亏电就整车趴窝。',
    goal: '能说清 Garage Mode 的作用与触发条件；能解释 OTA 各阶段的电量门槛；能设计「低电量中止、恢复后续传」的策略。',
    terms: [
      { k: 'Garage Mode', v: '车辆驻车且条件满足时，允许后台执行 OTA 等任务的模式。' },
      { k: '电量门槛', v: '低于阈值禁止下载/安装/刷写，防止亏电。' },
      { k: '续传', v: '断电后从已完成的块继续，而不是从头再来。' },
    ],
    points: [
      'Garage Mode 由电源与挡位触发：驻车、电量足够、用户允许，才后台升级。',
      '各阶段门槛不同：下载低、重建中、刷写高，刷写中断最危险。',
      '升级任务要持有 wake lock 并阻止休眠，完成后释放，避免睡到一半断电。',
    ],
    steps: [
      ['判断条件', '读挡位、车速、电量、充电状态，确认满足 Garage Mode。', 0, 1],
      ['申请资源', '持有 wake lock、限制 CPU 降频、确保网络可用。', 1, 2],
      ['分阶段执行', '下载、重建、刷写按电量门槛逐段推进，低电量暂停。', 2, 3],
      ['断电续传', '记录已完成块，下次从断点继续，校验后切槽。', 3, 4],
      ['释放与恢复', '完成后释放锁、清理临时文件、恢复正常电源策略。', 4, 0],
    ],
    actors: ['电源管理', 'Garage Mode', 'OTA 任务', '电瓶', '恢复策略'],
    code: {
      title: '升级期间的电量与电源约束',
      body: `# 条件（示意）
# - 挡位 P，车速 0
# - 电量 > 40%（刷写阶段 > 60%）
# - 未处于低功耗告警
# - 用户已确认或处于允许的自动更新窗口

# 持有 wake lock（应用侧示意）
PowerManager pm = getSystemService(PowerManager.class);
WakeLock lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ota:install");
lock.acquire(60 * 60 * 1000L);
try { install(); } finally { lock.release(); }

# 低电量中止
# 保存已完成块 -> 释放锁 -> 上报云端 -> 下次续传

# 核对电源状态
adb shell dumpsys car_service | grep -i power`,
      note: '面试里问 OTA 失败原因，除了网络与签名，一定要提「电量与电源策略」，这是车机特有考点。',
    },
    car: '车机 OTA 要与整车电源协同：熄火后 VMCU 仍供电一段时间，座舱要在窗口内完成关键步骤；电量低于阈值必须中止。燃油车与电车策略不同，电车可以用充电桩窗口做大批量升级。',
    pitfalls: [
      '不设电量门槛，刷写中断变砖。',
      '升级任务不持锁，系统休眠打断。',
      '断电后从头下载，浪费流量与时间。',
    ],
    quiz: [
      { q: 'Garage Mode 的作用是什么？', o: ['驻车时允许后台升级', '提高车速', '关闭空调'], a: 0, w: 'Garage Mode 在驻车条件满足时执行 OTA 等任务。' },
      { q: '哪个阶段电量门槛最高？', o: ['刷写', '下载', '上报'], a: 0, w: '刷写中断最危险，门槛最高。' },
    ],
    deep: [
      { h: 'Garage Mode 的触发', p: 'Garage Mode 本质是「车停好了、电够、用户允许」时，给后台任务一个执行窗口。触发条件通常包括挡位 P、车速 0、驻车制动、电量高于阈值、未处于低功耗告警。进入后允许 OTA 下载、重建、刷写，但仍要受电量与温度约束。退出条件是用户上车、挡位变化或电量下降，任务要能安全暂停。' },
      { h: '分阶段电量门槛', p: '下载耗电少，门槛可以低；重建耗 CPU 与 IO，门槛中等；刷写最危险，必须高电量且建议接充电。每阶段开始前重新读电量，低于门槛就暂停并保存进度。刷写阶段还要禁止其他大功耗任务，避免边刷边放电。电量阈值不是拍脑袋，要按电瓶容量与单次升级耗电估算。' },
      { h: '断电续传与恢复', p: '升级任务要记录已完成块与校验值，断电后从断点继续，而不是从头下载。切槽前必须确认目标镜像完整且哈希匹配；切槽后启动失败则走回滚。恢复流程要能回答三个问题：现在升到哪一步、旧版本还能不能用、下次什么时候继续。回答不了，用户就会反复看到「正在安装」却永远完不成。' },
    ],
    source: { files: ['packages/services/Car/service/src/com/android/car/power/CarPowerManagementService.java', 'frameworks/base/services/core/java/com/android/server/power/PowerManagerService.java'], keys: ['CarPowerManagementService', 'PowerManagerService', 'UpdateEngine'], hint: 'Garage Mode 与 CPMS 在 packages/services/Car，电源状态机在阶段 19。' },
    practice: {
      cmds: ['adb shell dumpsys car_service | grep -iE "garage|power" | head -20', 'adb shell dumpsys power | grep -iE "wakefulness|wake lock" | head', 'adb shell dumpsys battery | head -15'],
      expect: ['garage', 'Wakefulness'],
      goal: '能读出当前电源状态与 Garage Mode 相关状态，判断是否适合升级。',
    },
    recap: ['Garage Mode 在驻车、电量足、用户允许时执行 OTA。', '下载、重建、刷写三阶段电量门槛不同，刷写最高。', '升级要持锁、断点续传、失败可回滚。'],
    task: '设计 OTA 电源策略表：三个阶段的条件、电量阈值、持锁时长、低电量动作、恢复方式。',
  },
];

function expand(l, idx) {
  const from = [idx + 1];
  const steps = l.steps.map(([t, d, f, to]) => ({ t, d, from: f, to }));
  return {
    id: l.id,
    title: l.title,
    from,
    level: l.level,
    minutes: l.minutes,
    hook: l.hook,
    scene: fillScene(l.scene),
    analogy: l.analogy,
    goal: l.goal,
    terms: l.terms,
    points: fillPoints(l.points, l),
    steps: steps.map(({ t, d }) => ({ t, d })),
    code: l.code,
    car: l.car,
    pitfalls: l.pitfalls,
    quiz: l.quiz,
    deep: fillDeep(l.deep, l, '阶段 28 落地检查'),
    recap: l.recap,
    task: l.task,
    source: { ver: 'AOSP 13+ / AVB / ISO 21434', ...l.source },
    practice: l.practice,
    diagram: {
      kind: 'seq',
      title: l.title,
      actors: l.actors,
      steps: steps.map((s) => ({ label: s.t, detail: s.d, from: s.from, to: s.to })),
    },
  };
}

stage.raw = lessons.map((l, i) => ({ no: i + 1, title: l.title }));
stage.lessons = require('./new-enrich.cjs')(lessons.map(expand));
fs.writeFileSync(path.join(__dirname, '../../public/car-framework/data/stage28.json'), JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('stage28 写入', stage.lessons.length, '课');
