import React, { useState } from 'react';
import { useInView } from './svgkit';

const RES = [
  { id: 'r224', label: '224² · CLIP 原生', w: 224, h: 224, t: 256 },
  { id: 'r336', label: '336² · LLaVA 常用', w: 336, h: 336, t: 576 },
  { id: 'r448', label: '448²', w: 448, h: 448, t: 1024 },
  { id: 'r896', label: '896²', w: 896, h: 896, t: 4096 },
  { id: 'r1024', label: '1024²', w: 1024, h: 1024, t: 5476 },
  { id: 'r1080', label: '1080p 截图', w: 1920, h: 1080, t: 10764 },
  { id: 'r4k', label: '4K 截图', w: 3840, h: 2160, t: 42625 },
];

const STRATS = [
  {
    id: 'shrink',
    name: '整图缩到 448²',
    t: 1024,
    eff: '448 × 448',
    c: '#b45309',
    note: '便宜，但小字糊成一团',
  },
  {
    id: 'tile',
    name: '切 3×3 各缩 448²',
    t: 9216,
    eff: '1344 × 1344',
    c: '#15803d',
    note: '22% 的 token 换 62% 的分辨率',
  },
  {
    id: 'raw',
    name: '原尺寸硬喂',
    t: 42625,
    eff: '3840 × 2160',
    c: '#dc2626',
    note: '塞不进上下文，prefill 3.6 s',
  },
];

const Patchcount = ({ initialRes = 'r4k', initialStrat = 'tile' }) => {
  const [wrapRef] = useInView();
  const [rid, setRid] = useState(initialRes);
  const [sid, setSid] = useState(initialStrat);

  const cur = RES.find((r) => r.id === rid) || RES[6];
  const strat = STRATS.find((s) => s.id === sid) || STRATS[1];
  const attn = (cur.t / 256) ** 2;
  const cn = Math.round(cur.t / 1.6);

  const X0 = 186;
  const W = 356;
  const lx = (t) => X0 + ((Math.log10(t) - 2.3) / 2.45) * W;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">分辨率决定 token 数</div>
        <div className="demo-hint">
          patch 边长 14，token 数就是「宽除以 14 乘高除以 14」。选一档分辨率，看条怎么涨：从 224² 到 448² token 翻四倍，
          而注意力的成本是 token 的平方，所以翻四倍 token 等于翻 16 倍注意力。切到 4K 截图，42,625 个 token
          相当于两万六千字——一张图就把上下文吃光了。下方三种处理方式，切块是唯一在「成本」和「细节」之间都说得过去的那条。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="分辨率与视觉 token 数的关系">
          <defs>
            <clipPath id="pc-clip"><rect x="4" y="2" width="872" height="416" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pc-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">视觉 token 数（对数刻度，patch = 14）</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">条长是 token 数，右侧两列是绝对值和注意力的相对成本</text>

            <text x="600" y="58" fontSize="6.3" fill="#94a3b8">token</text>
            <text x="690" y="58" fontSize="6.3" fill="#94a3b8">注意力成本</text>

            {RES.map((r, i) => {
              const y = 64 + i * 26;
              const on = r.id === cur.id;
              const a = (r.t / 256) ** 2;
              return (
                <g key={r.id}>
                  <rect x="40" y={y} width="800" height="22" rx="4" fill={on ? '#f8fafc' : '#ffffff'} />
                  {on && <rect x="40" y={y} width="3" height="22" rx="1.5" fill="#2563eb" />}
                  <text x="50" y={y + 15} fontSize="7" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#64748b'}>{r.label}</text>
                  <rect x={X0} y={y + 6} width={Math.max(2, lx(r.t) - X0)} height="11" rx="5.5" fill={on ? '#2563eb' : '#bfdbfe'} />
                  <text x="600" y={y + 15} fontSize="7" fontWeight={on ? 700 : 400} fill={on ? '#2563eb' : '#94a3b8'}>
                    {r.t.toLocaleString()}
                  </text>
                  <text x="690" y={y + 15} fontSize="7" fill={a > 1000 ? '#dc2626' : a > 20 ? '#b45309' : '#64748b'}>
                    {a >= 10000 ? `${(a / 10000).toFixed(1)} 万×` : `${a.toFixed(0)}×`}
                  </text>
                  {r.id === 'r4k' && (
                    <text x="752" y={y + 15} fontSize="6.3" fill="#dc2626">≈ 2.6 万字</text>
                  )}
                </g>
              );
            })}

            <text x="40" y="256" fontSize="6.8" fill="#475569">
              当前这一档：{cur.t.toLocaleString()} 个 token，约等于 {cn.toLocaleString()} 个汉字；128k 上下文能放 {Math.floor(131072 / cur.t)} 张。
            </text>

            {/* 三策略 */}
            <text x="40" y="278" fontSize="7.5" fontWeight="700" fill="#0f172a">同一张 4K 图，三种处理方式</text>
            {STRATS.map((s, i) => {
              const x = 40 + i * 272;
              const on = s.id === strat.id;
              return (
                <g key={s.id}>
                  <rect x={x} y="288" width="256" height="112" rx="9" fill={on ? '#ffffff' : '#f8fafc'} stroke={on ? s.c : '#e2e8f0'} strokeWidth={on ? 1.6 : 1} />
                  <text x={x + 14} y="307" fontSize="7.5" fontWeight="700" fill={on ? s.c : '#64748b'}>{s.name}</text>

                  <text x={x + 14} y="328" fontSize="6.5" fill="#94a3b8">token</text>
                  <text x={x + 56} y="328" fontSize="8" fontWeight="700" fill={on ? '#0f172a' : '#64748b'}>{s.t.toLocaleString()}</text>

                  <text x={x + 14} y="344" fontSize="6.5" fill="#94a3b8">有效分辨率</text>
                  <text x={x + 76} y="344" fontSize="7" fill={on ? '#475569' : '#94a3b8'}>{s.eff}</text>

                  <line x1={x + 14} y1="356" x2={x + 242} y2="356" stroke="#f1f5f9" />
                  <text x={x + 14} y="372" fontSize="6.5" fill={on ? '#475569' : '#94a3b8'}>{s.note}</text>
                  <text x={x + 14} y="388" fontSize="6.5" fill={s.id === 'raw' ? '#dc2626' : s.id === 'tile' ? '#15803d' : '#b45309'}>
                    {s.id === 'raw' ? '不可行：超 32k 上下文 1.3 倍' : s.id === 'tile' ? '推荐：成本与细节的折中' : '只在图片本身很小时可用'}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>分辨率</span>
        {RES.map((r) => (
          <button key={r.id} type="button" className={'demo-btn' + (rid === r.id ? ' primary' : '')} onClick={() => setRid(r.id)}>
            {r.label.split(' · ')[0].replace(' 截图', '')}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>策略</span>
        {STRATS.map((s) => (
          <button key={s.id} type="button" className={'demo-btn' + (sid === s.id ? ' primary' : '')} onClick={() => setSid(s.id)}>
            {s.id === 'shrink' ? '整图缩' : s.id === 'tile' ? '切块' : '硬喂'}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {cur.t.toLocaleString()} token · 注意力 {attn >= 10000 ? `${(attn / 10000).toFixed(1)} 万×` : `${attn.toFixed(0)}×`}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />当前分辨率</span>
        <span><i style={{ background: '#bfdbfe' }} />其他档位</span>
        <span>token 涨 4 倍，注意力涨 16 倍 —— 这就是「放大一点看清楚」的真实代价</span>
      </div>
    </div>
  );
};

export default Patchcount;
