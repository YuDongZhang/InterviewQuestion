import React, { useState } from 'react';
import { useInView } from './svgkit';

const BUDGET = 216; // 99.5% × 30 天 = 216 分钟
const EVENTS = [
  { day: 4, m: 42, k: '模型供应商故障' },
  { day: 12, m: 26, k: '上游依赖超时' },
  { day: 19, m: 18, k: '发布引入回归' },
  { day: 25, m: 9, k: '限流误伤' },
];
const use = (d) => EVENTS.filter((e) => e.day <= d).reduce((a, e) => a + e.m, 0);

const Sloburn = ({ initialDay = 4 }) => {
  const [wrapRef] = useInView();
  const [day, setDay] = useState(initialDay);

  const X0 = 90;
  const X1 = 620;
  const Y0 = 290;
  const Y1 = 68;
  const YMAX = 360;
  const px = (d) => X0 + (d / 30) * (X1 - X0);
  const py = (m) => Y0 - (m / YMAX) * (Y0 - Y1);

  const used = use(day);
  const proj = day > 0 ? (used / day) * 30 : 0;
  const left = BUDGET - used;
  const risky = proj > BUDGET;

  // 阶梯线
  let path = `M${px(0)},${py(use(0))}`;
  for (let d = 0.5; d <= 30; d += 0.5) {
    path += ` L${px(d)},${py(use(d - 0.5))} L${px(d)},${py(use(d))}`;
  }

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">99.5% 的可用性，只给了 216 分钟</div>
        <div className="demo-hint">
          三十天的错误预算是 216 分钟。拖时间轴：第 4 天那次供应商故障一口吃掉 42 分钟，按当时的速率外推，月底要烧到 315 分钟 —— 这时候该做的不是「继续观察」，是把发布冻结、先修稳定性。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="错误预算的消耗与燃尽预测">
          <defs>
            <clipPath id="sb-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#sb-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">错误预算燃尽图：横轴天，纵轴已消耗分钟</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">SLO 99.5% → 30 天可失败 216 分钟；灰色阶梯是事故，虚线是按当前速率的外推</text>

            {[0, 108, 216, 324].map((m) => (
              <g key={m}>
                <line x1={X0} y1={py(m)} x2={X1} y2={py(m)} stroke={m === BUDGET ? '#fecaca' : '#f1f5f9'} strokeDasharray={m === BUDGET ? '5 4' : 'none'} />
                {m !== BUDGET && <text x={X0 - 8} y={py(m) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{m}</text>}
              </g>
            ))}
            <text x={X0 - 8} y={py(BUDGET) - 8} textAnchor="end" fontSize="5.8" fontWeight="700" fill="#b91c1c">预算 216</text>
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[0, 10, 20, 30].map((d) => (
              <text key={d} x={px(d)} y={Y0 + 14} textAnchor="middle" fontSize="6.1" fill="#94a3b8">{d} 天</text>
            ))}

            {/* 阶梯 */}
            <path d={path} fill="none" stroke="#0ea5e9" strokeWidth="2" />

            {/* 外推 */}
            {day > 0 && Math.abs(proj - used) > 3 && (
              <g>
                <line x1={px(day)} y1={py(used)} x2={px(30)} y2={py(Math.min(proj, YMAX))} stroke={risky ? '#dc2626' : '#059669'} strokeWidth="1.4" strokeDasharray="4 3" />
                <text x={px(30) - 4} y={py(Math.min(proj, YMAX)) - 6} textAnchor="end" fontSize="6.2" fontWeight="700" fill={risky ? '#dc2626' : '#059669'}>
                  外推 {Math.round(proj)} 分钟
                </text>
              </g>
            )}

            {EVENTS.map((e) => (
              <g key={e.day}>
                <circle cx={px(e.day)} cy={py(use(e.day))} r="3.2" fill="#ffffff" stroke="#0284c7" strokeWidth="1.6" />
                <text x={px(e.day) + 5} y={py(use(e.day)) - 5} fontSize="5.3" fill="#0369a1">{e.m}min</text>
              </g>
            ))}

            {/* 当前 */}
            <line x1={px(day)} y1={Y1 - 6} x2={px(day)} y2={Y0} stroke="#0f172a" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={px(day)} cy={py(used)} r="4.6" fill="#0f172a" />

            {/* 右栏 */}
            <rect x="650" y="60" width="192" height="96" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="662" y="76" fontSize="6" fill="#94a3b8">第 {day} 天</text>
            <text x="662" y="96" fontSize="15" fontWeight="700" fill={risky ? '#dc2626' : '#0f172a'}>{used}</text>
            <text x="700" y="96" fontSize="6.2" fill="#94a3b8">分钟已用</text>
            <text x="662" y="114" fontSize="6.1" fill="#64748b">剩余 {left} 分钟（{Math.round((left / BUDGET) * 100)}%）</text>
            <text x="662" y="129" fontSize="6.1" fill={risky ? '#dc2626' : '#059669'}>
              {risky ? '按当前速率会烧穿' : '当前速率健康'}
            </text>
            <text x="662" y="146" fontSize="5.7" fill="#94a3b8">速率 {(day ? used / day : 0).toFixed(1)} 分钟/天</text>

            <rect x="650" y="166" width="192" height="94" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="662" y="182" fontSize="6" fontWeight="700" fill="#0f172a">四次事故的构成</text>
            {EVENTS.map((e, i) => (
              <g key={e.k}>
                <rect x="662" y={188 + i * 14} width={e.m * 2.2} height="8" rx="2" fill={e.day <= day ? '#0ea5e9' : '#e2e8f0'} />
                <text x={662 + e.m * 2.2 + 4} y={195 + i * 14} fontSize="5.3" fill="#64748b">{e.k}</text>
              </g>
            ))}
            <text x="662" y="252" fontSize="5.4" fill="#94a3b8">共 95 分钟 = 预算的 44%</text>

            <rect x="40" y="306" width="800" height="52" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="306" width="4" height="52" rx="2" fill={risky ? '#dc2626' : '#059669'} />
            <text x="56" y="323" fontSize="6.6" fontWeight="700" fill="#0f172a">错误预算的用处不是记账，是给「要不要继续发布」一个客观判据</text>
            <text x="56" y="338" fontSize="6.1" fill="#475569">预算烧掉一半，就该降低发布频率、只上修复；烧完之前必须有行动计划。这条规则比「大家注意点」有用，因为它是数字。</text>
            <text x="56" y="351" fontSize="6.1" fill="#475569">反过来说：一个月都没烧掉 10%，说明 SLO 定松了，或者你根本不需要 99.5%。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>时间</span>
        <input
          type="range"
          min="0"
          max="30"
          step="1"
          value={day}
          onChange={(e) => setDay(Number(e.target.value))}
          style={{ width: 180 }}
          aria-label="第几天"
        />
        <span className="demo-readout">第 {day} 天</span>
        <button type="button" className="demo-btn" onClick={() => setDay(4)}>故障当天</button>
        <button type="button" className="demo-btn" onClick={() => setDay(30)}>月底</button>
        <span className="demo-readout" style={{ marginLeft: 'auto', color: risky ? '#dc2626' : undefined }}>
          剩余 {left} 分钟
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0ea5e9' }} />累计消耗</span>
        <span><i style={{ background: '#dc2626' }} />外推 / 预算线</span>
        <span>预算 = 30 天 × 0.5%</span>
      </div>
    </div>
  );
};

export default Sloburn;
