import React from 'react';
import { useInView } from './svgkit';

// 三个词的二维向量。句子 A 和 B 用的是同一批词，只是顺序不同。
const V = {
  猫: { x: 0.8, y: 0.2 },
  追: { x: 0.3, y: 0.6 },
  狗: { x: 0.7, y: 0.1 },
};

const mean = (ws) => ({
  x: ws.reduce((s, w) => s + V[w].x, 0) / ws.length,
  y: ws.reduce((s, w) => s + V[w].y, 0) / ws.length,
});

const A = ['猫', '追', '狗'];
const B = ['狗', '追', '猫'];
const MA = mean(A);
const MB = mean(B);

// SBERT 微调之后的两个句子向量：起点差不多，但方向被拉开
const SA = { x: 0.9, y: 0.05 };
const SB = { x: 0.15, y: 0.62 };

const cosOf = (a, b) => (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y));

const L = { ox: 84, oy: 316, u: 190 };
const R = { ox: 512, oy: 316, u: 190 };
const px = (P, v) => P.ox + v.x * P.u;
const py = (P, v) => P.oy - v.y * P.u;

const Grid = ({ P }) => (
  <g>
    {[0.25, 0.5, 0.75, 1].map((k) => (
      <line key={k} x1={px(P, { x: k, y: 0 })} y1={P.oy} x2={px(P, { x: k, y: 0 })} y2={P.oy - 1.06 * P.u} stroke="#eef2f7" />
    ))}
    <line x1={P.ox} y1={P.oy} x2={P.ox + 1.1 * P.u} y2={P.oy} stroke="#cbd5e1" />
    <line x1={P.ox} y1={P.oy} x2={P.ox} y2={P.oy - 1.1 * P.u} stroke="#cbd5e1" />
  </g>
);

const Arrow = ({ P, v, color, dash, label, dx = 8, dy = -6, weight = 600 }) => (
  <g>
    <line
      x1={P.ox}
      y1={P.oy}
      x2={px(P, v)}
      y2={py(P, v)}
      stroke={color}
      strokeWidth={weight > 600 ? 2.2 : 1.6}
      strokeDasharray={dash ? '5 3' : 'none'}
      strokeOpacity="0.9"
    />
    <circle cx={px(P, v)} cy={py(P, v)} r={weight > 600 ? 4.4 : 3.2} fill={color} />
    <text x={px(P, v) + dx} y={py(P, v) + dy} fontSize="10.5" fill={color} fontWeight={weight} stroke="#fff" strokeWidth="3" paintOrder="stroke">
      {label}
    </text>
  </g>
);

