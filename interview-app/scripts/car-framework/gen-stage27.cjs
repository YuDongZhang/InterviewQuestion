const fs = require('fs');
const path = require('path');
const fillDeep = require('./deep-fill.cjs');
const { fillPoints, fillScene } = require('./content-fill.cjs');

const stage = {
  no: 27,
  id: 's27',
  title: '车载总线与诊断',
  subtitle: 'CAN/CAN FD 帧 / DBC 信号矩阵 / LIN 与车载以太网 / SOME-IP / UDS 服务 / DoIP / CANoe / DTC 与 VHAL / XCP 标定 / 总线故障排查',
  source: '按当前在招 JD 补写：光庭「CAN/LIN/Ethernet、CANoe」、MediaTek「CAN FD/DoIP/UDS/J1939」、富晟 OTA「UDS/DoIP」、智联「VehicleProperty/CAN」的共同要求，结合 ISO 11898、ISO 14229、ISO 13400 与 AOSP Vehicle HAL 整理',
  why: '座舱 Framework 工程师不必自己写诊断协议栈，但必须能看懂信号矩阵、能和车控/诊断同事对上话、能在问题发生时判断是总线、网关还是 Android 属性层。这个阶段补的就是这条「从车到屏」的链路。',
};

const lessons = [
  {
    id: 's27-01',
    title: 'CAN 与 CAN FD：一帧报文里到底装了什么',
    level: '进阶',
    minutes: 26,
    hook: '车上的车速、挡位、车门、灯光，很多都是从一条双绞线上来的。看不懂 CAN 帧，就只能等供应商给结论，无法判断问题出在信号还是应用。',
    scene: '仪表显示车速偶尔跳变。你要判断是总线丢帧、信号解析错，还是 VHAL 属性映射错。第一步是抓一帧原始报文。',
    analogy: '像公交车：ID 是线路号，DLC 是这站上几个人，data 是乘客，仲裁决定谁先上车。每个 ECU 都在听，但只有订阅这条线路的人处理。',
    goal: '能说清标准帧与扩展帧、DLC 与有效字节、仲裁优先级；能区分 CAN 与 CAN FD 的速率与载荷差异；能用 candump 抓一帧并读出 ID 与数据。',
    terms: [
      { k: 'CAN ID', v: '报文标识，也决定仲裁优先级，数值越小优先级越高。' },
      { k: 'DLC', v: '数据长度码，经典 CAN 0–8 字节，CAN FD 可到 64 字节。' },
      { k: 'CAN FD', v: '支持更高比特率与更大载荷的 CAN 扩展，仲裁段与数据段速率可不同。' },
    ],
    points: [
      'CAN 是广播式总线，所有节点都收到帧，靠 ID 过滤决定是否处理；ID 越小仲裁优先级越高。',
      'CAN FD 两段速率：仲裁段 500kbps，数据段可到 2/5/8Mbps，抓包时要同时配两个速率。',
      '经典 CAN 一帧最多 8 字节，超过 8 字节的信号必须跨帧拼接，这是很多「信号错位」的根因。',
    ],
    steps: [
      ['物理层确认', '确认总线终端电阻 120Ω、CAN_H/CAN_L 差分电平正常，物理层不通后面都白搭。', 0, 1],
      ['抓原始帧', '用 candump 或 CANoe 抓一段，记录 ID、DLC、data 与时间戳。', 1, 2],
      ['按 DBC 解析', '用 DBC 把字节映射成信号，注意起始位、字节序、factor/offset。', 2, 3],
      ['映射到属性', '网关把信号转成 VehicleProperty，Android 侧再订阅；确认映射表版本一致。', 3, 4],
      ['定位跳变', '对比原始帧与属性值，判断是丢帧、解析错还是应用侧过滤。', 4, 0],
    ],
    actors: ['ECU', 'CAN 总线', '网关', 'VHAL', '应用'],
    code: {
      title: '抓一帧 CAN 并解析',
      body: `# 1) Linux 侧抓包（SocketCAN）
candump can0
candump -l can0        # 存 log，便于回放

# 2) 指定 ID 过滤
candump can0,0C9:0FFFFF

# 3) CAN FD 需要同时给仲裁/数据速率
ip link set can0 up type can bitrate 500000 dbitrate 2000000 fd on

# 4) 用 python 按 DBC 解析
python3 - <<'PY'
import cantools
db = cantools.database.load_file('vehicle.dbc')
msg = db.get_message_by_name('VCU_Status')
print(msg.decode(bytes([0x00,0x64,0x00,0x00,0x00,0x00,0x00,0x00])))
PY`,
      note: '面试里能说出「ID 越小优先级越高、CAN FD 两段速率、超过 8 字节要跨帧」，基本就过关了。',
    },
    car: '座舱能直接看到的信号大多经过网关：动力 CAN 上的车速先到网关，再由网关转到舒适 CAN 或以太网，最后进 VHAL。链路上任何一跳的映射表版本不一致，都会表现为「屏幕上的车速不对」。',
    pitfalls: [
      '只看 data 不看 DLC，把无效字节当成信号。',
      'CAN FD 抓包只配一个速率，结果全是错误帧。',
      '忽略网关映射表版本，直接怀疑应用。',
    ],
    quiz: [
      { q: 'CAN 仲裁中哪个 ID 优先？', o: ['数值越小越优先', '数值越大越优先', '随机'], a: 0, w: 'CAN 用显性位仲裁，ID 越小优先级越高。' },
      { q: '经典 CAN 单帧最多多少字节？', o: ['8', '16', '64'], a: 0, w: '经典 CAN 上限 8 字节，CAN FD 才扩展到 64。' },
    ],
    deep: [
      { h: '一帧的物理与逻辑结构', p: '物理层是差分双绞线，显性位与隐性位靠电压差区分；逻辑层一帧包含帧起始、仲裁段、控制段、数据段、CRC、应答与帧结束。仲裁段携带 ID 与 RTR，控制段携带 DLC，数据段才是信号。CAN FD 在控制段增加 FDF/BRS/ESI，数据段可到 64 字节，CRC 也更强。抓包工具展示的是解析后的字段，但排查物理问题时仍要回到电平与终端电阻。' },
      { h: '信号跨帧与字节序', p: '经典 CAN 只有 8 字节，很多信号（如里程、时间戳）要跨两帧甚至多帧传输，协议里用帧计数与滚动计数拼接。拼接逻辑错一位，信号就会周期性跳变。字节序分 Intel（小端）与 Motorola（大端），DBC 里的 start bit 定义与字节序强相关，手工解析最容易在这里出错。正确做法是直接用 DBC 生成解析代码，不要手写位运算。' },
      { h: 'CAN FD 的兼容性坑', p: 'CAN FD 帧在经典 CAN 控制器上会被识别为错误帧，所以同一条总线不能混跑两种格式，除非所有节点都支持。CAN FD 的 BRS 位允许数据段提速，但采样点与收发器延迟必须匹配，否则高速段误码率上升。车机上排查「偶发丢帧」时，要先确认总线上是否有不支持 FD 的节点，再看采样点配置。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal', 'packages/services/Car/car-lib/src/android/car/hardware/CarPropertyManager.java'], keys: ['VehicleHal', 'CarPropertyManager', 'VehiclePropValue'], hint: '总线协议在 ISO 11898，AOSP 只负责把解析后的属性送进 VHAL。' },
    practice: {
      cmds: ['candump can0 2>&1 | head -20', 'ip -details link show can0', 'candump can0,0C9:0FFFFF 2>&1 | head -5'],
      expect: ['can0', 'bitrate'],
      goal: '能抓一段 CAN 报文，读出 ID、DLC 与 data，并说明每个字节属于哪个信号。',
    },
    recap: ['CAN 是广播总线，ID 决定优先级与订阅关系。', 'CAN FD 两段速率，抓包要同时配置。', '经典 CAN 超过 8 字节必须跨帧拼接，字节序错会跳变。'],
    task: '抓一段真实 CAN 报文，按 DBC 解析出车速与挡位两个信号，并画出从 ECU 到屏幕的五跳链路。',
  },
  {
    id: 's27-02',
    title: 'DBC 与信号矩阵：一个车速信号是怎么定义的',
    level: '进阶',
    minutes: 27,
    hook: 'DBC 不是「配置文件」，它是车控与座舱之间的合同：同一个字节的第几位、怎么缩放、无效值是什么，全写在这里。合同版本不一致，屏幕上就会出现 655.35 这种鬼数字。',
    scene: '车速显示偶尔变成 655.35 km/h。你要判断是信号无效值没过滤，还是 DBC 的 factor/offset 用错。',
    analogy: '像 Excel 表格的列定义：哪一列是车速、单位是什么、空值填什么。DBC 就是整车的列定义，所有节点按同一张表读写。',
    goal: '能读懂 DBC 中 BO_、SG_、factor、offset、min/max、无效值；能区分 Intel 与 Motorola 字节序；能用 cantools 解码并处理无效值。',
    terms: [
      { k: 'BO_', v: 'DBC 中的报文定义，包含 ID、名称与长度。' },
      { k: 'SG_', v: '报文中的信号定义，包含起始位、长度、字节序、缩放。' },
      { k: '无效值', v: '协议约定的异常取值（如 0xFF），表示信号当前不可用。' },
    ],
    points: [
      '物理值 = 原始值 × factor + offset；factor/offset 用错，显示值会整体偏移或放大。',
      '无效值必须显式过滤：车速常见 0xFFFF 表示无效，不过滤就会显示成 655.35。',
      'DBC 有版本，座舱与车控必须使用同一版；升级时要同步回归所有依赖信号。',
    ],
    steps: [
      ['找到报文', '按信号名反查 BO_，确认报文 ID 与周期。', 0, 1],
      ['读信号定义', '看 SG_ 的起始位、长度、字节序、factor、offset、单位与范围。', 1, 2],
      ['解码原始值', '用 cantools 或 DBC 生成的代码解码，避免手写位运算。', 2, 3],
      ['过滤无效值', '按 DBC 的无效值约定过滤，再送 UI。', 3, 4],
      ['核对版本', '确认座舱与车控使用的 DBC 版本一致，升级后回归。', 4, 0],
    ],
    actors: ['车控 ECU', 'DBC 文件', '网关', 'VHAL', '应用'],
    code: {
      title: 'DBC 解码与无效值处理',
      body: `# DBC 片段
BO_ 201 VCU_Status: 8 VCU
 SG_ VehSpeed : 7|16@0+ (0.01,0) [0|655.34] "km/h" ECU

# 物理值 = raw * 0.01 + 0

python3 - <<'PY'
import cantools
db = cantools.database.load_file('vehicle.dbc')
msg = db.get_message_by_name('VCU_Status')
raw = bytes([0x00,0xFF,0xFF,0x00,0x00,0x00,0x00,0x00])
decoded = msg.decode(raw, decode_choices=False)
print(decoded['VehSpeed'])   # 655.35，说明无效值没过滤
PY

# 正确做法：先判无效值再缩放
# if raw == 0xFFFF: speed = None`,
      note: '面试里被问「车速为什么显示 655.35」，答「无效值 0xFFFF 没过滤」比背 DBC 语法更有用。',
    },
    car: '座舱拿到的信号往往已经被网关重新打包，DBC 可能是「座舱侧 DBC」而不是原车 DBC。两份表的 factor/offset 可能不同，排查时必须确认自己看的是哪一份。',
    pitfalls: [
      '手写位运算，字节序一错全盘错。',
      '不过滤无效值，UI 出现异常大数。',
      '用旧版 DBC 解新信号，偏移全错。',
    ],
    quiz: [
      { q: '物理值怎么算？', o: ['raw × factor + offset', 'raw + factor', 'raw / offset'], a: 0, w: 'DBC 的缩放公式是 raw × factor + offset。' },
      { q: '显示 655.35 km/h 通常说明什么？', o: ['无效值未过滤', '屏幕坏了', 'CAN 断了'], a: 0, w: '0xFFFF × 0.01 = 655.35，是典型无效值。' },
    ],
    deep: [
      { h: 'DBC 的关键字段', p: 'BO_ 定义报文：ID、名称、长度、发送节点。SG_ 定义信号：名称、起始位、长度、字节序、有无符号、factor、offset、最小值、最大值、单位、接收节点。起始位不是「第几个字节」，而是按位编号；Motorola 格式的起始位是最高位，Intel 是最低位。这些细节决定了解析是否偏移一位。工程上不要手写，直接用 cantools 或 DBC 生成的 C/Java 代码。' },
      { h: '无效值与默认值', p: '车控协议通常为每个信号保留无效值，比如车速 0xFFFF、挡位 0xF，表示传感器故障或信号不可用。座舱如果不判断，就会把无效值当成真实值显示。正确做法是在网关或 VHAL 层统一过滤，把无效值转成「未知」状态，UI 显示占位而不是数字。另一个坑是默认值：信号还没收到时，很多实现默认 0，会导致上车瞬间显示车速 0 或挡位 P，看起来像故障。' },
      { h: '版本管理', p: 'DBC 是跨团队合同，必须版本化：文件名带版本号，仓库里只保留当前与上一版，升级时附变更说明。座舱升级 DBC 后，所有依赖该信号的 UI、告警、诊断都要回归。常见事故是车控改了 factor，座舱没同步，车速整体差一倍。排查时先比对两端 DBC 的 checksum，再看信号定义，能省很多时间。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/types.hal', 'packages/services/Car/car-lib/src/android/car/hardware/CarPropertyManager.java'], keys: ['VehicleHal', 'VehiclePropValue', 'CarPropertyManager'], hint: 'DBC 属于车控交付物，AOSP 侧只接收已解析的属性值。' },
    practice: {
      cmds: ['python3 -c "import cantools;print(cantools.__version__)"', 'python3 -c "import cantools;db=cantools.database.load_file(\'vehicle.dbc\');print(db.messages[0].name)" 2>&1'],
      expect: ['cantools', 'VCU'],
      goal: '能用 DBC 解码一条报文，并把无效值正确转成 None。',
    },
    recap: ['物理值 = raw × factor + offset，字节序决定起始位。', '无效值必须过滤，否则 UI 出现异常大数。', 'DBC 必须版本化，两端不一致会整体偏移。'],
    task: '找一份 DBC，选三个信号：写出定义、解码一条原始报文、说明无效值怎么处理。',
  },
  {
    id: 's27-03',
    title: 'LIN 与车载以太网：为什么座舱同时挂三种总线',
    level: '进阶',
    minutes: 26,
    hook: '车门模块用 LIN，摄像头用以太网，动力用 CAN。不是历史遗留，而是每种总线在成本、带宽、实时性上各有取舍。座舱工程师要能判断「这个新功能该挂哪条总线」。',
    scene: '产品要加一个后排空调面板，问你能不能复用现有线束。你要回答：挂 LIN、CAN 还是以太网，各自要改什么。',
    analogy: '像城市交通：LIN 是小区内部道路（便宜、慢、短），CAN 是主干道（可靠、中等），以太网是高速（带宽大、成本高）。选错了不是走不通，而是又贵又堵。',
    goal: '能说出 LIN、CAN、以太网各自的速度、拓扑与典型用途；能解释网关如何做协议转换；能判断一个新节点该挂哪条总线。',
    terms: [
      { k: 'LIN', v: '单线、主从、最高 20kbps，常用于车门、座椅、空调面板。' },
      { k: '车载以太网', v: '100BASE-T1/1000BASE-T1，单对双绞，用于摄像头、雷达、域控互联。' },
      { k: '网关', v: '在不同总线间转发与转换信号的节点，也是座舱能看到的信号的来源。' },
    ],
    points: [
      'LIN 便宜但慢，适合低频控制；CAN 可靠且实时，适合动力与车身；以太网带宽大，适合影像与域控。',
      '座舱看到的信号几乎都经过网关，网关的转发周期与映射表决定了信号的实时性与准确性。',
      '新节点选总线看三件事：带宽、实时性、线束成本；三者冲突时优先满足实时性。',
    ],
    steps: [
      ['估算带宽', '算新功能每秒要传多少字节，LIN 只有 20kbps，视频必须走以太网。', 0, 1],
      ['判断实时性', '控制类信号要求毫秒级，LIN 的调度周期可能不够。', 1, 2],
      ['看线束与成本', '新增双绞线还是复用现有线，成本和重量差别很大。', 2, 3],
      ['确认网关能力', '网关是否支持该协议转换、端口是否够、转发延迟是否达标。', 3, 4],
      ['定方案', '按带宽/实时性/成本排序，选最小改动的总线，并写清网关映射。', 4, 0],
    ],
    actors: ['传感器/执行器', 'LIN 主节点', 'CAN 网关', '以太网交换机', '座舱'],
    code: {
      title: '三种总线的典型参数',
      body: `# LIN
# 单线、主从、最高 20 kbps，一主多从，报文调度由主节点安排
# 典型：车门模块、座椅、空调面板、雨量传感器

# CAN / CAN FD
# 差分双绞、广播、仲裁，500 kbps / 2 Mbps（FD 数据段更高）
# 典型：动力、车身、网关

# 车载以太网
# 100BASE-T1 / 1000BASE-T1，单对双绞，全双工
# 典型：摄像头、雷达、域控、DoIP 诊断

# 网关要做的事：协议转换、信号映射、报文路由、诊断路由`,
      note: '回答「为什么不用一种总线」，按带宽、实时性、线束成本三点答，比说「历史原因」专业。',
    },
    car: '座舱域控通常同时挂 CAN、LIN 与以太网：CAN 拿车身信号，LIN 控后排面板，以太网接摄像头与 OTA。域控内部的网关服务要把三张网的数据统一成 VehicleProperty，应用才不用关心来源。',
    pitfalls: [
      '把视频挂 CAN，带宽根本不够。',
      '忽略网关转发延迟，以为信号是实时的。',
      '新增节点不复用现有线束，成本和重量失控。',
    ],
    quiz: [
      { q: 'LIN 的最高速率大致是多少？', o: ['20 kbps', '500 kbps', '1 Gbps'], a: 0, w: 'LIN 单线上限约 20kbps。' },
      { q: '摄像头视频最适合挂哪种总线？', o: ['车载以太网', 'LIN', '经典 CAN'], a: 0, w: '只有以太网的带宽能承载视频。' },
    ],
    deep: [
      { h: '三种总线的取舍', p: 'LIN 用单线、主从调度，成本最低，但速率只有 20kbps，适合车门、座椅、空调面板这类低频控制。CAN 用差分双绞与仲裁，可靠性高、实时性可控，适合动力与车身。车载以太网用单对双绞，100M/1G 全双工，适合摄像头、雷达、域控互联与 DoIP。选型时先算带宽，再看实时性，最后看线束成本；三者冲突时，实时性优先，因为控制信号晚了会出安全问题。' },
      { h: '网关为什么是关键', p: '座舱并不直接挂在动力 CAN 上，它看到的车速、挡位、车门状态都经过网关转发。网关做三件事：协议转换（CAN→以太网）、信号映射（不同 DBC 之间重打包）、诊断路由（DoIP 到 CAN）。转发周期、映射表版本、路由规则任何一项不一致，座舱就会看到旧值、错值或丢值。排查跨域问题时，先确认网关日志，再看座舱。' },
      { h: '新功能挂哪条总线', p: '先估带宽：一个 1080p 摄像头原始流约 1.5Gbps，必须走以太网；一个车门开关每秒几十字节，LIN 足够。再判实时性：刹车、挡位要求毫秒级，LIN 的调度周期可能到几十毫秒，不适合。最后看线束：新增一条双绞线 vs 复用现有 LIN，成本和重量差很多。把这三步写进方案，评审时就不会被问住。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal', 'packages/services/Car/service/src/com/android/car/hal/VehicleHal.java'], keys: ['VehicleHal', 'CarPropertyService', 'VehiclePropValue'], hint: 'AOSP 不实现总线协议，只消费网关转换后的属性。' },
    practice: {
      cmds: ['ip -br link show', 'ethtool eth0 2>&1 | head -15', 'ip -details link show can0 2>&1 | head -10'],
      expect: ['eth0', 'Speed'],
      goal: '能列出一台座舱设备上的网络接口，并说出每个接口可能挂什么。',
    },
    recap: ['LIN 便宜慢、CAN 可靠中等、以太网带宽大。', '座舱信号几乎都经过网关，网关决定实时性与正确性。', '新节点按带宽、实时性、线束成本三步选型。'],
    task: '给「后排空调面板 + 后排摄像头」两个新节点各选一条总线，写出带宽、实时性、线束三项理由。',
  },
  {
    id: 's27-04',
    title: 'SOME-IP：从「发信号」到「调服务」',
    level: '进阶',
    minutes: 27,
    hook: 'CAN 时代，座舱想知道车速就订阅一帧报文；SOME-IP 时代，座舱调用一个服务方法，拿回一个结构体。通信模型从「广播信号」变成「面向服务」，排查方法也完全不同。',
    scene: '项目从 CAN 网关切到 SOME-IP，屏幕上偶尔拿不到车速。你要判断是服务没发现、方法调用超时，还是事件订阅没生效。',
    analogy: '像从「村口大喇叭广播」换成「打电话点餐」：广播谁都能听，点餐要号码、要接通、要等回执。SOME-IP 多了服务发现、调用、超时与事件订阅四件事。',
    goal: '能说清 SOME-IP 的 method/event/field 三种通信模式；能解释服务发现与调用流程；能对比 CAN 信号与 SOME-IP 服务的排查差异。',
    terms: [
      { k: 'Method', v: '请求-响应式调用，像函数调用，有返回值与超时。' },
      { k: 'Event', v: '服务端主动推送，像事件通知，客户端订阅后接收。' },
      { k: 'Field', v: '可读可写可订阅的属性，兼有 getter/setter/notifier。' },
    ],
    points: [
      'SOME-IP 三种模式：method 调用、event 推送、field 属性；选错模式会导致「拿不到」或「收太多」。',
      '调用链多一步服务发现：先找到服务实例，再建立连接，再发请求；任一步失败都表现为超时。',
      '排查不能只看应用日志，要看 vsomeip 路由、服务发现与网络端口。',
    ],
    steps: [
      ['服务发现', '客户端通过 SOME-IP 发现机制找到服务实例与端口。', 0, 1],
      ['建立连接', '按 offer/require 建立通信，检查协议版本与网络可达。', 1, 2],
      ['发起调用/订阅', 'method 发请求等响应，event/field 先订阅再收推送。', 2, 3],
      ['处理超时', 'method 有超时与重试，event 有订阅有效期，失败要降级。', 3, 4],
      ['对照排查', '按「发现→连接→调用→回调」四段查，不要只盯应用层。', 4, 0],
    ],
    actors: ['座舱应用', 'SOME-IP 客户端', '服务端', '网络', '降级策略'],
    code: {
      title: 'SOME-IP 的三种通信模式',
      body: `# 1) Method：请求-响应
#    client -> server: 调用 GetVehicleSpeed()
#    server -> client: 返回结构体或错误码
#    必须处理超时与重试

# 2) Event：服务端推送
#    client 订阅，server 在状态变化时通知
#    注意订阅有效期与丢失通知

# 3) Field：属性
#    getter / setter / notifier 三件套
#    适合「既可读又可订阅」的状态

# 排查顺序：
#   服务是否被发现 -> 连接是否建立 -> 调用是否到达 -> 回调是否注册`,
      note: '面试里问「SOME-IP 和 CAN 的区别」，答「广播信号 vs 面向服务，多了发现、调用、超时」，一句话就清楚。',
    },
    car: '座舱与车控跨域通信越来越多走 SOME-IP：车速、挡位、驾驶模式用 field 订阅，空调设置用 method 调用，故障告警用 event 推送。域控内部的 vsomeip 路由配置错一个端口，应用就会一直超时。',
    pitfalls: [
      '把 event 当 method 用，拿不到即时返回值。',
      '不处理调用超时，界面一直转圈。',
      '只查应用日志，不看 vsomeip 路由与端口。',
    ],
    quiz: [
      { q: '需要即时返回值的场景应该用哪种模式？', o: ['Method', 'Event', 'Field 的 notifier'], a: 0, w: 'Method 是请求-响应，能拿到返回值。' },
      { q: 'SOME-IP 比 CAN 多出的关键环节是什么？', o: ['服务发现与调用', '电压转换', '终端电阻'], a: 0, w: '面向服务多了发现、连接、调用与超时。' },
    ],
    deep: [
      { h: '三种模式怎么选', p: 'Method 适合「问一次、要一个结果」：查询当前电量、执行一次校准。Event 适合「状态变了告诉我」：故障告警、驾驶模式切换。Field 适合「既能读又能订阅」：车速、挡位、车门状态。选错模式的典型后果：用 method 轮询车速，延迟高且浪费；用 event 传一次性查询结果，丢了就没了；用 field 的 setter 做长任务，超时难处理。' },
      { h: '调用链的四段', p: '第一段服务发现：客户端找到服务实例、端口与协议版本；第二段连接建立：按 offer/require 匹配，网络与端口必须可达；第三段调用：method 发请求、等响应，event/field 先订阅；第四段回调：响应或推送到达客户端。任何一段失败都表现为「应用拿不到数据」，但根因完全不同。排查时按四段逐段确认，比在应用层加日志有效。' },
      { h: '与 CAN 排查的差异', p: 'CAN 排查看总线：有没有帧、ID 对不对、DBC 解析对不对。SOME-IP 排查看网络与服务：服务有没有注册、端口有没有通、路由配置对不对、订阅有没有生效。CAN 的「丢帧」在 SOME-IP 里对应「通知丢失或超时」，但原因可能是网络拥塞、服务重启、订阅过期。把 CAN 经验直接套过来，会一直在总线上找问题，而真正的原因在服务发现。' },
    ],
    source: { files: ['packages/services/Car/service/src/com/android/car/hal/VehicleHal.java', 'hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal'], keys: ['VehicleHal', 'CarPropertyService', 'vsomeip'], hint: 'SOME-IP 协议栈通常在 vendor 侧，AOSP 只接转换后的属性。' },
    practice: {
      cmds: ['ss -lntup 2>/dev/null | head -20', 'ps -A | grep -i someip', 'ip route 2>/dev/null | head'],
      expect: ['LISTEN', 'someip'],
      goal: '能在一台设备上确认 SOME-IP 服务是否在监听、端口是否可达。',
    },
    recap: ['SOME-IP 是面向服务，不是广播信号。', 'method/event/field 三种模式选错，行为完全不同。', '排查按发现、连接、调用、回调四段走。'],
    task: '把「车速、空调设置、故障告警」三个需求分别映射到 method/event/field，并写出失败降级策略。',
  },
  {
    id: 's27-05',
    title: 'UDS：0x22 读、0x2E 写、0x27 解锁到底怎么走',
    level: '进阶',
    minutes: 28,
    hook: '诊断仪能读故障、刷写 ECU，靠的就是 UDS。座舱工程师不一定写诊断栈，但必须看得懂 0x7F 否定响应，能判断是会话没进、安全没解锁，还是 DID 不存在。',
    scene: '产线反馈「读不到电池 SOC」。诊断仪发 0x22，回 0x7F 0x22 0x31。你要在五分钟内说出这个否定码是什么意思、下一步该做什么。',
    analogy: '像进机房：先刷卡进楼（会话），再开保险柜（安全访问），才能读表（0x22）或改参数（0x2E）。跳过任何一步都会被拒绝。',
    goal: '能列出 UDS 常用服务与典型 NRC；能说清会话、安全访问、读写 DID 的顺序；能根据 0x7F 的第三个字节判断下一步。',
    terms: [
      { k: 'DID', v: '数据标识符，0x22 按 DID 读，0x2E 按 DID 写。' },
      { k: 'NRC', v: '否定响应码，0x7F 后的第三个字节，说明请求为什么被拒。' },
      { k: 'Tester Present', v: '0x3E，保持会话不超时，诊断仪周期性发送。' },
    ],
    points: [
      'UDS 服务按「会话→安全→读写→例程」的顺序走，顺序错就回 NRC。',
      '0x7F 的第三个字节是根因：0x31 范围无效、0x33 安全拒绝、0x22 条件不满足。',
      '0x22/0x2E 都按 DID 寻址，DID 不存在回 0x31，权限不足回 0x33。',
    ],
    steps: [
      ['进入扩展会话', '发 0x10 0x03，切到扩展会话；默认会话下很多服务不可用。', 0, 1],
      ['安全访问', '发 0x27 0x01 请求种子，再发 0x27 0x02 + key 解锁。', 1, 2],
      ['读 DID', '发 0x22 + DID，成功回 0x62 + DID + 数据。', 2, 3],
      ['写 DID', '发 0x2E + DID + 数据，成功回 0x6E + DID。', 3, 4],
      ['看否定响应', '失败回 0x7F + 服务 + NRC，按 NRC 决定下一步。', 4, 0],
    ],
    actors: ['诊断仪', '网关', 'ECU', 'UDS 栈', '产线'],
    code: {
      title: 'UDS 常用服务与 NRC',
      body: `# 会话与保持
10 03        # 扩展会话
3E 00        # Tester Present，防会话超时

# 安全访问
27 01        # 请求种子
27 02 <key>  # 发送 key

# 读 / 写 DID
22 F1 86     # 读 VIN 或零件号
2E F1 90 <data>  # 写配置

# 例程
31 01 FF 00  # 启动例程

# 否定响应
7F 22 31     # 读 DID：requestOutOfRange
7F 27 33     # 安全访问：securityAccessDenied
7F 10 22     # 会话：conditionsNotCorrect`,
      note: '面试里被问 UDS，先背「10/27/22/2E/31/3E」六个服务，再讲 0x7F 的 NRC，顺序清楚就够用。',
    },
    car: '座舱很少直接做 UDS 服务端，但 OTA、产线配置、售后诊断都会经过座舱网关。座舱要保证诊断路由不断链：DoIP 进来能转到 CAN，会话超时前有 Tester Present，刷写时不被电源策略打断。',
    pitfalls: [
      '默认会话下直接读 DID，回 0x7F 0x22 0x22。',
      '不处理种子/key 的时间戳，重放失败。',
      '刷写时不抑制休眠，ECU 中途掉电变砖。',
    ],
    quiz: [
      { q: '0x22 服务的作用是什么？', o: ['按 DID 读数据', '写数据', '进会话'], a: 0, w: '0x22 是 ReadDataByIdentifier。' },
      { q: '7F 22 31 表示什么？', o: ['DID 不存在/超出范围', '安全拒绝', '会话错误'], a: 0, w: 'NRC 0x31 是 requestOutOfRange。' },
    ],
    deep: [
      { h: '六个必会服务', p: '0x10 会话控制：默认、编程、扩展会话，不同会话开放不同服务。0x27 安全访问：先要种子，再用密钥算应答，防止随便改参数。0x22 按 DID 读：VIN、零件号、电池 SOC、软件版本都从这里读。0x2E 按 DID 写：产线配置、标定参数。0x31 例程控制：启动自检、擦除、校准。0x3E Tester Present：保持会话，防止诊断到一半超时退出。六个服务覆盖了 80% 的诊断场景。' },
      { h: 'NRC 怎么读', p: '否定响应格式是 0x7F、被拒服务、NRC。常见 NRC：0x11 服务不支持，0x12 子功能不支持，0x13 长度错误，0x22 条件不满足，0x31 范围无效，0x33 安全拒绝，0x35 密钥无效，0x78 响应挂起（不是失败，要等后续）。0x78 最容易被误判：ECU 在做长任务，先回 0x78，完成后回正响应，诊断仪必须继续等。看到 0x78 就重试，反而会打断任务。' },
      { h: '刷写与座舱的关系', p: 'OTA 刷 ECU 时，座舱负责把包传到网关，诊断仪或 OTA 主控走 UDS 0x34/0x36/0x37 传输数据。刷写期间必须抑制休眠、保证电源稳定、禁止其他诊断请求抢占。座舱的电源策略如果在这时把 SoC 睡下去，刷写会中断，ECU 可能变砖。正确做法是刷写前进入编程会话，持有 wake lock，刷完再释放，并校验刷写结果。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal', 'packages/services/Car/service/src/com/android/car/hal/VehicleHal.java'], keys: ['DiagnosticHalService', 'CarDiagnosticManager', 'VehicleHal'], hint: 'UDS 协议在 ISO 14229，AOSP 只暴露诊断 API 与 HAL 接口。' },
    practice: {
      cmds: ['python3 -c "print(bytes.fromhex(\'22F186\').hex())"', 'python3 -c "print(\'7F 22 31 -> requestOutOfRange\')"', 'which isotp 2>/dev/null || echo no-isotp'],
      expect: ['22f186', 'requestOutOfRange'],
      goal: '能手算出 0x22 读 DID 的请求字节，并解释常见 NRC 的下一步动作。',
    },
    recap: ['UDS 按会话、安全、读写、例程的顺序走。', '0x7F 的第三个字节是根因，0x78 是挂起不是失败。', '刷写期间必须抑制休眠，保证电源稳定。'],
    task: '写出「读电池 SOC」的完整 UDS 请求序列，包含会话、安全访问、读 DID，并列出三种可能的 NRC 与处理。',
  },
  {
    id: 's27-06',
    title: 'DoIP：把诊断搬到以太网上',
    level: '进阶',
    minutes: 26,
    hook: 'CAN 诊断带宽低，刷一个大包要几十分钟。DoIP 把 UDS 装进以太网，速度快几十倍，但多了车辆发现、路由激活、TCP 连接三件事，任何一步没做对都连不上。',
    scene: '诊断仪插上网线，能 ping 通车机，但发 UDS 没响应。你要判断是车辆公告没收到、路由激活失败，还是诊断消息发到了错误的逻辑地址。',
    analogy: '像寄快递：先查地址（车辆发现），再开门（路由激活），最后才送货（诊断消息）。跳过开门，货到门口也进不去。',
    goal: '能说清 DoIP 的三个阶段（车辆发现、路由激活、诊断通信）；能说出 TCP 13400 与 UDP 13400 的分工；能解释逻辑地址与实体地址的作用。',
    terms: [
      { k: '车辆发现', v: '诊断仪通过 UDP 广播/组播找到车辆，获取 VIN 与逻辑地址。' },
      { k: '路由激活', v: 'TCP 连接建立后，诊断仪请求激活，车辆才转发诊断消息。' },
      { k: '逻辑地址', v: 'DoIP 中标识诊断实体（网关、ECU）的地址。' },
    ],
    points: [
      'DoIP 用 UDP 13400 做车辆公告与发现，TCP 13400 做诊断通信，两个端口分工不同。',
      '路由激活是必须步骤：不激活，TCP 连上了也不会转发 UDS。',
      '逻辑地址决定消息路由到哪个 ECU，地址配错会「有连接、无响应」。',
    ],
    steps: [
      ['车辆发现', '诊断仪发车辆识别请求，车辆回公告，拿到 VIN 与逻辑地址。', 0, 1],
      ['建立 TCP', '连到车辆的 13400 端口，保持连接。', 1, 2],
      ['路由激活', '发路由激活请求，带诊断仪逻辑地址与激活类型。', 2, 3],
      ['发诊断消息', '把 UDS 请求封装进 DoIP 诊断消息，发到目标逻辑地址。', 3, 4],
      ['收响应/超时', '按逻辑地址匹配响应，超时就查路由与目标 ECU。', 4, 0],
    ],
    actors: ['诊断仪', 'DoIP 网关', '目标 ECU', '以太网', 'UDS'],
    code: {
      title: 'DoIP 的三个阶段与端口',
      body: `# 端口
UDP 13400  # 车辆公告 / 车辆识别
TCP 13400  # 诊断通信

# 1) 车辆发现：诊断仪广播，车辆回公告（VIN、逻辑地址）
# 2) 路由激活：TCP 建立后发激活请求，带 tester 逻辑地址
# 3) 诊断消息：0x8001 承载 UDS 数据

# 抓包过滤
tcpdump -i eth0 -n port 13400

# 常见失败
# - 只 ping 通，没做路由激活
# - 逻辑地址写错，消息路由到别的 ECU
# - 防火墙/网段隔离，TCP 连不上`,
      note: '被问 DoIP 和 UDS 的关系，答「DoIP 是运输层，UDS 是应用层」，一句话就分层了。',
    },
    car: '座舱域控常作为 DoIP 网关：诊断仪连座舱，座舱再把 UDS 转到 CAN 或内部以太网上的 ECU。OTA 刷写也常走 DoIP，因为带宽比 CAN 高得多。座舱要保证诊断路由与整车电源策略不冲突。',
    pitfalls: [
      'ping 通就以为 DoIP 通了，忽略路由激活。',
      '逻辑地址与目标 ECU 不匹配，消息石沉大海。',
      '刷写时网络断开，没有重连与续传。',
    ],
    quiz: [
      { q: 'DoIP 的诊断通信走哪个端口？', o: ['TCP 13400', 'UDP 53', 'TCP 80'], a: 0, w: '车辆发现用 UDP 13400，诊断通信用 TCP 13400。' },
      { q: '路由激活的作用是什么？', o: ['让车辆开始转发诊断消息', '分配 IP', '升级固件'], a: 0, w: '不激活路由，车辆不会转发诊断消息。' },
    ],
    deep: [
      { h: '三个阶段', p: '第一阶段车辆发现：诊断仪通过 UDP 广播或组播发车辆识别请求，车辆回公告，包含 VIN、逻辑地址、进一步动作要求。第二阶段路由激活：诊断仪与车辆建立 TCP 连接，发路由激活请求，带自己的逻辑地址与激活类型；车辆验证后开始转发。第三阶段诊断通信：UDS 请求被封装进 DoIP 诊断消息（0x8001），按逻辑地址路由到目标 ECU。三步缺一不可。' },
      { h: '逻辑地址与实体地址', p: 'DoIP 用逻辑地址标识诊断实体：网关一个地址，每个 ECU 一个地址。诊断消息的目标地址决定路由到谁，源地址用于回包。地址表通常在诊断规范里定义，配错就会出现「连接正常、目标无响应」。实体地址对应物理链路，逻辑地址对应诊断实体，两者不是一回事。排查时先确认地址表版本，再看路由日志。' },
      { h: '与 CAN 诊断的差异', p: 'CAN 诊断带宽低，刷写大包要几十分钟，且总线负载高；DoIP 走以太网，速度快、可并行，但依赖网络配置与路由激活。CAN 诊断通常点对点或经网关转发，DoIP 多了发现与激活两步。座舱做 DoIP 网关时，要同时处理 TCP 连接管理、路由表、超时重传，比 CAN 转发复杂得多。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal', 'packages/services/Car/service/src/com/android/car/hal/VehicleHal.java'], keys: ['DiagnosticHalService', 'VehicleHal', 'CarDiagnosticManager'], hint: 'DoIP 在 ISO 13400，AOSP 侧通常由 vendor 网关实现。' },
    practice: {
      cmds: ['ss -lntu 2>/dev/null | grep 13400', 'tcpdump -i any -n port 13400 -c 5 2>&1 | head', 'ip addr show 2>/dev/null | head -20'],
      expect: ['13400', 'tcpdump'],
      goal: '能确认设备是否监听 13400，并抓 5 个 DoIP 包看清阶段。',
    },
    recap: ['DoIP 三阶段：发现、路由激活、诊断通信。', 'UDP 13400 发现，TCP 13400 诊断。', '逻辑地址错会表现为「有连接、无响应」。'],
    task: '画一张 DoIP 从诊断仪到目标 ECU 的时序图，标出三个阶段的报文与端口。',
  },
  {
    id: 's27-07',
    title: 'CANoe：抓包、回放与仿真，诊断工程师的瑞士军刀',
    level: '进阶',
    minutes: 26,
    hook: 'CANoe 不是「看波形」的软件，它能把整车总线搬进电脑：导入 DBC、模拟节点、回放日志、发诊断请求。会用 CANoe，才能在没有实车时复现问题。',
    scene: '供应商说「我们发的信号没问题」，你手里只有一份 log。你要用 CANoe 回放这份 log，证明座舱在某时刻确实收到了错误值。',
    analogy: '像录像机加演员：回放是重播现场，仿真是我来扮演某个 ECU。两者结合，就能在台架上重现路上的问题。',
    goal: '能导入 DBC 并看懂 Trace 窗口；能做日志回放与节点仿真；能用 Panel 发诊断请求；能区分「抓包」与「仿真」的用途。',
    terms: [
      { k: 'Trace', v: 'CANoe 的报文窗口，按时间显示 ID、数据与解析后的信号。' },
      { k: 'Replay', v: '把记录的 log 按原时间戳重放回总线。' },
      { k: 'Simulation', v: '用 CANoe 模拟某个 ECU，向总线发报文。' },
    ],
    points: [
      'CANoe 的三件事：抓包看现状、回放复现历史、仿真替代缺失节点。',
      '回放必须保持原时间戳与通道配置，否则信号周期错乱。',
      '仿真节点要严格按 DBC 发报文，否则会被网关或诊断当成故障。',
    ],
    steps: [
      ['导入 DBC', '把整车 DBC 导入工程，Trace 才会显示信号名与物理值。', 0, 1],
      ['配置通道', '按实际波特率与 CAN FD 参数配置通道，否则全是错误帧。', 1, 2],
      ['抓包/回放', '在线抓包看现状；回放历史 log 复现问题。', 2, 3],
      ['仿真节点', '模拟缺失 ECU，按 DBC 周期发报文，验证座舱行为。', 3, 4],
      ['发诊断', '用 Diagnostic 窗口发 UDS 请求，验证 ECU 响应。', 4, 0],
    ],
    actors: ['CANoe', 'DBC', '总线', '被测座舱', '诊断 ECU'],
    code: {
      title: 'CANoe 的四个常用动作',
      body: `# 1) 导入 DBC：Configuration -> Databases
# 2) 通道配置：CAN Channel，500kbps / CAN FD 需配 arbitration + data rate
# 3) Trace 窗口：看 ID、DLC、data、解析后的信号
# 4) Replay：加载 .blf/.asc，按原时间戳重放
# 5) Simulation：添加仿真节点，按 DBC 周期发报文
# 6) Diagnostic：加载 CDD/ODX，发 0x22 / 0x2E

# 注意：
# - 回放会覆盖真实总线，台架上必须隔离其他节点
# - 仿真节点的周期与 DBC 不一致，会被当成丢帧`,
      note: '面试里说「CANoe 能抓、能回放、能仿真、能发诊断」，四件事说全，比只会说「抓包工具」强。',
    },
    car: '座舱台架常缺真实 ECU，用 CANoe 仿真车速、挡位、车门信号，才能在没有整车的情况下跑多屏与告警逻辑。回放路上的 log 则能复现「偶发跳变」这类难复现问题。',
    pitfalls: [
      '回放不隔离真实总线，两个源同时发同一 ID 会冲突。',
      '通道速率配错，Trace 全是错误帧。',
      '仿真周期与 DBC 不一致，被测端当成丢帧。',
    ],
    quiz: [
      { q: '回放历史日志的作用是什么？', o: ['复现历史总线场景', '升级固件', '测电压'], a: 0, w: 'Replay 按原时间戳重放，用于复现问题。' },
      { q: 'CANoe 仿真节点必须依据什么发报文？', o: ['DBC 定义', '屏幕分辨率', 'GPS'], a: 0, w: '仿真要严格按 DBC 的 ID、周期与信号定义。' },
    ],
    deep: [
      { h: '抓包、回放、仿真、诊断', p: '抓包是在线看总线现状，适合确认「现在有没有帧」；回放是把历史 log 按原时间戳重发，适合复现「路上偶发」；仿真是让 CANoe 扮演缺失 ECU，适合台架联调；诊断是用 Diagnostic 窗口发 UDS，验证 ECU 响应。四件事用途不同，不能互相替代。工程里最常见的是用仿真补足台架缺失节点，再用回放复现路上问题。' },
      { h: '回放为什么会失败', p: '回放依赖时间戳与通道配置。若 log 是 CAN FD 而通道配成经典 CAN，所有帧都会报错；若回放时真实总线还有其他节点发同一 ID，仲裁会让两帧互相覆盖；若 log 的时间戳被压缩，信号周期会乱，被测端可能判定超时。正确做法是台架隔离、通道参数与 log 一致、按原时间戳回放，并在回放前清空其他发送节点。' },
      { h: '仿真节点的边界', p: '仿真节点要严格按 DBC 的 ID、周期、信号定义发送，否则被测端会把仿真当成故障。还要模拟无效值、超时、丢失等异常，才能验证座舱的降级逻辑。仿真不能替代真实 ECU 的全部行为，尤其是诊断与网络管理，复杂场景仍要实车验证。把仿真当万能，容易在装车后暴露问题。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal'], keys: ['VehicleHal', 'VehiclePropValue'], hint: 'CANoe 是 Vector 工具，不在 AOSP 仓库；这课讲使用方法与边界。' },
    practice: {
      cmds: ['where CANoe 2>/dev/null || echo no-canoe', 'where CANalyzer 2>/dev/null || echo no-canalyzer', 'python3 -c "import cantools;print(\'dbc-ok\')"'],
      expect: ['CANoe', 'dbc-ok'],
      goal: '能说出本机是否有 CANoe/CANalyzer，并用 cantools 验证 DBC 可加载。',
    },
    recap: ['CANoe 能抓包、回放、仿真、发诊断。', '回放要隔离总线并保持时间戳与通道配置。', '仿真要严格按 DBC，才能作为台架替代。'],
    task: '设计一个台架方案：用 CANoe 仿真车速与挡位，回放一段故障 log，验证座舱告警是否触发。',
  },
  {
    id: 's27-08',
    title: 'DTC 与 VHAL：故障码怎么变成屏幕上的提示',
    level: '进阶',
    minutes: 27,
    hook: '用户看到的是「发动机故障，请检查」，背后是一条 DTC：状态字节、冻结帧、严重级别、清除条件。座舱要做的是把 DTC 翻译成可理解的提示，而不是把十六进制直接丢给用户。',
    scene: '售后反馈「同一个故障，有时弹窗有时不弹」。你要判断是 DTC 状态位（待定/确认）没区分，还是 VHAL 属性没订阅到。',
    analogy: '像医院的检验单：DTC 是检验项目编号，状态字节是「待复查/已确认」，冻结帧是发病时的体征。屏幕提示是给患者看的结论。',
    goal: '能读懂 DTC 状态字节的 testFailed/pending/confirmed 位；能说清 DTC 从 ECU 到 CarDiagnosticManager 的路径；能设计「待定不弹、确认才弹」的策略。',
    terms: [
      { k: 'DTC', v: '诊断故障码，标识一类故障。' },
      { k: '状态字节', v: '8 位标志，记录测试失败、待定、确认等状态。' },
      { k: '冻结帧', v: '故障发生瞬间的车速、转速、温度等快照。' },
    ],
    points: [
      'DTC 状态字节的 testFailed 与 confirmed 不是一回事：失败一次是待定，连续多次才确认。',
      '座舱提示应只对 confirmed 弹窗，pending 只上报后台，避免误报。',
      'DTC 路径：ECU → 网关 → 诊断 HAL → CarDiagnosticManager → 应用。',
    ],
    steps: [
      ['ECU 判定', 'ECU 自检失败，置 testFailed，累计到阈值后置 confirmed。', 0, 1],
      ['网关转发', '网关把 DTC 与状态字节转到座舱诊断通道。', 1, 2],
      ['诊断 HAL', 'DiagnosticHalService 接收并缓存 DTC 与冻结帧。', 2, 3],
      ['应用读取', 'CarDiagnosticManager 提供读取接口，应用按状态决定提示。', 3, 4],
      ['提示与清码', 'confirmed 才提示；修复后清码并确认状态复位。', 4, 0],
    ],
    actors: ['ECU', '网关', '诊断 HAL', 'CarDiagnosticManager', '应用'],
    code: {
      title: 'DTC 状态字节与读取路径',
      body: `# 状态字节常见位
bit0 testFailed       当前测试失败
bit1 testFailedThisCycle  本周期失败过
bit2 pending          待定
bit3 confirmed        已确认
bit4 testNotCompleted 未完成
bit5 testFailedSinceClear 清码后失败过

# 应用侧读取（示意）
CarDiagnosticManager mgr = car.getCarManager(Car.DIAGNOSTIC_SERVICE);
mgr.getDiagnosticSnapshotForType(CarDiagnosticManager.FRAME_TYPE_PASSENGER);

# 策略
# pending -> 只上报后台
# confirmed -> 弹窗/仪表提示
# 清码后 -> 确认状态复位，避免重复提示`,
      note: '面试里问「DTC 什么时候弹窗」，答「pending 不弹、confirmed 才弹」，再补状态字节，就显得懂诊断。',
    },
    car: '座舱把 DTC 翻译成用户语言时要分级：安全相关（制动、电池）立即提示，舒适相关（座椅加热）只进后台。提示文案要避免吓人但不隐瞒，同时给售后可查的 DTC 编号。',
    pitfalls: [
      'testFailed 一次就弹窗，误报频繁。',
      '不区分 pending/confirmed，提示逻辑混乱。',
      '清码后不复位状态，同一故障反复弹。',
    ],
    quiz: [
      { q: '哪个状态位表示「已确认」？', o: ['confirmed', 'pending', 'testFailed'], a: 0, w: 'confirmed 表示故障已确认，适合提示。' },
      { q: 'DTC 到应用的正确路径是？', o: ['ECU→网关→诊断 HAL→CarDiagnosticManager', '应用→ECU→屏幕', 'CANoe→应用'], a: 0, w: '诊断链路要经过网关与诊断 HAL。' },
    ],
    deep: [
      { h: '状态字节怎么读', p: '状态字节 8 位各有含义：testFailed 表示当前测试失败，pending 表示待定，confirmed 表示已确认，testNotCompleted 表示本次未完成，testFailedSinceClear 表示清码后失败过。诊断仪和座舱不能只看 testFailed，否则一次偶发就弹窗。正确策略是 pending 只记录，confirmed 才提示；清码后看 testFailedSinceClear 判断是否复发。把状态位讲清楚，比背 DTC 列表有用。' },
      { h: '从 ECU 到屏幕的链路', p: 'ECU 自检后把 DTC 与状态写入诊断服务，网关按诊断路由转发到座舱，DiagnosticHalService 接收并缓存，CarDiagnosticManager 暴露给应用，应用按严重级别决定提示方式。链路上任何一跳失败都会表现为「屏幕没提示」：ECU 没置位、网关没转发、HAL 没订阅、应用没读。排查时按链路逐段确认，不要只查应用。' },
      { h: '提示策略与安全', p: '安全相关故障（制动、电池热失控、转向）必须立即提示，且不能被用户手动关闭；舒适相关故障可以只进后台。提示文案要说明「建议怎么处理」，而不是只显示 DTC 编号。售后需要 DTC 与冻结帧来定位，所以座舱要保留原始码，不能只存翻译后的文案。提示频率也要控制，同一 DTC 未修复时不要每次上电都弹。' },
    ],
    source: { files: ['packages/services/Car/car-lib/src/android/car/drivingstate/CarDrivingStateManager.java', 'packages/services/Car/car-lib/src/android/car/hardware/CarPropertyManager.java'], keys: ['CarDiagnosticManager', 'DiagnosticHalService', 'VehicleHal'], hint: '诊断 API 在 car-lib 的 android.car.diagnostic 包，HAL 侧在 DiagnosticHalService。' },
    practice: {
      cmds: ['adb shell dumpsys car_service | grep -i diagnostic | head -20', 'adb shell dumpsys car_service --diagnostic 2>&1 | head -20', 'adb shell service list | grep -i car'],
      expect: ['diagnostic', 'car_service'],
      goal: '能在设备上确认诊断服务存在，并读出当前 DTC 列表或状态。',
    },
    recap: ['DTC 状态字节要分 pending 与 confirmed。', '提示只对 confirmed，pending 只上报。', '链路是 ECU→网关→HAL→CarDiagnosticManager→应用。'],
    task: '设计一套 DTC 提示策略：按严重级别分三级，写清每级对应哪些状态位、提示方式与是否可关闭。',
  },
  {
    id: 's27-09',
    title: 'XCP 与标定：为什么工程师能在线改参数',
    level: '进阶',
    minutes: 25,
    hook: '同一套代码，不同车型的动力响应不一样，靠的不是改代码，而是标定。XCP 就是在线读写 ECU 内部变量的通道，让工程师在不刷软件的情况下调参数。',
    scene: '整车厂要给一个新车型做驾驶性标定，问座舱能不能配合采集车速、踏板与扭矩。你要知道数据从哪来、XCP 怎么读、A2L 有什么用。',
    analogy: '像调音台：XCP 是推子，A2L 是每个推子对应哪个通道、单位是什么。没有 A2L，推子就是一堆无名旋钮。',
    goal: '能说清 XCP 的测量与标定两类用途；能解释 A2L 文件的作用；能说出 XCP over CAN/以太网的区别与典型工具。',
    terms: [
      { k: 'XCP', v: '通用测量与标定协议，支持 CAN、以太网等多种传输。' },
      { k: 'A2L', v: '描述 ECU 内部变量地址、类型、换算的标定描述文件。' },
      { k: 'DAQ', v: 'XCP 的周期采集模式，按事件把变量批量传回。' },
    ],
    points: [
      'XCP 两件事：测量（读变量）与标定（改变量），都依赖 A2L 描述。',
      'DAQ 列表按事件触发，采样周期与 ECU 任务周期对齐，否则数据会混。',
      'XCP over Ethernet 带宽更高，适合高采样率；CAN 适合低频标定。',
    ],
    steps: [
      ['加载 A2L', '把 A2L 导入工具，变量才有名字、地址与换算。', 0, 1],
      ['建立连接', '按传输层（CAN/以太网）连接 ECU，完成握手。', 1, 2],
      ['配置 DAQ', '选变量、定采样事件与周期，启动周期采集。', 2, 3],
      ['在线标定', '写标定变量，观察响应，注意掉电后是否保存。', 3, 4],
      ['验证与固化', '标定结果写进 ECU 的标定区，重新上电验证。', 4, 0],
    ],
    actors: ['标定工具', 'A2L', 'ECU', '总线', '座舱采集'],
    code: {
      title: 'XCP 的两类用途',
      body: `# 测量（Measurement）
# - 选变量，配 DAQ 列表
# - 按事件（如 10ms 任务）批量回传
# - 适合看车速、踏板、扭矩、温度

# 标定（Calibration）
# - 写标定变量（MAP、增益、阈值）
# - 注意 RAM 与 Flash 的区别：掉电是否保留
# - 改完要验证边界与安全

# 传输层
# XCP on CAN：经典 CAN / CAN FD
# XCP on Ethernet：TCP/UDP，带宽更高

# A2L：变量名、地址、数据类型、换算公式、上下限`,
      note: '座舱工程师不用会标定，但要知道 A2L 与 DAQ，才能和车控同事对上话。',
    },
    car: '座舱很少直接跑 XCP，但可以做「采集配合」：把车速、踏板、挡位通过 VHAL 同步给标定工具，或用座舱的高速记录仪存 log。跨域时间同步是关键，座舱与 ECU 的时钟不一致，数据对不齐。',
    pitfalls: [
      '没有 A2L 就乱读地址，读到的是别的变量。',
      'DAQ 周期与 ECU 任务周期不齐，数据混叠。',
      '把标定写到 RAM 就以为固化，掉电全丢。',
    ],
    quiz: [
      { q: 'A2L 文件的作用是什么？', o: ['描述变量地址与换算', '升级固件', '抓 CAN 帧'], a: 0, w: 'A2L 让工具知道变量在哪、怎么换算。' },
      { q: 'DAQ 是什么？', o: ['周期采集模式', '诊断会话', '刷写协议'], a: 0, w: 'DAQ 按事件周期把变量批量传回。' },
    ],
    deep: [
      { h: '测量与标定的区别', p: '测量是只读：选一批变量，按事件周期回传，用于观察与记录。标定是读写：改变 ECU 内部的 MAP、增益、阈值，改变控制行为。测量通常高频、数据量大；标定低频、要求安全。两者都依赖 A2L 描述，没有 A2L 就不知道变量地址与换算。标定写入还要区分 RAM 与 Flash：写 RAM 掉电即失，写 Flash 才固化，但擦写次数有限。' },
      { h: '时间同步为什么重要', p: 'XCP 的 DAQ 按 ECU 任务事件采样，座舱记录的视频、总线 log、应用日志各有自己的时钟。跨域分析时，如果时钟没对齐，就会出现「屏幕显示车速 80，ECU 记录 60」的假象。做法是用 PTP/gPTP 或总线上的同步报文对齐时间戳，至少要在同一触发点打标记。没有时间同步，再多数据也无法归因。' },
      { h: '座舱能配合什么', p: '座舱不跑 XCP 主站，但可以提供三类配合：一是把 VHAL 属性按时间戳记录，供标定分析；二是用高速记录仪存摄像头与总线数据；三是在 HMI 上提供标定模式入口，让工程师切换驾驶模式。配合的关键是时间戳与触发标记，而不是数据量。把这三件事做好，座舱就能进入整车标定链路。' },
    ],
    source: { files: ['hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal'], keys: ['VehicleHal', 'CarPropertyManager', 'VehiclePropValue'], hint: 'XCP 在 ASAM MCD-1 标准，AOSP 不实现，只提供属性与时间戳。' },
    practice: {
      cmds: ['python3 -c "print(\'XCP on CAN / Ethernet\')"', 'python3 -c "print(\'A2L describes addresses and scaling\')"', 'adb shell dumpsys car_service | grep -i property | head'],
      expect: ['XCP', 'property'],
      goal: '能说清 A2L、DAQ、标定三者的关系，并指出座舱能提供哪些数据。',
    },
    recap: ['XCP 用于测量与标定，依赖 A2L。', 'DAQ 按 ECU 事件采样，周期要对齐。', '座舱配合的关键是时间戳与触发标记。'],
    task: '写一份跨域采集方案：座舱记录哪些属性、ECU 记录哪些变量、用什么方式对齐时间戳。',
  },
  {
    id: 's27-10',
    title: '总线故障排查：丢帧、超时与 Bus-off',
    level: '进阶',
    minutes: 27,
    hook: '总线问题最容易被误判成应用问题：屏幕不刷新，可能是应用没收到属性；属性没更新，可能是网关丢帧；网关没转发，可能是总线 Bus-off。排查要顺着链路往上走。',
    scene: '整车路试偶发「挡位显示延迟 2 秒」。日志里应用层没有异常，你要判断是总线负载高、网关排队，还是 VHAL 回调被主线程阻塞。',
    analogy: '像查快递延误：先看有没有发货（帧），再看中转仓有没有积压（网关），最后看派送员是不是忙（应用主线程）。',
    goal: '能区分丢帧、超时、Bus-off 三种总线故障；能用错误帧计数与负载率判断物理层问题；能顺着「总线→网关→VHAL→应用」定位延迟。',
    terms: [
      { k: 'Bus-off', v: '节点错误计数超阈值，主动退出总线，不再收发。' },
      { k: '错误帧', v: 'CRC、格式或应答错误导致的帧，计数持续上升说明物理层有问题。' },
      { k: '负载率', v: '总线被占用的时间比例，过高会导致低优先级帧延迟。' },
    ],
    points: [
      '丢帧看周期与计数，超时看时间戳间隔，Bus-off 看节点错误计数与恢复。',
      '负载率超过 70% 时，低优先级帧延迟明显；CAN FD 数据段速率高但不解决仲裁拥堵。',
      '延迟排查要分段打时间戳：总线收到、网关转发、VHAL 回调、应用处理。',
    ],
    steps: [
      ['确认物理层', '测终端电阻、看错误帧计数，排除线束与收发器。', 0, 1],
      ['看负载与丢帧', '统计总线负载率与报文周期，判断是否拥堵或丢帧。', 1, 2],
      ['查网关', '看网关队列与转发日志，确认是否排队或丢弃。', 2, 3],
      ['查 VHAL', '看属性回调时间戳，确认是否被 HAL 或 binder 延迟。', 3, 4],
      ['查应用', '看主线程与订阅回调，确认是否被 UI 阻塞。', 4, 0],
    ],
    actors: ['总线', '网关', 'VHAL', '应用主线程', '时间戳'],
    code: {
      title: '总线健康度的四个指标',
      body: `# 1) 错误帧与 Bus-off
ip -details -statistics link show can0
candump can0 | grep -i error

# 2) 负载率（用 candump 统计每秒帧数）
candump can0 | awk '{print strftime("%s"), $2}' | uniq -c

# 3) 周期稳定性（同一 ID 的间隔）
candump can0,0C9:0FFFFF | ts '%.s' | head -30

# 4) 端到端时间戳（示意）
# 总线收到 t1 -> 网关转发 t2 -> VHAL 回调 t3 -> 应用处理 t4
# 任一段差值大，就是瓶颈所在

# 5) 看当前属性
adb shell dumpsys car_service | grep -i property`,
      note: '回答「挡位延迟」这类问题，先说分段时间戳，再说负载与网关，最后才怀疑应用，顺序能体现方法。',
    },
    car: '座舱偶发延迟常来自网关排队：多个域同时请求，网关按优先级转发，低优先级信号被压后。排查要看网关队列深度与转发周期，而不是只看应用。物理层问题则多来自线束、终端电阻与接插件。',
    pitfalls: [
      '只看应用日志，不去总线侧确认帧是否到达。',
      '把 Bus-off 当成软件 bug，不查物理层。',
      '忽略网关队列，误判为 VHAL 慢。',
    ],
    quiz: [
      { q: 'Bus-off 是什么意思？', o: ['节点错误过多主动退出总线', '总线速率太高', '应用崩溃'], a: 0, w: '错误计数超阈值后节点退出总线。' },
      { q: '排查端到端延迟最有效的方法是什么？', o: ['分段打时间戳', '重启设备', '换屏幕'], a: 0, w: '只有分段时间戳能定位瓶颈在哪一跳。' },
    ],
    deep: [
      { h: '三类故障的区分', p: '丢帧是某些周期报文没到，表现为信号偶尔保持旧值；超时是报文间隔超过约定周期，表现为延迟或 watchdog 触发；Bus-off 是节点错误计数超阈值后退出总线，表现为整段信号全无。三者排查入口不同：丢帧看周期与负载，超时看时间戳与网关队列，Bus-off 看物理层与错误计数。把它们混成「总线不稳定」，就会一直换线束。' },
      { h: '负载率与优先级', p: 'CAN 总线是共享介质，负载率越高，低优先级帧等待越久。计算方法是统计单位时间内所有帧的位数与总线速率之比；超过 70% 就要警惕，超过 90% 基本不可控。CAN FD 提高数据段速率，能降低大包传输时间，但仲裁段仍是 500kbps，拥堵不会根本消失。设计新功能时要算增量负载，不能只看平均。' },
      { h: '端到端时间戳', p: '在四个点打时间戳：总线收到帧、网关转发、VHAL 回调、应用处理。四段差值能直接指出瓶颈。常见结果：总线到网关正常、网关到 VHAL 多 500ms，说明网关排队；VHAL 到应用多 1s，说明主线程被阻塞。没有分段时间戳，所有结论都是猜。车机上还要把座舱时钟与总线时间对齐，否则跨域比较没有意义。' },
    ],
    source: { files: ['packages/services/Car/service/src/com/android/car/hal/VehicleHal.java', 'hardware/interfaces/automotive/vehicle/2.0/IVehicle.hal'], keys: ['VehicleHal', 'CarPropertyService', 'VehiclePropValue'], hint: '物理层与网关在 vendor 侧，AOSP 侧只能看到属性回调时间。' },
    practice: {
      cmds: ['ip -details -statistics link show can0 2>&1 | head -25', 'candump can0 2>&1 | head -10', 'adb shell dumpsys car_service | grep -i property | head -10'],
      expect: ['can0', 'bus-off'],
      goal: '能读出 CAN 接口的错误计数与状态，判断是否存在 Bus-off 风险。',
    },
    recap: ['丢帧、超时、Bus-off 三类故障入口不同。', '负载率超过 70% 就要警惕低优先级延迟。', '端到端排查靠四段时间戳，不靠猜。'],
    task: '设计一个挡位延迟排查表：四个时间戳点、对应命令、正常区间、异常时的下一步。',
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
    deep: fillDeep(l.deep, l, '阶段 27 落地检查'),
    recap: l.recap,
    task: l.task,
    source: { ver: 'AOSP 13+ / ISO 11898 / ISO 14229 / ISO 13400', ...l.source },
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
stage.lessons = lessons.map(expand);
fs.writeFileSync(path.join(__dirname, '../../public/car-framework/data/stage27.json'), JSON.stringify(stage, null, 2) + '\n', 'utf8');
console.log('stage27 写入', stage.lessons.length, '课');
