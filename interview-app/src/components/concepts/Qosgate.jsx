import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

const CAP = 12;   // 每秒能完成的请求数
const DT = 0.1;   // 步长（秒）
const DUR = 60;   // 模拟 60 秒

const rnd = (s) => {
  let x = s >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
};

function poisson(lambda, rand) {
  // Knuth
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L);
  return k - 1;
}

const Qosgate = ({ initialQps = 14, initialLimit = 50, initialTimeout = 5 }) => {
  const [wrapRef] = useInView();
  const [qps, setQps] = useState(initialQps);
  const [limit, setLimit] = useState(initialLimit);
  const [timeoutS, setTimeoutS] = useState(initialTimeout);

  const sim = useMemo(() => {
    const rand = rnd(20261105);
    let q = 0;
    let arrived = 0;
    let done = 0;
    let rejected = 0;
    let timedOut = 0;
    let waitSum = 0;
    let waitCnt = 0;
    const trace = [];
    for (let step = 0; step < DUR / DT; step++) {
      const t = step * DT;
      const a = poisson(qps * DT, rand);
      arrived += a;

      // 1. 等太久的直接走人（客户端已断开）：队列年龄在 [0, wait] 上大致均匀
      if (q > 0 && q / CAP > timeoutS) {
        const wait = q / CAP;
        const leaving = q * (1 - timeoutS / wait);
        q -= leaving;
        timedOut += leaving;
      }

      // 2. 新请求进队，超上限的拒掉
      q += a;
      if (q > limit) {
        rejected += q - limit;
        q = limit;
      }

      // 3. 处理
      const served = Math.min(q, CAP * DT);
      q -= served;
      done += served;

      if (q > 0) {
        waitSum += q / CAP;
        waitCnt++;
      }
      if (step % 10 === 0) trace.push({ t, q, wait: q / CAP });
    }
    const ok = Math.max(0, done);
    const total = arrived;
    return {
      trace,
      arrived: Math.round(total),
      ok: Math.round(ok),
      rejected: Math.round(rejected),
      timedOut: Math.round(timedOut),
      rejectRate: total > 0 ? rejected / total : 0,
      timeoutRate: total > 0 ? timedOut / total : 0,
      okRate: total > 0 ? ok / total : 0,
      avgWait: waitCnt ? waitSum / waitCnt : 0,
      peak: Math.max(...trace.map((d) => d.q), 0),
    };
  }, [qps, limit, timeoutS]);

  const X0 = 76;
  const X1 = 840;
  const Y0 = 250;
  const Y1 = 76;
  const px = (t) => X0 + (t / DUR) * (X1 - X0);
  const yMax = Math.ceil((Math.max(limit, sim.peak, 10) * 1.1) / 10) * 10;
  const py = (v) => Y0 - (v / yMax) * (Y0 - Y1);

  const line = sim.trace.map((d, i) => `${i === 0 ? 'M' : 'L'}${px(d.t).toFixed(1)},${py(d.q).toFixed(1)}`).join(' ');

  const bad = sim.rejectRate + sim.timeoutRate > 0.05;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">队列是缓冲，也是放大器</div>
        <div className="demo-hint">
          这张卡每秒能做完 12 个请求。QPS 到 14 时系统不会立刻崩，队列会先涨起来吸收差额 —— 但代价是等待时间线性上涨，
          用户在两秒后开始骂人。三种处置的取舍不一样：拒绝是立刻给结论（503），超时是让用户白等（最差），
          扩容是唯一同时解决延迟和成功率的办法。拖队列上限看：把上限调大只会让超时变多，不会让成功率变高。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="队列深度与拒绝、超时的关系">
          <defs>
            <clipPath id="qg-clip"><rect x="4" y="2" width="872" height="426" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#qg-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">队列深度（60 秒）</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">到达 {qps}/s，处理能力 {CAP}/s，队列上限 {limit}，超时 {timeoutS}s</text>

            {[0, 1, 2, 3, 4].map((i) => {
              const v = (yMax / 4) * i;
              return (
                <g key={i}>
                  <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                  <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{Math.round(v)}</text>
                </g>
              );
            })}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            {[0, 15, 30, 45, 60].map((t) => (
              <text key={t} x={px(t)} y={Y0 + 12} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{t}s</text>
            ))}

            {/* 队列上限线 */}
            <line x1={X0} y1={py(limit)} x2={X1} y2={py(limit)} stroke="#dc2626" strokeDasharray="4 3" />
            <text x={X1} y={py(limit) - 5} textAnchor="end" fontSize="6.3" fill="#dc2626">上限 {limit}</text>

            <path d={`${line} L${X1},${Y0} L${X0},${Y0} Z`} fill="#2563eb" fillOpacity="0.1" />
            <path d={line} fill="none" stroke="#2563eb" strokeWidth="1.8" />

            {/* 指标卡 */}
            {[
              { k: '完成', v: sim.ok, sub: `${(sim.okRate * 100).toFixed(0)}%`, c: '#15803d' },
              { k: '拒绝 503', v: sim.rejected, sub: `${(sim.rejectRate * 100).toFixed(0)}%`, c: '#b45309' },
              { k: '超时', v: sim.timedOut, sub: `${(sim.timeoutRate * 100).toFixed(0)}%`, c: '#dc2626' },
              { k: '峰值队列', v: Math.round(sim.peak), sub: `等 ${(sim.peak / CAP).toFixed(1)}s`, c: '#7c3aed' },
            ].map((m, i) => {
              const x = 40 + i * 100;
              return (
                <g key={m.k}>
                  <rect x={x} y="270" width="92" height="62" rx="6" fill="#ffffff" stroke="#e2e8f0" />
                  <text x={x + 10} y="288" fontSize="6.3" fill="#94a3b8">{m.k}</text>
                  <text x={x + 10} y="310" fontSize="14" fontWeight="700" fill={m.c}>{m.v}</text>
                  <text x={x + 10} y="324" fontSize="6.3" fill="#94a3b8">{m.sub}</text>
                </g>
              );
            })}

            {/* 三种处置 */}
            <rect x="448" y="270" width="392" height="146" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="464" y="290" fontSize="8" fontWeight="700" fill="#0f172a">过载时的三种处置，代价不同</text>
            {[
              { k: '拒绝（队列满 → 503）', v: '快、可预期，客户端能重试', c: '#b45309', good: true },
              { k: '排队（加大队列上限）', v: '成功率不变，只是把失败换成超时', c: '#dc2626', good: false },
              { k: '降级（换小模型/短回答）', v: '保住响应，牺牲质量', c: '#2563eb', good: true },
            ].map((r, i) => {
              const y = 302 + i * 36;
              return (
                <g key={r.k}>
                  <rect x="464" y={y} width="360" height="30" rx="5" fill={r.good ? '#f0fdf4' : '#fef2f2'} stroke={r.good ? '#bbf7d0' : '#fecaca'} />
                  <text x="476" y={y + 13} fontSize="6.8" fontWeight="700" fill={r.c}>{r.k}</text>
                  <text x="476" y={y + 24} fontSize="6.3" fill="#64748b">{r.v}</text>
                </g>
              );
            })}
            <text x="464" y="410" fontSize="6.3" fill="#94a3b8">
              关键动作：超时时间必须小于客户端自己的超时，否则用户先断开、你还在算。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>QPS</span>
        {[6, 10, 14, 20].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (qps === v ? ' primary' : '')} onClick={() => setQps(v)}>
            {v}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>队列上限</span>
        {[10, 50, 200].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (limit === v ? ' primary' : '')} onClick={() => setLimit(v)}>
            {v}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>超时</span>
        {[2, 5, 10].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (timeoutS === v ? ' primary' : '')} onClick={() => setTimeoutS(v)}>
            {v}s
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto', color: bad ? '#b91c1c' : undefined }}>
          成功 {(sim.okRate * 100).toFixed(0)}% · 超时 {(sim.timeoutRate * 100).toFixed(0)}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />队列深度</span>
        <span><i style={{ background: '#dc2626' }} />队列上限</span>
        <span>{sim.avgWait.toFixed(1)}s 平均等待</span>
      </div>
    </div>
  );
};

export default Qosgate;
