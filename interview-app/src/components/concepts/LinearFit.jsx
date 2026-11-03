import React, { useMemo, useRef, useState } from 'react';
import { makeRandom, useInView, useTicker, fmt } from './svgkit';

// 22 个样本点，真实关系 y ≈ 0.72x + 0.13，加了点噪声
const rnd = makeRandom(7);
const POINTS = Array.from({ length: 22 }, (_, i) => {
  const x = (i + 0.35 + rnd() * 0.4) / 22;
  const y = 0.72 * x + 0.13 + (rnd() - 0.5) * 0.16;
  return [x, y];
});
const N = POINTS.length;
const lossOf = (a, b) => POINTS.reduce((s, [x, y]) => s + (a + b * x - y) ** 2, 0) / N;

// 路线一：最小二乘的闭式解
const MX = POINTS.reduce((s, p) => s + p[0], 0) / N;
const MY = POINTS.reduce((s, p) => s + p[1], 0) / N;
const SXX = POINTS.reduce((s, p) => s + (p[0] - MX) ** 2, 0);
const SXY = POINTS.reduce((s, p) => s + (p[0] - MX) * (p[1] - MY), 0);
const OLS = { b: SXY / SXX, a: MY - (SXY / SXX) * MX };

// 路线二：梯度下降，从一条明显不对的线出发
const LR = 0.55;
const MAX_ITER = 100;
const GD = (() => {
  let a = 0.9;
  let b = -0.45;
  const out = [{ a, b, loss: lossOf(a, b) }];
  for (let k = 0; k < MAX_ITER; k++) {
    let ga = 0;
    let gb = 0;
    for (const [x, y] of POINTS) {
      const e = a + b * x - y;
      ga += (2 * e) / N;
      gb += (2 * e * x) / N;
    }
    a -= LR * ga;
    b -= LR * gb;
    out.push({ a, b, loss: lossOf(a, b) });
  }
  return out;
})();

// 左边画布：x 向右、y 向上
const PX0 = 54;
const PX1 = 542;
const PY0 = 40;
const PY1 = 372;
const sx = (v) => PX0 + v * (PX1 - PX0);
const sy = (v) => PY1 - v * (PY1 - PY0);

// 右边画布：损失用对数纵轴，否则最后几十步全挤在一条线上看不出变化
const QX0 = 604;
const QX1 = 856;
const QY0 = 40;
const QY1 = 372;
const L_LO = 1e-3;
const L_HI = 0.3;
const qx = (k) => QX0 + (k / MAX_ITER) * (QX1 - QX0);
const qy = (l) => {
  const t = (Math.log10(Math.max(l, L_LO)) - Math.log10(L_LO)) / (Math.log10(L_HI) - Math.log10(L_LO));
  return QY1 - t * (QY1 - QY0);
};

