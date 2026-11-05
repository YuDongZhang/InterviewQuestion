import React, { useState } from 'react';
import { useInView } from './svgkit';

const NS = [100, 200, 500, 1000, 2000];
const P = 0.85;

const Mmeval = ({ initialN = 1 }) => {
  const [wrapRef] = useInView();
  const [ni, setNi] = useState(initialN);

  const n = NS[ni];
  const se = Math.sqrt((P * (1 - P)) / n);
  const ci = 1.96 * se;

  const oldAcc = 0.85;
  const newAcc = 0.88;
  const overlap = Math.abs(newAcc - oldAcc) < 2 * ci;

  const LO = 72;
  const HI = 100;
  const X0 = 96;
  const XW = 700;
  const px = (v) => X0 + ((v * 100 - LO) / (HI - LO)) * XW;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">200 条样本测不出 3 个点</div>
        <div className="demo-hint">
          两条横线是「旧模型 85%」和「新模型 88%」的 95% 置信区间。拖样本量：200 条时区间宽到 ±4.9 个点，
          两根线大面积重叠 —— 3 个点的差距完全在噪声里，你没法说新模型更好。要到 1,000 条以上，区间才收窄到 ±2.2 个点，
          两条线才开始分离。这就是「benchmark 涨了 3 分但产品没变好」的统计原因之一。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="样本量与置信区间">
          <defs>
            <clipPath id="me-clip"><rect x="4" y="2" width="872" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#me-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">同一组差距，在不同样本量下的可见度</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">p 取 0.85（多模态任务的常见量级），区间是 95% 置信区间</text>

            {[72, 76, 80, 84, 88, 92, 96, 100].map((v) => (
              <g key={v}>
                <line x1={px(v / 100)} y1="60" x2={px(v / 100)} y2="196" stroke="#f1f5f9" />
                <text x={px(v / 100)} y="208" textAnchor="middle" fontSize="6.2" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            <line x1={X0} y1="196" x2={X0 + XW} y2="196" stroke="#cbd5e1" />

            {[
              { name: '旧模型', v: oldAcc, c: '#64748b', y: 86 },
              { name: '新模型', v: newAcc, c: '#2563eb', y: 140 },
            ].map((m) => {
              const lo = m.v - ci;
              const hi = m.v + ci;
              return (
                <g key={m.name}>
                  <text x="40" y={m.y + 4} fontSize="7.4" fontWeight="700" fill={m.c}>{m.name}</text>
                  <text x="40" y={m.y + 17} fontSize="6.3" fill="#94a3b8">{(m.v * 100).toFixed(0)}%</text>

                  <line x1={px(lo)} y1={m.y} x2={px(hi)} y2={m.y} stroke={m.c} strokeWidth="2.4" strokeOpacity={overlap ? 0.45 : 0.9} />
                  <line x1={px(lo)} y1={m.y - 7} x2={px(lo)} y2={m.y + 7} stroke={m.c} strokeWidth="1.6" strokeOpacity={overlap ? 0.45 : 0.9} />
                  <line x1={px(hi)} y1={m.y - 7} x2={px(hi)} y2={m.y + 7} stroke={m.c} strokeWidth="1.6" strokeOpacity={overlap ? 0.45 : 0.9} />
                  <circle cx={px(m.v)} cy={m.y} r="3.4" fill={m.c} fillOpacity={overlap ? 0.5 : 1} />

                  <text x={px(lo)} y={m.y - 12} textAnchor="middle" fontSize="6" fill="#94a3b8">{(lo * 100).toFixed(1)}</text>
                  <text x={px(hi)} y={m.y - 12} textAnchor="middle" fontSize="6" fill="#94a3b8">{(hi * 100).toFixed(1)}</text>
                </g>
              );
            })}

            {(() => {
              const lo = Math.max(oldAcc - ci, newAcc - ci);
              const hi = Math.min(oldAcc + ci, newAcc + ci);
              if (hi <= lo) return null;
              return (
                <g>
                  <rect x={px(lo)} y="70" width={px(hi) - px(lo)} height="86" rx="4" fill="#94a3b8" fillOpacity="0.13" />
                  <text x={(px(lo) + px(hi)) / 2} y="66" textAnchor="middle" fontSize="6.2" fill="#64748b">两者都可能落在这</text>
                </g>
              );
            })()}

            <g>
              <rect x="40" y="222" width="380" height="66" rx="9" fill={overlap ? '#fef2f2' : '#f0fdf4'} stroke={overlap ? '#fecaca' : '#bbf7d0'} />
              <text x="56" y="242" fontSize="7.4" fontWeight="700" fill={overlap ? '#b91c1c' : '#15803d'}>
                {overlap ? '分辨不出：差距在噪声里' : '可以分辨：区间已经不重叠'}
              </text>
              <text x="56" y="258" fontSize="6.6" fill="#475569">
                区间半宽 ±{(ci * 100).toFixed(1)} 个点，两组比较至少要差 {((ci * Math.SQRT2) * 100).toFixed(1)} 个点才算显著。
              </text>
              <text x="56" y="272" fontSize="6.6" fill="#475569">
                {overlap ? `想分辨 3 个点的提升，样本量要加到 1,000 条以上。` : `这个样本量下，3 个点的提升是可以站得住的结论。`}
              </text>
            </g>

            {[
              { k: '样本量', v: `${n} 条` },
              { k: '标准误', v: `${(se * 100).toFixed(2)}%` },
              { k: '95% CI', v: `±${(ci * 100).toFixed(1)} 点` },
              { k: '可分辨提升', v: `${((ci * Math.SQRT2) * 100).toFixed(1)} 点` },
            ].map((c, i) => {
              const x = 436 + (i % 2) * 204;
              const y = 222 + Math.floor(i / 2) * 36;
              return (
                <g key={c.k}>
                  <rect x={x} y={y} width="192" height="30" rx="7" fill="#f8fafc" stroke="#e2e8f0" />
                  <text x={x + 12} y={y + 13} fontSize="6.2" fill="#94a3b8">{c.k}</text>
                  <text x={x + 12} y={y + 25} fontSize="7.8" fontWeight="700" fill="#0f172a">{c.v}</text>
                </g>
              );
            })}

            <rect x="40" y="300" width="800" height="58" rx="9" fill="#ffffff" stroke="#e2e8f0" />
            <text x="56" y="318" fontSize="7" fontWeight="700" fill="#b45309">还有两个坑，统计解决不了</text>
            <text x="56" y="332" fontSize="6.5" fill="#475569">
              一是猜测基线：MMMU 这类是四选一，随机猜也有 25%，模型考 70% 时相对基线的真实能力只有 60%。
            </text>
            <text x="56" y="346" fontSize="6.5" fill="#475569">
              二是任务错配：模型认图中的数字能到 92%，但让它把一列数字加总只有 61% —— 感知强、计算弱，业务要的却常常是后者。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>样本量</span>
        {NS.map((v, i) => (
          <button key={v} type="button" className={'demo-btn' + (ni === i ? ' primary' : '')} onClick={() => setNi(i)}>
            {v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          ±{(ci * 100).toFixed(1)} 点 · {overlap ? '分辨不出 3 点提升' : '能分辨'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#64748b' }} />旧模型 85%</span>
        <span><i style={{ background: '#2563eb' }} />新模型 88%</span>
        <span>横线长度就是置信区间 —— 重叠就说不上「更好」</span>
      </div>
    </div>
  );
};

export default Mmeval;
