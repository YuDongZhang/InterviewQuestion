import React, { useState } from 'react';
import { useInView } from './svgkit';

const BASE = 900;
const PER_STEP = 450;
const OUT_STEP = 150;
const PLAN_OVERHEAD = 200; // 计划摘要
const STEP_HINT = 80; // 当前步骤说明
const PLAN_OUT = 400;
const EXEC_OUT = 120;

const reactIn = (n) => {
  let s = 0;
  for (let k = 1; k <= n; k += 1) s += BASE + PER_STEP * (k - 1);
  return s;
};
const planIn = (n) => BASE + n * (BASE + PLAN_OVERHEAD + STEP_HINT);

const PlanExec = ({ initialSteps = 6, initialReplan = false }) => {
  const [wrapRef] = useInView();
  const [steps, setSteps] = useState(initialSteps);
  const [replan, setReplan] = useState(initialReplan);

  const rIn = reactIn(steps);
  const pIn = planIn(steps);
  const rTotal = rIn + steps * OUT_STEP;
  const pTotal = pIn + PLAN_OUT + steps * EXEC_OUT + (replan ? BASE + PLAN_OUT : 0);
  const save = 1 - pTotal / rTotal;

  const X0 = 64;
  const X1 = 496;
  const Y0 = 64;
  const Y1 = 300;
  const MAXR = reactIn(8);
  const px = (n) => X0 + ((n - 1) / 7) * (X1 - X0);
  const py = (v) => Y1 - (v / MAXR) * (Y1 - Y0);

  const rPts = [];
  const pPts = [];
  for (let n = 1; n <= steps; n += 1) {
    rPts.push(`${px(n)},${py(reactIn(n))}`);
    pPts.push(`${px(n)},${py(planIn(n) + PLAN_OUT + n * EXEC_OUT)}`);
  }

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一件事，两种范式的账</div>
        <div className="demo-hint">
          左边蓝线是 ReAct 每步重发全部历史，右边橙线是 Plan-and-Execute 只带计划摘要和当前步骤。
          拖动步数看两条线怎么分叉。点「第 3 步前提变了」触发一次重规划、加 1300 token —— 注意它仍然比 ReAct 便宜。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 440" className="demo-svg" role="img" aria-label="ReAct 与 Plan-and-Execute 的上下文成本对比">
          <defs>
            <clipPath id="pe-clip"><rect x="6" y="4" width="868" height="432" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pe-clip)">
            <text x="64" y="34" fontSize="9.5" fill="#94a3b8">累计 token</text>

            <line x1={X0} y1={Y0 - 8} x2={X0} y2={Y1} stroke="#cbd5e1" />
            <line x1={X0} y1={Y1} x2={X1 + 10} y2={Y1} stroke="#cbd5e1" />
            {[0, 5000, 10000, 15000].map((v) => (
              <g key={v}>
                <line x1={X0 - 4} y1={py(v)} x2={X0} y2={py(v)} stroke="#cbd5e1" />
                <text x={X0 - 8} y={py(v) + 3} textAnchor="end" fontSize="7" fill="#94a3b8">{(v / 1000)}k</text>
              </g>
            ))}
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <text key={n} x={px(n)} y={Y1 + 14} textAnchor="middle" fontSize="7" fill="#94a3b8">{n}</text>
            ))}
            <text x={X1 + 14} y={Y1 + 14} fontSize="7.5" fill="#94a3b8">步</text>

            <polyline points={rPts.join(' ')} fill="none" stroke="#1d4ed8" strokeWidth="2" />
            <polyline points={pPts.join(' ')} fill="none" stroke="#b45309" strokeWidth="2" strokeDasharray={replan ? '0' : '5 3'} />
            {rPts.map((p, i) => (
              <circle key={`r${i}`} cx={p.split(',')[0]} cy={p.split(',')[1]} r="2.6" fill="#1d4ed8" />
            ))}
            {pPts.map((p, i) => (
              <circle key={`p${i}`} cx={p.split(',')[0]} cy={p.split(',')[1]} r="2.6" fill="#b45309" />
            ))}

            <text x={px(steps) - 4} y={py(rTotal) - 8} textAnchor="end" fontSize="8" fontWeight="700" fill="#1d4ed8" stroke="#ffffff" strokeWidth="3" paintOrder="stroke">
              {rTotal.toLocaleString()}
            </text>
            <text x={px(steps) - 4} y={py(pTotal) + 16} textAnchor="end" fontSize="8" fontWeight="700" fill="#b45309" stroke="#ffffff" strokeWidth="3" paintOrder="stroke">
              {pTotal.toLocaleString()}
            </text>

            {/* 上下文里带什么 */}
            <rect x="540" y="52" width="300" height="120" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="556" y="72" fontSize="8.5" fontWeight="700" fill="#1e40af">ReAct 每步都带</text>
            {['全部历史 Thought/Action/Observation', '系统提示 + 全部工具 schema', '当前用户问题'].map((t, i) => (
              <text key={t} x="556" y={92 + i * 16} fontSize="7.5" fill="#1e40af">· {t}</text>
            ))}
            <text x="556" y="158" fontSize="7.5" fill="#1e40af">→ 每多一步，前面全部内容再发一次</text>

            <rect x="540" y="184" width="300" height="120" rx="10" fill="#fffbeb" stroke="#fed7aa" />
            <text x="556" y="204" fontSize="8.5" fontWeight="700" fill="#b45309">Plan 的执行步只带</text>
            {['计划摘要（200 token）', '当前是第几步 + 本步说明（80）', '上一步的结果'].map((t, i) => (
              <text key={t} x="556" y={224 + i * 16} fontSize="7.5" fill="#b45309">· {t}</text>
            ))}
            <text x="556" y="290" fontSize="7.5" fill="#b45309">→ 历史不再重发，所以曲线更平</text>

            {/* 账 */}
            <rect x="540" y="316" width="300" height="88" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="556" y="336" fontSize="8" fill="#64748b">ReAct {rTotal.toLocaleString()}　·　Plan {pTotal.toLocaleString()}</text>
            <text x="556" y="364" fontSize="20" fontWeight="700" fill={save > 0 ? '#15803d' : '#b91c1c'}>
              {save > 0 ? `省 ${(save * 100).toFixed(0)}%` : `多 ${(-save * 100).toFixed(0)}%`}
            </text>
            <text x="700" y="364" fontSize="7.5" fill="#64748b">
              {replan ? '含一次重规划 +1300' : '未触发重规划'}
            </text>
            <text x="556" y="388" fontSize="7.5" fill="#94a3b8">
              {replan ? '重规划后仍比 ReAct 便宜 —— 这就是这笔交易' : '代价：变化要显式处理，否则整份计划错到底'}
            </text>

            <line x1="64" y1="356" x2="496" y2="356" stroke="#e2e8f0" />
            <rect x="64" y="368" width="452" height="52" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="78" y="386" fontSize="8.5" fontWeight="600" fill="#1e40af">
              {steps <= 2
                ? '步骤太少：还用不上规划，直接调用就行。'
                : save > 0.2
                  ? '步骤越多，省得越多 —— 因为 ReAct 的成本是平方级的，Plan 是线性的。'
                  : '省得不多：这个步数上两种范式差别有限。'}
            </text>
            <text x="78" y="404" fontSize="7.5" fill="#1e40af">
              判断标准：如果我自己都写不出 6 步计划，就别让模型写 —— 那是探索型任务，用 ReAct。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>步数</span>
        <button type="button" className="demo-btn" onClick={() => setSteps(Math.max(1, steps - 1))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2rem', textAlign: 'center' }}>{steps}</span>
        <button type="button" className="demo-btn" onClick={() => setSteps(Math.min(8, steps + 1))}>+</button>
        <button
          type="button"
          className={'demo-btn' + (replan ? ' primary' : '')}
          style={{ marginLeft: '0.5rem' }}
          onClick={() => setReplan(!replan)}
        >
          {replan ? '已触发重规划' : '第 3 步前提变了'}
        </button>
        <span className="demo-readout">
          ReAct <b>{rTotal.toLocaleString()}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          Plan <b>{pTotal.toLocaleString()}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />ReAct 边想边做</span>
        <span><i style={{ background: '#b45309' }} />Plan-and-Execute</span>
      </div>
    </div>
  );
};

export default PlanExec;
