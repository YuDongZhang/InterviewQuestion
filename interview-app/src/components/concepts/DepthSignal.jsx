import React, { useMemo, useState } from 'react';
import { makeRandom, useInView, useTicker } from './svgkit';

const N = 64; // 每层宽度
const DEPTH = 20; // 层数
const R = makeRandom(7);

// 从标准正态里取数
const gauss = () => {
  const u = Math.max(R(), 1e-9);
  const v = R();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// 一组固定的随机矩阵，所有档位共用（只有缩放系数不同），对比才公平
const MATS = Array.from({ length: DEPTH }, () =>
  Float64Array.from({ length: N * N }, () => gauss() / Math.sqrt(N)),
);
const X0 = Float64Array.from({ length: N }, () => gauss());

const GAINS = [
  { g: 0.7, color: '#7c3aed', label: '×0.7' },
  { g: 0.85, color: '#2563eb', label: '×0.85' },
  { g: 1.0, color: '#0f766e', label: '×1.0（He 初始化）' },
  { g: 1.15, color: '#b45309', label: '×1.15' },
  { g: 1.3, color: '#e11d48', label: '×1.3' },
];

const relu = (v) => (v > 0 ? v : 0);

// 前向到底，记录每层激活的标准差
const runForward = (g, norm) => {
  const std = [1];
  let x = Float64Array.from(X0);
  for (let l = 0; l < DEPTH; l += 1) {
    const W = MATS[l];
    const y = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let s = 0;
      const off = i * N;
      for (let j = 0; j < N; j += 1) s += W[off + j] * x[j];
      y[i] = relu(s * g * Math.SQRT2);
    }
    let sq = 0;
    for (let i = 0; i < N; i += 1) sq += y[i] * y[i];
    let sd = Math.sqrt(sq / N);
    if (norm) {
      const inv = sd > 1e-9 ? 1 / sd : 1;
      for (let i = 0; i < N; i += 1) y[i] *= inv;
      sd = 1;
    }
    std.push(sd);
    x = y;
  }
  return std;
};

const PX0 = 76;
const PX1 = 690;
const PY0 = 64;
const PY1 = 358;
const LO = -4; // log10 下界
const HI = 4;
const sx = (i) => PX0 + (i / DEPTH) * (PX1 - PX0);
const sy = (v) => {
  const e = Math.log10(Math.max(v, 1e-12));
  return PY1 - ((Math.min(Math.max(e, LO), HI) - LO) / (HI - LO)) * (PY1 - PY0);
};

