import React, { useState } from 'react';
import { useInView } from './svgkit';

const Q0 = 81;
const Q1 = 87;

const VERSIONS = [
  {
    v: 'v1', q: 82.4, note: '初版：6 规则 + 2 示例', gate: 'ship', gateTxt: '上线', verdict: '回归 0 掉分',
    add: ['你是客服助手，回答要简洁。'], del: ['（空）'], drop: '',
  },
  {
    v: 'v2', q: 83.9, note: '加 3 个 few-shot', gate: 'ship', gateTxt: '上线', verdict: '回归 0 掉分',
    add: ['示例 3：退货运费 → 先查订单状态'], del: [], drop: '',
  },
  {
    v: 'v3', q: 83.1, note: '输出改纯文本', gate: 'block', gateTxt: '拦下', verdict: '用例 3 掉分',
    add: ['直接输出纯文本，不要 JSON。'], del: ['输出格式：{"answer": "..."}'], drop: '格式解析 2 条 + 下游对接 1 条',
  },
  {
    v: 'v4', q: 84.7, note: '加拒答规则', gate: 'ship', gateTxt: '上线', verdict: '回归 0 掉分',
    add: ['材料里没有的信息，答「暂未查到」。'], del: [], drop: '',
  },
  {
    v: 'v5', q: 84.2, note: '缩短 system 省 token', gate: 'skip', gateTxt: '未测', verdict: '线上出问题',
    add: ['你是助手。'], del: ['你是客服助手，回答要简洁。', '（删掉 2 条格式约束）'], drop: '格式合规率 98.2% → 91.5%',
  },
  {
    v: 'v6', q: 85.6, note: '修正示例顺序与字段', gate: 'ship', gateTxt: '上线', verdict: '回归 0 掉分',
    add: ['字段统一 snake_case：order_id'], del: ['字段混用 orderId / order_id'], drop: '',
  },
  {
    v: 'v7', q: 85.4, note: '换模型 v2.1', gate: 'skip', gateTxt: '待重跑', verdict: '口径不可比',
    add: ['（prompt 未改，只换端点）'], del: [], drop: '同一 prompt 换模型，历史分作废',
  },
  {
    v: 'v8', q: 86.1, note: '合并 v6 + 新拒答措辞', gate: 'ship', gateTxt: '上线', verdict: '回归 0 掉分',
    add: ['查不到时给出改写建议。'], del: [], drop: '',
  },
];

const GATE_COLOR = { ship: '#059669', block: '#dc2626', skip: '#d97706' };

const Promptvcs = ({ initialIdx = 4 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);

  const cur = VERSIONS[idx];
  const px = (q) => 96 + ((q - Q0) / (Q1 - Q0)) * 330;
  const rowY = (i) => 56 + i * 27;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">prompt 也是代码：8 个版本，两次事故</div>
        <div className="demo-hint">
          点任意版本看它改了什么、门禁怎么判。v3 想改输出格式，被门禁拦下（掉 3 条用例）；v5 只删了两行 system，没人觉得需要测，线上格式合规率从 98.2% 掉到 91.5%。最常见的回归长得就是这样：小到不像改动。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="prompt 版本演进与回归门禁">
          <defs>
            <clipPath id="pv-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pv-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">八个版本的通过率（横轴 81–87 分）</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">点的高低是分数，点的颜色是门禁结论 —— 绿点是「测过且没掉分」</text>

            {[82, 84, 86].map((q) => (
              <g key={q}>
                <line x1={px(q)} y1="50" x2={px(q)} y2="268" stroke="#f1f5f9" />
                <text x={px(q)} y="284" textAnchor="middle" fontSize="6.1" fill="#94a3b8">{q}</text>
              </g>
            ))}

            <path
              d={VERSIONS.map((v, i) => `${i ? 'L' : 'M'}${px(v.q).toFixed(1)},${rowY(i) + 11}`).join(' ')}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1.4"
            />

            {VERSIONS.map((v, i) => {
              const on = i === idx;
              return (
                <g key={v.v}>
                  <rect x="36" y={rowY(i) - 3} width="806" height="24" rx="5" fill={on ? '#f8fafc' : 'none'} stroke={on ? '#cbd5e1' : 'none'} />
                  <text x="48" y={rowY(i) + 13} fontSize="6.8" fontWeight="700" fill={on ? '#0f172a' : '#64748b'}>{v.v}</text>
                  <text x="440" y={rowY(i) + 13} fontSize="5.7" fill="#64748b">{v.note}</text>
                  <circle cx={px(v.q)} cy={rowY(i) + 11} r={on ? 4.4 : 3} fill={GATE_COLOR[v.gate]} stroke="#ffffff" strokeWidth="1.2" />
                  <text x={px(v.q) + 8} y={rowY(i) + 14} fontSize="6" fontWeight="700" fill="#475569">{v.q.toFixed(1)}</text>
                  <rect x="600" y={rowY(i) + 2} width="56" height="15" rx="7" fill={GATE_COLOR[v.gate]} opacity="0.14" />
                  <text x="628" y={rowY(i) + 13} textAnchor="middle" fontSize="5.7" fontWeight="700" fill={GATE_COLOR[v.gate]}>{v.gateTxt}</text>
                  <text x="668" y={rowY(i) + 13} fontSize="5.6" fill={v.gate === 'ship' ? '#94a3b8' : GATE_COLOR[v.gate]}>{v.verdict}</text>
                </g>
              );
            })}

            {/* 详情区 */}
            <rect x="40" y="296" width="800" height="66" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="296" width="4" height="66" rx="2" fill={GATE_COLOR[cur.gate]} />
            <text x="56" y="313" fontSize="6.4" fontWeight="700" fill="#0f172a">{cur.v} 改了什么</text>
            {cur.del.slice(0, 2).map((d, i) => (
              <text key={`d${i}`} x="56" y={326 + i * 10} fontSize="5.9" fill="#b91c1c">− {d}</text>
            ))}
            {cur.add.slice(0, 2).map((a, i) => (
              <text key={`a${i}`} x="56" y={326 + (Math.min(cur.del.length, 2) + i) * 10} fontSize="5.9" fill="#047857">+ {a}</text>
            ))}

            <line x1="470" y1="306" x2="470" y2="352" stroke="#e2e8f0" />
            <text x="486" y="313" fontSize="6.4" fontWeight="700" fill={GATE_COLOR[cur.gate]}>{cur.gateTxt}</text>
            <text x="486" y="329" fontSize="5.9" fill="#475569">{cur.drop || '40 条回归用例全部通过'}</text>
            <text x="486" y="345" fontSize="5.6" fill="#94a3b8">固定组合 3 条：线上 / 候选 / 回滚，其余 69 种不测</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>版本</span>
        {VERSIONS.map((v, i) => (
          <button key={v.v} type="button" className={'demo-btn' + (i === idx ? ' primary' : '')} onClick={() => setIdx(i)}>
            {v.v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>{cur.q.toFixed(1)} 分</span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#059669' }} />测过、上线</span>
        <span><i style={{ background: '#dc2626' }} />门禁拦下</span>
        <span><i style={{ background: '#d97706' }} />未测 / 待重跑</span>
      </div>
    </div>
  );
};

export default Promptvcs;
