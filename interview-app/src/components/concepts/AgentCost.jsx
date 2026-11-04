import React, { useState } from 'react';
import { useInView } from './svgkit';

const S_IN = 19800;
const S_OUT = 1200;
const E_IN = 15750;
const E_OUT = 1050;
const BASE = (S_IN * 3) / 1e6 + (S_OUT * 15) / 1e6; // 0.0774

const AgentCost = ({ initialRoute = 90, initialSuccess = 75 }) => {
  const [wrapRef] = useInView();
  const [route, setRoute] = useState(initialRoute);
  const [success, setSuccess] = useState(initialSuccess);
  const [cache, setCache] = useState(false);
  const [early, setEarly] = useState(false);

  const r = route / 100;
  const routeF = 1 - 0.95 * r;
  const costIn = ((early ? E_IN : S_IN) * 3e-6) * routeF * (cache ? 0.7 : 1);
  const costOut = ((early ? E_OUT : S_OUT) * 15e-6) * routeF;
  const cost = costIn + costOut;
  const saved = 1 - cost / BASE;

  const s = success / 100;
  const avgSteps = s * 6.2 + (1 - s) * 11.4;
  const avgCost = cost * (avgSteps / (early ? 7 : 8));

  const BX = 72;
  const BW = 388;
  const MAXC = 0.08;
  const w = Math.min(BW, (cost / MAXC) * BW);

  const stepsX = (v) => 72 + ((v - 6) / (11.4 - 6)) * 360;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">四个杠杆，各压多少</div>
        <div className="demo-hint">
          基准是 8 步循环 0.0774 美元。先把「小模型分流」拉满 —— 90% 的步骤只是选工具填参数，交给便宜模型就省掉 86%。
          再打开缓存和早停，注意早停压的是长尾而不是均值。右下角那张是成功率与步数的联动：提成功率同时也在降成本。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="Agent 成本的四个杠杆与成功率联动">
          <defs>
            <clipPath id="ac-clip"><rect x="6" y="4" width="868" height="462" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ac-clip)">
            <text x="72" y="34" fontSize="9.5" fill="#94a3b8">单任务成本（8 步循环）</text>

            <text x="72" y="82" fontSize="32" fontWeight="700" fill={saved > 0.3 ? '#15803d' : '#0f172a'}>
              ${cost.toFixed(4)}
            </text>
            <text x="72" y="106" fontSize="8" fill="#64748b">
              基准 ${BASE.toFixed(4)}　·　省 {(saved * 100).toFixed(0)}%
            </text>

            <rect x={BX} y="124" width={BW} height="26" rx="5" fill="#f1f5f9" stroke="#e2e8f0" />
            <rect x={BX} y="124" width={Math.max(2, w)} height="26" rx="5" fill={saved > 0.3 ? '#15803d' : '#2563eb'} fillOpacity="0.85" />
            <rect x={BX} y="124" width={BW} height="26" rx="5" fill="none" stroke="#cbd5e1" strokeDasharray="3 3" />
            <text x={BX + BW} y="166" textAnchor="end" fontSize="7" fill="#94a3b8">$0.08 为刻度上限</text>
            <text x={BX + Math.max(6, w) - 6} y="141" textAnchor="end" fontSize="8" fontWeight="700" fill="#ffffff">
              {cost < 0.03 ? '' : `$${cost.toFixed(4)}`}
            </text>

            <text x="72" y="188" fontSize="7.5" fill="#475569">
              输入 ${costIn.toFixed(4)}　·　输出 ${costOut.toFixed(4)}
            </text>
            <text x="72" y="204" fontSize="7.5" fill="#94a3b8">
              {(early ? E_IN : S_IN).toLocaleString()} token 输入 · {((early ? E_OUT : S_OUT)).toLocaleString()} 输出 · 按 $3 / $15 每百万
            </text>

            {/* 杠杆 */}
            <rect x="520" y="48" width="304" height="204" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="536" y="68" fontSize="8.5" fontWeight="700" fill="#0f172a">四个杠杆</text>
            {[
              { n: '小模型分流', v: `${route}% 步`, on: route > 0, note: route > 0 ? `乘 ${routeF.toFixed(3)}` : '未启用' },
              { n: '只读缓存', v: '命中 30%', on: cache, note: cache ? '输入 ×0.70' : '未启用' },
              { n: '早停 + 上限', v: '8 → 7 步', on: early, note: early ? '压 P95，也省均值' : '未启用' },
              { n: '并行调用', v: '−400ms', on: true, note: '省延迟，不省成本' },
            ].map((l, i) => {
              const y = 84 + i * 40;
              return (
                <g key={l.n}>
                  <rect x="536" y={y} width="272" height="32" rx="6" fill={l.on ? '#f0fdf4' : '#f8fafc'} stroke={l.on ? '#bbf7d0' : '#e2e8f0'} />
                  <circle cx="552" cy={y + 16} r="4" fill={l.on ? '#15803d' : '#cbd5e1'} />
                  <text x="564" y={y + 14} fontSize="7.5" fill="#0f172a" fontWeight="600">{l.n}</text>
                  <text x="564" y={y + 26} fontSize="7" fill="#64748b">{l.note}</text>
                  <text x="796" y={y + 19} textAnchor="end" fontSize="7.5" fontWeight="700" fill={l.on ? '#15803d' : '#94a3b8'}>{l.v}</text>
                </g>
              );
            })}

            {/* 成功率联动 */}
            <rect x="40" y="268" width="784" height="96" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="288" fontSize="8.5" fontWeight="700" fill="#0f172a">
              成功率与平均步数（失败任务会绕圈，所以更贵）
            </text>
            <line x1={stepsX(6)} y1="318" x2={stepsX(11.4)} y2="318" stroke="#cbd5e1" />
            {[6, 7, 8, 9, 10, 11].map((v) => (
              <g key={v}>
                <line x1={stepsX(v)} y1="314" x2={stepsX(v)} y2="322" stroke="#cbd5e1" />
                <text x={stepsX(v)} y="334" textAnchor="middle" fontSize="7" fill="#94a3b8">{v} 步</text>
              </g>
            ))}
            <circle cx={stepsX(avgSteps)} cy="318" r="6" fill={s >= 0.85 ? '#15803d' : '#b45309'} />
            <text x={stepsX(avgSteps)} y="306" textAnchor="middle" fontSize="8" fontWeight="700" fill={s >= 0.85 ? '#15803d' : '#b45309'}>
              {avgSteps.toFixed(1)} 步
            </text>
            <text x="56" y="352" fontSize="7.5" fill="#64748b">
              成功率 {success}% → 平均 {avgSteps.toFixed(1)} 步 → 平均成本 ${avgCost.toFixed(4)}（单任务口径）
            </text>
            <text x="600" y="352" fontSize="7.5" fill="#94a3b8">
              提到 90% 时平均 6.7 步，比 75% 省 10%
            </text>

            <line x1="40" y1="380" x2="824" y2="380" stroke="#e2e8f0" />
            <rect x="40" y="392" width="784" height="56" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="56" y="412" fontSize="9" fontWeight="600" fill="#1e40af">
              {saved > 0.6
                ? `省 ${(saved * 100).toFixed(0)}% 的主要贡献来自小模型分流 —— 它乘在每一步上，是唯一量级级的杠杆。`
                : '四个杠杆里，分流是量级级的；缓存和早停是个位数到两位数的。先做分流，再谈细节。'}
            </text>
            <text x="56" y="432" fontSize="8" fill="#1e40af">
              但优化顺序要反过来：先提成功率（失败任务贵 1.84 倍），再降单价 —— 否则你是在给一台跑歪的机器省电。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>小模型分流</span>
        <button type="button" className="demo-btn" onClick={() => setRoute(Math.max(0, route - 10))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2.6rem', textAlign: 'center' }}>{route}%</span>
        <button type="button" className="demo-btn" onClick={() => setRoute(Math.min(100, route + 10))}>+</button>
        <button type="button" className={'demo-btn' + (cache ? ' primary' : '')} onClick={() => setCache(!cache)}>缓存</button>
        <button type="button" className={'demo-btn' + (early ? ' primary' : '')} onClick={() => setEarly(!early)}>早停</button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>成功率</span>
        <button type="button" className="demo-btn" onClick={() => setSuccess(Math.max(60, success - 5))}>−</button>
        <span className="demo-readout" style={{ minWidth: '2.6rem', textAlign: 'center' }}>{success}%</span>
        <button type="button" className="demo-btn" onClick={() => setSuccess(Math.min(95, success + 5))}>+</button>
        <span className="demo-readout">
          ${cost.toFixed(4)}
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {avgSteps.toFixed(1)} 步
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#15803d' }} />已优化</span>
        <span><i style={{ background: '#cbd5e1' }} />未启用</span>
        <span><i style={{ background: '#b45309' }} />成功率偏低</span>
      </div>
    </div>
  );
};

export default AgentCost;
