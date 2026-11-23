/* 其他章节的“进程框 + 内部组件 + 真实连接”场景（手写，知识以本课步骤为准）
 * 渲染器：lab/proc-flow.html（与第三章 boot-flow 同一套画法）
 * 约定：groups = 进程；comps = 该进程里的类 / 方法；links = 真实连接
 *       internal:true 表示同一进程内调用；num 表示跨进程调用编号
 */
window.PROC_SCENES = {

  /* ============ 第二章 Binder 与跨进程 ============ */

  's2-01': {
    title: '为什么需要 IPC：一次调用要跨过三处边界',
    sub: '客户端进程 → 内核 Binder 驱动 → 服务端进程；参数只能靠内核搬，不能靠指针。',
    groups: [
      { key:'c', name:'客户端进程', sub:'调用方', comps:[
        { k:'proxy', n:'Proxy 对象', s:'把参数打包成 Parcel' },
        { k:'clib', n:'libbinder', s:'用户态库：transact' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'drv', n:'binder 驱动', s:'copy_from_user 一次' },
        { k:'queue', n:'目标队列', s:'排队等目标线程取' }
      ]},
      { key:'s', name:'服务端进程', sub:'Binder 服务实现', comps:[
        { k:'slib', n:'libbinder', s:'收包 / 起线程' },
        { k:'stub', n:'Stub.onTransact', s:'解包并执行真正的业务' }
      ]}
    ],
    links: [
      { id:'i1', from:'proxy', to:'clib', internal:true },
      { id:'e1', from:'clib', to:'drv', num:1, label:'ioctl 进入内核' },
      { id:'i2', from:'drv', to:'queue', internal:true },
      { id:'e2', from:'queue', to:'slib', num:2, label:'唤醒服务端线程' },
      { id:'i3', from:'slib', to:'stub', internal:true },
      { id:'e3', from:'stub', to:'proxy', num:3, label:'结果回客户端', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'两个进程各有各的地址空间', comps:['proxy','stub'], links:[], detail:'同一块内存在两个进程里的虚拟地址不同，所以<b>传指针没用</b>；这就是 IPC 存在的根本原因。' },
      { label:'Proxy 打包参数', comps:['proxy','clib'], links:['i1'], detail:'Proxy 把方法号和参数写进 <b>Parcel</b>，交给用户态 libbinder；这一步还在客户端进程里。' },
      { label:'ioctl 进内核', comps:['clib','drv'], links:['e1'], conns:[1], detail:'libbinder 通过 <b>ioctl(BINDER_WRITE_READ)</b> 把数据交给驱动；这是唯一能跨进程的入口。' },
      { label:'驱动 copy 一次并排队', comps:['drv','queue'], links:['i2'], detail:'驱动用 <b>copy_from_user</b> 把数据拷进目标进程的 mmap 区，挂到目标线程的待办队列——Binder 只拷一次。' },
      { label:'唤醒服务端线程执行', comps:['queue','slib','stub'], links:['e2','i3'], conns:[2], detail:'服务端 Binder 线程被唤醒，libbinder 解包后回调 <b>onTransact</b>，真正的业务代码在这里跑。' },
      { label:'结果沿原路返回', comps:['stub','proxy'], links:['e3'], conns:[3], detail:'返回值同样经驱动搬回客户端；同步调用时客户端线程一直阻塞在 ioctl 上。' }
    ]
  },

  's2-05': {
    title: 'Binder 双向通讯：回调也是 Binder',
    sub: '正向 A→B 是 transact，反向 B→A 同样是一次 transact，只是角色互换。',
    groups: [
      { key:'a', name:'客户端进程 A', sub:'发起调用的一方', comps:[
        { k:'call', n:'业务调用', s:'发起请求' },
        { k:'cb', n:'Callback.Stub', s:'A 自己也实现了一个 Binder' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'drv', n:'binder 驱动', s:'两个方向都走它' }
      ]},
      { key:'b', name:'服务端进程 B', sub:'提供服务的一方', comps:[
        { k:'impl', n:'服务实现', s:'执行业务' },
        { k:'cbp', n:'Callback 代理', s:'持有 A 的回调句柄' }
      ]}
    ],
    links: [
      { id:'e1', from:'call', to:'drv', num:1, label:'正向 transact' },
      { id:'e2', from:'drv', to:'impl', num:2, label:'送到服务端' },
      { id:'i1', from:'impl', to:'cbp', internal:true },
      { id:'e3', from:'cbp', to:'drv', num:3, label:'反向 transact', reverse:true },
      { id:'e4', from:'drv', to:'cb', num:4, label:'回调到 A', reverse:true },
      { id:'i2', from:'cb', to:'call', internal:true }
    ],
    steps: [
      { label:'A 把回调对象一起传过去', comps:['call','cb'], links:[], detail:'A 传的 <b>Callback.Stub 本身就是一个 Binder 实体</b>；驱动会为它建立跨进程引用，B 拿到的是代理。' },
      { label:'正向请求进内核', comps:['call','drv'], links:['e1'], conns:[1], detail:'A 发起 transact，请求经驱动送到 B。' },
      { label:'B 执行业务', comps:['drv','impl'], links:['e2'], conns:[2], detail:'B 的 Binder 线程执行服务实现；这时 A 的调用可能还在阻塞。' },
      { label:'B 用回调代理反向发起', comps:['impl','cbp','drv'], links:['i1','e3'], conns:[3], detail:'B 调回调代理的方法，实际是<b>又一次 transact</b>，方向相反：B 成了客户端。' },
      { label:'A 的 Callback.Stub 被回调', comps:['drv','cb'], links:['e4'], conns:[4], detail:'A 进程里执行的是 <b>onXxx 回调</b>，跑在 A 的 Binder 线程上，不是主线程。' },
      { label:'需要更新 UI 就切回主线程', comps:['cb','call'], links:['i2'], detail:'回调线程不能直接改 UI，要 <b>Handler.post</b> 切主线程；这也是双向通讯最常见的坑。' }
    ]
  },

  's2-07': {
    title: 'Messenger：把 Binder 包成一条消息通道',
    sub: '客户端 Message → 服务端 Handler → replyTo 回信；底层仍是 Binder。',
    groups: [
      { key:'c', name:'客户端进程', sub:'发消息的一方', comps:[
        { k:'msg', n:'Message', s:'setData / what / arg' },
        { k:'proxy', n:'Messenger 代理', s:'send() 内部走 Binder' },
        { k:'reply', n:'replyTo Messenger', s:'自己的回信通道' }
      ]},
      { key:'s', name:'服务端进程', sub:'收消息的一方', comps:[
        { k:'handler', n:'Handler', s:'handleMessage 处理' },
        { k:'sm', n:'服务端 Messenger', s:'包住 Handler' },
        { k:'binder', n:'IMessenger.Stub', s:'onBind 返回它' }
      ]}
    ],
    links: [
      { id:'i1', from:'msg', to:'proxy', internal:true },
      { id:'e1', from:'proxy', to:'binder', num:1, label:'跨进程 send' },
      { id:'i2', from:'binder', to:'sm', internal:true },
      { id:'i3', from:'sm', to:'handler', internal:true },
      { id:'e2', from:'handler', to:'reply', num:2, label:'replyTo 回信', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'bindService 拿到 IBinder', comps:['binder','proxy'], links:[], detail:'服务端 <b>onBind</b> 返回 <b>Messenger.getBinder()</b>；客户端用它 new 一个 Messenger 代理。' },
      { label:'组装 Message 并发送', comps:['msg','proxy'], links:['i1'], detail:'Message 里放 what / arg / Bundle；<b>Messenger.send</b> 把它序列化后走 Binder。' },
      { label:'跨进程送达服务端', comps:['proxy','binder'], links:['e1'], conns:[1], detail:'消息经驱动送到服务端的 <b>IMessenger.Stub</b>；Messenger 只是 Binder 的一层薄封装。' },
      { label:'交给 Handler 排队处理', comps:['binder','sm','handler'], links:['i2','i3'], detail:'服务端 Messenger 把 Message 投进 <b>Handler</b> 的队列；因此消息天然<b>串行</b>，不用自己加锁。' },
      { label:'需要结果就用 replyTo', comps:['handler','reply'], links:['e2'], conns:[2], detail:'Message.replyTo 填客户端自己的 Messenger，服务端处理完再 send 回去；一次往返 = 两次 Binder。' }
    ]
  },

  's2-15': {
    title: 'bindService 源码：AMS 牵线，服务进程 onBind',
    sub: '客户端 → AMS → 服务进程；IBinder 回传后客户端才真正拿到代理。',
    groups: [
      { key:'app', name:'应用进程', sub:'调用方', comps:[
        { k:'bind', n:'Context.bindService', s:'发起绑定' },
        { k:'conn', n:'ServiceConnection', s:'onServiceConnected' }
      ]},
      { key:'sys', name:'system_server', sub:'AMS 所在进程', comps:[
        { k:'ams', n:'AMS / ActiveServices', s:'绑定关系管理' },
        { k:'rec', n:'ServiceRecord', s:'一个服务一条记录' },
        { k:'oom', n:'进程优先级', s:'绑定影响 oom_adj' }
      ]},
      { key:'svc', name:'服务进程', sub:'被绑定的 Service', comps:[
        { k:'thread', n:'ActivityThread', s:'handleCreateService' },
        { k:'svc2', n:'Service.onBind', s:'返回 IBinder' }
      ]}
    ],
    links: [
      { id:'i1', from:'bind', to:'conn', internal:true },
      { id:'e1', from:'bind', to:'ams', num:1, label:'bindService 到 AMS' },
      { id:'i2', from:'ams', to:'rec', internal:true },
      { id:'e2', from:'ams', to:'thread', num:2, label:'拉起 / 通知服务进程' },
      { id:'i3', from:'thread', to:'svc2', internal:true },
      { id:'e3', from:'svc2', to:'ams', num:3, label:'publishService 回 IBinder', reverse:true },
      { id:'e4', from:'ams', to:'conn', num:4, label:'回调 onServiceConnected', reverse:true },
      { id:'i4', from:'ams', to:'oom', internal:true }
    ],
    steps: [
      { label:'应用调 bindService', comps:['bind'], links:[], detail:'ContextImpl 把 Intent 和 ServiceConnection 包起来，交给 <b>AMS</b>；此刻还没跨到服务进程。' },
      { label:'请求跨进程到 AMS', comps:['bind','ams'], links:['e1'], conns:[1], detail:'AMS 的 <b>ActiveServices</b> 负责绑定逻辑，先校验权限与 Intent 能否解析。' },
      { label:'找到或创建 ServiceRecord', comps:['ams','rec'], links:['i2'], detail:'<b>ServiceRecord</b> 记录这个服务的绑定者、Intent、进程；同一个服务多个客户端共用一条。' },
      { label:'拉起服务进程并创建 Service', comps:['ams','thread'], links:['e2'], conns:[2], detail:'进程不在就先 fork；随后 <b>handleCreateService</b> 反射创建 Service 实例并调 onCreate。' },
      { label:'Service.onBind 返回 IBinder', comps:['thread','svc2','ams'], links:['i3','e3'], conns:[3], detail:'<b>onBind</b> 只在第一个客户端绑定时调用；返回的 IBinder 经 <b>publishService</b> 交回 AMS。' },
      { label:'AMS 回调客户端连接成功', comps:['ams','conn'], links:['e4'], conns:[4], detail:'AMS 把 IBinder 发给客户端，主线程执行 <b>onServiceConnected</b>；此后调用不再经过 AMS。' },
      { label:'绑定还会抬进程优先级', comps:['ams','oom'], links:['i4'], detail:'绑定关系让服务进程更不容易被杀；<b>解绑后优先级会掉回去</b>。' }
    ]
  },

  's2-16': {
    title: 'ServiceManager 启动：Binder 世界的“114”',
    sub: 'init 拉起 servicemanager → 打开驱动成为上下文管理者 → 服务端注册、客户端查询。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'rc', n:'servicemanager.rc', s:'class core / critical' }
      ]},
      { key:'sm', name:'servicemanager', sub:'独立 native 进程', comps:[
        { k:'open', n:'binder_open', s:'打开 /dev/binder' },
        { k:'ctx', n:'set_context_mgr', s:'成为上下文管理者' },
        { k:'loop', n:'binder_loop', s:'循环处理请求' },
        { k:'table', n:'服务名表', s:'name → handle' }
      ]},
      { key:'srv', name:'系统服务进程', sub:'注册 / 查询方', comps:[
        { k:'add', n:'addService', s:'服务端登记名字' },
        { k:'get', n:'getService', s:'客户端按名取' }
      ]}
    ],
    links: [
      { id:'e1', from:'rc', to:'open', num:1, label:'init 拉起进程' },
      { id:'i1', from:'open', to:'ctx', internal:true },
      { id:'i2', from:'ctx', to:'loop', internal:true },
      { id:'e2', from:'add', to:'loop', num:2, label:'addService 注册', reverse:true },
      { id:'i3', from:'loop', to:'table', internal:true },
      { id:'e3', from:'get', to:'loop', num:3, label:'getService 查询', reverse:true },
      { id:'e4', from:'table', to:'get', num:4, label:'返回 Binder 句柄' }
    ],
    steps: [
      { label:'init 按 rc 拉起 servicemanager', comps:['rc','open'], links:['e1'], conns:[1], detail:'servicemanager 由 <b>init</b> 启动，标记 critical：它挂了系统会重启，因为所有服务都要靠它找。' },
      { label:'打开驱动并 mmap', comps:['open','ctx'], links:['i1'], detail:'它和普通进程一样 <b>open /dev/binder + mmap</b>，只是 mmap 区更小。' },
      { label:'成为上下文管理者', comps:['ctx','loop'], links:['i2'], detail:'调用 <b>BINDER_SET_CONTEXT_MGR</b> 后，驱动把 handle=0 固定指向它；这就是“句柄 0”的来历。' },
      { label:'进入 binder_loop 等请求', comps:['loop'], links:[], detail:'循环 ioctl 等待事务；它单线程处理，所以查询很快但<b>不能做耗时操作</b>。' },
      { label:'服务端 addService 登记', comps:['add','loop','table'], links:['e2','i3'], conns:[2], detail:'系统服务把自己的 Binder 实体和名字交给它，存进<b>服务名表</b>；名字必须唯一。' },
      { label:'客户端 getService 取句柄', comps:['get','loop','table'], links:['e3','e4'], conns:[3,4], detail:'按名字查到 handle 返回；拿到句柄后<b>后续调用直连服务端，不再经过 servicemanager</b>。' }
    ]
  },

  's2-23': {
    title: '命令与回复：一次事务的四种结局',
    sub: '同步、异步（oneway）、死亡通知、超时；异常路径也要画出来。',
    groups: [
      { key:'c', name:'客户端进程', sub:'发起方', comps:[
        { k:'sync', n:'同步 transact', s:'阻塞等回复' },
        { k:'async', n:'oneway transact', s:'不等结果' },
        { k:'death', n:'DeathRecipient', s:'binderDied 回调' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'drv', n:'binder 驱动', s:'排队 / 唤醒' },
        { k:'ref', n:'引用与死亡通知', s:'服务端退出时通知' }
      ]},
      { key:'s', name:'服务端进程', sub:'执行方', comps:[
        { k:'pool', n:'Binder 线程池', s:'默认 16 条' },
        { k:'impl', n:'onTransact', s:'真正执行' }
      ]}
    ],
    links: [
      { id:'e1', from:'sync', to:'drv', num:1, label:'同步请求' },
      { id:'e2', from:'drv', to:'pool', num:2, label:'唤醒线程' },
      { id:'i1', from:'pool', to:'impl', internal:true },
      { id:'e3', from:'impl', to:'sync', num:3, label:'回复 reply', reverse:true, route:'bottom' },
      { id:'e4', from:'async', to:'drv', num:4, label:'oneway 请求' },
      { id:'i2', from:'drv', to:'ref', internal:true },
      { id:'e5', from:'ref', to:'death', num:5, label:'binderDied', reverse:true }
    ],
    steps: [
      { label:'同步调用：客户端阻塞', comps:['sync','drv'], links:['e1'], conns:[1], detail:'同步 transact 会把客户端线程挂起，直到收到 reply；<b>主线程做同步调用是 ANR 高发点</b>。' },
      { label:'驱动挑一条服务端线程', comps:['drv','pool'], links:['e2'], conns:[2], detail:'驱动优先复用空闲 Binder 线程，池满时才新建，上限默认 <b>15+1</b> 条。' },
      { label:'服务端执行 onTransact', comps:['pool','impl'], links:['i1'], detail:'业务代码在 Binder 线程里跑，可能<b>多线程并发</b>，共享状态要自己保护。' },
      { label:'reply 回客户端，调用返回', comps:['impl','sync'], links:['e3'], conns:[3], detail:'返回值写回客户端缓冲区，阻塞的线程被唤醒；一次往返结束。' },
      { label:'oneway：发完就走', comps:['async','drv'], links:['e4'], conns:[4], detail:'<b>oneway</b> 不等回复，适合通知类接口；但同一 handle 的 oneway 是串行排队，且缓冲区有限。' },
      { label:'服务端进程死了怎么办', comps:['drv','ref','death'], links:['i2','e5'], conns:[5], detail:'驱动发现实体所在进程退出，向注册过 <b>linkToDeath</b> 的客户端发死亡通知，客户端在 binderDied 里重连。' }
    ]
  },

  's2-24': {
    title: '全链路总结：从 Java 调用到驱动再回来',
    sub: 'Java Proxy → JNI → libbinder → 驱动 → 服务端线程 → onTransact，逐层落点。',
    groups: [
      { key:'app', name:'应用进程', sub:'Java + native', comps:[
        { k:'proxy', n:'Java Proxy', s:'AIDL 生成' },
        { k:'jni', n:'JNI 层', s:'android_util_Binder' },
        { k:'nlib', n:'libbinder (native)', s:'BpBinder::transact' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'ioctl', n:'ioctl 入口', s:'BINDER_WRITE_READ' },
        { k:'copy', n:'一次拷贝', s:'copy_from_user' }
      ]},
      { key:'srv', name:'服务端进程', sub:'Java 或 C++', comps:[
        { k:'slib', n:'IPCThreadState', s:'收包与分发' },
        { k:'stub', n:'Stub / onTransact', s:'执行并写回结果' }
      ]}
    ],
    links: [
      { id:'i1', from:'proxy', to:'jni', internal:true },
      { id:'i2', from:'jni', to:'nlib', internal:true },
      { id:'e1', from:'nlib', to:'ioctl', num:1, label:'ioctl' },
      { id:'i3', from:'ioctl', to:'copy', internal:true },
      { id:'e2', from:'copy', to:'slib', num:2, label:'送到目标进程' },
      { id:'i4', from:'slib', to:'stub', internal:true },
      { id:'e3', from:'stub', to:'proxy', num:3, label:'结果逐层回传', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'Java 层调 Proxy 方法', comps:['proxy'], links:[], detail:'AIDL 生成的 Proxy 把参数写进 Parcel，调 <b>mRemote.transact</b>；本地对象则直接调用，不走 IPC。' },
      { label:'穿过 JNI 到 native', comps:['proxy','jni'], links:['i1'], detail:'BinderProxy.transactNative 进 JNI，Java 的 Parcel 对应 native Parcel。' },
      { label:'libbinder 发起 transact', comps:['jni','nlib'], links:['i2'], detail:'<b>BpBinder::transact</b> → IPCThreadState::transact，组装 binder_transaction_data。' },
      { label:'ioctl 进内核，只拷一次', comps:['nlib','ioctl','copy'], links:['e1','i3'], conns:[1], detail:'驱动把数据从客户端拷到服务端 mmap 区；<b>一次拷贝</b>是 Binder 比 socket 快的关键。' },
      { label:'服务端收包并分发', comps:['copy','slib','stub'], links:['e2','i4'], conns:[2], detail:'IPCThreadState 取出事务，按 code 找到 <b>onTransact</b>，业务在这里执行。' },
      { label:'结果沿原路逐层回传', comps:['stub','proxy'], links:['e3'], conns:[3], detail:'reply 经驱动回客户端，再经 libbinder → JNI → Java 返回；异常会以 RemoteException 抛出。' }
    ]
  },

  /* ============ 第五章 窗口系统 WMS ============ */

  's5-01': {
    title: '窗口系统全景：一个 Window 从哪来到哪去',
    sub: '应用进程画内容 → system_server 管窗口 → SurfaceFlinger 合成上屏。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'act', n:'Activity / PhoneWindow', s:'一个 Activity 一个 Window' },
        { k:'vri', n:'ViewRootImpl', s:'View 树与系统的桥' },
        { k:'draw', n:'View 树绘制', s:'measure / layout / draw' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS 所在进程', comps:[
        { k:'wms', n:'WMS', s:'窗口增删与层级' },
        { k:'ws', n:'WindowState', s:'一个窗口一份状态' },
        { k:'session', n:'Session', s:'每个应用一条 Binder 会话' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立 native 进程', comps:[
        { k:'layer', n:'Layer', s:'对应一块 Surface' },
        { k:'comp', n:'合成与送显', s:'HWC / GPU' }
      ]}
    ],
    links: [
      { id:'i1', from:'act', to:'vri', internal:true },
      { id:'i2', from:'vri', to:'draw', internal:true },
      { id:'e1', from:'vri', to:'session', num:1, label:'addToDisplay' },
      { id:'i3', from:'session', to:'wms', internal:true },
      { id:'i4', from:'wms', to:'ws', internal:true },
      { id:'e2', from:'ws', to:'layer', num:2, label:'创建 Surface / Layer' },
      { id:'e3', from:'draw', to:'layer', num:3, label:'提交 buffer', route:'bottom' },
      { id:'i5', from:'layer', to:'comp', internal:true }
    ],
    steps: [
      { label:'Activity 带来一个 Window', comps:['act','vri'], links:['i1'], detail:'Activity attach 时创建 <b>PhoneWindow</b>；setContentView 只是往里塞 View，此时窗口还没进系统。' },
      { label:'ViewRootImpl 是唯一的桥', comps:['vri','draw'], links:['i2'], detail:'<b>ViewRootImpl</b> 持有 View 树，负责 traversal、输入接收和与 WMS 通信；它不是 View。' },
      { label:'跨进程申请添加窗口', comps:['vri','session'], links:['e1'], conns:[1], detail:'通过 <b>IWindowSession.addToDisplay</b> 把窗口申请发给 system_server；Session 每个应用一条。' },
      { label:'WMS 建 WindowState', comps:['session','wms','ws'], links:['i3','i4'], detail:'WMS 校验 token、算层级，创建 <b>WindowState</b> 记录这个窗口的位置、大小、可见性。' },
      { label:'向 SF 要一块画布', comps:['ws','layer'], links:['e2'], conns:[2], detail:'WMS 通过 SurfaceControl 在 <b>SurfaceFlinger</b> 里建 Layer，应用侧拿到 Surface 才能画。' },
      { label:'应用画完提交 buffer', comps:['draw','layer'], links:['e3'], conns:[3], detail:'View 树绘制结果写进 buffer，<b>queueBuffer</b> 交给 SF；这一步不经过 WMS。' },
      { label:'SF 合成并送显', comps:['layer','comp'], links:['i5'], detail:'SF 把所有 Layer 合成一帧交给显示；<b>窗口能不能看见由 WMS 决定，画出来由 SF 决定</b>。' }
    ]
  },

  's5-05': {
    title: '窗口添加（App 层）：请求是怎么发出去的',
    sub: 'WindowManagerGlobal → ViewRootImpl → Session → WMS；参数在这一侧组装。',
    groups: [
      { key:'app', name:'应用进程', sub:'App 主线程', comps:[
        { k:'add', n:'WindowManager.addView', s:'入口' },
        { k:'glob', n:'WindowManagerGlobal', s:'进程内单例，存三张表' },
        { k:'vri', n:'ViewRootImpl', s:'setView 发起申请' },
        { k:'lp', n:'LayoutParams', s:'type / flags / token' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS', comps:[
        { k:'session', n:'Session', s:'Binder 会话' },
        { k:'wms', n:'WMS.addWindow', s:'校验并落库' }
      ]}
    ],
    links: [
      { id:'i1', from:'add', to:'glob', internal:true },
      { id:'i2', from:'glob', to:'vri', internal:true },
      { id:'i3', from:'lp', to:'vri', internal:true },
      { id:'e1', from:'vri', to:'session', num:1, label:'addToDisplayAsUser' },
      { id:'i4', from:'session', to:'wms', internal:true },
      { id:'e2', from:'wms', to:'vri', num:2, label:'返回结果码', reverse:true }
    ],
    steps: [
      { label:'addView 只是入口', comps:['add','glob'], links:['i1'], detail:'WindowManagerImpl 把活儿全交给 <b>WindowManagerGlobal</b>，它是进程内单例。' },
      { label:'Global 维护三张表', comps:['glob','vri'], links:['i2'], detail:'mViews / mRoots / mParams 三个 ArrayList 一一对应；<b>重复 addView 会抛异常</b>。' },
      { label:'LayoutParams 决定窗口性质', comps:['lp','vri'], links:['i3'], detail:'type 决定层级，flags 决定行为（如是否可触模外），token 决定归属；<b>应用窗口必须带 Activity token</b>。' },
      { label:'ViewRootImpl.setView 发申请', comps:['vri','session'], links:['e1'], conns:[1], detail:'先 <b>requestLayout</b> 保证首帧，再通过 Session 跨进程调 addToDisplayAsUser。' },
      { label:'WMS 校验并接收', comps:['session','wms'], links:['i4'], detail:'WMS 检查 token、type 权限、displayId；不合法直接返回错误码。' },
      { label:'结果码回到应用侧', comps:['wms','vri'], links:['e2'], conns:[2], detail:'返回 <b>ADD_OKAY</b> 之类结果；失败时 ViewRootImpl 抛 WindowManager.BadTokenException。' }
    ]
  },

  's5-06': {
    title: '窗口添加（Server 层）：WMS 收到申请之后',
    sub: '校验 token → 建 WindowState → 算层级 → 触发 relayout，全在 system_server 里。',
    groups: [
      { key:'app', name:'应用进程', sub:'调用者', comps:[
        { k:'caller', n:'ViewRootImpl', s:'带着 token 来申请' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS 内部', comps:[
        { k:'add', n:'WMS.addWindow', s:'入口校验' },
        { k:'token', n:'WindowToken', s:'窗口归属凭据' },
        { k:'ws', n:'WindowState', s:'新建窗口状态' },
        { k:'layer', n:'层级计算', s:'assignLayer / mBaseLayer' },
        { k:'relayout', n:'relayoutWindow', s:'算 frame 并给 Surface' }
      ]}
    ],
    links: [
      { id:'e1', from:'caller', to:'add', num:1, label:'addToDisplay' },
      { id:'i1', from:'add', to:'token', internal:true },
      { id:'i2', from:'token', to:'ws', internal:true },
      { id:'i3', from:'ws', to:'layer', internal:true },
      { id:'i4', from:'layer', to:'relayout', internal:true },
      { id:'e2', from:'relayout', to:'caller', num:2, label:'回 frame 与 Surface', reverse:true }
    ],
    steps: [
      { label:'请求到达 WMS.addWindow', comps:['caller','add'], links:['e1'], conns:[1], detail:'跨进程进来后先做<b>权限与 type 校验</b>：系统窗口类型需要 INTERNAL_SYSTEM_WINDOW。' },
      { label:'解析 token 归属', comps:['add','token'], links:['i1'], detail:'按 token 找 <b>WindowToken</b>；找不到就是 BadTokenException，这也是悬浮窗最常踩的坑。' },
      { label:'创建 WindowState', comps:['token','ws'], links:['i2'], detail:'一个窗口一份 <b>WindowState</b>，记录 frame、可见性、动画状态、所属 DisplayContent。' },
      { label:'计算基础层级', comps:['ws','layer'], links:['i3'], detail:'按 type 查表得到 <b>mBaseLayer</b>，同类型再按添加顺序排；层级决定谁盖住谁。' },
      { label:'触发 relayout 给画布', comps:['layer','relayout'], links:['i4'], detail:'relayout 计算实际 frame，并通过 SurfaceControl 把 <b>Surface</b> 交回应用。' },
      { label:'结果回应用侧', comps:['relayout','caller'], links:['e2'], conns:[2], detail:'应用拿到 frame 和 Surface 后才能开始画第一帧；<b>没有 Surface 就没有画面</b>。' }
    ]
  },

  's5-07': {
    title: 'relayout：窗口的位置和大小是谁算的',
    sub: '应用报请求尺寸，WMS 按显示区域与策略裁定，再回 frame 与 Surface。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'trav', n:'performTraversals', s:'每次 traversal 调一次' },
        { k:'req', n:'请求尺寸', s:'measure 得到的宽高' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS', comps:[
        { k:'rel', n:'relayoutWindow', s:'入口' },
        { k:'policy', n:'布局策略', s:'状态栏 / 刘海 / insets' },
        { k:'frame', n:'计算 frame', s:'最终位置与大小' },
        { k:'sc', n:'SurfaceControl', s:'创建 / 更新画布' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'layer', n:'Layer', s:'真正的图层' }
      ]}
    ],
    links: [
      { id:'i1', from:'trav', to:'req', internal:true },
      { id:'e1', from:'req', to:'rel', num:1, label:'relayout 请求' },
      { id:'i2', from:'rel', to:'policy', internal:true },
      { id:'i3', from:'policy', to:'frame', internal:true },
      { id:'i4', from:'frame', to:'sc', internal:true },
      { id:'e2', from:'sc', to:'layer', num:2, label:'建 / 改图层' },
      { id:'e3', from:'frame', to:'trav', num:3, label:'回 frame + Surface', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'应用先量一遍再报数', comps:['trav','req'], links:['i1'], detail:'performTraversals 先 measure 得到期望尺寸，<b>这只是请求，不是最终结果</b>。' },
      { label:'跨进程调 relayoutWindow', comps:['req','rel'], links:['e1'], conns:[1], detail:'把请求宽高、flags、可见性一起交给 WMS；这是窗口链路里最频繁的一次 IPC。' },
      { label:'WMS 按策略裁定', comps:['rel','policy'], links:['i2'], detail:'扣掉状态栏、导航栏、刘海与 insets，再考虑分屏 / 自由窗口边界。' },
      { label:'算出最终 frame', comps:['policy','frame'], links:['i3'], detail:'<b>frame 由 WMS 说了算</b>；应用 measure 再大也会被裁到可用区域。' },
      { label:'更新 Surface', comps:['frame','sc','layer'], links:['i4','e2'], conns:[2], detail:'尺寸变化时通过 SurfaceControl 改 Layer 的 buffer 尺寸；旧 buffer 会被丢弃重画。' },
      { label:'frame 与 Surface 回应用', comps:['frame','trav'], links:['e3'], conns:[3], detail:'应用按回来的 frame 再 layout / draw；<b>一次 relayout 可能触发第二轮 measure</b>。' }
    ]
  },

  's5-08': {
    title: 'finishDraw：这一帧什么时候才算画完',
    sub: '应用画完 → 通知 WMS → 等 VSYNC → SF 合成上屏，四段责任分清。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'draw', n:'View 树 draw', s:'录制绘制指令' },
        { k:'rt', n:'RenderThread', s:'真正出 buffer' },
        { k:'finish', n:'finishDrawing', s:'告诉 WMS 画完了' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS', comps:[
        { k:'wms', n:'WMS.finishDrawing', s:'标记窗口已绘制' },
        { k:'show', n:'可见性判定', s:'可以显示 / 撤启动窗' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'vsync', n:'VSYNC 调度', s:'按节拍唤醒' },
        { k:'comp', n:'合成一帧', s:'HWC / GPU' },
        { k:'disp', n:'送显', s:'present fence' }
      ]}
    ],
    links: [
      { id:'i1', from:'draw', to:'rt', internal:true },
      { id:'i2', from:'rt', to:'finish', internal:true },
      { id:'e1', from:'finish', to:'wms', num:1, label:'finishDrawing' },
      { id:'i3', from:'wms', to:'show', internal:true },
      { id:'e2', from:'rt', to:'comp', num:2, label:'queueBuffer', route:'bottom' },
      { id:'i4', from:'vsync', to:'comp', internal:true },
      { id:'i5', from:'comp', to:'disp', internal:true }
    ],
    steps: [
      { label:'draw 只是录指令', comps:['draw','rt'], links:['i1'], detail:'硬件加速下 View.draw 录制成 DisplayList，<b>真正渲染在 RenderThread</b>。' },
      { label:'RenderThread 出 buffer', comps:['rt','finish'], links:['i2'], detail:'渲染完 queueBuffer；此时内容已在 buffer 里，但屏幕上还没显示。' },
      { label:'通知 WMS 画完了', comps:['finish','wms'], links:['e1'], conns:[1], detail:'<b>finishDrawing</b> 告诉 WMS 这个窗口有内容了，WMS 才敢把它标为可见、撤掉启动窗。' },
      { label:'WMS 更新可见性', comps:['wms','show'], links:['i3'], detail:'首帧完成是 <b>Displayed</b> 时间的判定点之一；启动窗口在这之后才移除。' },
      { label:'buffer 交给 SF 等合成', comps:['rt','comp','vsync'], links:['e2','i4'], conns:[2], detail:'SF 按 <b>VSYNC</b> 节拍取 buffer 合成；画完到看见之间还隔着一到两帧。' },
      { label:'合成后送显', comps:['comp','disp'], links:['i5'], detail:'present fence  signaled 才是真正上屏；<b>“画完”不等于“看见”</b>。' }
    ]
  },

  's5-09': {
    title: 'prepareSurface：窗口的第一块画布从哪来',
    sub: 'WMS 通过 SurfaceControl 向 SF 申请 Layer，再把 Surface 交回应用。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'vri', n:'ViewRootImpl', s:'持有 Surface' },
        { k:'canvas', n:'Canvas / EGL', s:'往 Surface 上画' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS', comps:[
        { k:'ws', n:'WindowState', s:'窗口状态' },
        { k:'animator', n:'WindowStateAnimator', s:'createSurfaceLocked' },
        { k:'sc', n:'SurfaceControl', s:'图层句柄' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'create', n:'createLayer', s:'建图层' },
        { k:'bq', n:'BufferQueue', s:'生产者 / 消费者' }
      ]}
    ],
    links: [
      { id:'i1', from:'ws', to:'animator', internal:true },
      { id:'i2', from:'animator', to:'sc', internal:true },
      { id:'e1', from:'sc', to:'create', num:1, label:'createLayer' },
      { id:'i3', from:'create', to:'bq', internal:true },
      { id:'e2', from:'bq', to:'vri', num:2, label:'Surface 回传', reverse:true, route:'bottom' },
      { id:'i4', from:'vri', to:'canvas', internal:true },
      { id:'e3', from:'canvas', to:'bq', num:3, label:'dequeue / queue buffer', route:'bottom' }
    ],
    steps: [
      { label:'WindowState 需要一块画布', comps:['ws','animator'], links:['i1'], detail:'窗口要显示，必须先有 Surface；<b>WindowStateAnimator</b> 负责创建与销毁。' },
      { label:'创建 SurfaceControl', comps:['animator','sc'], links:['i2'], detail:'SurfaceControl 是<b>图层的句柄</b>，持有它才能改位置、层级、透明度。' },
      { label:'跨进程向 SF 建 Layer', comps:['sc','create'], links:['e1'], conns:[1], detail:'SF 里 <b>createLayer</b> 建出真正的图层，并挂到对应层级树上。' },
      { label:'Layer 自带 BufferQueue', comps:['create','bq'], links:['i3'], detail:'BufferQueue 一端是生产者（应用），一端是消费者（SF）；<b>buffer 在这里流转</b>。' },
      { label:'Surface 交回应用', comps:['bq','vri'], links:['e2'], conns:[2], detail:'应用侧拿到的 Surface 就是 BufferQueue 的生产端；没有它 Canvas 无处可画。' },
      { label:'应用开始画并提交', comps:['vri','canvas','bq'], links:['i4','e3'], conns:[3], detail:'dequeueBuffer 拿一块、画完 queueBuffer 还回去；<b>dequeue 阻塞就是背压</b>。' }
    ]
  },

  's5-20': {
    title: 'Activity 启动：App 层怎么跨进程发起请求',
    sub: 'Instrumentation → ATMS/AMS → 进程选择 → Zygote fork → 新进程 attach。',
    groups: [
      { key:'app', name:'发起方进程', sub:'Launcher / 当前 App', comps:[
        { k:'start', n:'startActivity', s:'入口' },
        { k:'inst', n:'Instrumentation', s:'execStartActivity' }
      ]},
      { key:'sys', name:'system_server', sub:'ATMS / AMS', comps:[
        { k:'atms', n:'ActivityTaskManager', s:'解析 Intent 与栈' },
        { k:'starter', n:'ActivityStarter', s:'决策复用还是新建' },
        { k:'proc', n:'进程选择', s:'ProcessRecord / 是否需要 fork' }
      ]},
      { key:'zy', name:'zygote 进程', sub:'fork 发起方', comps:[
        { k:'fork', n:'fork 子进程', s:'socket 请求触发' }
      ]},
      { key:'new', name:'新 App 进程', sub:'目标应用', comps:[
        { k:'at', n:'ActivityThread.main', s:'新进程入口' },
        { k:'attach', n:'attachApplication', s:'回 AMS 报到' }
      ]}
    ],
    links: [
      { id:'i1', from:'start', to:'inst', internal:true },
      { id:'e1', from:'inst', to:'atms', num:1, label:'跨进程 startActivity' },
      { id:'i2', from:'atms', to:'starter', internal:true },
      { id:'i3', from:'starter', to:'proc', internal:true },
      { id:'e2', from:'proc', to:'fork', num:2, label:'socket 请求 fork' },
      { id:'e3', from:'fork', to:'at', num:3, label:'子进程启动', route:'bottom' },
      { id:'i4', from:'at', to:'attach', internal:true },
      { id:'e4', from:'attach', to:'proc', num:4, label:'attachApplication', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'startActivity 交给 Instrumentation', comps:['start','inst'], links:['i1'], detail:'Activity.startActivity 最终走 <b>Instrumentation.execStartActivity</b>，这里可以做统一拦截。' },
      { label:'跨进程到 ATMS', comps:['inst','atms'], links:['e1'], conns:[1], detail:'Android 10 之后 Activity 相关逻辑在 <b>ActivityTaskManagerService</b>，仍在 system_server 进程。' },
      { label:'ActivityStarter 做三道决策', comps:['atms','starter'], links:['i2'], detail:'解析 Intent、选任务栈、判断复用还是新建；<b>launchMode 与 flags 在这一步生效</b>。' },
      { label:'决定要不要新进程', comps:['starter','proc'], links:['i3'], detail:'按 processName 与 uid 找 ProcessRecord；已存在就复用，不存在才 fork。' },
      { label:'向 zygote 请求 fork', comps:['proc','fork'], links:['e2'], conns:[2], detail:'走的是 <b>socket 而不是 Binder</b>，因为 fork 要求单线程环境。' },
      { label:'新进程从 ActivityThread.main 起跑', comps:['fork','at'], links:['e3'], conns:[3], detail:'子进程执行 <b>ActivityThread.main</b>，建主线程 Looper，然后向 AMS 报到。' },
      { label:'attachApplication 回到系统', comps:['at','attach','proc'], links:['i4','e4'], conns:[4], detail:'AMS 收到 attach 后才把 Activity 记录下发，新进程开始创建 Application 与 Activity。' }
    ]
  },

  's5-22': {
    title: 'Activity 暂停：窗口从可见到不可见的那一步',
    sub: 'ATMS 调度 → 旧进程 onPause → WMS 改可见性 → SF 图层不再参与合成。',
    groups: [
      { key:'sys', name:'system_server', sub:'ATMS / WMS', comps:[
        { k:'atms', n:'ActivityTaskManager', s:'调度暂停' },
        { k:'rec', n:'ActivityRecord', s:'状态机推进' },
        { k:'wms', n:'WMS 可见性', s:'窗口是否可见' }
      ]},
      { key:'old', name:'旧 App 进程', sub:'被暂停的一方', comps:[
        { k:'pause', n:'performPauseActivity', s:'主线程执行' },
        { k:'cb', n:'Activity.onPause', s:'业务回调' },
        { k:'stop', n:'onStop（稍后）', s:'完全不可见才调' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'layer', n:'Layer 可见性', s:'不再合成 / 释放' }
      ]}
    ],
    links: [
      { id:'i1', from:'atms', to:'rec', internal:true },
      { id:'e1', from:'rec', to:'pause', num:1, label:'schedulePauseActivity' },
      { id:'i2', from:'pause', to:'cb', internal:true },
      { id:'e2', from:'pause', to:'rec', num:2, label:'activityPaused 回执', reverse:true },
      { id:'i3', from:'rec', to:'wms', internal:true },
      { id:'e3', from:'wms', to:'layer', num:3, label:'更新图层可见性' },
      { id:'i4', from:'cb', to:'stop', internal:true }
    ],
    steps: [
      { label:'ATMS 决定暂停旧页', comps:['atms','rec'], links:['i1'], detail:'新页要前台，旧页必须先让位；<b>ActivityRecord</b> 推进状态机。' },
      { label:'跨进程通知旧进程', comps:['rec','pause'], links:['e1'], conns:[1], detail:'通过 ApplicationThread 下发 <b>schedulePauseActivity</b>，在旧进程主线程执行。' },
      { label:'业务 onPause 被调用', comps:['pause','cb'], links:['i2'], detail:'onPause 要<b>快</b>：它是同步阻塞新页启动的一环，耗时直接拖慢切换。' },
      { label:'旧进程回执 activityPaused', comps:['pause','rec'], links:['e2'], conns:[2], detail:'回执到了 ATMS 才继续推进；<b>不回执就会等到超时</b>（500ms 级别）。' },
      { label:'WMS 改窗口可见性', comps:['rec','wms','layer'], links:['i3','e3'], conns:[3], detail:'窗口不可见后，SF 侧图层不再参与合成，甚至释放 buffer 省内存。' },
      { label:'完全不可见才走 onStop', comps:['cb','stop'], links:['i4'], detail:'被半透明页盖住时只 onPause 不 onStop；<b>onStop 不代表进程被杀</b>。' }
    ]
  },

  's5-23': {
    title: 'resume：新窗口什么时候真正出现在用户面前',
    sub: 'ATMS resume → 新进程 onCreate/onResume → 加窗口 → 首帧 → Displayed。',
    groups: [
      { key:'sys', name:'system_server', sub:'ATMS / WMS', comps:[
        { k:'resume', n:'realStartActivityLocked', s:'下发启动' },
        { k:'wms', n:'WMS', s:'加窗口 / 启动窗' },
        { k:'disp', n:'Displayed 判定', s:'首帧完成' }
      ]},
      { key:'app', name:'新 App 进程', sub:'目标应用', comps:[
        { k:'launch', n:'handleLaunchActivity', s:'主线程' },
        { k:'create', n:'onCreate / setContentView', s:'建 View 树' },
        { k:'res', n:'onResume', s:'进入前台' },
        { k:'vri', n:'ViewRootImpl 首帧', s:'traversal + draw' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'comp', n:'合成上屏', s:'真正可见' }
      ]}
    ],
    links: [
      { id:'e1', from:'resume', to:'launch', num:1, label:'scheduleLaunchActivity' },
      { id:'i1', from:'launch', to:'create', internal:true },
      { id:'i2', from:'create', to:'res', internal:true },
      { id:'e2', from:'vri', to:'wms', num:2, label:'addWindow / relayout', reverse:true },
      { id:'i3', from:'res', to:'vri', internal:true },
      { id:'e3', from:'vri', to:'comp', num:3, label:'首帧 buffer', route:'bottom' },
      { id:'e4', from:'comp', to:'disp', num:4, label:'首帧完成回执', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'ATMS 下发启动事务', comps:['resume','launch'], links:['e1'], conns:[1], detail:'<b>ClientTransaction</b> 把 LaunchActivityItem 发到新进程；这一步才是真正“开始创建”。' },
      { label:'创建 Activity 与 View 树', comps:['launch','create'], links:['i1'], detail:'反射创建 Activity、attach、onCreate；<b>setContentView 只是建 View 树，还没有窗口</b>。' },
      { label:'onResume 进入前台', comps:['create','res'], links:['i2'], detail:'onResume 后 Activity 状态为 RESUMED，但<b>此时屏幕上可能还是启动窗</b>。' },
      { label:'加窗口并要 Surface', comps:['res','vri','wms'], links:['i3','e2'], conns:[2], detail:'ViewRootImpl 通过 Session 加窗口、relayout 拿 Surface；WMS 这时才把窗口纳入管理。' },
      { label:'首帧 buffer 交给 SF', comps:['vri','comp'], links:['e3'], conns:[3], detail:'第一次 traversal 画完 queueBuffer，SF 合成后用户才看到真实内容。' },
      { label:'Displayed 时间落定', comps:['comp','disp'], links:['e4'], conns:[4], detail:'WMS 收到首帧完成后打 <b>Displayed</b> 日志并撤启动窗；这就是冷启动耗时的官方口径。' }
    ]
  },

  's5-27': {
    title: 'Activity 的窗口是怎么加进去的',
    sub: 'Activity attach → PhoneWindow → WindowManager.addView → WMS，token 是关键。',
    groups: [
      { key:'app', name:'应用进程', sub:'App 主线程', comps:[
        { k:'attach', n:'Activity.attach', s:'建 PhoneWindow' },
        { k:'wm', n:'WindowManager', s:'Activity 持有' },
        { k:'decor', n:'DecorView', s:'窗口根 View' },
        { k:'token', n:'Activity token', s:'归属凭据' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS', comps:[
        { k:'session', n:'Session', s:'Binder 会话' },
        { k:'add', n:'addWindow', s:'校验 token' },
        { k:'ws', n:'WindowState', s:'窗口状态' }
      ]}
    ],
    links: [
      { id:'i1', from:'attach', to:'wm', internal:true },
      { id:'i2', from:'wm', to:'decor', internal:true },
      { id:'i3', from:'token', to:'decor', internal:true },
      { id:'e1', from:'decor', to:'session', num:1, label:'addView → addToDisplay' },
      { id:'i4', from:'session', to:'add', internal:true },
      { id:'i5', from:'add', to:'ws', internal:true },
      { id:'e2', from:'add', to:'decor', num:2, label:'返回结果', reverse:true }
    ],
    steps: [
      { label:'attach 时就备好 Window', comps:['attach','wm'], links:['i1'], detail:'Activity.attach 创建 <b>PhoneWindow</b> 并绑定 WindowManager；此时窗口还没进 WMS。' },
      { label:'DecorView 是窗口根', comps:['wm','decor'], links:['i2'], detail:'setContentView 把布局塞进 DecorView；<b>一个 Window 对应一个 DecorView</b>。' },
      { label:'token 决定窗口归属', comps:['token','decor'], links:['i3'], detail:'Activity 窗口的 token 就是 ActivityRecord 的凭据；<b>没有它 WMS 不认</b>。' },
      { label:'resume 前后才真正 addView', comps:['decor','session'], links:['e1'], conns:[1], detail:'handleResumeActivity 里调 <b>WindowManager.addView</b>，跨进程到 WMS；所以 onCreate 里拿不到窗口尺寸。' },
      { label:'WMS 校验并建状态', comps:['session','add','ws'], links:['i4','i5'], detail:'按 token 找 WindowToken，建 WindowState，算层级。' },
      { label:'结果回来后开始首帧', comps:['add','decor'], links:['e2'], conns:[2], detail:'addView 成功才 requestLayout 走首帧；失败会抛 BadTokenException。' }
    ]
  },

  /* ============ 第八章 HAL 与图形栈 ============ */

  's8-01': {
    title: 'HAL 为什么非要加一层：以相机为例',
    sub: 'App → cameraserver → Camera HAL → 内核驱动；每层职责与失败点都不同。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'api', n:'CameraManager', s:'openCamera 等 Java API' }
      ]},
      { key:'cs', name:'cameraserver', sub:'独立 native 进程', comps:[
        { k:'svc', n:'CameraService', s:'权限 / 会话管理' },
        { k:'vintf', n:'VINTF 清单', s:'查本机注册的 HAL' }
      ]},
      { key:'hal', name:'Camera HAL 进程', sub:'vendor 侧实现', comps:[
        { k:'impl', n:'厂商 HAL 实现', s:'provider@2.x / AIDL' },
        { k:'ioctl', n:'ioctl / sysfs', s:'操作驱动的入口' }
      ]},
      { key:'k', name:'内核', sub:'驱动层', comps:[
        { k:'drv', n:'相机驱动 / ISP', s:'真正碰硬件' }
      ]}
    ],
    links: [
      { id:'e1', from:'api', to:'svc', num:1, label:'Binder 找系统服务' },
      { id:'i1', from:'svc', to:'vintf', internal:true },
      { id:'e2', from:'svc', to:'impl', num:2, label:'按名 + 版本取 HAL' },
      { id:'i2', from:'impl', to:'ioctl', internal:true },
      { id:'e3', from:'ioctl', to:'drv', num:3, label:'ioctl 进驱动' },
      { id:'e4', from:'drv', to:'api', num:4, label:'数据反向回流', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'App 调的是 Java API', comps:['api','svc'], links:['e1'], conns:[1], detail:'CameraManager.openCamera 通过 <b>Binder</b> 找到 cameraserver；应用永远不直接碰 HAL。' },
      { label:'系统服务按清单找 HAL', comps:['svc','vintf'], links:['i1'], detail:'cameraserver 通过 <b>VINTF 清单</b>查到本机注册的 camera HAL 名称，再按名取接口。' },
      { label:'取接口带版本号', comps:['svc','impl'], links:['e2'], conns:[2], detail:'如 <b>android.hardware.camera.provider@2.4</b>；版本不匹配直接失败，<b>不会静默降级</b>。' },
      { label:'HAL 实现往下调驱动', comps:['impl','ioctl','drv'], links:['i2','e3'], conns:[3], detail:'厂商实现通过 ioctl、sysfs 或私有通道操作内核驱动；<b>这一步开始才真正碰硬件</b>。' },
      { label:'数据反向流回应用', comps:['drv','api'], links:['e4'], conns:[4], detail:'驱动中断 → HAL 回调 → 系统服务 → Binder → App；每层都可能做缓冲、格式转换或权限检查。' },
      { label:'开机先做清单校验', comps:['vintf'], links:[], detail:'启动早期用 VINTF 比对「设备提供什么」和「系统需要什么」，缺了直接启动失败，<b>避免运行到一半才崩</b>。' }
    ]
  },

  's8-10': {
    title: 'AIDL 做 HAL：契约、冻结、注册、查找',
    sub: 'system 侧客户端 ↔ vendor 侧 HAL 进程；@VintfStability + 版本冻结是稳定边界。',
    groups: [
      { key:'sys', name:'system 侧进程', sub:'framework / 系统服务', comps:[
        { k:'aidl', n:'.aidl + @VintfStability', s:'接口契约' },
        { k:'freeze', n:'aidl_api 冻结', s:'版本快照，只升不改' },
        { k:'client', n:'waitForService', s:'AServiceManager 等就绪' }
      ]},
      { key:'hal', name:'HAL 进程', sub:'vendor 侧独立进程', comps:[
        { k:'bn', n:'BnFoo 子类', s:'实现各方法' },
        { k:'reg', n:'addService', s:'名字：包名.IFoo/default' },
        { k:'rc', n:'init.rc + SELinux', s:'进程与权限配置' }
      ]},
      { key:'vintf', name:'VINTF 清单', sub:'设备 / 系统两份', comps:[
        { k:'manifest', n:'manifest 声明', s:'实例 + 版本' }
      ]}
    ],
    links: [
      { id:'i1', from:'aidl', to:'freeze', internal:true },
      { id:'i2', from:'bn', to:'reg', internal:true },
      { id:'i3', from:'rc', to:'bn', internal:true },
      { id:'e1', from:'client', to:'reg', num:1, label:'按名查找服务' },
      { id:'e2', from:'reg', to:'client', num:2, label:'返回代理', reverse:true },
      { id:'e3', from:'manifest', to:'client', num:3, label:'清单校验可见性', reverse:true }
    ],
    steps: [
      { label:'写 .aidl 并加稳定性注解', comps:['aidl'], links:[], detail:'定义 package 与 interface，加 <b>@VintfStability</b>；这是跨 system/vendor 边界的承诺。' },
      { label:'生成并冻结接口', comps:['aidl','freeze'], links:['i1'], detail:'编译后把当前版本拷进 <b>aidl_api/包名/版本</b> 冻结；后续改动只能升版本，不能改旧签名。' },
      { label:'实现服务端并注册', comps:['bn','reg'], links:['i2'], detail:'继承 <b>BnFoo</b> 实现方法，用 <b>AServiceManager_addService</b> 注册，名字形如 包名.IFoo/default。' },
      { label:'客户端按名等待服务', comps:['client','reg'], links:['e1','e2'], conns:[1,2], detail:'用 <b>AServiceManager_waitForService</b> 等就绪再拿代理，避免开机竞态；拿到的是跨进程代理。' },
      { label:'init 与 SELinux 照配', comps:['rc','bn'], links:['i3'], detail:'服务仍是<b>独立进程</b>；init.rc 与策略配置逻辑与 HIDL 版一致，只是域和标签名不同。' },
      { label:'VINTF 清单必须声明', comps:['manifest','client'], links:['e3'], conns:[3], detail:'manifest 里声明该 AIDL HAL 的<b>实例与版本</b>；不声明 system 侧校验就发现不了它。' }
    ]
  },

  's8-19': {
    title: 'VSYNC：从硬件中断到应用回调',
    sub: '硬件 VSYNC → SF Scheduler/EventThread → App Choreographer；四段延迟各有责任人。',
    groups: [
      { key:'hw', name:'显示硬件 / 驱动', sub:'内核侧', comps:[
        { k:'vsync', n:'硬件 VSYNC', s:'按刷新率产生中断' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立 native 进程', comps:[
        { k:'sched', n:'Scheduler', s:'接收硬件 VSYNC' },
        { k:'disp', n:'VSyncDispatch', s:'按相位偏移预约' },
        { k:'et', n:'EventThread', s:'分发给订阅者' }
      ]},
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'chor', n:'Choreographer', s:'收 app 相位 VSYNC' },
        { k:'main', n:'主线程消息队列', s:'排队执行回调' },
        { k:'draw', n:'开始绘制', s:'traversal' }
      ]}
    ],
    links: [
      { id:'e1', from:'vsync', to:'sched', num:1, label:'硬件中断上报' },
      { id:'i1', from:'sched', to:'disp', internal:true },
      { id:'i2', from:'disp', to:'et', internal:true },
      { id:'e2', from:'et', to:'chor', num:2, label:'VSYNC 送达应用' },
      { id:'i3', from:'chor', to:'main', internal:true },
      { id:'i4', from:'main', to:'draw', internal:true }
    ],
    steps: [
      { label:'先看硬件间隔稳不稳', comps:['vsync'], links:[], detail:'trace 里相邻硬件 VSYNC 间隔抖动大，问题在<b>硬件或驱动层</b>，往上查白费功夫。' },
      { label:'中断进 SF Scheduler', comps:['vsync','sched'], links:['e1'], conns:[1], detail:'硬件 VSYNC 上报给 <b>Scheduler</b>；这是整条分发链的源头。' },
      { label:'按相位偏移预约', comps:['sched','disp'], links:['i1'], detail:'App 相位应比硬件 VSYNC <b>提前一个配置偏移</b>；对比两者时间差应等于配置值，不要手改偏移。' },
      { label:'EventThread 分发', comps:['disp','et','chor'], links:['i2','e2'], conns:[2], detail:'VSYNC 产生与送达之间间隔偏大，说明<b>分发链有阻塞</b>，查 EventThread。' },
      { label:'应用主线程排队执行', comps:['chor','main'], links:['i3'], detail:'收到 VSYNC 后回调进主线程队列；<b>队列被占就会晚执行</b>，这段延迟与分发无关。' },
      { label:'开始绘制并复测', comps:['main','draw'], links:['i4'], detail:'定位到具体环节再优化：硬件抖动调驱动、分发延迟查 EventThread、应用延迟查主线程；<b>改完用同一测量点复测</b>。' }
    ]
  },

  /* ============ 第十三章 FDBus / SOA ============ */

  's13-04': {
    title: 'FDBus：域名寻址的分布式总线',
    sub: 'name-server 是前提；服务端 bind 名字、客户端 connect 同名，传输层之下可跨主机。',
    groups: [
      { key:'ns', name:'name-server', sub:'独立进程 · 注册中心', comps:[
        { k:'reg', n:'名字注册表', s:'svc://域.模块.功能' },
        { k:'ls', n:'lssvc 可查', s:'验证注册成功' }
      ]},
      { key:'srv', name:'服务端进程', sub:'libfdbus.so', comps:[
        { k:'bind', n:'server.bind', s:'bind("svc://enjoy")' }
      ]},
      { key:'cli', name:'客户端进程', sub:'libfdbus / JNI', comps:[
        { k:'conn', n:'client.connect', s:'异步连接' },
        { k:'online', n:'onOnline 回调', s:'连上后才能调' }
      ]}
    ],
    links: [
      { id:'e1', from:'bind', to:'reg', num:1, label:'bind 注册名字' },
      { id:'e2', from:'conn', to:'reg', num:2, label:'connect 按名寻址', reverse:true },
      { id:'e3', from:'reg', to:'online', num:3, label:'地址解析 → 建连' },
      { id:'e4', from:'online', to:'bind', num:4, label:'直连调用', route:'bottom' }
    ],
    steps: [
      { label:'先分清三层', comps:[], links:[], detail:'<b>传输层 / 寻址层 / 调用层</b>：连不上是寻址或传输问题，调不通是契约问题；混在一起排查就会乱改。' },
      { label:'编出三个产物', comps:['bind','conn'], links:[], detail:'fdbus-master 的 Android.bp 编出 <b>libfdbus.so、libfdbus-jni.so、name-server</b>。' },
      { label:'name-server 先跑起来', comps:['reg'], links:[], detail:'它是整套体系的前提；没有它 bind 与 connect 都无处注册。先命令行手动跑起来验证。' },
      { label:'服务端 bind 一个名字', comps:['bind','reg'], links:['e1'], conns:[1], detail:'<b>server.bind("svc://enjoy")</b>；名字带业务前缀（svc://域.模块.功能），避免撞名。' },
      { label:'客户端 connect 同名', comps:['conn','reg','online'], links:['e2','e3'], conns:[2,3], detail:'connect 是<b>异步</b>的：向 name-server 解析地址、建连，成功后回调 <b>onOnline</b>。' },
      { label:'onOnline 之后才调用', comps:['online','bind'], links:['e4'], conns:[4], detail:'业务调用放在 onOnline 之后，走的是<b>直连通道</b>，不再经过 name-server。' },
      { label:'lssvc 验证注册', comps:['ls','reg'], links:[], detail:'设备上执行 <b>lssvc</b> 看服务列表；看不到就是 bind 没成功，先解决这个再谈调用。' }
    ]
  },

  's13-13': {
    title: 'FDBus 实战：四个回调撑起一次 IPC',
    sub: 'onOnline 建连 / onInvoke 收请求 / onSubscribe 记订阅 / onOffline 清理。',
    groups: [
      { key:'srv', name:'服务端进程', sub:'FdbusServer', comps:[
        { k:'bind', n:'bind("svc://name")', s:'setListener 后注册' },
        { k:'invoke', n:'onInvoke', s:'按 msg.code() 分发' },
        { k:'sub', n:'onSubscribe', s:'记录订阅者' },
        { k:'bc', n:'broadcast', s:'向订阅者推送' }
      ]},
      { key:'ns', name:'name-server', sub:'注册中心', comps:[
        { k:'reg', n:'名字表', s:'寻址用' }
      ]},
      { key:'cli', name:'客户端进程', sub:'FdbusClient', comps:[
        { k:'conn', n:'connect（异步）', s:'setListener 后发起' },
        { k:'online', n:'onOnline', s:'首调 / 订阅放这里' },
        { k:'offline', n:'onOffline', s:'清连接状态' }
      ]}
    ],
    links: [
      { id:'e1', from:'bind', to:'reg', num:1, label:'bind 注册' },
      { id:'e2', from:'conn', to:'reg', num:2, label:'connect 寻址', reverse:true },
      { id:'e3', from:'online', to:'invoke', num:3, label:'请求（code 契约）', route:'bottom' },
      { id:'e4', from:'invoke', to:'online', num:4, label:'reply 回复' },
      { id:'e5', from:'online', to:'sub', num:5, label:'subscribe 订阅', route:'bottom' },
      { id:'e6', from:'bc', to:'online', num:6, label:'事件推送' }
    ],
    steps: [
      { label:'先定 code 契约', comps:['invoke'], links:[], detail:'1=查询、2=控制、3=设置、100=某事件；<b>改 code 等于改协议</b>，要走版本管理。' },
      { label:'服务端构造 + bind', comps:['bind','reg'], links:['e1'], conns:[1], detail:'new FdbusServer → setListener → <b>bind("svc://name")</b>；名字就是客户端要 connect 的名字。' },
      { label:'客户端 setListener + connect', comps:['conn','reg'], links:['e2'], conns:[2], detail:'connect 是<b>异步</b>的，立刻返回不代表连上。' },
      { label:'onOnline 里做首调', comps:['online','invoke'], links:['e3'], conns:[3], detail:'第一次请求或订阅放在 <b>onOnline</b> 回调里，保证连接已建立。' },
      { label:'onInvoke 分发不阻塞', comps:['invoke','online'], links:['e4'], conns:[4], detail:'按 <b>msg.code()</b> 分发；耗时逻辑丢线程池，处理完再 <b>reply</b>，别卡住分发线程。' },
      { label:'订阅与推送', comps:['online','sub','bc'], links:['e5','e6'], conns:[5,6], detail:'客户端 <b>subscribe(newEvent(code))</b>；服务端 onSubscribe 记录，之后 broadcast 推送。' },
      { label:'断开时清理', comps:['offline','bind'], links:[], detail:'<b>onOffline</b> 清连接状态；服务销毁时 unbind + destroy，避免残留注册。' }
    ]
  },

  's13-15': {
    title: 'SOA：按业务能力划服务，按名字解耦',
    sub: '客户端代码里不出现 IP / 端口 / 实现类名；换实现不改客户端才算合格。',
    groups: [
      { key:'ns', name:'服务中心', sub:'name-server', comps:[
        { k:'reg', n:'服务名注册表', s:'名字 → 地址' }
      ]},
      { key:'svc', name:'服务进程', sub:'如车速 / 空调服务', comps:[
        { k:'contract', n:'接口契约', s:'方法 code + 参数 + 事件' },
        { k:'impl', n:'业务实现', s:'可替换的那部分' },
        { k:'bind', n:'bind 注册', s:'早于任何客户端来查' }
      ]},
      { key:'cli', name:'客户端进程', sub:'任意业务方', comps:[
        { k:'conn', n:'connect 服务名', s:'只依赖名字与契约' },
        { k:'guard', n:'超时 / 重试 / 降级', s:'服务不在时的策略' }
      ]}
    ],
    links: [
      { id:'i1', from:'contract', to:'impl', internal:true },
      { id:'e1', from:'bind', to:'reg', num:1, label:'注册服务名' },
      { id:'e2', from:'conn', to:'reg', num:2, label:'按名查找', reverse:true },
      { id:'e3', from:'conn', to:'impl', num:3, label:'按契约调用', route:'bottom' },
      { id:'i2', from:'conn', to:'guard', internal:true }
    ],
    steps: [
      { label:'按业务能力划边界', comps:['impl'], links:[], detail:'摄像头、车速、空调、音频各是一个服务，<b>不是每个进程一个服务</b>；划错等于没解耦。' },
      { label:'契约写进文档并版本化', comps:['contract','impl'], links:['i1'], detail:'服务名 + 方法 code + 参数返回结构 + 事件 code；这是<b>跨团队约定</b>。' },
      { label:'服务端实现并注册', comps:['bind','reg'], links:['e1'], conns:[1], detail:'实现 → bind → 向 name-server 注册；<b>注册要早于任何客户端来查</b>。' },
      { label:'客户端按名调用', comps:['conn','reg','impl'], links:['e2','e3'], conns:[2,3], detail:'connect 服务名 → onOnline 后调用；客户端代码里<b>不出现 IP、端口、实现类名</b>。' },
      { label:'服务不在怎么办', comps:['conn','guard'], links:['i2'], detail:'服务可能没起、挂了、在升级；必须有<b>超时、重试、降级</b>，不能假设服务永远在。' },
      { label:'用可替换性验收', comps:['contract','conn'], links:[], detail:'换掉实现（同一契约）需要改多少客户端代码？<b>答案应该是零</b>；要改就说明契约设计有问题。' }
    ]
  },

  /* ============ 第十六章 QNX ============ */

  's16-04': {
    title: 'QNX 消息四件套：Send / Receive / Reply / 释放',
    sub: '客户端 SEND 阻塞直到服务端 Reply；rcvid 是唯一回复凭据。',
    groups: [
      { key:'cli', name:'客户端进程', sub:'QNX', comps:[
        { k:'attach', n:'ConnectAttach', s:'拿 coid' },
        { k:'send', n:'MsgSend', s:'进入 SEND 阻塞' },
        { k:'detach', n:'ConnectDetach', s:'释放 coid' }
      ]},
      { key:'k', name:'QNX 内核', sub:'procnto 微内核', comps:[
        { k:'copy', n:'消息拷贝', s:'客户端 → 服务端地址空间' },
        { k:'block', n:'阻塞状态管理', s:'SEND / RECEIVE / REPLY' }
      ]},
      { key:'srv', name:'服务端进程', sub:'常驻服务', comps:[
        { k:'chan', n:'ChannelCreate', s:'拿 chid，进程退出即失效' },
        { k:'recv', n:'MsgReceive', s:'拿 rcvid' },
        { k:'reply', n:'MsgReply', s:'错误分支也要回' }
      ]}
    ],
    links: [
      { id:'i1', from:'chan', to:'recv', internal:true },
      { id:'e1', from:'attach', to:'chan', num:1, label:'连到通道拿 coid' },
      { id:'e2', from:'send', to:'copy', num:2, label:'MsgSend 进内核' },
      { id:'e3', from:'copy', to:'recv', num:3, label:'送达并唤醒' },
      { id:'i2', from:'recv', to:'reply', internal:true },
      { id:'e4', from:'reply', to:'send', num:4, label:'MsgReply 解除阻塞', reverse:true, route:'bottom' },
      { id:'i3', from:'copy', to:'block', internal:true }
    ],
    steps: [
      { label:'服务端先建通道', comps:['chan'], links:[], detail:'<b>ChannelCreate(0)</b> 返回 chid；它是服务端入口，<b>进程退出即失效</b>，所以服务必须常驻。' },
      { label:'客户端连到通道', comps:['attach','chan'], links:['e1'], conns:[1], detail:'同进程 ConnectAttach(0,0,chid,_NTO_SIDE_CHANNEL,0)，跨进程带 <b>nd/pid</b>；拿到 <b>coid</b> 才能发消息。' },
      { label:'MsgSend 发请求并阻塞', comps:['send','copy','block'], links:['e2','i3'], conns:[2], detail:'数据拷进服务端地址空间，客户端进入 <b>SEND 阻塞</b>，直到收到回复才返回。' },
      { label:'服务端 MsgReceive 拿凭据', comps:['copy','recv'], links:['e3'], conns:[3], detail:'MsgReceive(chid,…) 阻塞等待，返回 <b>rcvid</b>——唯一能回复该客户端的凭据。' },
      { label:'处理完必须 MsgReply', comps:['recv','reply','send'], links:['i2','e4'], conns:[4], detail:'MsgReply(rcvid,EOK,…) 结束请求；<b>错误分支也要回</b>（非零错误码），否则客户端一直阻塞。' },
      { label:'释放与异常收尾', comps:['detach','chan'], links:[], detail:'客户端 ConnectDetach、服务端 ChannelDestroy；服务端崩溃时<b>内核自动解除所有等待者</b>并返回错误，不会死等。' }
    ]
  },

  's16-06': {
    title: 'name_attach：QNX 版的服务按名查找',
    sub: '名字服务只替换“寻址”这一步；消息传递仍是 MsgSend / MsgReceive / MsgReply。',
    groups: [
      { key:'srv', name:'服务端进程', sub:'QNX 常驻服务', comps:[
        { k:'attach', n:'name_attach', s:'注册名字，返回 chid' },
        { k:'loop', n:'MsgReceive + Reply', s:'照常消息循环' }
      ]},
      { key:'pm', name:'路径管理器', sub:'/dev/name/local', comps:[
        { k:'node', n:'名字节点', s:'ls 能看到即注册成功' }
      ]},
      { key:'cli', name:'客户端进程', sub:'QNX', comps:[
        { k:'open', n:'name_open', s:'按名拿 coid' },
        { k:'send', n:'MsgSend', s:'阻塞等回复' },
        { k:'retry', n:'错误后重开', s:'旧 coid 失效要重新 open' }
      ]}
    ],
    links: [
      { id:'e1', from:'attach', to:'node', num:1, label:'名字挂到 /dev/name' },
      { id:'i1', from:'attach', to:'loop', internal:true },
      { id:'e2', from:'open', to:'node', num:2, label:'按名解析', reverse:true },
      { id:'e3', from:'send', to:'loop', num:3, label:'MsgSend 请求', route:'bottom' },
      { id:'e4', from:'loop', to:'send', num:4, label:'MsgReply 回复' },
      { id:'i2', from:'send', to:'retry', internal:true }
    ],
    steps: [
      { label:'服务端起名字', comps:['attach'], links:[], detail:'<b>name_attach(NULL,"vehicle_speed",0)</b> 返回结构体里带 chid；当 ChannelCreate 的返回值一样用。' },
      { label:'名字挂到路径管理器', comps:['attach','node'], links:['e1'], conns:[1], detail:'执行 <b>ls /dev/name/local</b> 能看到节点，说明注册成功且路径管理器已接上。' },
      { label:'客户端按名找', comps:['open','node'], links:['e2'], conns:[2], detail:'<b>name_open("vehicle_speed",0)</b> 返回 coid，失败返回 -1；替代 ConnectAttach(pid,chid) 的硬编码。' },
      { label:'发消息与回复照旧', comps:['send','loop'], links:['e3','e4'], conns:[3,4], detail:'拿到 coid 后仍是 MsgSend 阻塞等回复；<b>名字服务只替换了寻址这一步</b>。' },
      { label:'服务重启后重开', comps:['retry','open'], links:['i2'], detail:'服务重启会重新注册名字，但旧 coid 已失效，MsgSend 返回错误；<b>捕获错误后重新 name_open</b>。' },
      { label:'收尾释放', comps:['open','attach'], links:[], detail:'客户端 <b>name_close(coid)</b>、服务端 <b>name_detach</b>；长时间运行的服务反复注册不释放会造成名字泄漏。' }
    ]
  },

  's16-19': {
    title: 'QNX 实战：从建服务到跨域打通 Android',
    sub: 'QNX 服务 → 资源路径 / 桥接 → Android 客户端；超时重试在 Android 侧兜底。',
    groups: [
      { key:'qnx', name:'QNX 服务进程', sub:'aarch64le · qcc 编译', comps:[
        { k:'chan', n:'Channel + 消息循环', s:'请求 / 回复结构 + 超时' },
        { k:'resmgr', n:'resmgr_attach', s:'暴露 /dev/xxx' },
        { k:'boot', n:'启动脚本 order', s:'依赖服务先起' }
      ]},
      { key:'bridge', name:'跨域桥接', sub:'host-server / 共享内存', comps:[
        { k:'host', n:'host-server', s:'两侧名字空间互通' },
        { k:'shm', n:'共享内存链路', s:'大数据走这里' }
      ]},
      { key:'and', name:'Android 客户端', sub:'封装层', comps:[
        { k:'wrap', n:'客户端封装', s:'统一接口' },
        { k:'guard', n:'超时与重试', s:'跨域必配' },
        { k:'dbg', n:'pidin / slog2info', s:'QNX 侧定位工具' }
      ]}
    ],
    links: [
      { id:'i1', from:'chan', to:'resmgr', internal:true },
      { id:'e1', from:'resmgr', to:'host', num:1, label:'服务导出跨域' },
      { id:'i2', from:'host', to:'shm', internal:true },
      { id:'e2', from:'wrap', to:'host', num:2, label:'Android 侧连接', reverse:true },
      { id:'e3', from:'wrap', to:'chan', num:3, label:'请求到 QNX 服务', route:'bottom' },
      { id:'i3', from:'wrap', to:'guard', internal:true }
    ],
    steps: [
      { label:'建 QNX 服务', comps:['chan'], links:[], detail:'用 Channel 与消息循环建服务，定义<b>请求/回复结构与超时</b>；这是 QNX 侧的地基。' },
      { label:'注册资源路径', comps:['chan','resmgr'], links:['i1'], detail:'<b>resmgr_attach</b> 暴露 /dev/xxx，处理 open/read/devctl 与权限；上层像操作文件一样用它。' },
      { label:'编译与启动', comps:['boot'], links:[], detail:'qcc 编 <b>aarch64le</b>；启动脚本配 order，确认依赖服务先起。' },
      { label:'打通跨域', comps:['resmgr','host','shm','wrap'], links:['e1','i2','e2'], conns:[1,2], detail:'<b>host-server / 共享内存</b>建链路；Android 侧封装客户端，名字空间两侧互通。' },
      { label:'Android 侧超时重试', comps:['wrap','guard','chan'], links:['i3','e3'], conns:[3], detail:'跨域调用必须做<b>超时与重试</b>；QNX 服务重启时 Android 侧要能自愈。' },
      { label:'调试与量产', comps:['dbg'], links:[], detail:'用 <b>pidin / slog2info / dumper</b> 定位；量产补看门狗、降级与日志回传。' }
    ]
  },

  /* ============ 第十九章 AAOS 启动链 ============ */

  's19-12': {
    title: 'AAOS 启动链的增量：车机与手机差在哪',
    sub: 'init → SystemServer → CarService → CarLauncher 四段；增量是接入，不是重写。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'carrc', n:'init.car.rc', s:'建车机目录' },
        { k:'bootstat', n:'init.bootstat.rc', s:'启动打点' }
      ]},
      { key:'sys', name:'system_server', sub:'SystemServer 进程', comps:[
        { k:'feat', n:'FEATURE_AUTOMOTIVE', s:'车机开关' },
        { k:'helper', n:'CarServiceHelper', s:'固定启动位置拉起' },
        { k:'jni', n:'car-framework-jni', s:'JNI 专线' }
      ]},
      { key:'car', name:'CarService 进程', sub:'独立进程', comps:[
        { k:'icar', n:'ICarImpl', s:'一次构造 30+ 服务' },
        { k:'hal', n:'HAL 绑定', s:'硬失败 + linkToDeath' },
        { k:'name', n:'两个服务名 + 属性', s:'car_service / 启动属性' }
      ]},
      { key:'launcher', name:'CarLauncher', sub:'Zygote fork 的 App', comps:[
        { k:'home', n:'默认 HOME', s:'车机默认桌面' },
        { k:'alldisp', n:'AllDisplays 启动', s:'多屏判定' }
      ]}
    ],
    links: [
      { id:'e1', from:'helper', to:'icar', num:1, label:'bindService 拉起' },
      { id:'i1', from:'feat', to:'helper', internal:true },
      { id:'i2', from:'helper', to:'jni', internal:true },
      { id:'i3', from:'icar', to:'hal', internal:true },
      { id:'e2', from:'name', to:'helper', num:2, label:'连接就绪回执', reverse:true },
      { id:'e3', from:'helper', to:'home', num:3, label:'systemReady 后起 HOME', route:'bottom' },
      { id:'i4', from:'home', to:'alldisp', internal:true }
    ],
    steps: [
      { label:'四段骨架先立住', comps:[], links:[], detail:'<b>init → SystemServer → CarService → Launcher</b>；任何一条增量都能挂到某一段上，回答就不会乱。' },
      { label:'init 段两条', comps:['carrc','bootstat'], links:[], detail:'<b>init.car.rc</b> 建目录、<b>init.bootstat.rc</b> 打点；都用「文件 + 触发器 + 动作」三要素描述。' },
      { label:'SystemServer 段三条', comps:['feat','helper','jni'], links:['i1','i2'], detail:'<b>FEATURE_AUTOMOTIVE</b> 开关、Helper 的启动位置、<b>car-framework-service-jni</b>；位置这点最体现读过代码。' },
      { label:'桥接：独立进程 + bindService', comps:['helper','icar'], links:['e1'], conns:[1], detail:'CarService 是<b>独立进程</b>，由 Helper bindService 拉起；两段 boot phase 里有 car 逻辑。' },
      { label:'CarService 段要点', comps:['icar','hal','name','helper'], links:['i3','e2'], conns:[2], detail:'HAL <b>硬失败不降级</b> + linkToDeath；两个服务名 + 一个启动属性；ICarImpl 一次构造 <b>30+ 服务</b>且顺序有讲究。' },
      { label:'Launcher 段两条', comps:['helper','home','alldisp'], links:['e3','i4'], conns:[3], detail:'<b>AllDisplays</b> 启动、CarLauncher 仍由 <b>Zygote fork</b>；差异只在默认 Launcher 与 display 判定。' },
      { label:'一句判断收尾', comps:[], links:[], detail:'AAOS 的增量集中在「<b>车控能力如何接入既有 Android 体系</b>」，而不是重写启动链。' }
    ]
  },

  /* ============ 第二十章 车载音频 ============ */

  's20-01': {
    title: '车上的声音：从 AudioTrack 到 bus 再到喇叭',
    sub: 'usage 决定路由；AudioFlinger 按 bus 混音；不同 bus 在功放里才汇合。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'track', n:'AudioTrack', s:'写 PCM' },
        { k:'attr', n:'AudioAttributes', s:'usage / contentType' }
      ]},
      { key:'af', name:'audioserver', sub:'AudioFlinger 进程', comps:[
        { k:'mix', n:'按设备混音', s:'同 bus 的流混一起' },
        { k:'bus', n:'bus0_media_out 等', s:'车上设备 = 一条 bus' }
      ]},
      { key:'hal', name:'Audio HAL 进程', sub:'vendor 侧', comps:[
        { k:'write', n:'按设备地址写入', s:'对应硬件通道' },
        { k:'cfg', n:'两份配置文件', s:'policy / car_audio' }
      ]},
      { key:'amp', name:'功放 / 喇叭', sub:'硬件', comps:[
        { k:'merge', n:'功放汇合', s:'多 bus → 物理喇叭' }
      ]}
    ],
    links: [
      { id:'i1', from:'attr', to:'track', internal:true },
      { id:'e1', from:'track', to:'mix', num:1, label:'PCM 写入' },
      { id:'i2', from:'mix', to:'bus', internal:true },
      { id:'e2', from:'bus', to:'write', num:2, label:'混好的数据给 HAL' },
      { id:'i3', from:'cfg', to:'write', internal:true },
      { id:'e3', from:'write', to:'merge', num:3, label:'按通道送功放' }
    ],
    steps: [
      { label:'usage 是路由第一依据', comps:['attr','track'], links:['i1'], detail:'AudioAttributes 的 <b>usage</b> 决定这条流属于哪个 <b>CarAudioContext</b>（路由判定在 CarService 的 CarAudioService）。' },
      { label:'AudioFlinger 按设备混音', comps:['track','mix'], links:['e1'], conns:[1], detail:'目标输出设备相同的流混在一起；车上设备就是某条 <b>bus</b>，如 bus0_media_out。' },
      { label:'混音结果按 bus 分开', comps:['mix','bus'], links:['i2'], detail:'不同 bus 在 AudioFlinger 里<b>始终是分开的</b>；媒体、导航、电话各走各的。' },
      { label:'HAL 按设备地址写入', comps:['bus','write'], links:['e2'], conns:[2], detail:'Audio HAL 收到混好的数据，按设备地址写对应硬件通道；<b>功放拓扑在这里体现</b>。' },
      { label:'两份配置各管一段', comps:['cfg','write'], links:['i3'], detail:'<b>audio_policy_configuration.xml</b> 定义有哪些 bus；<b>car_audio_configuration.xml</b> 定义哪个上下文走哪个设备。' },
      { label:'功放里才汇合', comps:['write','merge'], links:['e3'], conns:[3], detail:'不同 bus 在功放汇到物理喇叭；某一路要独立音效或延时，<b>只能在 HAL/功放侧做</b>。验证：dumpsys audio + tinymix 看每条 bus 电平。' }
    ]
  },

  's20-14': {
    title: '车载音频全链路：五段各查各的',
    sub: 'App → AudioFlinger → Audio HAL → ALSA → QNX/aDSP；每段有自己的 dump 工具。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'track', n:'AudioTrack', s:'焦点与路由起点' }
      ]},
      { key:'af', name:'audioserver', sub:'AudioFlinger', comps:[
        { k:'mix', n:'track / 混音线程', s:'dumpsys media.audio_flinger' }
      ]},
      { key:'hal', name:'Audio HAL 进程', sub:'vendor', comps:[
        { k:'pcm', n:'打开 PCM / 设备', s:'对照 policy 配置' }
      ]},
      { key:'k', name:'内核 ALSA', sub:'Android 侧驱动', comps:[
        { k:'alsa', n:'card / pcm / 增益', s:'/proc/asound · tinymix' }
      ]},
      { key:'qnx', name:'QNX / aDSP', sub:'另一侧系统', comps:[
        { k:'io', n:'io-audio / csd', s:'低延迟 · 音效 · 多音区' }
      ]}
    ],
    links: [
      { id:'e1', from:'track', to:'mix', num:1, label:'PCM 写入' },
      { id:'e2', from:'mix', to:'pcm', num:2, label:'混音数据给 HAL' },
      { id:'e3', from:'pcm', to:'alsa', num:3, label:'写驱动' },
      { id:'e4', from:'alsa', to:'io', num:4, label:'跨域到 DSP', route:'bottom' }
    ],
    steps: [
      { label:'第一段：焦点与路由', comps:['track'], links:[], detail:'<b>dumpsys audio</b> 看焦点栈、设备与路由，先确认声音<b>应该</b>去哪。' },
      { label:'第二段：混音与音轨', comps:['track','mix'], links:['e1'], conns:[1], detail:'<b>dumpsys media.audio_flinger</b> 看 track、线程与输出设备；流有没有进混音器在这里确认。' },
      { label:'第三段：HAL 与配置', comps:['mix','pcm'], links:['e2'], conns:[2], detail:'核对 <b>audio_policy_configuration</b> 与 HAL 实际打开的 PCM/设备是否一致。' },
      { label:'第四段：ALSA 通路', comps:['pcm','alsa'], links:['e3'], conns:[3], detail:'用 <b>/proc/asound、tinymix、amixer</b> 验证 card、pcm、增益与 mute；很多“没声音”是这里被 mute。' },
      { label:'第五段：QNX / aDSP', comps:['alsa','io'], links:['e4'], conns:[4], detail:'查 <b>io-audio / csd</b> 与 DSP 状态；低延迟、音效与多音区处理在这一侧。' }
    ]
  },

  /* ============ 第二十九章 Camera ============ */

  's29-01': {
    title: 'Camera 架构：从摄像头到屏幕经过几层',
    sub: 'Sensor → ISP → Camera HAL → cameraserver → 显示/编码；帧和元数据走不同路。',
    groups: [
      { key:'hw', name:'Sensor / ISP', sub:'硬件', comps:[
        { k:'sensor', n:'Sensor 出帧', s:'按曝光时间输出 raw' },
        { k:'isp', n:'ISP 处理', s:'去噪 / 白平衡 / 色彩' }
      ]},
      { key:'hal', name:'Camera HAL 进程', sub:'vendor 侧', comps:[
        { k:'stream', n:'按 request 配流', s:'输出 YUV / RAW' }
      ]},
      { key:'cs', name:'cameraserver', sub:'独立 native 进程', comps:[
        { k:'session', n:'客户端会话', s:'帧送到对应 Surface' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'comp', n:'合成上屏', s:'或编码器写文件' }
      ]}
    ],
    links: [
      { id:'i1', from:'sensor', to:'isp', internal:true },
      { id:'e1', from:'isp', to:'stream', num:1, label:'帧进 HAL' },
      { id:'e2', from:'stream', to:'session', num:2, label:'帧交 CameraService' },
      { id:'e3', from:'session', to:'comp', num:3, label:'按会话送 Surface' }
    ],
    steps: [
      { label:'Sensor 出帧', comps:['sensor','isp'], links:['i1'], detail:'sensor 按曝光时间输出 raw，驱动把帧送到 <b>ISP</b>；这一段全在硬件与内核侧。' },
      { label:'ISP 处理', comps:['isp'], links:[], detail:'ISP 做<b>去噪、白平衡、色彩校正</b>，输出 YUV 或 RAW；画质问题先查这里。' },
      { label:'HAL 按 request 出流', comps:['isp','stream'], links:['e1'], conns:[1], detail:'Camera HAL 按 request 配置流，把处理好的帧交给 CameraService。' },
      { label:'CameraService 按会话分发', comps:['stream','session'], links:['e2'], conns:[2], detail:'按客户端会话把帧送到对应 <b>Surface</b>；预览、拍照、录像可以是不同的流。' },
      { label:'显示或存盘', comps:['session','comp'], links:['e3'], conns:[3], detail:'SurfaceFlinger 合成上屏，或<b>编码器</b>写入文件；同一帧可以同时走两条路。' }
    ]
  },

  's29-02': {
    title: 'Camera HAL3：request 下去，result 上来',
    sub: '每一帧都是一次请求-结果配对；3A 闭环在 HAL/ISP 侧跑。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'sess', n:'CaptureSession', s:'绑定输出 Surface' },
        { k:'req', n:'CaptureRequest', s:'曝光 / 灵敏度 / 输出流' },
        { k:'cb', n:'onCaptureCompleted', s:'收帧元数据' }
      ]},
      { key:'cs', name:'cameraserver', sub:'独立进程', comps:[
        { k:'dev', n:'Camera3Device', s:'请求队列 / 结果回传' }
      ]},
      { key:'hal', name:'Camera HAL 进程', sub:'vendor 侧', comps:[
        { k:'proc', n:'processCaptureRequest', s:'下给 ISP' },
        { k:'aaa', n:'3A 闭环', s:'AE / AWB / AF 调整' }
      ]},
      { key:'hw', name:'ISP / Sensor', sub:'硬件', comps:[
        { k:'isp', n:'出帧 + 元数据', s:'每帧配对' }
      ]}
    ],
    links: [
      { id:'i1', from:'sess', to:'req', internal:true },
      { id:'e1', from:'req', to:'dev', num:1, label:'request 下发' },
      { id:'e2', from:'dev', to:'proc', num:2, label:'HAL 收请求' },
      { id:'i2', from:'proc', to:'aaa', internal:true },
      { id:'e3', from:'proc', to:'isp', num:3, label:'配置硬件' },
      { id:'e4', from:'isp', to:'cb', num:4, label:'result 逐层回传', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'创建会话', comps:['sess'], links:[], detail:'应用创建 <b>CameraCaptureSession</b>，绑定输出 Surface；会话建好才能发请求。' },
      { label:'按模板构造 request', comps:['sess','req','dev'], links:['i1','e1'], conns:[1], detail:'按模板设置曝光、灵敏度、输出流；<b>每一帧都是一次 request</b>，不是一次开关。' },
      { label:'HAL 处理请求', comps:['dev','proc'], links:['e2'], conns:[2], detail:'Camera3Device 把请求排进队列，HAL 的 <b>processCaptureRequest</b> 逐帧处理。' },
      { label:'3A 闭环调整', comps:['proc','aaa','isp'], links:['i2','e3'], conns:[3], detail:'HAL 把 request 下给 ISP，<b>AE/AWB/AF 闭环</b>在 HAL/ISP 侧跑；应用只看到结果。' },
      { label:'result 带元数据回来', comps:['isp','cb'], links:['e4'], conns:[4], detail:'HAL 回帧与元数据，应用收到 <b>onCaptureCompleted</b>；帧号与 request 一一配对。' },
      { label:'显示 / 存盘 / 调试', comps:['cb'], links:[], detail:'帧送 Surface 显示或编码存盘；<b>元数据用于调试</b>（实际曝光、增益等）。' }
    ]
  },

  's29-08': {
    title: 'Camera 与 Surface：一块 buffer 的循环',
    sub: 'HAL 是生产者、SF 是消费者；BufferQueue 两端跨进程，buffer 靠 gralloc 共享。',
    groups: [
      { key:'hal', name:'Camera HAL 进程', sub:'生产者', comps:[
        { k:'deq', n:'dequeueBuffer', s:'拿一块空 buffer' },
        { k:'write', n:'写入帧数据', s:'ISP 输出直写' },
        { k:'queue', n:'queueBuffer', s:'入队通知消费者' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'消费者', comps:[
        { k:'acq', n:'acquireBuffer', s:'取帧' },
        { k:'comp', n:'按 z 序合成', s:'各图层一起' },
        { k:'rel', n:'releaseBuffer', s:'显示完归还' }
      ]},
      { key:'hwc', name:'HWC / 显示控制器', sub:'硬件', comps:[
        { k:'present', n:'送显', s:'present fence' }
      ]}
    ],
    links: [
      { id:'i1', from:'deq', to:'write', internal:true },
      { id:'i2', from:'write', to:'queue', internal:true },
      { id:'e1', from:'queue', to:'acq', num:1, label:'入队 → 通知消费者' },
      { id:'i3', from:'acq', to:'comp', internal:true },
      { id:'e2', from:'comp', to:'present', num:2, label:'合成结果送显' },
      { id:'i4', from:'comp', to:'rel', internal:true },
      { id:'e3', from:'rel', to:'deq', num:3, label:'buffer 回收复用', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'相机拿 buffer 写帧', comps:['deq','write'], links:['i1'], detail:'HAL 先 <b>dequeueBuffer</b> 拿空 buffer，ISP 输出直写进去；buffer 内存由 <b>gralloc</b> 分配，两进程共享同一块物理内存。' },
      { label:'queueBuffer 入队', comps:['write','queue','acq'], links:['i2','e1'], conns:[1], detail:'入队并通知消费者；<b>BufferQueue 生产端在 HAL 进程、消费端在 SF 进程</b>，跨进程靠 Binder + 共享内存。' },
      { label:'SF 按 z 序合成', comps:['acq','comp'], links:['i3'], detail:'SurfaceFlinger acquireBuffer 取帧，按 <b>z 序</b>和其他图层合成。' },
      { label:'HWC 送显', comps:['comp','present'], links:['e2'], conns:[2], detail:'合成结果交显示控制器；<b>present fence</b> signaled 才是真正上屏。' },
      { label:'buffer 回收复用', comps:['rel','deq'], links:['i4','e3'], conns:[3], detail:'显示完成 <b>releaseBuffer</b> 归还生产端，相机复用；回收链断了就会 dequeue 阻塞、相机丢帧。' }
    ]
  },

  /* ============ 第三十章 BSP ============ */

  's30-03': {
    title: 'BSP 适配：设备树 → 驱动 → HAL → Framework',
    sub: '引脚时钟在设备树，probe 在内核，设备节点给 HAL，最后 dumpsys 验证。',
    groups: [
      { key:'k', name:'内核', sub:'设备树 + 驱动', comps:[
        { k:'dts', n:'设备树', s:'引脚 / 时钟 / 电源 / 复位' },
        { k:'probe', n:'驱动 probe', s:'加载成功 · 无资源冲突' },
        { k:'timing', n:'显示时序', s:'分辨率 / porch / lane 数' }
      ]},
      { key:'hal', name:'HAL 进程', sub:'vendor 侧', comps:[
        { k:'node', n:'拿设备节点', s:'/dev/xxx 打开与配置' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'mode', n:'图层与模式', s:'dumpsys SurfaceFlinger' }
      ]},
      { key:'sys', name:'system_server', sub:'DisplayManager', comps:[
        { k:'dm', n:'dumpsys display', s:'分辨率 / 刷新率验证' }
      ]}
    ],
    links: [
      { id:'i1', from:'dts', to:'probe', internal:true },
      { id:'i2', from:'probe', to:'timing', internal:true },
      { id:'e1', from:'probe', to:'node', num:1, label:'设备节点暴露给 HAL' },
      { id:'e2', from:'node', to:'mode', num:2, label:'HWC 上报模式' },
      { id:'e3', from:'mode', to:'dm', num:3, label:'显示信息上报' }
    ],
    steps: [
      { label:'先对设备树', comps:['dts'], links:[], detail:'确认屏、背光、触控、相机的<b>引脚、时钟、电源、复位</b>配置正确；设备树错了后面全白搭。' },
      { label:'看驱动 probe', comps:['dts','probe'], links:['i1'], detail:'看内核日志确认驱动加载、<b>probe 成功</b>、没有资源冲突；probe 失败常见是时钟或 GPIO 配错。' },
      { label:'HAL 拿设备节点', comps:['probe','node'], links:['e1'], conns:[1], detail:'HAL 是否拿到 <b>/dev 节点</b>、配置是否正确；SELinux 拒绝也会卡在这一步。' },
      { label:'核对显示时序', comps:['timing','node'], links:['i2'], detail:'分辨率、刷新率、<b>porch、lane 数</b>要与屏规格一致；差一点就是花屏或黑屏。' },
      { label:'Framework 验证', comps:['node','mode','dm'], links:['e2','e3'], conns:[2,3], detail:'用 <b>dumpsys display / SurfaceFlinger</b> 确认图层与模式；到这里整条链才算对上。' }
    ]
  },

  /* ============ 第十五章 SurfaceFlinger ============ */

  's15-05': {
    title: 'surfaceflinger 启动：卡在哪条日志就查哪层',
    sub: 'init.rc → 进程 main → onFirstRef → init；composer HAL 没起会一直卡住。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'rc', n:'service surfaceflinger', s:'class core / user / onrestart' }
      ]},
      { key:'sf', name:'SurfaceFlinger 进程', sub:'独立 native 进程', comps:[
        { k:'main', n:'main_surfaceflinger', s:'进程入口' },
        { k:'first', n:'onFirstRef', s:'实例创建后回调' },
        { k:'init2', n:'SF::init', s:'createHWComposer 等' },
        { k:'prop', n:'属性线程', s:'StartPropertySetThread' }
      ]},
      { key:'hal', name:'composer HAL 进程', sub:'vendor 侧', comps:[
        { k:'composer', n:'graphics.composer', s:'SF 的硬依赖' }
      ]}
    ],
    links: [
      { id:'e1', from:'rc', to:'main', num:1, label:'init 拉起进程' },
      { id:'i1', from:'main', to:'first', internal:true },
      { id:'i2', from:'first', to:'init2', internal:true },
      { id:'e2', from:'init2', to:'composer', num:2, label:'取 composer HAL' },
      { id:'i3', from:'init2', to:'prop', internal:true }
    ],
    steps: [
      { label:'先看 init.rc 定义', comps:['rc'], links:[], detail:'确认 service 存在、<b>class core</b>、user/group 正确、onrestart 规则；定制 ROM 改了这些行为会变。' },
      { label:'进程启动到实例创建', comps:['rc','main','first'], links:['e1','i1'], conns:[1], detail:'logcat 按时间序确认：<b>进程启动 → 实例创建 → onFirstRef</b>；哪条缺了就卡在哪。' },
      { label:'SF::init 依赖 composer HAL', comps:['first','init2','composer'], links:['i2','e2'], conns:[2], detail:'HAL 没起来时 <b>createHWComposer 失败或阻塞</b>，表现为一直没有 init 日志——先查 HAL 进程在不在。' },
      { label:'属性线程要起来', comps:['init2','prop'], links:['i3'], detail:'搜「<b>Run StartPropertySetThread failed!</b>」；出现即属性线程启动失败，影响后续就绪判断。' },
      { label:'正常机对比故障机', comps:['init2'], links:[], detail:'同样过滤条件、同样时间窗口，把两台机器日志<b>按关键字对齐</b>；差异点通常就是根因，比逐行读快得多。' }
    ]
  },

  /* ============ 第二十四章 服务治理 ============ */

  's24-06': {
    title: '访问授权：token 怎么发、怎么比、怎么裁决',
    sub: 'name-server 发 token、客户端带 token 连接、服务端比对自存集合。',
    groups: [
      { key:'ns', name:'name-server', sub:'注册中心', comps:[
        { k:'alloc', n:'分配 token', s:'每枚代表一种权限' },
        { k:'peer', n:'PEERCRED 鉴别', s:'拿客户端 uid/gid' },
        { k:'table', n:'权限表', s:'uid/gid → 权限' }
      ]},
      { key:'srv', name:'服务端进程', sub:'被访问的服务', comps:[
        { k:'keep', n:'自存 token 集合', s:'注册时拿到全部' },
        { k:'check', n:'比对 token', s:'匹配即有权限' },
        { k:'judge', n:'按权限裁决', s:'订阅 / 调用分别判' }
      ]},
      { key:'cli', name:'客户端进程', sub:'访问方', comps:[
        { k:'sub', n:'订阅服务', s:'向 name-server' },
        { k:'token', n:'持有单枚 token', s:'只拿权限对应那枚' },
        { k:'call', n:'连接并呈现 token', s:'调用 / 订阅' }
      ]}
    ],
    links: [
      { id:'e1', from:'alloc', to:'keep', num:1, label:'注册时发全部 token' },
      { id:'e2', from:'sub', to:'peer', num:2, label:'订阅并鉴别身份', reverse:true },
      { id:'i1', from:'peer', to:'table', internal:true },
      { id:'e3', from:'table', to:'token', num:3, label:'下发地址 + 单枚 token' },
      { id:'e4', from:'call', to:'check', num:4, label:'呈现 token', route:'bottom' },
      { id:'i2', from:'keep', to:'check', internal:true },
      { id:'i3', from:'check', to:'judge', internal:true }
    ],
    steps: [
      { label:'注册时发 token', comps:['alloc','keep'], links:['e1'], conns:[1], detail:'name-server 为服务分配<b>若干 token</b>，每枚代表一种权限，全部发给服务端保存。' },
      { label:'客户端订阅并鉴别身份', comps:['sub','peer'], links:['e2'], conns:[2], detail:'name-server 用 <b>PEERCRED</b> 等机制拿客户端真实 uid/gid；身份不是客户端自己报的。' },
      { label:'查权限表', comps:['peer','table'], links:['i1'], detail:'按该服务的配置表，查出这个 uid/gid 对应<b>哪些权限</b>。' },
      { label:'只发对应那枚 token', comps:['table','token'], links:['e3'], conns:[3], detail:'从若干 token 里取出与权限对应的<b>那一枚</b>，连同服务地址发给客户端；客户端拿不到其他权限的 token。' },
      { label:'服务端比对', comps:['call','check','keep'], links:['e4','i2'], conns:[4], detail:'客户端连接后呈现 token，服务端与<b>自存集合</b>比对；匹配即说明拥有该权限。' },
      { label:'按权限裁决操作', comps:['check','judge'], links:['i3'], detail:'订阅事件判是否接受、方法调用判是否执行；<b>无权限则失败且无副作用</b>。' }
    ]
  },

  's24-11': {
    title: '车控原子化：AI Agent 怎么调到车窗',
    sub: 'Agent 编排 → 原子能力层 → CarService → VHAL → CAN；权限与限流在能力层收口。',
    groups: [
      { key:'agent', name:'AI Agent 侧', sub:'编排进程', comps:[
        { k:'orch', n:'Agent 编排', s:'意图 → 工具调用' },
        { k:'atomic', n:'原子能力层', s:'一个能力只做一件事' },
        { k:'guard', n:'权限 / 限流 / UXR', s:'二次确认在这层' }
      ]},
      { key:'car', name:'CarService 进程', sub:'com.android.car', comps:[
        { k:'prop', n:'属性映射', s:'能力 → VehicleProperty' }
      ]},
      { key:'vhal', name:'VHAL 进程', sub:'vendor 侧', comps:[
        { k:'impl', n:'属性实现', s:'平台差异内部消化' }
      ]},
      { key:'bus', name:'CAN / 车控 ECU', sub:'总线与执行器', comps:[
        { k:'ecu', n:'车窗 ECU', s:'真正执行' }
      ]}
    ],
    links: [
      { id:'i1', from:'orch', to:'atomic', internal:true },
      { id:'i2', from:'atomic', to:'guard', internal:true },
      { id:'e1', from:'atomic', to:'prop', num:1, label:'Binder 调 Car API' },
      { id:'e2', from:'prop', to:'impl', num:2, label:'属性 set/get' },
      { id:'e3', from:'impl', to:'ecu', num:3, label:'CAN 报文' },
      { id:'e4', from:'ecu', to:'orch', num:4, label:'结果码 / trace 回传', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'按用户语义列原子能力', comps:['orch','atomic'], links:['i1'], detail:'「开车窗」是一个能力，<b>一个能力只做一件事</b>；schema 定参数类型、范围、单位、默认值，错误码版本化。' },
      { label:'权限与限流收口', comps:['atomic','guard'], links:['i2'], detail:'应用权限、用户 profile、<b>UXR 驾驶限制</b>、二次确认都在能力层判；Agent 不能绕过。' },
      { label:'映射到 CarService', comps:['atomic','prop'], links:['e1'], conns:[1], detail:'能力映射到<b>属性 / CAN</b>；平台差异在内部消化，Agent 看到的接口不变。' },
      { label:'VHAL 下发', comps:['prop','impl'], links:['e2'], conns:[2], detail:'CarService 经 Binder 到 VHAL；属性模型 get/set/subscribe。' },
      { label:'CAN 到执行器', comps:['impl','ecu'], links:['e3'], conns:[3], detail:'VHAL 转成 CAN 报文发给车控 ECU；<b>真正执行在 ECU</b>。' },
      { label:'回传与观测', comps:['ecu','orch'], links:['e4'], conns:[4], detail:'结果码、耗时、<b>trace id</b> 一路回传；失败可重试或降级，全链路可观测。' }
    ]
  },

  /* ============ 第一 / 十一章 入门与 AAOS ============ */

  's1-04': {
    title: '改完 framework 怎么生效：推文件 ≠ 生效',
    sub: '编译 → 推磁盘 → stop/start 重载 → App 重新 fork；类加载进内存后不会自己更新。',
    groups: [
      { key:'dev', name:'开发机（Linux）', sub:'编译侧', comps:[
        { k:'make', n:'单模块编译', s:'frameworks/base/services' },
        { k:'sync', n:'adb sync / push', s:'推的是文件不是内存' }
      ]},
      { key:'adb', name:'设备 adbd / init', sub:'设备侧入口', comps:[
        { k:'remount', n:'root + remount', s:'userdebug 才可写' },
        { k:'stop', n:'adb shell stop/start', s:'框架层整体退出重启' }
      ]},
      { key:'zy', name:'zygote 进程', sub:'重启后重新预加载', comps:[
        { k:'preload', n:'preloaded-classes', s:'这时才读新 framework.jar' }
      ]},
      { key:'app', name:'App 进程', sub:'重新 fork 的', comps:[
        { k:'inherit', n:'继承新内存镜像', s:'杀进程重开才生效' }
      ]}
    ],
    links: [
      { id:'i1', from:'make', to:'sync', internal:true },
      { id:'e1', from:'sync', to:'remount', num:1, label:'增量推到 system' },
      { id:'e2', from:'stop', to:'preload', num:2, label:'start 触发重启' },
      { id:'e3', from:'preload', to:'inherit', num:3, label:'fork 继承新类' }
    ],
    steps: [
      { label:'单模块编译', comps:['make'], links:[], detail:'改系统服务编 <b>frameworks/base/services</b> 就够，比整体 make 快一个数量级；产物在 out/target/product。' },
      { label:'root + remount 让 system 可写', comps:['remount'], links:[], detail:'<b>userdebug</b> 才有这两条；被 dm-verity/avb 拦住要先 disable-verity 并重启。' },
      { label:'adb sync 推文件', comps:['sync','remount'], links:['e1'], conns:[1], detail:'推的是<b>文件不是内存</b>：磁盘上已是新代码，但系统行为一点没变。' },
      { label:'stop：框架层整体退出', comps:['stop'], links:[], detail:'zygote 与 system_server 一起退出；<b>已加载进内存的类不会因为磁盘文件变了而更新</b>，所以必须停。' },
      { label:'start：zygote 重新预加载', comps:['stop','preload'], links:['e2'], conns:[2], detail:'重启时按 <b>preloaded-classes</b> 重新预加载，这时才真正读到新编的 framework.jar。' },
      { label:'App 重新 fork 继承新类', comps:['preload','inherit'], links:['e3'], conns:[3], detail:'之后 fork 的每个应用进程都继承新内存镜像；验证要<b>杀进程重开</b>，不是只重建 Activity。' }
    ]
  },

  's11-02': {
    title: 'Android 与 AAOS：多出来的那层在哪',
    sub: 'Car API 在应用进程，CarService 是独立进程，VHAL 是属性模型；驾驶限制是本质差别。',
    groups: [
      { key:'app', name:'车厂应用进程', sub:'Launcher / 车控 / 导航', comps:[
        { k:'carapi', n:'Car API', s:'Car.createCar + Manager' },
        { k:'uxr', n:'CarUxRestrictions', s:'拿限制状态调 UI' }
      ]},
      { key:'car', name:'CarService 进程', sub:'com.android.car', comps:[
        { k:'svc', n:'各 Car*Service', s:'车的状态独立于系统状态' },
        { k:'prop', n:'CarPropertyService', s:'get / set / subscribe' }
      ]},
      { key:'vhal', name:'VHAL 进程', sub:'vendor 侧', comps:[
        { k:'attrs', n:'VehicleProperty', s:'每个功能一组属性' }
      ]}
    ],
    links: [
      { id:'i1', from:'carapi', to:'uxr', internal:true },
      { id:'e1', from:'carapi', to:'svc', num:1, label:'Binder 连 CarService' },
      { id:'i2', from:'svc', to:'prop', internal:true },
      { id:'e2', from:'prop', to:'attrs', num:2, label:'属性读写 / 订阅' },
      { id:'e3', from:'attrs', to:'uxr', num:3, label:'车速等事件回流', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'先分清三层', comps:[], links:[], detail:'<b>Android 底座</b>（Activity/Window/Binder）、<b>AAOS 车载层</b>（CarService/VHAL/驾驶限制）、<b>车厂应用层</b>；后面所有学习往这三层归类。' },
      { label:'找到 CarService 进程', comps:['carapi','svc'], links:['e1'], conns:[1], detail:'<b>ps -A | grep car</b> 能看到 com.android.car；它<b>不是 system_server</b>，车的状态独立于系统状态。' },
      { label:'看一眼属性模型', comps:['svc','prop','attrs'], links:['i2','e2'], conns:[2], detail:'dumpsys car_service --services 或 VehicleProperty 定义：每个功能都是一组 <b>get/set/subscribe</b>。' },
      { label:'驾驶限制真实存在', comps:['uxr','attrs'], links:['i1','e3'], conns:[3], detail:'<b>CarUxRestrictionsManager</b> 拿限制状态调整 UI；这是车载应用与手机应用最本质的差别之一。' },
      { label:'判断手上是哪种系统', comps:['svc'], links:[], detail:'看有没有 GMS、CarLauncher 是官方还是定制、CarService 有没有被改；三者结合判断「接近原生」还是「深度定制」。' }
    ]
  },

  /* ============ 第二章 Binder 源码与方法链 ============ */

  's2-02': {
    title: 'Binder 整体组成：四个角色一次调用',
    sub: 'Client/Proxy → libbinder → 驱动 → Server/Stub；方法号 + Parcel 是跨进程的通用语言。',
    groups: [
      { key:'c', name:'客户端进程', sub:'Client / Proxy', comps:[
        { k:'asif', n:'Stub.asInterface', s:'IBinder → 代理' },
        { k:'proxy', n:'Proxy 打包', s:'接口标识 + 方法号 + 参数' },
        { k:'clib', n:'talkWithDriver', s:'IPCThreadState 进驱动' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'copy', n:'拷到目标缓冲区', s:'一次拷贝' },
        { k:'todo', n:'todo 队列', s:'唤醒一条 binder 线程' }
      ]},
      { key:'s', name:'服务端进程', sub:'Server / Stub', comps:[
        { k:'br', n:'BR_TRANSACTION', s:'目标线程读到事务' },
        { k:'stub', n:'Stub.onTransact', s:'按方法号分派' },
        { k:'reply', n:'写 reply', s:'结果原路返回' }
      ]}
    ],
    links: [
      { id:'i1', from:'asif', to:'proxy', internal:true },
      { id:'i2', from:'proxy', to:'clib', internal:true },
      { id:'e1', from:'clib', to:'copy', num:1, label:'ioctl 进驱动' },
      { id:'i3', from:'copy', to:'todo', internal:true },
      { id:'e2', from:'todo', to:'br', num:2, label:'唤醒服务端线程' },
      { id:'i4', from:'br', to:'stub', internal:true },
      { id:'i5', from:'stub', to:'reply', internal:true },
      { id:'e3', from:'reply', to:'proxy', num:3, label:'reply 回客户端', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'Client 拿到接口', comps:['asif'], links:[], detail:'通过 ServiceManager 查名字或系统服务缓存拿 IBinder，再用 <b>Stub.asInterface</b> 包成代理。' },
      { label:'Proxy 打包参数', comps:['asif','proxy'], links:['i1'], detail:'接口标识、方法号、参数依次写进 <b>Parcel</b>；跨进程只能传字节，对象靠 Parcelable 序列化。' },
      { label:'libbinder 发 ioctl', comps:['proxy','clib','copy'], links:['i2','e1'], conns:[1], detail:'<b>IPCThreadState.talkWithDriver</b> 带着 Parcel 进 /dev/binder，线程进入等待。' },
      { label:'驱动 copy 并排队', comps:['copy','todo','br'], links:['i3','e2'], conns:[2], detail:'数据拷到目标进程缓冲区，事务挂 <b>todo 队列</b>，唤醒一条 binder 线程。' },
      { label:'Server 解包执行', comps:['br','stub','reply'], links:['i4','i5'], detail:'读到 <b>BR_TRANSACTION</b>，onTransact 按方法号分派到你的实现，结果写进 reply。' },
      { label:'结果回到 Client', comps:['reply','proxy'], links:['e3'], conns:[3], detail:'reply 经驱动送回，客户端线程被唤醒，Proxy 解包成返回值。' }
    ]
  },

  's2-03': {
    title: 'AIDL 生成的代码：编译期定契约，运行期走四层',
    sub: '.aidl 不参与运行；Stub 在服务端、Proxy 在客户端，asInterface 决定走哪条路。',
    groups: [
      { key:'gen', name:'编译工具链', sub:'aidl 工具', comps:[
        { k:'aidl', n:'.aidl 接口', s:'in / out / inout' },
        { k:'ifoo', n:'IFoo.java', s:'接口 + Stub + Proxy + DESCRIPTOR' }
      ]},
      { key:'c', name:'客户端进程', sub:'调用方', comps:[
        { k:'get', n:'getService / onConnected', s:'拿 IBinder' },
        { k:'asif', n:'asInterface', s:'同进程本地 / 跨进程 Proxy' },
        { k:'proxy', n:'Proxy.transact', s:'每个方法都走它' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'drv', n:'ioctl + 一次拷贝', s:'搬运 Parcel' }
      ]},
      { key:'s', name:'服务端进程', sub:'实现方', comps:[
        { k:'stub', n:'Stub 子类', s:'继承并实现方法' },
        { k:'bind', n:'onBind / 注册', s:'暴露 IBinder' },
        { k:'ontr', n:'onTransact', s:'解包执行写 reply' }
      ]}
    ],
    links: [
      { id:'i1', from:'aidl', to:'ifoo', internal:true },
      { id:'e1', from:'ifoo', to:'stub', num:1, label:'生成 Stub（编译期）', dashed:true, route:'bottom' },
      { id:'e2', from:'ifoo', to:'asif', num:2, label:'生成 Proxy（编译期）', dashed:true },
      { id:'i2', from:'get', to:'asif', internal:true },
      { id:'i3', from:'asif', to:'proxy', internal:true },
      { id:'e3', from:'proxy', to:'drv', num:3, label:'transact 进驱动' },
      { id:'e4', from:'drv', to:'ontr', num:4, label:'送达服务端' },
      { id:'i4', from:'stub', to:'ontr', internal:true },
      { id:'e5', from:'ontr', to:'proxy', num:5, label:'reply 原路返回', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'写 .aidl 接口', comps:['aidl'], links:[], detail:'声明方法与参数方向（<b>in/out/inout</b>）；接口文件本身不参与运行。' },
      { label:'编译生成 IFoo.java', comps:['aidl','ifoo'], links:['i1'], detail:'产物含<b>接口、Stub、Proxy、DESCRIPTOR</b> 四部分，在 out/.../gen 下。' },
      { label:'两侧代码各就各位', comps:['ifoo','stub','asif'], links:['e1','e2'], conns:[1,2], detail:'服务端继承 <b>Stub</b> 写实现并在 onBind 返回；客户端拿到的是生成的 <b>Proxy</b>。虚线 = 编译期生成，不是运行时调用。' },
      { label:'客户端拿 IBinder 并包装', comps:['get','asif'], links:['i2'], detail:'getService 或 onServiceConnected 拿 IBinder；<b>asInterface 同进程直接返回本地实现，跨进程才包 Proxy</b>。' },
      { label:'调用穿透四层', comps:['asif','proxy','drv','ontr'], links:['i3','e3','e4'], conns:[3,4], detail:'Proxy 打包 → libbinder ioctl → 驱动 → <b>onTransact</b> 解包执行。' },
      { label:'reply 原路返回', comps:['ontr','proxy'], links:['e5'], conns:[5], detail:'结果写 reply 经驱动送回；out/inout 参数也在这里回写。' }
    ]
  },

  's2-08': {
    title: 'Socket 基础：两条 fd 一条字节流',
    sub: '监听 fd 与连接 fd 分开；三次握手在内核；消息边界要自己切。',
    groups: [
      { key:'s', name:'服务端进程', sub:'监听方', comps:[
        { k:'sock', n:'socket + bind + listen', s:'fd · backlog 排队上限' },
        { k:'accept', n:'accept', s:'每条连接一个新 fd' },
        { k:'io', n:'send / recv', s:'字节流收发' }
      ]},
      { key:'k', name:'内核', sub:'协议栈', comps:[
        { k:'hs', n:'三次握手', s:'内核完成' },
        { k:'stream', n:'字节流缓冲', s:'无消息边界' }
      ]},
      { key:'c', name:'客户端进程', sub:'连接方', comps:[
        { k:'conn', n:'connect', s:'连同一地址' },
        { k:'cio', n:'send / recv', s:'长度前缀 / 分隔符切包' }
      ]}
    ],
    links: [
      { id:'i1', from:'sock', to:'accept', internal:true },
      { id:'e1', from:'conn', to:'hs', num:1, label:'connect 发起握手', reverse:true },
      { id:'e2', from:'hs', to:'accept', num:2, label:'握手完成可 accept' },
      { id:'i2', from:'accept', to:'io', internal:true },
      { id:'e3', from:'cio', to:'stream', num:3, label:'字节写入', reverse:true },
      { id:'e4', from:'stream', to:'io', num:4, label:'字节送达' },
      { id:'i3', from:'conn', to:'cio', internal:true }
    ],
    steps: [
      { label:'服务端建 socket', comps:['sock'], links:[], detail:'<b>socket(AF_INET,SOCK_STREAM,0)</b> 得 fd；本机通信用 AF_UNIX。' },
      { label:'bind + listen', comps:['sock'], links:[], detail:'bind 到 ip:port 或 unix 路径；<b>listen 的 backlog</b> 是未完成连接的排队上限。' },
      { label:'客户端 connect', comps:['conn','hs','accept'], links:['e1','e2'], conns:[1,2], detail:'三次握手由<b>内核</b>完成；成功后双方各有一个 fd。' },
      { label:'accept 取出连接', comps:['accept','io'], links:['i2'], detail:'accept 返回<b>新 fd</b> 专门服务这条连接；监听 fd 继续等下一个。' },
      { label:'按协议收发', comps:['cio','stream','io'], links:['i3','e3','e4'], conns:[3,4], detail:'send/recv 是<b>字节流</b>：必须靠长度前缀或分隔符切消息，不能假设一次一包。' },
      { label:'关闭并清理', comps:['io','cio'], links:[], detail:'close 两端 fd；服务端要处理异常断开——<b>recv 返回 0</b> 就是对端关了。' }
    ]
  },

  's2-13': {
    title: 'AOSP 里的 Socket：logd 与属性服务',
    sub: 'init 建 socket 文件定权限；epoll 循环分派；结构体协议 + 限流是“数据没到”的常见原因。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'rc', n:'.rc socket 定义', s:'/dev/socket/ 路径与权限' }
      ]},
      { key:'s', name:'logd / 属性服务', sub:'服务端进程', comps:[
        { k:'epoll', n:'epoll 循环', s:'监听 fd + 连接 fd 按事件分派' },
        { k:'proto', n:'结构体协议', s:'logger_entry / 长度+key=value' },
        { k:'limit', n:'限流与丢弃', s:'配额 / 长度 / 权限' }
      ]},
      { key:'c', name:'客户端进程', sub:'liblog / SystemProperties', comps:[
        { k:'conn', n:'socket_local_client', s:'连路径，失败重试' },
        { k:'send', n:'按协议写', s:'与服务端严格一致' }
      ]}
    ],
    links: [
      { id:'e1', from:'rc', to:'epoll', num:1, label:'创建 socket 并交给服务' },
      { id:'i1', from:'epoll', to:'proto', internal:true },
      { id:'i2', from:'proto', to:'limit', internal:true },
      { id:'e2', from:'conn', to:'epoll', num:2, label:'connect 到 /dev/socket', reverse:true },
      { id:'e3', from:'send', to:'proto', num:3, label:'按结构体发送', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'init 建 socket 文件', comps:['rc','epoll'], links:['e1'], conns:[1], detail:'通常在 <b>/dev/socket/</b> 下，由 init 的 socket 定义创建；<b>权限由 .rc 配置决定</b>，连不上先查这里。' },
      { label:'服务端进 epoll 循环', comps:['epoll'], links:[], detail:'监听 fd 与已有连接都注册进 <b>epoll</b>，事件到来按 fd 分派。' },
      { label:'客户端连接', comps:['conn','epoll'], links:['e2'], conns:[2], detail:'liblog / SystemProperties 用 <b>socket_local_client</b> 连对应路径；失败会记录并重试。' },
      { label:'按结构体协议收发', comps:['send','proto'], links:['e3','i1'], conns:[3], detail:'logd 用固定 <b>logger_entry</b>；属性服务用「长度 + key=value」；双方必须严格一致。' },
      { label:'限流与丢弃', comps:['proto','limit'], links:['i2'], detail:'logd 有配额与丢弃策略，属性服务有长度与权限限制——<b>这是“数据没到”的常见原因</b>，不是链路断了。' }
    ]
  },

  's2-17': {
    title: 'C++ 里的 Binder：从 defaultServiceManager 到线程池',
    sub: 'handle 0 拿注册表 → 按名查 → interface_cast → transact；服务端要 joinThreadPool。',
    groups: [
      { key:'c', name:'C++ 客户端进程', sub:'调用方', comps:[
        { k:'dsm', n:'defaultServiceManager', s:'handle 0 代理，判空' },
        { k:'get', n:'getService', s:'查不到返回 null' },
        { k:'cast', n:'interface_cast', s:'等价 asInterface' },
        { k:'call', n:'代理方法 transact', s:'IPCThreadState → BpBinder' },
        { k:'err', n:'status_t / DEAD_OBJECT', s:'readExceptionCode · 重连' }
      ]},
      { key:'sm', name:'servicemanager', sub:'注册表进程', comps:[
        { k:'table', n:'名字 → 句柄', s:'handle 0 固定指向它' }
      ]},
      { key:'s', name:'C++ 服务端进程', sub:'Bn 实现', comps:[
        { k:'bn', n:'Bn 子类实现', s:'onTransact 读写 Parcel' },
        { k:'pool', n:'joinThreadPool', s:'注册后必须调，否则收不到' }
      ]}
    ],
    links: [
      { id:'i1', from:'dsm', to:'get', internal:true },
      { id:'e1', from:'get', to:'table', num:1, label:'按名查服务' },
      { id:'e2', from:'table', to:'cast', num:2, label:'返回 IBinder', reverse:true },
      { id:'i2', from:'cast', to:'call', internal:true },
      { id:'e3', from:'call', to:'bn', num:3, label:'transact 直连服务端', route:'bottom' },
      { id:'i3', from:'bn', to:'pool', internal:true },
      { id:'i4', from:'call', to:'err', internal:true }
    ],
    steps: [
      { label:'拿 IServiceManager', comps:['dsm'], links:[], detail:'defaultServiceManager 内部经 ProcessState 拿 <b>handle 0</b> 的代理；失败返回 null，必须判空。' },
      { label:'按名字查服务', comps:['dsm','get','table','cast'], links:['i1','e1','e2'], conns:[1,2], detail:'getService(String16("car_service"))；查不到要区分<b>「没注册」与「时序太早」</b>。' },
      { label:'interface_cast 包装', comps:['cast','call'], links:['i2'], detail:'IBinder 转具体接口代理（如 ICarService）；等价 Java 的 <b>asInterface</b>。' },
      { label:'调用方法', comps:['call','bn'], links:['e3'], conns:[3], detail:'代理打包 Parcel，经 <b>IPCThreadState::transact → BpBinder</b> 进驱动，直连服务端。' },
      { label:'处理返回与错误', comps:['call','err'], links:['i4'], detail:'检查 <b>status_t</b> 与 reply.readExceptionCode()；<b>DEAD_OBJECT 要重连</b>。' },
      { label:'服务端进线程池', comps:['bn','pool'], links:['i3'], detail:'自己实现服务时，注册后必须 <b>joinThreadPool</b> 才能接收请求；忘了它服务就“注册了但没人应”。' }
    ]
  },

  's2-18': {
    title: 'C++ ↔ Java 跨语言 Binder：一份 .aidl 两侧生成',
    sub: '方法号与描述符必须一致；类型按声明顺序读写，异常码别漏。',
    groups: [
      { key:'gen', name:'编译工具链', sub:'aidl 双后端', comps:[
        { k:'aidl', n:'统一 .aidl', s:'共享目录，禁止手写另一端' },
        { k:'two', n:'两侧生成', s:'Java 默认 / C++ --lang=cpp' }
      ]},
      { key:'j', name:'Java 客户端进程', sub:'App / framework', comps:[
        { k:'get', n:'getService + asInterface', s:'拿代理' },
        { k:'call', n:'调方法', s:'FAILED_TRANSACTION 先查协议' }
      ]},
      { key:'cpp', name:'C++ 服务端进程', sub:'native 服务', comps:[
        { k:'bn', n:'Bn 子类', s:'实现方法' },
        { k:'parcel', n:'onTransact 读写', s:'String16 / vector / 顺序' },
        { k:'verify', n:'联调打点', s:'add(1,2)=3 验协议' }
      ]}
    ],
    links: [
      { id:'i1', from:'aidl', to:'two', internal:true },
      { id:'e1', from:'two', to:'get', num:1, label:'生成 Java 侧（编译期）', dashed:true },
      { id:'e2', from:'two', to:'bn', num:2, label:'生成 C++ 侧（编译期）', dashed:true, route:'bottom' },
      { id:'i2', from:'get', to:'call', internal:true },
      { id:'e3', from:'call', to:'parcel', num:3, label:'transact 跨语言调用', route:'bottom' },
      { id:'i3', from:'bn', to:'parcel', internal:true },
      { id:'e4', from:'parcel', to:'call', num:4, label:'reply 返回', reverse:true },
      { id:'i4', from:'parcel', to:'verify', internal:true }
    ],
    steps: [
      { label:'统一 .aidl 文件', comps:['aidl'], links:[], detail:'放共享目录或同一模块，Java 与 C++ 都由它生成；<b>禁止手写另一端</b>。' },
      { label:'生成两侧代码', comps:['aidl','two','get','bn'], links:['i1','e1','e2'], conns:[1,2], detail:'Java 走默认后端，C++ 用 <b>--lang=cpp</b>；确认方法号与描述符完全一致。虚线 = 编译期。' },
      { label:'实现 C++ 服务端', comps:['bn','parcel'], links:['i3'], detail:'继承生成的 <b>Bn 类</b>，onTransact 里正确读写 Parcel。' },
      { label:'Java 客户端调用', comps:['get','call','parcel'], links:['i2','e3'], conns:[3], detail:'getService 后 asInterface 正常调；失败先看是不是 <b>FAILED_TRANSACTION</b>——多半是两侧协议不一致。' },
      { label:'对齐类型与顺序', comps:['parcel'], links:[], detail:'字符串 <b>String16</b>、容器 vector、参数按声明顺序读写，<b>异常码别漏</b>。' },
      { label:'联调验证', comps:['parcel','verify','call'], links:['i4','e4'], conns:[4], detail:'两端打点确认方法号与参数值；用 <b>add(1,2)=3</b> 这种最简调用先验协议通。' }
    ]
  },

  's2-19': {
    title: 'Java → JNI → native：一次 transact 的完整落点',
    sub: 'BinderProxy.transactNative → BpBinder → talkWithDriver；服务端反向穿回 Java。',
    groups: [
      { key:'c', name:'客户端进程', sub:'Java + native', comps:[
        { k:'proxy', n:'Proxy 组装 Parcel', s:'Java 层' },
        { k:'jni', n:'transactNative', s:'android_os_BinderProxy' },
        { k:'ipc', n:'IPCThreadState', s:'mOut → talkWithDriver' }
      ]},
      { key:'k', name:'内核', sub:'Binder 驱动', comps:[
        { k:'drv', n:'拷贝 + 唤醒', s:'客户端线程阻塞等待' }
      ]},
      { key:'s', name:'服务端进程', sub:'native + Java', comps:[
        { k:'exec', n:'executeCommand', s:'收 BR_TRANSACTION' },
        { k:'bb', n:'BBinder → JNI', s:'Java Binder.execTransact' },
        { k:'stub', n:'Stub.onTransact', s:'按 code 分派' }
      ]}
    ],
    links: [
      { id:'i1', from:'proxy', to:'jni', internal:true },
      { id:'i2', from:'jni', to:'ipc', internal:true },
      { id:'e1', from:'ipc', to:'drv', num:1, label:'ioctl 进驱动' },
      { id:'e2', from:'drv', to:'exec', num:2, label:'唤醒服务端线程' },
      { id:'i3', from:'exec', to:'bb', internal:true },
      { id:'i4', from:'bb', to:'stub', internal:true },
      { id:'e3', from:'stub', to:'proxy', num:3, label:'reply 原路返回', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'Java 层发起', comps:['proxy'], links:[], detail:'Proxy 组装 Parcel，调 <b>BinderProxy.transact(code,data,reply,flags)</b>。' },
      { label:'JNI 转换', comps:['proxy','jni'], links:['i1'], detail:'<b>android_os_BinderProxy_transact</b> 把 Java Parcel 转成 native Parcel 指针，调 BpBinder::transact。' },
      { label:'native 打包发送', comps:['jni','ipc','drv'], links:['i2','e1'], conns:[1], detail:'IPCThreadState::transact 写进 <b>mOut</b>，talkWithDriver 执行 ioctl。' },
      { label:'驱动搬运', comps:['drv','exec'], links:['e2'], conns:[2], detail:'内核拷数据到目标缓冲区并唤醒 binder 线程；<b>客户端线程此时阻塞</b>。' },
      { label:'服务端反向穿回 Java', comps:['exec','bb','stub'], links:['i3','i4'], detail:'executeCommand 收 BR_TRANSACTION → BBinder::transact → JNI → <b>Binder.execTransact</b>。' },
      { label:'回到 onTransact', comps:['stub','proxy'], links:['e3'], conns:[3], detail:'进入你的 <b>Stub.onTransact</b> 按 code 分派；结果通过 reply 原路返回。' }
    ]
  },

  's2-20': {
    title: 'Binder 驱动核心方法：open / mmap / ioctl / read',
    sub: '方法都在内核驱动里；用户态只通过 ioctl 进出，buffer 用完必须释放。',
    groups: [
      { key:'c', name:'用户态进程', sub:'libbinder', comps:[
        { k:'open', n:'open /dev/binder', s:'进程第一次接触' },
        { k:'ioctl', n:'ioctl 读写', s:'BINDER_WRITE_READ' }
      ]},
      { key:'k', name:'内核', sub:'binder 驱动方法', comps:[
        { k:'bopen', n:'binder_open', s:'建 binder_proc · todo · 红黑树' },
        { k:'bmmap', n:'binder_mmap', s:'映射区 = 事务数据之家' },
        { k:'bwrite', n:'binder_thread_write', s:'解析 BC_TRANSACTION' },
        { k:'btrans', n:'binder_transaction', s:'找 node · 分配 · 拷贝 · 入队' },
        { k:'bread', n:'binder_thread_read', s:'BR_TRANSACTION / BR_REPLY' }
      ]},
      { key:'s', name:'目标进程', sub:'接收方', comps:[
        { k:'recv', n:'收事务执行', s:'唤醒后处理' },
        { k:'free', n:'BC_FREE_BUFFER', s:'处理完释放 buffer' }
      ]}
    ],
    links: [
      { id:'e1', from:'open', to:'bopen', num:1, label:'open 建档案' },
      { id:'i1', from:'bopen', to:'bmmap', internal:true },
      { id:'e2', from:'ioctl', to:'bwrite', num:2, label:'ioctl 进驱动' },
      { id:'i2', from:'bwrite', to:'btrans', internal:true },
      { id:'e3', from:'btrans', to:'recv', num:3, label:'入队唤醒目标' },
      { id:'e4', from:'recv', to:'bread', num:4, label:'目标线程 read', reverse:true },
      { id:'e5', from:'free', to:'bmmap', num:5, label:'释放 buffer', route:'bottom' }
    ],
    steps: [
      { label:'open 建立档案', comps:['open','bopen'], links:['e1'], conns:[1], detail:'<b>binder_open</b> 创建 binder_proc，记录 pid、初始化 todo 与红黑树。' },
      { label:'mmap 准备缓冲区', comps:['bopen','bmmap'], links:['i1'], detail:'<b>binder_mmap</b> 在进程里分配映射区；后续所有事务数据都放这里。' },
      { label:'ioctl 进入驱动', comps:['ioctl','bwrite'], links:['e2'], conns:[2], detail:'用户态用 <b>BINDER_WRITE_READ</b> 交命令与数据，驱动按 cmd 分派。' },
      { label:'write → transaction 搬运', comps:['bwrite','btrans','recv'], links:['i2','e3'], conns:[3], detail:'binder_thread_write 解析 BC_TRANSACTION；<b>binder_transaction</b> 找 node、分配 buffer、拷贝、处理引用、入队唤醒。' },
      { label:'read 取回事件', comps:['recv','bread'], links:['e4'], conns:[4], detail:'<b>binder_thread_read</b> 把 BR_TRANSACTION / BR_REPLY 交给用户态继续处理。' },
      { label:'buffer 生命周期', comps:['free','bmmap'], links:['e5'], conns:[5], detail:'处理完发 <b>BC_FREE_BUFFER</b> 释放；漏掉会耗尽缓冲区，表现为<b>事务全失败</b>。' }
    ]
  },

  's2-21': {
    title: 'binder_open 与 mmap：档案和缓冲区怎么建',
    sub: 'binder_proc 按线程组 leader 建；映射区登记给 alloc 分配器，事务从这里切 buffer。',
    groups: [
      { key:'c', name:'发起进程', sub:'用户态', comps:[
        { k:'ps', n:'ProcessState::self', s:'初始化时 open /dev/binder' },
        { k:'vm', n:'请求 mmap', s:'BINDER_VM_SIZE' }
      ]},
      { key:'k', name:'内核', sub:'binder 驱动', comps:[
        { k:'proc', n:'binder_proc', s:'todo + 三棵红黑树 + 全局链表' },
        { k:'mmap', n:'binder_mmap', s:'预留并映射区域' },
        { k:'alloc', n:'binder_alloc', s:'登记可分配空间' },
        { k:'newbuf', n:'alloc_new_buf', s:'每次事务切一块' },
        { k:'copy', n:'copy_from_user', s:'唯一一次拷贝' }
      ]},
      { key:'t', name:'接收进程', sub:'目标侧', comps:[
        { k:'use', n:'buffer 落在它的映射区', s:'解析执行事务' },
        { k:'free', n:'BC_FREE_BUFFER', s:'处理完归还' }
      ]}
    ],
    links: [
      { id:'e1', from:'ps', to:'proc', num:1, label:'open 触发 binder_open' },
      { id:'e2', from:'vm', to:'mmap', num:2, label:'mmap 请求' },
      { id:'i1', from:'mmap', to:'alloc', internal:true },
      { id:'i2', from:'alloc', to:'newbuf', internal:true },
      { id:'i3', from:'newbuf', to:'copy', internal:true },
      { id:'e3', from:'copy', to:'use', num:3, label:'数据拷进目标映射区' },
      { id:'i4', from:'use', to:'free', internal:true },
      { id:'e4', from:'free', to:'alloc', num:4, label:'回收供复用', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'进程第一次接触 Binder', comps:['ps','proc'], links:['e1'], conns:[1], detail:'<b>ProcessState::self()</b> 初始化时打开 /dev/binder，触发 binder_open。' },
      { label:'驱动建 binder_proc', comps:['proc'], links:[], detail:'按<b>线程组 leader</b> 建档案：todo、三棵红黑树、alloc 分配器，挂全局链表。' },
      { label:'用户态请求 mmap', comps:['vm','mmap'], links:['e2'], conns:[2], detail:'传入 <b>BINDER_VM_SIZE</b>（约 1MB-8KB）；驱动在进程地址空间预留并映射。' },
      { label:'初始化分配器', comps:['mmap','alloc'], links:['i1'], detail:'<b>binder_alloc_init</b> 把区域登记为可分配空间；之后每次事务从这里切 buffer。' },
      { label:'收发时分配并拷贝', comps:['alloc','newbuf','copy','use'], links:['i2','i3','e3'], conns:[3], detail:'binder_transaction 调 <b>alloc_new_buf</b>，copy_from_user 拷数据——<b>唯一一次拷贝</b>，拷进的是接收进程的映射区。' },
      { label:'用完释放', comps:['use','free','alloc'], links:['i4','e4'], conns:[4], detail:'接收方处理完发 <b>BC_FREE_BUFFER</b>，alloc 回收供后续事务复用。' }
    ]
  },

  's2-22': {
    title: '驱动写入流程：从 BC_TRANSACTION 到唤醒目标',
    sub: 'handle → ref → node 找目标；buffer 不足直接失败；引用对象要改写。',
    groups: [
      { key:'c', name:'客户端进程', sub:'用户态', comps:[
        { k:'mout', n:'写 mOut', s:'BC_TRANSACTION + Parcel' },
        { k:'ioctl', n:'ioctl 交出', s:'talkWithDriver' }
      ]},
      { key:'k', name:'内核', sub:'binder 驱动', comps:[
        { k:'parse', n:'thread_write 解析', s:'handle → ref → node' },
        { k:'buf', n:'切目标 buffer', s:'含 offsets 空间 · 不足即失败' },
        { k:'copy', n:'copy_from_user', s:'数据 + offset 数组' },
        { k:'ref', n:'改写 Binder 引用', s:'flat_binder_object → handle' },
        { k:'wake', n:'入队唤醒', s:'无空闲线程则起新线程' }
      ]},
      { key:'t', name:'目标进程', sub:'接收方', comps:[
        { k:'read', n:'thread_read', s:'生成 BR_TRANSACTION' },
        { k:'exec', n:'解析执行', s:'buffer 地址交用户态' }
      ]}
    ],
    links: [
      { id:'i1', from:'mout', to:'ioctl', internal:true },
      { id:'e1', from:'ioctl', to:'parse', num:1, label:'命令进驱动' },
      { id:'i2', from:'parse', to:'buf', internal:true },
      { id:'i3', from:'buf', to:'copy', internal:true },
      { id:'i4', from:'copy', to:'ref', internal:true },
      { id:'i5', from:'ref', to:'wake', internal:true },
      { id:'e2', from:'wake', to:'read', num:2, label:'唤醒目标线程' },
      { id:'i6', from:'read', to:'exec', internal:true }
    ],
    steps: [
      { label:'用户态写入命令', comps:['mout','ioctl','parse'], links:['i1','e1'], conns:[1], detail:'IPCThreadState 把 <b>BC_TRANSACTION</b> 与 Parcel 写进 mOut，ioctl 交给驱动。' },
      { label:'解析并找目标', comps:['parse'], links:[], detail:'thread_write 解析命令；binder_transaction 用 <b>handle 找 ref 与 node</b>，确定目标进程。' },
      { label:'分配目标缓冲区', comps:['parse','buf'], links:['i2'], detail:'在<b>目标进程映射区</b>切 buffer（含 offsets 空间）；不足直接失败——这就是 1MB 限制的落点。' },
      { label:'一次拷贝', comps:['buf','copy'], links:['i3'], detail:'<b>copy_from_user</b> 把数据与 offset 数组拷进 buffer；整条链路唯一一次数据搬运。' },
      { label:'改写 Binder 引用', comps:['copy','ref'], links:['i4'], detail:'遇到 <b>flat_binder_object</b> 就建 ref 写 handle，让对象在目标进程里可用（回调能传过去靠它）。' },
      { label:'入队并唤醒', comps:['ref','wake','read'], links:['i5','e2'], conns:[2], detail:'工作项挂目标 thread 的 <b>todo</b>；无空闲线程时通知用户态起新线程。' },
      { label:'目标线程读取', comps:['read','exec'], links:['i6'], detail:'thread_read 生成 <b>BR_TRANSACTION</b>，buffer 地址交用户态解析执行。' }
    ]
  },

  /* ============ 第十九章 AAOS 启动细节 ============ */

  's19-04': {
    title: 'Zygote 三段跳：native → ART → Java',
    sub: 'init fork+exec 出 app_process64；改名、起虚拟机、进 ZygoteInit.main，最后常驻 socket 循环。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'rc', n:'解析 zygote service', s:'fork+exec · --zygote 参数' }
      ]},
      { key:'zy', name:'zygote 进程', sub:'由 app_process64 变身', comps:[
        { k:'argv', n:'setArgv0 改名', s:'ps 里从此叫 zygote64' },
        { k:'vm', n:'AndroidRuntime::start', s:'startVm + startReg JNI' },
        { k:'main', n:'ZygoteInit.main', s:'CallStaticVoidMethod 进 Java' },
        { k:'preload', n:'preload', s:'类 / 资源 / 库 / webview' },
        { k:'fss', n:'forkSystemServer', s:'拉起 system_server' },
        { k:'loop', n:'runSelectLoop', s:'socket 等 fork 请求' }
      ]},
      { key:'sys', name:'system_server', sub:'fork 出的子进程', comps:[
        { k:'ss', n:'SystemServer.main', s:'子进程入口' }
      ]}
    ],
    links: [
      { id:'e1', from:'rc', to:'argv', num:1, label:'fork+exec 拉起' },
      { id:'i1', from:'argv', to:'vm', internal:true },
      { id:'i2', from:'vm', to:'main', internal:true },
      { id:'i3', from:'main', to:'preload', internal:true },
      { id:'i4', from:'preload', to:'fss', internal:true },
      { id:'e2', from:'fss', to:'ss', num:2, label:'fork 子进程' },
      { id:'i5', from:'fss', to:'loop', internal:true }
    ],
    steps: [
      { label:'init 读 rc 起服务', comps:['rc','argv'], links:['e1'], conns:[1], detail:'init fork+exec 出 <b>app_process64</b>，传 --zygote 参数；此刻还是普通 native 进程。' },
      { label:'改名', comps:['argv'], links:[], detail:'app_main 调 <b>setArgv0</b> 改成 zygote/zygote64；ps 里的名字从这一刻变。' },
      { label:'起虚拟机', comps:['argv','vm'], links:['i1'], detail:'startVm 创建 ART，startReg 注册 JNI；<b>gRegJNI 任何一项失败进程直接 abort</b>。' },
      { label:'进 Java 入口', comps:['vm','main'], links:['i2'], detail:'CallStaticVoidMethod 调 <b>ZygoteInit.main</b>；从这里才是熟悉的 Zygote 逻辑。' },
      { label:'预加载', comps:['main','preload'], links:['i3'], detail:'加载预置类、图片颜色、native 库并初始化 webview；<b>为后续 fork 提速</b>。' },
      { label:'fork system_server 后常驻', comps:['preload','fss','ss','loop'], links:['i4','e2','i5'], conns:[2], detail:'forkSystemServer 之后进 <b>runSelectLoop</b>，socket 等 AMS 的 fork 请求，来一个 fork 一个。' }
    ]
  },

  's19-05': {
    title: 'preload 与 forkSystemServer：清单、参数、最小权限',
    sub: '预置清单越大开机越慢但 App 越快；uid/gid 1000 与能力掩码是硬编码的安全边界。',
    groups: [
      { key:'zy', name:'zygote 进程', sub:'父进程', comps:[
        { k:'classes', n:'preloadClasses', s:'读 preloaded-classes 逐行加载' },
        { k:'res', n:'资源 / 库 / webview', s:'图片颜色 · android · jnigraphics' },
        { k:'fss', n:'forkSystemServer', s:'uid/gid 1000 · 补充组 · nice-name' },
        { k:'caps', n:'capabilities 按位与', s:'子进程不超过父进程能力' },
        { k:'loop', n:'runSelectLoop', s:'继续等 App fork 请求' }
      ]},
      { key:'sys', name:'system_server', sub:'fork 出的子进程', comps:[
        { k:'handle', n:'handleSystemServerProcess', s:'子进程入口' }
      ]}
    ],
    links: [
      { id:'i1', from:'classes', to:'res', internal:true },
      { id:'i2', from:'res', to:'fss', internal:true },
      { id:'i3', from:'fss', to:'caps', internal:true },
      { id:'e1', from:'fss', to:'handle', num:1, label:'fork 子进程' },
      { id:'i4', from:'fss', to:'loop', internal:true }
    ],
    steps: [
      { label:'先看预置类', comps:['classes'], links:[], detail:'读 <b>/system/etc/preloaded-classes</b> 逐行加载；清单越大开机越慢、内存越高，但 App 启动越友好。' },
      { label:'预置资源与库', comps:['classes','res'], links:['i1'], detail:'preloadResources 图片颜色；preloadSharedLibraries 加载 android、compiler_rt、jnigraphics；随后初始化 webview。' },
      { label:'拼 forkSystemServer 参数', comps:['res','fss'], links:['i2'], detail:'<b>uid/gid 1000</b>、补充组、能力掩码、nice-name、runtime-args，一串硬编码参数。' },
      { label:'裁剪能力', comps:['fss','caps'], links:['i3'], detail:'capabilities 与父进程实际有效能力<b>按位与</b>；子进程拿不到 zygote 没有的能力——最小权限落地。' },
      { label:'fork 并等待', comps:['fss','handle','loop'], links:['e1','i4'], conns:[1], detail:'子进程执行 <b>handleSystemServerProcess</b>；父进程回 runSelectLoop 继续等 App 请求。' },
      { label:'为什么硬编码', comps:['caps'], links:[], detail:'身份与能力一旦可配置，等于把<b>提权入口开放给配置错误</b>；安全边界必须由代码固定。' }
    ]
  },

  's19-06': {
    title: 'SystemServer：三座大山与 boot phase 阶梯',
    sub: 'bootstrap → core → other → systemReady 阶梯 → Looper.loop。两框是同一进程，编号只表启动顺序。',
    groups: [
      { key:'run', name:'system_server', sub:'SystemServer.run() 主流程', comps:[
        { k:'boot', n:'startBootstrapServices', s:'基础设施 + 三座大山' },
        { k:'core', n:'startCoreServices', s:'观测与状态组' },
        { k:'other', n:'startOtherServices', s:'业务服务组' },
        { k:'ready', n:'systemReady 阶梯', s:'按 phase 号回调' },
        { k:'loop', n:'Looper.loop()', s:'常驻消息循环' }
      ]},
      { key:'svc', name:'系统服务', sub:'都在 system_server 进程内', comps:[
        { k:'wd', n:'Watchdog / Installer', s:'卡死监控 + 基础能力' },
        { k:'big', n:'ATMS / AMS / PMS', s:'三座大山' },
        { k:'coregrp', n:'Battery / UsageStats 等', s:'统计 · 回滚 · GPU' },
        { k:'othergrp', n:'WMS / 蓝牙 / 音频等', s:'顺序敏感：依赖谁排谁后' }
      ]}
    ],
    links: [
      { id:'e1', from:'boot', to:'wd', num:1, label:'先起基础设施' },
      { id:'e2', from:'boot', to:'big', num:2, label:'再起三座大山' },
      { id:'i1', from:'boot', to:'core', internal:true },
      { id:'e3', from:'core', to:'coregrp', num:3, label:'core 组' },
      { id:'i2', from:'core', to:'other', internal:true },
      { id:'e4', from:'other', to:'othergrp', num:4, label:'other 组' },
      { id:'i3', from:'other', to:'ready', internal:true },
      { id:'i4', from:'ready', to:'loop', internal:true }
    ],
    steps: [
      { label:'Watchdog 与基础设施', comps:['boot','wd'], links:['e1'], conns:[1], detail:'Watchdog 监控系统服务卡死；Installer 等提供基础能力。<b>任何一个挂了开机就停在这</b>。' },
      { label:'三座大山', comps:['boot','big'], links:['e2'], conns:[2], detail:'<b>ATMS / AMS / PMS</b> 起来后，才能谈启动 Activity 与解析组件。' },
      { label:'core 组', comps:['core','coregrp'], links:['i1','e3'], conns:[3], detail:'Battery、UsageStats、WebView、Rollback、GPU 等；偏<b>观测与状态</b>。' },
      { label:'other 组', comps:['other','othergrp'], links:['i2','e4'], conns:[4], detail:'WMS、蓝牙、Wi-Fi、通知、音频；注释常写<b>「依赖 xxx，必须在其后」</b>。' },
      { label:'boot phase 阶梯', comps:['ready'], links:['i3'], detail:'服务在 systemReady 注册回调，按 <b>phase 号</b>依次调用；汽车逻辑挂在 AMS ready 之后。' },
      { label:'进入 Looper', comps:['ready','loop'], links:['i4'], detail:'所有阶段跑完调 <b>Looper.loop()</b> 常驻；后续系统服务调用都在这条消息循环里。' }
    ]
  },

  's19-07': {
    title: 'CarServiceHelper：system_server 伸向车控的手',
    sub: 'FEATURE_AUTOMOTIVE 才走这段；bindServiceAsUser 拉起独立 CarService，JNI 专线另走。',
    groups: [
      { key:'sys', name:'system_server', sub:'Helper 所在进程', comps:[
        { k:'feat', n:'FEATURE_AUTOMOTIVE', s:'是车机才继续' },
        { k:'helper', n:'CarServiceHelper', s:'AMS.systemReady 回调里' },
        { k:'bind', n:'bindServiceAsUser', s:'SYSTEM 身份 · CAR_SERVICE_INTERFACE' },
        { k:'proxy', n:'ICarService 代理', s:'车控能力都走它' },
        { k:'jni', n:'car-framework-jni', s:'nativeForceSuspend 专线' }
      ]},
      { key:'car', name:'CarService 进程', sub:'com.android.car', comps:[
        { k:'svc', n:'ICarService 实现', s:'独立进程' },
        { k:'reborn', n:'崩溃与重连', s:'Helper 收死亡回调再绑' }
      ]}
    ],
    links: [
      { id:'i1', from:'feat', to:'helper', internal:true },
      { id:'i2', from:'helper', to:'bind', internal:true },
      { id:'e1', from:'bind', to:'svc', num:1, label:'bindService 拉起' },
      { id:'e2', from:'svc', to:'proxy', num:2, label:'连接回调拿代理', reverse:true },
      { id:'e3', from:'reborn', to:'helper', num:3, label:'死亡回调 → 重连', reverse:true, dashed:true },
      { id:'i3', from:'helper', to:'jni', internal:true }
    ],
    steps: [
      { label:'触发条件', comps:['feat'], links:[], detail:'startOtherServices 里判 <b>hasSystemFeature(FEATURE_AUTOMOTIVE)</b>；手机上这段逻辑完全不存在。' },
      { label:'启动位置', comps:['feat','helper'], links:['i1'], detail:'在 <b>AMS.systemReady</b> 回调里：PHASE_ACTIVITY_MANAGER_READY 之后、StartSystemUI 之前；位置决定能力边界。' },
      { label:'bindServiceAsUser 拉起', comps:['helper','bind','svc'], links:['i2','e1'], conns:[1], detail:'Intent 带 <b>action=CAR_SERVICE_INTERFACE、package=com.android.car</b>，以 SYSTEM 用户绑定。' },
      { label:'连接建立拿代理', comps:['svc','proxy'], links:['e2'], conns:[2], detail:'handleCarServiceConnection 拿 <b>ICarService 代理</b>；之后车控调用都跨进程走它。' },
      { label:'异常路径', comps:['reborn','helper'], links:['e3'], conns:[3], detail:'CarService 崩溃时 Helper 收<b>死亡回调并重连</b>；这段决定车控服务重启后系统还能不能用。' },
      { label:'JNI 专线', comps:['helper','jni'], links:['i3'], detail:'<b>car-framework-service-jni</b> 提供 nativeForceSuspend 等；车载挂起动作不必绕 CarService。' }
    ]
  },

  's19-08': {
    title: 'ICarImpl：一次构造 30+ 服务，init 顺序敏感',
    sub: '先建对象再统一 init；属性服务是“谁能看什么信号”的闸门，三层权限共同裁决。',
    groups: [
      { key:'car', name:'CarService 进程', sub:'com.android.car', comps:[
        { k:'create', n:'onCreate · getVehicle', s:'第一步拿 VHAL' },
        { k:'icar', n:'ICarImpl 构造', s:'30+ 服务进 mAllServices' },
        { k:'init', n:'统一 init()', s:'依赖别人的排后面' },
        { k:'prop', n:'CarPropertyService', s:'缓存属性列表 · 按权限过滤' },
        { k:'user', n:'CarUserService', s:'多用户能力差异' }
      ]},
      { key:'vhal', name:'VHAL 进程', sub:'vendor 侧', comps:[
        { k:'iv', n:'IVehicle', s:'属性模型源头' }
      ]},
      { key:'app', name:'调用方进程', sub:'App / 系统服务', comps:[
        { k:'call', n:'get / set / subscribe', s:'每次调用过三层检查' }
      ]}
    ],
    links: [
      { id:'e1', from:'create', to:'iv', num:1, label:'getVehicle 取 HAL' },
      { id:'i1', from:'create', to:'icar', internal:true },
      { id:'i2', from:'icar', to:'init', internal:true },
      { id:'i3', from:'init', to:'prop', internal:true },
      { id:'e2', from:'iv', to:'prop', num:2, label:'属性列表缓存', reverse:true },
      { id:'e3', from:'call', to:'prop', num:3, label:'Binder 调用', route:'bottom' },
      { id:'i4', from:'init', to:'user', internal:true }
    ],
    steps: [
      { label:'入口先拿 VHAL', comps:['create','iv'], links:['e1'], conns:[1], detail:'CarService.onCreate 第一步 <b>getVehicle()</b>，随后 new ICarImpl 传入上下文与 HAL。' },
      { label:'构造 30+ 服务', comps:['create','icar'], links:['i1'], detail:'构造时依次创建服务对象放进 <b>mAllServices</b>；此刻只是建对象，还没工作。' },
      { label:'统一 init，顺序敏感', comps:['icar','init'], links:['i2'], detail:'for 循环逐个 <b>service.init()</b>；注释明确：依赖别人的服务要排在后面。' },
      { label:'属性服务是闸门', comps:['init','prop','iv'], links:['i3','e2'], conns:[2], detail:'CarPropertyService.init 缓存 HAL 属性列表；getPropertyList 按<b>读权限逐项过滤</b>。' },
      { label:'三层权限裁决', comps:['call','prop'], links:['e3'], conns:[3], detail:'<b>Binder 权限 + SELinux + 属性 read/write 权限位</b>，三层共同决定一次调用成败。' },
      { label:'多用户', comps:['init','user'], links:['i4'], detail:'CarUserService 与 PerUserCarServiceHelper：不同用户看到的车辆能力可能不同。' }
    ]
  },

  's19-09': {
    title: 'VHAL 绑定：硬失败、死亡监听、启动里程碑',
    sub: 'getService 拿不到直接抛异常；linkToDeath 自愈；boot.car_service_created 打点。',
    groups: [
      { key:'car', name:'CarService 进程', sub:'绑定发起方', comps:[
        { k:'get', n:'IVehicle.getService', s:'HIDL 标准获取' },
        { k:'fail', n:'硬失败不降级', s:'null → IllegalStateException' },
        { k:'desc', n:'interfaceDescriptor', s:'接口名写日志' },
        { k:'death', n:'linkToDeath', s:'清缓存 · 重新 getService' },
        { k:'add', n:'addService', s:'car_service / car_stats' },
        { k:'prop', n:'置启动属性', s:'boot.car_service_created=1' }
      ]},
      { key:'vhal', name:'VHAL 进程', sub:'vendor 侧', comps:[
        { k:'iv', n:'IVehicle 服务', s:'没起 / SELinux 拒绝 → null' }
      ]},
      { key:'init', name:'init 进程', sub:'属性监听', comps:[
        { k:'stat', n:'bootstat 里程碑', s:'启动到哪一步可量化' }
      ]}
    ],
    links: [
      { id:'e1', from:'get', to:'iv', num:1, label:'getService' },
      { id:'i1', from:'get', to:'fail', internal:true },
      { id:'i2', from:'fail', to:'desc', internal:true },
      { id:'i3', from:'desc', to:'death', internal:true },
      { id:'e2', from:'iv', to:'death', num:2, label:'崩溃死亡回调', reverse:true, dashed:true },
      { id:'i4', from:'death', to:'add', internal:true },
      { id:'i5', from:'add', to:'prop', internal:true },
      { id:'e3', from:'prop', to:'stat', num:3, label:'属性触发打点', route:'bottom' }
    ],
    steps: [
      { label:'取 HAL 代理', comps:['get','iv'], links:['e1'], conns:[1], detail:'<b>IVehicle.getService()</b> 返回 binder 代理；null = 服务没起或 SELinux 拒绝。' },
      { label:'硬失败而非降级', comps:['get','fail'], links:['i1'], detail:'取不到直接抛 <b>IllegalStateException</b>；车控缺失还继续跑，会让上层误以为车辆可用，更危险。' },
      { label:'记录接口名', comps:['fail','desc'], links:['i2'], detail:'<b>interfaceDescriptor()</b> 写日志；排查版本不匹配时这行比猜测有用。' },
      { label:'注册死亡监听', comps:['desc','death','iv'], links:['i3','e2'], conns:[2], detail:'<b>linkToDeath</b> 后 HAL 崩溃触发回调：清缓存、重新 getService，避免一直用失效代理。' },
      { label:'注册服务名', comps:['death','add'], links:['i4'], detail:'<b>addService("car_service", mICarImpl)</b>；car_stats 单独注册便于统计诊断。' },
      { label:'置启动属性', comps:['add','prop','stat'], links:['i5','e3'], conns:[3], detail:'set <b>boot.car_service_created=1</b>；init 监听后调 bootstat 记录里程碑。' }
    ]
  },

  's19-10': {
    title: 'CarLauncher 启动：AllDisplays 与多屏分支',
    sub: 'AMS.systemReady → 解析 HOME → ActivityStarter → Zygote fork → attach → 生命周期。',
    groups: [
      { key:'sys', name:'system_server', sub:'AMS / PMS / ATMS', comps:[
        { k:'ready', n:'systemReady', s:'startHomeOnAllDisplays' },
        { k:'pms', n:'PMS 解析 HOME', s:'chooseBestActivity 选车机桌面' },
        { k:'starter', n:'ActivityStarter', s:'权限与任务栈校验' },
        { k:'proc', n:'startProcess', s:'进程不存在才 fork' },
        { k:'disp', n:'多屏判定', s:'shouldPlaceSecondaryHome…' }
      ]},
      { key:'zy', name:'zygote 进程', sub:'fork 发起方', comps:[
        { k:'fork', n:'socket fork', s:'CarLauncher 仍是普通 App' }
      ]},
      { key:'app', name:'CarLauncher 进程', sub:'新 App 进程', comps:[
        { k:'at', n:'ActivityThread.main', s:'Looper + attach 到 AMS' },
        { k:'life', n:'onCreate → onResume', s:'TransactionExecutor 驱动' }
      ]}
    ],
    links: [
      { id:'i1', from:'ready', to:'pms', internal:true },
      { id:'i2', from:'pms', to:'starter', internal:true },
      { id:'i3', from:'starter', to:'proc', internal:true },
      { id:'e1', from:'proc', to:'fork', num:1, label:'socket 请求 fork' },
      { id:'e2', from:'fork', to:'at', num:2, label:'子进程启动', route:'bottom' },
      { id:'e3', from:'at', to:'proc', num:3, label:'attachApplication', reverse:true, route:'bottom' },
      { id:'i4', from:'at', to:'life', internal:true }
    ],
    steps: [
      { label:'AMS 宣布就绪', comps:['ready'], links:[], detail:'systemReady 时 AMS/PMS/WMS 都可用；车机调 <b>startHomeOnAllDisplays</b>，不是只起主屏。' },
      { label:'解析 Home', comps:['ready','pms'], links:['i1'], detail:'getHomeIntent 带 <b>CATEGORY_HOME</b> 交 PMS；chooseBestActivity 按优先级与默认设置选出 CarLauncher。' },
      { label:'走 ActivityStarter', comps:['pms','starter'], links:['i2'], detail:'ActivityStarter.execute 做权限与任务栈校验，再进 startActivityUnchecked。' },
      { label:'启动进程', comps:['starter','proc','fork'], links:['i3','e1'], conns:[1], detail:'进程不存在调 AMS.startProcess，经 <b>Zygote socket fork</b>；CarLauncher 没有特殊通道。' },
      { label:'新进程 attach', comps:['fork','at','proc','life'], links:['e2','e3','i4'], conns:[2,3], detail:'ActivityThread.main 进 Looper，attach 后收 launchActivityItem；<b>TransactionExecutor</b> 驱动 onCreate/onStart/onResume。' },
      { label:'多屏分支', comps:['disp'], links:[], detail:'副屏 Home 由 <b>shouldPlaceSecondaryHomeOnDisplay</b> 决定放哪个 display；失败打 Cannot launch home on display。' }
    ]
  },

  /* ============ 第八章 HAL 实战 ============ */

  's8-02': {
    title: '经典 HAL：.so 加载进调用方进程，没有独立进程',
    sub: '模块 id → 候选路径 → dlopen → dlsym → methods->open；之后全走函数指针。',
    groups: [
      { key:'caller', name:'调用方进程', sub:'HAL .so 加载在本进程内', comps:[
        { k:'id', n:'模块 id', s:'sensors / camera / audio' },
        { k:'path', n:'候选路径列表', s:'vendor 优先 · 变体后缀优先' },
        { k:'dlopen', n:'逐个 dlopen', s:'第一个成功就用' },
        { k:'dlsym', n:'dlsym 找符号', s:'HAL_MODULE_INFO_SYM + tag' },
        { k:'open', n:'methods->open', s:'拿 hw_device_t' },
        { k:'fp', n:'函数指针读写', s:'不再经过查找' }
      ]},
      { key:'k', name:'内核', sub:'驱动层', comps:[
        { k:'drv', n:'设备驱动', s:'函数指针最终落到这里' }
      ]}
    ],
    links: [
      { id:'i1', from:'id', to:'path', internal:true },
      { id:'i2', from:'path', to:'dlopen', internal:true },
      { id:'i3', from:'dlopen', to:'dlsym', internal:true },
      { id:'i4', from:'dlsym', to:'open', internal:true },
      { id:'i5', from:'open', to:'fp', internal:true },
      { id:'e1', from:'fp', to:'drv', num:1, label:'ioctl / sysfs 进驱动' }
    ],
    steps: [
      { label:'传入模块 id', comps:['id'], links:[], detail:'就是一个字符串，<b>必须和 .so 文件名前缀一致</b>。' },
      { label:'拼候选路径', comps:['id','path'], links:['i1'], detail:'按 <b>vendor 优先、变体后缀优先</b>拼出若干候选 so 路径。' },
      { label:'逐个 dlopen', comps:['path','dlopen'], links:['i2'], detail:'第一个成功就用；全失败返回错误。<b>经典 HAL 没有独立进程</b>，so 加载进调用方。' },
      { label:'dlsym 找导出符号', comps:['dlopen','dlsym'], links:['i3'], detail:'找 <b>HAL_MODULE_INFO_SYM</b> 拿 hw_module_t 指针，顺带 tag 校验。' },
      { label:'open 拿设备', comps:['dlsym','open'], links:['i4'], detail:'methods->open 传设备 id，得到 <b>hw_device_t</b> 派生的具体设备结构体。' },
      { label:'后续全走函数指针', comps:['open','fp','drv'], links:['i5','e1'], conns:[1], detail:'读写配置调设备结构体里的函数指针，<b>不再经过任何查找</b>；最终落到内核驱动。' }
    ]
  },

  's8-03': {
    title: 'HID 实战：从内核认设备到上层收事件',
    sub: 'dmesg → event 节点 → EventHub 打开 → Mapper 匹配；getevent 直接读节点分段验证。',
    groups: [
      { key:'k', name:'内核', sub:'HID / input 驱动', comps:[
        { k:'hid', n:'HID 驱动注册', s:'dmesg 看 input/hid 行' },
        { k:'node', n:'eventN 节点', s:'/proc/bus/input/devices' },
        { k:'map', n:'HID 映射表', s:'Usage → keycode' }
      ]},
      { key:'if', name:'InputFlinger', sub:'system_server 内 native', comps:[
        { k:'hub', n:'EventHub 打开', s:'dumpsys input 可见' },
        { k:'mapper', n:'Mapper 匹配', s:'键盘 / 摇杆 / 触摸屏' },
        { k:'kl', n:'keylayout 文件', s:'补映射不改应用' }
      ]},
      { key:'sh', name:'getevent（shell）', sub:'验证工具进程', comps:[
        { k:'get', n:'直接读节点', s:'按键看 EV_KEY' }
      ]}
    ],
    links: [
      { id:'i1', from:'hid', to:'node', internal:true },
      { id:'e1', from:'node', to:'hub', num:1, label:'打开 event 节点' },
      { id:'i2', from:'hub', to:'mapper', internal:true },
      { id:'i3', from:'mapper', to:'kl', internal:true },
      { id:'e2', from:'node', to:'get', num:2, label:'getevent 直读验证' },
      { id:'i4', from:'map', to:'node', internal:true }
    ],
    steps: [
      { label:'内核认没认出来', comps:['hid'], links:[], detail:'插上设备抓 <b>dmesg</b>，找 input/hid 行，确认注册成功并生成 event 节点。' },
      { label:'看节点与能力', comps:['hid','node'], links:['i1'], detail:'读 <b>/proc/bus/input/devices</b>：Handlers 有 eventN，B: 行声明事件类型。' },
      { label:'上层打开没有', comps:['node','hub'], links:['e1'], conns:[1], detail:'<b>dumpsys input</b> 里找设备；没出现 = 节点没被打开，问题在权限或配置。' },
      { label:'Mapper 匹配对不对', comps:['hub','mapper'], links:['i2'], detail:'识别成键盘、摇杆还是触摸屏；<b>识别错事件会走错处理路径</b>。' },
      { label:'getevent 直读验证', comps:['node','get'], links:['e2'], conns:[2], detail:'getevent 打开节点按键看 <b>EV_KEY</b>；有原始事件但上层没响应，问题就在上层。' },
      { label:'补描述符映射', comps:['map','kl','node'], links:['i4','i3'], detail:'Usage 没映射就补<b>内核 HID 映射表或 keylayout</b>，不要在应用层绕。' }
    ]
  },

  's8-04': {
    title: 'HIDL：把 HAL 搬出进程，契约先行',
    sub: '.hal → hidl-gen → BnFoo 注册到 hwservicemanager → 客户端 getService 跨进程调。',
    groups: [
      { key:'gen', name:'编译工具链', sub:'hidl-gen', comps:[
        { k:'hal', n:'.hal 契约', s:'hardware/interfaces 下' },
        { k:'gen', n:'生成代码 + 哈希', s:'Bp/Bn · Android.bp' }
      ]},
      { key:'hwsm', name:'hwservicemanager', sub:'HAL 注册表进程', comps:[
        { k:'table', n:'接口名 → 服务', s:'按名查找' }
      ]},
      { key:'halp', name:'HAL 服务进程', sub:'vendor 独立进程', comps:[
        { k:'bn', n:'BnFoo 子类', s:'厂商实现' },
        { k:'reg', n:'registerAsService', s:'启动时注册' },
        { k:'thread', n:'线程模型', s:'耗时自己开线程' }
      ]},
      { key:'c', name:'客户端进程', sub:'system 侧', comps:[
        { k:'get', n:'IFoo::getService', s:'拿跨进程代理' }
      ]}
    ],
    links: [
      { id:'i1', from:'hal', to:'gen', internal:true },
      { id:'e1', from:'gen', to:'bn', num:1, label:'生成桩（编译期）', dashed:true, route:'bottom' },
      { id:'i2', from:'bn', to:'reg', internal:true },
      { id:'e2', from:'reg', to:'table', num:2, label:'注册', reverse:true },
      { id:'e3', from:'get', to:'table', num:3, label:'getService', reverse:true },
      { id:'e4', from:'get', to:'bn', num:4, label:'跨进程调用', reverse:true, route:'bottom' },
      { id:'i3', from:'bn', to:'thread', internal:true }
    ],
    steps: [
      { label:'.hal 契约是源头', comps:['hal'], links:[], detail:'定义在 <b>hardware/interfaces/模块/版本</b> 下；先有契约才有代码。' },
      { label:'hidl-gen 生成', comps:['hal','gen','bn'], links:['i1','e1'], conns:[1], detail:'生成 C++ 代理与桩、Android.bp、<b>接口哈希</b>；虚线 = 编译期。' },
      { label:'实现并注册', comps:['bn','reg','table'], links:['i2','e2'], conns:[2], detail:'厂商实现 BnFoo 子类，启动时 <b>registerAsService</b> 注册到 hwservicemanager。' },
      { label:'客户端按名取', comps:['get','table','bn'], links:['e3','e4'], conns:[3,4], detail:'getService 拿代理后<b>所有调用都是跨进程</b>——这是与经典 HAL 的本质区别。' },
      { label:'线程模型', comps:['bn','thread'], links:['i3'], detail:'HIDL 调用默认在 <b>binder 线程</b>执行；耗时操作必须自己开线程，否则堵住整个服务队列。' },
      { label:'版本升级规矩', comps:['bn'], links:[], detail:'新增方法走<b>次版本</b>，删改走主版本；主版本一变老系统调不到，必须保留旧实现。' }
    ]
  },

  's8-06': {
    title: 'HIDL 实战：服务进程 + init + SELinux 三件齐',
    sub: 'main 注册后进线程池不退出；rc 定启动与身份；策略放行设备节点；四步验证。',
    groups: [
      { key:'hal', name:'HAL 服务进程', sub:'vendor 独立进程', comps:[
        { k:'bn', n:'BnFoo 业务类', s:'耗时自己起线程' },
        { k:'main', n:'main 入口', s:'registerAsService("default")' },
        { k:'pool', n:'线程池循环', s:'不要退出' }
      ]},
      { key:'init', name:'init / SELinux', sub:'启动与策略', comps:[
        { k:'rc', n:'init .rc', s:'user/group · 启动时机' },
        { k:'sep', n:'SELinux 策略', s:'放行设备节点与文件' }
      ]},
      { key:'check', name:'验证（shell）', sub:'四件事', comps:[
        { k:'ps', n:'ps / lshal', s:'进程在 · 注册在' },
        { k:'client', n:'客户端实测', s:'真调一次' }
      ]}
    ],
    links: [
      { id:'i1', from:'bn', to:'main', internal:true },
      { id:'i2', from:'main', to:'pool', internal:true },
      { id:'e1', from:'rc', to:'main', num:1, label:'init 拉起服务' },
      { id:'e2', from:'sep', to:'bn', num:2, label:'策略放行 open', dashed:true },
      { id:'e3', from:'client', to:'bn', num:3, label:'实测调用', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'写 .hal 生成骨架', comps:['bn'], links:[], detail:'hidl-gen 生成 Bp/Bn 与 Android.bp，作为实现基础。' },
      { label:'实现业务类', comps:['bn'], links:[], detail:'继承 BnFoo 实现每个方法；<b>耗时操作自己起线程</b>，别占 binder 线程。' },
      { label:'写服务入口', comps:['bn','main','pool'], links:['i1','i2'], detail:'main 创建实例、<b>registerAsService("default")</b>、进线程池循环，不要退出。' },
      { label:'写 init .rc', comps:['rc','main'], links:['e1'], conns:[1], detail:'声明 service 与启动时机，指定 <b>user/group 与 SELinux 域</b>；必要时 oneshot/disabled。' },
      { label:'补 SELinux 策略', comps:['sep','bn'], links:['e2'], conns:[2], detail:'给服务域加访问设备节点与文件的权限；<b>否则 open 时被拒</b>，logcat 里是 avc denied。' },
      { label:'开机验证四件事', comps:['ps','client','bn'], links:['e3'], conns:[3], detail:'<b>ps 看进程、lshal 看注册、logcat 看权限、客户端实测</b>；四步全过才算通。' }
    ]
  },

  's8-12': {
    title: 'Java 用 AIDL HAL：三层穿透的规矩',
    sub: 'App → 系统服务 Manager → HAL；权限、工作线程、并发行为一个都不能少。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'mgr', n:'现成 Manager', s:'优先用系统封装' },
        { k:'worker', n:'工作线程', s:'跨进程调用会阻塞' },
        { k:'perm', n:'权限 / 系统签名', s:'manifest 先确认' }
      ]},
      { key:'sys', name:'system_server', sub:'或独立服务进程', comps:[
        { k:'svc', n:'系统服务封装', s:'封装 HAL 调用' },
        { k:'conc', n:'并发行为', s:'排队 / 拒绝 / 共享' }
      ]},
      { key:'hal', name:'HAL 进程', sub:'vendor AIDL HAL', comps:[
        { k:'impl', n:'AIDL HAL 实现', s:'真正碰硬件' }
      ]}
    ],
    links: [
      { id:'i1', from:'mgr', to:'worker', internal:true },
      { id:'e1', from:'mgr', to:'svc', num:1, label:'Binder 调 Manager' },
      { id:'e2', from:'svc', to:'impl', num:2, label:'服务调 HAL' },
      { id:'i2', from:'svc', to:'conc', internal:true },
      { id:'i3', from:'perm', to:'mgr', internal:true }
    ],
    steps: [
      { label:'先找现成 Manager', comps:['mgr'], links:[], detail:'大多数硬件能力已有系统服务与 Manager；<b>优先用现成的，不要自己起服务</b>。' },
      { label:'确认权限要求', comps:['perm','mgr'], links:['i3'], detail:'多数硬件 API 要特定权限或<b>系统签名</b>；先在 manifest 与文档确认。' },
      { label:'调用放工作线程', comps:['mgr','worker','svc'], links:['i1','e1'], conns:[1], detail:'跨进程调用会阻塞，<b>UI 线程调必然卡顿</b>；用线程池或异步回调。' },
      { label:'确认服务端并发', comps:['svc','conc'], links:['i2'], detail:'多应用同时调同一能力：排队、拒绝还是共享？<b>问清楚再写</b>。' },
      { label:'新能力走新增服务', comps:['svc','impl'], links:['e2'], conns:[2], detail:'在 system_server 或独立进程加服务封装 HAL，再经 SDK 暴露；<b>应用不直连 HAL</b>。' },
      { label:'验证权限边界', comps:['perm'], links:[], detail:'用无权限普通应用调一次，<b>被拒绝才是正确的</b>。' }
    ]
  },

  /* ============ 第十章 自定义系统服务 ============ */

  's10-09': {
    title: '自定义系统服务：AIDL / Service / Manager 三角',
    sub: 'Stub 在 system_server，Manager 与 fetcher 在应用进程；SELinux 不配应用就被 MAC 拦。',
    groups: [
      { key:'app', name:'应用进程', sub:'framework 代码跑在这里', comps:[
        { k:'ctx', n:'Context 常量', s:'ENJOY_SERVICE = "enjoy"' },
        { k:'reg', n:'SystemServiceRegistry', s:'fetcher：getService → asInterface' },
        { k:'mgr', n:'EnjoyManager', s:'透传 + RemoteException' }
      ]},
      { key:'sm', name:'servicemanager', sub:'注册表', comps:[
        { k:'table', n:'名字 → Binder', s:'enjoy' }
      ]},
      { key:'sys', name:'system_server', sub:'服务端', comps:[
        { k:'stub', n:'EnjoyManagerService', s:'继承 IEnjoyManager.Stub' },
        { k:'add', n:'SystemServer addService', s:'注册入口' }
      ]}
    ],
    links: [
      { id:'e1', from:'add', to:'table', num:1, label:'addService 注册', reverse:true },
      { id:'i1', from:'ctx', to:'reg', internal:true },
      { id:'e2', from:'reg', to:'table', num:2, label:'getServiceOrThrow' },
      { id:'e3', from:'table', to:'mgr', num:3, label:'IBinder → new Manager', reverse:true },
      { id:'i2', from:'reg', to:'mgr', internal:true },
      { id:'e4', from:'mgr', to:'stub', num:4, label:'跨进程调方法', route:'bottom' }
    ],
    steps: [
      { label:'先想清接口边界', comps:['mgr','stub'], links:[], detail:'方法参数与返回值都要能 <b>Parcel 序列化</b>；自定义对象先实现 Parcelable。' },
      { label:'AIDL 放 core/java', comps:['stub'], links:[], detail:'IEnjoyManager.aidl 放 <b>frameworks/base/core/java</b> 下才编进 framework，应用才拿得到接口。' },
      { label:'服务端实现', comps:['stub','add','table'], links:['e1'], conns:[1], detail:'services/core/java 下继承 Stub 实现；SystemServer 里 <b>ServiceManager.addService</b> 注册。' },
      { label:'客户端 Manager 与 fetcher', comps:['ctx','reg','table','mgr'], links:['i1','e2','e3','i2'], conns:[2,3], detail:'Registry 注册 fetcher：<b>getSystemService 时在应用进程里</b> getService → asInterface → new Manager。' },
      { label:'补 SELinux', comps:['table'], links:[], detail:'service_contexts / service.te 声明类型，untrusted_app.te 允许查找；<b>不配应用调用被 MAC 拦</b>。' },
      { label:'三角各在哪', comps:['mgr','stub','table'], links:['e4'], conns:[4], detail:'Manager 与 fetcher 在<b>应用进程</b>，Stub 在 system_server，名字在 servicemanager——三处名字必须一致。' }
    ]
  },

  's10-10': {
    title: '写 AIDL 与 Stub：编译清单别漏，生成代码读一遍',
    sub: 'aidl → Android.mk → mm 生成 IEnjoyManager.java；最小验证打通链路。',
    groups: [
      { key:'gen', name:'编译工具链', sub:'aidl / mm', comps:[
        { k:'aidl', n:'IEnjoyManager.aidl', s:'package 与目录一致' },
        { k:'mk', n:'Android.mk 清单', s:'LOCAL_SRC_FILES 追加' },
        { k:'out', n:'生成的 .java', s:'Stub / Proxy / code' }
      ]},
      { key:'sys', name:'system_server', sub:'服务端', comps:[
        { k:'stub', n:'Stub 子类', s:'throws RemoteException' }
      ]},
      { key:'app', name:'验证进程', sub:'临时测试代码', comps:[
        { k:'proxy', n:'getService + asInterface', s:'调 sendMessage' }
      ]}
    ],
    links: [
      { id:'i1', from:'aidl', to:'mk', internal:true },
      { id:'i2', from:'mk', to:'out', internal:true },
      { id:'e1', from:'out', to:'stub', num:1, label:'生成 Stub（编译期）', dashed:true },
      { id:'e2', from:'out', to:'proxy', num:2, label:'生成 Proxy（编译期）', dashed:true, route:'bottom' },
      { id:'e3', from:'proxy', to:'stub', num:3, label:'transact 验证', route:'bottom' }
    ],
    steps: [
      { label:'建 aidl 文件', comps:['aidl'], links:[], detail:'第一行必须是 <b>package 声明</b>，且与目录结构一致。' },
      { label:'声明接口方法', comps:['aidl'], links:[], detail:'参数在 AIDL 支持范围内；传对象先实现 <b>Parcelable</b> 并单独写 .aidl 声明。' },
      { label:'加进编译清单', comps:['aidl','mk'], links:['i1'], detail:'Android.mk 的 <b>LOCAL_SRC_FILES</b> 追加 aidl 路径；漏了它不参与编译。' },
      { label:'实现 Stub 子类', comps:['stub'], links:[], detail:'方法签名带 <b>throws RemoteException</b>；内部不要做耗时操作。' },
      { label:'编一次读生成代码', comps:['mk','out','stub','proxy'], links:['i2','e1','e2'], conns:[1,2], detail:'mm 编 framework，out 里搜 IEnjoyManager.java；读 <b>onTransact 与 Proxy</b>，确认 transaction code 符合预期。' },
      { label:'最小验证', comps:['proxy','stub'], links:['e3'], conns:[3], detail:'getService → asInterface → 调 sendMessage，看 <b>system_server 日志</b>打印即链路通。' }
    ]
  },

  's10-11': {
    title: 'Manager 与 Context 常量：fetcher 在应用进程跑',
    sub: 'getSystemService → Registry fetcher → getServiceOrThrow → asInterface → new Manager。',
    groups: [
      { key:'app', name:'应用进程', sub:'framework 客户端代码', comps:[
        { k:'ctx', n:'Context.ENJOY_SERVICE', s:'常量挨着同类放' },
        { k:'fetch', n:'Registry fetcher', s:'static 块 registerService' },
        { k:'get', n:'getServiceOrThrow', s:'拿 IBinder' },
        { k:'asif', n:'Stub.asInterface', s:'转接口' },
        { k:'mgr', n:'new EnjoyManager', s:'透传 + 捕获异常' }
      ]},
      { key:'sys', name:'system_server', sub:'服务端', comps:[
        { k:'svc', n:'EnjoyManagerService', s:'日志验证落点' }
      ]}
    ],
    links: [
      { id:'i1', from:'ctx', to:'fetch', internal:true },
      { id:'i2', from:'fetch', to:'get', internal:true },
      { id:'i3', from:'get', to:'asif', internal:true },
      { id:'i4', from:'asif', to:'mgr', internal:true },
      { id:'e1', from:'mgr', to:'svc', num:1, label:'跨进程调方法' }
    ],
    steps: [
      { label:'Context 加常量', comps:['ctx'], links:[], detail:'Context.java 加 <b>ENJOY_SERVICE = "enjoy"</b>，位置挨着同类常量。' },
      { label:'写 Manager 类', comps:['mgr'], links:[], detail:'构造接收 IEnjoyManager；方法透传并<b>捕获 RemoteException</b>。' },
      { label:'Registry 注册 fetcher', comps:['ctx','fetch'], links:['i1'], detail:'static 块里 <b>registerService(常量, Manager.class, fetcher)</b>；这段代码跑在应用进程。' },
      { label:'fetcher 取 Binder 转接口', comps:['fetch','get','asif','mgr'], links:['i2','i3','i4'], detail:'getServiceOrThrow → <b>asInterface</b> → new EnjoyManager；同进程时 asInterface 返回本地实现。' },
      { label:'验证取服务链路', comps:['mgr','svc'], links:['e1'], conns:[1], detail:'getSystemService 非 null，调方法看 <b>system_server 日志</b>。' },
      { label:'服务名三处一致', comps:['ctx'], links:[], detail:'全局搜 "enjoy"：<b>SystemServer、Registry、SELinux</b> 三处大小写下划线都要对。' }
    ]
  },

  's10-12': {
    title: 'SystemServer 注册：选段、防 if、验可见',
    sub: 'addService 放对启动段；service list 与 dumpsys 双验证。',
    groups: [
      { key:'sys', name:'system_server', sub:'注册发起方', comps:[
        { k:'seg', n:'选启动段', s:'业务服务放 startOtherServices' },
        { k:'add', n:'addService', s:'allowIsolated / dump 优先级' },
        { k:'if', n:'if 分支检查', s:'feature flag 是第一嫌疑' }
      ]},
      { key:'sm', name:'servicemanager', sub:'注册表', comps:[
        { k:'list', n:'service list', s:'grep enjoy 可见' }
      ]},
      { key:'app', name:'应用 / shell', sub:'消费与验证', comps:[
        { k:'reg', n:'Registry 配对', s:'缺条目取不到 Manager' },
        { k:'dump', n:'dumpsys enjoy', s:'内部状态按预期输出' }
      ]}
    ],
    links: [
      { id:'i1', from:'seg', to:'add', internal:true },
      { id:'e1', from:'add', to:'list', num:1, label:'注册进表' },
      { id:'e2', from:'reg', to:'list', num:2, label:'getSystemService 查询', reverse:true },
      { id:'e3', from:'dump', to:'add', num:3, label:'dumpsys 进服务', reverse:true, route:'bottom' },
      { id:'i2', from:'add', to:'if', internal:true }
    ],
    steps: [
      { label:'选对启动段', comps:['seg'], links:[], detail:'bootstrap / core / other 三段按依赖选；<b>业务服务一般放 startOtherServices</b>。' },
      { label:'写注册语句', comps:['seg','add','list'], links:['i1','e1'], conns:[1], detail:'ServiceManager.addService(常量, new Service(), false, <b>DUMP_FLAG_PRIORITY_NORMAL</b>)。' },
      { label:'确认真的会执行', comps:['add','if'], links:['i2'], detail:'检查有没有被包在 <b>feature flag / product 判断</b>里；这是“写了没生效”的第一嫌疑。' },
      { label:'Registry 配对', comps:['reg','list'], links:['e2'], conns:[2], detail:'SystemServiceRegistry 必须有对应条目，<b>否则应用取不到 Manager</b>。' },
      { label:'service list 验证', comps:['list'], links:[], detail:'<b>adb shell service list | grep enjoy</b>；看不到 = addService 没执行或被覆盖。' },
      { label:'dumpsys 验证', comps:['dump','add'], links:['e3'], conns:[3], detail:'dumpsys -l 有 enjoy，再 <b>dumpsys enjoy</b> 看内部状态输出。' }
    ]
  },

  /* ============ 第二十一章 lmkd ============ */

  's21-04': {
    title: 'lmkd 启动：救火队自己不能被困住',
    sub: 'rc 给能力与 socket；PSI 优先 vmpressure 兜底；mlockall + SCHED_FIFO 保命。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'rc', n:'lmkd.rc', s:'capabilities 四项 · class main' },
        { k:'sock', n:'socket 定义', s:'seqpacket + passcred' }
      ]},
      { key:'lmkd', name:'lmkd 进程', sub:'独立 native 进程', comps:[
        { k:'props', n:'update_props', s:'ro.lmk.* 决定策略' },
        { k:'mon', n:'init_monitors', s:'PSI 优先 · vmpressure 兜底' },
        { k:'lock', n:'mlockall + FIFO', s:'锁内存 · 提优先级' },
        { k:'loop', n:'mainloop epoll', s:'命令 / 压力 / 定时' }
      ]},
      { key:'ams', name:'system_server', sub:'AMS 控制方', comps:[
        { k:'cmd', n:'控制命令', s:'必须验证发送方是 system' }
      ]}
    ],
    links: [
      { id:'e1', from:'rc', to:'props', num:1, label:'init 拉起' },
      { id:'i1', from:'props', to:'mon', internal:true },
      { id:'i2', from:'mon', to:'lock', internal:true },
      { id:'i3', from:'lock', to:'loop', internal:true },
      { id:'e2', from:'cmd', to:'loop', num:2, label:'socket 控制通道', reverse:true },
      { id:'i4', from:'sock', to:'rc', internal:true }
    ],
    steps: [
      { label:'rc 怎么定义', comps:['rc','props'], links:['e1'], conns:[1], detail:'service 指定可执行文件；<b>capabilities 四项</b>；socket 建控制通道；class_start_main 随主类启动。' },
      { label:'socket 选型', comps:['sock','cmd'], links:['i4'], detail:'<b>seqpacket 保留消息边界</b>，passcred 传凭据；命令不能粘连，且必须验证发送方是 system。' },
      { label:'读属性', comps:['props'], links:[], detail:'<b>ro.lmk.*</b> 决定 PSI 还是 vmpressure、阈值、是否用 minfree 表。' },
      { label:'初始化监视器', comps:['props','mon'], links:['i1'], detail:'先试 <b>PSI</b>，失败回退 vmpressure；epoll 注册对应 fd。' },
      { label:'锁内存提优先级', comps:['mon','lock'], links:['i2'], detail:'<b>mlockall + SCHED_FIFO</b>：内存压力下救火队自己不能被换出或饿死。' },
      { label:'进主循环', comps:['lock','loop','cmd'], links:['i3','e2'], conns:[2], detail:'epoll_wait 等三类事件：<b>AMS 命令、压力通知、水位定时（60s）</b>。' }
    ]
  },

  's21-10': {
    title: 'AMS 与 lmkd：分值谁算、谁存、谁杀',
    sub: 'AMS 算分推送，lmkd 只按数值比较；误杀的根因常在 AMS 侧策略。',
    groups: [
      { key:'ams', name:'system_server', sub:'AMS', comps:[
        { k:'levels', n:'updateOomLevels', s:'开机算 minfree 分级表' },
        { k:'adj', n:'setOomAdj', s:'前后台 / 绑定 / 通知变化' },
        { k:'write', n:'writeLmkd', s:'socket 命令 + 参数' }
      ]},
      { key:'lmkd', name:'lmkd 进程', sub:'执行查杀', comps:[
        { k:'ctrl', n:'ctrl_command_handler', s:'解析 LMK_TARGET / PROCPRI' },
        { k:'rec', n:'pid 分值记录', s:'只按数值比较' },
        { k:'kill', n:'压力下查杀', s:'不理解业务' }
      ]},
      { key:'k', name:'内核', sub:'压力源', comps:[
        { k:'psi', n:'PSI / vmpressure', s:'压力事件通知' }
      ]}
    ],
    links: [
      { id:'i1', from:'levels', to:'adj', internal:true },
      { id:'i2', from:'adj', to:'write', internal:true },
      { id:'e1', from:'write', to:'ctrl', num:1, label:'socket 下发分值' },
      { id:'i3', from:'ctrl', to:'rec', internal:true },
      { id:'e2', from:'psi', to:'kill', num:2, label:'压力触发', reverse:true },
      { id:'i4', from:'rec', to:'kill', internal:true }
    ],
    steps: [
      { label:'开机下发分级表', comps:['levels','write','ctrl'], links:['i1','i2','e1'], conns:[1], detail:'updateOomLevels 按设备内存算 <b>minfree 分级表</b>，LMK_TARGET 下发。' },
      { label:'运行中推分值', comps:['adj','write','ctrl'], links:['i2','e1'], conns:[1], detail:'前后台切换、服务绑定、通知可见性变化都触发 <b>setOomAdj</b> 推新分。' },
      { label:'通道与解析', comps:['write','ctrl','rec'], links:['e1','i3'], conns:[1], detail:'writeLmkd 走 socket；<b>ctrl_command_handler</b> 解析后更新 pid 记录。' },
      { label:'分值语义', comps:['rec'], links:[], detail:'<b>负值重要</b>（前台/可感知），<b>正值可牺牲</b>（后台/缓存/空）；lmkd 只比数值。' },
      { label:'压力来了才杀', comps:['psi','kill','rec'], links:['e2','i4'], conns:[2], detail:'内核压力事件触发查杀，按分值从大到小；<b>一致性用 dumpsys activity processes 对照 lmkd 日志</b>。' },
      { label:'误杀根因在 AMS', comps:['adj'], links:[], detail:'后台播音乐被算成普通后台就会被杀；<b>问题在 AMS 分值策略，不在 lmkd</b>。' }
    ]
  },

  /* ============ 第二十章 CAN → VHAL ============ */

  's20-13': {
    title: '车窗信号之旅：CAN 位 → 属性 → 订阅回调',
    sub: '仲裁在物理层，DBC 解析在 MCU，属性抽象在 VHAL，权限频率在 CarPropertyService。',
    groups: [
      { key:'mcu', name:'CAN 总线 / MCU', sub:'车控侧', comps:[
        { k:'phy', n:'差分线与仲裁', s:'显性 0 覆盖隐性 1' },
        { k:'dbc', n:'DBC 解析', s:'帧 → 信号' }
      ]},
      { key:'vhal', name:'VHAL 进程', sub:'vendor 侧', comps:[
        { k:'prop', n:'VehiclePropValue', s:'id / 区域 / 时间戳 / 值' },
        { k:'sub', n:'IVehicle.subscribe', s:'订阅下发' },
        { k:'evt', n:'变化回调', s:'异步上抛' }
      ]},
      { key:'car', name:'CarService 进程', sub:'com.android.car', comps:[
        { k:'cps', n:'CarPropertyService', s:'权限 + 频率校验' },
        { k:'halc', n:'HalClient', s:'逐层下传' }
      ]},
      { key:'app', name:'应用进程', sub:'车控 App', comps:[
        { k:'reg', n:'registerCallback', s:'CarPropertyManager' },
        { k:'cb', n:'onChangeEvent', s:'不要假设立刻生效' }
      ]}
    ],
    links: [
      { id:'i1', from:'phy', to:'dbc', internal:true },
      { id:'e1', from:'dbc', to:'prop', num:1, label:'串行链路交 Android' },
      { id:'e2', from:'reg', to:'cps', num:2, label:'Binder 注册订阅', reverse:true },
      { id:'i2', from:'cps', to:'halc', internal:true },
      { id:'e3', from:'halc', to:'sub', num:3, label:'subscribe 下传', reverse:true },
      { id:'i3', from:'sub', to:'evt', internal:true },
      { id:'e4', from:'evt', to:'cb', num:4, label:'事件逐层回流', route:'bottom' }
    ],
    steps: [
      { label:'物理层传位', comps:['phy'], links:[], detail:'差分线压差分显性 0 / 隐性 1；<b>显性覆盖隐性</b>就是仲裁的物理机制。' },
      { label:'帧与仲裁', comps:['phy'], links:[], detail:'11 位 ID 边发边听；发隐性读到显性就退出——<b>ID 越小越早赢</b>。' },
      { label:'MCU 翻译', comps:['phy','dbc','prop'], links:['i1','e1'], conns:[1], detail:'MCU 按 <b>DBC</b> 解析成信号，经串行链路或虚拟 CPU 交给 Android 侧。' },
      { label:'VHAL 抽象成属性', comps:['prop'], links:[], detail:'包装成 <b>VehiclePropValue</b>：id、区域、时间戳、值；应用不再关心字节序与位偏移。' },
      { label:'注册订阅', comps:['reg','cps','halc','sub'], links:['e2','i2','e3'], conns:[2,3], detail:'registerCallback 经 Binder 到 CarPropertyService，<b>校验权限与频率</b>后逐层下传到 IVehicle.subscribe。' },
      { label:'事件回流', comps:['sub','evt','cb'], links:['i3','e4'], conns:[4], detail:'HAL 检测变化回调逐层上抛到 <b>onChangeEvent</b>；整条链异步，别假设设置后立刻生效。' }
    ]
  },

  /* ============ 第二十六章 Watchdog ============ */

  's26-05': {
    title: 'Watchdog：system_server 卡死的救场链',
    sub: '30s 周期检查 → 收栈写 traces → 重启框架；车机还要保仪表不黑。',
    groups: [
      { key:'sys', name:'system_server', sub:'被监控也自救', comps:[
        { k:'wd', n:'Watchdog', s:'每 30s 投检查' },
        { k:'mon', n:'被监控线程', s:'上轮未完成累计 blocked' },
        { k:'trace', n:'收栈写 traces', s:'/data/anr + dropbox' }
      ]},
      { key:'logd', name:'logd / dropbox', sub:'日志进程', comps:[
        { k:'drop', n:'dropbox 落盘', s:'栈 / 锁 / CPU 负载' }
      ]},
      { key:'init', name:'init 进程', sub:'重启执行者', comps:[
        { k:'restart', n:'重启框架', s:'zygote 重拉 · 仪表不跟黑' }
      ]}
    ],
    links: [
      { id:'i1', from:'wd', to:'mon', internal:true },
      { id:'i2', from:'mon', to:'trace', internal:true },
      { id:'e1', from:'trace', to:'drop', num:1, label:'写 dropbox' },
      { id:'e2', from:'wd', to:'restart', num:2, label:'杀进程 → init 重拉', route:'bottom' }
    ],
    steps: [
      { label:'周期检查', comps:['wd','mon'], links:['i1'], detail:'每 <b>30 秒</b>向被监控线程投检查；上一轮没完成就累计 blocked。' },
      { label:'判定卡死', comps:['mon','trace'], links:['i2'], detail:'连续多轮无响应判定卡死，开始收集<b>各线程栈与锁信息</b>。' },
      { label:'写 traces', comps:['trace','drop'], links:['e1'], conns:[1], detail:'Java 与 native 栈、锁持有关系、CPU 负载写 <b>/data/anr 与 dropbox</b>。' },
      { label:'选择恢复级别', comps:['wd','restart'], links:['e2'], conns:[2], detail:'能只重启框架就只重启框架；无法恢复才整机重启。<b>车机上仪表不能跟着黑</b>。' },
      { label:'事后定位', comps:['trace'], links:[], detail:'从 traces 找<b>持锁线程与阻塞点</b>：死锁、IO 还是 Binder 对端。' }
    ]
  },

  /* ============ 收尾批：窗口动画 / BLAST / 性能 ============ */

  's5-11': {
    title: '冻屏排查：四层各自验活',
    sub: '系统活不活 → App 画不画 → SF 合不合 → WMS 堵不堵 → 内核 hang 不 hang。',
    groups: [
      { key:'app', name:'应用进程', sub:'绘制端', comps:[
        { k:'gfx', n:'gfxinfo 帧数', s:'两次对比涨不涨' }
      ]},
      { key:'sys', name:'system_server', sub:'WMS', comps:[
        { k:'wms', n:'WMS 主线程', s:'持锁 / 锁等待日志' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'合成端', comps:[
        { k:'count', n:'合成帧计数', s:'两次对比动不动' }
      ]},
      { key:'k', name:'内核 / 驱动', sub:'GPU · DPU', comps:[
        { k:'dmesg', n:'dmesg 关键字', s:'GPU hang / DPU timeout' }
      ]}
    ],
    links: [
      { id:'e1', from:'gfx', to:'count', num:1, label:'buffer 提交', route:'bottom' },
      { id:'e2', from:'wms', to:'count', num:2, label:'窗口状态' },
      { id:'e3', from:'count', to:'dmesg', num:3, label:'合成送显' }
    ],
    steps: [
      { label:'先确认系统存活', comps:[], links:[], detail:'时间跳不跳、语音应不应、logcat 出不出；<b>有一项正常就是画面链路问题</b>，不是死机。' },
      { label:'App 还在画吗', comps:['gfx'], links:[], detail:'gfxinfo 抓两次比帧数：<b>涨 = 问题在合成侧</b>；不涨 = 绘制端停了，往 App 或 WMS 查。' },
      { label:'SF 还在合吗', comps:['gfx','count'], links:['e1'], conns:[1], detail:'SF 统计抓两次比帧计数与耗时；<b>计数不动 = 合成停摆</b>，转向 GPU/DPU。' },
      { label:'WMS 主线程堵没堵', comps:['wms','count'], links:['e2'], conns:[2], detail:'抓 system_server 堆栈或锁等待日志；<b>长时间持锁 = 调度被堵</b>。' },
      { label:'下沉内核与驱动', comps:['count','dmesg'], links:['e3'], conns:[3], detail:'dmesg 搜 <b>GPU hang / DPU timeout / underflow</b>；到这层基本是硬件或驱动问题。' }
    ]
  },

  's5-19': {
    title: '窗口动画：Leash 父图层 + 每帧 Transaction',
    sub: '变换作用在临时父图层上，App 不重绘；结束 reparent 回原父，做不好就跳一下。',
    groups: [
      { key:'sys', name:'system_server', sub:'WMS 动画侧', comps:[
        { k:'spec', n:'动画定义选择', s:'窗口类型 / 转场 / 配置' },
        { k:'anim', n:'WindowAnimator', s:'每 vsync 算进度' },
        { k:'txn', n:'Transaction', s:'位置 / 缩放 / 透明度' },
        { k:'merge', n:'结束合并', s:'reparent 回原父 · 移 Leash' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'图层侧', comps:[
        { k:'leash', n:'Leash 临时父图层', s:'变换作用在它上面' },
        { k:'comp', n:'按新属性合成', s:'下一帧生效' }
      ]},
      { key:'app', name:'应用进程', sub:'内容不动', comps:[
        { k:'sc', n:'窗口 SurfaceControl', s:'被 reparent 进 Leash' },
        { k:'content', n:'内容不重绘', s:'动画省就省在这' }
      ]}
    ],
    links: [
      { id:'i1', from:'spec', to:'anim', internal:true },
      { id:'i2', from:'anim', to:'txn', internal:true },
      { id:'e1', from:'txn', to:'leash', num:1, label:'建 Leash + 每帧提交' },
      { id:'e2', from:'leash', to:'sc', num:2, label:'reparent 窗口', reverse:true },
      { id:'i3', from:'leash', to:'comp', internal:true },
      { id:'i4', from:'txn', to:'merge', internal:true },
      { id:'e3', from:'merge', to:'sc', num:3, label:'结束 reparent 回去', reverse:true, route:'bottom' }
    ],
    steps: [
      { label:'动画从哪来', comps:['spec'], links:[], detail:'显示/隐藏/转场时 WMS 按窗口类型与配置选 <b>AnimationSpec 或 Transition 规则</b>。' },
      { label:'创建 Leash', comps:['txn','leash','sc'], links:['e1','e2'], conns:[1,2], detail:'建临时父图层，把窗口 SurfaceControl <b>reparent 进去</b>；之后变换作用在父图层上。' },
      { label:'每帧推进', comps:['spec','anim','txn'], links:['i1','i2'], detail:'WindowAnimator 每个 vsync 算进度，写位置/缩放/透明度进 <b>Transaction</b>。' },
      { label:'原子提交 SF', comps:['txn','leash','comp','content'], links:['e1','i3'], conns:[1], detail:'SF 下一帧按新属性合成；<b>属性变化不触发 App 重绘</b>，所以动画很省。' },
      { label:'结束并合并', comps:['merge','sc'], links:['i4','e3'], conns:[3], detail:'reparent 回原父、移除 Leash、恢复静态属性；<b>做不好就“动画结束跳一下”</b>。' }
    ]
  },

  's22-05': {
    title: 'BLAST 反向链：释放由回调驱动',
    sub: 'commit 异步完成时间不定，所以 releaseBuffer 必须等 SF 的 onTransactionCompleted。',
    groups: [
      { key:'app', name:'应用进程', sub:'BLASTBufferQueue', comps:[
        { k:'avail', n:'onFrameAvailable', s:'ConsumerBase 调起' },
        { k:'acq', n:'acquireBuffer', s:'expectedPresent=0' },
        { k:'commit', n:'组装事务提交', s:'commit 异步' },
        { k:'cb', n:'onTransactionCompleted', s:'Listener → thunk promote' },
        { k:'rel', n:'releaseBufferCallback', s:'落回 releaseBuffer' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'事务消费方', comps:[
        { k:'done', n:'事务完成', s:'回调驱动释放' }
      ]}
    ],
    links: [
      { id:'i1', from:'avail', to:'acq', internal:true },
      { id:'i2', from:'acq', to:'commit', internal:true },
      { id:'e1', from:'commit', to:'done', num:1, label:'异步提交事务' },
      { id:'e2', from:'done', to:'cb', num:2, label:'Binder 完成回调', reverse:true },
      { id:'i3', from:'cb', to:'rel', internal:true }
    ],
    steps: [
      { label:'正向入口', comps:['avail'], links:[], detail:'onFrameAvailable 里核心一句：<b>processNextBufferLocked(nextTransactionSet())</b>。' },
      { label:'acquire 的参数', comps:['avail','acq'], links:['i1'], detail:'mBufferItemConsumer->acquireBuffer(&item, <b>0</b>, false)；expectedPresent 传 0。' },
      { label:'事务提交是异步的', comps:['acq','commit','done'], links:['i2','e1'], conns:[1], detail:'组装 SurfaceControl 事务提交 SF；<b>完成时间不确定</b>，决定释放必须由回调驱动。' },
      { label:'反向链起点', comps:['done','cb'], links:['e2'], conns:[2], detail:'SF 完成后 Binder 回调 <b>onTransactionCompleted</b> → TransactionCompletedListener。' },
      { label:'经过 thunk', comps:['cb'], links:[], detail:'thunk 从 wp <b>promote</b> 出对象，调 releaseBufferCallback(id, fence, maxAcquired…)。' },
      { label:'落回 releaseBuffer', comps:['cb','rel'], links:['i3'], detail:'BufferItemConsumer::releaseBuffer → ConsumerBase → BufferQueueConsumer；<b>buffer 这时才真正归还</b>。' }
    ]
  },

  's22-11': {
    title: 'GraphicBuffer 共享：传的是句柄不是像素',
    sub: 'flatten 两个数组几十字节；importBuffer 经 mapper HAL 建映射；lock/unlock 成对。',
    groups: [
      { key:'p', name:'生产进程', sub:'如相机 / App', comps:[
        { k:'flat', n:'flatten', s:'宽高 stride format usage' },
        { k:'fds', n:'buffer 数组 + fds 数组', s:'handle 的 fd 走 fds' }
      ]},
      { key:'c', name:'消费进程', sub:'如 SF / 编码器', comps:[
        { k:'unflat', n:'unflatten', s:'重建 handle 结构 · 未映射' },
        { k:'import', n:'importBuffer', s:'拿可用 buffer_handle_t' },
        { k:'lock', n:'lock / unlock', s:'CPU 指针 · releaseFence' },
        { k:'free', n:'freeBuffer', s:'结束映射' }
      ]},
      { key:'hal', name:'mapper HAL', sub:'vendor 侧', comps:[
        { k:'map', n:'建立映射', s:'同一块物理内存' }
      ]}
    ],
    links: [
      { id:'i1', from:'flat', to:'fds', internal:true },
      { id:'e1', from:'fds', to:'unflat', num:1, label:'Binder 传两个数组' },
      { id:'i2', from:'unflat', to:'import', internal:true },
      { id:'e2', from:'import', to:'map', num:2, label:'importBuffer' },
      { id:'e3', from:'map', to:'import', num:3, label:'映射建立返回句柄', reverse:true },
      { id:'i3', from:'import', to:'lock', internal:true },
      { id:'i4', from:'lock', to:'free', internal:true }
    ],
    steps: [
      { label:'生产侧序列化', comps:['flat','fds'], links:['i1'], detail:'flatten 把属性写 buffer 数组、<b>handle 的 fd 写 fds 数组</b>。' },
      { label:'跨进程只传句柄', comps:['fds','unflat'], links:['e1'], conns:[1], detail:'Binder 传两个数组，<b>几十字节，与分辨率无关</b>——像素从不拷贝。' },
      { label:'消费侧反序列化', comps:['unflat'], links:[], detail:'unflatten 按 numFds/numInts 重建 handle；<b>只重建结构，未映射</b>。' },
      { label:'mapper HAL 建映射', comps:['import','map','lock'], links:['i2','e2','e3'], conns:[2,3], detail:'<b>GraphicBufferMapper::importBuffer</b> 让 mapper HAL 在本进程建映射。' },
      { label:'访问与归还', comps:['lock','free'], links:['i3','i4'], detail:'lock 拿 CPU 指针、unlock 交 <b>releaseFence</b>、freeBuffer 结束映射；四步成对缺一泄漏。' },
      { label:'验证共享成立', comps:['flat','lock'], links:[], detail:'生产进程改像素，消费进程 lock 后能读到——<b>共享同一块物理内存，不是拷贝</b>。' }
    ]
  },

  's22-13': {
    title: 'VSync 源头：HWC 回调进 SF 的 Scheduler',
    sub: 'setCallback(this) 后 Hotplug 立即上报；initScheduler 建 app/sf 连接。',
    groups: [
      { key:'sf', name:'SurfaceFlinger', sub:'独立进程', comps:[
        { k:'init', n:'SF::init', s:'createHWComposer' },
        { k:'setcb', n:'setCallback(this)', s:'实现 ComposerCallback' },
        { k:'hot', n:'onComposerHalHotplug', s:'主线程立即处理否则投递' },
        { k:'sched', n:'initScheduler', s:'RefreshRateConfigs / VsyncModulator' },
        { k:'conn', n:'createConnection', s:'app / appSF / sf' }
      ]},
      { key:'hwc', name:'composer HAL 进程', sub:'vendor 侧', comps:[
        { k:'svc', n:'HWC 服务', s:'硬件事件源' },
        { k:'vsync', n:'VSYNC / Hotplug', s:'上报给 SF' }
      ]}
    ],
    links: [
      { id:'e1', from:'init', to:'svc', num:1, label:'取 composer 服务' },
      { id:'i1', from:'init', to:'setcb', internal:true },
      { id:'e2', from:'setcb', to:'svc', num:2, label:'注册回调' },
      { id:'e3', from:'vsync', to:'hot', num:3, label:'Hotplug 立即上报', reverse:true },
      { id:'i2', from:'hot', to:'sched', internal:true },
      { id:'i3', from:'sched', to:'conn', internal:true }
    ],
    steps: [
      { label:'从 SF::init 起', comps:['init','svc'], links:['e1'], conns:[1], detail:'setHwComposer(createHWComposer(<b>mHWcServiceName</b>))，然后 setCallback(this)。' },
      { label:'setCallback 的意义', comps:['init','setcb','svc'], links:['i1','e2'], conns:[2], detail:'this 就是 SF，它实现 <b>HWC2::ComposerCallback</b>；从此硬件事件回调到 SF。' },
      { label:'Hotplug 立即上报', comps:['vsync','hot'], links:['e3'], conns:[3], detail:'setCallback 后 HWC <b>立即报一个 Hotplug</b>；主线程就立即处理，否则投递。' },
      { label:'进 initScheduler', comps:['hot','sched'], links:['i2'], detail:'内部主屏且 CONNECTED 才调 <b>initScheduler(state)</b>。' },
      { label:'建了什么', comps:['sched','conn'], links:['i3'], detail:'RefreshRateConfigs、VsyncConfiguration、VsyncModulator、Scheduler，再 <b>createConnection("app"/"appSF")</b>。' },
      { label:'dump 验证', comps:['conn'], links:[], detail:'dumpsys SurfaceFlinger 的 VSyncDispatch 段应有 <b>sf / appSF / app</b> 三条目及 workDuration。' }
    ]
  },

  's13-05': {
    title: 'name-server 随 init 启动：目录、service、SELinux',
    sub: 'UDS 目录先建；-u TCP 打通跨系统；avc denied 是最容易漏的一步。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'dir', n:'mkdir UDS 目录', s:'post-fs-data · 0755 system' },
        { k:'svc', n:'service 段', s:'-u tcp://:60000 -n android' },
        { k:'sep', n:'SEAndroid 策略', s:'不授权 socket 建不起来' }
      ]},
      { key:'ns', name:'name-server 进程', sub:'/system/bin', comps:[
        { k:'uds', n:'监听 UDS', s:'本机注册' },
        { k:'tcp', n:'监听 TCP 60000', s:'跨系统入口' }
      ]},
      { key:'qnx', name:'QNX / host 侧', sub:'另一套系统', comps:[
        { k:'ls', n:'lssvc 跨系统', s:'看 -n 别名下服务' }
      ]}
    ],
    links: [
      { id:'i1', from:'dir', to:'svc', internal:true },
      { id:'e1', from:'svc', to:'uds', num:1, label:'init 拉起' },
      { id:'e2', from:'sep', to:'uds', num:2, label:'策略放行 socket', dashed:true },
      { id:'i2', from:'uds', to:'tcp', internal:true },
      { id:'e3', from:'ls', to:'tcp', num:3, label:'跨系统连接', reverse:true }
    ],
    steps: [
      { label:'先备 UDS 目录', comps:['dir'], links:[], detail:'on post-fs-data <b>mkdir /data/misc/fdbus 0755 system system</b>；目录不在无法监听本机 socket。' },
      { label:'写 service 段', comps:['dir','svc','uds'], links:['i1','e1'], conns:[1], detail:'<b>-u tcp://:60000 -n android</b>；class core、group inet、writepid。' },
      { label:'可执行权限与路径', comps:['svc'], links:[], detail:'放 /system/bin 且可执行；放 /vendor/bin 要同步改 <b>file_contexts 与 rc 路径</b>。' },
      { label:'SEAndroid 最容易漏', comps:['sep','uds'], links:['e2'], conns:[2], detail:'没授权时<b>进程起得来但 socket 建不起来</b>；日志是 avc denied。' },
      { label:'验证本机', comps:['uds'], links:[], detail:'ps 看进程、<b>lssvc 看连接</b>、logcat/dmesg 看 avc denied。' },
      { label:'验证跨系统', comps:['ls','tcp'], links:['e3','i2'], conns:[3], detail:'QNX/host 侧 lssvc 看 <b>-n 别名</b>下的服务；看不到 = -u 不通或端口没放行。' }
    ]
  },

  's26-02': {
    title: '冷启动六段：时间花在哪一段',
    sub: 'AMS 决策 → fork → bindApplication → 生命周期 → 首帧 → 合成；按占比优化。',
    groups: [
      { key:'sys', name:'system_server', sub:'AMS', comps:[
        { k:'decide', n:'任务栈 / 进程决策', s:'慢 = 锁竞争 / 栈过深' },
        { k:'bind', n:'bindApplication', s:'Provider + Application.onCreate' }
      ]},
      { key:'zy', name:'zygote 进程', sub:'fork 发起方', comps:[
        { k:'fork', n:'fork', s:'本身快 · 慢在 SELinux/cgroup' }
      ]},
      { key:'app', name:'新 App 进程', sub:'目标应用', comps:[
        { k:'app', n:'Application.onCreate', s:'ContentProvider 也在这段' },
        { k:'life', n:'onCreate→onResume', s:'inflate + 首帧数据' },
        { k:'draw', n:'首帧 measure/draw', s:'提交 buffer' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'合成端', comps:[
        { k:'comp', n:'合成上屏', s:'这才叫用户看见' }
      ]}
    ],
    links: [
      { id:'e1', from:'decide', to:'fork', num:1, label:'socket 请求 fork' },
      { id:'e2', from:'fork', to:'app', num:2, label:'子进程启动', route:'bottom' },
      { id:'e3', from:'bind', to:'app', num:3, label:'bindApplication' },
      { id:'i1', from:'app', to:'life', internal:true },
      { id:'i2', from:'life', to:'draw', internal:true },
      { id:'e4', from:'draw', to:'comp', num:4, label:'首帧 buffer', route:'bottom' }
    ],
    steps: [
      { label:'点击与 AMS 决策', comps:['decide'], links:[], detail:'查任务栈与进程状态决定复用或新建；<b>慢通常是锁竞争或栈过深</b>。' },
      { label:'fork 新进程', comps:['decide','fork','app'], links:['e1','e2'], conns:[1,2], detail:'继承预加载类；fork 本身很快，<b>慢多半是 SELinux 或 cgroup 配置</b>。' },
      { label:'bindApplication', comps:['bind','app'], links:['e3'], conns:[3], detail:'<b>ContentProvider 与 Application.onCreate</b> 都在这一段执行。' },
      { label:'Activity 生命周期', comps:['app','life'], links:['i1'], detail:'onCreate/onStart/onResume；<b>布局 inflate 与首帧数据</b>在这里。' },
      { label:'首帧绘制与合成', comps:['life','draw','comp'], links:['i2','e4'], conns:[4], detail:'measure/layout/draw 提交 SF；<b>合成上屏才叫用户看见</b>。' },
      { label:'按段优化', comps:[], links:[], detail:'trace 对齐六段耗时，<b>优先改占比最大的一段</b>，改完同条件复测。' }
    ]
  },

  's26-03': {
    title: '一帧 16.6ms：五段各归谁',
    sub: 'VSync → 主线程 → RenderThread → SF 合成 → HWC 上屏；晚到等下一班。',
    groups: [
      { key:'app', name:'应用进程', sub:'App', comps:[
        { k:'chor', n:'Choreographer', s:'收 VSync 起帧' },
        { k:'main', n:'主线程绘制', s:'measure/layout/draw' },
        { k:'rt', n:'RenderThread', s:'纹理上传 + GPU 提交' }
      ]},
      { key:'sf', name:'SurfaceFlinger', sub:'合成端', comps:[
        { k:'comp', n:'按 z 序合成', s:'GPU 或 HWC · 看层数分辨率' }
      ]},
      { key:'hwc', name:'HWC / 显示', sub:'硬件', comps:[
        { k:'present', n:'下一 VSync 呈现', s:'晚到等下一班' }
      ]}
    ],
    links: [
      { id:'i1', from:'chor', to:'main', internal:true },
      { id:'i2', from:'main', to:'rt', internal:true },
      { id:'e1', from:'rt', to:'comp', num:1, label:'queueBuffer' },
      { id:'e2', from:'comp', to:'present', num:2, label:'合成结果送显' }
    ],
    steps: [
      { label:'VSync 到来', comps:['chor'], links:[], detail:'Choreographer 收 VSync，开始这一帧的<b>输入、动画与遍历</b>。' },
      { label:'主线程绘制', comps:['chor','main'], links:['i1'], detail:'measure/layout/draw 在主线程；<b>任何一段超预算这帧就迟到</b>。' },
      { label:'RenderThread 上传', comps:['main','rt'], links:['i2'], detail:'绘制命令同步到 RenderThread；<b>纹理上传与 GPU 提交</b>在这段。' },
      { label:'SF 合成', comps:['rt','comp'], links:['e1'], conns:[1], detail:'各图层按 z 序合成；耗时取决于<b>图层数量与分辨率</b>。' },
      { label:'HWC 上屏', comps:['comp','present'], links:['e2'], conns:[2], detail:'合成结果交显示控制器，<b>下一个 VSync 呈现</b>；晚到就等下一班。' },
      { label:'按段定位', comps:[], links:[], detail:'framestats 判 jank 帧，Perfetto 对齐该帧五段，<b>找最长的一段</b>。' }
    ]
  }
};
