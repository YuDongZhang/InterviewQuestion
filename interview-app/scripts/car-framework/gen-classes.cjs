/**
 * 给 465 课补「进程 · 类」速查数据
 *
 * 生成：public/car-framework/data/classmap.json
 *   { "s6-11": { procs: [{k,n,r}], klass: [{n,p,r}] }, ... }
 *
 * 做法：
 *   1) PROCS    —— 进程字典（进程名 + 一句话职责）
 *   2) CATALOG  —— 框架类字典（类名 → 所属进程 p + 一句话职责 r）
 *   3) STAGES   —— 每个阶段的兜底类/进程，保证概念课也有东西可看
 *   4) 逐课匹配：在这课的标题/要点/步骤/代码/详细讲解里出现的类名按出现次数打分取前几个，
 *      不足的用阶段兜底补足；进程由入选的类反推 + 阶段兜底
 *
 * 用法：node scripts/car-framework/gen-classes.cjs
 *      node scripts/car-framework/gen-classes.cjs --show s6-11   （打印某一课的结果）
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA_DIR = path.join(ROOT, 'public/car-framework/data');
const OUT = path.join(DATA_DIR, 'classmap.json');
const STAGE_FILES = Array.from({ length: 30 }, (_, i) => `stage${i + 1}.json`);

const PROCS = {
  system_server: { n: 'system_server', r: '系统服务主进程：WMS / AMS / PMS 等 Java 层服务都跑在这里' },
  app: { n: 'app 进程', r: '普通应用进程：一个 App 一个进程，自己的 View / Surface 在自己这边建' },
  surfaceflinger: { n: 'surfaceflinger', r: '合成进程：所有图层在这里合成一帧，再交给 HWC 上屏' },
  servicemanager: { n: 'servicemanager', r: 'Binder 注册表进程：按名字查服务，谁都得先找它' },
  mediaserver: { n: 'mediaserver / audioserver', r: '音视频 native 进程：AudioFlinger、AudioPolicy、编解码服务在这' },
  bluetooth: { n: 'com.android.bluetooth', r: '蓝牙协议栈进程：扫描、连接、GATT 都在这个独立进程里' },
  lmkd: { n: 'lmkd', r: '低内存查杀进程：监听 PSI 压力，直接决定杀谁' },
  init: { n: 'init（PID 1）', r: '1 号进程：解析 .rc、拉起服务、管属性与权限' },
  zygote: { n: 'zygote', r: '孵化进程：预加载类和资源，应用进程都是它 fork 出来的' },
  vold: { n: 'vold', r: '存储守护进程：卷的挂载、卸载、格式化都归它' },
  installd: { n: 'installd', r: '装包辅助进程：应用目录创建、权限设置由它动手' },
  bootanimation: { n: 'bootanimation', r: '开机动画独立进程：自己开 GL 线程画帧，不走普通窗口' },
  logd: { n: 'logd', r: '日志守护进程：logcat 背后真正写盘的一层' },
  hal: { n: 'vendor HAL 进程 / 服务', r: '厂商侧 HAL：passthrough 或 binderized 服务，硬件能力都从这上来' },
  kernel: { n: '内核', r: '内核层：Binder 驱动、Gralloc/HWC 驱动、PSI 指标都在这里' },
  qnx: { n: 'QNX 侧进程', r: 'QNX 用户态进程：procnto 微内核 + 各服务进程，消息传递通信' },
  hypervisor: { n: 'Hypervisor 层', r: '虚拟化层：把一颗 SoC 切成互不可见的两个世界（qvm 等）' },
  build_host: { n: '编译主机（Linux x86）', r: '构建机器：repo / Soong / Ninja 都在这里跑，不在设备上' },
  device_bootloader: { n: '设备 bootloader', r: '刷机阶段：fastboot 通道，镜像校验与分区写入在这' },
  ecu: { n: 'ECU / 域控制器', r: '整车计算节点：服务部署在哪个 ECU，就决定了通信走哪条链路' },
  any: { n: '跨进程通用', r: '这类东西不是某一个进程独有：客户端和服务端两侧都有它的一份' },
  traced: { n: 'traced / perfetto', r: '系统追踪守护进程：Perfetto 与 heapprofd 的数据源在这里汇总' },
};

/** 类字典：n 类名，p 进程 key，r 一句话职责 */
const CATALOG = [
  // ── Binder / 进程通信
  { n: 'IBinder', p: 'any', r: 'Binder 对象的统一接口；跨进程拿到的永远只是代理，不是真对象' },
  { n: 'Binder', p: 'any', r: '服务端本地 Binder 基类，onTransact 在这里被调用' },
  { n: 'BinderProxy', p: 'any', r: '客户端侧代理：方法调用被它打包成 Parcel 交给驱动' },
  { n: 'BpBinder', p: 'any', r: 'native 层代理，真正 talkWithDriver 的那一层' },
  { n: 'IPCThreadState', p: 'any', r: '每个 Binder 线程一份，负责跟 /dev/binder 收发命令' },
  { n: 'ProcessState', p: 'any', r: '进程级单例：管 Binder 线程池与驱动句柄' },
  { n: 'Parcel', p: 'any', r: '跨进程数据容器；读写顺序必须严格对齐，错一位就崩' },
  { n: 'ServiceManager', p: 'servicemanager', r: '服务注册表：addService / getService 都过它' },
  { n: 'IServiceManager', p: 'servicemanager', r: 'ServiceManager 的 Binder 接口' },
  { n: 'Stub', p: 'any', r: 'AIDL 生成的服务端骨架，把 transact 转成你的接口实现' },
  { n: 'Proxy', p: 'any', r: 'AIDL 生成的客户端代理，一次方法调用就是一次跨进程 transact' },
  { n: 'DeathRecipient', p: 'any', r: '服务端进程挂掉时的回调，用来重连或降级' },
  { n: 'Parcelable', p: 'any', r: '可跨进程传递的数据对象序列化协议' },

  // ── 启动链
  { n: 'init', p: 'init', r: '解析 .rc、拉起服务、管属性与权限（进程名就叫 init）' },
  { n: 'ZygoteInit', p: 'zygote', r: '孵化进程入口：预加载类与资源，之后 fork 出应用进程' },
  { n: 'SystemServer', p: 'system_server', r: 'system_server 的入口，按 bootstrap/core/other 顺序拉服务' },
  { n: 'ActivityManagerService', p: 'system_server', r: '应用与进程生命周期总管：启动、杀进程、任务栈都在它这' },
  { n: 'PackageManagerService', p: 'system_server', r: '装包信息与权限的总服务，解析 APK 与权限授予都归它' },
  { n: 'BootAnimation', p: 'bootanimation', r: '开机动画：独立进程里用 GL 自己画帧，不走普通窗口流程' },
  { n: 'SurfaceFlinger', p: 'surfaceflinger', r: '合成服务：把各图层合成为一帧，再交给 HWC 显示' },
  { n: 'PropertyService', p: 'any', r: '系统属性读写入口，跨进程要经 property service' },
  { n: 'installd', p: 'installd', r: '装包时的文件操作与权限设置（进程名同为 installd）' },
  { n: 'logd', p: 'logd', r: '日志守护：logcat 读到的日志就是它写下的' },

  // ── WMS / 窗口
  { n: 'WindowManagerService', p: 'system_server', r: '窗口系统总服务：容器的增删、层级、焦点、事务提交都在它这' },
  { n: 'WindowManagerGlobal', p: 'app', r: '应用侧 WMS 门面：addView 最终变成一次 Session 请求' },
  { n: 'ViewRootImpl', p: 'app', r: '应用与 WMS 的桥梁：测量布局、把 Surface 交给系统、收输入' },
  { n: 'WindowState', p: 'system_server', r: '系统侧一个窗口的状态对象（尺寸、可见性、属性）' },
  { n: 'Session', p: 'system_server', r: '一个应用连 WMS 的会话，addWindow / relayout 都走它' },
  { n: 'IWindowSession', p: 'system_server', r: 'Session 的 Binder 接口' },
  { n: 'DisplayContent', p: 'system_server', r: '一块屏幕的容器根，所有 Task 与窗口按屏归拢在这' },
  { n: 'RootWindowContainer', p: 'system_server', r: '所有 DisplayContent 的根容器' },
  { n: 'Task', p: 'system_server', r: '任务容器：同一业务栈的 Activity 装在一个 Task 里' },
  { n: 'ActivityRecord', p: 'system_server', r: '一个 Activity 在系统侧的记录，真正挂在 Task 下面' },
  { n: 'ActivityTaskManagerService', p: 'system_server', r: '任务与 Activity 启动总服务，startActivity 最后落到它这' },
  { n: 'TaskOrganizer', p: 'system_server', r: '客户端侧的任务组织者：接管 Task 的创建、重排与关闭回调' },
  { n: 'TaskOrganizerController', p: 'system_server', r: '把 Task 的组织权交给客户端（Shell / Launcher）的中转' },
  { n: 'WindowContainerTransaction', p: 'any', r: '一批窗口容器改动的集合，apply 一次才整体生效' },
  { n: 'WindowOrganizer', p: 'system_server', r: '接收 WCT 并转给各 Controller 的入口' },
  { n: 'DisplayArea', p: 'system_server', r: '显示区域分层：TaskDisplayArea 就挂在它下面' },
  { n: 'Stage', p: 'system_server', r: '分屏父容器：一个 Stage 里可以并排放多个 Task' },
  { n: 'Configuration', p: 'any', r: '屏幕尺寸、密度、方向等配置；一变，应用就得重建' },
  { n: 'DisplayManagerService', p: 'system_server', r: '显示设备管理：多屏、虚拟屏都在这注册' },
  { n: 'SurfaceControl', p: 'any', r: '图层句柄：跨进程操作 Surface 全靠它' },
  { n: 'Surface', p: 'app', r: '应用能往里画的缓冲队列入口' },
  { n: 'InputWindowHandle', p: 'system_server', r: '给输入系统用的窗口信息（触摸区域与焦点）' },

  // ── Input
  { n: 'InputManagerService', p: 'system_server', r: '输入系统总服务：管 Reader/Dispatcher 启动与分发策略' },
  { n: 'InputReader', p: 'system_server', r: 'native 线程：从 EventHub 读原始事件并转成输入事件' },
  { n: 'InputDispatcher', p: 'system_server', r: 'native 线程：按焦点把事件派给目标窗口' },
  { n: 'EventHub', p: 'system_server', r: '读 /dev/input，按设备拿原始按键与触摸' },
  { n: 'InputChannel', p: 'any', r: '一对 socket 管道：系统与窗口之间靠它传事件' },
  { n: 'InputEventReceiver', p: 'app', r: '应用侧事件接收器，收完交给 View 树分发' },
  { n: 'MotionEvent', p: 'any', r: '触摸与鼠标事件对象' },
  { n: 'InputDevice', p: 'system_server', r: '一个输入设备的描述（键盘、触摸屏、旋钮）' },
  { n: 'TouchInputMapper', p: 'system_server', r: '触摸屏专用 mapper：视口（mViewport）在这里按屏尺寸/端口关联算出来' },
  { n: 'PointerController', p: 'system_server', r: '鼠标指针的位置与显示控制' },

  // ── 图形与显示
  { n: 'BufferQueue', p: 'any', r: '生产者与消费者之间的槽位队列，帧就在这排队' },
  { n: 'BLASTBufferQueue', p: 'app', r: '应用侧事务化队列：把一帧和 SurfaceControl 事务绑在一起提交' },
  { n: 'GraphicBuffer', p: 'any', r: '一块跨进程共享的图形内存' },
  { n: 'GrallocMapper', p: 'hal', r: 'Gralloc HAL 的映射接口：把句柄映射成可访问内存' },
  { n: 'GrallocAllocator', p: 'hal', r: 'Gralloc HAL 的分配接口：真正分配图形内存' },
  { n: 'VSyncDispatch', p: 'surfaceflinger', r: '把硬件 VSync 分发给各个回调' },
  { n: 'EventThread', p: 'surfaceflinger', r: '按 VSync 把帧信号发给应用端与合成端' },
  { n: 'Choreographer', p: 'app', r: '应用侧帧节拍器：VSync 到了才走 measure / layout / draw' },
  { n: 'RenderThread', p: 'app', r: '应用侧渲染线程：真正把绘制编成 GPU 命令' },
  { n: 'HWComposer', p: 'surfaceflinger', r: 'HWC 的客户端：把图层合成交给硬件' },
  { n: 'RenderEngine', p: 'surfaceflinger', r: 'GPU 合成后端（GL / Vulkan）' },
  { n: 'Fence', p: 'any', r: '跨硬件的完成信号：GPU 画完才允许上屏' },
  { n: 'Layer', p: 'surfaceflinger', r: '合成侧的一个图层' },
  { n: 'VirtualDisplay', p: 'system_server', r: '虚拟屏对象：投屏、录屏都靠它' },

  // ── 车载
  { n: 'CarService', p: 'system_server', r: '车载服务集合体（CarService 内各 Service 都跑在系统进程）' },
  { n: 'CarServiceHelperService', p: 'system_server', r: '系统与 CarService 之间的桥，把车相关服务与属性接起来' },
  { n: 'CarPropertyService', p: 'system_server', r: '车辆属性读写（车速、挡位、车门），往下经 VehicleHal 到车' },
  { n: 'VehicleHal', p: 'hal', r: '车辆 HAL 的 Java 侧封装：属性订阅与 set 都从这里下发' },
  { n: 'CarAudioService', p: 'system_server', r: '车载音频：多音区、焦点矩阵、音量组管理' },
  { n: 'CarAudioFocus', p: 'system_server', r: '车载音频焦点规则（谁该压谁、导航 ducking 等）' },
  { n: 'CarOccupantZoneService', p: 'system_server', r: '座舱分区（司机 / 副驾 / 后排）与显示、音频的归属' },
  { n: 'CarPackageManagerService', p: 'system_server', r: '车载包管理：驾驶限制、白名单、应用可见性' },
  { n: 'CarUxRestrictionsManagerService', p: 'system_server', r: '驾驶分心限制：行驶中禁用哪些交互由它决定' },
  { n: 'CarActivityManagerService', p: 'system_server', r: '车载 Activity 限制与任务策略' },
  { n: 'CarAppFocusService', p: 'system_server', r: '应用焦点：当前谁在导航、谁在放媒体' },
  { n: 'CarLauncher', p: 'app', r: '车载桌面应用：入口、卡片、分屏组合都在它这维护' },
  { n: 'LauncherApps', p: 'system_server', r: '系统给桌面用的应用查询接口（按用户、按 profile）' },
  { n: 'CarAppService', p: 'app', r: 'Car App Library 的应用入口，UI 用模板而不是自由布局' },
  { n: 'ScreenManager', p: 'app', r: 'Car App Library 里管理模板栈的类' },
  { n: 'CarNotificationManager', p: 'app', r: '车载通知入口，行为受驾驶限制约束' },
  { n: 'NotificationManagerService', p: 'system_server', r: '通知总服务：发布、排序、拦截都在它这' },
  { n: 'NotificationListenerService', p: 'app', r: '应用侧监听系统通知的服务' },
  { n: 'AppOpsService', p: 'system_server', r: '按 op 记录与校验权限使用情况' },
  { n: 'PackageInstallerService', p: 'system_server', r: '装包会话管理（分段写入、校验、提交）' },

  // ── USB / 存储
  { n: 'UsbService', p: 'system_server', r: 'USB 总服务：host / device 模式切换与权限授予' },
  { n: 'UsbHostManager', p: 'system_server', r: '主机模式下的设备枚举与节点监听' },
  { n: 'UsbDeviceManager', p: 'system_server', r: '设备模式切换（ADB / MTP / U 盘）' },
  { n: 'UsbManager', p: 'app', r: '应用侧 USB 入口：枚举设备、申请权限' },
  { n: 'UsbDeviceConnection', p: 'app', r: '打开的 USB 连接，bulkTransfer 就在它上面跑' },
  { n: 'UsbEndpoint', p: 'app', r: '端点描述（方向、传输类型、包长）' },
  { n: 'UsbRequest', p: 'app', r: '异步 USB 传输请求' },
  { n: 'UsbGadget', p: 'hal', r: '设备模式下的 gadget HAL（把车机演成一个从设备）' },
  { n: 'StorageManagerService', p: 'system_server', r: '存储卷与挂载状态管理' },
  { n: 'VolumeInfo', p: 'system_server', r: '一个存储卷的描述（路径、状态、是否主存储）' },

  // ── 音频 / 媒体 / 投屏
  { n: 'AudioFlinger', p: 'mediaserver', r: '音频混音与输出：所有音轨最后在这里混' },
  { n: 'AudioPolicyService', p: 'mediaserver', r: '音频路由策略：声音该走哪条通路' },
  { n: 'AudioRecord', p: 'app', r: '录音入口（投屏时采集声音就用它）' },
  { n: 'MediaCodec', p: 'app', r: '编解码客户端：投屏转码、录屏压帧都靠它' },
  { n: 'MediaCodecService', p: 'mediaserver', r: '编解码服务端，跑在独立 native 进程里' },
  { n: 'MediaProjectionManagerService', p: 'system_server', r: '录屏 / 投屏授权与虚拟屏创建' },
  { n: 'Presentation', p: 'app', r: '副屏显示用的 Dialog 式窗口' },

  // ── 蓝牙
  { n: 'BluetoothManagerService', p: 'system_server', r: '蓝牙开关与绑定管理，桥接到协议栈进程' },
  { n: 'AdapterService', p: 'bluetooth', r: '蓝牙协议栈主服务：扫描、配对、连接都在它这' },
  { n: 'BluetoothGatt', p: 'app', r: '应用侧 GATT 客户端（连车钥匙、胎压计就用它）' },
  { n: 'BluetoothGattServer', p: 'app', r: '应用侧 GATT 服务端（把车机当外设）' },
  { n: 'BluetoothLeScanner', p: 'app', r: 'BLE 扫描入口' },
  { n: 'BluetoothAdapter', p: 'app', r: '蓝牙适配器门面，所有应用侧操作从这里开始' },
  { n: 'BluetoothDevice', p: 'any', r: '一个远端设备的描述对象' },

  // ── QNX / Hypervisor
  { n: 'procnto', p: 'qnx', r: 'QNX 微内核与进程管理器合一的可执行（整个系统的根）' },
  { n: 'ChannelCreate', p: 'qnx', r: '创建 channel：服务端等消息的端点' },
  { n: 'ConnectAttach', p: 'qnx', r: '客户端连到 channel，拿到连接 id' },
  { n: 'MsgSend', p: 'qnx', r: '同步发送并等回复（会阻塞）' },
  { n: 'MsgReceive', p: 'qnx', r: '收消息，没有消息就阻塞' },
  { n: 'MsgReply', p: 'qnx', r: '回复发送方，一次同步调用才算完' },
  { n: 'SIGEV_PULSE', p: 'qnx', r: '把事件变成 pulse 投进 channel：非阻塞通知的关键' },
  { n: 'dispatch_create', p: 'qnx', r: '创建事件分发器，把消息与 pulse 统一到一个循环里' },
  { n: 'qvm', p: 'hypervisor', r: 'QNX Hypervisor 的虚拟机管理进程' },
  { n: 'host-server', p: 'hypervisor', r: '跨系统服务发现的中转：Android 侧能查到 QNX 侧服务' },

  // ── SOA / FDBus / SOME-IP
  { n: 'CFdbServer', p: 'any', r: 'FDBus 服务端对象：注册服务名、收请求' },
  { n: 'CFdbSession', p: 'any', r: 'FDBus 的一条会话：连接上的消息通道' },
  { n: 'CFdbClient', p: 'any', r: 'FDBus 客户端对象：按服务名连过去' },
  { n: 'CFdbBaseObject', p: 'any', r: 'FDBus 对象基类，服务 / 会话 / 客户端都继承它' },
  { n: 'CBaseWorker', p: 'any', r: 'FDBus 的工作线程与消息循环' },
  { n: 'CFdbNameServer', p: 'any', r: 'FDBus 名称服务：按名字查地址' },
  { n: 'vsomeip', p: 'any', r: 'SOME/IP 协议栈实现：服务发现与消息路由' },
  { n: 'RoutingManager', p: 'any', r: 'vsomeip 的路由管理：跨进程消息都要过它' },
  { n: 'CommonAPI', p: 'any', r: 'SOME/IP 的 C++ 接口生成框架' },
  { n: 'DDS', p: 'ecu', r: '数据分发服务：按主题发布 / 订阅，整车常用' },

  // ── 线程 / 消息 / 测试（很多「多线程」「测试」课会用到）
  { n: 'Thread', p: 'any', r: 'AOSP native 线程封装（utils/Threads.h）：readyToRun 跑一次、threadLoop 循环、requestExit 收尾' },
  { n: 'Looper', p: 'app', r: '线程上的消息循环：一个线程一个 Looper，没有它 Handler 收不到消息' },
  { n: 'Handler', p: 'app', r: '往指定 Looper 投消息与 Runnable 的入口' },
  { n: 'MessageQueue', p: 'app', r: '消息队列本体：按时间排序，native 的 epoll 唤醒它' },
  { n: 'HandlerThread', p: 'app', r: '带 Looper 的后台线程，省掉自己 prepare / loop 的样板' },
  { n: 'Instrumentation', p: 'app', r: '测试框架的核心：启动 Activity、注入事件都在它这' },
  { n: 'ActivityScenario', p: 'app', r: '应用测试里启动与操纵 Activity 的 API' },
  { n: 'UiDevice', p: 'app', r: 'UIAutomator 的设备门面：点按、滑动、找控件' },
  { n: 'Espresso', p: 'app', r: 'UI 测试框架：在主线程空闲时执行断言' },
  { n: 'ActivityThread', p: 'app', r: '应用进程的主线程入口：main() 里起 Looper，接 AMS 的生命周期调用' },
  { n: 'TransitionController', p: 'system_server', r: '转场（应用切换动画）的编排者：收集参与窗口、算动画、交给 SurfaceFlinger' },
  { n: 'SplashScreen', p: 'system_server', r: '冷启动占位画面：启动窗口在首页第一帧前顶上' },
  { n: 'dumpsys', p: 'system_server', r: '命令行入口：把某个系统服务的状态 dump 出来，排查第一个命令' },
  { n: 'logcat', p: 'logd', r: '日志读取器：从 logd 的缓冲区把各进程日志捞出来' },
  { n: 'adb', p: 'build_host', r: '主机侧调试桥：装包、抓日志、端口转发、执行 shell' },
  { n: 'ShellTaskOrganizer', p: 'system_server', r: 'SystemUI 侧的任务组织者：接收任务变化，给每个 Task 建一个 TaskView' },
  { n: 'TaskViewManager', p: 'system_server', r: 'TaskView 的登记处：TaskViewFactoryController 建出 TaskView 后挂在这里' },
  { n: 'TaskOrganizerController', p: 'system_server', r: '任务组织者的注册与回调分发：谁想管任务变化就来登记' },
  { n: 'LocalSocket', p: 'any', r: 'Unix domain socket 的封装：logd / property / installd 的客户端都走它' },
  { n: 'SurfaceTexture', p: 'app', r: '把 Surface 收到的帧当成 GL 纹理来用（TextureView 的地基）' },

  // ── LMKD
  { n: 'lmkd', p: 'lmkd', r: '低内存查杀守护进程（进程名同为 lmkd）' },
  { n: 'ProcessList', p: 'system_server', r: '进程清单与优先级维护' },
  { n: 'ProcessRecord', p: 'system_server', r: '一个应用进程在系统侧的记录' },
  { n: 'OomAdjuster', p: 'system_server', r: '计算 oomAdj：决定谁先被杀' },
  { n: 'PSI', p: 'kernel', r: '内核压力指标（/proc/pressure），lmkd 靠它判断内存吃紧' },

  // ── 性能 / 稳定性
  { n: 'Watchdog', p: 'system_server', r: 'system_server 内的看门狗：关键线程超时未响应时重启框架' },
  { n: 'Debuggerd', p: 'debuggerd', r: 'native 崩溃时抓取现场并生成 tombstone 的守护进程' },
  { n: 'Tombstone', p: 'debuggerd', r: 'native 崩溃现场文件：signal、backtrace、寄存器与内存映射' },
  { n: 'Perfetto', p: 'traced', r: '系统级追踪：sched / gfx / binder 多数据源统一时间轴' },
  { n: 'SimplePerf', p: 'app', r: 'CPU 采样工具：按调用栈统计热点函数' },
  { n: 'Heapprofd', p: 'traced', r: 'native 堆采样守护进程，按调用栈聚合 malloc 记录' },
  { n: 'BatteryStats', p: 'system_server', r: '功耗统计服务：wake lock、alarm 与唤醒源都记在这里' },
  { n: 'PowerManagerService', p: 'system_server', r: '电源状态机：汇总 wake lock 并决定何时进入休眠' },
  { n: 'CarPowerManagementService', p: 'system_server', r: '车机电源策略：与 VMCU 协商熄火、休眠与唤醒' },
  { n: 'CarPropertyManager', p: 'app', r: '应用侧属性 API：订阅车速、挡位、车门等 VHAL 属性' },

  // ── 总线 / 诊断
  { n: 'CarDiagnosticManager', p: 'app', r: '应用侧诊断 API：读取 DTC、清码与冻结帧' },
  { n: 'VehiclePropValue', p: 'system_server', r: 'VHAL 属性值结构：属性 id、区域、时间戳与取值' },
  { n: 'DiagnosticHalService', p: 'system_server', r: 'CarService 内对接诊断 HAL 的服务端' },
  { n: 'UdsClient', p: 'any', r: 'UDS 诊断请求的客户端封装：会话、安全访问、读写 DID' },

  // ── OTA / 升级
  { n: 'UpdateEngine', p: 'system_server', r: 'A/B 升级客户端：把 payload 写入非活动槽并切换' },
  { n: 'RecoverySystem', p: 'system_server', r: '升级失败时的恢复入口：校验包、回滚与重启' },
  { n: 'BootControl', p: 'hal', r: 'bootloader 控制 HAL：查询槽位、设置活动槽、标记启动成功' },

  // ── Camera / 影像
  { n: 'CameraService', p: 'system_server', r: '相机服务：管理设备、会话与 request/result 流转' },
  { n: 'CameraDeviceClient', p: 'system_server', r: '单个相机客户端的会话与请求队列' },
  { n: 'CameraProvider', p: 'hal', r: '相机 HAL 提供者：枚举物理相机并加载 provider' },
  { n: 'ImageReader', p: 'app', r: '图像输出队列：把相机帧交给应用侧消费' },

  // ── 构建 / 刷机 / 安全
  { n: 'Soong', p: 'build_host', r: 'AOSP 构建系统：解析 Android.bp，生成 ninja 文件' },
  { n: 'Ninja', p: 'build_host', r: '真正的构建执行器，Soong 把活交给它' },
  { n: 'repo', p: 'build_host', r: '多仓管理工具：几百个 git 仓库靠它统一同步' },
  { n: 'avbtool', p: 'build_host', r: '给镜像加校验与签名（Verified Boot 的底）' },
  { n: 'fastboot', p: 'device_bootloader', r: '刷机工具：走 bootloader 通道写分区' },
  { n: 'dm-verity', p: 'kernel', r: '启动时校验分区完整性，被改就拒绝启动' },
  { n: 'SELinux', p: 'kernel', r: '强制访问控制：service 在哪个域，决定它能碰什么' },
];

