import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

// 四篇小文档。D4 里的「写 / 很 / 快」在预处理阶段就被当停用词剔掉了，
// 所以词表里没有它们 —— 这正是「分词 → 归一化 → 去停用词 → 建词表」的实际效果。
const DOCS = [
  { name: 'D1', text: '猫 猫 喜欢 吃 鱼' },
  { name: 'D2', text: '猫 喜欢 睡觉' },
  { name: 'D3', text: '狗 喜欢 吃 骨头' },
  { name: 'D4', text: 'python 写 代码 很 快' },
];
const VOCAB = ['猫', '喜欢', '吃', '鱼', '睡觉', '狗', '骨头', 'python', '代码'];

const TF_MODES = [
  { key: 'raw', label: '原始次数', note: 'tf = 出现几次' },
  { key: 'log', label: 'log 压缩', note: 'tf = 1 + ln(次数)' },
  { key: 'bin', label: '只看有没有', note: 'tf = 0 或 1' },
];

const rawTf = (doc, word) => DOCS[doc].text.split(/\s+/).filter((t) => t === word).length;

const tfOf = (doc, word, mode) => {
  const n = rawTf(doc, word);
  if (n === 0) return 0;
  if (mode === 'bin') return 1;
  if (mode === 'log') return 1 + Math.log(n);
  return n;
};

const dfOf = (word) => DOCS.reduce((n, _, i) => n + (rawTf(i, word) > 0 ? 1 : 0), 0);
const idfOf = (word) => Math.log(DOCS.length / dfOf(word)) + 1;

const COL_X = 128;
const COL_W = 44;
const ROW_Y = 132;
const ROW_H = 54;

