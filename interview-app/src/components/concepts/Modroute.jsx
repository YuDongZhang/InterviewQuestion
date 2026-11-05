import React, { useState } from 'react';
import { useInView } from './svgkit';

const ROUTES = [
  {
    id: 'dual',
    name: '双塔',
    sub: 'CLIP 类',
    c: '#2563eb',
    per: 1e-6,
    base: 5,
    off: true,
    steps: ['100 万张图', '离线编码成向量', '在线只编码 query 再点积', '按相似度排序'],
    verdict: '能离线预算，检索首选',
    detail: [
      '双塔把整张图压成一个向量，所以它能离线算、能进向量库、能做 ANN 检索 —— 代价是它只会算「整体像不像」，',
      '答不出「图里左边红色的杯子里有多少水」。它给的是一个可排序的分数，不是一段解释。',
    ],
  },
  {
    id: 'fused',
    name: '融合编码器',
    sub: 'LLaVA 类',
    c: '#b45309',
    per: 2.5,
    base: 0,
    off: false,
    steps: ['100 万张图', '每句 query 都要重算', '100 万次联合前向', '直接出分数'],
    verdict: '能答关系问题，但不可检索',
    detail: [
      '融合编码器把图和字放进同一序列，能答「左边」「红色」「多少」这类关系问题；但图向量依赖具体那句 query，',
      '换一句就要全部重算，所以它做不了检索 —— 只能做重排，或者对最后几张图做生成。',
    ],
  },
  {
    id: 'early',
    name: '早期融合',
    sub: '原生多模态',
    c: '#7c3aed',
    per: 3.2,
    base: 0,
    off: false,
    steps: ['多模态原图', '第一层就混在一起', '跨模态互相印证', '直接出结果'],
    verdict: '效果上限最高，成本也最高',
    detail: [
      '早期融合让模态之间互相印证注意力，跨模态推理更强，但序列更长、成本更高；而且它也没有让图向量变得',
      '可以离线预算 —— 它买的是效果上限，不是更低的成本。判断要不要用它，看任务是否需要跨模态互相验证。',
    ],
  },
];

const NS = [1e3, 1e4, 1e5, 1e6];
const NLABEL = ['1 千', '1 万', '10 万', '100 万'];

const fmtMs = (ms) => {
  if (ms < 0.001) return `${(ms * 1e6).toFixed(0)} 纳秒`;
  if (ms < 1) return `${(ms * 1000).toFixed(0)} 微秒`;
  if (ms < 1000) return `${ms.toFixed(ms < 10 ? 1 : 0)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} 秒`;
  return `${(ms / 60000).toFixed(1)} 分钟`;
};

const fmtRatio = (r) => {
  if (r < 1.05) return '基准';
  if (r >= 10000) return `${(r / 10000).toFixed(0)} 万倍`;
  if (r >= 1000) return `${(r / 1000).toFixed(0)} 千倍`;
  return `${r.toFixed(0)} 倍`;
};

