import React, { useMemo, useState } from 'react';
import { makeRandom, useInView, useTicker } from './svgkit';

// 真实的规律是一条平滑小波浪；训练点很少、还带噪声
const TRUTH = (x) => 0.75 * Math.sin(2.6 * x) + 0.35 * x;

const DATA = (() => {
  const R = makeRandom(5);
  const train = [];
  for (let i = 0; i < 9; i++) {
    const x = -0.92 + (1.84 * i) / 8;
    train.push([x, TRUTH(x) + (R() - 0.5) * 0.68]);
  }
  const test = [];
  for (let i = 0; i < 12; i++) {
    const x = -1 + (2 * (i + 0.5)) / 12 + (R() - 0.5) * 0.06;
    test.push([x, TRUTH(x) + (R() - 0.5) * 0.3]);
  }
  const grid = Array.from({ length: 200 }, (_, i) => -1 + (2 * i) / 199);
  return { train, test, grid };
})();

// 正规方程 + 高斯消元（带部分主元）。阶数到 14 会有共线性，加一丁点岭项稳住
const solve = (A, b) => {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    const tmp = M[c];
    M[c] = M[p];
    M[p] = tmp;
    const d = M[c][c] || 1e-12;
    for (let k = c; k <= n; k++) M[c][k] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const g = M[r][c];
      if (g) for (let k = c; k <= n; k++) M[r][k] -= g * M[c][k];
    }
  }
  return M.map((r) => r[n]);
};

const polyFit = (pts, deg) => {
  const n = deg + 1;
  const A = Array.from({ length: n }, () => Array(n).fill(0));
  const b = Array(n).fill(0);
  for (const [x, y] of pts) {
    const pw = [1];
    for (let i = 1; i < 2 * n; i++) pw.push(pw[i - 1] * x);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] += pw[i + j];
      b[i] += y * pw[i];
    }
  }
  for (let i = 1; i < n; i++) A[i][i] += 1e-6;
  return solve(A, b);
};

const evalPoly = (c, x) => {
  let p = 0;
  for (let i = c.length - 1; i >= 0; i--) p = p * x + c[i];
  return p;
};

const rmse = (pts, c) => Math.sqrt(pts.reduce((s, [x, y]) => s + (evalPoly(c, x) - y) ** 2, 0) / pts.length);

const DEGREES = Array.from({ length: 14 }, (_, i) => i + 1);
const MODEL = DEGREES.map((d) => {
  const coef = polyFit(DATA.train, d);
  return {
    d,
    coef,
    train: rmse(DATA.train, coef),
    // 测试误差算在 200 个新位置上、对着真实曲线比，这样能看到「点与点之间乱飞」的代价
    test: Math.sqrt(DATA.grid.reduce((s, x) => s + (evalPoly(coef, x) - TRUTH(x)) ** 2, 0) / DATA.grid.length),
  };
});
const BEST = MODEL.reduce((a, b) => (b.test < a.test ? b : a)).d;

const PX0 = 62;
const PX1 = 540;
const PY0 = 46;
const PY1 = 384;
const YLO = -1.9;
const YHI = 1.9;
const sx = (v) => PX0 + ((v + 1) / 2) * (PX1 - PX0);
const sy = (v) => PY1 - ((v - YLO) / (YHI - YLO)) * (PY1 - PY0);

const QX0 = 604;
const QX1 = 856;
const QY0 = 56;
const QY1 = 384;
const LLO = 0.001;
const LHI = 2;
const qx = (d) => QX0 + ((d - 1) / 13) * (QX1 - QX0);
const qy = (v) => {
  const t = (Math.log10(Math.max(v, LLO)) - Math.log10(LLO)) / (Math.log10(LHI) - Math.log10(LLO));
  return QY1 - t * (QY1 - QY0);
};

const phaseOf = (d) => (d <= BEST - 2 ? { t: '太直：欠拟合', c: '#2563eb' } : d >= BEST + 3 ? { t: '太弯：过拟合', c: '#e11d48' } : { t: '差不多：刚好', c: '#0f766e' });

