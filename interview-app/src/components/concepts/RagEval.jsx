import React, { useState } from 'react';
import { useInView } from './svgkit';

// 15 条可答（gold 共 32 个）+ 5 条无答案
const CASES = [
  { id: 1, q: '定制商品拆封', g: 2, h50: 2, h8: 2, ok: true },
  { id: 2, q: '七天无理由起算', g: 2, h50: 2, h8: 2, ok: true },
  { id: 3, q: '跨境订单退款', g: 3, h50: 3, h8: 2, ok: true },
  { id: 4, q: '生鲜变质退货', g: 2, h50: 2, h8: 1, ok: false },
  { id: 5, q: '退款到账时间', g: 1, h50: 1, h8: 1, ok: true },
  { id: 6, q: '部分退款', g: 2, h50: 2, h8: 2, ok: true },
  { id: 7, q: '签收第 7 天整', g: 2, h50: 2, h8: 2, ok: true },
  { id: 8, q: '签收 7 天零 1 小时', g: 3, h50: 2, h8: 2, ok: true },
  { id: 9, q: '发票重开', g: 2, h50: 2, h8: 2, ok: true },
  { id: 10, q: '退款审核时限', g: 2, h50: 2, h8: 2, ok: true },
  { id: 11, q: '国际订单签收 9 天', g: 2, h50: 1, h8: 1, ok: true },
  { id: 12, q: '换货改退款', g: 2, h50: 2, h8: 1, ok: true },
  { id: 13, q: '退货运费谁承担', g: 2, h50: 2, h8: 2, ok: true },
  { id: 14, q: '会员折扣后退款', g: 2, h50: 2, h8: 1, ok: true },
  { id: 15, q: '退款失败排查', g: 3, h50: 2, h8: 2, ok: true },
  { id: 16, q: '支持加密货币付款吗', na: true, refused: true },
  { id: 17, q: '2023 版政策怎么写的', na: true, refused: true },
  { id: 18, q: '海外仓退货流程', na: true, refused: false },
  { id: 19, q: '企业月结账期', na: true, refused: true },
  { id: 20, q: '预售定金能退吗', na: true, refused: false },
];

const GOLD = CASES.filter((c) => !c.na).reduce((a, c) => a + c.g, 0);
const H50 = CASES.filter((c) => !c.na).reduce((a, c) => a + c.h50, 0);
const H8 = CASES.filter((c) => !c.na).reduce((a, c) => a + c.h8, 0);

const statusOf = (c) => {
  if (c.na) return c.refused ? 'refuse-ok' : 'hallucinate';
  if (c.h8 < c.g) return 'miss';
  return c.ok ? 'pass' : 'unfaithful';
};

const STYLE = {
  'refuse-ok': { bg: '#e1f5ee', stroke: '#0f766e', label: '正确拒答', color: '#0f766e' },
  hallucinate: { bg: '#fef2f2', stroke: '#be123c', label: '编了', color: '#be123c' },
  pass: { bg: '#f0fdf4', stroke: '#15803d', label: '通过', color: '#15803d' },
  unfaithful: { bg: '#fefce8', stroke: '#b45309', label: '答偏了', color: '#b45309' },
  miss: { bg: '#fef2f2', stroke: '#b91c1c', label: '召回漏了', color: '#b91c1c' },
};

const Refused = CASES.filter((c) => c.na && c.refused).length;
const NA = CASES.filter((c) => c.na).length;
const Faithful = CASES.filter((c) => !c.na && c.ok).length;

