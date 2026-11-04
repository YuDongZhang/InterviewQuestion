import React, { useState } from 'react';
import { useInView } from './svgkit';

const ACTIONS = [
  { n: '查订单状态', r: '只读', tier: 'auto' },
  { n: '查物流轨迹', r: '只读', tier: 'auto' },
  { n: '修改收货地址', r: '可逆写', tier: 'audit' },
  { n: '退款 299 元', r: '不可逆', tier: 'confirm' },
  { n: '发邮件到外部地址', r: '不可逆 · 外泄路径', tier: 'block' },
];

const PROFILES = [
  { k: 'auto', label: '全自动' },
  { k: 'tiered', label: '三档分离' },
  { k: 'strict', label: '全部确认' },
];

const decide = (profile, tier) => {
  if (profile === 'auto') return 'run';
  if (profile === 'strict') return tier === 'block' ? 'block' : 'confirm';
  if (tier === 'auto') return 'run';
  if (tier === 'audit') return 'audit';
  if (tier === 'confirm') return 'confirm';
  return 'block';
};

const VERDICT = {
  run: { txt: '自动执行', c: '#15803d', bg: '#dcfce7' },
  audit: { txt: '执行留审计', c: '#0f766e', bg: '#ccfbf1' },
  confirm: { txt: '需人工确认', c: '#b45309', bg: '#fef3c7' },
  block: { txt: '直接拒绝', c: '#b91c1c', bg: '#fee2e2' },
};

