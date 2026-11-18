const fs = require('fs');
const path = require('path');
const fillDeep = require('./deep-fill.cjs');
const { fillPoints, fillScene } = require('./content-fill.cjs');

const stage = {
  no: 30,
  id: 's30',
  title: '平台适配与量产合规',
  subtitle: '高通 8155/8295 / MTK·瑞芯微·芯驰差异 / BSP 与设备树 / Yocto 与 AOSP 混合构建 / CTS·VTS·GTS·GAS / ISO 26262 / ASPICE / 量产交付 / 架构总装',
  source: '按当前在招 JD 补写：智联「8155/8295、芯驰、MTK、瑞芯微、Yocto/Buildroot」、光庭「芯片平台适配范围、CTS/VTS/GAS」、奔驰「ASPICE SYS.2–SYS.5」、一汽/嘉定「ISO 26262」的要求，结合 AOSP BSP、Yocto 与行业流程整理',
  why: '同样的 Framework 代码，换一颗芯片就要重做 BSP、HAL、显示与电源适配；量产还要过 CTS/VTS、功能安全与 ASPICE。这个阶段补的是「从能跑到能交付」的那部分，也是 8 年以上岗位必问的内容。',
};

const lessons = [
  {
    id: 's30-01',
    title: '高通 8155/8295：座舱平台的算力与分区怎么分',
    level: '进阶',
    minutes: 27,
    hook: '8155 和 8295 不是「更快的 CPU」，而是把座舱、仪表、ADAS、音频、显示都塞进一颗 SoC。理解分区，才能理解为什么多屏会互相抢资源。',
    scene: '项目从 8155 换到 8295，产品问「能不能多开一路 4K 屏」。你要从 CPU/GPU/ISP/显示输出/内存带宽五个维度回答，而不是只说「性能够」。',
    analogy: '像一栋楼：8155 是两室一厅，8295 是三室两厅。房间多了，但水管、电闸、走廊还是共享的，人多了一样堵。',
    goal: '能说出 8155/8295 的定位差异与典型分区（座舱、仪表、ADAS、音频）；能解释多屏与多系统的资源竞争；能判断换平台时哪些适配要重做。',
    terms: [
      { k: '座舱域控', v: '把中控、仪表、HUD、后排屏集中到一颗 SoC 的控制器。' },
      { k: '分区', v: '用 Hypervisor 或容器把不同系统/功能隔离开。' },
      { k: '显示输出', v: 'SoC 的显示控制器路数，决定能接几块屏。' },
    ],
    points: [
      '8155 与 8295 的主要差异在 CPU/GPU 算力、AI 算力、显示输出与内存带宽，不是单一频率。',
      '座舱域控常见分区：Android 座舱、QNX 仪表、ADAS/视觉、音频 DSP；分区共享内存与总线。',
      '换平台要重做 BSP、HAL、显示时序、电源策略与温控，Framework 层相对稳定。',
    ],
    steps: [
      ['列需求', '先列屏幕数量、分辨率、帧率、相机路数、AI 算力需求。', 0, 1],
      ['对平台', '按 CPU/GPU/ISP/显示输出/内存带宽逐项对照平台规格。', 1, 2],
      ['划分区', '座舱、仪表、ADAS、音频按安全与实时性分区。', 2, 3],
      ['做适配', 'BSP、HAL、显示时序、电源与温控逐项适配。', 3, 4],
      ['压测验证', '多屏+多相机+AI 同时跑，确认不互相拖垮。', 4, 0],
    ],
    actors: ['产品需求', 'SoC 规格', '分区方案', 'BSP', '压测'],
    code: {
      title: '平台对照的五个维度',
      body: `# 1) CPU：大核数量与频率，决定多任务
# 2) GPU：渲染多屏与 3D 车模
# 3) ISP：相机路数与分辨率
# 4) 显示输出：能接几块屏、最高分辨率/刷新率
# 5) 内存带宽：多屏+相机+AI 的共享上限

# 8155：座舱主流，支持多屏与多系统
# 8295：算力更高，支持更多屏与更强 AI

# 分区
# Android 座舱 / QNX 仪表 / ADAS / 音频 DSP
# 共享内存与总线，需要 Hypervisor 隔离`,
      note: '面试里问平台差异，按五个维度答，再说分区，比只背型号参数专业。',
    },
    car: '8155 上多开一路 4K 会挤占 GPU 与内存带宽，导致仪表掉帧；8295 余量更大，但也要算清显示输出路数。换平台不是「插上就能跑」，BSP 与显示时序都要重做。',
    pitfalls: [
      '只看 CPU 跑分，不看显示输出与带宽。',
      '多系统共享资源不做隔离，互相拖垮。',
      '以为换平台只换板子，不改 BSP 与 HAL。',
    ],
    quiz: [
      { q: '换座舱平台时，Framework 层通常怎样？', o: ['相对稳定，BSP/HAL 要重做', '全部重写', '不用改'], a: 0, w: 'Framework 稳定，BSP、HAL、显示与电源要适配。' },
      { q: '多屏场景最先要确认的平台能力是什么？', o: ['显示输出路数与带宽', '摄像头数量', '蓝牙版本'], a: 0, w: '显示输出决定能接几块屏。' },
    ],
    deep: [
      { h: '8155 与 8295 的定位', p: '8155 是高通面向座舱的主流平台，支撑中控、仪表、HUD、后排多屏与多系统；8295 算力更高，能支撑更多屏、更高分辨率与更强 AI。差异不只在 CPU 频率，更在 GPU、ISP、显示输出与内存带宽。选平台要先列需求，再逐项对照，不能只看跑分。' },
      { h: '分区与隔离', p: '座舱域控通常用 Hypervisor 或容器分区：Android 跑座舱应用，QNX 跑仪表与安全相关功能，ADAS 跑视觉，音频 DSP 跑声学。分区共享内存、总线与显示控制器，必须做隔离，否则一个分区卡死会拖垮全车。隔离手段包括 stage-2 页表、独立显示通道、QoS 与看门狗。' },
      { h: '换平台要重做什么', p: 'BSP：设备树、时钟、电源、引脚；HAL：显示、相机、音频、VHAL；显示时序：分辨率、刷新率、多屏相位；电源与温控：休眠唤醒、降频策略；还有 bootloader 与安全启动。Framework 层相对稳定，但 vendor 接口与属性要重新对齐。把这些列成清单，迁移才不会漏。' },
    ],
    source: { files: ['device/', 'hardware/interfaces/', 'frameworks/native/services/surfaceflinger/'], keys: ['Soong', 'SurfaceFlinger', 'BootControl'], hint: '平台相关代码在 device/vendor 树，AOSP 只提供接口与框架。' },
    practice: {
      cmds: ['adb shell getprop ro.board.platform', 'adb shell getprop ro.soc.manufacturer', 'adb shell dumpsys SurfaceFlinger | grep -iE "display|mode" | head'],
      expect: ['platform', 'display'],
      goal: '能读出当前 SoC 平台与显示模式，作为平台适配的起点。',
    },
    recap: ['平台差异看 CPU/GPU/ISP/显示/带宽五个维度。', '座舱域控用分区隔离座舱、仪表、ADAS、音频。', '换平台要重做 BSP、HAL、显示时序、电源与温控。'],
    task: '给一个「中控+仪表+HUD+后排屏+四路相机」的需求选平台，写出五个维度的对照与分区方案。',
  },
  {
    id: 's30-02',
    title: 'MTK、瑞芯微、芯驰：不同芯片平台的适配差异',
    level: '进阶',
    minutes: 26,
    hook: '同样跑 Android，不同芯片的 BSP 结构、HAL 实现、显示管线、电源管理都不一样。拿着高通的适配经验去套 MTK，会在第一个屏亮不起来时卡住。',
    scene: '项目要评估「同一套座舱应用能不能平移到另一颗芯片」。你要说清哪些代码可复用、哪些必须重写、风险在哪。',
    analogy: '像同一款软件换操作系统：界面逻辑能复用，但驱动、文件路径、权限模型要重做。芯片平台就是车机的「操作系统底座」。',
    goal: '能说出 MTK、瑞芯微、芯驰在座舱场景的定位与差异；能列出跨平台可复用与必须重做的部分；能评估迁移工作量与风险。',
    terms: [
      { k: 'BSP', v: '板级支持包：设备树、驱动、启动链与硬件配置。' },
      { k: 'HAL', v: '硬件抽象层，把芯片差异封装成标准接口。' },
      { k: '显示管线', v: '从 GPU 合成到显示控制器的通路，各平台实现不同。' },
    ],
    points: [
      'MTK 偏手机/座舱整合，瑞芯微偏成本与 AIoT，芯驰偏车规与功能安全，定位不同。',
      '可复用：应用、Framework 逻辑、CarService 接口；必须重做：BSP、HAL、显示、电源、安全启动。',
      '迁移风险最高的是显示时序、相机 ISP 与电源管理，不是应用代码。',
    ],
    steps: [
      ['明确平台定位', '按车规等级、算力、成本、生态判断芯片是否适合座舱。', 0, 1],
      ['分可复用', '应用、Framework、Car API 可复用；BSP/HAL 不可。', 1, 2],
      ['列重做清单', '设备树、显示、相机、音频、电源、安全启动逐项列。', 2, 3],
      ['估工作量', '按模块人日估算，标出高风险项。', 3, 4],
      ['先点亮', '先让屏、触控、网络、音频跑通，再谈应用迁移。', 4, 0],
    ],
    actors: ['芯片平台', 'BSP', 'HAL', 'Framework', '应用'],
    code: {
      title: '跨平台复用与重做的边界',
      body: `# 可复用
# - 应用代码、UI、业务逻辑
# - Framework 层逻辑（AMS/WMS/PMS 等）
# - CarService / Car API 接口
# - 部分 HAL 接口定义（AIDL/HIDL）

# 必须重做
# - BSP：设备树、时钟、电源、引脚
# - HAL 实现：显示、相机、音频、VHAL
# - 显示时序与多屏相位
# - 电源管理、温控、安全启动
# - bootloader 与分区布局

# 风险最高
# - 显示点亮与多屏同步
# - 相机 ISP 与多路并发
# - 休眠唤醒与功耗`,
      note: '面试里问跨平台迁移，先划「可复用/必须重做」边界，再点三个高风险项，思路就很清楚。',
    },
    car: '芯驰等车规芯片强调功能安全与实时性，座舱 Android 可能跑在其中一个分区，仪表跑在另一个；瑞芯微偏成本，适合入门车型；MTK 生态成熟，适合快速落地。选型要结合车型定位。',
    pitfalls: [
      '以为应用代码能直接平移，忽略 BSP 与 HAL。',
      '不评估显示与相机风险，迁移后期爆炸。',
      '只看芯片参数，不看车规等级与生态。',
    ],
    quiz: [
      { q: '跨平台迁移时哪部分必须重做？', o: ['BSP 与 HAL', '应用 UI', '业务逻辑'], a: 0, w: 'BSP、HAL、显示与电源必须重做。' },
      { q: '迁移风险最高的通常是？', o: ['显示与相机', '文本颜色', '按钮大小'], a: 0, w: '显示点亮、多屏同步与相机 ISP 风险最高。' },
    ],
    deep: [
      { h: '三类平台的定位', p: 'MTK 生态成熟、整合度高，适合快速落地的座舱项目；瑞芯微偏成本与 AIoT，适合入门车型与后装；芯驰偏车规与功能安全，适合仪表、域控等安全相关场景。定位不同，选型不能只看算力，还要看车规等级、长期供货与工具链。' },
      { h: '复用边界', p: '应用、Framework 逻辑、Car API 基本可复用；BSP、HAL 实现、显示时序、电源策略、安全启动必须重做。HAL 接口定义（AIDL/HIDL）可以复用，但实现要换。把边界划清，迁移工作量才能估准。最常见的错误是把「应用能装上去」当成「平台适配完成」。' },
      { h: '先点亮再迁移', p: '迁移顺序应该是：bootloader 与内核起来、屏亮、触控可用、网络通、音频通、相机出帧、电源休眠正常，最后才是应用迁移。很多项目反过来，先装应用，结果屏都不亮，排查被应用日志淹没。先点亮是平台适配的铁律。' },
    ],
    source: { files: ['device/', 'hardware/interfaces/', 'frameworks/native/'], keys: ['Soong', 'BootControl', 'SurfaceFlinger'], hint: '各平台 BSP 在 vendor 树，AOSP 侧只关心 HAL 接口与 Framework。' },
    practice: {
      cmds: ['adb shell getprop ro.board.platform', 'adb shell getprop ro.hardware', 'adb shell getprop ro.product.board'],
      expect: ['platform', 'hardware'],
      goal: '能读出平台与硬件标识，判断当前设备属于哪类芯片方案。',
    },
    recap: ['MTK/瑞芯微/芯驰定位不同，选型看车规与生态。', '应用与 Framework 可复用，BSP/HAL/显示/电源必须重做。', '迁移先点亮屏与触控，再谈应用。'],
    task: '写一份跨平台迁移评估：可复用模块、重做模块、三个高风险项与工作量估算。',
  },
  {
    id: 's30-03',
    title: 'BSP 适配：设备树、HAL 与驱动怎么对上',
    level: '进阶',
    minutes: 27,
    hook: '同一颗 SoC，换一块板子就可能屏不亮、相机不出帧、休眠醒不来。BSP 适配就是把「硬件怎么接」写进设备树，把「怎么用」写进 HAL 与驱动。',
    scene: '新板子第一次上电，串口有日志但屏不亮。你要按「设备树→驱动→HAL→显示时序」四层排查，而不是直接改 Framework。',
    analogy: '像装修：设备树是水电图，驱动是开关插座，HAL 是面板，Framework 是灯。图错一个引脚，灯就不亮。',
    goal: '能说清设备树、驱动、HAL、Framework 四层的关系；能定位「屏不亮」的四类原因；能列出 BSP 适配的检查清单。',
    terms: [
      { k: '设备树', v: '描述硬件连接与资源的配置文件，内核按它加载驱动。' },
      { k: '驱动', v: '内核里操作硬件的代码，负责初始化、中断与数据。' },
      { k: 'HAL', v: '把驱动能力封装成标准接口，供 Framework 调用。' },
    ],
    points: [
      '四层链路：设备树描述硬件，驱动操作硬件，HAL 封装接口，Framework 调用。',
      '屏不亮先看设备树引脚与电源、再看驱动 probe、再看 HAL 初始化、最后看显示时序。',
      'BSP 适配要按清单走：时钟、电源、引脚、中断、DMA、时序，一项都不能漏。',
    ],
    steps: [
      ['设备树', '确认屏、背光、触控、相机的引脚、时钟、电源、复位配置正确。', 0, 1],
      ['驱动 probe', '看内核日志，确认驱动加载、probe 成功、没有资源冲突。', 1, 2],
      ['HAL 初始化', '看 HAL 是否拿到设备节点、是否配置正确。', 2, 3],
      ['显示时序', '确认分辨率、刷新率、 porch、lane 数与屏规格一致。', 3, 4],
      ['Framework 验证', '用 dumpsys display/SurfaceFlinger 确认图层与模式。', 4, 0],
    ],
    actors: ['设备树', '内核驱动', 'HAL', '显示时序', 'Framework'],
    code: {
      title: 'BSP 四层排查的入口',
      body: `# 1) 设备树
adb shell ls /proc/device-tree/ 2>/dev/null | head
# 主机侧看 dts：引脚、时钟、电源、reset

# 2) 驱动
adb shell dmesg | grep -iE "probe|display|panel|i2c|error" | head -40

# 3) HAL
adb shell logcat -d | grep -iE "display|composer|hwcomposer" | head -30

# 4) 显示时序
adb shell dumpsys SurfaceFlinger | grep -iE "mode|resolution|refresh"

# 常见错
# - 引脚复用错
# - 电源/复位时序不对
# - lane 数或 porch 与屏规格不符`,
      note: '面试里问「新板子屏不亮怎么查」，按设备树、驱动、HAL、时序四层答，比说「换屏试试」专业。',
    },
    car: '车机屏通常有独立背光与电源时序，上电顺序错会黑屏或闪屏。多屏还要确认每块屏的 lane 数与显示控制器输出匹配，否则会花屏或只亮一块。',
    pitfalls: [
      '直接改 Framework，忽略设备树与驱动。',
      '不看 dmesg，凭猜改引脚。',
      '显示时序与屏规格不一致，花屏或黑屏。',
    ],
    quiz: [
      { q: '设备树的作用是什么？', o: ['描述硬件连接与资源', '写应用逻辑', '存用户数据'], a: 0, w: '设备树告诉内核硬件怎么接。' },
      { q: '屏不亮最先看哪一层？', o: ['设备树与驱动 probe', '应用 UI', '蓝牙'], a: 0, w: '先确认硬件描述与驱动是否加载。' },
    ],
    deep: [
      { h: '四层链路', p: '设备树描述引脚、时钟、电源、复位、总线与中断；内核驱动按设备树加载并 probe 硬件；HAL 把驱动能力封装成标准接口；Framework 通过 HAL 使用硬件。四层任何一层错，表现都是「硬件不工作」。屏不亮可能是指脚错、电源时序错、驱动没 probe、HAL 没初始化、时序不匹配，必须逐层排除。' },
      { h: '屏不亮的四类原因', p: '第一类设备树：引脚复用、时钟、电源、复位配错；第二类驱动：probe 失败、资源冲突、固件缺失；第三类 HAL：设备节点打不开、初始化参数错；第四类时序：分辨率、刷新率、porch、lane 数与屏规格不符。排查顺序是从底往上，先看 dmesg，再看 HAL 日志，最后看 Framework dump。' },
      { h: 'BSP 检查清单', p: '时钟：频率与源是否正确；电源：上电顺序、电压、复位时序；引脚：复用、上下拉、驱动能力；中断：触发方式与优先级；DMA：通道与缓存一致性；时序：porch、lane、像素时钟。每项都要有原理图与屏规格作为依据，不能靠试。清单化能避免「亮了一块屏就以为 BSP 完成」。' },
    ],
    source: { files: ['device/', 'hardware/interfaces/', 'frameworks/native/services/surfaceflinger/'], keys: ['BootControl', 'SurfaceFlinger', 'Soong'], hint: '设备树在 kernel/arch/arm64/boot/dts，HAL 在 hardware/interfaces。' },
    practice: {
      cmds: ['adb shell dmesg | grep -iE "probe|panel|display" | tail -20', 'adb shell dumpsys SurfaceFlinger | grep -iE "mode|resolution" | head', 'adb shell ls /proc/device-tree 2>&1 | head'],
      expect: ['probe', 'mode'],
      goal: '能从 dmesg 与 SurfaceFlinger 判断驱动与显示模式是否正常。',
    },
    recap: ['四层链路：设备树、驱动、HAL、Framework。', '屏不亮按四类原因从底往上查。', 'BSP 适配要按清单走，不能靠试。'],
    task: '写一份新板子 BSP 点亮清单：设备树、驱动、HAL、时序各三项检查与对应命令。',
  },
  {
    id: 's30-04',
    title: 'Yocto、Buildroot 与 AOSP：混合构建怎么不打架',
    level: '进阶',
    minutes: 26,
    hook: '座舱不是纯 Android：仪表可能跑 QNX，网关跑 Linux，BSP 用 Yocto 构建，Android 用 Soong。多套构建系统拼在一起，版本、工具链、分区很容易打架。',
    scene: '项目要在一颗 SoC 上同时构建 Android 与 Linux 分区。你要回答：谁负责内核、谁负责根文件系统、镜像怎么合并、版本怎么对齐。',
    analogy: '像两条生产线造一辆车：一条造车身，一条造底盘，最后总装。总装图（分区表）错一个尺寸，车就装不上。',
    goal: '能说清 Yocto、Buildroot、AOSP 各自负责什么；能解释混合构建的边界与镜像合并；能列出多系统版本对齐的检查项。',
    terms: [
      { k: 'Yocto', v: '用 recipe 与 layer 构建 Linux 发行版的工具链。' },
      { k: 'Buildroot', v: '更轻量的嵌入式根文件系统构建工具。' },
      { k: '分区表', v: '定义各镜像写到哪个分区、大小与顺序。' },
    ],
    points: [
      'Yocto/Buildroot 管 Linux 侧内核、根文件系统与库；AOSP 管 Android 镜像与 HAL。',
      '混合构建的关键是分区表、内核共享与版本对齐，不是「两个都编完就行」。',
      '工具链要统一：内核、bootloader、HAL 尽量用同一套编译器与 libc 版本。',
    ],
    steps: [
      ['划边界', '确定 Linux 分区与 Android 分区各负责什么。', 0, 1],
      ['统一内核', '内核由一方构建，另一方复用，避免两份配置漂移。', 1, 2],
      ['构建镜像', 'Yocto/Buildroot 出 rootfs，AOSP 出 system/vendor。', 2, 3],
      ['合并分区', '按分区表写入，校验大小、对齐与签名。', 3, 4],
      ['版本对齐', '内核、HAL、Android、Linux 库版本一起回归。', 4, 0],
    ],
    actors: ['Yocto', 'AOSP', '内核', '分区表', '镜像'],
    code: {
      title: '混合构建的边界',
      body: `# Yocto / Buildroot
# - Linux 内核、rootfs、库、启动脚本
# - 适合仪表、网关、ADAS 分区

# AOSP
# - system / vendor / product 镜像
# - HAL、CarService、Framework

# 共享
# - 内核：通常由 BSP 统一构建
# - bootloader、分区表、签名

# 合并
# - 按分区表写镜像
# - 校验大小、对齐、AVB 签名
# - 版本一起回归，不能各升各的`,
      note: '面试里问混合构建，先划边界再讲分区表与版本对齐，比说「都能编」完整。',
    },
    car: '座舱常见组合：Android 跑中控，QNX 跑仪表，Linux 跑网关。三者共享一颗 SoC 与内存，构建要统一内核与分区表，否则启动时互相踩内存。',
    pitfalls: [
      '两套系统各编一份内核，配置漂移。',
      '分区表大小不够，镜像写不进去。',
      '工具链不一致，HAL 与内核 ABI 不匹配。',
    ],
    quiz: [
      { q: 'Yocto 主要构建什么？', o: ['Linux 根文件系统与库', 'Android 应用', '屏幕'], a: 0, w: 'Yocto 用 recipe/layer 构建 Linux 发行版。' },
      { q: '混合构建最关键的对齐项是？', o: ['分区表与内核/工具链版本', '壁纸', '字体'], a: 0, w: '分区表、内核与工具链必须统一。' },
    ],
    deep: [
      { h: '三套构建系统的分工', p: 'Yocto 用 recipe 与 layer 构建 Linux 发行版，适合复杂依赖与长期维护；Buildroot 更轻量，适合功能固定的嵌入式系统；AOSP 用 Soong/Ninja 构建 Android 镜像、HAL 与 Framework。三者不是替代关系，而是按分区分工。关键是边界清楚：谁管内核、谁管 rootfs、谁管 Android 镜像。' },
      { h: '分区表与镜像合并', p: '分区表定义每个镜像写到哪个分区、起始地址、大小与对齐。混合构建时，Yocto 出的 rootfs、AOSP 出的 system/vendor、共享的内核与 bootloader 都要按同一张表写入。大小不够会写失败，对齐错会启动失败，签名缺失会过不了安全启动。合并后要逐分区校验哈希与签名。' },
      { h: '版本与工具链', p: '内核、bootloader、HAL、Android、Linux 库的版本必须一起回归。两套系统各编一份内核，配置很快漂移；工具链不一致，HAL 与内核 ABI 可能不匹配。推荐由 BSP 统一构建内核与 bootloader，Android 与 Linux 共用；每次升级都跑一次联合启动与关键路径测试。' },
    ],
    source: { files: ['build/soong/', 'device/', 'kernel/'], keys: ['Soong', 'Ninja', 'BootControl'], hint: 'Yocto 配置在 vendor 的 meta layer，AOSP 构建在 build/soong。' },
    practice: {
      cmds: ['which bitbake 2>/dev/null || echo no-yocto', 'which make 2>/dev/null', 'adb shell cat /proc/cmdline'],
      expect: ['bitbake', 'cmdline'],
      goal: '能确认主机是否有 Yocto 工具链，并读出设备内核命令行与分区信息。',
    },
    recap: ['Yocto/Buildroot 管 Linux，AOSP 管 Android，按分区分工。', '分区表、内核、工具链必须统一。', '合并后逐分区校验，版本一起回归。'],
    task: '画一张混合构建图：Yocto、AOSP、内核、分区表各负责什么，标出三个最容易打架的点。',
  },
  {
    id: 's30-05',
    title: 'CTS、VTS、GTS、GAS：量产前必须过的四道考试',
    level: '进阶',
    minutes: 26,
    hook: '功能都跑通了，为什么还不能出货？因为 Google 与车厂各有一套认证测试：CTS 保 API 兼容，VTS 保 HAL 与内核，GTS 保 GMS，GAS 保车载扩展。少过一项，项目就卡在认证。',
    scene: '项目要申请 AAOS 认证，测试报告里 CTS 过了、VTS 挂了两个项。你要判断是 HAL 实现问题还是配置问题，并评估修复工作量。',
    analogy: '像驾照考试：科目一理论（CTS）、科目二场地（VTS）、科目三路考（GTS/GAS）。少考一科，不能上路。',
    goal: '能说清 CTS/VTS/GTS/GAS 各自测什么；能判断失败项属于 Framework、HAL 还是配置；能列出认证前的准备清单。',
    terms: [
      { k: 'CTS', v: '兼容性测试，验证 API 行为与 Android 标准一致。' },
      { k: 'VTS', v: '供应商测试，验证 HAL 与内核接口符合规范。' },
      { k: 'GAS', v: '车载应用测试，验证 AAOS 扩展行为。' },
    ],
    points: [
      'CTS 管 API，VTS 管 HAL/内核，GTS 管 GMS 应用，GAS 管车载扩展；四套目标不同。',
      'VTS 失败多在 HAL 实现与内核配置，CTS 失败多在 Framework 改动与权限。',
      '认证要提前跑，不能等到出货前；失败项要按模块归属分给对应团队。',
    ],
    steps: [
      ['明确认证范围', '确认车型需要哪些认证：CTS/VTS/GTS/GAS 与车厂自有规范。', 0, 1],
      ['搭环境', '按官方文档准备测试机、网络、账号与测试套件。', 1, 2],
      ['跑测试', '分模块跑，记录失败项与日志。', 2, 3],
      ['分责修复', '按 Framework、HAL、内核、配置分给对应团队。', 3, 4],
      ['回归与提交', '修复后重跑，生成报告提交认证。', 4, 0],
    ],
    actors: ['测试套件', 'Framework', 'HAL', '内核', '认证'],
    code: {
      title: '四套测试的分工',
      body: `# CTS：Android Compatibility Test Suite
# - API 行为、权限、兼容性
# - Framework 改动最容易挂

# VTS：Vendor Test Suite
# - HAL 接口、内核、vendor 实现
# - HAL 实现与内核配置最容易挂

# GTS：Google Test Suite
# - GMS 应用与服务
# - 需要 GMS 授权

# GAS：Google Automotive Services / AAOS 测试
# - 车载扩展、Car API、驾驶限制

# 常用入口
# cts-tradefed run cts
# vts-tradefed run vts`,
      note: '面试里问认证，按「CTS 管 API、VTS 管 HAL、GTS 管 GMS、GAS 管车载」四句答，最清楚。',
    },
    car: 'AAOS 项目还要过车厂自己的规范：多屏、驾驶限制、VHAL 属性、OTA。Google 认证过了不等于车厂验收过，两套都要跑。',
    pitfalls: [
      '以为 CTS 过了就能出货，忽略 VTS/GAS。',
      'VTS 失败直接改测试，不改 HAL。',
      '不做预测试，认证前才发现大量失败。',
    ],
    quiz: [
      { q: 'VTS 主要测什么？', o: ['HAL 与内核接口', 'UI 颜色', '电池'], a: 0, w: 'VTS 验证 vendor 实现与 HAL/内核接口。' },
      { q: 'CTS 失败通常先查哪一侧？', o: ['Framework 改动与权限', '屏幕亮度', '蓝牙'], a: 0, w: 'CTS 主要暴露 Framework 与 API 行为问题。' },
    ],
    deep: [
      { h: '四套测试的分工', p: 'CTS 验证 Android API 行为、权限与兼容性，Framework 改动最容易挂；VTS 验证 HAL 接口、内核与 vendor 实现，HAL 与内核配置最容易挂；GTS 验证 GMS 应用与服务，需要 GMS 授权；GAS 验证 AAOS 车载扩展、Car API 与驾驶限制。四套目标不同，不能互相替代。' },
      { h: '失败项怎么分责', p: '先看失败模块：CTS 失败多在 Framework、权限、资源；VTS 失败多在 HAL 实现、内核配置、selinux；GTS 失败多在 GMS 应用与账号；GAS 失败多在 Car API 与驾驶状态。按模块分给对应团队，附日志与复现步骤。不要一上来改测试用例，认证测试是标准，改测试不解决问题。' },
      { h: '认证前准备', p: '提前搭环境：测试机、网络、账号、测试套件版本；提前跑全量，记录失败项与趋势；修复后回归，生成报告。认证不是出货前才做的事，应该在每个里程碑跑一次，把失败项当 bug 管理。车厂自有规范与 Google 认证要并行，不能只过一头。' },
    ],
    source: { files: ['cts/', 'test/vts/', 'frameworks/base/services/core/java/com/android/server/'], keys: ['ActivityManagerService', 'PackageManagerService', 'SELinux'], hint: 'CTS 在 cts/，VTS 在 test/vts，GAS 相关在 Car API 测试。' },
    practice: {
      cmds: ['adb shell getprop ro.build.version.sdk', 'adb shell getprop ro.build.type', 'adb shell pm list packages | grep -i car | head'],
      expect: ['sdk', 'car'],
      goal: '能读出 SDK 版本与构建类型，判断认证测试的环境基线。',
    },
    recap: ['CTS 管 API，VTS 管 HAL/内核，GTS 管 GMS，GAS 管车载。', '失败项按 Framework/HAL/内核/配置分责。', '认证要提前跑，和车厂规范并行。'],
    task: '列一份认证准备清单：四套测试的环境、负责人、失败分责规则、回归节奏。',
  },
  {
    id: 's30-06',
    title: 'ISO 26262：ASIL 等级到底怎么分',
    level: '进阶',
    minutes: 27,
    hook: '「这个功能是 ASIL B」不是一句口号，它决定了开发流程、测试强度、硬件冗余与文档深度。座舱工程师至少要能判断自己负责的功能属于哪个等级。',
    scene: '产品要把一个「后排屏幕控制车窗」的功能塞进座舱。你要判断它是否涉及安全，需不需要 ASIL 分解，还是 QM 就够。',
    analogy: '像医院分诊：感冒看门诊（QM），骨折看急诊（ASIL A/B），心梗进 ICU（ASIL C/D）。等级决定投入，不是拍脑袋。',
    goal: '能说清 ASIL A/B/C/D 与 QM 的差异；能按严重度、暴露率、可控性做粗略定级；能解释 ASIL 分解与冗余的基本思路。',
    terms: [
      { k: 'ASIL', v: '汽车安全完整性等级，从 A 到 D，D 最严。' },
      { k: 'QM', v: '质量管理，不涉及功能安全的普通功能。' },
      { k: 'ASIL 分解', v: '把高等级需求拆给多个独立冗余路径，降低单路径等级。' },
    ],
    points: [
      'ASIL 由严重度 S、暴露率 E、可控性 C 三个维度组合决定，不是按功能名拍。',
      '座舱里真正高等级的功能少，但「显示安全报警」「车窗防夹」可能涉及。',
      'ASIL 分解需要独立性：冗余路径不能共享同一个失效源。',
    ],
    steps: [
      ['识别危害', '列出功能失效可能导致的事故：误关窗夹人、报警不显示。', 0, 1],
      ['评三个维度', '按 S/E/C 打分，查表得 ASIL 或 QM。', 1, 2],
      ['定等级', '确认目标 ASIL，决定开发流程与测试强度。', 2, 3],
      ['考虑分解', '高等级可拆给冗余路径，但必须独立。', 3, 4],
      ['落到流程', '按等级写安全需求、验证、文档与审计。', 4, 0],
    ],
    actors: ['功能', '危害分析', 'S/E/C', 'ASIL 等级', '开发流程'],
    code: {
      title: 'ASIL 的三个维度',
      body: `# S 严重度：S0 无伤、S1 轻伤、S2 重伤、S3 致命
# E 暴露率：E0 极低、E1 低、E2 中、E3 高、E4 极高
# C 可控性：C0 可控、C1 易控、C2 一般、C3 难控

# 组合查表得 ASIL A/B/C/D 或 QM
# 例：S3 + E4 + C3 -> ASIL D（最严）

# ASIL 分解
# ASIL D -> ASIL B(D) + ASIL B(D)
# 两条路径必须独立，不能共享失效源

# 座舱常见
# - 安全报警显示：可能 ASIL B
# - 车窗防夹：通常不在座舱，但联动要评估
# - 娱乐功能：QM`,
      note: '面试里问 ASIL，先讲 S/E/C 三维度，再讲分解要独立，比背等级表有用。',
    },
    car: '座舱里「显示安全报警」如果失效会导致驾驶员不知道故障，可能被定为 ASIL B；娱乐功能是 QM。不要把所有功能都标 ASIL D，也不要全标 QM，按危害分析来。',
    pitfalls: [
      '按功能名拍等级，不做危害分析。',
      'ASIL 分解两条路径共享电源，等于没分。',
      '把 QM 功能也套全量安全流程，浪费成本。',
    ],
    quiz: [
      { q: 'ASIL 由哪三个维度决定？', o: ['严重度、暴露率、可控性', '价格、体积、重量', '颜色、字体、亮度'], a: 0, w: 'S/E/C 三维度组合定级。' },
      { q: 'ASIL 分解的关键要求是什么？', o: ['路径独立', '代码更短', '界面更美'], a: 0, w: '冗余路径不能共享失效源。' },
    ],
    deep: [
      { h: 'S/E/C 三维度', p: '严重度 S 看伤害程度：S0 无伤、S1 轻伤、S2 重伤、S3 致命；暴露率 E 看场景出现频率：E0 极低到 E4 极高；可控性 C 看驾驶员能否避免事故：C0 可控到 C3 难控。三者组合查表得到 ASIL A–D 或 QM。定级不是按功能名，而是按具体危害场景。' },
      { h: 'ASIL 分解', p: '高等级可以拆成多条独立路径，每条路径承担较低等级，但前提是独立性：不能共享电源、时钟、总线、软件。若两条路径共用同一个 MCU，分解无效。分解的目的是用冗余降低单点失效风险，不是把文档改好看。' },
      { h: '座舱的落点', p: '座舱多数功能是 QM，但安全报警显示、倒车影像、部分车窗联动可能涉及 ASIL B。开发流程要按等级调整：需求追溯、验证方法、测试覆盖率、文档深度。把所有功能都标 ASIL D 会让项目无法交付，全标 QM 又过不了评审。按危害分析定级，才是正确做法。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/', 'packages/services/Car/'], keys: ['CarService', 'VehicleHal', 'CarPropertyService'], hint: 'ISO 26262 是流程标准，技术落点在安全机制与冗余设计。' },
    practice: {
      cmds: ['adb shell dumpsys car_service | grep -iE "safety| crash" | head', 'adb shell getprop | grep -i safety', 'adb shell dumpsys car_service | head -20'],
      expect: ['safety', 'car_service'],
      goal: '能确认车机是否有安全相关服务/属性，作为功能安全评估的输入。',
    },
    recap: ['ASIL 由 S/E/C 三维度组合决定。', '座舱多数 QM，安全报警/倒车可能到 ASIL B。', '分解必须独立，不能共享失效源。'],
    task: '选一个座舱功能做简化危害分析：列三个失效场景，打 S/E/C，给出 ASIL 或 QM 结论。',
  },
  {
    id: 's30-07',
    title: 'ASPICE：为什么供应商总在要「需求追溯」',
    level: '进阶',
    minutes: 26,
    hook: 'ASPICE 不是「多写文档」，而是要求每条需求都能追溯到设计、代码、测试与问题。供应商要追溯，是因为车厂评审时要看「你说做了，证据在哪」。',
    scene: '车厂评审问：这个 OTA 需求有没有对应设计、测试用例与缺陷记录？你要在一天内拉出追溯链，而不是翻聊天记录。',
    analogy: '像打官司：每个结论都要有证据链。ASPICE 就是工程版的证据链，从需求到测试一环扣一环。',
    goal: '能说清 ASPICE 的 SYS.2–SYS.5 与 V 模型；能解释需求追溯的作用；能列出评审常看的四类证据。',
    terms: [
      { k: 'ASPICE', v: '汽车软件过程改进与能力评定，评的是过程能力。' },
      { k: '追溯', v: '需求→设计→实现→测试→缺陷的双向关联。' },
      { k: 'V 模型', v: '左侧需求分解，右侧集成测试，逐层对应。' },
    ],
    points: [
      'SYS.2 需求分析、SYS.3 系统设计、SYS.4 集成测试、SYS.5 合格性测试，构成 V 模型。',
      '追溯是核心：每条需求要有设计、代码、测试与缺陷记录，双向可查。',
      '评审看证据，不看口号：需求库、设计文档、测试报告、缺陷库四类。',
    ],
    steps: [
      ['建需求库', '每条需求有唯一 ID、版本、验收标准。', 0, 1],
      ['向下分解', '需求分解到系统设计、软件设计，保持链接。', 1, 2],
      ['实现与测试', '代码提交关联需求 ID，测试用例覆盖需求。', 2, 3],
      ['缺陷闭环', '缺陷关联需求与测试，修复后回归。', 3, 4],
      ['评审取证', '按需求导出追溯矩阵与测试报告。', 4, 0],
    ],
    actors: ['需求库', '设计', '代码', '测试', '评审'],
    code: {
      title: '追溯矩阵的四个字段',
      body: `# 每条需求至少四列
# ReqID -> DesignID -> TestCaseID -> DefectID

# 例
# REQ-OTA-001 支持 A/B 升级
#   DES-OTA-003 槽位切换设计
#   TC-OTA-012  切槽失败回滚测试
#   DEF-OTA-045 回滚标记丢失（已关闭）

# 评审常看
# - 需求覆盖率：多少需求有测试
# - 测试通过率：多少用例通过
# - 缺陷闭环率：多少缺陷已验证
# - 变更影响：需求变更影响了哪些设计与测试`,
      note: '面试里问 ASPICE，答「V 模型 + 双向追溯 + 四类证据」，比说「写文档」准确。',
    },
    car: 'OTA、功能安全、诊断相关需求最容易被评审追。车厂不只看你有没有做，还看你能不能证明做过、改过之后有没有回归。追溯链断了，评审就不认。',
    pitfalls: [
      '需求没有唯一 ID，无法追溯。',
      '代码提交不关联需求，评审时对不上。',
      '缺陷修复不做回归，闭环率造假。',
    ],
    quiz: [
      { q: 'ASPICE 的核心是什么？', o: ['过程能力与追溯', '跑分', '界面设计'], a: 0, w: 'ASPICE 评过程能力，核心是追溯与证据。' },
      { q: '评审最常看哪类证据？', o: ['需求、设计、测试、缺陷记录', '聊天截图', '会议录音'], a: 0, w: '四类证据构成追溯链。' },
    ],
    deep: [
      { h: 'V 模型与 SYS.2–SYS.5', p: '左侧 SYS.2 需求分析、SYS.3 系统设计，向下到软件设计与实现；右侧 SYS.4 集成测试、SYS.5 合格性测试，逐层验证。每一层都要有输入、输出、验证准则与追溯链接。V 模型不是画图，而是保证「需求—设计—实现—测试」一一对应。' },
      { h: '追溯为什么重要', p: '追溯回答三个问题：这条需求有没有实现、有没有测试、改动影响了谁。没有追溯，评审无法判断覆盖率，变更无法评估影响，缺陷无法定位根因。追溯要双向：需求能找到测试，测试能回到需求；代码提交要带需求 ID，缺陷要关联需求与测试。' },
      { h: '评审看什么', p: '评审看四类证据：需求库（ID、版本、验收标准）、设计文档（架构、接口、时序）、测试报告（用例、结果、覆盖率）、缺陷库（状态、修复、回归）。还会看变更影响分析与过程审计记录。证据要能一键导出，不能靠现场翻文件。把追溯做成日常流程，评审时才不会手忙脚乱。' },
    ],
    source: { files: ['packages/services/Car/', 'frameworks/base/services/core/java/com/android/server/'], keys: ['CarService', 'ActivityManagerService', 'PackageManagerService'], hint: 'ASPICE 是流程标准，工具链通常是需求/缺陷管理系统。' },
    practice: {
      cmds: ['adb shell dumpsys car_service | head -20', 'adb shell getprop ro.build.fingerprint', 'adb shell pm list packages | grep -i ota'],
      expect: ['car_service', 'fingerprint'],
      goal: '能读出与 OTA/车服务相关的版本信息，作为需求追溯的版本基线。',
    },
    recap: ['ASPICE 评过程能力，V 模型对应 SYS.2–SYS.5。', '追溯要双向：需求、设计、代码、测试、缺陷。', '评审看四类证据，不看口号。'],
    task: '选一条 OTA 需求，写出它的设计、测试用例、缺陷记录与追溯矩阵四列。',
  },
  {
    id: 's30-08',
    title: '量产交付：版本、基线、问题闭环怎么管',
    level: '进阶',
    minutes: 26,
    hook: '项目能跑不等于能交付。量产要求每个版本可复现、每个问题有闭环、每次变更可回滚。没有版本与基线管理，出了事故连「当时刷的是哪个包」都说不清。',
    scene: '售后反馈一批车有偶发黑屏，你要在一天内定位「这批车刷的是哪个版本、改了什么、有没有同类问题」。没有基线，就只能猜。',
    analogy: '像药品批号：每盒药都有批号、生产记录、检验报告。车机版本也要有「批号」，才能追溯与召回。',
    goal: '能说清版本命名、基线、构建号的作用；能设计问题闭环流程；能列出交付包必须带的五类信息。',
    terms: [
      { k: '基线', v: '一组固定版本的代码、配置与依赖，可复现构建。' },
      { k: '构建号', v: '唯一标识一次构建，含时间、分支、提交。' },
      { k: '闭环', v: '问题从发现、定责、修复、验证到关闭的完整记录。' },
    ],
    points: [
      '版本要可复现：代码、配置、工具链、依赖全部固定，才能重建同一个包。',
      '基线是交付单位：一个基线对应一套车、一批 ECU 与一份测试报告。',
      '问题闭环要有责任人与验证证据，不能只改状态。',
      '交付包要能按构建号反查代码、工具链与测试记录，否则售后无法定位。',
      '售后问题必须关联 VIN、版本号与基线；缺这三项，无法判断是个案还是批次问题，也无法决定是否召回。',
    ],
    steps: [
      ['定版本命名', '车型+平台+软件版本+构建号，全局唯一。', 0, 1],
      ['锁基线', '代码、配置、工具链、依赖打标签，生成构建。', 1, 2],
      ['跑验证', '功能、性能、认证、长稳按基线跑，报告归档。', 2, 3],
      ['发交付包', '包+清单+签名+测试报告+回滚包一起交付。', 3, 4],
      ['问题闭环', '售后问题关联版本与基线，修复后回归关闭。', 4, 0],
    ],
    actors: ['版本命名', '基线', '构建', '测试报告', '售后'],
    code: {
      title: '交付包必须带的五类信息',
      body: `# 1) 版本清单：车型、平台、软件版本、构建号
# 2) 变更说明：改了什么、影响哪些功能
# 3) 测试报告：功能、性能、认证、长稳
# 4) 签名与哈希：包完整性
# 5) 回滚包与回滚步骤

# 版本命名示例
# EV-8295-OS-1.2.3-20261115.1

# 基线
# git tag + 配置快照 + 工具链版本 + 依赖清单

# 核对交付版本
adb shell getprop ro.build.display.id`,
      note: '面试里问量产交付，答「可复现、可追溯、可回滚」三个词，再展开五类信息。',
    },
    car: '整车交付还要带 ECU 版本清单：座舱、TBOX、各 ECU 的版本必须配套。售后换件后要重新核对版本，否则协议不兼容，也无法判断批次影响。',
    pitfalls: [
      '版本号重复使用，售后无法定位。',
      '基线不锁工具链，重建出来的包不一样。',
      '交付不带回滚包，出问题只能返厂。',
    ],
    quiz: [
      { q: '基线的核心要求是什么？', o: ['可复现构建', '版本号好看', '包最小'], a: 0, w: '基线要固定代码、配置、工具链与依赖。' },
      { q: '交付包必须带什么？', o: ['回滚包与测试报告', '只有镜像', '只有说明书'], a: 0, w: '包、清单、签名、报告、回滚包一起交付。' },
    ],
    deep: [
      { h: '可复现', p: '可复现意味着给定基线，任何人、任何时间都能构建出比特级一致的包。要做到这点，必须固定代码提交、配置文件、工具链版本、依赖库与构建参数。只打一个 git tag 不够，工具链变了包就变。量产出问题要复现，第一步就是找回基线。' },
      { h: '可追溯', p: '每个交付包要有唯一构建号，关联需求、变更、测试与缺陷。售后反馈问题时，能用 VIN 查到版本与基线，再查到变更与测试记录。没有追溯，就无法判断「这批车是不是都刷了同一个有问题的包」。追溯链要覆盖座舱与 ECU，整车的版本清单必须一致。' },
      { h: '可回滚', p: '交付必须带回滚包与回滚步骤，且回滚包也要签名、测试。OTA 失败、批量问题、售后返修都依赖回滚。回滚不是「再刷旧包」那么简单：userdata 兼容性、ECU 版本配套、安全启动都要考虑。把回滚当交付物的一部分，而不是事后补救。' },
    ],
    source: { files: ['build/soong/', 'frameworks/base/core/java/android/os/Build.java'], keys: ['Soong', 'PackageManagerService', 'BootControl'], hint: '构建号与版本在 build/make/core/version_util.mk，交付流程在项目管理侧。' },
    practice: {
      cmds: ['adb shell getprop ro.build.display.id', 'adb shell getprop ro.build.fingerprint', 'adb shell getprop ro.build.date'],
      expect: ['display.id', 'fingerprint'],
      goal: '能读出设备的完整版本标识，作为交付追溯的起点。',
    },
    recap: ['量产交付三件事：可复现、可追溯、可回滚。', '基线固定代码、配置、工具链与依赖。', '交付包带清单、签名、报告与回滚包。'],
    task: '设计一个交付包清单：版本命名、基线内容、五类交付物、问题闭环字段。',
  },
  {
    id: 's30-09',
    title: '座舱软件架构总装：跨域、安全、复用与预算',
    level: '架构',
    minutes: 38,
    hook: '架构师不是把模块名报一遍，而是把 OS 选型、域间接口、安全等级、复用率与资源预算装成一张能被评审的图。',
    scene: '一个座舱域控要同时跑仪表、中控、HUD、后排；整车问：Linux/QNX 怎么分、座舱/智驾/车控怎么协同、ASIL 怎么分、平台复用怎么做到 80%、CPU/内存/启动预算怎么定。你要给出可评审的架构方案。',
    analogy: '像装修总包：先划户型（域与接口），再定承重（安全等级），再算水电（OS/驱动），最后给预算（CPU/内存/带宽/启动时间）和可复用家具（平台化）。',
    goal: '能画出座舱-智驾-车控的域间接口矩阵；能按安全/生态/实时性选 OS 与虚拟化；能把 ASIL、FFI、E2E、监控降级装进架构；能给出资源预算与平台复用率的可验证指标。',
    terms: [
      { k: '域间接口矩阵', v: '座舱、智驾、车控之间谁提供什么服务、延迟/带宽/安全等级是多少，一表说清。' },
      { k: 'ASIL / FFI', v: '功能安全等级与免于干扰；不同等级模块共享资源时必须做时间、空间、通信隔离。' },
      { k: '平台复用率', v: '跨车型复用的模块、配置与接口占比，必须能用代码、配置与验证报告证明。' },
    ],
    points: [
      '先划边界：座舱负责交互与生态，智驾负责感知决策，车控负责执行；跨域只走定义好的服务接口，避免座舱域控背整车。',
      'OS 选型按安全、生态、实时性三分：QNX 放仪表与安全显示，Android 放生态应用，Hypervisor 做隔离与资源分区。',
      '安全架构要把 ASIL 分解、FFI、E2E、看门狗、降级策略一起设计；ISO 26262 与 ISO 21434 不能分开做。',
      '资源预算先于模块：CPU/GPU/DDR/带宽/启动时序/热预算先定额，再做模块，否则量产必然超。',
      '平台化看接口矩阵、配置化与复用率；架构评审要有可验证指标，而不是只讲分层图。',
    ],
    steps: [
      ['划域与接口', '明确座舱/智驾/车控职责，输出服务矩阵与延迟、带宽、安全等级。', 0, 1],
      ['选 OS 与虚拟化', '按安全/生态/实时性分 QNX、Android 与 Hypervisor，定资源分区。', 1, 2],
      ['定安全与降级', '做 ASIL 分解、FFI、E2E、看门狗与故障降级路径。', 2, 3],
      ['算资源预算', '给 CPU/GPU/DDR/带宽/启动时序/热预算定额与验收方法。', 3, 4],
      ['平台化与评审', '用接口矩阵、配置化与复用率做架构评审与供应商整合。', 4, 0],
    ],
    actors: ['座舱域控', 'QNX 安全域', 'Android 生态域', '智驾/车控域', '供应商'],
    code: {
      title: '架构评审要拿得出的证据',
      body: `# 1) 资源与热点：预算是否被吃掉
adb shell dumpsys cpuinfo
adb shell dumpsys meminfo
adb shell dumpsys SurfaceFlinger --latency

# 2) 启动时序：谁拖慢了首帧
adb logcat -b events | grep -iE "boot|sf|ams" | head -80
adb shell dumpsys activity activities | grep -i "mResumed"

# 3) 域间服务与车控接口
adb shell dumpsys car_service | grep -iE "property|service" | head -40
adb shell service list | grep -iE "car|vehicle|audio"

# 4) 稳定性与降级证据
adb shell dumpsys activity processes | grep -i "crash"
adb bugreport | head -40`,
      note: '架构课代码不是炫技，是用来证明预算、启动、域间接口与降级真的落地。',
    },
    car: '8155/8295 座舱常见 QNX 仪表 + Android 中控 + Hypervisor 隔离；高端车型再加 HUD、后排与副驾。架构师要处理座舱与智驾的感知结果共享、与车控的硬线/总线接口、供应商平台整合，以及 ASIL-B/D 与信息安全。量产还要面对变型车配置、OTA 回滚与售后诊断。',
    pitfalls: [
      '只画分层图，不定义接口延迟、带宽与安全等级。',
      '把仪表和生态应用放同一 OS，靠「小心一点」做隔离。',
      '先堆功能再算预算，最后靠降分辨率与杀进程补。',
      '平台复用只报百分比，没有代码、配置与验证证据。',
    ],
    quiz: [
      { q: '座舱与智驾跨域接口首先必须定义什么？', o: ['服务、延迟/带宽与安全等级', '图标颜色', '字体大小'], a: 0, w: '接口矩阵要带非功能指标，否则无法评审。' },
      { q: 'ASIL 分解后共享资源还必须做什么？', o: ['FFI 免于干扰隔离', '只加注释', '只换主题'], a: 0, w: '不同等级共享 CPU/内存/通信必须做 FFI。' },
    ],
    deep: [
      { h: '域划分与接口矩阵', p: '座舱域控不是整车大脑：它管交互、显示、音频、生态应用，智驾域管感知决策，车控域管执行与安全。跨域接口要写成矩阵：服务名、提供方、消费方、方向、周期/延迟、带宽、安全等级、失效策略。常见接口包括感知结果、车速/挡位、空调/车窗控制、诊断与 OTA。座舱内部再分安全域（仪表/HUD）与生态域（Android 应用），通过 Hypervisor 或跨域通道隔离。接口矩阵的价值是让评审能问「这条链路超时谁降级」，而不是只看模块清单。' },
      { h: '安全架构与降级', p: '安全架构从危害分析出发：仪表黑屏、挡位误显、倒车影像丢失分别是什么 ASIL，能不能分解到独立模块。FFI 要求时间、空间、通信、执行四条隔离：CPU 分区、内存 MPU、通信 E2E、执行看门狗。E2E 保护关键信号端到端完整性，SecOC 保护总线真实性。降级要分 fail-safe 与 fail-operational：仪表降级到固定画面，车控降级到安全默认值，座舱应用可被杀。ISO 26262 管功能安全，ISO 21434 管信息安全，两者共用 TARA 与接口清单，不能各写一套。' },
      { h: '资源预算与平台化', p: '资源预算要在架构阶段定额：CPU 核与负载、GPU 渲染预算、DDR 带宽与容量、存储 IO、启动各阶段时限、热设计功耗。每个模块申请预算时要带测量方法与验收标准，量产前用 dumpsys、ftrace、SurfaceFlinger latency 验证。平台化不是口号：接口矩阵、配置化、变型车差异、供应商 SDK 版本都要纳入复用率统计。80% 复用要有代码行、配置文件与验证报告支撑。架构师还要评估供应商能力整合：谁能提供 BSP、谁做 HMI、谁负责认证，接口边界与责任必须写进合同。' },
    ],
    source: {
      files: ['packages/services/Car/', 'frameworks/base/services/core/', 'device/'],
      keys: ['CarService', 'VehicleHal', 'ActivityManagerService'],
      hint: '架构证据来自 dumpsys、启动日志、服务列表与资源预算表；AOSP 只是底座，域划分在整车架构文档。',
    },
    practice: {
      cmds: ['adb shell dumpsys cpuinfo | head -15', 'adb shell dumpsys meminfo | head -20', 'adb shell service list | grep -iE "car|vehicle|audio" | head -15'],
      expect: ['CPU', 'Total', 'car'],
      goal: '能拿出 CPU、内存与服务清单三类证据，支撑一次架构评审。',
    },
    recap: ['架构总装四件事：划域、选 OS、定安全、算预算。', '接口矩阵必须带延迟、带宽与安全等级。', '平台化要用复用率与验证报告证明，不靠口号。'],
    task: '画一张座舱架构总装图：座舱/智驾/车控三域、QNX/Android/Hypervisor、五条关键接口、ASIL 与降级路径、CPU/内存/启动预算，并列出三条评审问题。',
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
    deep: fillDeep(l.deep, l, '阶段 30 落地检查'),
    recap: l.recap,
    task: l.task,
    source: { ver: 'AOSP 13+ / 车规流程', ...l.source },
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
fs.writeFileSync(path.join(__dirname, '../../public/car-framework/data/stage30.json'), JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('stage30 写入', stage.lessons.length, '课');
