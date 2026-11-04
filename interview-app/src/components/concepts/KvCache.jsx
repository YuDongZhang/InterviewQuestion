import React, { useState } from 'react';
import { useInView } from './svgkit';

// 一个 7B 模型：32 层、32 个头、每头 128 维、fp16。每 token 的 KV 就是这么多
const LAYERS = 32;
const HEADS = 32;
const DIM = 128;
const BYTES = 2;
const perTokenKB = (heads) => (LAYERS * 2 * heads * DIM * BYTES) / 1024;

const MODES = [
  { key: 'mha', name: 'MHA 32 个头各自存', heads: 32, color: '#b45309', short: 'MHA' },
  { key: 'gqa', name: 'GQA 存 8 组', heads: 8, color: '#1d4ed8', short: 'GQA 8' },
  { key: 'mqa', name: 'MQA 只存 1 份', heads: 1, color: '#0f766e', short: 'MQA 1' },
];

const LENS = [
  { key: 4096, label: '4k' },
  { key: 32768, label: '32k' },
  { key: 131072, label: '128k' },
];

const KvCache = ({ initialLen = 32768, initialMode = 'gqa' }) => {
  const [wrapRef] = useInView();
  const [len, setLen] = useState(initialLen);
  const [mode, setMode] = useState(initialMode);

  const YMAX = 72;
  const CY0 = 128;
  const CY1 = 344;
  const sy = (gb) => CY1 - (Math.min(gb, YMAX) / YMAX) * (CY1 - CY0);

  const groupW = 132;
  const barW = 34;

  const pick = MODES.find((m) => m.key === mode);
  const gbOf = (heads, l) => (perTokenKB(heads) * l) / 1e6;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">上下文越长，显存去哪儿了</div>
        <div className="demo-hint">
          生成每个 token 时，K 和 V 都要留着给后面用 —— 这就是 KV Cache。按 7B 模型的配置（32 层、32 头、128 维、fp16）算，
          每个 token 就要 512KB。128k 上下文时，光这一条请求的缓存就 68.7GB，比模型权重本身还大。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 480" className="demo-svg" role="img" aria-label="不同注意力方案下 KV cache 显存占用">
          <defs>
            <clipPath id="kv-clip"><rect x="8" y="6" width="864" height="468" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#kv-clip)">
            <text x="40" y="66" fontSize="10" fill="#94a3b8">
              一个 7B 模型、单条请求的 KV Cache 显存（GB）。模型权重本身只有 14GB（fp16）
            </text>

            {/* 网格 */}
            {[0, 20, 40, 60].map((g) => (
              <g key={g}>
                <line x1="96" y1={sy(g)} x2="520" y2={sy(g)} stroke="#f1f5f9" />
                <text x="88" y={sy(g) + 3.5} textAnchor="end" fontSize="9" fill="#94a3b8">{g}</text>
              </g>
            ))}
            <line x1="96" y1={CY1} x2="520" y2={CY1} stroke="#cbd5e1" />

            {LENS.map((L, li) => {
              const gx = 116 + li * groupW;
              const on = L.key === len;
              return (
                <g key={L.key}>
                  {on ? <rect x={gx - 12} y={CY0 - 20} width={groupW - 6} height={CY1 - CY0 + 24} rx="6" fill="#f8fafc" /> : null}
                  {MODES.map((m, mi) => {
                    const gb = gbOf(m.heads, L.key);
                    const x = gx + mi * (barW + 4);
                    const y = sy(gb);
                    return (
                      <g key={m.key}>
                        <rect x={x} y={y} width={barW} height={CY1 - y} rx="3" fill={m.color} fillOpacity={on ? 0.9 : 0.32} />
                        <text x={x + barW / 2} y={y - 5} textAnchor="middle" fontSize="8.5" fill={m.color} fontWeight={on ? 700 : 400} opacity={on ? 1 : 0.55}>
                          {gb < 1 ? gb.toFixed(2) : gb.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                  <text x={gx + 52} y={CY1 + 17} textAnchor="middle" fontSize="10" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#94a3b8'}>
                    {L.label} tokens
                  </text>
                </g>
              );
            })}

            <text x="40" y="394" fontSize="9" fill="#64748b">
              每 token 的缓存 = 2（K 和 V）× 层数 × 头数 × 头维 × 字节数　→　MHA 512KB · GQA 128KB · MQA 16KB
            </text>

            {/* 右侧：计算量 */}
            <rect x="566" y="86" width="274" height="242" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="582" y="110" fontSize="10.5" fontWeight="700" fill="#0f172a">
              不带缓存会重复算什么
            </text>
            <text x="582" y="130" fontSize="9.5" fill="#475569">
              生成第 n 个 token 时，前面的键值必须重算一遍：
            </text>

            {[
              { name: '无缓存：累计 n(n+1)/2 次', v: (len * (len + 1)) / 2, c: '#b45309' },
              { name: '有缓存：累计 n 次', v: len, c: '#0f766e' },
            ].map((it, i) => {
              const y = 148 + i * 52;
              const w = (Math.log10(it.v) / Math.log10((len * (len + 1)) / 2)) * 230;
              return (
                <g key={it.name}>
                  <text x="582" y={y} fontSize="9" fill="#64748b">{it.name}</text>
                  <rect x="582" y={y + 7} width={Math.max(3, w)} height="13" rx="3" fill={it.c} fillOpacity="0.85" />
                  <text x="582" y={y + 36} fontSize="9.5" fontWeight="700" fill={it.c}>
                    {it.v >= 1e6 ? `${(it.v / 1e6).toFixed(1)}M` : `${(it.v / 1e3).toFixed(1)}k`} 次键值计算
                  </text>
                </g>
              );
            })}
            <text x="582" y="262" fontSize="9" fill="#94a3b8">
              这就是「首 token 慢、后续吐字快」的原因：
            </text>
            <text x="582" y="278" fontSize="9" fill="#94a3b8">
              prefill 一次性把所有 K/V 算好写进缓存，
            </text>
            <text x="582" y="294" fontSize="9" fill="#94a3b8">
              decode 每步只算 1 个新 token。
            </text>

            <line x1="40" y1="408" x2="840" y2="408" stroke="#e2e8f0" />
            <rect x="40" y="418" width="800" height="46" rx="7" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="436" fontSize="9.5" fill="#1e40af" fontWeight="600">
              显存账：128k 上下文、GQA 8 组时约 17GB，一张 24GB 卡勉强放一条；MHA 要 68.7GB，得四张卡。
            </text>
            <text x="54" y="454" fontSize="9.5" fill="#1e40af">
              所以长上下文的第一道门槛不是「能不能算」，是「放不放得下」—— GQA / MLA / 分页注意力都是在省这笔钱。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {LENS.map((L) => (
          <button key={L.key} type="button" className={'demo-btn' + (L.key === len ? ' primary' : '')} onClick={() => setLen(L.key)}>
            {L.label}
          </button>
        ))}
        {MODES.map((m) => (
          <button key={m.key} type="button" className={'demo-btn' + (m.key === mode ? ' primary' : '')} onClick={() => setMode(m.key)}>
            {m.short}
          </button>
        ))}
        <span className="demo-readout">
          {LENS.find((l) => l.key === len).label} · {pick.short} · 单条请求 <b>{gbOf(pick.heads, len).toFixed(1)} GB</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          每 token <b>{(perTokenKB(pick.heads) / 1024).toFixed(2)} MB</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />MHA：每个头各存一份</span>
        <span><i style={{ background: '#1d4ed8' }} />GQA：8 个头共享一组</span>
        <span><i style={{ background: '#0f766e' }} />MQA：全部共享一组</span>
        <span>省显存的代价是表达力，GQA 是目前的折中点</span>
      </div>
    </div>
  );
};

export default KvCache;
