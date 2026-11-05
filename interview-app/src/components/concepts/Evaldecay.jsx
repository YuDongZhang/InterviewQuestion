import React, { useState } from 'react';
import { useInView } from './svgkit';

// 三种折旧：覆盖率、过拟合 gap（点）、原判定失效比例（%）
const DRIFT = [100, 96, 92, 86];
const GAP = [0, 1.4, 2.8, 4.3];
const ROT = [0, 3.5, 7.2, 11.8];
const GAPMAX = 5;
const ROTMAX = 15;

const LINES = [
  { k: '分布覆盖', c: '#2563eb', vals: DRIFT, note: '新类型的问题在评测集里有多少覆盖' },
  { k: '抗过拟合', c: '#7c3aed', vals: GAP.map((g) => 100 - (g / GAPMAX) * 100), note: '留出集与公开集的差距（虚高越多越差）' },
  { k: '标注可信', c: '#dc2626', vals: ROT.map((r) => 100 - (r / ROTMAX) * 100), note: '原判「对」现在还算不算对' },
];

const Evaldecay = ({ initialQ = 2 }) => {
  const [wrapRef] = useInView();
  const [q, setQ] = useState(initialQ);

  const X0 = 80;
  const X1 = 620;
  const Y0 = 300;
  const Y1 = 60;
  const px = (i) => X0 + (i / 3) * (X1 - X0);
  const py = (v) => Y0 - (v / 105) * (Y0 - Y1);

  const path = (vals) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">分数一直是 84%，但尺子在变形</div>
        <div className="demo-hint">
          三条线是评测集三种折旧的速度：标注腐坏最快（第 3 季度 11.8% 的原判定已经失效），过拟合次之（第 8 轮虚高 4.3 个点），分布漂移最慢但最隐蔽。
          最上面那条虚线是你看到的分数 —— 它一动不动，这正是问题所在。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="评测集的三种折旧曲线">
          <defs>
            <clipPath id="ed-clip"><rect x="4" y="2" width="872" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ed-clip)">
            <text x="40" y="28" fontSize="8.5" fontWeight="700" fill="#0f172a">评测集的有效度（刚建好 = 100）</text>
            <text x="40" y="44" fontSize="6.6" fill="#94a3b8">纵轴不是分数，是「这把尺子还有多少可信」—— 分数本身不会告诉你它在变形</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.2" fill="#94a3b8">{v}</text>
              </g>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[0, 1, 2, 3].map((i) => (
              <text key={i} x={px(i)} y={Y0 + 13} textAnchor="middle" fontSize="6.2" fill="#94a3b8">{i === 0 ? '刚建好' : `第 ${i} 季`}</text>
            ))}

            {/* 分数虚线 */}
            <line x1={X0} y1={py(100)} x2={X1} y2={py(100)} stroke="#0f172a" strokeWidth="1.2" strokeDasharray="5 4" />
            <text x={430} y={py(100) - 8} textAnchor="middle" fontSize="6.3" fontWeight="700" fill="#0f172a">你看到的分数：84%，一直不动</text>

            {LINES.map((L) => (
              <g key={L.k}>
                <path d={path(L.vals)} fill="none" stroke={L.c} strokeWidth="2" />
                {L.vals.map((v, i) => (
                  <circle key={i} cx={px(i)} cy={py(v)} r={i === q ? 4 : 2.4} fill={i === q ? L.c : '#ffffff'} stroke={L.c} strokeWidth="1.5" />
                ))}
              </g>
            ))}

            {/* 当前季度 */}
            <line x1={px(q)} y1={Y1 - 8} x2={px(q)} y2={Y0} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />

            {/* 右侧读数 */}
            <text x="662" y="66" fontSize="6.6" fontWeight="700" fill="#0f172a">{q === 0 ? '刚建好' : `第 ${q} 季度`}</text>
            {LINES.map((L, i) => {
              const v = L.vals[q];
              const raw = i === 1 ? `${GAP[q]} 点虚高` : i === 2 ? `${ROT[q]}% 判定失效` : `覆盖 ${DRIFT[q]}%`;
              const y = 82 + i * 62;
              return (
                <g key={`r${L.k}`}>
                  <rect x="656" y={y} width="184" height="54" rx="7" fill="#ffffff" stroke="#e2e8f0" />
                  <rect x="656" y={y} width="3" height="54" rx="1.5" fill={L.c} />
                  <text x="668" y={y + 15} fontSize="6.4" fontWeight="700" fill={L.c}>{L.k}</text>
                  <text x="668" y={y + 31} fontSize="9" fontWeight="700" fill="#0f172a">{Math.round(v)}</text>
                  <text x="700" y={y + 31} fontSize="6" fill="#94a3b8">/ 100</text>
                  <text x="668" y={y + 45} fontSize="5.9" fill="#64748b">{raw}</text>
                </g>
              );
            })}

            {/* 结论 */}
            <rect x="40" y="316" width="800" height="48" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="316" width="4" height="48" rx="2" fill="#dc2626" />
            <text x="56" y="331" fontSize="6.8" fontWeight="700" fill="#0f172a">三种折旧的修法不一样，别用一个办法解决三个问题</text>
            <text x="56" y="344" fontSize="6.2" fill="#475569">分布漂移 → 按线上分布补样本（每次大功能上线都做）　抗过拟合 → 建留出集，锁起来不看（最便宜，先做这个）　标注腐坏 → 每季度重标 100 条</text>
            <text x="56" y="356" fontSize="6.1" fill="#94a3b8">有效半衰期约两个季度。如果一个团队说「我们有评测集」，该问的是「上次重标是什么时候」。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>时间</span>
        {[0, 1, 2, 3].map((i) => (
          <button key={i} type="button" className={'demo-btn' + (q === i ? ' primary' : '')} onClick={() => setQ(i)}>
            {i === 0 ? '刚建好' : `Q${i}`}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          标注可信 {Math.round(100 - (ROT[q] / ROTMAX) * 100)}
        </span>
      </div>

      <div className="demo-legend">
        {LINES.map((L) => (
          <span key={L.k}><i style={{ background: L.c }} />{L.k}</span>
        ))}
        <span>分数线不动 = 问题所在</span>
      </div>
    </div>
  );
};

export default Evaldecay;
