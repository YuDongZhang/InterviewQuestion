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
  }
};
