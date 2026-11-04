import React, { useState } from 'react';
import { useInView } from './svgkit';

const WINDOW = 8192;
const RESERVE = 2048;
const AVAIL = WINDOW - RESERVE; // 6144

const SEGS = [
  { key: 'sys', name: '系统提示', color: '#475569', fixed: 420 },
  { key: 'tools', name: '工具定义', color: '#0f766e', fixed: 540 },
  { key: 'shots', name: 'Few-shot', color: '#b45309', fixed: 880 },
  { key: 'ctx', name: '检索片段', color: '#1d4ed8', per: 480, unit: '块' },
  { key: 'hist', name: '对话历史', color: '#7c3aed', per: 160, unit: '轮' },
  { key: 'q', name: '用户问题', color: '#be123c', fixed: 90 },
];

const ContextBudget = ({ initialBlocks = 6, initialTurns = 8, initialSummary = false }) => {
  const [wrapRef] = useInView();
  const [blocks, setBlocks] = useState(initialBlocks);
  const [turns, setTurns] = useState(initialTurns);
  const [summary, setSummary] = useState(initialSummary);

  const histTok = summary ? Math.min(300, turns * 160) : turns * 160;
  const values = {
    sys: 420,
    tools: 540,
    shots: 880,
    ctx: blocks * 480,
    hist: histTok,
    q: 90,
  };
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  const free = AVAIL - total;
  const over = Math.max(0, -free);

  const BX = 60;
  const BW = 760;
  const k = BW / WINDOW;
  const splitX = BX + AVAIL * k;

  let acc = BX;
  const bars = SEGS.map((s) => {
    const w = values[s.key] * k;
    const bar = { ...s, x: acc, w };
    acc += w;
    return bar;
  });

  const strategies = [
    { name: '检索砍到 6 块', save: Math.max(0, (blocks - 6) * 480), note: '召回率下降，可能漏答案' },
    { name: '历史砍一半', save: Math.max(0, Math.floor(turns / 2) * 160), note: '用户要重复说过的事' },
    { name: '历史摘要 300', save: Math.max(0, turns * 160 - 300), note: '有损，且多一次调用' },
    { name: '示例减到 2 条', save: 440, note: '格式稳定性下降' },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">8192 的窗口，六张嘴在抢</div>
        <div className="demo-hint">
          输入和输出抢的是同一个窗口，所以第一步永远是给输出预留上限。默认配置（6 块检索、8 轮历史）
          算下来只剩 54 个 token 余量 —— 再加一块检索就爆。拖动两个滑块看剩余怎么变负，右边是四种应对各自能省多少。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="上下文窗口的 token 预算分配">
          <defs>
            <clipPath id="cb-clip"><rect x="8" y="6" width="864" height="418" rx="12" /></clipPath>
            <pattern id="cb-over" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="#fee2e2" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#ef4444" strokeWidth="2" />
            </pattern>
          </defs>
          <g clipPath="url(#cb-clip)">
            <text x="60" y="48" fontSize="9.5" fill="#94a3b8">
              窗口 8192 token　·　右侧深色区是给输出预留的 2048
            </text>

            {/* 窗口条 */}
            <rect x={BX} y="58" width={BW} height="46" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
            <rect x={splitX} y="58" width={BX + BW - splitX} height="46" rx="6" fill="#334155" />
            <text x={(splitX + BX + BW) / 2} y="86" textAnchor="middle" fontSize="8.5" fill="#e2e8f0">
              输出预留 2048
            </text>

            {bars.map((b) => {
              const clipped = Math.max(0, Math.min(b.w, splitX - b.x));
              const spill = Math.max(0, b.x + b.w - splitX);
              return (
                <g key={b.key}>
                  {clipped > 0 ? <rect x={b.x} y="58" width={clipped} height="46" fill={b.color} fillOpacity="0.92" /> : null}
                  {spill > 0 ? (
                    <rect x={Math.max(b.x, splitX)} y="58" width={Math.min(spill, BX + BW - Math.max(b.x, splitX))} height="46" fill="url(#cb-over)" />
                  ) : null}
                  {clipped > 26 ? (
                    <text x={b.x + clipped / 2} y="86" textAnchor="middle" fontSize="8" fill="#ffffff" fontWeight="600">
                      {values[b.key]}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* 刻度 */}
            {[0, 2048, 4096, 6144, 8192].map((t) => (
              <g key={t}>
                <line x1={BX + t * k} y1="106" x2={BX + t * k} y2="112" stroke="#cbd5e1" />
                <text x={BX + t * k} y="124" textAnchor="middle" fontSize="8" fill="#94a3b8">{t}</text>
              </g>
            ))}

            {/* 分配明细 */}
            <text x="60" y="150" fontSize="9.5" fontWeight="700" fill="#0f172a">明细</text>
            {SEGS.map((s, i) => {
              const y = 162 + i * 26;
              const w = (values[s.key] / WINDOW) * 400;
              return (
                <g key={s.key}>
                  <text x="60" y={y + 9} fontSize="9" fill="#475569">{s.name}</text>
                  <rect x="132" y={y} width="400" height="12" rx="3" fill="#f1f5f9" />
                  <rect x="132" y={y} width={Math.max(2, w)} height="12" rx="3" fill={s.color} fillOpacity="0.85" />
                  <text x="540" y={y + 9} fontSize="8.5" fill="#64748b" fontFamily="monospace">
                    {values[s.key]}
                  </text>
                  <text x="600" y={y + 9} textAnchor="end" fontSize="8" fill="#94a3b8">
                    {((values[s.key] / WINDOW) * 100).toFixed(1)}%
                  </text>
                </g>
              );
            })}
            <text x="60" y="326" fontSize="8.5" fill="#94a3b8">
              {blocks} 块 × 480　·　{summary ? `历史摘要 300` : `${turns} 轮 × 160`}　·　合计 {total}
            </text>

            {/* 余额 */}
            <rect x="640" y="140" width="200" height="76" rx="10" fill={free < 0 ? '#fef2f2' : '#f0fdf4'} stroke={free < 0 ? '#fecaca' : '#bbf7d0'} />
            <text x="656" y="160" fontSize="8.5" fill="#64748b">预留输出后剩余</text>
            <text x="656" y="190" fontSize="22" fontWeight="700" fill={free < 0 ? '#b91c1c' : '#15803d'}>
              {free}
            </text>
            <text x="720" y="190" fontSize="8.5" fill={free < 0 ? '#b91c1c' : '#64748b'}>
              {free < 0 ? `缺口 ${over}` : free < 200 ? '贴着上限' : '仍有余量'}
            </text>
            <text x="656" y="208" fontSize="8" fill="#94a3b8">
              {free < 0 ? 'JSON 会被截断，或直接报超窗' : '建议留 10% 余量应对输入方差'}
            </text>

            {/* 策略 */}
            <rect x="640" y="226" width="200" height="112" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="654" y="244" fontSize="8.5" fontWeight="700" fill="#0f172a">
              {free < 0 ? '能省多少' : '如果超了，这些能省'}
            </text>
            {strategies.map((s, i) => {
              const y = 258 + i * 19;
              const enough = s.save >= over && over > 0;
              return (
                <g key={s.name}>
                  <text x="654" y={y} fontSize="8" fill="#475569">{s.name}</text>
                  <text x="826" y={y} textAnchor="end" fontSize="8" fontWeight="700" fill={enough ? '#15803d' : '#64748b'}>
                    {s.save > 0 ? `−${s.save}` : '—'}
                  </text>
                </g>
              );
            })}

            <line x1="60" y1="352" x2="840" y2="352" stroke="#e2e8f0" />
            <rect x="60" y="364" width="780" height="44" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="74" y="382" fontSize="9" fill="#1e40af" fontWeight="600">
              {free < 0
                ? `超了 ${over} 个 token。单靠任何一种策略都补不上（除了砍检索），真实系统必须组合两三样。`
                : free < 200
                  ? '这个配置已经贴着上限：任何一次「检索多命中一块」都会把它推进超限区。'
                  : '有余量，但别把它花光 —— 输入长度有方差，最坏情况才是要算的那个数。'}
            </text>
            <text x="74" y="399" fontSize="8.5" fill="#1e40af">
              分配原则：先扣输出预留，再按「不可替代性」排 —— 本次问题 &gt; 业务规则 &gt; 历史 &gt; 示例。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>检索块数</span>
        <button type="button" className="demo-btn" onClick={() => setBlocks(Math.max(0, blocks - 1))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2.2rem', textAlign: 'center' }}>{blocks}</span>
        <button type="button" className="demo-btn" onClick={() => setBlocks(Math.min(12, blocks + 1))}>+</button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>历史轮数</span>
        <button type="button" className="demo-btn" onClick={() => setTurns(Math.max(0, turns - 1))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2.2rem', textAlign: 'center' }}>{turns}</span>
        <button type="button" className="demo-btn" onClick={() => setTurns(Math.min(10, turns + 1))}>+</button>
        <button type="button" className={'demo-btn' + (summary ? ' primary' : '')} onClick={() => setSummary(!summary)}>
          历史摘要
        </button>
        <span className="demo-readout">
          合计 <b>{total}</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          剩余 <b style={{ color: free < 0 ? '#b91c1c' : undefined }}>{free}</b>
        </span>
      </div>

      <div className="demo-legend">
        {SEGS.map((s) => (
          <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>
        ))}
        <span><i style={{ background: '#334155' }} />输出预留</span>
      </div>
    </div>
  );
};

export default ContextBudget;
