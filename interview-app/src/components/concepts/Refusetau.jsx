import React, { useState } from 'react';
import { useInView } from './svgkit';

// 拒答阈值：域内覆盖率与域外乱答率的交换
const TAU = [0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70];
const COVER = [99.6, 98.8, 96.7, 92.2, 84.1, 72, 56.6, 40.1, 25.2];
const FALSE = [65.5, 46, 27.4, 13.6, 5.5, 1.8, 0.5, 0.1, 0];
const SCORE = [67, 76.4, 84.6, 89.3, 89.3, 85.1, 78.1, 70, 62.6];

const Refusetau = ({ initialIdx = 3 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);

  const Y0 = 288;
  const H = 194;
  const tx = (n) => 118 + n * 58;
  const py = (v) => Y0 - (v / 100) * H;
  const cover = COVER[i];
  const ffalse = FALSE[i];
  const inAns = Math.round((cover / 100) * 170);
  const outAns = Math.round((ffalse / 100) * 30);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">拒答阈值：两条线一个往下走，一个往上走，交点就是答案</div>
        <div className="demo-hint">
          阈值调到 0.30，域外问题有一多半会被硬答（30 题里 20 题）；调到 0.70，域内问题反而有 3/4 被你自己的系统拒掉。等权正确率在 0.45 到 0.50 之间是一段平台。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="拒答阈值与覆盖率、乱答率的关系">
          <defs>
            <clipPath id="rt-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rt-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">170 道域内题 + 30 道域外题：阈值每挪一格，两边各换多少</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">阈值 = 检索最高分低于它就直接拒答。域外题（问的是文档里没有的事）分数天然更低</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1="104" y1={py(v)} x2="600" y2={py(v)} stroke="#f1f5f9" />
                <text x="98" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}%</text>
              </g>
            ))}

            {TAU.map((t, j) => (
              <text key={t} x={tx(j)} y={Y0 + 15} textAnchor="middle" fontSize="6" fill={j === i ? '#0f172a' : '#94a3b8'} fontWeight={j === i ? 700 : 400}>{t.toFixed(2)}</text>
            ))}
            <text x="350" y={Y0 + 36} textAnchor="middle" fontSize="6" fill="#94a3b8">拒答阈值 τ</text>

            {/* 最优平台 */}
            <rect x={tx(3) - 12} y="70" width={tx(4) - tx(3) + 24} height={Y0 - 70} fill="#f0fdf4" opacity="0.75" />
            <text x={(tx(3) + tx(4)) / 2} y="84" textAnchor="middle" fontSize="5.9" fontWeight="700" fill="#059669">平台区</text>

            <polyline points={COVER.map((v, n) => `${tx(n)},${py(v)}`).join(' ')} fill="none" stroke="#059669" strokeWidth="2" />
            <polyline points={FALSE.map((v, n) => `${tx(n)},${py(v)}`).join(' ')} fill="none" stroke="#dc2626" strokeWidth="2" />
            <polyline points={SCORE.map((v, n) => `${tx(n)},${py(v)}`).join(' ')} fill="none" stroke="#7c3aed" strokeWidth="1.6" strokeDasharray="5 3" />

            {TAU.map((t, j) => (
              <g key={`d${t}`}>
                <circle cx={tx(j)} cy={py(COVER[j])} r="2.6" fill="#ffffff" stroke="#059669" strokeWidth="1.5" />
                <circle cx={tx(j)} cy={py(FALSE[j])} r="2.6" fill="#ffffff" stroke="#dc2626" strokeWidth="1.5" />
              </g>
            ))}

            <line x1={tx(i)} y1="70" x2={tx(i)} y2={Y0} stroke="#7c3aed" strokeDasharray="3 3" opacity="0.45" />
            <text x={tx(i) + 5} y={py(COVER[i]) - 7} fontSize="6.4" fontWeight="700" fill="#047857">{cover}%</text>
            <text x={tx(i) + 5} y={py(FALSE[i]) + 13} fontSize="6.4" fontWeight="700" fill="#b91c1c">{ffalse}%</text>

            {/* 右侧读数 */}
            <rect x="628" y="76" width="212" height="120" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="640" y="92" fontSize="6" fill="#94a3b8">τ = {TAU[i].toFixed(2)} 时</text>
            <text x="640" y="114" fontSize="14" fontWeight="700" fill="#0f172a">{SCORE[i]}%</text>
            <text x="700" y="114" fontSize="6.2" fill="#64748b">两组等权正确率</text>
            <text x="640" y="132" fontSize="6.1" fill="#047857">域内答对 {inAns}/170（拒掉 {170 - inAns}）</text>
            <text x="640" y="147" fontSize="6.1" fill="#b91c1c">域外硬答 {outAns}/30</text>
            <text x="640" y="162" fontSize="6.1" fill="#475569">用户体验：{cover >= 90 ? '还能用' : cover >= 75 ? '开始觉得笨' : '问三句拒两句'}</text>
            <text x="640" y="180" fontSize="5.9" fill="#94a3b8">阈值只看检索分，不看生成</text>

            <rect x="628" y="206" width="212" height="94" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="640" y="222" fontSize="6" fontWeight="700" fill="#0f172a">为什么两个错不能折算</text>
            <text x="640" y="238" fontSize="5.8" fill="#475569">拒答的代价：用户多问一遍，</text>
            <text x="640" y="250" fontSize="5.8" fill="#475569">　　　　　多花 8 秒，损失一次信任</text>
            <text x="640" y="266" fontSize="5.8" fill="#475569">硬答的代价：编一个答案，用户</text>
            <text x="640" y="278" fontSize="5.8" fill="#475569">　　　　　照着做了 —— 成本高一个量级</text>
            <text x="640" y="294" fontSize="5.8" fill="#dc2626">所以实际取 0.47，宁可多拒一点</text>

            <rect x="40" y="338" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="338" width="4" height="42" rx="2" fill="#7c3aed" />
            <text x="56" y="354" fontSize="6.8" fontWeight="700" fill="#0f172a">阈值不是拍出来的，是拿 30 道域外题扫出来的 —— 成本只有 30 次调用</text>
            <text x="56" y="369" fontSize="6.1" fill="#475569">工程上再加一道：答不出来就明说「文档里没有这条」，把「拒答」的话术也写进 prompt，比返一个空更有用。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>拒答阈值 τ</span>
        <input
          type="range"
          min="0"
          max="8"
          step="1"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="拒答阈值"
        />
        <span className="demo-readout">{TAU[i].toFixed(2)}</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          覆盖 {cover}% · 乱答 {ffalse}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#059669' }} />域内覆盖率</span>
        <span><i style={{ background: '#dc2626' }} />域外乱答率</span>
        <span><i style={{ background: '#7c3aed' }} />等权正确率</span>
      </div>
    </div>
  );
};

export default Refusetau;
