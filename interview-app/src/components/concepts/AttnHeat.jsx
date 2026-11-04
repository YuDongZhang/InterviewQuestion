import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

const TOK = ['小猫', '追', '老鼠', '因为', '它', '饿'];
const SHORT = ['猫', '追', '鼠', '因', '它', '饿'];
const N = TOK.length;

const softmax = (arr) => {
  const m = Math.max(...arr);
  const e = arr.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};

// 四个头，四种「看谁」的偏好。真实模型里的头是训练出来的，这里把典型行为摆出来
const HEADS = [
  {
    key: 'prev',
    name: '头 1 · 看前一个词',
    note: '最常见的一类头：把注意力放在上一个位置，负责把相邻词粘起来。',
    color: '#1d4ed8',
    score: (i, j) => (j === i - 1 ? 3.0 : j === i ? 0.3 : 0),
  },
  {
    key: 'coref',
    name: '头 2 · 代词找先行词',
    note: '「它」这一行几乎全压在「小猫」上 —— 这就是模型内部完成指代消解的地方。',
    color: '#0f766e',
    score: (i, j) => {
      if (i === 4) return j === 0 ? 4.2 : j === 2 ? 1.2 : j === 1 ? 0.5 : 0.2;
      return j === i ? 1.2 : j === i - 1 ? 1.0 : 0.1;
    },
  },
  {
    key: 'verb',
    name: '头 3 · 都去看动词',
    note: '这一列被抬高：不管当前是哪个词，都会去取一点谓语的信息，相当于共享一个句法骨架。',
    color: '#b45309',
    score: (i, j) => (j === 1 ? 1.8 : j === i ? 0.8 : 0),
  },
  {
    key: 'flat',
    name: '头 4 · 几乎平摊',
    note: '看不出明显结构。多头里总有几个这样的头，贡献很小，剪掉它模型往往几乎不变。',
    color: '#7c3aed',
    score: (i, j) => (j === i ? 1.0 : 0.6),
  },
];

