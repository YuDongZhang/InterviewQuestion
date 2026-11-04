import React, { useState } from 'react';
import { useInView } from './svgkit';

// 24 种可能的输出形态 = 4 种开头 × 3 种字段结构 × 2 种结尾
const OPENERS = ['直接 {', '短前缀', '"分析如下"', '代码围栏'];
const STRUCTS = ['字段名对', '字段名简写', '多套一层'];
const ENDINGS = ['无尾注', '加解释'];

const CELL = 54;
const GAP = 8;
const GX = 48;
const GY = 92;

// 四层约束：角色砍掉闲聊腔开头，schema 砍字段结构，示例砍前缀，拒答规则砍尾注
const LAYERS = [
  {
    key: 'role',
    name: '角色',
    sub: '规则引擎，不是闲聊助手',
    keep: (r) => r <= 1,
    killed: 12,
    note: '开头是「分析如下」「代码围栏」的路径，跟「只输出 JSON 的规则引擎」这个人设不符，直接出局。',
  },
  {
    key: 'schema',
    name: 'Schema',
    sub: '字段名必须逐字匹配',
    keep: (r, c) => Math.floor(c / 2) === 0,
    killed: 8,
    note: '字段名简写、多套一层嵌套的都不合法。这一层砍得最狠，因为它作用在结构上。',
  },
  {
    key: 'shot',
    name: '示例',
    sub: '第一个字符就是 {',
    keep: (r) => r === 0,
    killed: 2,
    note: '示例的第一个 token 是 {，模型会跟着这个格式锚点走。前缀被剪掉。',
  },
  {
    key: 'refuse',
    name: '拒答规则',
    sub: '拒答也是结构化输出',
    keep: (r, c) => c % 2 === 0,
    killed: 1,
    note: '最后这条不是格式问题，是契约问题：拒答必须走 unknown 字段，不能加一句「抱歉」。',
  },
];

const ALIVE = 0;
const DEAD = -1;

