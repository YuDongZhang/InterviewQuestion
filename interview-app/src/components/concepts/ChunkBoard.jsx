import React from 'react';
import { useInView } from './svgkit';

// 同一篇文档，三种切法。查询是「退款多久到账」，答案在第二节里。
const ROWS = [
  {
    key: '整篇一个块',
    color: '#1d4ed8',
    blocks: [{ t: ['退货条件 · 7 天无理由', '退款到账 · 审核后 1-3 个工作日', '换货流程 · 收到货 15 天内'], on: true, split: false }],
    score: 0.61,
    ctx: '660 字全塞进去',
    verdict: '命中，但噪声大',
    note: '块里混了两节无关内容，模型得自己在里面挑。上下文越长，越容易被中间那段干扰。',
  },
  {
    key: '按标题切',
    color: '#0f766e',
    blocks: [
      { t: ['一、退货条件', '7 天无理由，吊牌完整'], on: false, split: false },
      { t: ['二、退款到账', '审核通过后 1-3 个工作日原路退回'], on: true, split: false },
      { t: ['三、换货流程', '签收 15 天内可申请'], on: false, split: false },
    ],
    score: 0.83,
    ctx: '220 字，刚好一节',
    verdict: '命中，且干净',
    note: '一个块就是一件完整的事。语义边界和文档边界重合，这是最理想的切法。',
  },
  {
    key: '固定 110 字硬切',
    color: '#b45309',
    blocks: [
      { t: ['一、退货条件', '7 天无理由'], on: false, split: false },
      { t: ['吊牌完整，不影响二次', '销售'], on: false, split: false },
      { t: ['二、退款到账', '审核通过后'], on: true, split: true },
      { t: ['1-3 个工作日原路退回', '三、换货流程'], on: false, split: false },
      { t: ['签收 15 天内可申请', '运费自理'], on: false, split: false },
      { t: ['四、客服电话', '400-xxx'], on: false, split: false },
    ],
    score: 0.74,
    ctx: '110 字，但被切断了',
    verdict: '命中，答案却缺一半',
    note: '「审核通过后」命中，「1-3 个工作日」落到下一块。模型看到的是半句话，只能编。',
  },
];

const ChunkBoard = () => {
  const [wrapRef] = useInView();
  const X0 = 176;
  const WIDTH = 660;
  const H = 56;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">切块：检索质量的分水岭</div>
        <div className="demo-hint">
          同一篇文档、同一个查询「退款多久到账」，三种切法。绿色那块刚好是一节，答案是完整的；
          最后一行的硬切把「1-3 个工作日」切到了下一块，检索命中的是半句话 —— 模型只能靠猜补全，
          这就是最常见的幻觉来源之一。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 560" className="demo-svg" role="img" aria-label="三种文档切块策略的对比">
          <defs>
            <clipPath id="chunk-clip"><rect x="14" y="18" width="852" height="530" rx="12" /></clipPath>
          </defs>

          <g clipPath="url(#chunk-clip)">
            <text x="40" y="46" fontSize="12" fontWeight="700" fill="#0f172a">
              查询：退款多久到账？
            </text>
            <text x="216" y="46" fontSize="10" fill="#94a3b8">
              答案在原文档第二节：「审核通过后 1-3 个工作日原路退回」
            </text>

            {ROWS.map((row, ri) => {
              const y = 72 + ri * 128;
              const n = row.blocks.length;
              const gap = n === 1 ? 0 : n === 3 ? 6 : 5;
              const bw = (WIDTH - gap * (n - 1)) / n;
              return (
                <g key={row.key}>
                  <text x="40" y={y + 18} fontSize="11" fontWeight="700" fill={row.color}>
                    {row.key}
                  </text>
                  <text x="40" y={y + 36} fontSize="9" fill="#94a3b8">
                    {n} 个块
                  </text>

                  {row.blocks.map((b, i) => {
                    const x = X0 + i * (bw + gap);
                    return (
                      <g key={i}>
                        <rect
                          x={x}
                          y={y}
                          width={bw}
                          height={H}
                          rx="7"
                          fill={b.on ? `${row.color}14` : '#f8fafc'}
                          stroke={b.on ? row.color : '#e2e8f0'}
                          strokeWidth={b.on ? 1.8 : 1}
                          strokeDasharray={b.split ? '5 3' : 'none'}
                        />
                        {b.t.map((line, k) => (
                          <text
                            key={k}
                            x={x + 9}
                            y={y + 22 + k * 15}
                            fontSize="9.5"
                            fontWeight={k === 0 ? 700 : 400}
                            fill={k === 0 ? (b.on ? row.color : '#334155') : b.on ? '#334155' : '#94a3b8'}
                          >
                            {line.length > Math.floor(bw / 11) ? `${line.slice(0, Math.floor(bw / 11))}…` : line}
                          </text>
                        ))}
                        {b.split ? (
                          <text x={x + bw - 4} y={y - 5} textAnchor="end" fontSize="8" fill="#e11d48" fontWeight="600">
                            被切断
                          </text>
                        ) : null}
                        {b.on ? (
                          <circle cx={x + bw - 12} cy={y + 14} r="4" fill={row.color} />
                        ) : null}
                      </g>
                    );
                  })}

                  {/* 读数 */}
                  <text x={X0} y={y + H + 18} fontSize="9.5" fill="#64748b">
                    命中分 <tspan fontWeight="700" fill={row.color}>{row.score.toFixed(2)}</tspan>
                    {'　'}注入上下文 {row.ctx}
                  </text>
                  <text x={X0 + WIDTH} y={y + H + 18} textAnchor="end" fontSize="9.5" fontWeight="700" fill={row.color}>
                    {row.verdict}
                  </text>
                  <text x={X0} y={y + H + 34} fontSize="9" fill="#94a3b8">
                    {row.note}
                  </text>
                </g>
              );
            })}

            {/* 收束 */}
            <line x1="40" y1="492" x2="840" y2="492" stroke="#e2e8f0" />
            <rect x="40" y="504" width="800" height="34" rx="7" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="525" fontSize="10.5" fill="#1e40af" fontWeight="600">
              实践里的默认值：先按标题切，太长再按句号二次切，块与块之间留 10%–20% 的重叠 —— 重叠就是给「被切断」留的后路。
            </text>
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        <span className="demo-readout">
          三种切法的命中分：<b>0.61</b> / <b>0.83</b> / <b>0.74</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          但只有第二种把完整答案交了出去
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f766e' }} />命中且完整</span>
        <span><i style={{ background: '#b45309' }} />命中但被切断</span>
        <span><i style={{ background: '#1d4ed8' }} />命中但噪声大</span>
        <span>虚线边框 = 答案跨块</span>
      </div>
    </div>
  );
};

export default ChunkBoard;
