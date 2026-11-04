import React, { useState } from 'react';
import { useInView } from './svgkit';

const TOOLS = [
  {
    k: 'query_order',
    zh: '查订单',
    impl: 'SELECT * FROM orders WHERE id = ?',
    trigger: '按订单号查状态与物流。用户给了订单号才用；只给手机号先用搜索。',
  },
  {
    k: 'search_orders',
    zh: '搜订单',
    impl: 'ES 模糊检索索引 order_v3',
    trigger: '用户只给了手机号或商品名时，先用它找到订单号。',
  },
  {
    k: 'refund_policy',
    zh: '查政策',
    impl: '从向量库检索 collection=policy',
    trigger: '问规则、期限、条件时用。不涉及具体订单，只要政策原文。',
  },
  {
    k: 'submit_refund',
    zh: '提交退款',
    impl: 'POST /api/refund',
    trigger: '已有订单号且用户明确要求退款时用。会真实提交，不可撤销。',
  },
];

const REQS = [
  { q: '订单 A001024 到哪了', right: 'query_order' },
  { q: '我手机号 138xxxx 下的订单', right: 'search_orders' },
  { q: '定制商品能退吗', right: 'refund_policy' },
  { q: 'A001024 帮我退了', right: 'submit_refund' },
  { q: '我上次买的那单要退', right: 'search_orders' },
  { q: '拆封了还能退吗', right: 'refund_policy' },
  { q: '这单多少钱来着', right: 'query_order' },
  { q: '退款到账要几天', right: 'refund_policy' },
];

const WRONG = {
  trigger: {},
  name: { 2: 'query_order', 4: 'query_order', 7: 'query_order' },
  impl: { 1: 'query_order', 3: 'submit_refund', 6: 'refund_policy' },
};

const MODES = [
  { k: 'trigger', label: '写触发条件' },
  { k: 'name', label: '只写名字' },
  { k: 'impl', label: '写实现' },
];

const ToolSchema = ({ initialMode = 'trigger' }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);

  const wrongMap = WRONG[mode] || {};
  const rows = REQS.map((r, i) => {
    const chosen = wrongMap[i] || r.right;
    return { ...r, chosen, ok: chosen === r.right };
  });
  const wrongN = rows.filter((r) => !r.ok).length;
  const schemaTok = TOOLS.length * 120;

  const descOf = (t) => {
    if (mode === 'impl') return t.impl;
    if (mode === 'name') return '（没有说明，模型只看到一个名字）';
    return t.trigger;
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">schema 怎么写，选择就怎么错</div>
        <div className="demo-hint">
          同一批请求、同一组工具，只改 description 的写法。切到「只写名字」看第 3、5、8 条开始选错，
          切到「写实现」看第 2、4、7 条被实现细节带偏。工具描述决定「什么时候用我」，这段文字是整套系统里最被低估的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 500" className="demo-svg" role="img" aria-label="工具描述写法对工具选择的影响">
          <defs>
            <clipPath id="ts-clip"><rect x="6" y="4" width="868" height="492" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ts-clip)">
            <text x="40" y="30" fontSize="9.5" fill="#94a3b8">
              工具定义（4 个 × 约 120 token）
            </text>
            <text x="420" y="30" fontSize="9.5" fill="#94a3b8">
              8 条用户请求 → 模型选中的工具
            </text>

            {TOOLS.map((t, i) => {
              const y = 42 + i * 90;
              return (
                <g key={t.k}>
                  <rect x="40" y={y} width="352" height="82" rx="8" fill="#ffffff" stroke="#e2e8f0" />
                  <rect x="40" y={y} width="4" height="82" rx="2" fill="#0f766e" />
                  <text x="56" y={y + 20} fontSize="9.5" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                    {t.k}
                  </text>
                  <text x="376" y={y + 20} textAnchor="end" fontSize="8" fill="#94a3b8">{t.zh}</text>
                  <foreignObject x="56" y={y + 28} width="320" height="46">
                    <div
                      style={{
                        fontSize: '8px',
                        lineHeight: 1.5,
                        color: mode === 'trigger' ? '#334155' : '#b45309',
                        fontFamily: mode === 'impl' ? 'monospace' : 'inherit',
                      }}
                    >
                      {descOf(t)}
                    </div>
                  </foreignObject>
                </g>
              );
            })}

            {rows.map((r, i) => {
              const y = 42 + i * 46;
              const tool = TOOLS.find((t) => t.k === r.chosen);
              return (
                <g key={r.q}>
                  <rect x="420" y={y} width="420" height="40" rx="8" fill={r.ok ? '#f0fdf4' : '#fef2f2'} stroke={r.ok ? '#bbf7d0' : '#fecaca'} />
                  <text x="436" y={y + 17} fontSize="8.5" fill="#0f172a">{r.q}</text>
                  <rect x="436" y={y + 23} width="104" height="13" rx="7" fill={r.ok ? '#dcfce7' : '#fee2e2'} />
                  <text x="488" y={y + 32.5} textAnchor="middle" fontSize="7" fontWeight="600" fill={r.ok ? '#15803d' : '#b91c1c'}>
                    {tool ? tool.zh : '—'}
                  </text>
                  {!r.ok ? (
                    <text x="548" y={y + 32.5} fontSize="7" fill="#b91c1c">
                      ✗ 应为 {TOOLS.find((t) => t.k === r.right).zh}
                    </text>
                  ) : (
                    <text x="548" y={y + 32.5} fontSize="7" fill="#15803d">✓ 正确</text>
                  )}
                  <text x="826" y={y + 17} textAnchor="end" fontSize="8" fontWeight="700" fill={r.ok ? '#15803d' : '#b91c1c'}>
                    #{i + 1}
                  </text>
                </g>
              );
            })}

            {/* token 账 */}
            <rect x="420" y="486" width="420" height="1" fill="none" />
            <line x1="40" y1="428" x2="840" y2="428" stroke="#e2e8f0" />
            <rect x="40" y="440" width="800" height="46" rx="8" fill={wrongN === 0 ? '#f0fdf4' : '#fff7ed'} stroke={wrongN === 0 ? '#bbf7d0' : '#fed7aa'} />
            <text x="56" y="459" fontSize="8.5" fontWeight="600" fill={wrongN === 0 ? '#15803d' : '#b45309'}>
              {wrongN === 0
                ? `选对 8/8。schema 共 ${schemaTok} token，占 8 步循环（19800）的 2.4% —— 4 个工具的成本可以忽略。`
                : `选错 ${wrongN}/8。注意同一批请求在另一种写法下是对的 —— 错的不是模型，是描述。`}
            </text>
            <text x="56" y="476" fontSize="8" fill={wrongN === 0 ? '#15803d' : '#b45309'}>
              工具扩到 20 个：schema 2400 token，占 8 步循环的 12%，且描述开始互相重叠 —— 这就是必须分组的原因。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>description 写法</span>
        {MODES.map((m) => (
          <button
            key={m.k}
            type="button"
            className={'demo-btn' + (mode === m.k ? ' primary' : '')}
            onClick={() => setMode(m.k)}
          >
            {m.label}
          </button>
        ))}
        <span className="demo-readout">
          选错 <b style={{ color: wrongN ? '#b91c1c' : '#15803d' }}>{wrongN}</b> / 8
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          schema {schemaTok} token
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f766e' }} />工具定义</span>
        <span><i style={{ background: '#dcfce7' }} />选对</span>
        <span><i style={{ background: '#fee2e2' }} />选错</span>
      </div>
    </div>
  );
};

export default ToolSchema;
