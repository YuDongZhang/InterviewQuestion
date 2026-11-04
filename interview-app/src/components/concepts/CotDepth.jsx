import React, { useState } from 'react';
import { useInView } from './svgkit';

const LAYERS = 32;
const STEP_OPTIONS = [1, 2, 3, 5, 8, 12];

const CotDepth = ({ initialSteps = 8, initialTask = 'math' }) => {
  const [wrapRef] = useInView();
  const [steps, setSteps] = useState(initialSteps);
  const [task, setTask] = useState(initialTask);

  const depth = LAYERS * steps;
  const outTok = 45 * steps + 20;
  const cost = outTok / 65;

  const TY0 = 96;
  const TY1 = 306;
  const blockH = Math.min(26, (TY1 - TY0) / steps - 2);
  const gap = blockH < 20 ? 1.5 : 3;

  const math = task === 'math';

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">草稿纸值多少层：一次前向 vs 八步推理</div>
        <div className="demo-hint">
          Transformer 的串行深度等于层数。直接给答案只穿过 32 层，输出八步中间结果就是 8 × 32 = 256 层。
          GSM8K 上 PaLM 540B 从 17.9% 到 56.9%，差的就是这 224 层。切到「事实问答」看同一套机制为什么变成负收益。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="直接回答与思维链的等效串行深度对比">
          <defs>
            <clipPath id="cot-clip"><rect x="8" y="6" width="864" height="418" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cot-clip)">
            {/* 左：直接答 */}
            <rect x="40" y="62" width="180" height="244" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="130" y="84" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">直接答</text>
            {Array.from({ length: 8 }).map((_, i) => (
              <rect key={i} x="82" y={98 + i * 15} width="96" height="11" rx="2" fill="#cbd5e1" />
            ))}
            <text x="130" y="238" textAnchor="middle" fontSize="9" fill="#64748b">32 层，一次穿过</text>
            <text x="130" y="270" textAnchor="middle" fontSize="16" fontWeight="700" fill="#475569">17.9%</text>
            <text x="130" y="288" textAnchor="middle" fontSize="8.5" fill="#94a3b8">GSM8K · PaLM 540B</text>

            {/* 右：CoT 塔 */}
            <text x="330" y="84" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              思维链 {steps} 步
            </text>
            {Array.from({ length: steps }).map((_, i) => {
              const y = TY0 + i * (blockH + gap);
              return (
                <g key={i}>
                  <rect x="256" y={y} width="148" height={blockH} rx="3" fill="#1d4ed8" fillOpacity={0.16 + (i / steps) * 0.5} stroke="#1d4ed8" strokeWidth="0.8" />
                  <text x="266" y={y + blockH / 2 + 3} fontSize={blockH < 16 ? 7 : 8.5} fill="#1e3a8a">
                    第 {i + 1} 步
                  </text>
                  <text x="396" y={y + blockH / 2 + 3} textAnchor="end" fontSize={blockH < 16 ? 7 : 8.5} fill="#1e40af" fontWeight="600">
                    32 层
                  </text>
                </g>
              );
            })}
            <line x1="418" y1={TY0} x2="418" y2={TY1} stroke="#1d4ed8" strokeWidth="1.6" markerEnd="url(#cot-arrow)" />
            <defs>
              <marker id="cot-arrow" markerWidth="7" markerHeight="7" refX="4" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 Z" fill="#1d4ed8" />
              </marker>
            </defs>
            <text x="428" y="200" fontSize="9" fill="#1d4ed8" fontWeight="600">每步</text>
            <text x="428" y="214" fontSize="9" fill="#1d4ed8">重过</text>
            <text x="428" y="228" fontSize="9" fill="#1d4ed8">全部层</text>

            {/* 读数面板 */}
            <rect x="490" y="62" width="350" height="118" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="506" y="84" fontSize="9" fill="#1e40af">等效串行深度</text>
            <text x="506" y="116" fontSize="26" fontWeight="700" fill="#1d4ed8">
              {depth}
              <tspan fontSize="11" fill="#64748b" fontWeight="400"> 层</tspan>
            </text>
            <text x="640" y="116" fontSize="9" fill="#64748b">
              = {steps} 步 × {LAYERS} 层
            </text>
            <text x="506" y="142" fontSize="9" fill="#1e40af">输出 token</text>
            <text x="590" y="142" fontSize="10" fontWeight="700" fill="#1e40af">≈ {outTok}</text>
            <text x="680" y="142" fontSize="9" fill="#1e40af">成本</text>
            <text x="722" y="142" fontSize="10" fontWeight="700" fill="#b45309">×{cost.toFixed(1)}</text>
            <text x="506" y="164" fontSize="8.5" fill="#64748b">
              直接答约 65 token 作为 1 倍基准；配比不变时成本随步数线性涨。
            </text>

            {/* 任务类型 */}
            {math ? (
              <g>
                <rect x="490" y="192" width="350" height="114" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
                <text x="506" y="212" fontSize="9" fontWeight="700" fill="#0f172a">多步算术：CoT 的真实收益</text>
                {[
                  { n: '直接答', v: 17.9, c: '#94a3b8' },
                  { n: '八步推理', v: 56.9, c: '#0f766e' },
                ].map((b, i) => (
                  <g key={b.n}>
                    <text x="506" y={238 + i * 34} fontSize="8.5" fill="#64748b">{b.n}</text>
                    <rect x="560" y={230 + i * 34} width={(b.v / 60) * 200} height="14" rx="3" fill={b.c} fillOpacity="0.88" />
                    <text x={566 + (b.v / 60) * 200} y={241 + i * 34} fontSize="9" fontWeight="700" fill={b.c}>
                      {b.v}%
                    </text>
                  </g>
                ))}
                <text x="506" y="298" fontSize="8" fill="#94a3b8">
                  Wei et al. 2022，PaLM 540B，GSM8K（约 8500 道小学应用题）
                </text>
              </g>
            ) : (
              <g>
                <rect x="490" y="192" width="350" height="114" rx="10" fill="#fef2f2" stroke="#fecaca" />
                <text x="506" y="212" fontSize="9" fontWeight="700" fill="#b91c1c">事实问答：同一套机制变成负收益</text>
                <text x="506" y="232" fontSize="8.5" fill="#7f1d1d">
                  这题不需要草稿纸 —— 事实不在推理里，在参数或外部知识里。
                </text>
                <text x="506" y="250" fontSize="8.5" fill="#7f1d1d">
                  多出来的 {steps} 步不会让模型「想起」事实，只会让它顺着
                </text>
                <text x="506" y="266" fontSize="8.5" fill="#7f1d1d">
                  推理链条编出一套自洽的假依据：成本 ×{cost.toFixed(1)}，可信度还下降了。
                </text>
                <text x="506" y="290" fontSize="8" fill="#b91c1c" fontWeight="600">
                  判断标准：这题如果让人做，需要动笔算/列步骤吗？
                </text>
              </g>
            )}

            {/* 底部提示 */}
            <line x1="40" y1="330" x2="840" y2="330" stroke="#e2e8f0" />
            <rect x="40" y="342" width="800" height="66" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="362" fontSize="9.5" fill="#475569" fontWeight="600">
              代价那一栏：延迟不是线性的，是逐 token 累积的
            </text>
            <text x="56" y="380" fontSize="9" fill="#64748b">
              输出 {outTok} 个 token 的耗时约为直接答（65 个）的 {cost.toFixed(1)} 倍。延迟敏感的场景可以「隐藏推理」：
            </text>
            <text x="56" y="396" fontSize="9" fill="#64748b">
              让模型照常推理，服务端把中间过程剥掉只返回结论 —— 体验不变，成本照付。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {STEP_OPTIONS.map((s) => (
          <button key={s} type="button" className={'demo-btn' + (s === steps ? ' primary' : '')} onClick={() => setSteps(s)}>
            {s} 步
          </button>
        ))}
        <button type="button" className={'demo-btn' + (math ? '' : ' primary')} onClick={() => setTask(math ? 'fact' : 'math')}>
          {math ? '切到事实问答' : '切到多步算术'}
        </button>
        <span className="demo-readout">
          等效深度 <b>{depth}</b> 层
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          成本 <b>×{cost.toFixed(1)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#cbd5e1' }} />直接答：1 次前向</span>
        <span><i style={{ background: '#1d4ed8' }} />CoT：每步一次完整前向</span>
        <span><i style={{ background: '#0f766e' }} />真实收益（GSM8K）</span>
        <span>不需要草稿纸的题，草稿纸只会用来编</span>
      </div>
    </div>
  );
};

export default CotDepth;
