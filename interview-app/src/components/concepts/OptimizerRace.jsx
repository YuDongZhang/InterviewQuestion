import React, { useReducer, useRef, useState } from 'react';
import { useInView, useTicker } from './svgkit';

// 一条又长又窄的峡谷：x 方向极平，y 方向极陡
// 五个优化器从同一点出发，只有走的路线不同
const grad = (x, y) => [0.12 * x, 12 * y];
const LOSS_AT = (x, y) => 0.06 * x * x + 6 * y * y;

const PX0 = 78;
const PX1 = 806;
const PY0 = 56;
const PY1 = 372;
const XR = 3.2;
const YR = 1.7;
const sx = (x) => PX0 + ((x + XR) / (2 * XR)) * (PX1 - PX0);
const sy = (y) => PY1 - ((y + YR) / (2 * YR)) * (PY1 - PY0);

const START = [2.45, 1.12];
const TOTAL = 300;

const SPECS = [
  {
    id: 'sgd', name: 'SGD', color: '#64748b', arg: 'lr 0.15',
    init: () => ({}),
    step: (p, st, k) => {
      const g = grad(p[0], p[1]);
      return [p[0] - k.lr * g[0], p[1] - k.lr * g[1]];
    },
    k: { lr: 0.15 },
    verdict: '在陡的方向上一步一抖，在平的方向上几乎不动 —— 峡谷里最典型的惨状',
  },
  {
    id: 'mom', name: 'Momentum', color: '#2563eb', arg: 'lr 0.06 · β 0.9',
    init: () => ({ v: [0, 0] }),
    step: (p, st, k) => {
      const g = grad(p[0], p[1]);
      st.v = [0.9 * st.v[0] + g[0], 0.9 * st.v[1] + g[1]];
      return [p[0] - k.lr * st.v[0], p[1] - k.lr * st.v[1]];
    },
    k: { lr: 0.06 },
    verdict: '攒速度：平的方向上越跑越快，代价是最低点冲过去再荡回来',
  },
  {
    id: 'rms', name: 'RMSProp', color: '#0f766e', arg: 'lr 0.06 · ρ 0.9',
    init: () => ({ r: [0, 0] }),
    step: (p, st, k) => {
      const g = grad(p[0], p[1]);
      st.r = [0.9 * st.r[0] + 0.1 * g[0] * g[0], 0.9 * st.r[1] + 0.1 * g[1] * g[1]];
      return [
        p[0] - k.lr * g[0] / (Math.sqrt(st.r[0]) + 1e-8),
        p[1] - k.lr * g[1] / (Math.sqrt(st.r[1]) + 1e-8),
      ];
    },
    k: { lr: 0.06 },
    verdict: '每个方向各自归一化，陡的那边自动缩步 —— 但步长不衰减，到终点附近会来回跳',
  },
  {
    id: 'adam', name: 'Adam', color: '#b45309', arg: 'lr 0.12 · β 0.9/0.999',
    init: () => ({ m: [0, 0], v: [0, 0], t: 0 }),
    step: (p, st, k) => {
      const g = grad(p[0], p[1]);
      st.t += 1;
      st.m = [0.9 * st.m[0] + 0.1 * g[0], 0.9 * st.m[1] + 0.1 * g[1]];
      st.v = [0.999 * st.v[0] + 0.001 * g[0] * g[0], 0.999 * st.v[1] + 0.001 * g[1] * g[1]];
      const c1 = 1 - Math.pow(0.9, st.t);
      const c2 = 1 - Math.pow(0.999, st.t);
      const m0 = st.m[0] / c1;
      const m1 = st.m[1] / c1;
      const v0 = st.v[0] / c2;
      const v1 = st.v[1] / c2;
      return [
        p[0] - k.lr * m0 / (Math.sqrt(v0) + 1e-8),
        p[1] - k.lr * m1 / (Math.sqrt(v1) + 1e-8),
      ];
    },
    k: { lr: 0.12 },
    verdict: '动量 + 自适应步长合体：又快又稳，但第一次过低点时也会冲过去',
  },
  {
    id: 'adamw', name: 'AdamW', color: '#7c3aed', arg: 'lr 0.12 · 解耦 wd 0.05',
    init: () => ({ m: [0, 0], v: [0, 0], t: 0 }),
    step: (p, st, k, raw) => {
      const g = grad(p[0], p[1]);
      st.t += 1;
      st.m = [0.9 * st.m[0] + 0.1 * g[0], 0.9 * st.m[1] + 0.1 * g[1]];
      st.v = [0.999 * st.v[0] + 0.001 * g[0] * g[0], 0.999 * st.v[1] + 0.001 * g[1] * g[1]];
      const c1 = 1 - Math.pow(0.9, st.t);
      const c2 = 1 - Math.pow(0.999, st.t);
      const m0 = st.m[0] / c1;
      const m1 = st.m[1] / c1;
      const v0 = st.v[0] / c2;
      const v1 = st.v[1] / c2;
      return [
        raw[0] - k.lr * m0 / (Math.sqrt(v0) + 1e-8) - k.lr * 0.05 * raw[0],
        raw[1] - k.lr * m1 / (Math.sqrt(v1) + 1e-8) - k.lr * 0.05 * raw[1],
      ];
    },
    k: { lr: 0.12 },
    verdict: '权重衰减不进梯度里，而是直接缩参数 —— 正则化的力度不再被自适应步长偷偷改掉',
  },
];

