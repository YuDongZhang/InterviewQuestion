import React, { useMemo, useReducer, useRef, useState } from 'react';
import { useInView, useTicker } from './svgkit';

// 真值为 1 时，预测概率 p 从 0 走到 1，两种损失各罚多少
const ce = (p) => -Math.log(p);
const mse = (p) => (1 - p) * (1 - p);

const P0 = 0.02;
const P1 = 0.995;

// 左：损失值（线性）
const L = { x0: 64, x1: 428, y0: 62, y1: 330, hi: 5 };
// 右：梯度大小（对数轴）
const G = { x0: 528, x1: 792, y0: 62, y1: 330, lo: -2, hi: 2 };

const px = (p, b) => b.x0 + ((p - P0) / (P1 - P0)) * (b.x1 - b.x0);
const ly = (v) => L.y1 - (Math.min(v, L.hi) / L.hi) * (L.y1 - L.y0);
const gy = (v) => G.y1 - ((Math.log10(Math.max(v, 1e-3)) - G.lo) / (G.hi - G.lo)) * (G.y1 - G.y0);

const CURVES = (() => {
  const c = [];
  const m = [];
  for (let p = P0; p <= P1; p += 0.004) {
    c.push(`${c.length ? 'L' : 'M'}${px(p, L).toFixed(1)},${ly(ce(p)).toFixed(1)}`);
    m.push(`${m.length ? 'L' : 'M'}${px(p, L).toFixed(1)},${ly(mse(p)).toFixed(1)}`);
  }
  return { ce: c.join(' '), mse: m.join(' ') };
})();

const GRAD = (() => {
  const c = [];
  const m = [];
  for (let p = P0; p <= P1; p += 0.004) {
    c.push(`${c.length ? 'L' : 'M'}${px(p, G).toFixed(1)},${gy(1 / p).toFixed(1)}`);
    m.push(`${m.length ? 'L' : 'M'}${px(p, G).toFixed(1)},${gy(2 * (1 - p)).toFixed(1)}`);
  }
  return { ce: c.join(' '), mse: m.join(' ') };
})();

// 数值标签带一块白底，压在曲线上也读得清
const chip = (x, y, text, color) => {
  const w = [...text].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 8.4 : 5.2), 0) + 8;
  return (
    <g key={text}>
      <rect x={x - 2} y={y - 10} width={w} height={14} rx="3" fill="#fff" fillOpacity="0.9" />
      <text x={x + 2} y={y} fontSize="10.5" fill={color} fontWeight="600">{text}</text>
    </g>
  );
};