const byName = new Map(CATALOG.map((c) => [c.n, c]));

/** 阶段兜底：保证概念课也有类与进程可看 */
const STAGES = {
  1: { procs: ['app', 'system_server'], klass: ['ActivityManagerService', 'WindowManagerService', 'PackageManagerService'] },
  2: { procs: ['servicemanager', 'system_server', 'app'], klass: ['Binder', 'BinderProxy', 'Parcel', 'ServiceManager'] },
  3: { procs: ['init', 'zygote', 'system_server', 'surfaceflinger'], klass: ['init', 'ZygoteInit', 'SystemServer', 'BootAnimation'] },
  4: { procs: ['system_server', 'app'], klass: ['InputManagerService', 'InputDispatcher', 'InputReader', 'InputEventReceiver'] },
  5: { procs: ['system_server', 'app'], klass: ['WindowManagerService', 'WindowState', 'DisplayContent', 'ViewRootImpl'] },
  6: { procs: ['system_server', 'app'], klass: ['Task', 'Stage', 'WindowContainerTransaction', 'TaskOrganizerController'] },
  7: { procs: ['system_server', 'app', 'surfaceflinger'], klass: ['DisplayManagerService', 'VirtualDisplay', 'SurfaceControl'] },
  8: { procs: ['surfaceflinger', 'app', 'hal'], klass: ['SurfaceFlinger', 'BufferQueue', 'HWComposer', 'GrallocMapper'] },
  9: { procs: ['app', 'mediaserver', 'system_server'], klass: ['MediaProjectionManagerService', 'MediaCodec', 'VirtualDisplay', 'AudioRecord'] },
  10: { procs: ['build_host', 'system_server'], klass: ['Soong', 'PackageManagerService', 'installd', 'SELinux'] },
  11: { procs: ['app', 'system_server'], klass: ['CarLauncher', 'LauncherApps', 'ActivityTaskManagerService', 'Configuration'] },
  12: { procs: ['system_server', 'app', 'vold'], klass: ['UsbService', 'UsbHostManager', 'UsbDeviceConnection', 'StorageManagerService'] },
  13: { procs: ['app', 'system_server', 'ecu'], klass: ['CFdbSession', 'CFdbServer', 'vsomeip', 'RoutingManager'] },
  14: { procs: ['bluetooth', 'system_server', 'app'], klass: ['BluetoothManagerService', 'AdapterService', 'BluetoothGatt', 'BluetoothLeScanner'] },
  15: { procs: ['surfaceflinger', 'system_server', 'app'], klass: ['DisplayManagerService', 'VirtualDisplay', 'SurfaceFlinger', 'Choreographer'] },
  16: { procs: ['qnx', 'hypervisor'], klass: ['procnto', 'ChannelCreate', 'MsgSend', 'qvm'] },
  17: { procs: ['ecu', 'any'], klass: ['vsomeip', 'DDS', 'RoutingManager', 'CommonAPI'] },
  18: { procs: ['build_host', 'device_bootloader', 'kernel'], klass: ['Soong', 'avbtool', 'dm-verity', 'SELinux'] },
  19: { procs: ['system_server', 'hal'], klass: ['CarService', 'CarServiceHelperService', 'VehicleHal', 'SystemServer'] },
  20: { procs: ['system_server', 'mediaserver', 'app'], klass: ['CarAudioService', 'CarAudioFocus', 'AudioFlinger', 'AudioPolicyService'] },
  21: { procs: ['lmkd', 'system_server', 'kernel'], klass: ['lmkd', 'ProcessList', 'OomAdjuster', 'PSI'] },
  22: { procs: ['surfaceflinger', 'app', 'hal'], klass: ['BufferQueue', 'BLASTBufferQueue', 'GrallocMapper', 'VSyncDispatch'] },
  23: { procs: ['app', 'system_server'], klass: ['CarAppService', 'ScreenManager', 'CarPackageManagerService', 'CarUxRestrictionsManagerService'] },
  24: { procs: ['app', 'any'], klass: ['CFdbServer', 'CFdbSession', 'CFdbNameServer', 'CBaseWorker'] },
  25: { procs: ['system_server', 'app'], klass: ['NotificationManagerService', 'CarNotificationManager', 'AppOpsService', 'PackageInstallerService'] },
  26: { procs: ['app', 'system_server', 'surfaceflinger'], klass: ['ActivityManagerService', 'Choreographer', 'SurfaceFlinger', 'Watchdog'] },
  27: { procs: ['system_server', 'hal', 'ecu'], klass: ['VehicleHal', 'CarPropertyService', 'DiagnosticHalService', 'VehiclePropValue'] },
  28: { procs: ['system_server', 'hal', 'app'], klass: ['UpdateEngine', 'BootControl', 'RecoverySystem', 'PackageManagerService'] },
  29: { procs: ['system_server', 'hal', 'app'], klass: ['CameraService', 'CameraDeviceClient', 'CameraProvider', 'SurfaceTexture'] },
  30: { procs: ['build_host', 'device_bootloader', 'system_server'], klass: ['Soong', 'PackageManagerService', 'SELinux', 'BootControl'] },
};

