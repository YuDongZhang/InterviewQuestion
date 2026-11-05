import React, { useState } from 'react';
import { useInView } from './svgkit';

// 领域任务（自己标的 200 条）与通用能力（MMLU 500 条抽样）在微调前后的分数
const BASE_DOM = 65.2;
const BASE_GEN = 78.8;

const SERIES = {
  full: {
    name: '全参微调',
    c: '#b45309',
    pts: [
      { mix: 0, dom: 82.4, gen: 71.2 },
      { mix: 10, dom: 82.1, gen: 73.5 },
      { mix: 20, dom: 81.6, gen: 75.3 },
      { mix: 40, dom: 80.2, gen: 76.1 },
    ],
  },
  lora: {
    name: 'LoRA (r=16)',
    c: '#2563eb',
    pts: [
      { mix: 0, dom: 81.9, gen: 75.8 },
      { mix: 10, dom: 81.7, gen: 76.9 },
      { mix: 20, dom: 81.3, gen: 77.8 },
      { mix: 40, dom: 80.1, gen: 78.1 },
    ],
  },
};

const ForgetCurve = ({ initialMode = 'full', initialIdx = 0 }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);
  const [idx, setIdx] = useState(initialIdx);

  const s = SERIES[mode];
  const p = s.pts[idx];
  const domGain = p.dom - BASE_DOM;
  const genLoss = BASE_GEN - p.gen;
  const net = domGain - genLoss;
  const other = SERIES[mode === 'full' ? 'lora' : 'full'];

  const X0 = 78;
  const X1 = 480;
  const Y0 = 272;
  const Y1 = 68;
  const px = (mix) => X0 + (Math.log10(Math.max(1, mix) + 1) / Math.log10(41)) * (X1 - X0);
  const py = (v) => Y0 - ((v - 64) / (84 - 64)) * (Y0 - Y1);

  const line = (key) =>
    s.pts.map((q, i) => `${i === 0 ? 'M' : 'L'}${px(q.mix).toFixed(1)},${py(q[key]).toFixed(1)}`).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">微调拿走的东西，要用通用数据买回来</div>
        <div className="demo-hint">
          横轴是微调数据里掺进去的通用指令数据比例，纵轴是分数。绿线是领域任务（涨了 17 点），红线是 MMLU（掉了 7.6 点）。
          拖下面四个档位看：掺到 20% 时，领域只丢 0.8 点，通用能多保住 4.1 点。
          切到 LoRA 看另一条路——它天生忘得少，因为改动的参数本来就少。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="灾难性遗忘与通用数据混入比例">
          <defs>
            <clipPath id="fc-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fc-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">{s.name}：领域分与通用分</text>

            {[64, 68, 72, 76, 80, 84].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.5" fill="#94a3b8">{v}</text>
              </g>
            ))}
            {s.pts.map((q) => (
              <text key={q.mix} x={px(q.mix)} y={Y0 + 12} textAnchor="middle" fontSize="6.5" fill="#94a3b8">
                {q.mix}%
              </text>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            <text x={X1} y={Y0 + 26} textAnchor="end" fontSize="6.5" fill="#94a3b8">掺入通用数据的比例</text>

            {/* 基线 */}
            <line x1={X0} y1={py(BASE_GEN)} x2={X1} y2={py(BASE_GEN)} stroke="#94a3b8" strokeDasharray="4 3" />
            <text x={X0 + 4} y={py(BASE_GEN) - 5} fontSize="6.5" fill="#94a3b8">微调前通用 78.8</text>
            <line x1={X0} y1={py(BASE_DOM)} x2={X1} y2={py(BASE_DOM)} stroke="#86efac" strokeDasharray="4 3" />
            <text x={X0 + 4} y={py(BASE_DOM) - 5} fontSize="6.5" fill="#16a34a">微调前领域 65.2</text>

            {/* 另一方案（灰） */}
            <path
              d={other.pts.map((q, i) => `${i === 0 ? 'M' : 'L'}${px(q.mix).toFixed(1)},${py(q.dom).toFixed(1)}`).join(' ')}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <path
              d={other.pts.map((q, i) => `${i === 0 ? 'M' : 'L'}${px(q.mix).toFixed(1)},${py(q.gen).toFixed(1)}`).join(' ')}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <text x={px(40) - 4} y={py(other.pts[3].dom) - 7} textAnchor="end" fontSize="6.3" fill="#cbd5e1">
              {other.name}
            </text>

            {/* 主线 */}
            <path d={line('dom')} fill="none" stroke="#15803d" strokeWidth="2" />
            <path d={line('gen')} fill="none" stroke="#dc2626" strokeWidth="2" />
            <text x={px(10) + 10} y={py(s.pts[1].dom) - 12} fontSize="7" fontWeight="700" fill="#15803d">
              领域任务
            </text>
            <text x={px(10) + 10} y={py(s.pts[1].gen) + 16} fontSize="7" fontWeight="700" fill="#dc2626">
              通用能力 MMLU
            </text>

            {s.pts.map((q, i) => (
              <g key={q.mix}>
                <circle cx={px(q.mix)} cy={py(q.dom)} r={i === idx ? 5 : 2.6} fill="#15803d" opacity={i === idx ? 1 : 0.5} />
                <circle cx={px(q.mix)} cy={py(q.gen)} r={i === idx ? 5 : 2.6} fill="#dc2626" opacity={i === idx ? 1 : 0.5} />
                {i === idx && (
                  <line x1={px(q.mix)} y1={py(q.dom)} x2={px(q.mix)} y2={py(q.gen)} stroke="#94a3b8" strokeDasharray="2 2" />
                )}
              </g>
            ))}

            {/* 右侧卡片 */}
            <rect x="512" y="40" width="328" height="128" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="528" y="60" fontSize="7.5" fill="#94a3b8">掺入 {p.mix}% 通用数据后</text>
            <text x="528" y="86" fontSize="8" fill="#64748b">领域</text>
            <text x="824" y="86" textAnchor="end" fontSize="8" fontWeight="700" fill="#15803d">
              {p.dom.toFixed(1)} <tspan fontSize="6.5" fill="#64748b">({domGain >= 0 ? '+' : ''}{domGain.toFixed(1)})</tspan>
            </text>
            <text x="528" y="108" fontSize="8" fill="#64748b">通用</text>
            <text x="824" y="108" textAnchor="end" fontSize="8" fontWeight="700" fill={genLoss > 4 ? '#dc2626' : '#b45309'}>
              {p.gen.toFixed(1)} <tspan fontSize="6.5" fill="#64748b">(−{genLoss.toFixed(1)})</tspan>
            </text>
            <line x1="528" y1="120" x2="824" y2="120" stroke="#e2e8f0" />
            <text x="528" y="140" fontSize="8" fontWeight="600" fill="#0f172a">净值（领域涨 − 通用掉）</text>
            <text x="824" y="142" textAnchor="end" fontSize="12" fontWeight="700" fill={net > 12 ? '#15803d' : '#0f172a'}>{net.toFixed(1)}</text>
            <text x="528" y="158" fontSize="6.5" fill="#94a3b8">四档净值：{s.pts.map((q) => (q.dom - BASE_DOM - (BASE_GEN - q.gen)).toFixed(1)).join(' / ')}</text>

            {/* 怎么测 */}
            <rect x="512" y="180" width="328" height="106" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="528" y="200" fontSize="7.8" fontWeight="700" fill="#1e40af">遗忘要怎么测</text>
            <text x="528" y="218" fontSize="7" fill="#1e40af">1. 自己标 200 条领域题，微调前后各跑一次</text>
            <text x="528" y="234" fontSize="7" fill="#1e40af">2. MMLU / GSM8K 抽 500 条，别只跑 20 条</text>
            <text x="528" y="250" fontSize="7" fill="#1e40af">3. 同一套 prompt 模板，否则差异混着模板误差</text>
            <text x="528" y="270" fontSize="7" fill="#1e40af" opacity="0.85">
              掉 3 到 5 点正常，掉 10 点以上就是过拟合到窄分布了
            </text>

            {/* 底 */}
            <rect x="40" y="330" width="800" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="350" fontSize="9" fontWeight="700" fill="#0f172a">为什么掺通用数据能救回来</text>
            <text x="56" y="372" fontSize="8" fill="#475569">
              不是因为「多学了点东西」，是因为梯度被摊平了。只喂领域数据时，参数被一路推向那个窄分布，
              原来在 MMLU 上的决策边界被覆盖掉；掺进通用数据后，每一步都有一半梯度在说「别走太远」。
            </text>
            <text x="56" y="394" fontSize="8" fill="#475569">
              LoRA 天生忘得少，是同一个道理的另一面：它只动 0.6% 的参数，而且这些增量被限制在低秩子空间里，
              主权重根本没被碰过。代价是它学新任务的上限也低一些 —— {mode === 'full' ? '这里领域分 82.4 对 81.9' : '这里领域分 81.9 对 82.4'}。
            </text>
            <text x="56" y="416" fontSize="8" fill="#b45309">
              但别把「少忘」当成「不忘」：LoRA 在 0% 混入时同样掉了 3.0 点。只要梯度在动，分布就在漂。
            </text>
            <text x="56" y="438" fontSize="7" fill="#94a3b8">
              注意 40% 那一档的拐点：领域分开始明显下滑（80.2），说明通用数据不是越多越好，20% 附近是这条曲线上的甜点。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>方式</span>
        <button type="button" className={'demo-btn' + (mode === 'full' ? ' primary' : '')} onClick={() => setMode('full')}>
          全参
        </button>
        <button type="button" className={'demo-btn' + (mode === 'lora' ? ' primary' : '')} onClick={() => setMode('lora')}>
          LoRA
        </button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>混入通用数据</span>
        {s.pts.map((q, i) => (
          <button
            key={q.mix}
            type="button"
            className={'demo-btn' + (idx === i ? ' primary' : '')}
            onClick={() => setIdx(i)}
          >
            {q.mix}%
          </button>
        ))}
        <span className="demo-readout">
          {p.dom.toFixed(1)} / {p.gen.toFixed(1)}
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          净 {net.toFixed(1)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />领域任务</span>
        <span><i style={{ background: '#dc2626' }} />通用能力</span>
        <span><i style={{ background: '#cbd5e1' }} />另一方案</span>
      </div>
    </div>
  );
};

export default ForgetCurve;
