import React, { useState } from 'react';
import { useInView } from './svgkit';

// 四档模型的实测坐标（质量 / 单次成本 / p95）
const TIERS = [
  { k: '规则模板', q: 62.0, c: 0.0002, p95: 120, col: '#94a3b8' },
  { k: '小模型直答', q: 84.6, c: 0.011, p95: 900, col: '#059669' },
  { k: '小模型+检索', q: 88.1, c: 0.019, p95: 1400, col: '#0ea5e9' },
  { k: '大模型直答', q: 91.2, c: 0.086, p95: 3200, col: '#7c3aed' },
];
const REQ_PER_MONTH = 900000;
const CX0 = 78;
const CX1 = 630;
const CY0 = 300;
const CY1 = 62;
const COST_MAX = 0.09;

// 固定比例混合：s 给大模型，剩下的按 25/60/15 分给小模型+检索 / 小模型 / 规则
const mixAt = (share) => {
  const s = share / 100;
  const r = 1 - s;
  const w = [
    { k: '大模型直答', w: s },
    { k: '小模型+检索', w: r * 0.25 },
    { k: '小模型直答', w: r * 0.6 },
    { k: '规则模板', w: r * 0.15 },
  ];
  const q = w.reduce((a, x) => a + TIERS.find((t) => t.k === x.k).q * x.w, 0);
  const c = w.reduce((a, x) => a + TIERS.find((t) => t.k === x.k).c * x.w, 0);
  const p = w.reduce((a, x) => a + TIERS.find((t) => t.k === x.k).p95 * x.w, 0);
  return { w, q, c, p };
};

