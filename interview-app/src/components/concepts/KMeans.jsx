import React, { useMemo, useState } from 'react';
import { makeRandom, useInView, useTicker } from './svgkit';

// 三团点，肉眼一看就知道该分三簇；难点在「中心点从哪出发」
const DATA = (() => {
  const R = makeRandom(23);
  const blobs = [
    { a: 0.22, b: 0.28, n: 24 },
    { a: 0.74, b: 0.34, n: 22 },
    { a: 0.5, b: 0.78, n: 20 },
  ];
  const out = [];
  for (const bl of blobs) {
    for (let i = 0; i < bl.n; i++) {
      const ang = R() * Math.PI * 2;
      const r = Math.sqrt(R()) * 0.115;
      out.push([Math.min(0.96, Math.max(0.04, bl.a + Math.cos(ang) * r)), Math.min(0.96, Math.max(0.04, bl.b + Math.sin(ang) * r))]);
    }
  }
  return out;
})();

// 三组初始中心：第一组离真相近，后两组会撞上「局部最优」——那是要演示的部分
const INITS = [
  [[0.12, 0.88], [0.55, 0.1], [0.9, 0.6]],   // 分对了：20 / 24 / 22，inertia 0.007
  [[0.08, 0.9], [0.92, 0.12], [0.5, 0.5]],   // 一个中心没抢到点，两团被并成一簇
  [[0.2, 0.9], [0.9, 0.85], [0.4, 0.3]],     // 更惨：46 个点挤进同一个中心
];

const COLORS = ['#2563eb', '#0f766e', '#b45309'];

