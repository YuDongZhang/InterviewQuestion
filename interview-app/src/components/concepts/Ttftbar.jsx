import React, { useState } from 'react';
import { useInView } from './svgkit';

const P = 6.607e9;
const FLOPS = 312e12;
const BW = 2039e9;
const MFU = 0.5;
const STEP_MS = (6.607e9 * 2) / BW * 1000; // decode 一步 ≈ 6.48ms
const CAP = 12; // 这张卡在 4k 上下文下大约 12 QPS 的处理能力
const NET_MS = 30;

const Ttftbar = ({ initialQps = 6, initialPrompt = 1000 }) => {
  const [wrapRef] = useInView();
  const [qps, setQps] = useState(initialQps);
  const [prompt, setPrompt] = useState(initialPrompt);

  const prefillMs = ((2 * P * prompt) / (FLOPS * MFU)) * 1000;
  const rho = Math.min(0.985, qps / CAP);
  const queueMs = (rho / (1 - rho)) * 150; // M/M/1，单请求占用按 150ms 计
  const firstTokMs = STEP_MS * 1.6;          // 首 token 还要走一遍采样与调度开销
  const ttft = NET_MS + queueMs + prefillMs + firstTokMs;
  const outTok = 200;
  const total = ttft + outTok * STEP_MS;

  const X0 = 92;
  const X1 = 440;
  const px = (v) => X0 + (v / 1) * (X1 - X0);
  const Y0 = 268;
  const Y1 = 180;
  const MAXMS = 4000;
  const py = (v) => Y0 - (Math.min(v, MAXMS) / MAXMS) * (Y0 - Y1);

  const curve = Array.from({ length: 60 }, (_, i) => {
    const r = 0.02 + (i / 59) * 0.96;
    const q = (r / (1 - r)) * 150;
    const t = NET_MS + q + prefillMs + firstTokMs;
    return `${i === 0 ? 'M' : 'L'}${(X0 + r * (X1 - X0)).toFixed(1)},${py(t).toFixed(1)}`;
  }).join(' ');

  const parts = [
    { k: '网络', v: NET_MS, c: '#94a3b8' },
    { k: '排队', v: queueMs, c: '#dc2626' },
    { k: 'prefill', v: prefillMs, c: '#2563eb' },
    { k: '首 token', v: firstTokMs, c: '#7c3aed' },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">首字延迟里，排队往往比算得快慢更致命</div>
        <div className="demo-hint">
          一个 1000 token 的 prompt，prefill 只要 85 ms，但 QPS 爬到 9（利用率 75%）时排队就吃掉 450 ms ——
          用户感知的「卡」几乎全是排队，不是算力。看右边那条曲线：利用率过了 80% 就陡起来，
          这是排队论决定的，不是代码写得烂。所以线上限流阈值要卡在 70% 附近，而不是等到打满。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="首 token 延迟的组成">
          <defs>
            <clipPath id="tb-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#tb-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">TTFT 的四个来源（{qps} QPS，prompt {prompt}）</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">QPS 6 = 这张卡处理能力的 50%；排队按 M/M/1 估</text>

            {/* 横向堆叠条 */}
            {(() => {
              const scale = 400 / Math.max(ttft, 400);
              let acc = 0;
              return parts.map((p, i) => {
                const w = p.v * scale;
                const x = 60 + acc;
                acc += w;
                return (
                  <g key={p.k}>
                    <rect x={x} y="70" width={Math.max(1, w)} height="34" rx={i === 0 ? 4 : 0} fill={p.c} fillOpacity="0.85" />
                    {w > 34 && (
                      <text x={x + w / 2} y="91" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff">
                        {p.v.toFixed(0)}
                      </text>
                    )}
                  </g>
                );
              });
            })()}
            <text x="60" y="120" fontSize="7" fontWeight="700" fill="#0f172a">
              TTFT ≈ {ttft.toFixed(0)} ms
            </text>
            <text x="170" y="120" fontSize="6.8" fill="#64748b">
              其中排队 {queueMs.toFixed(0)} ms（占 {(queueMs / ttft * 100).toFixed(0)}%）
            </text>
            <text x="60" y="136" fontSize="6.5" fill="#94a3b8">
              出满 {outTok} token 的总时长 {(total / 1000).toFixed(2)} s，首字只占 {(ttft / total * 100).toFixed(0)}%
            </text>

            {/* 曲线 */}
            <text x="40" y="168" fontSize="8.5" fontWeight="700" fill="#0f172a">TTFT vs 利用率</text>
            {[0, 1000, 2000, 3000, 4000].map((v) => (
              <g key={v}>
                <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v / 1000}s</text>
              </g>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
            <path d={curve} fill="none" stroke="#dc2626" strokeWidth="2" />
            {[0.5, 0.7, 0.8, 0.9].map((r) => (
              <text key={r} x={X0 + r * (X1 - X0)} y={Y0 + 12} textAnchor="middle" fontSize="6.3" fill="#94a3b8">
                {(r * 100).toFixed(0)}%
              </text>
            ))}
            <line x1={X0 + 0.7 * (X1 - X0)} y1={Y1} x2={X0 + 0.7 * (X1 - X0)} y2={Y0} stroke="#15803d" strokeDasharray="3 2" />
            <text x={X0 + 0.7 * (X1 - X0) + 4} y={Y1 + 12} fontSize="6.3" fill="#15803d">限流阈值 70%</text>
            <circle cx={px(rho)} cy={py(ttft)} r="4.5" fill="#ffffff" stroke="#dc2626" strokeWidth="2" />
            <text x={px(rho)} y={py(ttft) - 9} textAnchor="middle" fontSize="7" fontWeight="700" fill="#dc2626">
              {ttft.toFixed(0)} ms
            </text>

            {/* 右下：三档对照 */}
            <rect x="470" y="60" width="370" height="120" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="486" y="80" fontSize="7.5" fontWeight="700" fill="#0f172a">四个来源，各能怎么压</text>
            {[
              { k: '排队', how: '限流、扩副本、把长 prompt 拆开', c: '#dc2626' },
              { k: 'prefill', how: 'chunked prefill、前缀缓存、缩上下文', c: '#2563eb' },
              { k: '首 token', how: '少采样几个候选、别在首字前做后处理', c: '#7c3aed' },
              { k: '网络', how: '同机房、CDN 到边缘、早建连', c: '#94a3b8' },
            ].map((r, i) => {
              const y = 92 + i * 24;
              return (
                <g key={r.k}>
                  <rect x="486" y={y} width="2.5" height="18" rx="1.2" fill={r.c} />
                  <text x="496" y={y + 9} fontSize="6.8" fontWeight="700" fill={r.c}>{r.k}</text>
                  <text x="540" y={y + 9} fontSize="6.5" fill="#475569">{r.how}</text>
                </g>
              );
            })}

            {/* 右下：一个反例 */}
            <rect x="470" y="196" width="370" height="96" rx="8" fill="#fef2f2" stroke="#fecaca" />
            <text x="486" y="216" fontSize="7.5" fontWeight="700" fill="#b91c1c">流式的两个坑</text>
            <text x="486" y="234" fontSize="6.5" fill="#475569">· 别攒满一整段再发：SSE 每 token 推一次，用户感知的是首字</text>
            <text x="486" y="250" fontSize="6.5" fill="#475569">· 中间层别做缓冲：网关、负载均衡、日志代理都可能攒包</text>
            <text x="486" y="266" fontSize="6.5" fill="#475569">· 前端渲染跟不上时，看起来等于没流式（一次渲染整段）</text>
            <text x="486" y="284" fontSize="6.3" fill="#94a3b8">实测法：客户端打时间戳，别信服务端日志里的「首 token 时间」。</text>

            {/* 左下：不同 prompt 的 prefill 占比 */}
            <rect x="40" y="288" width="400" height="108" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="306" fontSize="7.5" fontWeight="700" fill="#0f172a">prompt 越长，prefill 越是主角</text>
            {[200, 1000, 4000].map((t, i) => {
              const pf = ((2 * P * t) / (FLOPS * MFU)) * 1000;
              const y = 316 + i * 24;
              return (
                <g key={t}>
                  <text x="56" y={y + 9} fontSize="6.8" fill={t === prompt ? '#2563eb' : '#64748b'} fontWeight={t === prompt ? 700 : 400}>
                    {t}
                  </text>
                  <rect x="96" y={y} width="240" height="12" rx="3" fill="#e2e8f0" />
                  <rect x="96" y={y} width={Math.max(2, Math.min(240, (pf / 700) * 240))} height="12" rx="3" fill="#2563eb" fillOpacity={t === prompt ? 0.8 : 0.35} />
                  <text x="346" y={y + 9} fontSize="6.3" fill="#64748b">{pf.toFixed(0)} ms</text>
                </g>
              );
            })}
            <text x="56" y="386" fontSize="6.3" fill="#94a3b8">4k 的 prefill 是 8k 卡跑 0.7 秒；这时排队反而是次要项，先砍上下文。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>QPS</span>
        {[2, 6, 9, 11].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (qps === v ? ' primary' : '')} onClick={() => setQps(v)}>
            {v}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>prompt</span>
        {[200, 1000, 4000].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (prompt === v ? ' primary' : '')} onClick={() => setPrompt(v)}>
            {v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          TTFT {ttft.toFixed(0)} ms · 总时长 {(total / 1000).toFixed(2)} s
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#94a3b8' }} />网络</span>
        <span><i style={{ background: '#dc2626' }} />排队</span>
        <span><i style={{ background: '#2563eb' }} />prefill</span>
        <span><i style={{ background: '#7c3aed' }} />首 token</span>
      </div>
    </div>
  );
};

export default Ttftbar;
