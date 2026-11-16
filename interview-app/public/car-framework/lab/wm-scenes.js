/* 阶段 6「分屏 · PIP · 自由窗口」31 课动画场景
 * 结构：
 *   id, name, mode: 'phone' | 'wide'
 *   phases: [{ d, cap, code }]               // 阶段时长 / 说明 / 代码行
 *   actors: [{ k, c, n, sub, f: [[t,x,y,w,h], ...] }]  // 关键帧（百分比坐标）
 *   dots: [[t,x,y,label,dur]]                 // 触摸点等瞬时标记
 * 所有坐标为屏幕可用区的百分比，t 为绝对秒数。
 */
window.WM_SCENES = [
  /* ── 1 全景 ── */
  {
    id: 's6-01', name: '三条路线全景', mode: 'phone',
    phases: [
      { d: 2.2, cap: '先从全屏说起：A 铺满整块屏，这是所有模式的起点。', code: 'windowingMode = FULLSCREEN\nbounds = display' },
      { d: 2.2, cap: '分屏：A 收成 1/3，B 占 2/3 —— 两个 Task 平分一块屏。', code: 'wct.setBounds(A, 1/3)\nwct.setBounds(B, 2/3)\napplyTransaction()' },
      { d: 2.2, cap: 'PIP：B 缩成小块并压到 A 之上，A 继续在底下画。', code: 'windowingMode = PIP\nbounds = 小块 + Z 序后移' },
      { d: 2.4, cap: '自由窗口：B 想多大就多大，还带标题栏和手柄。', code: 'windowingMode = FREEFORM\nbounds = 任意 Rect' },
      { d: 2.0, cap: '三条路线不是三套技术，是同一个 Task 换 bounds 的三种摆法。', code: '模式 = bounds + windowingMode + 容器树位置' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100], [2.2, 0, 0, 33, 100], [4.4, 0, 0, 100, 100], [6.6, 0, 0, 100, 100], [8.8, 0, 0, 100, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 100, 0, 0, 100], [2.2, 33, 0, 67, 100], [4.4, 62, 66, 33, 26], [6.6, 20, 20, 60, 55], [8.8, 20, 20, 60, 55]] },
    ],
  },

  /* ── 2 PIP 链路 ── */
  {
    id: 's6-02', name: 'PIP 链路：从 API 到小窗出现', mode: 'wide',
    phases: [
      { d: 2.0, cap: 'App 调 enterPictureInPictureMode()，进到 WMS 的 PIP 入口。', code: 'activity.enterPictureInPictureMode(params)' },
      { d: 2.2, cap: 'WMS 把请求转给 PIPController：它决定小窗的初始 bounds 与动画。', code: 'mPipController.startPipTransition(...)' },
      { d: 2.2, cap: 'PIP 窗口交给 WindowOrganizer / TaskOrganizer 去改容器树。', code: 'wct.setBounds(task, pipBounds)\nwct.applyTransaction()' },
      { d: 2.2, cap: 'SurfaceFlinger 拿到新的 layer 几何，动画开始跑：这就是「飞过去」的那一段。', code: '// layer 的位置由 SurfaceControl.Transaction 提交' },
    ],
    actors: [
      { k: 'c1', chip: true, c: 'A', n: 'App', f: [[0, 4, 38, 16, 24]] },
      { k: 'c2', chip: true, c: 'B', n: 'WMS', f: [[0, 25, 38, 16, 24], [2.0, 25, 38, 16, 24]] },
      { k: 'c3', chip: true, c: 'P', n: 'PIPController', f: [[0, 46, 38, 20, 24], [2.0, 46, 38, 20, 24]] },
      { k: 'c4', chip: true, c: 'F', n: 'SurfaceFlinger', f: [[0, 71, 38, 24, 24], [2.0, 71, 38, 24, 24]] },
      { k: 'tok', chip: true, c: 'Y', n: '请求', f: [[0, 10, 44, 8, 12], [2.0, 31, 44, 8, 12], [4.2, 52, 44, 8, 12], [6.4, 79, 44, 8, 12], [8.6, 79, 44, 8, 12]] },
    ],
  },

  /* ── 3 PIP 生命周期 ── */
  {
    id: 's6-03', name: 'PIP 生命周期：没销毁也没真前台', mode: 'phone',
    phases: [
      { d: 2.0, cap: 'B 原本在前台：onResume，用户正在用它。', code: 'onResume() // 前台' },
      { d: 2.2, cap: '进 PIP：走 onPause，但窗口仍可见、仍绘制 —— 不会走 onStop。', code: 'onPause()   // 丢焦点\n// 窗口仍可见 → 不触发 onStop' },
      { d: 2.2, cap: '所以 PIP 里还能放视频：Activity 只是失去前台地位。', code: 'isInPictureInPictureMode = true' },
      { d: 2.0, cap: '还原全屏：重新拿到焦点，走 onResume，小窗状态清掉。', code: 'onResume()\nisInPictureInPictureMode = false' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'B', n: 'Task B · 前台', f: [[0, 0, 0, 100, 100], [2.0, 60, 64, 33, 26], [4.2, 60, 64, 33, 26], [6.4, 0, 0, 100, 100]] },
    ],
  },

  /* ── 4 进入动画 ── */
  {
    id: 's6-04', name: 'PIP 进入动画：小窗怎么飞过去', mode: 'phone',
    phases: [
      { d: 1.6, cap: '起点：B 全屏，动画的起始矩形就是它的旧 bounds。', code: 'from = B 当前 bounds' },
      { d: 2.4, cap: '过渡：位置、尺寸一起插值，中间还带一点回弹（overshoot）。', code: 'TransitionInfo(type=CHANGE)\n// 插值路径由 WMS 算，SF 只负责执行' },
      { d: 2.0, cap: '终点：落在右下角目标 bounds，动画结束才把 windowingMode 落定。', code: 'to = pipBounds' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 0, 0, 100, 100], [1.6, 70, 58, 46, 40], [4.0, 58, 74, 33, 26], [6.0, 62, 70, 33, 26]] },
    ],
  },

  /* ── 5 PIP 触摸 ── */
  {
    id: 's6-05', name: 'PIP 上的触摸归谁处理', mode: 'phone',
    phases: [
      { d: 2.0, cap: '手指落在小窗上：InputDispatcher 按 Z 序找命中的窗口，先命中小窗。', code: 'InputDispatcher → findTouchedWindowAt()' },
      { d: 2.2, cap: '事件顺着小窗的 InputChannel 进到 App，PIP 窗口自己接。', code: 'InputChannel.sendMotionEvent()' },
      { d: 2.2, cap: '落在菜单按钮上时，事件先给 MenuView（系统侧加的控件），不进 App。', code: '// MenuView 命中优先' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'P', n: 'Task B · PIP', f: [[0, 60, 64, 33, 26]] },
    ],
    dots: [[0.4, 70, 72, '手指', 1.2], [2.2, 70, 72, '进小窗', 1.2], [4.2, 80, 66, '命中按钮', 1.2]],
  },

  /* ── 6 RemoteView ── */
  {
    id: 's6-06', name: 'PIP 用 RemoteView：只传画面', mode: 'phone',
    phases: [
      { d: 2.0, cap: '普通方式要把整个 App 搬进小窗，代价是整棵 View 树跟着缩放。', code: '// 整棵树重排 → 卡' },
      { d: 2.2, cap: 'RemoteView 只把「画面」交给系统：Surface 一层，View 树留在原进程。', code: 'setPictureInPictureParams(RemoteAction...)\n// 画面走 Surface，不搬 View 树' },
      { d: 2.0, cap: '所以小窗移动、缩放都不触发 App 重排，只改合成层几何。', code: '// 只有 layer 的 matrix 变' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'P', n: 'PIP 小窗 · 只收画面', f: [[0, 62, 66, 33, 26], [2.0, 62, 66, 33, 26], [4.2, 44, 40, 44, 34]] },
    ],
  },

  /* ── 7 MenuView ── */
  {
    id: 's6-07', name: 'MenuView：小窗上那几个按钮', mode: 'phone',
    phases: [
      { d: 2.0, cap: '小窗出现时，系统在它的容器里加一层 MenuView（关闭 / 全屏 / 菜单）。', code: 'PipMenuView attach 到 pip 容器' },
      { d: 2.2, cap: '这些按钮不属于 App，属于系统 —— 所以 App 崩了按钮还在。', code: '// MenuView 由 SystemUI / WMS 侧持有' },
      { d: 2.0, cap: '点「全屏」就是一次 setBounds 到 display，小窗还原。', code: 'wct.setBounds(task, displayBounds)' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'P', n: 'Task B · PIP', f: [[0, 60, 62, 33, 26]] },
      { k: 'm1', chip: true, c: 'Y', n: '关闭', f: [[0, 86, 62, 8, 8], [2.2, 86, 62, 8, 8]] },
      { k: 'm2', chip: true, c: 'Y', n: '全屏', f: [[0, 76, 62, 8, 8], [2.2, 76, 62, 8, 8]] },
      { k: 'm3', chip: true, c: 'Y', n: '菜单', f: [[0, 66, 62, 8, 8], [2.2, 66, 62, 8, 8]] },
    ],
  },

  /* ── 8 还原全屏 ── */
  {
    id: 's6-08', name: 'PIP 还原全屏', mode: 'phone',
    phases: [
      { d: 2.0, cap: '用户点小窗的「全屏」：先起一段 expand 过渡。', code: 'onPictureInPictureUiStateChanged' },
      { d: 2.4, cap: '小窗按旧 bounds → display bounds 插值放大，A 同时被压到底层。', code: 'wct.setBounds(taskB, displayBounds)' },
      { d: 2.0, cap: '动画结束才切 windowingMode 回 FULLSCREEN，避免中途闪。', code: 'windowingMode = FULLSCREEN' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'P', n: 'Task B', f: [[0, 62, 66, 33, 26], [2.0, 50, 46, 46, 40], [4.4, 0, 0, 100, 100], [6.4, 0, 0, 100, 100]] },
    ],
  },

  /* ── 9 sync 消息 ── */
  {
    id: 's6-09', name: 'sync 消息：界面慢半拍的原因', mode: 'wide',
    phases: [
      { d: 2.2, cap: '两个窗口要同时变，但它们的绘制在不同进程 —— 谁先到谁先画就会错位。', cap2: '', code: '// 两条独立的绘制流水线' },
      { d: 2.2, cap: 'WMS 先插一个 sync barrier（同步屏障），把后面的队列先拦住。', code: 'syncSet = new SyncSet()\nsyncSet.add(winA)' },
      { d: 2.2, cap: '每个窗口收到 barrier，画完才报「我已就绪」，不画完谁都不许上屏。', code: '// SF 等所有 add 的窗口 ready 再统一上屏' },
      { d: 2.2, cap: '这层机制就是「分屏拖动时两边一起动」的底层原因；少 add 一个就会看到撕裂。', code: 'syncSet.add(winB)' },
    ],
    actors: [
      { k: 'q1', chip: true, c: 'A', n: '窗口 A 队列', f: [[0, 6, 20, 26, 40]] },
      { k: 'q2', chip: true, c: 'B', n: '窗口 B 队列', f: [[0, 6, 66, 26, 40]] },
      { k: 'bar', chip: true, c: 'X', n: 'sync barrier', f: [[0, 38, 20, 24, 8], [2.2, 38, 20, 24, 40], [4.4, 38, 20, 24, 40], [6.6, 38, 20, 24, 40]] },
      { k: 'sf', chip: true, c: 'F', n: 'SurfaceFlinger 统一上屏', f: [[0, 68, 26, 26, 68]] },
    ],
  },

  /* ── 10 分屏总览 ── */
  {
    id: 's6-10', name: '分屏总览：屏幕切成两块', mode: 'phone',
    phases: [
      { d: 2.0, cap: '一块屏被分成左右两个 bounds，中间一条分隔线。', code: 'splitScreenRegion = 左右两块' },
      { d: 2.2, cap: '每个 bounds 里放一个 Task，两个 Task 同属一个 Stage（multi-window）。', code: 'Stage(multi-window) → TaskA / TaskB' },
      { d: 2.0, cap: '比例可以不是 1:1，1/3 + 2/3 是最常见的一种。', code: 'PRIMARY 1/3 · SECONDARY 2/3' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 50, 100], [2.0, 0, 0, 33, 100], [4.2, 0, 0, 33, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 50, 0, 50, 100], [2.0, 33, 0, 67, 100], [4.2, 33, 0, 67, 100]] },
    ],
  },

  /* ── 11 Launcher 侧 ── */
  {
    id: 's6-11', name: '分屏启动（Launcher 侧）', mode: 'phone',
    phases: [
      { d: 2.0, cap: '桌面长按一个图标，拖到屏幕上半区：这是「我要分屏」的手势。', code: '// 拖拽 → 触发分屏请求' },
      { d: 2.2, cap: '桌面组两个 Intent（左 app + 右 app），交给系统一次启动。', code: 'Intent[] intents = {A, B}\nstartActivities(intents, options)' },
      { d: 2.2, cap: '这里的 intents 顺序与 options 里的分屏参数必须对得上，否则配错对。', code: 'ActivityOptions.setLaunchWindowingMode(...)' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 100], [2.0, 0, 0, 33, 100], [4.2, 0, 0, 33, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 0, 0, 0, 0], [2.0, 33, 0, 67, 100], [4.2, 33, 0, 67, 100]] },
    ],
    dots: [[0.6, 24, 22, '拖图标', 1.0], [2.6, 70, 30, '第二个 app', 1.0]],
  },

  /* ── 12 SystemUI 侧 ── */
  {
    id: 's6-12', name: '分屏启动（SystemUI 侧）', mode: 'phone',
    phases: [
      { d: 2.0, cap: 'SystemUI 的 DividerView 负责那条分隔线的手势。', code: 'DividerView.onPointerEvent()' },
      { d: 2.2, cap: '拖动时它只改比例，然后通知 WMS 重新分 bounds。', code: 'mSplitScreenController.setDivideRatio(ratio)' },
      { d: 2.0, cap: '松手后进入阻尼/吸附，最终落定一个比例。', code: '// 吸附到最近的档位' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 33, 100], [2.0, 0, 0, 55, 100], [4.2, 0, 0, 50, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 33, 0, 67, 100], [2.0, 55, 0, 45, 100], [4.2, 50, 0, 50, 100]] },
    ],
    dots: [[0.8, 34, 50, '分隔线', 1.0], [2.6, 56, 50, '拖到 55%', 1.0]],
  },

  /* ── 13 system_server 侧 ── */
  {
    id: 's6-13', name: '分屏启动（system_server 侧）', mode: 'phone',
    phases: [
      { d: 2.0, cap: 'system_server 侧不是「切屏」，而是把两个 Task 配进一个 Stage。', code: 'stage.addChildTask(taskA, position)' },
      { d: 2.2, cap: '先建 Stage，再把两个 Task 挂进去，顺序决定谁在左谁在右。', code: 'stage.addChildTask(taskB)\n// 顺序 = 左右顺序' },
      { d: 2.2, cap: '最后一次性提交：两个 Task 的 bounds 一起变，就是一次原子操作。', code: 'wct.applyTransaction()' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 32, 30, 22], [2.0, 0, 0, 33, 100], [4.2, 0, 0, 33, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 40, 32, 30, 22], [2.0, 33, 0, 67, 100], [4.2, 33, 0, 67, 100]] },
      { k: 'st', chip: true, c: 'X', n: 'Stage', f: [[0, 0, 0, 100, 8], [2.0, 0, 0, 100, 8], [4.2, 0, 0, 100, 8]] },
    ],
  },

  /* ── 14 分割线拖动 ── */
  {
    id: 's6-14', name: '分割线拖动：手势 / 比例 / 性能', mode: 'phone',
    phases: [
      { d: 2.0, cap: '按下分隔线：进入拖动态，两边窗口开始收 resize 请求。', code: 'onDividerDragStart()' },
      { d: 2.4, cap: '拖动过程中每帧都在改比例，比例一变 WMS 就重算两块 bounds。', code: 'setBounds(A, ratio)\nsetBounds(B, 1-ratio)' },
      { d: 2.2, cap: '性能关键：别每帧触发 App 重排，要能只改合成层。', code: '// 尽量只改 layer 几何，不发 relayout' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 33, 100], [2.0, 0, 0, 45, 100], [4.4, 0, 0, 45, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 33, 0, 67, 100], [2.0, 45, 0, 55, 100], [4.4, 45, 0, 55, 100]] },
    ],
  },

  /* ── 15 分屏退出 ── */
  {
    id: 's6-15', name: '分屏退出：为什么会退不干净', mode: 'phone',
    phases: [
      { d: 2.0, cap: '正常退出：一个 Task 拿回全屏，另一个退回后台。', code: 'stage.dissolve()\nA → fullscreen' },
      { d: 2.2, cap: '退不干净：只改了 bounds，没把 Task 从 Stage 里摘掉，残留一块。', code: '// 漏掉 removeChildTask' },
      { d: 2.2, cap: '排查顺序：先看容器树里还有谁挂在 Stage 下，再看 bounds。', code: 'dumpsys window containers' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 33, 100], [2.0, 0, 0, 100, 100], [4.2, 0, 0, 100, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 33, 0, 67, 100], [2.0, 33, 0, 67, 100], [4.2, 33, 0, 12, 100]] },
    ],
  },

  /* ── 16 上下互换 ── */
  {
    id: 's6-16', name: '上下屏互换', mode: 'phone',
    phases: [
      { d: 2.0, cap: '上下分屏时，两个 Task 的 bounds 是上下两块。', code: 'A: top / B: bottom' },
      { d: 2.2, cap: '互换＝把两块 bounds 对调，不是重建窗口。', code: 'wct.setBounds(A, bottomRect)\nwct.setBounds(B, topRect)' },
      { d: 2.0, cap: '对调后两个 App 都只收到配置变化，状态不丢。', code: 'onConfigurationChanged()' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 50], [2.0, 0, 50, 100, 50], [4.2, 0, 50, 100, 50]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 0, 50, 100, 50], [2.0, 0, 0, 100, 50], [4.2, 0, 0, 100, 50]] },
    ],
  },

  /* ── 17 小桌面 ── */
  {
    id: 's6-17', name: '分屏桌面：一半屏幕放桌面', mode: 'phone',
    phases: [
      { d: 2.0, cap: '一半是应用，一半是 Launcher —— 用户随时能换应用。', code: 'stage: [Launcher, App]' },
      { d: 2.2, cap: '小桌面不是新进程，是同一个 Launcher 的一个 Task。', code: '// 同一个 Launcher，不同 bounds' },
      { d: 2.0, cap: '点小桌面里的图标，替换的是那一半的 Task。', code: 'repalceTaskInSplit(secondHalf, newTask)' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '应用', f: [[0, 0, 0, 50, 100]] },
      { k: 'L', c: 'Y', n: '小桌面 (Launcher)', f: [[0, 50, 0, 50, 100], [2.0, 50, 0, 50, 100], [4.2, 50, 0, 50, 100]] },
    ],
  },

  /* ── 18 快捷图标 / 通知栏 ── */
  {
    id: 's6-18', name: '分屏快捷图标与通知栏隐藏', mode: 'phone',
    phases: [
      { d: 2.0, cap: '分屏时屏幕变窄，通知栏往往被收起或改成悬浮。', code: '// insets 变化：statusBar hidden' },
      { d: 2.2, cap: '快捷图标浮在分隔线附近，点一下就换应用或退出分屏。', code: 'SplitScreenIcon.show()' },
      { d: 2.0, cap: '这些控件都挂在系统层，不占应用区域。', code: '// SystemUI 侧 FloatingUI' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 50, 100]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 50, 0, 50, 100]] },
      { k: 'i1', chip: true, c: 'P', n: '换应用', f: [[0, 44, 44, 12, 8], [2.0, 44, 44, 12, 8]] },
      { k: 'i2', chip: true, c: 'P', n: '退出', f: [[0, 44, 56, 12, 8], [2.0, 44, 56, 12, 8]] },
      { k: 'sb', chip: true, c: 'X', n: '通知栏收起', f: [[0, 0, 0, 100, 5], [2.0, 0, 0, 100, 0]] },
    ],
  },

  /* ── 19 小桌面启动与移除 ── */
  {
    id: 's6-19', name: '小桌面的启动与移除', mode: 'phone',
    phases: [
      { d: 2.0, cap: '进分屏：先给应用一半，再起一个 Launcher Task 占另一半。', code: 'startSmallDesktop(half)' },
      { d: 2.2, cap: '移除：Launcher Task 退出 Stage，另一半归还给应用。', code: 'removeChildTask(launcherTask)' },
      { d: 2.0, cap: '顺序反了就会看到「半屏幕空着」或「重叠」的残影。', code: '// 先移除，再扩 bounds' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '应用', f: [[0, 0, 0, 50, 100], [2.0, 0, 0, 100, 100], [4.2, 0, 0, 100, 100]] },
      { k: 'L', c: 'Y', n: '小桌面', f: [[0, 50, 0, 50, 100], [2.0, 50, 0, 50, 100], [4.2, 50, 0, 0, 100]] },
    ],
  },

  /* ── 20 互换动画 ── */
  {
    id: 's6-20', name: '上下互换动画：看起来是「换」', mode: 'phone',
    phases: [
      { d: 2.0, cap: '直接对调 bounds 会「跳」：两个窗口瞬间换位，眼睛跟不上。', code: '// 瞬变 = 跳' },
      { d: 2.4, cap: '加过渡：两个窗口同时平移，路径互穿、时长一致。', code: 'TransitionInfo(type=CHANGE)\n// 两侧同时跑，保持同步' },
      { d: 2.0, cap: '同步是关键：一个先到就会看到撕裂，所以要同一个 syncSet。', code: 'syncSet.add(A); syncSet.add(B)' },
    ],
    actors: [
      { k: 'A', c: 'A', n: 'Task A', f: [[0, 0, 0, 100, 50], [2.0, 0, 50, 100, 50], [4.4, 0, 50, 100, 50]] },
      { k: 'B', c: 'B', n: 'Task B', f: [[0, 0, 50, 100, 50], [2.0, 0, 0, 100, 50], [4.4, 0, 0, 100, 50]] },
    ],
  },

  /* ── 21 自由窗口基础 ── */
  {
    id: 's6-21', name: '自由窗口基础', mode: 'phone',
    phases: [
      { d: 2.0, cap: '自由窗口＝给 Task 一个任意 Rect，不再是整屏或半屏。', code: 'windowingMode = FREEFORM' },
      { d: 2.4, cap: '它带标题栏：拖动条、关闭键、菜单键都在 CaptionView 里。', code: '// CaptionView 由系统加' },
      { d: 2.0, cap: '还能缩到很小，但不能小于最小尺寸，否则用户点不中。', code: 'minWidth / minHeight' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '桌面 / 地图', f: [[0, 0, 0, 100, 100]] },
      { k: 'F', c: 'F', n: 'Task F', f: [[0, 30, 30, 40, 34], [2.0, 52, 18, 40, 34], [4.4, 26, 40, 56, 34]] },
    ],
  },

  /* ── 22 CaptionView ── */
  {
    id: 's6-22', name: 'CaptionView：标题栏怎么做出来的', mode: 'phone',
    phases: [
      { d: 2.0, cap: 'CaptionView 是系统贴在窗口上方的一条：拖动、关闭、菜单。', code: 'DecorCaptionView + CaptionView' },
      { d: 2.2, cap: '拖动条接手势，转成 setBounds 的 x/y 变化。', code: 'onDrag → wct.setBounds(x+dx, y+dy)' },
      { d: 2.0, cap: '关闭键走 remove：把 Task 从容器树摘掉并回收。', code: 'removeTask(task)' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '背景', f: [[0, 0, 0, 100, 100]] },
      { k: 'cap', chip: true, c: 'Y', n: '标题栏（拖动条）', f: [[0, 26, 34, 56, 6], [2.0, 26, 34, 56, 6], [4.2, 26, 34, 56, 6]] },
      { k: 'F', c: 'F', n: 'Task F', f: [[0, 26, 40, 56, 34], [2.0, 40, 44, 56, 34], [4.2, 40, 44, 56, 34]] },
    ],
  },

  /* ── 23 拖动跟手与吸附 ── */
  {
    id: 's6-23', name: '移动：跟手与边界吸附', mode: 'phone',
    phases: [
      { d: 2.0, cap: '跟手：手指移动多少，bounds 就移动多少，不能落后。', code: 'newX = startX + (touchX - downX)' },
      { d: 2.2, cap: '撞到边界要吸附：让窗口停在边缘，而不是跑到屏幕外。', code: 'x = clamp(x, 0, displayW - w)' },
      { d: 2.0, cap: '吸附再做一小段动画收尾，手感才不硬。', code: '// spring / ease out 到目标 x' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '背景', f: [[0, 0, 0, 100, 100]] },
      { k: 'F', c: 'F', n: 'Task F', f: [[0, 20, 30, 46, 34], [2.0, 40, 24, 46, 34], [4.2, 50, 24, 46, 34]] },
    ],
    dots: [[0.8, 40, 46, '按下', 1.0], [2.4, 72, 40, '拖', 1.0], [4.4, 96, 40, '撞边吸附', 1.0]],
  },

  /* ── 24 缩放 ── */
  {
    id: 's6-24', name: '缩放：手柄、最小尺寸与性能', mode: 'phone',
    phases: [
      { d: 2.0, cap: '四角手柄命中后进入 resize 状态，只改这一角的坐标。', code: 'onHandleDrag(corner)' },
      { d: 2.2, cap: '缩到最小尺寸就停：再小 App 内部布局就废了。', code: 'w = max(w, minWidth)' },
      { d: 2.0, cap: '便宜的做法是只改 layer 尺寸；贵的是让 App 重新 relayout。', code: '// 优先 resize，避免 relayout' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '背景', f: [[0, 0, 0, 100, 100]] },
      { k: 'F', c: 'F', n: 'Task F', f: [[0, 22, 26, 56, 40], [2.0, 22, 26, 40, 30], [4.2, 30, 40, 26, 18]] },
    ],
  },

  /* ── 25 国内方案调研 ── */
  {
    id: 's6-25', name: '国内方案调研：三种做法的取舍', mode: 'wide',
    phases: [
      { d: 2.2, cap: '方案 A：改 AOSP 的 freeform 开关，直接用系统那套。', code: 'config_supportsFreeform = true' },
      { d: 2.2, cap: '方案 B：自己写 SystemUI 侧的卡片管理器，App 画在 Surface 里。', code: '// 自绘卡片 + 独立 Surface' },
      { d: 2.2, cap: '方案 C：混合——窗口仍由 WMS 管，交互自己接管。', code: '// 折中：复用容器树，自定手势' },
      { d: 2.2, cap: '取舍点：能不能过 CDD、维护成本、以及 ROM 会不会禁。', code: '// 先查 feature，再谈实现' },
    ],
    actors: [
      { k: 'a', chip: true, c: 'A', n: 'A · AOSP freeform', f: [[0, 4, 22, 28, 56]] },
      { k: 'b', chip: true, c: 'B', n: 'B · 自绘卡片', f: [[0, 36, 22, 28, 56]] },
      { k: 'c', chip: true, c: 'P', n: 'C · 混合', f: [[0, 68, 22, 28, 56]] },
    ],
  },

  /* ── 26 产品方案设计 ── */
  {
    id: 's6-26', name: '产品方案：把需求翻译成约束', mode: 'wide',
    phases: [
      { d: 2.2, cap: '需求「卡片能拖」→ 约束：窗口必须有 CaptionView 与拖动命中区。', code: '需求 → drag handle' },
      { d: 2.2, cap: '需求「不许盖住仪表」→ 约束：Z 序固定，仪表层永远最上。', code: '需求 → 层级约束' },
      { d: 2.2, cap: '需求「重启后位置还原」→ 约束：bounds 要持久化。', code: '需求 → 持久化 bounds' },
    ],
    actors: [
      { k: 'r', chip: true, c: 'Y', n: '需求清单', f: [[0, 4, 8, 26, 84]] },
      { k: 'c', chip: true, c: 'F', n: '技术约束', f: [[0, 40, 8, 26, 84]] },
      { k: 'p', chip: true, c: 'A', n: '实现入口', f: [[0, 72, 8, 24, 84]] },
    ],
  },

  /* ── 27 手把手实现卡片 ── */
  {
    id: 's6-27', name: '手把手：能拖能缩的自由窗口卡片', mode: 'phone',
    phases: [
      { d: 2.0, cap: '第一步：申请 freeform 窗口，拿到一个带标题栏的 Task。', code: 'ActivityOptions.setLaunchWindowingMode(FREEFORM)' },
      { d: 2.2, cap: '第二步：贴上 CaptionView，接拖动与关闭。', code: 'setDecorCaptionShade()' },
      { d: 2.2, cap: '第三步：resize 手柄，限制最小尺寸。', code: 'onTouch → setBounds()' },
      { d: 2.0, cap: '第四步：位置持久化，重启还原。', code: '保存 bounds → restore' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '桌面', f: [[0, 0, 0, 100, 100]] },
      { k: 'F', c: 'F', n: '卡片', f: [[0, 40, 60, 20, 12], [2.0, 24, 30, 52, 40], [4.2, 24, 30, 52, 40], [6.4, 30, 40, 40, 30]] },
    ],
  },

  /* ── 28 画面与坐标 ── */
  {
    id: 's6-28', name: '画面与坐标：为什么总是偏一点', mode: 'phone',
    phases: [
      { d: 2.0, cap: '窗口画在显示器上，要经过「窗口坐标 → 屏幕坐标」的换算。', code: 'offset = decor 的 insets' },
      { d: 2.2, cap: '少算了标题栏高度，窗口就会整体偏上一个条的高度。', code: '// 常见：漏 statusBar 或 caption 高度' },
      { d: 2.0, cap: '排查：把三套坐标（view / window / display）打出来对一遍。', code: 'getLocationOnScreen()' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '背景', f: [[0, 0, 0, 100, 100]] },
      { k: 'F', c: 'F', n: 'Task F', f: [[0, 30, 30, 40, 34], [2.0, 30, 22, 40, 34], [4.2, 30, 30, 40, 34]] },
    ],
  },

  /* ── 29 一直置顶 ── */
  {
    id: 's6-29', name: '窗口一直置顶：不被盖住', mode: 'phone',
    phases: [
      { d: 2.0, cap: '普通窗口按 Z 序排：后来的压住先来的。', code: '// Z 序由容器树顺序决定' },
      { d: 2.2, cap: '要置顶，就把它在容器里挪到最后（或换一层）。', code: 'wct.reparent(child, parent, zIndex)' },
      { d: 2.0, cap: '还有一层手段：给 surface 提 layer 的 Z。', code: 'SurfaceControl.setLayer(z)' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '后台 app', f: [[0, 0, 0, 100, 100]] },
      { k: 'B', c: 'B', n: '新窗口', f: [[0, 20, 20, 60, 45], [2.0, 10, 10, 80, 70], [4.2, 10, 10, 80, 70]] },
      { k: 'F', c: 'F', n: '置顶卡片', f: [[0, 30, 40, 40, 30], [2.0, 62, 62, 34, 24], [4.2, 62, 62, 34, 24]] },
    ],
  },

  /* ── 30 车载多窗口多卡片 ── */
  {
    id: 's6-30', name: '车载桌面：同时管好几张卡片', mode: 'wide',
    phases: [
      { d: 2.2, cap: '车机宽屏上，卡片是常态：地图、音乐、电话、车控各占一块。', code: '// 每张卡片 = 一个 Task + 一组 bounds' },
      { d: 2.2, cap: '拖动一张卡片时，只重排它周围的那几块，别全部重算。', code: 'relayoutAround(task)' },
      { d: 2.2, cap: '焦点只有一个：谁接键盘/旋钮，靠 Z 序 + focusable 定。', code: 'setFocusedTask(task)' },
      { d: 2.2, cap: '层级约束来自座舱规范：仪表与安全信息永远不让。', code: '// 裁剪层：不允许被覆盖' },
    ],
    actors: [
      { k: 'c1', chip: true, c: 'A', n: '地图', f: [[0, 2, 2, 46, 62]] },
      { k: 'c2', chip: true, c: 'B', n: '音乐', f: [[0, 50, 2, 24, 30]] },
      { k: 'c3', chip: true, c: 'P', n: '电话', f: [[0, 76, 2, 22, 30]] },
      { k: 'c4', chip: true, c: 'F', n: '车控', f: [[0, 50, 34, 48, 30]] },
      { k: 'c5', chip: true, c: 'X', n: '仪表（不可覆盖）', f: [[0, 50, 68, 48, 26]] },
    ],
  },

  /* ── 31 RecentTask ── */
  {
    id: 's6-31', name: 'RecentTask：最近任务缩略图从哪来', mode: 'phone',
    phases: [
      { d: 2.0, cap: '切到后台时，WMS 让窗口先截一张快照（screenshot）。', code: 'takeSnapshot(task)' },
      { d: 2.2, cap: '快照按屏幕比例缩放，存成 GraphicBuffer，供缩略图用。', code: '// 缩放后存 buffer' },
      { d: 2.2, cap: '最近任务列表读的就是这张快照，不是实时窗口。', code: 'getTaskSnapshot(taskId)' },
      { d: 2.2, cap: '回收策略：内存紧张先扔最老的快照。', code: 'onTrimMemory → 清缓存' },
    ],
    actors: [
      { k: 'A', c: 'A', n: '前台 Task', f: [[0, 0, 0, 100, 100], [2.0, 0, 0, 100, 100], [4.2, 0, 0, 100, 100], [6.4, 0, 0, 100, 100]] },
      { k: 'snap', chip: true, c: 'F', n: '快照', f: [[0, 60, 60, 30, 26], [2.0, 60, 60, 30, 26], [4.2, 30, 70, 30, 26], [6.4, 4, 74, 30, 26]] },
    ],
  },
];
