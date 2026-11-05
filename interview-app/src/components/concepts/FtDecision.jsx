import React, { useState } from 'react';
import { useInView } from './svgkit';

// 标注成本：每条 2 分钟，每天 8 小时，每天 ¥800
const DAY = 800;
const MIN_PER = 2;
const ftCost = (n) => ((n * MIN_PER) / 60 / 8) * DAY; // 元
const RAG_DAYS = 31; // 500 篇 × 30 分钟
const RAG_COST = RAG_DAYS * DAY; // 24800
// 交叉点：N*3.333 = 24800
const CROSS = Math.round(RAG_COST / (MIN_PER / 60 / 8 * DAY));

const FtDecision = ({ initialN = 10000, initialFreq = 1 }) => {
  const [wrapRef] = useInView();
  const [n, setN] = useState(initialN);
  const [freq, setFreq] = useState(initialFreq); // 12 个月里重训几次

  const ft = ftCost(n);
  const cheaper = ft < RAG_COST;

  // 12 个月总账：微调每次重训按首次的 20%（增量标注 + 算力），RAG 每次更新按 3000 元
  const ftTotal = ft + Math.max(0, freq - 1) * (ft * 0.2 + 300);
  const ragTotal = RAG_COST + Math.max(0, freq - 1) * 3000;

  // 成本曲线（对数横轴）
  const X0 = 84;
  const X1 = 452;
  const lx = (v) => X0 + (Math.log10(v / 1000) / 2) * (X1 - X0);
  const Y0 = 232;
  const Y1 = 74;
  const MAXC = 400000;
  const ly = (v) => Y0 - Math.min(1, v / MAXC) * (Y0 - Y1);

  const path = Array.from({ length: 40 }, (_, i) => {
    const v = 1000 * Math.pow(100, i / 39);
    return `${i === 0 ? 'M' : 'L'}${lx(v).toFixed(1)},${ly(ftCost(v)).toFixed(1)}`;
  }).join(' ');

  const maxTotal = Math.max(ftTotal, ragTotal);
  const barW = (v) => Math.max(2, (v / maxTotal) * 200);

  const matrix = [
    { n: 'Prompt', cells: ['看运气', '不行', '部分', '不行', '—'] },
    { n: 'RAG', cells: ['不行', '强', '弱', '不行', '—'] },
    { n: '微调', cells: ['稳', '差', '强', '可以', '可换小模型'] },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">三岔口的账：7500 条是分水岭</div>
        <div className="demo-hint">
          左边是标数据这件事本身的钱：微调按每条 2 分钟算，RAG 按 500 篇文档每篇 30 分钟算。
          拖滑块看两条线在哪里交叉——不到 7500 条时，建 RAG 反而比准备微调数据更贵。
          右边把「以后要更新几次」算进来，微调每更新一次就要重走一遍流程。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="微调与 RAG 的成本交叉点和年度总账">
          <defs>
            <clipPath id="fd-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fd-clip)">
            {/* 左：成本曲线 */}
            <text x="40" y="36" fontSize="9" fontWeight="700" fill="#0f172a">准备成本与数据量</text>
            <text x="40" y="52" fontSize="7.5" fill="#94a3b8">纵轴单位：万元（线性）　横轴每格十倍</text>

            {[0, 100000, 200000, 300000, 400000].map((v) => (
              <g key={v}>
                <line x1={X0} y1={ly(v)} x2={X1} y2={ly(v)} stroke="#f1f5f9" />
                <text x={X0 - 6} y={ly(v) + 2.5} textAnchor="end" fontSize="6.5" fill="#94a3b8">
                  {v / 10000}
                </text>
              </g>
            ))}
            {[1000, 3000, 10000, 30000, 100000].map((v) => (
              <text key={v} x={lx(v)} y={Y0 + 12} textAnchor="middle" fontSize="6.5" fill="#94a3b8">
                {v >= 10000 ? `${v / 10000}万` : v}
              </text>
            ))}
            <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />

            {/* RAG 水平线 */}
            <line x1={X0} y1={ly(RAG_COST)} x2={X1} y2={ly(RAG_COST)} stroke="#2563eb" strokeWidth="1.8" strokeDasharray="5 3" />
            <text x={X1 - 2} y={ly(RAG_COST) + 12} textAnchor="end" fontSize="7" fontWeight="700" fill="#2563eb">
              RAG 2.48 万
            </text>

            {/* 微调曲线 */}
            <path d={path} fill="none" stroke="#b45309" strokeWidth="2" />
            <text x={X1 - 4} y={ly(ftCost(100000)) - 6} textAnchor="end" fontSize="7" fontWeight="700" fill="#b45309">
              微调标注
            </text>

            {/* 交叉点 */}
            <line x1={lx(CROSS)} y1={Y0} x2={lx(CROSS)} y2={ly(RAG_COST)} stroke="#15803d" strokeDasharray="3 2" />
            <circle cx={lx(CROSS)} cy={ly(RAG_COST)} r="4" fill="#15803d" />
            <text x={lx(CROSS) + 4} y={ly(RAG_COST) + 9} fontSize="6.5" fontWeight="700" fill="#15803d">
              7500
            </text>

            {/* 当前点：标签放在曲线左侧的空区，避免被曲线穿过 */}
            <circle cx={lx(n)} cy={ly(ft)} r="5" fill="#ffffff" stroke="#b45309" strokeWidth="2" />
            {(() => {
              const left = lx(n) > 200;
              return (
                <g>
                  <line
                    x1={lx(n) + (left ? -4 : 4)}
                    y1={ly(ft) - 4}
                    x2={left ? lx(n) - 42 : lx(n) + 8}
                    y2={ly(ft) - 17}
                    stroke="#b45309"
                    strokeOpacity="0.45"
                  />
                  <text
                    x={left ? lx(n) - 46 : lx(n) + 10}
                    y={ly(ft) - 20}
                    textAnchor={left ? 'end' : 'start'}
                    fontSize="7"
                    fontWeight="700"
                    fill="#b45309"
                  >
                    {n.toLocaleString()} 条 · {(ft / 10000).toFixed(2)} 万
                  </text>
                </g>
              );
            })()}

            <rect x="40" y={Y0 + 22} width="418" height="26" rx="6" fill={cheaper ? '#f0fdf4' : '#eff6ff'} stroke={cheaper ? '#bbf7d0' : '#bfdbfe'} />
            <text x="52" y={Y0 + 39} fontSize="8" fill={cheaper ? '#15803d' : '#1e40af'} fontWeight="600">
              {cheaper
                ? `这个量级下，准备微调数据（${(ft / 10000).toFixed(2)} 万）比建 RAG（2.48 万）便宜`
                : `数据量已经超过交叉点，准备微调数据（${(ft / 10000).toFixed(1)} 万）是 RAG 的 ${(ft / RAG_COST).toFixed(1)} 倍`}
            </text>

            {/* 右：12 个月总账 */}
            <rect x="496" y="30" width="344" height="252" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="512" y="50" fontSize="9" fontWeight="700" fill="#0f172a">12 个月总账</text>
            <text x="512" y="64" fontSize="7" fill="#94a3b8">
              {freq === 1 ? '只做一次，之后不再更新' : `一年重做 ${freq} 次`}
            </text>

            {[
              { k: '微调', v: ftTotal, c: '#b45309', note: freq > 1 ? `首次 ${(ft / 10000).toFixed(1)} 万 + 重训 ${freq - 1} 次` : '一次性投入' },
              { k: 'RAG', v: ragTotal, c: '#2563eb', note: freq > 1 ? `建档 2.48 万 + 增量 ${freq - 1} 次` : '一次性投入' },
            ].map((row, i) => {
              const y = 84 + i * 62;
              return (
                <g key={row.k}>
                  <text x="512" y={y + 10} fontSize="8.5" fontWeight="700" fill={row.c}>{row.k}</text>
                  <text x="824" y={y + 10} textAnchor="end" fontSize="8.5" fontWeight="700" fill={row.c}>
                    {(row.v / 10000).toFixed(1)} 万
                  </text>
                  <rect x="512" y={y + 18} width="312" height="18" rx="4" fill="#ffffff" stroke="#e2e8f0" />
                  <rect x="512" y={y + 18} width={barW(row.v) * 1.5} height="18" rx="4" fill={row.c} fillOpacity="0.8" />
                  <text x="512" y={y + 50} fontSize="6.8" fill="#94a3b8">{row.note}</text>
                </g>
              );
            })}

            <line x1="512" y1="212" x2="824" y2="212" stroke="#e2e8f0" />
            <text x="512" y="232" fontSize="8" fontWeight="600" fill="#0f172a">
              {ragTotal < ftTotal ? '这一年里 RAG 更划算' : '这一年里微调更划算'}
            </text>
            <text x="512" y="248" fontSize="7" fill="#64748b">
              差 {(Math.abs(ragTotal - ftTotal) / 10000).toFixed(1)} 万，
              {ragTotal < ftTotal ? '而且改文档就生效，不用等训练' : '但你要有能力攒出这批数据'}
            </text>
            <text x="512" y="266" fontSize="7" fill="#94a3b8">
              重训一次 = 增量标注 20% + 算力 300 元
            </text>

            {/* 底：能力矩阵 */}
            <rect x="40" y="288" width="800" height="166" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="56" y="308" fontSize="9" fontWeight="700" fill="#0f172a">钱之外，它们能改变的东西根本不同</text>
            {['改输出格式', '注入新知识', '改语气风格', '学会新任务', '换小模型降本'].map((h, i) => (
              <text key={h} x={196 + i * 128} y="328" textAnchor="middle" fontSize="7.2" fill="#64748b">{h}</text>
            ))}
            {matrix.map((row, ri) => {
              const y = 336 + ri * 34;
              return (
                <g key={row.n}>
                  <rect x="56" y={y} width="784" height="30" rx="5" fill={ri % 2 ? '#f8fafc' : '#ffffff'} />
                  <text x="70" y={y + 19} fontSize="8" fontWeight="700" fill={row.n === '微调' ? '#b45309' : '#0f172a'}>{row.n}</text>
                  {row.cells.map((c, ci) => {
                    const good = ['稳', '强', '可以', '可换小模型'].includes(c);
                    const bad = ['不行'].includes(c);
                    return (
                      <g key={ci}>
                        <rect
                          x={196 + ci * 128 - 44}
                          y={y + 5}
                          width="88"
                          height="20"
                          rx="4"
                          fill={good ? '#f0fdf4' : bad ? '#fef2f2' : '#fffbeb'}
                          stroke={good ? '#bbf7d0' : bad ? '#fecaca' : '#fde68a'}
                        />
                        <text
                          x={196 + ci * 128}
                          y={y + 19}
                          textAnchor="middle"
                          fontSize="7"
                          fontWeight="600"
                          fill={good ? '#15803d' : bad ? '#b91c1c' : '#b45309'}
                        >
                          {c}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
            <text x="56" y="446" fontSize="7.2" fill="#94a3b8">
              注意「注入新知识」那一列：微调是「差」而不是「不行」——它会记住，但记不住细节、也没法溯源，改一条就要重训。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>数据量</span>
        <input
          type="range"
          min="1000"
          max="100000"
          step="500"
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
          style={{ width: '9rem' }}
        />
        <span className="demo-readout" style={{ minWidth: '4.6rem' }}>{n.toLocaleString()} 条</span>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>一年重做</span>
        {[1, 4, 12].map((f) => (
          <button
            key={f}
            type="button"
            className={'demo-btn' + (freq === f ? ' primary' : '')}
            onClick={() => setFreq(f)}
          >
            {f === 1 ? '一次' : `${f} 次`}
          </button>
        ))}
        <span className="demo-readout">
          {(ftTotal / 10000).toFixed(1)} 万
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {(ragTotal / 10000).toFixed(1)} 万
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />微调标注</span>
        <span><i style={{ background: '#2563eb' }} />RAG 建档</span>
        <span><i style={{ background: '#15803d' }} />交叉点</span>
      </div>
    </div>
  );
};

export default FtDecision;
