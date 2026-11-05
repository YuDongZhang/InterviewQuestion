import React, { useState } from 'react';
import { useInView } from './svgkit';

// 微调学的是形式，不是事实
const SIZES = [500, 1000, 2000, 5000];
const SERIES = [
  { k: '风格一致性', v: [71, 79, 89, 90], c: '#7c3aed' },
  { k: 'JSON 格式合规', v: [88, 97, 99, 99], c: '#0ea5e9' },
  { k: '领域知识准确率', v: [70, 71, 73, 74], c: '#94a3b8' },
];

const Loradata = ({ initialIdx = 2 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);

  const Y0 = 292;
  const H = 200;
  const gx = (n) => 140 + n * 108;
  const py = (v) => Y0 - (v / 100) * H;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同样 2000 条数据：风格涨 18 点，知识只涨 3 点</div>
        <div className="demo-hint">
          微调教的是「怎么说」，不是「说什么」。知识要从检索和上下文里来 —— 想把事实塞进权重，得几万条覆盖到的样本，而且很快会过期。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="微调数据量与三类指标的关系">
          <defs>
            <clipPath id="ld-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ld-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">只改数据量，三类指标各怎么走（基座 7.6B，QLoRA r=16，3 epoch）</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">竖线是当前选的数据量。注意灰线几乎平的 —— 这就是「微调不教知识」的证据</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1="112" y1={py(v)} x2="560" y2={py(v)} stroke="#f1f5f9" />
                <text x="106" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            <line x1="112" y1={Y0} x2="560" y2={Y0} stroke="#cbd5e1" />

            {SERIES.map((s) => (
              <polyline key={s.k} points={s.v.map((v, n) => `${gx(n)},${py(v)}`).join(' ')} fill="none" stroke={s.c} strokeWidth="1.9" />
            ))}
            {SERIES.map((s) => s.v.map((v, n) => (
              <circle key={`${s.k}${n}`} cx={gx(n)} cy={py(v)} r="2.6" fill="#ffffff" stroke={s.c} strokeWidth="1.5" />
            )))}

            {/* 当前数据量的竖线与读数 */}
            <line x1={gx(i)} y1="70" x2={gx(i)} y2={Y0} stroke="#0f172a" strokeDasharray="3 3" opacity="0.35" />
            {SERIES.map((s) => (
              <text key={`t${s.k}`} x={gx(i) - 8} y={py(s.v[i]) + 2.5} textAnchor="end" fontSize="6.1" fontWeight="700" fill={s.c} stroke="#ffffff" strokeWidth="2.2" paintOrder="stroke">{s.v[i]}</text>
            ))}

            {SIZES.map((s, n) => (
              <g key={s} onClick={() => setI(n)} style={{ cursor: 'pointer' }}>
                <rect x={gx(n) - 34} y="64" width="68" height={Y0 - 64 + 26} fill="transparent" />
                <text x={gx(n)} y={Y0 + 16} textAnchor="middle" fontSize="6.4" fontWeight={n === i ? 700 : 400} fill={n === i ? '#0f172a' : '#64748b'}>{s} 条</text>
                <text x={gx(n)} y={Y0 + 27} textAnchor="middle" fontSize="5.3" fill="#94a3b8">{s * 512 / 1000}k tok</text>
              </g>
            ))}
            <text x="336" y={Y0 + 42} textAnchor="middle" fontSize="6" fill="#94a3b8">训练样本数（每条 512 token，3 epoch）</text>

            {/* 三条指标的读数卡 */}
            <rect x="592" y="76" width="248" height="108" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="604" y="92" fontSize="6" fontWeight="700" fill="#0f172a">{SIZES[i]} 条时</text>
            {SERIES.map((s, n) => (
              <g key={`c${s.k}`}>
                <rect x="604" y={104 + n * 22} width="7" height="7" rx="2" fill={s.c} />
                <text x="616" y={111 + n * 22} fontSize="5.9" fill="#475569">{s.k}</text>
                <text x="828" y={111 + n * 22} textAnchor="end" fontSize="6.4" fontWeight="700" fill={s.c}>{s.v[i]}%</text>
                <text x="828" y={119 + n * 22} textAnchor="end" fontSize="5.2" fill="#cbd5e1">对比 500 条 {s.v[i] - s.v[0] >= 0 ? '+' : ''}{s.v[i] - s.v[0]} 点</text>
              </g>
            ))}

            <rect x="592" y="196" width="248" height="96" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="604" y="212" fontSize="6" fontWeight="700" fill="#0f172a">怎么证明「没把原能力训坏」</text>
            <text x="604" y="228" fontSize="5.7" fill="#475569">留 100 条不做微调的通用题（数学、</text>
            <text x="604" y="240" fontSize="5.7" fill="#475569">常识、指令跟随），训完一起跑</text>
            <text x="604" y="256" fontSize="5.7" fill="#475569">掉 2 点以内算正常，掉 5 点就是</text>
            <text x="604" y="268" fontSize="5.7" fill="#475569">灾难性遗忘，要掺 20% 通用数据</text>
            <text x="604" y="284" fontSize="5.7" fill="#dc2626">这项不测，答辩时一定被问</text>

            <rect x="40" y="340" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="340" width="4" height="42" rx="2" fill="#7c3aed" />
            <text x="56" y="356" fontSize="6.8" fontWeight="700" fill="#0f172a">2000 条是性价比拐点：风格从 71 到 89，再加到 5000 只多 1 点，还多花 3 小时</text>
            <text x="56" y="371" fontSize="6.1" fill="#475569">所以微调项目的正确写法是「我用 2000 条把输出格式和语气统一了，知识仍然走检索」，不是「我训了一个懂业务的模型」。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>数据量</span>
        <input
          type="range"
          min="0"
          max="3"
          step="1"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="训练样本数"
        />
        <span className="demo-readout">{SIZES[i]} 条</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          风格 {SERIES[0].v[i]}% · 知识 {SERIES[2].v[i]}%
        </span>
      </div>

      <div className="demo-legend">
        {SERIES.map((s) => (
          <span key={s.k}><i style={{ background: s.c }} />{s.k}</span>
        ))}
      </div>
    </div>
  );
};

export default Loradata;
