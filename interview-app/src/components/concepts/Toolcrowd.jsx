import React, { useState } from 'react';
import { useInView } from './svgkit';

// 工具数量与选择准确率：上下文里塞的定义越多，选错越多
const N = [5, 8, 12, 20, 40];
const ACC = [94, 91, 88, 79, 58];
const BAD = [75, 73, 70, 63, 46];

const Toolcrowd = ({ initialIdx = 0 }) => {
  const [wrapRef] = useInView();
  const [i, setI] = useState(initialIdx);

  const Y0 = 292;
  const H = 200;
  const bx = (n) => 130 + n * 94;
  const py = (v) => Y0 - (v / 100) * H;
  const toolTok = N[i] * 180;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">工具从 5 个加到 40 个，选对率从 94% 掉到 58%</div>
        <div className="demo-hint">
          工具定义要全塞进上下文，40 个工具光 schema 就 7200 token。更麻烦的是相邻工具互相干扰 —— 名字都叫 search 的两个工具，模型分不清。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="工具数量与工具选择准确率">
          <defs>
            <clipPath id="tc-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#tc-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">同一批任务，只改工具数量：模型还选得对是哪个工具吗</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">深色 = schema 写得清楚（含输入示例）　浅色 = 只写了名字和一句话描述</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1="104" y1={py(v)} x2="600" y2={py(v)} stroke="#f1f5f9" />
                <text x="98" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}%</text>
              </g>
            ))}
            <line x1="104" y1={Y0} x2="600" y2={Y0} stroke="#cbd5e1" />

            {N.map((n, j) => {
              const on = j === i;
              return (
                <g key={n} onClick={() => setI(j)} style={{ cursor: 'pointer' }}>
                  <rect x={bx(j) - 30} y={py(ACC[j])} width="26" height={Y0 - py(ACC[j])} rx="4" fill={on ? '#7c3aed' : '#c4b5fd'} />
                  <rect x={bx(j) + 4} y={py(BAD[j])} width="26" height={Y0 - py(BAD[j])} rx="4" fill={on ? '#f59e0b' : '#fde68a'} />
                  <text x={bx(j) - 17} y={py(ACC[j]) - 6} textAnchor="middle" fontSize="6.2" fontWeight="700" fill={on ? '#6d28d9' : '#94a3b8'}>{ACC[j]}</text>
                  <text x={bx(j) + 17} y={py(BAD[j]) - 6} textAnchor="middle" fontSize="6.2" fontWeight="700" fill={on ? '#b45309' : '#cbd5e1'}>{BAD[j]}</text>
                  <text x={bx(j)} y={Y0 + 16} textAnchor="middle" fontSize="6.4" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#64748b'}>{n} 个</text>
                </g>
              );
            })}
            <text x="350" y={Y0 + 34} textAnchor="middle" fontSize="6" fill="#94a3b8">注册给模型的工具数量</text>

            {/* 8 个工具的分界线 */}
            <line x1={bx(1) + 47} y1="64" x2={bx(1) + 47} y2={Y0} stroke="#059669" strokeDasharray="4 3" opacity="0.7" />
            <text x={bx(1) + 52} y="72" fontSize="5.9" fontWeight="700" fill="#059669">8 个以内好控</text>

            <rect x="620" y="76" width="220" height="124" rx="8" fill="#faf5ff" stroke="#ddd6fe" />
            <text x="632" y="92" fontSize="6" fill="#a78bfa">{N[i]} 个工具</text>
            <text x="632" y="114" fontSize="15" fontWeight="700" fill="#6d28d9">{ACC[i]}%</text>
            <text x="692" y="114" fontSize="6.2" fill="#64748b">选对工具</text>
            <text x="632" y="132" fontSize="6.1" fill="#475569">schema 占 {toolTok} token（每个约 180）</text>
            <text x="632" y="147" fontSize="6.1" fill="#475569">描述含糊时掉到 {BAD[i]}%</text>
            <text x="632" y="162" fontSize="6.1" fill={ACC[i] >= 90 ? '#059669' : ACC[i] >= 85 ? '#b45309' : '#dc2626'}>
              {ACC[i] >= 90 ? '还能靠 prompt 兜' : ACC[i] >= 85 ? '开始需要工具分组' : '必须做路由分层'}
            </text>
            <text x="632" y="180" fontSize="5.8" fill="#94a3b8">选错的代价：多跑 2 步、¥0.03、</text>
            <text x="632" y="190" fontSize="5.8" fill="#94a3b8">还可能给出看起来对的错答案</text>

            <rect x="620" y="210" width="220" height="96" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="632" y="220" fontSize="6" fontWeight="700" fill="#0f172a">工具超过 8 个怎么办</text>
            <text x="632" y="236" fontSize="5.8" fill="#475569">① 分组：先让模型选「查库 / 搜网页 /</text>
            <text x="632" y="248" fontSize="5.8" fill="#475569">　　算数」，再给该组 3 到 5 个工具</text>
            <text x="632" y="264" fontSize="5.8" fill="#475569">② 合并：search_doc + search_wiki 合成</text>
            <text x="632" y="276" fontSize="5.8" fill="#475569">　　一个 search(scope=doc|wiki)</text>
            <text x="632" y="292" fontSize="5.8" fill="#475569">③ 每个描述带一句「什么时候别用」</text>

            <rect x="40" y="332" width="800" height="42" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="332" width="4" height="42" rx="2" fill="#7c3aed" />
            <text x="56" y="348" fontSize="6.8" fontWeight="700" fill="#0f172a">工具数量是 Agent 设计里最容易被忽略的成本项：它既花 token，又花准确率</text>
            <text x="56" y="363" fontSize="6.1" fill="#475569">面试里能说出「我把它从 20 个合到 7 个，选对率从 79 回到 92」的人，比画一张 Agent 架构图的有说服力。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>工具数</span>
        <input
          type="range"
          min="0"
          max="4"
          step="1"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="工具数量"
        />
        <span className="demo-readout">{N[i]} 个</span>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          选对 {ACC[i]}% · schema {toolTok} token
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#7c3aed' }} />schema 清楚</span>
        <span><i style={{ background: '#f59e0b' }} />描述含糊</span>
        <span>8 个以内好控</span>
      </div>
    </div>
  );
};

export default Toolcrowd;
