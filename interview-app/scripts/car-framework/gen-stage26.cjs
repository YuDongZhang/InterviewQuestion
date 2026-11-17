const fs = require('fs');
const path = require('path');
const fillDeep = require('./deep-fill.cjs');
const { fillPoints, fillScene } = require('./content-fill.cjs');

const stage = {
  no: 26,
  id: 's26',
  title: '性能与稳定性专项',
  subtitle: '指标基线 / 冷启动拆解 / 卡顿掉帧 / ANR 证据链 / Watchdog / tombstone / 内存与 OOM / simpleperf / 长稳老化 / 功耗与休眠唤醒 / Kernel Panic 与 ramdump / 性能工具矩阵 / gdb·addr2line·ftrace',
  source: '按当前在招 JD 补写：德赛西威「性能与稳定性方向」、滴滴「性能瓶颈」、光庭「基线指标」与嘉定「启动慢/卡顿/进程回收」的共同要求，结合 AOSP 13 的 Perfetto / simpleperf / tombstone / Watchdog 实现整理',
  why: '这是招聘里最常见的硬筛选项，也是课程原来最散的一块：ANR、掉帧、内存散落在十几课里，但没有一条从「定指标」到「定位到修复到回归」的完整链路。这个阶段把面试常问的六类问题——启动慢、卡顿、ANR、Watchdog、Native 崩溃、内存泄漏——各拆成一课。',
};