const dist2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
const assign = (cs) => DATA.map((p) => {
  let best = 0;
  let bd = Infinity;
  cs.forEach((c, i) => {
    const d = dist2(p, c);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
});
const inertiaOf = (cs, labels) => DATA.reduce((s, p, i) => s + dist2(p, cs[labels[i]]), 0) / DATA.length;

// 把整段迭代提前算完，动画只是「翻页」
const buildSequence = (init) => {
  const frames = [];
  let cs = init.map((c) => [...c]);
  let labels = assign(cs);
  frames.push({ cs: cs.map((c) => [...c]), labels, phase: '分配', inertia: inertiaOf(cs, labels) });
  for (let round = 0; round < 7; round++) {
    const next = cs.map((_, i) => {
      const own = DATA.filter((_, j) => labels[j] === i);
      if (!own.length) return cs[i];
      return [own.reduce((s, p) => s + p[0], 0) / own.length, own.reduce((s, p) => s + p[1], 0) / own.length];
    });
    cs = next;
    const nl = assign(cs);
    const moved = nl.some((v, i) => v !== labels[i]);
    labels = nl;
    frames.push({ cs: cs.map((c) => [...c]), labels, phase: '更新中心', inertia: inertiaOf(cs, labels) });
    if (!moved) {
      frames.push({ cs: cs.map((c) => [...c]), labels, phase: '分配不再变 → 收敛', inertia: inertiaOf(cs, labels) });
      break;
    }
  }
  return frames;
};

const PX0 = 40;
const PX1 = 620;
const PY0 = 44;
const PY1 = 384;
const sx = (v) => PX0 + v * (PX1 - PX0);
const sy = (v) => PY1 - v * (PY1 - PY0);

const KMeans = ({ initialInit = 0, initialFrame = 0 }) => {
  const [initIdx, setInitIdx] = useState(initialInit);
  const [frame, setFrame] = useState(initialFrame);
  const [running, setRunning] = useState(true);
  const [wrapRef, inView] = useInView();
  const [acc, setAcc] = useState(0);

  const seq = useMemo(() => buildSequence(INITS[initIdx]), [initIdx]);
  const last = seq.length - 1;
  const idx = Math.min(frame, last);
  const cur = seq[idx];

  useTicker(inView && running, (dt) => {
    setAcc((a) => {
      const next = a + dt;
      if (next < 0.85) return next;
      setFrame((f) => {
        if (f + 1 >= seq.length - 1) setRunning(false);
        return Math.min(seq.length - 1, f + 1);
      });
      return 0;
    });
  });

  const inertia = seq.map((f) => f.inertia);
  const iMax = Math.max(...inertia);
  const stepW = 180 / Math.max(1, seq.length);
  const barX = (i) => 668 + i * stepW;
  const barW = Math.min(26, Math.max(6, stepW - 4));

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="KMeans 的分配与更新">
          <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} fill="#fff" stroke="#cbd5e1" />
          {[0.25, 0.5, 0.75].map((g) => (
            <g key={g}>
              <line x1={sx(g)} y1={PY0} x2={sx(g)} y2={PY1} stroke="#f1f5f9" />
              <line x1={PX0} y1={sy(g)} x2={PX1} y2={sy(g)} stroke="#f1f5f9" />
            </g>
          ))}

          {/* 每个点到自己的中心连一根细线：一眼看出「分配」这一步在干什么 */}
          {DATA.map((p, i) => (
            <line key={`l${i}`} x1={sx(p[0])} y1={sy(p[1])} x2={sx(cur.cs[cur.labels[i]][0])} y2={sy(cur.cs[cur.labels[i]][1])}
              stroke={COLORS[cur.labels[i]]} strokeWidth="1" strokeOpacity="0.18" />
          ))}
          {DATA.map((p, i) => (
            <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r="3.4" fill={COLORS[cur.labels[i]]} fillOpacity="0.85" />
          ))}

          {cur.cs.map((c, i) => (
            <g key={`c${i}`}>
              <circle cx={sx(c[0])} cy={sy(c[1])} r="9" fill="#fff" stroke={COLORS[i]} strokeWidth="2.4" />
              <line x1={sx(c[0]) - 5} y1={sy(c[1]) - 5} x2={sx(c[0]) + 5} y2={sy(c[1]) + 5} stroke={COLORS[i]} strokeWidth="2" />
              <line x1={sx(c[0]) + 5} y1={sy(c[1]) - 5} x2={sx(c[0]) - 5} y2={sy(c[1]) + 5} stroke={COLORS[i]} strokeWidth="2" />
            </g>
          ))}

          <text x={PX0} y={PY0 - 12} fontSize="10.5" fill="#64748b">
            第 {Math.floor(idx / 2)} 轮 · 当前动作：{cur.phase}
          </text>
          <text x={PX1} y={PY1 + 18} textAnchor="end" fontSize="10.5" fill="#94a3b8">点 = 样本，✕ = 簇心</text>

          {/* 右边：inertia 一轮一轮往下掉 */}
          <text x={668} y={PY0 - 12} fontSize="10.5" fill="#64748b">inertia（越小越紧）</text>
          <line x1={664} y1={PY1} x2={862} y2={PY1} stroke="#cbd5e1" />
          {seq.map((f, i) => (
            <rect
              key={i}
              x={barX(i)}
              y={PY1 - (f.inertia / iMax) * (PY1 - PY0 - 10)}
              width={barW}
              height={(f.inertia / iMax) * (PY1 - PY0 - 10)}
              rx="2"
              fill={i === idx ? '#0284c7' : '#cbd5e1'}
            />
          ))}
        </svg>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="demo-btn primary"
          onClick={() => {
            if (idx >= last) { setFrame(0); setAcc(0); setRunning(true); } else setRunning((v) => !v);
          }}
        >
          {running ? '暂停' : idx >= last ? '再跑一遍' : '继续'}
        </button>
        <button type="button" className="demo-btn" onClick={() => { setFrame(0); setAcc(0); setRunning(true); }}>从这一组初始点重来</button>
        <button
          type="button"
          className="demo-btn"
          onClick={() => { setInitIdx((v) => (v + 1) % INITS.length); setFrame(0); setAcc(0); setRunning(true); }}
        >
          换一组初始中心
        </button>
        <span className="demo-readout">
          inertia <b>{cur.inertia.toFixed(4)}</b> · {cur.phase}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0284c7' }} />当前这一步</span>
        <span><i style={{ background: '#cbd5e1' }} />每一步的 inertia</span>
        <span>三组初始点轮流试：有一组会把两团并成一簇，inertia 明显更大 —— 局部最优，这就是 k-means++ 存在的理由</span>
      </div>
    </div>
  );
};

export default KMeans;
