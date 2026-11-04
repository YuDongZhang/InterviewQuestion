import React from 'react';
import { useInView } from './svgkit';

const STAGES = [
  {
    key: '预训练',
    color: '#1d4ed8',
    tint: '#eff6ff',
    goal: '猜下一个 token',
    data: '15T tokens 网页、代码、书籍',
    dataN: 15e12,
    dataLabel: '15 万亿 token',
    cost: '约 99% 的总算力',
    out: '基座模型（Base）',
    gain: '世界知识、语法、推理的雏形',
    loss: '只在全部 token 上算交叉熵，不需要人工标注',
  },
  {
    key: '指令微调 SFT',
    color: '#0f766e',
    tint: '#f0fdfa',
    goal: '照着示范回答',
    data: '1M 条指令-回答对',
    dataN: 1e6,
    dataLabel: '约 100 万条',
    cost: '不到总算力的 1%',
    out: '对话模型（Instruct）',
    gain: '会按格式答题、会拒绝',
    loss: '通常只在「回答」部分算 loss，问题部分 mask 掉',
  },
  {
    key: '偏好对齐 RLHF / DPO',
    color: '#b45309',
    tint: '#fffbeb',
    goal: '人类更喜欢哪个回答',
    data: '10 万条偏好对比',
    dataN: 1e5,
    dataLabel: '约 10 万对',
    cost: '比 SFT 贵，但远小于预训练',
    out: '对齐模型（Chat）',
    gain: '更有用、更少有害输出',
    loss: '奖励模型打分（PPO），或直接优化偏好（DPO）',
  },
];

const TrainStages = () => {
  const [wrapRef] = useInView();
  const COLW = 250;
  const lgMax = 13.5;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">一个基座模型的三次改造</div>
        <div className="demo-hint">
          三个阶段用的都是同一套 Transformer，只是数据、目标和数据量差了三四个数量级。
          预训练烧掉 99% 的算力却只学会「接话」；SFT 用百万级示范教会它「对话」；对齐用十万级偏好把它推向「人类更喜欢」。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 482" className="demo-svg" role="img" aria-label="预训练 SFT 对齐三个阶段对比">
          <defs>
            <clipPath id="stage-clip"><rect x="8" y="6" width="864" height="470" rx="12" /></clipPath>
            <marker id="stage-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 z" fill="#94a3b8" />
            </marker>
          </defs>
          <g clipPath="url(#stage-clip)">
            <text x="40" y="46" fontSize="10" fill="#94a3b8">
              数据量的对数刻度：预训练比 SFT 大七个数量级，这就是「知识」和「格式」的成本差
            </text>

            {STAGES.map((s, i) => {
              const x = 40 + i * 280;
              const w = COLW;
              return (
                <g key={s.key}>
                  <rect x={x} y="66" width={w} height="286" rx="10" fill={s.tint} stroke={`${s.color}33`} />
                  <rect x={x} y="66" width={w} height="34" rx="10" fill={s.color} />
                  <rect x={x} y="88" width={w} height="12" fill={s.color} />
                  <text x={x + 14} y="88" fontSize="11.5" fontWeight="700" fill="#fff">
                    {i + 1}. {s.key}
                  </text>

                  <text x={x + 14} y="122" fontSize="9" fill="#94a3b8">目标函数</text>
                  <text x={x + 14} y="138" fontSize="10" fontWeight="600" fill={s.color}>{s.goal}</text>
                  <text x={x + 14} y="156" fontSize="8.5" fill="#64748b">{s.loss}</text>

                  <text x={x + 14} y="182" fontSize="9" fill="#94a3b8">数据</text>
                  <text x={x + 14} y="198" fontSize="9.5" fill="#334155">{s.data}</text>
                  {/* 对数条 */}
                  <rect x={x + 14} y="206" width={222} height="9" rx="4" fill="#e2e8f0" />
                  <rect
                    x={x + 14}
                    y="206"
                    width={Math.max(6, (Math.log10(s.dataN) / lgMax) * 222)}
                    height="9"
                    rx="4"
                    fill={s.color}
                    fillOpacity="0.85"
                  />
                  <text x={x + 14} y="228" fontSize="9" fontWeight="700" fill={s.color}>{s.dataLabel}</text>

                  <text x={x + 14} y="252" fontSize="9" fill="#94a3b8">算力占比</text>
                  <text x={x + 14} y="268" fontSize="9.5" fill="#334155">{s.cost}</text>

                  <text x={x + 14} y="292" fontSize="9" fill="#94a3b8">产物</text>
                  <text x={x + 14} y="308" fontSize="10" fontWeight="700" fill={s.color}>{s.out}</text>
                  <text x={x + 14} y="330" fontSize="8.5" fill="#64748b">{s.gain}</text>

                  {i < 2 ? (
                    <line x1={x + w + 6} y1="210" x2={x + w + 24} y2="210" stroke="#94a3b8" strokeWidth="1.4" markerEnd="url(#stage-arrow)" />
                  ) : null}
                </g>
              );
            })}

            {/* 数据量对比 */}
            <line x1="40" y1="370" x2="840" y2="370" stroke="#e2e8f0" />
            <text x="40" y="390" fontSize="10" fontWeight="700" fill="#0f172a">看这三根条的长度差</text>
            <text x="40" y="408" fontSize="9.5" fill="#64748b">
              15 万亿 → 100 万 → 10 万：预训练看「全世界的文字」，SFT 看「人怎么写答案」，对齐看「人更喜欢哪个」。
            </text>
            <text x="40" y="424" fontSize="9.5" fill="#64748b">
              所以基座模型的知识量在第一步就定型了，后面两步改的是行为，不是知识。
            </text>
            <rect x="40" y="434" width="800" height="32" rx="7" fill="#fef2f2" stroke="#fecaca" />
            <text x="54" y="454" fontSize="9.5" fill="#b91c1c">
              代价：对齐会带来「对齐税」—— 多样性下降、更容易迎合用户（sycophancy）、拒答边界变敏感。这些都是拿能力换行为的结果。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span className="demo-readout">
          预训练 <b>15T</b> tokens → SFT <b>1M</b> 条 → 对齐 <b>100k</b> 对
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          三步用的都是同一套结构，改的只是数据和损失
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />预训练</span>
        <span><i style={{ background: '#0f766e' }} />指令微调</span>
        <span><i style={{ background: '#b45309' }} />偏好对齐</span>
        <span>条形长度 = 数据量的对数</span>
      </div>
    </div>
  );
};

export default TrainStages;