/** 每个阶段的候选类池：自动匹配只在这个池里挑，避免「SOA 分层」被匹配成合成用的 Layer 这类误伤 */
const STAGE_MORE = {
  1: ['Thread', 'Handler', 'Looper', 'SystemServer', 'ZygoteInit', 'ViewRootImpl', 'WindowManagerService', 'ActivityManagerService', 'PackageManagerService', 'Binder', 'SurfaceFlinger'],
  2: ['IBinder', 'Binder', 'BinderProxy', 'BpBinder', 'IPCThreadState', 'ProcessState', 'Parcel', 'ServiceManager', 'IServiceManager', 'Stub', 'Proxy', 'DeathRecipient', 'Parcelable', 'Handler', 'Looper', 'MessageQueue', 'HandlerThread'],
  3: ['Thread', 'Handler', 'Looper', 'HandlerThread', 'MessageQueue', 'init', 'ZygoteInit', 'SystemServer', 'ActivityManagerService', 'PackageManagerService', 'ServiceManager', 'BootAnimation', 'SurfaceFlinger', 'PropertyService', 'installd', 'logd', 'vold'],
  4: ['InputManagerService', 'InputReader', 'InputDispatcher', 'EventHub', 'InputChannel', 'InputEventReceiver', 'MotionEvent', 'InputDevice', 'PointerController', 'InputWindowHandle', 'WindowManagerService', 'ViewRootImpl'],
  5: ['WindowManagerService', 'WindowManagerGlobal', 'ViewRootImpl', 'WindowState', 'Session', 'IWindowSession', 'DisplayContent', 'RootWindowContainer', 'Task', 'ActivityRecord', 'ActivityTaskManagerService', 'DisplayArea', 'Configuration', 'SurfaceControl', 'InputWindowHandle', 'DisplayManagerService'],
  6: ['Task', 'Stage', 'WindowContainerTransaction', 'WindowOrganizer', 'TaskOrganizerController', 'ActivityTaskManagerService', 'WindowManagerService', 'DisplayArea', 'Configuration', 'SurfaceControl', 'ActivityRecord', 'RootWindowContainer'],
  7: ['DisplayManagerService', 'VirtualDisplay', 'SurfaceControl', 'Surface', 'DisplayContent', 'WindowManagerService', 'Presentation', 'Configuration'],
  8: ['SurfaceFlinger', 'BufferQueue', 'BLASTBufferQueue', 'GraphicBuffer', 'GrallocMapper', 'GrallocAllocator', 'HWComposer', 'RenderEngine', 'Layer', 'Fence', 'VSyncDispatch', 'EventThread', 'Choreographer', 'RenderThread', 'Surface', 'SurfaceControl'],
  9: ['MediaProjectionManagerService', 'MediaCodec', 'MediaCodecService', 'VirtualDisplay', 'AudioRecord', 'AudioFlinger', 'AudioPolicyService', 'SurfaceControl', 'DisplayManagerService', 'Presentation'],
  10: ['Soong', 'Ninja', 'repo', 'PackageManagerService', 'installd', 'SELinux', 'avbtool', 'AppOpsService'],
  11: ['CarLauncher', 'LauncherApps', 'ActivityTaskManagerService', 'Configuration', 'WindowManagerService', 'Task', 'PackageManagerService', 'CarPackageManagerService', 'ViewRootImpl'],
  12: ['UsbService', 'UsbHostManager', 'UsbDeviceManager', 'UsbManager', 'UsbDeviceConnection', 'UsbEndpoint', 'UsbRequest', 'UsbGadget', 'StorageManagerService', 'VolumeInfo', 'vold', 'installd'],
  13: ['CFdbServer', 'CFdbSession', 'CFdbClient', 'CFdbBaseObject', 'CBaseWorker', 'CFdbNameServer', 'vsomeip', 'RoutingManager', 'CommonAPI', 'DDS'],
  14: ['BluetoothManagerService', 'AdapterService', 'BluetoothGatt', 'BluetoothGattServer', 'BluetoothLeScanner', 'BluetoothAdapter', 'BluetoothDevice', 'CarPropertyService'],
  15: ['DisplayManagerService', 'VirtualDisplay', 'SurfaceFlinger', 'Choreographer', 'DisplayContent', 'SurfaceControl', 'Configuration', 'Presentation', 'HWComposer', 'VSyncDispatch'],
  16: ['procnto', 'ChannelCreate', 'ConnectAttach', 'MsgSend', 'MsgReceive', 'MsgReply', 'SIGEV_PULSE', 'dispatch_create', 'qvm', 'host-server'],
  17: ['vsomeip', 'DDS', 'RoutingManager', 'CommonAPI', 'CarService', 'VehicleHal', 'CFdbServer'],
  18: ['Soong', 'Ninja', 'repo', 'avbtool', 'fastboot', 'dm-verity', 'SELinux', 'SystemServer'],
  19: ['CarService', 'CarServiceHelperService', 'VehicleHal', 'SystemServer', 'CarPropertyService', 'CarPackageManagerService', 'init', 'ZygoteInit', 'PropertyService'],
  20: ['CarAudioService', 'CarAudioFocus', 'CarOccupantZoneService', 'AudioFlinger', 'AudioPolicyService', 'AudioRecord', 'CarPropertyService'],
  21: ['lmkd', 'ProcessList', 'ProcessRecord', 'OomAdjuster', 'PSI', 'ActivityManagerService'],
  22: ['BufferQueue', 'BLASTBufferQueue', 'GrallocMapper', 'GrallocAllocator', 'GraphicBuffer', 'VSyncDispatch', 'EventThread', 'Choreographer', 'RenderThread', 'Fence', 'HWComposer', 'SurfaceFlinger', 'Layer', 'RenderEngine'],
  23: ['CarAppService', 'ScreenManager', 'CarPackageManagerService', 'CarUxRestrictionsManagerService', 'CarNotificationManager', 'Configuration', 'CarOccupantZoneService'],
  24: ['CFdbServer', 'CFdbSession', 'CFdbClient', 'CFdbBaseObject', 'CBaseWorker', 'CFdbNameServer', 'DDS', 'vsomeip'],
  25: ['NotificationManagerService', 'CarNotificationManager', 'NotificationListenerService', 'AppOpsService', 'PackageInstallerService', 'PackageManagerService', 'CarUxRestrictionsManagerService', 'Instrumentation', 'ActivityScenario', 'UiDevice', 'Espresso'],
  26: ['ActivityManagerService', 'Choreographer', 'SurfaceFlinger', 'Watchdog', 'Debuggerd', 'Tombstone', 'Perfetto', 'SimplePerf', 'Heapprofd', 'BatteryStats', 'lmkd', 'ProcessRecord', 'OomAdjuster', 'RenderThread', 'VSyncDispatch', 'PowerManagerService'],
  27: ['VehicleHal', 'CarPropertyService', 'DiagnosticHalService', 'VehiclePropValue', 'UdsClient', 'CarService', 'CarDiagnosticManager', 'CarPropertyManager'],
  28: ['UpdateEngine', 'BootControl', 'RecoverySystem', 'PackageManagerService', 'SELinux', 'avbtool', 'dm-verity', 'SystemServer'],
  29: ['CameraService', 'CameraDeviceClient', 'CameraProvider', 'ImageReader', 'SurfaceTexture', 'SurfaceFlinger', 'VirtualDisplay', 'Choreographer'],
  30: ['Soong', 'Ninja', 'PackageManagerService', 'SELinux', 'BootControl', 'avbtool', 'dm-verity', 'SystemServer'],
};

