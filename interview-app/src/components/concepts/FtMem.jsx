import React, { useState } from 'react';
import { useInView } from './svgkit';

const P = 6.607e9;

// 激活估算：7B, 层数 32；不同 batch/seq 下的经验值（已开 gradient checkpointing）
const ACT = [
  { k: 'bs1·1k', bs: 1, seq: 1024, gb: 4 },
  { k: 'bs2·1k', bs: 2, seq: 1024, gb: 6 },
  { k: 'bs4·2k', bs: 4, seq: 2048, gb: 12 },
  { k: 'bs8·2k', bs: 8, seq: 2048, gb: 22 },
];

const MODES = [
  {
    id: 'full',
    name: '全参',
    w: (P * 2) / 1e9, // BF16 权重
    g: (P * 2) / 1e9, // BF16 梯度
    opt: (P * 8) / 1e9, // Adam m + v（FP32）
    color: '#b45309',
    note: '权重只占 17%，剩下的全是梯度和优化器状态',
  },
  {
    id: 'lora',
    name: 'LoRA',
    w: (P * 2) / 1e9,
    g: (40e6 * 2) / 1e9,
    opt: (40e6 * 8) / 1e9,
    color: '#2563eb',
    note: '梯度与优化器状态只剩 0.4 GB，权重成了绝对大头',
  },
  {
    id: 'qlora',
    name: 'QLoRA',
    w: (P * 0.5) / 1e9, // 4bit 权重
    g: (40e6 * 2) / 1e9,
    opt: (40e6 * 8) / 1e9,
    color: '#15803d',
    note: '权重压到 3.3 GB，激活反过来成了最大项',
  },
];

