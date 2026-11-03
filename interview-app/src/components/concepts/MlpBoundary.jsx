import React, { useMemo, useReducer, useRef, useState } from 'react';
import { makeRandom, useInView, useTicker } from './svgkit';

// 同一份数据、同一个优化器、同一个隐层宽度，唯一的差别是那一步非线性
const R = makeRandom(42);
const DATA = (() => {
  const out = [];
  for (let i = 0; i < 60; i += 1) {
    const a = R() * Math.PI * 2;
    const r = Math.pow(R(), 0.6) * 0.4;
    out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, t: 1 });
  }
  for (let i = 0; i < 60; i += 1) {
    const a = R() * Math.PI * 2;
    const r = 0.66 + R() * 0.3;
    out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, t: 0 });
  }
  return out;
})();

const H = 8;
const LR = 0.06;
const MOM = 0.9;
const TOTAL = 240;
const D = 1.1;

const sigmoid = (v) => 1 / (1 + Math.exp(-v));

const initNet = (rand) => ({
  w1: Array.from({ length: H }, () => [(rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6]),
  b1: new Array(H).fill(0),
  w2: Array.from({ length: H }, () => (rand() - 0.5) * 0.6),
  b2: 0,
  m: {
    w1: Array.from({ length: H }, () => [0, 0]),
    b1: new Array(H).fill(0),
    w2: new Array(H).fill(0),
    b2: 0,
  },
});

const forward = (p, x, y, act) => {
  const h = [];
  const pre = [];
  for (let j = 0; j < H; j += 1) {
    const z = p.w1[j][0] * x + p.w1[j][1] * y + p.b1[j];
    pre.push(z);
    h.push(act ? Math.max(0, z) : z);
  }
  let z2 = p.b2;
  for (let j = 0; j < H; j += 1) z2 += p.w2[j] * h[j];
  return { h, pre, yh: sigmoid(z2) };
};

const trainStep = (p, act) => {
  const gw1 = Array.from({ length: H }, () => [0, 0]);
  const gb1 = new Array(H).fill(0);
  const gw2 = new Array(H).fill(0);
  let gb2 = 0;
  for (const s of DATA) {
    const o = forward(p, s.x, s.y, act);
    const dz = o.yh - s.t;
    gb2 += dz;
    for (let j = 0; j < H; j += 1) {
      gw2[j] += dz * o.h[j];
      let dh = dz * p.w2[j];
      if (act && o.pre[j] <= 0) dh = 0;
      gw1[j][0] += dh * s.x;
      gw1[j][1] += dh * s.y;
      gb1[j] += dh;
    }
  }
  const n = DATA.length;
  for (let j = 0; j < H; j += 1) {
    p.m.w1[j][0] = MOM * p.m.w1[j][0] - (LR * gw1[j][0]) / n;
    p.w1[j][0] += p.m.w1[j][0];
    p.m.w1[j][1] = MOM * p.m.w1[j][1] - (LR * gw1[j][1]) / n;
    p.w1[j][1] += p.m.w1[j][1];
    p.m.b1[j] = MOM * p.m.b1[j] - (LR * gb1[j]) / n;
    p.b1[j] += p.m.b1[j];
    p.m.w2[j] = MOM * p.m.w2[j] - (LR * gw2[j]) / n;
    p.w2[j] += p.m.w2[j];
  }
  p.m.b2 = MOM * p.m.b2 - (LR * gb2) / n;
  p.b2 += p.m.b2;
};

const accuracy = (p, act) => {
  let hit = 0;
  for (const s of DATA) {
    const o = forward(p, s.x, s.y, act);
    if ((o.yh > 0.5 ? 1 : 0) === s.t) hit += 1;
  }
  return hit / DATA.length;
};

// 等值线：只取 p = 0.5 那条，用 marching squares 连成路径
const BOUND_GRID = 40;
const buildBoundary = (p, act, box) => {
  const n = BOUND_GRID;
  const step = (2 * D) / (n - 1);
  const f = [];
  for (let i = 0; i < n; i += 1) {
    const row = [];
    for (let j = 0; j < n; j += 1) {
      const x = -D + j * step;
      const y = D - i * step;
      row.push(forward(p, x, y, act).yh - 0.5);
    }
    f.push(row);
  }
  const px = (j) => box.x + (j / (n - 1)) * box.w;
  const py = (i) => box.y + (i / (n - 1)) * box.h;
  const segs = [];
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      const v = [f[i][j], f[i][j + 1], f[i + 1][j + 1], f[i + 1][j]];
      const pts = [];
      // 四条边：上、右、下、左
      const edges = [
        [v[0], v[1], [px(j), py(i)], [px(j + 1), py(i)]],
        [v[1], v[2], [px(j + 1), py(i)], [px(j + 1), py(i + 1)]],
        [v[2], v[3], [px(j + 1), py(i + 1)], [px(j), py(i + 1)]],
        [v[3], v[0], [px(j), py(i + 1)], [px(j), py(i)]],
      ];
      for (const [a, b, p1, p2] of edges) {
        if ((a > 0) !== (b > 0)) {
          const t = Math.abs(a - b) > 1e-12 ? a / (a - b) : 0.5;
          pts.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]);
        }
      }
      if (pts.length === 2) segs.push(`M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)}`);
      else if (pts.length === 4) {
        segs.push(`M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)}`);
        segs.push(`M${pts[2][0].toFixed(1)},${pts[2][1].toFixed(1)}L${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)}`);
      }
    }
  }
  return segs.join('');
};