/** 标题里出现这些词，就把对应的类权重翻倍（避免「测试」「多线程」这类课被通用类挤掉） */
const TITLE_BOOST = [
  { re: /测试|AVD|Instrumentation|UIAutomator|Espresso|自动化/, add: ['Instrumentation', 'ActivityScenario', 'UiDevice', 'Espresso'] },
  { re: /多线程|Threads|线程|Handler|Looper|异步/, add: ['Thread', 'Handler', 'Looper', 'MessageQueue'] },
  { re: /通知|Notification/, add: ['NotificationManagerService', 'CarNotificationManager', 'NotificationListenerService'] },
  { re: /音频|音区|audioserver|ducking|声道|AudioFlinger|AudioPolicy/, add: ['CarAudioService', 'CarAudioFocus', 'AudioFlinger', 'AudioPolicyService'] },
  { re: /蓝牙|BLE|GATT|车钥匙|胎压/, add: ['AdapterService', 'BluetoothGatt', 'BluetoothLeScanner'] },
  { re: /USB|U 盘|FAT32|SCSI|外设/, add: ['UsbService', 'UsbManager', 'UsbDeviceConnection', 'UsbEndpoint'] },
  { re: /QNX|Pulse|Hypervisor|微内核/, add: ['MsgSend', 'MsgReceive', 'SIGEV_PULSE', 'qvm'] },
  { re: /Gralloc|VSync|BufferQueue|合成|Fence|Buffer/, add: ['BufferQueue', 'GrallocMapper', 'VSyncDispatch', 'Fence'] },
  { re: /LMKD|内存|oom|查杀/, add: ['lmkd', 'PSI', 'ProcessList', 'OomAdjuster'] },
  { re: /FDBus|SOA|SOME-IP|服务发现|域名?服务/, add: ['CFdbServer', 'CFdbSession', 'vsomeip', 'CFdbNameServer'] },
  { re: /分屏|PIP|自由窗口|Stage|多窗/, add: ['Stage', 'WindowContainerTransaction', 'TaskOrganizerController'] },
  { re: /Input|触摸|按键|旋钮|EventHub/, add: ['InputDispatcher', 'InputReader', 'InputEventReceiver', 'EventHub'] },
  { re: /Launcher|桌面/, add: ['CarLauncher', 'LauncherApps'] },
  { re: /CarService|VehicleHal|车辆属性|座舱/, add: ['CarService', 'CarPropertyService', 'VehicleHal'] },
];

