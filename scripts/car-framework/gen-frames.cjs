/* 由 lab/flow-scenes.js 生成 lab/frame-scenes.js
 * 只把"参与者确实是进程 / 系统组件"的课，转成大画幅进程框场景。
 * 任何参与者无法确定归属 → 整课不生成，回落到原来的时序动画（宁可少画，不能画错）。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../../interview-app/public/car-framework');
const SRC = path.join(ROOT, 'lab/flow-scenes.js');
const OUT = path.join(ROOT, 'lab/frame-scenes.js');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx);
const FLOW = ctx.window.FLOW_SCENES;

// 进程框定义
const FRAMES = {
  init: { name: 'init 进程', sub: 'PID 1 · 解析 rc / 属性' },
  zygote: { name: 'zygote 进程', sub: 'fork 发起方' },
  sys: { name: 'system_server', sub: 'SystemServer 进程' },
  app: { name: '应用进程', sub: 'App / 业务代码' },
  client: { name: '客户端进程', sub: '调用方' },
  server: { name: '服务端进程', sub: 'Binder 服务实现' },
  sf: { name: 'SurfaceFlinger', sub: '独立 native 进程' },
  ba: { name: 'bootanim 进程', sub: '独立 native 进程' },
  kernel: { name: '内核', sub: 'Binder 驱动 / 驱动层' },
  hal: { name: 'HAL 进程', sub: 'vendor 侧' },
  car: { name: 'CarService 进程', sub: '独立进程' },
  audio: { name: 'audioserver', sub: 'AudioFlinger 所在进程' },
  input: { name: 'InputFlinger', sub: '输入分发进程' },
  smgr: { name: 'servicemanager', sub: '服务注册表' },
  qm: { name: 'QNX 侧', sub: '另一套操作系统' }
};

// 参与者名 → 进程框。null 表示无法确定，整课跳过。
const EXACT = {
  'init': 'init', 'init（PID 1）': 'init', 'init（rc 触发）': 'init', 'init / rc': 'init',
  'init.rc': 'init', 'init.rc service': 'init', 'init.rc 补组': 'init',
  'zygote': 'zygote', 'Zygote': 'zygote', 'zygote 进程': 'zygote',
  'system_server': 'sys', 'SystemServer 进程': 'sys', 'SystemServer / …': 'sys',
  'AMS': 'sys', 'ATMS': 'sys', 'PMS': 'sys', 'WMS': 'sys', 'ATMS / AMS / PMS': 'sys',
  'AMS / WMS': 'sys', 'AMS / SF': null, 'WMS / SF': null,
  'Watchdog': 'sys', 'AudioService': 'sys', 'NativeInputManager': 'sys',
  'App': 'app', '应用': 'app', 'App 进程': 'app', '应用进程': 'app', '新 App 进程': 'app',
  'Launcher': 'app', 'FallbackHome': 'app', 'Launcher（App）': 'app',
  '客户端': 'client', '调用方': 'client', '调用者': 'client', '客户端调用': 'client',
  '服务端': 'server', '服务进程': 'server', '目标进程': 'server',
  'SurfaceFlinger': 'sf',
  'bootanim 进程': 'ba', 'BootAnimation 进程': 'ba', 'BootAnimation': 'ba',
  '内核': 'kernel', '内核驱动': 'kernel', 'Binder 驱动': 'kernel', 'binder 驱动': 'kernel',
  '内核 input 驱动': 'kernel', '内核与规范': null,
  'HAL': 'hal', 'VHAL': 'hal', 'Audio HAL': 'hal', 'Camera HAL': 'hal', 'HWC': 'hal',
  'Vehicle HAL': 'hal', 'VHAL 属性': 'hal', 'VehicleHalService': 'hal',
  'CarService': 'car', 'Car 服务': 'car',
  'AudioFlinger': 'audio',
  'InputDispatcher': 'input', 'InputReader': 'input', 'EventHub': 'input',
  'inputflinger': 'input', 'Dispatcher': 'input', 'EventHub（epoll）': 'input',
  'ServiceManager': 'smgr', 'ServiceManager …': 'smgr',
  'QNX 服务': 'qm', 'procnto': 'qm', 'QNX 安全域': 'qm'
};

function classify(name) {
  if (Object.prototype.hasOwnProperty.call(EXACT, name)) return EXACT[name];
  var n = String(name);
  if (/^(AMS|ATMS|PMS|WMS)\b/.test(n) && !/SF/.test(n)) return 'sys';
  if (/system_server|SystemServer/.test(n)) return 'sys';
  if (/^SurfaceFlinger$/.test(n)) return 'sf';
  if (/^(bootanim|BootAnimation)/.test(n)) return 'ba';
  if (/^(Binder 驱动|binder 驱动|内核)/.test(n)) return 'kernel';
  if (/^(VHAL|VehicleHAL|Vehicle HAL)/.test(n)) return 'hal';
  if (/^(CarService|CarPropertyService)/.test(n)) return 'car';
  if (/^AudioFlinger$/.test(n)) return 'audio';
  if (/^(InputDispatcher|InputReader|EventHub|inputflinger|Dispatcher)$/.test(n)) return 'input';
  if (/^zygote$|^Zygote$/.test(n)) return 'zygote';
  if (/^init$|^init（/.test(n)) return 'init';
  return null;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

var out = {};
var skip = { unknown: [], tooManyFrames: [], tooManyComps: [], tooFewSteps: [], fewParts: [] };
var stats = {};

Object.keys(FLOW).forEach(function (id) {
  var sc = FLOW[id];
  if (!sc || !(sc.a || []).length || !(sc.s || []).length) return;
  if (/^s3-/.test(id)) return;                 // 第三章已是手写场景
  var step = id.match(/^s\d+-/)[0].replace('-', '');

  var parts = sc.a.map(function (p) {
    return { name: p[0], sub: p[1] || '', frame: classify(p[0]) };
  });
  if (parts.length < 2) { (skip.fewParts[step] = skip.fewParts[step] || []).push(id); return; }
  var unknown = parts.filter(function (p) { return !p.frame; });
  if (unknown.length) { (skip.unknown[step] = skip.unknown[step] || []).push(id); return; }

  var frameOrder = [];
  parts.forEach(function (p) { if (frameOrder.indexOf(p.frame) < 0) frameOrder.push(p.frame); });
  if (frameOrder.length > 4) { (skip.tooManyFrames[step] = skip.tooManyFrames[step] || []).push(id); return; }

  // 组件：同一进程内的重复组件名去重
  var compsByFrame = {};
  var compKey = {};
  parts.forEach(function (p, i) {
    var list = compsByFrame[p.frame] = compsByFrame[p.frame] || [];
    var dup = list.filter(function (c) { return c.n === p.name; })[0];
    if (dup) { compKey[i] = dup.k; return; }
    var k = 'p' + i;
    list.push({ k: k, n: p.name, s: p.sub });
    compKey[i] = k;
  });
  if (frameOrder.some(function (f) { return compsByFrame[f].length > 5; })) {
    (skip.tooManyComps[step] = skip.tooManyComps[step] || []).push(id); return;
  }
  if (sc.s.length < 3) { (skip.tooFewSteps[step] = skip.tooFewSteps[step] || []).push(id); return; }

  // 连接：按首次出现编号
  var linkMap = {}, links = [], nextNum = 1;
  var steps = sc.s.map(function (s) {
    var from = compKey[s[2]], to = compKey[s[3]];
    var used = [];
    if (from != null && to != null && from !== to) {
      var pair = from + '>' + to;
      var rev = to + '>' + from;
      var lid;
      if (linkMap[pair] || linkMap[rev]) {
        lid = linkMap[pair] || linkMap[rev];
      } else {
        lid = 'e' + nextNum;
        links.push({ id: lid, from: from, to: to, num: nextNum, label: shortLabel(s[0]) });
        linkMap[pair] = lid; nextNum++;
      }
      used = [lid];
      var lk = links.filter(function (l) { return l.id === lid; })[0];
      s[0] && (lk.label = lk.label || shortLabel(s[0]));
    }
    return {
      label: s[0] || ('第 ' + (steps.length + 1) + ' 步'),
      detail: s[1] || '',
      comps: from != null && to != null && from !== to ? [from, to] : (from != null ? [from] : []),
      links: used,
      conns: used.length ? [links.filter(function (l) { return l.id === used[0]; })[0].num] : []
    };
  });

  out[id] = {
    title: sc.n,
    sub: '进程框里是组件，框与框之间是真实进程边界；编号 = 跨进程调用，灰色细线 = 同一进程内调用。',
    groups: frameOrder.map(function (f) {
      return { key: f, name: FRAMES[f].name, sub: FRAMES[f].sub, comps: compsByFrame[f] };
    }),
    links: links,
    steps: steps
  };
  stats[step] = (stats[step] || 0) + 1;
});

function shortLabel(l) {
  return String(l || '').replace(/^[①②③④⑤⑥⑦⑧⑨⑩0-9.、\s]+/, '').slice(0, 14);
}

// 每课里，若某连接的 label 为空，用目标组件名兜底
Object.keys(out).forEach(function (id) {
  out[id].links.forEach(function (l) { if (!l.label) l.label = '调用'; });
});

var header = '// 由 scripts/car-framework/gen-frames.cjs 生成，勿手改。\n' +
  '// 只收"参与者全部能确定所属进程"的课；其余课继续用时序动画。\n';
fs.writeFileSync(OUT, header + 'window.FRAME_SCENES = ' + JSON.stringify(out, null, 1) + ';\n', 'utf8');

console.log('生成 scene 数:', Object.keys(out).length, '/', Object.keys(FLOW).length - 14);
console.log('按阶段:', JSON.stringify(stats));
console.log('跳过-参与者无法确定归属:', Object.keys(skip.unknown || {}).length, '阶段',
  Object.values(skip.unknown || {}).reduce(function (a, b) { return a + b.length; }, 0), '课');
console.log('跳过-进程框超过 4 个:',
  Object.values(skip.tooManyFrames || {}).reduce(function (a, b) { return a + b.length; }, 0));
console.log('跳过-单框组件超过 5 个:',
  Object.values(skip.tooManyComps || {}).reduce(function (a, b) { return a + b.length; }, 0));
console.log('跳过-步数少于 3:',
  Object.values(skip.tooFewSteps || {}).reduce(function (a, b) { return a + b.length; }, 0));
console.log('跳过-参与者少于 2:',
  Object.values(skip.fewParts || {}).reduce(function (a, b) { return a + b.length; }, 0));
fs.writeFileSync(path.join(require('os').tmpdir(), 'frame-skip.json'), JSON.stringify(skip, null, 1), 'utf8');