const DepthSignal = ({ initialT = 0 }) => {
  const [norm, setNorm] = useState(false);
  const [gainIdx, setGainIdx] = useState(2);
  const [t, setT] = useState(initialT);
  const [running, setRunning] = useState(initialT < DEPTH);
  const [wrapRef, inView] = useInView();

  const curves = useMemo(() => {
    const out = {};
    for (const g of GAINS) out[g.g] = runForward(g.g, false);
    out.norm = runForward(GAINS[gainIdx].g, true);
    return out;
  }, [gainIdx]);

  useTicker(inView && running, (dt) => {
    setT((cur) => {
      const next = cur + dt * 7;
      if (next >= DEPTH) { setRunning(false); return DEPTH; }
      return next;
    });
  });

  const reveal = (arr) => {
    const upto = Math.min(DEPTH, Math.floor(t));
    const pts = [];
    for (let i = 0; i <= upto; i += 1) pts.push(`${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(arr[i]).toFixed(1)}`);
    return pts.join(' ');
  };

  const focus = curves[GAINS[gainIdx].g];
  const end = focus[DEPTH];

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="信号在 20 层网络中的传播">
          <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} fill="#fbfcfe" stroke="#e2e8f0" />

          {/* 对数网格 */}
          {[-4, -2, 0, 2, 4].map((e) => (
            <g key={e}>
              <line x1={PX0} y1={sy(Math.pow(10, e))} x2={PX1} y2={sy(Math.pow(10, e))} stroke="#eef1f5" />
              <text x={PX0 - 8} y={sy(Math.pow(10, e)) + 4} textAnchor="end" fontSize="9.5" fill="#94a3b8">
                {Math.pow(10, e) >= 1 ? Math.pow(10, e).toLocaleString() : Math.pow(10, e).toFixed(e < -2 ? 6 : 2)}
              </text>
            </g>
          ))}
          <text x={PX0 - 8} y={PY0 - 12} fontSize="10" fill="#64748b">激活标准差（对数）</text>

          {/* 健康线 */}
          <line x1={PX0} y1={sy(1)} x2={PX1} y2={sy(1)} stroke="#0f766e" strokeDasharray="5 4" strokeOpacity="0.55" />
          <text x={PX0 + 8} y={sy(1) - 8} fontSize="9.5" fill="#0f766e">1.0 = 进多少出多少，理想状态</text>

          {GAINS.map((g) => (
            <g key={g.g}>
              <path
                d={reveal(curves[g.g])}
                fill="none"
                stroke={g.color}
                strokeWidth={g.g === GAINS[gainIdx].g ? 2.8 : 1.5}
                strokeOpacity={g.g === GAINS[gainIdx].g ? 1 : 0.55}
                strokeLinecap="round"
              />
              {Math.floor(t) >= DEPTH ? (
                <circle cx={sx(DEPTH)} cy={sy(curves[g.g][DEPTH])} r="3" fill={g.color} />
              ) : null}
            </g>
          ))}

          {/* 归一化后的曲线：跟档位无关，永远贴着 1 */}
          {norm ? (
            <g>
              <path d={reveal(curves.norm)} fill="none" stroke="#0f172a" strokeWidth="3.2" strokeDasharray="7 4" />
              <text x={sx(DEPTH) - 8} y={sy(1) + 18} textAnchor="end" fontSize="10" fill="#0f172a" fontWeight="600">
                加归一化后
              </text>
            </g>
          ) : null}

          <text x={(PX0 + PX1) / 2} y={PY1 + 20} textAnchor="middle" fontSize="10" fill="#94a3b8">
            第几层（共 {DEPTH} 层）→
          </text>

          {/* 右侧讲人话 */}
          <g>
            <rect x={PX1 + 26} y={PY0} width={880 - PX1 - 40} height={PY1 - PY0} rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x={PX1 + 42} y={PY0 + 24} fontSize="11.5" fontWeight="700" fill="#0f172a">走到第 {DEPTH} 层还剩</text>
            <text x={PX1 + 42} y={PY0 + 60} fontSize="20" fontWeight="700" fill={GAINS[gainIdx].color}>
              {end >= 1e3 ? end.toExponential(1) : end < 1e-3 ? end.toExponential(1) : end.toFixed(2)}
            </text>
            <foreignObject x={PX1 + 40} y={PY0 + 74} width={880 - PX1 - 58} height="150">
              <div style={{ fontSize: '10px', lineHeight: 1.6, color: '#64748b' }}>
                {end < 0.1
                  ? '信号一路缩水到几乎为零：前几层学得动，深层的梯度小到改不动参数 —— 这就是「梯度消失」。'
                  : end > 10
                    ? '信号一路放大：数值很快顶到饱和区，梯度要么为 0 要么溢出成 NaN —— 这就是「梯度爆炸」。'
                    : '进出基本平衡：每层都拿到量级相近的输入，20 层也传得动。He 初始化的意义就在这一行。'}
              </div>
            </foreignObject>
            <text x={PX1 + 42} y={PY0 + 244} fontSize="9" fill="#94a3b8">
              曲线是真算的：固定一组随机权重，
            </text>
            <text x={PX1 + 42} y={PY0 + 260} fontSize="9" fill="#94a3b8">
              只改缩放系数，前向 20 层看激活值。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (t >= DEPTH ? (setT(0), setRunning(true)) : setRunning((v) => !v))}>
          {t >= DEPTH ? '重放' : running ? '暂停' : '继续'}
        </button>
        {GAINS.map((g, i) => (
          <button
            key={g.g}
            type="button"
            className="demo-btn"
            onClick={() => setGainIdx(i)}
            style={i === gainIdx ? { borderColor: g.color, color: g.color, fontWeight: 700 } : undefined}
          >
            {g.label}
          </button>
        ))}
        <button
          type="button"
          className="demo-btn"
          onClick={() => setNorm((v) => !v)}
          style={norm ? { borderColor: '#0f172a', color: '#0f172a', fontWeight: 700 } : undefined}
        >
          {norm ? '去掉归一化' : '加归一化'}
        </button>
      </div>

      <div className="demo-legend">
        {GAINS.map((g) => (
          <span key={g.g}><i style={{ background: g.color }} />{g.label}</span>
        ))}
        <span>{norm ? '归一化把每层输出强行拉回标准差 1，于是档位再怎么偏，曲线都是平的' : '只把缩放系数从 1.0 挪到 1.3，20 层后差了几十万倍 —— 深度网络对初始化的敏感是这么来的'}</span>
      </div>
    </div>
  );
};

export default DepthSignal;
