import React, { useState } from 'react';
import { useInView } from './svgkit';

const K = 60;
const rrf = (r) => (r ? 1 / (K + r) : 0);

// 每条查询：候选项里 vec / bm 是各自排名（null 表示没召回）
const QUERIES = [
  {
    key: 'code',
    label: '错误码',
    q: 'ERR_CONN_4021 是什么问题',
    note: '向量把「连接」的语义全召回了，但分不出 4021 和 4003；BM25 只认这一个 token。',
    docs: [
      { name: 'ERR_CONN_4021 超时排查', vec: 12, bm: 1 },
      { name: '连接失败通用排查手册', vec: 1, bm: null },
      { name: '网络超时错误码总表', vec: 3, bm: 2 },
      { name: '网关重试与熔断策略', vec: 2, bm: null },
      { name: '错误码命名规范', vec: 5, bm: 9 },
    ],
  },
  {
    key: 'oral',
    label: '口语提问',
    q: '东西坏了能退吗',
    note: 'BM25 对这句话几乎零命中（和「商品质量问题退货流程」没有字面重叠），全靠向量救。',
    docs: [
      { name: '商品质量问题退货流程', vec: 1, bm: null },
      { name: '七天无理由退货说明', vec: 3, bm: null },
      { name: '退货', vec: 6, bm: 1 },
      { name: '售后政策总览', vec: 2, bm: 7 },
      { name: '退款到账时间', vec: 8, bm: 3 },
    ],
  },
  {
    key: 'model',
    label: '型号',
    q: 'AX-200B 的功率是多少',
    note: 'B 和 C 在向量空间里几乎是一个点（4 和 3），BM25 能分开但只差一个名次——融合后两者只差 0.005%。',
    docs: [
      { name: 'AX-200B 规格参数', vec: 4, bm: 1 },
      { name: 'AX-200C 规格参数', vec: 3, bm: 2 },
      { name: 'AX 系列产品总览', vec: 1, bm: 6 },
      { name: 'AX-200 系列选型指南', vec: 2, bm: 4 },
    ],
  },
];

const tagOf = (d) => {
  if (d.vec && d.bm) return { txt: '两路都有', color: '#0f766e', bg: '#e1f5ee' };
  if (d.vec) return { txt: '只向量', color: '#1d4ed8', bg: '#e8f0fe' };
  return { txt: '只 BM25', color: '#b45309', bg: '#fef3c7' };
};

