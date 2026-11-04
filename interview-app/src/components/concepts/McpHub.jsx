import React, { useState } from 'react';
import { useInView } from './svgkit';

const McpHub = ({ initialHosts = 5, initialTools = 8, initialMode }) => {
  const [wrapRef] = useInView();
  const [hosts, setHosts] = useState(initialHosts);
  const [tools, setTools] = useState(initialTools);
  const [proto, setProto] = useState(initialMode === 'proto');

  const pairs = hosts * tools;
  const sum = hosts + tools;
  const MAX = 200;

  const Y0 = 66;
  const Y1 = 330;
  const hy = (i) => (hosts === 1 ? (Y0 + Y1) / 2 : Y0 + (i / (hosts - 1)) * (Y1 - Y0));
  const ty = (j) => (tools === 1 ? (Y0 + Y1) / 2 : Y0 + (j / (tools - 1)) * (Y1 - Y0));

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">M×N 变 M+N：这个账不用争</div>
        <div className="demo-hint">
          左边是不用协议时每个宿主都要为每个工具写一份适配，右边是走统一协议。拖动宿主机和工具数，
          看连线怎么从 40 涨到 200，而右边只涨到 30。这是纯算术，和向量库选型一样 —— 规模决定答案。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 450" className="demo-svg" role="img" aria-label="MCP 把 M×N 的集成降为 M+N">
          <defs>
            <clipPath id="mh-clip"><rect x="6" y="4" width="868" height="442" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#mh-clip)">
            <text x="60" y="30" fontSize="9.5" fill="#94a3b8">
              {proto ? 'M + N 份实现（每个只写一次）' : 'M × N 份适配代码（两两对接）'}
            </text>

            {/* 宿主 */}
            {Array.from({ length: hosts }, (_, i) => (
              <g key={`h${i}`}>
                <circle cx="96" cy={hy(i)} r={hosts > 6 ? 5 : 7} fill="#1d4ed8" />
                <text x="82" y={hy(i) + 3} textAnchor="end" fontSize="7" fill="#475569">H{i + 1}</text>
              </g>
            ))}
            <text x="96" y="352" textAnchor="middle" fontSize="8" fill="#1d4ed8">宿主 {hosts}</text>

            {/* 工具 */}
            {Array.from({ length: tools }, (_, j) => (
              <g key={`t${j}`}>
                <circle cx="392" cy={ty(j)} r={tools > 12 ? 4 : 6} fill="#0f766e" />
                <text x="406" y={ty(j) + 3} fontSize="7" fill="#475569">T{j + 1}</text>
              </g>
            ))}
            <text x="392" y="352" textAnchor="middle" fontSize="8" fill="#0f766e">工具服务 {tools}</text>

            {/* 连线 */}
            {!proto
              ? Array.from({ length: hosts }, (_, i) =>
                  Array.from({ length: tools }, (_, j) => (
                    <line
                      key={`l${i}-${j}`}
                      x1="103"
                      y1={hy(i)}
                      x2="386"
                      y2={ty(j)}
                      stroke="#94a3b8"
                      strokeWidth="0.55"
                      strokeOpacity={pairs > 80 ? 0.16 : 0.35}
                    />
                  )),
                )
              : (
                <>
                  {Array.from({ length: hosts }, (_, i) => (
                    <line key={`pl${i}`} x1="103" y1={hy(i)} x2="244" y2={(Y0 + Y1) / 2} stroke="#1d4ed8" strokeWidth="1.4" strokeOpacity="0.7" />
                  ))}
                  {Array.from({ length: tools }, (_, j) => (
                    <line key={`pr${j}`} x1="252" y1={(Y0 + Y1) / 2} x2="386" y2={ty(j)} stroke="#0f766e" strokeWidth="1.4" strokeOpacity="0.7" />
                  ))}
                  <rect x="232" y={(Y0 + Y1) / 2 - 16} width="40" height="32" rx="6" fill="#0f172a" />
                  <text x="252" y={(Y0 + Y1) / 2 + 4} textAnchor="middle" fontSize="7" fontWeight="700" fill="#e2e8f0">MCP</text>
                </>
              )}

            {/* 数字对比 */}
            <rect x="480" y="60" width="360" height="120" rx="10" fill={proto ? '#f0fdf4' : '#fef2f2'} stroke={proto ? '#bbf7d0' : '#fecaca'} />
            <text x="496" y="82" fontSize="8.5" fill="#64748b">{proto ? '总实现份数' : '总适配份数'}</text>
            <text x="496" y="124" fontSize="34" fontWeight="700" fill={proto ? '#15803d' : '#b91c1c'}>
              {proto ? sum : pairs}
            </text>
            <text x="600" y="124" fontSize="8" fill="#94a3b8">
              {proto ? `${hosts} + ${tools}` : `${hosts} × ${tools}`}
            </text>
            <text x="496" y="152" fontSize="8" fill="#475569">
              {proto ? `省下 ${pairs - sum} 份，是原来的 1/${(pairs / sum).toFixed(1)}` : `走 MCP 只需 ${sum} 份`}
            </text>
            <text x="496" y="168" fontSize="7.5" fill="#94a3b8">
              {pairs <= sum + 2 ? '规模太小，协议反而多一层' : 'M、N 都大于 3 之后开始明显'}
            </text>

            {/* 柱对比 */}
            <rect x="480" y="196" width="360" height="140" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="496" y="216" fontSize="8.5" fontWeight="700" fill="#0f172a">份数对比</text>
            {[
              { n: 'M × N', v: pairs, c: '#b91c1c' },
              { n: 'M + N', v: sum, c: '#15803d' },
            ].map((r, i) => {
              const y = 232 + i * 44;
              const w = Math.max(3, (r.v / Math.max(pairs, MAX * 0.01)) * 280);
              return (
                <g key={r.n}>
                  <text x="496" y={y + 11} fontSize="8" fill="#475569">{r.n}</text>
                  <rect x="540" y={y} width={w} height="16" rx="4" fill={r.c} fillOpacity="0.85" />
                  <text x={540 + w + 6} y={y + 12} fontSize="8" fontWeight="700" fill={r.c}>{r.v}</text>
                </g>
              );
            })}
            <text x="496" y="322" fontSize="7.5" fill="#94a3b8">横轴按当前最大份数缩放，不是固定刻度</text>

            <line x1="60" y1="372" x2="840" y2="372" stroke="#e2e8f0" />
            <rect x="60" y="384" width="780" height="54" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="76" y="404" fontSize="9" fontWeight="600" fill="#1e40af">
              {proto
                ? '但协议只管「怎么描述工具」——它不保证描述得好，也不保证第三方 server 可信。'
                : 'M×N 是组合爆炸：每多一个宿主，所有工具都要重新对接一遍。'}
            </text>
            <text x="76" y="422" fontSize="8" fill="#1e40af">
              工具设计（粒度/幂等/错误可读）和权限边界，协议层一样都不管 —— 那两件事仍然要自己做。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>宿主</span>
        <button type="button" className="demo-btn" onClick={() => setHosts(Math.max(1, hosts - 1))}>−</button>
        <span className="demo-readout" style={{ minWidth: '1.8rem', textAlign: 'center' }}>{hosts}</span>
        <button type="button" className="demo-btn" onClick={() => setHosts(Math.min(10, hosts + 1))}>+</button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>工具</span>
        <button type="button" className="demo-btn" onClick={() => setTools(Math.max(1, tools - 2))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2rem', textAlign: 'center' }}>{tools}</span>
        <button type="button" className="demo-btn" onClick={() => setTools(Math.min(20, tools + 2))}>+</button>
        <button type="button" className={'demo-btn' + (proto ? ' primary' : '')} style={{ marginLeft: '0.5rem' }} onClick={() => setProto(!proto)}>
          {proto ? '已走 MCP' : '不走协议'}
        </button>
        <span className="demo-readout">
          {proto ? `${sum}` : `${pairs}`} 份
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          省 {pairs - sum}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />宿主</span>
        <span><i style={{ background: '#0f766e' }} />工具服务</span>
        <span><i style={{ background: '#94a3b8' }} />一对一适配</span>
      </div>
    </div>
  );
};

export default McpHub;