const Modroute = ({ initialRoute = 'dual', initialN = 3 }) => {
  const [wrapRef] = useInView();
  const [rid, setRid] = useState(initialRoute);
  const [ni, setNi] = useState(initialN);

  const cur = ROUTES.find((r) => r.id === rid) || ROUTES[0];
  const N = NS[ni];
  const tDual = ROUTES[0].base + N * ROUTES[0].per;
  const tCur = cur.base + N * cur.per;
  const ratio = tCur / tDual;

  const LO = -3;
  const HI = 7;
  const X0 = 84;
  const XW = 748;
  const lx = (ms) => X0 + ((Math.log10(Math.max(ms, 1e-3)) - LO) / (HI - LO)) * XW;

  const AX = 288;
  const ticks = [
    { v: 1e-3, t: '1 微秒' },
    { v: 1, t: '1 ms' },
    { v: 1e3, t: '1 秒' },
    { v: 6e4, t: '1 分' },
    { v: 3.6e6, t: '1 小时' },
  ];
  const minor = [1e-2, 1e-1, 10, 1e2, 1e4, 1e5, 1e6];

  const gapL = lx(tDual);
  const gapR = lx(tCur);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">三条拼装路：图能不能提前算</div>
        <div className="demo-hint">
          上方切换架构，下面拖动图库规模，看一次检索要多久。双塔几乎不随规模变化——它只编码一句 query，剩下的是扫向量；
          融合编码器按规模线性涨，因为它必须把每张图和这句 query 拼在一起重算一遍。
          选路的第一问不是「哪个模型强」，而是「这张图会不会被反复问到」。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 436" className="demo-svg" role="img" aria-label="三种多模态架构的成本对比">
          <defs>
            <clipPath id="mr-clip"><rect x="4" y="2" width="872" height="432" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#mr-clip)">
            {ROUTES.map((r, i) => {
              const x = 40 + i * 272;
              const on = r.id === cur.id;
              return (
                <g key={r.id}>
                  <rect
                    x={x} y="16" width="256" height="70" rx="9"
                    fill={on ? '#ffffff' : '#f8fafc'}
                    stroke={on ? r.c : '#e2e8f0'}
                    strokeWidth={on ? 1.8 : 1}
                  />
                  <text x={x + 14} y="38" fontSize="9.5" fontWeight="700" fill={on ? r.c : '#64748b'}>{r.name}</text>
                  <text x={x + 14} y="52" fontSize="7" fill="#94a3b8">{r.sub}</text>
                  <rect x={x + 14} y="60" width={r.off ? 88 : 100} height="17" rx="8.5" fill={r.off ? '#dcfce7' : '#fef2f2'} />
                  <circle cx={x + 24} cy="68.5" r="2.4" fill={r.off ? '#15803d' : '#dc2626'} />
                  <text x={x + 31} y="71" fontSize="6.6" fontWeight="700" fill={r.off ? '#15803d' : '#b91c1c'}>
                    {r.off ? '图可离线预算' : '图须在线重算'}
                  </text>
                </g>
              );
            })}

            <text x="40" y="110" fontSize="8" fontWeight="700" fill="#0f172a">这条路的执行顺序</text>

            {cur.steps.map((s, i) => {
              const x = 40 + i * 202;
              return (
                <g key={s}>
                  <rect
                    x={x} y="120" width="186" height="52" rx="7"
                    fill="#ffffff" stroke={cur.c}
                    strokeOpacity={i === 1 ? 0.9 : 0.28}
                    strokeWidth={i === 1 ? 1.6 : 1}
                  />
                  <text x={x + 93} y="138" textAnchor="middle" fontSize="6.8" fill="#94a3b8">第 {i + 1} 步</text>
                  <text x={x + 93} y="156" textAnchor="middle" fontSize="7.8" fontWeight={i === 1 ? 700 : 500} fill={i === 1 ? cur.c : '#475569'}>{s}</text>
                  {i < 3 && <text x={x + 195} y="150" textAnchor="middle" fontSize="11" fill="#cbd5e1">›</text>}
                </g>
              );
            })}

            <text x="40" y="200" fontSize="8" fontWeight="700" fill="#0f172a">一次检索要多久</text>
            <text x="164" y="200" fontSize="6.8" fill="#94a3b8">对数轴，每格一个数量级；图库 {NLABEL[ni]}张</text>

            <rect x={X0 - 34} y={AX - 12} width={XW + 68} height="24" rx="12" fill="#f8fafc" />
            <line x1={X0} y1={AX} x2={X0 + XW} y2={AX} stroke="#cbd5e1" />

            {minor.map((v) => (
              <line key={v} x1={lx(v)} y1={AX - 5} x2={lx(v)} y2={AX + 5} stroke="#e2e8f0" />
            ))}
            {ticks.map((t) => (
              <g key={t.t}>
                <line x1={lx(t.v)} y1={AX - 8} x2={lx(t.v)} y2={AX + 8} stroke="#94a3b8" />
                <text x={lx(t.v)} y={AX + 22} textAnchor="middle" fontSize="6.6" fill="#64748b">{t.t}</text>
              </g>
            ))}

            {cur.id !== 'dual' && gapR > gapL + 4 && (
              <rect x={gapL} y={AX - 7} width={Math.max(gapR - gapL, 2)} height="14" rx="7" fill={cur.c} fillOpacity="0.16" />
            )}

            <g>
              <line x1={lx(tDual)} y1={AX - 46} x2={lx(tDual)} y2={AX} stroke="#2563eb" strokeWidth="1.6" />
              <circle cx={lx(tDual)} cy={AX} r="4" fill="#2563eb" />
              <text x={lx(tDual)} y={AX - 56} textAnchor="middle" fontSize="8" fontWeight="700" fill="#2563eb">双塔</text>
              <text x={lx(tDual)} y={AX - 42} textAnchor="middle" fontSize="7" fill="#2563eb">{fmtMs(tDual)}</text>
            </g>

            {cur.id !== 'dual' && (
              <g>
                <line x1={lx(tCur)} y1={AX - 46} x2={lx(tCur)} y2={AX} stroke={cur.c} strokeWidth="1.6" />
                <circle cx={lx(tCur)} cy={AX} r="4" fill={cur.c} />
                <text
                  x={lx(tCur) + (lx(tCur) > 772 ? 22 : 0)}
                  y={AX - 56}
                  textAnchor={lx(tCur) > 772 ? 'end' : 'middle'}
                  fontSize="8" fontWeight="700" fill={cur.c}
                >{cur.name}</text>
                <text
                  x={lx(tCur) + (lx(tCur) > 772 ? 22 : 0)}
                  y={AX - 42}
                  textAnchor={lx(tCur) > 772 ? 'end' : 'middle'}
                  fontSize="7" fill={cur.c}
                >{fmtMs(tCur)}</text>
              </g>
            )}

            {cur.id !== 'dual' && gapR > gapL + 90 && (
              <g>
                <text x={(gapL + gapR) / 2} y={AX + 44} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={cur.c}>
                  差 {fmtRatio(ratio)}
                </text>
              </g>
            )}

            <rect x="40" y="352" width="800" height="68" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="352" width="4" height="68" rx="2" fill={cur.c} />
            <text x="56" y="375" fontSize="8.4" fontWeight="700" fill={cur.c}>{cur.verdict}</text>
            <text x="56" y="393" fontSize="6.9" fill="#475569">{cur.detail[0]}</text>
            <text x="56" y="409" fontSize="6.9" fill="#475569">{cur.detail[1]}</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>架构</span>
        {ROUTES.map((r) => (
          <button key={r.id} type="button" className={'demo-btn' + (rid === r.id ? ' primary' : '')} onClick={() => setRid(r.id)}>
            {r.name}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>图库</span>
        {NLABEL.map((l, i) => (
          <button key={l} type="button" className={'demo-btn' + (ni === i ? ' primary' : '')} onClick={() => setNi(i)}>
            {l}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {fmtMs(tDual)} 对 {fmtMs(tCur)} · {fmtRatio(ratio)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />双塔（基准）</span>
        <span><i style={{ background: cur.c }} />当前架构</span>
        <span>绿色标：图能离线预算 —— 这一点决定了整个系统的成本形态</span>
      </div>
    </div>
  );
};

export default Modroute;
