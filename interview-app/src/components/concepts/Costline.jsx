import React, { useState } from 'react';
import { useInView } from './svgkit';

const CAP_TOK = 2500;           // 单卡实测聚合吞吐（tok/s）
const MONTH_H = 24 * 30;        // 720 小时

const Costline = ({ initialPrice = 12, initialUtil = 0.6, initialApi = 3.5 }) => {
  const [wrapRef] = useInView();
  const [price, setPrice] = useState(initialPrice);
  const [util, setUtil] = useState(initialUtil);
  const [api, setApi] = useState(initialApi);

  const monthCost = price * MONTH_H;
  const capacityM = (CAP_TOK * 3600 * MONTH_H) / 1e6; // 满负荷月产多少 M token
  const perM = monthCost / (capacityM * util);
  const breakEvenM = monthCost / api;                 // 每月多少 M 才追平 API

  const X0 = 84;
  const X1 = 448;
  const Y0 = 250;
  const Y1 = 76;
  const lx = (m) => X0 + (Math.log10(m / 100) / Math.log10(100)) * (X1 - X0); // 100 → 10000 M
  const ly = (v) => Y0 - (Math.min(v, 10) / 10) * (Y0 - Y1);

  const curve = Array.from({ length: 60 }, (_, i) => {
    const m = 100 * Math.pow(100, i / 59);
    return `${i === 0 ? 'M' : 'L'}${lx(m).toFixed(1)},${ly(monthCost / m).toFixed(1)}`;
  }).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">自建的单价随用量下降，API 是一条平线</div>
        <div className="demo-hint">
          一张 A100 月租 {monthCost.toFixed(0)} 元，满负荷月产 {capacityM.toFixed(0)} M token，摊下来 ¥1.33/M；
          但那得跑到 100%。利用率 60% 时单价涨到 ¥{(monthCost / (capacityM * 0.6)).toFixed(2)}/M，
          再算上没人用的凌晨，实际比 API 贵是常态。交叉点随租价和利用率移动 —— 把利用率拖到 30% 看那条曲线怎么整体上移。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="自建与 API 的单 token 成本">
          <defs>
            <clipPath id="cl-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cl-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">每百万 token 的成本 vs 月用量</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">横轴对数：100 M 到 10,000 M；自建按单卡月租 ¥{price}/时、利用率 {(util * 100).toFixed(0)}%</text>

            {[0, 2, 4, 6, 8, 10].map((v) => (
              <g key={v}>
                <line x1={X0} y1={ly(v)} x2={X1} y2={ly(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={ly(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">¥{v}</text>
              </g>
            ))}
            {[100, 1000, 10000].map((m) => (
              <text key={m} x={lx(m)} y={Y0 + 12} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{m} M</text>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />

            {/* API 平线 */}
            <line x1={X0} y1={ly(api)} x2={X1} y2={ly(api)} stroke="#2563eb" strokeWidth="1.8" />
            <text x={X1 - 2} y={ly(api) - 6} textAnchor="end" fontSize="7" fontWeight="700" fill="#2563eb">API ¥{api.toFixed(1)}/M</text>

            {/* 自建曲线 */}
            <path d={curve} fill="none" stroke="#b45309" strokeWidth="2" />
            <text x={X1 - 6} y={ly(monthCost / 10000) - 7} textAnchor="end" fontSize="6.8" fontWeight="700" fill="#b45309">自建</text>

            {/* 交叉点 */}
            <line x1={lx(breakEvenM)} y1={Y0} x2={lx(breakEvenM)} y2={ly(api)} stroke="#15803d" strokeDasharray="3 2" />
            <circle cx={lx(breakEvenM)} cy={ly(api)} r="4" fill="#15803d" />
            <text x={lx(breakEvenM)} y={ly(api) - 8} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#15803d">
              {breakEvenM.toFixed(0)} M
            </text>
            <text x={lx(breakEvenM) + 6} y={Y0 + 26} fontSize="6.3" fill="#15803d">月用量超过这里，自建才便宜</text>

            {/* 当前利用率对应的点 */}
            <line x1={lx(capacityM * util)} y1={Y0} x2={lx(capacityM * util)} y2={ly(perM)} stroke="#b45309" strokeDasharray="2 2" />
            <circle cx={lx(capacityM * util)} cy={ly(perM)} r="4.5" fill="#ffffff" stroke="#b45309" strokeWidth="2" />
            <text x={lx(capacityM * util)} y={ly(perM) - 9} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#b45309">
              {(util * 100).toFixed(0)}% · ¥{perM.toFixed(2)}
            </text>

            {/* 右：账本 */}
            <rect x="470" y="60" width="370" height="120" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="486" y="80" fontSize="7.5" fontWeight="700" fill="#0f172a">单卡月账</text>
            {[
              ['月租', `¥${monthCost.toFixed(0)}`, '#0f172a'],
              ['满负荷月产', `${capacityM.toFixed(0)} M token`, '#475569'],
              ['满负荷单价', `¥${(monthCost / capacityM).toFixed(2)}/M`, '#15803d'],
              ['按当前利用率', `¥${perM.toFixed(2)}/M`, perM > api ? '#b91c1c' : '#15803d'],
            ].map((r, i) => (
              <g key={r[0]}>
                <text x="486" y={102 + i * 20} fontSize="6.8" fill="#64748b">{r[0]}</text>
                <text x="824" y={102 + i * 20} textAnchor="end" fontSize="7.2" fontWeight="700" fill={r[2]}>{r[1]}</text>
              </g>
            ))}

            <rect x="470" y="190" width="370" height="104" rx="8" fill="#fffbeb" stroke="#fde68a" />
            <text x="486" y="210" fontSize="7.5" fontWeight="700" fill="#b45309">账面上看不见的四笔</text>
            <text x="486" y="228" fontSize="6.5" fill="#475569">· 运维人力：一个人管集群，摊到每个月至少 ¥2 万</text>
            <text x="486" y="244" fontSize="6.5" fill="#475569">· 空闲：夜间和周末是纯浪费，利用率不可能到 100%</text>
            <text x="486" y="260" fontSize="6.5" fill="#475569">· 换模型：新模型出来要重新调吞吐、重新压测</text>
            <text x="486" y="276" fontSize="6.5" fill="#475569">· 峰值：为了扛住 10 倍峰值，得多备一整批卡</text>

            <rect x="470" y="304" width="370" height="90" rx="8" fill="#f0fdf4" stroke="#bbf7d0" />
            <text x="486" y="324" fontSize="7.5" fontWeight="700" fill="#15803d">决策规则</text>
            <text x="486" y="342" fontSize="6.5" fill="#475569">月用量 &lt; {breakEvenM.toFixed(0)} M：直接用 API，别自己养卡</text>
            <text x="486" y="358" fontSize="6.5" fill="#475569">稳定超过 3 倍平衡点：自建 + 弹性 API 兜峰值</text>
            <text x="486" y="374" fontSize="6.5" fill="#475569">数据不能出院：没得选，只能自建，认这个成本</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>卡时租</span>
        {[8, 12, 20].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (price === v ? ' primary' : '')} onClick={() => setPrice(v)}>
            ¥{v}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>利用率</span>
        {[0.3, 0.6, 0.9].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (util === v ? ' primary' : '')} onClick={() => setUtil(v)}>
            {(v * 100).toFixed(0)}%
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>API 单价</span>
        {[1.5, 3.5, 8].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (api === v ? ' primary' : '')} onClick={() => setApi(v)}>
            ¥{v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          ¥{perM.toFixed(2)}/M · 平衡 {breakEvenM.toFixed(0)} M
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />自建</span>
        <span><i style={{ background: '#2563eb' }} />云 API</span>
        <span><i style={{ background: '#15803d' }} />盈亏平衡</span>
      </div>
    </div>
  );
};

export default Costline;
