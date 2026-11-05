import React, { useState } from 'react';
import { useInView } from './svgkit';

// 每条成本（元）
const ROUTES = [
  {
    id: 'human',
    n: '人工标注',
    per: 3.33, // 2 分钟 / 条，¥800 人日
    clean: 0,
    pass: 0.92,
    diver: 0.72,
    c: '#b45309',
    note: '贵、准、慢；标注员写的是「人话」，但分布偏正式',
  },
  {
    id: 'synth',
    n: '强模型生成',
    per: 0.144, // 输入 500 + 输出 500 token，$10/$30 每百万
    clean: 0.83, // 30 秒/条的规则过滤 + 抽检
    pass: 0.88, // 清洗后合格率
    diver: 0.38,
    c: '#2563eb',
    note: '便宜、快；多样性最差，容易把模型的口头禅学进去',
  },
  {
    id: 'mine',
    n: '难例挖掘',
    per: 1.67, // 从日志捞错的，每条 1 分钟修正
    clean: 0,
    pass: 0.85,
    diver: 0.91,
    c: '#15803d',
    note: '分布最贴真实流量；但只能覆盖「已经错过的」，新场景捞不到',
  },
];

const DataMine = ({ initialK = 10000, initialRoute = 'synth' }) => {
  const [wrapRef] = useInView();
  const [k, setK] = useState(initialK); // 目标有效条数（千）
  const [route, setRoute] = useState(initialRoute);

  const rows = ROUTES.map((r) => {
    const need = k; // 目标有效条数
    const raw = need / r.pass; // 需要生产多少条
    const cost = (raw * (r.per + r.clean)) / 10000; // 万元
    const perK = (r.per + r.clean) / r.pass * 1000; // 每千条有效成本
    return { ...r, raw, cost, perK };
  });
  const cur = rows.find((r) => r.id === route);
  const maxPerK = Math.max(...rows.map((r) => r.perK));

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">十万条数据，三条来路差 3.3 倍</div>
        <div className="demo-hint">
          横条是「凑够这批有效样本要花多少钱」，已经按合格率折算过——生成 100 条只有 88 条能用，所以要生成更多。
          点三条路切换，注意最后一栏的多样性：强模型生成的语料最便宜，但它写出来的问题是「模型会问的问题」，
          不是你用户真会问的问题。难例挖掘刚好相反。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="三种数据来源的成本与多样性">
          <defs>
            <clipPath id="dm-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#dm-clip)">
            <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">
              凑够 {(k / 10000).toFixed(k >= 10000 ? 0 : 1)} 万条有效样本，要花多少
            </text>
            <text x="40" y="46" fontSize="7" fill="#94a3b8">成本已按合格率折算：要得到 N 条能用的，得生产 N ÷ 合格率 条</text>

            {rows.map((r, i) => {
              const y = 66 + i * 66;
              const on = r.id === route;
              const w = (r.cost / Math.max(...rows.map((q) => q.cost))) * 300;
              return (
                <g key={r.id} opacity={on ? 1 : 0.55}>
                  <text x="40" y={y + 16} fontSize="8.5" fontWeight="700" fill={on ? r.c : '#0f172a'}>{r.n}</text>
                  <text x="40" y={y + 32} fontSize="6.5" fill="#94a3b8">
                    {r.raw >= 10000 ? `${(r.raw / 10000).toFixed(1)} 万条原料` : `${Math.round(r.raw)} 条原料`}
                  </text>
                  <rect x="180" y={y + 4} width="304" height="26" rx="5" fill="#f8fafc" stroke="#e2e8f0" />
                  <rect x="180" y={y + 4} width={Math.max(2, w)} height="26" rx="5" fill={r.c} fillOpacity="0.82" />
                  <text x={180 + Math.max(6, w) + 8} y={y + 21} fontSize="8" fontWeight="700" fill={r.c}>
                    {r.cost.toFixed(1)} 万
                  </text>
                  <text x="530" y={y + 21} fontSize="7" fill="#64748b">每千条有效 {Math.round(r.perK)} 元</text>
                  <rect x="660" y={y + 8} width="100" height="18" rx="3" fill="#f1f5f9" />
                  <rect x="660" y={y + 8} width={r.diver * 100} height="18" rx="3" fill={r.c} fillOpacity="0.6" />
                  <text x="766" y={y + 21} fontSize="6.3" fill={r.c} fontWeight="700">
                    多样性 {(r.diver * 100).toFixed(0)}
                  </text>
                </g>
              );
            })}

            {/* 明细 */}
            <rect x="40" y="274" width="800" height="86" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="294" fontSize="8.5" fontWeight="700" fill={cur.c}>{cur.n}</text>
            <text x="56" y="312" fontSize="7.2" fill="#475569">{cur.note}</text>
            <line x1="56" y1="322" x2="824" y2="322" stroke="#e2e8f0" />
            <text x="56" y="340" fontSize="7" fill="#64748b">
              生产 {cur.raw >= 10000 ? `${(cur.raw / 10000).toFixed(1)} 万` : Math.round(cur.raw)} 条 × 单条 {cur.per.toFixed(2)} 元
              {cur.clean > 0 ? ` ＋ 清洗 ${cur.clean.toFixed(2)} 元` : '（无需额外清洗）'}
              ，合格率 {(cur.pass * 100).toFixed(0)}%
            </text>
            <text x="56" y="354" fontSize="7" fill="#64748b">
              合计 {cur.cost.toFixed(1)} 万元；同等有效量下，人工是最贵那条，生成是最便宜那条。
            </text>

            {/* 质量 vs 成本 */}
            <text x="40" y="384" fontSize="7.5" fill="#64748b">把「便宜」和「像真实流量」画在一起，就没有唯一答案了</text>
            {rows.map((r, i) => {
              const cx = 120 + (r.perK / maxPerK) * 460;
              const cy = 452 - r.diver * 70;
              return (
                <g key={r.id}>
                  <circle cx={cx} cy={cy} r={r.id === route ? 7 : 5} fill={r.c} fillOpacity={r.id === route ? 0.95 : 0.5} />
                  <text x={cx} y={cy - 11} textAnchor="middle" fontSize="6.5" fill={r.c} fontWeight={r.id === route ? 700 : 400}>
                    {r.n}
                  </text>
                </g>
              );
            })}
            <line x1="120" y1="452" x2="600" y2="452" stroke="#cbd5e1" />
            <line x1="120" y1="380" x2="120" y2="452" stroke="#cbd5e1" />
            <text x="360" y="464" textAnchor="middle" fontSize="6.5" fill="#94a3b8">每千条有效成本 →　越靠右越贵</text>
            <text x="102" y="416" textAnchor="middle" fontSize="6.3" fill="#94a3b8" transform="rotate(-90 102 416)">多样性</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>有效条数</span>
        {[5000, 10000, 20000, 50000].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (k === v ? ' primary' : '')} onClick={() => setK(v)}>
            {v >= 10000 ? `${v / 10000}万` : `${v / 1000}千`}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>来源</span>
        {ROUTES.map((r) => (
          <button
            key={r.id}
            type="button"
            className={'demo-btn' + (route === r.id ? ' primary' : '')}
            onClick={() => setRoute(r.id)}
          >
            {r.n}
          </button>
        ))}
        <span className="demo-readout">
          {cur.cost.toFixed(1)} 万
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {Math.round(cur.perK)} 元/千
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />人工标注</span>
        <span><i style={{ background: '#2563eb' }} />强模型生成</span>
        <span><i style={{ background: '#15803d' }} />难例挖掘</span>
      </div>
    </div>
  );
};

export default DataMine;
