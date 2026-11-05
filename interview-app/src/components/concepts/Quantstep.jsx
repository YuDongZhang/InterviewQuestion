import React, { useState } from 'react';
import { useInView } from './svgkit';

const P = 6.607e9;
const BW = 2039e9;

const BITS = [
  { id: 'fp16', name: 'FP16', bits: 16, c: '#475569', note: '原样，没损失', ppl: 0 },
  { id: 'int8', name: 'INT8', bits: 8, c: '#2563eb', note: '几乎无损，工程上首选', ppl: 0.02 },
  { id: 'int4', name: 'INT4', bits: 4, c: '#b45309', note: '有代价，但通常可接受', ppl: 0.13 },
  { id: 'int3', name: 'INT3', bits: 3, c: '#dc2626', note: '明显掉点，只在极端场景用', ppl: 0.9 },
];

// 用固定种子模拟一组近似高斯的权重，做块量化，算相对 RMS 误差
const rnd = (s) => {
  let x = s >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
};

function quantErr(bits, block) {
  const R = rnd(11);
  const SAMP = 120000;
  const levels = Math.pow(2, bits) - 1;
  const buf = [];
  for (let i = 0; i < SAMP; i++) buf.push((R() + R() + R() + R() - 2) * 0.35);
  let se = 0;
  let tot = 0;
  for (let b = 0; b < SAMP; b += block) {
    const blk = buf.slice(b, b + block);
    const mx = Math.max(...blk.map(Math.abs)) || 1e-6;
    for (const v of blk) {
      const q = Math.round(((v / mx + 1) / 2) * levels);
      const dq = (q / levels) * 2 * mx - mx;
      se += (v - dq) ** 2;
      tot += v * v;
    }
  }
  return Math.sqrt(se / tot);
}

