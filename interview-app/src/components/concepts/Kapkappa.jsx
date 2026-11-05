import React, { useState } from 'react';
import { useInView } from './svgkit';

const PO = [
  { po: 0.86, c: '#b45309', label: '一致率 86%' },
  { po: 0.96, c: '#2563eb', label: '一致率 96%' },
];
const POSS = [0.6, 0.8, 0.95];

const kappa = (po, pos) => {
  const pe = pos * pos + (1 - pos) * (1 - pos);
  return { pe, k: (po - pe) / (1 - pe) };
};

const Kapkappa = ({ initialPos = 0.8 }) => {
  const [wrapRef] = useInView();
  const [pos, setPos] = useState(initialPos);

  const X0 = 74;
  const X1 = 560;
  const Y0 = 300;
  const Y1 = 66;
  const PMIN = 0.5;
  const PMAX = 0.95;
  const px = (v) => X0 + ((v - PMIN) / (PMAX - PMIN)) * (X1 - X0);
  const py = (v) => Y0 - ((v + 0.6) / 1.6) * (Y0 - Y1);

  const curves = PO.map((L) => {
    const pts = [];
    for (let i = 0; i <= 100; i++) {
      const v = PMIN + ((PMAX - PMIN) * i) / 100;
      pts.push(`${i === 0 ? 'M' : 'L'}${px(v).toFixed(1)},${py(kappa(L.po, v).k).toFixed(1)}`);
    }
    return { ...L, d: pts.join(' ') };
  });

  const cur = kappa(0.96, pos);

  const rows = [
    { n: '规范模糊', po: 0.86, p: 0.8 },
    { n: '规范写清后', po: 0.94, p: 0.86 },
    { n: '几乎全对', po: 0.96, p: 0.95 },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">kappa 悖论：一致率一样高，kappa 可以差一倍</div>
        <div className="demo-hint">
          横轴是「对的样本占多大比例」。基准率越偏，两个人瞎猜的一致率就越高，kappa 就越苛刻。
          一致率 96% 的一组，因为 95% 的样本本来就都是「对」，kappa 只有 0.579 —— 反而低于一致率 94% 那组的 0.751。
          所以报 kappa 必须连边际分布一起报。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="一致率与 kappa 随基准率的变化">
          <defs>
            <clipPath id="kk-clip"><rect x="4" y="2" width="872" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#kk-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">kappa 随「对的占比」怎么变</text>
            <text x="40" y="46" fontSize="6.8" fill="#94a3b8">横轴：标注集里判「对」的比例　纵轴：Cohen's kappa</text>

            {[-0.4, 0, 0.2, 0.4, 0.6, 0.8].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke={v === 0 ? '#cbd5e1' : '#f1f5f9'} strokeDasharray={v === 0 ? '4 3' : '0'} />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v.toFixed(1)}</text>
              </g>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[0.5, 0.6, 0.7, 0.8, 0.9, 0.95].map((v) => (
              <text key={v} x={px(v)} y={Y0 + 13} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{v}</text>
            ))}
            <text x={(X0 + X1) / 2} y={Y0 + 27} textAnchor="middle" fontSize="6.3" fill="#94a3b8">判「对」的比例</text>

            <text x={X0 + 4} y={py(0) - 4} fontSize="6" fill="#94a3b8">0 以下 = 不如瞎猜</text>

            {curves.map((L) => (
              <path key={L.label} d={L.d} fill="none" stroke={L.c} strokeWidth="2" />
            ))}

            {/* 当前 pos */}
            <line x1={px(pos)} y1={Y1 - 10} x2={px(pos)} y2={Y0} stroke="#0f172a" strokeWidth="1.3" strokeDasharray="4 3" />
            <text x={px(pos)} y={Y1 - 16} textAnchor="middle" fontSize="6.6" fontWeight="700" fill="#0f172a">{Math.round(pos * 100)}% 对</text>
            {PO.map((L) => {
              const k = kappa(L.po, pos).k;
              return <circle key={L.label} cx={px(pos)} cy={py(k)} r="3.6" fill="#ffffff" stroke={L.c} strokeWidth="2" />;
            })}

            {/* 备注：曲线末端 */}
            <text x={X1 - 8} y={py(kappa(0.96, PMAX).k) - 8} textAnchor="end" fontSize="6.2" fill="#2563eb">一致率 96%</text>
            <text x={X1 - 8} y={py(kappa(0.86, PMAX).k) + 12} textAnchor="end" fontSize="6.2" fill="#b45309">一致率 86%</text>

            {/* 右侧表 */}
            <text x="596" y="62" fontSize="7.6" fontWeight="700" fill="#0f172a">正文那三组数据</text>
            <text x="596" y="76" fontSize="6.2" fill="#94a3b8">一致率 / 随机一致率 / kappa</text>
            {rows.map((r, i) => {
              const { pe, k } = kappa(r.po, r.p);
              const y = 104 + i * 44;
              const bad = k < 0.6;
              return (
                <g key={r.n}>
                  <rect x="590" y={y - 16} width="252" height="38" rx="6" fill={bad ? '#fef2f2' : '#f0fdf4'} stroke={bad ? '#fecaca' : '#bbf7d0'} />
                  <text x="602" y={y - 2} fontSize="6.8" fontWeight="700" fill="#475569">{r.n}</text>
                  <text x="602" y={y + 12} fontSize="6.4" fill="#64748b">
                    {Math.round(r.po * 100)}%　　{Math.round(pe * 1000) / 10}%　　
                  </text>
                  <text x="830" y={y + 6} textAnchor="end" fontSize="9" fontWeight="700" fill={bad ? '#dc2626' : '#15803d'}>{k.toFixed(3)}</text>
                  <text x="830" y={y + 16} textAnchor="end" fontSize="5.8" fill="#94a3b8">对占 {Math.round(r.p * 100)}%</text>
                </g>
              );
            })}

            <rect x="590" y="232" width="252" height="102" rx="9" fill="#fffbeb" stroke="#fde68a" />
            <text x="602" y="250" fontSize="7" fontWeight="700" fill="#b45309">第三行最反直觉</text>
            <text x="602" y="265" fontSize="6.3" fill="#475569">一致率 96% 是三组里最高的，kappa 却只有 0.579，</text>
            <text x="602" y="277" fontSize="6.3" fill="#475569">比一致率 94% 那组的 0.751 还低。</text>
            <text x="602" y="292" fontSize="6.3" fill="#475569">因为 95% 的样本本来就都是「对」，</text>
            <text x="602" y="304" fontSize="6.3" fill="#475569">随便全判对也能有 90.5% 一致率 ——</text>
            <text x="602" y="316" fontSize="6.3" fill="#475569">真正的一致只有剩下那 5.5 个点。</text>
            <text x="602" y="329" fontSize="6.1" fill="#94a3b8">基准率越偏，kappa 越苛刻。</text>

            <text x="40" y="342" fontSize="6.4" fill="#475569">
              当前 {Math.round(pos * 100)}% 判对时：一致率 96% 对应 kappa {cur.k.toFixed(3)}，一致率 86% 对应 kappa {kappa(0.86, pos).k.toFixed(3)}。
            </text>
            <text x="40" y="356" fontSize="6.3" fill="#94a3b8">实用结论：报 kappa 必须带边际分布；任务本身 95% 都对时，别指望 kappa 好看。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>判「对」的比例</span>
        {POSS.map((v) => (
          <button key={v} type="button" className={'demo-btn' + (pos === v ? ' primary' : '')} onClick={() => setPos(v)}>
            {Math.round(v * 100)}%
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto', color: cur.k < 0.6 ? '#b91c1c' : undefined }}>
          kappa {cur.k.toFixed(3)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />一致率 96%</span>
        <span><i style={{ background: '#b45309' }} />一致率 86%</span>
        <span>0 以下 = 比瞎猜还差</span>
      </div>
    </div>
  );
};

export default Kapkappa;
