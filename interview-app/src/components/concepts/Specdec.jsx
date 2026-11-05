import React, { useState } from 'react';
import { useInView } from './svgkit';

const DRAFT_COST = 1 / 15; // 草稿模型每步成本约为主模型的 1/15

const expected = (a, k) => (1 - Math.pow(a, k + 1)) / (1 - a);
const speedup = (a, k, c = DRAFT_COST) => expected(a, k) / (1 + k * c);

const Specdec = ({ initialA = 0.7, initialK = 4 }) => {
  const [wrapRef] = useInView();
  const [a, setA] = useState(initialA);
  const [k, setK] = useState(initialK);

  const e = expected(a, k);
  const sp = speedup(a, k);
  const cost = 1 + k * DRAFT_COST;
  const pAll = Math.pow(a, k + 1);

  const X0 = 84;
  const X1 = 448;
  const Y0 = 258;
  const Y1 = 76;
  const px = (v) => X0 + ((v - 0.4) / 0.6) * (X1 - X0);
  const py = (v) => Y0 - (Math.min(v, 5) / 5) * (Y0 - Y1);

  const curve = (kk) =>
    Array.from({ length: 41 }, (_, i) => {
      const v = 0.4 + (i / 40) * 0.6;
      return `${i === 0 ? 'M' : 'L'}${px(v).toFixed(1)},${py(speedup(v, kk)).toFixed(1)}`;
    }).join(' ');

  const COLORS = { 2: '#2563eb', 4: '#b45309', 8: '#15803d' };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">小模型猜 k 个，大模型一次验完</div>
        <div className="demo-hint">
          草稿模型连猜 k 个 token，大模型一次前向就能全部验证 —— 验证 k+1 个 token 和生成 1 个的耗时几乎一样，因为 decode 是带宽受限。
          接受率 α 决定一切：α=0.7、k=4 时平均接受 2.77 个，扣掉草稿成本净赚 {speedup(0.7, 4).toFixed(2)} 倍；
          α 掉到 0.5 就只剩 1.5 倍，白忙。k 也不是越大越好，看每条曲线都有个拐点。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="投机解码的接受率与加速比">
          <defs>
            <clipPath id="sd-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#sd-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">加速比 vs 接受率</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">加速比 = 期望接受 token ÷（1 + k × 草稿成本），草稿成本按主模型的 1/15</text>

            {[1, 2, 3, 4, 5].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v}×</text>
              </g>
            ))}
            {[0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map((v) => (
              <text key={v} x={px(v)} y={Y0 + 12} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{v.toFixed(1)}</text>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            <line x1={X0} y1={py(1)} x2={X1} y2={py(1)} stroke="#cbd5e1" strokeDasharray="3 3" />
            <text x={X1} y={py(1) - 5} textAnchor="end" fontSize="6.3" fill="#94a3b8">不赚不亏</text>

            {[2, 4, 8].map((kk) => (
              <g key={kk}>
                <path d={curve(kk)} fill="none" stroke={COLORS[kk]} strokeWidth={kk === k ? 2.2 : 1.2} strokeOpacity={kk === k ? 1 : 0.45} />
                <text x={px(0.985)} y={py(speedup(0.985, kk)) + (kk === 8 ? 10 : kk === 4 ? 0 : -4)} textAnchor="end" fontSize="6.3" fill={COLORS[kk]}>
                  k={kk}
                </text>
              </g>
            ))}

            <circle cx={px(a)} cy={py(sp)} r="5" fill="#ffffff" stroke={COLORS[k]} strokeWidth="2" />
            <text x={px(a)} y={py(sp) - 10} textAnchor="middle" fontSize="7.5" fontWeight="700" fill={COLORS[k]}>
              {sp.toFixed(2)}×
            </text>
            <text x={px(a)} y={Y0 + 26} textAnchor="middle" fontSize="6.5" fill="#475569">α={a.toFixed(2)}</text>

            {/* 右：一次迭代的账 */}
            <text x="488" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">一轮迭代里发生了什么</text>
            <text x="488" y="48" fontSize="6.8" fill="#94a3b8">草稿 {k} 个 → 大模型 1 次验证 → 取最长接受前缀 +1</text>

            {Array.from({ length: k }, (_, i) => {
              const ok = Math.pow(a, i + 1) > 0.28;
              return (
                <g key={i}>
                  <rect x={488 + i * 40} y="64" width="34" height="24" rx="4" fill={ok ? '#dcfce7' : '#fef2f2'} stroke={ok ? '#86efac' : '#fecaca'} />
                  <text x={488 + i * 40 + 17} y="80" textAnchor="middle" fontSize="6.5" fontWeight="700" fill={ok ? '#15803d' : '#b91c1c'}>
                    {ok ? '✓' : '✗'}
                  </text>
                </g>
              );
            })}
            <rect x={488 + k * 40} y="64" width="34" height="24" rx="4" fill="#dbeafe" stroke="#93c5fd" />
            <text x={488 + k * 40 + 17} y="80" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#2563eb">+1</text>
            <text x="488" y="104" fontSize="6.5" fill="#94a3b8">
              ✓ 接受　✗ 拒绝后停止，{k + 1} 个里取最长的一段（+1 是验证时白送的那个）
            </text>

            <rect x="488" y="116" width="352" height="80" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="504" y="136" fontSize="7" fill="#475569">期望接受 token</text>
            <text x="820" y="136" textAnchor="end" fontSize="7.5" fontWeight="700" fill={COLORS[k]}>{e.toFixed(2)} 个</text>
            <text x="504" y="156" fontSize="7" fill="#475569">一轮的耗时（相对普通一步）</text>
            <text x="820" y="156" textAnchor="end" fontSize="7.5" fontWeight="700" fill="#0f172a">{cost.toFixed(2)} ×</text>
            <text x="504" y="176" fontSize="7" fill="#475569">净加速</text>
            <text x="820" y="176" textAnchor="end" fontSize="9" fontWeight="700" fill={sp > 1 ? '#15803d' : '#b91c1c'}>
              {sp.toFixed(2)}×
            </text>

            <rect x="488" y="208" width="352" height="78" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="504" y="226" fontSize="7" fontWeight="700" fill="#0f172a">三个反直觉的点</text>
            <text x="504" y="244" fontSize="6.5" fill="#475569">· 全接受的概率只有 α^(k+1) = {(pAll * 100).toFixed(1)}%</text>
            <text x="504" y="260" fontSize="6.5" fill="#475569">· k 太大时草稿成本压过收益，看曲线的拐点</text>
            <text x="504" y="276" fontSize="6.5" fill="#475569">· τ 采样温度要和主模型一致，否则 α 虚高、输出跑偏</text>

            <rect x="488" y="300" width="352" height="90" rx="8" fill="#fffbeb" stroke="#fde68a" />
            <text x="504" y="320" fontSize="7" fontWeight="700" fill="#b45309">什么时候别用</text>
            <text x="504" y="338" fontSize="6.5" fill="#475569">· 输出很发散（写代码、头脑风暴）→ α 低，白算</text>
            <text x="504" y="354" fontSize="6.5" fill="#475569">· 高并发已把 GPU 跑满 → 省的是延迟，不是吞吐</text>
            <text x="504" y="370" fontSize="6.5" fill="#475569">· 找不到同家族的草稿模型 → 维护两套权重的坑更深</text>

            {/* 左下：三种 k 的对照表 */}
            <rect x="40" y="290" width="392" height="100" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="308" fontSize="7" fontWeight="700" fill="#0f172a">同一个 α={a.toFixed(2)}，不同 k</text>
            {[2, 4, 8].map((kk, i) => {
              const s = speedup(a, kk);
              return (
                <g key={kk}>
                  <text x="56" y={326 + i * 20} fontSize="6.8" fill={kk === k ? COLORS[kk] : '#64748b'} fontWeight={kk === k ? 700 : 400}>
                    k={kk}
                  </text>
                  <text x="110" y={326 + i * 20} fontSize="6.5" fill="#64748b">
                    期望 {expected(a, kk).toFixed(2)} 个 · 成本 {(1 + kk * DRAFT_COST).toFixed(2)}×
                  </text>
                  <text x="300" y={326 + i * 20} fontSize="6.8" fontWeight="700" fill={s > 1 ? '#15803d' : '#b91c1c'}>
                    {s.toFixed(2)}×
                  </text>
                </g>
              );
            })}
            <text x="56" y="384" fontSize="6.3" fill="#94a3b8">α 低于 0.5 时，任何 k 都赚不到 30%；先把草稿模型换掉，再谈调参。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>接受率 α</span>
        {[0.5, 0.6, 0.7, 0.8, 0.9].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (Math.abs(a - v) < 1e-9 ? ' primary' : '')} onClick={() => setA(v)}>
            {v.toFixed(2)}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>草稿长度 k</span>
        {[2, 4, 8].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (k === v ? ' primary' : '')} onClick={() => setK(v)}>
            {v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {e.toFixed(2)} token / 轮 · {sp.toFixed(2)}×
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />k=2</span>
        <span><i style={{ background: '#b45309' }} />k=4</span>
        <span><i style={{ background: '#15803d' }} />k=8</span>
      </div>
    </div>
  );
};

export default Specdec;
