import React, { useState } from 'react';
import { useInView } from './svgkit';

// 切片大小的三个账：召回率、块数、向量存储。嵌入成本与块大小无关
const OPT = [
  { size: 256, ov: 32, perDoc: 24, chunks: 24000, mem: 93.8, recall: 79 },
  { size: 384, ov: 48, perDoc: 16, chunks: 16000, mem: 62.5, recall: 85 },
  { size: 512, ov: 64, perDoc: 12, chunks: 12000, mem: 46.9, recall: 91 },
  { size: 768, ov: 96, perDoc: 8, chunks: 8000, mem: 31.3, recall: 88 },
  { size: 1024, ov: 128, perDoc: 6, chunks: 6000, mem: 23.4, recall: 81 },
];

const Chunkpick = ({ initialIdx = 2 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);
  const cur = OPT[idx];

  const Y0 = 290;
  const H = 206;
  const MAXC = 26000;
  const cx = (i) => 156 + i * 96;
  const py = (v) => Y0 - (v / 100) * H;
  const pc = (v) => Y0 - (v / MAXC) * H;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">切片大小：512 token 是召回的最高点，再小再大都掉</div>
        <div className="demo-hint">
          拖动看三本账怎么变。块数按 4 倍的速度涨，向量存储跟着涨；而嵌入成本一直是 ¥3.07 —— 切得碎不碎，总 token 是不变的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="不同切片大小的召回率与块数">
          <defs>
            <clipPath id="cp-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#cp-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">1000 篇 × 8000 字：切片大小换来换去，换到的是什么</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">柱 = 召回率（左轴 %）　折线 = 总块数（右轴，2.4 万 → 6 千）</text>

            {/* 网格与左轴 */}
            {[0, 20, 40, 60, 80, 100].map((v) => (
              <g key={v}>
                <line x1="104" y1={py(v)} x2="596" y2={py(v)} stroke="#f1f5f9" />
                <text x="98" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}</text>
              </g>
            ))}
            <text x="104" y="76" fontSize="6" fill="#94a3b8">召回率 %</text>

            {/* 右轴 */}
            {[0, 10000, 20000].map((v) => (
              <text key={v} x="600" y={pc(v) + 2.5} fontSize="5.9" fill="#c4b5fd">{(v / 1000)}k</text>
            ))}
            <text x="596" y="76" textAnchor="end" fontSize="6" fill="#a78bfa">块数</text>

            {OPT.map((o, i) => {
              const on = i === idx;
              const w = 46;
              return (
                <g key={o.size} onClick={() => setIdx(i)} style={{ cursor: 'pointer' }}>
                  <rect
                    x={cx(i) - w / 2}
                    y={py(o.recall)}
                    width={w}
                    height={Y0 - py(o.recall)}
                    rx="5"
                    fill={on ? '#8b5cf6' : '#ddd6fe'}
                    opacity={on ? 0.95 : 0.8}
                  />
                  <text x={cx(i)} y={py(o.recall) - 6} textAnchor="middle" fontSize="6.8" fontWeight="700" fill={on ? '#6d28d9' : '#94a3b8'}>{o.recall}%</text>
                  <text x={cx(i)} y={Y0 + 16} textAnchor="middle" fontSize="6.4" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#64748b'}>{o.size}</text>
                  <text x={cx(i)} y={Y0 + 27} textAnchor="middle" fontSize="5.4" fill="#94a3b8">重叠 {o.ov}</text>
                </g>
              );
            })}
            <text x="350" y={Y0 + 42} textAnchor="middle" fontSize="6" fill="#94a3b8">chunk 大小（token）</text>

            {/* 块数折线 */}
            <polyline
              points={OPT.map((o, i) => `${cx(i)},${pc(o.chunks)}`).join(' ')}
              fill="none"
              stroke="#7c3aed"
              strokeWidth="1.6"
              strokeDasharray="5 3"
            />
            {OPT.map((o, i) => (
              <g key={`c${o.size}`}>
                <circle cx={cx(i)} cy={pc(o.chunks)} r="3.2" fill="#ffffff" stroke="#7c3aed" strokeWidth="1.6" />
                <text x={cx(i) + 7} y={pc(o.chunks) - 5} fontSize="5.8" fontWeight="700" fill="#6d28d9" stroke="#ffffff" strokeWidth="2.2" paintOrder="stroke">{(o.chunks / 1000).toFixed(0)}k 块</text>
              </g>
            ))}

            {/* 右侧读数 */}
            <rect x="618" y="76" width="222" height="118" rx="8" fill="#faf5ff" stroke="#ddd6fe" />
            <text x="630" y="92" fontSize="6" fill="#a78bfa">当前 chunk {cur.size} / 重叠 {cur.ov}</text>
            <text x="630" y="112" fontSize="16" fontWeight="700" fill="#6d28d9">{cur.recall}%</text>
            <text x="694" y="112" fontSize="6.2" fill="#64748b">top-20 召回</text>
            <text x="630" y="130" fontSize="6.1" fill="#475569">每篇 {cur.perDoc} 块，共 {(cur.chunks / 1000).toFixed(0)}k 块</text>
            <text x="630" y="144" fontSize="6.1" fill="#475569">向量 fp32 {(cur.mem).toFixed(1)}MB / 1024 维</text>
            <text x="630" y="158" fontSize="6.1" fill="#475569">top-5 塞进 prompt = {5 * cur.size} token</text>
            <text x="630" y="176" fontSize="5.9" fill="#059669">嵌入成本恒 ¥3.07（533 万 token × ¥0.0005/千）</text>

            <rect x="618" y="206" width="222" height="94" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="630" y="222" fontSize="6" fontWeight="700" fill="#0f172a">为什么 512 最好</text>
            <text x="630" y="238" fontSize="5.8" fill="#475569">再小：一句话被切成两半，</text>
            <text x="630" y="250" fontSize="5.8" fill="#475569">    向量只记住半句，召回掉到 79%</text>
            <text x="630" y="266" fontSize="5.8" fill="#475569">再大：一块里塞三四个主题，</text>
            <text x="630" y="278" fontSize="5.8" fill="#475569">    相似度被平均掉，掉到 81%</text>
            <text x="630" y="292" fontSize="5.8" fill="#dc2626">512 正是一段话的平均长度</text>

            {/* 结论 */}
            <rect x="40" y="342" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="342" width="4" height="42" rx="2" fill="#7c3aed" />
            <text x="56" y="358" fontSize="6.8" fontWeight="700" fill="#0f172a">512 不是调出来的，是算出来的：它接近一段自然段的长度</text>
            <text x="56" y="373" fontSize="6.1" fill="#475569">入场时先按 512 建库，再用 200 条评测集把 384 / 512 / 768 各跑一遍 —— 这三个数之间差 3 到 6 个点，值得花半天。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>chunk</span>
        <input
          type="range"
          min="0"
          max="4"
          step="1"
          value={idx}
          onChange={(e) => setIdx(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="切片大小"
        />
        <span className="demo-readout">{cur.size} token</span>
        <span className="demo-readout" style={{ marginLeft: 'auto', color: idx === 2 ? '#059669' : undefined }}>
          召回 {cur.recall}% · {(cur.chunks / 1000).toFixed(0)}k 块
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#8b5cf6' }} />召回率（左轴）</span>
        <span><i style={{ background: '#7c3aed' }} />总块数（右轴）</span>
        <span>嵌入成本与切片无关</span>
      </div>
    </div>
  );
};

export default Chunkpick;
