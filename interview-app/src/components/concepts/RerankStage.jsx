import React, { useState } from 'react';
import { useInView } from './svgkit';

// 12 条候选，5 条是 gold。vec = 向量相似度，cross = 交叉编码器分数
const DOCS = [
  { id: 'c4', name: '售后政策第三章', vec: 0.842, cross: 0.94, gold: true },
  { id: 'c1', name: '退款流程总览', vec: 0.811, cross: 0.88, gold: false },
  { id: 'c2', name: '支付渠道说明', vec: 0.795, cross: 0.55, gold: false },
  { id: 'c5', name: '退款审核时限', vec: 0.788, cross: 0.85, gold: true },
  { id: 'c7', name: '退款到账 FAQ', vec: 0.762, cross: 0.82, gold: true },
  { id: 'c6', name: '客服话术模板', vec: 0.751, cross: 0.19, gold: false },
  { id: 'c8', name: '售后政策第二章', vec: 0.733, cross: 0.79, gold: true },
  { id: 'c9', name: '银行处理时效', vec: 0.708, cross: 0.42, gold: true },
  { id: 'c3', name: '财务对账流程', vec: 0.695, cross: 0.21, gold: false },
  { id: 'c11', name: '退款失败排查', vec: 0.681, cross: 0.48, gold: false },
  { id: 'c10', name: '发票开具说明', vec: 0.672, cross: 0.12, gold: false },
  { id: 'c12', name: '会员权益说明', vec: 0.651, cross: 0.08, gold: false },
];

const SHOW = 8;
const GOLD = DOCS.filter((d) => d.gold).length;

const dcg = (list) =>
  list.reduce((a, d, i) => a + (d.gold ? 1 / Math.log2(i + 2) : 0), 0);

const IDCG = (() => {
  const ideal = [...DOCS].sort((a, b) => (b.gold ? 1 : 0) - (a.gold ? 1 : 0));
  return dcg(ideal.slice(0, 6));
})();

