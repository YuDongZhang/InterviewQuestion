import React, { useState } from 'react';
import { useInView } from './svgkit';

// 显存账：QLoRA 的瓶颈从来不是 LoRA 参数，是激活
const RANKS = [8, 16, 32, 64];

const build = (r) => {
  const perLayer = r * (4096 + 4096) + 2 * r * (4096 + 1024) + r * (4096 + 14336) * 2 + r * (14336 + 4096);
  const p = perLayer * 28;
  return {
    r,
    params: p,
    base: 3.8,
    lora: (p * 4) / 1e9,
    opt: (p * 8) / 1e9,
    grad: (p * 4) / 1e9,
    act: 6.2,
    get total() { return this.base + this.lora + this.opt + this.grad + this.act; },
  };
};

const Loramem = ({ initialIdx = 1 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);

  const cur = build(RANKS[i]);
  const X0 = 168;
  const W = 540;
  const MAX = 130;
  const px = (v) => X0 + (v / MAX) * W;

  const full = [['权重 fp16', 15.2, '#94a3b8'], ['梯度 fp16', 15.2, '#cbd5e1'], ['Adam 状态', 91.2, '#e2e8f0']];
  const ql = [
    ['4bit 底座', 3.8, '#8b5cf6'],
    ['LoRA 权重', cur.lora, '#0ea5e9'],
    ['优化器', cur.opt, '#f59e0b'],
    ['梯度', cur.grad, '#fbbf24'],
    ['激活', cur.act, '#059669'],
  ];

  const bars = [
    { k: '全参微调 7.6B', segs: full, total: 121.6, y: 100, note: '要 2 张 80GB，或者 8 卡并行' },
    { k: `QLoRA r=${cur.r}`, segs: ql, total: cur.total, y: 176, note: `24GB 单卡，余 ${(24 - cur.total).toFixed(1)}GB` },
    { k: '只做推理（4bit）', segs: [['权重 4bit', 3.8, '#c4b5fd'], ['KV cache', 0.1, '#e9d5ff']], total: 3.9, y: 252, note: '一张 8GB 卡就够' },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">7.6B 全参要 121.6GB，QLoRA 只要 10.5GB</div>
        <div className="demo-hint">
          拖动改 LoRA 的 rank：从 8 拉到 64，可训练参数多了 8 倍，显存只涨 1.8GB —— QLoRA 的大头是 4bit 底座和激活，LoRA 那部分从来不是瓶颈。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="全参微调与 QLoRA 的显存对比">
          <defs>
            <clipPath id="lm-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#lm-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">同一张卡能不能装下：把显存一段一段摆出来（GB）</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">虚线是三档消费级 / 工作站卡：24GB（4090 / 3090）、48GB（A6000）、80GB（A100 / H100）</text>

            {[0, 24, 48, 80, 130].map((v) => (
              <g key={v}>
                <line x1={px(v)} y1="72" x2={px(v)} y2="290" stroke={v === 24 || v === 48 || v === 80 ? '#f87171' : '#f1f5f9'} strokeDasharray={v === 24 || v === 48 || v === 80 ? '4 3' : 'none'} />
                <text x={px(v)} y="66" textAnchor="middle" fontSize="5.9" fill={v === 24 || v === 48 || v === 80 ? '#dc2626' : '#94a3b8'}>{v === 130 ? '' : v + 'GB'}</text>
              </g>
            ))}
            <text x={px(24) + 4} y="288" fontSize="5.6" fill="#f87171">24</text>
            <text x={px(48) + 4} y="288" fontSize="5.6" fill="#f87171">48</text>
            <text x={px(80) + 4} y="288" fontSize="5.6" fill="#f87171">80</text>

            {bars.map((b, n) => {
              const on = n === 1;
              let acc = 0;
              return (
                <g key={b.k}>
                  <text x="40" y={b.y + 14} fontSize="6.4" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#64748b'}>{b.k}</text>
                  <text x="40" y={b.y + 26} fontSize="5.5" fill="#94a3b8">{b.total.toFixed(1)}GB</text>
                  {b.segs.map(([k, v, c]) => {
                    const x = px(acc);
                    const w = Math.max(0.6, (v / MAX) * W);
                    acc += v;
                    return (
                      <g key={k}>
                        <rect x={x} y={b.y} width={w} height="30" fill={c} />
                        {w > 34 && <text x={x + w / 2} y={b.y + 18} textAnchor="middle" fontSize="5.4" fill="#ffffff">{k}</text>}
                      </g>
                    );
                  })}
                  <text x={px(b.total) + 6} y={b.y + 19} fontSize="6.2" fontWeight="700" fill={on ? '#6d28d9' : '#475569'}>{b.total.toFixed(1)}</text>
                  <text x={px(0) + 4} y={b.y - 6} fontSize="5.5" fill="#94a3b8">{b.note}</text>
                  {on && (
                    <text x={px(0) + 4} y={b.y + 44} fontSize="5.4" fill="#6d28d9">
                      LoRA 权重 {(cur.lora * 1000).toFixed(0)}MB + 优化器 {(cur.opt * 1000).toFixed(0)}MB + 梯度 {(cur.grad * 1000).toFixed(0)}MB，在当前比例里只占 {(((cur.lora + cur.opt + cur.grad) / cur.total) * 100).toFixed(1)}%
                    </text>
                  )}
                </g>
              );
            })}

            {/* 右栏 */}
            <rect x="620" y="300" width="220" height="84" rx="8" fill="#faf5ff" stroke="#ddd6fe" />
            <text x="632" y="316" fontSize="6" fill="#a78bfa">r = {cur.r}，可训练 {(cur.params / 1e6).toFixed(1)}M（{((cur.params / 7.6e9) * 100).toFixed(2)}%）</text>
            <text x="632" y="334" fontSize="6.1" fill="#475569">底座 3.8 + 激活 6.2 = {((3.8 + 6.2) / cur.total * 100).toFixed(1)}%</text>
            <text x="632" y="348" fontSize="6.1" fill="#475569">LoRA 权重 + 优化器 + 梯度 = {(cur.lora + cur.opt + cur.grad).toFixed(2)}GB</text>
            <text x="632" y="366" fontSize="5.9" fill="#dc2626">rank 8→64 只涨 {(build(64).total - build(8).total).toFixed(2)}GB，激活才是大头</text>

            {/* 结论 */}
            <rect x="40" y="300" width="558" height="84" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="300" width="4" height="84" rx="2" fill="#7c3aed" />
            <text x="56" y="318" fontSize="6.8" fontWeight="700" fill="#0f172a">QLoRA 省下来的不是「参数量」，是「优化器状态」</text>
            <text x="56" y="334" fontSize="6.1" fill="#475569">全参那 121.6GB 里，91.2GB 是 Adam 的动量和方差 —— 每个参数要存两份 4 字节。</text>
            <text x="56" y="349" fontSize="6.1" fill="#475569">QLoRA 把底座冻住（只要 4bit 权重 0.5 字节/参数），只给 {((cur.params / 7.6e9) * 100).toFixed(2)}% 的参数配优化器。</text>
            <text x="56" y="364" fontSize="6.1" fill="#475569">激活那 6.2GB 才是真瓶颈：想再省就开梯度检查点、减 batch、砍序列长度。</text>
            <text x="56" y="377" fontSize="5.9" fill="#94a3b8">（数字按 batch 4 × 2048 token 估，实际用手册里的峰值显存校准）</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>LoRA rank</span>
        <input
          type="range"
          min="0"
          max="3"
          step="1"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="LoRA rank"
        />
        <span className="demo-readout">r = {cur.r}</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          总计 {cur.total.toFixed(2)}GB / 24GB
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#8b5cf6' }} />4bit 底座</span>
        <span><i style={{ background: '#0ea5e9' }} />LoRA</span>
        <span><i style={{ background: '#f59e0b' }} />优化器</span>
        <span><i style={{ background: '#059669' }} />激活</span>
      </div>
    </div>
  );
};

export default Loramem;
