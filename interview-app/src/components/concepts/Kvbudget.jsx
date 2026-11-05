import React, { useState } from 'react';
import { useInView } from './svgkit';

const P = 6.607e9;
const BW = 2039e9;
const CARD = 80; // GB
const LAYERS = 32;
const HEADS = 32;
const HDIM = 128;
const RESERVE = 2; // 激活 + 框架 + 碎片

const W = {
  bf16: { name: 'BF16', gb: P * 2 / 1e9 },
  int8: { name: 'INT8', gb: P * 1 / 1e9 },
  int4: { name: 'INT4', gb: P * 0.5 / 1e9 },
};
const KV = {
  bf16: { name: 'KV BF16', bytes: 2 },
  fp8: { name: 'KV FP8', bytes: 1 },
};

const Kvbudget = ({ initialCtx = 4096, initialW = 'bf16', initialKV = 'bf16' }) => {
  const [wrapRef] = useInView();
  const [ctx, setCtx] = useState(initialCtx);
  const [wKey, setWKey] = useState(initialW);
  const [kvKey, setKvKey] = useState(initialKV);

  const wgb = (W[wKey] || W.bf16).gb;
  const kvBytes = (KV[kvKey] || KV.bf16).bytes;
  const kvTok = 2 * LAYERS * HEADS * HDIM * kvBytes; // 每 token 字节

  const free = CARD - wgb - RESERVE;
  const conc = Math.max(0, Math.floor((free * 1e9) / (kvTok * ctx)));
  // 每步要读：权重 + 全部并发序列的 KV（推理时 attention 要读完整 KV）
  const stepBytes = wgb * 1e9 + conc * ctx * kvTok;
  const stepMs = stepBytes / BW * 1000;
  const perReq = 1000 / stepMs;              // 每路 tok/s
  const agg = conc * perReq;
  const kvGB = conc * ctx * kvTok / 1e9;

  const H = 300;
  const BX = 96;
  const BW2 = 84;
  const segs = [
    { k: '权重', v: wgb, c: '#b45309' },
    { k: 'KV Cache', v: kvGB, c: '#7c3aed' },
    { k: '激活/框架', v: RESERVE, c: '#cbd5e1' },
  ];
  const used = segs.reduce((a, b) => a + b.v, 0);
  const over = used > CARD;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">KV Cache 才是并发数的天花板</div>
        <div className="demo-hint">
          一 token 的 KV 是 2 × 32 层 × 32 头 × 128 维 × 字节数 = 512 KB（BF16）。一条 4k 上下文的会话就是 2.1 GB，
          80G 卡扣掉权重只剩 64 GB，刚好 30 路。把上下文拉到 32k，同样一张卡只装得下 3 路。
          注意右边：并发越多，每步要读的 KV 也越多，单路速度会跟着掉 —— 吞吐涨、延迟跌，这是同一笔带宽的两面。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="显存账本与并发数">
          <defs>
            <clipPath id="kb-clip"><rect x="4" y="2" width="872" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#kb-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">A100 80G 里装了什么</text>

            {/* 纵向显存条 */}
            <rect x={BX} y="48" width={BW2} height={H} rx="6" fill="#f1f5f9" stroke="#e2e8f0" />
            {(() => {
              let acc = 0;
              return segs.map((s) => {
                const h = (s.v / CARD) * H;
                const y = 48 + H - acc - h;
                acc += h;
                return (
                  <g key={s.k}>
                    <rect x={BX} y={y} width={BW2} height={Math.max(0, h)} fill={s.c} fillOpacity="0.85" />
                    {h > 14 && (
                      <text x={BX + BW2 / 2} y={y + h / 2 + 2.5} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff">
                        {s.v.toFixed(1)}
                      </text>
                    )}
                  </g>
                );
              });
            })()}
            {over && (
              <rect x={BX} y="44" width={BW2} height={H + 8} rx="6" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 2" />
            )}
            <text x={BX + BW2 / 2} y={48 + H + 16} textAnchor="middle" fontSize="7" fontWeight="700" fill={over ? '#dc2626' : '#0f172a'}>
              {used.toFixed(1)} / 80 GB
            </text>

            {/* 分项读数 */}
            {segs.map((s, i) => (
              <g key={s.k}>
                <rect x="200" y={62 + i * 34} width="10" height="10" rx="2" fill={s.c} fillOpacity="0.85" />
                <text x="218" y={71 + i * 34} fontSize="7.5" fill="#0f172a">{s.k}</text>
                <text x="330" y={71 + i * 34} textAnchor="end" fontSize="7.5" fontWeight="700" fill={s.c}>
                  {s.v.toFixed(1)} GB
                </text>
              </g>
            ))}
            <text x="200" y="182" fontSize="6.8" fill="#64748b">
              每 token KV = 2 × {LAYERS} × {HEADS} × {HDIM} × {kvBytes} B = {(kvTok / 1024).toFixed(0)} KB
            </text>
            <text x="200" y="198" fontSize="6.8" fill="#64748b">
              一条 {ctx.toLocaleString()} token 的会话 = {((kvTok * ctx) / 1e9).toFixed(2)} GB
            </text>
            <text x="200" y="214" fontSize="6.8" fill="#64748b">
              扣掉权重和预留，还能放下 {conc} 条
            </text>

            {/* 结论卡 */}
            <rect x="200" y="232" width="164" height="116" rx="8" fill={over ? '#fef2f2' : '#f0fdf4'} stroke={over ? '#fecaca' : '#bbf7d0'} />
            <text x="214" y="252" fontSize="6.8" fill="#64748b">并发上限</text>
            <text x="214" y="282" fontSize="24" fontWeight="700" fill={over ? '#b91c1c' : '#15803d'}>{conc}</text>
            <text x="214" y="300" fontSize="6.5" fill="#64748b">路</text>
            <text x="214" y="322" fontSize="6.5" fill="#94a3b8">{over ? '装不下，只能排队' : `每路 ${perReq.toFixed(0)} tok/s`}</text>
            <text x="214" y="336" fontSize="6.5" fill="#94a3b8">聚合 {Math.round(agg).toLocaleString()} tok/s</text>

            {/* 右：带宽再分配 */}
            <text x="452" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">每一步的带宽都花在哪</text>
            <text x="452" y="50" fontSize="6.8" fill="#94a3b8">一步生成 {conc} 个 token，要读权重一次 + 所有序列的 KV</text>

            {[
              { k: '读权重', v: wgb, c: '#b45309' },
              { k: '读 KV', v: conc * ctx * kvTok / 1e9, c: '#7c3aed' },
            ].map((r, i) => {
              const tot = wgb + conc * ctx * kvTok / 1e9;
              const y = 74 + i * 40;
              return (
                <g key={r.k}>
                  <text x="452" y={y + 12} fontSize="7" fill="#475569">{r.k}</text>
                  <rect x="512" y={y + 3} width="300" height="14" rx="3" fill="#f1f5f9" />
                  <rect x="512" y={y + 3} width={Math.max(2, (r.v / tot) * 300)} height="14" rx="3" fill={r.c} fillOpacity="0.8" />
                  <text x="820" y={y + 13} fontSize="6.8" fontWeight="700" fill={r.c}>{r.v.toFixed(1)} GB</text>
                </g>
              );
            })}
            <text x="452" y="166" fontSize="7" fill="#0f172a" fontWeight="700">
              一步 {stepMs.toFixed(1)} ms → 每路 {perReq.toFixed(0)} tok/s
            </text>
            <text x="452" y="182" fontSize="6.5" fill="#94a3b8">
              {stepMs.toFixed(1)} ms 是这一步的整体耗时，{conc} 路同时前进，所以聚合是 {Math.round(agg).toLocaleString()} tok/s
            </text>

            {/* 三档对照 */}
            <rect x="452" y="200" width="392" height="148" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="466" y="220" fontSize="8" fontWeight="700" fill="#0f172a">同样 80G，不同配法的并发数（目标 4k 上下文）</text>
            {[
              { n: 'BF16 权重 + BF16 KV', c: Math.floor((80 - 13.2 - 2) * 1e9 / (524288 * 4096)), c2: '#b45309' },
              { n: 'INT8 权重 + BF16 KV', c: Math.floor((80 - 6.6 - 2) * 1e9 / (524288 * 4096)), c2: '#2563eb' },
              { n: 'INT4 权重 + FP8 KV', c: Math.floor((80 - 3.3 - 2) * 1e9 / (262144 * 4096)), c2: '#15803d' },
            ].map((r, i) => {
              const y = 232 + i * 34;
              return (
                <g key={r.n}>
                  <text x="466" y={y + 12} fontSize="7" fill="#475569">{r.n}</text>
                  <rect x="640" y={y + 4} width="120" height="12" rx="3" fill="#f1f5f9" />
                  <rect x="640" y={y + 4} width={(r.c / 136) * 120} height="12" rx="3" fill={r.c2} fillOpacity="0.75" />
                  <text x="830" y={y + 13} textAnchor="end" fontSize="7" fontWeight="700" fill={r.c2}>{r.c} 路</text>
                </g>
              );
            })}
            <text x="466" y="340" fontSize="6.5" fill="#94a3b8">
              KV 从 BF16 降到 FP8 等于并发翻倍，比量化权重还划算 —— 权重只占 13 GB，KV 能占 60 GB。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>权重</span>
        {Object.entries(W).map(([k, v]) => (
          <button key={k} type="button" className={'demo-btn' + (wKey === k ? ' primary' : '')} onClick={() => setWKey(k)}>
            {v.name}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>KV</span>
        {Object.entries(KV).map(([k, v]) => (
          <button key={k} type="button" className={'demo-btn' + (kvKey === k ? ' primary' : '')} onClick={() => setKvKey(k)}>
            {v.name}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>上下文</span>
        {[2048, 4096, 8192, 32768].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (ctx === v ? ' primary' : '')} onClick={() => setCtx(v)}>
            {v >= 1024 ? `${v / 1024}k` : v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {conc} 路 · {Math.round(agg).toLocaleString()} tok/s
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />权重</span>
        <span><i style={{ background: '#7c3aed' }} />KV Cache</span>
        <span><i style={{ background: '#cbd5e1' }} />激活/框架</span>
      </div>
    </div>
  );
};

export default Kvbudget;
