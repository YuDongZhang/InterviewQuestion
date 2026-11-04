import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

// 一句话四个词，q / k / v 都已经由线性层投影出来。d = 4，所以缩放分母是 2
const Q = [1.0, 0.5, -0.5, 0.25];
const ITEMS = [
  { w: '小猫', k: [0.9, 0.4, -0.2, 0.1], v: [0.8, 0.1, 0.2, -0.1] },
  { w: '坐在', k: [0.1, 0.8, 0.3, -0.4], v: [0.2, 0.7, -0.1, 0.3] },
  { w: '垫子', k: [0.8, 0.3, -0.3, 0.2], v: [0.7, 0.2, 0.3, 0.0] },
  { w: '上', k: [0.2, 0.1, 0.5, 0.3], v: [0.1, 0.3, 0.6, 0.2] },
];

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const softmax = (arr) => {
  const m = Math.max(...arr);
  const e = arr.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};

const QkvLookup = ({ initialScaled = true }) => {
  const [wrapRef] = useInView();
  const [scaled, setScaled] = useState(initialScaled);

  const { raw, scores, w, out } = useMemo(() => {
    const r = ITEMS.map((it) => dot(Q, it.k));
    // 同一批数值，假装 d = 64：点积随维度线性变大，这就是必须除掉 √d 的原因
    const s = r.map((v) => (scaled ? v / 2 : v * 4));
    const ww = softmax(s);
    const o = [0, 1, 2, 3].map((d) => ww.reduce((acc, wi, i) => acc + wi * ITEMS[i].v[d], 0));
    return { raw: r, scores: s, w: ww, out: o };
  }, [scaled]);

  const lead = w.indexOf(Math.max(...w));
  const W0 = 344; // 条形起点
  const WMAX = 300;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">注意力就是一次带权重的查字典</div>
        <div className="demo-hint">
          当前词「猫」由上一层算出查询向量 q。它去和四个候选的索引 k 逐个做点积，得分高的说明「和我相关」；
          softmax 变成权重后，再拿权重去加权对应的释义 v。点按钮切换缩放：不除 √d 时分布会变得极其尖锐。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 540" className="demo-svg" role="img" aria-label="Q K V 查字典过程与权重计算">
          <defs>
            <clipPath id="qkv-clip"><rect x="10" y="8" width="860" height="524" rx="12" /></clipPath>
          </defs>

          <g clipPath="url(#qkv-clip)">
            {/* 字典类比 */}
            <g>
              <rect x="40" y="20" width="240" height="52" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
              <text x="54" y="40" fontSize="10.5" fontWeight="700" fill="#1e40af">Query：我要查什么</text>
              <text x="54" y="58" fontSize="9" fill="#64748b">当前词投影出来的向量，q = x·W_Q</text>

              <rect x="300" y="20" width="240" height="52" rx="8" fill="#f0fdfa" stroke="#99f6e4" />
              <text x="314" y="40" fontSize="10.5" fontWeight="700" fill="#0f766e">Key：每个词条的索引</text>
              <text x="314" y="58" fontSize="9" fill="#64748b">q 与 k 越对齐，这一条越相关</text>

              <rect x="560" y="20" width="280" height="52" rx="8" fill="#fffbeb" stroke="#fde68a" />
              <text x="574" y="40" fontSize="10.5" fontWeight="700" fill="#92400e">Value：每个词条的释义</text>
              <text x="574" y="58" fontSize="9" fill="#64748b">最后拿走的是它，不是 k 本身</text>
            </g>

            {/* 表头 */}
            <text x="40" y="106" fontSize="9" fill="#94a3b8">词条</text>
            <text x="196" y="106" textAnchor="end" fontSize="9" fill="#94a3b8">q·k</text>
            <text x="286" y="106" textAnchor="end" fontSize="9" fill="#94a3b8">
              {scaled ? '÷ √d = 2' : '×4（d=64 时）'}
            </text>
            <text x="376" y="106" textAnchor="end" fontSize="9" fill="#94a3b8">softmax</text>
            <text x="432" y="106" fontSize="9" fill="#94a3b8">权重</text>
            <text x="672" y="106" fontSize="9" fill="#94a3b8">value 向量</text>

            {ITEMS.map((it, i) => {
              const y = 122 + i * 52;
              const hi = i === lead;
              return (
                <g key={it.w}>
                  <rect
                    x="34"
                    y={y}
                    width="606"
                    height="46"
                    rx="7"
                    fill={hi ? '#f8fafc' : '#fff'}
                    stroke={hi ? '#cbd5e1' : '#f1f5f9'}
                  />
                  <text x="46" y={y + 22} fontSize="11.5" fontWeight={hi ? 700 : 500} fill={hi ? '#0f172a' : '#475569'}>
                    {it.w}
                  </text>
                  <text x="46" y={y + 37} fontSize="8.5" fill="#94a3b8">
                    k = [{it.k.join(', ')}]
                  </text>

                  <text x="196" y={y + 27} textAnchor="end" fontSize="11" fill="#64748b">
                    {raw[i].toFixed(3)}
                  </text>
                  <text x="286" y={y + 27} textAnchor="end" fontSize="11" fontWeight="600" fill="#334155">
                    {scores[i].toFixed(3)}
                  </text>
                  <text x="376" y={y + 27} textAnchor="end" fontSize="11.5" fontWeight="700" fill={hi ? '#1d4ed8' : '#64748b'}>
                    {w[i].toFixed(3)}
                  </text>

                  {/* 权重条 */}
                  <rect x={W0} y={y + 14} width={WMAX} height="16" rx="4" fill="#f1f5f9" />
                  <rect x={W0} y={y + 14} width={Math.max(2, w[i] * WMAX)} height="16" rx="4" fill={hi ? '#1d4ed8' : '#93b4f5'} />
                  <text x={W0 + Math.max(2, w[i] * WMAX) + 8} y={y + 26} fontSize="9" fill="#64748b">
                    {(w[i] * 100).toFixed(1)}%
                  </text>

                  {/* value */}
                  <text x="672" y={y + 27} fontSize="9.5" fill="#92400e">
                    v = [{it.v.map((v) => v.toFixed(1)).join(', ')}]
                  </text>
                </g>
              );
            })}

            {/* 公式 */}
            <text x="40" y="352" fontSize="10" fill="#475569">
              softmax(q·kᵀ / √d) · V　→　输出是四个 value 的加权平均，权重加起来等于 1
            </text>

            {/* 输出向量：四维逐行画，共用一个零点 */}
            <text x="40" y="384" fontSize="10.5" fontWeight="700" fill="#0f172a">
              这一层对「猫」的输出
            </text>
            {out.map((v, d) => {
              const y = 394 + d * 21;
              const zero = 170;
              const len = Math.abs(v) * 420;
              return (
                <g key={d}>
                  <text x="40" y={y + 10} fontSize="9" fill="#94a3b8">第 {d + 1} 维</text>
                  <line x1={zero} y1={y} x2={zero} y2={y + 14} stroke="#cbd5e1" />
                  <rect
                    x={v >= 0 ? zero : zero - Math.max(1.5, len)}
                    y={y + 2}
                    width={Math.max(1.5, len)}
                    height="11"
                    rx="3"
                    fill={v >= 0 ? '#0f766e' : '#b45309'}
                  />
                  <text
                    x={zero + (v >= 0 ? len + 8 : -len - 8)}
                    y={y + 11}
                    textAnchor={v >= 0 ? 'start' : 'end'}
                    fontSize="9.5"
                    fontWeight="700"
                    fill={v >= 0 ? '#0f766e' : '#b45309'}
                  >
                    {v.toFixed(3)}
                  </text>
                </g>
              );
            })}

            <text x="40" y="492" fontSize="9" fill="#64748b">
              把公式拆开：每个输出维度 = Σ 权重 × 该词 value 的同一维。所以「输出」不是一个词的向量，而是所有词的混合。
            </text>

            <line x1="40" y1="506" x2="840" y2="506" stroke="#e2e8f0" />
            <text x="40" y="524" fontSize="9" fill="#94a3b8">
              为什么除 √d：点积的方差随维度线性增长，d=64 时分数普遍放大 8 倍，softmax 会被推到接近 one-hot，梯度几乎消失。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => setScaled((v) => !v)}>
          {scaled ? '去掉 ÷√d 看看' : '恢复 ÷√d'}
        </button>
        <span className="demo-readout">
          最大权重 <b>{(Math.max(...w) * 100).toFixed(1)}%</b>（{ITEMS[lead].w}）· 最小 <b>{(Math.min(...w) * 100).toFixed(1)}%</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          {scaled ? '分布还算温和，四个词都参与' : '几乎全压在第一名，其余被挤没了'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />得分最高的词条</span>
        <span><i style={{ background: '#93b4f5' }} />其他词条</span>
        <span><i style={{ background: '#0f766e' }} />输出向量的正分量</span>
        <span><i style={{ background: '#b45309' }} />负分量</span>
      </div>
    </div>
  );
};

export default QkvLookup;
