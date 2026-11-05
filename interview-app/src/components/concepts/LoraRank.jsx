import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

const D = 4096; // 真实 hidden size
const N = 20; // 热图用 20×20 可视化

const TASKS = [
  { id: 'style', name: '格式 / 风格', tau: 3, tip: '只学「怎么说」，谱掉得极快，r=8 就够' },
  { id: 'behavior', name: '对话行为', tau: 5, tip: '学一类回答的走向，r=16 到 32 比较稳' },
  { id: 'domain', name: '领域知识', tau: 8, tip: '要装进新东西，谱掉得慢，r 得往 64 上抬' },
];

const rnd = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const makeBasis = (n, rand) => {
  const out = [];
  while (out.length < n) {
    let v = Array.from({ length: n }, () => rand() * 2 - 1);
    for (const u of out) {
      const d = v.reduce((s, x, i) => s + x * u[i], 0);
      v = v.map((x, i) => x - d * u[i]);
    }
    const norm = Math.hypot(...v);
    if (norm > 1e-6) out.push(v.map((x) => x / norm));
  }
  return out;
};

const LoraRank = ({ initialR = 4, initialTask = 'domain' }) => {
  const [wrapRef] = useInView();
  const [r, setR] = useState(initialR);
  const [task, setTask] = useState(initialTask);

  const cur = TASKS.find((t) => t.id === task) || TASKS[0];
  const tau = cur.tau;

  // 真实的低秩矩阵：ΔW = Σ σ_i u_i v_i^T，u/v 正交归一
  const { W, Wr, maxAbs } = useMemo(() => {
    const rand = rnd(20261104);
    const U = makeBasis(N, rand);
    const V = makeBasis(N, rand);
    const sig = Array.from({ length: N }, (_, i) => Math.exp(-(i + 1) / tau));
    const build = (rank) => {
      const M = Array.from({ length: N }, () => new Array(N).fill(0));
      for (let s = 0; s < rank; s++) {
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < N; j++) M[i][j] += sig[s] * U[s][i] * V[s][j];
        }
      }
      return M;
    };
    const full = build(N);
    let mx = 0;
    for (const row of full) for (const v of row) mx = Math.max(mx, Math.abs(v));
    return { W: full, Wr: build(Math.min(r, N)), maxAbs: mx };
  }, [tau, r]);

  // 能量保留按无限长谱算（200 项足以收敛），与正文数字一致
  const energy = useMemo(() => {
    let tot = 0;
    const cum = [];
    for (let i = 1; i <= 200; i++) {
      const e = Math.exp(-i / tau) ** 2;
      tot += e;
      cum.push(e);
    }
    let acc = 0;
    const keep = [];
    for (let i = 0; i < 200; i++) {
      acc += cum[i];
      keep.push(acc / tot);
    }
    return keep;
  }, [tau]);
  const kept = energy[r - 1];

  const fullP = D * D;
  const loraP = r * (2 * D);
  const ratio = fullP / loraP;

  const tone = (v) => {
    const t = Math.max(-1, Math.min(1, v / maxAbs));
    if (t >= 0) {
      const a = t;
      return `rgba(185,28,28,${(0.12 + a * 0.82).toFixed(3)})`;
    }
    const a = -t;
    return `rgba(37,99,235,${(0.12 + a * 0.82).toFixed(3)})`;
  };

  const CELL = 6;
  const heat = (M, x0, y0) =>
    M.map((row, i) =>
      row.map((v, j) => (
        <rect key={`${i}-${j}`} x={x0 + j * CELL} y={y0 + i * CELL} width={CELL} height={CELL} fill={tone(v)} />
      )),
    );

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">16.78M 的改动，0.13M 就能装下</div>
        <div className="demo-hint">
          左边那个大方块是 ΔW（4096×4096），中间两张热图是它的真实低秩近似：左边原图，右边只留前 r 个奇异方向。
          默认停在「领域知识 · r=4」，右边那张明显糊了 —— 只留下 63% 的能量。把 r 推到 16，两张图几乎一样。
          再切到「格式 / 风格」：同样的 r=4 已经能留下九成以上。任务越窄，谱掉得越快，需要的 r 越小。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="LoRA 低秩分解与秩的取舍">
          <defs>
            <clipPath id="lr-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#lr-clip)">
            {/* 左：结构 */}
            <text x="40" y="34" fontSize="8.5" fontWeight="700" fill="#0f172a">一次前向里真正发生的事</text>

            <rect x="44" y="52" width="104" height="104" rx="3" fill="#fee2e2" stroke="#fca5a5" />
            <text x="96" y="100" textAnchor="middle" fontSize="9" fontWeight="700" fill="#b91c1c">ΔW</text>
            <text x="96" y="116" textAnchor="middle" fontSize="6.5" fill="#b91c1c">d × k</text>
            <text x="96" y="130" textAnchor="middle" fontSize="6.5" fill="#b91c1c">16.78M</text>
            <text x="96" y="172" textAnchor="middle" fontSize="6.5" fill="#94a3b8">原本要训的量</text>

            <text x="156" y="110" fontSize="14" fill="#94a3b8">=</text>

            {/* B: d × r（细高） */}
            <rect x="174" y="52" width={Math.max(7, (r / 64) * 38)} height="104" rx="2" fill="#dbeafe" stroke="#93c5fd" />

            <text x="218" y="110" fontSize="11" fill="#94a3b8">×</text>

            {/* A: r × k（扁宽） */}
            <rect x="232" y="52" width="104" height={Math.max(7, (r / 64) * 52)} rx="2" fill="#dcfce7" stroke="#86efac" />
            <text x="174" y="172" fontSize="6.5" fill="#2563eb">B　d×r</text>
            <text x="232" y="172" fontSize="6.5" fill="#15803d">A　r×k</text>

            <text x="44" y="204" fontSize="7" fill="#64748b">B 从零初始化：训练第一步时 ΔW 严格等于 0，模型行为一点没变。</text>
            <text x="44" y="218" fontSize="7" fill="#64748b">这就是微调能「接着长」而不是「推倒重来」的原因。</text>

            {/* 中：热图 */}
            <text x="366" y="34" fontSize="8.5" fontWeight="700" fill="#0f172a">同一个 ΔW，砍到前 {r} 个方向</text>
            <rect x="366" y="48" width={N * CELL + 2} height={N * CELL + 2} fill="#ffffff" stroke="#e2e8f0" />
            <g>{heat(W, 367, 49)}</g>
            <text x="366" y="192" fontSize="6.8" fill="#94a3b8">原矩阵（20×20 抽样）</text>

            <rect x="504" y="48" width={N * CELL + 2} height={N * CELL + 2} fill="#ffffff" stroke="#e2e8f0" />
            <g>{heat(Wr, 505, 49)}</g>
            <text x="504" y="192" fontSize="6.8" fill="#94a3b8">r={r} 阶近似</text>

            {/* 能量条 */}
            <text x="366" y="216" fontSize="7" fill="#64748b">被保留的能量（Frobenius 范数平方占比）</text>
            <rect x="366" y="224" width="240" height="14" rx="4" fill="#f1f5f9" />
            <rect x="366" y="224" width={kept * 240} height="14" rx="4" fill={kept > 0.98 ? '#15803d' : kept > 0.9 ? '#b45309' : '#dc2626'} fillOpacity="0.85" />
            <text x={366 + kept * 240 + 6} y="234.5" fontSize="8" fontWeight="700" fill={kept > 0.98 ? '#15803d' : kept > 0.9 ? '#b45309' : '#dc2626'}>
              {(kept * 100).toFixed(1)}%
            </text>
            <text x="366" y="254" fontSize="7" fill="#94a3b8">
              丢掉的那 {(100 - kept * 100).toFixed(1)}% 就是 r 阶近似和全量微调的全部差距
            </text>

            {/* 右：参数账 */}
            <rect x="648" y="44" width="192" height="212" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="662" y="64" fontSize="8.5" fontWeight="700" fill="#0f172a">参数量</text>
            <text x="662" y="88" fontSize="7" fill="#64748b">全量 d×k</text>
            <text x="826" y="88" textAnchor="end" fontSize="8" fontWeight="700" fill="#b91c1c">16.78M</text>
            <text x="662" y="108" fontSize="7" fill="#64748b">LoRA r(d+k)</text>
            <text x="826" y="108" textAnchor="end" fontSize="8" fontWeight="700" fill="#15803d">{(loraP / 1e6).toFixed(2)}M</text>
            <line x1="662" y1="120" x2="826" y2="120" stroke="#e2e8f0" />
            <text x="662" y="142" fontSize="7" fill="#64748b">压缩比</text>
            <text x="826" y="146" textAnchor="end" fontSize="16" fontWeight="700" fill="#15803d">{ratio.toFixed(0)}×</text>
            <text x="662" y="166" fontSize="6.5" fill="#94a3b8">dk ÷ r(d+k)，代入 r={r}</text>

            <line x1="662" y1="178" x2="826" y2="178" stroke="#e2e8f0" />
            <text x="662" y="196" fontSize="7" fill="#64748b">缩放 α/r</text>
            <text x="826" y="196" textAnchor="end" fontSize="8" fontWeight="700" fill="#0f172a">{(16 / r).toFixed(2)}</text>
            <text x="662" y="212" fontSize="6.5" fill="#94a3b8">α=16 固定，改 r 不用重调学习率</text>
            <text x="662" y="230" fontSize="6.5" fill="#94a3b8">这就是「除以 r」的全部理由</text>
            <text x="662" y="248" fontSize="6.5" fill="#94a3b8">不是数学必需，是工程约定</text>

            {/* 底：任务类型 */}
            <rect x="40" y="284" width="800" height="180" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="56" y="304" fontSize="8.5" fontWeight="700" fill="#0f172a">任务的「谱」有多陡，决定了 r 该多大</text>
            {TASKS.map((t, i) => {
              const x = 56 + i * 262;
              const on = t.id === task;
              // 该任务下三个候选 r 的能量
              const marks = [8, 16, 64].map((rr) => {
                let tot = 0;
                const cum = [];
                for (let k = 1; k <= 200; k++) {
                  const e = Math.exp(-k / t.tau) ** 2;
                  tot += e;
                  cum.push(e);
                }
                const acc2 = cum.slice(0, rr).reduce((a, b) => a + b, 0);
                return { rr, p: acc2 / tot };
              });
              return (
                <g key={t.id}>
                  <rect x={x} y="314" width="248" height="112" rx="8" fill={on ? '#f0fdf4' : '#f8fafc'} stroke={on ? '#bbf7d0' : '#e2e8f0'} />
                  <text x={x + 12} y="334" fontSize="8" fontWeight="700" fill={on ? '#15803d' : '#0f172a'}>{t.name}</text>
                  <text x={x + 12} y="348" fontSize="6.5" fill="#94a3b8">奇异值衰减 τ={t.tau}</text>
                  {marks.map((m, mi) => (
                    <g key={m.rr}>
                      <text x={x + 12} y={364 + mi * 17} fontSize="6.8" fill="#64748b">r={String(m.rr).padStart(2)}</text>
                      <rect x={x + 52} y={358 + mi * 17} width="120" height="8" rx="2" fill="#e2e8f0" />
                      <rect x={x + 52} y={358 + mi * 17} width={(m.p * 120).toFixed(1)} height="8" rx="2" fill={m.p > 0.98 ? '#15803d' : m.p > 0.9 ? '#b45309' : '#dc2626'} fillOpacity="0.8" />
                      <text x={x + 180} y={364 + mi * 17} fontSize="6.5" fill="#64748b">{(m.p * 100).toFixed(1)}%</text>
                    </g>
                  ))}
                  <text x={x + 12} y="420" fontSize="6.5" fill={on ? '#15803d' : '#94a3b8'}>{t.tip}</text>
                </g>
              );
            })}
            <text x="56" y="444" fontSize="6.5" fill="#94a3b8">
              标题里的 0.13M 是单个矩阵取 r=16 的量；放到 7B 全模型上给 q、v 都挂 r=16，可训练参数 8.4M，占 6.6B 的 0.13% —— 两个数字常被混着说。
            </text>
            <text x="56" y="458" fontSize="6.3" fill="#94a3b8">
              热图与能量用同一组奇异值，能量按 200 项收敛计算；真实模型里谱的形状取决于任务，这里给的是三种典型形态。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>秩 r</span>
        {[1, 2, 4, 8, 16, 32, 64].map((v) => (
          <button
            key={v}
            type="button"
            className={'demo-btn' + (r === v ? ' primary' : '')}
            onClick={() => setR(v)}
          >
            {v}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>任务</span>
        {TASKS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={'demo-btn' + (task === t.id ? ' primary' : '')}
            onClick={() => setTask(t.id)}
          >
            {t.name}
          </button>
        ))}
        <span className="demo-readout">
          {(kept * 100).toFixed(1)}%
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {ratio.toFixed(0)}×
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b91c1c' }} />正权重</span>
        <span><i style={{ background: '#2563eb' }} />负权重</span>
        <span><i style={{ background: '#15803d' }} />能量 ≥98%</span>
      </div>
    </div>
  );
};

export default LoraRank;