const LinearFit = ({ initialIdx = 0 }) => {
  const start = Math.max(0, Math.min(MAX_ITER, initialIdx));
  const [idx, setIdx] = useState(start);
  const [running, setRunning] = useState(start < MAX_ITER);
  const [jumped, setJumped] = useState(false);
  const [wrapRef, inView] = useInView();
  const acc = useRef(start);

  useTicker(inView && running, (dt) => {
    acc.current += dt * 18;
    const next = Math.min(MAX_ITER, Math.floor(acc.current));
    setIdx((cur) => (next === cur ? cur : next));
    if (next >= MAX_ITER) setRunning(false);
  });

  const cur = GD[idx];
  const lossPath = useMemo(
    () => GD.slice(0, idx + 1).map((p, k) => `${k === 0 ? 'M' : 'L'}${qx(k).toFixed(1)},${qy(p.loss).toFixed(1)}`).join(' '),
    [idx]
  );

  const restart = () => {
    acc.current = 0;
    setIdx(0);
    setJumped(false);
    setRunning(true);
  };

  const toOLS = () => {
    setRunning(false);
    acc.current = MAX_ITER;
    setIdx(MAX_ITER);
    setJumped(true);
  };

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="线性回归的两条求解路线">
          <text x={PX0} y={24} fontSize="11.5" fill="#64748b">样本与当前直线</text>
          <text x={QX0} y={24} fontSize="11.5" fill="#64748b">损失随迭代（纵轴取对数）</text>

          {/* 左：坐标系 */}
          <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke="#cbd5e1" />
          <line x1={PX0} y1={PY0} x2={PX0} y2={PY1} stroke="#cbd5e1" />
          {[0.25, 0.5, 0.75].map((g) => (
            <g key={g}>
              <line x1={PX0} y1={sy(g)} x2={PX1} y2={sy(g)} stroke="#eef1f5" />
              <line x1={sx(g)} y1={PY0} x2={sx(g)} y2={PY1} stroke="#eef1f5" />
            </g>
          ))}

          {/* 最小二乘的闭式解：虚线，一直不动 */}
          <line
            x1={sx(0)} y1={sy(OLS.a)} x2={sx(1)} y2={sy(OLS.a + OLS.b)}
            stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 5"
          />
          <g>
            <line x1={sx(0.52)} y1={sy(0.085)} x2={sx(0.52) + 22} y2={sy(0.085)} stroke="#94a3b8" strokeWidth="2" strokeDasharray="6 5" />
            <text x={sx(0.52) + 28} y={sy(0.085) + 3.5} fontSize="10" fill="#94a3b8">最小二乘解（一步算出）</text>
            <line x1={sx(0.52)} y1={sy(0.035)} x2={sx(0.52) + 22} y2={sy(0.035)} stroke="#0284c7" strokeWidth="2.6" />
            <text x={sx(0.52) + 28} y={sy(0.035) + 3.5} fontSize="10" fill="#0284c7">梯度下降（还在动）</text>
          </g>

          {/* 每个点到直线的竖直残差：平方和就是损失 */}
          {POINTS.map(([x, y], i) => (
            <line key={i} x1={sx(x)} y1={sy(y)} x2={sx(x)} y2={sy(cur.a + cur.b * x)}
              stroke="#f59e0b" strokeWidth="1" strokeOpacity="0.5" />
          ))}
          {POINTS.map(([x, y], i) => (
            <circle key={i} cx={sx(x)} cy={sy(y)} r="3.6" fill="#475569" />
          ))}

          {/* 梯度下降当前走到的那条线 */}
          <line
            x1={sx(0)} y1={sy(cur.a)} x2={sx(1)} y2={sy(cur.a + cur.b)}
            stroke="#0284c7" strokeWidth="2.6" strokeLinecap="round"
          />
          <circle cx={sx(1)} cy={sy(cur.a + cur.b)} r="4" fill="#0284c7" />

          <text x={PX1} y={PY1 + 18} textAnchor="end" fontSize="10.5" fill="#94a3b8">特征 x →</text>

          {/* 右：损失曲线 */}
          <line x1={QX0} y1={QY1} x2={QX1} y2={QY1} stroke="#cbd5e1" />
          <line x1={QX0} y1={QY0} x2={QX0} y2={QY1} stroke="#cbd5e1" />
          {[1e-3, 1e-2, 1e-1].map((v) => (
            <g key={v}>
              <line x1={QX0} y1={qy(v)} x2={QX1} y2={qy(v)} stroke="#eef1f5" />
              <text x={QX0 - 4} y={qy(v) + 3} textAnchor="end" fontSize="9" fill="#94a3b8">{v}</text>
            </g>
          ))}
          <path d={lossPath} fill="none" stroke="#e11d48" strokeWidth="2.2" />
          <circle cx={qx(idx)} cy={qy(cur.loss)} r="4.2" fill="#e11d48" />
          <line x1={qx(idx)} y1={QY0} x2={qx(idx)} y2={QY1} stroke="#e11d48" strokeOpacity="0.18" />
          <text x={QX1} y={QY1 + 18} textAnchor="end" fontSize="10.5" fill="#94a3b8">迭代次数 →</text>
        </svg>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="demo-btn primary"
          onClick={() => { if (idx >= MAX_ITER) restart(); else setRunning((v) => !v); }}
        >
          {running ? '暂停' : idx >= MAX_ITER ? '再看一次' : '继续'}
        </button>
        <button type="button" className="demo-btn" onClick={restart}>从歪的那条重来</button>
        <button type="button" className="demo-btn" onClick={toOLS}>最小二乘一步到位</button>
        <span className="demo-readout">
          第 <b>{idx}</b> 步 · 损失 <b>{fmt(cur.loss, 4)}</b> · 斜率 <b>{cur.b.toFixed(3)}</b> · 截距 <b>{cur.a.toFixed(3)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0284c7' }} />梯度下降当前的线（在动）</span>
        <span><i style={{ background: '#94a3b8' }} />最小二乘闭式解（不动）</span>
        <span><i style={{ background: '#f59e0b' }} />竖直残差，平方和就是损失</span>
        <span>{jumped ? '已经跳到终点：两条线完全重合' : `闭式解固定是 斜率 ${OLS.b.toFixed(3)}、截距 ${OLS.a.toFixed(3)}`}</span>
      </div>
    </div>
  );
};

export default LinearFit;
