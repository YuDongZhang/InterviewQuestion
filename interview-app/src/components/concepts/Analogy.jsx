import React from 'react';
import { useInView } from './svgkit';

// 玩具二维空间里的四个点：差值向量刚好等于「性别」这个方向的平移量
const P = {
  男人: { x: 0.9, y: 0.1 },
  国王: { x: 0.95, y: 0.55 },
  女人: { x: 0.6, y: 0.18 },
  女王: { x: 0.65, y: 0.63 },
  王后: { x: 0.74, y: 0.74 },
};

const OX = 76;
const OY = 380;
const U = 290;
const px = (v) => OX + v.x * U;
const py = (v) => OY - v.y * U;

// 真实模型里的 top-5（示意数据）。第一名往往不是标准答案，
// 而且原词自己经常挤进来 —— 这是做向量算术时最常见的坑。
const RANKS = [
  { q: '国王 − 男人 + 女人', rows: [['女王', 0.72], ['王后', 0.71], ['国王', 0.68], ['公主', 0.62], ['君主', 0.60]] },
  { q: '北京 − 中国 + 日本', rows: [['东京', 0.66], ['京都', 0.61], ['大阪', 0.58], ['上海', 0.57], ['首尔', 0.55]] },
  { q: '猫 − 小猫 + 狗', rows: [['狗', 0.74], ['宠物', 0.66], ['小狗', 0.65], ['动物', 0.63], ['幼犬', 0.61]] },
];