/** 正文一个类都没点名时，按「这课在讲哪个话题」补；顺序＝越具体越靠前 */
const TOPIC_RULES = [
  { re: /Gralloc|图形内存|显存|分配器/, klass: ['GrallocAllocator', 'GrallocMapper', 'SurfaceFlinger'] },
  { re: /SurfaceView|TextureView|SurfaceTexture|GLSurfaceView|纹理/, klass: ['SurfaceTexture', 'SurfaceControl', 'RenderThread'] },
  { re: /协议栈|四层|L2CAP|ATT|HCI|btsnoop|snoop/, klass: ['AdapterService', 'BluetoothGatt', 'BluetoothLeScanner'] },
  { re: /双系统|一芯|Hypervisor|虚拟化|直通|VM|两套系统/, klass: ['qvm', 'procnto', 'MsgSend'] },
  { re: /AIDL|Stub|Proxy|服务端实现|接口定义/, klass: ['Stub', 'Proxy', 'Parcel', 'Binder'] },
  { re: /DAC|UID|GID|沙箱|权限模型|avc|SELinux/, klass: ['PackageManagerService', 'installd', 'SELinux'] },
  { re: /为什么学|入门|地图|全景|路线|要学什么/, klass: ['SystemServer', 'Binder', 'ActivityManagerService'] },
  { re: /socket|Socket|日志|logd|property|属性服务|installd/, klass: ['logd', 'PropertyService', 'installd', 'LocalSocket'] },
  { re: /编译|构建|AOSP|源码下载|repo|lunch|jack|ninja|环境|报错|m4|ncurses/, klass: ['Soong', 'Ninja', 'repo', 'SystemServer'] },
  { re: /swap|交换空间|zram|min_free|内存|OOM|查杀|水位/, klass: ['lmkd', 'PSI', 'ProcessList', 'OomAdjuster'] },
  { re: /模拟器|AVD|emulator|系统映像|刷机|镜像/, klass: ['adb', 'PackageManagerService', 'SystemServer'] },
  { re: /dumpsys|排查|崩溃|ANR|trace|调试/, klass: ['dumpsys', 'ActivityManagerService', 'logcat', 'SystemServer'] },
  { re: /投屏|scrcpy|adb forward|编码|H\.264|视频|Media|延时/, klass: ['MediaProjectionManagerService', 'VirtualDisplay', 'MediaCodec', 'adb'] },
  { re: /Recents|最近任务|TaskView|Organizer|任务列表/, klass: ['ShellTaskOrganizer', 'TaskViewManager', 'TaskOrganizerController', 'Stage'] },
  { re: /分屏|PIP|自由窗口|多窗|窗口容器/, klass: ['Stage', 'Task', 'WindowContainerTransaction'] },
  { re: /触摸|注入|手势|坐标|滑动|点击|拖动/, klass: ['InputManagerService', 'InputDispatcher', 'MotionEvent', 'InputEventReceiver'] },
  { re: /双屏|多屏|副屏|仪表/, klass: ['DisplayManagerService', 'InputDispatcher', 'ViewRootImpl'] },
  { re: /转场|切换动画|动画|Splash|占位|过渡/, klass: ['TransitionController', 'WindowManagerService', 'SurfaceFlinger'] },
  { re: /冻屏|闪黑|壁纸|绘制|刷新|帧率|VSync/, klass: ['WindowManagerService', 'SurfaceFlinger', 'SurfaceControl'] },
  { re: /Activity|生命周期|resume|pause|onCreate|栈/, klass: ['ActivityTaskManagerService', 'ActivityThread', 'ActivityRecord', 'ViewRootImpl'] },
  { re: /启动|开机|bootanim|init|引导|冷启动/, klass: ['init', 'ZygoteInit', 'SystemServer', 'BootAnimation'] },
  { re: /通知|Notification/, klass: ['NotificationManagerService', 'CarNotificationManager', 'NotificationListenerService'] },
  { re: /音频|音区|声道|均衡|音量/, klass: ['CarAudioService', 'CarAudioFocus', 'AudioFlinger'] },
  { re: /蓝牙|BLE|GATT|车钥匙|胎压/, klass: ['AdapterService', 'BluetoothGatt', 'BluetoothLeScanner'] },
  { re: /USB|U 盘|FAT32|SCSI|外设/, klass: ['UsbService', 'UsbDeviceConnection', 'UsbEndpoint'] },
  { re: /QNX|Pulse|Hypervisor|微内核/, klass: ['MsgSend', 'MsgReceive', 'SIGEV_PULSE'] },
  { re: /Gralloc|Buffer|合成|显存/, klass: ['BufferQueue', 'GrallocMapper', 'VSyncDispatch', 'Choreographer'] },
  { re: /FDBus|SOA|SOME-IP|服务发现|域名?服务|RPC/, klass: ['CFdbServer', 'CFdbSession', 'vsomeip'] },
  { re: /权限|AppOps|SELinux|签名|安全/, klass: ['AppOpsService', 'PackageManagerService', 'SELinux'] },
  { re: /Launcher|桌面|第三方应用|内置应用|预装|APK/, klass: ['CarLauncher', 'LauncherApps', 'PackageManagerService'] },
  { re: /Car|车载|座舱|Vehicle|属性/, klass: ['CarService', 'CarPropertyService', 'VehicleHal'] },
];