const RagEval = ({ initialFilter = 'all' }) => {
  const [wrapRef] = useInView();
  const [filter, setFilter] = useState(initialFilter);

  const dimmed = (c) => {
    const s = statusOf(c);
    if (filter === 'fail') return s === 'pass' || s === 'refuse-ok';
    if (filter === 'refuse') return !c.na;
    return false;
  };

  const metrics = [
    { k: 'recall@50', v: `${(H50 / GOLD * 100).toFixed(1)}%`, sub: `${H50}/${GOLD} 个 gold`, good: true },
    { k: 'recall@8', v: `${(H8 / GOLD * 100).toFixed(1)}%`, sub: `${H8}/${GOLD} 进拼装`, good: true },
    { k: 'MRR@10', v: '0.72', sub: '首个 gold 平均第 1.4 位', good: true },
    { k: 'precision@8', v: `${(1.7 / 8 * 100).toFixed(1)}%`, sub: '平均 1.7 条相关', good: true },
    { k: '忠实度', v: `${(Faithful / 15 * 100).toFixed(0)}%`, sub: `${Faithful}/15 条无编造`, good: true },
    { k: '拒答正确率', v: `${(Refused / NA * 100).toFixed(0)}%`, sub: `${Refused}/${NA} 条说了不知道`, good: false },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">20 条用例：90% 的召回，55% 的通过</div>
        <div className="demo-hint">
          绿色通过，黄色是召回到了但答偏，红色是召回漏了；青色是「无答案」用例被正确拒答，深红是编了一个答案。
          前 15 条可答、后 5 条材料里没有答案。点「只看失败」——7 条是材料没进 top8，2 条是把
          「预售定金能退吗」编了出来。只看 recall@50 这一个数，看不出后面两层掉了多少。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="20 条 RAG 评测用例的逐条结果">
          <defs>
            <clipPath id="re-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#re-clip)">
            {CASES.map((c, i) => {
              const col = i % 5;
              const row = Math.floor(i / 5);
              const x = 40 + col * 160;
              const y = 34 + row * 54;
              const s = STYLE[statusOf(c)];
              const dim = dimmed(c);
              return (
                <g key={c.id} opacity={dim ? 0.18 : 1}>
                  <rect x={x} y={y} width="150" height="46" rx="7" fill={s.bg} stroke={s.stroke} strokeWidth="1.2" />
                  <text x={x + 8} y={y + 14} fontSize="7" fill="#94a3b8">#{c.id}</text>
                  <text x={x + 30} y={y + 14} fontSize="7.5" fontWeight="700" fill={s.color}>{s.label}</text>
                  <text x={x + 8} y={y + 28} fontSize="8.5" fill="#0f172a">
                    {c.q.length > 11 ? `${c.q.slice(0, 11)}…` : c.q}
                  </text>
                  <text x={x + 8} y={y + 40} fontSize="7" fill="#94a3b8">
                    {c.na ? '材料里没有答案' : `gold ${c.g}　召回 ${c.h50}　进 top8 ${c.h8}`}
                  </text>
                </g>
              );
            })}

            {metrics.map((m, i) => {
              const x = 40 + i * 133;
              const y = 258;
              return (
                <g key={m.k}>
                  <rect x={x} y={y} width="125" height="66" rx="8" fill={m.good ? '#f0fdf4' : '#fef2f2'} stroke={m.good ? '#bbf7d0' : '#fecaca'} />
                  <text x={x + 10} y={y + 15} fontSize="7.5" fill="#64748b">{m.k}</text>
                  <text x={x + 10} y={y + 37} fontSize="15" fontWeight="700" fill={m.good ? '#15803d' : '#b91c1c'}>{m.v}</text>
                  <text x={x + 10} y={y + 54} fontSize="6.5" fill="#94a3b8">{m.sub}</text>
                </g>
              );
            })}

            <line x1="40" y1="336" x2="840" y2="336" stroke="#e2e8f0" />
            <rect x="40" y="346" width="800" height="40" rx="8" fill="#fef2f2" stroke="#fecaca" />
            <text x="54" y="363" fontSize="8.5" fontWeight="600" fill="#b91c1c">
              20 条里只有 {CASES.filter((c) => ['pass', 'refuse-ok'].includes(statusOf(c))).length} 条通过：7 条是材料没进 top8（recall@8 只有 78%），2 条是把没答案的题编了出来。
            </text>
            <text x="54" y="378" fontSize="8" fill="#b91c1c">
              recall@50 单个数字是 90.6%，看着能上线；一路掉到端到端就只剩 55%。每一层都在丢，逐条看才知道丢在哪一层。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className={'demo-btn' + (filter === 'all' ? ' primary' : '')} onClick={() => setFilter('all')}>
          全部 20 条
        </button>
        <button type="button" className={'demo-btn' + (filter === 'fail' ? ' primary' : '')} onClick={() => setFilter('fail')}>
          只看失败
        </button>
        <button type="button" className={'demo-btn' + (filter === 'refuse' ? ' primary' : '')} onClick={() => setFilter('refuse')}>
          只看无答案
        </button>
        <span className="demo-readout">
          通过 <b>{CASES.filter((c) => ['pass', 'refuse-ok'].includes(statusOf(c))).length}</b>/20
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          拒答 <b>{Refused}/{NA}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />通过</span>
        <span><i style={{ background: '#0f766e' }} />正确拒答</span>
        <span><i style={{ background: '#b45309' }} />答偏了</span>
        <span><i style={{ background: '#b91c1c' }} />召回漏了</span>
        <span><i style={{ background: '#be123c' }} />编了一个</span>
      </div>
    </div>
  );
};

export default RagEval;