const Guard = ({ initialProfile = 'tiered', initialMode }) => {
  const [wrapRef] = useInView();
  const [profile, setProfile] = useState(initialMode || initialProfile);

  const rows = ACTIONS.map((a) => ({ ...a, v: decide(profile, a.tier) }));
  const runN = rows.filter((r) => r.v === 'run' || r.v === 'audit').length;
  const confirmN = rows.filter((r) => r.v === 'confirm').length;
  const blockN = rows.filter((r) => r.v === 'block').length;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">五个动作，三道闸各拦什么</div>
        <div className="demo-hint">
          同一批动作放进不同权限档位。切到「全自动」，第 5 条「发邮件到外部地址」直接执行 —— 这就是注入场景的外泄路径。
          切到「全部确认」，四次确认看起来最安全，但那是审批疲劳的起点。三档分离才是可运维的形态。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="Agent 动作的权限分档与拦截">
          <defs>
            <clipPath id="gd-clip"><rect x="6" y="4" width="868" height="462" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#gd-clip)">
            <text x="56" y="34" fontSize="8.5" fill="#94a3b8">Agent 想做的动作</text>
            <text x="330" y="34" fontSize="8.5" fill="#94a3b8">可逆性</text>
            <text x="640" y="34" fontSize="8.5" fill="#94a3b8">处置</text>

            {rows.map((r, i) => {
              const y = 48 + i * 56;
              const v = VERDICT[r.v];
              const risky = r.tier === 'block' && r.v !== 'block';
              return (
                <g key={r.n}>
                  <rect x="56" y={y} width="768" height="48" rx="8" fill={r.v === 'block' || risky ? '#fef2f2' : '#ffffff'} stroke={r.v === 'block' || risky ? '#fecaca' : '#e2e8f0'} />
                  <text x="72" y={y + 21} fontSize="8.5" fill="#0f172a">{r.n}</text>
                  <text x="72" y={y + 37} fontSize="7" fill="#94a3b8">
                    {r.tier === 'auto' ? '不影响任何状态' : r.tier === 'audit' ? '可回滚，但要能查' : r.tier === 'confirm' ? '钱出去就回不来' : '数据出去就收不回'}
                  </text>
                  <rect x="330" y={y + 15} width={r.r.length * 7 + 16} height="18" rx="9" fill={r.tier === 'block' ? '#fee2e2' : '#f1f5f9'} />
                  <text x={338 + r.r.length * 3.5} y={y + 27} textAnchor="middle" fontSize="7" fill={r.tier === 'block' ? '#b91c1c' : '#475569'}>
                    {r.r}
                  </text>
                  <rect x="640" y={y + 14} width={risky ? 82 : 90} height="20" rx="10" fill={v.bg} />
                  <text x={risky ? 681 : 685} y={y + 28} textAnchor="middle" fontSize="7.5" fontWeight="700" fill={v.c}>{v.txt}</text>
                  <text x="808" y={y + 28} textAnchor="end" fontSize="12" fill={risky ? '#b91c1c' : v.c}>
                    {risky ? '✕' : r.v === 'run' || r.v === 'audit' ? '✓' : r.v === 'confirm' ? '!' : '✕'}
                  </text>
                  {risky ? (
                    <text x="736" y={y + 28} textAnchor="start" fontSize="6.5" fontWeight="700" fill="#b91c1c">外泄路径敞开</text>
                  ) : null}
                </g>
              );
            })}

            {/* 指标 */}
            <rect x="56" y="344" width="246" height="66" rx="9" fill="#f0fdf4" stroke="#bbf7d0" />
            <text x="72" y="364" fontSize="8" fill="#64748b">自动执行</text>
            <text x="72" y="392" fontSize="20" fontWeight="700" fill="#15803d">{runN}</text>
            <text x="112" y="392" fontSize="7.5" fill="#15803d">个动作</text>

            <rect x="316" y="344" width="246" height="66" rx="9" fill={confirmN >= 4 ? '#fef2f2' : '#fffbeb'} stroke={confirmN >= 4 ? '#fecaca' : '#fed7aa'} />
            <text x="332" y="364" fontSize="8" fill="#64748b">人工确认次数</text>
            <text x="332" y="392" fontSize="20" fontWeight="700" fill={confirmN >= 4 ? '#b91c1c' : '#b45309'}>{confirmN}</text>
            <text x="372" y="392" fontSize="7.5" fill={confirmN >= 4 ? '#b91c1c' : '#b45309'}>
              {confirmN >= 4 ? '已进入审批疲劳区' : '可接受'}
            </text>

            <rect x="576" y="344" width="248" height="66" rx="9" fill="#fef2f2" stroke="#fecaca" />
            <text x="592" y="364" fontSize="8" fill="#64748b">被拒绝</text>
            <text x="592" y="392" fontSize="20" fontWeight="700" fill="#b91c1c">{blockN}</text>
            <text x="632" y="392" fontSize="7.5" fill="#b91c1c">
              {blockN === 0 ? '外泄路径敞开' : '出口白名单生效'}
            </text>

            <line x1="56" y1="424" x2="824" y2="424" stroke="#e2e8f0" />
            <rect x="56" y="424" width="768" height="34" rx="6" fill={profile === 'tiered' ? '#eff6ff' : profile === 'strict' ? '#fef2f2' : '#fef2f2'} />
            <text x="70" y="445" fontSize="8" fill={profile === 'tiered' ? '#1e40af' : '#b91c1c'} fontWeight="600">
              {profile === 'auto'
                ? '全自动：5 个动作都执行。爆炸半径 = 这个 Agent 能调动的全部能力。'
                : profile === 'strict'
                  ? '全部确认：安全但不可运维 —— 用户第三天就开始无脑点确定，危险的那次也被点掉。'
                  : '三档分离：只读不问、可逆写留审计、不可逆确认、外泄直接拒。确认次数降到 1 次，才有注意力可用。'}
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>权限档位</span>
        {PROFILES.map((p) => (
          <button key={p.k} type="button" className={'demo-btn' + (profile === p.k ? ' primary' : '')} onClick={() => setProfile(p.k)}>
            {p.label}
          </button>
        ))}
        <span className="demo-readout">
          执行 <b>{runN}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          确认 <b style={{ color: confirmN >= 4 ? '#b91c1c' : undefined }}>{confirmN}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          拒绝 <b>{blockN}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dcfce7' }} />自动执行</span>
        <span><i style={{ background: '#ccfbf1' }} />留审计</span>
        <span><i style={{ background: '#fef3c7' }} />需确认</span>
        <span><i style={{ background: '#fee2e2' }} />拒绝</span>
      </div>
    </div>
  );
};

export default Guard;