const HybridRank = ({ initialQuery = 'code' }) => {
  const [wrapRef] = useInView();
  const [qi, setQi] = useState(initialQuery);
  const cur = QUERIES.find((q) => q.key === qi) || QUERIES[0];

  const byVec = [...cur.docs].filter((d) => d.vec).sort((a, b) => a.vec - b.vec);
  const byBm = [...cur.docs].filter((d) => d.bm).sort((a, b) => a.bm - b.bm);
  const fused = [...cur.docs]
    .map((d) => ({ ...d, score: rrf(d.vec) + rrf(d.bm) }))
    .sort((a, b) => b.score - a.score);

  const best = fused[0].score;
  const gap = fused.length > 1 ? ((fused[0].score - fused[1].score) / fused[0].score) * 100 : 0;

  const col = [
    { title: '向量排名', list: byVec, keyOf: 'vec', color: '#1d4ed8' },
    { title: 'BM25 排名', list: byBm, keyOf: 'bm', color: '#b45309' },
    { title: 'RRF 融合', list: fused, keyOf: 'score', color: '#0f766e' },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一批候选，三种排名：向量、BM25、RRF</div>
        <div className="demo-hint">
          三列是同一批文档的三次排序。切到「错误码」看 BM25 怎么把只出现 3 次的错误码顶到第一；
          切到「口语提问」看向量怎么救回 BM25 的零命中；切到「型号」看 B 和 C 在融合后只差 0.005%。
          注意「只向量」和「只 BM25」的文档在融合后会掉队 —— 这是 RRF 偏好「两路共识」的直接后果。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="向量、BM25、RRF 三种排名的对比">
          <defs>
            <clipPath id="hr-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#hr-clip)">
            <text x="40" y="28" fontSize="9" fill="#94a3b8">查询</text>
            <text x="82" y="28" fontSize="10" fontWeight="700" fill="#0f172a">{cur.q}</text>

            {col.map((c, ci) => {
              const x = 40 + ci * 272;
              return (
                <g key={c.title}>
                  <rect x={x} y="42" width="256" height="252" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
                  <rect x={x} y="42" width="256" height="26" rx="10" fill={c.color} />
                  <rect x={x} y="58" width="256" height="10" fill={c.color} />
                  <text x={x + 12} y="60" fontSize="9" fontWeight="700" fill="#ffffff">{c.title}</text>
                  {ci === 2 ? (
                    <text x={x + 244} y="60" textAnchor="end" fontSize="7.5" fill="#d1fae5">1/(60+rank)</text>
                  ) : null}

                  {c.list.slice(0, 5).map((d, i) => {
                    const y = 78 + i * 42;
                    const tag = tagOf(d);
                    const isTop = i === 0;
                    return (
                      <g key={d.name}>
                        <rect
                          x={x + 8}
                          y={y}
                          width="240"
                          height="36"
                          rx="6"
                          fill={isTop ? '#ffffff' : '#ffffff'}
                          stroke={isTop ? c.color : '#e8edf3'}
                          strokeWidth={isTop ? 1.6 : 1}
                        />
                        <circle cx={x + 24} cy={y + 13} r="9" fill={c.color} fillOpacity={isTop ? 1 : 0.16} />
                        <text x={x + 24} y={y + 16} textAnchor="middle" fontSize="8.5" fontWeight="700" fill={isTop ? '#ffffff' : c.color}>
                          {i + 1}
                        </text>

                        <text x={x + 40} y={y + 16} fontSize="8.5" fontWeight={isTop ? '700' : '400'} fill="#0f172a">
                          {d.name.length > 14 ? `${d.name.slice(0, 14)}…` : d.name}
                        </text>

                        {ci === 2 ? (
                          <>
                            <text x={x + 40} y={y + 29} fontSize="7" fill="#64748b">
                              {d.vec ? `向量 #${d.vec}` : '向量未召回'}
                              {'　'}
                              {d.bm ? `BM25 #${d.bm}` : 'BM25 未召回'}
                            </text>
                            <text x={x + 240} y={y + 22} textAnchor="end" fontSize="9" fontWeight="700" fill={c.color}>
                              {d.score.toFixed(4)}
                            </text>
                          </>
                        ) : (
                          <>
                            <text x={x + 40} y={y + 29} fontSize="7" fill="#64748b">
                              {c.keyOf === 'vec' ? `向量 #${d.vec}` : `BM25 #${d.bm}`}
                              {'　·　'}
                              {d.vec && d.bm ? `另一路 #${c.keyOf === 'vec' ? d.bm : d.vec}` : '另一路未召回'}
                            </text>
                            <rect x={x + 188} y={y + 6} width="52" height="13" rx="6" fill={tag.bg} />
                            <text x={x + 214} y={y + 15.5} textAnchor="middle" fontSize="6.5" fill={tag.color}>{tag.txt}</text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            <line x1="40" y1="306" x2="840" y2="306" stroke="#e2e8f0" />

            <rect x="40" y="316" width="800" height="30" rx="6" fill="#f8fafc">
              <title>{cur.note}</title>
            </rect>
            <foreignObject x="52" y="320" width="776" height="24">
              <div style={{ fontSize: '8.5px', lineHeight: 1.5, color: '#475569', fontFamily: 'inherit' }}>
                {cur.note}
              </div>
            </foreignObject>

            <rect x="40" y="352" width="800" height="34" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="368" fontSize="8.5" fill="#1e40af" fontWeight="600">
              融合后第 1 名与第 2 名的分差：{(gap).toFixed(2)}%
            </text>
            <text x="54" y="381" fontSize="8" fill="#1e40af">
              {gap < 1
                ? '差得太小 —— RRF 把头部压平了，这个差距不足以稳定排序，需要 rerank 才能把真正相关的那条拉开。'
                : '差得够开，融合结果可以直接用；分差小于 1% 时就要靠 rerank 决胜负。'}
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {QUERIES.map((q) => (
          <button
            key={q.key}
            type="button"
            className={'demo-btn' + (q.key === qi ? ' primary' : '')}
            onClick={() => setQi(q.key)}
          >
            {q.label}
          </button>
        ))}
        <span className="demo-readout">
          融合第 1 <b>{best.toFixed(4)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />只在向量召回</span>
        <span><i style={{ background: '#b45309' }} />只在 BM25 召回</span>
        <span><i style={{ background: '#0f766e' }} />两路都有</span>
      </div>
    </div>
  );
};

export default HybridRank;
