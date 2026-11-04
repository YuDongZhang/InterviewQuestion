import React, { useState } from 'react';
import { useInView } from './svgkit';

const CHUNKS = [
  { id: 1, name: '费用报销审批周期说明' },
  { id: 2, name: '差旅报销单审核流程' },
  { id: 3, name: '报销款项到账时间' },
  { id: 4, name: '报销单填写规范' },
  { id: 5, name: '财务共享中心联系方式' },
  { id: 6, name: '发票粘贴与扫描要求' },
  { id: 7, name: '报销系统操作手册' },
  { id: 8, name: '备用金与预支规则' },
  { id: 9, name: '各级审批权限表' },
  { id: 10, name: '报销被退回怎么处理' },
];

const MODES = {
  none: {
    name: '不改写',
    queries: [
      { tag: '原 query', text: '报销多久到账', hits: [3], ms: 3 },
    ],
    note: '原 query 只有 7 个字，和 800 token 的块做向量比对，长度差 100 倍。只命中了「到账时间」那一块，审批周期和流程都没进来。',
  },
  multi: {
    name: '多查询',
    queries: [
      { tag: '原 query', text: '报销多久到账', hits: [3], ms: 3 },
      { tag: '变体 1', text: '费用报销审批周期是几天', hits: [1, 2], ms: 3 },
      { tag: '变体 2', text: '差旅报销单审核流程与时长', hits: [2, 9], ms: 3 },
      { tag: '变体 3', text: '报销款项到账时间说明', hits: [3, 8], ms: 3 },
    ],
    note: '四个查询覆盖了「审批周期」「审核流程」「到账时间」三个不同主题，而这些词原 query 里一个都没有。原 query 必须保留做锚，变体会越生成越远。',
  },
  hyde: {
    name: 'HyDE',
    queries: [
      { tag: '假答案', text: '报销单提交后经直属主管与财务两级审批，通常 3 个工作日完成审核，审核通过后 5 个工作日内到账……', hits: [1, 3, 7], ms: 320 },
    ],
    note: '先让模型编一段答案，再用这段去检索。假答案的文体和长度都接近真文档，向量距离更近。代价是多一次生成调用（约 300ms）。',
  },
  subq: {
    name: '子问题拆解',
    queries: [
      { tag: '子问题 1', text: '报销审批要走几步、每步多久', hits: [1, 2, 9], ms: 3 },
      { tag: '子问题 2', text: '审核通过后多久到账', hits: [3], ms: 3 },
    ],
    note: '把一句含两个诉求的话拆成两个检索需求。不拆的话只会命中其中一边，另一半靠模型先验补——那是幻觉的高发场景。',
  },
};

const COLORS = ['#1d4ed8', '#0f766e', '#b45309', '#7c3aed'];

