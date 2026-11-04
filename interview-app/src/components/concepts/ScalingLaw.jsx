import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

// Chinchilla 论文的拟合式：L(N, D) = 1.69 + 406.4/N^0.34 + 410.7/D^0.28
const lossOf = (N, D) => 1.69 + 406.4 / Math.pow(N, 0.34) + 410.7 / Math.pow(D, 0.28);

const BUDGETS = [
  { key: 1e20, label: '1e20 FLOPs', note: '约等于 4 亿参数模型的标准训练量' },
  { key: 1e21, label: '1e21 FLOPs', note: '约等于 18 亿参数模型的标准训练量' },
  { key: 1e22, label: '1e22 FLOPs', note: '约等于 52 亿参数模型的标准训练量' },
];

const fmtN = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : `${(n / 1e6).toFixed(0)}M`);
const fmtD = (d) => (d >= 1e12 ? `${(d / 1e12).toFixed(2)}T` : `${(d / 1e9).toFixed(1)}B`);

const ScalingLaw = ({ initialBudget = 1e21 }) => {
  const [wrapRef] = useInView();
  const [budget, setBudget] = useState(initialBudget);

  const { curve, best, alts, dPerN } = useMemo(() => {
    const pts = [];
    let b = { loss: 9, N: 0, D: 0 };
    for (let e = 8; e <= 11.6; e += 0.02) {
      const N = Math.pow(10, e);
      const D = budget / (6 * N);
      if (D < 1e8) continue;
      const l = lossOf(N, D);
      pts.push([Math.log10(N), l, N, D]);
      if (l < b.loss) b = { loss: l, N, D };
    }
    // 三种典型分配：偏大参数量（旧做法）／Chinchilla 最优点／偏多数据
    const cands = [
      { name: '参数偏大', N: 1.4e10, why: 'GPT-3 时代的直觉：模型越大越好' },
      { name: 'Chinchilla 最优', N: b.N, why: '给定算力下损失最低的那一点' },
      { name: '数据偏多', N: 5e8, why: '小模型喂更多数据，训练省、推理也省' },
    ].map((c) => {
      const D = budget / (6 * c.N);
      return { ...c, D, loss: lossOf(c.N, D) };
    });
    return { curve: pts, best: { ...b }, alts: cands, dPerN: b.D / b.N };
  }, [budget]);

  const CX0 = 100;
  const CX1 = 520;
  const CY0 = 96;
  const CY1 = 386;
  const YMIN = 2.0;
  const YMAX = 2.95;
  const sx = (lg) => CX0 + ((lg - 8) / (11.6 - 8)) * (CX1 - CX0);
  const sy = (l) => CY1 - ((l - YMIN) / (YMAX - YMIN)) * (CY1 - CY0);
  const path = curve.filter(([lg]) => sx(lg) <= CX1).map(([lg, l], i) => `${i ? 'L' : 'M'}${sx(lg).toFixed(1)},${sy(l).toFixed(1)}`).join(' ');

  const bestX = sx(Math.log10(best.N));
  const bestY = sy(best.loss);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">算力固定，参数和数据怎么分</div>
        <div className="demo-hint">
          总计算量 C ≈ 6·N·D 固定时，模型大小 N 和数据量 D 是一对跷跷板。曲线有个最低点：
          参数太少表达不了，数据太少记不住。切换三档算力，看最优点怎么往右上走 —— 但它始终落在 D ≈ 20N 附近。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="固定算力下的参数与数据配比曲线">
          <defs>
            <clipPath id="scale-clip"><rect x={CX0} y={CY0} width={CX1 - CX0} height={CY1 - CY0} /></clipPath>
          </defs>

          <text x={CX0} y="66" fontSize="10" fill="#94a3b8">
            横轴 = 参数量 N（对数）　纵轴 = 训练损失（越低越好）　每条曲线对应一个固定算力预算
          </text>

          {/* 网格 */}
          {[2.1, 2.3, 2.5, 2.7, 2.9].map((l) => (
            <g key={l}>
              <line x1={CX0} y1={sy(l)} x2={CX1} y2={sy(l)} stroke="#f1f5f9" />
              <text x={CX0 - 8} y={sy(l) + 3.5} textAnchor="end" fontSize="9" fill="#94a3b8">{l.toFixed(1)}</text>
            </g>
          ))}
          {[8, 9, 10, 11].map((e) => (
            <g key={e}>
              <line x1={sx(e)} y1={CY0} x2={sx(e)} y2={CY1} stroke="#f1f5f9" />
              <text x={sx(e)} y={CY1 + 16} textAnchor="middle" fontSize="9" fill="#94a3b8">
                {e === 8 ? '100M' : e === 9 ? '1B' : e === 10 ? '10B' : '100B'}
              </text>
            </g>
          ))}

          <g clipPath="url(#scale-clip)">
            <path d={path} fill="none" stroke="#1d4ed8" strokeWidth="2.2" />
          </g>

          {/* 最优点：虚线拉到轴下方，标注排在左侧空白处 */}
          <line x1={bestX} y1={bestY} x2={bestX} y2={CY1} stroke="#0f766e" strokeDasharray="4 3" strokeWidth="1" />
          <circle cx={bestX} cy={bestY} r="4.5" fill="#fff" stroke="#0f766e" strokeWidth="2.2" />
          <text x={bestX - 10} y={CY1 - 24} textAnchor="end" fontSize="10" fontWeight="700" fill="#0f766e">
            最优：N = {fmtN(best.N)}，D = {fmtD(best.D)}
          </text>
          <text x={bestX - 10} y={CY1 - 9} textAnchor="end" fontSize="9" fill="#0f766e">
            损失 {best.loss.toFixed(3)}，D/N ≈ {dPerN.toFixed(0)}
          </text>

          <text x={CX0} y={CY1 + 38} fontSize="9" fill="#64748b">
            左边这段：参数太少，再怎么喂数据也压不下去
          </text>
          <text x={CX1} y={CY1 + 38} textAnchor="end" fontSize="9" fill="#64748b">
            右边这段：数据被摊薄，参数闲着也是浪费
          </text>

          {/* 右侧：三种分配 */}
          <text x="566" y="96" fontSize="11" fontWeight="700" fill="#0f172a">
            同一个预算（{BUDGETS.find((b) => b.key === budget).label}），三种分法
          </text>

          {alts.map((a, i) => {
            const y = 116 + i * 84;
            const top = a.name === 'Chinchilla 最优';
            return (
              <g key={a.name}>
                <rect x="566" y={y} width="274" height="72" rx="8" fill={top ? '#f0fdfa' : '#f8fafc'} stroke={top ? '#5eead4' : '#e2e8f0'} strokeWidth={top ? 1.6 : 1} />
                <text x="580" y={y + 19} fontSize="10.5" fontWeight="700" fill={top ? '#0f766e' : '#334155'}>
                  {a.name}
                </text>
                <text x="580" y={y + 36} fontSize="9.5" fill="#475569">
                  N = {fmtN(a.N)}　D = {fmtD(a.D)}　D/N = {(a.D / a.N).toFixed(1)}
                </text>
                <text x="580" y={y + 53} fontSize="9" fill="#94a3b8">
                  {a.why}
                </text>
                <text x="828" y={y + 53} textAnchor="end" fontSize="12" fontWeight="700" fill={top ? '#0f766e' : '#64748b'}>
                  {a.loss.toFixed(3)}
                </text>
              </g>
            );
          })}

          <text x="566" y="390" fontSize="9" fill="#94a3b8">
            三个数都由同一条拟合式算出，不是估的：
          </text>
          <text x="566" y="406" fontSize="9" fill="#94a3b8">
            L = 1.69 + 406.4/N^0.34 + 410.7/D^0.28
          </text>

          <line x1="40" y1="418" x2="840" y2="418" stroke="#e2e8f0" />
          <rect x="40" y="428" width="800" height="32" rx="7" fill="#fffbeb" stroke="#fde68a" />
          <text x="54" y="448" fontSize="9.5" fill="#92400e">
            2024 年之后大家反着来：故意「过度训练」小模型（8B 喂 15T token），因为训练只花一次钱，推理要花一亿次钱 —— 稍微牺牲训练损失，换推理便宜一个数量级。
          </text>
        </svg>
      </div>

      <div className="demo-controls">
        {BUDGETS.map((b) => (
          <button
            key={b.key}
            type="button"
            className={'demo-btn' + (b.key === budget ? ' primary' : '')}
            onClick={() => setBudget(b.key)}
          >
            {b.label}
          </button>
        ))}
        <span className="demo-readout">
          最优 N <b>{fmtN(best.N)}</b> · D <b>{fmtD(best.D)}</b> · D/N <b>{dPerN.toFixed(0)}</b> · 损失 <b>{best.loss.toFixed(3)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />损失曲线</span>
        <span><i style={{ background: '#0f766e' }} />最优点</span>
        <span>分配错了损失就下不去：同一笔算力，多花在参数上就是白烧</span>
      </div>
    </div>
  );
};

export default ScalingLaw;
