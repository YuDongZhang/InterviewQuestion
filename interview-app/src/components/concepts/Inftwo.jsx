import React, { useState } from 'react';
import { useInView } from './svgkit';

// 7B: 6.607B 参数；A100 80G：312 TFLOPS BF16，HBM 2039 GB/s
const P = 6.607e9;
const FLOPS = 312e12;
const BW = 2039e9;
const PREC = {
  bf16: { name: 'BF16', bytes: 2, c: '#b45309' },
  int8: { name: 'INT8', bytes: 1, c: '#2563eb' },
  int4: { name: 'INT4', bytes: 0.5, c: '#15803d' },
};

const Inftwo = ({ initialMode = 'bf16', initialBatch = 32, initialPrompt = 1000 }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);
  const [batch, setBatch] = useState(initialBatch);
  const [prompt, setPrompt] = useState(initialPrompt);

  const prec = PREC[mode] || PREC.bf16;
  const wBytes = P * prec.bytes;

  // decode：每步读一遍权重，摊到 batch 个 token
  const stepMs = wBytes / BW * 1000;                // 一步（读一遍权重）的耗时
  const perTokMs = stepMs / batch;                  // 每 token 摊销
  const bwTps = 1000 / perTokMs;                    // 带宽屋顶（tok/s）
  const fTps = FLOPS / (2 * P);                     // 算力屋顶（tok/s）
  const tps = Math.min(bwTps, fTps);
  const bStar = fTps * stepMs / 1000;               // 两个屋顶打平的 batch
  const computeBound = bwTps > fTps;

  // prefill：2·P·T FLOPs，MFU 按 50%
  const mfu = 0.5;
  const prefillMs = (2 * P * prompt) / (FLOPS * mfu) * 1000;

  // 一次请求：TTFT = prefill，之后 n 个 token 各自 1/单路速度
  const singleTok = stepMs;                          // batch=1 时每 token 6.48ms

  const X0 = 84;
  const X1 = 448;
  const Y0 = 250;
  const Y1 = 76;
  const lx = (b) => X0 + (Math.log2(b) / Math.log2(256)) * (X1 - X0);
  const MAXT = 26000;
  const ly = (t) => Y0 - Math.min(1, t / MAXT) * (Y0 - Y1);

  const path = Array.from({ length: 41 }, (_, i) => {
    const b = Math.pow(2, (i / 40) * 8);
    const v = Math.min(1000 / (stepMs / b), fTps);
    return `${i === 0 ? 'M' : 'L'}${lx(b).toFixed(1)},${ly(v).toFixed(1)}`;
  }).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">decode 吃带宽，prefill 吃算力</div>
        <div className="demo-hint">
          左边那条斜线是 decode 的带宽屋顶：每生成一个 token 都要把权重从显存读一遍，batch 翻倍＝读一遍摊给更多人，所以吞吐线性涨。
          撞到那条水平线就换成算力受限，再大也没用。切到 INT4：屋顶抬到四倍，但落点还是那条红线 —— 量化省的是带宽，不是算力。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 460" className="demo-svg" role="img" aria-label="decode 的带宽屋顶与算力屋顶">
          <defs>
            <clipPath id="it-clip"><rect x="4" y="2" width="872" height="456" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#it-clip)">
            <text x="40" y="34" fontSize="8.5" fontWeight="700" fill="#0f172a">decode 吞吐 vs batch（{prec.name}）</text>
            <text x="40" y="50" fontSize="6.8" fill="#94a3b8">纵轴 tok/s（线性），横轴 batch 每格翻倍</text>

            {[0, 5000, 10000, 15000, 20000, 25000].map((v) => (
              <g key={v}>
                <line x1={X0} y1={ly(v)} x2={X1} y2={ly(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={ly(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v / 1000}k</text>
              </g>
            ))}
            {[1, 8, 64, 256].map((b) => (
              <text key={b} x={lx(b)} y={Y0 + 12} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{b}</text>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />

            {/* 算力屋顶 */}
            <line x1={X0} y1={ly(fTps)} x2={X1} y2={ly(fTps)} stroke="#dc2626" strokeDasharray="5 3" />
            <text x={X0 + 4} y={ly(fTps) - 6} fontSize="6.8" fontWeight="700" fill="#dc2626">
              算力屋顶 {Math.round(fTps / 1000)}k tok/s
            </text>

            {/* 带宽屋顶曲线 */}
            <path d={path} fill="none" stroke={prec.c} strokeWidth="2" />
            <text x={lx(14)} y={ly(Math.min(1000 / (stepMs / 14), fTps)) - 8} fontSize="6.5" fontWeight="700" fill={prec.c}>
              带宽屋顶
            </text>

            {/* 交叉点 */}
            <line x1={lx(bStar)} y1={Y0} x2={lx(bStar)} y2={ly(fTps)} stroke="#94a3b8" strokeDasharray="3 2" />
            <circle cx={lx(bStar)} cy={ly(fTps)} r="3.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.4" />
            <text x={lx(bStar) + 5} y={ly(fTps) + 16} fontSize="6.5" fill="#475569">交点 batch≈{Math.round(bStar)}</text>

            {/* 当前点 */}
            <circle cx={lx(batch)} cy={ly(tps)} r="5" fill="#ffffff" stroke={prec.c} strokeWidth="2" />
            <text x={lx(batch)} y={ly(tps) - 10} textAnchor="middle" fontSize="7" fontWeight="700" fill={prec.c}>
              {Math.round(tps).toLocaleString()} tok/s
            </text>

            {/* 右：prefill */}
            <text x="488" y="34" fontSize="8.5" fontWeight="700" fill="#0f172a">prefill 时间 vs prompt 长度</text>
            <text x="488" y="50" fontSize="6.8" fill="#94a3b8">MFU 按 50% 算，与实际大差不差</text>

            {[200, 1000, 4000, 8000].map((t, i) => {
              const y = 78 + i * 34;
              const ms = (2 * P * t) / (FLOPS * mfu) * 1000;
              const on = t === prompt;
              return (
                <g key={t}>
                  <text x="488" y={y + 12} fontSize="7" fill={on ? '#0f172a' : '#94a3b8'} fontWeight={on ? 700 : 400}>
                    {t.toLocaleString()} token
                  </text>
                  <rect x="566" y={y + 3} width="240" height="13" rx="3" fill="#f1f5f9" />
                  <rect x="566" y={y + 3} width={Math.max(2, (ms / 1000) * 240)} height="13" rx="3" fill="#2563eb" fillOpacity={on ? 0.8 : 0.35} />
                  <text x="814" y={y + 13} fontSize="6.8" fontWeight={700} fill={on ? '#2563eb' : '#94a3b8'}>
                    {ms.toFixed(0)} ms
                  </text>
                </g>
              );
            })}
            <text x="488" y="222" fontSize="6.5" fill="#94a3b8">
              4k 的 prompt 光 prefill 就要半秒，这段是纯算力，跟并发无关
            </text>

            {/* 左下：单个请求的时间账 */}
            <rect x="40" y="268" width="392" height="164" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="288" fontSize="8" fontWeight="700" fill="#0f172a">一次请求的两段</text>
            <text x="56" y="308" fontSize="6.8" fill="#475569">
              首字延迟 = 排队 + prefill {prefillMs.toFixed(0)} ms
            </text>
            <text x="56" y="324" fontSize="6.8" fill="#475569">
              之后每 token {singleTok.toFixed(1)} ms（batch=1 时）→ 出满 200 token 再 {Math.round(singleTok * 200)} ms
            </text>
            <line x1="56" y1="336" x2="416" y2="336" stroke="#e2e8f0" />
            <text x="56" y="354" fontSize="6.8" fill="#475569">
              整条 1.6 秒里，prefill 只占 {(prefillMs / (prefillMs + singleTok * 200) * 100).toFixed(0)}%，其余全是 decode
            </text>
            <text x="56" y="374" fontSize="6.8" fill="#94a3b8">
              所以优化 decode 的吞吐（batch、量化、PagedAttention）收益远大于优化 prefill；
            </text>
            <text x="56" y="390" fontSize="6.8" fill="#94a3b8">
              优化 prefill 只在 prompt 很长、或要求首字很快时才值得。
            </text>
            <text x="56" y="414" fontSize="6.5" fill="#94a3b8">
              这就是「同样一张卡，聊天能扛 30 路、文档摘要只能扛 3 路」的原因。
            </text>

            {/* 右下：两个阶段的对比 */}
            <rect x="448" y="268" width="392" height="164" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="464" y="288" fontSize="8" fontWeight="700" fill="#0f172a">两种负载，两套优化手法</text>
            {[
              { k: 'prefill', v: '算力受限', opt: '大 batch 打包、chunked prefill', c: '#2563eb' },
              { k: 'decode', v: '带宽受限', opt: '量化权重、加并发、PagedAttention', c: '#b45309' },
            ].map((r, i) => {
              const y = 306 + i * 62;
              return (
                <g key={r.k}>
                  <rect x="464" y={y} width="360" height="50" rx="6" fill="#f8fafc" stroke="#e2e8f0" />
                  <rect x="464" y={y} width="3" height="50" rx="1.5" fill={r.c} />
                  <text x="478" y={y + 18} fontSize="7.5" fontWeight="700" fill={r.c}>{r.k}</text>
                  <text x="530" y={y + 18} fontSize="7" fill="#475569">{r.v}</text>
                  <text x="478" y={y + 36} fontSize="6.8" fill="#64748b">{r.opt}</text>
                </g>
              );
            })}
            <text x="464" y="424" fontSize="6.5" fill="#94a3b8">
              把两段塞进同一个 batch（chunked prefill）会互相拖累，vLLM 里要单独调。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>权重精度</span>
        {Object.entries(PREC).map(([k, v]) => (
          <button key={k} type="button" className={'demo-btn' + (mode === k ? ' primary' : '')} onClick={() => setMode(k)}>
            {v.name}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>batch</span>
        {[1, 8, 32, 64, 128, 256].map((b) => (
          <button key={b} type="button" className={'demo-btn' + (batch === b ? ' primary' : '')} onClick={() => setBatch(b)}>
            {b}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {Math.round(tps).toLocaleString()} tok/s {computeBound ? '· 算力受限' : '· 带宽受限'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: prec.c }} />带宽屋顶</span>
        <span><i style={{ background: '#dc2626' }} />算力屋顶</span>
        <span><i style={{ background: '#2563eb' }} />prefill 耗时</span>
      </div>
    </div>
  );
};

export default Inftwo;
