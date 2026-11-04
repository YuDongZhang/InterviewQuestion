import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

const L = 12; // 画 12 层，规律和 96 层一样
const INC = 0.3; // 每层子层输出的模长

const ResidualFlow = ({ initialAligned = false }) => {
  const [wrapRef] = useInView();
  const [aligned, setAligned] = useState(initialAligned);

  // 残差流：h_{l+1} = h_l + F(h_l)。增量正交时模长按 √L 增长，同向时按 L 线性增长
  const { norms, final } = useMemo(() => {
    const out = [1];
    for (let l = 1; l <= L; l += 1) {
      const prev = out[l - 1];
      const next = aligned ? prev + INC : Math.sqrt(prev * prev + INC * INC);
      out.push(next);
    }
    return { norms: out, final: out[L] };
  }, [aligned]);

  // 右侧小图自己的坐标系，和左边的主干图分开
  const px = (l) => 522 + (l / L) * 300;
  const py = (v) => 300 - ((v - 1) / 4.2) * 165;
  const curve = norms.map((v, l) => `${l ? 'L' : 'M'}${px(l).toFixed(1)},${py(v).toFixed(1)}`).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">残差流：每层只往主线上加一点</div>
        <div className="demo-hint">
          注意力的输出不是「替换」原来的表示，而是加回去：h ← h + F(h)。这条贯穿所有层的主线叫残差流，
          每一层只是往上面叠一个增量。点按钮切换增量的方向关系，看模长怎么涨 —— 这就是深层网络需要归一化的原因。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="残差流与 Pre-LN Post-LN 结构对比">
          <defs>
            <clipPath id="res-clip"><rect x="8" y="6" width="864" height="458" rx="12" /></clipPath>
            <marker id="res-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#5eead4" />
            </marker>
          </defs>
          <g clipPath="url(#res-clip)">
            <text x="40" y="66" fontSize="10" fill="#94a3b8">
              左边是主干，下面每个方块是这一层算出来的增量，两者相加才进入下一层
            </text>

            {/* 主干 */}
            <text x="60" y="106" fontSize="9.5" fontWeight="700" fill="#1d4ed8">残差流（主干，shape 全程不变）</text>
            <line x1="60" y1="120" x2="470" y2="120" stroke="#1d4ed8" strokeWidth="3.4" strokeLinecap="round" />

            {[0, 1, 2].map((i) => {
              const x = 96 + i * 124;
              return (
                <g key={i}>
                  <path d={`M${x + 45},120 L${x + 45},160`} fill="none" stroke="#5eead4" strokeWidth="1.6" />
                  <rect x={x} y="160" width="90" height="32" rx="6" fill="#f0fdfa" stroke="#99f6e4" />
                  <text x={x + 45} y="180" textAnchor="middle" fontSize="9.5" fill="#0f766e">
                    第 {i * 4 + 1} 层 F(h)
                  </text>
                  <path d={`M${x + 45},192 L${x + 45},214 L${x + 30},214`} fill="none" stroke="#5eead4" strokeWidth="1.6" />
                  <line x1={x + 30} y1="214" x2={x + 30} y2="126" stroke="#5eead4" strokeWidth="1.6" markerEnd="url(#res-arrow)" />
                  <text x={x + 38} y="230" fontSize="8.5" fill="#0f766e">加回去</text>
                </g>
              );
            })}

            <text x="60" y="262" fontSize="9" fill="#64748b">
              前向：主干负责把信息运下去，每层只负责加一点修正。
            </text>
            <text x="60" y="278" fontSize="9" fill="#64748b">
              反向：梯度沿主干直接回传，不用穿过每一层 —— 这是深层能训起来的关键。
            </text>

            {/* Pre-LN / Post-LN */}
            <text x="40" y="312" fontSize="10.5" fontWeight="700" fill="#0f172a">归一化放在加法之前还是之后</text>

            <g>
              <rect x="40" y="322" width="96" height="24" rx="5" fill="#eff6ff" stroke="#bfdbfe" />
              <text x="88" y="338" textAnchor="middle" fontSize="9.5" fill="#1e40af">x</text>
              <text x="146" y="338" fontSize="9" fill="#64748b">→ LN → Attn → ⊕ → 下一层</text>
              <text x="40" y="362" fontSize="9" fontWeight="700" fill="#1d4ed8">Pre-LN（现在的默认）</text>
              <text x="40" y="378" fontSize="8.5" fill="#64748b">主干不被归一化，梯度直通，深到 100 层也稳</text>
            </g>

            <g>
              <rect x="40" y="392" width="96" height="24" rx="5" fill="#fff7ed" stroke="#fed7aa" />
              <text x="88" y="408" textAnchor="middle" fontSize="9.5" fill="#9a3412">x</text>
              <text x="146" y="408" fontSize="9" fill="#9a3412">→ Attn → ⊕ → LN → 下一层</text>
              <text x="40" y="432" fontSize="9" fontWeight="700" fill="#b45309">Post-LN（原论文）</text>
              <text x="40" y="448" fontSize="8.5" fill="#64748b">前期容易发散，必须靠 warmup 才能训起来</text>
            </g>

            {/* 右：模长曲线 */}
            <rect x="500" y="86" width="342" height="300" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="516" y="110" fontSize="10" fontWeight="700" fill="#0f172a">
              12 层之后，主干的模长
            </text>
            <text x="516" y="128" fontSize="9" fill="#64748b">
              初值 1，每层加一个模长 0.3 的增量
            </text>

            {[1, 2, 3, 4, 5].map((v) => (
              <g key={v}>
                <line x1="522" y1={py(v)} x2="822" y2={py(v)} stroke="#eef2f7" />
                <text x="516" y={py(v) + 3.5} textAnchor="end" fontSize="8.5" fill="#94a3b8">{v}</text>
              </g>
            ))}
            <line x1="522" y1="300" x2="822" y2="300" stroke="#cbd5e1" />
            <text x="522" y="318" fontSize="8.5" fill="#94a3b8">层 0</text>
            <text x="822" y="318" textAnchor="end" fontSize="8.5" fill="#94a3b8">层 {L}</text>

            <path d={curve} fill="none" stroke={aligned ? '#b45309' : '#0f766e'} strokeWidth="2.2" />
            <circle cx={px(L)} cy={py(final)} r="4" fill="#fff" stroke={aligned ? '#b45309' : '#0f766e'} strokeWidth="2" />
            <text
              x={px(L) - 8}
              y={py(final) - 9}
              textAnchor="end"
              fontSize="10"
              fontWeight="700"
              fill={aligned ? '#b45309' : '#0f766e'}
            >
              {final.toFixed(2)}
            </text>

            <text x="516" y="342" fontSize="9" fill="#475569">
              {aligned ? '增量方向高度一致 → 模长按 L 线性涨' : '增量近似正交 → 模长按 √L 涨'}
            </text>
            <text x="516" y="360" fontSize="8.5" fill="#94a3b8">
              {aligned ? '12 层翻 4.6 倍，96 层接近 30 倍' : '12 层只到 1.44 倍，96 层约 3.1 倍'}
            </text>
            <text x="516" y="378" fontSize="8.5" fill="#94a3b8">
              所以每层之间必须归一化，否则深层数值会漂出可控区间。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => setAligned((v) => !v)}>
          换成{aligned ? '正交' : '同向'}增量
        </button>
        <span className="demo-readout">
          12 层后模长 <b>{final.toFixed(2)}</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          {aligned ? '线性增长 → 数值容易爆' : '平方根增长 → 温和'}
          ，所以每层之间要归一化
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />残差主干</span>
        <span><i style={{ background: '#5eead4' }} />子层输出（加回去）</span>
        <span><i style={{ background: '#0f766e' }} />正交增量</span>
        <span><i style={{ background: '#b45309' }} />同向增量</span>
      </div>
    </div>
  );
};

export default ResidualFlow;