const TfIdfBoard = ({ initialWord = '猫' }) => {
  const [word, setWord] = useState(initialWord);
  const [mode, setMode] = useState('raw');
  const [wrapRef] = useInView();

  const col = Math.max(0, VOCAB.indexOf(word));
  const df = dfOf(word);
  const idf = idfOf(word);

  const matrix = useMemo(() => {
    const rows = DOCS.map((_, i) => VOCAB.map((v) => tfOf(i, v, mode) * idfOf(v)));
    const max = Math.max(...rows.flat(), 1e-9);
    return { rows, max };
  }, [mode]);

  const weights = DOCS.map((_, i) => tfOf(i, word, mode) * idf);
  const wMax = Math.max(...weights, 1e-9);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">TF-IDF：一个词在这篇里多重要</div>
        <div className="demo-hint">
          点列头选一个词。它在这篇文档里出现得越多（TF 高）、在整个语料里出现得越少（IDF 高），
          权重就越大。「喜欢」四篇里有三篇都有，所以压得很低；「鱼」只在一篇里出现，反而被抬高。
          切换 TF 的三种写法，看长文档的优势怎么被压下去。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 560" className="demo-svg" role="img" aria-label="TF-IDF 权重矩阵">
          <defs>
            <clipPath id="tfidf-board">
              <rect x="24" y="30" width="536" height="500" rx="12" />
            </clipPath>
          </defs>

          <g clipPath="url(#tfidf-board)">
            <text x="40" y="46" fontSize="12" fontWeight="700" fill="#0f172a">
              词 × 文档 权重矩阵
            </text>
            <text x="40" y="64" fontSize="10" fill="#94a3b8">
              行是文档，列是词表；格子越蓝，说明这个词越能代表这篇文档
            </text>

            {/* 列头：词，点选 */}
            {VOCAB.map((v, j) => {
              const on = v === word;
              return (
                <g key={v} style={{ cursor: 'pointer' }} onClick={() => setWord(v)}>
                  <rect
                    x={COL_X + j * COL_W}
                    y="84"
                    width={COL_W - 2}
                    height="26"
                    rx="6"
                    fill={on ? '#1d4ed8' : '#f1f5f9'}
                  />
                  <text
                    x={COL_X + j * COL_W + (COL_W - 2) / 2}
                    y="101"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={on ? 700 : 500}
                    fill={on ? '#fff' : '#475569'}
                  >
                    {v}
                  </text>
                </g>
              );
            })}

            {/* 行头 + 格子 */}
            {DOCS.map((d, i) => (
              <g key={d.name}>
                <text x="40" y={ROW_Y + i * ROW_H + 20} fontSize="11" fontWeight="700" fill="#334155">
                  {d.name}
                </text>
                <text x="40" y={ROW_Y + i * ROW_H + 34} fontSize="8.5" fill="#94a3b8">
                  {d.text.length > 9 ? `${d.text.slice(0, 9)}…` : d.text}
                </text>
                {VOCAB.map((v, j) => {
                  const val = matrix.rows[i][j];
                  const k = val / matrix.max;
                  const sel = j === col;
                  return (
                    <g key={v}>
                      <rect
                        x={COL_X + j * COL_W}
                        y={ROW_Y + i * ROW_H}
                        width={COL_W - 2}
                        height={ROW_H - 6}
                        rx="5"
                        fill={val === 0 ? '#f8fafc' : `rgba(29,78,216,${(0.1 + k * 0.82).toFixed(3)})`}
                        stroke={sel ? '#f59e0b' : 'transparent'}
                        strokeWidth={sel ? 1.8 : 0}
                      />
                      <text
                        x={COL_X + j * COL_W + (COL_W - 2) / 2}
                        y={ROW_Y + i * ROW_H + ROW_H / 2 - 1}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={k > 0.55 ? 700 : 500}
                        fill={val === 0 ? '#cbd5e1' : k > 0.55 ? '#fff' : '#1e3a8a'}
                      >
                        {val === 0 ? '·' : val.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
              </g>
            ))}

            {/* TF 三种写法 */}
            <text x="40" y="392" fontSize="10.5" fontWeight="600" fill="#334155">
              TF 怎么写
            </text>
            {TF_MODES.map((m, k) => {
              const on = m.key === mode;
              return (
                <g key={m.key} style={{ cursor: 'pointer' }} onClick={() => setMode(m.key)}>
                  <rect
                    x={40 + k * 116}
                    y="402"
                    width="108"
                    height="26"
                    rx="13"
                    fill={on ? '#0f766e' : '#fff'}
                    stroke={on ? '#0f766e' : '#cbd5e1'}
                  />
                  <text
                    x={40 + k * 116 + 54}
                    y="419"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={600}
                    fill={on ? '#fff' : '#475569'}
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}
            <text x="40" y="448" fontSize="9.5" fill="#94a3b8">
              {TF_MODES.find((m) => m.key === mode).note}
              {mode === 'raw' ? '　长文档天然占便宜' : mode === 'log' ? '　压住长文档的霸主地位' : '　只剩「有没有」这一条信息'}
            </text>

            {/* 一句话结论 */}
            <rect x="40" y="462" width="500" height="52" rx="8" fill="#fffbeb" stroke="#fde68a" />
            <text x="54" y="481" fontSize="10.5" fill="#92400e" fontWeight="600">
              这就是为什么它至今还有用
            </text>
            <text x="54" y="499" fontSize="10" fill="#a16207">
              IDF 是全局统计的，不需要训练、不需要 GPU，几十万篇文档也能几分钟建好索引。
            </text>
          </g>

          {/* 右侧：选中词的三步 */}
          <g>
            <rect x="576" y="30" width="280" height="500" rx="12" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="596" y="58" fontSize="12" fontWeight="700" fill="#0f172a">
              拆开看
            </text>
            <text x="596" y="78" fontSize="15" fontWeight="700" fill="#1d4ed8">
              {word}
            </text>

            <text x="596" y="106" fontSize="10" fill="#475569">
              DF（几篇文档里有它）
            </text>
            <text x="596" y="126" fontSize="13" fontWeight="700" fill="#0f172a">
              {df} / {DOCS.length} 篇
            </text>

            <text x="596" y="152" fontSize="10" fill="#475569">
              IDF = ln(N/DF) + 1
            </text>
            <text x="596" y="172" fontSize="13" fontWeight="700" fill="#0f766e">
              ln({DOCS.length}/{df}) + 1 = {idf.toFixed(3)}
            </text>

            <line x1="596" y1="186" x2="836" y2="186" stroke="#e2e8f0" />
            <text x="596" y="204" fontSize="10" fill="#475569">
              四篇文档各自的权重
            </text>

            {DOCS.map((d, i) => {
              const w = weights[i];
              const wRatio = w / wMax;
              return (
                <g key={d.name}>
                  <text x="596" y={228 + i * 40} fontSize="10.5" fill="#64748b">
                    {d.name}
                  </text>
                  <rect x="624" y={218 + i * 40} width="170" height="12" rx="6" fill="#eef2f7" />
                  <rect
                    x="624"
                    y={218 + i * 40}
                    width={Math.max(w === 0 ? 0 : 3, 170 * wRatio)}
                    height="12"
                    rx="6"
                    fill={w === 0 ? '#e2e8f0' : '#1d4ed8'}
                  />
                  <text x="836" y={228 + i * 40} textAnchor="end" fontSize="10.5" fontWeight="600" fill={w === 0 ? '#cbd5e1' : '#1e3a8a'}>
                    {w.toFixed(2)}
                  </text>
                </g>
              );
            })}

            <line x1="596" y1="392" x2="836" y2="392" stroke="#e2e8f0" />
            <text x="596" y="412" fontSize="10" fill="#475569" fontWeight="600">
              它抓不住的
            </text>
            <text x="596" y="430" fontSize="9.5" fill="#94a3b8">
              「猫 喜欢 鱼」和「鱼 喜欢 猫」权重一模一样，
            </text>
            <text x="596" y="446" fontSize="9.5" fill="#94a3b8">
              词序完全丢了。「苹果手机」和「吃苹果」
            </text>
            <text x="596" y="462" fontSize="9.5" fill="#94a3b8">
              也共用同一个「苹果」。这就是词向量的动机：
            </text>
            <text x="596" y="478" fontSize="9.5" fill="#94a3b8">
              让「苹果」在不同上下文里落到不同的点。
            </text>
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        {TF_MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            className={'demo-btn' + (m.key === mode ? ' primary' : '')}
            onClick={() => setMode(m.key)}
          >
            {m.label}
          </button>
        ))}
        <span className="demo-readout">
          <b>{word}</b> · DF <b>{df}/{DOCS.length}</b> · IDF <b>{idf.toFixed(3)}</b> · 最高权重 <b>{Math.max(...weights).toFixed(2)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#eff6ff' }} />权重接近 0</span>
        <span><i style={{ background: '#93b4f5' }} />中等</span>
        <span><i style={{ background: '#1e3a8a' }} />最高</span>
        <span>黄框是当前选中词所在列</span>
      </div>
    </div>
  );
};

export default TfIdfBoard;
