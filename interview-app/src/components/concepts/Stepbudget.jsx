import React, { useState } from 'react';
import { useInView } from './svgkit';

// 步数预算：成功率的边际收益在第 8 步就用完了，成本还在涨
const OPT = [
  { s: 3, succ: 68, cost: 0.0157, inTok: 6240 },
  { s: 5, succ: 86, cost: 0.032, inTok: 13300 },
  { s: 8, succ: 92, cost: 0.0651, inTok: 28240 },
  { s: 12, succ: 93.5, cost: 0.1255, inTok: 56280 },
  { s: 20, succ: 94, cost: 0.302, inTok: 140200 },
];

const Stepbudget = ({ initialIdx = 2 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);

  const Y0 = 296;
  const H = 208;
  const bx = (n) => 128 + n * 92;
  const py = (v) => Y0 - (v / 100) * H;
  const lc = (c) => (Math.log10(c) + 2.05) / 1.55;
  const ph = (c) => Math.max(4, lc(c) * H);
  const cur = OPT[i];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">步数上限从 5 放到 20，成功率只多 8 个点，成本翻九倍</div>
        <div className="demo-hint">
          折线是成功率，柱是单任务成本（对数轴）。第 8 步之后每多花一元只换 25 个点，再往上是 2.8 个点 —— 所以生产上一般卡在 8 到 10 步，超了走兜底。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="Agent 步数上限与成功率、成本的关系">
          <defs>
            <clipPath id="sb-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#sb-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">30 个多步任务：放宽步数上限，多救回来几个，多花多少钱</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">折线 = 成功率（左轴）　柱 = 单任务累计成本，对数轴（¥0.016 到 ¥0.30）</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1="104" y1={py(v)} x2="600" y2={py(v)} stroke="#f1f5f9" />
                <text x="98" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            <line x1="104" y1={Y0} x2="600" y2={Y0} stroke="#cbd5e1" />

            {OPT.map((o, j) => {
              const on = j === i;
              const w = 44;
              return (
                <g key={o.s} onClick={() => setI(j)} style={{ cursor: 'pointer' }}>
                  <rect x={bx(j) - w / 2} y={Y0 - ph(o.cost)} width={w} height={ph(o.cost)} rx="4" fill={on ? '#fed7aa' : '#f1f5f9'} stroke={on ? '#f59e0b' : 'none'} />
                  <text
                    x={bx(j)}
                    y={Y0 - 8}
                    textAnchor="middle"
                    fontSize="5.9"
                    fontWeight="700"
                    fill={on ? '#9a3412' : '#94a3b8'}
                  >¥{o.cost.toFixed(3)}</text>
                  <text x={bx(j)} y={Y0 + 16} textAnchor="middle" fontSize="6.4" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#64748b'}>{o.s} 步</text>
                </g>
              );
            })}
            <text x="350" y={Y0 + 34} textAnchor="middle" fontSize="6" fill="#94a3b8">max_steps 上限</text>

            <polyline
              points={OPT.map((o, j) => `${bx(j)},${py(o.succ)}`).join(' ')}
              fill="none"
              stroke="#7c3aed"
              strokeWidth="2"
            />
            {OPT.map((o, j) => (
              <g key={`s${o.s}`}>
                <circle cx={bx(j)} cy={py(o.succ)} r="3.4" fill="#ffffff" stroke="#7c3aed" strokeWidth="1.8" />
                <text x={bx(j)} y={py(o.succ) - 9} textAnchor="middle" fontSize="6.2" fontWeight="700" fill="#6d28d9">{o.succ}%</text>
              </g>
            ))}

            <line x1={bx(i)} y1="66" x2={bx(i)} y2={Y0} stroke="#7c3aed" strokeDasharray="3 3" opacity="0.35" />

            <rect x="620" y="76" width="220" height="118" rx="8" fill="#fff7ed" stroke="#fed7aa" />
            <text x="632" y="92" fontSize="6" fill="#c2410c">max_steps = {cur.s}</text>
            <text x="632" y="114" fontSize="15" fontWeight="700" fill="#b45309">¥{cur.cost.toFixed(4)}</text>
            <text x="700" y="114" fontSize="6.2" fill="#64748b">每个任务</text>
            <text x="632" y="132" fontSize="6.1" fill="#475569">成功率 {cur.succ}%，累计读入 {cur.inTok.toLocaleString()} token</text>
            <text x="632" y="147" fontSize="6.1" fill="#475569">第 {cur.s} 步的上下文已经是 {cur.inTok.toLocaleString()} token</text>
            <text x="632" y="162" fontSize="6.1" fill="#475569">——每多一步，前面全部内容再读一遍</text>
            <text x="632" y="180" fontSize="5.9" fill="#dc2626">成本涨得比步数快：8→20 步涨 4.6 倍</text>

            <rect x="620" y="206" width="220" height="94" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="632" y="222" fontSize="6" fontWeight="700" fill="#0f172a">生产上的三条线</text>
            <text x="632" y="238" fontSize="5.8" fill="#475569">步数上限 8：拦着别无限转</text>
            <text x="632" y="252" fontSize="5.8" fill="#475569">token 预算 3 万：到顶强制总结</text>
            <text x="632" y="266" fontSize="5.8" fill="#475569">成本上限 ¥0.08：按任务累计，超了</text>
            <text x="632" y="278" fontSize="5.8" fill="#475569">　　直接走兜底，别让它贵着失败</text>
            <text x="632" y="294" fontSize="5.8" fill="#94a3b8">三个上限谁先到算谁</text>

            <rect x="40" y="336" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="336" width="4" height="42" rx="2" fill="#f59e0b" />
            <text x="56" y="352" fontSize="6.8" fontWeight="700" fill="#0f172a">Agent 的成本不是线性的：每一步都要重读前面所有观察，O(n²)</text>
            <text x="56" y="367" fontSize="6.1" fill="#475569">这也解释了为什么「让它多想几步」在 demo 里很香、在账单上很痛 —— 20 步的上下文是 3 步的 22 倍。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>max_steps</span>
        <input
          type="range"
          min="0"
          max="4"
          step="1"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="步数上限"
        />
        <span className="demo-readout">{cur.s} 步</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          成功 {cur.succ}% · ¥{cur.cost.toFixed(4)}/任务
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#7c3aed' }} />成功率（左轴）</span>
        <span><i style={{ background: '#f59e0b' }} />单任务成本（对数轴）</span>
        <span>第 8 步是拐点</span>
      </div>
    </div>
  );
};

export default Stepbudget;