const FtMem = ({ initialMode = 'full', initialAct = 2 }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);
  const [actIdx, setActIdx] = useState(initialAct);

  const act = ACT[actIdx];
  const totals = MODES.map((m) => ({
    ...m,
    total: m.w + m.g + m.opt + act.gb,
    parts: [
      { k: '权重', v: m.w, c: m.color },
      { k: '梯度', v: m.g, c: '#f59e0b' },
      { k: '优化器', v: m.opt, c: '#8b5cf6' },
      { k: '激活', v: act.gb, c: '#94a3b8' },
    ],
  }));
  const cur = totals.find((t) => t.id === mode);

  const BASE = 300;
  const MAX = 110;
  const H = 216;
  const y = (v) => BASE - (v / MAX) * H;

  const cardOf = (v) => {
    if (v <= 24) return { n: '一张 24G 消费卡', ok: true };
    if (v <= 40) return { n: '一张 40G', ok: true };
    if (v <= 80) return { n: '一张 80G', ok: true };
    return { n: `${Math.ceil(v / 80)} 张 80G（做 ZeRO 分片）`, ok: false };
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">全参微调的账本里，权重只占一成七</div>
        <div className="demo-hint">
          三种训练方式、同一个 7B 模型。注意橙色和紫色那两段——全参微调时它们加起来 66 GB，是权重的五倍。
          切到 LoRA 看它们怎么缩成一条线；切到 QLoRA 看权重段怎么从 13.2 塌到 3.3。
          底下四个档位改的是激活，那是唯一会随 batch 变大的部分。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="全参、LoRA、QLoRA 的训练显存构成">
          <defs>
            <clipPath id="fm-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fm-clip)">
            <text x="40" y="30" fontSize="7.5" fill="#94a3b8">GB</text>

            {/* 网格与卡位线 */}
            {[0, 20, 40, 60, 80, 100].map((v) => (
              <g key={v}>
                <line x1="72" y1={y(v)} x2="504" y2={y(v)} stroke="#f1f5f9" />
                <text x="66" y={y(v) + 2.5} textAnchor="end" fontSize="6.5" fill="#94a3b8">{v}</text>
              </g>
            ))}
            {[
              { v: 24, t: '24G 卡', c: '#94a3b8' },
              { v: 80, t: '80G 卡', c: '#b6c2d1' },
            ].map((l) => (
              <g key={l.v}>
                <line x1="72" y1={y(l.v)} x2="504" y2={y(l.v)} stroke={l.c} strokeDasharray="4 3" />
                <text x="506" y={y(l.v) + 2.5} fontSize="6.5" fill={l.c}>{l.t}</text>
              </g>
            ))}
            <line x1="72" y1={BASE} x2="504" y2={BASE} stroke="#cbd5e1" />

            {/* 三根堆叠柱 */}
            {totals.map((m, i) => {
              const cx = 132 + i * 148;
              let acc = 0;
              const on = m.id === mode;
              return (
                <g key={m.id} opacity={on ? 1 : 0.8}>
                  {m.parts.map((p) => {
                    const h = (p.v / MAX) * H;
                    const yy = y(acc + p.v);
                    acc += p.v;
                    return (
                      <rect
                        key={p.k}
                        x={cx - 34}
                        y={yy}
                        width="68"
                        height={Math.max(0.6, h)}
                        fill={p.c}
                        fillOpacity={p.k === '激活' ? 0.5 : 0.86}
                      />
                    );
                  })}
                  <rect x={cx - 34} y={y(m.total)} width="68" height={(m.total / MAX) * H} fill="none" stroke={on ? m.color : '#cbd5e1'} strokeWidth={on ? 1.6 : 1} rx="2" />
                  <text x={cx} y={y(m.total) - 8} textAnchor="middle" fontSize="9" fontWeight={on ? 700 : 600} fill={on ? m.color : '#475569'}>
                    {m.total.toFixed(1)}
                  </text>
                  <text x={cx} y={BASE + 16} textAnchor="middle" fontSize="8" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#64748b'}>
                    {m.name}
                  </text>
                  <text x={cx} y={BASE + 30} textAnchor="middle" fontSize="6.5" fill={on ? '#64748b' : '#94a3b8'}>
                    {cardOf(m.total).n.replace('（做 ZeRO 分片）', '')}
                  </text>
                </g>
              );
            })}

            {/* 右侧明细 */}
            <rect x="536" y="24" width="304" height="286" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="552" y="44" fontSize="9" fontWeight="700" fill="#0f172a">{cur.name}微调 · 7B</text>
            <text x="552" y="58" fontSize="7" fill="#94a3b8">{act.k} · 已开 gradient checkpointing</text>

            {cur.parts.map((p, i) => {
              const yy = 74 + i * 34;
              // 百分比按「权重 + 梯度 + 优化器」小计算，激活单列，避免和正文的 17% 打架
              const core = cur.total - act.gb;
              const pct = p.k === '激活' ? (p.v / cur.total) * 100 : (p.v / core) * 100;
              return (
                <g key={p.k}>
                  <rect x="552" y={yy} width="272" height="26" rx="5" fill="#ffffff" stroke="#e2e8f0" />
                  <rect x="552" y={yy} width={Math.max(1.5, (Math.min(pct, 100) / 100) * 272)} height="26" rx="5" fill={p.c} fillOpacity="0.16" />
                  <text x="562" y={yy + 17} fontSize="7.5" fill="#475569" fontWeight={600}>{p.k}</text>
                  <text x="814" y={yy + 17} textAnchor="end" fontSize="7.8" fontWeight="700" fill={p.c}>
                    {p.v < 0.5 ? p.v.toFixed(2) : p.v.toFixed(1)} GB
                  </text>
                  <text x="700" y={yy + 17} textAnchor="end" fontSize="6.8" fill="#94a3b8">{pct.toFixed(0)}%</text>
                </g>
              );
            })}

            <line x1="552" y1="214" x2="824" y2="214" stroke="#e2e8f0" />
            <text x="552" y="234" fontSize="8" fill="#0f172a" fontWeight="700">
              合计 {cur.total.toFixed(1)} GB
              <tspan fontSize="6.5" fill="#94a3b8" fontWeight="400">　＝ {(cur.total - act.gb).toFixed(1)} + 激活 {act.gb.toFixed(0)}</tspan>
            </text>
            <text x="552" y="252" fontSize="7" fill={cardOf(cur.total).ok ? '#15803d' : '#b45309'}>
              {cardOf(cur.total).ok ? '单卡装得下：' : '单卡装不下：'}
              {cardOf(cur.total).n}
            </text>
            <text x="552" y="272" fontSize="7" fill="#64748b">{cur.note}</text>
            <text x="552" y="292" fontSize="6.8" fill="#94a3b8">
              百分比以「权重＋梯度＋优化器」为分母，激活另算
            </text>

            {/* 底部结论 */}
            <rect x="40" y="336" width="800" height="118" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="56" y="358" fontSize="9" fontWeight="700" fill="#1e40af">
              这三根柱子的差距不是「省一点」，是「能不能在一张卡上跑」。
            </text>
            <text x="56" y="380" fontSize="8" fill="#1e40af">
              全参 7B 要 {totals[0].total.toFixed(0)} GB，得 2 张 80G 做 ZeRO 分片；LoRA 掉到 {totals[1].total.toFixed(1)} GB，一张 40G 就够；
              QLoRA 再掉到 {totals[2].total.toFixed(1)} GB，24G 消费卡也能跑。
            </text>
            <text x="56" y="400" fontSize="8" fill="#1e40af">
              代价从来不是显存，是训练速度和最终效果：QLoRA 比 LoRA 慢 30% 到 40%（每步都要把 4bit 权重反量化），
              效果通常只差 1 个百分点以内。
            </text>
            <text x="56" y="424" fontSize="7.5" fill="#1e40af" opacity="0.8">
              算式：Adam 每个参数要两份 FP32（一阶矩和二阶矩）= 8 字节，所以 6.6B 参数的优化器状态就是 53 GB，和模型大小无关，和「训不训它」有关。
            </text>
            <text x="56" y="444" fontSize="7.5" fill="#1e40af" opacity="0.8">
              记住这个比例：全参微调的显存里，权重只占 17%。所谓「PEFT 省显存」，省的全是那 83%。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>方式</span>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={'demo-btn' + (mode === m.id ? ' primary' : '')}
            onClick={() => setMode(m.id)}
          >
            {m.name}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>激活</span>
        {ACT.map((a, i) => (
          <button
            key={a.k}
            type="button"
            className={'demo-btn' + (actIdx === i ? ' primary' : '')}
            onClick={() => setActIdx(i)}
          >
            {a.k}
          </button>
        ))}
        <span className="demo-readout">{cur.total.toFixed(1)} GB</span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />权重</span>
        <span><i style={{ background: '#f59e0b' }} />梯度</span>
        <span><i style={{ background: '#8b5cf6' }} />优化器状态</span>
        <span><i style={{ background: '#94a3b8' }} />激活</span>
      </div>
    </div>
  );
};

export default FtMem;
