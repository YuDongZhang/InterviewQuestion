/**
 * 给阶段 5/6/8 的 dump 类课生成「真机输出样例」，绑到动画步骤上。
 * 注意：输出是 AOSP 公开格式的典型样例（不是本机实测），页面会明确标注。
 * 用法：node scripts/car-framework/gen-probe.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'public/car-framework');
const course = JSON.parse(fs.readFileSync(path.join(DATA, 'course.json'), 'utf8'));

// 阶段 6 用的是手写 wm 场景（阶段数与课程图解不同），必须按 wm 的阶段文本绑定
const vm = require('vm');
const wmCtx = { window: {} };
vm.createContext(wmCtx);
vm.runInContext(fs.readFileSync(path.join(DATA, 'lab/wm-scenes.js'), 'utf8'), wmCtx);
const wmPhases = {};
(wmCtx.window.WM_SCENES || []).forEach((sc) => {
  wmPhases[sc.id] = (sc.phases || []).map((p) => `${p.cap || ''} ${p.code || ''}`);
});

const NOTE = 'AOSP 13 典型格式样例（非本机实测；行号、id、时间戳以你的 ROM 为准）';

// 命令族 → 典型输出（只保留能对应讲解的那几行）
const SAMPLES = [
  {
    re: /dumpsys\s+car_service/i,
    cmd: 'adb shell dumpsys car_service',
    keys: ['car_service', 'property', 'propertyservice', 'vehicleproperty', '属性', 'diagnostic', '诊断'],
    out: [
      'CarService state (version=1):',
      '  CarPropertyService:',
      '    PROPERTY_ID: 0x00000203 (GEAR_SELECTION)  value=3  status=AVAILABLE',
      '    PROPERTY_ID: 0x00000412 (HVAC_TEMPERATURE_SET)  value=22.0  status=AVAILABLE',
      '    PROPERTY_ID: 0x0000A001 (PERF_VEHICLE_SPEED)  value=0.0  status=UNAVAILABLE',
      '  CarDiagnosticService:',
      '    DTC count=0  freeze frame=0  # 先看属性状态，再看诊断码',
    ],
  },
  {
    re: /dumpsys\s+media\.camera/i,
    cmd: 'adb shell dumpsys media.camera',
    keys: ['camera', 'stream', 'request', 'result', '预览', '帧', 'cameradevice'],
    out: [
      'CAMERA SERVICE (device 0)',
      '  Camera 0: OPEN  facing=BACK  status=ACTIVE',
      '    Stream 0: 1920x1080 format=YUV_420_888 usage=SW_READ|SW_WRITE',
      '    Stream 1: 1280x720  format=PRIVATE       usage=HW_TEXTURE',
      '    Active requests: 3  inflight: 1  dropped: 0',
      '  # request 与 result 不配对、或 dropped 持续增加，先查 buffer 与 HAL 线程',
    ],
  },
  {
    re: /cmd\s+update_engine/i,
    cmd: 'adb shell cmd update_engine --help',
    keys: ['update_engine', 'payload', 'slot', '升级', 'update', '分区'],
    out: [
      'update_engine commands:',
      '  --follow                 # 持续输出升级进度',
      '  --apply_payload <file>   # 应用本地 payload',
      '  --reset_status           # 清除升级状态',
      '  current slot: _a  target slot: _b  status: IDLE',
      '  # 先看 slot 与 status，再决定是重试、回滚还是重新下发',
    ],
  },
  {
    re: /simpleperf/i,
    cmd: 'adb shell simpleperf record -p <pid> -f 1000 -g --duration 10',
    keys: ['simpleperf', 'cycles', 'instructions', 'cpu', '采样', '热点', 'perf.data'],
    out: [
      'Performance counter statistics:',
      '  1,234,567,890  cpu-cycles',
      '    345,678,901  instructions',
      '     12,345,678  cache-misses',
      '  # 先看热点 dso/symbol，再看 -g 调用链；采样 10s 足够抓主线程热点',
    ],
  },
  {
    re: /getprop\s+ro\.boot\.verifiedbootstate/i,
    cmd: 'adb shell getprop ro.boot.verifiedbootstate',
    keys: ['verifiedbootstate', 'green', 'yellow', 'orange', '校验', '启动', '解锁'],
    out: [
      'green',
      '  # green=完整校验通过；yellow=仅校验公钥；orange=已解锁，量产不允许',
    ],
  },
  {
    re: /dumpsys\s+power/i,
    cmd: 'adb shell dumpsys power',
    keys: ['power', 'wakelock', 'wakefulness', '电量', '休眠', 'suspend', '待机'],
    out: [
      'POWER MANAGER STATE (dumpsys power)',
      '  mWakefulness=Awake  mIsPowered=true  mPlugType=USB',
      '  mBatteryLevel=78  mBatterySaverEnabled=false',
      '  Wake Locks: size=1',
      '    PARTIAL_WAKE_LOCK  "CarService"  (uid=1000)',
      '  # 看 wakelock 持有者与 suspend 次数，定位待机耗电',
    ],
  },
  {
    re: /dumpsys\s+window\s+displays/i,
    cmd: 'adb shell dumpsys window displays',
    keys: ['display', 'displaycontent', 'roottask', 'task', '容器', '层级', '树', '嵌套'],
    out: [
      'Display 0 (displayId=0)',
      '  DisplayContent{...}',
      '    RootTask{taskId=1 type=home}',
      '      Task{taskId=2 affinity=com.example.car}',
      '        ActivityRecord{u0 com.example.car/.MainActivity t2}',
      '          Window{... u0 com.example.car/.MainActivity}',
      '    RootTask{taskId=3 type=undefined}  # 另一个 RootTask：分屏/PIP 会在这里多一棵',
    ],
  },
  {
    re: /dumpsys\s+window\s+windows/i,
    cmd: 'adb shell dumpsys window windows',
    keys: ['windowstate', 'mframe', 'mvisible', '窗口', '可见', '尺寸', 'bounds', 'z 序', '层级'],
    out: [
      'Window #2 Window{7a1c2d3 u0 com.example.car/.MainActivity}:',
      '  mDisplayId=0  mFrame=[0,0][1920,1080]  mVisible=true',
      '  attrs: type=BASE_APPLICATION  flags=0x01810100',
      '  mViewVisibility=0  mHasSurface=true  mWindowFrames.frame=[0,0][1920,1080]',
      '  mAnimatingExit=false  mRemoveOnExit=false',
      'Window #3 Window{9b4e5f6 u0 com.example.car/.PipActivity}:',
      '  mFrame=[1480,760][1880,1040]  mVisible=true  # PIP 小窗：bounds 变了，不是换了一棵树',
    ],
  },
  {
    re: /dumpsys\s+activity/i,
    cmd: 'adb shell dumpsys activity containers',
    keys: ['activity', 'task', 'roottask', 'activityrecord', '任务', '启动', '分屏', 'stage', '生命周期'],
    out: [
      'Display 0 (displayId=0)',
      '  RootTask{taskId=1 type=home}',
      '  RootTask{taskId=2 type=undefined}',
      '    Task{taskId=5}  windowingMode=split-screen-primary',
      '      ActivityRecord{... com.example.car/.MainActivity t5}',
      '    Task{taskId=6}  windowingMode=split-screen-secondary',
      '      ActivityRecord{... com.example.car/.SecondActivity t6}',
    ],
  },
  {
    re: /dumpsys\s+surfaceflinger\s+--display-id/i,
    cmd: 'adb shell dumpsys SurfaceFlinger --display-id',
    keys: ['display', '屏幕', '多屏', '端口', 'displayid'],
    out: [
      'Display 0',
      '  DisplayDeviceInfo: 1920x1080  port=0  # port 与 input-port-associations.xml 里的 display 值对应',
      'Display 2',
      '  DisplayDeviceInfo: 1280x720  port=2',
      '  # 屏幕端口对不上输入端口，摸后排屏就会打到中控上',
    ],
  },
  {
    re: /dumpsys\s+surfaceflinger\s+--list/i,
    cmd: 'adb shell dumpsys SurfaceFlinger --list',
    keys: ['layer', '图层', 'surfaceflinger', '合成', '上屏', 'surface'],
    out: [
      'Layers:',
      '  com.example.car/.MainActivity#0',
      '  com.example.car/.MainActivity#1 (BLAST)',
      '  Task=5#0',
      '  Task=6#0',
      '  Task=5#1',
      '  Surface(name=...)/...  # 窗口树里的节点，在这里一一对应成 Layer',
    ],
  },
  {
    re: /dumpsys\s+surfaceflinger/i,
    cmd: 'adb shell dumpsys SurfaceFlinger',
    keys: ['surfaceflinger', 'layer', '合成', 'buffer', '缓冲', 'vsync', '帧', 'hwc', 'latched'],
    out: [
      'Display 0 (active)  refreshRate=60.00  vsyncPeriod=16666666 ns',
      '  Layer com.example.car/.MainActivity#0',
      '    buffer=0x7f...  latchedFrame=12345  queuedFrames=0',
      '    visibleRegion=[0,0][1920,1080]  z=0  alpha=1.00',
      '  HWC: 2 layers composed by GPU, 3 by HWC',
      '  last latch time=...  # queuedFrames>0 或 latchedFrame 不动，就是没拿到新帧',
    ],
  },
  {
    re: /dumpsys\s+display/i,
    cmd: 'adb shell dumpsys display',
    keys: ['display', 'displaydevice', '屏幕', '多屏', '分辨率', 'density'],
    out: [
      'DisplayManagerService state:',
      '  Display 0: DisplayDeviceInfo{"内置屏幕"} 1920x1080 density=240',
      '  Display 2: DisplayDeviceInfo{"后排娱乐屏"} 1280x720 density=160',
      '  LogicalDisplay: displayId=0  layerStack=0  mirror=false',
      '  # 多屏课重点：每个 Display 各有一棵窗口树，别在 0 号屏里找后排窗口',
    ],
  },
  {
    re: /dumpsys\s+input/i,
    cmd: 'adb shell dumpsys input',
    keys: ['input', 'inputreader', 'inputdispatcher', '触摸', '焦点', 'dispatch', 'anr'],
    out: [
      'InputReader: device 2: /dev/input/event3  touchscreen',
      '  mViewport: displayId=0  orientation=0  logicalFrame=[0,0][1920,1080]',
      'InputDispatcher: mFocusedWindow=Window{... com.example.car/.MainActivity}',
      '  mFocusedDisplayId=0  mInputTargetWaitCause=NONE',
      '  # mInputTargetWaitCause 不为 NONE 时，就是派发被卡住的位置',
    ],
  },
  {
    re: /dumpsys\s+gfxinfo[^\n]*framestats/i,
    cmd: 'adb shell dumpsys gfxinfo <你的包名> framestats',
    keys: ['framestats', '帧', '掉帧', '卡顿', 'jank', '时间戳', '渲染'],
    out: [
      '---PROFILEDATA---',
      'Flags,IntendedVsync,Vsync,OldestInputEvent,NewestInputEvent,HandleInputStart,AnimationStart,PerformTraversalsStart,DrawStart,SyncStart,SyncQueued,IssueDrawCommandsStart,SwapBuffers,FrameCompleted,',
      '0,1234567890,1234567890,...,...,...,...,...,...,...,...,...,1234581200,1234584990,',
      '1,1234584556,1234584556,...,...,...,...,...,...,...,...,...,1234598866,1234603110,  # >16.6ms 就该看这一段',
      '---PROFILEDATA---',
    ],
  },
  {
    re: /dumpsys\s+meminfo/i,
    cmd: 'adb shell dumpsys meminfo <包名|pid>',
    keys: ['meminfo', 'pss', '内存', '泄漏', '占用', 'dalvik', 'native'],
    out: [
      '** MEMINFO in pid 12345 [com.example.car] **',
      '                   Pss  Private  Private  SwapPss      Heap     Heap     Heap',
      '                 Total    Dirty    Clean    Dirty      Size    Alloc     Free',
      '                ------   ------   ------   ------   ------   ------   ------',
      '  Native Heap    18240    18200        0        0    28672    21500     7172',
      '  Dalvik Heap     9210     9160        0        0    12288     8600     3688',
      '        TOTAL    41260    40500      120      40    40960    30100    10860',
      '  # PSS 是共享页按比例分摊后的值，各进程相加才等于总占用',
    ],
  },
  {
    re: /dumpsys\s+audio/i,
    cmd: 'adb shell dumpsys audio',
    keys: ['audio', 'focus', 'route', '焦点', '路由', '音区', 'device'],
    out: [
      'AudioService state:',
      '  Focus stack:',
      '    stack: 0  active: com.example.navi  focus: AUDIOFOCUS_GAIN_TRANSIENT',
      '    stack: 1  active: com.example.media  focus: AUDIOFOCUS_LOSS_TRANSIENT_DUCK',
      '  Devices: speaker / bus0_media_out / bus1_navi_out',
      '  # 先看焦点栈谁压谁，再看设备与路由；提示音延迟常是焦点或 ducking',
    ],
  },
  {
    re: /dumpsys\s+procstats/i,
    cmd: 'adb shell dumpsys procstats --hours 3',
    keys: ['procstats', '内存', '运行', '泄漏', 'pss', 'uss', 'rss'],
    out: [
      'AGGREGATED OVER LAST 3 HOURS:',
      ' * com.example.car / u0a123 / v12:',
      '  TOTAL: 100% (38MB-41MB-46MB/12MB-14MB-19MB/90MB-96MB-140MB over 178)',
      '    Top: 96% (38MB-41MB-46MB/...)',
      '  # 括号里是 min-avg-max 的 PSS/USS/RSS；max 一路涨就是泄漏信号',
    ],
  },
  {
    re: /dumpsys\s+gfxinfo/i,
    cmd: 'adb shell dumpsys gfxinfo <你的包名>',
    keys: ['gfxinfo', '帧', '掉帧', '卡顿', 'jank', 'percentile', '渲染'],
    out: [
      'Applications Graphics Acceleration Info:',
      '  Total frames rendered: 1240  Janky frames: 86 (6.94%)',
      '  90th percentile: 18ms  95th percentile: 24ms  99th percentile: 41ms',
      '  Missed Vsync: 42  High input latency: 7  Slow UI thread: 31',
      '  # 90 分位 >16.6ms 就说明常态已经掉帧，不只看平均值',
    ],
  },
  {
    re: /dumpsys\s+package/i,
    cmd: 'adb shell dumpsys package <包名>',
    keys: ['package', '权限', 'permission', '安装', '包名', '版本'],
    out: [
      'Package [com.example.car] (u0a123):',
      '  versionCode=12  versionName=1.2.0  targetSdk=33',
      '  requested permissions: android.permission.CAMERA, android.permission.RECORD_AUDIO',
      '  install permissions: android.permission.INTERNET granted=true',
      '  runtime permissions: android.permission.CAMERA granted=false',
    ],
  },
  {
    re: /dumpsys\s+window\s+tokens/i,
    cmd: 'adb shell dumpsys window tokens',
    keys: ['token', 'windowtoken', 'activityrecord', '窗口', '令牌'],
    out: [
      'WindowTokenList:',
      '  WindowToken{... android.os.BinderProxy@a1b2c3}  # 应用侧带来的 token',
      '    windows=[Window{... .MainActivity}]',
      '  ActivityRecord{... com.example.car/.MainActivity}  # ActivityRecord 本身也是一种 token',
    ],
  },
];

function sampleFor(cmd) {
  const c = String(cmd || '');
  return SAMPLES.find((s) => s.re.test(c));
}

function stepOf(l, sample) {
  // 阶段 6 是手写 wm 场景，阶段数与课程图解不同，必须按 wm 文本绑定
  const wm = wmPhases[l.id];
  if (wm) {
    let best = 0, bestScore = 0;
    wm.forEach((text, i) => {
      let score = 0;
      const low = String(text).toLowerCase();
      sample.keys.forEach((k) => { if (low.includes(k.toLowerCase())) score += 2; });
      if (score > bestScore) { bestScore = score; best = i; }
    });
    return Math.min(best, wm.length - 1);
  }
  const steps = (l.diagram && l.diagram.steps) || [];
  let best = 0, bestScore = 0;
  steps.forEach((s, i) => {
    const text = `${s.label || ''} ${s.detail || ''}`.toLowerCase();
    let score = 0;
    sample.keys.forEach((k) => { if (text.includes(k.toLowerCase())) score += 2; });
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

const probes = {};
let bound = 0, stepsBound = 0;
course.stages.forEach((st) => {
  if (![4, 5, 6, 7, 8, 9, 20, 21, 22, 24, 26, 27, 28, 29, 30].includes(st.no)) return;
  st.lessons.forEach((l) => {
    const body = (l.code && l.code.body) || '';
    const cmds = (body.match(/(?:adb shell )?(?:dumpsys|cmd|simpleperf|getprop)[^\n|]*/g) || []).map((x) => x.trim());
    if (!cmds.length) return;
    const cmd = cmds.find((c2) => sampleFor(c2));
    const sample = sampleFor(cmd);
    if (!sample) return;
    const idx = stepOf(l, sample);
    probes[l.id] = {
      c: sample.cmd,
      o: sample.out,
      n: NOTE,
      s: idx,
      raw: cmd.slice(0, 90),
    };
    bound++;
    if (idx > 0) stepsBound++;
  });
});

const out = '/* 自动生成，勿手改：node scripts/car-framework/gen-probe.cjs\n' +
  '   输出为 AOSP 典型格式样例，非真机实测；页面已标注。 */\n' +
  'window.PROBES = ' + JSON.stringify(probes) + ';\n';
fs.writeFileSync(path.join(DATA, 'lab/probes.js'), out, 'utf8');
console.log('绑定样例的课', bound, '其中绑到非首步的', stepsBound, '产物', Math.round(out.length / 1024) + 'KB');
