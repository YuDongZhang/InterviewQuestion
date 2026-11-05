import React, { useState } from 'react';
import { useInView } from './svgkit';

const SEG = {
  short: { off: 1.2, on: 0.3 },
  long: { off: 28.0, on: -3.6 },
};
const WS = [0.05, 0.18, 0.35];

const Simpson = ({ initialW = 0.18 }) => {
  const [wrapRef] = useInView();
  const [w, setW] = useState(initialW);

  const offAll = (1 - w) * SEG.short.off + w * SEG.long.off;
  const onAll = (1 - w) * SEG.short.on + w * SEG.long.on;
  const cross = SEG.short.on / (SEG.short.on - SEG.long.on);

  // 左图：离线，0 在 x=104，右端 x=414 对应 +30 点
  const LX = (v) => 104 + (v / 30) * 310;
  // 右图：在线，0 在 x=642，范围 ±5 点
  const RX = (v) => 642 + (v / 5) * 150;

  const rows = [
    { k: '短问题', ...SEG.short, note: '≤20 字' },
    { k: '长问题', ...SEG.long, note: '>20 字' },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">离线 +6 点、在线 -0.4 点，两个数都是对的</div>
        <div className="demo-hint">
          同样两批分组，离线看每组都涨（短 +1.2、长 +28.0），在线却一涨一跌（+0.3、-3.6）。加权求和之后离线 +6.0、在线 -0.4 —— 谁都没算错。
          临界点只有 7.7%：长问题只要超过这个占比，在线就是负的，而离线永远是正的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="辛普森悖论：分组提升与加权合计">
          <defs>
            <clipPath id="sp-clip"><rect x="4" y="2" width="872" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#sp-clip)">
            {/* 左：离线 */}
            <text x="40" y="30" fontSize="8" fontWeight="700" fill="#0f172a">离线评测（300 条）</text>
            <text x="40" y="44" fontSize="6.4" fill="#94a3b8">每一组都在涨</text>

            <line x1={LX(0)} y1="56" x2={LX(0)} y2="176" stroke="#cbd5e1" />
            {[10, 20, 30].map((v) => (
              <g key={v}>
                <line x1={LX(v)} y1="138" x2={LX(v)} y2="144" stroke="#cbd5e1" />
                <text x={LX(v)} y="154" textAnchor="middle" fontSize="6" fill="#94a3b8">+{v}</text>
              </g>
            ))}
            <text x={LX(30)} y="168" textAnchor="end" fontSize="6" fill="#94a3b8">百分点</text>

            {rows.map((r, i) => {
              const y = 64 + i * 34;
              const wBar = Math.max(LX(r.off) - LX(0), 3);
              return (
                <g key={`L${r.k}`}>
                  <text x="40" y={y + 14} fontSize="6.6" fill="#475569">{r.k}</text>
                  <text x="40" y={y + 24} fontSize="5.8" fill="#94a3b8">{r.note} · 占 {Math.round((r.k === '短问题' ? 1 - w : w) * 100)}%</text>
                  <rect x={LX(0)} y={y} width={wBar} height="20" rx="3" fill="#15803d" fillOpacity="0.75" />
                  <text x={LX(0) + wBar + 6} y={y + 14} fontSize="7" fontWeight="700" fill="#15803d">+{r.off.toFixed(1)}</text>
                </g>
              );
            })}

            {/* 右：在线 */}
            <text x="460" y="30" fontSize="8" fontWeight="700" fill="#0f172a">上线后（真实流量）</text>
            <text x="460" y="44" fontSize="6.4" fill="#94a3b8">长问题那一组跌了</text>

            <line x1={RX(0)} y1="56" x2={RX(0)} y2="176" stroke="#cbd5e1" />
            {[-4, -2, 2, 4].map((v) => (
              <g key={v}>
                <line x1={RX(v)} y1="138" x2={RX(v)} y2="144" stroke="#cbd5e1" />
                <text x={RX(v)} y="154" textAnchor="middle" fontSize="6" fill="#94a3b8">{v > 0 ? `+${v}` : v}</text>
              </g>
            ))}
            <text x={RX(4)} y="168" textAnchor="end" fontSize="6" fill="#94a3b8">百分点</text>

            {rows.map((r, i) => {
              const y = 64 + i * 34;
              const x0 = RX(Math.min(0, r.on));
              const wBar = Math.max(Math.abs(RX(r.on) - RX(0)), 3);
              const neg = r.on < 0;
              return (
                <g key={`R${r.k}`}>
                  <text x="460" y={y + 14} fontSize="6.6" fill="#475569">{r.k}</text>
                  <text x="460" y={y + 24} fontSize="5.8" fill="#94a3b8">{r.note} · 占 {Math.round((r.k === '短问题' ? 1 - w : w) * 100)}%</text>
                  <rect x={x0} y={y} width={wBar} height="20" rx="3" fill={neg ? '#dc2626' : '#15803d'} fillOpacity={neg ? 0.8 : 0.75} />
                  <text x={neg ? x0 - 6 : x0 + wBar + 6} y={y + 14} textAnchor={neg ? 'end' : 'start'} fontSize="7" fontWeight="700" fill={neg ? '#dc2626' : '#15803d'}>
                    {r.on > 0 ? '+' : ''}{r.on.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* 合计 */}
            <rect x="40" y="188" width="380" height="62" rx="9" fill="#f0fdf4" stroke="#bbf7d0" />
            <text x="56" y="207" fontSize="6.6" fill="#475569">加权合计（离线）</text>
            <text x="56" y="238" fontSize="17" fontWeight="700" fill="#15803d">{offAll >= 0 ? '+' : ''}{offAll.toFixed(1)} 点</text>
            <text x="200" y="236" fontSize="6.3" fill="#64748b">离线里每一组都涨，加权永远为正</text>

            <rect x="440" y="188" width="400" height="62" rx="9" fill={onAll < 0 ? '#fef2f2' : '#f0fdf4'} stroke={onAll < 0 ? '#fecaca' : '#bbf7d0'} />
            <text x="456" y="207" fontSize="6.6" fill="#475569">加权合计（在线）</text>
            <text x="456" y="238" fontSize="17" fontWeight="700" fill={onAll < 0 ? '#dc2626' : '#15803d'}>{onAll >= 0 ? '+' : ''}{onAll.toFixed(2)} 点</text>
            <text x="600" y="236" fontSize="6.3" fill="#64748b">长问题占比 {Math.round(w * 100)}% 时，正负抵消后变成这个数</text>

            {/* 临界点 */}
            <rect x="40" y="264" width="800" height="58" rx="9" fill="#fffbeb" stroke="#fde68a" />
            <text x="56" y="282" fontSize="6.8" fontWeight="700" fill="#b45309">临界点只有 {Math.round(cross * 1000) / 10}%</text>
            <text x="56" y="297" fontSize="6.3" fill="#475569">
              短问题 +0.3 撑不起长问题的 -3.6：只要长问题占比超过 {(cross * 100).toFixed(1)}%，总效应就是负的。而它在离线评测里，永远不会露头。
            </text>
            <text x="56" y="311" fontSize="6.3" fill="#94a3b8">原因是延迟：多步推理让长问题的等待从 1.4 秒涨到 2.3 秒，28 个点的质量提升全被等待吃掉了 —— 离线评测不测「等待」。</text>

            {/* 结论 */}
            <rect x="40" y="328" width="800" height="58" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="328" width="4" height="58" rx="2" fill="#2563eb" />
            <text x="56" y="346" fontSize="7.2" fontWeight="700" fill="#0f172a">三层防御</text>
            <text x="56" y="361" fontSize="6.4" fill="#475569">
              ① 离线评测集按线上真实分布加权（不是按出题人觉得重要的比例）；② 上线必须看分组指标，方向比数值更有信息；③ 把延迟、成本也放进评测 —— 它们是用户真实体验的一部分。
            </text>
            <text x="56" y="376" fontSize="6.3" fill="#94a3b8">辛普森悖论还有个时间版本：新鲜感效应让采纳率第 1 天 +4.2 点、第 7 天 -1.4 点，所以在线实验至少跑满两周。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>长问题占比</span>
        {WS.map((v) => (
          <button key={v} type="button" className={'demo-btn' + (w === v ? ' primary' : '')} onClick={() => setW(v)}>
            {Math.round(v * 100)}%
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto', color: onAll < 0 ? '#b91c1c' : undefined }}>
          离线 {offAll >= 0 ? '+' : ''}{offAll.toFixed(1)} · 在线 {onAll >= 0 ? '+' : ''}{onAll.toFixed(2)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />提升</span>
        <span><i style={{ background: '#dc2626' }} />下降</span>
        <span>两组尺度不同：左 ±30 点，右 ±5 点</span>
      </div>
    </div>
  );
};

export default Simpson;
