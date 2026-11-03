import React, { useMemo, useState } from 'react';
import { makeRandom, useInView, useTicker } from './svgkit';

// 两类样本沿 z 轴排开，中间故意留几个重叠的——它们本来就分不开
const R = makeRandom(11);
const SAMPLE = (() => {
  const out = [];
  for (let i = 0; i < 9; i++) {
    const z = 0.42 + i * 0.36 + (R() - 0.5) * 0.28;
    out.push({ z, y: 1 });
    out.push({ z: -z, y: 0 });
  }
  // 三个「越界」的样本：正类但在负区、负类但在正区
  out.push({ z: 0.34, y: 0 });
  out.push({ z: -0.3, y: 1 });
  out.push({ z: 0.62, y: 0 });
  return out.sort((a, b) => a.z - b.z);
})();

const sigmoid = (v) => 1 / (1 + Math.exp(-v));

const PX0 = 74;
const PX1 = 800;
const PY0 = 72;
const PY1 = 336;
const sx = (z) => PX0 + ((z + 4) / 8) * (PX1 - PX0);
const sy = (p) => PY1 - p * (PY1 - PY0);

const W0 = 0.32;
const W1 = 6;

const Sigmoid = ({ initialW = W0 }) => {
  const [w, setW] = useState(initialW);
  const [running, setRunning] = useState(initialW < W1 - 1e-6);
  const [wrapRef, inView] = useInView();
  useTicker(inView && running, (dt) => {
    setW((cur) => {
      const next = Math.min(W1, cur + dt * 0.95);
      if (next >= W1) setRunning(false);
      return next;
    });
  });

  const curve = useMemo(() => {
    const pts = [];
    for (let z = -4; z <= 4.001; z += 0.05) pts.push(`${pts.length ? 'L' : 'M'}${sx(z).toFixed(1)},${sy(sigmoid(w * z)).toFixed(1)}`);
    return pts.join(' ');
  }, [w]);

  const stats = useMemo(() => {
    let ce = 0;
    let hit = 0;
    let gap = 0;
    for (const s of SAMPLE) {
      const p = sigmoid(w * s.z);
      const yhat = p > 0.5 ? 1 : 0;
      if (yhat === s.y) hit += 1;
      const pc = Math.min(Math.max(p, 1e-6), 1 - 1e-6);
      ce += -(s.y * Math.log(pc) + (1 - s.y) * Math.log(1 - pc));
      gap += Math.abs(p - s.y);
    }
    return { ce: ce / SAMPLE.length, acc: hit / SAMPLE.length, gap: gap / SAMPLE.length };
  }, [w]);

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 396" className="demo-svg" role="img" aria-label="sigmoid 与两类样本">
          {/* 背景：左半边预报负类，右半边预报正类 */}
          <rect x={PX0} y={PY0} width={sx(0) - PX0} height={PY1 - PY0} fill="#2563eb" fillOpacity="0.04" />
          <rect x={sx(0)} y={PY0} width={PX1 - sx(0)} height={PY1 - PY0} fill="#e11d48" fillOpacity="0.04" />

          {/* 坐标轴 */}
          <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke="#cbd5e1" />
          <line x1={PX0} y1={PY0} x2={PX0} y2={PY1} stroke="#cbd5e1" />
          {[0, 0.5, 1].map((p) => (
            <g key={p}>
              <line x1={PX0} y1={sy(p)} x2={PX1} y2={sy(p)} stroke="#eef1f5" strokeDasharray={p === 0.5 ? '4 4' : '0'} />
              <text x={PX0 - 8} y={sy(p) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">{p}</text>
            </g>
          ))}
          <text x={PX0 - 8} y={PY0 - 12} fontSize="10.5" fill="#94a3b8">p</text>

          {/* p=0.5 与 z=0 是同一件事 */}
          <line x1={sx(0)} y1={PY0} x2={sx(0)} y2={PY1} stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="5 4" />
          <text x={sx(0) - 6} y={PY0 + 14} textAnchor="end" fontSize="10" fill="#64748b">z = 0 ⇔ p = 0.5</text>

          {/* 真实标签：两行点 */}
          {SAMPLE.map((s, i) => {
            const p = sigmoid(w * s.z);
            const wrong = (p > 0.5 ? 1 : 0) !== s.y;
            return (
              <g key={i}>
                {/* 预测概率落在曲线上，权重变大时它朝 0 或 1 滑过去 */}
                <circle cx={sx(s.z)} cy={sy(p)} r="2.6" fill="none" stroke="#0f172a" strokeOpacity="0.28" />
                <circle
                  cx={sx(s.z)}
                  cy={sy(s.y)}
                  r={wrong ? 5.4 : 4.2}
                  fill={s.y === 1 ? '#e11d48' : '#2563eb'}
                  fillOpacity={wrong ? 1 : 0.85}
                  stroke={wrong ? '#b45309' : 'none'}
                  strokeWidth={wrong ? 2 : 0}
                />
              </g>
            );
          })}

          <path d={curve} fill="none" stroke="#0f766e" strokeWidth="2.6" strokeLinecap="round" />

          <text x={PX1} y={PY1 + 20} textAnchor="end" fontSize="10.5" fill="#94a3b8">线性分数 z = w·x + b →</text>
          <text x={PX0 + 8} y={PY0 + 14} fontSize="10.5" fill="#64748b">曲线：p = 1/(1+e^(−w·z))</text>
        </svg>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="demo-btn primary"
          onClick={() => { if (w >= W1 - 1e-6) { setW(W0); setRunning(true); } else setRunning((v) => !v); }}
        >
          {running ? '暂停' : w >= W1 - 1e-6 ? '从头再来' : '继续'}
        </button>
        <label className="demo-slider">
          w = {w.toFixed(2)}
          <input
            type="range"
            min={W0}
            max={W1}
            step={0.02}
            value={w}
            onChange={(e) => { setRunning(false); setW(parseFloat(e.target.value)); }}
          />
        </label>
        <span className="demo-readout">
          交叉熵 <b>{stats.ce.toFixed(3)}</b> · 准确率 <b>{(stats.acc * 100).toFixed(0)}%</b> · 平均不确定度 <b>{stats.gap.toFixed(2)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#e11d48' }} />真实为 1</span>
        <span><i style={{ background: '#2563eb' }} />真实为 0</span>
        <span><i style={{ background: '#b45309' }} />橙圈 = 分错了</span>
        <span>空心小圈 = 这条样本当前的预测概率</span>
        <span>w 变大时曲线变陡，但 z=0 这条边界一步都没动 —— 准确率不会因此提高，变的是「有多确定」</span>
      </div>
    </div>
  );
};

export default Sigmoid;
