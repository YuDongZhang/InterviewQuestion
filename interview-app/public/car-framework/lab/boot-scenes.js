window.BOOT_SCENES = {
  's3-01': {
    title: '为什么学 Framework：一条调用链看到底',
    sub: '会写 API 只是第一层；把 APP、system_server、HAL 三层拆开，才知道改哪一段。',
    groups: [
      { key:'app', name:'APP 进程', sub:'业务代码 / Binder 客户端', comps:[
        { k:'activity', n:'Activity', s:'业务入口：读状态、刷 UI' },
        { k:'binder', n:'Binder 代理', s:'跨进程调用先过它' },
        { k:'cpm', n:'CarPropertyManager', s:'车机属性的客户端封装' }
      ]},
      { key:'sys', name:'system_server', sub:'系统服务常驻进程', comps:[
        { k:'ams', n:'AMS / PMS / WMS', s:'进程、包、窗口三件套' },
        { k:'cars', n:'CarService', s:'车机服务的 Binder 落点' },
        { k:'sp', n:'SettingsProvider', s:'系统设置真正存这里' }
      ]},
      { key:'hal', name:'HAL / 内核', sub:'vendor + driver', comps:[
        { k:'vhs', n:'VehicleHalService', s:'vendor 侧 Binder 服务' },
        { k:'vhal', n:'VehicleHal', s:'读 CAN / 车控信号' },
        { k:'can', n:'CAN / 驱动', s:'最底下真正碰硬件' }
      ]}
    ],
    links: [
      { id:'i-app', from:'activity', to:'cpm', internal:true },
      { id:'e1', from:'cpm', to:'cars', num:1, label:'Binder 调服务' },
      { id:'e2', from:'cars', to:'vhs', num:2, label:'Binder 下发 HAL' },
      { id:'i-hal', from:'vhs', to:'vhal', internal:true },
      { id:'i-can', from:'vhal', to:'can', internal:true }
    ],
    steps: [
      { label:'会用：先看 API', comps:['activity','cpm'], links:['i-app'], detail:'业务代码只看到 <b>CarPropertyManager.getProperty()</b>；这是最外层，能调用，但还不知道它下面走了哪条路。' },
      { label:'看链路：Binder 出进程', comps:['cpm','cars'], links:['e1'], conns:[1], detail:'代理把请求打包，经 <b>Binder ①</b> 进入 system_server 的 <b>CarService</b>。从这里开始，代码已经换了一个进程。' },
      { label:'到 HAL：谁在碰硬件', comps:['cars','vhs','vhal','can'], links:['e2','i-hal','i-can'], conns:[2], detail:'CarService 再经 <b>Binder ②</b> 调 <b>VehicleHalService</b>，由 <b>VehicleHal</b> 去读 CAN 或车控信号；真正碰硬件的是最底层。' },
      { label:'能改：找到该动的那一段', comps:['ams','sp','vhal'], links:[], detail:'要改行为，先判断问题落在哪层：业务逻辑改 APP，权限/生命周期改 system_server，信号与驱动改 HAL。能定位，才叫能改。' }
    ]
  },

  's3-02': {
    title: '课程地图：三层一条链',
    sub: '先把应用、system_server、独立 native 进程分开，再沿着开机链把每一段串起来。',
    groups: [
      { key:'java', name:'应用层', sub:'Java / Kotlin', comps:[
        { k:'activity', n:'Activity / Service', s:'你平时写的业务入口' },
        { k:'binder', n:'Binder / AIDL', s:'跨进程调用的语法与代理' }
      ]},
      { key:'sys', name:'system_server', sub:'系统服务进程', comps:[
        { k:'ams', n:'AMS / PMS / WMS', s:'进程、包、窗口' },
        { k:'lib', n:'libutils / libbinder', s:'Threads、CallStack、IPCThreadState' }
      ]},
      { key:'native', name:'独立 native 进程', sub:'SF / bootanim / vendor HAL', comps:[
        { k:'sf', n:'SurfaceFlinger', s:'独立进程，合成与显示' },
        { k:'boot', n:'BootAnimation', s:'独立进程，开机动画' },
        { k:'hal', n:'Vehicle HAL', s:'vendor 进程，车控信号' }
      ]}
    ],
    links: [
      { id:'e1', from:'activity', to:'ams', num:1, label:'应用 → 系统服务' },
      { id:'e2', from:'ams', to:'sf', num:2, label:'Binder 控制合成' },
      { id:'e3', from:'boot', to:'sf', internal:true },
      { id:'e4', from:'binder', to:'lib', num:3, label:'Binder native 实现' },
      { id:'e5', from:'ams', to:'hal', num:4, label:'Binder 到 HAL', route:'bottom' }
    ],
    steps: [
      { label:'先学跨进程', comps:['binder','lib'], links:['e4'], conns:[3], detail:'Binder 不只是 Java 注解；native 侧有 <b>libbinder / IPCThreadState</b>，后面的系统服务都靠它。' },
      { label:'再看系统服务', comps:['activity','ams'], links:['e1'], conns:[1], detail:'Activity 的生命周期、窗口、包管理都在 <b>system_server</b>；学会看服务端代码，才知道 APP 为什么被拉起/被杀。' },
      { label:'认识显示与开机', comps:['boot','sf'], links:['e3'], detail:'BootAnimation 和 SurfaceFlinger 都是<b>独立 native 进程</b>，不在 system_server 里；动画画到 SF 提供的 surface，第三章从这里进入开机链。' },
      { label:'最后下到 HAL', comps:['ams','hal'], links:['e5'], conns:[4], detail:'车控信号最终由 vendor 的 HAL 进程读；Framework 经 Binder 把请求送到边界，不直接碰 CAN。' },
      { label:'形成一条链', comps:['activity','ams','sf','boot','hal'], links:['e1','e2','e3','e5'], conns:[1,2,4], detail:'APP → system_server → SurfaceFlinger / HAL：同一套 Binder 和 native 基础设施，串起整条开机与显示链。' }
    ]
  },
  's3-03': {
    title: '开机动画全景：谁拉起、谁显示、谁喊停',
    sub: 'init 拉起 SurfaceFlinger 和 bootanim；动画画到 SF；最后 SF 置退出属性，桌面接棒。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1 / rc', comps:[
        { k:'rc', n:'init.rc', s:'解析 service / class 启动顺序' },
        { k:'svc', n:'service bootanim', s:'init 的 native 服务项' }
      ]},
      { key:'boot', name:'bootanim 进程', sub:'/system/bin/bootanimation', comps:[
        { k:'ba', n:'BootAnimation', s:'native 播放器，不进 Zygote' },
        { k:'zip', n:'bootanimation.zip', s:'desc.txt + part 帧' },
        { k:'egl', n:'EGLSurface', s:'真正画帧的 surface' }
      ]},
      { key:'disp', name:'显示与桌面', sub:'独立进程：SF / WMS / Launcher', comps:[
        { k:'sf', n:'SurfaceFlinger', s:'合成所有图层' },
        { k:'launcher', n:'Launcher / WMS', s:'动画结束后接管的桌面' }
      ]}
    ],
    links: [
      { id:'e0', from:'rc', to:'sf', num:1, label:'启动显示基础' , route:'bottom'},
      { id:'e1', from:'svc', to:'ba', num:2, label:'启动 bootanim' },
      { id:'i-zip', from:'ba', to:'zip', internal:true },
      { id:'e2', from:'ba', to:'sf', num:3, label:'帧上屏' },
      { id:'e3', from:'sf', to:'ba', num:4, label:'置退出属性', reverse:true, side:'left', toSide:'right' },
      { id:'e4', from:'ba', to:'launcher', num:5, label:'交棒桌面' }
    ],
    steps: [
      { label:'init 先拉起显示基础', comps:['rc','sf'], links:['e0'], conns:[1], detail:'init 解析 rc，先启动 <b>SurfaceFlinger</b>，建立显示与合成能力。没有它，任何画面都上不去。' },
      { label:'再拉起 bootanim', comps:['svc','ba'], links:['e1'], conns:[2], detail:'init 按 rc 里的 <b>service bootanim</b> fork/exec 出 BootAnimation。它是 native 服务，不经过 Zygote。' },
      { label:'读 zip，准备播放', comps:['ba','zip'], links:['i-zip'], detail:'BootAnimation 打开 <b>bootanimation.zip</b>，读 <b>desc.txt</b> 和 part 目录，决定分辨率、帧率和分段。' },
      { label:'按帧画到 SF', comps:['ba','egl','sf'], links:['e2'], conns:[3], detail:'每帧解码后通过 EGLSurface 画进 BufferQueue，由 <b>SurfaceFlinger</b> 合成上屏。' },
      { label:'SF 置退出属性', comps:['sf','ba'], links:['e3'], conns:[4], detail:'SurfaceFlinger 的 <b>bootFinished</b> 把 <b>service.bootanim.exit</b> 置 1；BootAnimation 每帧检查，读到 1 就结束。' },
      { label:'桌面接棒', comps:['ba','launcher'], links:['e4'], conns:[5], detail:'bootanim 退出后，WMS / Launcher 的窗口接管显示；开机动画结束，桌面首帧上屏。' }
    ]
  },

  's3-04': {
    title: 'BootAnimation 启动源码：init 直接拉，不走 Zygote',
    sub: 'main 建对象、readyToRun 开 zip、threadLoop 循环；SurfaceFlinger 只负责合成。',
    groups: [
      { key:'init', name:'init 进程', sub:'rc 触发', comps:[
        { k:'rc', n:'init.rc', s:'定义 service bootanim' },
        { k:'svc', n:'init 的 service', s:'fork/exec，不经过 Zygote' }
      ]},
      { key:'boot', name:'BootAnimation 进程', sub:'native service', comps:[
        { k:'ba', n:'BootAnimation', s:'main / readyToRun / threadLoop' },
        { k:'zip', n:'bootanimation.zip', s:'资源包与帧序列' },
        { k:'egl', n:'EGLSurface', s:'绘制目标' }
      ]},
      { key:'disp', name:'SurfaceFlinger', sub:'合成进程', comps:[
        { k:'sf', n:'SurfaceFlinger', s:'提供 surface / 合成上屏' }
      ]}
    ],
    links: [
      { id:'e1', from:'svc', to:'ba', num:1, label:'fork/exec' },
      { id:'i-main', from:'ba', to:'ba', self:true, internal:true },
      { id:'i-zip', from:'ba', to:'zip', internal:true },
      { id:'e2', from:'ba', to:'sf', num:2, label:'EGL 上屏' }
    ],
    steps: [
      { label:'init 启动进程', comps:['rc','svc','ba'], links:['e1'], conns:[1], detail:'init.rc 里 <b>service bootanim</b> 由 init fork/exec 拉起；bootanim 是 native 服务，<b>不经过 Zygote</b>。' },
      { label:'main 创建对象', comps:['ba'], links:['i-main'], detail:'<b>BootAnimation::main()</b> 创建 BootAnimation 对象；构造时拿到 SurfaceFlinger 的代理，准备后续建 surface。' },
      { label:'readyToRun 准备资源', comps:['ba','zip'], links:['i-zip'], detail:'<b>readyToRun()</b> 打开 zip，解析 desc.txt，创建 EGL display / surface；资源不对就回退。' },
      { label:'进入 movie 循环', comps:['ba','egl','sf'], links:['e2'], conns:[2], detail:'<b>threadLoop()</b> 按 desc.txt 的 part 和 fps 解码、上传纹理、<b>eglSwapBuffers</b>，由 SurfaceFlinger 合成。' },
      { label:'失败回退', comps:['ba','zip'], links:['i-zip'], detail:'zip 缺失、desc 格式错、EGL 初始化失败时，BootAnimation 走 fallback 或直接退出；不会卡住整个开机。' }
    ]
  },

  's3-05': {
    title: 'BootAnimation 结束：谁置退出、谁回收',
    sub: 'bootanim 每帧查属性；SurfaceFlinger 置退出；init 回收进程；桌面首帧接上。',
    groups: [
      { key:'boot', name:'bootanim 进程', sub:'播放循环', comps:[
        { k:'check', n:'checkExit()', s:'每帧读 service.bootanim.exit' },
        { k:'clean', n:'清理资源', s:'纹理 / EGL / BufferQueue' },
        { k:'exit', n:'进程退出', s:'service 结束，init 回收' }
      ]},
      { key:'init', name:'init + 属性系统', sub:'PID 1 / property', comps:[
        { k:'prop', n:'属性系统', s:'service.bootanim.exit' },
        { k:'init', n:'init', s:'回收已退出的 service' }
      ]},
      { key:'disp', name:'显示与桌面', sub:'独立进程：SF / WMS / Launcher', comps:[
        { k:'sf', n:'SurfaceFlinger', s:'bootFinished 置退出属性' },
        { k:'wms', n:'WMS', s:'窗口切换与首帧' },
        { k:'launcher', n:'Launcher', s:'桌面真正显示' }
      ]}
    ],
    links: [
      { id:'i-check', from:'check', to:'prop', internal:true },
      { id:'i-clean', from:'check', to:'clean', internal:true },
      { id:'e1', from:'exit', to:'init', num:1, label:'service 退出回收' },
      { id:'e2', from:'sf', to:'prop', num:2, label:'置 bootanim.exit' },
      { id:'e3', from:'wms', to:'launcher', num:3, label:'桌面首帧' }
    ],
    steps: [
      { label:'每帧检查退出属性', comps:['check','prop'], links:['i-check'], detail:'BootAnimation 在循环里读 <b>service.bootanim.exit</b>；为 1 才准备结束，不是自己随便停。' },
      { label:'SurfaceFlinger 置退出属性', comps:['sf','prop'], links:['e2'], conns:[2], detail:'<b>SurfaceFlinger::bootFinished</b> 置 <b>service.bootanim.exit=1</b>；这一步由 SF 主导，不是 init 或 WMS 直接设。' },
      { label:'清理绘制资源', comps:['check','clean'], links:['i-clean'], detail:'读到退出属性后，停止纹理上传、销毁 EGLSurface / context，解除 BufferQueue；否则 surface 泄漏，SF 侧会一直占着图层。' },
      { label:'进程退出，init 回收', comps:['exit','init'], links:['e1'], conns:[1], detail:'bootanim 进程退出后由 <b>init</b> 回收；service 状态更新，不再重复拉起。' },
      { label:'桌面首帧上屏', comps:['wms','launcher'], links:['e3'], conns:[3], detail:'WMS 把桌面窗口摆好，Launcher 画出首帧；动画退场后，用户看到的是桌面，不是黑屏。' }
    ]
  },

  's3-06': {
    title: 'BootAnimation 的 OpenGL：EGL、纹理、swap',
    sub: '解码帧是 CPU 活；上传纹理、画三角形、eglSwapBuffers 才进入 GPU 与 SF。',
    groups: [
      { key:'boot', name:'BootAnimation 进程', sub:'播放循环', comps:[
        { k:'ba', n:'threadLoop()', s:'按 fps 取帧、控速' },
        { k:'zip', n:'帧源 zip', s:'part 目录里的图' }
      ]},
      { key:'gl', name:'EGL / GPU 资源', sub:'进程内 native 对象', comps:[
        { k:'egl', n:'EGLDisplay', s:'连接 GPU / 配置' },
        { k:'surface', n:'EGLSurface', s:'绑定 BufferQueue' },
        { k:'tex', n:'GL 纹理', s:'上传解码后的帧' }
      ]},
      { key:'disp', name:'SurfaceFlinger', sub:'合成进程', comps:[
        { k:'bq', n:'BufferQueue', s:'生产者 / 消费者队列' },
        { k:'sf', n:'SurfaceFlinger', s:'合成上屏' }
      ]}
    ],
    links: [
      { id:'i-egl', from:'ba', to:'egl', internal:true },
      { id:'i-tex', from:'ba', to:'tex', internal:true },
      { id:'i-frame', from:'zip', to:'ba', internal:true },
      { id:'e1', from:'ba', to:'bq', num:1, label:'EGL 提交 buffer' , route:'bottom'},
      { id:'i-bq', from:'bq', to:'sf', internal:true },
      { id:'i-clean', from:'ba', to:'surface', internal:true }
    ],
    steps: [
      { label:'建立 EGL 环境', comps:['ba','egl','surface'], links:['i-egl'], detail:'BootAnimation 初始化 <b>EGLDisplay</b>，创建 <b>EGLSurface</b> 并绑定到 SurfaceFlinger 提供的 BufferQueue。' },
      { label:'准备纹理', comps:['ba','tex'], links:['i-tex'], detail:'创建 GL 纹理对象；之后每帧把解码出来的 RGBA 数据上传成纹理，避免重复分配。' },
      { label:'解码当前帧', comps:['zip','ba'], links:['i-frame'], detail:'从 zip 的 part 目录取出当前帧（常见为 PNG / JPG），按 desc.txt 的 fps 与 pause 控制节奏。' },
      { label:'上传并绘制', comps:['ba','tex','egl'], links:['i-tex','i-egl'], detail:'<b>glTexImage2D</b> 上传纹理，画一个全屏三角形/矩形；这一步在 bootanim 进程内完成。' },
      { label:'提交并控速', comps:['ba','bq','sf'], links:['e1','i-bq'], conns:[1], detail:'<b>eglSwapBuffers</b> 把 buffer 还给 BufferQueue，SurfaceFlinger 合成上屏；帧率由 desc.txt 和 pause 控制。' },
      { label:'退出时清理', comps:['ba','surface','egl'], links:['i-clean'], detail:'退出前销毁 EGLSurface / context，释放纹理；否则 GPU 资源和 BufferQueue 会泄漏。' }
    ]
  },

  's3-07': {
    title: '实战：用 OpenGL 绘制时间',
    sub: '自己写一个时间画面：顶点/片元着色器画指针，EGL 提交给 SF。',
    groups: [
      { key:'app', name:'绘制程序', sub:'BootAnimation / 自写 demo', comps:[
        { k:'loop', n:'渲染循环', s:'每帧更新时间' },
        { k:'shader', n:'Shader', s:'顶点 / 片元程序' },
        { k:'vb', n:'顶点缓冲', s:'表盘 / 指针几何' }
      ]},
      { key:'gl', name:'OpenGL / EGL', sub:'GPU 资源', comps:[
        { k:'egl', n:'EGLDisplay', s:'初始化 GPU 上下文' },
        { k:'surface', n:'EGLSurface', s:'绑定 BufferQueue' },
        { k:'tex', n:'纹理 / FBO', s:'离屏或直接绘制' }
      ]},
      { key:'disp', name:'SurfaceFlinger', sub:'合成上屏', comps:[
        { k:'bq', n:'BufferQueue', s:'接收绘制结果' },
        { k:'sf', n:'SurfaceFlinger', s:'合成到屏幕' }
      ]}
    ],
    links: [
      { id:'i-shader', from:'loop', to:'shader', internal:true },
      { id:'i-vb', from:'shader', to:'vb', internal:true },
      { id:'i-egl', from:'loop', to:'egl', internal:true },
      { id:'e1', from:'loop', to:'bq', num:1, label:'swap 提交' , route:'bottom'},
      { id:'i-bq', from:'bq', to:'sf', internal:true }
    ],
    steps: [
      { label:'创建 EGL 上下文', comps:['loop','egl','surface'], links:['i-egl'], detail:'先拿到 <b>EGLDisplay</b>，选 config，创建 context 和 window surface；没有 surface 就没有地方画。' },
      { label:'准备几何与着色器', comps:['loop','shader','vb'], links:['i-shader','i-vb'], detail:'表盘和指针可以用一个矩形 + 片元着色器算角度，也可以传顶点缓冲；编译 shader、传 uniform。' },
      { label:'每帧算时间', comps:['loop','shader'], links:['i-shader'], detail:'渲染循环里取当前时间，换算成时/分/秒角度，更新 uniform；画面随时间转。' },
      { label:'画到 EGLSurface', comps:['loop','surface','tex'], links:['i-egl'], detail:'<b>glDrawArrays</b> 画到当前 framebuffer；需要离屏可以先画到 FBO/纹理，再合成。' },
      { label:'swap 上屏', comps:['loop','bq','sf'], links:['e1','i-bq'], conns:[1], detail:'<b>eglSwapBuffers</b> 提交 buffer，SurfaceFlinger 合成；这就是自绘时间画面进入屏幕的最后一步。' }
    ]
  },

  's3-08': {
    title: 'bootanimation.zip：desc.txt 与 part 怎么跑',
    sub: 'zip 里不是视频，是一堆帧图；desc.txt 决定尺寸、帧率、循环和每段停多久。',
    groups: [
      { key:'boot', name:'bootanim 进程', sub:'解析与播放', comps:[
        { k:'ba', n:'BootAnimation', s:'按 desc 播放 part' },
        { k:'dec', n:'帧解码器', s:'PNG / JPG → RGBA' }
      ]},
      { key:'zip', name:'zip 资源包', sub:'bootanimation.zip', comps:[
        { k:'desc', n:'desc.txt', s:'宽高 / fps / part 行' },
        { k:'p0', n:'part0', s:'第一段循环帧' },
        { k:'p1', n:'part1', s:'第二段 / 结束帧' }
      ]},
      { key:'disp', name:'显示', sub:'EGL / SF', comps:[
        { k:'egl', n:'EGLSurface', s:'绘制目标' },
        { k:'sf', n:'SurfaceFlinger', s:'合成上屏' }
      ]}
    ],
    links: [
      { id:'i-desc', from:'ba', to:'desc', internal:true },
      { id:'i-p0', from:'ba', to:'p0', internal:true },
      { id:'i-p1', from:'ba', to:'p1', internal:true },
      { id:'i-dec', from:'ba', to:'dec', internal:true },
      { id:'e1', from:'ba', to:'egl', num:1, label:'画帧' , route:'bottom'},
      { id:'i-sf', from:'egl', to:'sf', internal:true }
    ],
    steps: [
      { label:'打开 zip，读 desc.txt', comps:['ba','desc'], links:['i-desc'], detail:'BootAnimation 先读 <b>desc.txt</b>：第一行是宽、高、fps；后面每行是 part 的循环次数、暂停和目录名。' },
      { label:'按 part 组织帧', comps:['ba','p0','p1'], links:['i-p0','i-p1'], detail:'part0、part1 是帧目录，不是视频流；播放顺序与循环次数都由 desc.txt 决定。' },
      { label:'解码当前帧', comps:['ba','dec','p0'], links:['i-dec'], detail:'按当前 part 和帧索引取图，解码成 RGBA；分辨率必须和 desc.txt 对得上。' },
      { label:'上传并绘制', comps:['ba','egl'], links:['e1'], conns:[1], detail:'把 RGBA 上传成纹理，画到 <b>EGLSurface</b>；这一步在 bootanim 进程内。' },
      { label:'交给 SF 合成', comps:['egl','sf'], links:['i-sf'], detail:'EGLSurface 背后是 BufferQueue，SurfaceFlinger 取出 buffer 合成到屏幕；zip 本身不直接碰屏幕。' },
      { label:'循环 / 结束', comps:['ba','desc'], links:['i-desc'], detail:'part 的循环次数用完、或读到 <b>service.bootanim.exit</b>，就结束播放；desc 写错会表现为黑屏或帧率异常。' }
    ]
  },

  's3-09': {
    title: '实战：做一个不一样的 zip 动画',
    sub: '先算约束，再做帧、切 part、打包推设备；最后用重启验收。',
    groups: [
      { key:'host', name:'制作机', sub:'ffmpeg / 脚本', comps:[
        { k:'constraint', n:'屏 / 时长约束', s:'分辨率、fps、秒数' },
        { k:'frames', n:'帧序列', s:'抽帧、缩放、命名' },
        { k:'desc', n:'desc.txt', s:'宽高 / fps / part 行' }
      ]},
      { key:'zip', name:'zip 包', sub:'bootanimation.zip', comps:[
        { k:'zip', n:'zip 文件', s:'desc.txt + part 目录' }
      ]},
      { key:'dev', name:'设备端', sub:'adb / bootanim', comps:[
        { k:'adb', n:'adb push', s:'推到 /data/local/tmp' },
        { k:'ba', n:'BootAnimation', s:'开机读取 zip' },
        { k:'check', n:'验收', s:'重启看画面 / 帧率' }
      ]}
    ],
    links: [
      { id:'i-frames', from:'constraint', to:'frames', internal:true },
      { id:'i-desc', from:'frames', to:'desc', internal:true },
      { id:'e1', from:'desc', to:'zip', num:1, label:'组织 zip' },
      { id:'e2', from:'zip', to:'adb', num:2, label:'推包' },
      { id:'e3', from:'adb', to:'ba', num:3, label:'设备读取' },
      { id:'i-check', from:'ba', to:'check', internal:true }
    ],
    steps: [
      { label:'确定三个约束', comps:['constraint'], links:[], detail:'先定屏幕分辨率、fps、总时长；三者决定帧数、单帧体积和 zip 总大小，不能先做图再硬塞。' },
      { label:'算帧数与体积', comps:['constraint','frames'], links:['i-frames'], detail:'帧数 = fps × 秒数；按分辨率估单帧大小，再看分区剩余空间，避免 zip 太大导致开机读不出来。' },
      { label:'抽帧与清洗', comps:['frames'], links:[], detail:'从视频或设计稿抽帧，统一尺寸、格式、命名；帧目录里不要混入多余文件。' },
      { label:'切段组织', comps:['frames','desc'], links:['i-desc'], detail:'按循环/停顿把帧切成 part0、part1；<b>desc.txt</b> 的行要和目录名、循环次数严格对应。' },
      { label:'打包与推包', comps:['zip','adb'], links:['e1','e2'], conns:[1,2], detail:'把 desc.txt 和 part 目录打成 zip（不要多包一层目录），推到设备；需要时替换系统里的 bootanimation.zip。' },
      { label:'三项验收', comps:['ba','check','adb'], links:['e3','i-check'], conns:[3], detail:'重启看首帧、循环、结束是否正常；再看帧率与黑屏。zip 结构对不对，只有设备端 bootanim 能最终验证。' }
    ]
  },

  's3-10': {
    title: 'Native 多线程：POSIX 方案',
    sub: '主线程创建 worker；mutex 保护共享数据；cond 等条件；最后 join 收尸。',
    groups: [
      { key:'main', name:'主线程', sub:'pthread 调用方', comps:[
        { k:'create', n:'pthread_create', s:'创建 worker' },
        { k:'wait', n:'pthread_cond_wait', s:'在条件变量上等待' },
        { k:'join', n:'pthread_join', s:'等待 worker 结束' }
      ]},
      { key:'worker', name:'工作线程', sub:'线程入口', comps:[
        { k:'entry', n:'thread entry', s:'worker 的入口函数' },
        { k:'loop', n:'循环体', s:'处理任务直到退出' }
      ]},
      { key:'shared', name:'共享状态', sub:'同一进程地址空间', comps:[
        { k:'mutex', n:'pthread_mutex', s:'保护共享数据' },
        { k:'cond', n:'条件变量', s:'等待 / 通知' },
        { k:'data', n:'共享数据', s:'队列 / 标志位' }
      ]}
    ],
    links: [
      { id:'e1', from:'create', to:'entry', num:1, label:'创建线程' },
      { id:'i-loop', from:'entry', to:'loop', internal:true },
      { id:'i-lock', from:'loop', to:'mutex', internal:true },
      { id:'i-data', from:'mutex', to:'data', internal:true },
      { id:'i-cond', from:'wait', to:'cond', internal:true, route:'bottom'},
      { id:'i-wait', from:'cond', to:'data', internal:true }
    ],
    steps: [
      { label:'定义线程入口', comps:['create','entry'], links:['e1'], conns:[1], detail:'线程入口必须是 <b>void* (*)(void*)</b>；参数通过 pthread_create 的 arg 传进去，不能传栈上临时变量。' },
      { label:'创建线程', comps:['create','entry','loop'], links:['e1','i-loop'], conns:[1], detail:'主线程调 <b>pthread_create</b>，新线程从 entry 开始跑；创建成功才继续后续共享数据操作。' },
      { label:'共享数据加锁', comps:['loop','mutex','data'], links:['i-lock','i-data'], detail:'worker 改共享队列/标志位前先 <b>pthread_mutex_lock</b>；锁的粒度要覆盖完整的不变量。' },
      { label:'等待条件', comps:['wait','cond','data'], links:['i-cond','i-wait'], detail:'主线程在 cond 上等待，worker 改完数据后 signal/broadcast；用 while 检查条件，防虚假唤醒。' },
      { label:'通知退出并 join', comps:['create','join','entry'], links:['i-loop'], detail:'主线程置退出标志、signal，再 <b>pthread_join</b> 等 worker 收尾；不 join 就退出会造成资源泄漏。' }
    ]
  },

  's3-11': {
    title: 'Android Threads：threadLoop 与 requestExit',
    sub: 'Threads 是 Android 对 pthread 的封装；threadLoop 返回 false 才退出。',
    groups: [
      { key:'caller', name:'调用方', sub:'使用 Threads 的代码', comps:[
        { k:'run', n:'run()', s:'启动线程' },
        { k:'request', n:'requestExit()', s:'请求退出' }
      ]},
      { key:'thread', name:'Threads 对象', sub:'libutils::Thread', comps:[
        { k:'thread', n:'Thread', s:'封装 pthread / 状态机' },
        { k:'ready', n:'readyToRun()', s:'线程启动前准备' },
        { k:'join', n:'join()', s:'等待线程结束' }
      ]},
      { key:'loop', name:'threadLoop 线程', sub:'工作循环', comps:[
        { k:'loop', n:'threadLoop()', s:'返回 true 继续，false 退出' }
      ]}
    ],
    links: [
      { id:'e1', from:'run', to:'thread', num:1, label:'run 启动' },
      { id:'i-ready', from:'thread', to:'ready', internal:true },
      { id:'e2', from:'thread', to:'loop', num:2, label:'进入循环' },
      { id:'e3', from:'request', to:'loop', num:3, label:'请求退出', reverse:true, side:'left', toSide:'right' , route:'bottom'},
      { id:'i-join', from:'request', to:'join', internal:true }
    ],
    steps: [
      { label:'继承并重写', comps:['run','thread'], links:['e1'], conns:[1], detail:'自定义类继承 <b>Thread</b>，实现 <b>threadLoop()</b>；Threads 负责创建 pthread、管理生命周期。' },
      { label:'准备阶段', comps:['thread','ready'], links:['i-ready'], detail:'线程启动前执行 <b>readyToRun()</b>，做一次性初始化；返回非 NO_ERROR 表示准备失败，线程不进入循环。' },
      { label:'循环体', comps:['thread','loop'], links:['e2'], conns:[2], detail:'<b>threadLoop()</b> 返回 true 继续下一轮，返回 false 退出；耗时操作要在这里做，不要阻塞调用方。' },
      { label:'启动', comps:['run','thread','loop'], links:['e1','e2'], conns:[1,2], detail:'调用 <b>run()</b> 后线程真正跑起来；不要重复 run，Threads 内部有状态检查。' },
      { label:'退出', comps:['request','loop','join'], links:['e3','i-join'], conns:[3], detail:'<b>requestExit()</b> 只是置退出请求，threadLoop 仍要自己返回 false；最后 <b>join()</b> 等线程结束。' }
    ]
  },

  's3-12': {
    title: 'Native 堆栈：CallStack、tombstone、符号化',
    sub: '崩溃现场先留 tombstone，再用符号表还原函数名；CallStack 可以主动打点。',
    groups: [
      { key:'path', name:'可疑路径', sub:'native 代码', comps:[
        { k:'code', n:'可疑调用', s:'怀疑卡住 / 崩溃的位置' },
        { k:'stack', n:'CallStack', s:'主动打印当前调用栈' }
      ]},
      { key:'crash', name:'崩溃现场', sub:'debuggerd / tombstone', comps:[
        { k:'debug', n:'debuggerd', s:'抓取崩溃现场' },
        { k:'tomb', n:'tombstone', s:'信号、地址、backtrace' }
      ]},
      { key:'sym', name:'符号化', sub:'ndk-stack / addr2line', comps:[
        { k:'sym', n:'ndk-stack', s:'用符号表还原函数名' },
        { k:'verify', n:'定位与验证', s:'回到代码确认' }
      ]}
    ],
    links: [
      { id:'i-stack', from:'code', to:'stack', internal:true },
      { id:'e1', from:'debug', to:'tomb', num:1, label:'抓现场' },
      { id:'e2', from:'tomb', to:'sym', num:2, label:'符号化' },
      { id:'i-verify', from:'sym', to:'verify', internal:true }
    ],
    steps: [
      { label:'在可疑路径插 CallStack', comps:['code','stack'], links:['i-stack'], detail:'在怀疑的函数里打 <b>CallStack</b>，把当前 native 调用栈写进 log；先确认代码到底走到哪。' },
      { label:'崩溃后取 tombstone', comps:['debug','tomb'], links:['e1'], conns:[1], detail:'进程收到 SIGSEGV / SIGABRT 后，<b>debuggerd</b> 生成 <b>tombstone</b>，记录信号、地址和 backtrace。' },
      { label:'看信号与地址', comps:['tomb','sym'], links:['e2'], conns:[2], detail:'先看信号类型和 fault address，再判断是空指针、越界还是栈溢出；不要直接猜函数名。' },
      { label:'还原符号', comps:['sym'], links:[], detail:'用带符号的 so 和 <b>ndk-stack / addr2line</b> 还原 PC 地址；没有符号表只能看到偏移。' },
      { label:'定位与验证', comps:['sym','verify','code'], links:['i-verify'], detail:'回到源码对应行，补日志或断点复现；符号化结果要和代码路径对得上，才算定位。' }
    ]
  },

  's3-13': {
    title: 'Zygote 启动：init → app_process → ZygoteInit',
    sub: 'init 读 rc 起 app_process64；ZygoteInit 建 socket、预加载、fork system_server。',
    groups: [
      { key:'init', name:'init 进程', sub:'PID 1', comps:[
        { k:'rc', n:'init.rc / zygote rc', s:'service app_process64' },
        { k:'svc', n:'init service', s:'fork/exec app_process64' }
      ]},
      { key:'zygote', name:'Zygote 进程', sub:'app_process64', comps:[
        { k:'main', n:'app_main', s:'解析 --zygote 参数' },
        { k:'init', n:'ZygoteInit', s:'main / preload / runSelectLoop' },
        { k:'socket', n:'Zygote socket', s:'接收 fork 请求' }
      ]},
      { key:'sys', name:'system_server', sub:'第一个 fork 出的进程', comps:[
        { k:'ss', n:'system_server', s:'系统服务容器' }
      ]}
    ],
    links: [
      { id:'e1', from:'rc', to:'svc', internal:true },
      { id:'e2', from:'svc', to:'main', num:1, label:'起 app_process64' },
      { id:'i-main', from:'main', to:'init', internal:true },
      { id:'e3', from:'init', to:'socket', internal:true },
      { id:'e4', from:'init', to:'ss', num:2, label:'fork system_server', route:'bottom'}
    ],
    steps: [
      { label:'init 读 rc 文件', comps:['rc'], links:['e1'], detail:'init 解析 zygote 的 rc，找到 <b>service app_process64</b>；这一步还在 init 进程内，不是跨进程。' },
      { label:'起 app_process64', comps:['svc','main'], links:['e2'], conns:[1], detail:'init fork/exec 出 app_process64，入口是 <b>app_main</b>；Zygote 从这里开始有独立进程。' },
      { label:'app_main 解析参数', comps:['main','init'], links:['i-main'], detail:'app_main 识别 <b>--zygote</b>、<b>--start-system-server</b> 等参数，转进 <b>ZygoteInit.main</b>。' },
      { label:'进入 ZygoteInit', comps:['init'], links:[], detail:'ZygoteInit 先做运行环境准备：设置进程名、创建 ServerSocket、加载 preload 资源。' },
      { label:'registerZygoteSocket', comps:['init','socket'], links:['e3'], detail:'注册 <b>zygote</b> socket，AMS 之后通过它发 fork 请求；socket 名来自 rc 里的环境变量。' },
      { label:'预加载类与资源', comps:['init'], links:[], detail:'预加载常用 Java 类和资源，fork 子进程时直接继承，减少每个 App 的启动成本。' },
      { label:'fork 出 system_server', comps:['init','ss'], links:['e4'], conns:[2], detail:'Zygote fork 出 <b>system_server</b>，子进程再走 SystemServer.main；这是跨进程的关键一步。' },
      { label:'runSelectLoop 待命', comps:['init','socket'], links:['e3'], detail:'Zygote 主线程进入 <b>runSelectLoop</b>，等 AMS 的 socket 请求；之后每个 App 进程都从它 fork。' }
    ]
  },

  's3-14': {
    title: 'Zygote fork 新进程：AMS 请求到 ActivityThread',
    sub: 'AMS 发 socket 请求；ZygoteConnection 解析参数、fork、切身份；子进程关 socket 后进 ActivityThread。',
    groups: [
      { key:'ams', name:'AMS', sub:'system_server', comps:[
        { k:'start', n:'Process.start', s:'组参数，写 zygote socket' },
        { k:'ams', n:'ActivityManagerService', s:'记录 ProcessRecord' }
      ]},
      { key:'zygote', name:'Zygote', sub:'runSelectLoop', comps:[
        { k:'conn', n:'ZygoteConnection', s:'processOneCommand' },
        { k:'fork', n:'forkAndSpecialize', s:'fork + 切 uid/gid' }
      ]},
      { key:'app', name:'新 App 进程', sub:'ActivityThread', comps:[
        { k:'child', n:'handleChildProc', s:'子进程收尾：关 socket、切身份' },
        { k:'at', n:'ActivityThread', s:'main / attach' },
        { k:'appthread', n:'ApplicationThread', s:'把 Binder 交给 AMS' },
        { k:'loop', n:'Looper.loop', s:'主线程消息循环' }
      ]}
    ],
    links: [
      { id:'e1', from:'start', to:'conn', num:1, label:'socket fork 请求' },
      { id:'i-parse', from:'conn', to:'fork', internal:true },
      { id:'e2', from:'fork', to:'at', num:2, label:'fork 出子进程' },
      { id:'i-invoke', from:'child', to:'at', internal:true },
      { id:'i-main', from:'at', to:'appthread', internal:true },
      { id:'e3', from:'appthread', to:'ams', num:3, label:'attach 交 Binder' , route:'bottom'},
      { id:'i-loop', from:'at', to:'loop', internal:true }
    ],
    steps: [
      { label:'AMS 发 fork 请求', comps:['start','conn'], links:['e1'], conns:[1], detail:'AMS 调 <b>Process.start</b>，把 uid、gid、niceName、入口类等参数写进 zygote socket；这是一次跨进程请求。' },
      { label:'runSelectLoop 收到连接', comps:['conn'], links:[], detail:'Zygote 的 <b>runSelectLoop</b> 收到 socket 连接，交给 <b>ZygoteConnection</b> 处理。' },
      { label:'processOneCommand 解析参数', comps:['conn','fork'], links:['i-parse'], detail:'<b>processOneCommand</b> 解析参数、检查权限，然后调用 <b>forkAndSpecialize</b>。' },
      { label:'forkAndSpecialize 调 fork', comps:['fork','at'], links:['e2'], conns:[2], detail:'fork 出子进程，并在子进程里切换 uid/gid、设置进程名；父子进程从这一刻分道扬镳。' },
      { label:'子进程切身份', comps:['child'], links:[], detail:'子进程设置 uid/gid、groups、rlimits；这些身份决定了它能访问哪些文件与 Binder 服务。' },
      { label:'handleChildProc 关 socket', comps:['child'], links:[], detail:'子进程关掉继承来的 zygote socket，避免多个进程同时读；这是子进程内部动作，不是跨进程。' },
      { label:'invokeStaticMain 反射入口', comps:['child','at'], links:['i-invoke'], detail:'子进程反射调用 <b>ActivityThread.main</b>；从 native fork 回到 Java 世界。' },
      { label:'ActivityThread.main', comps:['at'], links:[], detail:'<b>ActivityThread.main</b> 准备主线程 Looper，随后调用 <b>attach</b> 把自己注册到 AMS。' },
      { label:'attach 与 Looper.loop', comps:['at','appthread','ams','loop'], links:['e3','i-loop'], conns:[3], detail:'App 把 <b>ApplicationThread</b> Binder 交给 AMS（attach），然后 <b>Looper.loop</b> 进入消息循环，开始接 AMS 的调度。' }
    ]
  },

  's3-15': {
    title: 'SystemServer 启动：fork 之后先起哪些服务',
    sub: 'SystemServer.main → Looper → Bootstrap / Core / Other；systemReady 后进入常态循环。',
    groups: [
      { key:'zygote', name:'Zygote', sub:'fork 发起方', comps:[
        { k:'fork', n:'Zygote fork', s:'创建 system_server' }
      ]},
      { key:'ss', name:'system_server', sub:'SystemServer 进程', comps:[
        { k:'main', n:'SystemServer.main', s:'run() 入口' },
        { k:'looper', n:'主线程 Looper', s:'prepareMainLooper' },
        { k:'ctx', n:'SystemContext', s:'createSystemContext' },
        { k:'boot', n:'startBootstrapServices', s:'AMS / PMS / Power 等' },
        { k:'core', n:'startCoreServices', s:'Battery / Usage 等' },
        { k:'other', n:'startOtherServices', s:'WMS / 输入 / 网络等' }
      ]},
      { key:'svc', name:'系统服务（同进程内）', sub:'都在 system_server 里', comps:[
        { k:'ams', n:'AMS', s:'bootstrap 阶段启动' },
        { k:'pms', n:'PMS', s:'bootstrap 阶段启动' },
        { k:'wms', n:'WMS / 输入 / 网络', s:'other 阶段启动' }
      ]}
    ],
    links: [
      { id:'e1', from:'fork', to:'main', num:1, label:'fork system_server' },
      { id:'i-looper', from:'main', to:'looper', internal:true },
      { id:'i-ctx', from:'main', to:'ctx', internal:true },
      { id:'e2', from:'boot', to:'ams', num:2, label:'起 AMS' },
      { id:'e3', from:'boot', to:'pms', num:3, label:'起 PMS' },
      { id:'e4', from:'other', to:'wms', num:4, label:'起 WMS 等' }
    ],
    steps: [
      { label:'Zygote fork 出 system_server', comps:['fork','main'], links:['e1'], conns:[1], detail:'Zygote fork 出 system_server，子进程进入 <b>SystemServer.main</b>；这是 system_server 的起点。' },
      { label:'SystemServer.main → run', comps:['main'], links:[], detail:'main 里创建 SystemServer 对象并调用 <b>run()</b>；所有服务都在这个进程里启动。' },
      { label:'Looper.prepareMainLooper', comps:['main','looper'], links:['i-looper'], detail:'先准备主线程 Looper；之后服务回调、Binder 事务都靠这个消息队列串行处理。' },
      { label:'加载 libandroid_servers', comps:['main'], links:[], detail:'加载 native 服务库，注册 JNI；没有这一步，很多系统服务起不来。' },
      { label:'createSystemContext', comps:['main','ctx'], links:['i-ctx'], detail:'创建系统 Context，后面所有服务都从它拿资源、包信息、权限。' },
      { label:'startBootstrapServices', comps:['boot','ams','pms'], links:['e2','e3'], conns:[2,3], detail:'先起最底层、互相依赖的服务：<b>AMS、PMS</b>、PowerManager 等；PMS 就在这一阶段启动，启动顺序不能乱。' },
      { label:'startCoreServices', comps:['core'], links:[], detail:'再起核心服务：电量、使用统计、日志等；它们依赖 bootstrap 阶段的服务。' },
      { label:'startOtherServices', comps:['other','wms'], links:['e4'], conns:[4], detail:'最后起 <b>WMS</b>、输入、网络等其余服务；不同 Android 版本顺序有差异，但分层逻辑一致。' },
      { label:'systemReady 回调', comps:['ams','wms'], links:[], detail:'各服务启动完后回调 <b>systemReady</b>；AMS 在这里准备 Home 解析与开机完成逻辑。这是进程内回调，不是再启动一次服务。' },
      { label:'Looper.loop 进入常态', comps:['looper','main'], links:['i-looper'], detail:'所有服务就绪后，主线程进入 <b>Looper.loop</b>；system_server 开始处理 Binder 请求，不再走启动分支。' }
    ]
  },
  's3-16': {
    title: 'HomeActivity 启动：FallbackHome 先顶住，Launcher 后接',
    sub: 'AMS 解析 CATEGORY_HOME；锁屏时先起 FallbackHome；解锁后 finish，让 AMS 拉起 Launcher。',
    groups: [
      { key:'sys', name:'system_server', sub:'AMS / PMS', comps:[
        { k:'ams', n:'ActivityManagerService', s:'systemReady / 解析 HOME' },
        { k:'pms', n:'PackageManagerService', s:'查 CATEGORY_HOME 候选' },
        { k:'ready', n:'finishBooting', s:'置 sys.boot_completed' },
        { k:'wms', n:'WMS', s:'窗口层级与首帧' }
      ]},
      { key:'fallback', name:'FallbackHome', sub:'锁屏占位', comps:[
        { k:'fh', n:'FallbackHome', s:'先显示占位界面' },
        { k:'wait', n:'等待解锁', s:'监听 ACTION_USER_UNLOCKED' }
      ]},
      { key:'launcher', name:'Launcher / 显示', sub:'WMS / SF', comps:[
        { k:'launcher', n:'Launcher', s:'真实桌面' },
        { k:'sf', n:'SurfaceFlinger', s:'独立进程，合成上屏' }
      ]}
    ],
    links: [
      { id:'e1', from:'ams', to:'fh', num:1, label:'先起 FallbackHome' },
      { id:'i-home', from:'pms', to:'ams', internal:true },
      { id:'e2', from:'fh', to:'ams', num:2, label:'解锁后 finish', reverse:true, side:'left', toSide:'right' },
      { id:'e3', from:'ams', to:'launcher', num:3, label:'启动 Launcher' , route:'bottom'},
      { id:'e4', from:'launcher', to:'sf', num:4, label:'首帧上屏' }
    ],
    steps: [
      { label:'SystemServer systemReady', comps:['ams','fh'], links:['e1'], conns:[1], detail:'AMS 进入 systemReady，发现用户还没解锁，先准备 <b>FallbackHome</b> 顶住画面。' },
      { label:'AMS 解析 CATEGORY_HOME', comps:['ams','pms'], links:['i-home'], detail:'PackageManager 查所有声明 <b>CATEGORY_HOME</b> 的 Activity；默认 Launcher 和 FallbackHome 都在候选里。' },
      { label:'拉起 FallbackHome 顶住画面', comps:['ams','fh'], links:['e1'], conns:[1], detail:'用户未解锁时先拉 <b>FallbackHome</b>，让屏幕有内容；它不是最终桌面。' },
      { label:'等待用户解锁', comps:['fh','wait'], links:[], detail:'FallbackHome 等 <b>ACTION_USER_UNLOCKED</b>；锁屏状态下不能直接起普通 Launcher。' },
      { label:'FallbackHome 收广播并 finish', comps:['fh','ams'], links:['e2'], conns:[2], detail:'收到解锁广播后，FallbackHome 调 <b>finish()</b>；请求经 Binder 回到 AMS，由 AMS 重新解析 HOME。' },
      { label:'启动真实 Launcher', comps:['ams','launcher'], links:['e3'], conns:[3], detail:'AMS 用 ActivityStarter 拉起默认 Launcher；这时才真正进入桌面进程。' },
      { label:'Launcher 首帧上屏', comps:['launcher','wms','sf'], links:['e4'], conns:[4], detail:'WMS 摆好窗口，Launcher 画出首帧，SurfaceFlinger 合成；用户看到桌面。' },
      { label:'系统进入可用状态', comps:['ready','ams'], links:[], detail:'Home 稳定后，<b>ActivityManagerService.finishBooting</b> 置 <b>sys.boot_completed=1</b>；不是 WMS 或 SF 自己置。' }
    ]
  },

  's3-17': {
    title: 'AMS 与 Zygote 通信：FallbackHome 怎么被拉起',
    sub: 'AMS 组 ProcessRecord，写 socket；Zygote fork 并回写 pid；FallbackHome 显示占位。',
    groups: [
      { key:'ams', name:'AMS', sub:'system_server', comps:[
        { k:'ready', n:'systemReady', s:'发现用户未解锁' },
        { k:'home', n:'CATEGORY_HOME', s:'解析 Home 候选' },
        { k:'start', n:'Process.start', s:'组参数写 socket' },
        { k:'record', n:'ProcessRecord', s:'记录 pid / 进程状态' }
      ]},
      { key:'zygote', name:'Zygote', sub:'runSelectLoop', comps:[
        { k:'conn', n:'ZygoteConnection', s:'接收 fork 请求' },
        { k:'fork', n:'forkAndSpecialize', s:'fork 并回写 pid' }
      ]},
      { key:'fh', name:'FallbackHome', sub:'占位界面', comps:[
        { k:'fh', n:'FallbackHome', s:'显示占位，等解锁' }
      ]}
    ],
    links: [
      { id:'i-home', from:'ready', to:'home', internal:true },
      { id:'i-start', from:'home', to:'start', internal:true },
      { id:'e1', from:'start', to:'conn', num:1, label:'socket fork 请求' },
      { id:'e2', from:'fork', to:'record', num:2, label:'回写 pid' },
      { id:'i-record', from:'record', to:'fh', internal:true },
      { id:'e3', from:'fh', to:'ready', num:3, label:'解锁后 finish', reverse:true, side:'left', toSide:'right' , route:'bottom'}
    ],
    steps: [
      { label:'AMS.systemReady 发现未解锁', comps:['ready','home'], links:['i-home'], detail:'AMS 在 systemReady 阶段判断用户是否已解锁；未解锁就不能直接起普通 Launcher。' },
      { label:'解析 HOME 命中 FallbackHome', comps:['home','start'], links:['i-start'], detail:'解析 <b>CATEGORY_HOME</b>，优先选 FallbackHome 作为锁屏占位；它和 Launcher 走同一套 Activity 启动流程。' },
      { label:'组参数并写 socket', comps:['start','conn'], links:['e1'], conns:[1], detail:'AMS 把 uid、gid、niceName、入口类写进 zygote socket；这是 AMS 与 Zygote 的跨进程通信。' },
      { label:'Zygote fork 并回写 pid', comps:['fork','record'], links:['e2'], conns:[2], detail:'Zygote fork 出子进程，把 pid 回写 AMS；AMS 用它建立 ProcessRecord。' },
      { label:'AMS 记录 ProcessRecord', comps:['record'], links:[], detail:'ProcessRecord 记录进程名、pid、uid、状态；后续 Activity 启动、死亡清理都靠它。' },
      { label:'FallbackHome 显示占位界面', comps:['record','fh'], links:['i-record'], detail:'FallbackHome 进程起来后显示占位界面；此时桌面还没准备好，但屏幕不能黑。' },
      { label:'解锁后 finish 让位', comps:['fh','ready'], links:['e3'], conns:[3], detail:'用户解锁后 FallbackHome finish，AMS 重新解析 Home 并拉起 Launcher；占位进程退场。' }
    ]
  },

  's3-18': {
    title: 'FallbackHome 结束到 Launcher：开机完成的最后一跳',
    sub: '解锁广播 → FallbackHome finish → AMS 起 Launcher → SF 通知 bootanim 退出 → AMS 置 boot_completed。',
    groups: [
      { key:'sys', name:'system_server', sub:'UserController / AMS / WMS', comps:[
        { k:'user', n:'UserController', s:'发 ACTION_USER_UNLOCKED' },
        { k:'ams', n:'AMS', s:'重新解析 HOME / finishBooting' },
        { k:'wms', n:'WMS', s:'窗口与首帧' }
      ]},
      { key:'fh', name:'FallbackHome', sub:'占位进程', comps:[
        { k:'fh', n:'FallbackHome', s:'收到广播后 finish' }
      ]},
      { key:'launcher', name:'Launcher', sub:'桌面进程', comps:[
        { k:'launcher', n:'Launcher', s:'真实桌面' }
      ]},
      { key:'disp', name:'显示进程', sub:'SF / bootanim（各自独立）', comps:[
        { k:'sf', n:'SurfaceFlinger', s:'bootFinished 通知 bootanim' },
        { k:'ba', n:'bootanim 进程', s:'收到退出属性后结束' }
      ]}
    ],
    links: [
      { id:'e1', from:'user', to:'fh', num:1, label:'解锁广播' },
      { id:'e2', from:'fh', to:'ams', num:2, label:'finish 回 AMS', reverse:true, side:'left', toSide:'right' },
      { id:'e3', from:'ams', to:'launcher', num:3, label:'启动 Launcher', route:'bottom' },
      { id:'e4', from:'launcher', to:'sf', num:4, label:'首帧上屏' },
      { id:'e5', from:'sf', to:'ba', internal:true }
    ],
    steps: [
      { label:'用户解锁或系统判定可解锁', comps:['user'], links:[], detail:'无锁屏的车机常在上电后完成解锁；CE 存储可用，普通应用第一次能读到数据。' },
      { label:'UserController 发解锁广播', comps:['user','fh'], links:['e1'], conns:[1], detail:'UserController 发出 <b>ACTION_USER_UNLOCKED</b>；FallbackHome 监听这个广播，准备让位。' },
      { label:'FallbackHome 收广播并 finish', comps:['fh','ams'], links:['e2'], conns:[2], detail:'FallbackHome 调 <b>finish()</b>，请求经 Binder 回到 AMS；AMS 重新解析 Home。' },
      { label:'系统重新解析 HOME', comps:['ams'], links:[], detail:'AMS 重新按 <b>CATEGORY_HOME</b> 选默认 Launcher；FallbackHome 不再占位。' },
      { label:'ActivityStarter 启动 Launcher', comps:['ams','launcher'], links:['e3'], conns:[3], detail:'AMS 用 ActivityStarter 拉起真实 Launcher 进程；这一步可能复用已存在进程，也可能新 fork。' },
      { label:'Launcher 首帧上屏', comps:['launcher','wms','sf'], links:['e4'], conns:[4], detail:'WMS（在 system_server 里）摆窗口，Launcher 画首帧，SurfaceFlinger 合成；桌面这时才真正可见。' },
      { label:'SurfaceFlinger bootFinished', comps:['sf','ba'], links:['e5'], detail:'SurfaceFlinger 置 <b>service.bootanim.exit=1</b>，通知 bootanim 结束动画并释放 surface；SF 和 bootanim 是两个独立进程。' },
      { label:'sys.boot_completed=1', comps:['ams'], links:[], detail:'<b>ActivityManagerService.finishBooting</b> 在 Home 稳定后置 <b>sys.boot_completed=1</b>；这是 AMS 置的，不是 SurfaceFlinger。' }
    ]
  }
};
