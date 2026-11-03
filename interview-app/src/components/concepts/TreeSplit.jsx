import React, { useMemo, useState } from 'react';
import { makeRandom, useInView, useTicker } from './svgkit';

const MIN_LEAF = 3;
const MAX_DEPTH = 3;

// 真实边界是一条 45 度斜线：y 大于 x 算一类，否则另一类。
// 树只会横竖切，所以它只能用一级级台阶去逼近这条斜线——正好是这一节要讲的。
const DATA = (() => {
  const R = makeRandom(31);
  const out = [];
  for (let i = 0; i < 64; i++) {
    const a = 0.02 + R() * 0.96;
    const b = 0.02 + R() * 0.96;
    out.push({ p: [a, b], y: b > a + (R() - 0.5) * 0.06 ? 1 : 0 });
  }
  return out;
})();

const gini = (pts) => {
  if (!pts.length) return 0;
  const p = pts.filter((q) => q.y === 1).length / pts.length;
  return 1 - p * p - (1 - p) * (1 - p);
};

// 暴力扫：每个特征、每两个相邻取值的中点，挑不纯度下降最多的一刀
const bestSplit = (pts) => {
  let best = null;
  for (const f of [0, 1]) {
    const vals = [...new Set(pts.map((q) => q.p[f]))].sort((m, n) => m - n);
    for (let i = 0; i < vals.length - 1; i++) {
      const t = (vals[i] + vals[i + 1]) / 2;
      const L = pts.filter((q) => q.p[f] <= t);
      const Rr = pts.filter((q) => q.p[f] > t);
      if (L.length < MIN_LEAF || Rr.length < MIN_LEAF) continue;
      const w = (L.length * gini(L) + Rr.length * gini(Rr)) / pts.length;
      const gain = gini(pts) - w;
      if (!best || gain > best.gain) best = { f, t, gain, L, R: Rr };
    }
  }
  return best;
};

const build = (pts, rect, depth, conds) => {
  const node = { pts, rect, depth, conds, maj: pts.filter((q) => q.y === 1).length * 2 >= pts.length ? 1 : 0 };
  if (depth >= MAX_DEPTH || gini(pts) === 0) return node;
  const s = bestSplit(pts);
  if (!s || s.gain < 1e-6) return node;
  node.split = s;
  const [x0, y0, x1, y1] = rect;
  const rl = s.f === 0 ? [x0, y0, s.t, y1] : [x0, y0, x1, s.t];
  const rr = s.f === 0 ? [s.t, y0, x1, y1] : [x0, s.t, x1, y1];
  node.left = build(s.L, rl, depth + 1, [...conds, [s.f, '<', s.t]]);
  node.right = build(s.R, rr, depth + 1, [...conds, [s.f, '≥', s.t]]);
  return node;
};

const TREE = build(DATA, [0, 0, 1, 1], 0, []);

// 同一个特征被切过两次时，只留更紧的那一边：x₁<0.84 且 x₁<0.34 → x₁<0.34
const condText = (conds) => {
  const out = [];
  for (const f of [0, 1]) {
    const name = f === 0 ? 'x₁' : 'x₂';
    const hi = conds.filter((c) => c[0] === f && c[1] === '<').map((c) => c[2]);
    const lo = conds.filter((c) => c[0] === f && c[1] === '≥').map((c) => c[2]);
    const L = lo.length ? Math.max(...lo) : null;
    const H = hi.length ? Math.min(...hi) : null;
    if (L !== null && H !== null) out.push(`${L.toFixed(2)} ≤ ${name} < ${H.toFixed(2)}`);
    else if (L !== null) out.push(`${name} ≥ ${L.toFixed(2)}`);
    else if (H !== null) out.push(`${name} < ${H.toFixed(2)}`);
  }
  return out;
};

const leavesAt = (node, cut, acc = []) => {
  if (node.depth >= cut || !node.split) { acc.push(node); return acc; }
  leavesAt(node.left, cut, acc);
  leavesAt(node.right, cut, acc);
  return acc;
};

const PX0 = 40;
const PX1 = 470;
const PY0 = 46;
const PY1 = 400;
const sx = (v) => PX0 + v * (PX1 - PX0);
const sy = (v) => PY1 - v * (PY1 - PY0);

const C0 = '#2563eb';
const C1 = '#e11d48';

const Region = ({ node, cut }) => {
  const [x0, y0, x1, y1] = node.rect;
  const done = node.depth >= cut || !node.split;
  // 只有「这一层停下来的块」才上色；内部节点只画那条切线，否则半透明会一层层叠深
  if (done) {
    return (
      <rect
        x={sx(x0)} y={sy(y1)} width={(x1 - x0) * (PX1 - PX0)} height={(y1 - y0) * (PY1 - PY0)}
        fill={node.maj ? C1 : C0} fillOpacity="0.13"
      />
    );
  }
  return (
    <g>
      {node.split.f === 0 ? (
        <line x1={sx(node.split.t)} y1={sy(y0)} x2={sx(node.split.t)} y2={sy(y1)} stroke="#0f172a" strokeWidth="1.6" strokeOpacity="0.55" />
      ) : (
        <line x1={sx(x0)} y1={sy(node.split.t)} x2={sx(x1)} y2={sy(node.split.t)} stroke="#0f172a" strokeWidth="1.6" strokeOpacity="0.55" />
      )}
      <Region node={node.left} cut={cut} />
      <Region node={node.right} cut={cut} />
    </g>
  );
};