const Quantstep = ({ initialBits = 'int4', initialBlock = 64 }) => {
  const [wrapRef] = useInView();
  const [bid, setBid] = useState(initialBits);
  const [block, setBlock] = useState(initialBlock);

  const cur = BITS.find((b) => b.id === bid) || BITS[2];
  const err = quantErr(cur.bits, block);
  const wGB = (P * cur.bits) / 8 / 1e9;
  const stepMs = (wGB * 1e9) / BW * 1000;
  const tps = 1000 / stepMs;

  const X0 = 96;
  const Y0 = 236;
  const BARW = 56;
  const GAP = 96;
  const MAXT = 900;
  const ly = (v) => Y0 - (v / MAXT) * 150;

  // 块量化示意：24 个权重
  const R2 = rnd(7);
  const sample = Array.from({ length: 24 }, () => (R2() + R2() + R2() - 1.5) * 0.9);
  const mx = Math.max(...sample.map(Math.abs));
  const levels = Math.pow(2, cur.bits) - 1;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">4bit 省的是带宽，掉的是精度</div>
        <div className="demo-hint">
          decode 每步都要把权重从显存读一遍，所以权重量化直接抬升单路速度：FP16 每秒 154 个 token，INT4 能到 615。
          代价是右边那条误差曲线 —— 4bit 的量化噪声是 8bit 的十倍以上，但注意它并没有等比例变成效果损失。
          拖 group size 看：块越小，量化台阶越贴合局部，误差越小，代价是多存一份缩放系数。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="量化位宽与吞吐、误差的关系">
          <defs>
            <clipPath id="qs-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#qs-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">单路 decode 速度（带宽受限，batch=1）</text>
            <text x="40" y="48" fontSize="6.8" fill="#94a3b8">柱高 = 1000 ÷ 读一遍权重的时间；量化误差见右侧</text>

            {[0, 300, 600, 900].map((v) => (
              <g key={v}>
                <line x1={X0 - 8} y1={ly(v)} x2={X0 + 340} y2={ly(v)} stroke="#f1f5f9" />
                <text x={X0 - 14} y={ly(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{v}</text>
              </g>
            ))}
            <line x1={X0 - 8} y1={Y0} x2={X0 + 340} y2={Y0} stroke="#cbd5e1" />

            {BITS.map((b, i) => {
              const gb = (P * b.bits) / 8 / 1e9;
              const v = 1000 / ((gb * 1e9) / BW * 1000);
              const on = b.id === cur.id;
              const x = X0 + i * GAP;
              return (
                <g key={b.id}>
                  <rect
                    x={x}
                    y={ly(v)}
                    width={BARW}
                    height={Y0 - ly(v)}
                    rx="3"
                    fill={b.c}
                    fillOpacity={on ? 0.85 : 0.3}
                  />
                  <text x={x + BARW / 2} y={ly(v) - 6} textAnchor="middle" fontSize="7.5" fontWeight="700" fill={on ? b.c : '#94a3b8'}>
                    {Math.round(v)}
                  </text>
                  <text x={x + BARW / 2} y={Y0 + 14} textAnchor="middle" fontSize="7" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#94a3b8'}>
                    {b.name}
                  </text>
                  <text x={x + BARW / 2} y={Y0 + 27} textAnchor="middle" fontSize="6.3" fill="#94a3b8">
                    {gb.toFixed(1)} GB
                  </text>
                </g>
              );
            })}
            <text x={X0 + 340} y={Y0 + 46} textAnchor="end" fontSize="6.5" fill="#94a3b8">token/s</text>

            {/* 右：误差与效果 */}
            <text x="470" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">量化误差 vs 效果损失</text>
            <text x="470" y="48" fontSize="6.8" fill="#94a3b8">误差是算出来的（块大小 {block}），困惑度变化是文献里的典型值</text>

            {BITS.filter((b) => b.bits < 16).map((b, i) => {
              const e = quantErr(b.bits, block);
              const y = 66 + i * 34;
              const on = b.id === cur.id;
              return (
                <g key={b.id}>
                  <text x="470" y={y + 11} fontSize="7" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#94a3b8'}>{b.name}</text>
                  <rect x="512" y={y + 2} width="120" height="12" rx="3" fill="#f1f5f9" />
                  <rect x="512" y={y + 2} width={Math.max(1.5, (e / 0.25) * 120)} height="12" rx="3" fill={b.c} fillOpacity={on ? 0.85 : 0.3} />
                  <text x="640" y={y + 11} fontSize="6.5" fill={on ? b.c : '#94a3b8'}>
                    {e * 100 < 1 ? (e * 100).toFixed(2) : (e * 100).toFixed(1)}%
                  </text>
                  <text x="700" y={y + 11} fontSize="6.5" fill={on ? '#475569' : '#94a3b8'}>
                    困惑度 +{b.ppl.toFixed(2)}
                  </text>
                </g>
              );
            })}
            <text x="470" y="182" fontSize="6.5" fill="#94a3b8">
              误差涨 17 倍（0.55% → 9.4%），困惑度只涨 0.11 —— 量化噪声大部分被下一层平均掉了。
            </text>
            <text x="470" y="196" fontSize="6.5" fill="#94a3b8">
              真正会崩的是 3bit 以下，或者把 KV Cache 也压到 4bit 的长上下文场景。
            </text>

            {/* 块量化示意 */}
            <rect x="40" y="252" width="392" height="152" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="272" fontSize="8" fontWeight="700" fill="#0f172a">块量化：一组 24 个权重怎么变成台阶</text>
            <line x1="56" y1="324" x2="416" y2="324" stroke="#cbd5e1" />
            {sample.map((v, i) => {
              const q = Math.round(((v / mx + 1) / 2) * levels);
              const dq = (q / levels) * 2 * mx - mx;
              const x = 62 + i * 14.6;
              return (
                <g key={i}>
                  <line x1={x} y1="324" x2={x} y2={324 - (dq / mx) * 34} stroke={cur.c} strokeWidth="5" strokeOpacity="0.35" />
                  <circle cx={x} cy={324 - (v / mx) * 34} r="2.2" fill={cur.c} />
                </g>
              );
            })}
            <text x="56" y="352" fontSize="6.8" fill="#475569">
              圆点是原始权重，粗线是量化后。{Math.pow(2, cur.bits)} 个刻度分 {2 * mx.toFixed(2)} 的范围
            </text>
            <text x="56" y="368" fontSize="6.8" fill="#94a3b8">
              块越小，max-abs 越贴近局部，台阶越密；代价是每块要额外存一个缩放系数。
            </text>
            <text x="56" y="386" fontSize="6.5" fill="#94a3b8">
              这就是 GPTQ / AWQ 里 group_size=128 那一项的来历：128 是精度和体积的常用折中。
            </text>

            {/* 工程结论 */}
            <rect x="448" y="252" width="392" height="152" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="464" y="272" fontSize="8" fontWeight="700" fill="#0f172a">四种格式，各自解决什么</text>
            {[
              { k: 'GPTQ', v: '逐层用 Hessian 逆补偿误差，4bit 通用', c: '#b45309' },
              { k: 'AWQ', v: '保护 1% 的显著通道，缩放而非补偿', c: '#2563eb' },
              { k: 'GGUF', v: '文件格式，K-quants 混合位宽，CPU/端侧', c: '#15803d' },
              { k: 'FP8', v: 'Hopper 之后的原生格式，权重和 KV 都能压', c: '#7c3aed' },
            ].map((r, i) => {
              const y = 284 + i * 29;
              return (
                <g key={r.k}>
                  <rect x="464" y={y} width="3" height="22" rx="1.5" fill={r.c} />
                  <text x="476" y={y + 10} fontSize="7" fontWeight="700" fill={r.c}>{r.k}</text>
                  <text x="522" y={y + 10} fontSize="6.8" fill="#475569">{r.v}</text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>位宽</span>
        {BITS.map((b) => (
          <button key={b.id} type="button" className={'demo-btn' + (bid === b.id ? ' primary' : '')} onClick={() => setBid(b.id)}>
            {b.name}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>group</span>
        {[32, 64, 128].map((g) => (
          <button key={g} type="button" className={'demo-btn' + (block === g ? ' primary' : '')} onClick={() => setBlock(g)}>
            {g}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {wGB.toFixed(1)} GB · {Math.round(tps)} tok/s · 误差 {(err * 100).toFixed(1)}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />单路吞吐</span>
        <span><i style={{ background: cur.c }} />当前位宽</span>
        <span>{cur.note}</span>
      </div>
    </div>
  );
};

export default Quantstep;
