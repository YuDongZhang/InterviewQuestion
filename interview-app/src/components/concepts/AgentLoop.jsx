import React, { useState } from 'react';
import { useInView } from './svgkit';

const BASE = 900;
const PER_STEP = 450;
const OUT_STEP = 150;
const MAX_STEPS = 12;
const MAX_IN = BASE + PER_STEP * (MAX_STEPS - 1); // 5850

const AgentLoop = ({ initialSteps = 8, initialMode = 'loop' }) => {
  const [wrapRef] = useInView();
  const [steps, setSteps] = useState(initialSteps);
  const [mode, setMode] = useState(initialMode);

  const single = mode === 'single';
  const n = single ? 1 : steps;

  let cumIn = 0;
  const bars = Array.from({ length: MAX_STEPS }, (_, i) => {
    const k = i + 1;
    const input = BASE + PER_STEP * (k - 1);
    if (k <= n) cumIn += input;
    return { k, input, on: k <= n };
  });
  const outTok = n * OUT_STEP;
  const total = cumIn + outTok;
  const cost = (cumIn * 3) / 1e6 + (outTok * 15) / 1e6;
  const singleCost = (BASE * 3) / 1e6 + (OUT_STEP * 15) / 1e6;
  const ratio = cost / singleCost;

  const X0 = 64;
  const BW = 26;
  const GAP = 36;
  const Y0 = 320;
  const BH = 230;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">循环怎么把钱烧掉</div>
        <div className="demo-hint">
          每一根柱子是「那一次调用发进去的 token」。注意它一根比一根高 —— 因为前面所有步骤的内容都要重新发一遍。
          拖动步数看累计怎么涨，右边是成本和相对单次问答的倍数。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="Agent 循环的 token 累积与成本">
          <defs>
            <clipPath id="al-clip"><rect x="6" y="4" width="868" height="422" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#al-clip)">
            <text x={X0} y="36" fontSize="9.5" fill="#94a3b8">
              每次调用的输入 token（第 k 步 = 900 + 450 × (k−1)）
            </text>
            <text x={X0} y="52" fontSize="7.5" fill="#b45309">
              第 8 步 4050 已是首次的 4.5 倍，第 12 步 5850 是 6.5 倍
            </text>

            {/* 柱 */}
            {bars.map((b) => {
              const x = X0 + (b.k - 1) * GAP;
              const h = (b.input / MAX_IN) * BH;
              return (
                <g key={b.k}>
                  {b.on ? (
                    <rect x={x} y={Y0 - h} width={BW} height={h} rx="3" fill={b.k > 8 ? '#be123c' : '#2563eb'} fillOpacity="0.9" />
                  ) : (
                    <rect x={x} y={Y0 - BH} width={BW} height={BH} rx="3" fill="#fbfcfd" stroke="#eef2f6" strokeDasharray="3 3" />
                  )}
                  {(b.k === 1 || b.k % 3 === 0) && b.on ? (
                    <text x={x + BW / 2} y={Y0 - h - 6} textAnchor="middle" fontSize="7.5" fill="#475569" fontWeight="600">
                      {b.input}
                    </text>
                  ) : null}
                  <text x={x + BW / 2} y={Y0 + 14} textAnchor="middle" fontSize="7.5" fill={b.on ? '#475569' : '#cbd5e1'}>
                    {b.k}
                  </text>
                </g>
              );
            })}
            <line x1={X0 - 6} y1={Y0} x2={X0 + MAX_STEPS * GAP - 6} y2={Y0} stroke="#cbd5e1" />
            <text x={X0 + MAX_STEPS * GAP - 6} y={Y0 + 26} textAnchor="end" fontSize="8" fill="#94a3b8">步</text>

            {/* 注释 */}
            <text x={X0 + 8 * GAP + BW + 2} y={Y0 - BH - 8} fontSize="7.5" fill="#be123c">
              之后每步都过 4k
            </text>

            {/* 右面板 */}
            <rect x="508" y="60" width="312" height="132" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="524" y="82" fontSize="8.5" fill="#64748b">
              {single ? '单次问答' : `${n} 步循环`} · 累计
            </text>
            <text x="524" y="118" fontSize="26" fontWeight="700" fill="#0f172a">{total.toLocaleString()}</text>
            <text x="676" y="118" fontSize="8.5" fill="#94a3b8">token</text>
            <text x="524" y="140" fontSize="8" fill="#475569">输入 {cumIn.toLocaleString()}</text>
            <text x="640" y="140" fontSize="8" fill="#475569">输出 {outTok.toLocaleString()}</text>
            <text x="524" y="158" fontSize="8" fill="#475569">
              成本 ${cost.toFixed(4)}
            </text>
            <text x="640" y="158" fontSize="8" fill={ratio > 1.05 ? '#be123c' : '#15803d'} fontWeight="700">
              {ratio > 1.05 ? `${ratio.toFixed(1)}× 单次` : '基准'}
            </text>
            <text x="524" y="178" fontSize="7.5" fill="#94a3b8">
              按输入 $3/M、输出 $15/M 折算
            </text>

            {/* 对比条 */}
            <rect x="508" y="204" width="312" height="116" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="524" y="224" fontSize="8.5" fontWeight="700" fill="#0f172a">和单次问答比</text>
            {[
              { name: '单次', v: singleCost, c: '#94a3b8' },
              { name: single ? '单次' : `${n} 步`, v: cost, c: ratio > 1.05 ? '#be123c' : '#2563eb' },
            ].map((r, i) => {
              const y = 240 + i * 30;
              const w = Math.max(3, (r.v / Math.max(cost, singleCost)) * 240);
              return (
                <g key={r.name + i}>
                  <text x="524" y={y + 10} fontSize="8" fill="#475569">{r.name}</text>
                  <rect x="556" y={y} width={w} height="14" rx="3" fill={r.c} fillOpacity="0.85" />
                  <text x={556 + w + 6} y={y + 10} fontSize="7.5" fill={r.c} fontWeight="600">
                    ${r.v.toFixed(4)}
                  </text>
                </g>
              );
            })}
            <text x="524" y="304" fontSize="7.5" fill="#64748b">
              {single ? '一次调用就没有累积' : '每多一步，前面的全部内容都要重发'}
            </text>

            <line x1="64" y1="344" x2="820" y2="344" stroke="#e2e8f0" />
            <rect x="64" y="356" width="756" height="52" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="78" y="374" fontSize="9" fontWeight="600" fill="#1e40af">
              {single
                ? '单次问答 1050 token：知识在权重里，一次前向就够，没有累积。'
                : `${n} 步 = ${total.toLocaleString()} token，其中 ${((total - BASE - OUT_STEP) / total * 100).toFixed(0)}% 是「重发历史」的开销，不是新信息。`}
            </text>
            <text x="78" y="392" fontSize="8.5" fill="#1e40af">
              三个真杠杆：减少步数、减少每步新增、简单步骤分流给小模型（9-10 展开）。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>步数</span>
        <button type="button" className="demo-btn" onClick={() => setSteps(Math.max(1, steps - 1))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2rem', textAlign: 'center' }}>{steps}</span>
        <button type="button" className="demo-btn" onClick={() => setSteps(Math.min(MAX_STEPS, steps + 1))}>+</button>
        <button
          type="button"
          className={'demo-btn' + (single ? ' primary' : '')}
          style={{ marginLeft: '0.5rem' }}
          onClick={() => setMode(single ? 'loop' : 'single')}
        >
          {single ? '已在单次模式' : '切成单次问答'}
        </button>
        <span className="demo-readout">
          合计 <b>{total.toLocaleString()}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {ratio.toFixed(1)}× 单次
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />1-8 步</span>
        <span><i style={{ background: '#be123c' }} />9 步以上</span>
        <span><i style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }} />未走到</span>
      </div>
    </div>
  );
};

export default AgentLoop;
