import React, { useState } from 'react';
import { useInView } from './svgkit';

const Phi = (z) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = 1 - d * t * (1.330274 * t ** 4 - 1.821256 * t ** 3 + 1.781478 * t ** 2 - 0.356538 * t + 0.319382);
  return z >= 0 ? p : 1 - p;
};

const METRICS = [
  { k: '句向量余弦', kap: 0.48, c: '#2563eb', note: '能容忍改写，但分不清「对」和「说得像」' },
  { k: 'ROUGE-L', kap: 0.41, c: '#7c3aed', note: '看词重叠，啰嗦但正确的答案反而高分' },
  { k: '精确匹配 EM', kap: 0.345, c: '#b45309', note: '只认字符串，换个说法就判错' },
  { k: 'BLEU', kap: 0.32, c: '#dc2626', note: '机器翻译出身，对开放式回答基本失效' },
];

// 最后一个阈值取负例分布的 95% 分位精确值，保证读数与正文的 24.1% / 5.0% 一致
const THS = [
  { v: 0.8, label: '0.80' },
  { v: 0.82, label: '0.82' },
  { v: 0.85, label: '0.85' },
  { v: 0.89514, label: '0.895' },
];
const POS = { mu: 0.86, sd: 0.05 };
const NEG = { mu: 0.78, sd: 0.07 };