const QueryRewrite = ({ initialMode = 'multi' }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);
  const cur = MODES[mode];

  const union = [...new Set(cur.queries.flatMap((q) => q.hits))].sort((a, b) => a - b);
  const totalMs = cur.queries.reduce((a, q) => a + q.ms, 0);
  const inQuery = (cid) => cur.queries.map((q, i) => (q.hits.includes(cid) ? i : -1)).filter((i) => i >= 0);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一句提问，四种改写命中的块</div>
        <div className="demo-hint">
          右边 10 个块是知识库里所有和报销相关的内容，圆点表示「这条改写命中了它」。
          切到「不改写」只命中 1 块；「多查询」命中 5 块，因为它覆盖了审批周期、审核流程、到账时间三个主题；
          「HyDE」命中的块更贴题但可能带偏；「子问题拆解」把两个诉求分开查。底部是检索次数和延迟的账。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="四种查询改写策略的召回对比">
          <defs>
            <clipPath id="qr-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#qr-clip)">
            {/* 左：查询 */}
            <text x="40" y="28" fontSize="8.5" fontWeight="700" fill="#64748b">检索式</text>
            {cur.queries.map((q, i) => {
              const h = 42;
              const y = 38 + i * 50;
              return (
                <g key={q.tag}>
                  <rect x="40" y={y} width="330" height={h} rx="6" fill={i === 0 ? '#eff6ff' : '#f8fafc'} stroke={COLORS[i]} strokeWidth="1.2" />
                  <circle cx="54" cy={y + 14} r="4" fill={COLORS[i]} />
                  <text x="66" y={y + 17} fontSize="8" fontWeight="700" fill={COLORS[i]}>{q.tag}</text>
                  <foreignObject x="66" y={y + 22} width="292" height="16">
                    <div style={{ fontSize: '8px', lineHeight: 1.35, color: '#475569', fontFamily: 'inherit' }}>
                      {q.text.length > 34 ? `${q.text.slice(0, 34)}…` : q.text}
                    </div>
                  </foreignObject>
                  <text x="360" y={y + 17} textAnchor="end" fontSize="8" fill="#94a3b8">命中 {q.hits.length}</text>
                </g>
              );
            })}

            <text x="40" y={38 + cur.queries.length * 50 + 10} fontSize="8" fill="#94a3b8">
              {cur.queries.length} 次检索 × 约 {cur.queries[0].ms}ms = {totalMs}ms
            </text>

            {/* 右：块 */}
            <text x="400" y="28" fontSize="8.5" fontWeight="700" fill="#64748b">知识库里的 10 个块</text>
            {CHUNKS.map((c, i) => {
              const y = 36 + i * 26;
              const qs = inQuery(c.id);
              const hit = qs.length > 0;
              return (
                <g key={c.id}>
                  <rect x="400" y={y} width="440" height="22" rx="4" fill={hit ? '#f0fdf4' : '#ffffff'} stroke={hit ? '#bbf7d0' : '#eef2f6'} />
                  <text x="412" y={y + 15} fontSize="7.5" fill="#cbd5e1">{c.id}</text>
                  <text x="428" y={y + 15} fontSize="8.5" fill={hit ? '#0f172a' : '#94a3b8'}>{c.name}</text>
                  {[0, 1, 2, 3].map((qi) => (
                    <circle
                      key={qi}
                      cx={770 + qi * 16}
                      cy={y + 11}
                      r="5"
                      fill={qs.includes(qi) ? COLORS[qi] : '#f1f5f9'}
                      stroke={qs.includes(qi) ? 'none' : '#e2e8f0'}
                    />
                  ))}
                  {hit ? <text x="834" y={y + 15} textAnchor="end" fontSize="7.5" fontWeight="700" fill="#15803d">✓</text> : null}
                </g>
              );
            })}

            <line x1="40" y1="316" x2="840" y2="316" stroke="#e2e8f0" />

            <rect x="40" y="326" width="240" height="58" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="344" fontSize="8" fill="#1e40af">并集命中</text>
            <text x="54" y="370" fontSize="18" fontWeight="700" fill="#1e40af">{union.length} / 10</text>
            <text x="130" y="370" fontSize="8" fill="#1e40af">块</text>

            <rect x="296" y="326" width="240" height="58" rx="8" fill={totalMs > 100 ? '#fef2f2' : '#f0fdf4'} stroke={totalMs > 100 ? '#fecaca' : '#bbf7d0'} />
            <text x="310" y="344" fontSize="8" fill="#64748b">检索开销</text>
            <text x="310" y="370" fontSize="18" fontWeight="700" fill={totalMs > 100 ? '#b91c1c' : '#15803d'}>{totalMs}ms</text>
            <text x="386" y="370" fontSize="8" fill="#64748b">
              {totalMs > 100 ? '多了一次生成' : `相对生成 2400ms 可忽略`}
            </text>

            <rect x="552" y="326" width="288" height="58" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <foreignObject x="564" y="334" width="264" height="46">
              <div style={{ fontSize: '8px', lineHeight: 1.5, color: '#475569', fontFamily: 'inherit' }}>
                {cur.note}
              </div>
            </foreignObject>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {Object.keys(MODES).map((key) => (
          <button
            key={key}
            type="button"
            className={'demo-btn' + (key === mode ? ' primary' : '')}
            onClick={() => setMode(key)}
          >
            {MODES[key].name}
          </button>
        ))}
        <span className="demo-readout">
          并集 <b>{union.length}</b> 块
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          检索 <b>{cur.queries.length}</b> 次 / {totalMs}ms
        </span>
      </div>

      <div className="demo-legend">
        {cur.queries.map((q, i) => (
          <span key={q.tag}><i style={{ background: COLORS[i] }} />{q.tag}</span>
        ))}
        <span><i style={{ background: '#bbf7d0' }} />被命中</span>
      </div>
    </div>
  );
};

export default QueryRewrite;