/** 少量手工指定：自动匹配容易挑错的课 */
const OVERRIDES = {
  's6-11': { procs: ['system_server', 'app'], klass: ['WindowContainerTransaction', 'Task', 'Stage', 'ActivityTaskManagerService', 'WindowOrganizer'] },
  's2-13': { procs: ['logd', 'init', 'servicemanager'], klass: ['logd', 'PropertyService', 'installd', 'LocalSocket'] },
  's6-12': { procs: ['system_server', 'app'], klass: ['Stage', 'ActivityTaskManagerService', 'TaskOrganizerController', 'WindowContainerTransaction'] },
  's8-27': { procs: ['app', 'surfaceflinger', 'hal'], klass: ['BufferQueue', 'BLASTBufferQueue', 'SurfaceControl', 'Fence'] },
  's16-05': { procs: ['qnx', 'hypervisor'], klass: ['MsgSend', 'MsgReceive', 'SIGEV_PULSE', 'ChannelCreate'] },
  's9-34': { procs: ['app', 'mediaserver'], klass: ['CarAudioService', 'AudioFlinger', 'AudioRecord'] },
  's11-10': { procs: ['system_server', 'app'], klass: ['ShellTaskOrganizer', 'TaskViewManager', 'TaskOrganizerController', 'Stage'] },
  's5-15': { procs: ['system_server', 'surfaceflinger', 'app'], klass: ['WindowManagerService', 'SurfaceFlinger', 'SurfaceControl'] },
  's6-24': { procs: ['system_server', 'app'], klass: ['WindowContainerTransaction', 'TaskOrganizer', 'SurfaceControl'] },
  's6-29': { procs: ['system_server', 'app'], klass: ['WindowManagerService', 'WindowContainerTransaction', 'TaskOrganizer'] },
  's16-08': { procs: ['qnx', 'any'], klass: ['MsgSend', 'MsgReceive', 'SIGEV_PULSE'] },
  's20-07': { procs: ['system_server', 'mediaserver', 'app'], klass: ['CarAudioService', 'CarAudioFocus', 'AudioFlinger'] },
  's7-03': { procs: ['system_server', 'hal'], klass: ['InputReader', 'TouchInputMapper', 'InputDispatcher', 'InputManagerService'] },
  's27-10': { procs: ['system_server', 'hal'], klass: ['VehicleHal', 'CarPropertyService', 'VehiclePropValue'] },
  's27-11': { procs: ['system_server', 'hal', 'ecu'], klass: ['DiagnosticHalService', 'VehicleHal', 'VehiclePropValue'] },
  's27-12': { procs: ['system_server', 'hal'], klass: ['VehicleHal', 'CarPropertyService', 'VehiclePropValue'] },
  's27-13': { procs: ['system_server', 'hal'], klass: ['VehicleHal', 'CarDiagnosticManager', 'VehiclePropValue'] },
  's28-04': { procs: ['system_server', 'hal'], klass: ['UpdateEngine', 'BootControl', 'RecoverySystem'] },
  's29-05': { procs: ['system_server', 'hal'], klass: ['CameraService', 'CameraProvider', 'CarPowerManagementService'] },
  's29-06': { procs: ['system_server', 'surfaceflinger', 'hal'], klass: ['CameraService', 'SurfaceFlinger', 'CameraProvider'] },
  's29-07': { procs: ['surfaceflinger', 'system_server'], klass: ['SurfaceFlinger', 'VirtualDisplay', 'DisplayManagerService'] },
  's24-11': { procs: ['app', 'system_server'], klass: ['CarService', 'CarPropertyService', 'VehicleHal'] },
  's24-12': { procs: ['app', 'system_server'], klass: ['CarService', 'CarPropertyService', 'ActivityManagerService'] },
  's9-36': { procs: ['app', 'system_server', 'mediaserver'], klass: ['ActivityManagerService', 'InputManagerService', 'AudioFlinger'] },
  's20-14': { procs: ['mediaserver', 'hal', 'kernel'], klass: ['AudioFlinger', 'AudioPolicyService', 'AudioRecord'] },
  's26-11': { procs: ['kernel', 'system_server'], klass: ['Watchdog', 'Debuggerd', 'Tombstone'] },
  's26-12': { procs: ['traced', 'system_server', 'app'], klass: ['Perfetto', 'ActivityManagerService', 'Heapprofd'] },
  's26-13': { procs: ['traced', 'system_server', 'kernel'], klass: ['Debuggerd', 'Tombstone', 'Perfetto'] },
  's29-10': { procs: ['hal', 'mediaserver', 'app'], klass: ['CameraService', 'MediaCodec', 'CameraDeviceClient'] },
  's30-06': { procs: ['system_server', 'hal'], klass: ['CarService', 'VehicleHal', 'CarPropertyService'] },
  's30-08': { procs: ['build_host', 'device_bootloader', 'system_server'], klass: ['Soong', 'PackageManagerService', 'BootControl'] },
  's30-09': { procs: ['system_server', 'hal', 'ecu'], klass: ['CarService', 'VehicleHal', 'ActivityManagerService'] },
  's16-19': { procs: ['qnx', 'hypervisor', 'system_server'], klass: ['procnto', 'CarService', 'VehicleHal'] },
  's24-13': { procs: ['app', 'system_server', 'traced'], klass: ['CarService', 'CarPropertyService', 'ActivityManagerService'] },
  's20-15': { procs: ['mediaserver', 'hal', 'kernel'], klass: ['AudioFlinger', 'AudioPolicyService', 'AudioRecord'] },
};

