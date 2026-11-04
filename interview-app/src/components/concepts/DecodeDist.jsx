import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

// 提示词「今天天气真」之后，模型给出的 8 个候选和它们的原始分数（logits）
const LOGITS = [
  { w: '好', z: 3.2 },
  { w: '不错', z: 2.8 },
  { w: '冷', z: 2.3 },
  { w: '热', z: 2.1 },
  { w: '差', z: 1.4 },
  { w: '一般', z: 0.9 },
  { w: '奇怪', z: -0.4 },
  { w: '是的', z: -1.6 },
];

const softmax = (zs) => {
  const m = Math.max(...zs);
  const e = zs.map((z) => Math.exp(z - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};

const DecodeDist = ({ initialTemp = 1, initialTopK = 8, initialTopP = 1 }) => {
  const [wrapRef] = useInView();
  const [temp, setTemp] = useState(initialTemp);
  const [topK, setTopK] = useState(initialTopK);
  const [topP, setTopP] = useState(initialTopP);

  const { rows, keptSum, cutK, cutP } = useMemo(() => {
    const raw = softmax(LOGITS.map((l) => l.z));
    const adj = softmax(LOGITS.map((l) => l.z / Math.max(0.05, temp)));
    const order = LOGITS.map((_, i) => i).sort((a, b) => adj[b] - adj[a]);
    const rankOf = new Array(LOGITS.length);
    order.forEach((idx, r) => { rankOf[idx] = r; });

    // top-p：按概率从大到小累加，累计一旦越过 p，后面的全砍掉
    let acc = 0;
    const pKeep = new Array(LOGITS.length).fill(false);
    for (const idx of order) {
      if (acc >= topP) break;
      pKeep[idx] = true;
      acc += adj[idx];
    }

    const keep = LOGITS.map((_, i) => rankOf[i] < topK && pKeep[i]);
    const sum = LOGITS.reduce((s, _, i) => s + (keep[i] ? adj[i] : 0), 0);
    return {
      rows: LOGITS.map((l, i) => ({
        ...l,
        raw: raw[i],
        p: adj[i],
        keep: keep[i],
        cutBy: !keep[i] ? (rankOf[i] >= topK ? 'k' : 'p') : null,
        final: keep[i] ? adj[i] / sum : 0,
      })),
      keptSum: sum,
      cutK: LOGITS.filter((_, i) => rankOf[i] >= topK).length,
      cutP: LOGITS.filter((_, i) => rankOf[i] < topK && !pKeep[i]).length,
    };
  }, [temp, topK, topP]);

  const maxP = Math.max(...rows.map((r) => r.p));
  const greedy = temp <= 0.15;
  const lead = rows.reduce((a, b) => (b.p > a.p ? b : a), rows[0]);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一个分布，五种取词方式</div>
        <div className="demo-hint">
          提示词是「今天天气真」。模型输出的是 8 个候选词上的概率，不是一句话。温度改变分布的陡峭程度，
          top-k 只留前 k 个，top-p 只留累计概率到 p 的那一小撮 —— 三个旋钮都在做同一件事：
          <b> 把尾巴砍掉，再从头部抽一个。</b>
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="温度 top-k top-p 对词分布的影响">
          <defs>
            <clipPath id="dec-clip"><rect x="8" y="6" width="864" height="458" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#dec-clip)">
            <text x="40" y="42" fontSize="10" fill="#94a3b8">提示词</text>
            <rect x="92" y="26" width="132" height="24" rx="5" fill="#f1f5f9" stroke="#e2e8f0" />
            <text x="158" y="42" textAnchor="middle" fontSize="11" fill="#334155">今天天气真</text>
            <text x="238" y="42" fontSize="10" fill="#94a3b8">→ 下一个词在这 8 个候选上取值</text>

            <text x="40" y="72" fontSize="9" fill="#cbd5e1">
              灰条 = 原始概率（T=1）　彩色条 = 当前设置下的最终概率
            </text>

            {rows.map((r, i) => {
              const y = 88 + i * 34;
              const bw = 330;
              const wRaw = r.raw * bw;
              const wP = r.p * bw;
              const isLead = r === lead && !greedy;
              return (
                <g key={r.w}>
                  <text x="40" y={y + 15} fontSize="11" fontWeight={r.keep ? 700 : 400} fill={r.keep ? '#0f172a' : '#cbd5e1'}>
                    {r.w}
                  </text>
                  <text x="92" y={y + 15} fontSize="9" fill="#cbd5e1">
                    {r.z.toFixed(1)}
                  </text>

                  {/* 原始概率底条 */}
                  <rect x="132" y={y + 3} width={Math.max(1, wRaw)} height="13" rx="3" fill="#eef2f7" />
                  {/* 当前概率 */}
                  <rect
                    x="132"
                    y={y + 3}
                    width={Math.max(1, wP)}
                    height="13"
                    rx="3"
                    fill={r.keep ? (isLead ? '#1d4ed8' : '#93b4f5') : '#e2e8f0'}
                    fillOpacity={r.keep ? 1 : 0.7}
                  />
                  <text x={132 + Math.max(6, wP) + 8} y={y + 15} fontSize="9.5" fill={r.keep ? '#334155' : '#cbd5e1'} fontWeight={r.keep ? 600 : 400}>
                    {(r.p * 100).toFixed(1)}%
                  </text>
                  {r.keep ? (
                    <text x={132 + bw + 42} y={y + 15} fontSize="9" fill="#0f766e" fontWeight="600">
                      → {(r.final * 100).toFixed(1)}%
                    </text>
                  ) : (
                    <text x={132 + bw + 42} y={y + 15} fontSize="9" fill="#e11d48">
                      {r.cutBy === 'k' ? '被 top-k 砍' : '被 top-p 砍'}
                    </text>
                  )}
                  {r.keep ? <circle cx="128" cy={y + 9.5} r="2.6" fill="#0f766e" /> : null}
                </g>
              );
            })}

            {/* 右侧说明 */}
            <rect x="600" y="88" width="240" height="176" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="616" y="110" fontSize="10.5" fontWeight="700" fill="#0f172a">当前设置</text>
            <text x="616" y="132" fontSize="9.5" fill="#475569">温度 T = {temp.toFixed(2)}</text>
            <text x="616" y="150" fontSize="9.5" fill="#475569">top-k = {topK}</text>
            <text x="616" y="168" fontSize="9.5" fill="#475569">top-p = {topP.toFixed(2)}</text>
            <line x1="616" y1="180" x2="824" y2="180" stroke="#e2e8f0" />
            <text x="616" y="198" fontSize="9.5" fill="#475569">
              保留 <tspan fontWeight="700" fill="#0f766e">{8 - cutK - cutP}</tspan> 个候选，累计 {(keptSum * 100).toFixed(1)}%
            </text>
            <text x="616" y="216" fontSize="9" fill="#94a3b8">
              top-k 先砍掉 {cutK} 个，top-p 再砍 {cutP} 个
            </text>
            <text x="616" y="240" fontSize="9" fill="#1d4ed8" fontWeight="600">
              {greedy ? '温度接近 0 → 等价于贪心，永远选第一名' : `采样结果约 ${(lead.p * 100).toFixed(0)}% 落在「${lead.w}」`}
            </text>

            <text x="40" y="364" fontSize="10" fontWeight="700" fill="#0f172a">五个档位对应五种写法</text>
            <text x="40" y="380" fontSize="9" fill="#64748b">
              贪心（T→0，确定但死板）· beam search（同时留 k 条路，适合翻译）
            </text>
            <text x="40" y="396" fontSize="9" fill="#64748b">
              温度（改陡峭程度）· top-k（砍绝对名次）· top-p（砍概率质量，自适应）
            </text>

            <line x1="40" y1="410" x2="840" y2="410" stroke="#e2e8f0" />
            <text x="40" y="428" fontSize="9.5" fill="#92400e">
              经验值：写作 0.7–0.9；需要稳定输出（抽取、代码）0.0–0.2；创意发散 1.0–1.2。
            </text>
            <text x="40" y="446" fontSize="9.5" fill="#64748b">
              top-p 比 top-k 更常用：候选多的时候 0.9 会自动多留几个，候选少的时候自动少留 —— 名次固定的 top-k 做不到这点。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <label className="demo-slider">
          温度 {temp.toFixed(2)}
          <input type="range" min="0.05" max="2" step="0.05" value={temp} onChange={(e) => setTemp(parseFloat(e.target.value))} />
        </label>
        {[1, 3, 5, 8].map((k) => (
          <button key={k} type="button" className={'demo-btn' + (k === topK ? ' primary' : '')} onClick={() => setTopK(k)}>
            top-{k}
          </button>
        ))}
        <label className="demo-slider">
          top-p {topP.toFixed(2)}
          <input type="range" min="0.5" max="1" step="0.05" value={topP} onChange={(e) => setTopP(parseFloat(e.target.value))} />
        </label>
        <span className="demo-readout">
          保留 <b>{8 - cutK - cutP}/8</b> · 最大概率 <b>{(maxP * 100).toFixed(0)}%</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />当前最可能</span>
        <span><i style={{ background: '#93b4f5' }} />其他候选</span>
        <span><i style={{ background: '#e2e8f0' }} />被裁掉</span>
        <span><i style={{ background: '#eef2f7' }} />原始分布（T=1）</span>
      </div>
    </div>
  );
};

export default DecodeDist;
