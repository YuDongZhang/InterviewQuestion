import React, { useState } from 'react';
import { useInView } from './svgkit';

const CAP = 6144;
const TURN_TOK = 160;

const FIELDS = [
  { k: 'order_id', v: 'A001024', at: 1 },
  { k: 'issue', v: 'refund', at: 3 },
  { k: 'identity_verified', v: 'true', at: 7 },
  { k: 'signed_days_ago', v: '9', at: 9 },
  { k: 'category', v: 'custom', at: 11 },
  { k: 'refund_eligible', v: 'false', at: 12 },
  { k: 'stage', v: 'awaiting', at: 26 },
];

const VECS = [
  { t: 3, txt: '偏好：先短信通知' },
  { t: 11, txt: 'VIP，退款可直批' },
  { t: 24, txt: '常用地址：公司' },
];

const AgentMemory = ({ initialTurn = 30, initialMode = 'tiered' }) => {
  const [wrapRef] = useInView();
  const [turn, setTurn] = useState(initialTurn);
  const [mode, setMode] = useState(initialMode);

  const tiered = mode === 'tiered';
  const ctxTok = tiered ? Math.min(turn, 8) * TURN_TOK : turn * TURN_TOK;
  const over = Math.max(0, ctxTok - CAP);
  const pct = Math.min(1, ctxTok / CAP);
  const lost = !tiered && turn > 38;

  const shown = FIELDS.filter((f) => f.at <= turn);
  const vecs = VECS.filter((v) => v.t <= turn);

  const BX = 56;
  const BW = 240;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">三层记忆，各自装了什么</div>
        <div className="demo-hint">
          一次 50 轮的客服会话，逐轮前进。上下文会滑动（只留最近 8 轮），状态机里的字段被逐步填上，向量库只在特定几轮写入。
          切到「全塞历史」，第 39 轮窗口就满了 —— 而第 1 轮那个订单号，正是最该留下的东西。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 480" className="demo-svg" role="img" aria-label="Agent 的三层记忆：上下文、状态机、向量库">
          <defs>
            <clipPath id="am-clip"><rect x="6" y="4" width="868" height="472" rx="12" /></clipPath>
            <pattern id="am-over" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="#fee2e2" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#ef4444" strokeWidth="2" />
            </pattern>
          </defs>
          <g clipPath="url(#am-clip)">
            <text x="40" y="30" fontSize="9.5" fill="#94a3b8">工作记忆（窗口内）</text>
            <text x="324" y="30" fontSize="9.5" fill="#94a3b8">结构化事实（宿主变量）</text>
            <text x="600" y="30" fontSize="9.5" fill="#94a3b8">长期记忆（向量库）</text>

            {/* 上下文 */}
            <rect x="40" y="42" width="272" height="286" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="56" y="62" fontSize="8" fill="#64748b">
              {tiered ? '最近 8 轮（滑动窗口）' : `全部 ${turn} 轮（不滑动）`}
            </text>
            <rect x={BX} y="70" width={BW} height="18" rx="4" fill="#f1f5f9" />
            <rect x={BX} y="70" width={Math.max(2, BW * pct)} height="18" rx="4" fill={over ? '#ef4444' : '#1d4ed8'} fillOpacity="0.85" />
            {over > 0 ? <rect x={BX + BW * (CAP / ctxTok)} y="70" width={BW * (1 - CAP / ctxTok)} height="18" fill="url(#am-over)" /> : null}
            <text x={BX} y="104" fontSize="8" fill={over ? '#b91c1c' : '#475569'} fontWeight="600">
              {ctxTok} / {CAP} token{over ? `　超 ${over}` : ''}
            </text>
            <text x={BX} y="120" fontSize="7.5" fill="#94a3b8">
              {tiered ? '旧轮次被折叠成一句摘要' : '每轮都完整保留，直到装不下'}
            </text>

            {tiered ? (
              <g>
                {Array.from({ length: Math.min(turn, 8) }, (_, i) => {
                  const t = turn - Math.min(turn, 8) + i + 1;
                  const y = 136 + i * 22;
                  return (
                    <g key={t}>
                      <rect x={BX} y={y} width="72" height="17" rx="4" fill="#eff6ff" />
                      <text x={BX + 36} y={y + 12} textAnchor="middle" fontSize="7" fill="#1d4ed8">第 {t} 轮</text>
                      <text x={BX + 82} y={y + 12} fontSize="7" fill="#94a3b8">
                        {t === turn ? '← 当前' : ''}
                      </text>
                    </g>
                  );
                })}
                <text x={BX} y={318} fontSize="7.5" fill="#94a3b8">更早的轮次：压成「之前确认过是定制商品」一句</text>
              </g>
            ) : (
              <g>
                {Array.from({ length: 10 }, (_, i) => {
                  const t = turn - 9 + i;
                  if (t < 1) return null;
                  const y = 136 + i * 18;
                  return (
                    <text key={t} x={BX} y={y} fontSize="7" fill={t <= 1 ? '#b91c1c' : '#94a3b8'}>
                      {t <= 1 ? `第 ${t} 轮：order_id A001024 ← 关键实体` : `第 ${t} 轮：……`}
                    </text>
                  );
                })}
                <text x={BX} y={318} fontSize="7.5" fill={lost ? '#b91c1c' : '#94a3b8'}>
                  {lost ? '第 39 轮起超窗，第 1 轮的订单号已被挤出' : '还没满，但离满不远了'}
                </text>
              </g>
            )}

            {/* 状态机 */}
            <rect x="324" y="42" width="264" height="286" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="340" y="62" fontSize="8" fill="#64748b">7 个字段 ≈ 80 token，全程都在</text>
            {FIELDS.map((f, i) => {
              const filled = f.at <= turn;
              const y = 78 + i * 30;
              return (
                <g key={f.k}>
                  <rect x="340" y={y} width="232" height="24" rx="5" fill={filled ? '#f0fdf4' : '#f8fafc'} stroke={filled ? '#bbf7d0' : '#e2e8f0'} />
                  <text x="350" y={y + 15} fontSize="7" fill={filled ? '#166534' : '#cbd5e1'} fontFamily="monospace">{f.k}</text>
                  <text x="562" y={y + 15} textAnchor="end" fontSize="7" fontWeight={filled ? '700' : '400'} fill={filled ? '#15803d' : '#cbd5e1'} fontFamily="monospace">
                    {filled ? f.v : '—'}
                  </text>
                </g>
              );
            })}
            <text x="340" y="318" fontSize="7.5" fill="#94a3b8">
              任务结束清空；跨任务字段带 TTL
            </text>

            {/* 向量库 */}
            <rect x="600" y="42" width="240" height="286" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="616" y="62" fontSize="8" fill="#64748b">只在「值得复用」的轮次写入</text>
            {VECS.map((v, i) => {
              const on = v.t <= turn;
              const y = 80 + i * 62;
              return (
                <g key={v.txt}>
                  <rect x="616" y={y} width="208" height="50" rx="7" fill={on ? '#f5f3ff' : '#f8fafc'} stroke={on ? '#ddd6fe' : '#e2e8f0'} strokeDasharray={on ? '0' : '3 3'} />
                  <text x="628" y={y + 18} fontSize="7" fill={on ? '#6d28d9' : '#cbd5e1'} fontWeight="600">
                    {on ? `第 ${v.t} 轮写入` : `第 ${v.t} 轮才写`}
                  </text>
                  <text x="628" y={y + 34} fontSize="7.5" fill={on ? '#334155' : '#cbd5e1'}>{v.txt}</text>
                </g>
              );
            })}
            <text x="616" y="290" fontSize="7.5" fill="#94a3b8">写入前要问：可复用吗、会过期吗、</text>
            <text x="616" y="304" fontSize="7.5" fill="#94a3b8">谁负责删、冲突怎么办</text>

            <line x1="40" y1="344" x2="840" y2="344" stroke="#e2e8f0" />
            <rect x="40" y="356" width="800" height="60" rx="8" fill={over ? '#fef2f2' : '#eff6ff'} stroke={over ? '#fecaca' : '#bfdbfe'} />
            <text x="56" y="376" fontSize="9" fontWeight="600" fill={over ? '#b91c1c' : '#1e40af'}>
              {over
                ? `${turn} 轮全塞进上下文 = ${ctxTok} token，超窗 ${over}。摘要压缩会丢掉订单号 —— 而它正是整个任务的关键。`
                : tiered
                  ? `上下文稳定在 ${ctxTok} token，因为只留最近 8 轮；关键事实不靠「记得」，靠状态机那个 80 token 的 JSON。`
                  : `${ctxTok} token 还能装下，但它在长任务里必然爆 —— 而爆的代价是丢掉最早的、往往最关键的信息。`}
            </text>
            <text x="56" y="396" fontSize="8" fill={over ? '#b91c1c' : '#1e40af'}>
              原则：能放进结构化字段的不要靠检索，能靠检索的不要往上下文里塞；最实用的是把记忆做成工具，让模型按需查。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>会话轮次</span>
        <button type="button" className="demo-btn" onClick={() => setTurn(Math.max(1, turn - 5))}>−5</button>
        <span className="demo-readout" style={{ minWidth: '2.6rem', textAlign: 'center' }}>{turn}</span>
        <button type="button" className="demo-btn" onClick={() => setTurn(Math.min(50, turn + 5))}>+5</button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>上下文</span>
        <button type="button" className={'demo-btn' + (tiered ? '' : ' primary')} onClick={() => setMode('historyOnly')}>
          全塞历史
        </button>
        <button type="button" className={'demo-btn' + (tiered ? ' primary' : '')} onClick={() => setMode('tiered')}>
          三层分离
        </button>
        <span className="demo-readout">
          上下文 <b style={{ color: over ? '#b91c1c' : undefined }}>{ctxTok}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          字段 {shown.length}/7
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />上下文</span>
        <span><i style={{ background: '#bbf7d0' }} />状态机已填</span>
        <span><i style={{ background: '#ddd6fe' }} />向量库已写</span>
        <span><i style={{ background: '#ef4444' }} />超窗</span>
      </div>
    </div>
  );
};

export default AgentMemory;