const lessons = [
  {
    id: 's26-01',
    title: '性能基线：启动、帧率、内存、IO、功耗五个指标怎么定',
    level: '进阶',
    minutes: 26,
    hook: '同样一句「车机有点卡」，在项目里必须变成可比较的数字：冷启动多少毫秒、掉帧率多少、待机电流多少毫安。没有基线，优化就没有终点，回归也发现不了退化。',
    scene: '项目进入量产前，测试提了一句「开机比样机慢」。你要在一天内回答：慢在哪一段、慢了多少、改动有没有把别的指标弄坏。这三问都依赖同一件事：先有基线。',
    analogy: '像体检报告：不能只说「最近有点累」，要有血压、血糖、心率的具体数值和参考区间。性能基线就是车机的体检表，每个指标都要有采集方法、参考区间和超标判定。',
    goal: '能定义五个核心指标并给出采集命令；能说明基线为什么要按车型、温度、电量分层；能把指标写成发布门禁，而不是停在「感觉快了」。',
    terms: [
      { k: '冷启动', v: '进程不存在时启动应用，包含 fork、Application 创建和 Activity 首帧。' },
      { k: '掉帧率', v: '一段时间内超过帧预算的帧占比，常用 framestats 的 FLAGS 统计。' },
      { k: 'PSS', v: '进程实际占用的物理内存分摊值，dumpsys meminfo 的主指标。' },
    ],
    points: [
      '五个指标各自对应一类用户感受：启动对应用户等待，掉帧对应用户滑动，PSS 对应多任务存活，IO 对应卡死，功耗对应停车掉电。',
      '基线必须分层：同一车型、同一温度区间、同一电量区间才能比较。冬天冷启动比夏天慢是电池与存储特性，不是代码退化。',
      '指标要能进门禁：每次版本构建自动跑一遍，超过基线阈值就拦住，不然优化成果会在几个版本内被吃回去。',
    ],
    steps: [
      ['把感受翻译成指标', '先确定用户抱怨对应哪个指标：等得久是启动，划得卡是掉帧，放后台被杀是内存，待机掉电是功耗。', 0, 1],
      ['定采集方法', '每个指标固定一条命令与采样条件：冷启动用 am start -W，掉帧用 framestats，内存用 meminfo，功耗用 batterystats。', 1, 2],
      ['分层建基线', '按车型、温度、电量分桶，每桶至少采 20 次取中位数，避免用单次最好成绩当基线。', 2, 3],
      ['写超标判定', '给每个指标定阈值与容差：启动超过基线 10% 报警，掉帧率超过 5% 阻断，PSS 超过阈值查泄漏。', 3, 4],
      ['接进构建流水线', '版本构建后自动跑基线脚本，结果入库；退化时把差异贴到提交里，让改动的人自己看。', 4, 0],
    ],
    actors: ['用户感受', '指标定义', '采集脚本', '基线库', '发布门禁'],
    code: {
      title: '五个指标的采集命令（AOSP 13 可直接跑）',
      body: `# 冷启动：看 WaitTime 与 ThisTime
adb shell am start -W -n com.example.app/.MainActivity

# 掉帧：逐帧 FLAGS 与 INTENDED/ACTUAL
adb shell dumpsys gfxinfo com.example.app framestats

# 内存：PSS / Java Heap / Native Heap
adb shell dumpsys meminfo com.example.app

# IO：块设备与进程 IO
adb shell cat /proc/diskstats
adb shell dumpsys diskstats

# 功耗：唤醒锁与耗电排行
adb shell dumpsys power | grep -i wake
adb shell dumpsys batterystats --charged com.example.app`,
      note: '面试时别只报工具名，要报「哪个指标、用什么命令、看哪个字段、阈值多少」。这三样齐了才叫基线。',
    },
    car: '车机基线比手机多两层约束：温度（-40 到 85 度）与电源状态（熄火后仍要低功耗待机）。同一段代码在台架上达标，装车后可能因为散热和供电策略不达标，所以基线必须按实车环境分层。',
    pitfalls: [
      '用一次最快启动成绩当基线，后面永远「没退化」。',
      '把不同车型、不同温度的数据混在一起比较。',
      '只盯启动，不管掉帧与待机功耗。',
    ],
    quiz: [
      { q: '冷启动耗时应该用哪条命令测？', o: ['am start -W', 'dumpsys meminfo', 'cat /proc/diskstats'], a: 0, w: 'am start -W 输出 WaitTime/ThisTime，对应冷启动等待。' },
      { q: '基线为什么要按温度分层？', o: ['温度影响存储与电池特性', '温度只影响屏幕亮度', '温度与性能无关'], a: 0, w: '低温下存储与电池输出都会变化，冷启动与功耗天然漂移，混桶比较会误判退化。' },
    ],
    deep: [
      { h: '五个指标各自回答什么问题', p: '启动回答「用户等多久」，掉帧回答「画面顺不顺」，PSS 回答「后台能活几个」，IO 回答「会不会突然卡死」，功耗回答「停一晚上会不会亏电」。它们不是五个技术指标，而是五类用户抱怨的量化版本。项目里最常见的错误是只做启动优化，因为启动数字最好看；但用户天天感受到的其实是掉帧和待机掉电。把五个指标一起建基线，才能避免「优化了 KPI、体验没变」。' },
      { h: '基线怎么变成门禁', p: '基线只有接进流水线才有意义。做法是：构建完成后自动安装到固定台架，按固定脚本跑一遍采集，把结果写进版本库；每个指标存最近 30 个版本的中位数与分位值。提交时对比当前版本与最近基线，超过容差就在评审里标红。容差不能拍脑袋：启动给 10%，掉帧给 5 个百分点，PSS 给 20MB，功耗给 5%。超过容差不一定阻断，但必须有人在评审里解释，否则三个月后没人记得哪次改动让它变慢。' },
      { h: '车机特有的两个坑', p: '第一是温度：座舱在暴晒后 SoC 降频，启动与掉帧都会变差，基线必须记录环境温度，否则夏天版本会被误判退化。第二是电源状态：熄火后系统进入浅睡，很多唤醒锁没释放的问题在台架上测不出来，要用 batterystats 在停车 8 小时后看唤醒次数。把这两项写进基线，才算真正按车规做性能。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java', 'frameworks/base/libs/androidfw/ResourceTypes.cpp'], keys: ['ActivityManagerService', 'SurfaceFlinger', 'Choreographer'], hint: '指标采集在设备侧，阈值与门禁在构建流水线侧，两者要分开维护。' },
    practice: {
      cmds: ['adb shell am start -W -n com.android.settings/.Settings', 'adb shell dumpsys gfxinfo com.android.settings framestats | head -30', 'adb shell dumpsys meminfo com.android.settings | head -20'],
      expect: ['WaitTime', 'FLAGS', 'PSS'],
      goal: '能给一个应用同时量出启动、掉帧、内存三个数，并说出每个数的采样条件。',
    },
    recap: ['五个指标对应五类用户感受，缺一个就会优化错方向。', '基线必须按车型、温度、电量分层，否则比较没有意义。', '指标要接进构建流水线，超阈值必须有人在评审里解释。'],
    task: '选一个你熟悉的应用，按五个指标各采一次数据，写成一页基线表：命令、字段、数值、采样条件、建议阈值。',
  },
  {
    id: 's26-02',
    title: '冷启动拆解：从点击到首帧，时间到底花在哪',
    level: '进阶',
    minutes: 26,
    hook: '「启动慢」是最模糊的抱怨。它可能是进程没起、Application 初始化太重、Activity 布局太深，也可能是首帧画完了但窗口还没可见。不拆段，就只能猜。',
    scene: '测试说冷启动 2.8 秒，竞品 1.6 秒。你要在评审里指出差距在哪一段，并给出可验证的改法，而不是一句「再优化一下」。',
    analogy: '像快递：下单、出库、运输、派送、签收，每一段都能单独计时。冷启动也要这么拆：点击到进程、进程到 Application、Application 到 onCreate、到 onResume、到首帧、到可见。',
    goal: '能把冷启动拆成六段并各给一条证据；能区分「Displayed 时间」与「用户看到首帧」；能判断该优化进程创建、应用初始化还是布局。',
    terms: [
      { k: 'Displayed', v: '系统在 logcat 打的启动完成时间，表示首帧已显示，但不等于窗口已完全可见。' },
      { k: 'bindApplication', v: 'AMS 通知新进程创建 Application 的 Binder 调用，是进程侧初始化起点。' },
      { k: '首帧', v: '应用第一次提交到 SurfaceFlinger 并被合成的画面。' },
    ],
    points: [
      '冷启动六段：点击→AMS 决策→进程 fork→bindApplication→Activity 生命周期→首帧合成。每段都有独立日志或 trace 证据。',
      'Displayed 只说明「有一帧显示」，热启动、温启动、冷启动的基线要分开统计，混在一起会看不出退化。',
      '优化顺序：先砍 Application 初始化，再砍布局层级，最后才考虑预加载；预加载在车机上会推高待机功耗。',
    ],
    steps: [
      ['点击与 AMS 决策', '点击后 AMS 查任务栈与进程状态，决定复用还是新建；这里慢通常是锁竞争或任务栈过深。', 0, 1],
      ['fork 新进程', 'zygote fork 出应用进程，继承预加载类；fork 本身很快，慢多半是 SELinux 或 cgroup 配置。', 1, 2],
      ['bindApplication', 'AMS 把 Application 绑到进程，ContentProvider 与 Application.onCreate 在这一段执行。', 2, 3],
      ['Activity 生命周期', 'onCreate/onStart/onResume 依次执行，布局 inflate 与首帧数据准备都在这里。', 3, 4],
      ['首帧绘制与合成', 'measure/layout/draw 后提交给 SurfaceFlinger，合成上屏才叫用户看见。', 4, 5],
      ['按段优化', '用 trace 对齐六段耗时，优先改占比最大的一段，改完复测同一条件。', 5, 0],
    ],
    actors: ['用户点击', 'AMS', 'zygote', 'Application', 'Activity', 'SurfaceFlinger'],
    code: {
      title: '冷启动的四个证据点',
      body: `# 1) 系统侧启动完成时间
adb shell logcat -d | grep -E "Displayed com.example.app"

# 2) 分段耗时（Perfetto 抓启动）
adb shell perfetto -o /data/misc/perfetto-traces/start -t 10s sched freq am wm gfx view binder_driver
adb pull /data/misc/perfetto-traces/start .

# 3) 应用侧自己打点
adb shell logcat -d | grep -E "bindApplication|ActivityThread"

# 4) 首帧是否真的可见
adb shell dumpsys SurfaceFlinger --latency | head`,
      note: '面试里问「怎么优化启动」，先答「先拆六段再改占比最大的一段」，比直接背「延迟初始化」强得多。',
    },
    car: '车机冷启动多一个约束：开机后桌面要先起，应用启动要和开机动画、仪表上电错开。常做的不是把应用做快，而是把「开机后第一批应用」延后到系统空闲，避免和桌面抢 CPU。',
    pitfalls: [
      '把 Displayed 当成用户可见时间，忽略合成与窗口动画。',
      '冷启动、温启动混在一起统计。',
      '一上来就加预加载，结果待机功耗超标。',
    ],
    quiz: [
      { q: 'Displayed 日志表示什么？', o: ['首帧已显示', '应用完全启动完成', '进程创建完成'], a: 0, w: 'Displayed 只代表首帧显示，窗口动画与完全可见可能还在后面。' },
      { q: '冷启动优化应先看哪一段？', o: ['trace 里占比最大的一段', '一定是布局', '一定是 Application'], a: 0, w: '不同应用瓶颈不同，先用 trace 对齐六段，再改占比最大的。' },
    ],
    deep: [
      { h: '六段拆解与各自的证据', p: '第一段点击到 AMS 决策，看 input 与 am 的 trace；第二段 fork，看 zygote 与进程创建事件；第三段 bindApplication，看 ActivityThread 日志与 ContentProvider 初始化；第四段 Activity 生命周期，看 onCreate/onResume 的自打点；第五段首帧绘制，看 Choreographer 与 RenderThread；第六段合成上屏，看 SurfaceFlinger。把六段耗时画成一张瀑布图，评审时一眼就能看出差距在进程侧还是应用侧。没有这张图，所有优化都是猜。' },
      { h: '为什么 Application 初始化最值得先动', p: '冷启动里最容易被忽视的是 Application.onCreate 与 ContentProvider。很多应用在这里初始化推送、埋点、图片库、数据库，几十个 SDK 串行执行，几百毫秒就没了。做法是：把非首屏必需的初始化改成懒加载或后台线程，把 ContentProvider 改成按需初始化，把多个 SDK 的初始化合并成一个任务队列。注意车机上后台线程也要受电源策略约束，不能为了启动快而在熄火后继续跑。' },
      { h: '温启动与热启动不能混', p: '冷启动是进程不存在，温启动是进程在但 Activity 被回收，热启动是 Activity 还在后台。三者耗时差一个量级，混在一起统计会让基线失去意义。采集时要先 force-stop 再测冷启动，温启动要先让系统回收 Activity 但不能杀进程，热启动直接回前台。报告里必须写清测的是哪一种，否则「优化了 300ms」可能只是换了测试条件。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java', 'frameworks/base/core/java/android/app/ActivityThread.java'], keys: ['ActivityManagerService', 'ActivityThread', 'ZygoteInit'], hint: '启动链在阶段 19 已讲过，这课只关注耗时分布。' },
    practice: {
      cmds: ['adb shell am force-stop com.android.settings', 'adb shell am start -W -n com.android.settings/.Settings', 'adb shell logcat -d | grep -E "Displayed com.android.settings"'],
      expect: ['WaitTime', 'Displayed'],
      goal: '能对同一个应用连续测三次冷启动，报出中位数并指出波动来自哪一段。',
    },
    recap: ['冷启动要拆六段，每段都要有 trace 或日志证据。', 'Displayed 不等于用户可见，合成与动画还在后面。', '先改占比最大的一段，不要凭经验直接上预加载。'],
    task: '对一个系统应用做一次冷启动拆解，画出六段瀑布图，标出每段耗时与证据来源，给出一个最值得先改的点。',
  },
  {
    id: 's26-03',
    title: '卡顿与掉帧：一帧 16.6ms 里到底发生了什么',
    level: '进阶',
    minutes: 28,
    hook: '用户说「滑动不跟手」，代码里却找不到一行耗时操作。因为卡顿不是某一个函数慢，而是一帧没赶上 VSync：主线程、RenderThread、SurfaceFlinger 任何一段超预算，画面就晚一拍。',
    scene: '列表滑动时偶发掉帧，Profiler 看不出热点。你需要判断是主线程 measure 太重、RenderThread 上传纹理太慢，还是 SF 合成被别的图层挤占。',
    analogy: '像地铁发车：每 16.6ms 一班，所有乘客（绘制、上传、合成）必须在这班车关门前上车。任何一个人迟到，整班车就等他，下一班车的人也被拖住。',
    goal: '能画出帧生命周期的五段；能用 framestats 的 FLAGS 判断 jank 类型；能区分主线程慢、RenderThread 慢与合成慢，并各给一条验证方法。',
    terms: [
      { k: '帧预算', v: '60Hz 下 16.6ms，120Hz 下 8.3ms，是绘制到上屏的总时间上限。' },
      { k: 'Jank', v: '一帧超过预算，表现为掉帧或重复帧。' },
      { k: 'FLAGS', v: 'framestats 中标记该帧是否 jank、是否丢帧的位字段。' },
    ],
    points: [
      '一帧五段：输入/动画 → measure/layout/draw → sync 上传 → SF 合成 → HWC 上屏。每段都有对应的 trace track。',
      '主线程慢看 Choreographer 与 doFrame，RenderThread 慢看 sync/upload，合成慢看 SF 的 composite 与 HWC 的 present。',
      '车机多屏时，合成预算被多个 DisplayContent 分摊；一块屏掉帧可能拖累另一块，必须按屏看 trace。',
    ],
    steps: [
      ['VSync 到来', 'Choreographer 收到 VSync，开始这一帧的输入、动画与遍历。', 0, 1],
      ['主线程绘制', 'measure/layout/draw 在主线程执行，任何一段超预算都会让这一帧迟到。', 1, 2],
      ['RenderThread 上传', '绘制命令同步到 RenderThread，纹理上传与 GPU 提交在这一段。', 2, 3],
      ['SurfaceFlinger 合成', '各图层按 z 序合成，GPU 或 HWC 参与，合成时间取决于图层数量与分辨率。', 3, 4],
      ['HWC 上屏', '合成结果交给显示控制器，在下一个 VSync 呈现；晚到就等下一班。', 4, 5],
      ['按段定位', '用 framestats 判断 jank 帧，再用 Perfetto 对齐该帧的五段，找最长的一段。', 5, 0],
    ],
    actors: ['VSync', '主线程', 'RenderThread', 'SurfaceFlinger', 'HWC', '用户'],
    code: {
      title: '判断一帧卡在哪：framestats + Perfetto',
      body: `# 1) 逐帧数据：看 FLAGS 与 INTENDED/ACTUAL
adb shell dumpsys gfxinfo com.example.app framestats

# 2) 抓 10 秒 trace，对齐 jank 帧
adb shell perfetto -o /data/misc/perfetto-traces/jank -t 10s sched freq gfx view wm binder_driver
adb pull /data/misc/perfetto-traces/jank .

# 3) 看 SF 合成与 HWC
adb shell dumpsys SurfaceFlinger --latency

# 4) 122Hz 屏幕记得把预算减半
adb shell dumpsys display | grep -i refreshRate`,
      note: 'framestats 给的是「哪一帧 jank」，Perfetto 给的是「这一帧卡在哪一段」。两者要一起用，单看一个都会误判。',
    },
    car: '车机常见掉帧源不是应用，而是多屏合成：中控、仪表、HUD 同时刷新时，SF 的合成线程与 GPU 带宽被抢。定位时要按 display 分组看 trace，不能只看应用进程。',
    pitfalls: [
      '只看平均帧率，不看 jank 帧分布。',
      '把主线程耗时当成唯一原因，忽略 RenderThread 上传。',
      '多屏场景只盯中控屏，忽略仪表屏抢占合成资源。',
    ],
    quiz: [
      { q: '120Hz 屏幕的单帧预算是多少？', o: ['16.6ms', '8.3ms', '33.3ms'], a: 1, w: '120Hz 周期 8.3ms，预算减半。' },
      { q: '判断某一帧是否 jank 看哪个字段？', o: ['FLAGS', 'PSS', 'WaitTime'], a: 0, w: 'framestats 的 FLAGS 标记 jank 与丢帧。' },
    ],
    deep: [
      { h: '帧生命周期的五段与证据', p: '第一段是 VSync 到 doFrame，trace 上看 Choreographer#doFrame；第二段是 measure/layout/draw，看 UI Thread 的 trace 段；第三段是 sync 与 upload，看 RenderThread；第四段是 SF 的 composite，看 SurfaceFlinger 的合成 track；第五段是 HWC present，看 present fence 与 VSync。任何一段超过预算，这一帧就会晚一班。实际排查时先把 jank 帧的时间戳对齐到 trace，再量五段各占多少，最后才讨论优化手段。' },
      { h: '三类 jank 的不同改法', p: '主线程 jank：常见是 inflate 太深、图片解码在主线程、数据库查询同步执行。改法是异步化、预解码、减少布局层级。RenderThread jank：常见是纹理过大、Shader 复杂、频繁创建 Bitmap。改法是降纹理尺寸、复用 Bitmap、把复杂效果移到 GPU 一次完成。合成 jank：常见是图层太多、分辨率太高、多屏同时刷新。改法是减少透明图层、按需降分辨率、错开多屏刷新相位。三类问题的证据与改法完全不同，先分类再动手。' },
      { h: '多屏场景的合成预算', p: '单屏时 SF 只需要为一个 DisplayContent 合成；多屏时合成线程要轮流服务多个 display，GPU 与带宽也被分摊。车机上常见现象是中控滑动时仪表也轻微掉帧，或者倒车影像进来时中控明显卡一下。排查方法是按 display 看 SF trace，确认是合成线程排队还是 HWC 带宽不足；前者改图层数量，后者改刷新率或分辨率。不要用单屏经验直接套多屏。' },
    ],
    source: { files: ['frameworks/base/core/java/android/view/Choreographer.java', 'frameworks/native/services/surfaceflinger/SurfaceFlinger.cpp'], keys: ['Choreographer', 'SurfaceFlinger', 'RenderThread'], hint: '帧生命周期在阶段 8 与 22 已讲过，这课关注 jank 判定。' },
    practice: {
      cmds: ['adb shell dumpsys gfxinfo com.android.settings framestats | grep -E "FLAGS|INTENDED" | head -20', 'adb shell dumpsys SurfaceFlinger --latency | head -10', 'adb shell dumpsys display | grep -i refreshRate'],
      expect: ['FLAGS', 'latency', 'refreshRate'],
      goal: '能找出最近一段时间里 jank 帧的占比，并说出当前屏幕的帧预算。',
    },
    recap: ['一帧五段，任何一段超预算都会掉帧。', 'framestats 找 jank 帧，Perfetto 定位卡在哪一段。', '多屏要按 display 看合成，不能只看应用进程。'],
    task: '抓一次列表滑动的 framestats 与 Perfetto，找出 3 个 jank 帧，逐帧标出五段耗时与最长的一段。',
  },
  {
    id: 's26-04',
    title: 'ANR 的三类根因与证据链',
    level: '进阶',
    minutes: 27,
    hook: 'ANR 弹窗只是结果，不是原因。真正的原因只有三类：主线程被占、Binder 对端慢、系统资源饱和。混淆这三类，就会把服务端的问题改到客户端。',
    scene: '应用偶发 ANR，日志只有一行「ANR in」。你需要从 traces、CPU 负载与 Binder 调用三条线交叉，判断是应用自己的锅还是系统或对端的锅。',
    analogy: '像急诊分诊：先分「自己堵住」「等别人」「全院满床」三类，再决定谁来处理。ANR 也一样，先分类再定责，不然改错科室。',
    goal: '能说出输入、广播、服务三类 ANR 的超时阈值；能按三条证据链判断根因；能解释为什么「Binder 超时」常常要改服务端。',
    terms: [
      { k: 'ANR', v: '应用无响应，由 AMS 在超时后判定并弹窗。' },
      { k: 'traces', v: '/data/anr/ 下的各进程栈快照，是判断主线程状态的核心证据。' },
      { k: 'CPU 饱和', v: '系统或进程 CPU 跑满，导致主线程拿不到时间片。' },
    ],
    points: [
      '三类超时：输入事件 5 秒、前台广播 10 秒、服务 20 秒（后台服务更长），阈值不同意味着排查入口不同。',
      '证据链三件套：anr traces 看主线程栈、logcat 看 ANR 原因分类、CPU/内存看是否系统饱和。三者缺一不能定责。',
      '主线程栈停在 Binder 调用，不代表 Binder 慢；要看服务端同一时刻在干什么，很多「客户端 ANR」实际是服务端锁竞争。',
    ],
    steps: [
      ['先看 ANR 类型', 'logcat 里 ANR in 后面会写 Input dispatching timed out / Broadcast of Intent / Executing service，先确定入口。', 0, 1],
      ['抓主线程栈', '从 /data/anr/ 取对应时间点的 traces，找主线程，看它是 Runnable、等锁还是等 Binder。', 1, 2],
      ['查对端', '如果主线程等在 Binder，去服务端进程看同一时刻的栈与锁，确认是不是服务端慢。', 2, 3],
      ['查系统负载', '看 CPU、内存、IO 是否饱和；车机上还要看是否处于休眠唤醒或多屏切换的集中调度。', 3, 4],
      ['定责与修复', '按「应用主线程 / 服务端 / 系统资源」定责，改对应一侧，并用同一场景复测。', 4, 0],
    ],
    actors: ['主线程', 'AMS', 'Binder 服务端', '系统资源', '修复'],
    code: {
      title: 'ANR 的三条证据线',
      body: `# 1) 原因分类
adb shell logcat -d | grep -E "ANR in|Reason:"

# 2) 主线程栈
adb shell ls -l /data/anr/
adb shell cat /data/anr/traces.txt | head -80

# 3) 最近一次 ANR 的摘要
adb shell dumpsys activity lastanr

# 4) 系统负载
adb shell top -n 1
adb shell dumpsys meminfo | head -20`,
      note: '回答「怎么排查 ANR」时，先报三类超时，再报三条证据线，最后说定责，顺序本身就是答案。',
    },
    car: '车机 ANR 有两个高发场景：倒车影像切入时主线程等待 Camera 首帧；熄火唤醒后大量应用同时恢复，CPU 被占满。两者都不是单应用优化能解决的，前者要异步等帧，后者要限制恢复并发。',
    pitfalls: [
      '只看应用 traces，不看服务端。',
      '把 Binder 调用当成 Binder 本身慢。',
      '忽略车机休眠唤醒造成的集中调度。',
    ],
    quiz: [
      { q: '输入事件分发超时通常是多少秒？', o: ['5 秒', '10 秒', '20 秒'], a: 0, w: '输入分发 5 秒，前台广播 10 秒，服务 20 秒。' },
      { q: '主线程栈停在 Binder 调用，首先应该查什么？', o: ['服务端同一时刻在做什么', '应用布局层级', '屏幕刷新率'], a: 0, w: 'Binder 只是等待通道，慢的通常是服务端。' },
    ],
    deep: [
      { h: '三类 ANR 的入口与阈值', p: '输入型 ANR 是 InputDispatcher 等窗口在 5 秒内没处理完输入；广播型是前台广播 10 秒、后台 60 秒没执行完；服务型是 Service 的 onCreate/onStartCommand 20 秒（前台）或更久没返回。三类入口不同，排查第一站也不同：输入型先看主线程是否在忙，广播型先看 onReceive 是否做了耗时操作，服务型先看服务是否等锁或等 IO。把入口判错，后面的 traces 会看错人。' },
      { h: '证据链怎么交叉', p: '第一看 traces 的主线程栈：Runnable 且 CPU 满，说明在算；等锁说明有竞争；等 Binder 说明在对端。第二看 logcat 的 Reason 与 CPU 使用：如果系统整体 CPU 饱和，主线程拿不到时间片，栈可能停在任意位置。第三看内存与 IO：低内存会触发 lmkd 查杀，IO 卡住会让主线程的读写变慢。三条线一致时才能定责；只凭一条线，很容易把系统问题当成应用问题。' },
      { h: '车机特有的两个高发场景', p: '倒车影像：R 挡信号进 VHAL，CarService 通知应用切到倒车界面，应用同步等 Camera 首帧，主线程被阻塞超过 5 秒就 ANR。改法是异步等帧，先显示占位图再替换。熄火唤醒：VMCU 唤醒 SoC 后，大量应用收到恢复广播并同时初始化，CPU 与 IO 瞬间饱和，AMS 判定多个应用 ANR。改法是限制恢复并发、把非关键初始化延后。这两个场景在手机上几乎遇不到，面试时能讲出来就是车机经验。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java', 'frameworks/base/services/core/java/com/android/server/am/AnrHelper.java'], keys: ['ActivityManagerService', 'ProcessRecord', 'Binder'], hint: 'ANR 判定在 AMS，栈采集在 ANR helper 与 debuggerd。' },
    practice: {
      cmds: ['adb shell dumpsys activity lastanr', 'adb shell ls -l /data/anr/ 2>&1 | head', 'adb shell logcat -d | grep -E "ANR in|Reason:" | tail -10'],
      expect: ['ANR', 'traces'],
      goal: '能拿到最近一次 ANR 的原因分类与主线程栈，并判断是应用、服务端还是系统资源。',
    },
    recap: ['三类 ANR 阈值不同，先判入口再查栈。', '主线程等 Binder 时，真正的慢点通常在服务端。', '车机倒车与唤醒是 ANR 高发场景，要单独做并发限制。'],
    task: '找一个已知 ANR 案例，按「入口分类 → traces → 对端 → 系统负载」四步写一份定责报告，明确指出该改哪一侧。',
  },
  {
    id: 's26-05',
    title: 'Watchdog：system_server 卡死时谁来救场',
    level: '进阶',
    minutes: 26,
    hook: 'ANR 是应用无响应，Watchdog 是系统服务无响应。system_server 一旦卡死，整个车机就黑屏、触控失效；Watchdog 的职责不是修好它，而是在无法恢复时重启框架，让车还能用。',
    scene: '整车厂反馈偶发「仪表正常、中控黑屏，十秒后恢复」。日志里有 Watchdog 字样，但没人说得清它到底监控了什么、为什么重启。',
    analogy: '像飞机上的备用电源：正常时不工作，主系统失能时自动接管。Watchdog 不参与日常调度，只在关键线程长时间不响应时强制重启。',
    goal: '能说清 Watchdog 监控哪些线程、多久判定一次；能解释它为什么选择重启而不是等待；能从 traces 判断是死锁、IO 卡死还是 Binder 阻塞。',
    terms: [
      { k: 'Watchdog', v: 'system_server 内的监控线程，周期性检查关键线程是否卡住。' },
      { k: 'monitor', v: '被 Watchdog 监控的线程或锁，超时未响应会被记为 blocked。' },
      { k: 'half watchdog', v: '只重启 system_server 而不重启整机的降级处理。' },
    ],
    points: [
      'Watchdog 默认 30 秒检查一次，关键线程（AMS、WMS、PMS 的主线程）超过阈值未响应就判定卡死。',
      '它救不了死锁，只能重启；重启前会把各线程栈与锁信息写进 traces，这是事后定位的唯一证据。',
      'Watchdog 与 ANR 的边界：ANR 管应用，Watchdog 管系统服务；两者都卡时，先看谁先触发。',
    ],
    steps: [
      ['周期检查', 'Watchdog 每 30 秒向被监控线程投递检查，若上一轮还没完成就累计 blocked。', 0, 1],
      ['判定卡死', '连续多轮无响应后判定 system_server 卡死，开始收集各线程栈与锁信息。', 1, 2],
      ['写 traces', '把 Java 与 native 栈、锁持有关系、CPU 负载写入 /data/anr/ 与 dropbox。', 2, 3],
      ['选择恢复级别', '能只重启框架就只重启框架，无法恢复才重启整机；车机上还要考虑仪表不能跟着黑。', 3, 4],
      ['事后定位', '从 traces 找持锁线程与阻塞点，判断是死锁、IO 还是 Binder 对端。', 4, 0],
    ],
    actors: ['Watchdog', 'system_server', '被监控线程', 'logd', '恢复策略'],
    code: {
      title: 'Watchdog 的现场证据',
      body: `# 1) 日志里的判定
adb shell logcat -d | grep -iE "Watchdog|Blocked in"

# 2) 卡死时的栈
adb shell ls -l /data/anr/ | tail
adb shell cat /data/anr/traces.txt | grep -A20 "Watchdog"

# 3) 系统服务是否还活着
adb shell service list | head
adb shell dumpsys activity processes | head

# 4) 最近一次框架重启
adb shell logcat -d -b events | grep -i "boot_progress" | tail`,
      note: '被问「Watchdog 和 ANR 的区别」，一句「ANR 管应用、Watchdog 管 system_server，后者会重启框架」就能定住。',
    },
    car: '车机上 system_server 重启不能让仪表跟着黑。常见做法是把仪表放到独立 Display 与独立进程，Watchdog 只重启中控框架；如果整车只有一个 Android，就必须先把仪表迁到 QNX 或独立 VM。',
    pitfalls: [
      '把 Watchdog 当成万能恢复机制，不查根因。',
      '重启后不看 traces，同样死锁下次还会来。',
      '多屏共用一个 system_server，重启时仪表一起黑。',
    ],
    quiz: [
      { q: 'Watchdog 主要监控谁？', o: ['system_server 关键线程', '所有应用主线程', 'SurfaceFlinger 合成线程'], a: 0, w: 'Watchdog 在 system_server 内，监控系统服务关键线程。' },
      { q: 'Watchdog 判定卡死后首先做什么？', o: ['收集线程栈与锁信息', '直接杀应用', '关闭屏幕'], a: 0, w: '先落 traces，再决定恢复级别。' },
    ],
    deep: [
      { h: 'Watchdog 监控什么、怎么判', p: 'Watchdog 是 system_server 里的一个线程，周期性检查 AMS、WMS、PMS 等关键服务的主线程是否在推进。实现上是给每个 monitor 投递一个检查动作，若上一轮检查还没返回，就认为该线程被 blocked；连续多轮 blocked 后判定系统卡死。它还会检查 native 侧的 SurfaceFlinger 与 zygote 是否响应。判定阈值与检查间隔可以通过属性调整，但量产一般保持默认，因为放宽阈值只会让黑屏时间更长。' },
      { h: '为什么它选择重启', p: 'system_server 卡死通常意味着死锁、IO 永久阻塞或 Binder 对端消失，这些状态无法从外部安全恢复：强行解锁可能破坏数据结构，继续等待则整车交互一直失效。Watchdog 的策略是「先记录、再重启」，把现场留在 traces 与 dropbox，重启后系统至少能恢复基本功能。车机上还要做恢复分级：只重启框架、重启 Android、重启整机，三级各有代价，不能一律整机重启。' },
      { h: '从 traces 找真凶', p: '看 traces 时先找「held by」与「waiting to lock」，把锁的持有链画出来；如果形成环，就是死锁。若主线程停在 IO 或 Binder，去看对应 fd 与对端进程；若多个线程同时 Runnable 且 CPU 饱和，可能是长时间计算或调度饥饿。车机上还要看是否发生在休眠唤醒、多屏切换、OTA 安装这些集中调度时刻。找到真凶后，改法通常是缩小锁范围、把 IO 移出主线程、给 Binder 调用加超时，而不是简单调大 Watchdog 阈值。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/Watchdog.java', 'frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java'], keys: ['Watchdog', 'ActivityManagerService', 'SystemServer'], hint: 'Watchdog 源码在 services/core/java/com/android/server/Watchdog.java。' },
    practice: {
      cmds: ['adb shell logcat -d | grep -iE "Watchdog|Blocked in" | tail -20', 'adb shell ls -l /data/anr/ 2>&1 | tail', 'adb shell dumpsys activity processes | head -15'],
      expect: ['Watchdog', 'traces'],
      goal: '能从日志判断是否触发过 Watchdog，并找到对应时间点的 traces。',
    },
    recap: ['Watchdog 监控 system_server 关键线程，超时后重启框架。', '它的价值在 traces，不在重启本身。', '车机要做恢复分级，不能让仪表跟着中控一起黑。'],
    task: '查阅一次真实的 Watchdog 日志与 traces，画出锁等待链，判断是死锁、IO 还是 Binder，并给出恢复分级建议。',
  },
  {
    id: 's26-06',
    title: 'Native 崩溃与 tombstone：signal、backtrace 与符号化',
    level: '进阶',
    minutes: 27,
    hook: 'Java 崩溃有堆栈，Native 崩溃只有一串地址和 signal。看不懂 tombstone，就只能把 native 崩溃当成玄学，改一次好一次、下次又挂。',
    scene: '应用偶发闪退，logcat 只有 SIGSEGV，tombstone 里全是 so 偏移。你要判断是空指针、野指针、栈溢出还是 so 版本不匹配。',
    analogy: '像车祸现场：signal 说明撞了什么，backtrace 说明车从哪来，寄存器与内存映射说明当时车速与路况。三样齐了才能还原事故。',
    goal: '能读懂 tombstone 的四个关键区（signal、backtrace、registers、memory map）；能用 addr2line/ndk-stack 还原行号；能区分空指针、野指针与栈溢出。',
    terms: [
      { k: 'SIGSEGV', v: '段错误信号，访问了非法地址，最常见于空指针与野指针。' },
      { k: 'tombstone', v: 'debuggerd 在 native 崩溃时生成的现场文件，含栈、寄存器与映射。' },
      { k: '符号化', v: '把 so 内的偏移地址还原成函数名与行号的过程。' },
    ],
    points: [
      'tombstone 先看 signal 与 fault addr：fault addr 为 0 多是空指针，接近 0 是小偏移，随机大地址多是野指针。',
      'backtrace 从下往上读才是调用顺序；只看最上面一行容易把崩溃点当成根因。',
      '符号化必须用带符号表的 so，版本不匹配会还原到错误行号，比不还原更危险。',
    ],
    steps: [
      ['读 signal 与 fault addr', '确认是 SIGSEGV、SIGABRT 还是 SIGILL，再看 fault addr 判断空指针/野指针/非法指令。', 0, 1],
      ['读 backtrace', '从下往上还原调用链，找第一个属于自己代码的帧，再看它调用了谁。', 1, 2],
      ['查寄存器与映射', '看 pc/lr 与 memory map，确认崩溃地址落在哪个 so 或堆栈区间。', 2, 3],
      ['符号化', '用 ndk-stack 或 addr2line 配合未剥离的 so，把偏移还原成函数与行号。', 3, 4],
      ['归因与修复', '区分空指针、越界、栈溢出、so 不匹配，改对应代码并加防崩溃兜底。', 4, 0],
    ],
    actors: ['应用进程', 'debuggerd', 'tombstone', '符号表', '修复'],
    code: {
      title: '抓 tombstone 并还原行号',
      body: `# 1) 列出崩溃现场
adb shell ls -l /data/tombstones/
adb shell cat /data/tombstones/tombstone_00 | head -60

# 2) 拉回本地
adb pull /data/tombstones/tombstone_00 .

# 3) 用 ndk-stack 还原
ndk-stack -sym out/target/product/*/symbols -dump tombstone_00

# 4) 单地址还原
addr2line -Cfipe libfoo.so 0x1234`,
      note: '面试里能说出「fault addr 为 0 先查空指针、backtrace 从下往上读」，已经超过大多数只背工具名的人。',
    },
    car: '车机 native 崩溃常来自 HAL 与 so 版本不匹配：应用带的是旧 so，系统里是新 HAL，ABI 一变就 SIGILL 或 SIGSEGV。排查时先对齐 so 的 build id，再谈代码问题。',
    pitfalls: [
      '只看 backtrace 最上面一帧。',
      '用 stripped so 符号化，行号全错。',
      '把 so 版本不匹配当成代码 bug。',
    ],
    quiz: [
      { q: 'fault addr 为 0 通常说明什么？', o: ['空指针', '栈溢出', 'so 不匹配'], a: 0, w: '访问地址 0 是最典型的空指针。' },
      { q: 'backtrace 应该怎么读？', o: ['从下往上读调用链', '只看最上面一行', '只看寄存器'], a: 0, w: '最上面是崩溃点，从下往上才是调用链。' },
    ],
    deep: [
      { h: 'tombstone 的四个关键区', p: 'signal 区告诉你崩溃类型与 fault addr；backtrace 区给出各线程调用栈；registers 区给出崩溃瞬间的 pc/lr/sp 与通用寄存器；memory map 区给出地址落在哪个 so、堆还是栈。四块要合起来看：fault addr 落在哪个映射，pc 是否在同一 so，sp 是否接近栈边界。只看 backtrace 很容易把「调用链最上面」当成根因，实际上根因可能是上一层传了空指针。' },
      { h: '符号化为什么容易错', p: '符号化依赖 so 的符号表与 build id。常见错误是用当前编译的 so 去还原旧版本的 tombstone，地址偏移对不上，行号会指到完全无关的函数。正确做法是保留每个版本的未剥离 so 与符号表，按 build id 匹配；发布包可以剥离，但符号表要归档。NDK 项目用 ndk-stack 一次还原整份 tombstone，比逐条 addr2line 快得多。车机上还要注意 32/64 位与 ABI，混用 so 会直接 SIGILL。' },
      { h: '三类 native 崩溃的区分', p: '空指针：fault addr 接近 0，backtrace 里能看到解引用前的判空缺失。野指针：fault addr 是随机大地址，常见于对象释放后继续使用或并发写坏。栈溢出：sp 接近栈边界，backtrace 很深或递归明显。还有一类是 so 不匹配：signal 是 SIGILL 或 SIGSEGV，pc 落在某个 so 的未知段，符号化对不上。前三类改代码，第四类改构建与版本管理，方向完全不同。' },
    ],
    source: { files: ['system/core/debuggerd/', 'bionic/linker/'], keys: ['Debuggerd', 'Tombstone', 'Binder'], hint: 'tombstone 由 debuggerd 生成，符号化工具在 NDK 与 AOSP 的 development/tools 下。' },
    practice: {
      cmds: ['adb shell ls -l /data/tombstones/ 2>&1 | head', 'adb shell cat /data/tombstones/tombstone_00 2>&1 | head -40', 'adb shell logcat -d | grep -E "SIGSEGV|SIGABRT|SIGILL" | tail -10'],
      expect: ['tombstone', 'SIGSEGV'],
      goal: '能读懂一份 tombstone 的 signal、backtrace 与 memory map，并指出最可能的崩溃类型。',
    },
    recap: ['tombstone 要看 signal、backtrace、寄存器、映射四块。', 'backtrace 从下往上读，最上面只是崩溃点。', '符号化必须版本匹配，so 不匹配要单独归因。'],
    task: '拿一份 tombstone，标出 fault addr 落在哪个映射、调用链第一个自有函数、最可能的崩溃类型，并给出修复方向。',
  },
  {
    id: 's26-07',
    title: '内存泄漏与 OOM：从 PSS 到引用链',
    level: '进阶',
    minutes: 27,
    hook: '内存问题最容易被误判：PSS 高不一定是泄漏，也可能是缓存；OOM 不一定是应用吃太多，也可能是系统查杀策略。先把「增长」和「泄漏」分开。',
    scene: '应用在后台放一晚，第二天启动变慢，dumpsys meminfo 显示 PSS 涨了 80MB。你要判断是泄漏、缓存膨胀，还是被系统查杀后重建导致统计错觉。',
    analogy: '像仓库：PSS 是当前占用，泄漏是货只进不出，OOM 是仓库满了被管理员清场。先看进出流水，再看谁把货堆着不放。',
    goal: '能区分 PSS、Java Heap、Native Heap 三类增长；能用 hprof/MAT 找到引用链；能说出 lmkd 在什么阈值下会杀进程。',
    terms: [
      { k: 'PSS', v: '进程物理内存分摊值，跨进程共享页按比例计入。' },
      { k: 'hprof', v: 'Java 堆快照，可用 MAT 分析对象引用链。' },
      { k: 'lmkd', v: '低内存查杀守护进程，按 oom_score_adj 选择牺牲者。' },
    ],
    points: [
      '先看增长曲线再看绝对值：稳定在高位是缓存，持续上升才可能是泄漏。',
      'Java 泄漏找引用链，Native 泄漏找 malloc 记录；两者工具与改法不同。',
      'OOM 要看 lmkd 日志与 oom_score_adj，不能只看应用自己的 PSS。',
    ],
    steps: [
      ['建立增长曲线', '固定场景反复进出，记录每次的 PSS/Java/Native，判断是否单调上升。', 0, 1],
      ['抓堆快照', '怀疑 Java 泄漏就 dump hprof，用 MAT 找支配树与 GC Roots 路径。', 1, 2],
      ['查 Native', '怀疑 native 泄漏就看 malloc 统计或 heapprofd，按调用栈聚合。', 2, 3],
      ['对照 lmkd', '看 lmkd 日志与进程 oom_score_adj，确认是否被系统查杀而非应用崩溃。', 3, 4],
      ['修复与回归', '断开引用、复用对象、限制缓存，按同一场景复测增长曲线。', 4, 0],
    ],
    actors: ['应用进程', 'AMS', 'lmkd', 'meminfo', '修复'],
    code: {
      title: '内存取证的四个入口',
      body: `# 1) 进程内存构成
adb shell dumpsys meminfo com.example.app

# 2) Java 堆快照
adb shell am dumpheap com.example.app /data/local/tmp/app.hprof
adb pull /data/local/tmp/app.hprof .

# 3) 系统内存与查杀
adb shell dumpsys meminfo | head -25
adb shell dumpsys activity lru | head -20
adb shell logcat -d -b events | grep -i lmk

# 4) native 分配（需 heapprofd）
adb shell heapprofd --help 2>&1 | head`,
      note: '面试里先说「先分增长与泄漏，再分 Java 与 Native」，比直接背 MAT 步骤更显得有方法。',
    },
    car: '车机内存策略比手机更保守：仪表与倒车影像相关进程的 oom_score_adj 必须更低，不能被 lmkd 优先杀。应用做缓存时要给系统留余量，否则停车久置后首次唤醒会大面积重建。',
    pitfalls: [
      '把缓存当泄漏，反复清理导致体验变差。',
      '只看 Java Heap，忽略 Native 与 Graphics。',
      '应用被杀后归因于自身 OOM，不看 lmkd 记录。',
    ],
    quiz: [
      { q: '判断泄漏最可靠的依据是什么？', o: ['同一场景下持续增长', '单次 PSS 高', 'Java Heap 大'], a: 0, w: '泄漏看增长趋势，不看单点绝对值。' },
      { q: 'lmkd 选择查杀对象依据什么？', o: ['oom_score_adj', '应用包名', '屏幕方向'], a: 0, w: 'lmkd 按 oom_score_adj 从高到低选择牺牲者。' },
    ],
    deep: [
      { h: 'PSS 的构成与误判', p: 'dumpsys meminfo 会把内存拆成 Java Heap、Native Heap、Code、Stack、Graphics、Private 与 Shared。PSS 是共享页按比例分摊后的总和。常见误判是看到 PSS 高就认定泄漏，但实际上图片缓存、WebView、地图 SDK 都会把 PSS 推高，只要稳定就不算泄漏。正确做法是固定场景反复进出，记录每次的构成；如果 Java 稳定而 Native 持续涨，问题在 native；如果 Graphics 持续涨，多半是 Bitmap 或 Surface 没释放。' },
      { h: 'Java 泄漏怎么找引用链', p: '先 am dumpheap 拿 hprof，再用 MAT 打开，看 Dominator Tree 找异常大的对象，再看 Path to GC Roots 找谁持有它。常见泄漏源：静态集合、单例持 Context、未注销的监听器、Handler 延迟消息、线程池里的任务。车机上还要注意 CarPropertyManager 的订阅没注销、DisplayListener 没移除，这些都会把 Activity 或 Service 拖住。找到引用链后，改法是断开引用或在生命周期结束时注销，而不是加大堆内存。' },
      { h: 'OOM 与 lmkd 的关系', p: 'Android 的 OOM 很少是 malloc 失败，多数是系统内存紧张时 lmkd 按 oom_score_adj 杀进程。应用看到的是「被杀」，日志里是 am_kill 或 lmkd kill。要判断是不是自己的锅，先看被杀时的 PSS 与系统剩余内存：如果系统整体只剩几十 MB，说明是全局压力；如果只有自己涨到几百 MB，才是自身问题。车机上还要看是否在停车久置后集中唤醒，多个应用同时恢复会把内存打满，这时要做的是限制并发恢复，而不是单应用减内存。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java', 'system/memory/lmkd/'], keys: ['lmkd', 'ProcessRecord', 'OomAdjuster'], hint: 'lmkd 在 system/memory/lmkd，策略在阶段 21 已讲过。' },
    practice: {
      cmds: ['adb shell dumpsys meminfo com.android.settings | head -25', 'adb shell dumpsys activity lru | head -20', 'adb shell logcat -d -b events | grep -i lmk | tail -10'],
      expect: ['PSS', 'lru', 'lmk'],
      goal: '能读出应用的 PSS 构成，并判断系统当前是否有内存压力。',
    },
    recap: ['先分增长与泄漏，再分 Java 与 Native。', 'Java 泄漏找引用链，Native 泄漏找分配栈。', 'OOM 要看 lmkd 与系统余量，不能只看自己。'],
    task: '对一个应用做 10 次进出场景，记录 PSS 构成曲线，判断是缓存还是泄漏，并给出下一步取证动作。',
  },
  {
    id: 's26-08',
    title: 'simpleperf：把 CPU 热点采成火焰图',
    level: '进阶',
    minutes: 27,
    hook: 'Perfetto 告诉你「哪一段时间在跑」，simpleperf 告诉你「这段时间在跑哪个函数」。两者互补，缺一个就只能看到现象，看不到热点。',
    scene: '一个 native 模块 CPU 占用高，但 trace 里只看到线程 Runnable，不知道具体函数。你要用 simpleperf 采样，找到占比最高的调用栈。',
    analogy: '像给程序做抽样调查：每隔一小段时间问一次「你现在在干什么」，采样几千次后，干得最多的函数自然排在最前面。',
    goal: '能用 simpleperf 对进程或全系统采样；能读懂 report 的热点函数与调用栈；能区分 on-CPU 与 off-CPU 采样。',
    terms: [
      { k: '采样', v: '周期性记录当前调用栈，用统计近似热点分布。' },
      { k: 'on-CPU', v: '只统计正在占用 CPU 的时间，适合找计算热点。' },
      { k: 'off-CPU', v: '统计阻塞等待的时间，适合找锁与 IO 瓶颈。' },
    ],
    points: [
      '采样频率决定精度与开销：默认 1000Hz 已经够用，车机上别开太高以免影响实时线程。',
      'report 先看函数占比，再看调用栈；只看最热函数容易改错层级。',
      'on-CPU 找计算，off-CPU 找等待；两类问题改法完全不同。',
    ],
    steps: [
      ['确定采样目标', '是单进程还是全系统，是找计算热点还是找阻塞；目标不同参数不同。', 0, 1],
      ['采集', '用 simpleperf record 指定进程/频率/时长，产物是 perf.data。', 1, 2],
      ['生成报告', 'simpleperf report 输出函数与调用栈占比，必要时加 -g 看调用关系。', 2, 3],
      ['对照 trace', '把热点时间段对齐 Perfetto，确认热点是否落在关键路径上。', 3, 4],
      ['优化与复测', '按占比最高的调用栈改，改完同条件复采，比较热点是否转移。', 4, 0],
    ],
    actors: ['simpleperf', '目标进程', '内核', '符号表', '优化'],
    code: {
      title: 'simpleperf 采集与报告',
      body: `# 1) 对进程采样 10 秒
adb shell simpleperf record -p $(pidof com.example.app) -f 1000 -g --duration 10 -o /data/local/tmp/perf.data

# 2) 拉回并出报告
adb pull /data/local/tmp/perf.data .
simpleperf report -i perf.data --sort dso,symbol

# 3) 看调用栈
simpleperf report -i perf.data -g

# 4) off-CPU（需要内核支持）
adb shell simpleperf record -p $(pidof com.example.app) --off-cpu -g --duration 10 -o /data/local/tmp/off.data`,
      note: '回答「CPU 高怎么查」，先说 trace 看线程，再说 simpleperf 看函数，最后说 on/off-CPU 区分，层次就出来了。',
    },
    car: '车机上采样要注意实时线程：过度采样会干扰音频、倒车影像等关键路径。做法是限定进程与时长，避开关键场景，采完立刻停。',
    pitfalls: [
      '一上来全系统高频采样，把实时线程拖慢。',
      '只看最热函数，不看调用栈。',
      '把 off-CPU 等待当成计算热点。',
    ],
    quiz: [
      { q: '找计算热点应该用哪种采样？', o: ['on-CPU', 'off-CPU', '两者都不用'], a: 0, w: 'on-CPU 统计占用 CPU 的栈，适合计算热点。' },
      { q: 'simpleperf report -g 用来做什么？', o: ['看调用栈关系', '看内存', '看电量'], a: 0, w: '-g 输出调用图，帮助定位热点来自哪条路径。' },
    ],
    deep: [
      { h: '采样为什么能代表整体', p: 'simpleperf 周期性中断 CPU，记录当前 pc 与调用栈。采样次数足够多时，某个函数出现的比例近似它占用 CPU 的比例。这不是精确计时，但开销小、能看真实运行路径。采样频率越高越接近真实，但开销也越大；1000Hz 在多数场景够用。采到的栈需要符号表还原，否则只能看到 so 偏移。车机上还要避开实时线程，宁可缩短采样时长，也不要全域高频。' },
      { h: 'on-CPU 与 off-CPU 的区别', p: 'on-CPU 只统计线程真正在 CPU 上执行的时间，适合找「算得太多」；off-CPU 统计线程阻塞等待的时间，适合找「等得太久」，比如等锁、等 IO、等 Binder 回包。两者看到的热点完全不同：计算热点在 on-CPU 里占比高，阻塞热点在 off-CPU 里占比高，而 on-CPU 可能很空闲。排查时先看 CPU 使用率：跑满用 on-CPU，跑不满但延迟高就用 off-CPU。' },
      { h: '从热点到改法', p: 'report 里先看函数占比，再看调用栈确认它从哪条路径进来。常见热点类型：序列化/反序列化、图片解码、加密、日志拼接、频繁小内存分配。改法分别是换更轻的协议、下采样或异步解码、把加密移到 native 并复用上下文、降日志级别、用对象池。改完必须同条件复采，看热点占比是否下降、是否转移到下一个函数；如果热点转移，说明优化有效但还有下一层。' },
    ],
    source: { files: ['system/extras/simpleperf/', 'frameworks/native/'], keys: ['simpleperf', 'SurfaceFlinger', 'Binder'], hint: 'simpleperf 在 system/extras/simpleperf，设备上通常在 /system/bin。' },
    practice: {
      cmds: ['adb shell simpleperf --help 2>&1 | head -20', 'adb shell simpleperf record -p $(pidof surfaceflinger) -f 500 --duration 5 -o /data/local/tmp/sf.data 2>&1 | tail -5', 'adb shell ls -l /data/local/tmp/sf.data 2>&1'],
      expect: ['simpleperf', 'perf.data'],
      goal: '能对指定进程完成一次采样并生成报告，指出占比最高的函数。',
    },
    recap: ['Perfetto 看时间，simpleperf 看函数。', 'on-CPU 找计算，off-CPU 找等待。', '优化后要复采，确认热点下降或转移。'],
    task: '对一个 CPU 占用高的进程做 5 秒采样，输出前三个热点函数及调用栈，给出一个可执行的优化点。',
  },
  {
    id: 's26-09',
    title: '长稳、老化与故障注入：把偶发问题逼出来',
    level: '进阶',
    minutes: 26,
    hook: '量产问题最怕「偶发」：跑十分钟没事，跑三天才死机。长稳测试的价值不是证明没问题，而是用时间和压力把低概率问题变成高概率。',
    scene: '项目要交样件，领导问「怎么证明它稳」。你需要给出长稳方案：跑多久、跑什么、看哪些指标、出现异常怎么留证据。',
    analogy: '像新车路试：不是开一圈看看，而是高温、高寒、烂路、满载各跑几万公里。长稳测试就是车机的路试，用场景组合把边界逼出来。',
    goal: '能设计长稳用例组合（循环、并发、低内存、掉电、温度）；能说清要采集哪些指标；能在异常时自动留 bugreport 与 traces。',
    terms: [
      { k: '长稳', v: '长时间连续运行，观察内存、句柄、线程是否单调增长。' },
      { k: '老化', v: '高温/低温/反复重启等环境应力下的稳定性测试。' },
      { k: '故障注入', v: '人为制造掉电、断网、低内存等异常，验证恢复能力。' },
    ],
    points: [
      '长稳看趋势不看单点：PSS、fd、线程数、句柄是否随时间单调上升。',
      '故障注入要覆盖掉电、断网、低内存、存储满四类，每类都要验证恢复后的可用性。',
      '异常时必须自动留证：bugreport、traces、logcat、dumpsys 四件套，否则第二天无法复现。',
    ],
    steps: [
      ['定场景组合', '循环启动/切换/多屏/音视频并发，叠加低内存与掉电，形成可重复的脚本。', 0, 1],
      ['跑长稳', '至少 72 小时，固定采样间隔记录 PSS、fd、线程、CPU、温度。', 1, 2],
      ['监控异常', '脚本监控 ANR、Watchdog、native crash、重启，出现即抓 bugreport。', 2, 3],
      ['故障注入', '在关键路径上注入掉电、断网、存储满，验证恢复与数据一致性。', 3, 4],
      ['归因与回归', '按时间线对齐指标与异常，修完再跑一轮同场景确认不复现。', 4, 0],
    ],
    actors: ['测试脚本', '被测应用', 'system_server', '监控采集', '回归'],
    code: {
      title: '长稳与故障注入的基本命令',
      body: `# 1) 循环压力（示例：反复启动与切换）
for i in $(seq 1 200); do
  adb shell am start -W -n com.example.app/.MainActivity
  adb shell input keyevent KEYCODE_HOME
  sleep 2
done

# 2) 定时采样
adb shell dumpsys meminfo com.example.app | grep -E "TOTAL|Native|Java"
adb shell ls /proc/$(pidof com.example.app)/fd | wc -l

# 3) 异常留证
adb bugreport /data/local/tmp/bugreport.zip

# 4) 低内存与存储满
adb shell dd if=/dev/zero of=/data/local/tmp/fill bs=1M count=2048`,
      note: '被问「怎么保证稳定性」，答「长稳看趋势、故障注入看恢复、异常自动留证」，比列工具更有说服力。',
    },
    car: '车机长稳必须包含电源场景：反复熄火唤醒、低压掉电、停车久置后冷启动。很多内存与句柄泄漏只在休眠唤醒循环里暴露，纯前台跑三天也发现不了。',
    pitfalls: [
      '只跑前台循环，不测休眠唤醒与掉电。',
      '异常发生后没有自动留证，第二天无法复现。',
      '只看有没有崩溃，不看 fd/线程缓慢增长。',
    ],
    quiz: [
      { q: '长稳最该关注哪类信号？', o: ['指标随时间单调增长', '单次启动耗时', '屏幕亮度'], a: 0, w: '泄漏类问题表现为单调增长。' },
      { q: '故障注入至少应覆盖哪四类？', o: ['掉电、断网、低内存、存储满', '只有掉电', '只有断网'], a: 0, w: '四类异常对应不同的恢复路径。' },
    ],
    deep: [
      { h: '长稳用例怎么组合', p: '长稳不是随机 monkey，而是有组合的循环：前台切换、多屏并发、音视频同时播放、导航与倒车影像切换、休眠唤醒、OTA 安装。每个循环里插入低内存与存储压力，观察系统是否还能恢复。脚本要可重复、可计时、可自动判定成功失败，否则跑三天得到的只是一堆日志。建议按「核心链路 70%、边界场景 20%、故障注入 10%」分配时间。' },
      { h: '指标怎么看出泄漏', p: '固定间隔记录 PSS、Java Heap、Native Heap、fd 数、线程数、Binder 对象数。判断标准不是绝对值，而是趋势：同一场景重复 100 次后，fd 或线程数是否回到起点；PSS 是否每次循环都抬高一点。若 fd 持续涨，查 open 未 close；线程持续涨，查线程池或 HandlerThread 泄漏；Binder 对象涨，查死亡通知与订阅未注销。趋势图比任何单次快照都可靠。' },
      { h: '故障注入验证的是恢复', p: '掉电测试要看文件系统是否损坏、数据库是否能回滚、升级是否可续传；断网测试要看重连与缓存；低内存要看关键进程是否被杀、恢复后状态是否一致；存储满要看写入失败是否优雅降级。每类故障都要有明确的恢复判定，比如「重启后 30 秒内回到桌面且无 ANR」。没有判定的故障注入只是折腾设备，不能作为交付证据。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java', 'system/core/debuggerd/'], keys: ['ActivityManagerService', 'Watchdog', 'lmkd'], hint: '长稳脚本通常在 CI/台架侧，不在 AOSP 仓库内。' },
    practice: {
      cmds: ['adb shell dumpsys meminfo com.android.settings | grep -E "TOTAL|Native|Java"', 'adb shell ls /proc/$(pidof com.android.settings)/fd 2>/dev/null | wc -l', 'adb bugreport /data/local/tmp/bugreport.zip 2>&1 | tail -3'],
      expect: ['TOTAL', 'bugreport'],
      goal: '能写出一个 10 次循环的长稳脚本，并在异常时自动抓取 bugreport。',
    },
    recap: ['长稳用时间与组合把偶发问题变成可复现。', '指标看趋势，fd/线程/内存单调增长就是泄漏。', '故障注入必须有恢复判定，否则不算验证。'],
    task: '设计一份 72 小时长稳方案：场景组合、采样指标、异常留证、恢复判定，四项都写清楚。',
  },
  {
    id: 's26-10',
    title: '功耗与休眠唤醒：待机一晚上掉多少电才算正常',
    level: '进阶',
    minutes: 27,
    hook: '车机最怕停车亏电：用户出差一周回来，车打不着火。功耗优化的目标不是跑分，而是把待机电流压到整车允许的预算内。',
    scene: '整车厂给出待机电流预算 3mA，你的车机实测 12mA。你要在两周内找出是谁在阻止休眠、谁在反复唤醒。',
    analogy: '像家里的待机电器：电视、路由器、充电器各自待机功耗不大，加起来就是电费。车机上每个 wake lock、每个定时任务都是一台待机电器。',
    goal: '能说清 Android 休眠链路（PowerManagerService → VHAL → VMCU）；能用 batterystats 找 wake lock 与唤醒源；能判断是应用、系统服务还是 HAL 阻止休眠。',
    terms: [
      { k: 'wake lock', v: '应用申请的保持唤醒锁，持有期间系统不能进入休眠。' },
      { k: 'suspend', v: '挂起到 RAM，CPU 断电、内存保电，由 /sys/power/state 触发。' },
      { k: '唤醒源', v: '能把系统从休眠中唤醒的中断，车机上主要是 VMCU。' },
    ],
    points: [
      '休眠链路四段：应用释放 wake lock → PMS 判定可睡 → CPMS 通知 VHAL → VMCU 断电。任何一段没走完都睡不下去。',
      'batterystats 先看 wake lock 排行，再看唤醒次数与时长；唤醒次数比总时长更能说明问题。',
      '车机允许的唤醒源很少：VMCU 中断、RTC、特定网络事件；其他外设必须休眠前关闭。',
    ],
    steps: [
      ['确认是否真的睡了', '看 /sys/power/state 与 suspend 计数，确认系统进入 mem 还是根本没睡。', 0, 1],
      ['找 wake lock', '用 batterystats 与 dumpsys power 找持有时间最长的锁与所属进程。', 1, 2],
      ['找唤醒源', '看中断唤醒统计与 rtc 唤醒，区分应用定时任务与硬件中断。', 2, 3],
      ['改代码或改策略', '应用释放锁、降定时频率；系统侧限制后台唤醒；HAL 侧关外设。', 3, 4],
      ['复测待机电流', '同一温度、同一电量、同一网络条件下测 8 小时待机，比较电流曲线。', 4, 0],
    ],
    actors: ['应用', 'PowerManagerService', 'CarPowerManagementService', 'VHAL', 'VMCU'],
    code: {
      title: '休眠与功耗的四个证据',
      body: `# 1) 是否进入 suspend
adb shell cat /sys/power/state
adb shell dumpsys power | grep -iE "mWakefulness|suspend"

# 2) wake lock 排行
adb shell dumpsys power | grep -i "wake lock"
adb shell dumpsys batterystats --charged com.example.app

# 3) 唤醒源与次数
adb shell cat /proc/interrupts | head
adb shell dumpsys alarm | head

# 4) 电源状态机
adb shell dumpsys car_service | grep -iE "power|sleep" | head`,
      note: '面试里答「待机功耗怎么查」，先报休眠四段，再报 wake lock 与唤醒源两个入口，最后说复测条件。',
    },
    car: '车机休眠由 VMCU 主导，Android 只是配合：应用把 wake lock 放掉，CPMS 报告可睡，VHAL 通知 VMCU，VMCU 才真正断电。任何一段有应用赖着不睡，整车都会反馈亏电。',
    pitfalls: [
      '只看应用耗电排行，不看系统 wake lock。',
      '把「屏幕灭了」当成已休眠。',
      '忽略外设未关导致的唤醒与漏电。',
    ],
    quiz: [
      { q: 'Android 挂起到 RAM 通过哪个文件触发？', o: ['/sys/power/state', '/proc/meminfo', '/dev/binder'], a: 0, w: '向 /sys/power/state 写 mem 触发 S3。' },
      { q: '车机上主要的合法唤醒源是什么？', o: ['VMCU 中断', '任意应用定时器', '蓝牙耳机'], a: 0, w: '休眠期间只有 VMCU 中断等少数源被允许。' },
    ],
    deep: [
      { h: '休眠链路的四段', p: '第一段是应用释放 wake lock，PMS 才能认为系统可以睡；第二段是 PMS 汇总所有锁与使命，判定进入 doze/suspend；第三段是 CPMS 通过 VHAL 向 VMCU 报告可睡，VHAL 发 AP_POWER_STATE_REPORT；第四段是 VMCU 断电并把 SoC 置于 suspend。任何一段有进程持有锁、有服务拒绝休眠、有 HAL 没关外设，链路就断在那一环。排查要逐段确认，而不是只看最后电流。' },
      { h: 'wake lock 与 alarm 的区别', p: 'wake lock 是「我现在不能睡」，持有期间系统保持唤醒；alarm 是「到点叫醒我」，到点后短暂持有 wake lock 执行任务。功耗问题里，长持有 wake lock 是持续漏电，频繁 alarm 是反复唤醒。batterystats 能分别看两类：wake lock 看总时长与次数，alarm 看触发频率与唤醒时长。车机上还要限制后台 alarm，尤其是应用自己设置的轮询，往往一晚上唤醒几百次。' },
      { h: '待机电流怎么复测', p: '测待机电流必须固定条件：同一温度、同一电量区间、同一网络信号、同一外设连接状态。做法是熄火后等 5 分钟进入休眠，记录 8 小时电流曲线，取平均与峰值。对比优化前后要用同一台车、同一位置，否则信号强弱会主导电流。车机上常见假优化是「把网络关了」——电流下来了，但远程唤醒与 OTA 也没了，必须同时验证功能可用性。' },
    ],
    source: { files: ['frameworks/base/services/core/java/com/android/server/power/PowerManagerService.java', 'packages/services/Car/service/src/com/android/car/power/CarPowerManagementService.java'], keys: ['PowerManagerService', 'CarPowerManagementService', 'VehicleHal'], hint: '电源状态机在阶段 19 已讲过，这课只关注功耗取证。' },
    practice: {
      cmds: ['adb shell dumpsys power | grep -iE "mWakefulness|wake lock" | head -20', 'adb shell cat /sys/power/state', 'adb shell dumpsys batterystats --charged com.android.settings | head -20'],
      expect: ['Wakefulness', 'mem'],
      goal: '能判断设备当前是否可休眠，并找出持有 wake lock 最多的进程。',
    },
    recap: ['休眠四段，任何一段有锁或外设没关都睡不下去。', 'wake lock 看持续时间，alarm 看唤醒频率。', '待机电流复测必须固定温度、电量、网络条件。'],
    task: '写一份待机功耗排查单：四段链路各一条检查命令、一个常见阻断点、一个修复动作。',
  },
  {
    id: 's26-11',
    title: 'Kernel Panic 与 ramdump：死机现场怎么保',
    level: '高阶',
    minutes: 30,
    hook: '车机黑屏重启，logcat 什么都没有，最后一行停在内核。不会取 panic 现场，就只能把「偶发死机」交给供应商猜。',
    scene: '整车路试偶发黑屏重启，复现率不到百分之一。重启后 logcat 只剩开机日志，last_kmsg 里只有半行 Oops。你要判断是内核 panic、watchdog bite，还是内存踩踏。',
    analogy: '像飞机黑匣子：panic 是坠机瞬间，ramdump 是黑匣子，vmlinux 与符号表是解码钥匙。三样缺一样，现场就只剩猜测。',
    goal: '能区分 Kernel Panic、Watchdog、ANR 三类死机；能取 pstore/last_kmsg 与 ramdump；能用 vmlinux 还原调用栈并定位模块。',
    terms: [
      { k: 'Kernel Panic', v: '内核遇到不可恢复错误后主动停机，通常伴随整机重启。' },
      { k: 'ramdump', v: '崩溃瞬间把内核内存写到预留分区，供离线解析。' },
      { k: 'pstore/ramoops', v: '把内核日志落到保留内存，重启后仍可读取的取证机制。' },
    ],
    points: [
      'Kernel Panic 在内核态，整机重启；ANR 在应用态，系统还活着；Watchdog 是超时检测后主动触发 panic 或重启，三者入口不同。',
      '取证先取 pstore/console-ramoops，再取 ramdump；只有 logcat 的死机记录基本没有价值。',
      '解析 ramdump 必须用与设备完全匹配的 vmlinux 与符号表，版本错一位，调用栈就会指到错误函数。',
      '常见签名要分开看：Oops→panic、hung task、hard lockup、watchdog bite、内存踩踏，分别对应驱动、锁、调度、看门狗与越界。',
      '量产不能把 ramdump 采集口长期暴露给用户，但必须保留 pstore 分区与可回传的崩溃摘要。',
    ],
    steps: [
      ['判定死机类型', '先看重启原因与 bootreason，区分 panic、watchdog、thermal 与硬复位。', 0, 1],
      ['取持久日志', '读 pstore/console-ramoops 与 last_kmsg，拿到 panic 前的内核调用栈。', 1, 2],
      ['取 ramdump', '确认 ramdump 分区与采集方式，把内存镜像完整导出。', 2, 3],
      ['符号化解析', '用匹配版本的 vmlinux、符号表与 crash 工具还原调用栈。', 3, 4],
      ['定位与复现', '按调用栈落到驱动/子系统，补日志与压力条件做复现。', 4, 0],
    ],
    actors: ['内核', 'Watchdog', 'pstore', 'ramdump 分区', '解析主机'],
    code: {
      title: '取 panic 现场的三条命令',
      body: `# 1) 重启原因与持久日志
adb shell getprop ro.boot.bootreason
adb shell ls -l /sys/fs/pstore
adb shell cat /sys/fs/pstore/console-ramoops-0 | tail -80

# 2) 当前内核日志（未重启时）
adb shell dmesg | tail -100

# 3) ramdump 分区与采集方式（平台相关）
adb shell getprop | grep -i dump
# 解析主机上：
# crash vmlinux ramdump.bin
# crash> bt

# 4) 看是否由 watchdog 触发
adb shell dmesg | grep -iE "watchdog|hung task|hard lockup"`,
      note: '回答死机问题先报「pstore + ramdump + 符号表」三件套，再报四类签名，最后才说复现。',
    },
    car: '座舱死机会连带仪表黑屏、倒车影像丢失，属于整车级问题。量产车要把 pstore 放在独立保留内存，崩溃摘要随 TBOX 回传；同时限制 ramdump 采集权限，避免被用于提取用户数据。',
    pitfalls: [
      '把内核 panic 当应用 ANR，只抓 logcat。',
      'ramdump 与 vmlinux 版本不匹配，硬解调用栈。',
      '只保留重启后的日志，不配置 pstore，现场永久丢失。',
    ],
    quiz: [
      { q: 'Kernel Panic 与 ANR 的关键区别是什么？', o: ['panic 在内核态并重启，ANR 在应用态', '两者一样', 'ANR 更严重'], a: 0, w: 'panic 让整机停机，ANR 只是应用无响应。' },
      { q: '解析 ramdump 必须匹配什么？', o: ['vmlinux 与符号表版本', '屏幕分辨率', '应用包名'], a: 0, w: '符号版本不匹配，调用栈会错位。' },
    ],
    deep: [
      { h: 'panic 的触发路径', p: '内核遇到 Oops 后，如果配置了 panic_on_oops，就会进入 panic；hung task 检测到进程长时间不可中断睡眠，会打印调用栈并可能触发 panic；soft lockup 与 hard lockup 由 watchdog 线程/NMI 检测 CPU 长时间不调度；硬件看门狗超时则直接复位。不同路径留下的签名不同：Oops 有函数与偏移，hung task 有 D 状态进程栈，lockup 有 CPU 编号与关中断时长。先认签名，再谈模块。' },
      { h: 'pstore 与 ramdump 的分工', p: 'pstore/ramoops 把 panic 前的 dmesg 写进保留内存，重启后由内核挂载到 /sys/fs/pstore，优点是轻量、默认可用；缺点是只保留日志，不含完整内存。ramdump 把整个或指定范围的内存写到分区，能还原变量、链表、栈，但需要平台支持与足够空间，解析也更重。正确顺序是先读 pstore 判断方向，再决定是否取 ramdump 深挖。' },
      { h: '符号化与定位', p: 'ramdump 本身是二进制内存镜像，必须用同一构建的 vmlinux、System.map 与模块符号解析。crash 工具加载后，先 bt 看当前 CPU 栈，再 log 看 panic 前日志，再 ps 看 D 状态进程，最后用 dis 与 struct 查变量。若调用栈落在第三方驱动，把模块名、偏移与复现条件一起给供应商；没有符号的裸地址，供应商也无法定位。' },
    ],
    source: { files: ['kernel/common/kernel/panic.c', 'system/core/debuggerd/', 'frameworks/base/services/core/java/com/android/server/Watchdog.java'], keys: ['panic', 'Watchdog', 'Debuggerd'], hint: 'panic 与 ramdump 在 kernel/vendor 侧，AOSP 侧看 Watchdog 与 debuggerd 的衔接。' },
    practice: {
      cmds: ['adb shell getprop ro.boot.bootreason', 'adb shell ls -l /sys/fs/pstore', 'adb shell cat /sys/fs/pstore/console-ramoops-0 2>&1 | tail -20'],
      expect: ['pstore', 'ramoops'],
      goal: '能读出重启原因与 pstore 中的 panic 尾部日志。',
    },
    recap: ['panic 在内核，ANR 在应用，Watchdog 是超时检测。', '取证三件套：pstore、ramdump、匹配的符号表。', '先认签名，再定位模块，最后谈复现。'],
    task: '写一份死机取证单：四类签名各一条判据、pstore 路径、ramdump 采集方式、符号匹配要求。',
  },
  {
    id: 's26-12',
    title: '性能工具矩阵：Systrace、Traceview、Profiler、MAT、bugreport',
    level: '高阶',
    minutes: 32,
    hook: '性能问题不是工具越多越好，而是选错工具等于白抓：用 Traceview 抓系统调度，用 MAT 查 native 泄漏，最后只能得到一堆对不上的证据。',
    scene: '车机冷启动 18 秒、桌面滑动掉帧、长时间运行内存缓涨，三个问题同时报上来。你要在一天内给出方向：是启动 IO、渲染线程，还是 Java 堆泄漏。',
    analogy: '像医院检查：bugreport 是体检报告，Perfetto/Systrace 是动态心电图，Profiler 是局部 CT，MAT 是内存活检。先体检定位科室，再做专项。',
    goal: '能说清五类工具各自看什么、边界在哪；能按 bugreport→Perfetto→Profiler→MAT 的顺序缩小问题；能给出每类问题对应的采集命令。',
    terms: [
      { k: 'Perfetto / Systrace', v: '系统级 trace：调度、频率、Binder、图形、输入统一到一条时间轴；Systrace 已并入 Perfetto。' },
      { k: 'Traceview', v: 'DDMS 时代的方法级 trace，记录每个方法进出，开销大，已被 Studio CPU Profiler 取代。' },
      { k: 'MAT', v: 'Memory Analyzer，离线分析 Java hprof：支配树、GC Root、retained size，定位对象泄漏。' },
    ],
    points: [
      'bugreport 是全局底稿：一次打包 dumpsys、logcat、trace、内存与系统状态，先用它锁定问题时间窗和进程。',
      'Systrace 已停止单独维护，atrace category 仍可用，但抓取与分析走 Perfetto；系统调度、Binder、gfx 都在这条时间轴上。',
      'Traceview 是旧方法 trace，插桩开销大、release 包难用；现在用 CPU Profiler 的 sample 或 system trace，按采样看热点。',
      'MAT 只分析 Java 堆 hprof，看支配树与 GC Root；native 内存要用 heapprofd、malloc debug 或 meminfo 的 native 段。',
      '正确顺序是 bugreport 定窗口 → Perfetto 看系统 → Profiler 看线程/方法 → MAT 看对象；每一步只回答一个问题。',
    ],
    steps: [
      ['收全局证据', '抓 bugreport，按时间窗锁定出问题的进程、线程与系统事件。', 0, 1],
      ['抓系统 trace', '用 Perfetto 抓 sched、freq、binder、gfx、view，先看谁在等谁。', 1, 2],
      ['下钻 CPU', '用 CPU Profiler 或 simpleperf 看线程热点与调用栈，确认是计算还是锁。', 2, 3],
      ['下钻内存', 'meminfo 看 PSS 结构，再取 hprof 用 MAT 找支配对象与 GC Root。', 3, 4],
      ['对齐证据', '把 trace、日志、内存快照放到同一时间轴，给出可复现结论。', 4, 0],
    ],
    actors: ['bugreport', 'Perfetto', 'CPU Profiler', 'MAT', 'system_server'],
    code: {
      title: '五类工具的采集命令',
      body: `# 1) 全局底稿：bugreport
adb bugreport ./bugreport.zip

# 2) 系统 trace：Perfetto（Systrace 的替代）
adb shell perfetto -o /data/misc/perfetto-traces/trace -t 10s \\
  sched freq idle am wm gfx view binder_driver

# 3) atrace 仍可列 category，但抓取建议走 Perfetto
adb shell atrace --list_categories

# 4) CPU：Studio Profiler 图形化；命令行可用 simpleperf
adb shell simpleperf record -p <pid> -f 1000 -g --duration 10

# 5) 内存：先 meminfo，再 hprof，最后 MAT
adb shell dumpsys meminfo com.example.car
adb shell am dumpheap com.example.car /data/local/tmp/car.hprof
hprof-conv car.hprof car-converted.hprof

# 6) 旧方法 trace（仅存量问题参考，不推荐新问题使用）
adb shell am profile start com.example.car /data/local/tmp/trace.trace
adb shell am profile stop com.example.car`,
      note: '面试先讲「每个工具回答什么问题」，再讲顺序；只背工具名会被追问边界。',
    },
    car: '座舱冷启动要同时看内核 IO、system_server 与 Launcher；多屏掉帧要看 SurfaceFlinger 与 HWC；第三方应用内存缓涨要用 MAT 抓 Java 堆，native 泄漏则换 heapprofd。量产 bugreport 含用户数据，回传前要脱敏并限制访问。',
    pitfalls: [
      '用 Traceview 抓系统调度，方法插桩把时序全打乱。',
      '用 MAT 查 native 泄漏，hprof 里根本没有那部分内存。',
      '只看平均帧率，不看 90/95/99 分位与 FrameTimeline。',
      'bugreport 抓完不看时间窗，直接在海量日志里翻。',
    ],
    quiz: [
      { q: 'Systrace 现在应该用什么替代？', o: ['Perfetto', 'MAT', 'Traceview'], a: 0, w: 'Systrace 已并入 Perfetto，atrace category 仍可用。' },
      { q: 'MAT 主要分析哪类内存？', o: ['Java 堆 hprof', 'native malloc', '内核 slab'], a: 0, w: 'MAT 看 Java 对象与 GC Root，native 要用 heapprofd。' },
    ],
    deep: [
      { h: '工具演进与边界', p: 'Systrace 早期是 atrace + 浏览器前端，2019 年后并入 Perfetto，category 仍由 atrace 提供，但采集与 UI 走 Perfetto。Traceview 是 DDMS 的方法级 trace，靠插桩记录每个方法进出，开销可达数倍，release 包还受 profileable 限制；Android Studio 3.0 后用 CPU Profiler 的 sample/system trace 替代。MAT 仍是 Java 堆离线分析的主力，但只覆盖 hprof，不覆盖 native、图形与内核内存。' },
      { h: 'Perfetto 怎么读', p: '一条 trace 里先看进程/线程调度：谁在 runnable 等 CPU、谁被迁移、频率是否掉。再看 Binder：同步调用把客户端线程阻塞在 transaction，服务端排队会在 binder 轨道上拉长。再看 gfx/view：FrameTimeline 给每帧的 expected/actual present 时间，直接判 jank。最后看锁与 IO：futex、monitor contention、block IO 会把线程挂住。不要一上来搜函数名，先顺着时间轴找最长的那段等待。' },
      { h: '内存三件套', p: 'meminfo 给 PSS 结构：Java heap、native heap、code、stack、graphics、system。PSS 涨但 Java heap 平稳，优先查 native 或图形。hprof 给 Java 对象图，MAT 的 dominator tree 找 retained size 最大的对象，再看 GC Root 路径判断是静态集合、线程、还是缓存。native 用 heapprofd 按调用栈聚合 malloc，或 malloc debug 抓单次分配。三者不能互相替代：hprof 看不到 Bitmap 的 native pixel，meminfo 也看不到是谁持有对象。' },
    ],
    source: { files: ['frameworks/base/core/java/android/os/Trace.java', 'frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java', 'system/core/debuggerd/'], keys: ['Perfetto', 'ActivityManagerService', 'Heapprofd'], hint: '工具本身多在 host 侧，AOSP 侧看 Trace、AMS 的 dump 与 traced/heapprofd 数据源。' },
    practice: {
      cmds: ['adb bugreport ./bugreport.zip 2>&1 | tail -5', 'adb shell dumpsys meminfo com.example.car 2>&1 | head -20', 'adb shell atrace --list_categories 2>&1 | head -10'],
      expect: ['bugreport', 'MEMINFO', 'gfx'],
      goal: '能抓到 bugreport、读出 meminfo 的 PSS 结构，并列出可用的 atrace category。',
    },
    recap: ['bugreport 定窗口，Perfetto 看系统，Profiler 看 CPU，MAT 看 Java 堆。', 'Systrace 已并入 Perfetto，Traceview 已被 CPU Profiler 取代。', 'MAT 查不了 native，native 用 heapprofd 或 malloc debug。'],
    task: '给「冷启动慢、滑动掉帧、内存缓涨」三个问题各配一套工具组合，写清采集命令、看什么指标、如何交叉验证。',
  },
  {
    id: 's26-13',
    title: 'gdb、addr2line、ftrace：native 崩溃与卡顿的实战排查链',
    level: '高阶',
    minutes: 34,
    hook: 'tombstone 里只有一串 PC 地址，不会 addr2line 就只能把「native 崩溃」丢给供应商；ftrace 能看内核谁在跑，不会配 filter 就抓成一团噪音。三个工具要接力，不是各抓各的。',
    scene: '车机偶发 native 崩溃，tombstone 里 backtrace 全是 `#00 pc 0000000000abcd`；同一版本还有冷启动卡顿，Perfetto 只看到一段空白。你要在不重启、不破坏现场的前提下，把崩溃点、调用栈和内核等待对象定位出来。',
    analogy: '像破案：tombstone 是现场笔录，addr2line 是地址翻译，gdb 是现场勘查，ftrace 是监控录像。先固定现场，再翻译地址，再还原变量，最后看案发前后的时间线。',
    goal: '能从 tombstone 取 PC、maps 与 build id；能用 addr2line 还原文件行号；能用 gdb 看寄存器、栈与变量；能用 ftrace 抓内核调度/IO/IRQ 并和崩溃时间对齐。',
    terms: [
      { k: 'tombstone', v: 'native 崩溃现场文件：signal、abort message、backtrace、寄存器与 memory map。' },
      { k: 'addr2line', v: '把运行时 PC 地址映射成源文件与行号，必须用带符号且版本匹配的 ELF。' },
      { k: 'ftrace', v: '内核 tracefs 提供的函数/调度/中断跟踪，用来还原卡顿前后的内核行为。' },
    ],
    points: [
      '先固定现场：tombstone、/proc/<pid>/maps、build id 与设备版本一起收，缺一项后面所有地址都可能翻错。',
      'addr2line 要用未 strip 的 .so 或 vmlinux，`-f -C -i` 同时出函数名、demangle 和内联；stripped 库只能得到 `??`。',
      'gdb 看 core 或 attach 进程：`bt` 看栈、`info registers` 看寄存器、`x/i $pc` 看崩溃指令、`frame` 与 `info locals` 看变量；attach 会改变时序，能离线看 core 就不要在线 attach。',
      'ftrace 先选 tracer 再设 filter：function_graph 看调用耗时，sched_switch 看谁让出 CPU，irq/softirq 看中断抖动，block 看 IO 等待；不设 filter 的全量 function trace 开销足以把问题掩盖。',
      '三者按同一时间轴合并：addr2line 定崩溃指令，gdb 还原当时变量与调用栈，ftrace 看崩溃前后内核是否在等锁、等 IO 或被中断打断。',
    ],
    steps: [
      ['固定现场', '收 tombstone、maps、build id 与版本号，确认符号文件与设备完全匹配。', 0, 1],
      ['地址翻译', '用 addr2line 把 backtrace 的 PC 还原成文件、行号与内联调用。', 1, 2],
      ['gdb 勘查', '加载 core 或 attach，查看寄存器、栈帧、局部变量与崩溃指令。', 2, 3],
      ['ftrace 时间线', '按问题选 tracer 与 filter，抓崩溃/卡顿前后的调度、IRQ 与 IO。', 3, 4],
      ['合并定根因', '把 tombstone 时间、logcat、ftrace 与 gdb 栈对齐，给出可复现的根因。', 4, 0],
    ],
    actors: ['tombstone', 'addr2line', 'gdb', 'ftrace', 'system_server'],
    code: {
      title: '从 tombstone 到 ftrace 的六步命令',
      body: `# 1) 固定现场：tombstone、maps、build id
adb shell ls -l /data/tombstones
adb shell cat /data/tombstones/tombstone_00 | head -80
adb shell cat /proc/<pid>/maps > maps.txt

# 2) 地址翻译：必须用带符号、版本匹配的 .so
llvm-addr2line -f -C -i -e libfoo.so 0xabcd
# 传统工具链：
arm-linux-androideabi-addr2line -f -C -i -e libfoo.so 0xabcd

# 3) gdb 看 core（优先离线，避免 attach 改变时序）
gdb -c core.<pid>
(gdb) bt
(gdb) info registers
(gdb) x/8i $pc
(gdb) frame 1
(gdb) info locals

# 4) ftrace：先看可用 tracer，再设 filter
adb shell 'cat /sys/kernel/tracing/available_tracers'
adb shell 'echo function_graph > /sys/kernel/tracing/current_tracer'
adb shell 'echo do_sys_open* > /sys/kernel/tracing/set_ftrace_filter'
adb shell 'echo 1 > /sys/kernel/tracing/tracing_on'
adb shell 'cat /sys/kernel/tracing/trace_pipe'
# 老内核路径可能是 /sys/kernel/debug/tracing

# 5) 卡顿场景换调度/中断 tracer
adb shell 'echo sched_switch > /sys/kernel/tracing/current_tracer'
adb shell 'echo 1 > /sys/kernel/tracing/events/irq/enable'
adb shell 'echo 1 > /sys/kernel/tracing/events/block/enable'

# 6) 对齐时间：tombstone 的 time、logcat 的 timestamp、ftrace 的 TASK-PID 时间戳`,
      note: '面试按「现场→翻译→变量→时间线」讲，不要一上来就说「用 gdb 调」；没有符号和 maps，gdb 也只能看到裸地址。',
    },
    car: '座舱 native 崩溃多落在 Camera HAL、Audio HAL、SurfaceFlinger 与第三方 .so。车机版本碎片化严重，必须用对应版本的未 strip 库；冷启动卡顿常见原因是 eMMC/UFS IO 等待、IRQ 抖动或 thermal throttling，ftrace 的 block/irq/thermal 事件能把 Perfetto 里的空白段补上。',
    pitfalls: [
      '拿 stripped 的 release .so 做 addr2line，得到全是 `??`，就断言「符号丢了」。',
      'tombstone 与 maps 不是同一版本，地址偏移整体错位。',
      '在线 gdb attach 改变线程时序，崩溃现场被掩盖。',
      'ftrace 不设 filter 抓全量函数，开销把卡顿变成更严重的卡顿。',
    ],
    quiz: [
      { q: 'addr2line 得不到行号，最常见的原因是什么？', o: ['ELF 被 strip 或版本不匹配', 'PC 地址太小', 'gdb 没启动'], a: 0, w: '必须用带符号且与设备版本匹配的 ELF。' },
      { q: 'ftrace 抓卡顿前为什么要设 filter？', o: ['全量 function trace 开销过大', 'filter 决定屏幕亮度', '不设 filter 不能开机'], a: 0, w: '全量跟踪会改变时序，掩盖真实问题。' },
    ],
    deep: [
      { h: 'tombstone 的结构与符号匹配', p: 'tombstone 开头是 signal、fault address、abort message，中间是 backtrace，后面是 registers 与 memory map。backtrace 的每一帧有 PC 与相对模块的偏移，模块名要和 maps 里的路径对上。先看 build id 或版本号，确认设备上的 .so 与手头符号库来自同一次构建；版本不一致时，PC 偏移会整体错位，addr2line 出来的行号看似合理，实际指到别的函数。没有符号时先用 `ndk-stack` 把整段 tombstone 批量翻译，再对关键帧做单地址核对。' },
      { h: 'gdb 的离线勘查顺序', p: '优先用 core 离线分析：`bt` 看调用栈，`info registers` 看 pc/sp/lr 与参数寄存器，`x/8i $pc` 看崩溃指令，`frame N` 切栈帧后用 `info locals`、`info args` 看变量，`p *ptr` 看对象。共享库路径不对时用 `set solib-search-path` 指到符号目录；栈被踩坏时 `bt` 会截断，改用 `x/32gx $sp` 手工扫栈并配合 maps 判断返回地址范围。在线 attach 只用于活进程卡死，且要先 `gdb -p` 后立刻 `thread apply all bt`，减少停顿。' },
      { h: 'ftrace 的 tracer 与事件选择', p: 'tracefs 在 `/sys/kernel/tracing`，老内核在 `/sys/kernel/debug/tracing`。function_graph 适合看单条调用链耗时，但必须用 set_ftrace_filter 限定函数前缀；sched_switch 看谁把 CPU 让给谁，适合卡顿与优先级反转；irq/softirq 事件看中断抖动；block 事件看 IO 排队与完成；thermal 事件看降频。抓之前先设 buffer_size_kb，抓完 `tracing_on=0` 再读 trace，避免边抓边读把缓冲区冲掉。ftrace 的时间戳是内核本地时钟，和 logcat 的 UTC 时间要对齐后再下结论。' },
    ],
    source: { files: ['system/core/debuggerd/', 'system/core/libbacktrace/', 'kernel/trace/'], keys: ['Debuggerd', 'Tombstone', 'Perfetto'], hint: 'tombstone 由 debuggerd 生成，回溯由 libbacktrace 解析；ftrace 在 kernel/trace，用户态入口是 tracefs。' },
    practice: {
      cmds: ['adb shell ls -l /data/tombstones 2>&1 | head -10', 'adb shell cat /sys/kernel/tracing/available_tracers 2>&1 | head -5', 'adb shell cat /sys/kernel/tracing/trace 2>&1 | head -20'],
      expect: ['tombstone', 'function_graph', 'TASK-PID'],
      goal: '能列出 tombstone、读出可用 tracer，并看懂 trace 的 TASK-PID 与时间戳格式。',
    },
    recap: ['tombstone 定现场，addr2line 翻译地址，gdb 看变量，ftrace 看内核时间线。', '符号必须版本匹配；stripped 库只能得到 ??。', 'ftrace 先选 tracer 再设 filter，全量跟踪会掩盖问题。'],
    task: '写一份 native 崩溃排查单：tombstone 要收哪些段、addr2line 命令、gdb 五个常用命令、ftrace 三类 tracer 的适用场景。',
  },
];

function expand(l, idx) {
  const from = [idx + 1];
  const steps = l.steps.map(([t, d, f, to]) => ({ t, d, from: f, to }));
  const base = {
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
    deep: fillDeep(l.deep, l, '阶段 26 落地检查'),
    recap: l.recap,
    task: l.task,
    source: { ver: 'AOSP 13+（车机 ROM 以 vendor 树为准，方法名可能随版本漂移）', ...l.source },
    practice: l.practice,
    diagram: {
      kind: 'seq',
      title: l.title,
      actors: l.actors,
      steps: steps.map((s) => ({ label: s.t, detail: s.d, from: s.from, to: s.to })),
    },
  };
  return base;
}

stage.raw = lessons.map((l, i) => ({ no: i + 1, title: l.title }));
stage.lessons = require('./new-enrich.cjs')(lessons.map(expand));
fs.writeFileSync(path.join(__dirname, '../../public/car-framework/data/stage26.json'), JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('stage26 写入', stage.lessons.length, '课');
