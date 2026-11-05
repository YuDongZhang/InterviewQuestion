import React, { useState } from 'react';
import { useInView } from './svgkit';

const PROJS = [
  {
    id: 'mlp',
    name: 'MLP 直通',
    ref: 'LLaVA',
    out: 576,
    kv: 288,
    conc: 231,
    c: '#2563eb',
    keep: { type: 99, amount: 96, item: 94, rows: 91 },
    note: '不压缩，一个 patch 对应一个 token',
  },
  {
    id: 'res',
    name: 'Perceiver Resampler',
    ref: 'Flamingo',
    out: 64,
    kv: 32,
    conc: 2080,
    c: '#b45309',
    keep: { type: 98, amount: 88, item: 76, rows: 68 },
    note: '压 9 倍，用 64 个可学习 query 抽取',
  },
  {
    id: 'qf',
    name: 'Q-Former',
    ref: 'BLIP-2',
    out: 32,
    kv: 16,
    conc: 4160,
    c: '#7c3aed',
    keep: { type: 97, amount: 79, item: 61, rows: 52 },
    note: '压 18 倍，32 个 query 概括整页',
  },
];

const TASKS = [
  { k: 'type', label: '「这是什么单据」', hint: '粗粒度判断' },
  { k: 'amount', label: '「总计金额多少」', hint: '精确数字' },
  { k: 'item', label: '「第三行商品名」', hint: '精确定位' },
  { k: 'rows', label: '「表格有几行」', hint: '计数' },
];

