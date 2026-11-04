import React, { useState } from 'react';
import { useInView } from './svgkit';

const STAGES = [
  {
    key: 'all',
    name: '全库',
    n: 35000,
    ret: '100%',
    title: '索引总量',
    fail: '这一层不丢东西。35000 块来自 5000 篇 × 平均 7 块（800 切块 + 120 重叠）。',
    fix: '块数由切分策略决定，改切分会同时改变这一层和后三层的数字。',
    color: '#475569',
  },
  {
    key: 'recall',
    name: '召回',
    n: 50,
    ret: '0.14%',
    title: '向量 + BM25 混合召回 top-50',
    fail: '答非所问，模型明显不知道有这份文档。这是最贵的一种失败。',
    fix: '改切分粒度（父子块）、换领域 embedding、加 BM25 补精确词、上多查询改写。',
    color: '#1d4ed8',
  },
  {
    key: 'rerank',
    name: '重排',
    n: 8,
    ret: '16%',
    title: 'cross-encoder 精排后保留 8 条',
    fail: '答案沾边却没说到点上，最相关的那块排在第 12 名，被截在门外。',
    fix: '上 cross-encoder、调 RRF 的 k、把召回 k 从 50 加到 100 再看 recall@100。',
    color: '#0f766e',
  },
  {
    key: 'pack',
    name: '拼装',
    n: 6,
    ret: '75%',
    title: '按预算和去重后进上下文',
    fail: '召回到了但没进 Prompt：预算截断、父子块去重删错、或最相关的被放在中间。',
    fix: '最相关贴末尾、父块只取一次、给输出预留 token、按不可替代性排序。',
    color: '#b45309',
  },
  {
    key: 'cite',
    name: '引用',
    n: 3,
    ret: '50%',
    title: '模型实际引用到的块',
    fail: '引用了不存在的编号，或引用的块其实不支持那句话——后者是隐性幻觉。',
    fix: '编号越界零成本拦截，抽样核对被引块与句子的支撑关系。',
    color: '#7c3aed',
  },
];

const MAX = 35000;
const BX = 100;
const BW = 420;

const RagPipe = ({ initialStage = 'recall' }) => {
  const [wrapRef] = useInView();
  const [sel, setSel] = useState(initialStage);
  const cur = STAGES.find((s) => s.key === sel) || STAGES[1];

  // 线性宽度会让后三层完全看不见，所以用「对数 + 下限」保证每层都有一小段
  const widthOf = (n) => 26 + ((Math.log10(n) / Math.log10(MAX)) * (BW - 26));

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">35000 块到 6 块，每一段都在丢什么</div>
        <div className="demo-hint">
          点任意一段看它的数量、保留率，以及「这一段坏了会表现成什么样」。最左边那段保留率只有 0.14%，
          但它决定上限；后面几段保留率高得多，却只能在剩下的候选里挑。宽度是对数刻度，否则后三层会缩成一条线。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="RAG 链路从 35000 块到 6 块的漏斗">
          <defs>
            <clipPath id="rp-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rp-clip)">
            <text x="40" y="34" fontSize="9.5" fill="#94a3b8">
              灰色底是「这一段之后还剩多少」　·　每次点击切换右侧说明
            </text>

            {STAGES.map((s, i) => {
              const y = 50 + i * 56;
              const w = widthOf(s.n);
              const on = s.key === sel;
              return (
                <g
                  key={s.key}
                  onClick={() => setSel(s.key)}
                  style={{ cursor: 'pointer' }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSel(s.key); }}
                >
                  <text x="40" y={y + 12} fontSize="10" fontWeight={on ? '700' : '400'} fill={on ? '#0f172a' : '#475569'}>
                    {s.name}
                  </text>
                  <text x="40" y={y + 24} fontSize="7" fill="#94a3b8">保留 {s.ret}</text>
                  <rect x={BX} y={y} width={BW} height="26" rx="5" fill="#f1f5f9" />
                  <rect
                    x={BX}
                    y={y}
                    width={w}
                    height="26"
                    rx="5"
                    fill={s.color}
                    fillOpacity={on ? 0.95 : 0.55}
                  />
                  {w > 78 ? (
                    <text x={BX + w - 8} y={y + 18} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#ffffff">
                      {s.n.toLocaleString()}
                    </text>
                  ) : (
                    <text x={BX + w + 8} y={y + 18} fontSize="9.5" fontWeight="700" fill={on ? s.color : '#64748b'}>
                      {s.n.toLocaleString()}
                    </text>
                  )}
                  {on ? <rect x={BX} y={y} width={BW} height="26" rx="5" fill="none" stroke={s.color} strokeWidth="1.5" /> : null}
                </g>
              );
            })}

            <text x="40" y="346" fontSize="8" fill="#94a3b8">
              对数宽度：35000 → 50 是 700 倍落差，线性刻度下后三层会看不见
            </text>

            {/* 右侧说明 */}
            <rect x="540" y="50" width="300" height="278" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="540" y="50" width="300" height="34" rx="10" fill={cur.color} />
            <rect x="540" y="72" width="300" height="12" fill={cur.color} />
            <text x="556" y="73" fontSize="10.5" fontWeight="700" fill="#ffffff">
              {cur.name} · {cur.n.toLocaleString()} 条
            </text>

            <text x="556" y="106" fontSize="8.5" fontWeight="700" fill="#0f172a">{cur.title}</text>

            <text x="556" y="132" fontSize="8.5" fontWeight="700" fill="#b91c1c">这一段坏了会怎样</text>
            <foreignObject x="556" y="138" width="270" height="62">
              <div style={{ fontSize: '8.5px', lineHeight: 1.55, color: '#475569', fontFamily: 'inherit' }}>
                {cur.fail}
              </div>
            </foreignObject>

            <text x="556" y="222" fontSize="8.5" fontWeight="700" fill="#15803d">该改哪里</text>
            <foreignObject x="556" y="228" width="270" height="82">
              <div style={{ fontSize: '8.5px', lineHeight: 1.55, color: '#475569', fontFamily: 'inherit' }}>
                {cur.fix}
              </div>
            </foreignObject>

            <line x1="556" y1="302" x2="824" y2="302" stroke="#e2e8f0" />
            <text x="556" y="318" fontSize="8" fill="#94a3b8">
              归因顺序：先查召回，再查排序，最后才怀疑模型
            </text>

            <line x1="40" y1="360" x2="840" y2="360" stroke="#e2e8f0" />
            <rect x="40" y="370" width="800" height="24" rx="6" fill="#eff6ff" />
            <text x="54" y="386" fontSize="8.5" fill="#1e40af">
              保留率最低的是召回段（0.14%），但它一次性决定了上限 —— 后面三段的保留率再高，也只能在剩下的候选里挑。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {STAGES.map((s) => (
          <button
            key={s.key}
            type="button"
            className={'demo-btn' + (s.key === sel ? ' primary' : '')}
            onClick={() => setSel(s.key)}
          >
            {s.name}
          </button>
        ))}
        <span className="demo-readout">
          当前 <b>{cur.name}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {cur.n.toLocaleString()} 条
        </span>
      </div>

      <div className="demo-legend">
        {STAGES.map((s) => (
          <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>
        ))}
      </div>
    </div>
  );
};

export default RagPipe;
