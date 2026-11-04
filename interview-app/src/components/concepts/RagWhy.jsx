import React, { useState } from 'react';
import { useInView } from './svgkit';

// 语料：5000 篇 × 4500 token = 2250 万 token
const CORPUS = 5000 * 4500;

// 三条路各自的账（元）
const tuneCost = (upd) => 800 * upd * 12; // 每次更新要重训一次，含标注
const longCtxCost = (q) => (CORPUS / 1e6) * 0.5 * q * 365; // 每次查询全塞，¥0.5/百万 token
const ragCost = (q, upd) => 0.45 * upd * 12 + (2880 / 1e6) * 2 * q * 365; // 重索引 + 每次 2880 token

const money = (v) => {
  if (v >= 1e4) return `¥${(v / 1e4).toFixed(v >= 1e5 ? 0 : 1)} 万`;
  return `¥${Math.round(v).toLocaleString()}`;
};

// 对数刻度：100 元到 1000 万元
const LO = 2;
const HI = 7;
const BX = 132;
const BW = 660;
const posOf = (v) => {
  const lv = Math.log10(Math.max(10 ** LO, Math.min(10 ** HI, v)));
  return BX + ((lv - LO) / (HI - LO)) * BW;
};

const ROWS = [
  {
    key: 'tune',
    name: '微调',
    color: '#b45309',
    note: '每次更新都要重训，查询不额外花钱',
    per: (q, u) => `重训 ${u * 12} 次`,
  },
  {
    key: 'long',
    name: '全塞上下文',
    color: '#be123c',
    note: '每次查询都把 2250 万 token 送进去',
    per: (q) => `每次 ¥${((CORPUS / 1e6) * 0.5).toFixed(1)}`,
  },
  {
    key: 'rag',
    name: 'RAG',
    color: '#1d4ed8',
    note: '每次只处理 2880 token，更新只重索引',
    per: () => '每次 ¥0.006',
  },
];

const RagWhy = ({ initialQ = 1000, initialUpd = 4 }) => {
  const [wrapRef] = useInView();
  const [q, setQ] = useState(initialQ);
  const [upd, setUpd] = useState(initialUpd);

  const cost = {
    tune: tuneCost(upd),
    long: longCtxCost(q),
    rag: ragCost(q, upd),
  };
  const maxKey = Object.keys(cost).reduce((a, b) => (cost[a] > cost[b] ? a : b));
  const ratio = cost[maxKey] / cost.rag;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">三条路的年成本，差三个数量级</div>
        <div className="demo-hint">
          语料 5000 篇、2250 万 token。三条路的差别不在算法，在「每次查询要处理多少 token」。
          拖动两个档位看成本怎么变——「全塞上下文」随查询量线性爆炸，「微调」只随更新频率涨，「RAG」两条都涨得很慢。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="微调、长上下文、RAG 三条路的年成本对比">
          <defs>
            <clipPath id="rw-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rw-clip)">
            <text x="40" y="36" fontSize="9.5" fill="#94a3b8">
              语料 5000 篇 × 4500 token = 2250 万 token　·　窗口 128k 要装 176 次　·　RAG 一次只取 6 块 2880
            </text>

            {/* 对数刻度网格 */}
            {[2, 3, 4, 5, 6, 7].map((lv) => (
              <g key={lv}>
                <line x1={posOf(10 ** lv)} y1="58" x2={posOf(10 ** lv)} y2="286" stroke="#e2e8f0" strokeDasharray="3 3" />
                <text x={posOf(10 ** lv)} y="300" textAnchor="middle" fontSize="8" fill="#94a3b8">
                  {lv === 2 ? '100元' : lv === 7 ? '1000万' : `10^${lv}`}
                </text>
              </g>
            ))}

            {ROWS.map((r, i) => {
              const y = 72 + i * 76;
              const v = cost[r.key];
              const x2 = posOf(v);
              const isMax = r.key === maxKey;
              return (
                <g key={r.key}>
                  <text x="40" y={y + 12} fontSize="10.5" fontWeight="700" fill="#0f172a">{r.name}</text>
                  <text x="40" y={y + 28} fontSize="8" fill="#94a3b8">{r.per(q, upd)}</text>

                  <rect x={BX} y={y} width={BW} height="22" rx="4" fill="#f8fafc" />
                  <rect x={BX} y={y} width={Math.max(3, x2 - BX)} height="22" rx="4" fill={r.color} fillOpacity="0.9" />
                  {/* 条太长时把标签压进条内，否则会戳出右边界盖在刻度上 */}
                  {x2 > BX + BW - 76 ? (
                    <text x={x2 - 8} y={y + 15} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#ffffff">
                      {money(v)}
                    </text>
                  ) : (
                    <text x={x2 + 8} y={y + 15} fontSize="9.5" fontWeight="700" fill={r.color}>
                      {money(v)}
                    </text>
                  )}

                  <text x="40" y={y + 50} fontSize="8" fill="#64748b">
                    {isMax ? `${r.note}　← 贵在这里` : r.note}
                  </text>
                </g>
              );
            })}

            <line x1="40" y1="318" x2="840" y2="318" stroke="#e2e8f0" />

            <rect x="40" y="330" width="800" height="46" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="350" fontSize="9" fill="#1e40af" fontWeight="600">
              最贵的一条是「全塞上下文」，比 RAG 贵 {ratio >= 100 ? `${Math.round(ratio)} 倍` : `${ratio.toFixed(1)} 倍`}。
            </text>
            <text x="54" y="367" fontSize="8.5" fill="#1e40af">
              这个差距不来自模型能力，来自「每次查询要 prefill 多少 token」——输入长度和成本是线性关系。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>每日查询</span>
        {[100, 1000, 10000].map((n) => (
          <button key={n} type="button" className={'demo-btn' + (q === n ? ' primary' : '')} onClick={() => setQ(n)}>
            {n >= 10000 ? '1 万' : n >= 1000 ? '1000' : '100'}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>每月更新</span>
        {[1, 4, 20].map((n) => (
          <button key={n} type="button" className={'demo-btn' + (upd === n ? ' primary' : '')} onClick={() => setUpd(n)}>
            {n} 次
          </button>
        ))}
        <span className="demo-readout">
          最贵 / RAG = <b>{ratio >= 100 ? Math.round(ratio) : ratio.toFixed(1)}×</b>
        </span>
      </div>

      <div className="demo-legend">
        {ROWS.map((r) => (
          <span key={r.key}><i style={{ background: r.color }} />{r.name}</span>
        ))}
        <span><i style={{ background: '#e2e8f0' }} />对数刻度（每格 ×10）</span>
      </div>
    </div>
  );
};

export default RagWhy;
