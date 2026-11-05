import React, { useState } from 'react';
import { useInView } from './svgkit';

const A = 0.8;
const B = 0.83;
const P = 0.8;

const FtEval = ({ initialN = 200 }) => {
  const [wrapRef] = useInView();
  const [n, setN] = useState(initialN);

  const se1 = Math.sqrt((P * (1 - P)) / n);
  const ci = 1.96 * se1;
  const seDiff = Math.sqrt((2 * P * (1 - P)) / n);
  const ciDiff = 1.96 * seDiff;
  const gap = B - A;
  const sig = gap > ciDiff;

  const X0 = 84;
  const X1 = 496;
  const px = (v) => X0 + ((v - 0.7) / 0.2) * (X1 - X0);

  const bar = (v, y, c, label) => (
    <g>
      <line x1={px(v - ci)} y1={y} x2={px(v + ci)} y2={y} stroke={c} strokeWidth="2" />
      <line x1={px(v - ci)} y1={y - 7} x2={px(v - ci)} y2={y + 7} stroke={c} strokeWidth="2" />
      <line x1={px(v + ci)} y1={y - 7} x2={px(v + ci)} y2={y + 7} stroke={c} strokeWidth="2" />
      <circle cx={px(v)} cy={y} r="5" fill={c} />
      <text x={px(v)} y={y - 14} textAnchor="middle" fontSize="7.5" fontWeight="700" fill={c}>
        {label} {(v * 100).toFixed(0)}%
      </text>
      <text x={px(v + ci) + 6} y={y + 3} fontSize="6.3" fill={c}>±{(ci * 100).toFixed(1)}</text>
    </g>
  );

  const PITS = [
    {
      k: '评测集泄漏',
      sym: '测试题出现在训练数据里',
      chk: '对每条测试题取 8-gram，与训练集求重叠；超过 30% 就是泄漏',
      c: '#b91c1c',
    },
    {
      k: '模板不一致',
      sym: '训练用 alpaca、推理用 chat 模板',
      chk: '拿同一个模板重跑基线，差异超过 10 点就是模板问题',
      c: '#b45309',
    },
    {
      k: '过拟合',
      sym: 'eval loss 第 2 个 epoch 就开始回升',
      chk: '每个 epoch 存 checkpoint，按验证集挑，别只留最后一个',
      c: '#2563eb',
    },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">200 条测不出 3 个点</div>
        <div className="demo-hint">
          A 版 80%，B 版 83%，看起来 B 更好。但两条横线是 95% 置信区间——测试集只有 200 条时，它们大幅重叠，
          这个 3 个点的差距和掷硬币没区别。把样本量拖到 1400 以上，两条误差棒才压到 2 点出头——注意这时它们还有一点点重叠，
          判显著看的是差异的标准误，不是两根棒子交不交。
          下面三行是微调后最常见的三种「假提升」。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="测试集规模与置信区间">
          <defs>
            <clipPath id="fe-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fe-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">同一份 {n} 条测试集上的两个版本</text>
            <text x="40" y="46" fontSize="7" fill="#94a3b8">横轴：通过率　纵轴无意义　误差棒 = 95% 置信区间</text>

            {/* 轴 */}
            <line x1={X0} y1="176" x2={X1} y2="176" stroke="#cbd5e1" />
            {[70, 75, 80, 85, 90].map((v) => (
              <g key={v}>
                <line x1={px(v / 100)} y1="172" x2={px(v / 100)} y2="180" stroke="#cbd5e1" />
                <text x={px(v / 100)} y="192" textAnchor="middle" fontSize="6.5" fill="#94a3b8">{v}%</text>
              </g>
            ))}

            {bar(A, 108, '#2563eb', 'A 版')}
            {bar(B, 148, '#15803d', 'B 版')}

            {/* 覆盖高亮 */}
            <rect
              x={px(A - ci)}
              y="96"
              width={Math.max(0, px(B + ci) - px(A - ci))}
              height="64"
              fill={sig ? '#f0fdf4' : '#fef2f2'}
              opacity="0.6"
              rx="6"
            />
            <rect x={px(A - ci)} y="96" width={Math.max(0, px(B + ci) - px(A - ci))} height="64" fill="none" stroke={sig ? '#bbf7d0' : '#fecaca'} strokeDasharray="4 3" rx="6" />

            {/* 判定 */}
            <rect x="40" y="206" width="456" height="70" rx="8" fill={sig ? '#f0fdf4' : '#fef2f2'} stroke={sig ? '#bbf7d0' : '#fecaca'} />
            <text x="56" y="228" fontSize="9" fontWeight="700" fill={sig ? '#15803d' : '#b91c1c'}>
              {sig ? '显著：可以认为 B 真的更好' : '不显著：这个差距还在噪声里'}
            </text>
            <text x="56" y="248" fontSize="7.5" fill={sig ? '#15803d' : '#b91c1c'}>
              3 个点的差异，在 n={n} 时差异的 95% 区间是 ±{(ciDiff * 100).toFixed(2)} 个点（判显著用的是差异的标准误，不是单组区间）。
            </text>
            <text x="56" y="266" fontSize="7.5" fill={sig ? '#15803d' : '#b91c1c'} opacity="0.85">
              {sig
                ? `当前差距 ${(gap * 100).toFixed(0)} 个点 > ${(ciDiff * 100).toFixed(2)}，有 95% 把握说它真涨了。`
                : `当前差距 ${(gap * 100).toFixed(0)} 个点 < ${(ciDiff * 100).toFixed(2)}，置信区间大幅重叠。`}
            </text>

            {/* 样本量表 */}
            <text x="40" y="300" fontSize="7.5" fill="#64748b">不同测试集规模下，单个比例的 95% 区间宽度</text>
            {[200, 500, 1400, 2000].map((v, i) => {
              const c = 1.96 * Math.sqrt((P * (1 - P)) / v);
              const on = v === n;
              return (
                <g key={v}>
                  <rect x={40 + i * 116} y="310" width="108" height="42" rx="6" fill={on ? '#eff6ff' : '#f8fafc'} stroke={on ? '#93c5fd' : '#e2e8f0'} />
                  <text x={52 + i * 116} y="328" fontSize="8" fontWeight="700" fill={on ? '#1e40af' : '#0f172a'}>n={v}</text>
                  <text x={52 + i * 116} y="344" fontSize="7" fill={on ? '#1e40af' : '#64748b'}>±{(c * 100).toFixed(1)} 个点</text>
                </g>
              );
            })}

            {/* 三个坑 */}
            <rect x="512" y="206" width="328" height="146" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="528" y="226" fontSize="8" fontWeight="700" fill="#0f172a">三种「假提升」</text>
            {PITS.map((p, i) => {
              const y = 238 + i * 36;
              return (
                <g key={p.k}>
                  <rect x="528" y={y} width="4" height="30" rx="2" fill={p.c} />
                  <text x="540" y={y + 11} fontSize="7.4" fontWeight="700" fill={p.c}>{p.k}</text>
                  <text x="540" y={y + 23} fontSize="6.5" fill="#94a3b8">{p.chk}</text>
                </g>
              );
            })}

            {/* 底 */}
            <rect x="40" y="366" width="800" height="88" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="56" y="386" fontSize="9" fontWeight="700" fill="#1e40af">
              微调评估要跑三组，缺一组就可能自欺
            </text>
            <text x="56" y="406" fontSize="7.5" fill="#1e40af">
              1. 领域测试集（自己标 200 条以上）：涨了多少　2. 通用能力（MMLU 抽 500 条）：掉了多少　3. 格式合规率：schema 能稳定输出吗
            </text>
            <text x="56" y="424" fontSize="7.5" fill="#1e40af">
              只有第 1 组涨、第 2 组掉了 10 点以上的，不是微调成功，是把模型调成了只会答这一类题。
            </text>
            <text x="56" y="444" fontSize="7.5" fill="#1e40af" opacity="0.85">
              还有一条：评测必须用同一个 prompt 模板、同一个解码参数（温度 0、同 max_tokens），否则你测的是配置差异，不是模型差异。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>测试集</span>
        <input
          type="range"
          min="50"
          max="2000"
          step="50"
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
          style={{ width: '9rem' }}
        />
        <span className="demo-readout" style={{ minWidth: '3.4rem' }}>n={n}</span>
        {[200, 500, 1400, 2000].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (n === v ? ' primary' : '')} onClick={() => setN(v)}>
            {v}
          </button>
        ))}
        <span className="demo-readout">
          ±{(ci * 100).toFixed(1)} 点
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {sig ? '显著' : '不显著'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />A 版</span>
        <span><i style={{ background: '#15803d' }} />B 版</span>
        <span><i style={{ background: '#fecaca' }} />噪声区</span>
      </div>
    </div>
  );
};

export default FtEval;
