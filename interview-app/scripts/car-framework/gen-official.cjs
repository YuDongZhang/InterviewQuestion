/**
 * 把官方文档的口径写进课程真源（stage*.json 的 lesson.official）。
 * 只保留能落到座舱上的条目：每条最后一句都是「车机落点」。
 * 用法：node scripts/car-framework/gen-official.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'public/car-framework');

const MW = 'https://source.android.com/docs/core/display/multi-window';
const SFWM = 'https://source.android.google.cn/docs/core/graphics/surfaceflinger-windowmanager?hl=zh-cn';
const AUTO = 'https://source.android.com/docs/automotive/displays?hl=zh-cn';
const COMMS = 'https://source.android.google.cn/docs/automotive/displays/multi-display-comms-api?hl=zh-cn';
const DUMP = 'https://developer.android.com/tools/dumpsys?hl=zh-cn';
const ROUTE = 'https://source.android.google.cn/docs/core/display/multi_display/input-routing?hl=zh-cn';

const OFFICIAL = {
  's6-01': {
    t: '车机多窗口的三种形态与设备开关',
    p: [
      'AOSP 把多窗口分成三种：Freeform（可自由缩放、可多于两个窗口）、Split screen（默认形态，两块）、Picture-in-picture。',
      'Android 7.0 起默认开启；要关掉得在 config.xml 把 config_supportsMultiWindow 设为 false。',
      '低内存设备（ActivityManager.isLowRam 为 true）默认禁用多窗口，并且会忽略 config_supportsMultiWindow 的值。',
      '车机落点：中控「导航 + 音乐并排」就是 split-screen；入门座舱常被判定为 low-RAM，多窗口打不开先查这个标志，而不是先怀疑自己代码。',
    ],
    u: MW,
  },
  's6-02': {
    t: 'PiP 的系统前提（倒车影像/视频小窗）',
    p: [
      'PiP 不是只靠窗口代码就能开：设备必须声明 PackageManager#FEATURE_PICTURE_IN_PICTURE 这个系统 feature。',
      '官方定位是「面向 Android TV，其他设备类型也可以支持」，车机需要自己确认 SystemUI 与窗口容器都接住了。',
      '车机落点：车机上的视频/倒车小窗走的就是 PiP；feature 没声明时 enterPictureInPictureMode 会直接失败，别在 Activity 里白调。',
    ],
    u: MW,
  },
  's6-10': {
    t: '分屏是默认体验，由 System UI 负责',
    p: [
      '官方描述：分屏把 System UI 从屏幕中间分开（竖屏竖切、横屏横切），用户拖分隔线改比例。',
      '开启分屏之后，厂商才可以选择再启用 freeform 或 PiP；它们是叠加项，不是替代项。',
      'Android 8.0 起，按 Home 时会把 launcher 压缩显示，而不是直接退出分屏。',
      '车机落点：车机分屏的左右/上下方向跟屏幕方向绑定，WMS 只接最终 bounds，产品说的「三七分」是 SystemUI 手势的结果。',
    ],
    u: MW,
  },
  's6-14': {
    t: '分隔线归 System UI 管',
    p: [
      '分屏的分隔线位置与拖动由 System UI 侧（DividerView）负责，窗口管理器只接受最终 bounds。',
      '官方对分屏的定义是「沿中间切分、拖分隔线改比例」，比例不是 WMS 算出来的产品参数。',
      '车机落点：车机上「拖动分割线后比例丢了/跳回一半」，先去查 SystemUI 的 DividerView，而不是改 WMS 的 bounds 计算。',
    ],
    u: MW,
  },
  's6-21': {
    t: 'Freeform 的开启条件（车载桌面卡片）',
    p: [
      '必须同时打开 config_supportsMultiWindow 和 config_freeformWindowManagement。',
      '后者两种写法：config.xml 里加 <feature name="android.software.freeform_window_management" />，或在 device makefile 里 PRODUCT_COPY_FILES 拷贝同名权限 XML 到 /system/etc/permissions。',
      '满足 freeform 是 desktop windowing（Android 16）的前置条件。',
      '车机落点：车载桌面的可拖拽卡片窗口必须有这个权限 XML，否则 addWindow 会被 WindowManager 以权限不足拒掉。',
    ],
    u: MW,
  },
  's7-01': {
    t: '外接屏的官方做法是 Presentation（及其限制）',
    p: [
      'Android 10 起用 android.app.Presentation 在副屏呈现内容：它本质是一个绑定目标 Display 的对话框，按该屏 metrics 配置 context 与资源。',
      '官方列出的限制：不能投影整个 activity；只有一个音频焦点；没有并发用户；外屏没有直接触摸事件，需要单独的注入流。',
      '仪表/后排屏如果只显示信息，也可以走元数据（CarVendorExtensionManager / VNS 经 CAN）而不是整块画面。',
      '车机落点：仪表屏、后排屏上用 Presentation 只适合「展示」；要做整 activity 投屏或后排独立触摸，就得换虚拟屏/多用户方案，不能硬套 Presentation。',
    ],
    u: AUTO,
  },
  's7-03': {
    t: '后排屏触摸：靠端口关联，不是靠注入流',
    p: [
      'Android 9 及更低版本根本做不到「点哪块屏、事件进哪块屏」——屏幕和输入设备之间没有关联机制，多屏一套输入就会串。',
      'Android 10 起按「物理端口」关联：屏幕端口号与输入设备端口号在 /vendor/etc/input-port-associations.xml 里配对，例如 <port display="0" input="usb-xhci-hcd.0.auto-1.1/input0" />。',
      '这套关联只对触摸屏生效；如果配了输入设备但那块屏当前不存在，该输入设备会被禁用，直到屏幕出现为止。映射存在 InputReaderConfiguration，最终落到 TouchInputMapper.mViewport。',
      '动态插拔的多屏官方尚未启用动态关联，可用「虚拟输入设备 + 路由信息」绕过；内核侧不需要改动，端口靠 EVIOCGPHYS ioctl 读。',
      '排查三件套：adb shell dumpsys input（Event Hub 的 location 是输入端口）、adb shell dumpsys display（DisplayDeviceInfo 的 address 是屏幕端口）、adb shell dumpsys SurfaceFlinger --display-id。',
      '车机落点：后排屏「能显示但摸不到/摸到中控上」，先查 input-port-associations.xml 有没有这一对；再和 Presentation 的限制区分开——那个是「对话框式外屏本来就没有触摸事件」。',
    ],
    u: ROUTE,
  },
  's15-14': {    t: '乘员区（Occupant Zone）与多屏通信',
    p: [
      '乘员区的概念是把一个用户映射到一组显示屏：每个乘员区必有一块 DISPLAY_TYPE_MAIN 屏，还可以带仪表屏；每个乘员区分配一个 Android 用户，账号和应用各自独立。',
      'Multi-Display Communications API 只支持单 SoC；只用于「同一包名应用」在「不同可见用户」之间通信，且连接是单向的（要双向必须两边各自请求）。',
      '两个服务默认关闭，设备支持多屏时必须在 config_allowed_optional_car_features 里叠加 car_occupant_connection_service 与 car_remote_device_service。',
      '排查命令：adb shell dumpsys car_service --services CarRemoteDeviceService，以及 --services CarOccupantConnectionService / CarFeatureController。',
      '车机落点：后排乘客用的 App 与中控是「两个用户、两块屏」，不是同一个进程里的两个 Activity——这决定了你该用 Comms API 还是普通 Binder。',
    ],
    u: COMMS,
  },
  's8-16': {
    t: 'Layer = Surface + SurfaceControl',
    p: [
      'SurfaceFlinger 接收 buffer 的一条路径是 BufferQueue + SurfaceControl：应用进入前台时向 WindowManager 要 buffer，WM 再向 SF 要 layer。',
      'layer 是 Surface（含 BufferQueue）与 SurfaceControl（含显示框架等元数据）的组合；SF 创建 layer 交给 WM，WM 把 Surface 给应用，自己保留 SurfaceControl 操控外观。',
      '车机落点：中控和仪表各自有一组 layer，SF 统一合成；「画面在但位置不对」要查 SurfaceControl 这一半，不是查应用画的内容。',
    ],
    u: SFWM,
  },
  's8-17': {
    t: 'Android 10 的 ASurfaceControl 事务模型',
    p: [
      'ASurfaceControl 封装 SurfaceControl，让应用直接创建对应屏幕 layer 的控制句柄。',
      'ASurfaceTransaction 一次提交几何等描述性属性与 buffer；ASurfaceTransactionStats 通过回调回传 latch time、acquire time 与上一个 release fence。',
      '车机落点：多屏场景下两个屏的事务各自 latch，看到「一块屏先变、一块屏慢半拍」，先对比两边 stats 的 latch 时间。',
    ],
    u: SFWM,
  },
  's8-18': {
    t: 'VSYNC 时 SF 才醒来收 buffer',
    p: [
      '应用随时可以提交 buffer，但 SF 只在屏幕两次刷新之间被 VSYNC 唤醒时才接受。',
      '醒来后遍历 layer 列表找新 buffer：有就 acquire，没有就继续用上次那块。',
      '如果某个 layer 这一轮没提交 buffer，它会被直接忽略（这一帧不显示它）。',
      '车机落点：车机多屏刷新率常不同（中控 60Hz、仪表 30Hz），某一屏「偶尔闪一下旧画面」通常是那一轮没交新 buffer。',
    ],
    u: SFWM,
  },
  's8-33': {
    t: '谁合成由 HWC 决定',
    p: [
      'SF 收齐可见 layer 的 buffer 后问 HWC 怎么合成；HWC 标成 client 合成的层，由 SF 自己合成。',
      'SF 合成完把输出 buffer 交给 HWC 上屏——「GPU 合成」不是 HWC 在做，是 SF 替 HWC 做。',
      '车机落点：车机大分辨率 + 多屏同时合成时，HWC 能力不足就会大量回落 client 合成，表现是 GPU 占用高、帧间隔抖动。',
    ],
    u: SFWM,
  },
  's8-37': {
    t: '预旋转：在进 SF 之前就把 buffer 转好',
    p: [
      '很多硬件叠加层不支持旋转，硬转也费电；AOSP 的做法是在 buffer 到 SF 之前先转。',
      'ANativeWindow 提供 NATIVE_WINDOW_TRANSFORM_HINT 查询提示，GL 驱动可据此提前生成矩阵、预旋转 buffer（见 system/core/include/system/window.h）。',
      '车机落点：横屏中控上「旋转后合成变慢」，先确认这条 hint 有没有被正确设置，再谈换 GPU 方案。',
    ],
    u: SFWM,
  },
  's4-15': {
    t: 'dumpsys input 官方看哪三段（多屏触摸）',
    p: [
      '输出固定分三段：Event Hub State（设备与 kl/kcm 加载）、Input Reader State（轴范围、校准、缩放系数）、Input Dispatcher State（焦点窗口、队列、ANR）。',
      '官方检查项：没有内置键盘时 BuiltInKeyboardId 必须是 -2；摸屏幕时 TouchStates 必须标出你摸的那个窗口。',
      'Input Reader 里每块触摸屏都带 AssociatedDisplay（如 id=0），它决定这块屏的触摸算到哪个 Display。',
      '车机落点：中控和后排各一块触摸屏时，触摸「跑到另一块屏」先看 AssociatedDisplay 与 displayId 是否配错。',
    ],
    u: DUMP,
  },
  's21-07': {
    t: '内存三种看法：meminfo / procstats / PSI',
    p: [
      'dumpsys meminfo [-d] <包名|pid> 看当下分配，-d 会多打 Dalvik/ART 细节；PSS 把共享页按比例分摊，各进程 PSS 相加才是总占用。',
      'dumpsys procstats --hours 3 看一段时间内的运行占比与 PSS/USS/RSS 区间，适合抓「慢慢涨」的泄漏。',
      'lmkd 判断压力用的是 PSI（/proc/pressure/memory），不是 meminfo 的瞬时值。',
      '车机落点：座舱内存比手机紧，lmkd 阈值更激进；被查杀时先看 PSI 与 ro.lmk.*，别只盯 meminfo 的 Free。',
    ],
    u: DUMP,
  },
  's5-08': {
    t: '帧时间要看 framestats，不只看平均',
    p: [
      'adb shell dumpsys gfxinfo <包名> framestats 输出逐帧时间戳，官方推荐用它定位具体哪一帧超时。',
      '常规输出给的是 Janky frames 比例与 90/95/99 分位，90 分位超过刷新周期就说明常态掉帧。',
      '车机落点：车机卡顿往往偶发、难复现，用 framestats 抓「具体是哪一帧、卡在 Draw 还是 Sync」，比看平均值有用。',
    ],
    u: DUMP,
  },
};

let count = 0;
for (const i of Array.from({ length: 25 }, (_, k) => k + 1)) {
  const file = path.join(DATA, 'data', `stage${i}.json`);
  const stage = JSON.parse(fs.readFileSync(file, 'utf8'));
  let touched = false;
  for (const l of stage.lessons || []) {
    const o = OFFICIAL[l.id];
    if (o) {
      l.official = o;
      count++;
      touched = true;
    } else if (l.official) {
      delete l.official; // 本字段由本脚本独占管理，删条目后旧数据要清掉
      touched = true;
    }
  }
  if (touched) fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
}
console.log('写入官方口径的课', count, '（覆盖', Object.keys(OFFICIAL).length, '个课号）');
