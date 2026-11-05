import React, { useState } from 'react';
import { useInView } from './svgkit';

// 反馈漏斗：每级的留存比例
const STAGES = [
  { k: '当月请求', r: 1, col: '#cbd5e1', sub: '分母' },
  { k: '收到明确反馈', r: 0.032, col: '#94a3b8', sub: '点赞/点踩 3.2%' },
  { k: '附带文字说明', r: 0.31, col: '#0ea5e9', sub: '只说「差」的没法用' },
  { k: '能定位到 trace', r: 0.58, col: '#0284c7', sub: '可复现才可修' },
  { k: '归并成独立缺陷', r: 0.42, col: '#7c3aed', sub: '去重后才是样本' },
];
const ANNOT_COST = 6; // 元/条（含复核）

const Fbfunnel = ({ initialReq = 100 }) => {
  const [wrapRef] = useInView();
  const [reqK, setReqK] = useState(initialReq);

  const total = reqK * 1000;
  const counts = [];
  let cur = total;
  STAGES.forEach((s, i) => {
    if (i > 0) cur *= s.r;
    counts.push(cur);
  });
  const final = counts[counts.length - 1];
  const perCase = total / final;
  const annot = final * ANNOT_COST;

  const X0 = 40;
  const X1 = 560;
  const BX = 196;
  const BW = 364;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">10 万次请求，换来 242 条能用的难例</div>
        <div className="demo-hint">
          五级漏斗每级都掉一大截，最狠的一刀是「能定位到 trace」——58% 的反馈因为没有可回放的上下文，根本无从修起。所以 trace 不是运维设施，它是数据闭环的原料。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="用户反馈到难例集的漏斗">
          <defs>
            <clipPath id="ff-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ff-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">从「用户点了踩」到「进评测集」，中间丢了 99.8%</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">宽度按数量等比；每行右侧是相对上一级的留存率</text>

            {STAGES.map((s, i) => {
              const y = 58 + i * 46;
              const w = Math.max(3, (counts[i] / total) * BW);
              const keep = i === 0 ? null : counts[i] / counts[i - 1];
              return (
                <g key={s.k}>
                  <text x={X0} y={y + 10} fontSize="6.6" fontWeight="700" fill="#0f172a">{s.k}</text>
                  <text x={X0} y={y + 22} fontSize="5.6" fill="#94a3b8">{s.sub}</text>
                  <rect x={BX} y={y} width={w} height="28" rx="4" fill={s.col} opacity="0.9" />
                  <text x={BX + w + 7} y={y + 18} fontSize="6.4" fontWeight="700" fill="#0f172a">
                    {counts[i] >= 1000 ? Math.round(counts[i]).toLocaleString() : counts[i].toFixed(0)}
                  </text>
                  {keep !== null && (
                    <text x={X1 + 60} y={y + 18} textAnchor="end" fontSize="6.1" fill="#b91c1c">
                      ×{(keep * 100).toFixed(keep < 0.1 ? 1 : 0)}%
                    </text>
                  )}
                </g>
              );
            })}

            {/* 出口 */}
            <rect x={BX} y="288" width={Math.max(3, (final / total) * BW)} height="18" rx="3" fill="#059669" />
            <text x="40" y="298" fontSize="6.2" fontWeight="700" fill="#059669">进评测集 70%</text>
            <text x={BX} y="322" fontSize="6.1" fill="#475569">
              {Math.round(final * 0.7)} 条进评测集，{Math.round(final * 0.3)} 条进训练集，标注成本 ¥{Math.round(annot).toLocaleString()}
            </text>

            {/* 右栏 */}
            <rect x="640" y="60" width="202" height="92" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="652" y="76" fontSize="6" fill="#94a3b8">本月可用难例</text>
            <text x="652" y="100" fontSize="17" fontWeight="700" fill="#0f172a">{Math.round(final)}</text>
            <text x="700" y="100" fontSize="6.2" fill="#94a3b8">条</text>
            <text x="652" y="118" fontSize="6.1" fill="#b91c1c">每 {Math.round(perCase)} 次请求换 1 条</text>
            <text x="652" y="133" fontSize="6.1" fill="#64748b">占请求总量 {(final / total * 100).toFixed(3)}%</text>
            <text x="652" y="147" fontSize="6.1" fill="#64748b">标注 ¥{ANNOT_COST}/条，合计 ¥{Math.round(annot)}</text>

            <rect x="640" y="164" width="202" height="86" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="652" y="180" fontSize="6" fontWeight="700" fill="#0f172a">哪一级最值得修</text>
            <text x="652" y="195" fontSize="5.7" fill="#475569">反馈率 3.2% → 提到 5%（加埋点）</text>
            <text x="652" y="208" fontSize="5.7" fill="#475569">可复现 58% → 提到 90%（补 trace）</text>
            <text x="652" y="224" fontSize="5.7" fill="#059669">后者 1.55 倍，前者 1.56 倍</text>
            <text x="652" y="238" fontSize="5.6" fill="#94a3b8">但补 trace 一次投入，长期都受益</text>

            <rect x="40" y="330" width="800" height="34" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="330" width="4" height="34" rx="2" fill="#7c3aed" />
            <text x="56" y="351" fontSize="6.3" fill="#475569">
              闭环不是「收集反馈」四个字，是一条有五个关卡的管道。每一关的留存率都要单独量，否则你不知道该修产品、修埋点、还是修可观测性。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>月请求量</span>
        <input
          type="range"
          min="50"
          max="500"
          step="50"
          value={reqK}
          onChange={(e) => setReqK(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="月请求量（千）"
        />
        <span className="demo-readout">{reqK} 千</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>难例 {Math.round(final)} 条</span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#94a3b8' }} />反馈</span>
        <span><i style={{ background: '#0ea5e9' }} />可定位</span>
        <span><i style={{ background: '#7c3aed' }} />去重</span>
        <span><i style={{ background: '#059669' }} />产出</span>
      </div>
    </div>
  );
};

export default Fbfunnel;