const SentencePool = () => {
  const [wrapRef] = useInView();
  const bagSim = cosOf(MA, MB);
  const sbertSim = cosOf(SA, SB);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">把词向量平均一下，就得到句子向量了吗？</div>
        <div className="demo-hint">
          左图两句话用的是同一批词向量，只是顺序不同 ——「猫追狗」和「狗追猫」平均之后落在同一个点上，
          相似度 1.000，模型认为它们是同一句话。右图是 Sentence-BERT 的效果：句向量不再是词向量的平均，
          顺序和结构进了方向，两句话被拉开到 0.29。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 580" className="demo-svg" role="img" aria-label="平均池化与 Sentence-BERT 句向量的对比">
          <defs>
            <clipPath id="sent-clip"><rect x="20" y="20" width="840" height="540" rx="12" /></clipPath>
          </defs>

          <g clipPath="url(#sent-clip)">
            {/* ===== 左：词袋平均 ===== */}
            <rect x="36" y="36" width="404" height="352" rx="12" fill="#fff" stroke="#e2e8f0" />
            <text x="56" y="60" fontSize="12" fontWeight="700" fill="#0f172a">
              做法一：词向量取平均（bag of words）
            </text>
            <Grid P={L} />
            {A.map((w) => (
              <Arrow key={w} P={L} v={V[w]} color="#bfdbfe" dash label={w} dx={6} dy={14} weight={500} />
            ))}
            <Arrow P={L} v={MA} color="#1d4ed8" label="" dx={0} dy={0} />

            <circle cx={px(L, MA)} cy={py(L, MA)} r="11" fill="none" stroke="#1d4ed8" strokeWidth="1.2" strokeDasharray="3 3" />
            <text
              x={px(L, MA) - 16}
              y={py(L, MA) - 12}
              textAnchor="end"
              fontSize="10.5"
              fill="#1d4ed8"
              fontWeight="700"
              stroke="#fff"
              strokeWidth="3.5"
              paintOrder="stroke"
            >
              两句重合在此
            </text>

            <rect x="56" y="352" width="364" height="24" rx="6" fill="#fef2f2" />
            <text x="68" y="369" fontSize="10.5" fill="#b91c1c" fontWeight="600">
              两句相似度 {bagSim.toFixed(3)} —— 主谓宾翻了，机器看不出来
            </text>

            {/* ===== 右：SBERT ===== */}
            <rect x="456" y="36" width="388" height="352" rx="12" fill="#fff" stroke="#e2e8f0" />
            <text x="476" y="60" fontSize="12" fontWeight="700" fill="#0f172a">
              做法二：整句过一遍 Transformer
            </text>
            <Grid P={R} />

            {/* 夹角弧：两条箭头之间 */}
            <path
              d={`M${R.ox + 52},${R.oy} A52,52 0 0 0 ${R.ox + 52 * Math.cos(Math.atan2(-SB.y, SB.x))},${R.oy + 52 * Math.sin(Math.atan2(-SB.y, SB.x))}`}
              fill="none"
              stroke="#94a3b8"
              strokeDasharray="3 3"
            />
            <text x={R.ox + 56} y={R.oy - 34} fontSize="9.5" fill="#64748b">
              夹角 = 不像
            </text>

            <Arrow P={R} v={SA} color="#0f766e" label="猫追狗" dx={8} dy={-8} />
            <Arrow P={R} v={SB} color="#b45309" label="狗追猫" dx={10} dy={14} />

            <rect x="476" y="352" width="348" height="24" rx="6" fill="#ecfdf5" />
            <text x="488" y="369" fontSize="10.5" fill="#047857" fontWeight="600">
              两句相似度 {sbertSim.toFixed(2)} —— 词一样，意思反了
            </text>

            {/* ===== 下半：两条路线 ===== */}
            <line x1="36" y1="412" x2="844" y2="412" stroke="#e2e8f0" />
            <text x="36" y="438" fontSize="12" fontWeight="700" fill="#0f172a">
              差在哪一步
            </text>
            <text x="36" y="462" fontSize="10.5" fill="#475569">
              平均池化：每个词向量各自查表算完再相加，谁先谁后完全不影响结果 —— 顺序在平均那一步被抹平了。
            </text>
            <text x="36" y="482" fontSize="10.5" fill="#475569">
              SBERT：整句一次性喂进 BERT，自注意力让每个位置都看到别的所有位置，句向量里带着顺序、否定、修饰关系。
            </text>
            <text x="36" y="506" fontSize="10" fill="#94a3b8">
              代价也得说清：平均池化没有任何前向计算，SBERT 要给每句话跑一遍 12 层 Transformer。十万条语料差三个数量级。
            </text>

            <rect x="36" y="520" width="808" height="28" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="48" y="539" fontSize="10.5" fill="#1e40af" fontWeight="600">
              判断标准很朴素：任务只关心「出现了哪些词」，平均就够；一旦顺序、否定、指代会改变结论，就得上句子级模型。
            </text>
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        <span className="demo-readout">
          词袋平均 · 相似度 <b>{bagSim.toFixed(3)}</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          SBERT · 相似度 <b>{sbertSim.toFixed(2)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#bfdbfe' }} />三个词的向量</span>
        <span><i style={{ background: '#1d4ed8' }} />词袋平均后的句向量</span>
        <span><i style={{ background: '#0f766e' }} />「猫追狗」句向量</span>
        <span><i style={{ background: '#b45309' }} />「狗追猫」句向量</span>
      </div>
    </div>
  );
};

export default SentencePool;