const LossCurves = ({ initialP = P0 }) => {
  const [running, setRunning] = useState(true);
  const pRef = useRef(initialP);
  const dirRef = useRef(1);
  const legsRef = useRef(0);
  const [, force] = useReducer((x) => x + 1, 0);
  const [wrapRef, inView] = useInView();
  const p = pRef.current;

  // 扫一个来回再停到 0.5：动画要能结束，不然展开页面就一直占着一个循环
  useTicker(inView && running, (dt) => {
    let next = pRef.current + dirRef.current * dt * 0.5;
    if (next >= P1) { next = P1; dirRef.current = -1; legsRef.current += 1; }
    else if (next <= P0) { next = P0; dirRef.current = 1; legsRef.current += 1; }
    if (legsRef.current >= 2) {
      if (next >= 0.5) { pRef.current = 0.5; setRunning(false); force(); return; }
    }
    pRef.current = next;
    force();
  });

  const reset = () => { legsRef.current = 0; dirRef.current = pRef.current > 0.5 ? -1 : 1; setRunning(true); };

  const c = ce(p);
  const m = mse(p);
  const gc = 1 / p;
  const gm = 2 * (1 - p);

  const note = useMemo(() => {
    if (p < 0.1) return '错得很离谱，而且模型还很自信：交叉熵罚得极狠，梯度也极大 —— 这正是我们想要的';
    if (p < 0.45) return '判错了但没那么自信：交叉熵的惩罚仍然明显更重';
    if (p < 0.62) return '在 0.5 附近，两条曲线差别不大，梯度都温和';
    return '快猜对了：两种损失都在往 0 掉，这时候谁快谁慢已经不重要';
  }, [p]);

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="交叉熵与均方误差的损失曲线">
          {/* 左：损失值 */}
          <rect x={L.x0} y={L.y0} width={L.x1 - L.x0} height={L.y1 - L.y0} fill="#fff" stroke="#e2e8f0" />
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <g key={v}>
              <line x1={L.x0} y1={ly(v)} x2={L.x1} y2={ly(v)} stroke="#f1f5f9" />
              <text x={L.x0 - 8} y={ly(v) + 4} textAnchor="end" fontSize="9.5" fill="#94a3b8">{v}</text>
            </g>
          ))}
          <text x={L.x0 - 8} y={L.y0 - 12} fontSize="10.5" fill="#64748b">损失</text>

          <line x1={px(0.5, L)} y1={L.y0} x2={px(0.5, L)} y2={L.y1} stroke="#cbd5e1" strokeDasharray="4 4" />
          <text x={px(0.5, L) + 4} y={L.y0 + 12} fontSize="9.5" fill="#94a3b8">p = 0.5 瞎猜</text>

          <path d={CURVES.ce} fill="none" stroke="#2563eb" strokeWidth="2.6" />
          <path d={CURVES.mse} fill="none" stroke="#b45309" strokeWidth="2.6" />

          <line x1={px(p, L)} y1={L.y0} x2={px(p, L)} y2={L.y1} stroke="#0f172a" strokeOpacity="0.28" strokeDasharray="4 3" />
          <circle cx={px(p, L)} cy={ly(c)} r="5" fill="#fff" stroke="#2563eb" strokeWidth="2.4" />
          <circle cx={px(p, L)} cy={ly(m)} r="5" fill="#fff" stroke="#b45309" strokeWidth="2.4" />
          {chip(px(p, L) + 8, ly(c) - 10, `交叉熵 ${c.toFixed(2)}`, '#2563eb')}
          {chip(px(p, L) + 8, ly(m) + 18, `MSE ${m.toFixed(2)}`, '#b45309')}

          <text x={(L.x0 + L.x1) / 2} y={L.y1 + 22} textAnchor="middle" fontSize="10.5" fill="#94a3b8">
            真实标签 y = 1 时，模型说「是」的概率 p →
          </text>

          {/* 右：梯度大小（对数轴） */}
          <rect x={G.x0} y={G.y0} width={G.x1 - G.x0} height={G.y1 - G.y0} fill="#fff" stroke="#e2e8f0" />
          {[-2, -1, 0, 1, 2].map((e) => (
            <g key={e}>
              <line x1={G.x0} y1={gy(Math.pow(10, e))} x2={G.x1} y2={gy(Math.pow(10, e))} stroke="#f1f5f9" />
              <text x={G.x0 - 8} y={gy(Math.pow(10, e)) + 4} textAnchor="end" fontSize="9.5" fill="#94a3b8">
                {['0.01', '0.1', '1', '10', '100'][e + 2]}
              </text>
            </g>
          ))}
          <text x={G.x0 - 8} y={G.y0 - 12} fontSize="10.5" fill="#64748b">|∂L/∂p|（对数轴）</text>
          <line x1={px(0.5, G)} y1={G.y0} x2={px(0.5, G)} y2={G.y1} stroke="#cbd5e1" strokeDasharray="4 4" />

          <path d={GRAD.ce} fill="none" stroke="#2563eb" strokeWidth="2.6" />
          <path d={GRAD.mse} fill="none" stroke="#b45309" strokeWidth="2.6" />
          <circle cx={px(p, G)} cy={gy(gc)} r="5" fill="#fff" stroke="#2563eb" strokeWidth="2.4" />
          <circle cx={px(p, G)} cy={gy(gm)} r="5" fill="#fff" stroke="#b45309" strokeWidth="2.4" />
          {chip(px(p, G) + 8, gy(gc) - 10, gc.toFixed(1), '#2563eb')}
          {chip(px(p, G) + 8, gy(gm) + 18, gm.toFixed(2), '#b45309')}
          <text x={(G.x0 + G.x1) / 2} y={G.y1 + 22} textAnchor="middle" fontSize="10.5" fill="#94a3b8">
            梯度：错得越狠，推得越用力
          </text>
          <text x={(G.x0 + G.x1) / 2} y={G.y1 + 38} textAnchor="middle" fontSize="9.5" fill="#94a3b8">
            MSE 的梯度最大只有 2，交叉熵能到 50
          </text>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (running ? setRunning(false) : reset())}>
          {running ? '暂停' : '继续'}
        </button>
        <label className="demo-slider">
          p = {p.toFixed(2)}
          <input
            type="range"
            min={P0}
            max={P1}
            step={0.005}
            value={p}
            onChange={(e) => { setRunning(false); pRef.current = parseFloat(e.target.value); force(); }}
          />
        </label>
        <span className="demo-readout">
          交叉熵 <b>{c.toFixed(2)}</b> · MSE <b>{m.toFixed(2)}</b> · 梯度比 <b>{(gc / gm).toFixed(1)}×</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />交叉熵 −log p</span>
        <span><i style={{ background: '#b45309' }} />均方误差 (p−1)²</span>
        <span>{note}</span>
      </div>
    </div>
  );
};

export default LossCurves;
