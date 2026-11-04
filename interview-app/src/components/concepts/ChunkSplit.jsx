import React, { useState } from 'react';
import { useInView } from './svgkit';

// 一篇 4500 token 的文档，按语义分成 5 段
const DOC = [
  { name: '概述', len: 700, color: '#94a3b8' },
  { name: '退款规定', len: 1100, color: '#1d4ed8' },
  { name: '时效表', len: 600, color: '#0f766e' },
  { name: '例外条款', len: 1000, color: '#b45309' },
  { name: '常见问题', len: 1100, color: '#7c3aed' },
];
const TOTAL = DOC.reduce((a, d) => a + d.len, 0); // 4500

// 段落的起止位置
let acc = 0;
const SEG = DOC.map((d) => {
  const s = { ...d, start: acc, end: acc + d.len };
  acc += d.len;
  return s;
});

const CHUNK = 800;
const OVERLAP = 120;

const buildChunks = (mode) => {
  if (mode === 'fixed') {
    const out = [];
    for (let s = 0; s < TOTAL; s += CHUNK) out.push({ start: s, end: Math.min(s + CHUNK, TOTAL) });
    return out;
  }
  if (mode === 'overlap') {
    const out = [];
    const step = CHUNK - OVERLAP;
    for (let s = 0; s < TOTAL; s += step) out.push({ start: s, end: Math.min(s + CHUNK, TOTAL) });
    return out;
  }
  // structure / parent 的父块都按语义段切
  return SEG.map((d) => ({ start: d.start, end: d.end }));
};

// 父子块：父块 5 个，子块每 300 切一段
const CHILDREN = [];
SEG.forEach((d, pi) => {
  for (let s = d.start; s < d.end; s += 300) {
    CHILDREN.push({ start: s, end: Math.min(s + 300, d.end), parent: pi });
  }
});

const XP = (tok) => 180 + (tok / TOTAL) * 610;

const MODES = [
  { key: 'fixed', name: '固定长度', desc: '每 800 硬切，不管句子' },
  { key: 'overlap', name: '固定 + 重叠', desc: '步长 680，重叠 120' },
  { key: 'structure', name: '按结构', desc: '跟着标题层级切' },
  { key: 'parent', name: '父子块', desc: '子块 300 检索，父块喂模型' },
];

