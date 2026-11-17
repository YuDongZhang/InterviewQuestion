const fs = require('fs');
const path = require('path');
const fillDeep = require('./deep-fill.cjs');
const { fillPoints, fillScene } = require('./content-fill.cjs');

const stage = {
  no: 29,
  id: 's29',
  title: '座舱感知：Camera、DVR、AVM 与 HUD',
  subtitle: 'Camera 架构 / HAL3 请求响应 / DMS·OMS·AVM 多路相机 / DVR 录像 / 哨兵模式 / 环视拼接 / HUD 投影与畸变 / Surface 协同 / 带宽与性能 / V4L2·GStreamer·Codec2',
  source: '按当前在招 JD 补写：吉利 Camera 岗「Camera HAL、DVR、哨兵、AVM、OpenGL Shader」、滴滴「HUD 畸变校正、倒车影像」、德赛西威「座舱影像」的要求，结合 AOSP CameraService、Camera HAL3、SurfaceFlinger 整理',
  why: '座舱影像已经从「倒车影像」变成「DMS/OMS 监控 + 行车记录 + 环视 + HUD」的多路系统。课程原来只有零散几课提到 Camera，这个阶段把「谁出帧、谁合成、谁显示、谁存盘」讲成一条链。',
};

const lessons = [
  {
    id: 's29-01',
    title: 'Camera 架构：从摄像头到屏幕要经过几层',
    level: '进阶',
    minutes: 27,
    hook: '一颗摄像头出帧，要经过驱动、HAL、CameraService、应用、SurfaceFlinger 五层。任何一层配置错，表现都是「黑屏」或「打不开相机」。',
    scene: '倒车影像偶发黑屏，logcat 只有「Camera open failed」。你要判断是 HAL 没起来、相机被占用，还是 Surface 没准备好。',
    analogy: '像自来水：水源（sensor）、泵站（ISP）、水厂（CameraService）、管道（Surface）、水龙头（屏幕）。任何一段堵了，龙头就没水。',
    goal: '能画出 Camera 五层架构；能区分 camera provider 与 CameraService 的职责；能说出「黑屏」的三类常见根因。',
    terms: [
      { k: 'CameraProvider', v: '相机 HAL 提供者，枚举物理相机并加载 provider。' },
      { k: 'CameraService', v: '系统相机服务，管理设备、会话与权限。' },
      { k: 'ISP', v: '图像信号处理器，做去噪、曝光、色彩校正。' },
    ],
    points: [
      '五层：sensor/驱动 → ISP → Camera HAL → CameraService → 应用/Surface。',
      'CameraService 管生命周期与权限，HAL 管具体出帧，两者故障表现不同。',
      '黑屏先查三层：相机是否 open、流是否配置、Surface 是否有效。',
    ],
    steps: [
      ['Sensor 出帧', 'sensor 按曝光时间输出 raw，驱动把帧送到 ISP。', 0, 1],
      ['ISP 处理', 'ISP 做去噪、白平衡、色彩校正，输出 YUV 或 RAW。', 1, 2],
      ['HAL 出流', 'Camera HAL 按 request 配置流，把帧交给 CameraService。', 2, 3],
      ['CameraService 分发', '按客户端会话把帧送到对应 Surface。', 3, 4],
      ['显示或存盘', 'SurfaceFlinger 合成上屏，或编码器写入文件。', 4, 0],
    ],
    actors: ['Sensor', 'ISP', 'Camera HAL', 'CameraService', '应用'], 
    code: {
      title: 'Camera 链路的五个检查点',
      body: `# 1) 相机是否枚举
adb shell dumpsys media.camera

# 2) provider 是否起来
adb shell ps -A | grep -i camera
adb shell getprop | grep -i camera

# 3) 谁占用了相机
adb shell dumpsys media.camera | grep -i "client"

# 4) 流配置与 Surface
adb shell dumpsys SurfaceFlinger | grep -i camera

# 5) 内核与 HAL 日志
adb shell logcat -d | grep -iE "CameraHal|CameraService|camera" | tail -30`,
      note: '面试里画不出五层，就很难讲清「黑屏」到底卡在哪；先画链路再谈排查。',
    },
    car: '座舱多路相机通常由同一个 provider 管理：倒车、DMS、OMS、AVM 各一路，资源竞争很激烈。倒车影像优先级最高，必须能抢占其他相机。',
    pitfalls: [
      '把黑屏都归因于应用，忽略 HAL 与 provider。',
      '不查相机占用，反复重试 open。',
      'Surface 未就绪就配流，帧到了也没地方显示。',
    ],
    quiz: [
      { q: 'CameraService 的主要职责是什么？', o: ['管理相机生命周期与权限', '处理 ISP 参数', '显示画面'], a: 0, w: 'CameraService 管设备、会话与权限，ISP 在 HAL 之下。' },
      { q: '倒车影像黑屏最先查什么？', o: ['相机是否 open、流是否配置、Surface 是否有效', '电池电量', '蓝牙'], a: 0, w: '三层检查是黑屏排查的起点。' },
    ],
    deep: [
      { h: '五层各自做什么', p: 'sensor 负责光电转换，驱动把 raw 帧送到 ISP；ISP 做去噪、白平衡、色彩校正与格式转换；Camera HAL 按 request 配置流并把帧交给 CameraService；CameraService 管理相机设备、客户端会话、权限与流分发；应用通过 Surface 接收帧，再交给 SurfaceFlinger 合成或编码器存盘。每一层的日志与 dump 都不同，排查要先定位层，再查该层。' },
      { h: 'CameraService 与 HAL 的边界', p: 'CameraService 是系统服务，负责「谁能用、用多久、帧往哪送」；HAL 是 vendor 实现，负责「怎么出帧、出什么格式」。相机打不开，先看 CameraService 是否枚举到设备、权限是否授予；能打开但没帧，再看 HAL 的 request/result 与 ISP 配置。把两层混在一起，就会在应用层反复改代码。' },
      { h: '黑屏的三类根因', p: '第一类 open 失败：设备被占用、权限不足、provider 没起。第二类配流失败：分辨率/格式不支持、Surface 无效、buffer 不够。第三类出帧但没显示：Surface 生命周期错、图层被遮挡、合成失败。三类对应不同日志：open 看 CameraService，配流看 HAL，显示看 SurfaceFlinger。按这三类分，黑屏就不再是玄学。' },
    ],
    source: { files: ['frameworks/av/services/camera/libcameraservice/CameraService.cpp', 'hardware/interfaces/camera/provider/2.4/'], keys: ['CameraService', 'CameraProvider', 'SurfaceFlinger'], hint: 'CameraService 在 frameworks/av/services/camera，HAL 接口在 hardware/interfaces/camera。' },
    practice: {
      cmds: ['adb shell dumpsys media.camera | head -40', 'adb shell ps -A | grep -i camera', 'adb shell dumpsys SurfaceFlinger | grep -i camera | head'],
      expect: ['CameraService', 'camera'],
      goal: '能读出相机设备列表与当前占用者，判断 CameraService 是否正常。',
    },
    recap: ['Camera 五层：sensor、ISP、HAL、CameraService、应用。', 'CameraService 管权限与分发，HAL 管出帧。', '黑屏按 open、配流、显示三类排查。'],
    task: '画一张倒车影像从 sensor 到屏幕的五层链路，标出每层的日志与 dump 命令。',
  },
  {
    id: 's29-02',
    title: 'Camera HAL3：request 下去，result 上来',
    level: '进阶',
    minutes: 27,
    hook: 'HAL3 不是「打开相机就拿帧」，而是「应用发 request，HAL 回 result」。曝光、对焦、帧率都是 request 的参数，result 里带回元数据。',
    scene: '相机预览能出帧但画面很暗。你要判断是 request 的曝光参数没设、HAL 没应用，还是 ISP 的 AE 没收敛。',
    analogy: '像点餐：request 是订单（要什么菜、几分熟），result 是上菜加小票（菜 + 实际做法）。订单写错，菜就不对。',
    goal: '能说清 request/result 的流转；能区分模板（preview/still）与输出流；能解释 3A（AE/AF/AWB）在 HAL 里的位置。',
    terms: [
      { k: 'Request', v: '一次捕获请求，含输出流、曝光、对焦等参数。' },
      { k: 'Result', v: 'HAL 回传的帧与元数据，含实际曝光、时间戳。' },
      { k: '3A', v: '自动曝光、自动对焦、自动白平衡，通常在 ISP/HAL 内闭环。' },
    ],
    points: [
      'request 下去是「要一帧」，result 上来是「给你一帧 + 这帧怎么来的」。',
      '模板决定初始参数：preview 偏流畅，still 偏画质，不能混用。',
      '3A 在 HAL/ISP 闭环，应用改的是目标值，不是最终曝光。',
    ],
    steps: [
      ['创建会话', '应用创建 CameraCaptureSession，绑定输出 Surface。', 0, 1],
      ['发 request', '按模板构造 request，设置曝光、灵敏度、输出流。', 1, 2],
      ['HAL 处理', 'HAL 把 request 下给 ISP，3A 闭环调整。', 2, 3],
      ['回 result', 'HAL 回帧与元数据，应用收到 onCaptureCompleted。', 3, 4],
      ['显示/存盘', '帧送 Surface 显示，或编码存盘，元数据用于调试。', 4, 0],
    ],
    actors: ['应用', 'CameraService', 'Camera HAL', 'ISP', 'Surface'],
    code: {
      title: 'HAL3 的 request/result 与模板',
      body: `# 模板
TEMPLATE_PREVIEW   # 预览：优先流畅、低延迟
TEMPLATE_STILL_CAPTURE  # 拍照：优先画质
TEMPLATE_RECORD    # 录像：稳定帧率
TEMPLATE_VIDEO_SNAPSHOT # 录像中抓拍

# request 关键参数
# - 输出 Surface 列表
# - SENSOR_EXPOSURE_TIME
# - SENSOR_SENSITIVITY（ISO）
# - CONTROL_AF_MODE / AE_MODE / AWB_MODE

# result 关键元数据
# - SENSOR_TIMESTAMP
# - 实际曝光时间与 ISO
# - 3A 状态（收敛/未收敛）

# 调试
adb shell dumpsys media.camera | grep -i "request"`,
      note: '面试里能说出「request 下去、result 上来、3A 在 HAL 闭环」，就比只会说「打开相机」深一层。',
    },
    car: '倒车影像要求低延迟：preview 模板 + 小分辨率 + 直接送 Surface，避免走拍照路径。DMS 要求稳定帧率与近红外补光，参数与预览不同。',
    pitfalls: [
      '拍照模板用于预览，延迟高。',
      '改曝光却不看 3A 是否收敛，画面仍暗。',
      '不处理 result 元数据，出问题无法定位。',
    ],
    quiz: [
      { q: 'HAL3 中谁发 request？', o: ['应用/相机会话', 'ISP', '屏幕'], a: 0, w: '应用通过会话发 request。' },
      { q: '预览应该用哪个模板？', o: ['TEMPLATE_PREVIEW', 'TEMPLATE_STILL_CAPTURE', 'TEMPLATE_VIDEO_SNAPSHOT'], a: 0, w: '预览优先流畅与低延迟。' },
    ],
    deep: [
      { h: 'request/result 的闭环', p: '应用创建会话并绑定输出 Surface，然后按模板构造 request，设置曝光、ISO、对焦模式与输出流；CameraService 把 request 转给 HAL；HAL 下给 ISP，3A 在硬件内闭环；完成后 HAL 回 result，带帧与实际元数据；应用在 onCaptureCompleted 里拿到结果。这个闭环里，应用控制的是目标值，最终曝光由 3A 决定，所以「设了曝光还是暗」要先看 3A 是否收敛。' },
      { h: '模板为什么不能混用', p: 'preview 模板优先低延迟与流畅，帧率稳定但画质一般；still 模板优先画质，可能降帧率、延长曝光；record 模板强调稳定帧率，适合录像；video snapshot 用于录像中抓拍。用 still 模板做预览，延迟会明显上升；用 preview 模板拍照，画质又不够。模板是场景契约，不是随便选的参数组合。' },
      { h: '3A 的位置', p: 'AE 自动曝光、AF 自动对焦、AWB 自动白平衡，通常在 ISP 或 HAL 内闭环。应用设置的是目标（比如对焦区域、曝光补偿），HAL 根据帧统计调整镜头与 sensor。3A 收敛需要几帧，倒车切入时前几帧可能偏暗，这是正常现象；如果一直不收敛，要查统计区域、补光、镜头遮挡。把 3A 当成应用能直接控制的东西，就会改错层。' },
    ],
    source: { files: ['frameworks/av/services/camera/libcameraservice/', 'hardware/interfaces/camera/device/3.2/'], keys: ['CameraService', 'CameraDeviceClient', 'CameraProvider'], hint: 'HAL3 接口在 hardware/interfaces/camera/device，会话管理在 CameraDeviceClient。' },
    practice: {
      cmds: ['adb shell dumpsys media.camera | grep -iE "session|request|stream" | head -20', 'adb shell logcat -d | grep -iE "Camera3|request" | tail -20'],
      expect: ['session', 'request'],
      goal: '能看出当前相机会话的输出流与 request 状态。',
    },
    recap: ['HAL3 是 request/result 闭环，不是直接拿帧。', '模板决定场景，preview 与 still 不能混用。', '3A 在 HAL/ISP 闭环，应用改的是目标值。'],
    task: '为一个倒车影像场景写出 request 的关键参数与期望 result 元数据，并说明 3A 不收敛时怎么查。',
  },
  {
    id: 's29-03',
    title: 'DMS、OMS 与 AVM：一台上车装四路相机怎么分工',
    level: '进阶',
    minutes: 26,
    hook: '座舱里的相机不是一路：DMS 看驾驶员，OMS 看后排，AVM 看车周，DVR 看前方。四路同时开，带宽、算力、存储都会打架。',
    scene: '产品要「同时开 DMS 与 AVM」。你要评估：sensor 够不够、ISP 通道够不够、带宽能不能撑、谁可以降帧。',
    analogy: '像四个人同时用一台电脑：每个人都要屏幕、要算力。相机也一样，路数越多，越要排优先级。',
    goal: '能说出 DMS/OMS/AVM/DVR 四类相机的安装位置与用途；能评估多路并发的资源瓶颈；能设计优先级与降级策略。',
    terms: [
      { k: 'DMS', v: '驾驶员监控，看疲劳、分心、抽烟、打电话。' },
      { k: 'OMS', v: '乘客监控，看后排儿童、遗留物、安全带。' },
      { k: 'AVM', v: '环视，四路鱼眼拼接成 360 度视图。' },
    ],
    points: [
      '四类相机用途不同：DMS/OMS 偏红外与近距，AVM 偏广角鱼眼，DVR 偏前向高清。',
      '多路并发的瓶颈通常是 ISP 通道、内存带宽与编码能力，不是 sensor 本身。',
      '优先级：倒车/AVM 最高，DMS 次之，DVR 可降帧，OMS 可延后。',
    ],
    steps: [
      ['列相机', '按位置与用途列出所有相机，标分辨率、帧率、接口。', 0, 1],
      ['算带宽', '按 raw/YUV 与编码后码率分别算，确认内存与总线余量。', 1, 2],
      ['定优先级', '倒车与 AVM 最高，DMS 常开，DVR 可降帧，OMS 按需。', 2, 3],
      ['配资源', '分配 ISP 通道、编码器、Surface 与 CPU 核。', 3, 4],
      ['降级策略', '资源不足时降帧/降分辨率/关非关键路，保证关键路。', 4, 0],
    ],
    actors: ['DMS', 'OMS', 'AVM', 'DVR', '资源调度'],
    code: {
      title: '多路相机的资源账',
      body: `# 一路 1080p30 YUV420 的原始带宽
# 1920*1080*1.5*30 ≈ 93 MB/s

# 四路就是 370 MB/s，还没算 ISP 与编码
# 座舱内存带宽通常几十 GB/s，但要与 GPU/CPU 共享

# 优先级（建议）
# 1. 倒车影像 / AVM：安全相关，最高
# 2. DMS：法规/安全，常开
# 3. DVR：可降帧到 15fps 或用编码后存储
# 4. OMS：按需开启

# 降级
# - 降分辨率：1080p -> 720p
# - 降帧率：30 -> 15
# - 关非关键路：OMS 暂停`,
      note: '面试里问多路相机，先算带宽再谈优先级，比说「加个芯片」更工程。',
    },
    car: '倒车影像必须在 R 挡切入 200ms 内出图，所以它要预留最高优先级与独立 ISP 通道。DMS 需要近红外补光，夜间不能与 AVM 抢曝光。',
    pitfalls: [
      '只算 sensor 路数，不算 ISP 与内存带宽。',
      '所有相机同优先级，倒车被 DVR 拖慢。',
      '不设计降级，资源不足时全黑。',
    ],
    quiz: [
      { q: '四类相机中安全优先级最高的是？', o: ['倒车/AVM', 'DVR', 'OMS'], a: 0, w: '倒车与环视直接关系安全。' },
      { q: '多路并发最先瓶颈在哪？', o: ['ISP 通道与内存带宽', '屏幕亮度', '蓝牙'], a: 0, w: 'sensor 够不代表 ISP 与带宽够。' },
    ],
    deep: [
      { h: '四类相机的差异', p: 'DMS 装在方向盘或仪表前，看驾驶员脸部与手部，常用近红外以应对夜间与逆光；OMS 装在后排或车顶，看乘客与遗留物，视角更广；AVM 是四路鱼眼，分别看前后左右，用于拼接；DVR 是前向高清，用于行车记录。四类相机的分辨率、帧率、接口、补光都不同，不能简单用同一个模组。' },
      { h: '资源账怎么算', p: '先算原始带宽：1920×1080×1.5×30 约 93MB/s，四路就近 370MB/s；再算 ISP 通道数与编码器能力；最后算内存与总线余量。很多项目 sensor 够、接口够，但 ISP 只有两路，或者编码器只能同时编两路，结果还是要分时复用。把这三笔账算清，方案才落地。' },
      { h: '优先级与降级', p: '安全相关最高：倒车、AVM 必须在挡位变化后快速出图；DMS 常开，但可以在极端负载下降帧；DVR 可以降帧或只存编码后数据；OMS 可以按需开启。降级要有明确阈值与恢复条件，不能等系统卡死才降。车机上还要与电源策略联动：熄火后只保留哨兵相关相机。' },
    ],
    source: { files: ['frameworks/av/services/camera/libcameraservice/CameraService.cpp', 'hardware/interfaces/camera/provider/2.4/'], keys: ['CameraService', 'CameraProvider', 'CameraDeviceClient'], hint: '多路相机由 provider 统一枚举，资源分配在 vendor 侧。' },
    practice: {
      cmds: ['adb shell dumpsys media.camera | grep -iE "Camera [0-9]|device" | head -20', 'adb shell dumpsys media.camera | grep -i "flash" | head', 'adb shell getprop | grep -i camera'],
      expect: ['Camera 0', 'Camera 1'],
      goal: '能列出设备上的相机编号与能力，判断最多能同时开几路。',
    },
    recap: ['DMS/OMS/AVM/DVR 四类相机用途与参数不同。', '多路瓶颈在 ISP、带宽与编码，不是 sensor。', '安全相关最高优先级，其他按需降级。'],
    task: '给一个「四路相机同时开」的方案算带宽与 ISP 通道，写清优先级与降级阈值。',
  },
  {
    id: 's29-04',
    title: 'DVR 录像链路：帧怎么变成一段能回放的文件',
    level: '进阶',
    minutes: 26,
    hook: 'DVR 不是「把帧存下来」：要编码、封装、写盘、循环覆盖，还要保证碰撞前那段视频不丢。任何一环断了，事故时就调不到录像。',
    scene: '用户反馈「事故前 10 秒录像没了」。你要查：环形缓冲区够不够、写盘是否掉速、碰撞触发是否及时。',
    analogy: '像行车记录仪的循环录像：一直写，旧的自删，事故时把当前段锁住。锁不住，关键片段就被覆盖。',
    goal: '能画出 DVR 从相机到文件的五段链路；能解释环形缓冲与循环覆盖；能设计碰撞触发的锁定与落盘策略。',
    terms: [
      { k: '环形缓冲', v: '固定容量的循环队列，新数据覆盖旧数据。' },
      { k: '封装', v: '把编码后的帧加上时间戳与索引，写成 mp4/ts。' },
      { k: '锁定', v: '碰撞触发后把当前片段标记为不可覆盖。' },
    ],
    points: [
      'DVR 五段：相机出帧 → 编码 → 封装 → 写盘 → 循环覆盖。',
      '环形缓冲要覆盖「事故前 N 秒」，容量按码率与时长算。',
      '碰撞触发要快且可靠，锁定失败等于没录。',
    ],
    steps: [
      ['相机出帧', '前向相机按固定帧率出帧，送编码器。', 0, 1],
      ['编码', 'H.264/H.265 编码，控制码率与关键帧间隔。', 1, 2],
      ['封装写盘', '按时间分片写 mp4/ts，维护索引。', 2, 3],
      ['循环覆盖', '容量满后删最旧片段，保留最近 N 分钟。', 3, 4],
      ['碰撞锁定', '收到碰撞信号，锁定当前与前后片段，禁止覆盖。', 4, 0],
    ],
    actors: ['前向相机', '编码器', '封装器', '存储', '碰撞信号'],
    code: {
      title: 'DVR 的容量与锁定',
      body: `# 码率估算
# 1080p30 H.265 约 4-8 Mbps
# 8 Mbps x 3600s ≈ 3.6 GB/小时

# 环形缓冲
# 保留最近 30 分钟 -> 约 1.8 GB
# 碰撞锁定 -> 标记片段，跳过删除

# 关键点
# - 关键帧间隔 1-2 秒，便于按时间切片
# - 写盘用顺序写，避免随机 IO
# - 掉电前 flush 索引，否则文件损坏
# - 锁定要有超时，避免永久占满`,
      note: '面试里问 DVR，先算码率与容量，再讲锁定，比只说「录像存盘」专业。',
    },
    car: '车机 DVR 要在碰撞后几秒内锁定片段，且不能因为写盘慢丢帧。存储要预留空间，不能和地图、音乐缓存抢。掉电时要保证索引完整，否则文件打不开。',
    pitfalls: [
      '环形缓冲太小，事故前片段已被覆盖。',
      '锁定逻辑慢，碰撞后还在写新片段。',
      '掉电不 flush，文件损坏无法回放。',
    ],
    quiz: [
      { q: 'DVR 环形缓冲的作用是什么？', o: ['保留最近一段录像并循环覆盖', '提高亮度', '降噪'], a: 0, w: '环形缓冲保证总有最近一段可回放。' },
      { q: '碰撞触发后最关键的动作是什么？', o: ['锁定当前片段', '关机', '格式化'], a: 0, w: '不锁定就会被循环覆盖。' },
    ],
    deep: [
      { h: '五段链路', p: '相机按固定帧率出帧，编码器做 H.264/H.265 编码并控制码率与关键帧间隔；封装器按时间分片写 mp4/ts 并维护索引；存储层顺序写盘；循环覆盖按容量删除最旧片段；碰撞信号触发锁定，把当前与前后片段标记为不可删。五段任何一段慢，都会导致丢帧或文件损坏。' },
      { h: '容量与码率', p: '容量按码率与保留时长算：8Mbps 一小时约 3.6GB，保留 30 分钟约 1.8GB。关键帧间隔建议 1–2 秒，便于按时间切片与快速定位。写盘要顺序写，避免随机 IO 掉速；掉电前必须 flush 索引，否则文件打不开。容量不能占满整个分区，要留余量给系统与地图。' },
      { h: '锁定与可靠性', p: '碰撞信号可能来自安全气囊、加速度计或 VHAL，触发后要在几秒内锁定当前片段与前后各一段，防止被覆盖。锁定要有超时与容量上限，避免永久占满。锁定失败要上报，不能静默。事故后取证依赖录像的完整性与时间戳准确性，所以时间同步与索引完整性同样重要。' },
    ],
    source: { files: ['frameworks/av/media/libstagefright/', 'frameworks/av/services/camera/libcameraservice/'], keys: ['MediaCodec', 'CameraService', 'MediaCodecService'], hint: '编码在 MediaCodec，封装在 stagefright，存储策略在应用/vendor。' },
    practice: {
      cmds: ['adb shell dumpsys media.codec | head -20', 'adb shell df /data 2>&1 | tail -2', 'adb shell ls /sdcard/DCIM 2>&1 | head'],
      expect: ['codec', 'Filesystem'],
      goal: '能估算当前设备的录像容量与可用空间，判断环形缓冲能保留多久。',
    },
    recap: ['DVR 五段：出帧、编码、封装、写盘、覆盖。', '容量按码率与保留时长算，关键帧间隔要短。', '碰撞后必须锁定片段，否则会被覆盖。'],
    task: '设计一个 30 分钟环形 DVR：码率、容量、分片、锁定规则、掉电保护，五项写全。',
  },
  {
    id: 's29-05',
    title: '哨兵模式：熄火后谁在看着车',
    level: '进阶',
    minutes: 27,
    hook: '哨兵模式不是「一直录像」：熄火后电瓶有限，必须低功耗待机，只在有人靠近或碰撞时唤醒相机录一段。功耗与安全在这里直接冲突。',
    scene: '车主抱怨「开哨兵一晚上，第二天电瓶报警」。你要在「能拍到」和「不亏电」之间做策略：用什么传感器触发、录多久、什么时候休眠。',
    analogy: '像家里的监控：平时低功耗待机，红外检测到人才录。一直录会把电费和存储吃光。',
    goal: '能说清哨兵模式的低功耗链路（MCU 待机 + 相机唤醒）；能设计触发条件与录像时长；能评估电瓶消耗与退出条件。',
    terms: [
      { k: '低功耗待机', v: 'SoC 休眠，仅 MCU 与少量传感器工作。' },
      { k: '唤醒', v: '触发后 MCU 唤醒 SoC 与相机，开始录像。' },
      { k: '电瓶保护', v: '电量低于阈值自动退出哨兵，防止亏电。' },
    ],
    points: [
      '哨兵模式的核心是「MCU 常开、SoC 休眠、事件唤醒」，不是相机常开。',
      '触发源通常是加速度计、雷达、超声波或视觉，单一触发易误报，要组合。',
      '必须设电量阈值与最长开启时间，低电量自动退出。',
    ],
    steps: [
      ['熄火进入待机', 'SoC 休眠，MCU 与传感器保持低功耗监控。', 0, 1],
      ['事件触发', '加速度/雷达/视觉检测到异常，MCU 判断是否唤醒。', 1, 2],
      ['唤醒录像', '唤醒 SoC 与相机，录固定时长，写环形缓冲。', 2, 3],
      ['回睡', '录像结束、无后续事件，SoC 回睡，MCU 继续监控。', 3, 4],
      ['电量保护', '电量低于阈值或超时，退出哨兵并通知用户。', 4, 0],
    ],
    actors: ['MCU', 'SoC', '相机', '电瓶', '用户'],
    code: {
      title: '哨兵模式的功耗与触发',
      body: `# 待机
# - SoC suspend，MCU 保持监控
# - 加速度计/雷达低功耗采样

# 触发
# - 震动超过阈值
# - 雷达/超声波检测到靠近
# - 视觉检测到人影（可选，功耗更高）

# 录像
# - 唤醒 SoC 与相机
# - 录 30-60 秒，写环形缓冲
# - 无后续事件则回睡

# 保护
# - 电量 < 30% 退出
# - 最长开启 24 小时
# - 每次唤醒记录功耗与原因`,
      note: '面试里问哨兵模式，先讲「MCU 常开、SoC 休眠」，再讲电量保护，两个点就能区分你有没有工程经验。',
    },
    car: '哨兵模式与整车电源强耦合：燃油车电瓶小，开启时间要短；电车可以用动力电池，但也要防止低压亏电。触发灵敏度要可调，避免树下风吹就录。',
    pitfalls: [
      '相机常开，一晚上把电瓶耗光。',
      '单一触发源，误报或漏报。',
      '不设电量阈值，用户第二天打不着火。',
    ],
    quiz: [
      { q: '哨兵模式待机时谁在工作？', o: ['MCU 与低功耗传感器', 'SoC 全速运行', '相机常开'], a: 0, w: 'SoC 休眠，MCU 保持监控。' },
      { q: '为什么必须设电量阈值？', o: ['防止电瓶亏电', '提高帧率', '省存储'], a: 0, w: '低电量退出是哨兵模式的必备保护。' },
    ],
    deep: [
      { h: '低功耗链路', p: '熄火后 SoC 进入 suspend，只有 MCU 与少量低功耗传感器工作：加速度计检测震动，雷达/超声波检测靠近，视觉方案功耗更高但更准。事件触发后 MCU 唤醒 SoC，SoC 再拉起相机与编码器，录固定时长后回睡。整条链路的功耗大头是「唤醒次数」与「每次录像时长」，不是待机本身。' },
      { h: '触发策略', p: '单一触发容易误报：树下风吹、路人经过、相邻车辆开门都可能触发。组合触发更可靠：震动 + 雷达距离 + 视觉确认，三者满足其二才录。灵敏度要可调，且能按地点（家/公司）设置免打扰。触发后要记录原因与时间，便于用户回看与判断误报。' },
      { h: '电瓶保护', p: '哨兵模式必须知道电瓶电量与低压状态：低于阈值自动退出，最长开启时间到期也退出，每次唤醒记录功耗。燃油车电瓶容量小，建议默认关闭或缩短时长；电车可用动力电池，但低压系统仍要保护。退出时要通知用户，不能静默失效，否则用户以为在监控其实没有。' },
    ],
    source: { files: ['packages/services/Car/service/src/com/android/car/power/CarPowerManagementService.java', 'frameworks/av/services/camera/libcameraservice/'], keys: ['CarPowerManagementService', 'CameraService', 'PowerManagerService'], hint: '哨兵模式跨 MCU/SoC/相机，AOSP 侧主要涉及电源与相机服务。' },
    practice: {
      cmds: ['adb shell dumpsys car_service | grep -iE "power|sleep" | head -20', 'adb shell dumpsys power | grep -i wakefulness', 'adb shell dumpsys battery | head -12'],
      expect: ['Wakefulness', 'level'],
      goal: '能读出电源状态与电量，评估哨兵模式当前是否允许开启。',
    },
    recap: ['哨兵靠 MCU 常开、SoC 休眠、事件唤醒。', '触发要组合，避免误报与漏报。', '电量阈值与最长时长是必备保护。'],
    task: '设计哨兵模式策略：触发源组合、录像时长、唤醒功耗预算、电量退出阈值。',
  },
  {
    id: 's29-06',
    title: 'AVM 环视拼接：四路鱼眼怎么变成一张 360 图',
    level: '进阶',
    minutes: 27,
    hook: 'AVM 不是把四个画面拼在一起：鱼眼畸变要校正、相邻画面要重叠对齐、视角要随方向盘变化。任何一步没做，拼接缝就会错位。',
    scene: '环视画面在左前角总有一条错位缝。你要判断是标定参数错、拼接表没更新，还是相机装歪了。',
    analogy: '像拼全景照片：每张都有畸变，要先校正，再找重叠区对齐，最后融合。车上的四路还要实时。',
    goal: '能说清 AVM 的四步（畸变校正、投影变换、拼接融合、视角切换）；能解释标定的作用；能判断拼接缝的三类原因。',
    terms: [
      { k: '鱼眼校正', v: '把鱼眼图像的桶形畸变拉回直线。' },
      { k: '拼接表', v: '记录每个像素从源图到目标图的映射。' },
      { k: '标定', v: '用标定布确定相机位姿与拼接参数。' },
    ],
    points: [
      'AVM 四步：去畸变、投影到地面、按重叠区拼接、按视角融合。',
      '拼接依赖标定：相机装歪、标定布不平、参数没更新，都会出错位缝。',
      '2D 与 3D 的区别在投影方式，3D 还要车模与视角变换。',
    ],
    steps: [
      ['取四路鱼眼', '前后左右四路同时出帧，带时间戳对齐。', 0, 1],
      ['去畸变', '按内参把鱼眼图像校正为透视图像。', 1, 2],
      ['投影到地面', '按外参把四路投影到统一地面坐标系。', 2, 3],
      ['拼接融合', '按重叠区做权重融合，消除接缝。', 3, 4],
      ['视角输出', '按挡位/方向盘切换 2D/3D 视角，送显示。', 4, 0],
    ],
    actors: ['四路相机', '去畸变', '投影', '拼接融合', '显示'],
    code: {
      title: 'AVM 的四步与标定',
      body: `# 1) 去畸变：鱼眼内参 -> 透视图像
# 2) 投影：外参（相机相对车身的位姿）-> 地面坐标
# 3) 拼接：重叠区加权融合，避免硬边
# 4) 视角：2D 俯视 / 3D 车模 / 单路切换

# 标定
# - 标定布放在车周，拍多组图
# - 求内参（焦距、畸变系数）与外参（位置、角度）
# - 生成拼接表，烧录到车机

# 常见错位
# - 相机装歪 / 标定布不平
# - 拼接表与相机版本不匹配
# - 四路时间戳不同步`,
      note: '面试里问 AVM，按「去畸变、投影、拼接、视角」四步答，再说标定，结构就很清楚。',
    },
    car: 'AVM 要在 R 挡 200ms 内出图，所以拼接通常用 GPU 做，且要预生成查找表。标定在产线做，售后换相机后必须重新标定，否则缝一定错。',
    pitfalls: [
      '不做去畸变直接拼，画面扭曲。',
      '标定后不更新拼接表，换件就错位。',
      '四路时间戳不同步，动态物体出现重影。',
    ],
    quiz: [
      { q: 'AVM 拼接前必须先做什么？', o: ['鱼眼畸变校正', '调亮度', '压缩'], a: 0, w: '不校正畸变，投影和拼接都会错。' },
      { q: '拼接缝错位最常见的原因是什么？', o: ['标定参数或拼接表不匹配', '屏幕分辨率', '音量'], a: 0, w: '相机位姿与拼接表决定对齐。' },
    ],
    deep: [
      { h: '四步链路', p: '先取四路鱼眼帧并按时间戳对齐；再按内参去畸变，把桶形画面拉成透视图像；再按外参投影到统一地面坐标系；再按重叠区做加权融合，消除硬边；最后按挡位与方向盘角度输出 2D 俯视或 3D 车模视角。四步里任何一步参数错，都会在最终画面表现为错位、拉伸或重影。' },
      { h: '标定为什么关键', p: '标定用标定布确定每个相机的内参（焦距、畸变系数）与外参（相对车身的位姿），再生成拼接表。产线标定后把表烧进车机；售后换相机、换保险杠、撞歪支架，都必须重新标定。标定布不平、光照不均、相机没装正，都会让外参偏，最终就是一条缝。' },
      { h: '实时性与 3D', p: 'AVM 要在挡位变化后快速出图，拼接通常用 GPU，并预生成查找表避免每帧重算。3D 视角还要加载车模、做视角变换与透明车身，算力更高，低端芯片可能只支持 2D。设计时要按芯片能力选方案，不能一律上 3D。' },
    ],
    source: { files: ['frameworks/av/services/camera/libcameraservice/', 'frameworks/native/services/surfaceflinger/'], keys: ['CameraService', 'SurfaceFlinger', 'CameraProvider'], hint: '拼接算法通常在 vendor/算法库，AOSP 侧负责相机流与显示。' },
    practice: {
      cmds: ['adb shell dumpsys media.camera | grep -iE "Camera [0-9]" | head', 'adb shell dumpsys SurfaceFlinger | grep -i avm | head', 'adb shell getprop | grep -i avm'],
      expect: ['Camera', 'avm'],
      goal: '能确认四路相机是否都被枚举，以及 AVM 图层是否在合成。',
    },
    recap: ['AVM 四步：去畸变、投影、拼接、视角。', '标定决定拼接表，换件必须重标。', '实时性靠 GPU 与预生成查找表。'],
    task: '画一张 AVM 四步链路，标出每步的输入、输出与最常见的错位原因。',
  },
  {
    id: 's29-07',
    title: 'HUD：为什么投影到挡风玻璃上不能有重影',
    level: '进阶',
    minutes: 27,
    hook: 'HUD 不是「把仪表画面投到玻璃上」：挡风玻璃是双层曲面，投影会重影；驾驶员眼睛位置不同，画面会偏；白天要亮、晚上不能晃眼。',
    scene: 'HUD 画面在驾驶员眼里有重影，且左下角文字发虚。你要判断是 PVB 夹层、畸变校正，还是亮度/对比度问题。',
    analogy: '像投影仪投到曲面墙：墙不平，画面就扭曲；有两层玻璃，就出现两个像。HUD 要做的是「预畸变」，把画面先拧弯，投上去正好正。',
    goal: '能说清 HUD 的光路（PGU→反射镜→挡风玻璃→人眼）；能解释重影与畸变的成因；能说出亮度、对比度、眼盒的约束。',
    terms: [
      { k: 'PGU', v: '图像生成单元，HUD 的光源与显示核心。' },
      { k: '眼盒', v: '驾驶员眼睛可移动仍能看清画面的范围。' },
      { k: '预畸变', v: '按玻璃曲面提前把画面反向扭曲，投上去变正。' },
    ],
    points: [
      'HUD 光路四段：PGU 出图、反射镜折转、挡风玻璃反射、人眼接收。',
      '重影来自玻璃双层反射，靠 PVB 楔形膜或镀膜抑制；畸变靠预畸变校正。',
      '亮度要适应昼夜，眼盒决定可视角，两者都影响安全。',
    ],
    steps: [
      ['PGU 出图', '生成高亮图像，按畸变表做预扭曲。', 0, 1],
      ['反射镜折转', '把光折到挡风玻璃，控制光路长度与放大率。', 1, 2],
      ['玻璃反射', '挡风玻璃半反射，内外层各反一次，形成主像与重影。', 2, 3],
      ['人眼接收', '驾驶员在眼盒内看到虚像，位置随眼睛移动。', 3, 4],
      ['校正与调光', '按环境光调亮度，按玻璃参数校畸变与重影。', 4, 0],
    ],
    actors: ['PGU', '反射镜', '挡风玻璃', '人眼', '校正'],
    code: {
      title: 'HUD 的四个关键参数',
      body: `# 光路
# PGU -> 反射镜 -> 挡风玻璃 -> 人眼

# 重影
# 玻璃内外表面各反射一次，形成主像与副像
# 抑制：PVB 楔形膜、镀膜、光路设计

# 畸变
# 玻璃曲面导致枕形/桶形畸变
# 校正：预畸变查找表，按眼盒位置生成

# 亮度
# 白天需高亮（> 5000 nits 等效）
# 夜间要低亮，避免晃眼
# 对比度要保证阳光下可读

# 眼盒
# 驾驶员眼睛可移动范围，决定 HUD 可用性`,
      note: '面试里问 HUD，先讲光路四段，再讲重影与预畸变，比只说「投影」专业得多。',
    },
    car: 'HUD 与仪表、ADAS 强耦合：导航箭头、车速、报警都要在正确位置。不同车型挡风玻璃曲率不同，畸变表必须按车型标定，不能通用。',
    pitfalls: [
      '用同一张畸变表跨车型，画面偏移。',
      '只调亮度不做预畸变，文字发虚。',
      '忽略眼盒，换驾驶员就看不清。',
    ],
    quiz: [
      { q: 'HUD 重影主要来自什么？', o: ['挡风玻璃内外表面两次反射', '屏幕坏点', '摄像头'], a: 0, w: '双层玻璃各反一次形成重影。' },
      { q: '预畸变的作用是什么？', o: ['抵消玻璃曲面造成的扭曲', '提高音量', '降功耗'], a: 0, w: '提前反向扭曲，投上去才正。' },
    ],
    deep: [
      { h: '光路与成像', p: 'PGU 出图，经反射镜折转与放大，投到挡风玻璃，玻璃作为半反射面把虚像送到人眼。虚像距离通常 2–3 米，看起来像浮在引擎盖上。光路长度、反射镜角度、玻璃曲率共同决定画面位置与大小。任何一项变了，画面就偏。' },
      { h: '重影与畸变', p: '挡风玻璃是双层结构，内外表面各反射一次，形成主像与副像，肉眼看到就是重影。抑制方法包括 PVB 楔形膜（让两层反射重合）、镀膜、优化光路角度。畸变来自玻璃曲面：直线投上去会弯，文字会发虚。校正方法是预畸变：按玻璃参数生成查找表，把画面提前反向扭曲。' },
      { h: '亮度与眼盒', p: 'HUD 亮度要覆盖白天强光与夜间暗光：白天要足够亮，夜间要足够暗，且不能晃眼。对比度决定阳光下是否可读。眼盒是驾驶员眼睛可移动仍能看清的范围，太小则换个坐姿就看不到。设计时要按车型人机工程确定眼盒，再用预畸变表覆盖整个眼盒。' },
    ],
    source: { files: ['frameworks/native/services/surfaceflinger/', 'hardware/interfaces/automotive/vehicle/2.0/'], keys: ['SurfaceFlinger', 'VirtualDisplay', 'DisplayManagerService'], hint: 'HUD 在 Android 侧通常是一个 VirtualDisplay 或独立显示设备。' },
    practice: {
      cmds: ['adb shell dumpsys display | grep -iE "hud|display" | head -20', 'adb shell dumpsys SurfaceFlinger | grep -i hud | head', 'adb shell getprop | grep -i hud'],
      expect: ['hud', 'display'],
      goal: '能确认系统里 HUD 是否作为一个显示设备存在，以及它的分辨率与刷新率。',
    },
    recap: ['HUD 光路：PGU、反射镜、玻璃、人眼。', '重影来自双层反射，畸变靠预畸变校正。', '亮度与眼盒决定可用性，畸变表按车型标定。'],
    task: '画一张 HUD 光路图，标出重影与畸变的产生点，以及对应的校正手段。',
  },
  {
    id: 's29-08',
    title: 'Camera 与 Surface：帧怎么从相机走到屏幕',
    level: '进阶',
    minutes: 26,
    hook: '相机出帧不等于屏幕显示：帧要先到 Surface，再由 SurfaceFlinger 合成，最后经 HWC 上屏。中间任何一环 buffer 不够或格式不对，就会黑屏或花屏。',
    scene: '倒车影像偶尔花屏，重启就好。你要判断是 buffer 复用冲突、格式不匹配，还是合成时被其他图层覆盖。',
    analogy: '像传送带：相机把货放上传送带（Surface），合成器把多路货装车（合成），卡车送到店（屏幕）。传送带太小或货箱不匹配，就掉货。',
    goal: '能说清 Camera→Surface→SurfaceFlinger→HWC 的帧路径；能解释 buffer 数量与格式的约束；能判断花屏的三类原因。',
    terms: [
      { k: 'Surface', v: '图像生产者与消费者之间的 buffer 队列。' },
      { k: 'BufferQueue', v: '管理 buffer 的申请、入队、出队与复用。' },
      { k: 'HWC', v: '硬件合成器，把图层直接送显示控制器。' },
    ],
    points: [
      '帧路径四段：相机出帧 → Surface 入队 → SF 合成 → HWC 上屏。',
      'buffer 数量不足会丢帧，格式不匹配会花屏，图层顺序错会被遮挡。',
      '倒车影像通常用独立 Layer 与最高 z 序，避免被其他界面盖住。',
    ],
    steps: [
      ['相机出帧', 'HAL 把帧写入 Surface 的 buffer。', 0, 1],
      ['入队', 'BufferQueue 把 buffer 入队，通知消费者。', 1, 2],
      ['合成', 'SurfaceFlinger 按 z 序合成各图层。', 2, 3],
      ['上屏', 'HWC 把合成结果送显示控制器。', 3, 4],
      ['回收', '显示完成后 buffer 回收，供相机复用。', 4, 0],
    ],
    actors: ['Camera HAL', 'Surface', 'SurfaceFlinger', 'HWC', '显示'],
    code: {
      title: '帧路径与花屏排查',
      body: `# 1) 相机流与 Surface
adb shell dumpsys media.camera | grep -iE "stream|surface"

# 2) 图层与合成
adb shell dumpsys SurfaceFlinger | grep -iE "camera|layer"

# 3) 显示与刷新
adb shell dumpsys display | grep -iE "refresh|mode"

# 花屏三类
# - buffer 复用冲突：相机还在写，合成已读
# - 格式不匹配：YUV / RGB / 10bit
# - 图层被盖：z 序或 alpha 错`,
      note: '面试里问「相机花屏」，按「buffer、格式、图层」三类答，比说「重启试试」强。',
    },
    car: '倒车影像要独立 Layer 且最高 z 序，切入时不能被中控界面盖住。多屏时还要确认图层在正确的 display 上，否则画面会跑到仪表或 HUD。',
    pitfalls: [
      'buffer 数量不足，帧被丢或复用冲突。',
      '相机输出格式与 Surface 配置不一致，花屏。',
      '图层 z 序低，被其他界面遮挡。',
    ],
    quiz: [
      { q: '相机帧到屏幕要经过谁？', o: ['Surface 与 SurfaceFlinger', '蓝牙', 'GPS'], a: 0, w: '帧经 Surface 入队，由 SF 合成上屏。' },
      { q: '花屏最常见的原因之一是什么？', o: ['格式不匹配', '音量太大', '屏幕太亮'], a: 0, w: 'YUV/RGB/位深不匹配会花屏。' },
    ],
    deep: [
      { h: '帧路径', p: 'Camera HAL 把帧写入 Surface 的 buffer，BufferQueue 入队并通知消费者；SurfaceFlinger 按 z 序与可见性合成各图层；HWC 把合成结果送显示控制器；显示完成后 buffer 回收给相机复用。四段里任何一段 buffer 不够、格式不对、z 序错，都会表现为黑屏、花屏或遮挡。' },
      { h: 'buffer 与格式', p: 'BufferQueue 的 buffer 数量决定流水线深度：太少会丢帧，太多会增加延迟。相机输出格式（YUV420、NV12、RGB、10bit）必须与 Surface 配置一致，否则合成器按错误 stride 解读，画面就花。倒车影像要求低延迟，通常用较少 buffer + 直接送 Layer，避免排长队。' },
      { h: '图层与多屏', p: '倒车影像要独立 Layer、最高 z 序、不可被遮挡；多屏时还要确认 Layer 属于正确的 DisplayContent。常见错误是把倒车画面合成到中控，而仪表或 HUD 没切，导致驾驶员看不到。排查时用 dumpsys SurfaceFlinger 看 Layer 的 display、z 序、可见性，比只看应用日志有效。' },
    ],
    source: { files: ['frameworks/native/services/surfaceflinger/', 'frameworks/av/services/camera/libcameraservice/'], keys: ['SurfaceFlinger', 'CameraService', 'BufferQueue'], hint: '帧路径在阶段 8 与 22 已讲过，这课关注相机侧。' },
    practice: {
      cmds: ['adb shell dumpsys SurfaceFlinger | grep -iE "camera|layer" | head -20', 'adb shell dumpsys display | grep -iE "refresh|mode" | head', 'adb shell dumpsys media.camera | grep -i stream | head'],
      expect: ['Layer', 'stream'],
      goal: '能确认相机图层所在的 display 与 z 序，判断是否被遮挡。',
    },
    recap: ['帧路径：相机→Surface→SF→HWC→屏幕。', 'buffer 数量影响延迟与丢帧，格式必须匹配。', '倒车要用独立 Layer 与最高 z 序。'],
    task: '画一张相机帧到屏幕的四段路径，标出 buffer、格式、图层三类故障点。',
  },
  {
    id: 's29-09',
    title: '影像带宽与性能：四路 1080p 为什么带不动',
    level: '进阶',
    minutes: 26,
    hook: '四路 1080p30 的原始数据接近 370MB/s，加上 GPU 拼接、编码、显示，带宽与算力很快见顶。不是芯片不行，是没算清账。',
    scene: '项目要上四路 AVM + DMS + DVR，台架上跑两路就掉帧。你要算清带宽、ISP、编码、GPU 四笔账，给出可落地的裁剪方案。',
    analogy: '像高速公路：车道（带宽）有限，车（帧）太多就堵。要么加车道，要么错峰，要么少发车。',
    goal: '能估算每路相机的原始带宽与编码后码率；能判断瓶颈在 ISP、内存、GPU 还是编码器；能给出降分辨率/降帧/分时复用的方案。',
    terms: [
      { k: '原始带宽', v: 'sensor 输出的未压缩数据率，按分辨率×位深×帧率算。' },
      { k: 'ISP 通道', v: 'ISP 能同时处理的相机路数，硬件固定。' },
      { k: '分时复用', v: '多路相机轮流使用同一 ISP/编码器，降低并发。' },
    ],
    points: [
      '带宽按「分辨率×每像素字节×帧率×路数」算，YUV420 每像素 1.5 字节。',
      '瓶颈可能在 ISP 通道数、编码器实例数、GPU 拼接算力，不一定是内存带宽。',
      '优先降帧与降分辨率，其次分时复用，最后才加芯片。',
    ],
    steps: [
      ['算原始带宽', '每路按分辨率与格式算，再乘路数与帧率。', 0, 1],
      ['算编码码率', '按 H.264/H.265 码率算存储与网络。', 1, 2],
      ['查硬件上限', 'ISP 通道、编码器实例、GPU 算力、内存带宽。', 2, 3],
      ['找瓶颈', '压测逐路增加，看哪一路开始掉帧。', 3, 4],
      ['裁剪方案', '降帧、降分辨率、分时复用、关非关键路。', 4, 0],
    ],
    actors: ['相机', 'ISP', 'GPU', '编码器', '内存'],
    code: {
      title: '四笔账的估算',
      body: `# 原始带宽（YUV420，每像素 1.5 字节）
# 1920x1080x1.5x30 ≈ 93 MB/s / 路
# 4 路 ≈ 372 MB/s

# 编码后（H.265）
# 1080p30 约 4-8 Mbps / 路
# 4 路约 16-32 Mbps，存储压力小很多

# 硬件上限
# ISP 通道数：常见 2-4 路
# 编码器实例：常见 2-4 路
# GPU：拼接与畸变校正吃算力

# 裁剪顺序
# 1) 降帧 30 -> 15
# 2) 降分辨率 1080p -> 720p
# 3) 分时复用 ISP
# 4) 关非关键路`,
      note: '面试里问「四路带不动怎么办」，先算四笔账再给裁剪顺序，比说「换芯片」有说服力。',
    },
    car: '座舱芯片的 ISP 与编码器资源通常按手机思路设计，路数有限。AVM 四路要同时出图，DMS 常开，DVR 还要编码，必须提前做资源预算，不能等台架掉帧再补。',
    pitfalls: [
      '只算编码后码率，忽略原始带宽。',
      '以为内存够就行，忽略 ISP 通道数。',
      '一上来换芯片，不先降帧降分辨率。',
    ],
    quiz: [
      { q: '1080p30 YUV420 一路的原始带宽约多少？', o: ['93 MB/s', '9 MB/s', '900 MB/s'], a: 0, w: '1920×1080×1.5×30 约 93MB/s。' },
      { q: '四路带不动时最先考虑什么？', o: ['降帧/降分辨率', '换屏幕', '加喇叭'], a: 0, w: '先裁剪负载，再考虑硬件升级。' },
    ],
    deep: [
      { h: '四笔账', p: '第一笔原始带宽：分辨率×每像素字节×帧率×路数，YUV420 每像素 1.5 字节，1080p30 一路约 93MB/s。第二笔编码码率：H.265 1080p30 约 4–8Mbps，用于存储与网络。第三笔硬件上限：ISP 通道数、编码器实例数、GPU 拼接算力。第四笔内存带宽：要与 CPU/GPU/显示共享。四笔账任何一笔超了，都会掉帧。' },
      { h: '瓶颈怎么找', p: '逐路增加相机，观察哪一路开始掉帧；同时看 ISP、编码器、GPU 的占用。若加第三路就掉，可能是 ISP 只有两路；若编码正常但拼接卡，可能是 GPU 算力不够；若都正常但整体卡，可能是内存带宽或 CPU 调度。不要一上来就换芯片，先把瓶颈定位到具体单元。' },
      { h: '裁剪顺序', p: '先降帧：30→15 直接减半带宽与算力；再降分辨率：1080p→720p 再减一半多；再分时复用：多路轮流用同一 ISP/编码器，牺牲实时性；最后关非关键路：OMS 按需开启。裁剪要与产品确认可接受度，不能偷偷降画质。车机上还要保证倒车与 AVM 的关键路不被裁。' },
    ],
    source: { files: ['frameworks/av/services/camera/libcameraservice/', 'frameworks/av/media/libstagefright/', 'frameworks/native/services/surfaceflinger/'], keys: ['CameraService', 'MediaCodec', 'SurfaceFlinger'], hint: '带宽与算力在 vendor/芯片侧，AOSP 侧可通过 dumpsys 观察。' },
    practice: {
      cmds: ['adb shell dumpsys media.camera | grep -iE "stream|resolution" | head', 'adb shell dumpsys media.codec | grep -iE "instance|codec" | head', 'adb shell dumpsys SurfaceFlinger | grep -iE "resolution|refresh" | head'],
      expect: ['stream', 'codec'],
      goal: '能列出当前相机流的分辨率与编码器实例，估算资源占用。',
    },
    recap: ['带宽按分辨率×字节×帧率×路数算。', '瓶颈可能在 ISP、编码器、GPU、内存，不一定是带宽。', '先降帧降分辨率，再分时复用，最后才换芯片。'],
    task: '给一个四路 AVM + DMS + DVR 的方案算四笔账，写出瓶颈判断顺序与裁剪方案。',
  },
  {
    id: 's29-10',
    title: '座舱影像的 Linux 多媒体栈：V4L2、GStreamer、Codec2',
    level: '高阶',
    minutes: 29,
    hook: 'Camera HAL 不是凭空出图的：底下是 V4L2 驱动、ISP 管线，录像还要过 GStreamer 与 Codec2。只会看 CameraService，黑屏与花屏就永远定位不到层。',
    scene: '倒车影像挂 R 挡后黑屏约 2 秒，CameraService 显示设备已 OPEN，但首帧一直没上来。你要判断是 sensor 上电慢、V4L2 没出帧、ISP 没配好，还是 Codec2 编码实例没起来。',
    analogy: '像自来水：V4L2 是水龙头，ISP 是净水器，GStreamer 是管道，Codec2 是装瓶线。任何一段没通，终端都接不到水。',
    goal: '能说清 V4L2、ISP、GStreamer、Codec2 在座舱影像链路中的位置；能用 v4l2-ctl 验证出帧；能区分「没帧」「格式错」「编码慢」三类问题。',
    terms: [
      { k: 'V4L2', v: 'Linux 视频采集接口，负责 sensor/CSI/ISP 到内存 buffer 的出流。' },
      { k: 'GStreamer', v: '基于 pipeline 的流媒体框架，用 source/filter/sink 组织采集、处理与输出。' },
      { k: 'Codec2', v: 'Android 的编解码 HAL 接口，MediaCodec 通过它落到硬件编码器。' },
    ],
    points: [
      'V4L2 管「有没有帧」：capture 节点、像素格式、stride、buffer 队列，任何一项配错都出不了图。',
      'GStreamer 管「帧怎么流」：source→filter→sink 的管线决定预览、录像、推流的路径与延迟。',
      'Codec2 管「帧怎么压」：MediaCodec 是应用接口，Codec2 是 HAL 实现，硬件编码器实例数有限。',
      '定位顺序不能反：先确认 V4L2 有帧，再查格式/stride 是否花屏，最后才看 Codec2 实例与码率。',
      '倒车影像的 2 秒要拆成三段：sensor 上电与 ISP 固件、first frame、编码与上屏，每段单独打时间戳。',
    ],
    steps: [
      ['确认设备节点', '列出 /dev/video* 与 media controller 拓扑，确认 sensor、CSI、ISP 的链接关系。', 0, 1],
      ['验证出帧', '用 v4l2-ctl 配格式并抓 10 帧，确认 dqbuf 能拿到 buffer 与时间戳。', 1, 2],
      ['查格式与 stride', '核对 pixelformat、宽高、stride 与 HAL 请求是否一致，排除花屏与绿屏。', 2, 3],
      ['查管线与编码', '看 GStreamer pipeline 状态与 Codec2 实例，确认编码没有排队或初始化失败。', 3, 4],
      ['分段计时', '在 sensor 上电、首帧、编码、上屏四个点打时间戳，定位 2 秒花在哪一段。', 4, 0],
    ],
    actors: ['Sensor', 'V4L2/ISP', 'GStreamer', 'Codec2', 'CameraService'],
    code: {
      title: '从 V4L2 到 Codec2 的四条命令',
      body: `# 1) 看采集节点与支持格式
adb shell ls -l /dev/video*
v4l2-ctl -d /dev/video0 --list-formats-ext

# 2) 直接抓 10 帧，验证有没有帧
v4l2-ctl -d /dev/video0 --set-fmt-video=width=1920,height=1080,pixelformat=NV12 \\
  --stream-mmap --stream-count=10

# 3) 用 GStreamer 拼一条最小预览管线
gst-launch-1.0 v4l2src device=/dev/video0 ! video/x-raw,format=NV12,width=1920,height=1080 \\
  ! waylandsink

# 4) 看 Codec2 编码实例
adb shell dumpsys media.codec | grep -iE "c2|instance|encoder" | head -20

# 5) 看 CameraService 的流配置
adb shell dumpsys media.camera | grep -iE "stream|format|resolution" | head -20`,
      note: '回答黑屏问题要按「节点→出帧→格式→编码→上屏」顺序，不要一上来就怀疑 Camera HAL。',
    },
    car: '倒车影像要求挂 R 挡后快速出图，延迟直接关系安全；DVR 要持续编码，Codec2 实例被占满会让录像断片；AVM 四路同时出流时，V4L2 与 ISP 的通道数往往比 CPU 更先成为瓶颈。',
    pitfalls: [
      '只看 CameraService 状态，不验证 V4L2 是否真的出帧。',
      'pixelformat 或 stride 与 HAL 请求不一致，画面花屏还怪应用。',
      '把 MediaCodec 当 Codec2，定位不到 HAL 层实例与码率。',
    ],
    quiz: [
      { q: 'V4L2 在影像链路里主要负责什么？', o: ['采集出帧与 buffer 管理', '视频编码', 'UI 合成'], a: 0, w: 'V4L2 管采集节点、格式与 buffer。' },
      { q: 'MediaCodec 与 Codec2 的关系是什么？', o: ['MediaCodec 是应用接口，Codec2 是 HAL 实现', '两者是同一个东西', 'Codec2 是 UI 框架'], a: 0, w: 'MediaCodec 通过 Codec2 HAL 落到硬件编码器。' },
    ],
    deep: [
      { h: 'V4L2 与 media controller', p: 'V4L2 的 capture 节点只暴露「取帧」能力，真正的链路拓扑在 media controller：sensor→CSI→ISP→video node 通过 entity 与 link 连接。出不了帧时，先用 media-ctl 看 link 是否 enable，再看 v4l2-ctl 的格式与队列。格式要同时满足 width/height/pixelformat/stride，HAL 请求 NV12，驱动却给 YUYV，就会花屏或直接拒绝。' },
      { h: 'GStreamer 的管线与延迟', p: 'GStreamer 用 source、filter、sink 组成 pipeline，每个 element 有 pad 与 capabilities。车载常见链路是 v4l2src→capsfilter→tee→（预览 sink + 编码 sink）。延迟来自队列深度、拷贝次数与 clock 选择；把 queue 设得太深会增大首帧延迟，设得太浅会丢帧。排查用 GST_DEBUG 看 state 变化与 caps 协商，不要只看应用层日志。' },
      { h: 'Codec2 与硬件编码器', p: 'Android 的 MediaCodec 是应用层 API，Codec2 是它下面的 HAL 接口，具体编码由芯片的硬件编码器完成。每个编码器实例占资源，实例数超限时新建会失败或排队。DVR 录像、投屏、视频通话同时抢编码器时，要先看 Codec2 的实例数与排队，再谈码率与分辨率。硬件编码器通常只支持有限格式，NV12 比 RGBA 更常见。' },
    ],
    source: { files: ['frameworks/av/services/camera/libcameraservice/', 'frameworks/av/media/codec2/', 'hardware/interfaces/media/c2/'], keys: ['CameraService', 'Codec2', 'MediaCodec'], hint: 'V4L2 与 ISP 在 kernel/vendor 侧，AOSP 侧看 CameraService 与 Codec2 HAL 的衔接。' },
    practice: {
      cmds: ['adb shell ls -l /dev/video* 2>&1 | head -10', 'v4l2-ctl -d /dev/video0 --list-formats-ext 2>&1 | head -20', 'adb shell dumpsys media.codec | grep -iE "c2|instance" | head -10'],
      expect: ['video', 'c2'],
      goal: '能列出采集节点与支持格式，并读出 Codec2 实例状态。',
    },
    recap: ['V4L2 管出帧，GStreamer 管管线，Codec2 管编码。', '黑屏先查 V4L2 有没有帧，花屏查格式与 stride。', '倒车影像延迟拆成上电、首帧、编码、上屏四段。'],
    task: '画一张倒车影像链路图：sensor→CSI→ISP→V4L2→GStreamer→Codec2→显示，标出每段可用的验证命令与正常耗时。',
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
    deep: fillDeep(l.deep, l, '阶段 29 落地检查'),
    recap: l.recap,
    task: l.task,
    source: { ver: 'AOSP 13+ / Camera HAL3 / 车规影像', ...l.source },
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
fs.writeFileSync(path.join(__dirname, '../../public/car-framework/data/stage29.json'), JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('stage29 写入', stage.lessons.length, '课');