const makeSim = (preSteps = 0, skip = []) => {
  const sim = { t: 0, pos: {}, st: {}, trail: {} };
  for (const s of SPECS) {
    if (skip.includes(s.id)) continue;
    sim.pos[s.id] = START.slice();
    sim.st[s.id] = s.init();
    sim.trail[s.id] = [START.slice()];
  }
  for (let i = 0; i < preSteps; i += 1) advance(sim);
  return sim;
};

function advance(sim) {
  if (sim.t >= TOTAL) return;
  sim.t += 1;
  for (const s of SPECS) {
    if (!sim.pos[s.id]) continue;
    const raw = sim.pos[s.id];
    const next = s.step(raw, sim.st[s.id], s.k, raw);
    sim.pos[s.id] = next;
    sim.trail[s.id].push(next);
  }
}

const OptimizerRace = ({ initialSteps = TOTAL }) => {
  const [running, setRunning] = useState(initialSteps < TOTAL);
  const [active, setActive] = useState(() => SPECS.map((s) => s.id));
  const sim = useRef(makeSim(initialSteps));
  const [, force] = useReducer((x) => x + 1, 0);
  const [wrapRef, inView] = useInView();

  useTicker(inView && running, () => {
    for (let i = 0; i < 2; i += 1) advance(sim.current);
    if (sim.current.t >= TOTAL) setRunning(false);
    force();
  });

  const reset = () => {
    sim.current = makeSim(0, SPECS.map((s) => s.id).filter((id) => !active.includes(id)));
    setRunning(true);
    force();
  };

  const toggle = (id) => {
    const on = active.includes(id);
    const next = on ? active.filter((x) => x !== id) : [...active, id];
    setActive(next);
    if (!on) {
      sim.current.pos[id] = START.slice();
      sim.current.st[id] = SPECS.find((s) => s.id === id).init();
      sim.current.trail[id] = [START.slice()];
    }
    force();
  };

  const levels = [0.4, 0.9, 1.8, 3.2, 5.2, 8];
  const scx = (PX1 - PX0) / (2 * XR);
  const scy = (PY1 - PY0) / (2 * YR);

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="五个优化器在同一条峡谷上的路线">
          <defs>
            <clipPath id="opt-clip">
              <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} />
            </clipPath>
          </defs>

          <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} fill="#fbfcfe" stroke="#e2e8f0" />
          <g clipPath="url(#opt-clip)">
            {levels.map((c) => (
              <ellipse
                key={c}
                cx={sx(0)} cy={sy(0)}
                rx={Math.sqrt(c / 0.06) * scx}
                ry={Math.sqrt(c / 6) * scy}
                fill="none" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="5 4"
              />
            ))}
          </g>

          {/* 谷底：x = 0 与 y = 0 两条线，交点就是最优点 */}
          <line x1={PX0} y1={sy(0)} x2={PX1} y2={sy(0)} stroke="#94a3b8" strokeDasharray="3 5" strokeWidth="1" />
          <line x1={sx(0)} y1={PY0} x2={sx(0)} y2={PY1} stroke="#94a3b8" strokeDasharray="3 5" strokeWidth="1" />
          <circle cx={sx(0)} cy={sy(0)} r="3.6" fill="#0f172a" fillOpacity="0.55" />
          <text x={sx(0)} y={PY1 - 8} textAnchor="middle" fontSize="10" fill="#64748b">最优点 (0, 0) 在中间那条竖虚线上</text>

          {/* 起点 */}
          <circle cx={sx(START[0])} cy={sy(START[1])} r="4.6" fill="none" stroke="#334155" strokeWidth="1.6" strokeDasharray="3 2" />
          <text x={sx(START[0])} y={sy(START[1]) - 12} textAnchor="middle" fontSize="10" fill="#475569">起点</text>

          {/* 轨迹 */}
          {SPECS.filter((s) => active.includes(s.id)).map((s) => {
            const pts = sim.current.trail[s.id] || [];
            const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(' ');
            const cur = sim.current.pos[s.id] || START;
            return (
              <g key={s.id}>
                <path d={d} fill="none" stroke={s.color} strokeWidth="1.5" strokeOpacity="0.62" strokeLinejoin="round" />
                <circle cx={sx(cur[0])} cy={sy(cur[1])} r="4.6" fill={s.color} stroke="#fff" strokeWidth="1.6" />
              </g>
            );
          })}

          <text x={PX0 + 6} y={PY0 - 14} fontSize="10.5" fill="#64748b">
            损失 f(x, y) = 0.06x² + 6y² —— 横向极平、纵向极陡的一条峡谷，虚线是等值线
          </text>
          <text x={PX0 - 10} y={sy(0) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">y = 0</text>
          <text x={sx(0)} y={PY1 + 18} textAnchor="middle" fontSize="10" fill="#94a3b8">x →</text>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (sim.current.t >= TOTAL ? reset() : setRunning((v) => !v))}>
          {sim.current.t >= TOTAL ? '再来一次' : running ? '暂停' : '继续'}
        </button>
        {SPECS.map((s) => {
          const on = active.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              className="demo-btn"
              onClick={() => toggle(s.id)}
              style={on ? { borderColor: s.color, color: s.color, fontWeight: 700 } : { opacity: 0.5 }}
            >
              {s.name}
            </button>
          );
        })}
        <span className="demo-readout">
          第 <b>{sim.current.t}</b> / {TOTAL} 步
        </span>
      </div>

      <div className="demo-legend">
        {SPECS.filter((s) => active.includes(s.id)).map((s) => {
          const p = sim.current.pos[s.id] || START;
          return (
            <span key={s.id}>
              <i style={{ background: s.color }} />
              {s.name} <code style={{ fontSize: '10px' }}>{s.arg}</code> 损失 <b>{LOSS_AT(p[0], p[1]).toFixed(3)}</b>
            </span>
          );
        })}
      </div>
      <div className="demo-legend">
        <span>同一条峡谷、同一个起点、同样 300 步。灰色最先趴下，蓝色冲过了头，绿色在终点附近反复横跳 —— 各自的毛病都在路线里。</span>
      </div>
    </div>
  );
};

export default OptimizerRace;