const ChunkSplit = ({ initialMode = 'fixed' }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);

  const chunks = buildChunks(mode);
  const isParent = mode === 'parent';

  // 被切断的语义边界：某个段落边界落在块的内部（不是起点也不是终点）
  const cuts = SEG.slice(1).map((d) => d.start).filter((p) => chunks.some((c) => p > c.start && p < c.end));
  const healed = mode === 'overlap' ? cuts.length : mode === 'parent' ? cuts.length : 0;
  const indexTokens = (isParent ? CHILDREN : chunks).reduce((a, c) => a + (c.end - c.start), 0);
  const lens = (isParent ? CHILDREN : chunks).map((c) => c.end - c.start);
  const range = `${Math.min(...lens)}-${Math.max(...lens)}`;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一篇 4500 token 的文档，四种切法</div>
        <div className="demo-hint">
          上面那条是文档本身（5 个语义段），下面是切出来的块。红色虚线是被切断的语义边界——「固定长度」切断了 3 处，
          其中「退款规定」的上下两个边界都被切开，一段跨段条件句被劈成两半，两半都不成立。重叠能补回上下文，但块数和 token 都涨；
          父子块是唯一同时拿到「小块检索准」和「大块生成全」的做法。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="四种切分策略对比">
          <defs>
            <clipPath id="cs-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cs-clip)">
            <text x="40" y="30" fontSize="9" fill="#94a3b8">文档 4500 token</text>

            {/* 文档条 */}
            {SEG.map((d) => (
              <g key={d.name}>
                <rect x={XP(d.start)} y="38" width={XP(d.end) - XP(d.start)} height="22" fill={d.color} fillOpacity="0.85" />
                <text x={(XP(d.start) + XP(d.end)) / 2} y="53" textAnchor="middle" fontSize="8" fill="#ffffff" fontWeight="600">
                  {d.name}
                </text>
                <text x={(XP(d.start) + XP(d.end)) / 2} y="72" textAnchor="middle" fontSize="7.5" fill="#94a3b8">
                  {d.len}
                </text>
              </g>
            ))}

            {/* 切断标记 */}
            {cuts.map((p) => (
              <line
                key={p}
                x1={XP(p)}
                y1="38"
                x2={XP(p)}
                y2={isParent ? 224 : 118 + chunks.length * 24}
                stroke="#ef4444"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.65"
              />
            ))}

            <text x="40" y="104" fontSize="9" fontWeight="700" fill="#0f172a">
              {isParent ? '子块 17 个（建索引）' : `块 ${chunks.length} 个`}
            </text>

            {/* 块 */}
            {(isParent ? CHILDREN : chunks).map((c, i) => {
              const row = isParent ? Math.floor(i / 9) : i;
              const y = 114 + row * 24;
              const col = isParent ? i % 9 : 0;
              const xx = isParent ? 180 + col * 68 : XP(c.start);
              const ww = isParent ? 62 : XP(c.end) - XP(c.start);
              const ov = mode === 'overlap' && i > 0 ? XP(chunks[i - 1].end) - XP(c.start) : 0;
              return (
                <g key={`${c.start}-${i}`}>
                  <rect
                    x={xx}
                    y={y}
                    width={ww}
                    height="18"
                    rx="3"
                    fill={isParent ? DOC[c.parent].color : '#1d4ed8'}
                    fillOpacity={isParent ? 0.45 : 0.28}
                    stroke={isParent ? DOC[c.parent].color : '#1d4ed8'}
                    strokeWidth="1"
                  />
                  {ov > 0 ? <rect x={xx} y={y} width={ov} height="18" fill="#f59e0b" fillOpacity="0.7" /> : null}
                  <text x={xx + 3} y={y + 12.5} fontSize="7" fill="#1e3a8a">
                    {c.end - c.start}
                  </text>
                </g>
              );
            })}

            {isParent ? (
              <>
                <text x="40" y="196" fontSize="9" fontWeight="700" fill="#0f172a">父块 5 个（喂模型）</text>
                {SEG.map((d) => (
                  <g key={d.name}>
                    <rect
                      x={XP(d.start)}
                      y="208"
                      width={XP(d.end) - XP(d.start)}
                      height="20"
                      rx="3"
                      fill={d.color}
                      fillOpacity="0.28"
                      stroke={d.color}
                    />
                    <text x={(XP(d.start) + XP(d.end)) / 2} y="221" textAnchor="middle" fontSize="7.5" fill="#0f172a">
                      {d.len}
                    </text>
                  </g>
                ))}
                <text x="40" y="246" fontSize="8" fill="#64748b">
                  命中子块 → 按 parent_id 去重 → 取整段父块
                </text>
              </>
            ) : null}

            {/* 统计 */}
            <line x1="40" y1={isParent ? 264 : 268} x2="840" y2={isParent ? 264 : 268} stroke="#e2e8f0" />

            {[
              { k: '块数', v: isParent ? `17 子 + 5 父` : `${chunks.length}`, good: false },
              { k: '索引 token', v: indexTokens.toLocaleString(), good: false },
              { k: '块长范围', v: range, good: mode === 'structure' || isParent ? false : true },
              { k: '被切断的语义边界', v: `${cuts.length} 处${healed ? `（${healed} 处可救）` : ''}`, good: cuts.length === 0 || healed > 0 },
            ].map((s, i) => {
              const x = 40 + i * 202;
              const y = isParent ? 280 : 284;
              return (
                <g key={s.k}>
                  <rect x={x} y={y} width="190" height="46" rx="8" fill={s.good ? '#f0fdf4' : '#fef2f2'} stroke={s.good ? '#bbf7d0' : '#fecaca'} />
                  <text x={x + 12} y={y + 16} fontSize="7.5" fill="#64748b">{s.k}</text>
                  <text x={x + 12} y={y + 34} fontSize="11" fontWeight="700" fill={s.good ? '#15803d' : '#b91c1c'}>{s.v}</text>
                </g>
              );
            })}

            <rect x="40" y="342" width="800" height="46" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="361" fontSize="8.5" fill="#1e40af" fontWeight="600">
              {mode === 'fixed'
                ? '固定长度最省事，但它不认识句子：退款规定被切在 800 和 1600 两处，条件句的两半各自都不成立。'
                : mode === 'overlap'
                  ? '重叠 120 让每处切断都有 120 token 的缓冲，代价是块数从 6 涨到 7、索引 token 涨 16.7%。'
                  : mode === 'structure'
                    ? '按结构切块长极差很大（600 到 1100），短块会因为纯度高而挤掉长块，要补「最小块合并」。'
                    : '父子块：检索精度按子块算（300 token 纯度高），生成上下文按父块给（整段完整），代价是两套索引要维护。'}
            </text>
            <text x="54" y="378" fontSize="8" fill="#1e40af">
              索引 token 是建索引时全量编码的量，它决定建库成本；检索时只编码 query，与这个数无关。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            className={'demo-btn' + (m.key === mode ? ' primary' : '')}
            onClick={() => setMode(m.key)}
          >
            {m.name}
          </button>
        ))}
        <span className="demo-readout">
          <b>{MODES.find((m) => m.key === mode).desc}</b>
        </span>
      </div>

      <div className="demo-legend">
        {DOC.map((d) => (
          <span key={d.name}><i style={{ background: d.color }} />{d.name}</span>
        ))}
        <span><i style={{ background: '#f59e0b' }} />重叠区</span>
      </div>
    </div>
  );
};

export default ChunkSplit;