const TreeSplit = ({ initialDepth = 1 }) => {
  const [cut, setCut] = useState(initialDepth);
  const [running, setRunning] = useState(initialDepth < MAX_DEPTH);
  const [wrapRef, inView] = useInView();
  const [acc, setAcc] = useState(0);

  useTicker(inView && running, (dt) => {
    setAcc((cur) => {
      const next = cur + dt;
      if (next >= 1.7) {
        setCut((c) => {
          if (c + 1 >= MAX_DEPTH) setRunning(false);
          return Math.min(MAX_DEPTH, c + 1);
        });
        return 0;
      }
      return next;
    });
  });

  const leaves = useMemo(() => leavesAt(TREE, cut), [cut]);
  const bad = useMemo(
    () => leaves.reduce((n, lf) => n + lf.pts.filter((q) => q.y !== lf.maj).length, 0),
    [leaves]
  );
  const total = DATA.length;

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 440" className="demo-svg" role="img" aria-label="决策树的逐层切分">
          <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} fill="#fff" stroke="#cbd5e1" />
          {[0.25, 0.5, 0.75].map((g) => (
            <g key={g}>
              <line x1={sx(g)} y1={PY0} x2={sx(g)} y2={PY1} stroke="#f1f5f9" />
              <line x1={PX0} y1={sy(g)} x2={PX1} y2={sy(g)} stroke="#f1f5f9" />
            </g>
          ))}

          <Region node={TREE} cut={cut} />

          {DATA.map((q, i) => {
            const lf = leaves.find((l) => l.pts.includes(q));
            const wrong = lf && lf.maj !== q.y;
            return (
              <circle
                key={i}
                cx={sx(q.p[0])}
                cy={sy(q.p[1])}
                r={wrong ? 4.4 : 3.2}
                fill={q.y ? C1 : C0}
                fillOpacity="0.9"
                stroke={wrong ? '#b45309' : 'none'}
                strokeWidth={wrong ? 1.8 : 0}
              />
            );
          })}

          <text x={PX0} y={PY0 - 10} fontSize="10.5" fill="#64748b">切到第 {cut} 层 · 每块颜色 = 这块的多数类</text>
          <text x={PX1} y={PY1 + 18} textAnchor="end" fontSize="10.5" fill="#94a3b8">特征 x₁ →</text>
          <text x={PX0 - 6} y={PY0 + 4} textAnchor="end" fontSize="10" fill="#94a3b8">x₂</text>

          {/* 右边：把树翻成 if-else */}
          <text x={500} y={62} fontSize="11.5" fill="#64748b">同一棵树，翻成 if-else 就是这几条规则</text>
          {leaves.map((lf, i) => {
            const y = 96 + i * 40;
            return (
              <g key={i}>
                <rect x={500} y={y - 18} width={356} height={32} rx={7} fill={lf.maj ? C1 : C0} fillOpacity="0.07" />
                <rect x={500} y={y - 18} width={3} height={32} rx={1.5} fill={lf.maj ? C1 : C0} />
                <text x={512} y={y + 3} fontSize="10.5" fill="#334155">
                  {lf.conds.length ? condText(lf.conds).join('  且  ') : '（不切，直接给答案）'}
                </text>
                <text x={848} y={y + 3} textAnchor="end" fontSize="10.5" fontWeight="600" fill={lf.maj ? C1 : C0}>
                  {lf.maj ? '红' : '蓝'} · {lf.pts.length} 个
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="demo-btn primary"
          onClick={() => {
            if (cut >= MAX_DEPTH) { setCut(1); setAcc(0); setRunning(true); } else { setRunning((v) => !v); }
          }}
        >
          {running ? '暂停' : cut >= MAX_DEPTH ? '重新长一遍' : '继续切'}
        </button>
        <button type="button" className="demo-btn" onClick={() => { setRunning(false); setAcc(0); setCut((c) => Math.min(MAX_DEPTH, c + 1)); }}>
          再切一刀
        </button>
        <button type="button" className="demo-btn" onClick={() => { setRunning(false); setAcc(0); setCut(1); }}>
          回到第一刀
        </button>
        <span className="demo-readout">
          叶子 <b>{leaves.length}</b> 个 · 错分 <b>{bad}</b> / {total} · 训练准确率 <b>{(((total - bad) / total) * 100).toFixed(1)}%</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: C1 }} />正类</span>
        <span><i style={{ background: C0 }} />负类</span>
        <span><i style={{ background: '#b45309' }} />橙圈 = 这块的多数类压不住它</span>
        <span>树越深，块越小、错分越少，但这也是过拟合的入口（3-6 接着讲）</span>
      </div>
    </div>
  );
};

export default TreeSplit;