const PANELS = [
  { key: 'linear', act: false, x: 42, title: '8 个隐藏单元，全部不加激活', note: '线性叠线性还是线性，边界只能是一条直线' },
  { key: 'relu', act: true, x: 476, title: '同样的 8 个单元，加上 ReLU', note: '每个单元折一刀，8 刀就能围出一个圈' },
];
const BOX = { y: 92, w: 340, h: 340 };
const sxOf = (b, x) => b.x + ((x + D) / (2 * D)) * b.w;
const syOf = (y) => BOX.y + ((D - y) / (2 * D)) * BOX.h;

const MlpBoundary = ({ initialSteps = 0 }) => {
  const nets = useRef(null);
  if (!nets.current) {
    const r1 = makeRandom(9);
    const r2 = makeRandom(31);
    nets.current = {
      linear: initNet(r1),
      relu: initNet(r2),
      step: 0,
    };
    for (let i = 0; i < initialSteps; i += 1) {
      trainStep(nets.current.linear, false);
      trainStep(nets.current.relu, true);
      nets.current.step += 1;
    }
  }
  const [, force] = useReducer((x) => x + 1, 0);
  const [running, setRunning] = useState(initialSteps < TOTAL);
  const [wrapRef, inView] = useInView();

  useTicker(inView && running, () => {
    for (let i = 0; i < 3; i += 1) {
      if (nets.current.step >= TOTAL) break;
      trainStep(nets.current.linear, false);
      trainStep(nets.current.relu, true);
      nets.current.step += 1;
    }
    if (nets.current.step >= TOTAL) setRunning(false);
    force();
  });

  const reset = () => {
    const r1 = makeRandom(9);
    const r2 = makeRandom(31);
    nets.current = { linear: initNet(r1), relu: initNet(r2), step: 0 };
    setRunning(true);
    force();
  };

  const step = nets.current.step;
  const accs = useMemo(() => ({
    linear: accuracy(nets.current.linear, false),
    relu: accuracy(nets.current.relu, true),
  }), [step]);

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 500" className="demo-svg" role="img" aria-label="线性网络与带激活网络的决策边界对比">
          <defs>
            {PANELS.map((panel) => (
              <clipPath id={`mlp-clip-${panel.key}`} key={panel.key}>
                <rect x={panel.x} y={BOX.y} width={BOX.w} height={BOX.h} rx="8" />
              </clipPath>
            ))}
          </defs>
          {PANELS.map((panel) => {
            const p = nets.current[panel.key];
            const box = { x: panel.x, y: BOX.y, w: BOX.w, h: BOX.h };
            const boundary = buildBoundary(p, panel.act, box);
            return (
              <g key={panel.key}>
                <text x={panel.x} y={52} fontSize="11" fontWeight="700" fill={panel.act ? '#0f766e' : '#64748b'}>
                  {panel.title}
                </text>
                <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#fdfefe" stroke="#e2e8f0" rx="8" />
                {[-1, 0, 1].map((v) => (
                  <g key={v}>
                    <line x1={sxOf(box, v)} y1={box.y} x2={sxOf(box, v)} y2={box.y + box.h} stroke="#f1f5f9" />
                    <line x1={box.x} y1={syOf(v)} x2={box.x + box.w} y2={syOf(v)} stroke="#f1f5f9" />
                  </g>
                ))}
                <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke="#e2e8f0" rx="8" />

                <g clipPath={`url(#mlp-clip-${panel.key})`}>
                  <path d={boundary} fill="none" stroke={panel.act ? '#0f766e' : '#94a3b8'} strokeWidth="2.4" strokeLinecap="round" />
                </g>

                {DATA.map((s, i) => {
                  const wrong = (forward(p, s.x, s.y, panel.act).yh > 0.5 ? 1 : 0) !== s.t;
                  return (
                    <circle
                      key={i}
                      cx={sxOf(box, s.x)}
                      cy={syOf(s.y)}
                      r={wrong ? 4.8 : 3.8}
                      fill={s.t === 1 ? '#e11d48' : '#2563eb'}
                      fillOpacity={wrong ? 1 : 0.7}
                      stroke={wrong ? '#0f172a' : 'none'}
                      strokeWidth={wrong ? 1.4 : 0}
                    />
                  );
                })}

                <text x={box.x} y={box.y + box.h + 20} fontSize="10" fill="#64748b">{panel.note}</text>
                <text x={box.x + box.w - 6} y={box.y + 20} textAnchor="end" fontSize="11" fill={panel.act ? '#0f766e' : '#64748b'} fontWeight="700">
                  准确率 {(accs[panel.key] * 100).toFixed(0)}%
                </text>
              </g>
            );
          })}

          <text x={440} y={478} textAnchor="middle" fontSize="10.5" fill="#94a3b8">
            红点 = 内圈（正类），蓝点 = 外圈（负类），黑圈 = 分错了　·　两边同一步数、同一学习率、同一个隐层宽度
          </text>
          <text x={440} y={30} textAnchor="middle" fontSize="11" fill="#475569">
            已训练 {step} / {TOTAL} 步
          </text>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (step >= TOTAL ? reset() : setRunning((v) => !v))}>
          {step >= TOTAL ? '重训' : running ? '暂停' : '继续'}
        </button>
        <label className="demo-slider">
          步数 {step}
          <input
            type="range"
            min={0}
            max={TOTAL}
            step={1}
            value={step}
            onChange={(e) => {
              const target = parseInt(e.target.value, 10);
              setRunning(false);
              const r1 = makeRandom(9);
              const r2 = makeRandom(31);
              const fresh = { linear: initNet(r1), relu: initNet(r2), step: 0 };
              for (let i = 0; i < target; i += 1) {
                trainStep(fresh.linear, false);
                trainStep(fresh.relu, true);
                fresh.step += 1;
              }
              nets.current = fresh;
              force();
            }}
          />
        </label>
        <span className="demo-readout">
          线性 <b>{(accs.linear * 100).toFixed(0)}%</b> · ReLU <b>{(accs.relu * 100).toFixed(0)}%</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#e11d48' }} />内圈（正类）</span>
        <span><i style={{ background: '#2563eb' }} />外圈（负类）</span>
        <span><i style={{ background: '#0f172a' }} />黑圈 = 这个点分错了</span>
        <span>左边那条线怎么训都是一条直线，右边从直线慢慢卷成闭合的圈 —— 这就是「非线性」的全部含义</span>
      </div>
    </div>
  );
};

export default MlpBoundary;
