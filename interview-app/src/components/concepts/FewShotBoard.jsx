import React, { useMemo, useState } from 'react';
import { useInView, makeRandom } from './svgkit';

const LABELS = [
  { name: '功能缺陷', color: '#b91c1c' },
  { name: '体验问题', color: '#b45309' },
  { name: '付费问题', color: '#1d4ed8' },
  { name: '其他', color: '#0f766e' },
];

// 24 条候选示例：4 类 × 6 条，每类 2 条边界，两种输出格式各半
const POOL = [];
for (let l = 0; l < 4; l += 1) {
  for (let j = 0; j < 6; j += 1) {
    POOL.push({
      id: l * 6 + j,
      label: l,
      boundary: j >= 4,
      fmt: (l + j) % 2,
      text: ['提交后报 500', '按钮点了没反应', '导出失败', '列表空白', '保存后数据没了没报错', '偶发跳转错页',
        '菜单藏太深', '颜色看着累', '找不到入口', '要点三次才有反馈', '批量操作没提示进度', '错误提示看不懂',
        '扣了两次钱', '会员没生效', '发票开不出来', '退款没到账', '续费后额度没刷新', '优惠券叠加后金额不对',
        '希望能导出', '想要暗色模式', '能否支持批量', '建议加个快捷键', '希望有历史记录', '能不能多语言'][l * 6 + j],
    });
  }
}

const STRATEGIES = [
  { key: 'random', name: '随机挑 4 条', note: '方差最大，同一批数据每次结果都不同' },
  { key: 'similar', name: '最相似 4 条', note: '检索式，四条几乎同类，边界学不到' },
  { key: 'cover', name: '分层覆盖 4 条', note: '每类一条且优先边界，最稳' },
];

