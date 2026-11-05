import React, { useState } from 'react';
import { useInView } from './svgkit';

const DAU = 10000;
const PER_USER = 3;
const DAILY = DAU * PER_USER; // 3 万请求/天
const NEED = { 2: 5269, 3: 2342 }; // 每组需要多少条
const STEPS = [1, 2, 5, 10, 25, 100];

const Canarydays = ({ initialIdx = 0 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);

  const pct = STEPS[idx];
  const r = pct / 100;
  const samples = DAILY * r;
  const days2 = NEED[2] / samples;
  const days3 = NEED[3] / samples;
  const users = Math.round(DAU * r);

  const Y0 = 288;
  const Y1 = 86;
  const ylog = (d) => Y0 - ((Math.log10(Math.max(0.05, d)) + 1.3) / 2.777) * (Y0 - Y1);
  const bx = (i) => 116 + i * 84;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">灰度 1% 要跑 18 天，才够判 2 个点</div>
        <div className="demo-hint">
          同一个「5% 灰度」在两种团队手里含义完全不同：有人跑一天就全量，有人知道它至少要 3.5 天才攒够一个 2 点差异的判据。灰度比例不是在控风险，它同时也在控样本量 —— 这两件事是同一根杆的两头。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="灰度比例与需要跑的天数">
          <defs>
            <clipPath id="cd-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cd-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">攒够判据要几天（纵轴对数：0.05 天到 30 天）</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">日活 1 万 × 3 次/天 = 3 万请求。检出 2 点差异需 5269 条/组，3 点需 2342 条/组</text>

            {[0.1, 1, 10].map((d) => (
              <g key={d}>
                <line x1="88" y1={ylog(d)} x2="640" y2={ylog(d)} stroke="#f1f5f9" />
                <text x="82" y={ylog(d) + 2.5} textAnchor="end" fontSize="6.2" fill="#94a3b8">{d} 天</text>
              </g>
            ))}
            <line x1="88" y1={Y0} x2="640" y2={Y0} stroke="#cbd5e1" />

            {STEPS.map((s, i) => {
              const r2 = DAILY * (s / 100);
              const d2 = NEED[2] / r2;
              const d3 = NEED[3] / r2;
              const on = i === idx;
              const w = 22;
              return (
                <g key={s}>
                  <rect
                    x={bx(i) - 26}
                    y={Y1 - 14}
                    width="72"
                    height={Y0 - Y1 + 30}
                    fill={on ? '#f8fafc' : '#ffffff'}
                    stroke={on ? '#cbd5e1' : 'none'}
                    rx="6"
                  />
                  <rect x={bx(i) - 15} y={ylog(d2)} width={w} height={Y0 - ylog(d2)} rx="3" fill={on ? '#2563eb' : '#93c5fd'} />
                  <rect x={bx(i) + 9} y={ylog(d3)} width={w} height={Y0 - ylog(d3)} rx="3" fill={on ? '#0ea5e9' : '#bae6fd'} />
                  <text x={bx(i) - 4} y={ylog(d2) - 5} textAnchor="middle" fontSize="5.8" fontWeight="700" fill="#1d4ed8">
                    {d2 < 1 ? d2.toFixed(2) : d2.toFixed(1)}
                  </text>
                  <text x={bx(i) + 20} y={ylog(d3) - 5} textAnchor="middle" fontSize="5.6" fill="#0369a1">
                    {d3 < 1 ? d3.toFixed(2) : d3.toFixed(1)}
                  </text>
                  <text x={bx(i)} y={Y0 + 15} textAnchor="middle" fontSize="6.2" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#94a3b8'}>
                    灰度 {s}%
                  </text>
                  <text x={bx(i)} y={Y0 + 26} textAnchor="middle" fontSize="5.5" fill="#94a3b8">
                    {Math.round(r2)} 条/天
                  </text>
                </g>
              );
            })}

            {/* 右栏 */}
            <rect x="672" y="60" width="170" height="96" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="684" y="76" fontSize="6" fill="#94a3b8">灰度 {pct}%</text>
            <text x="684" y="98" fontSize="15" fontWeight="700" fill="#0f172a">{days2 < 1 ? days2.toFixed(2) : days2.toFixed(1)}</text>
            <text x="742" y="98" fontSize="6.2" fill="#94a3b8">天判 2 点</text>
            <text x="684" y="116" fontSize="6.2" fill="#64748b">{samples.toFixed(0)} 条 / 天</text>
            <text x="684" y="131" fontSize="6.2" fill="#64748b">{days3 < 1 ? days3.toFixed(2) : days3.toFixed(1)} 天判 3 点</text>
            <text x="684" y="148" fontSize="6.1" fill="#b91c1c">影响 {users.toLocaleString()} 个用户</text>

            <rect x="672" y="166" width="170" height="86" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="684" y="182" fontSize="6" fontWeight="700" fill="#0f172a">两种失败方式</text>
            <text x="684" y="197" fontSize="5.6" fill="#7f1d1d">灰太小：18 天没结论，</text>
            <text x="684" y="209" fontSize="5.6" fill="#7f1d1d">最后凭感觉全量</text>
            <text x="684" y="224" fontSize="5.6" fill="#7f1d1d">灰太大：样本够了，</text>
            <text x="684" y="236" fontSize="5.6" fill="#7f1d1d">但一半用户已经吃到了</text>

            <rect x="40" y="308" width="800" height="46" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="308" width="4" height="46" rx="2" fill="#0ea5e9" />
            <text x="56" y="325" fontSize="6.6" fontWeight="700" fill="#0f172a">正确做法不是选一个比例，是分阶段：先 1% 看崩不崩，再 10% 看指标，最后 50% 收尾</text>
            <text x="56" y="340" fontSize="6.1" fill="#475569">第一段只防「灾难性错误」（错误率、超时、空回答），这种缺陷千分之一就能看出来；指标差异留到 10%–25% 那段再判。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>灰度比例</span>
        {STEPS.map((s, i) => (
          <button key={s} type="button" className={'demo-btn' + (i === idx ? ' primary' : '')} onClick={() => setIdx(i)}>
            {s}%
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {days2 < 1 ? days2.toFixed(2) : days2.toFixed(1)} 天 / 2 点
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />判 2 点差异</span>
        <span><i style={{ background: '#0ea5e9' }} />判 3 点差异</span>
        <span>柱高按对数压缩</span>
      </div>
    </div>
  );
};

export default Canarydays;
