import React, { useState } from 'react';
import { useInView } from './svgkit';

// τ → [命中率, 错配率]（百分数），来自离线回放的七档实测
const ANCHORS = [
  [0.86, 61.2, 21.4],
  [0.88, 51.4, 12.3],
  [0.90, 43.7, 7.1],
  [0.92, 38.1, 4.7],
  [0.94, 30.2, 1.9],
  [0.96, 20.8, 0.6],
  [0.98, 11.3, 0.1],
];
// 一次答错的代价按 3 倍单次成本算（重问 + 人工兜底）
const WRONG_MULT = 3;
const T0 = 0.85;
const T1 = 0.99;
const X0 = 84;
const X1 = 620;

const at = (t) => {
  for (let i = 0; i < ANCHORS.length - 1; i++) {
    const a = ANCHORS[i];
    const b = ANCHORS[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const k = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
  }
  const last = ANCHORS[ANCHORS.length - 1];
  return [last[1], last[2]];
};

const Cachecurve = ({ initialTau = 0.92 }) => {
  const [wrapRef] = useInView();
  const [tau, setTau] = useState(initialTau);

  const px = (t) => X0 + ((t - T0) / (T1 - T0)) * (X1 - X0);
  const py = (v) => 196 - (v / 65) * 128; // 0% → 196，65% → 68
  const net = (h, m) => h - WRONG_MULT * m;
  const barY = (v) => 286 - (v / 26) * 54; // 0 → 286，26 → 232

  const [hit, mis] = at(tau);
  const curNet = net(hit, mis);
  const best = ANCHORS.reduce((a, b) => (net(a[1], a[2]) > net(b[1], b[2]) ? a : b));
  const bestNet = net(best[1], best[2]);

  const hitPath = ANCHORS.map((a, i) => `${i ? 'L' : 'M'}${px(a[0]).toFixed(1)},${py(a[1]).toFixed(1)}`).join(' ');
  const misPath = ANCHORS.map((a, i) => `${i ? 'L' : 'M'}${px(a[0]).toFixed(1)},${py(a[2]).toFixed(1)}`).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">阈值调低一点，命中率涨得很欢，答错也涨</div>
        <div className="demo-hint">
          上面两条线是语义缓存的命中率与错配率，下面一排柱是「净收益」= 命中省下的 − 答错赔的（按 3 倍成本计）。它在 τ=0.94 见顶，再往上命中率塌得比错配率快。日常拍脑袋定的 0.92，其实比最优点少赚 0.5 个百分点。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 380" className="demo-svg" role="img" aria-label="语义缓存阈值与命中率错配率">
          <defs>
            <clipPath id="cc-clip"><rect x="2" y="2" width="876" height="376" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cc-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">语义缓存：命中率与错配率是同一根杆上的两头</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">横轴是相似度阈值 τ；错配 = 返回了「相似但不该复用」的旧答案</text>

            {[0, 20, 40, 60].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.2" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            {[0.86, 0.88, 0.90, 0.92, 0.94, 0.96, 0.98].map((t) => (
              <text key={t} x={px(t)} y={py(0) + 13} textAnchor="middle" fontSize="6.1" fill="#94a3b8">{t.toFixed(2)}</text>
            ))}

            <path d={hitPath} fill="none" stroke="#2563eb" strokeWidth="1.8" />
            <path d={misPath} fill="none" stroke="#dc2626" strokeWidth="1.8" />
            <text x={px(0.862)} y={py(61.2) - 7} fontSize="6.2" fontWeight="700" fill="#2563eb">命中率</text>
            <text x={px(0.935)} y={py(1.9) - 7} fontSize="6.2" fontWeight="700" fill="#dc2626">错配率</text>

            {/* 当前 τ */}
            <line x1={px(tau)} y1={py(65)} x2={px(tau)} y2="300" stroke="#0f172a" strokeWidth="1" strokeDasharray="4 3" />
            <circle cx={px(tau)} cy={py(hit)} r="3.6" fill="#ffffff" stroke="#2563eb" strokeWidth="2" />
            <circle cx={px(tau)} cy={py(mis)} r="3.6" fill="#ffffff" stroke="#dc2626" strokeWidth="2" />

            {/* 净收益柱 */}
            <text x="40" y="222" fontSize="6.4" fontWeight="700" fill="#0f172a">净收益</text>
            <text x="40" y="233" fontSize="5.7" fill="#94a3b8">命中 − 3×错配</text>
            <line x1={X0} y1="286" x2={X1} y2="286" stroke="#cbd5e1" />
            {ANCHORS.map((a) => {
              const v = net(a[1], a[2]);
              const y = barY(Math.max(0, v));
              const h = Math.abs(286 - barY(v));
              const on = Math.abs(a[0] - tau) < 0.005;
              return (
                <g key={a[0]}>
                  <rect
                    x={px(a[0]) - 11}
                    y={v >= 0 ? y : 286}
                    width="22"
                    height={Math.max(1.5, h)}
                    rx="3"
                    fill={v >= 0 ? (on ? '#059669' : '#6ee7b7') : '#fca5a5'}
                    stroke={on ? '#065f46' : 'none'}
                    strokeWidth={on ? 1.4 : 0}
                  />
                  <text x={px(a[0])} y={v >= 0 ? y - 5 : 286 + h + 8} textAnchor="middle" fontSize="5.5" fill={v >= 0 ? '#065f46' : '#b91c1c'} stroke="#ffffff" strokeWidth="2.4" paintOrder="stroke">
                    {v.toFixed(1)}
                  </text>
                </g>
              );
            })}
            <text x={px(best[0])} y="309" textAnchor="middle" fontSize="6" fontWeight="700" fill="#065f46">最优 {best[0].toFixed(2)}</text>
            <text x={X1} y="309" textAnchor="end" fontSize="5.8" fill="#94a3b8">阈值越高越保守 →</text>

            {/* 右栏 */}
            <rect x="650" y="60" width="192" height="98" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="662" y="76" fontSize="6" fill="#94a3b8">当前阈值 τ = {tau.toFixed(2)}</text>
            <text x="662" y="96" fontSize="6.4" fill="#2563eb">命中 {hit.toFixed(1)}%</text>
            <text x="662" y="110" fontSize="6.4" fill="#dc2626">错配 {mis.toFixed(1)}%</text>
            <text x="662" y="126" fontSize="6.4" fontWeight="700" fill={curNet >= bestNet - 0.05 ? '#059669' : '#0f172a'}>
              净收益 {curNet.toFixed(1)} 个点
            </text>
            <text x="662" y="146" fontSize="5.8" fill="#64748b">最优点 τ={best[0].toFixed(2)}，净 {bestNet.toFixed(1)}</text>

            <rect x="650" y="168" width="192" height="86" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="662" y="184" fontSize="6" fontWeight="700" fill="#0f172a">三层缓存各管一段</text>
            <text x="662" y="199" fontSize="5.6" fill="#475569">精确哈希 21.8%（零风险）</text>
            <text x="662" y="212" fontSize="5.6" fill="#475569">语义复用 {hit.toFixed(0)}%（有错配）</text>
            <text x="662" y="225" fontSize="5.6" fill="#475569">前缀 KV 省 60% 输入 token</text>
            <text x="662" y="240" fontSize="5.5" fill="#94a3b8">三层叠加，不是三选一</text>

            <rect x="650" y="264" width="192" height="60" rx="8" fill="#fef2f2" stroke="#fecaca" />
            <text x="662" y="280" fontSize="6" fontWeight="700" fill="#b91c1c">一次错配的账</text>
            <text x="662" y="295" fontSize="5.7" fill="#7f1d1d">省 ¥0.086，赔 ¥0.258</text>
            <text x="662" y="308" fontSize="5.7" fill="#7f1d1d">3 倍是保守估计，含人工兜底</text>
            <text x="662" y="319" fontSize="5.5" fill="#94a3b8">所以阈值不能只按命中率调</text>

            <rect x="40" y="330" width="800" height="34" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="351" fontSize="6.3" fill="#475569">
              τ 从 0.92 降到 0.86：命中率从 38.1% 涨到 61.2%（好看），错配从 4.7% 涨到 21.4%（要命），净收益从 24.0 掉到 −3.0。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>阈值 τ</span>
        <input
          type="range"
          min="0.86"
          max="0.98"
          step="0.01"
          value={tau}
          onChange={(e) => setTau(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="语义相似度阈值"
        />
        <span className="demo-readout">{tau.toFixed(2)}</span>
        <button type="button" className={'demo-btn' + (Math.abs(tau - 0.92) < 0.005 ? ' primary' : '')} onClick={() => setTau(0.92)}>0.92</button>
        <button type="button" className={'demo-btn' + (Math.abs(tau - best[0]) < 0.005 ? ' primary' : '')} onClick={() => setTau(best[0])}>最优 {best[0].toFixed(2)}</button>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>净 {curNet.toFixed(1)} 点</span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />命中率</span>
        <span><i style={{ background: '#dc2626' }} />错配率</span>
        <span><i style={{ background: '#6ee7b7' }} />净收益</span>
      </div>
    </div>
  );
};

export default Cachecurve;