const FewShotBoard = ({ initialStrategy = 'cover' }) => {
  const [wrapRef] = useInView();
  const [strategy, setStrategy] = useState(initialStrategy);
  const [seed, setSeed] = useState(7);

  const picked = useMemo(() => {
    if (strategy === 'similar') {
      // 假设当前输入属于「功能缺陷」，检索返回同 tag 的 4 条
      return POOL.filter((p) => p.label === 0).slice(0, 4).map((p) => p.id);
    }
    if (strategy === 'cover') {
      // 每类挑一条，优先边界
      const out = [];
      for (let l = 0; l < 4; l += 1) {
        const group = POOL.filter((p) => p.label === l);
        const b = group.find((p) => p.boundary);
        out.push((b || group[0]).id);
      }
      return out;
    }
    // 随机：洗牌取前 4
    const rnd = makeRandom(seed);
    const bag = POOL.map((p) => p.id);
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag.slice(0, 4);
  }, [strategy, seed]);

  const items = picked.map((id) => POOL.find((p) => p.id === id));
  const boundaryCount = items.filter((p) => p.boundary).length;
  const labelMax = Math.max(...[0, 1, 2, 3].map((l) => items.filter((p) => p.label === l).length));
  const fmtCount = new Set(items.map((p) => p.fmt)).size;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">24 条候选，三种挑法，挑了 4 条</div>
        <div className="demo-hint">
          示例的价值不在数量，在覆盖的形状。随机挑方差大；最相似的四条往往同类，边界学不到；
          分层覆盖每类一条并优先边界，三个指标同时最好。「边界」指的是那种看着该归 A 类但其实归 B 类的样本。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="三种 few-shot 示例挑选策略的覆盖对比">
          <defs>
            <clipPath id="fs-clip"><rect x="8" y="6" width="864" height="418" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fs-clip)">
            <text x="40" y="48" fontSize="10" fill="#94a3b8">
              候选池 24 条（4 类 × 6 条），▲ 标的是边界样本，外框粗的是格式 B
            </text>

            {POOL.map((p, i) => {
              const col = i % 8;
              const row = Math.floor(i / 8);
              const x = 40 + col * 100;
              const y = 62 + row * 62;
              const order = picked.indexOf(p.id);
              const on = order >= 0;
              const lb = LABELS[p.label];
              return (
                <g key={p.id}>
                  <rect
                    x={x}
                    y={y}
                    width="92"
                    height="54"
                    rx="6"
                    fill={on ? lb.color : '#ffffff'}
                    fillOpacity={on ? 0.92 : 1}
                    stroke={on ? lb.color : p.fmt === 1 ? '#94a3b8' : '#e2e8f0'}
                    strokeWidth={on ? 1.6 : p.fmt === 1 ? 1.6 : 1}
                  />
                  <text x={x + 6} y={y + 15} fontSize="8" fill={on ? '#ffffff' : lb.color} fontWeight="600">
                    {lb.name}{p.boundary ? ' ▲' : ''}
                  </text>
                  <foreignObject x={x + 4} y={y + 19} width="84" height="30">
                    <div style={{ fontSize: '8px', lineHeight: 1.3, color: on ? '#ffffff' : '#475569', fontFamily: 'inherit' }}>
                      {p.text}
                    </div>
                  </foreignObject>

                  {on ? (
                    <g>
                      <circle cx={x + 82} cy={y + 11} r="7" fill="#ffffff" />
                      <text x={x + 82} y={y + 14.5} textAnchor="middle" fontSize="8.5" fontWeight="700" fill={lb.color}>
                        {order + 1}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}

            {/* 指标面板 */}
            <rect x="40" y="264" width="580" height="118" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="286" fontSize="10" fontWeight="700" fill="#0f172a">三个指标</text>

            {[
              { name: '边界覆盖', v: boundaryCount, max: 4, unit: '条', c: '#b45309' },
              { name: '最大标签占比', v: labelMax, max: 4, unit: '/4', c: '#1d4ed8', inv: true },
              { name: '格式覆盖', v: fmtCount, max: 2, unit: '种', c: '#0f766e' },
            ].map((m, i) => {
              const x = 56 + i * 190;
              return (
                <g key={m.name}>
                  <text x={x} y="312" fontSize="9" fill="#64748b">{m.name}</text>
                  <rect x={x} y="320" width="160" height="12" rx="6" fill="#e2e8f0" />
                  <rect x={x} y="320" width={Math.max(6, (m.v / m.max) * 160)} height="12" rx="6" fill={m.c} fillOpacity="0.9" />
                  <text x={x} y="352" fontSize="14" fontWeight="700" fill={m.c}>
                    {m.v}<tspan fontSize="9" fill="#94a3b8" fontWeight="400"> {m.unit}</tspan>
                  </text>
                </g>
              );
            })}
            <text x="56" y="372" fontSize="8.5" fill="#94a3b8">
              边界覆盖越多越好；最大标签占比越接近 4，说明示例越同质；格式覆盖 2 种最稳。
            </text>

            {/* 结论 */}
            <rect x="640" y="264" width="200" height="118" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="656" y="286" fontSize="9.5" fontWeight="700" fill="#1e40af">
              {STRATEGIES.find((s) => s.key === strategy).name}
            </text>
            <foreignObject x="654" y="294" width="176" height="80">
              <div style={{ fontSize: '9px', lineHeight: 1.5, color: '#1e40af', fontFamily: 'inherit' }}>
                {strategy === 'random'
                  ? '这次抽到的 4 条里，同一类最多占 3 条，边界只覆盖到 1 条。换个种子结果就变——这就是「昨天好好的今天不行了」的来源。'
                  : strategy === 'similar'
                    ? '四条全是「功能缺陷」，模型学到的规则是「缺陷 = 报错」，遇到「数据丢了但没报错」就判错。格式也只有一种。'
                    : '四类各一条且都挑了边界样本，模型同时学到四类的拐点和两种格式，这是最稳的一组。'}
              </div>
            </foreignObject>

            <line x1="40" y1="398" x2="840" y2="398" stroke="#e2e8f0" />
            <text x="40" y="416" fontSize="9" fill="#94a3b8">
              实践建议：用固定的一组分层示例，写进版本管理，不要每次动态检索 —— 顺序和内容一变，同一个输入两次结果就不同。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {STRATEGIES.map((s) => (
          <button key={s.key} type="button" className={'demo-btn' + (s.key === strategy ? ' primary' : '')} onClick={() => setStrategy(s.key)}>
            {s.name}
          </button>
        ))}
        <button type="button" className="demo-btn" onClick={() => { setStrategy('random'); setSeed(seed + 1); }}>
          再随机一次
        </button>
        <span className="demo-readout">
          边界 <b>{boundaryCount}</b>/4 · 最大同类 <b>{labelMax}</b>/4 · 格式 <b>{fmtCount}</b> 种
        </span>
      </div>

      <div className="demo-legend">
        {LABELS.map((l) => (
          <span key={l.name}><i style={{ background: l.color }} />{l.name}</span>
        ))}
        <span>▲ 边界样本</span>
      </div>
    </div>
  );
};

export default FewShotBoard;
