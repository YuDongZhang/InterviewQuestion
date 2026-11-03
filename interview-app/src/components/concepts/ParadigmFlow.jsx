import React, { useState } from 'react';

// 四种范式画成四条流水线：唯一的结构差别，是有没有那条「误差回传」的弯箭头
const LANES = [
  {
    name: '监督学习',
    tag: '有人给了标准答案',
    color: '#0369a1',
    nodes: ['数据 + 人工标签|一条训练样本', '模型预测|ŷ = f(x)', '和标签比|算出误差', '更新参数|让下次更准'],
    loop: [3, 1, '误差回传'],
  },
  {
    name: '无监督',
    tag: '没有答案',
    color: '#6d28d9',
    nodes: ['只有数据|没有标签', '找结构|近的归一堆', '簇 / 低维|结构本身'],
    loop: null,
    note: '没有误差可算|所以只能问「结构好不好」',
  },
  {
    name: '自监督',
    tag: '自己造答案',
    color: '#0f766e',
    nodes: ['原始文本|整篇文章', '遮住一个词|自己出题', '模型猜|今天天气真热', '原文就是答案|标签免费'],
    loop: [3, 1, '自我纠错'],
  },
  {
    name: '强化学习',
    tag: '只有最终得分',
    color: '#b45309',
    nodes: ['环境|当前局面', '动作|下一手棋', '奖励|这局赢了', '更新策略|下次更常这么做'],
    loop: [3, 1, '延迟的奖励回传'],
  },
];

const NX = [124, 312, 500, 688];
const NW = 160;
const NH = 54;
const TOP = 26;
const ROW = 102;

const Nodes = ({ lane, y }) => (
  <>
    {lane.nodes.map((raw, i) => {
      const [a, b] = raw.split('|');
      const x = NX[i];
      return (
        <g key={i}>
          <rect x={x} y={y} width={NW} height={NH} rx={9} fill="#fff" stroke={lane.color} strokeOpacity={0.45} />
          <text x={x + NW / 2} y={y + 22} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#1f2937">{a}</text>
          <text x={x + NW / 2} y={y + 40} textAnchor="middle" fontSize="10" fill="#64748b">{b}</text>
        </g>
      );
    })}
  </>
);

const ParadigmFlow = () => {
  const [focus, setFocus] = useState(-1);

  return (
    <div className="demo-shell">
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 468" className="demo-svg" role="img" aria-label="四种范式的数据流对比">
          <defs>
            {LANES.map((l, i) => (
              <marker key={i} id={`pf-ar-${i}`} viewBox="0 0 10 10" refX="9" refY="5"
                markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={l.color} fillOpacity="0.8" />
              </marker>
            ))}
            <marker id="pf-ar-gray" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#94a3b8" />
            </marker>
          </defs>

          {LANES.map((lane, li) => {
            const y = TOP + li * ROW;
            const mid = y + NH / 2;
            const dim = focus >= 0 && focus !== li;
            return (
              <g key={lane.name} opacity={dim ? 0.28 : 1} style={{ transition: 'opacity .2s' }}>
                <g
                  role="button"
                  tabIndex={0}
                  onClick={() => setFocus(focus === li ? -1 : li)}
                  onKeyDown={(e) => { if (e.key === 'Enter') setFocus(focus === li ? -1 : li); }}
                  style={{ cursor: 'pointer' }}
                >
                  <rect x={6} y={y - 4} width={104} height={NH + 8} rx={7} fill={focus === li ? lane.color : '#fff'} fillOpacity={focus === li ? 0.1 : 0} />
                  <text x={14} y={mid - 3} fontSize="13" fontWeight="700" fill={lane.color}>{lane.name}</text>
                  <text x={14} y={mid + 13} fontSize="9.5" fill="#94a3b8">{lane.tag}</text>
                </g>

                <Nodes lane={lane} y={y} />

                {/* 节点之间的正向流动箭头：虚线一直在往前跑 */}
                {[0, 1, 2].map((i) => (
                  i + 1 < lane.nodes.length ? (
                    <line
                      key={i}
                      x1={NX[i] + NW + 3}
                      y1={mid}
                      x2={NX[i + 1] - 4}
                      y2={mid}
                      stroke={lane.color}
                      strokeWidth="1.6"
                      strokeOpacity="0.55"
                      strokeDasharray="5 6"
                      className="flow-stream"
                      markerEnd={`url(#pf-ar-${li})`}
                    />
                  ) : null
                ))}

                {/* 回环：误差/奖励弯回去改参数。无监督那一条没有它，这就是全部差别 */}
                {lane.loop ? (
                  (() => {
                    const [from, to, label] = lane.loop;
                    const x1 = NX[from] + NW / 2;
                    const x2 = NX[to] + NW / 2;
                    const yb = y + NH + 24;
                    return (
                      <g>
                        <path
                          d={`M${x1},${y + NH + 1} V${yb} H${x2} V${y + NH + 5}`}
                          fill="none"
                          stroke={lane.color}
                          strokeWidth="1.6"
                          strokeOpacity="0.7"
                          strokeDasharray="5 6"
                          className="flow-stream"
                          markerEnd={`url(#pf-ar-${li})`}
                        />
                        <text x={(x1 + x2) / 2} y={yb - 4} textAnchor="middle" fontSize="9.5" fill={lane.color}>{label}</text>
                      </g>
                    );
                  })()
                ) : (
                  <g>
                    <rect x={NX[3]} y={y} width={NW} height={NH} rx={9} fill="#fff" stroke="#cbd5e1" strokeDasharray="5 4" />
                    <text x={NX[3] + NW / 2} y={y + 22} textAnchor="middle" fontSize="12" fill="#94a3b8">{lane.note.split('|')[0]}</text>
                    <text x={NX[3] + NW / 2} y={y + 40} textAnchor="middle" fontSize="10" fill="#94a3b8">{lane.note.split('|')[1]}</text>
                    <line x1={NX[2] + NW + 3} y1={mid} x2={NX[3] - 4} y2={mid}
                      stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="4 5" markerEnd="url(#pf-ar-gray)" />
                  </g>
                )}
              </g>
            );
          })}

          <text x={10} y={458} fontSize="10.5" fill="#94a3b8">
            虚线在流动 = 数据往前传；弯回来的箭头 = 用误差（或奖励）改参数。右边那一格是空的，就说明这条路上没有标准答案。
          </text>
        </svg>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0369a1' }} />监督：标签由人标</span>
        <span><i style={{ background: '#6d28d9' }} />无监督：没有标签</span>
        <span><i style={{ background: '#0f766e' }} />自监督：标签自己造</span>
        <span><i style={{ background: '#b45309' }} />强化：只有最终得分</span>
        <span>点左边的名字可以单独看一条</span>
      </div>
    </div>
  );
};

export default ParadigmFlow;
