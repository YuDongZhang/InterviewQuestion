import React, { useState } from 'react';
import { useInView } from './svgkit';

const TABS = [
  { id: 'pos', label: '位置' },
  { id: 'len', label: '长度' },
  { id: 'self', label: '自我偏好' },
  { id: 'scale', label: '评分刻度' },
];

const LEN = [
  { add: 0, win: 0.5 },
  { add: 0.15, win: 0.538 },
  { add: 0.4, win: 0.631 },
  { add: 0.8, win: 0.704 },
  { add: 1.5, win: 0.762 },
];

const SCALE = [
  { s: 5, v: 0.04 },
  { s: 6, v: 0.07 },
  { s: 7, v: 0.29 },
  { s: 8, v: 0.34 },
  { s: 9, v: 0.15 },
  { s: 10, v: 0.11 },
];

const Judgebias = ({ initialTab = 'pos' }) => {
  const [wrapRef] = useInView();
  const [tab, setTab] = useState(initialTab);

  const FIRST = 0.62;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">Judge 的四种偏见，每一种都能量化</div>
        <div className="demo-hint">
          裁判模型的错不是随机的，是系统性的 —— 所以不会因为样本多而消失，但可以测量、可以校准。
          位置偏见让 47.1% 的样本只换个显示顺序就翻转结论；长度偏见让加 40% 客套话就多拿 13 个点的胜率；
          自我偏好虚高 9 个点；评分刻度把 78% 的分数挤在 7/8/9 三档。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 386" className="demo-svg" role="img" aria-label="LLM 裁判的四种系统性偏见">
          <defs>
            <clipPath id="jb-clip"><rect x="4" y="2" width="872" height="382" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#jb-clip)">
            {tab === 'pos' && (
              <>
                <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">位置偏见：100 组完全相同的答案，它怎么判</text>
                <text x="40" y="46" fontSize="6.8" fill="#94a3b8">两组答案一个字都不差，正确做法应该是「平局」或随机；实际有 62 组被判给了排在前面的那个</text>

                {Array.from({ length: 100 }).map((_, i) => {
                  const cx = 56 + (i % 10) * 33;
                  const cy = 68 + Math.floor(i / 10) * 24;
                  const first = i < 62;
                  return (
                    <g key={i}>
                      <rect x={cx} y={cy} width="28" height="18" rx="3.5" fill={first ? '#2563eb' : '#f1f5f9'} fillOpacity={first ? 0.85 : 1} stroke={first ? '#2563eb' : '#e2e8f0'} />
                      <text x={cx + 14} y={cy + 12.5} textAnchor="middle" fontSize="5.8" fontWeight="700" fill={first ? '#ffffff' : '#94a3b8'}>
                        {first ? 'A' : 'B'}
                      </text>
                    </g>
                  );
                })}
                <text x="56" y="322" fontSize="6.5" fontWeight="700" fill="#2563eb">蓝 62 组</text>
                <text x="56" y="335" fontSize="6.3" fill="#475569">判给排在前面的那个</text>
                <text x="188" y="322" fontSize="6.5" fontWeight="700" fill="#94a3b8">灰 38 组</text>
                <text x="188" y="335" fontSize="6.3" fill="#475569">判给后面的</text>

                {/* 右侧读数 */}
                <rect x="430" y="58" width="418" height="112" rx="9" fill="#ffffff" stroke="#e2e8f0" />
                <text x="446" y="76" fontSize="7.4" fontWeight="700" fill="#0f172a">交换 A/B 再判一次，两次结论一致吗</text>
                <text x="446" y="92" fontSize="6.4" fill="#475569">两次都选「当前第一个」或都选「当前第二个」才算一致：</text>
                <text x="446" y="106" fontSize="6.6" fill="#0f172a">0.62² + 0.38² = 0.5288</text>
                <text x="446" y="128" fontSize="6.4" fill="#475569">一致率</text>
                <text x="486" y="131" fontSize="13" fontWeight="700" fill="#b45309">52.9%</text>
                <text x="548" y="128" fontSize="6.4" fill="#94a3b8">（随机应为 50%）</text>
                <text x="446" y="152" fontSize="6.6" fontWeight="700" fill="#dc2626">47.1% 的样本：答案没变，只换了位置，结论就翻了</text>

                <rect x="430" y="180" width="418" height="64" rx="9" fill="#f0fdf4" stroke="#bbf7d0" />
                <text x="446" y="198" fontSize="7" fontWeight="700" fill="#15803d">治法：双向判 + 取一致</text>
                <text x="446" y="213" fontSize="6.4" fill="#475569">判 A/B 与 B/A 各一次，一致才算有效，不一致判平局或送人工。一致率回到 80.9%。</text>
                <text x="446" y="228" fontSize="6.4" fill="#94a3b8">代价是双倍调用 —— 但 Judge 便宜到可以双跑，而 47% 噪声会毁掉整条评估链路。</text>

                <rect x="430" y="254" width="418" height="86" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
                <text x="446" y="272" fontSize="7" fontWeight="700" fill="#0f172a">为什么这个偏差特别危险</text>
                <text x="446" y="287" fontSize="6.4" fill="#475569">它不会互相抵消，而是系统性地把「放在前面展示的那个」判得更好。</text>
                <text x="446" y="300" fontSize="6.4" fill="#475569">而大多数 prompt 里，新版本正好放在前面 —— 于是你每次都「测出」新版更好。</text>
                <text x="446" y="315" fontSize="6.4" fill="#475569">轻量做法是顺序随机化：把系统性偏向降成随机噪声，但 47% 的翻转率依然在。</text>
                <text x="446" y="330" fontSize="6.3" fill="#94a3b8">所以默认就该用双向判，而不是只随机化顺序。</text>
              </>
            )}

            {tab === 'len' && (
              <>
                <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">长度偏见：只加不增加信息的客套话</text>
                <text x="40" y="46" fontSize="6.8" fill="#94a3b8">内容一个字没改，只加了「这个问题很重要，让我详细说明」这类客套话 —— 真实质量完全相同，虚线以上全是被长度骗走的</text>

                {(() => {
                  const X0 = 92;
                  const X1 = 556;
                  const Y0 = 300;
                  const Y1 = 74;
                  const py = (v) => Y0 - (v / 0.82) * (Y0 - Y1);
                  return (
                    <>
                      {[0, 0.2, 0.4, 0.6, 0.8].map((v) => (
                        <g key={v}>
                          <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                          <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{Math.round(v * 100)}%</text>
                        </g>
                      ))}
                      <line x1={X0} y1={py(0.5)} x2={X1} y2={py(0.5)} stroke="#94a3b8" strokeDasharray="4 3" />
                      <text x={X1} y={py(0.5) - 5} textAnchor="end" fontSize="6.3" fontWeight="700" fill="#64748b">50%</text>
                      <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />

                      {LEN.map((d) => {
                        const w = (X1 - X0) / LEN.length;
                        const x = X0 + LEN.indexOf(d) * w + w * 0.22;
                        const bw = w * 0.56;
                        const h = Y0 - py(d.win);
                        const hot = d.add >= 0.4;
                        return (
                          <g key={d.add}>
                            <rect x={x} y={py(d.win)} width={bw} height={h} rx="4" fill={hot ? '#dc2626' : '#93c5fd'} fillOpacity={hot ? 0.82 : 0.9} />
                            <text x={x + bw / 2} y={py(d.win) - 5} textAnchor="middle" fontSize="7" fontWeight="700" fill={hot ? '#dc2626' : '#2563eb'}>
                              {Math.round(d.win * 1000) / 10}%
                            </text>
                            <text x={x + bw / 2} y={Y0 + 13} textAnchor="middle" fontSize="6.4" fill="#64748b">
                              {d.add === 0 ? '原文' : `+${Math.round(d.add * 100)}%`}
                            </text>
                          </g>
                        );
                      })}
                      <text x={(X0 + X1) / 2} y={Y0 + 28} textAnchor="middle" fontSize="6.3" fill="#94a3b8">长度增幅</text>
                    </>
                  );
                })()}

                <rect x="582" y="70" width="266" height="118" rx="9" fill="#fef2f2" stroke="#fecaca" />
                <text x="596" y="89" fontSize="7.2" fontWeight="700" fill="#dc2626">加 40% 废话 = 多 13 个点</text>
                <text x="596" y="104" fontSize="6.4" fill="#475569">长度与胜率的 Spearman 约 0.58。</text>
                <text x="596" y="118" fontSize="6.4" fill="#475569">+150% 时胜率到 76.2% —— 内容完全没变。</text>
                <text x="596" y="138" fontSize="6.4" fill="#475569">后果一：模型学会「说长点」，Judge 分数就涨，</text>
                <text x="596" y="151" fontSize="6.4" fill="#475569">人工看的时候完全不存在这个提升。</text>
                <text x="596" y="170" fontSize="6.4" fill="#475569">后果二：用它做 DPO 奖励，会训出一个啰嗦模型。</text>

                <rect x="582" y="198" width="266" height="136" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
                <text x="596" y="217" fontSize="7" fontWeight="700" fill="#0f172a">四种治法</text>
                {[
                  ['按长度分层比', '只在长度差 10% 以内配对里比胜率'],
                  ['prompt 声明', '「长度不影响评分」——能压掉一半'],
                  ['协变量回归', '拟合「胜率 ~ 质量 + 长度」，减掉长度项'],
                  ['直接惩罚长度', 'RLHF 常规操作，但会砍掉必要信息'],
                ].map((r, i) => (
                  <g key={r[0]}>
                    <text x="596" y={236 + i * 25} fontSize="6.5" fontWeight="700" fill="#475569">{r[0]}</text>
                    <text x="596" y={247 + i * 25} fontSize="6.2" fill="#94a3b8">{r[1]}</text>
                  </g>
                ))}
              </>
            )}

            {tab === 'self' && (
              <>
                <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">自我偏好：判自家模型的输出，虚高 9 个点</text>
                <text x="40" y="46" fontSize="6.8" fill="#94a3b8">同一批样本，让 Judge 判「自家输出 vs 人类答案」，再让人工复判一遍</text>

                {(() => {
                  const rows = [
                    { k: 'Judge 判自家胜率', v: 0.61, c: '#dc2626' },
                    { k: '人工复判胜率', v: 0.52, c: '#2563eb' },
                  ];
                  return rows.map((r, i) => {
                    const y = 86 + i * 62;
                    const w = r.v * 520;
                    return (
                      <g key={r.k}>
                        <text x="56" y={y + 12} fontSize="6.8" fill="#475569">{r.k}</text>
                        <rect x="56" y={y + 20} width="520" height="22" rx="4" fill="#f1f5f9" />
                        <rect x="56" y={y + 20} width={w} height="22" rx="4" fill={r.c} fillOpacity="0.8" />
                        <text x={56 + w - 8} y={y + 35} textAnchor="end" fontSize="8" fontWeight="700" fill="#ffffff">{Math.round(r.v * 100)}%</text>
                      </g>
                    );
                  });
                })()}

                <line x1="573" y1="106" x2="573" y2="190" stroke="#dc2626" strokeDasharray="3 3" />
                <text x="582" y="150" fontSize="6.6" fontWeight="700" fill="#dc2626">差 9 个点</text>

                <rect x="40" y="216" width="816" height="60" rx="9" fill="#fef2f2" stroke="#fecaca" />
                <text x="56" y="235" fontSize="7.2" fontWeight="700" fill="#dc2626">危害不在「它不准」，而在「它让你在选型时得出错误结论」</text>
                <text x="56" y="250" fontSize="6.5" fill="#475569">
                  用 GPT 当裁判比 GPT 和 Claude，结论几乎必然是 GPT 更好；换成 Claude 当裁判，结论反过来。两边都「有数据支持」。
                </text>
                <text x="56" y="264" fontSize="6.5" fill="#475569">
                  机制大概是风格指纹：模型的输出有固定句式，Judge 给风格相似的答案更高分，而它自己的输出和自己最像。
                </text>

                <rect x="40" y="286" width="816" height="72" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
                <text x="56" y="306" fontSize="7" fontWeight="700" fill="#0f172a">三个治法，按成本排</text>
                <text x="56" y="321" fontSize="6.4" fill="#475569">① 交叉裁判：A 家族判 B 和 C，B 家族判 A 和 C，两边结论一致才可信。</text>
                <text x="56" y="334" fontSize="6.4" fill="#475569">② 掺人工基线：抽 20% 人工判，算出偏差系数再对全量校准 —— 最实用。</text>
                <text x="56" y="346" fontSize="6.4" fill="#475569">③ 人类参考答案做锚点：如果 Judge 系统性给人类答案低分，偏差方向就暴露了。</text>
              </>
            )}

            {tab === 'scale' && (
              <>
                <text x="40" y="30" fontSize="8.5" fontWeight="700" fill="#0f172a">评分刻度：1-10 分实际只用了 3 个格子</text>
                <text x="40" y="46" fontSize="6.8" fill="#94a3b8">让 Judge 打 1 到 10 分，真实分布是这样 —— 7、8、9 三档占 78%，8 分以上占 60%</text>

                {(() => {
                  const X0 = 84;
                  const X1 = 560;
                  const Y0 = 286;
                  const Y1 = 78;
                  const py = (v) => Y0 - (v / 0.4) * (Y0 - Y1);
                  const bw = (X1 - X0) / SCALE.length;
                  return (
                    <>
                      {[0, 0.1, 0.2, 0.3, 0.4].map((v) => (
                        <g key={v}>
                          <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke="#f1f5f9" />
                          <text x={X0 - 6} y={py(v) + 2.5} textAnchor="end" fontSize="6.3" fill="#94a3b8">{Math.round(v * 100)}%</text>
                        </g>
                      ))}
                      <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke="#cbd5e1" />
                      {SCALE.map((d, i) => {
                        const x = X0 + i * bw + bw * 0.2;
                        const w = bw * 0.6;
                        const hot = d.s === 7 || d.s === 8 || d.s === 9;
                        return (
                          <g key={d.s}>
                            <rect x={x} y={py(d.v)} width={w} height={Y0 - py(d.v)} rx="4" fill={hot ? '#b45309' : '#cbd5e1'} fillOpacity={hot ? 0.8 : 0.7} />
                            <text x={x + w / 2} y={py(d.v) - 5} textAnchor="middle" fontSize="6.8" fontWeight="700" fill={hot ? '#b45309' : '#64748b'}>
                              {Math.round(d.v * 100)}%
                            </text>
                            <text x={x + w / 2} y={Y0 + 13} textAnchor="middle" fontSize="6.5" fill="#64748b">{d.s} 分</text>
                          </g>
                        );
                      })}
                      <text x={(X0 + X1) / 2} y={Y0 + 28} textAnchor="middle" fontSize="6.3" fill="#94a3b8">Judge 打出的分数</text>
                    </>
                  );
                })()}

                <rect x="588" y="78" width="260" height="96" rx="9" fill="#fffbeb" stroke="#fde68a" />
                <text x="602" y="97" fontSize="7.2" fontWeight="700" fill="#b45309">后果：分辨力丧失</text>
                <text x="602" y="112" fontSize="6.4" fill="#475569">真实提升一点点，分数从 7.4 到 7.6，</text>
                <text x="602" y="125" fontSize="6.4" fill="#475569">这个差在 Judge 的采样噪声里完全分不开。</text>
                <text x="602" y="144" fontSize="6.4" fill="#475569">分母看着 10 档，有效档位只有 3 档，</text>
                <text x="602" y="157" fontSize="6.4" fill="#475569">等于把评测集的有效样本量砍掉一大半。</text>

                <rect x="588" y="190" width="260" height="150" rx="9" fill="#f0fdf4" stroke="#bbf7d0" />
                <text x="602" y="209" fontSize="7.2" fontWeight="700" fill="#15803d">治法：别让它打分，让它选</text>
                <text x="602" y="226" fontSize="6.4" fill="#475569">改成两两强制选择（A / B / 平局）：</text>
                <text x="602" y="242" fontSize="6.4" fill="#475569">与人工的一致率从 0.71 升到 0.83。</text>
                <text x="602" y="262" fontSize="6.4" fill="#475569">原因一：二选一没有刻度可以被挤压。</text>
                <text x="602" y="278" fontSize="6.4" fill="#475569">原因二：比较判断比绝对评分容易 ——</text>
                <text x="602" y="291" fontSize="6.4" fill="#475569">人也一样，「哪个好」比「打几分」稳。</text>
                <text x="602" y="311" fontSize="6.4" fill="#475569">一定要分数就做成对比较 + Bradley-Terry</text>
                <text x="602" y="324" fontSize="6.4" fill="#475569">把胜率转成能力分，Chatbot Arena 就这么做。</text>
              </>
            )}

            {/* 底部小结 */}
            <rect x="40" y="358" width="816" height="1" rx="0.5" fill="#e2e8f0" opacity="0" />
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>偏见类型</span>
        {TABS.map((t) => (
          <button key={t.id} type="button" className={'demo-btn' + (tab === t.id ? ' primary' : '')} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          位置 47.1% 翻转 · 长度 +13 点 · 自我 +9 点 · 刻度 78% 挤三档
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />无偏或正确做法</span>
        <span><i style={{ background: '#dc2626' }} />偏见造成的偏差</span>
        <span>偏差是系统性的，不会因样本多而消失</span>
      </div>
    </div>
  );
};

export default Judgebias;
