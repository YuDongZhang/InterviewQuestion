import React, { useState } from 'react';
import { useInView } from './svgkit';

const EASY = 0.7;          // 真实难度分布
const C_SMALL = 1.33;      // 小模型 ¥/M
const C_BIG = 9;           // 大模型 ¥/M
const Q = { smallEasy: 82, smallHard: 55, big: 92 };

const quality = (r, a) => 92 - r * a * (Q.big - Q.smallEasy) - r * (1 - a) * (Q.big - Q.smallHard);

const Router = ({ initialR = 0.7, initialAcc = 0.95 }) => {
  const [wrapRef] = useInView();
  const [r, setR] = useState(initialR);
  const [acc, setAcc] = useState(initialAcc);

  const cost = r * C_SMALL + (1 - r) * C_BIG;
  const qual = quality(r, acc);
  const savePct = 1 - cost / C_BIG;
  const badShare = r * (1 - acc);        // 小模型桶里被误判的难题

  const X0 = 470;
  const X1 = 838;
  const Y0 = 246;
  const Y1 = 76;
  const px = (v) => X0 + v * (X1 - X0);
  const py = (v) => Y0 - ((Math.max(70, Math.min(95, v)) - 70) / 25) * (Y0 - Y1);

  const curveline = (aa) =>
    Array.from({ length: 51 }, (_, i) => {
      const rr = i / 50;
      return `${i === 0 ? 'M' : 'L'}${px(rr).toFixed(1)},${py(quality(rr, aa)).toFixed(1)}`;
    }).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">七成问题不需要最大的模型</div>
        <div className="demo-hint">
          小模型 ¥1.33/M、大模型 ¥9/M，差 6.8 倍。把七成简单问题分给小模型，成本从 ¥9 掉到 ¥3.6，质量只掉 7 分。
          但这一切建立在路由器认得出「哪些是简单题」上：准确率 95% 时质量 84.1，掉到 80% 就只剩 81.2 ——
          误判的代价不是钱，是把难题答错还装作答对了。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="大小模型路由的成本与质量">
          <defs>
            <clipPath id="rt-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rt-clip)">
            {/* 左：分流条 */}
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">流量怎么分</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">按 token 计的月度流量，两种模型各吃多少</text>

            <rect x="40" y="62" width="392" height="30" rx="5" fill="#f1f5f9" />
            <rect x="40" y="62" width={392 * r} height="30" rx="5" fill="#15803d" fillOpacity="0.8" />
            <text x="52" y="81" fontSize="7" fontWeight="700" fill="#ffffff">小模型 {(r * 100).toFixed(0)}%</text>
            <text x="420" y="81" textAnchor="end" fontSize="7" fontWeight="700" fill="#b45309">大模型 {((1 - r) * 100).toFixed(0)}%</text>

            {/* 小模型桶的构成 */}
            <text x="40" y="112" fontSize="7" fill="#475569">小模型桶里装了什么</text>
            <rect x="40" y="120" width="392" height="22" rx="4" fill="#dcfce7" stroke="#86efac" />
            <rect x={40 + 392 * (1 - (1 - acc))} y="120" width={392 * (1 - acc)} height="22" rx="4" fill="#fecaca" stroke="#f87171" />
            <text x="52" y="135" fontSize="6.5" fill="#15803d">
              真简单 {(acc * 100).toFixed(0)}%
            </text>
            <text x="432" y="115" textAnchor="end" fontSize="6.5" fontWeight="700" fill="#b91c1c">
              其中被误判的难题 {(badShare * 100).toFixed(0)}%
            </text>
            <text x="40" y="158" fontSize="6.3" fill="#94a3b8">
              真实分布里难题占 30%；误判率高时，小模型要硬答它答不对的题
            </text>

            {/* 三个数 */}
            {[
              { k: '每百万 token 成本', v: `¥${cost.toFixed(2)}`, sub: `省 ${(savePct * 100).toFixed(0)}%`, c: '#15803d' },
              { k: '平均质量分', v: qual.toFixed(1), sub: `掉 ${(92 - qual).toFixed(1)}`, c: qual > 88 ? '#15803d' : qual > 84 ? '#b45309' : '#b91c1c' },
              { k: '难题落到小模型', v: `${(badShare * 100).toFixed(0)}%`, sub: '这部分基本答错', c: '#b91c1c' },
            ].map((m, i) => {
              const y = 174 + i * 56;
              return (
                <g key={m.k}>
                  <rect x="40" y={y} width="392" height="48" rx="6" fill="#ffffff" stroke="#e2e8f0" />
                  <text x="54" y={y + 20} fontSize="6.8" fill="#64748b">{m.k}</text>
                  <text x="54" y={y + 38} fontSize="12" fontWeight="700" fill={m.c}>{m.v}</text>
                  <text x="418" y={y + 38} textAnchor="end" fontSize="6.5" fill="#94a3b8">{m.sub}</text>
                </g>
              );
            })}

            {/* 右：质量曲线 */}
            <text x="470" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">分流比例 vs 平均质量</text>
            <text x="470" y="48" fontSize="6.8" fill="#94a3b8">每条线是一个路由器准确率</text>

            {[70, 75, 80, 85, 90, 95].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v}</text>
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <text key={v} x={px(v)} y={Y0 + 12} textAnchor="middle" fontSize="6.3" fill="#94a3b8">
                {(v * 100).toFixed(0)}%
              </text>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />

            {[0.8, 0.9, 0.95, 0.99].map((aa) => {
              const on = Math.abs(aa - acc) < 1e-9;
              return (
                <path
                  key={aa}
                  d={curveline(aa)}
                  fill="none"
                  stroke={on ? '#b45309' : '#94a3b8'}
                  strokeWidth={on ? 2.2 : 1.1}
                  strokeOpacity={on ? 1 : 0.45}
                />
              );
            })}
            {[0.8, 0.9, 0.95, 0.99].map((aa, i) => {
              const on = Math.abs(aa - acc) < 1e-9;
              const x = 476 + i * 88;
              return (
                <g key={aa}>
                  <line x1={x} y1={234} x2={x + 14} y2={234} stroke={on ? '#b45309' : '#94a3b8'} strokeWidth={on ? 2 : 1.2} strokeOpacity={on ? 1 : 0.5} />
                  <text x={x + 19} y={236.5} fontSize="6.3" fill={on ? '#b45309' : '#94a3b8'} fontWeight={on ? 700 : 400}>
                    a={aa}
                  </text>
                </g>
              );
            })}

            <circle cx={px(r)} cy={py(qual)} r="5" fill="#ffffff" stroke="#b45309" strokeWidth="2" />
            <text x={px(r)} y={py(qual) - 10} textAnchor="middle" fontSize="7" fontWeight="700" fill="#b45309">
              {qual.toFixed(1)}
            </text>


            {/* 三条原则 */}
            <rect x="470" y="270" width="368" height="146" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="486" y="290" fontSize="8" fontWeight="700" fill="#0f172a">上线前的三条</text>
            <text x="486" y="310" fontSize="6.8" fill="#475569">1. 路由器要有拒识：置信度低就直接给大模型，别硬分</text>
            <text x="486" y="330" fontSize="6.8" fill="#475569">2. 先按业务分流，再按模型打分：能用规则判的别上模型</text>
            <text x="486" y="350" fontSize="6.8" fill="#475569">3. 抽 200 条人工核过的小模型结果，按周看有没有退步</text>
            <line x1="486" y1="364" x2="824" y2="364" stroke="#e2e8f0" />
            <text x="486" y="382" fontSize="6.5" fill="#94a3b8">
              代价还有个版本：同一份回复，先用小模型出，再由大模型只做「验收」，
            </text>
            <text x="486" y="398" fontSize="6.5" fill="#94a3b8">
              质量接近大模型、成本接近三段式 —— 但延迟翻倍，交互场景慎用。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>分流比例</span>
        {[0, 0.3, 0.5, 0.7, 0.9].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (Math.abs(r - v) < 1e-9 ? ' primary' : '')} onClick={() => setR(v)}>
            {(v * 100).toFixed(0)}%
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>路由准确率</span>
        {[0.8, 0.9, 0.95, 0.99].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (Math.abs(acc - v) < 1e-9 ? ' primary' : '')} onClick={() => setAcc(v)}>
            {(v * 100).toFixed(0)}%
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          ¥{cost.toFixed(2)}/M · 质量 {qual.toFixed(1)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />小模型</span>
        <span><i style={{ background: '#b45309' }} />大模型</span>
        <span><i style={{ background: '#fecaca' }} />误判</span>
      </div>
    </div>
  );
};

export default Router;
