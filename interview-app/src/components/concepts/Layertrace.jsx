import React, { useState } from 'react';
import { useInView } from './svgkit';

// 一条请求穿过五层：固定段 + 随输出 token 增长的解码段
const TTFT = 380;
const PER_TOK = 0.52;
const SLO = 1500;
const SPAN = 1800;
const X0 = 124;
const X1 = 654;

const Layertrace = ({ initialTokens = 1000 }) => {
  const [wrapRef] = useInView();
  const [tok, setTok] = useState(initialTokens);

  const decode = Math.round(tok * PER_TOK);
  const segs = [
    { k: '接入', sub: '鉴权 · 限流 · 灰度路由', d: 25, c: '#cbd5e1' },
    { k: '编排', sub: '拼 prompt · 工具调度', d: 45, c: '#94a3b8' },
    { k: '检索', sub: '向量 180 + 重排 120', d: 300, c: '#0ea5e9' },
    { k: '模型首字', sub: 'TTFT / prefill', d: TTFT, c: '#7c3aed' },
    { k: '输出解码', sub: `${tok} token × ${PER_TOK}ms`, d: decode, c: '#a855f7' },
    { k: '后处理', sub: '过滤 · 格式化 · 引用', d: 60, c: '#cbd5e1' },
  ];

  const total = segs.reduce((s, x) => s + x.d, 0);
  const px = (ms) => X0 + (ms / SPAN) * (X1 - X0);
  const over = total > SLO;
  const modelPct = ((TTFT + decode) / total) * 100;
  const rest = 25 + 45 + 300 + 60;

  let acc = 0;
  const rows = segs.map((s) => {
    const start = acc;
    acc += s.d;
    return { ...s, start, end: acc };
  });

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">1330ms 里，900ms 在等模型吐字</div>
        <div className="demo-hint">
          拖动输出长度：前四段加起来只有 750ms，而解码段按 0.52ms/token 线性增长。拉到 1330 token 左右，端到端就会撞上 1500ms 的 SLO 线——这时能砍的只有输出，不是检索。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="一条请求在五层里的耗时分解">
          <defs>
            <clipPath id="lt-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#lt-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">一次请求的时间去哪儿了（甘特图，横向为累计毫秒）</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">每一段都是前一段结束后才开始——串行链路里，总延迟是加不是乘</text>

            {/* 时间刻度 */}
            {[0, 500, 1000, 1500].map((ms) => (
              <g key={ms}>
                <line x1={px(ms)} y1="58" x2={px(ms)} y2="252" stroke={ms === 1500 ? 'none' : '#f1f5f9'} />
                <text x={px(ms)} y="270" textAnchor="middle" fontSize="6.2" fill="#94a3b8">{ms}</text>
              </g>
            ))}
            <text x="660" y="270" fontSize="6.2" fill="#94a3b8">ms</text>

            {/* SLO 线 */}
            <line x1={px(SLO)} y1="52" x2={px(SLO)} y2="256" stroke="#dc2626" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x={px(SLO) + 5} y="60" fontSize="6.2" fontWeight="700" fill="#dc2626">SLO 1500</text>

            {rows.map((s, i) => {
              const y = 66 + i * 31;
              const w = Math.max(2, px(s.end) - px(s.start));
              const dark = i === 3 || i === 4;
              return (
                <g key={s.k}>
                  <text x="40" y={y + 9} fontSize="6.6" fontWeight="700" fill="#0f172a">{s.k}</text>
                  <text x="40" y={y + 19} fontSize="5.6" fill="#94a3b8">{s.sub}</text>
                  <rect x={px(s.start)} y={y} width={w} height="22" rx="4" fill={s.c} opacity={dark ? 0.95 : 0.75} />
                  <text
                    x={px(s.start) + w + 5}
                    y={y + 15}
                    fontSize="6.2"
                    fontWeight="700"
                    fill={dark ? '#4c1d95' : '#475569'}
                  >
                    {s.d}
                  </text>
                </g>
              );
            })}

            {/* 右栏读数 */}
            <rect x="684" y="60" width="158" height="104" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="696" y="76" fontSize="6" fill="#94a3b8">端到端</text>
            <text x="696" y="98" fontSize="17" fontWeight="700" fill={over ? '#dc2626' : '#0f172a'}>{total}</text>
            <text x="780" y="98" fontSize="7" fill="#94a3b8">ms</text>
            <text x="696" y="116" fontSize="6.2" fill="#64748b">模型占 {modelPct.toFixed(1)}%</text>
            <text x="696" y="132" fontSize="6.2" fill={over ? '#dc2626' : '#059669'}>
              {over ? `超 SLO ${total - SLO}ms` : `余量 ${SLO - total}ms`}
            </text>
            <text x="696" y="150" fontSize="6" fill="#94a3b8">其余四段只占 {rest}ms</text>

            <rect x="684" y="174" width="158" height="76" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="696" y="190" fontSize="6" fontWeight="700" fill="#0f172a">想再快，先看这里</text>
            <text x="696" y="206" fontSize="5.9" fill="#475569">解码 {decode}ms 是 1 行 1 行吐出来的</text>
            <text x="696" y="220" fontSize="5.9" fill="#475569">砍半输出 = 省 {Math.round(decode / 2)}ms</text>
            <text x="696" y="234" fontSize="5.9" fill="#dc2626">检索压到 0 也只省 300ms</text>

            {/* 结论 */}
            <rect x="40" y="286" width="800" height="62" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="286" width="4" height="62" rx="2" fill="#7c3aed" />
            <text x="56" y="303" fontSize="6.9" fontWeight="700" fill="#0f172a">分层的第一个用处：把「接口慢」拆成能下手的两三段</text>
            <text x="56" y="318" fontSize="6.2" fill="#475569">优化顺序按占比排：模型 67.7% → 检索 22.6% → 其余 9.7%。反过来先优化那 9.7%，最多省 130ms。</text>
            <text x="56" y="332" fontSize="6.2" fill="#475569">第二个用处是归因：每条 trace 打上五段的 span，出事时能直接说「是重排慢了 200ms」，而不是「今天有点慢」。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>输出长度</span>
        <input
          type="range"
          min="200"
          max="1600"
          step="100"
          value={tok}
          onChange={(e) => setTok(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="输出 token 数"
        />
        <span className="demo-readout">{tok} token</span>
        <span className="demo-readout" style={{ marginLeft: 'auto', color: over ? '#dc2626' : undefined }}>
          {total}ms / SLO {SLO}ms
        </span>
      </div>

      <div className="demo-legend">
        {segs.map((s) => (
          <span key={s.k}><i style={{ background: s.c }} />{s.k}</span>
        ))}
        <span>串行相加，不是并行</span>
      </div>
    </div>
  );
};

export default Layertrace;
