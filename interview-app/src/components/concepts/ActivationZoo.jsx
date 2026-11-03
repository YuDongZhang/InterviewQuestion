import React, { useMemo, useReducer, useRef, useState } from 'react';
import { useInView, useTicker } from './svgkit';

// 四个激活函数：曲线本身 + 数值微分出来的导数曲线（不写解析式，省得抄错）
const H = 1e-4;
const FUNCS = {
  sigmoid: {
    name: 'sigmoid',
    f: (z) => 1 / (1 + Math.exp(-z)),
    color: '#2563eb',
    birth: '1986 · 反向传播那一代',
    fate: '两端饱和，20 层就够它死一次',
  },
  tanh: {
    name: 'tanh',
    f: (z) => Math.tanh(z),
    color: '#0f766e',
    birth: '1990s · RNN 时代的主角',
    fate: '零中心比 sigmoid 好，但一样会饱和',
  },
  relu: {
    name: 'ReLU',
    f: (z) => Math.max(0, z),
    color: '#b45309',
    birth: '2011 · 深度网络真正的起点',
    fate: '正区间导数恒为 1，负区间恒为 0（会死）',
  },
  gelu: {
    name: 'GELU',
    f: (z) => 0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z * z * z))),
    color: '#7c3aed',
    birth: '2016 · Transformer 的默认选择',
    fate: 'ReLU 的平滑版，负区间留一点漏',
  },
};

const ORDER = ['sigmoid', 'tanh', 'relu', 'gelu'];
const deriv = (f, z) => (f(z + H) - f(z - H)) / (2 * H);

// 坐标域
const Z0 = -4;
const Z1 = 4;
const PX0 = 78;
const PX1 = 654;
// 上：函数值；下：导数值
const TOP = { y0: 46, y1: 216, lo: -1.3, hi: 2.3 };
const BOT = { y0: 268, y1: 418, lo: -0.28, hi: 1.3 };

const xOf = (z) => PX0 + ((z - Z0) / (Z1 - Z0)) * (PX1 - PX0);
const yOf = (p, v) => p.y1 - ((v - p.lo) / (p.hi - p.lo)) * (p.y1 - p.y0);

// 每条曲线只算一次
const PATHS = {};
for (const k of ORDER) {
  const f = FUNCS[k].f;
  const up = [];
  const dn = [];
  for (let z = Z0; z <= Z1 + 1e-9; z += 0.02) {
    up.push(`${up.length ? 'L' : 'M'}${xOf(z).toFixed(1)},${yOf(TOP, f(z)).toFixed(1)}`);
    dn.push(`${dn.length ? 'L' : 'M'}${xOf(z).toFixed(1)},${yOf(BOT, deriv(f, z)).toFixed(1)}`);
  }
  PATHS[k] = { up: up.join(' '), dn: dn.join(' ') };
}

// 导数 < 0.1 的区段，用底色标出来：这就是梯度消失的地方
const DEAD = {};
for (const k of ORDER) {
  const f = FUNCS[k].f;
  const spans = [];
  let start = null;
  for (let z = Z0; z <= Z1 + 1e-9; z += 0.05) {
    const dead = Math.abs(deriv(f, z)) < 0.1;
    if (dead && start === null) start = z;
    if (!dead && start !== null) {
      spans.push([start, z]);
      start = null;
    }
  }
  if (start !== null) spans.push([start, Z1]);
  DEAD[k] = spans.filter(([a, b]) => b - a > 0.08);
}