const lessonText = (l) => [
  l.title, l.hook, l.scene, l.analogy, l.goal,
  (l.terms || []).map((t) => `${t.k} ${t.v}`).join(' '),
  (l.points || []).join(' '),
  (l.steps || []).map((s) => `${s.t} ${s.d}`).join(' '),
  (l.code ? `${l.code.title} ${l.code.body} ${l.code.note}` : ''),
  l.car,
  (l.pitfalls || []).join(' '),
  (l.quiz || []).map((q) => `${q.q} ${q.w}`).join(' '),
  l.task, (l.recap || []).join(' '),
  (l.deep || []).map((s) => `${s.h} ${s.p}`).join(' '),
].filter(Boolean).join('\n');

const countOf = (hay, name) => {
  // 类名整体匹配，避免 hide → HIDDEN 这类误伤
  const re = new RegExp(`(^|[^A-Za-z0-9_.])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9_]|$)`, 'g');
  return (hay.match(re) || []).length;
};

const build = (stage, lesson) => {
  const key = String(stage.no);
  const ov = OVERRIDES[lesson.id];
  if (ov) {
    return {
      procs: ov.procs.map((k) => Object.assign({ k }, PROCS[k])),
      klass: ov.klass.map((n) => ({ n, p: byName.get(n).p, r: byName.get(n).r })),
    };
  }
  const hay = lessonText(lesson);
  const stageDef = STAGES[stage.no] || { procs: ['any'], klass: [] };
  const boost = new Set();
  const titleBoost = `${lesson.title} ${(lesson.terms || []).map((t) => t.k).join(' ')}`;
  TITLE_BOOST.forEach((r) => { if (r.re.test(titleBoost)) r.add.forEach((n) => boost.add(n)); });
  const topicNames = [];
  const applyTopic = (hay) => {
    TOPIC_RULES.forEach((r) => {
      if (!r.re.test(hay)) return;
      r.klass.forEach((n) => { if (!topicNames.includes(n)) topicNames.push(n); });
    });
  };
  applyTopic(lesson.title || ''); // 只看标题：正文里蹭到的词会把话题带跑
  const candNames = Array.from(new Set([...(STAGE_MORE[stage.no] || []), ...stageDef.klass, ...boost, ...topicNames]));
  const hits = candNames
    .map((nm, i) => ({ c: byName.get(nm), i, hit: countOf(hay, nm) * (boost.has(nm) ? 3 : 1) }))
    .filter((x) => x.c && x.hit > 0)
    .sort((a, b) => (b.hit - a.hit) || (a.i - b.i));

  const picked = hits.slice(0, 4).map((x) => x.c);
  // 正文没命中字典时，从代码里抽真实出现的类名（比纯按话题推更可靠）
  const derived = [];
  if (!hits.length) {
    const terms = new Map((lesson.terms || []).map((t) => [t.k, t.v]));
    const stop = new Set(['AOSP', 'Android', 'HAL', 'HIDL', 'AIDL', 'API', 'SDK', 'TODO', 'NOTE', 'Linux', 'QNX', 'CPU', 'GPU', 'RAM', 'ROM', 'USB', 'CAN', 'EVS', 'BSP', 'IPC', 'JSON', 'HTML', 'PNG', 'Log', 'String', 'System', 'Thread', 'Bundle', 'Context', 'Activity', 'Service', 'Intent', 'View', 'Surface', 'Task', 'Window', 'Binder', 'Exception']);
    const junk = new Set(['Transaction', 'Touch', 'Stage', 'Event', 'Change', 'Mode', 'Status', 'Result', 'Value', 'Data', 'Info', 'Request', 'Response', 'Callback', 'Listener', 'Message', 'Handler', 'Token', 'Type', 'Action', 'Policy', 'Config', 'Record', 'Item', 'Node', 'Client', 'Server', 'Session']);
    const tokens = hay.match(/\b[A-Z][A-Za-z0-9_]{3,}\b/g) || [];
    [...new Set(tokens)].filter((t) => !stop.has(t) && !junk.has(t) && !/^[A-Z_]+$/.test(t)).slice(0, 3).forEach((n) => {
      derived.push({ n, p: 'any', r: terms.get(n) || '代码里出现的类/对象：在本课这条链路里负责其中一段' });
    });
  }
  picked.push(...derived);
  // 补位顺序：话题域（这课讲什么）→ 标题加权 → 阶段兜底
  const fillLists = [
    topicNames.map((n) => byName.get(n)).filter(Boolean),
    [...boost].map((n) => byName.get(n)).filter(Boolean),
    stageDef.klass.map((n) => byName.get(n)).filter(Boolean),
  ];
  for (const list of fillLists) {
    for (const c of list) {
      if (picked.length >= 3) break;
      if (!picked.some((x) => x.n === c.n)) picked.push(c);
    }
  }
  while (picked.length < 2) {
    const extra = stageDef.klass.map((n) => byName.get(n)).filter(Boolean);
    const c = extra.find((x) => !picked.some((y) => y.n === x.n));
    if (!c) break;
    picked.push(c);
  }

  const procKeys = [];
  const push = (k) => { if (k && !procKeys.includes(k) && procKeys.length < 5) procKeys.push(k); };
  picked.forEach((c) => { if (c.p !== 'any') push(c.p); });
  // 左列只保留「真有类落在里面」的进程，不够 2 个才用阶段兜底补 1 个
  if (procKeys.length < 2) stageDef.procs.forEach((k) => { if (procKeys.length < 2) push(k); });
  if (!procKeys.length) push('any');
  if (picked.some((c) => c.p === 'any')) push('any');

  return {
    procs: procKeys.map((k) => Object.assign({ k }, PROCS[k])),
    klass: picked.slice(0, 4).map((c) => ({ n: c.n, p: c.p, r: c.r })),
    guessed: hits.length === 0 && derived.length === 0, // 正文与代码都没点名类，下面这些是按话题推的
  };
};

