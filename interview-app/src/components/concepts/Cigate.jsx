import React, { useState } from 'react';
import { useInView } from './svgkit';

const CFG = [
  { n: 300, th: 2, fpr: 17.2, tpr: 68.2, cost: 0.9, label: '300 条 · 阈值 2 点' },
  { n: 300, th: 4, fpr: 2.9, tpr: 31.8, cost: 0.9, label: '300 条 · 阈值 4 点' },
  { n: 1200, th: 2, fpr: 2.9, tpr: 82.8, cost: 3.6, label: '1200 条 · 阈值 2 点' },
  { n: 1200, th: 4, fpr: 0.04, tpr: 17.2, cost: 3.6, label: '1200 条 · 阈值 4 点' },
];

const Cigate = ({ initialCfg = 0 }) => {
  const [wrapRef] = useInView();
  const [cfg, setCfg] = useState(initialCfg);

  const X0 = 82;
  const X1 = 640;
  const Y0 = 276;
  const Y1 = 62;
  const FMIN = 0.03;
  const FMAX = 30;
  const px = (v) => X0 + ((Math.log10(v) - Math.log10(FMIN)) / (Math.log10(FMAX) - Math.log10(FMIN))) * (X1 - X0);
  const py = (v) => Y0 - (v / 100) * (Y0 - Y1);

  const cur = CFG[cfg];
  const A = CFG[0];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">门禁的两个指标，只有加样本才能同时变好</div>
        <div className="demo-hint">
          横轴是误报率（越左越好），纵轴是真实退化 3 个点时的检出率（越高越好）。从「300 条 / 2 点」出发有两条路：
          抬阈值能治误报，但检出率掉到 31.8%；加大样本到 1200 条，误报 2.9% 而检出率升到 82.8% —— 两个指标同时改善，这是调阈值做不到的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 384" className="demo-svg" role="img" aria-label="门禁配置的误报率与检出率权衡">
          <defs>
            <clipPath id="cg-clip"><rect x="4" y="2" width="872" height="380" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cg-clip)">
            <text x="40" y="28" fontSize="8.5" fontWeight="700" fill="#0f172a">误报 vs 检出：四种配置落在哪</text>
            <text x="40" y="44" fontSize="6.8" fill="#94a3b8">真实退化固定 3 个点、基线 84%；横轴误报率（对数，越左越好），纵轴检出率（越高越好）</text>

            {/* 理想区 */}
            <rect x={X0} y={Y1} width={px(3) - X0} height={py(70) - Y1} fill="#f0fdf4" />
            <text x={X0 + 8} y={Y1 + 14} fontSize="6.3" fill="#15803d">理想区：误报 &lt;3% 且检出 &gt;70%</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.2" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[0.05, 0.3, 2, 10, 30].map((v) => (
              <text key={v} x={px(v)} y={Y0 + 13} textAnchor="middle" fontSize="6.2" fill="#94a3b8">{v}%</text>
            ))}

            {/* 两条路径 */}
            <line x1={px(A.fpr)} y1={py(A.tpr)} x2={px(CFG[1].fpr)} y2={py(CFG[1].tpr)} stroke="#dc2626" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x={px(CFG[1].fpr) + 10} y={py((A.tpr + CFG[1].tpr) / 2)} fontSize="6.2" fill="#dc2626">抬阈值：误报降了，检出也塌了</text>
            <line x1={px(A.fpr)} y1={py(A.tpr)} x2={px(CFG[2].fpr)} y2={py(CFG[2].tpr)} stroke="#15803d" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x={px(CFG[2].fpr) + 40} y={py((A.tpr + CFG[2].tpr) / 2) + 20} fontSize="6.2" fill="#15803d">加样本：误报不变差，检出大涨</text>

            {CFG.map((c, i) => {
              const on = i === cfg;
              return (
                <g key={c.label}>
                  <circle cx={px(c.fpr)} cy={py(c.tpr)} r={on ? 6 : 4.2} fill={on ? '#0f172a' : '#ffffff'} stroke={on ? '#0f172a' : '#94a3b8'} strokeWidth="1.6" />
                  <text
                    x={px(c.fpr) + (i === 1 || i === 3 ? -12 : 12)}
                    y={py(c.tpr) + 3}
                    textAnchor={i === 1 || i === 3 ? 'end' : 'start'}
                    fontSize={on ? 7 : 6.3}
                    fontWeight={on ? 700 : 500}
                    fill={on ? '#0f172a' : '#64748b'}
                  >
                    {c.n}·{c.th}点
                  </text>
                </g>
              );
            })}

            {/* 右侧读数 */}
            <rect x="662" y="60" width="178" height="86" rx="9" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.4" />
            <text x="678" y="79" fontSize="6.6" fontWeight="700" fill="#0f172a">{cur.label}</text>
            <text x="678" y="98" fontSize="6.2" fill="#64748b">误报率</text>
            <text x="826" y="99" textAnchor="end" fontSize="9" fontWeight="700" fill={cur.fpr > 5 ? '#dc2626' : '#15803d'}>{cur.fpr}%</text>
            <text x="678" y="114" fontSize="6.2" fill="#64748b">检出率</text>
            <text x="826" y="115" textAnchor="end" fontSize="9" fontWeight="700" fill={cur.tpr > 70 ? '#15803d' : '#b45309'}>{cur.tpr}%</text>
            <text x="678" y="132" fontSize="6.2" fill="#94a3b8">单次评测 ¥{cur.cost}</text>

            <rect x="662" y="156" width="178" height="70" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="678" y="174" fontSize="6.4" fill="#64748b">每天 8 次改动的成本</text>
            <text x="678" y="190" fontSize="6.4" fill="#475569">评测 ¥{(cur.cost * 8).toFixed(1)}</text>
            <text x="678" y="204" fontSize="6.4" fill="#475569">假警报排查 ¥{Math.round(8 * (cur.fpr / 100) * 66.7)}</text>
            <text x="678" y="218" fontSize="6.6" fontWeight="700" fill="#0f172a">合计 ¥{(cur.cost * 8 + 8 * (cur.fpr / 100) * 66.7).toFixed(0)}/天</text>

            <rect x="662" y="236" width="178" height="54" rx="9" fill="#fffbeb" stroke="#fde68a" />
            <text x="678" y="253" fontSize="6.3" fill="#475569">一次假警报排查 20 分钟</text>
            <text x="678" y="266" fontSize="6.3" fill="#475569">按 ¥200/小时 = ¥66.7</text>
            <text x="678" y="281" fontSize="6.3" fontWeight="700" fill="#b45309">比多跑 900 条贵得多</text>

            {/* 结论 */}
            <rect x="40" y="300" width="800" height="74" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="300" width="4" height="74" rx="2" fill="#2563eb" />
            <text x="56" y="318" fontSize="7.4" fontWeight="700" fill="#0f172a">四种配置的真相</text>
            <text x="56" y="333" fontSize="6.5" fill="#475569">
              300/2 点：误报 17.2%、检出 68.2% —— 看着灵敏，但改六次误拦一次，团队三周内就会绕过门禁。
            </text>
            <text x="56" y="346" fontSize="6.5" fill="#475569">
              300/4 点：误报压到 2.9%，检出掉到 31.8% —— 治了误报，却漏掉三分之二的真退化，门禁变成装饰品。
            </text>
            <text x="56" y="359" fontSize="6.5" fill="#475569">
              1200/2 点：误报 2.9%、检出 82.8% —— 唯一同时可用的配置，而且总成本（¥44/天）比 300 条（¥99/天）更低。
            </text>
            <text x="56" y="371" fontSize="6.3" fill="#94a3b8">想同时改善误报和漏报，只有增加信息量这一个办法 —— 调阈值只是在噪声分布上挪判定线。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>配置</span>
        {CFG.map((c, i) => (
          <button key={c.label} type="button" className={'demo-btn' + (cfg === i ? ' primary' : '')} onClick={() => setCfg(i)}>
            {c.n}/{c.th}点
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          误报 {cur.fpr}% · 检出 {cur.tpr}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />理想区</span>
        <span><i style={{ background: '#dc2626' }} />抬阈值那条路</span>
        <span><i style={{ background: '#0f172a' }} />当前配置</span>
      </div>
    </div>
  );
};

export default Cigate;