const ActivationZoo = ({ initialZ = Z0, initialKey = 'sigmoid' }) => {
  const [key, setKey] = useState(initialKey);
  const [running, setRunning] = useState(true);
  const zRef = useRef(initialZ);
  const dirRef = useRef(1);
  const legsRef = useRef(0);
  const [, force] = useReducer((x) => x + 1, 0);
  const [wrapRef, inView] = useInView();
  const z = zRef.current;

  // 扫一个来回后停在 0：动画要能自己结束
  useTicker(inView && running, (dt) => {
    let next = zRef.current + dirRef.current * dt * 2.4;
    if (next >= Z1) { next = Z1; dirRef.current = -1; legsRef.current += 1; }
    else if (next <= Z0) { next = Z0; dirRef.current = 1; legsRef.current += 1; }
    if (legsRef.current >= 2 && next >= 0 && dirRef.current > 0) {
      zRef.current = 0;
      setRunning(false);
      force();
      return;
    }
    zRef.current = next;
    force();
  });

  const resume = () => { legsRef.current = 0; dirRef.current = zRef.current > 0 ? -1 : 1; setRunning(true); };

  const cur = FUNCS[key];
  const fv = cur.f(z);
  const dv = deriv(cur.f, z);
  const maxD = useMemo(() => {
    let m = 0;
    for (let t = Z0; t <= Z1; t += 0.02) m = Math.max(m, deriv(cur.f, t));
    return m;
  }, [key]);

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="四个激活函数与它们的导数">
          <defs>
            <clipPath id="act-top"><rect x={PX0} y={TOP.y0} width={PX1 - PX0} height={TOP.y1 - TOP.y0} /></clipPath>
            <clipPath id="act-bot"><rect x={PX0} y={BOT.y0} width={PX1 - PX0} height={BOT.y1 - BOT.y0} /></clipPath>
          </defs>
          {/* 死区底色 */}
          {DEAD[key].map(([a, b], i) => (
            <rect
              key={i}
              x={xOf(a)} y={TOP.y0} width={xOf(b) - xOf(a)} height={TOP.y1 - TOP.y0}
              fill="#e11d48" fillOpacity="0.055"
            />
          ))}
          {[TOP, BOT].map((p, pi) => (
            <g key={pi}>
              <rect x={PX0} y={p.y0} width={PX1 - PX0} height={p.y1 - p.y0} fill="none" stroke="#e2e8f0" />
              <line x1={PX0} y1={yOf(p, 0)} x2={PX1} y2={yOf(p, 0)} stroke="#cbd5e1" strokeWidth="1.1" />
            </g>
          ))}
          {/* 竖网格 */}
          {[-4, -2, 0, 2, 4].map((t) => (
            <g key={t}>
              <line x1={xOf(t)} y1={TOP.y0} x2={xOf(t)} y2={TOP.y1} stroke="#f1f5f9" />
              <line x1={xOf(t)} y1={BOT.y0} x2={xOf(t)} y2={BOT.y1} stroke="#f1f5f9" />
              <text x={xOf(t)} y={BOT.y1 + 14} textAnchor="middle" fontSize="10" fill="#94a3b8">{t}</text>
            </g>
          ))}
          <text x={PX1 + 8} y={BOT.y1 + 14} fontSize="10" fill="#94a3b8">z</text>
          <text x={PX0 - 8} y={TOP.y0 + 10} textAnchor="end" fontSize="10.5" fill="#64748b">f(z)</text>
          <text x={PX0 - 8} y={BOT.y0 + 10} textAnchor="end" fontSize="10.5" fill="#64748b">f′(z)</text>
          <text x={PX0 + 6} y={TOP.y0 - 8} fontSize="10.5" fill="#64748b">
            上：函数值（决策的形状）　下：导数（梯度能传多大）　灰底：梯度已归零
          </text>

          {/* 参考线 y=1 */}
          <line x1={PX0} y1={yOf(TOP, 1)} x2={PX1} y2={yOf(TOP, 1)} stroke="#eef1f5" strokeDasharray="4 4" />
          <line x1={PX0} y1={yOf(BOT, 1)} x2={PX1} y2={yOf(BOT, 1)} stroke="#eef1f5" strokeDasharray="4 4" />

          {/* 未选中的三条：淡灰打底 */}
          <g clipPath="url(#act-top)">
            {ORDER.filter((k) => k !== key).map((k) => (
              <path key={k} d={PATHS[k].up} fill="none" stroke={FUNCS[k].color} strokeWidth="1.4" opacity="0.3" />
            ))}
            <path d={PATHS[key].up} fill="none" stroke={cur.color} strokeWidth="2.8" strokeLinecap="round" />
          </g>
          <g clipPath="url(#act-bot)">
            {ORDER.filter((k) => k !== key).map((k) => (
              <path key={k} d={PATHS[k].dn} fill="none" stroke={FUNCS[k].color} strokeWidth="1.4" opacity="0.3" />
            ))}
            <path d={PATHS[key].dn} fill="none" stroke={cur.color} strokeWidth="2.8" strokeLinecap="round" />
          </g>

          {/* 光标 */}
          <line x1={xOf(z)} y1={TOP.y0} x2={xOf(z)} y2={BOT.y1} stroke={cur.color} strokeOpacity="0.35" strokeDasharray="5 4" />
          <circle cx={xOf(z)} cy={yOf(TOP, fv)} r="5.2" fill="#fff" stroke={cur.color} strokeWidth="2.4" />
          <circle cx={xOf(z)} cy={yOf(BOT, dv)} r="5.2" fill="#fff" stroke={cur.color} strokeWidth="2.4" />
          <text x={xOf(z)} y={yOf(TOP, fv) - 12} textAnchor="middle" fontSize="11" fill={cur.color} fontWeight="600">
            {fv.toFixed(3)}
          </text>
          <text x={xOf(z)} y={yOf(BOT, dv) - 12} textAnchor="middle" fontSize="11" fill={cur.color} fontWeight="600">
            {dv.toFixed(3)}
          </text>

          {/* 右侧读数板 */}
          <g>
            <rect x={PX1 + 26} y={TOP.y0} width={880 - PX1 - 40} height={BOT.y1 - TOP.y0} rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x={PX1 + 40} y={TOP.y0 + 24} fontSize="12" fontWeight="700" fill="#0f172a">{cur.name}</text>
            <text x={PX1 + 40} y={TOP.y0 + 44} fontSize="9.5" fill="#64748b">{cur.birth}</text>
            <text x={PX1 + 40} y={TOP.y0 + 66} fontSize="9.5" fill="#64748b">峰值导数</text>
            <text x={PX1 + 40} y={TOP.y0 + 84} fontSize="15" fontWeight="700" fill={cur.color}>{maxD.toFixed(2)}</text>
            <text x={PX1 + 40} y={TOP.y0 + 106} fontSize="9.5" fill="#64748b">
              {maxD >= 0.99 ? '导数够大，20 层传得回去' : `每层乘 ${maxD.toFixed(2)}，20 层后剩 ${Math.pow(maxD, 20).toExponential(1)}`}
            </text>
            <foreignObject x={PX1 + 38} y={TOP.y0 + 114} width={880 - PX1 - 58} height="60">
              <div style={{ fontSize: '9.5px', lineHeight: 1.5, color: '#64748b' }}>{cur.fate}</div>
            </foreignObject>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (running ? setRunning(false) : resume())}>
          {running ? '暂停' : '继续'}
        </button>
        {ORDER.map((k) => (
          <button
            key={k}
            type="button"
            className="demo-btn"
            onClick={() => setKey(k)}
            style={k === key ? { borderColor: FUNCS[k].color, color: FUNCS[k].color, fontWeight: 700 } : undefined}
          >
            {FUNCS[k].name}
          </button>
        ))}
        <span className="demo-readout">
          z = <b>{z.toFixed(2)}</b> · f(z) = <b>{fv.toFixed(3)}</b> · f′(z) = <b>{dv.toFixed(3)}</b>
        </span>
      </div>

      <div className="demo-legend">
        {ORDER.map((k) => (
          <span key={k}><i style={{ background: FUNCS[k].color }} />{FUNCS[k].name}</span>
        ))}
        <span>z 走到两端时，看下面那条导数曲线掉到哪儿 —— 那就是梯度传不回去的原因</span>
      </div>
    </div>
  );
};

export default ActivationZoo;
