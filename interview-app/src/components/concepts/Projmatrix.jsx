import React, { useState } from 'react';
import { useInView } from './svgkit';

// 四个项目 × 五个能力维度的自评矩阵，点一行看面试官会追什么
const DIMS = ['检索', '工具编排', '微调训练', '端侧部署', '工程化'];
const PROJ = [
  {
    k: 'RAG 文档问答',
    s: [5, 2, 2, 1, 4],
    weeks: 3,
    ask: '为什么不上 128k 长上下文？｜引用怎么保证不编？',
    accept: '200 题命中 85%，拒答率 ≥ 90%',
    note: ['最容易被问穿：召回只有 94%，', '剩下 6% 的题到底怎么处理'],
  },
  {
    k: '多工具 Agent',
    s: [3, 5, 1, 1, 4],
    weeks: 4,
    ask: '工具调错怎么发现？｜成本怎么封顶？',
    accept: '30 个任务成功 90%，单任务 ≤ ¥0.07',
    note: ['难点不在写工具，在于失败可归因：', '到底是哪一步选错了工具'],
  },
  {
    k: 'QLoRA 微调',
    s: [1, 1, 5, 2, 3],
    weeks: 2,
    ask: '2000 条够不够？｜怎么证明没把原能力训坏？',
    accept: '风格一致性 62→89，通用能力掉 ≤ 2 点',
    note: ['单卡 24GB 能跑，价值在于', '「能把显存账一项项报出来」'],
  },
  {
    k: 'Android 端侧',
    s: [1, 1, 2, 5, 3],
    weeks: 4,
    ask: '手机装得下吗？｜端侧到底快在哪？',
    accept: '首字 < 0.4s，常驻 < 1.4GB，离线可用',
    note: ['端侧赢在离线与隐私，不赢在吞吐', '——这点说不清就露怯'],
  },
];
const COLOR = ['#f1f5f9', '#ede9fe', '#ddd6fe', '#c4b5fd', '#a78bfa', '#8b5cf6'];

const Projmatrix = ({ initialIdx = 0 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);
  const cur = PROJ[idx];

  const X0 = 124;
  const CW = 96;
  const RY = 88;
  const RH = 50;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">四个项目练四种肌肉，别指望一个项目全占</div>
        <div className="demo-hint">
          点每一行看这个项目真正的难点和被追问的点。矩阵里的深色格子就是简历上能写的那句话 —— 一个项目做到 5 分，比四个都做到 3 分好卖。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="四个实战项目的能力矩阵">
          <defs>
            <clipPath id="pm-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pm-clip)">
            <text x="40" y="28" fontSize="8.6" fontWeight="700" fill="#0f172a">能力覆盖矩阵：深色 = 这个项目能练到，浅色 = 只是沾边</text>
            <text x="40" y="44" fontSize="6.5" fill="#94a3b8">1 到 5 分是自评，标准是「面试官追问三层还能答上来」</text>

            {/* 表头 */}
            {DIMS.map((d, i) => (
              <text key={d} x={X0 + i * CW + CW / 2} y="84" textAnchor="middle" fontSize="6.4" fontWeight="700" fill="#64748b">{d}</text>
            ))}

            {PROJ.map((p, i) => {
              const y = RY + i * RH;
              const on = i === idx;
              return (
                <g key={p.k} onClick={() => setIdx(i)} style={{ cursor: 'pointer' }}>
                  <rect x="26" y={y} width="828" height={RH - 8} rx="8" fill={on ? '#faf5ff' : '#ffffff'} stroke={on ? '#a78bfa' : '#eef2f6'} strokeWidth={on ? 1.4 : 1} />
                  <text x="40" y={y + 21} fontSize="7" fontWeight="700" fill={on ? '#6d28d9' : '#0f172a'}>{p.k}</text>
                  <text x="40" y={y + 35} fontSize="5.6" fill="#94a3b8">{p.weeks} 周</text>
                  {p.s.map((v, j) => (
                    <g key={DIMS[j]}>
                      <rect x={X0 + j * CW + 10} y={y + 8} width={CW - 20} height={RH - 24} rx="5" fill={COLOR[v]} />
                      <text x={X0 + j * CW + CW / 2} y={y + 28} textAnchor="middle" fontSize="9" fontWeight="700" fill={v >= 4 ? '#ffffff' : '#64748b'}>{v}</text>
                    </g>
                  ))}
                </g>
              );
            })}

            {/* 右侧详情 */}
            <rect x="620" y="290" width="234" height="80" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="632" y="302" fontSize="6.2" fontWeight="700" fill="#6d28d9">面试官通常追到这里</text>
            {cur.ask.split('｜').map((ln, n) => (
              <text key={ln} x="632" y={316 + n * 12} fontSize="5.9" fill="#475569">{ln}</text>
            ))}
            <text x="632" y="348" fontSize="6" fontWeight="700" fill="#0f172a">验收：{cur.accept}</text>

            {/* 结论 */}
            <rect x="40" y="290" width="558" height="80" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="290" width="4" height="80" rx="2" fill="#7c3aed" />
            <text x="56" y="304" fontSize="7" fontWeight="700" fill="#0f172a">{cur.k}：{cur.note[0]}</text>
            <text x="56" y="318" fontSize="6.1" fill="#475569">{cur.note[1]}</text>
            <text x="56" y="336" fontSize="6.1" fill="#475569">选项目别贪多：RAG 证明你会用检索，Agent 证明你会控流程，</text>
            <text x="56" y="350" fontSize="6.1" fill="#475569">QLoRA 证明你懂训练，端侧证明你懂部署。四个里挑两个做深就够了。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>项目</span>
        {PROJ.map((p, i) => (
          <button
            key={p.k}
            onClick={() => setIdx(i)}
            className={`demo-chip${i === idx ? ' on' : ''}`}
            style={{
              fontSize: '0.74rem',
              padding: '0.2rem 0.5rem',
              borderRadius: 999,
              border: `1px solid ${i === idx ? '#7c3aed' : '#e2e8f0'}`,
              background: i === idx ? '#f5f3ff' : '#fff',
              color: i === idx ? '#6d28d9' : '#64748b',
              cursor: 'pointer',
            }}
          >
            {p.k}
          </button>
        ))}
      </div>

      <div className="demo-legend">
        <span><i style={{ background: COLOR[5] }} />5 分 能讲透</span>
        <span><i style={{ background: COLOR[3] }} />3 分 会做</span>
        <span><i style={{ background: COLOR[1] }} />1 分 只听过</span>
      </div>
    </div>
  );
};

export default Projmatrix;
