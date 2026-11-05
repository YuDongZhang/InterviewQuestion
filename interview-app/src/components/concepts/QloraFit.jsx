import React, { useState } from 'react';
import { useInView } from './svgkit';

// 训练总显存 = 权重 + LoRA(0.4G) + 激活(约 8G，已开 checkpointing)
const ACT = 8;
const LORA = 0.4;
const MODELS = [
  { n: '7B', p: 6.6 },
  { n: '13B', p: 13 },
  { n: '34B', p: 34 },
  { n: '70B', p: 70 },
];
const PRECS = [
  { id: 'bf16', name: 'BF16', bytes: 2, note: '基准' },
  { id: 'int8', name: 'INT8', bytes: 1, note: '慢 5%' },
  { id: 'nf4', name: 'NF4', bytes: 0.5, note: '慢 35%' },
];
const CARDS = [
  { gb: 24, n: '24G' },
  { gb: 48, n: '48G' },
  { gb: 80, n: '80G' },
];

const need = (p, bytes) => p * bytes + LORA + ACT;

const QloraFit = ({ initialCard = 24 }) => {
  const [wrapRef] = useInView();
  const [card, setCard] = useState(initialCard);

  const verdict = (v) => {
    if (v > card) return { t: '装不下', c: '#b91c1c', bg: '#fef2f2', bd: '#fecaca' };
    if (card - v < 3) return { t: '勉强', c: '#b45309', bg: '#fffbeb', bd: '#fde68a' };
    return { t: '装得下', c: '#15803d', bg: '#f0fdf4', bd: '#bbf7d0' };
  };

  const X0 = 116;
  const CW = 172;
  const Y0 = 86;
  const RH = 54;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">塞得进哪张卡，是一道除法题</div>
        <div className="demo-hint">
          四行是模型规模，三列是权重精度，格子里是训练总显存（权重 + LoRA + 激活）。
          点右上角的卡位切换：24G 消费卡上 7B 只能勉强跑 BF16，13B 必须降到 NF4；
          70B 即使在 80G 卡上也得走 4bit。注意看被标橙的那几格——差值不到 3 GB，实际会因为碎片跑不起来。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="不同模型与精度下的训练显存需求">
          <defs>
            <clipPath id="qf-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#qf-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">
              训练总显存（权重 + LoRA 0.4G + 激活 8G）
            </text>
            <text x="40" y="48" fontSize="7" fill="#94a3b8">
              激活按 bs=2、seq=1024、已开 gradient checkpointing 估；序列更长时往上加
            </text>

            {PRECS.map((p, i) => (
              <g key={p.id}>
                <text x={X0 + i * CW + CW / 2} y={Y0 - 24} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">{p.name}</text>
                <text x={X0 + i * CW + CW / 2} y={Y0 - 11} textAnchor="middle" fontSize="6.8" fill="#94a3b8">{p.note}</text>
              </g>
            ))}

            {MODELS.map((m, ri) => {
              const y = Y0 + ri * RH;
              return (
                <g key={m.n}>
                  <text x="104" y={y + 34} textAnchor="end" fontSize="10" fontWeight="700" fill="#0f172a">{m.n}</text>
                  {PRECS.map((p, ci) => {
                    const v = need(m.p, p.bytes);
                    const vd = verdict(v);
                    return (
                      <g key={p.id}>
                        <rect x={X0 + ci * CW} y={y} width={CW - 8} height={RH - 8} rx="7" fill={vd.bg} stroke={vd.bd} />
                        <text x={X0 + ci * CW + 12} y={y + 22} fontSize="11" fontWeight="700" fill={vd.c}>
                          {v.toFixed(1)}
                          <tspan fontSize="6.5" fontWeight="400"> GB</tspan>
                        </text>
                        <text x={X0 + ci * CW + 12} y={y + 38} fontSize="7" fill="#64748b">
                          {m.p} × {p.bytes} + 8.4
                        </text>
                        <text x={X0 + ci * CW + CW - 20} y={y + 30} textAnchor="end" fontSize="7.5" fontWeight="700" fill={vd.c}>
                          {vd.t}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* 卡位选择 */}
            <rect x="652" y="44" width="188" height="88" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="666" y="62" fontSize="7.5" fill="#1e40af">目标卡位</text>
            <text x="666" y="86" fontSize="20" fontWeight="700" fill="#1e40af">{card} GB</text>
            <text x="666" y="104" fontSize="6.8" fill="#1e40af" opacity="0.8">
              {CARDS.find((c) => c.gb === card).n === '24G'
                ? '一张 4090 / 3090'
                : card === 48
                  ? '一张 A6000 / L40S'
                  : '一张 A100 / H100'}
            </text>
            <text x="666" y="122" fontSize="6.8" fill="#1e40af" opacity="0.8">
              能跑的格子里，颜色越深越宽裕
            </text>

            {/* 代价 */}
            <rect x="652" y="144" width="188" height="180" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="666" y="164" fontSize="8" fontWeight="700" fill="#0f172a">QLoRA 换来的三个代价</text>
            {[
              { k: '训练慢', v: '30% 到 40%', d: '每步都要反量化 4bit 权重' },
              { k: '效果', v: '差 1 个点内', d: '相对 LoRA，多数任务测不出' },
              { k: '算子', v: '要适配', d: '部分 kernel 只支持 BF16' },
            ].map((c, i) => {
              const y = 176 + i * 48;
              return (
                <g key={c.k}>
                  <text x="666" y={y + 12} fontSize="7" fill="#94a3b8">{c.k}</text>
                  <text x="824" y={y + 12} textAnchor="end" fontSize="7.5" fontWeight="700" fill="#b45309">{c.v}</text>
                  <text x="666" y={y + 26} fontSize="6.5" fill="#cbd5e1">{c.d}</text>
                </g>
              );
            })}

            {/* 结论 */}
            <rect x="40" y="316" width="800" height="138" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="338" fontSize="9" fontWeight="700" fill="#0f172a">
              把这张表倒过来读：先看你手上是什么卡，再决定能训多大的模型。
            </text>
            <text x="56" y="360" fontSize="8" fill="#475569">
              24G 卡的天花板是 7B（BF16 勉强、NF4 宽裕）和 13B（只有 NF4 能跑）。
              想训 34B 得上 48G，70B 得上 80G —— 或者多卡。
            </text>
            <text x="56" y="380" fontSize="8" fill="#475569">
              注意 7B 那行最右边的数：{need(6.6, 0.5).toFixed(1)} GB，其中真正的「模型」只占 3.3 GB，
              剩下 8.4 GB 全是激活和 LoRA 参数。所以 4bit 之后继续压权重，收益会越来越小。
            </text>
            <text x="56" y="400" fontSize="8" fill="#b45309">
              这也是为什么 QLoRA 不是「免费午餐」的全部：省下来的权重显存，最后会被激活吃掉。想再往下走只有两条路——缩序列，或者缩 batch。
            </text>
            <text x="56" y="424" fontSize="7" fill="#94a3b8">
              激活估算公式（粗略）：层数 × batch × 序列长 × hidden × 字节 × 常数项。7B、bs=2、seq=1024、开 checkpointing 约 6 到 8 GB；
              关掉 checkpointing 会变成 30 GB 以上，这也是它默认打开的原因。
            </text>
            <text x="56" y="442" fontSize="7" fill="#94a3b8">
              「勉强」那几格不是玄学：显存碎片 + cuBLAS workspace 通常要留 2 到 3 GB 余量，卡着上限配的配置一跑就 OOM。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>目标卡位</span>
        {CARDS.map((c) => (
          <button
            key={c.gb}
            type="button"
            className={'demo-btn' + (card === c.gb ? ' primary' : '')}
            onClick={() => setCard(c.gb)}
          >
            {c.n}
          </button>
        ))}
        <span className="demo-readout">
          7B·BF16 {need(6.6, 2).toFixed(1)} GB
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          70B·NF4 {need(70, 0.5).toFixed(1)} GB
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />装得下</span>
        <span><i style={{ background: '#b45309' }} />余量 &lt;3 GB</span>
        <span><i style={{ background: '#b91c1c' }} />装不下</span>
      </div>
    </div>
  );
};

export default QloraFit;
