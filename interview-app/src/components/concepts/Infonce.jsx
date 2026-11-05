import React, { useState } from 'react';
import { useInView } from './svgkit';

const BATCHES = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768];

const Infonce = ({ initialIdx = 2 }) => {
  const [wrapRef] = useInView();
  const [bi, setBi] = useState(initialIdx);

  const N = BATCHES[bi];
  const l2 = Math.log2(N);
  const lb = Math.log(N);
  const guess = 1 / N;

  const X0 = 92;
  const XW = 404;
  const Y1 = 240;
  const YT = 74;
  const px = (v) => X0 + ((Math.log2(v) - 8) / 7) * XW;
  const py = (v) => Y1 - ((v - 5) / 5.5) * (Y1 - YT);

  const path = BATCHES.map((b, i) => `${i === 0 ? 'M' : 'L'}${px(b).toFixed(1)},${py(Math.log(b)).toFixed(1)}`).join(' ');

  // 相似度矩阵示意（8×8 代表 batch）
  const MX = 566;
  const MY = 74;
  const MC = 20;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">batch size 就是负样本数</div>
        <div className="demo-hint">
          左边这条曲线是 InfoNCE 的 loss 下界 ln(N)。拖 batch size 看它怎么爬：从 256 到 32768，负样本多 128 倍，
          下界只从 5.55 抬到 10.40 nats —— 每翻一倍只多 0.69 nats，收益递减得非常快。
          那为什么 CLIP 还要死磕 32768？看右边那个矩阵：负样本数只是「量」，真正教会模型细粒度判别的是「撞到难负样本」的概率，
          而这个概率随 batch 涨得比下界快得多。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 380" className="demo-svg" role="img" aria-label="batch size 与负样本数、loss 下界的关系">
          <defs>
            <clipPath id="if-clip"><rect x="4" y="2" width="872" height="376" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#if-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">loss 下界随 batch 怎么涨</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">横轴是 log₂(batch)，纵轴是 nats；这条直线的斜率就是 ln2 = 0.69 nats 每翻一倍</text>

            {[5, 6, 7, 8, 9, 10, 11].map((v) => (
              <g key={v}>
                <line x1={X0 - 8} y1={py(v)} x2={X0 + XW + 8} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 14} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v}</text>
              </g>
            ))}
            <line x1={X0} y1={Y1} x2={X0 + XW} y2={Y1} stroke="#cbd5e1" />
            <line x1={X0} y1={YT - 6} x2={X0} y2={Y1} stroke="#cbd5e1" />

            {BATCHES.map((b) => (
              <g key={b}>
                <line x1={px(b)} y1={Y1} x2={px(b)} y2={Y1 + 4} stroke="#cbd5e1" />
                <text x={px(b)} y={Y1 + 15} textAnchor="middle" fontSize="6" fill="#94a3b8">
                  {b >= 1024 ? `${b / 1024}k` : b}
                </text>
              </g>
            ))}
            <text x={X0 + XW / 2} y={Y1 + 30} textAnchor="middle" fontSize="6.3" fill="#94a3b8">batch size</text>
            <text x={X0 - 44} y={YT - 12} fontSize="6.3" fill="#94a3b8">nats</text>

            <path d={path} fill="none" stroke="#2563eb" strokeWidth="1.8" />

            {BATCHES.map((b) => {
              const on = b === N;
              return (
                <circle key={b} cx={px(b)} cy={py(Math.log(b))} r={on ? 3.6 : 1.8} fill={on ? '#2563eb' : '#93c5fd'} />
              );
            })}

            <line x1={px(N)} y1={py(lb)} x2={px(N)} y2={Y1} stroke="#2563eb" strokeDasharray="3 2" strokeOpacity="0.5" />
            <rect x={px(N) - 34} y={py(lb) - 24} width="68" height="14" rx="7" fill="#2563eb" />
            <text x={px(N)} y={py(lb) - 14} textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#ffffff">{lb.toFixed(2)}</text>

            <text x={X0 + 12} y={YT + 4} fontSize="6.5" fill="#475569">batch 256：5.55 nats</text>

            {/* 相似度矩阵 */}
            <text x={MX - 6} y="58" fontSize="7.5" fontWeight="700" fill="#0f172a">batch 内的相似度矩阵</text>
            <text x={MX - 6} y="68" fontSize="6.3" fill="#94a3b8">对角是正样本，其余全是负样本</text>

            {Array.from({ length: 8 }).map((_, r) =>
              Array.from({ length: 8 }).map((__, c) => {
                const diag = r === c;
                const hard = !diag && (r + c) % 7 === 0;
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={MX + c * MC}
                    y={MY + r * MC}
                    width={MC - 1.5}
                    height={MC - 1.5}
                    rx="1.5"
                    fill={diag ? '#2563eb' : hard ? '#fca5a5' : '#e2e8f0'}
                    fillOpacity={diag ? 0.9 : hard ? 0.75 : 1}
                  />
                );
              }),
            )}

            {[
              { c: '#2563eb', t: '对角：正样本' },
              { c: '#e2e8f0', t: '灰：容易分的负样本' },
              { c: '#fca5a5', t: '红：难负样本，才教得会细粒度' },
            ].map((g, i) => (
              <g key={g.t}>
                <rect x={MX + 8 * MC + 14} y={MY + 4 + i * 15} width="8" height="8" rx="2" fill={g.c} />
                <text x={MX + 8 * MC + 28} y={MY + 11 + i * 15} fontSize="6.4" fill={g.c === '#e2e8f0' ? '#64748b' : g.c === '#2563eb' ? '#2563eb' : '#dc2626'}>{g.t}</text>
              </g>
            ))}

            <text x={MX - 6} y={MY + 8 * MC + 20} fontSize="6.8" fill="#0f172a" fontWeight="700">
              当前 batch {N.toLocaleString()}
            </text>
            <text x={MX - 6} y={MY + 8 * MC + 33} fontSize="6.5" fill="#475569">
              负样本 {Math.round(N - 1).toLocaleString()} 个 · 随机猜对 {(guess * 100).toFixed(guess < 0.001 ? 4 : 3)}%
            </text>

            {/* 底部结论 */}
            <rect x="40" y="294" width="380" height="66" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="312" fontSize="7.2" fontWeight="700" fill="#2563eb">下界只负责「难度的地板」</text>
            <text x="56" y="326" fontSize="6.5" fill="#475569">从 256 到 32768，负样本多 128 倍，地板只抬 4.85 nats。</text>
            <text x="56" y="338" fontSize="6.5" fill="#475569">每翻一倍多 0.69 nats，这条曲线是 log 的，涨得极慢。</text>
            <text x="56" y="350" fontSize="6.3" fill="#94a3b8">所以「加 batch」本身不是万灵药。</text>

            <rect x="436" y="294" width="404" height="66" rx="9" fill="#ffffff" stroke="#b45309" strokeOpacity="0.4" />
            <text x="452" y="312" fontSize="7.2" fontWeight="700" fill="#b45309">但难负样本的概率涨得快</text>
            <text x="452" y="326" fontSize="6.5" fill="#475569">粗粒度检索（找猫）：batch 1k 训 92%，32k 训 94%，差 2 点。</text>
            <text x="452" y="338" fontSize="6.5" fill="#475569">细粒度检索（同款不同色）：48% 对 71%，差 23 点。</text>
            <text x="452" y="350" fontSize="6.3" fill="#94a3b8">小 batch 学到的判别边界太粗，业务真正要的恰恰是细的。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>batch</span>
        {BATCHES.map((b, i) => (
          <button key={b} type="button" className={'demo-btn' + (bi === i ? ' primary' : '')} onClick={() => setBi(i)}>
            {b >= 1024 ? `${b / 1024}k` : b}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          负样本 {Math.round(N - 1).toLocaleString()} · 猜对 {(guess * 100).toFixed(guess < 0.001 ? 4 : 3)}% · 下界 {lb.toFixed(2)} nats
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />loss 下界 ln(N)</span>
        <span><i style={{ background: '#fca5a5' }} />难负样本</span>
        <span>下界抬得慢，难样本概率涨得快 —— 大 batch 买的是后者</span>
      </div>
    </div>
  );
};

export default Infonce;