const AttnHeat = ({ initialHead = 0, initialCausal = true }) => {
  const [wrapRef] = useInView();
  const [h, setH] = useState(initialHead);
  const [causal, setCausal] = useState(initialCausal);
  const [row, setRow] = useState(4);

  const head = HEADS[h];
  const W = useMemo(() => {
    const out = [];
    for (let i = 0; i < N; i += 1) {
      const s = [];
      for (let j = 0; j < N; j += 1) s.push(causal && j > i ? -Infinity : head.score(i, j));
      out.push(softmax(s));
    }
    return out;
  }, [head, causal]);

  const X0 = 176;
  const Y0 = 128;
  const C = 38;
  const shade = (v) => {
    if (!(v > 0.002)) return '#f8fafc';
    const a = 0.06 + Math.min(1, v) * 0.9;
    return `rgba(29,78,216,${a.toFixed(3)})`;
  };
  const rowSum = W[row].reduce((a, b) => a + b, 0);
  const topOfRow = W[row].indexOf(Math.max(...W[row]));

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">一个头，一张 6×6 的关系表</div>
        <div className="demo-hint">
          句子「小猫 追 老鼠 因为 它 饿」。每一行是一个词发出的查询，每一列是被看的词，格子深浅就是权重，
          每行加起来正好是 1。切换四个头：同一个句子，不同的头看到完全不同的关系。打开因果遮罩，右上角就被挖空了。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 500" className="demo-svg" role="img" aria-label="自注意力权重矩阵热力图">
          <defs>
            <clipPath id="attn-clip"><rect x="8" y="6" width="864" height="488" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#attn-clip)">
            <text x={X0} y="74" fontSize="10" fill="#94a3b8">
              列 = 被看的词（key）　行 = 发出查询的词（query）
            </text>

            {/* 列标签：单字横排，格宽刚好放得下 */}
            {SHORT.map((s, j) => (
              <text key={`c${j}`} x={X0 + j * C + C / 2 - 1} y={Y0 - 12} textAnchor="middle" fontSize="11" fill="#475569">
                {s}
              </text>
            ))}

            {/* 行标签 + 格子 */}
            {TOK.map((t, i) => (
              <g key={`r${i}`}>
                <text
                  x={X0 - 12}
                  y={Y0 + i * C + C / 2 + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fill={i === row ? '#0f172a' : '#64748b'}
                  fontWeight={i === row ? 700 : 400}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setRow(i)}
                >
                  {t}
                </text>
                {W[i].map((v, j) => {
                  const x = X0 + j * C;
                  const y = Y0 + i * C;
                  const masked = !(head.score(i, j) !== -Infinity) || (causal && j > i);
                  return (
                    <g key={j}>
                      <rect
                        x={x}
                        y={y}
                        width={C - 2}
                        height={C - 2}
                        rx="4"
                        fill={masked ? '#f1f5f9' : shade(v)}
                        stroke={i === row ? '#cbd5e1' : '#fff'}
                        strokeWidth="1"
                      />
                      {masked ? (
                        <text x={x + C / 2 - 1} y={y + C / 2 + 3} textAnchor="middle" fontSize="10" fill="#cbd5e1">
                          ×
                        </text>
                      ) : (
                        <text
                          x={x + C / 2 - 1}
                          y={y + C / 2 + 3.5}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="600"
                          fill={v > 0.45 ? '#fff' : '#475569'}
                        >
                          {v >= 0.995 ? '1.00' : v.toFixed(2)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            ))}

            <text x={X0} y={Y0 + N * C + 20} fontSize="9" fill="#94a3b8">
              每行加起来都是 1.00
            </text>

            {/* 右侧解读 */}
            <rect x="430" y="86" width="410" height="290" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="450" y="112" fontSize="11.5" fontWeight="700" fill={head.color}>
              {head.name}
            </text>
            <foreignObject x="450" y="122" width="372" height="60">
              <div style={{ fontSize: '10px', lineHeight: 1.65, color: '#475569' }}>{head.note}</div>
            </foreignObject>

            <text x="450" y="196" fontSize="10" fontWeight="700" fill="#0f172a">
              第 {row + 1} 行「{TOK[row]}」在看谁
            </text>
            {W[row].map((v, j) => (
              <g key={`b${j}`}>
                <text x="450" y={216 + j * 22} fontSize="9.5" fill="#64748b">{TOK[j]}</text>
                <rect x="492" y={207 + j * 22} width="240" height="11" rx="3" fill="#eef2f7" />
                <rect x="492" y={207 + j * 22} width={Math.max(1, v * 240)} height="11" rx="3" fill={j === topOfRow ? head.color : '#c7d2e0'} />
                <text x="742" y={216 + j * 22} fontSize="9" fill={j === topOfRow ? head.color : '#94a3b8'} fontWeight={j === topOfRow ? 700 : 400}>
                  {(v * 100).toFixed(0)}%
                </text>
              </g>
            ))}

            <text x="450" y="356" fontSize="9" fill="#94a3b8">
              这一行加起来 = {rowSum.toFixed(2)}，最大的给了「{TOK[topOfRow]}」
            </text>

            {/* 底部 */}
            <line x1="40" y1="404" x2="840" y2="404" stroke="#e2e8f0" />
            <text x="40" y="424" fontSize="10" fill="#475569">
              三件事值得记住：
            </text>
            <text x="40" y="444" fontSize="9.5" fill="#64748b">
              ① 矩阵是 n×n，不是 d×d —— 它描述的是「词与词」的关系，和向量维度无关，所以序列翻倍成本翻四倍。
            </text>
            <text x="40" y="462" fontSize="9.5" fill="#64748b">
              ② 每一行独立做 softmax，所以第 i 行的输出只取决于第 i 个词和全部 key，这就是可以并行训练的原因。
            </text>
            <text x="40" y="480" fontSize="9.5" fill="#64748b">
              ③ 因果遮罩把 j &gt; i 全部置成 −∞，模型才学不会偷看后面的词 —— 这也是「预训练目标」和「生成方式」必须一致的原因。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {HEADS.map((it, i) => (
          <button
            key={it.key}
            type="button"
            className={'demo-btn' + (i === h ? ' primary' : '')}
            onClick={() => setH(i)}
          >
            {it.name.split(' · ')[0]}
          </button>
        ))}
        <button type="button" className="demo-btn" onClick={() => setCausal((v) => !v)}>
          {causal ? '关掉因果遮罩' : '打开因果遮罩'}
        </button>
        <span className="demo-readout">
          行 <b>{TOK[row]}</b> 的最大权重 <b>{(Math.max(...W[row]) * 100).toFixed(0)}%</b> → {TOK[topOfRow]}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />权重高</span>
        <span><i style={{ background: '#dbeafe' }} />权重低</span>
        <span><i style={{ background: '#f1f5f9' }} />被遮罩</span>
        <span>点左侧行名可换一行查看</span>
      </div>
    </div>
  );
};

export default AttnHeat;
