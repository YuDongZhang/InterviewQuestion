import React, { useState } from 'react';
import { useInView } from './svgkit';

// 六个请求的输出长度（token），三档方差
const SETS = {
  low: { name: '长度接近', v: [180, 200, 190, 210, 175, 195], sigma: 0.2 },
  mid: { name: '中等差异', v: [120, 300, 80, 240, 160, 400], sigma: 0.8 },
  high: { name: '极不均衡', v: [40, 520, 60, 480, 80, 560], sigma: 1.3 },
};
const SLOTS = 2;

// 放大到线上规模再算一遍：100 个请求、32 个槽位、对数正态长度
const BIG_N = 100;
const BIG_SLOTS = 32;

const rnd = (s) => {
  let x = s >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
};

function bigScale(sigma) {
  const R = rnd(42);
  const lens = [];
  for (let i = 0; i < BIG_N; i++) {
    const u1 = Math.max(1e-9, R());
    const u2 = R();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    lens.push(Math.max(20, Math.round(Math.exp(Math.log(200) + sigma * z))));
  }
  const work = lens.reduce((a, b) => a + b, 0);
  let stMk = 0;
  for (let i = 0; i < lens.length; i += BIG_SLOTS) stMk += Math.max(...lens.slice(i, i + BIG_SLOTS));
  const busy = new Array(BIG_SLOTS).fill(0);
  for (const L of lens) {
    const s0 = busy.indexOf(Math.min(...busy));
    busy[s0] += L;
  }
  const ctMk = Math.max(...busy);
  return {
    st: work / (stMk * BIG_SLOTS),
    ct: work / (ctMk * BIG_SLOTS),
    ratio: stMk / ctMk,
    stMk,
    ctMk,
  };
}

// 静态批处理：凑满 SLOTS 个一起跑，整批等最长的那个
function staticRun(lens) {
  const rounds = [];
  for (let i = 0; i < lens.length; i += SLOTS) {
    const g = lens.slice(i, i + SLOTS);
    rounds.push({ items: g, len: Math.max(...g) });
  }
  const makespan = rounds.reduce((a, b) => a + b.len, 0);
  return { rounds, makespan };
}

// 连续批处理：谁先空出槽位就补下一个（FIFO）
function contRun(lens) {
  const busy = new Array(SLOTS).fill(0); // 每个槽位空闲时刻
  const jobs = [];
  for (let i = 0; i < lens.length; i++) {
    const s = busy.indexOf(Math.min(...busy));
    const start = busy[s];
    const end = start + lens[i];
    busy[s] = end;
    jobs.push({ i, lane: s, start, end, len: lens[i] });
  }
  return { jobs, makespan: Math.max(...busy) };
}

