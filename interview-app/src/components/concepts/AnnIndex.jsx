import React, { useMemo, useReducer, useRef, useState } from 'react';
import { useInView, useTicker, makeRandom } from './svgkit';

const N = 48;
const Q = { x: 0.62, y: 0.42 };
const CENTERS = [
  { x: 0.2, y: 0.2 },
  { x: 0.76, y: 0.16 },
  { x: 0.5, y: 0.5 },
  { x: 0.14, y: 0.74 },
  { x: 0.7, y: 0.76 },
  { x: 0.9, y: 0.48 },
];
const CLUSTER_COLORS = ['#1d4ed8', '#0f766e', '#b45309', '#7c3aed', '#be123c', '#0369a1'];

const PTS = (() => {
  const rnd = makeRandom(20261104);
  return Array.from({ length: N }, () => ({ x: 0.06 + rnd() * 0.88, y: 0.06 + rnd() * 0.88 }));
})();
const nearest = (p) => {
  let best = 0;
  let bd = Infinity;
  CENTERS.forEach((c, i) => {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
};
const ASSIGN = PTS.map(nearest);
const QCLUSTER = nearest(Q);
const ORDER = CENTERS.map((c, i) => ({ i, d: Math.hypot(c.x - Q.x, c.y - Q.y) })).sort((a, b) => a.d - b.d);
const PROBE = [ORDER[0].i, ORDER[1].i];

const dist2 = (p) => (p.x - Q.x) ** 2 + (p.y - Q.y) ** 2;
const TOP5 = new Set(
  PTS.map((p, i) => ({ i, d: dist2(p) })).sort((a, b) => a.d - b.d).slice(0, 5).map((o) => o.i),
);

const W = 236;
const bx = (x, ox) => ox + x * W;
const by = (y) => 104 + y * 276;

const Panel = ({ ox, title, sub, color, children, foot, count }) => (
  <g>
    <rect x={ox - 10} y="38" width={W + 20} height="412" rx="12" fill="#fff" stroke="#e2e8f0" />
    <text x={ox} y="62" fontSize="11.5" fontWeight="700" fill="#0f172a">{title}</text>
    <text x={ox} y="78" fontSize="9" fill="#94a3b8">{sub}</text>
    <rect x={ox - 10} y="88" width={W + 20} height={0.5} fill="#eef2f7" />
    {children}
    <line x1={ox - 10} y1="392" x2={ox + W + 10} y2="392" stroke="#eef2f7" />
    <text x={ox} y="410" fontSize="9.5" fill="#64748b">{foot}</text>
    <text x={ox} y="432" fontSize="12.5" fontWeight="700" fill={color}>{count}</text>
  </g>
);

const AnnIndex = ({ initialAt = 0 }) => {
  const [running, setRunning] = useState(false);
  const tRef = useRef(initialAt);
  const [, force] = useReducer((x) => x + 1, 0);
  const [wrapRef, inView] = useInView();
  const at = Math.min(1, Math.max(0, tRef.current));

  // 一次扫到底就停，不循环
  useTicker(inView && running, (dt) => {
    tRef.current = Math.min(1, tRef.current + dt * 0.55);
    if (tRef.current >= 1) setRunning(false);
    force();
  });

  const go = () => {
    if (tRef.current >= 1) tRef.current = 0;
    setRunning(true);
  };

  // HNSW 的三层：底层全量、中层 1/3、顶层 1/9
  const layers = useMemo(() => {
    const top = PTS.filter((_, i) => i % 9 === 0);
    const mid = PTS.filter((_, i) => i % 3 === 0);
    // 每一层只连最近的 k 个邻居：这才是图的样子，首尾相连的环看不出分层
    const edgesOf = (arr, k) =>
      arr.flatMap((p) =>
        arr
          .filter((q) => q !== p)
          .map((q) => ({ q, d: (q.x - p.x) ** 2 + (q.y - p.y) ** 2 }))
          .sort((a, b) => a.d - b.d)
          .slice(0, k)
          .map((o) => [p, o.q]),
      );
    const ring = top.map((p, i) => [p, top[(i + 1) % top.length]]);
    return { top, mid, base: PTS, baseEdges: edgesOf(PTS, 1), midEdges: edgesOf(mid, 2), topEdges: ring };
  }, []);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">三种检索：全比、只比一堆、跳着比</div>
        <div className="demo-hint">
          四个刻度合起来代表 100 万条向量。左边把每个点都比一遍，一定最准、也一定最慢；
          中间先聚类，只进最近的两个桶；右边建成分层图，从顶层往下跳，每一步只在邻近的少数点里走。
          点「跑一次」，看三栏各自点亮了哪些点。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 600" className="demo-svg" role="img" aria-label="暴力检索、IVF 与 HNSW 的对比">
          <defs>
            <clipPath id="ann-clip"><rect x="14" y="24" width="852" height="556" rx="12" /></clipPath>
            <clipPath id="ann-a"><rect x="20" y="100" width="236" height="276" /></clipPath>
            <clipPath id="ann-b"><rect x="296" y="100" width="248" height="276" /></clipPath>
            <clipPath id="ann-c"><rect x="576" y="100" width="248" height="276" /></clipPath>
          </defs>

          <g clipPath="url(#ann-clip)" style={{ cursor: 'pointer' }} onClick={go}>
            {/* ===== 1 暴力 ===== */}
            <Panel
              ox={40}
              title="① 暴力检索 flat"
              sub="把库里每一条都算一遍距离"
              color="#1d4ed8"
              foot="每次查询的计算量"
              count={`${Math.round(N * at)} / ${N} 次（换成 100 万就是 100 万次）`}
            >
              <g clipPath="url(#ann-a)">
                {PTS.map((p, i) => (
                  <line
                    key={`l${i}`}
                    x1={bx(Q.x, 40)}
                    y1={by(Q.y)}
                    x2={bx(p.x, 40)}
                    y2={by(p.y)}
                    stroke="#bfdbfe"
                    strokeWidth="0.7"
                    opacity={i / N < at ? 0.75 : 0}
                  />
                ))}
                {PTS.map((p, i) => (
                  <circle key={`d${i}`} cx={bx(p.x, 40)} cy={by(p.y)} r={TOP5.has(i) ? 3.4 : 2} fill={TOP5.has(i) ? '#1d4ed8' : '#94a3b8'} />
                ))}
                <circle cx={bx(Q.x, 40)} cy={by(Q.y)} r="5" fill="#e11d48" />
                <circle cx={bx(Q.x, 40)} cy={by(Q.y)} r="10" fill="none" stroke="#e11d48" strokeOpacity="0.35" />
              </g>
            </Panel>

            {/* ===== 2 IVF ===== */}
            <Panel
              ox={320}
              title="② IVF 倒排桶"
              sub="先聚类成 6 个桶，只进最近的 2 个"
              color="#0f766e"
              foot="每次查询的计算量"
              count={`${Math.round((N / 6) * 2 * at)} / ${N} 次（约 1/3 的量）`}
            >
              <g clipPath="url(#ann-b)">
                {CENTERS.map((c, ci) => (
                  <circle
                    key={`c${ci}`}
                    cx={bx(c.x, 320)}
                    cy={by(c.y)}
                    r={W * 0.19}
                    fill={CLUSTER_COLORS[ci]}
                    fillOpacity={PROBE.includes(ci) ? 0.1 : 0.03}
                    stroke={CLUSTER_COLORS[ci]}
                    strokeOpacity={PROBE.includes(ci) ? 0.4 : 0.12}
                    strokeDasharray="3 4"
                  />
                ))}
                {PTS.map((p, i) => {
                  const ci = ASSIGN[i];
                  const on = PROBE.includes(ci);
                  return (
                    <g key={`iv${i}`}>
                      {on && i / N < at ? (
                        <line x1={bx(Q.x, 320)} y1={by(Q.y)} x2={bx(p.x, 320)} y2={by(p.y)} stroke={CLUSTER_COLORS[ci]} strokeWidth="0.7" opacity="0.45" />
                      ) : null}
                      <circle
                        cx={bx(p.x, 320)}
                        cy={by(p.y)}
                        r={TOP5.has(i) ? 3.4 : 2}
                        fill={TOP5.has(i) ? '#0f766e' : on ? CLUSTER_COLORS[ci] : '#cbd5e1'}
                        opacity={on ? 1 : 0.5}
                      />
                    </g>
                  );
                })}
                {PROBE.map((ci) => (
                  <text key={`t${ci}`} x={bx(CENTERS[ci].x, 320)} y={by(CENTERS[ci].y) - W * 0.19 - 4} textAnchor="middle" fontSize="8.5" fill={CLUSTER_COLORS[ci]} fontWeight="600">
                    要查
                  </text>
                ))}
                <circle cx={bx(Q.x, 320)} cy={by(Q.y)} r="5" fill="#e11d48" />
                <circle cx={bx(Q.x, 320)} cy={by(Q.y)} r="10" fill="none" stroke="#e11d48" strokeOpacity="0.35" />
              </g>
            </Panel>

            {/* ===== 3 HNSW ===== */}
            <Panel
              ox={600}
              title="③ HNSW 分层图"
              sub="顶层稀疏、底层密集，从上面顺着跳下来"
              color="#7c3aed"
              foot="每次查询的计算量"
              count={`约 ${Math.round(9 * at)} 次（粗略 log N 级别）`}
            >
              <g clipPath="url(#ann-c)">
                {/* 底层边：每个点连最近的 1 个邻居 */}
                {layers.baseEdges.map(([p, q], i) => (
                  <line key={`be${i}`} x1={bx(p.x, 600)} y1={by(p.y)} x2={bx(q.x, 600)} y2={by(q.y)} stroke="#ede9fe" strokeWidth="0.7" />
                ))}
                {/* 中层边 */}
                {layers.midEdges.map(([p, q], i) => (
                  <line key={`me${i}`} x1={bx(p.x, 600)} y1={by(p.y)} x2={bx(q.x, 600)} y2={by(q.y)} stroke="#c4b5fd" strokeWidth="1" strokeOpacity="0.8" />
                ))}
                {/* 顶层边：稀疏的一圈，负责快速跨越 */}
                {layers.topEdges.map(([p, q], i) => (
                  <line key={`te${i}`} x1={bx(p.x, 600)} y1={by(p.y)} x2={bx(q.x, 600)} y2={by(q.y)} stroke="#7c3aed" strokeWidth="1.4" strokeOpacity="0.6" />
                ))}

                {layers.base.map((p, i) => (
                  <circle key={`bd${i}`} cx={bx(p.x, 600)} cy={by(p.y)} r={TOP5.has(i) ? 3.4 : 1.8} fill={TOP5.has(i) ? '#7c3aed' : '#cbd5e1'} />
                ))}
                {layers.mid.map((p, i) => (
                  <circle key={`md${i}`} cx={bx(p.x, 600)} cy={by(p.y)} r="2.6" fill="#a78bfa" />
                ))}
                {layers.top.map((p, i) => (
                  <circle key={`td${i}`} cx={bx(p.x, 600)} cy={by(p.y)} r="4" fill="#7c3aed" stroke="#fff" strokeWidth="1.2" />
                ))}

                {/* 检索路径：从最靠近查询的顶层点一路往下 */}
                {(() => {
                  const start = layers.top.reduce((b, p) => (dist2(p) < dist2(b) ? p : b), layers.top[0]);
                  const steps = [
                    start,
                    layers.mid.reduce((b, p) => (dist2(p) < dist2(b) ? p : b), layers.mid[0]),
                    PTS.reduce((b, p) => (dist2(p) < dist2(b) ? p : b), PTS[0]),
                  ];
                  const pts = [start, ...steps.slice(1)].map((p) => `${bx(p.x, 600)},${by(p.y)}`).join(' ');
                  return (
                    <g opacity={at}>
                      <polyline points={pts} fill="none" stroke="#e11d48" strokeWidth="1.6" strokeDasharray="4 3" />
                      {steps.map((p, i) => (
                        <circle key={`hop${i}`} cx={bx(p.x, 600)} cy={by(p.y)} r="4.5" fill="none" stroke="#e11d48" strokeWidth="1.4" />
                      ))}
                    </g>
                  );
                })()}

                <circle cx={bx(Q.x, 600)} cy={by(Q.y)} r="5" fill="#e11d48" />
                <circle cx={bx(Q.x, 600)} cy={by(Q.y)} r="10" fill="none" stroke="#e11d48" strokeOpacity="0.35" />
              </g>
            </Panel>

            {/* 底部取舍 */}
            <text x="40" y="478" fontSize="11" fontWeight="700" fill="#0f172a">
              怎么选　
            </text>
            <text x="86" y="478" fontSize="9.5" fill="#94a3b8">（点任意一栏，重跑一次扫描）</text>
            {[
              ['1000 条以内', '直接暴力。索引的建造成本比省下的时间还贵，numpy 一行矩阵乘就完事了。', '#1d4ed8'],
              ['百万条、要更新', 'IVF。桶可以增删，建索引几分钟，召回率调 nprobe 就有 95% 以上。', '#0f766e'],
              ['百万条、只读或偶尔重建', 'HNSW。延迟最低、召回最高，但吃内存（每个点要存好几层邻居），删除很别扭。', '#7c3aed'],
            ].map((it, i) => (
              <g key={it[0]}>
                <rect x="40" y={500 + i * 30} width="4" height="18" rx="2" fill={it[2]} />
                <text x="54" y={514 + i * 30} fontSize="10.5" fontWeight="700" fill={it[2]}>
                  {it[0]}
                </text>
                <text x="206" y={514 + i * 30} fontSize="9.5" fill="#64748b">
                  {it[1]}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={go}>
          {running ? '正在比…' : '跑一次扫描'}
        </button>
        <span className="demo-readout">
          每十万条的计算次数：暴力 <b>100000</b> · IVF <b>~33000</b> · HNSW <b>~17</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />暴力全扫</span>
        <span><i style={{ background: '#0f766e' }} />IVF 只查两个桶</span>
        <span><i style={{ background: '#7c3aed' }} />HNSW 分层跳</span>
        <span><i style={{ background: '#e11d48' }} />查询点与命中路径</span>
      </div>
    </div>
  );
};

export default AnnIndex;