const Tierroute = ({ initialShare = 30 }) => {
  const [wrapRef] = useInView();
  const [share, setShare] = useState(initialShare);

  const cur = mixAt(share);
  const base = mixAt(0);
  const full = mixAt(100);
  const px = (c) => CX0 + (Math.min(c, COST_MAX) / COST_MAX) * (CX1 - CX0);
  const py = (q) => CY0 - ((q - 60) / 32) * (CY0 - CY1);

  const line = `M${px(base.c)},${py(base.q)} L${px(full.c)},${py(full.q)}`;
  const perPoint = full.q - cur.q > 0.01 ? ((full.c - cur.c) / (full.q - cur.q)) * 100 : 0;
  const pcts = (() => {
    const raw = cur.w.map((m) => m.w * 100);
    const fl = raw.map(Math.floor);
    let diff = 100 - fl.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
    let k = 0;
    while (diff > 0) { fl[order[k % 4][1]] += 1; diff -= 1; k += 1; }
    return fl;
  })();
  const month = cur.c * REQ_PER_MONTH;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">质量、延迟、成本：混法决定斜率</div>
        <div className="demo-hint">
          横轴单次成本，纵轴质量。固定比例混合画出来就是一条直线 —— 每提升 1 个点，价格恒定为 ¥0.0082，不存在「拐点」可以白捡。所以决策不是找最优点，而是先定质量底线，再顺着直线读横轴。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="质量与成本的兑换直线">
          <defs>
            <clipPath id="tr-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#tr-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">四档模型的兑换线：直线意味着每点质量的价格是常数</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">纵轴任务通过率（%），横轴单次请求成本（¥）——同一个 prompt 换模型档位，就是沿这条线走</text>

            {[60, 70, 80, 90].map((q) => (
              <g key={q}>
                <line x1={CX0} y1={py(q)} x2={CX1} y2={py(q)} stroke="#f1f5f9" />
                <text x={CX0 - 6} y={py(q) + 2.5} textAnchor="end" fontSize="6.2" fill="#94a3b8">{q}</text>
              </g>
            ))}
            {[0, 0.02, 0.04, 0.06, 0.08].map((c) => (
              <text key={c} x={px(c)} y={CY0 + 13} textAnchor="middle" fontSize="6.2" fill="#94a3b8">{c.toFixed(2)}</text>
            ))}
            <line x1={CX0} y1={CY0} x2={CX1} y2={CY0} stroke="#cbd5e1" />
            <text x={CX1} y={CY0 + 25} textAnchor="end" fontSize="6.1" fill="#94a3b8">¥ / 次</text>

            <path d={line} fill="none" stroke="#c4b5fd" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
            <path d={line} fill="none" stroke="#7c3aed" strokeWidth="1.6" />
            <rect x={px(0.028)} y={py(81.6) - 10} width="118" height="16" rx="4" fill="#f5f3ff" stroke="#ddd6fe" />
            <text x={px(0.028) + 6} y={py(81.6) + 1} fontSize="6.1" fontWeight="700" fill="#6d28d9">斜率恒定 ¥0.0082 / 点</text>

            {/* 当前点 */}
            <line x1={px(cur.c)} y1={py(cur.q)} x2={px(cur.c)} y2={CY0} stroke="#dc2626" strokeWidth="0.9" strokeDasharray="3 3" />
            <line x1={px(cur.c)} y1={py(cur.q)} x2={CX0} y2={py(cur.q)} stroke="#dc2626" strokeWidth="0.9" strokeDasharray="3 3" />
            <circle cx={px(cur.c)} cy={py(cur.q)} r="5.4" fill="#dc2626" />
            <text x={px(cur.c) + 10} y={py(cur.q) + 18} fontSize="6.6" fontWeight="700" fill="#dc2626" stroke="#ffffff" strokeWidth="2.4" paintOrder="stroke">
              {cur.q.toFixed(1)} 分 · ¥{cur.c.toFixed(4)}/次
            </text>

            {/* 两端参考 */}
            <circle cx={px(base.c)} cy={py(base.q)} r="3" fill="#ffffff" stroke="#059669" strokeWidth="1.6" />
            <text x={px(base.c) - 4} y={py(base.q) + 13} textAnchor="middle" fontSize="5.9" fill="#059669">全小模型混合 82.1</text>
            <circle cx={px(full.c)} cy={py(full.q)} r="3" fill="#ffffff" stroke="#7c3aed" strokeWidth="1.6" />
            <text x={px(full.c) - 6} y={py(full.q) - 8} textAnchor="end" fontSize="5.9" fill="#7c3aed">全大模型 91.2</text>

            {/* 右栏 */}
            <rect x="660" y="60" width="182" height="82" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="672" y="76" fontSize="6" fill="#94a3b8">加权质量</text>
            <text x="672" y="99" fontSize="16" fontWeight="700" fill="#0f172a">{cur.q.toFixed(1)}</text>
            <text x="734" y="99" fontSize="6.2" fill="#94a3b8">/ 91.2</text>
            <text x="672" y="116" fontSize="6" fill="#64748b">加权 p95 {Math.round(cur.p)}ms</text>
            <text x="672" y="131" fontSize="6" fill="#64748b">月成本 ¥{Math.round(month).toLocaleString()}</text>

            <rect x="660" y="152" width="182" height="80" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="672" y="168" fontSize="6" fontWeight="700" fill="#0f172a">路由比例</text>
            {pcts.map((v, i) => {
              const t = TIERS.find((x) => x.k === cur.w[i].k);
              return (
                <g key={t.k}>
                  <rect x="672" y={176 + i * 13} width={Math.max(1, cur.w[i].w * 128)} height="8" rx="3" fill={t.col} />
                  <text x="828" y={183 + i * 13} textAnchor="end" fontSize="5.6" fill="#64748b">{v}%</text>
                </g>
              );
            })}

            <rect x="660" y="242" width="182" height="56" rx="8" fill="#fef2f2" stroke="#fecaca" />
            <text x="672" y="258" fontSize="6" fontWeight="700" fill="#b91c1c">还差多少</text>
            <text x="672" y="273" fontSize="5.8" fill="#7f1d1d">
              到满分还差 {(91.2 - cur.q).toFixed(1)} 点，要再多花 ¥{((full.c - cur.c) * 100).toFixed(2)} / 百次
            </text>
            <text x="672" y="286" fontSize="5.8" fill="#7f1d1d">每点 ¥{perPoint.toFixed(4)}，全程不涨</text>

            <rect x="40" y="322" width="800" height="34" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="322" width="4" height="34" rx="2" fill="#7c3aed" />
            <text x="56" y="343" fontSize="6.3" fill="#475569">
              直线是「按固定比例分」的必然结果。想要让曲线弯起来，只有一条路：按题目难度分配 —— 把大模型留给真正需要它的那批请求，同样的钱能买到更多点。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>大模型占比</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={share}
          onChange={(e) => setShare(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="大模型占比"
        />
        <span className="demo-readout">{share}%</span>
        <button type="button" className={'demo-btn' + (share === 0 ? ' primary' : '')} onClick={() => setShare(0)}>0%</button>
        <button type="button" className={'demo-btn' + (share === 30 ? ' primary' : '')} onClick={() => setShare(30)}>30%</button>
        <button type="button" className={'demo-btn' + (share === 100 ? ' primary' : '')} onClick={() => setShare(100)}>100%</button>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>¥{month.toFixed(0)} / 月</span>
      </div>

      <div className="demo-legend">
        {TIERS.map((t) => (
          <span key={t.k}><i style={{ background: t.col }} />{t.k}</span>
        ))}
        <span>红点 = 当前混合</span>
      </div>
    </div>
  );
};

export default Tierroute;
