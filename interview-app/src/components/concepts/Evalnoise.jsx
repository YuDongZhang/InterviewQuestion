import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

// 两次独立跑的差值分布：sd = sqrt(2*p(1-p)/n)
const P = 0.84;
const NS = [
  { n: 100, label: '100 条', c: '#94a3b8' },
  { n: 300, label: '300 条', c: '#2563eb' },
  { n: 1000, label: '1000 条', c: '#15803d' },
];

const Phi = (z) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = 1 - d * t * (1.330274 * t ** 4 - 1.821256 * t ** 3 + 1.781478 * t ** 2 - 0.356538 * t + 0.319382);
  return z >= 0 ? p : 1 - p;
};

const stats = (n) => {
  const se = Math.sqrt((P * (1 - P)) / n);
  const sdDiff = se * Math.SQRT2;
  return {
    ...NS.find((x) => x.n === n),
    ci: 1.96 * se * 100,
    sd: sdDiff * 100,
    p3: 2 * (1 - Phi(0.03 / sdDiff)),
  };
};

const Evalnoise = ({ initialIdx = 1 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);

  const rows = useMemo(() => NS.map((x) => stats(x.n)), []);
  const cur = rows[idx] || rows[1];

  const X0 = 52;
  const X1 = 636;
  const Y0 = 268;
  const Y1 = 78;
  const XMIN = -11;
  const XMAX = 11;
  const px = (v) => X0 + ((v - XMIN) / (XMAX - XMIN)) * (X1 - X0);
  const YMAX = 0.27;
  const py = (v) => Y0 - (v / YMAX) * (Y0 - Y1);

  const curve = (sd) => {
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const x = XMIN + ((XMAX - XMIN) * i) / 120;
      const d = Math.exp(-(x * x) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
      pts.push(`${i === 0 ? 'M' : 'L'}${px(x).toFixed(1)},${py(d).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">什么都不改，跑两次能差多少</div>
        <div className="demo-hint">
          曲线是「同一套评测集、什么都没改、独立跑两次」的差值分布。中间的红色区域是 ±3 个点 —— 落在里面就意味着这次「提升」和噪声分不开。
          300 条时红色区域盖住了 31.6% 的面积，也就是三次里有一次会看到假的 3 点提升；拉到 1000 条才降到 6.7%。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="不同评测集条数下两次测量差值的分布">
          <defs>
            <clipPath id="en-clip"><rect x="4" y="2" width="872" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#en-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">两次测量的差值分布（通过率 84%）</text>
            <text x="40" y="46" fontSize="6.8" fill="#94a3b8">横轴：第二遍减第一遍的百分点差　纵轴：出现概率密度</text>

            <line x1={X0} y1={Y1} x2={X0} y2={Y0} stroke="#e2e8f0" />
            <text x={X0 - 6} y={Y1 + 4} textAnchor="end" fontSize="6.2" fill="#94a3b8">概率</text>
            <text x={X0 + 4} y={Y1 + 4} fontSize="6.2" fill="#94a3b8">↑</text>

            {/* ±3 点区域 */}
            <rect x={px(-3)} y={Y1} width={px(3) - px(-3)} height={Y0 - Y1} fill="#fef2f2" />
            <line x1={px(-3)} y1={Y1} x2={px(-3)} y2={Y0} stroke="#fca5a5" strokeDasharray="3 3" />
            <line x1={px(3)} y1={Y1} x2={px(3)} y2={Y0} stroke="#fca5a5" strokeDasharray="3 3" />
            <text x={px(3) + 6} y={Y1 + 12} fontSize="6.4" fill="#dc2626">±3 点 = 业务最小可感知差异</text>

            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[-10, -5, 0, 5, 10].map((v) => (
              <text key={v} x={px(v)} y={Y0 + 13} textAnchor="middle" fontSize="6.3" fill="#94a3b8">
                {v > 0 ? `+${v}` : v}
              </text>
            ))}

            {[...rows].sort((a2, b2) => (a2 === cur ? 1 : b2 === cur ? -1 : 0)).map((r) => {
              const on = r === cur;
              return (
                <g key={r.n} opacity={on ? 1 : 0.55}>
                  <path d={curve(r.sd)} fill="none" stroke={r.c} strokeWidth={on ? 2.2 : 1.3} />
                  {on && (
                    <path d={`${curve(r.sd)} L${px(XMAX)},${Y0} L${px(XMIN)},${Y0} Z`} fill={r.c} fillOpacity="0.07" />
                  )}
                </g>
              );
            })}

            {/* 曲线末端标签 */}

            {/* 右侧读数 */}
            {rows.map((r, i) => {
              const y = 62 + i * 74;
              const on = i === idx;
              return (
                <g key={`c${r.n}`}>
                  <rect x="660" y={y} width="196" height="66" rx="8" fill={on ? '#ffffff' : '#f8fafc'} stroke={on ? r.c : '#e2e8f0'} strokeWidth={on ? 1.4 : 1} />
                  <text x="674" y={y + 16} fontSize="7.4" fontWeight="700" fill={on ? r.c : '#64748b'}>{r.label}</text>
                  <text x="674" y={y + 31} fontSize="6.3" fill="#64748b">单次 95% CI ±{r.ci.toFixed(1)} 点</text>
                  <text x="674" y={y + 43} fontSize="6.3" fill="#64748b">两次差值 sd {r.sd.toFixed(2)} 点</text>
                  <text x="674" y={y + 58} fontSize="6.6" fontWeight="700" fill={r.p3 > 0.15 ? '#dc2626' : '#15803d'}>
                    纯噪声造出 ≥3 点差 {Math.round(r.p3 * 1000) / 10}%
                  </text>
                </g>
              );
            })}

            {/* 结论条 */}
            <rect x="40" y="288" width="816" height="68" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="288" width="4" height="68" rx="2" fill={cur.p3 > 0.15 ? '#dc2626' : '#15803d'} />
            <text x="56" y="307" fontSize="7.8" fontWeight="700" fill="#0f172a">
              选 {cur.label}：{Math.round(cur.p3 * 1000) / 10}% 的「提升」是纯噪声（300 条时这个数是 31.6%）
            </text>
            <text x="56" y="322" fontSize="6.6" fill="#475569">
              要可靠检出真实的 +3 点（power 80%），非配对设计需要每组 2345 条；配对设计 ρ=0.85 时等效样本量放大 3.6 倍。
            </text>
            <text x="56" y="335" fontSize="6.6" fill="#475569">
              单题结果的方差里 91.1% 来自「这题本身难不难」，只有 8.9% 是模型真随机 —— 所以配对能省掉大部分噪声。
            </text>
            <text x="56" y="348" fontSize="6.4" fill="#94a3b8">
              推论：任何小于 2 倍 CI 的「提升」都不该单独作为上线依据。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>评测集条数</span>
        {NS.map((x, i) => (
          <button key={x.n} type="button" className={'demo-btn' + (idx === i ? ' primary' : '')} onClick={() => setIdx(i)}>
            {x.label}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto', color: cur.p3 > 0.15 ? '#b91c1c' : undefined }}>
          ±{cur.ci.toFixed(1)} 点
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dc2626' }} />±3 点（业务最小可感知差异）</span>
        <span><i style={{ background: '#2563eb' }} />当前样本量</span>
        <span>差值越大越不像噪声</span>
      </div>
    </div>
  );
};

export default Evalnoise;