const Analogy = () => {
  const [wrapRef] = useInView();

  const d = { x: P.国王.x - P.男人.x, y: P.国王.y - P.男人.y };
  const target = { x: P.女人.x + d.x, y: P.女人.y + d.y };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">「国王 − 男人 + 女人 ≈ 女王」到底是什么</div>
        <div className="demo-hint">
          左边那个平行四边形，是这句话唯一严格成立的地方 —— 在图上它本来就是按定义画出来的。
          右边是真实模型里跑出来的 top-5：第一名经常不是女王，原词自己还常挤进前三。
          所以向量算术当线索可以，当查询语句要小心。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 580" className="demo-svg" role="img" aria-label="向量算术的平行四边形与真实 top-5">
          <defs>
            <marker id="ana-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#1d4ed8" />
            </marker>
            <marker id="ana-arr2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#0f766e" />
            </marker>
            <clipPath id="ana-clip"><rect x="20" y="20" width="840" height="540" rx="12" /></clipPath>
          </defs>

          <g clipPath="url(#ana-clip)">
            {/* 左：平行四边形 */}
            <rect x="36" y="36" width="380" height="404" rx="12" fill="#fff" stroke="#e2e8f0" />
            <text x="56" y="60" fontSize="12" fontWeight="700" fill="#0f172a">
              玩具空间里：它按定义就成立
            </text>

            <line x1={OX} y1={OY} x2={OX + 340} y2={OY} stroke="#e2e8f0" />
            <line x1={OX} y1={OY} x2={OX} y2={OY - 210} stroke="#e2e8f0" />

            {/* 平行四边形四条边 */}
            <line x1={px(P.男人)} y1={py(P.男人)} x2={px(P.国王)} y2={py(P.国王)} stroke="#1d4ed8" strokeWidth="2.2" markerEnd="url(#ana-arr)" />
            <line x1={px(P.女人)} y1={py(P.女人)} x2={px(P.女王)} y2={py(P.女王)} stroke="#0f766e" strokeWidth="2.2" markerEnd="url(#ana-arr2)" />
            <line x1={px(P.男人)} y1={py(P.男人)} x2={px(P.女人)} y2={py(P.女人)} stroke="#b6c2d1" strokeWidth="1.4" strokeDasharray="4 3" />
            <line x1={px(P.国王)} y1={py(P.国王)} x2={px(P.女王)} y2={py(P.女王)} stroke="#b6c2d1" strokeWidth="1.4" strokeDasharray="4 3" />

            {/* 点 */}
            {[
              { k: '男人', dx: -8, dy: 18, ta: 'end' },
              { k: '国王', dx: 10, dy: -8, ta: 'start' },
              { k: '女人', dx: -8, dy: 18, ta: 'end' },
              { k: '女王', dx: -10, dy: -10, ta: 'end' },
            ].map((it) => (
              <g key={it.k}>
                <circle cx={px(P[it.k])} cy={py(P[it.k])} r="5" fill="#0f172a" />
                <text x={px(P[it.k]) + it.dx} y={py(P[it.k]) + it.dy} textAnchor={it.ta} fontSize="11" fontWeight="700" fill="#0f172a">
                  {it.k}
                </text>
              </g>
            ))}

            {/* 王后：真正的干扰项 */}
            <circle cx={px(P.王后)} cy={py(P.王后)} r="5.5" fill="#fff" stroke="#e11d48" strokeWidth="1.6" />
            <circle cx={px(P.王后)} cy={py(P.王后)} r="2" fill="#e11d48" />
            <text x={px(P.王后) + 8} y={py(P.王后) - 6} fontSize="9.5" fill="#e11d48">
              王后也在这儿
            </text>

            <text x="56" y="392" fontSize="10" fill="#1d4ed8" fontWeight="600">
              男人 → 国王 这个箭头，平移到 女人 头上就是 女人 → 女王
            </text>
            <text x="56" y="410" fontSize="9.5" fill="#94a3b8">
              二维图上两个箭头必须平行且等长，因为图是照着这个结论画的
            </text>

            {/* 右：真实 top-5 */}
            <rect x="432" y="36" width="412" height="404" rx="12" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="452" y="60" fontSize="12" fontWeight="700" fill="#0f172a">
              真实 768 维空间里：它只是近似
            </text>

            {RANKS.map((r, ri) => (
              <g key={r.q}>
                <text x="452" y={84 + ri * 110} fontSize="10" fill="#475569" fontWeight="600">
                  {r.q}
                </text>
                {r.rows.map((row, i) => {
                  const hit = i === 0;
                  const self = row[0] === r.q.split(' ')[0];
                  return (
                    <g key={row[0]}>
                      <rect
                        x="452"
                        y={94 + ri * 110 + i * 18}
                        width="372"
                        height="17"
                        rx="4"
                        fill={self ? '#fef9ec' : 'transparent'}
                      />
                      <text x="458" y={105.5 + ri * 110 + i * 18} fontSize="9" fill="#cbd5e1">
                        {i + 1}
                      </text>
                      <text x="474" y={105.5 + ri * 110 + i * 18} fontSize="10.5" fill={hit ? '#0f766e' : '#334155'} fontWeight={hit ? 700 : 500}>
                        {row[0]}
                        {self ? '（原词自己）' : ''}
                      </text>
                      <rect x="620" y={98 + ri * 110 + i * 18} width="150" height="8" rx="4" fill="#eef2f7" />
                      <rect
                        x="620"
                        y={98 + ri * 110 + i * 18}
                        width={150 * (row[1] / 0.75)}
                        height="8"
                        rx="4"
                        fill={hit ? '#0f766e' : '#cbd5e1'}
                      />
                      <text x="818" y={105.5 + ri * 110 + i * 18} textAnchor="end" fontSize="9.5" fill={hit ? '#0f766e' : '#94a3b8'} fontWeight={hit ? 700 : 400}>
                        {row[1].toFixed(2)}
                      </text>
                    </g>
                  );
                })}
              </g>
            ))}

            <text x="452" y="424" fontSize="9" fill="#94a3b8">
              示意数据，用来标明现象：第一名未必是标准答案，原词自己经常挤进前列
            </text>

            {/* 下：三条经验 */}
            <line x1="36" y1="470" x2="844" y2="470" stroke="#e2e8f0" />
            {[
              ['别拿它当查询', '算术结果是「大致那个方向」，不是精确答案。适合当特征、当提示，不适合当 where 条件。'],
              ['先归一化再说', '没归一化时，长向量（高频词）会被整体推向所有查询的前列，加减法直接失真。'],
              ['差的方向要同质', '「男性→女性」在性别清晰的词上好用；遇到「护士」「工程师」这类带社会偏见的词，差的就不是性别了。'],
            ].map((it, i) => (
              <g key={it[0]}>
                <circle cx="46" cy={494 + i * 30} r="3" fill="#1d4ed8" />
                <text x="58" y={498 + i * 30} fontSize="10.5" fill="#0f172a" fontWeight="700">
                  {it[0]}
                </text>
                <text x="146" y={498 + i * 30} fontSize="10" fill="#64748b">
                  {it[1]}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        <span className="demo-readout">
          国王 − 男人 + 女人 = <b>({(P.国王.x - P.男人.x + P.女人.x).toFixed(2)}, {(P.国王.y - P.男人.y + P.女人.y).toFixed(2)})</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          女王 <b>({P.女王.x.toFixed(2)}, {P.女王.y.toFixed(2)})</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />男人 → 国王（性别方向）</span>
        <span><i style={{ background: '#0f766e' }} />女人 → 女王（同一个方向）</span>
        <span>左边四条边构成平行四边形，右边是真实 top-5</span>
      </div>
    </div>
  );
};

export default Analogy;