const Contbatch = ({ initialMix = 'mid' }) => {
  const [wrapRef] = useInView();
  const [mix, setMix] = useState(initialMix);

  const set = SETS[mix] || SETS.mid;
  const lens = set.v;
  const st = staticRun(lens);
  const ct = contRun(lens);
  const work = lens.reduce((a, b) => a + b, 0);

  const stUtil = work / (st.makespan * SLOTS);
  const ctUtil = work / (ct.makespan * SLOTS);
  const big = bigScale(set.sigma);

  const T0 = 96;
  const TW = 736;
  const maxT = Math.max(st.makespan, ct.makespan);
  const tx = (t) => T0 + (t / maxT) * TW;
  const COLORS = ['#2563eb', '#15803d', '#b45309', '#7c3aed', '#dc2626', '#0891b2'];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">静态批处理在等最慢的那个</div>
        <div className="demo-hint">
          上面是静态批处理：凑满两个一起跑，短的那个跑完也得干等，等整批结束才换下一批。下面是连续批处理：谁先空出来就立刻补下一个。
          这张图只有 6 个请求、2 个槽位，差距看着不大 —— 真实服务是几百个请求、几十个槽位，槽位越多静态批一次等得越久。
          所以左下角那行数字按 100 个请求、32 个槽位重算了一遍，用当前这档长度分布。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="静态批处理与连续批处理的时间轴对比">
          <defs>
            <clipPath id="cb-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cb-clip)">
            {/* 静态 */}
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">静态批处理 · 整批等最长</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">
              {st.rounds.length} 批，总耗时 {st.makespan} 步，槽位利用率 {(stUtil * 100).toFixed(0)}%
            </text>
            {[0, 1].map((lane) => {
              let t = 0;
              return (
                <g key={lane}>
                  <text x="52" y={78 + lane * 30 + 12} fontSize="6.5" fill="#94a3b8">槽 {lane + 1}</text>
                  {st.rounds.map((r, ri) => {
                    const start = t;
                    t += r.len;
                    const item = r.items[lane];
                    const isIdle = item === undefined;
                    const w = tx(start + r.len) - tx(start);
                    return (
                      <g key={ri}>
                        {!isIdle && (
                          <rect
                            x={tx(start)}
                            y={78 + lane * 30}
                            width={w}
                            height="24"
                            rx="3"
                            fill={COLORS[ri * 2 + lane]}
                            fillOpacity="0.75"
                          />
                        )}
                        {!isIdle && (
                          <text x={tx(start) + w / 2} y={78 + lane * 30 + 16} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff">
                            {item}
                          </text>
                        )}
                        {/* 空等 */}
                        <rect
                          x={tx(start + (isIdle ? 0 : item))}
                          y={78 + lane * 30}
                          width={tx(start + r.len) - tx(start + (isIdle ? 0 : item))}
                          height="24"
                          rx="3"
                          fill="#fef2f2"
                          stroke="#fecaca"
                          strokeDasharray="3 2"
                        />
                        {r.len - (isIdle ? 0 : item) > 60 && (
                          <text
                            x={(tx(start + (isIdle ? 0 : item)) + tx(start + r.len)) / 2}
                            y={78 + lane * 30 + 16}
                            textAnchor="middle"
                            fontSize="6"
                            fill="#b91c1c"
                          >
                            空等 {r.len - (isIdle ? 0 : item)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
            <line x1={T0} y1="144" x2={T0 + TW} y2="144" stroke="#e2e8f0" strokeDasharray="2 2" />

            {/* 连续 */}
            <text x="40" y="176" fontSize="8.5" fontWeight="700" fill="#0f172a">连续批处理 · 空出来就补</text>
            <text x="40" y="192" fontSize="6.8" fill="#94a3b8">
              一次排完，总耗时 {ct.makespan} 步，槽位利用率 {(ctUtil * 100).toFixed(0)}%
            </text>
            {[0, 1].map((lane) => (
              <g key={lane}>
                <text x="52" y={222 + lane * 30 + 12} fontSize="6.5" fill="#94a3b8">槽 {lane + 1}</text>
                {ct.jobs
                  .filter((j) => j.lane === lane)
                  .map((j) => (
                    <g key={j.i}>
                      <rect
                        x={tx(j.start)}
                        y={222 + lane * 30}
                        width={tx(j.end) - tx(j.start)}
                        height="24"
                        rx="3"
                        fill={COLORS[j.i]}
                        fillOpacity="0.75"
                      />
                      <text x={tx(j.start) + (tx(j.end) - tx(j.start)) / 2} y={222 + lane * 30 + 16} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff">
                        {j.len}
                      </text>
                    </g>
                  ))}
              </g>
            ))}

            {/* 时间轴 */}
            <line x1={T0} y1="292" x2={T0 + TW} y2="292" stroke="#cbd5e1" />
            {[0, 0.25, 0.5, 0.75, 1].map((p) => (
              <g key={p}>
                <line x1={T0 + p * TW} y1="292" x2={T0 + p * TW} y2="296" stroke="#cbd5e1" />
                <text x={T0 + p * TW} y="308" textAnchor="middle" fontSize="6.3" fill="#94a3b8">
                  {Math.round(p * maxT)}
                </text>
              </g>
            ))}
            <text x={T0 + TW} y="322" textAnchor="end" fontSize="6.3" fill="#94a3b8">步（= token 数）</text>

            {/* 结论 */}
            <rect x="40" y="336" width="400" height="60" rx="8" fill="#f0fdf4" stroke="#bbf7d0" />
            <text x="56" y="356" fontSize="7.5" fontWeight="700" fill="#15803d">
              放大到 100 个请求 / 32 个槽位：吞吐差 {big.ratio.toFixed(2)} 倍
            </text>
            <text x="56" y="372" fontSize="6.8" fill="#475569">
              同样 100 个请求：静态要 {big.stMk} 步，连续只要 {big.ctMk} 步（同样多的卡）
            </text>
            <text x="56" y="388" fontSize="6.5" fill="#94a3b8">
              浪费来自「短请求陪着长请求等」，不是算得慢。槽位越多，静态批一次等得越久。
            </text>

            <rect x="456" y="336" width="384" height="60" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="472" y="356" fontSize="7.5" fontWeight="700" fill="#0f172a">方差越大，静态越亏</text>
            <text x="472" y="372" fontSize="6.8" fill="#475569">
              长度接近时两者差不多，差在长尾；这张小图上只差 {(st.makespan / ct.makespan).toFixed(2)} 倍。
            </text>
            <text x="472" y="388" fontSize="6.5" fill="#94a3b8">
              所以压测别用等长请求，那会把调度器的缺陷藏起来。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>请求长度分布</span>
        {Object.entries(SETS).map(([k, v]) => (
          <button key={k} type="button" className={'demo-btn' + (mix === k ? ' primary' : '')} onClick={() => setMix(k)}>
            {v.name}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          100 请求 · 吞吐 ×{big.ratio.toFixed(2)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />请求占用</span>
        <span><i style={{ background: '#fecaca' }} />空等</span>
      </div>
    </div>
  );
};

export default Contbatch;
