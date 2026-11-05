import React, { useState } from 'react';
import { useInView } from './svgkit';

// 200 道评测集 + 42 条错题的归因
const MIX = [
  { k: '事实查询', n: 80, use: '能不能答对' },
  { k: '流程步骤', n: 50, use: '会不会漏步' },
  { k: '跨文档对比', n: 40, use: '多块能不能拼' },
  { k: '该拒答的', n: 30, use: '敢不敢说不知道' },
];

const CAUSE = [
  {
    k: '检索没召回',
    n: 15,
    fix: ['换嵌入模型；chunk 从 512 试到 384；', '加一路 BM25 做混合检索'],
    where: ['看 recall@20，这条修完再看总准确率'],
  },
  {
    k: '召回了但排得靠后',
    n: 8,
    fix: ['加 cross-encoder 重排，20 条候选', '取前 5 块交给模型'],
    where: ['看 recall@5 与 recall@20 的差'],
  },
  {
    k: '切块把表格切断',
    n: 6,
    fix: ['按标题层级切；表格整块不拆，', '超长再按行拆并重复表头'],
    where: ['只有表格类文档会犯，单独抽 20 题'],
  },
  {
    k: '模型无视材料自己编',
    n: 7,
    fix: ['prompt 强制句级引用；后校验每个', '数字是否出现在被引块里'],
    where: ['看引用命中率，别只看总分'],
  },
  {
    k: '问题本身有歧义',
    n: 4,
    fix: ['反问澄清，或返回两种解读', '让用户选'],
    where: ['这类不算模型的错'],
  },
  {
    k: '标注写错了',
    n: 2,
    fix: ['抽 20% 双人交叉标注，', '分歧项第三个人裁决'],
    where: ['评测集的错会一直误导你'],
  },
];

const Evalsetmix = ({ initialIdx = 0 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);
  const total = CAUSE.reduce((s, c) => s + c.n, 0);
  const cur = CAUSE[i];
  const top2 = CAUSE[0].n + CAUSE[1].n;

  const X0 = 176;
  const BW = 372;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">42 条错题，一半以上死在检索，不是死在模型</div>
        <div className="demo-hint">
          点每一行看修法。先按「检索没召回 / 排得靠后 / 切块切坏 / 模型自己编」归因，再决定改哪儿 —— 不分因就直接换更大的模型，是最常见的浪费。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="评测集构成与错题归因">
          <defs>
            <clipPath id="em-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#em-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">200 道题怎么配，42 条错题怎么归因</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">四类题各管一件事，缺一类就会漏一个维度的问题</text>

            {/* 构成 */}
            <rect x="40" y="56" width="800" height="46" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            {MIX.map((m, j) => {
              const xs = 52 + MIX.slice(0, j).reduce((s, x) => s + (x.n / 200) * 700, 0);
              const w = (m.n / 200) * 700;
              return (
                <g key={m.k}>
                  <rect x={xs} y="64" width={w - 4} height="18" rx="4" fill={['#7c3aed', '#0ea5e9', '#f59e0b', '#64748b'][j]} opacity="0.85" />
                  <text x={xs + 6} y="76" fontSize="6" fontWeight="700" fill="#ffffff">{m.n} 题</text>
                  <text x={xs} y="95" fontSize="5.8" fill="#475569">{m.k}</text>
                </g>
              );
            })}
          </g>

          {/* 归因 */}
          <text x="40" y="128" fontSize="6.6" fontWeight="700" fill="#0f172a">42 条错题按「死在谁手上」归因</text>
          {CAUSE.map((c, j) => {
            const y = 142 + j * 30;
            const w = (c.n / 15) * BW;
            const on = j === i;
            return (
              <g key={c.k} onClick={() => setI(j)} style={{ cursor: 'pointer' }}>
                <rect x="40" y={y - 10} width="800" height="26" rx="5" fill={on ? '#faf5ff' : '#ffffff'} />
                <text x="48" y={y + 6} fontSize="6.2" fontWeight={on ? 700 : 400} fill={on ? '#6d28d9' : '#475569'}>{c.k}</text>
                <rect x={X0} y={y - 5} width={w} height="16" rx="4" fill={on ? '#8b5cf6' : '#e9d5ff'} />
                <text x={X0 + w + 6} y={y + 7} fontSize="6.2" fontWeight="700" fill={on ? '#6d28d9' : '#94a3b8'}>{c.n} 条 · {((c.n / total) * 100).toFixed(1)}%</text>
              </g>
            );
          })}

          <text x={X0} y="331" fontSize="5.9" fill="#94a3b8">前两项合计 {top2} 条，占 {((top2 / total) * 100).toFixed(1)}%</text>

          {/* 右侧 */}
          <rect x="620" y="128" width="220" height="112" rx="8" fill="#faf5ff" stroke="#ddd6fe" />
          <text x="632" y="144" fontSize="6.2" fontWeight="700" fill="#6d28d9">{cur.k}（{cur.n} 条）</text>
          <text x="632" y="162" fontSize="5.9" fill="#475569">修法：</text>
          {cur.fix.map((ln, n) => (
            <text key={ln} x="632" y={176 + n * 12} fontSize="5.8" fill="#475569">{ln}</text>
          ))}
          <text x="632" y="206" fontSize="5.8" fill="#6d28d9">怎么验证：</text>
          {cur.where.map((ln, n) => (
            <text key={ln} x="632" y={218 + n * 12} fontSize="5.8" fill="#6d28d9">{ln}</text>
          ))}

          <rect x="620" y="250" width="220" height="60" rx="8" fill="#ffffff" stroke="#e2e8f0" />
          <text x="632" y="266" fontSize="6" fontWeight="700" fill="#0f172a">评测集本身的三条纪律</text>
          <text x="632" y="280" fontSize="5.7" fill="#475569">① 进集子前先人工确认标答</text>
          <text x="632" y="292" fontSize="5.7" fill="#475569">② 每次改动只跑一次，别调着看</text>
          <text x="632" y="304" fontSize="5.7" fill="#475569">③ 每次线上事故补 3 道同类题</text>

          <rect x="40" y="342" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
          <rect x="40" y="342" width="4" height="42" rx="2" fill="#7c3aed" />
          <text x="56" y="358" fontSize="6.8" fontWeight="700" fill="#0f172a">归因表比总准确率有用得多：总分 79% 不知道该修什么，归因表一眼看出该修检索</text>
          <text x="56" y="373" fontSize="6.1" fill="#475569">这套归因表每周更新一次，连续两周「检索没召回」都是第一，就该停下来重建索引，而不是继续调 prompt。</text>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>归因项</span>
        {CAUSE.map((c, j) => (
          <button
            key={c.k}
            onClick={() => setI(j)}
            style={{
              fontSize: '0.72rem',
              padding: '0.18rem 0.45rem',
              borderRadius: 999,
              border: `1px solid ${j === i ? '#7c3aed' : '#e2e8f0'}`,
              background: j === i ? '#f5f3ff' : '#fff',
              color: j === i ? '#6d28d9' : '#64748b',
              cursor: 'pointer',
            }}
          >
            {c.n}
          </button>
        ))}
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#8b5cf6' }} />选中项</span>
        <span><i style={{ background: '#e9d5ff' }} />其它错因</span>
        <span>42 / 200 = 79% 正确</span>
      </div>
    </div>
  );
};

export default Evalsetmix;