const Metricmap = ({ initialIdx = 2, initialTh = 0.82 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);
  const [th, setTh] = useState(initialTh);
  const thLabel = (THS.find((x) => x.v === th) || { label: String(th) }).label;

  const cur = METRICS[idx] || METRICS[2];
  const tpr = 1 - Phi((th - POS.mu) / POS.sd);
  const fpr = 1 - Phi((th - NEG.mu) / NEG.sd);

  // 右侧分布图
  const DX0 = 512;
  const DX1 = 848;
  const DY0 = 236;
  const DY1 = 86;
  const VMIN = 0.64;
  const VMAX = 1.0;
  const dx = (v) => DX0 + ((v - VMIN) / (VMAX - VMIN)) * (DX1 - DX0);
  const dens = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
  const DMAX = 8.6;
  const dy = (v) => DY0 - (v / DMAX) * (DY0 - DY1);

  const bell = (m, s) => {
    const pts = [];
    for (let i = 0; i <= 100; i++) {
      const x = VMIN + ((VMAX - VMIN) * i) / 100;
      pts.push(`${i === 0 ? 'M' : 'L'}${dx(x).toFixed(1)},${dy(dens(x, m, s)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">自动指标测的是「像不像」，不是「对不对」</div>
        <div className="demo-hint">
          左边四种指标与人工判断的 kappa 都在 0.3 到 0.5 之间 —— 只能算弱一致。右边说明了向量相似度为什么也不行：
          语义等价那批是 0.86±0.05，字面像但意思不同那批是 0.78±0.07，两个分布重叠太多。切到 0.895 能把误判压到 5%，
          但只有 24.1% 的正确回答能过 —— 任何单一阈值都不好用。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="自动指标与人工判断的一致性">
          <defs>
            <clipPath id="mm-clip"><rect x="4" y="2" width="872" height="396" rx="12" /></clipPath>
            <clipPath id="mm-pos"><path d={`${bell(POS.mu, POS.sd)} L${dx(VMAX)},${DY0} L${dx(VMIN)},${DY0} Z`} /></clipPath>
            <clipPath id="mm-neg"><path d={`${bell(NEG.mu, NEG.sd)} L${dx(VMAX)},${DY0} L${dx(VMIN)},${DY0} Z`} /></clipPath>
          </defs>
          <g clipPath="url(#mm-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">与人工判断的一致性（kappa）</text>
            <text x="40" y="46" fontSize="6.8" fill="#94a3b8">0.4 以下算差，0.6 才算能用</text>

            {METRICS.map((m, i) => {
              const y = 74 + i * 46;
              const on = i === idx;
              const w = Math.max((m.kap / 0.6) * 300, 6);
              return (
                <g key={m.k}>
                  <rect x="40" y={y} width="404" height="38" rx="6" fill={on ? '#f8fafc' : '#ffffff'} stroke={on ? m.c : '#e2e8f0'} strokeWidth={on ? 1.3 : 1} />
                  <text x="52" y={y + 15} fontSize="6.9" fontWeight={on ? 700 : 500} fill={on ? m.c : '#475569'}>{m.k}</text>
                  <rect x="52" y={y + 21} width={w} height="7" rx="3.5" fill={m.c} fillOpacity={on ? 0.85 : 0.3} />
                  <text x={52 + w + 8} y={y + 27} fontSize="6.8" fontWeight={700} fill={on ? m.c : '#94a3b8'}>{m.kap}</text>
                  {on && <text x="432" y={y + 15} textAnchor="end" fontSize="6.2" fill="#94a3b8">当前</text>}
                </g>
              );
            })}

            {/* 弱一致分区 */}
            <rect x={40} y="266" width="404" height="20" rx="4" fill="#fef2f2" />
            <text x="52" y="280" fontSize="6.3" fill="#dc2626">四种都落在「弱一致」区（&lt;0.4 到 0.5），没有一种能当尺子用</text>

            {/* 右侧两分布 */}
            <text x={DX0} y="66" fontSize="7.6" fontWeight="700" fill="#0f172a">向量相似度的两批样本</text>

            {[0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0].map((v) => (
              <g key={v}>
                <line x1={dx(v)} y1={DY1} x2={dx(v)} y2={DY0} stroke="#f8fafc" />
                <text x={dx(v)} y={DY0 + 12} textAnchor="middle" fontSize="6.1" fill="#94a3b8">{v.toFixed(2)}</text>
              </g>
            ))}
            <line x1={DX0} y1={DY0} x2={DX1} y2={DY0} stroke="#cbd5e1" />

            {/* 阈值右侧的高亮（被接受） */}
            <rect x={dx(th)} y={DY1 - 4} width={DX1 - dx(th)} height={DY0 - DY1 + 4} fill="#2563eb" fillOpacity="0.035" />

            <path d={bell(NEG.mu, NEG.sd)} fill="#f59e0b" fillOpacity="0.28" />
            <path d={bell(POS.mu, POS.sd)} fill="#2563eb" fillOpacity="0.24" />
            <path d={bell(NEG.mu, NEG.sd)} fill="none" stroke="#d97706" strokeWidth="1.4" />
            <path d={bell(POS.mu, POS.sd)} fill="none" stroke="#2563eb" strokeWidth="1.4" />

            <text x={dx(NEG.mu)} y={dy(dens(NEG.mu, NEG.mu, NEG.sd)) - 6} textAnchor="middle" fontSize="6.3" fill="#b45309">难负例 0.78</text>
            <text x={dx(POS.mu)} y={dy(dens(POS.mu, POS.mu, POS.sd)) - 6} textAnchor="middle" fontSize="6.3" fill="#2563eb">语义等价 0.86</text>

            {/* 阈值线 */}
            <line x1={dx(th)} y1={DY1 - 8} x2={dx(th)} y2={DY0} stroke="#0f172a" strokeWidth="1.6" strokeDasharray="4 3" />
            <text x={dx(th)} y={DY1 - 14} textAnchor="middle" fontSize="6.6" fontWeight="700" fill="#0f172a">阈值 {thLabel}</text>

            {/* 读数 */}
            <rect x={DX0} y="262" width="336" height="54" rx="7" fill="#f8fafc" stroke="#e2e8f0" />
            <text x={DX0 + 12} y="280" fontSize="6.4" fill="#64748b">正例通过（正确回答被认可）</text>
            <text x={DX1 - 12} y="281" textAnchor="end" fontSize="8.6" fontWeight="700" fill={tpr < 0.5 ? '#dc2626' : '#15803d'}>{Math.round(tpr * 1000) / 10}%</text>
            <text x={DX0 + 12} y="299" fontSize="6.4" fill="#64748b">负例误判（错的说成对的）</text>
            <text x={DX1 - 12} y="300" textAnchor="end" fontSize="8.6" fontWeight="700" fill={fpr > 0.1 ? '#dc2626' : '#b45309'}>{Math.round(fpr * 1000) / 10}%</text>
            <text x={DX0 + 12} y="312" fontSize="6.2" fill="#94a3b8">AUC 0.824（与阈值无关，看着还行）</text>

            {/* 结论 */}
            <rect x="40" y="302" width="404" height="86" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="302" width="4" height="86" rx="2" fill={cur.c} />
            <text x="56" y="320" fontSize="7.4" fontWeight="700" fill={cur.c}>{cur.k}：kappa {cur.kap}</text>
            <text x="56" y="335" fontSize="6.5" fill="#475569">{cur.note}</text>
            <text x="56" y="352" fontSize="6.5" fill="#475569">
              正确用法是双阈值筛：&gt;0.92 判对、&lt;0.75 判错，中间 20%–30% 交 Judge。
            </text>
            <text x="56" y="368" fontSize="6.5" fill="#475569">
              向量指标最隐蔽的坑：它奖励「像参考答案」，而参考答案是一种风格 —— 学会说套话分数就上去了。
            </text>
            <text x="56" y="382" fontSize="6.3" fill="#94a3b8">别用相似度做趋势判断。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>指标</span>
        {METRICS.map((m, i) => (
          <button key={m.k} type="button" className={'demo-btn' + (idx === i ? ' primary' : '')} onClick={() => setIdx(i)}>
            {m.k}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>阈值</span>
        {THS.map((t) => (
          <button key={t.label} type="button" className={'demo-btn' + (th === t.v ? ' primary' : '')} onClick={() => setTh(t.v)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />语义正确的回答</span>
        <span><i style={{ background: '#d97706' }} />字面像但意思错的</span>
        <span>阈值右边 = 判为正确</span>
      </div>
    </div>
  );
};

export default Metricmap;
