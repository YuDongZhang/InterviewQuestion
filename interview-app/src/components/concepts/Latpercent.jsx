import React, { useState } from 'react';
import { useInView } from './svgkit';

// 对数正态：p50 620ms、mean 821、p90 1621、p99 3549
const MU = Math.log(620);
const SD = 0.75;
const Q = {
  p50: Math.exp(MU),
  p90: Math.exp(MU + 1.2816 * SD),
  p99: Math.exp(MU + 2.3263 * SD),
  mean: Math.exp(MU + (SD * SD) / 2),
};
const DAUS = [1000, 10000, 100000];
const XMAX = 6000;

const Latpercent = ({ initialDau = 10000 }) => {
  const [wrapRef] = useInView();
  const [dau, setDau] = useState(initialDau);

  const X0 = 56;
  const X1 = 828;
  const Y0 = 250;
  const Y1 = 74;
  const LMIN = Math.log10(50);
  const LMAX = Math.log10(XMAX);
  const px = (v) => X0 + ((Math.log10(Math.max(v, 50)) - LMIN) / (LMAX - LMIN)) * (X1 - X0);
  const dens = (x) => {
    if (x <= 0) return 0;
    return Math.exp(-((Math.log(x) - MU) ** 2) / (2 * SD * SD)) / (x * SD * Math.sqrt(2 * Math.PI));
  };
  const peak = dens(Math.exp(MU - SD * SD));
  const py = (v) => Y0 - (v / (peak * 1.08)) * (Y0 - Y1);

  const N = 240;
  const pts = Array.from({ length: N + 1 }, (_, i) => {
    const x = Math.pow(10, LMIN + ((LMAX - LMIN) * i) / N);
    return [px(x), py(dens(x))];
  });

  const band = (a, b, fill, op) => {
    const seg = pts.filter(([x]) => x >= px(a) - 1 && x <= px(b) + 1);
    if (!seg.length) return null;
    const d = `M${px(a)},${Y0} ` + seg.map(([x, y], i) => `${i === 0 ? 'L' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ` L${px(b)},${Y0} Z`;
    return <path d={d} fill={fill} fillOpacity={op} />;
  };

  const hit = dau * 3 * 0.01;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">平均值 821ms，但有人等 3.5 秒</div>
        <div className="demo-hint">
          真实延迟分布是长尾的：p50 620ms、p90 1621ms、p99 3549ms、平均 821ms。均值只比中位数高 32%，因为 99% 的请求都在中位数附近，把长尾稀释掉了。
          日活一万、人均 3 次时，每天有 300 次请求落在 p99 那条尾巴上 —— 这 300 次里的每一个用户都在骂人，而仪表盘上一切正常。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 360" className="demo-svg" role="img" aria-label="延迟分布与各分位点">
          <defs>
            <clipPath id="lp-clip"><rect x="4" y="2" width="872" height="356" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#lp-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">一次请求的延迟分布（对数正态拟合）</text>
            <text x="40" y="46" fontSize="6.8" fill="#94a3b8">横轴对数刻度。面积 = 请求占比；红色那段只占 1%，但绝对次数是「日活 × 人均次数 × 1%」</text>

            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[100, 200, 500, 1000, 2000, 5000].map((v) => (
              <text key={v} x={px(v)} y={Y0 + 13} textAnchor="middle" fontSize="6.2" fill="#94a3b8">
                {v < 1000 ? `${v}ms` : `${v / 1000}s`}
              </text>
            ))}

            {band(0, Q.p50, '#2563eb', 0.2)}
            {band(Q.p50, Q.p90, '#2563eb', 0.1)}
            {band(Q.p90, Q.p99, '#d97706', 0.18)}
            {band(Q.p99, XMAX, '#dc2626', 0.3)}

            <path d={pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke="#0f172a" strokeWidth="1.5" />

            {[
              { v: Q.p50, k: 'p50', t: '620ms', c: '#0f172a', dx: -6, anchor: 'end' },
              { v: Q.mean, k: '均值', t: '821ms', c: '#7c3aed', dx: 6, anchor: 'start' },
              { v: Q.p90, k: 'p90', t: '1.62s', c: '#b45309', dx: 0, anchor: 'middle' },
              { v: Q.p99, k: 'p99', t: '3.55s', c: '#dc2626', dx: 0, anchor: 'middle' },
            ].map((m) => (
              <g key={m.k}>
                <line x1={px(m.v)} y1={Y0} x2={px(m.v)} y2={Y1 + 10} stroke={m.c} strokeWidth="1.1" strokeDasharray={m.k === '均值' ? '3 2' : '0'} />
                <text x={px(m.v) + m.dx} y={Y1 - 7} textAnchor={m.anchor} fontSize="6.4" fontWeight="700" fill={m.c}>{m.k}</text>
                <text x={px(m.v) + m.dx} y={Y1 + 4} textAnchor={m.anchor} fontSize="6.1" fill={m.c}>{m.t}</text>
              </g>
            ))}

            {/* 各段占比 */}
            <text x={px(Q.p50 / 2)} y={Y0 - 14} textAnchor="middle" fontSize="6.2" fill="#2563eb">50%</text>
            <text x={(px(Q.p50) + px(Q.p90)) / 2} y={Y0 - 14} textAnchor="middle" fontSize="6.2" fill="#2563eb">40%</text>
            <text x={(px(Q.p90) + px(Q.p99)) / 2} y={Y0 - 14} textAnchor="middle" fontSize="6.2" fill="#b45309">9%</text>
            <text x={(px(Q.p99) + X1) / 2} y={Y0 - 14} textAnchor="middle" fontSize="6.2" fontWeight="700" fill="#dc2626">1%</text>

            {/* 读数 */}
            <rect x="40" y="270" width="252" height="72" rx="9" fill="#fef2f2" stroke="#fecaca" />
            <text x="56" y="289" fontSize="6.5" fill="#475569">每天落在 p99 以上的请求</text>
            <text x="56" y="316" fontSize="17" fontWeight="700" fill="#dc2626">{Math.round(hit).toLocaleString()} 次</text>
            <text x="56" y="332" fontSize="6.2" fill="#94a3b8">日活 {dau.toLocaleString()} × 3 次 × 1%</text>

            <rect x="304" y="270" width="266" height="72" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="320" y="289" fontSize="6.5" fill="#475569">均值骗人的程度</text>
            <text x="320" y="316" fontSize="17" fontWeight="700" fill="#7c3aed">{(Q.p99 / Q.mean).toFixed(1)} 倍</text>
            <text x="320" y="332" fontSize="6.2" fill="#94a3b8">p99 是均值的 4.3 倍，是 p50 的 5.7 倍</text>

            <rect x="582" y="270" width="258" height="72" rx="9" fill="#fffbeb" stroke="#fde68a" />
            <text x="598" y="289" fontSize="6.5" fill="#475569">该报什么</text>
            <text x="598" y="306" fontSize="6.4" fill="#475569">p50 / p90 / p99 三个数一起报，</text>
            <text x="598" y="319" fontSize="6.4" fill="#475569">再单独报「超过 SLO 的请求数」。</text>
            <text x="598" y="333" fontSize="6.2" fill="#94a3b8">平均值不是错，是没用 —— 它对极端值不敏感。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>日活</span>
        {DAUS.map((v) => (
          <button key={v} type="button" className={'demo-btn' + (dau === v ? ' primary' : '')} onClick={() => setDau(v)}>
            {v >= 10000 ? `${v / 10000} 万` : v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto', color: '#b91c1c' }}>
          长尾每天 {Math.round(hit).toLocaleString()} 次
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#93c5fd' }} />前 90%</span>
        <span><i style={{ background: '#fcd34d' }} />p90 到 p99</span>
        <span><i style={{ background: '#fca5a5' }} />最后 1%</span>
      </div>
    </div>
  );
};

export default Latpercent;
