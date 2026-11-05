import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

const LINES = [
  { p: 0.05, label: '常见错 5%', c: '#15803d' },
  { p: 0.01, label: '偶发错 1%', c: '#2563eb' },
  { p: 0.003, label: '罕见错 0.3%', c: '#b45309' },
  { p: 0.001, label: '极罕见 0.1%', c: '#dc2626' },
];

const NS = [100, 300, 1000];
const detect = (p, n) => 1 - Math.pow(1 - p, n);
const needFor = (p) => Math.ceil(Math.log(0.05) / Math.log(1 - p));

const Centsize = ({ initialN = 300 }) => {
  const [wrapRef] = useInView();
  const [curN, setCurN] = useState(initialN);

  const X0 = 76;
  const X1 = 700;
  const Y0 = 258;
  const Y1 = 72;
  const NMIN = 20;
  const NMAX = 3000;
  const px = (n) => X0 + ((Math.log10(n) - Math.log10(NMIN)) / (Math.log10(NMAX) - Math.log10(NMIN))) * (X1 - X0);
  const py = (v) => Y0 - v * (Y0 - Y1);

  const curves = useMemo(
    () =>
      LINES.map((L) => {
        const pts = [];
        for (let i = 0; i <= 120; i++) {
          const n = Math.pow(10, Math.log10(NMIN) + ((Math.log10(NMAX) - Math.log10(NMIN)) * i) / 120);
          pts.push(`${i === 0 ? 'M' : 'L'}${px(n).toFixed(1)},${py(detect(L.p, n)).toFixed(1)}`);
        }
        return { ...L, d: pts.join(' '), vals: NS.map((n) => detect(L.p, n)) };
      }),
    []
  );

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">评测集能抓到多罕见的错</div>
        <div className="demo-hint">
          检出率是 1-(1-p)^n：缺陷越常见，越少的条数就能抓到。5% 的错 59 条就有 95% 概率抓住，而 0.3% 的错要 998 条、0.1% 的要 2995 条。
          这就是为什么对抗集和边界集不能靠随机抽样 —— 罕见问题必须由人指着去构造，随机抽根本抽不到。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 368" className="demo-svg" role="img" aria-label="评测集条数与缺陷检出率的关系">
          <defs>
            <clipPath id="cs-clip"><rect x="4" y="2" width="872" height="364" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cs-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">至少抓到一次的概率</text>
            <text x="40" y="46" fontSize="6.8" fill="#94a3b8">横轴评测集条数（对数），纵轴「这个缺陷被至少一条样本覆盖到」的概率</text>

            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{Math.round(v * 100)}%</text>
              </g>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[20, 50, 100, 300, 1000, 3000].map((n) => (
              <text key={n} x={px(n)} y={Y0 + 13} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{n}</text>
            ))}
            <text x={(X0 + X1) / 2} y={Y0 + 26} textAnchor="middle" fontSize="6.3" fill="#94a3b8">评测集条数</text>

            {/* 95% 目标线 */}
            <line x1={X0} y1={py(0.95)} x2={X1} y2={py(0.95)} stroke="#94a3b8" strokeDasharray="4 3" />
            <text x={X1 - 4} y={py(0.95) - 5} textAnchor="end" fontSize="6.2" fill="#64748b">95% 检出</text>

            {/* 当前条数竖线 */}
            <line x1={px(curN)} y1={Y1 - 6} x2={px(curN)} y2={Y0} stroke="#0f172a" strokeWidth="1.4" />
            <text x={px(curN)} y={Y1 - 12} textAnchor="middle" fontSize="6.6" fontWeight="700" fill="#0f172a">{curN} 条</text>

            {curves.map((L) => (
              <g key={L.label}>
                <path d={L.d} fill="none" stroke={L.c} strokeWidth="1.9" />
              </g>
            ))}

            {/* 交点圆点 */}
            {curves.map((L) => {
              const v = detect(L.p, curN);
              return <circle key={`d${L.label}`} cx={px(curN)} cy={py(v)} r="3.2" fill="#ffffff" stroke={L.c} strokeWidth="1.8" />;
            })}

            {/* 右侧读数表 */}
            <text x="742" y="66" fontSize="6.6" fontWeight="700" fill="#475569">当前 {curN} 条</text>
            {curves.map((L, i) => {
              const v = detect(L.p, curN);
              const y = 92 + i * 33;
              return (
                <g key={`r${L.label}`}>
                  <rect x="742" y={y - 14} width="118" height="28" rx="5" fill={v >= 0.95 ? '#f0fdf4' : v >= 0.6 ? '#fffbeb' : '#fef2f2'} />
                  <text x="750" y={y - 2} fontSize="6.3" fill="#475569">{L.label}</text>
                  <text x="854" y={y + 7} textAnchor="end" fontSize="7.4" fontWeight="700" fill={v >= 0.95 ? '#15803d' : v >= 0.6 ? '#b45309' : '#dc2626'}>
                    {Math.round(v * 1000) / 10}%
                  </text>
                </g>
              );
            })}

            {/* 结论 */}
            <rect x="40" y="288" width="816" height="70" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="288" width="4" height="70" rx="2" fill="#2563eb" />
            <text x="56" y="307" fontSize="7.6" fontWeight="700" fill="#0f172a">三档集不是按难度分，是按「想抓哪种缺陷」分</text>
            <text x="56" y="322" fontSize="6.6" fill="#475569">
              黄金集 100 条保主流程（5% 的错 59 条就够）；对抗集 120 条攒线上错例（1% 的错要 299 条，只能靠人工构造）；
              边界集 80 条守极端输入（0.3% 要 998 条，随机抽样无效）。
            </text>
            <text x="56" y="336" fontSize="6.6" fill="#475569">
              300 条全跑 45 万 token、约 ¥0.9；串行 9 分钟，并发 20 只要 30 秒 —— 门槛不在钱，在等待时间。
            </text>
            <text x="56" y="350" fontSize="6.4" fill="#94a3b8">
              想让 0.3% 的罕见错达到 95% 检出，需要 {needFor(0.003)} 条，是这个数量的 3 倍多。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>评测集条数</span>
        {NS.map((n) => (
          <button key={n} type="button" className={'demo-btn' + (curN === n ? ' primary' : '')} onClick={() => setCurN(n)}>
            {n}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          5% 的错抓到 {Math.round(detect(0.05, curN) * 1000) / 10}%
        </span>
      </div>

      <div className="demo-legend">
        {LINES.map((L) => (
          <span key={L.label}><i style={{ background: L.c }} />{L.label}</span>
        ))}
      </div>
    </div>
  );
};

export default Centsize;
