/**
 * 车载知识点补丁：写进 stage*.json 的 lesson.gap（页面显示「车载延伸 · 这一课没讲到的」）。
 * 只写官方文档有明确依据的内容，每条附来源。
 * 用法：node scripts/car-framework/gen-gap.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'public/car-framework');

const UXR = 'https://source.android.google.cn/docs/automotive/driver_distraction/car_uxr?hl=zh-cn';
const AUDIO = 'https://source.android.google.cn/docs/automotive/audio/audio-multizone-routing?hl=zh-cn';
const POWER = 'https://source.android.com/docs/automotive/power/power?hl=zh-cn';
const VHAL = 'https://source.android.google.cn/docs/automotive/vhal/vhal-interface?hl=zh-cn';

const GAPS = {
  's19-08': {
    t: '电源状态机：熄火之后系统其实还在跑',
    p: [
      '状态机由 VMCU 触发：挂起到 RAM → 等待 VHAL → 开启 → 关闭准备（屏和音频已关，系统仍可更新）→ 等待 VHAL 完成 → 再回挂起到 RAM。',
      '两个 VHAL 属性对接：AP_POWER_STATE_REQ（VMCU→Android，第二个值 CAN_SLEEP / CAN_HIBERNATE / SHUTDOWN_ONLY / *_IMMEDIATELY 决定能不能推迟）与 AP_POWER_STATE_REPORT（Android→VMCU，SHUTDOWN_POSTPONE、DEEP_SLEEP_ENTRY 都带毫秒数）。',
      'CarPowerManager 的状态回调：PRE_SHUTDOWN_PREPARE、SHUTDOWN_PREPARE、SUSPEND_ENTER、POST_SUSPEND_ENTER；特权服务可异步准备，完成后调 CompletablePowerStateChangeFuture.complete()（SHUTDOWN_PREPARE 不允许异步）。',
      '最终挂起是把 mem（S3，RAM 保电）或 disk（S4，写盘断电）写进 /sys/power/state；挂起期间唯一有效唤醒源是 VMCU 中断。',
      '源码位置：packages/services/Car/service/src/com/android/car/power 与 car-lib/.../hardware/power。',
      '车机落点：熄火后屏幕黑了但系统还在装更新，就是 SHUTDOWN_PREPARE 里跑 Garage Mode；关机慢先查谁在发 SHUTDOWN_POSTPONE。',
    ],
    u: POWER,
  },
  's20-13': {
    t: 'VHAL 订阅与回写：属性不是「一个变量」',
    p: [
      '一个属性由 propertyId + areaId + 值三部分组成；CarPropertyConfig 里带 access（READ / WRITE）、changeMode（STATIC / ON_CHANGE / CONTINUOUS）与采样率范围。',
      '订阅走 subscribe(callback, SubscribeOptions[])：options 里带 propertyId、areaId 和 sampleRateHz（只有 CONTINUOUS 属性需要采样率）。',
      '可变更新率：所有订阅者都开 variable update rate 时，VHAL 只在值变化时上报；只要有一个订阅者要固定速率，就关掉可变率，由 AAOS 过滤重复事件。',
      '回写要求 access 含 WRITE 且调用方持有对应 Car 权限；setProperty 返回状态码（OK / INVALID_ARG / NOT_AVAILABLE），不是抛异常。',
      '车机落点：车窗按不动，先查 config 有没有 WRITE、权限够不够、areaId 对没对（四个车门是四个 area），最后看 VHAL 返回的状态码。',
    ],
    u: VHAL,
  },
  's11-07': {
    t: '驾驶状态 → UX 限制：车载 Launcher 的清单只是入口',
    p: [
      '挡位与车速把车分成三态：P 挡 = parked（不限制）、非 P 挡且速度为 0 = idling（禁视频、禁配置屏）、非 P 挡且速度非 0 = moving（完全受限）。',
      '三态到限制的映射写在 XML 里（DrivingState → Restrictions，requiresDistractionOptimization + uxr），由 CarDrivingStateManager 读入内存，再广播给全系统。',
      '清单里的 distractionOptimized 只是声明「本应用已做分心优化」；真正决定能不能显示的是运行时下发的 CarUxRestrictions。',
      '车机落点：Launcher 在行车中「卡片不能点、视频不能播」不是 Launcher 自己判断的，是 CarUxRestrictionsManager 下发的限制；排查先看当前 uxr 值。',
    ],
    u: UXR,
  },
  's19-11': {
    t: '多屏的限制是按「物理端口」分别配的',
    p: [
      '默认情况下其他显示屏不应用任何限制；要给副屏/后排单独配，用 RestrictionMapping 的 physicalPort 包一层 DrivingState。',
      '官方示例：port 1 的屏在 moving 时 no_keyboard|no_video，port 2 的屏只 no_video——同一辆车不同屏可以有不同限制。',
      '还支持按模式（mode，例如 passenger）配一套限制，CarUxRestrictionsManager.setRestrictionMode 可切换。',
      '车机落点：中控禁视频、副驾可看视频，靠的就是按端口分开配，不是靠应用自己判断坐在哪。',
    ],
    u: UXR,
  },
  's20-06': {
    t: '音区不是「逻辑分组」，是一组真实总线设备',
    p: [
      '每个音频区 = 一组音频输出总线设备（bus_1…bus_5 → Zone0），各有独立的音频焦点与音量；配置写在 car_audio_configuration.xml 的 <zone audioZoneId occupantZoneId>。',
      'occupantZoneId 由 CarOccupantZoneManager 管理，把「车内某个座位的人」映射到乘员区；CarOccupantZoneService 再把乘员区映射到显示屏、外设和 Android 用户。',
      '乘客登录流程：UserPicker → CarUserService.assignVisibleUserToOccupantZone → CarOccupantZoneService 回调 → CarAudioService 先 removeUserIdDeviceAffinity 再 setUserIdDeviceAffinity。',
      '车机落点：后排插上耳机后声音没切过去，本质是这条登录回调链没走完，不是 AudioFlinger 路由错。',
    ],
    u: AUDIO,
  },
  's20-07': {
    t: '一个音区可以有多套设备配置（Android 14）',
    p: [
      '动态音频区配置：同一个 zone 下可以放多个 zoneConfig（如「头枕扬声器」与「耳机」两套），同一用户的音频一次只能走其中一套。',
      '切换由 SystemUI/服务调 CarAudioManager 的配置查询与切换 API 完成，不需要改 audio policy。',
      'Android 14 还加了「主区乘客音频投放」：乘客媒体可以投到主驾舱，同时驾驶员保留控制权。',
      '车机落点：后排「头枕 / 耳机」二选一，就是动态 zoneConfig 切换；产品提这个需求时不用重做音区。',
    ],
    u: AUDIO,
  },
  's15-14': {
    t: '乘员区 API 的边界：一个区 = 一个用户 + 一组屏',
    p: [
      'OccupantZoneInfo 描述一个乘员区；每个区必有一块 DISPLAY_TYPE_MAIN，可带仪表屏等其他显示屏，并分配一个 Android 用户。',
      '跨区通信只能同包名、不同可见用户、单向连接（要双向两边各自请求）；跨应用通信不在这套 API 范围内。',
      '服务默认关闭，多屏设备必须在 config_allowed_optional_car_features 里开 car_occupant_connection_service 与 car_remote_device_service。',
      '车机落点：后排 App 与中控 App 若不是同一个包，别指望 Comms API；那属于普通 Binder/服务发现的事。',
    ],
    u: 'https://source.android.google.cn/docs/automotive/displays/multi-display-comms-api?hl=zh-cn',
  },
};

let count = 0;
for (const i of Array.from({ length: 25 }, (_, k) => k + 1)) {
  const file = path.join(DATA, 'data', `stage${i}.json`);
  const stage = JSON.parse(fs.readFileSync(file, 'utf8'));
  let touched = false;
  for (const l of stage.lessons || []) {
    const g = GAPS[l.id];
    if (g) {
      l.gap = g;
      count++;
      touched = true;
    } else if (l.gap) {
      delete l.gap;
      touched = true;
    }
  }
  if (touched) fs.writeFileSync(file, JSON.stringify(stage, null, 2) + '\n', 'utf8');
}
console.log('写入车载知识点补丁', count, '课');
