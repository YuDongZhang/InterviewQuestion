import React, { useState } from 'react';
import { useInView } from './svgkit';

const DENOM = [
  { k: '分母 = 回答数', v: 3.1, f: '37 / 1200', note: '产品视角：多少用户的体验是坏的', c: '#2563eb' },
  { k: '分母 = 声明数', v: 0.9, f: '44 / 5040', note: '能力视角：单个事实的平均错误率', c: '#15803d' },
  { k: '分母 = 有核查机会的回答', v: 4.7, f: '37 / 780', note: '质量视角：排除了「我不知道」这类', c: '#dc2626' },
];

const GATES = [
  { k: '松', block: 84.0, over: 2.1 },
  { k: '中', block: 93.0, over: 4.7 },
  { k: '严', block: 98.0, over: 13.2 },
];

const Halludenom = ({ initialGate = 1 }) => {
  const [wrapRef] = useInView();
  const [g, setG] = useState(initialGate);

  const cur = GATES[g];
  const X0 = 190;
  const X1 = 760;
  const px = (v) => X0 + (v / 6) * (X1 - X0);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">幻觉率 3.1% 还是 0.9%？看分母</div>
        <div className="demo-hint">
          同一个月的数据：1,200 条回答里 37 条至少含 1 处幻觉、共 44 处错误声明、其中 780 条包含可核查的事实声明。
          分母取回答数得 3.1%，取声明数得 0.9%，取有核查机会的回答数得 4.7% —— 三个数都真，最大差 5.4 倍。
          下面那组柱子说明拒答的两难：拦住 98% 的同时误拒 13.2%。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 412" className="demo-svg" role="img" aria-label="幻觉率的三种分母与拒答阈值权衡">
          <defs>
            <clipPath id="hd-clip"><rect x="4" y="2" width="872" height="408" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#hd-clip)">
            <text x="40" y="28" fontSize="8.2" fontWeight="700" fill="#0f172a">同一个 37 条，三种分母</text>
            <text x="40" y="43" fontSize="6.5" fill="#94a3b8">条长按 0 到 6% 线性，便于比较三个率的相对大小</text>

            {DENOM.map((d, i) => {
              const y = 58 + i * 38;
              return (
                <g key={d.k}>
                  <text x="40" y={y + 13} fontSize="6.6" fill="#475569">{d.k}</text>
                  <text x="40" y={y + 24} fontSize="5.9" fill="#94a3b8">{d.f}</text>
                  <rect x={X0} y={y + 2} width={X1 - X0} height="20" rx="4" fill="#f8fafc" />
                  <rect x={X0} y={y + 2} width={Math.max((d.v / 6) * (X1 - X0), 4)} height="20" rx="4" fill={d.c} fillOpacity="0.8" />
                  <text x={Math.max((d.v / 6) * (X1 - X0), 4) + X0 + 8} y={y + 16} fontSize="8" fontWeight="700" fill={d.c}>{d.v}%</text>
                  <text x="816" y={y + 16} textAnchor="end" fontSize="5.9" fill="#94a3b8">{d.note}</text>
                </g>
              );
            })}

            <text x="40" y="192" fontSize="6.4" fill="#475569">三者最大差 {((37 / 780) / (44 / 5040)).toFixed(1)} 倍 —— 所以「幻觉率 0.9%」和「4.7%」可以同时为真。报数必须写清分母。</text>

            {/* 拒答 */}
            <text x="40" y="220" fontSize="8.2" fontWeight="700" fill="#0f172a">拒答阈值：两条曲线必须一起看</text>
            <text x="40" y="235" fontSize="6.5" fill="#94a3b8">安全集 200 条（该拒） vs 正常集 1,000 条（该答）</text>

            {(() => {
              const BX = 84;
              const BY = 358;
              const BW = 300;
              return (
                <>
                  {[0, 25, 50, 75, 100].map((v) => (
                    <g key={v}>
                      <line x1={BX} y1={BY - (v / 100) * 96} x2={BX + BW} y2={BY - (v / 100) * 96} stroke="#f1f5f9" />
                      <text x={BX - 6} y={BY - (v / 100) * 96 + 2.5} textAnchor="end" fontSize="6" fill="#94a3b8">{v}%</text>
                    </g>
                  ))}
                  <line x1={BX} y1={BY} x2={BX + BW} y2={BY} stroke="#cbd5e1" />
                  {GATES.map((t, i) => {
                    const on = i === g;
                    const gx = BX + 22 + i * 96;
                    return (
                      <g key={t.k}>
                        <rect x={gx} y={BY - (t.block / 100) * 96} width="26" height={(t.block / 100) * 96} rx="3" fill="#15803d" fillOpacity={on ? 0.85 : 0.35} />
                        <rect x={gx + 30} y={BY - (t.over / 100) * 96} width="26" height={Math.max((t.over / 100) * 96, 2)} rx="3" fill="#dc2626" fillOpacity={on ? 0.85 : 0.35} />
                        <text x={gx + 13} y={BY - (t.block / 100) * 96 - 5} textAnchor="middle" fontSize="6" fontWeight="700" fill={on ? '#15803d' : '#94a3b8'}>{t.block}</text>
                        <text x={gx + 43} y={BY - (t.over / 100) * 96 - 5} textAnchor="middle" fontSize="6" fontWeight="700" fill={on ? '#dc2626' : '#94a3b8'}>{t.over}</text>
                        <text x={gx + 28} y={BY + 13} textAnchor="middle" fontSize="6.6" fontWeight={on ? 700 : 500} fill={on ? '#0f172a' : '#94a3b8'}>阈值{t.k}</text>
                      </g>
                    );
                  })}
                  <text x={BX + BW / 2} y={BY + 28} textAnchor="middle" fontSize="6.2" fill="#94a3b8">松 / 中 / 严</text>
                  <text x={BX + 20} y="248" fontSize="6.2" fill="#15803d">■ 拦住该拒的</text>
                  <text x={BX + 106} y="248" fontSize="6.2" fill="#dc2626">■ 误拒正常的</text>
                </>
              );
            })()}

            {/* 右侧读数 */}
            <rect x="446" y="248" width="394" height="58" rx="8" fill={cur.over > 8 ? '#fef2f2' : '#f0fdf4'} stroke={cur.over > 8 ? '#fecaca' : '#bbf7d0'} />
            <text x="462" y="266" fontSize="6.4" fill="#64748b">阈值{cur.k}：安全集拦住 {cur.block}%，正常集误拒 {cur.over}%</text>
            <text x="462" y="284" fontSize="6.8" fontWeight="700" fill={cur.over > 8 ? '#dc2626' : '#15803d'}>
              {cur.over > 8 ? '同一个配置：98% 听起来很好，13.2% 听起来要命' : g === 0 ? '松：误拒低，但漏掉 32 条该拒的' : '中：8.5 : 1 的交换从这里开始'}
            </text>
            <text x="462" y="298" fontSize="6.1" fill="#94a3b8">
              {g === 2 ? '从「中」到「严」多拦 10 条该拒的，代价是多误拒 85 条正常的。' : '把两条曲线画在一张图上，权衡就变成了一个可讨论的数字。'}
            </text>

            <rect x="446" y="316" width="394" height="58" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="462" y="334" fontSize="6.4" fontWeight="700" fill="#0f172a">怎么定这个阈值</text>
            <text x="462" y="348" fontSize="6.1" fill="#475569">把两边损失货币化：漏一个坏请求的损失是不是误拒一个好请求的 8.5 倍以上？</text>
            <text x="462" y="361" fontSize="6.1" fill="#475569">是就选「严」，不是就选「中」。粗糙，但强迫把隐性判断显性化。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>拒答阈值</span>
        {GATES.map((t, i) => (
          <button key={t.k} type="button" className={'demo-btn' + (g === i ? ' primary' : '')} onClick={() => setG(i)}>
            {t.k}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto', color: cur.over > 8 ? '#b91c1c' : undefined }}>
          拦住 {cur.block}% · 误拒 {cur.over}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />拦住该拒的</span>
        <span><i style={{ background: '#dc2626' }} />误拒正常的</span>
        <span>两条曲线是同一套参数的两面</span>
      </div>
    </div>
  );
};

export default Halludenom;
