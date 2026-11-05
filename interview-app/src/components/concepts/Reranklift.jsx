import React, { useState } from 'react';
import { useInView } from './svgkit';

// 200 题上向量召回与重排召回的对比
const KS = [1, 2, 3, 5, 8, 12, 20];
const VEC = [15.5, 30.5, 41.5, 66, 71, 77.5, 94];
const RE = [44, 60, 71, 81.5, 88, 91.5, 94];

const Reranklift = ({ initialIdx = 3 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);

  const Y0 = 288;
  const H = 194;
  const kx = (n) => 112 + n * 70;
  const py = (v) => Y0 - (v / 100) * H;
  const k = KS[i];
  const lift = RE[i] - VEC[i];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">重排不改召回上限，只把好料挪到前 5 块</div>
        <div className="demo-hint">
          向量召回 94% 的天花板在 top-20 就摸到了，但模型只吃前 5 块。重排花 120ms、1 万 token，把 5 到 20 名里的正确答案提上来：top-5 从 66% 涨到 81.5%。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="向量召回与重排召回的对比曲线">
          <defs>
            <clipPath id="rl-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rl-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">200 道题上，正确答案排在第几：召回率 vs 取前 k 块</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">横轴是「交给模型的块数」，两条线在 20 处汇合 —— 重排不创造信息，只重排顺序</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1="100" y1={py(v)} x2="600" y2={py(v)} stroke="#f1f5f9" />
                <text x="94" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            <line x1="100" y1={Y0} x2="600" y2={Y0} stroke="#cbd5e1" />

            {/* 提升面积 */}
            <polygon
              points={
                KS.map((_, n) => `${kx(n)},${py(VEC[n])}`).join(' ') + ' ' +
                [...KS].map((_, n) => `${kx(KS.length - 1 - n)},${py(RE[KS.length - 1 - n])}`).join(' ')
              }
              fill="#dbeafe"
              opacity="0.55"
            />

            {KS.map((n, j) => (
              <text key={n} x={kx(j)} y={Y0 + 15} textAnchor="middle" fontSize="6.3" fill={j === i ? '#0f172a' : '#94a3b8'} fontWeight={j === i ? 700 : 400}>top-{n}</text>
            ))}
            <text x="350" y={Y0 + 36} textAnchor="middle" fontSize="6" fill="#94a3b8">交给模型的候选块数</text>

            <polyline points={VEC.map((v, n) => `${kx(n)},${py(v)}`).join(' ')} fill="none" stroke="#94a3b8" strokeWidth="1.8" />
            <polyline points={RE.map((v, n) => `${kx(n)},${py(v)}`).join(' ')} fill="none" stroke="#0ea5e9" strokeWidth="2" />

            {KS.map((n, j) => (
              <g key={`p${n}`}>
                <circle cx={kx(j)} cy={py(VEC[j])} r="2.8" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
                <circle cx={kx(j)} cy={py(RE[j])} r="3.2" fill="#ffffff" stroke="#0ea5e9" strokeWidth="1.8" />
              </g>
            ))}

            {/* 选中列 */}
            <line x1={kx(i)} y1="70" x2={kx(i)} y2={Y0} stroke="#0ea5e9" strokeDasharray="3 3" opacity="0.5" />
            <text x={kx(i)} y={py(RE[i]) - 9} textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#0284c7">{RE[i]}%</text>
            <text x={kx(i)} y={py(VEC[i]) + 13} textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#64748b">{VEC[i]}%</text>

            {/* 右侧读数 */}
            <rect x="620" y="76" width="220" height="112" rx="8" fill="#f0f9ff" stroke="#bae6fd" />
            <text x="632" y="92" fontSize="6" fill="#0284c7">取前 {k} 块时</text>
            <text x="632" y="114" fontSize="15" fontWeight="700" fill="#0284c7">{RE[i]}%</text>
            <text x="700" y="114" fontSize="6.2" fill="#64748b">重排后命中</text>
            <text x="632" y="132" fontSize="6.1" fill="#475569">不重排只有 {VEC[i]}%，差 {lift.toFixed(1)} 点</text>
            <text x="632" y="148" fontSize="6.1" fill="#475569">上下文 {k * 512} token（{k} 块 × 512）</text>
            <text x="632" y="164" fontSize="6.1" fill="#475569">重排开销 120ms + {(20 * 512).toLocaleString()} token</text>
            <text x="632" y="180" fontSize="5.9" fill={lift >= 12 ? '#059669' : '#94a3b8'}>
              {lift >= 12 ? `每多 1 点花 ${(20 * 512 / 1e3 / lift).toFixed(2)}k token 的交叉编码` : '再往前挪收益已经很小'}
            </text>

            <rect x="620" y="200" width="220" height="100" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="632" y="216" fontSize="6" fontWeight="700" fill="#0f172a">两种召回的差别在哪</text>
            <text x="632" y="232" fontSize="5.8" fill="#475569">向量：query 和 chunk 各自编码，</text>
            <text x="632" y="244" fontSize="5.8" fill="#475569">　　　再算余弦 —— 快，但两段文字</text>
            <text x="632" y="256" fontSize="5.8" fill="#475569">　　　从没见过面</text>
            <text x="632" y="274" fontSize="5.8" fill="#475569">重排：把 query 和 chunk 拼一起过一遍</text>
            <text x="632" y="286" fontSize="5.8" fill="#475569">　　　模型 —— 慢 20 倍，但它看得见两边</text>

            <rect x="40" y="338" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="338" width="4" height="42" rx="2" fill="#0ea5e9" />
            <text x="56" y="354" fontSize="6.8" fontWeight="700" fill="#0f172a">所以「加个重排」的收益上限 = 召回@20 − 召回@5 = 28 个点</text>
            <text x="56" y="369" fontSize="6.1" fill="#475569">先量这两个数：如果 recall@20 只有 70%，重排做再好也救不回来，该回去改切片和嵌入模型。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>取前 k 块</span>
        <input
          type="range"
          min="0"
          max="6"
          step="1"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="候选块数"
        />
        <span className="demo-readout">top-{k}</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          重排后 {RE[i]}% · 上下文 {k * 512} token
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#94a3b8' }} />向量召回</span>
        <span><i style={{ background: '#0ea5e9' }} />加重排</span>
        <span>20 块处两线汇合</span>
      </div>
    </div>
  );
};

export default Reranklift;