const map = {};
const stats = { lessons: 0, noClass: [], tooFew: [] };
for (const file of STAGE_FILES) {
  const stage = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  for (const lesson of stage.lessons) {
    const data = build(stage, lesson);
    map[lesson.id] = data;
    stats.lessons += 1;
    if (!data.klass.length) stats.noClass.push(lesson.id);
    else if (data.klass.length < 2) stats.tooFew.push(lesson.id);
  }
}

fs.writeFileSync(OUT, JSON.stringify(map, null, 2) + '\n', 'utf8');

console.log(`已生成 ${path.relative(ROOT, OUT)}：${stats.lessons} 课`);
const dist = (fn) => {
  const acc = {};
  for (const [, v] of Object.entries(map)) { const k = fn(v); acc[k] = (acc[k] || 0) + 1; }
  return Object.entries(acc).map(([k, v]) => `${k}:${v}课`).join(' ');
};
console.log('  类数分布：' + dist((v) => v.klass.length));
console.log('  进程数分布：' + dist((v) => v.procs.length));
if (stats.noClass.length) console.log('  没有类的课：' + stats.noClass.join(', '));
if (stats.tooFew.length) console.log('  只有 1 个类的课：' + stats.tooFew.join(', '));

const show = process.argv.indexOf('--show');
if (show > 0) {
  const id = process.argv[show + 1];
  console.log(id, JSON.stringify(map[id], null, 2));
}