const PromptShrink = ({ initialStep = 0 }) => {
  const [wrapRef] = useInView();
  const [step, setStep] = useState(initialStep);

  // 逐格算出「被第几层砍掉」
  const cells = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      let deadAt = ALIVE;
      for (let i = 0; i < LAYERS.length; i += 1) {
        if (!LAYERS[i].keep(r, c)) { deadAt = i; break; }
      }
      cells.push({ r, c, deadAt });
    }
  }
  const alive = cells.filter((x) => x.deadAt === ALIVE || x.deadAt >= step).length;
  const cutThisRound = step > 0 ? LAYERS[step - 1] : null;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">一句 Prompt 怎么把 24 条路砍到 1 条</div>
        <div className="demo-hint">
          输出不是「一段文字」，是 4 种开头 × 3 种字段结构 × 2 种结尾的 24 条路径。每加一层约束就砍掉一片，
          顺序是角色 → schema → 示例 → 拒答规则。最后剩下的那 1 条仍然可能填错内容——约束管形状，不管事实。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="Prompt 约束逐层削减输出空间">
          <defs>
            <clipPath id="sh-clip"><rect x="8" y="6" width="864" height="418" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#sh-clip)">
            <text x="48" y="60" fontSize="10" fill="#94a3b8">
              每个格子是一种合法可能的输出形态　·　行 = 开头方式　·　列 = 字段结构 × 结尾
            </text>

            {OPENERS.map((o, r) => (
              <text key={o} x="40" y={GY + r * (CELL + GAP) + 32} textAnchor="end" fontSize="9" fill="#64748b">
                {o}
              </text>
            ))}
            {STRUCTS.map((s, si) => (
              <text key={s} x={GX + si * 2 * (CELL + GAP) + CELL + GAP / 2} y="82" textAnchor="middle" fontSize="9" fill="#94a3b8">
                {s}
              </text>
            ))}

            {cells.map((cell) => {
              const x = GX + cell.c * (CELL + GAP);
              const y = GY + cell.r * (CELL + GAP);
              const isDead = cell.deadAt !== ALIVE && cell.deadAt < step;
              const justKilled = cell.deadAt !== ALIVE && cell.deadAt === step - 1;
              return (
                <g key={`${cell.r}-${cell.c}`}>
                  <rect
                    x={x}
                    y={y}
                    width={CELL}
                    height={CELL}
                    rx="6"
                    fill={isDead ? '#f1f5f9' : justKilled ? '#fee2e2' : '#dbeafe'}
                    stroke={isDead ? '#e2e8f0' : justKilled ? '#f87171' : '#93c5fd'}
                    strokeWidth={justKilled ? 1.6 : 1}
                  />
                  {isDead ? (
                    <g stroke="#cbd5e1" strokeWidth="1.4">
                      <line x1={x + 12} y1={y + 12} x2={x + CELL - 12} y2={y + CELL - 12} />
                      <line x1={x + CELL - 12} y1={y + 12} x2={x + 12} y2={y + CELL - 12} />
                    </g>
                  ) : (
                    <text x={x + CELL / 2} y={y + CELL / 2 + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#1d4ed8">
                      {['{', '前', '析', '栏'][cell.r]}
                    </text>
                  )}
                </g>
              );
            })}

            {/* 右侧读数 */}
            <rect x="470" y="92" width="370" height="132" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="488" y="116" fontSize="10" fill="#64748b">还活着的路径</text>
            <text x="488" y="152" fontSize="30" fontWeight="700" fill={alive === 1 ? '#0f766e' : '#1d4ed8'}>
              {alive}
              <tspan fontSize="12" fill="#94a3b8" fontWeight="400"> / 24</tspan>
            </text>
            <text x="600" y="152" fontSize="10" fill="#94a3b8">
              {alive === 24 ? '没有任何约束，形状全靠模型自觉' : alive === 1 ? '形状唯一了，但内容对不对是另一件事' : `第 ${step} 层砍掉 ${cutThisRound ? cutThisRound.killed : 0} 条`}
            </text>

            {/* 进度点 */}
            {LAYERS.map((L, i) => (
              <g key={L.key}>
                <circle cx={492 + i * 26} cy="196" r="6" fill={i < step ? '#1d4ed8' : '#e2e8f0'} />
                <text x={492 + i * 26} y="216" textAnchor="middle" fontSize="8" fill={i < step ? '#1d4ed8' : '#94a3b8'}>
                  {L.name === 'Schema' ? 'S' : L.name === '示例' ? '例' : L.name === '角色' ? '角' : '拒'}
                </text>
              </g>
            ))}

            {/* 说明 */}
            <rect x="470" y="238" width="370" height="112" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="488" y="262" fontSize="9.5" fill="#1e40af" fontWeight="600">
              {cutThisRound ? `${cutThisRound.name}：${cutThisRound.sub}` : '还没加约束'}
            </text>
            <foreignObject x="486" y="272" width="340" height="70">
              <div style={{ fontSize: '9.5px', lineHeight: 1.5, color: '#1e40af', fontFamily: 'inherit' }}>
                {cutThisRound ? cutThisRound.note : '24 条路径里只有 1 条是「开头直接 {、字段名对、不加尾注、拒答走 unknown」。没有约束时，模型在 24 条里随便走。'}
              </div>
            </foreignObject>

            <line x1="48" y1="368" x2="840" y2="368" stroke="#e2e8f0" />
            <text x="48" y="390" fontSize="9.5" fill="#64748b">
              算式：(1/3)^5 ≈ 0.41% —— 5 个字段各 3 种可能取值时，随机组合恰好合法的概率。
            </text>
            <text x="48" y="408" fontSize="9.5" fill="#94a3b8">
              约束的作用就是把这 242 条错误路径的概率直接归零，让模型只需要在剩下那 1 条上选内容。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {LAYERS.map((L, i) => (
          <button
            key={L.key}
            type="button"
            className={'demo-btn' + (step > i ? ' primary' : '')}
            onClick={() => setStep(step > i ? i : i + 1)}
          >
            {i + 1}. {L.name}
          </button>
        ))}
        <button type="button" className="demo-btn" onClick={() => setStep(4)}>全部叠加</button>
        <button type="button" className="demo-btn" onClick={() => setStep(0)}>重置</button>
        <span className="demo-readout">
          剩余 <b>{alive}</b> 条路径
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          累计削减 <b>{24 - alive}</b> 条
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dbeafe' }} />仍然合法</span>
        <span><i style={{ background: '#fee2e2' }} />刚刚被砍</span>
        <span><i style={{ background: '#f1f5f9' }} />已经出局</span>
        <span>约束管形状，事实正确仍然要靠校验</span>
      </div>
    </div>
  );
};

export default PromptShrink;
