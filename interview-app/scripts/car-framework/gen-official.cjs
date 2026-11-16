/**
 * 把官方文档的口径写进课程真源（stage*.json 的 lesson.official）。
 * 每条都标注来源 URL，页面显示为「官方口径 · 文档怎么说」。
 * 用法：node scripts/car-framework/gen-official.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'public/car-framework');

const MW = 'https://source.android.com/docs/core/display/multi-window';
const SFWM = 'https://source.android.google.cn/docs/core/graphics/surfaceflinger-windowmanager?hl=zh-cn';
const AUTO = 'https://source.android.com/docs/automotive/displays?hl=zh-cn';
const DUMP = 'https://developer.android.com/tools/dumpsys?hl=zh-cn';

const OFFICIAL = {
  's6-01': {
    t: '三种多窗口形态与设备开关',
    p: [
      'AOSP 把多窗口分成三种：Freeform（可自由缩放、可多于两个窗口）、Split screen（默认形态，两块）、Picture-in-picture。',
      'Android 7.0 起默认开启；要关掉得在 config.xml 把 config_supportsMultiWindow 设为 false。',
      '低内存设备（ActivityManager.isLowRam 为 true）默认禁用多窗口，并且会忽略 config_supportsMultiWindow 的值。',
    ],
    u: MW,
  },
  's6-02': {
    t: 'PiP 的系统前提',
    p: [
      'PiP 不是只靠窗口代码就能开：设备必须声明 PackageManager#FEATURE_PICTURE_IN_PICTURE 这个系统 feature。',
      '官方定位是「面向 Android TV，其他设备类型也可以支持」，所以车机上要自己确认 SystemUI 与窗口容器都接住了。',
    ],
    u: MW,
  },
  's6-10': {
    t: '分屏是默认体验，由 System UI 负责',
    p: [
      '官方描述：分屏把 System UI 从屏幕中间分开（竖屏竖切、横屏横切），用户拖分隔线改比例。',
      '开启分屏之后，厂商才可以选择再启用 freeform 或 PiP；它们是叠加项，不是替代项。',
      'Android 8.0 起，按 Home 时会把 launcher 压缩显示，而不是直接退出分屏。',
    ],
    u: MW,
  },
  's6-14': {
    t: '分隔线归 System UI 管',
    p: [
      '分屏的分隔线位置与拖动由 System UI 侧（DividerView）负责，窗口管理器只接受最终 bounds。',
      '官方对分屏的定义是「沿中间切分、拖分隔线改比例」，所以比例不是 WMS 算出来的产品参数，而是 SystemUI 手势结果。',
    ],
    u: MW,
  },
  's6-21': {
    t: 'Freeform 的开启条件（设备侧）',
    p: [
      '必须同时打开 config_supportsMultiWindow 和 config_freeformWindowManagement。',
      '后者两种写法：config.xml 里加 <feature name="android.software.freeform_window_management" />，或在 device makefile 里 PRODUCT_COPY_FILES 拷贝同名权限 XML 到 /system/etc/permissions。',
      '满足 freeform 是 desktop windowing（Android 16）的前置条件。',
    ],
    u: MW,
  },
  's6-30': {
    t: '桌面化多窗口（Android 16）的开关与上限',
    p: [
      '顶层开关是 config_isDesktopModeSupported：不打开，其他 desktop 相关 config 全部被忽略。',
      'config_canInternalDisplayHostDesktops 决定内屏能否承载桌面；System UI 需要至少 600dp 宽。',
      '任务数与虚拟桌面数可配：config_maxDesktopWindowingActiveTasks、config_maxDesktopWindowingDesks，0 表示不限制。',
    ],
    u: MW,
  },
  's7-01': {
    t: '外接屏的官方做法是 Presentation',
    p: [
      'Android 10 起用 android.app.Presentation 在副屏呈现内容：它本质是一个绑定目标 Display 的对话框，按该屏 metrics 配置 context 与资源。',
      '官方列出的限制：不能投影整个 activity；只有一个音频焦点；没有并发用户；外屏没有直接触摸事件，需要单独的注入流。',
      '仪表/后排屏如果只显示信息，也可以走元数据（CarVendorExtensionManager / VNS 经 CAN）而不是整块画面。',
    ],
    u: AUTO,
  },
  's8-16': {
    t: 'Layer = Surface + SurfaceControl',
    p: [
      'SurfaceFlinger 接收 buffer 的一条路径是 BufferQueue + SurfaceControl：应用向前台时向 WindowManager 要 buffer，WM 再向 SF 要 layer。',
      'layer 是 Surface（含 BufferQueue）与 SurfaceControl（含显示框架等元数据）的组合；SF 创建 layer 交给 WM，WM 把 Surface 给应用，自己保留 SurfaceControl 操控外观。',
      '也就是说：画面数据走 Surface，位置/裁剪/透明度这些走 SurfaceControl，两者不是一回事。',
    ],
    u: SFWM,
  },
  's8-17': {
    t: 'Android 10 的 ASurfaceControl 事务模型',
    p: [
      'ASurfaceControl 封装 SurfaceControl，让应用直接创建对应屏幕 layer 的控制句柄。',
      'ASurfaceTransaction 一次提交几何等描述性属性与 buffer；ASurfaceTransactionStats 通过回调回传 latch time、acquire time 与上一个 release fence。',
      '所以「改完不生效」要先看事务有没有提交、再看 stats 里的 latch 时间有没有推进。',
    ],
    u: SFWM,
  },
  's8-18': {
    t: 'VSYNC 时 SF 才醒来收 buffer',
    p: [
      '应用随时可以提交 buffer，但 SF 只在屏幕两次刷新之间被 VSYNC 唤醒时才接受。',
      '醒来后遍历 layer 列表找新 buffer：有就 acquire，没有就继续用上次那块。',
      '如果某个 layer 这一轮没提交 buffer，它会被直接忽略（这一帧不显示它）。',
    ],
    u: SFWM,
  },
  's8-33': {
    t: '谁合成由 HWC 决定',
    p: [
      'SF 收齐可见 layer 的 buffer 后问 HWC 怎么合成；HWC 标成 client 合成的层，由 SF 自己合成。',
      'SF 合成完把输出 buffer 交给 HWC 上屏——所以「GPU 合成」不是 HWC 在做，是 SF 替 HWC 做。',
    ],
    u: SFWM,
  },
  's8-37': {
    t: '预旋转：在进 SF 之前就把 buffer 转好',
    p: [
      '很多硬件叠加层不支持旋转，硬转也费电；AOSP 的做法是在 buffer 到 SF 之前先转。',
      'ANativeWindow 提供 NATIVE_WINDOW_TRANSFORM_HINT 查询提示，GL 驱动可据此提前生成矩阵、预旋转 buffer（见 system/core/include/system/window.h）。',
      '排查「旋转后合成变慢」时，先确认这条 hint 有没有被正确设置。',
    ],
    u: SFWM,
  },
  's4-15': {
    t: 'dumpsys input 官方看哪三段',
    p: [
      '输出固定分三段：Event Hub State（设备与 kl/kcm 加载）、Input Reader State（轴范围、校准、缩放系数）、Input Dispatcher State（焦点窗口、队列、ANR）。',
      '官方检查项：没有内置键盘时 BuiltInKeyboardId 必须是 -2；摸屏幕时 TouchStates 必须标出你摸的那个窗口。',
      'dumpsys 通用参数：-t 超时（默认 10s）、-l 列出所有服务、--skip 跳过服务、-h 看某服务支持的参数、-c 机器可读输出。',
    ],
    u: DUMP,
  },
  's21-07': {
    t: '内存三种看法：meminfo / procstats / PSI',
    p: [
      'dumpsys meminfo [-d] <包名|pid> 看当下分配，-d 会多打 Dalvik/ART 细节；PSS 把共享页按比例分摊，所以各进程 PSS 相加才是总占用。',
      'dumpsys procstats --hours 3 看一段时间内的运行占比与 PSS/USS/RSS 区间，适合抓「慢慢涨」的泄漏。',
      'lmkd 判断压力用的是 PSI（/proc/pressure/memory），不是 meminfo 的瞬时值——两者别混着看。',
    ],
    u: DUMP,
  },
  's5-08': {
    t: '帧时间要看 framestats，不只看平均',
    p: [
      'adb shell dumpsys gfxinfo <包名> framestats 输出逐帧时间戳，官方推荐用它定位具体哪一帧超时。',
      '常规输出给的是 Janky frames 比例与 90/95/99 分位，90 分位超过刷新周期就说明常态掉帧。',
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
      delete l.official; // 本字段由本脚本独占管理，改名后旧数据要清掉
      touched = true;
    }
  }
  if (touched) fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
}
console.log('写入官方口径的课', count, '（覆盖', Object.keys(OFFICIAL).length, '个课号）');
