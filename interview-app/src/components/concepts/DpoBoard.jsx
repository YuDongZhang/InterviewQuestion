import React, { useState } from 'react';
import { useInView } from './svgkit';

const CASES = [
  { n: '理想：chosen 涨、rejected 跌', lc: 1.0, lr: -1.0, ok: true },
  { n: '只 rejected 跌', lc: 0.0, lr: -1.5, ok: true },
  { n: '只 chosen 涨', lc: 1.2, lr: 0.0, ok: true },
  { n: '两个一起跌（坏偏好数据）', lc: -1.0, lr: -2.0, ok: false },
];

const sig = (x) => 1 / (1 + Math.exp(-x));
const lossOf = (lc, lr, beta) => -Math.log(sig(beta * (lc - lr)));

const DpoBoard = ({ initialMode = 'dpo', initialBeta = 10 }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode); // rlhf | dpo
  const [beta, setBeta] = useState(initialBeta / 100); // 0.10

  const W = 13.2;
  const models = mode === 'rlhf' ? 4 : 2;
  const mem = models * W;

  // β 曲线：情形 1 的 loss 随 β
  const PX0 = 500;
  const PX1 = 824;
  const PY0 = 300;
  const PY1 = 226;
  const bx = (b) => PX0 + (Math.log(b / 0.01) / Math.log(100)) * (PX1 - PX0);
  const ly = (v) => PY0 - (v / 0.75) * (PY0 - PY1);
  const curve = Array.from({ length: 40 }, (_, i) => {
    const b = 0.01 * Math.pow(100, i / 39);
    return `${i === 0 ? 'M' : 'L'}${bx(b).toFixed(1)},${ly(lossOf(1.0, -1.0, b)).toFixed(1)}`;
  }).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">DPO 把四张卡的事，做成了两个向量的差</div>
        <div className="demo-hint">
          切上面两个按钮：RLHF 要同时挂着策略、参考、奖励、价值四个模型，DPO 只要两个。
          右边四行是同一批偏好数据在 DPO 下的 loss —— 注意第四行「两个都跌」也能拿到不低的分数，这说明 DPO 只看相对差，不看绝对值。
          拖 β 滑块看那条 loss 曲线怎么走。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="RLHF 与 DPO 的流程、模型数量与损失">
          <defs>
            <clipPath id="db-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#db-clip)">
            {/* 流程 */}
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">
              {mode === 'rlhf' ? 'RLHF：三阶段，四个模型同时在线' : 'DPO：一个阶段，两个模型'}
            </text>

            {(mode === 'rlhf'
              ? [
                  { k: 'SFT', d: '先把格式教会', m: 1, c: '#94a3b8' },
                  { k: '奖励模型', d: '偏好对训练打分器', m: 1, c: '#b45309' },
                  { k: 'PPO', d: '策略、参考、奖励、价值', m: 4, c: '#b91c1c' },
                ]
              : [
                  { k: 'SFT', d: '先把格式教会', m: 1, c: '#94a3b8' },
                  { k: 'DPO', d: '策略 + 参考，直接算', m: 2, c: '#15803d' },
                ]
            ).map((s, i, arr) => {
              const bw = mode === 'rlhf' ? 118 : 168;
              const x = 48 + i * (bw + 26);
              return (
                <g key={s.k}>
                  <rect x={x} y="46" width={bw} height="72" rx="8" fill="#ffffff" stroke={s.c} strokeWidth="1.4" />
                  <text x={x + 10} y="66" fontSize="8.5" fontWeight="700" fill={s.c}>{s.k}</text>
                  <text x={x + 10} y="82" fontSize="6.8" fill="#64748b">{s.d}</text>
                  <text x={x + 10} y="104" fontSize="7" fontWeight="700" fill={s.c}>{s.m} 个模型</text>
                  {i < arr.length - 1 && (
                    <text x={x + bw + 8} y="86" fontSize="12" fill="#cbd5e1">→</text>
                  )}
                </g>
              );
            })}

            <rect x="48" y="132" width="382" height="52" rx="8" fill={mode === 'rlhf' ? '#fef2f2' : '#f0fdf4'} stroke={mode === 'rlhf' ? '#fecaca' : '#bbf7d0'} />
            <text x="62" y="152" fontSize="7.5" fill={mode === 'rlhf' ? '#b91c1c' : '#15803d'}>
              常驻权重：{models} × 13.2 = {mem.toFixed(1)} GB（还没算梯度和优化器）
            </text>
            <text x="62" y="170" fontSize="7.5" fontWeight="700" fill={mode === 'rlhf' ? '#b91c1c' : '#15803d'}>
              {mode === 'rlhf'
                ? '四模型里有两个要反传，实机上 7B 也得 4 张 80G'
                : '两个模型都不反传完整权重，7B 用 LoRA 在 2 张 40G 上能跑'}
            </text>

            {/* 关键洞察 */}
            <rect x="40" y="196" width="404" height="112" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="216" fontSize="7.8" fontWeight="700" fill="#1e40af">为什么不需要奖励模型</text>
            <text x="54" y="234" fontSize="7.2" fill="#1e40af">
              RLHF 的最优解有个闭式形式：r(x,y) = β·log(π/π_ref) + β·logZ(x)。
            </text>
            <text x="54" y="250" fontSize="7.2" fill="#1e40af">
              把它代回 Bradley-Terry，那个难算的 Z(x) 在两只相减时直接消掉。
            </text>
            <text x="54" y="266" fontSize="7.2" fill="#1e40af">
              于是奖励模型被「策略本身」隐式表示 —— 你不再需要单独训它。
            </text>
            <text x="54" y="288" fontSize="7" fill="#1e40af" opacity="0.85">
              剩下的是一个对偏好对的二分类损失。这就是 DPO 全部的秘密。
            </text>

            {/* 四情形 */}
            <text x="470" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">同一批偏好对，四种走向（β={beta.toFixed(2)}）</text>
            {CASES.map((c, i) => {
              const y = 44 + i * 38;
              const z = beta * (c.lc - c.lr);
              const ls = lossOf(c.lc, c.lr, beta);
              return (
                <g key={c.n}>
                  <rect x="470" y={y} width="366" height="32" rx="6" fill={c.ok ? '#ffffff' : '#fef2f2'} stroke={c.ok ? '#e2e8f0' : '#fecaca'} />
                  <text x="480" y={y + 13} fontSize="6.8" fill="#475569">{c.n}</text>
                  <text x="480" y={y + 25} fontSize="6.5" fill="#94a3b8">
                    chosen Δ{fmtSigned(c.lc)} · rejected Δ{fmtSigned(c.lr)} · z={z.toFixed(2)}
                  </text>
                  <rect x="700" y={y + 9} width={Math.max(2, (ls / 0.75) * 100)} height="14" rx="3" fill={ls > 0.62 ? '#dc2626' : '#15803d'} fillOpacity="0.75" />
                  <text x="828" y={y + 20} textAnchor="end" fontSize="7" fontWeight="700" fill={ls > 0.62 ? '#dc2626' : '#15803d'}>
                    {ls.toFixed(3)}
                  </text>
                </g>
              );
            })}
            <text x="470" y="204" fontSize="6.8" fill="#94a3b8">
              第四行两个都跌，loss 也只比理想情形高 0.05 —— 它只看相对差。
            </text>

            {/* β 曲线 */}
            <text x="470" y="222" fontSize="7.5" fill="#64748b">β 与 loss（理想情形）</text>
            <line x1={PX0} y1={PY0} x2={PX1} y2={PY0} stroke="#cbd5e1" />
            <line x1={PX0} y1={PY1} x2={PX0} y2={PY0} stroke="#cbd5e1" />
            <path d={curve} fill="none" stroke="#2563eb" strokeWidth="1.8" />
            <circle cx={bx(beta)} cy={ly(lossOf(1.0, -1.0, beta))} r="4" fill="#2563eb" />
            <text x={bx(beta)} y={ly(lossOf(1.0, -1.0, beta)) - 8} textAnchor="middle" fontSize="7" fontWeight="700" fill="#2563eb">
              {lossOf(1.0, -1.0, beta).toFixed(3)}
            </text>
            <text x={PX0} y={PY0 + 11} fontSize="6.3" fill="#94a3b8">0.01</text>
            <text x={(PX0 + PX1) / 2} y={PY0 + 11} textAnchor="middle" fontSize="6.3" fill="#94a3b8">0.1</text>
            <text x={PX1} y={PY0 + 11} textAnchor="end" fontSize="6.3" fill="#94a3b8">1.0</text>
            <text x={PX0 + 8} y="252" fontSize="6.3" fill="#b45309">
              β 小（左）→ 约束松 → 容易跑偏
            </text>
            <text x={PX1 - 4} y={PY0 - 44} textAnchor="end" fontSize="6.3" fill="#b45309">
              β 大（右）→ 约束强 → 学不动
            </text>

            {/* 底：结论 */}
            <rect x="40" y="330" width="800" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="350" fontSize="9" fontWeight="700" fill="#0f172a">DPO 省下的不只是两张卡</text>
            <text x="56" y="372" fontSize="8" fill="#475569">
              它省掉了「奖励模型」这个中间层，也就省掉了「奖励模型学歪了、PPO 去攻它」这条失效路径。
              RLHF 里最经典的故障是 reward hacking：策略找到了打分的漏洞，reward 一路涨、人评一路跌。
            </text>
            <text x="56" y="392" fontSize="8" fill="#475569">
              DPO 把这个问题换成了另一种：它没有探索，只在给定的偏好对上做分类。所以它学不会「标注员没想到但更好的回答」，
              上限被你的偏好数据锁死。RLHF 有探索，能越过数据分布，但也更容易跑飞。
            </text>
            <text x="56" y="414" fontSize="8" fill="#b45309">
              还有一条反直觉的现象：DPO 会让 chosen 和 rejected 的似然同时下降，只要 rejected 降得更多，loss 就在降。
              这不是 bug，是目标函数本身决定的 —— 所以别拿「chosen 的似然」当训练指标盯。
            </text>
            <text x="56" y="438" fontSize="7" fill="#94a3b8">
              实践参数：β 从 0.1 起调；偏好对几百到几千条就有效果；标注一致性（两人同标的 kappa）低于 0.6 时，先把标注规范改好再训。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>方案</span>
        <button type="button" className={'demo-btn' + (mode === 'rlhf' ? ' primary' : '')} onClick={() => setMode('rlhf')}>
          RLHF
        </button>
        <button type="button" className={'demo-btn' + (mode === 'dpo' ? ' primary' : '')} onClick={() => setMode('dpo')}>
          DPO
        </button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>β</span>
        <button type="button" className="demo-btn" onClick={() => setBeta(Math.max(0.01, +(beta - 0.02).toFixed(2)))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2.6rem', textAlign: 'center' }}>{beta.toFixed(2)}</span>
        <button type="button" className="demo-btn" onClick={() => setBeta(Math.min(1, +(beta + 0.02).toFixed(2)))}>+</button>
        <span className="demo-readout">
          {models} 个模型
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {mem.toFixed(1)} GB
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />loss 低</span>
        <span><i style={{ background: '#dc2626' }} />loss 高</span>
        <span><i style={{ background: '#2563eb' }} />当前 β</span>
      </div>
    </div>
  );
};

function fmtSigned(v) {
  return v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1);
}

export default DpoBoard;