const Overfit = ({ initialDegree = 1 }) => {
  const [deg, setDeg] = useState(initialDegree);
  const [running, setRunning] = useState(initialDegree < 14);
  const [wrapRef, inView] = useInView();
  const [acc, setAcc] = useState(0);

  useTicker(inView && running, (dt) => {
    setAcc((a) => {
      const next = a + dt;
      if (next < 1.05) return next;
      setDeg((d) => {
        if (d + 1 >= 14) setRunning(false);
        return Math.min(14, d + 1);
      });
      return 0;
    });
  });

  const cur = MODEL[deg - 1];
  const phase = phaseOf(deg);

  const curve = useMemo(() => {
    const pts = [];
    for (let i = 0; i < 220; i++) {
      const x = -1.15 + (2.3 * i) / 219;
      pts.push(`${pts.length ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(evalPoly(cur.coef, x)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [cur]);

  const line = (key) => MODEL.map((m, i) => `${i === 0 ? 'M' : 'L'}${qx(m.d).toFixed(1)},${qy(m[key]).toFixed(1)}`).join(' ');

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="多项式阶数与过拟合">
          <defs>
            <clipPath id="of-clip">
              <rect x={PX0} y={PY0 - 6} width={PX1 - PX0} height={PY1 - PY0 + 12} />
            </clipPath>
          </defs>

          <line x1={PX0} y1={sy(0)} x2={PX1} y2={sy(0)} stroke="#e2e8f0" />
          <line x1={sx(0)} y1={PY0} x2={sx(0)} y2={PY1} stroke="#e2e8f0" />

          {/* 真实曲线：灰虚线，只在旁边当参照 */}
          <path
            d={DATA.grid.map((x, i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(TRUTH(x)).toFixed(1)}`).join(' ')}
            fill="none" stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="5 5"
          />

          {/* 测试点：不参与训练 */}
          {DATA.test.map(([x, y], i) => (
            <circle key={`te${i}`} cx={sx(x)} cy={sy(y)} r="2.6" fill="#94a3b8" fillOpacity="0.75" />
          ))}
          {/* 训练点 */}
          {DATA.train.map(([x, y], i) => (
            <circle key={`tr${i}`} cx={sx(x)} cy={sy(y)} r="4" fill="#0f172a" fillOpacity="0.8" />
          ))}

          <g clipPath="url(#of-clip)">
            <path d={curve} fill="none" stroke={phase.c} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
          </g>

          <text x={PX0} y={26} fontSize="11.5" fill="#64748b">拟合曲线（阶数越高越能穿点，也越能乱飞）</text>
          <text x={PX1} y={PY1 + 20} textAnchor="end" fontSize="10.5" fill="#94a3b8">特征 x →</text>
          <text x={PX1 - 6} y={26} textAnchor="end" fontSize="12" fontWeight="700" fill={phase.c}>
            {deg} 阶 · {phase.t}
          </text>

          {/* 右：两种误差随阶数的变化 */}
          <line x1={QX0} y1={QY1} x2={QX1} y2={QY1} stroke="#cbd5e1" />
          <line x1={QX0} y1={QY0} x2={QX0} y2={QY1} stroke="#cbd5e1" />
          {[0.001, 0.01, 0.1, 1].map((v) => (
            <g key={v}>
              <line x1={QX0} y1={qy(v)} x2={QX1} y2={qy(v)} stroke="#f1f5f9" />
              <text x={QX0 - 4} y={qy(v) + 3} textAnchor="end" fontSize="9" fill="#94a3b8">{v}</text>
            </g>
          ))}
          <path d={line('train')} fill="none" stroke="#2563eb" strokeWidth="2" />
          <path d={line('test')} fill="none" stroke="#e11d48" strokeWidth="2" />
          {MODEL.map((m) => (
            <g key={m.d}>
              <circle cx={qx(m.d)} cy={qy(m.train)} r="2.8" fill="#2563eb" />
              <circle cx={qx(m.d)} cy={qy(m.test)} r="2.8" fill="#e11d48" />
            </g>
          ))}
          <line x1={qx(BEST)} y1={QY0} x2={qx(BEST)} y2={QY1} stroke="#0f766e" strokeDasharray="4 4" strokeOpacity="0.7" />
          <text x={qx(BEST) + 4} y={QY0 + 12} fontSize="9.5" fill="#0f766e">最好的一阶</text>
          <line x1={qx(deg)} y1={QY0} x2={qx(deg)} y2={QY1} stroke="#0f172a" strokeOpacity="0.16" />
          <text x={QX0} y={QY0 - 12} fontSize="10.5" fill="#64748b">训练 / 测试误差（纵轴取对数）</text>
          <text x={QX1} y={QY1 + 18} textAnchor="end" fontSize="10.5" fill="#94a3b8">多项式阶数 →</text>
        </svg>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="demo-btn primary"
          onClick={() => { if (deg >= 14) { setDeg(1); setAcc(0); setRunning(true); } else setRunning((v) => !v); }}
        >
          {running ? '暂停' : deg >= 14 ? '再走一遍' : '继续'}
        </button>
        <label className="demo-slider">
          {deg} 阶
          <input
            type="range"
            min={1}
            max={14}
            step={1}
            value={deg}
            onChange={(e) => { setRunning(false); setDeg(parseInt(e.target.value, 10)); }}
          />
        </label>
        <span className="demo-readout">
          训练 RMSE <b>{cur.train.toFixed(3)}</b> · 测试 RMSE <b>{cur.test.toFixed(3)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f172a' }} />训练点（9 个）</span>
        <span><i style={{ background: '#94a3b8' }} />新样本（不参与训练）</span>
        <span><i style={{ background: '#2563eb' }} />训练误差</span>
        <span><i style={{ background: '#e11d48' }} />测试误差</span>
        <span>把阶数拖到 10 以上：训练误差几乎贴地，测试误差反而翻几倍</span>
      </div>
    </div>
  );
};

export default Overfit;