const RerankStage = ({ initialK = 50 }) => {
  const [wrapRef] = useInView();
  const [k, setK] = useState(initialK);
  const [serial, setSerial] = useState(false);

  const byVec = [...DOCS].sort((a, b) => b.vec - a.vec);
  const byCross = [...DOCS].sort((a, b) => b.cross - a.cross);

  const hitVec = byVec.slice(0, 6).filter((d) => d.gold).length;
  const hitCross = byCross.slice(0, 6).filter((d) => d.gold).length;
  const ndcgVec = dcg(byVec.slice(0, 6)) / IDCG;
  const ndcgCross = dcg(byCross.slice(0, 6)) / IDCG;

  const batches = Math.ceil(k / 25);
  const ms = serial ? k * 4 : batches * 25;

  // 左列位置 → 右列位置，用来画连线
  const posRight = {};
  byCross.slice(0, SHOW).forEach((d, i) => { posRight[d.id] = i; });

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">重排前后：哪几条从门外跳进了前六</div>
        <div className="demo-hint">
          左列按向量相似度排，右列按 cross-encoder 排。看连线——「售后政策第二章」和「银行处理时效」原本排在 7、8 名门外，
          重排后进了前六，它们的共同点是标题不相关但正文有直接答案。反过来「支付渠道说明」标题像、正文没答案，从第 3 掉到第 6。
          把「串行」打开看延迟从 50ms 涨到 200ms。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="向量召回与 cross-encoder 重排的名次对比">
          <defs>
            <clipPath id="rs-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rs-clip)">
            <text x="40" y="28" fontSize="9" fill="#94a3b8">查询</text>
            <text x="80" y="28" fontSize="10" fontWeight="700" fill="#0f172a">退款要几天到账</text>

            <text x="40" y="48" fontSize="8.5" fontWeight="700" fill="#1d4ed8">① 向量相似度 · 双塔各自编码</text>
            <text x="470" y="48" fontSize="8.5" fontWeight="700" fill="#0f766e">② cross-encoder · 拼一起过一遍</text>

            {/* 连线：先画，压在方块下面 */}
            {byVec.slice(0, SHOW).map((d, i) => {
              const j = posRight[d.id];
              if (j === undefined) return null;
              const y1 = 74 + i * 30;
              const y2 = 74 + j * 30;
              return (
                <line
                  key={d.id}
                  x1="392"
                  y1={y1}
                  x2="470"
                  y2={y2}
                  stroke={d.gold ? '#f59e0b' : '#cbd5e1'}
                  strokeWidth={d.gold ? 1.6 : 1}
                  opacity={d.gold ? 0.9 : 0.5}
                />
              );
            })}

            {byVec.slice(0, SHOW).map((d, i) => {
              const y = 62 + i * 30;
              const inTop6 = i < 6;
              return (
                <g key={d.id}>
                  <rect x="40" y={y} width="352" height="26" rx="5" fill={d.gold ? '#fffbeb' : '#ffffff'} stroke={inTop6 ? '#1d4ed8' : '#e8edf3'} strokeWidth={inTop6 ? 1.3 : 1} />
                  <text x="52" y={y + 17} fontSize="8.5" fontWeight="700" fill="#94a3b8">{i + 1}</text>
                  <text x="74" y={y + 17} fontSize="9" fill="#0f172a">{d.name}</text>
                  {d.gold ? <text x="200" y={y + 17} fontSize="7" fill="#b45309">gold</text> : null}
                  <text x="378" y={y + 17} textAnchor="end" fontSize="8" fontFamily="monospace" fill={d.gold ? '#b45309' : '#94a3b8'}>
                    {d.vec.toFixed(3)}
                  </text>
                  {i === 5 ? <line x1="40" y1={y + 30} x2="392" y2={y + 30} stroke="#1d4ed8" strokeDasharray="4 3" /> : null}
                </g>
              );
            })}

            {byCross.slice(0, SHOW).map((d, i) => {
              const y = 62 + i * 30;
              const inTop6 = i < 6;
              return (
                <g key={d.id}>
                  <rect x="470" y={y} width="330" height="26" rx="5" fill={d.gold ? '#fffbeb' : '#ffffff'} stroke={inTop6 ? '#0f766e' : '#e8edf3'} strokeWidth={inTop6 ? 1.3 : 1} />
                  <text x="482" y={y + 17} fontSize="8.5" fontWeight="700" fill="#94a3b8">{i + 1}</text>
                  <text x="504" y={y + 17} fontSize="9" fill="#0f172a">{d.name}</text>
                  {d.gold ? <text x="630" y={y + 17} fontSize="7" fill="#b45309">gold</text> : null}
                  <text x="786" y={y + 17} textAnchor="end" fontSize="8" fontFamily="monospace" fill={d.gold ? '#0f766e' : '#94a3b8'}>
                    {d.cross.toFixed(2)}
                  </text>
                  {i === 5 ? <line x1="470" y1={y + 30} x2="800" y2={y + 30} stroke="#0f766e" strokeDasharray="4 3" /> : null}
                </g>
              );
            })}

            {/* 指标 */}
            <rect x="40" y="312" width="390" height="66" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="54" y="330" fontSize="8" fill="#64748b">
              recall@6（{GOLD} 个 gold 里进了几个）
            </text>
            <text x="54" y="356" fontSize="15" fontWeight="700" fill="#94a3b8">
              {(hitVec / GOLD * 100).toFixed(0)}%
            </text>
            <text x="96" y="356" fontSize="12" fill="#cbd5e1">→</text>
            <text x="116" y="356" fontSize="15" fontWeight="700" fill="#15803d">
              {(hitCross / GOLD * 100).toFixed(0)}%
            </text>
            <text x="158" y="356" fontSize="8.5" fill="#64748b">重排后多捞回 {hitCross - hitVec} 个</text>

            <text x="290" y="330" fontSize="8" fill="#64748b">NDCG@6</text>
            <text x="290" y="356" fontSize="15" fontWeight="700" fill="#94a3b8">{ndcgVec.toFixed(3)}</text>
            <text x="340" y="356" fontSize="12" fill="#cbd5e1">→</text>
            <text x="356" y="356" fontSize="15" fontWeight="700" fill="#15803d">{ndcgCross.toFixed(3)}</text>

            <rect x="440" y="312" width="400" height="66" rx="8" fill={ms > 150 ? '#fef2f2' : '#f0fdf4'} stroke={ms > 150 ? '#fecaca' : '#bbf7d0'} />
            <text x="454" y="330" fontSize="8" fill="#64748b">
              延迟拆分（候选 {k} 条，{serial ? '串行' : `batch 25 × ${batches} 批`}）
            </text>
            <text x="454" y="352" fontSize="9" fill="#475569">
              召回 3ms　+　重排 <tspan fontWeight="700" fill={ms > 150 ? '#b91c1c' : '#15803d'}>{ms}ms</tspan>　+　生成 2400ms
            </text>
            <rect x="454" y="360" width="372" height="8" rx="4" fill="#e2e8f0" />
            <rect x="454" y="360" width={Math.max(2, (3 / 2403) * 372)} height="8" rx="4" fill="#1d4ed8" />
            <rect x={454 + (3 / 2403) * 372} y="360" width={Math.min(370, (ms / 2403) * 372)} height="8" fill="#0f766e" />
            <text x="826" y="352" textAnchor="end" fontSize="8" fill="#94a3b8">{(ms / 2403 * 100).toFixed(1)}%</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>召回候选</span>
        {[50, 100, 200].map((n) => (
          <button key={n} type="button" className={'demo-btn' + (k === n ? ' primary' : '')} onClick={() => setK(n)}>
            {n}
          </button>
        ))}
        <button type="button" className={'demo-btn' + (serial ? ' primary' : '')} onClick={() => setSerial(!serial)}>
          串行（不 batch）
        </button>
        <span className="demo-readout">
          recall@6 <b>{(hitVec / GOLD * 100).toFixed(0)}% → {(hitCross / GOLD * 100).toFixed(0)}%</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          重排 <b>{ms}ms</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />向量排名</span>
        <span><i style={{ background: '#0f766e' }} />重排后</span>
        <span><i style={{ background: '#f59e0b' }} />gold（含答案的块）</span>
      </div>
    </div>
  );
};

export default RerankStage;