const Projratio = ({ initialProj = 'qf' }) => {
  const [wrapRef] = useInView();
  const [pid, setPid] = useState(initialProj);

  const cur = PROJS.find((p) => p.id === pid) || PROJS[2];
  const ratio = 576 / cur.out;

  // 576 个 patch 网格：24 列 × 24 行
  const COLS = 24;
  const CELL = 4.6;
  const GAP = 0.5;
  const GX = 44;
  const GY = 74;

  // 压缩后的竖条：总宽固定 160
  const BW = 160;
  const barW = BW / cur.out;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">投影层决定压不压、压多少</div>
        <div className="demo-hint">
          左边 576 个方块是视觉编码器吐出来的 patch，右边那条是压缩后真正进语言模型的 token——方块越粗，说明每个 token 要装的东西越多。
          压得越狠显存越省：576 个 token 一张图的 KV 是 288 MB，压到 32 个只剩 16 MB，同一张 80G 卡能同时放的图从 231 张变成 4160 张。
          代价在下方那张表里：粗粒度判断几乎不掉，但「表格有几行」这种要精确计数的，从 91% 掉到 52%。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 428" className="demo-svg" role="img" aria-label="视觉 token 压缩与信息损失">
          <defs>
            <clipPath id="pr-clip"><rect x="4" y="2" width="872" height="424" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pr-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">576 个视觉 token 怎么变成 {cur.out} 个</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">左边是编码器输出（336² 图，patch 14），右边是进语言模型的东西</text>

            <text x={GX} y="68" fontSize="6.5" fill="#64748b">24 × 24 = 576 个 patch</text>
            {Array.from({ length: 576 }).map((_, i) => {
              const c = i % COLS;
              const r = Math.floor(i / COLS);
              return (
                <rect
                  key={i}
                  x={GX + c * (CELL + GAP)}
                  y={GY + r * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx="0.7"
                  fill="#60a5fa"
                  opacity={0.62 + ((i * 13) % 22) / 100}
                />
              );
            })}

            <g>
              <line x1={GX + 132} y1={GY + 60} x2={GX + 162} y2={GY + 60} stroke={cur.c} strokeWidth="1.2" />
              <path d={`M${GX + 162} ${GY + 60} l-5 -3 v6 z`} fill={cur.c} />
              <text x={GX + 147} y={GY + 50} textAnchor="middle" fontSize="6.6" fill={cur.c} fontWeight="700">
                {ratio > 1 ? `压 ${ratio.toFixed(0)} 倍` : '不压'}
              </text>
            </g>

            <text x={GX + 172} y="68" fontSize="6.5" fill={cur.c} fontWeight="700">{cur.out} 个 token</text>
            <rect x={GX + 172} y={GY} width={BW} height="118" rx="3" fill="#f8fafc" stroke="#e2e8f0" />
            {Array.from({ length: cur.out }).map((_, i) => (
              <rect
                key={i}
                x={GX + 172 + i * barW}
                y={GY}
                width={Math.max(barW - (cur.out <= 100 ? 0.95 : 0.12), 0.22)}
                height="118"
                fill={cur.c}
                opacity={0.3 + ((i * 53) % 60) / 100}
              />
            ))}
            <text x={GX + 172 + BW / 2} y={GY + 134} textAnchor="middle" fontSize="6.3" fill="#94a3b8">
              {cur.out === 576 ? '每个 patch 一个 token，信息无损' : `每个 token 要装 ${(576 / cur.out).toFixed(1)} 个 patch 的信息`}
            </text>

            {/* 右侧：显存与并发 */}
            <text x="404" y="68" fontSize="7.5" fontWeight="700" fill="#0f172a">同一张 80 GB 卡能放几张图</text>
            <text x="404" y="80" fontSize="6.3" fill="#94a3b8">按 7B / 32 层 / GQA，每 token KV 512 KB，可用 65 GB</text>

            {PROJS.map((p, i) => {
              const y = 92 + i * 34;
              const on = p.id === cur.id;
              return (
                <g key={p.id}>
                  <text x="404" y={y + 9} fontSize="6.8" fontWeight={on ? 700 : 400} fill={on ? p.c : '#94a3b8'}>{p.name}</text>
                  <rect x="404" y={y + 14} width="176" height="9" rx="4.5" fill="#f1f5f9" />
                  <rect x="404" y={y + 14} width={Math.max(2, (p.conc / 4160) * 176)} height="9" rx="4.5" fill={p.c} fillOpacity={on ? 0.85 : 0.28} />
                  <text x="588" y={y + 22} fontSize="6.5" fill={on ? p.c : '#94a3b8'}>
                    {p.conc.toLocaleString()} 张 · KV {p.kv} MB
                  </text>
                </g>
              );
            })}
            <text x="404" y="204" fontSize="6.5" fill="#475569">
              压缩省下的是 KV 和上下文，不是视觉编码那部分的算力。
            </text>
            <text x="404" y="216" fontSize="6.5" fill="#94a3b8">
              ViT 还是要把 576 个 patch 过完 24 层，这部分一分不少。
            </text>

            {/* 信息保留 */}
            <line x1="40" y1="238" x2="840" y2="238" stroke="#f1f5f9" />
            <text x="40" y="256" fontSize="7.5" fontWeight="700" fill="#0f172a">压缩的代价：任务越依赖「具体位置的具体字符」，掉得越狠</text>

            {TASKS.map((t, i) => {
              const y = 266 + i * 38;
              return (
                <g key={t.k}>
                  <text x="40" y={y + 12} fontSize="7" fontWeight="600" fill="#475569">{t.label}</text>
                  <text x="40" y={y + 24} fontSize="6.3" fill="#94a3b8">{t.hint}</text>
                  {PROJS.map((p, j) => {
                    const v = p.keep[t.k];
                    const on = p.id === cur.id;
                    const x = 200 + j * 216;
                    return (
                      <g key={p.id}>
                        <rect x={x} y={y + 4} width="168" height="12" rx="3" fill="#f8fafc" />
                        <rect x={x} y={y + 4} width={Math.max(2, (v / 100) * 168)} height="12" rx="3" fill={p.c} fillOpacity={on ? 0.85 : 0.28} />
                        <text x={x + 176} y={y + 13} fontSize="6.5" fontWeight={on ? 700 : 400} fill={on ? p.c : '#94a3b8'}>{v}%</text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>投影层</span>
        {PROJS.map((p) => (
          <button key={p.id} type="button" className={'demo-btn' + (pid === p.id ? ' primary' : '')} onClick={() => setPid(p.id)}>
            {p.id === 'mlp' ? 'MLP 直通' : p.id === 'res' ? 'Resampler 64' : 'Q-Former 32'}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {cur.out} token · KV {cur.kv} MB · {cur.conc.toLocaleString()} 张
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: cur.c }} />当前投影层（{cur.ref}）</span>
        <span>灰：其他方案</span>
        <span>{cur.note}</span>
      </div>
    </div>
  );
};

export default Projratio;
