import React, { useState } from 'react';
import { useInView } from './svgkit';

const QUERIES = [
  { id: 'all', name: '全部查询', clip: 78, desc: 61, fuse: 84 },
  { id: 'sem', name: '语义类', clip: 88, desc: 62, fuse: 90, eg: '「温馨的客厅」' },
  { id: 'txt', name: '精确文字类', clip: 51, desc: 68, fuse: 79, eg: '「图上写着 ERROR 500」' },
  { id: 'obj', name: '具体物体类', clip: 83, desc: 79, fuse: 88, eg: '「红色雨伞」' },
  { id: 'rel', name: '关系类', clip: 54, desc: 48, fuse: 61, eg: '「人在狗左边」' },
];

const ROUTES = [
  { k: 'clip', name: 'CLIP 图-文直接检索', sub: '图片离线编码成向量', c: '#2563eb' },
  { k: 'desc', name: '先写描述再检索', sub: '多模态模型给每张图写一段话', c: '#b45309' },
  { k: 'fuse', name: 'CLIP + 描述双路融合', sub: 'RRF 合并去重', c: '#15803d' },
];

const Mmrag = ({ initialQuery = 'all' }) => {
  const [wrapRef] = useInView();
  const [qid, setQid] = useState(initialQuery);

  const cur = QUERIES.find((q) => q.id === qid) || QUERIES[0];

  const X0 = 196;
  const XW = 508;
  const lx = (v) => X0 + (v / 100) * XW;

  const heat = (v) => {
    if (v >= 85) return '#15803d';
    if (v >= 75) return '#65a30d';
    if (v >= 65) return '#b45309';
    return '#dc2626';
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">图片进检索的三个错法</div>
        <div className="demo-hint">
          最直觉的做法是「先让模型写一段描述，再拿描述做文本检索」——它是最差的一条，因为描述是有损压缩：模型只写它注意到的部分，
          图里的表格数据、角落小字全部丢掉。切到「精确文字类」看差距：CLIP 的 51% 掉得最惨，描述反而到 68%，
          所以两路融合才是 79%。两路的错不相关，这才是融合能到 84% 的原因。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 412" className="demo-svg" role="img" aria-label="三种图片检索方案的召回率对比">
          <defs>
            <clipPath id="mm-clip"><rect x="4" y="2" width="872" height="408" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#mm-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">
              recall@10 · {cur.name}{cur.eg ? `（${cur.eg}）` : ''}
            </text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">同一个图片库、同一批 query，三种召回方式各召回前 10 张，算命中率</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={lx(v)} y1="54" x2={lx(v)} y2="182" stroke="#f1f5f9" />
                <text x={lx(v)} y="192" textAnchor="middle" fontSize="6.2" fill="#94a3b8">{v}%</text>
              </g>
            ))}

            {ROUTES.map((r, i) => {
              const y = 62 + i * 42;
              const v = cur[r.k];
              const on = r.k === 'fuse';
              return (
                <g key={r.k}>
                  <text x="40" y={y + 11} fontSize="7.2" fontWeight={on ? 700 : 500} fill={on ? r.c : '#475569'}>{r.name}</text>
                  <text x="40" y={y + 23} fontSize="6" fill="#94a3b8">{r.sub}</text>

                  <rect x={X0} y={y + 2} width={XW} height="22" rx="5" fill="#f8fafc" />
                  <rect x={X0} y={y + 2} width={Math.max(2, (v / 100) * XW)} height="22" rx="5" fill={r.c} fillOpacity={on ? 0.85 : 0.42} />
                  <text x={lx(v) + 10} y={y + 17} fontSize="8.4" fontWeight="700" fill={r.c}>{v}%</text>
                </g>
              );
            })}

            <text x="40" y="212" fontSize="8" fontWeight="700" fill="#0f172a">五种查询类型下的强弱，能看出两路为什么互补</text>

            {['语义类', '精确文字', '具体物体', '关系类', '总体'].map((t, i) => (
              <text key={t} x={168 + i * 130 + 59} y="228" textAnchor="middle" fontSize="6.3" fill="#94a3b8">{t}</text>
            ))}

            {[{ k: 'clip', label: 'CLIP' }, { k: 'desc', label: '描述' }, { k: 'fuse', label: '融合' }].map((row, ri) => {
              const y = 236 + ri * 32;
              return (
                <g key={row.k}>
                  <text x="40" y={y + 19} fontSize="6.8" fontWeight={row.k === 'fuse' ? 700 : 500} fill={row.k === 'fuse' ? '#15803d' : '#475569'}>
                    {row.label}
                  </text>
                  {['sem', 'txt', 'obj', 'rel', 'all'].map((qk, ci) => {
                    const q = QUERIES.find((x) => x.id === qk);
                    const v = q[row.k];
                    const on = qk === qid;
                    const x = 168 + ci * 130;
                    return (
                      <g key={qk}>
                        <rect
                          x={x} y={y} width="118" height="26" rx="5"
                          fill={heat(v)} fillOpacity={on ? 0.88 : 0.24}
                          stroke={heat(v)} strokeOpacity={on ? 1 : 0.32} strokeWidth={on ? 1.6 : 0.8}
                        />
                        <text x={x + 59} y={y + 17} textAnchor="middle" fontSize="8" fontWeight={on ? 700 : 500} fill={on ? '#ffffff' : heat(v)}>
                          {v}%
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            <text x="40" y="342" fontSize="6.5" fill="#94a3b8">
              绿 = 强（≥85），黄绿 = 够用（75-84），橙 = 弱（65-74），红 = 不行（&lt;65）
            </text>

            <rect x="40" y="352" width="800" height="48" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="370" fontSize="7.2" fontWeight="700" fill="#b45309">
              描述是有损压缩：它只会写模型注意到的部分，表格数据、角落小字、精确配色全丢
            </text>
            <text x="56" y="386" fontSize="6.5" fill="#475569">
              而且描述写法受提示词影响 —— 换个提示词，同一个库的检索结果就变了，这在生产里是不可控的。所以别用它替代向量检索，只用它补一路。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>查询</span>
        {QUERIES.map((q) => (
          <button key={q.id} type="button" className={'demo-btn' + (qid === q.id ? ' primary' : '')} onClick={() => setQid(q.id)}>
            {q.name}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          CLIP {cur.clip}% · 描述 {cur.desc}% · 融合 {cur.fuse}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />CLIP 向量</span>
        <span><i style={{ background: '#b45309' }} />描述文本</span>
        <span><i style={{ background: '#15803d' }} />双路融合</span>
      </div>
    </div>
  );
};

export default Mmrag;
