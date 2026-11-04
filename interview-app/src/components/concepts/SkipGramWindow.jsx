import React, { useMemo, useReducer, useRef, useState } from 'react';
import { useInView, useTicker, makeRandom } from './svgkit';

// 一句已经被分好词的话。窗口 2 就是左右各看两个词。
const SEQ = ['猫', '今天', '很', '喜欢', '吃', '刚买的', '小鱼'];
const WIN = 2;
const CENTERS = SEQ.length - 2 * WIN; // 能当中心词的位置个数

// 负采样候选池：真实词表是三万到一百万，这里取 10 个做样子
const POOL = ['的', '天气', '跑', '苹果', '桌子', '数学', '红色', '唱歌', '蓝色', '石头'];

const CX0 = 76;
const CW = 96;
const CGAP = 8;
const boxX = (i) => CX0 + i * (CW + CGAP);
const boxY = 150;

const SkipGramWindow = ({ initialPos = 0 }) => {
  const [cbow, setCbow] = useState(false);
  const [running, setRunning] = useState(false);
  const posRef = useRef(initialPos);
  const tRef = useRef(0);
  const [, force] = useReducer((x) => x + 1, 0);
  const [wrapRef, inView] = useInView();

  const pos = Math.min(Math.max(0, posRef.current), CENTERS - 1);
  const center = pos + WIN;

  // 走到最后一个中心词就停，不循环：否则 jsdom 里的 act() 永远等不到队列排空
  useTicker(inView && running, (dt) => {
    tRef.current += dt;
    if (tRef.current < 0.7) return;
    tRef.current = 0;
    if (posRef.current >= CENTERS - 1) {
      setRunning(false);
      return;
    }
    posRef.current += 1;
    force();
  });

  // 负样本固定抽取，每次看到的都一样
  const negs = useMemo(() => {
    const rnd = makeRandom(pos * 977 + 31);
    const pool = [...POOL];
    const out = [];
    while (out.length < 5 && pool.length) {
      const k = Math.floor(rnd() * pool.length);
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }, [pos]);

  const ctx = [];
  for (let d = -WIN; d <= WIN; d += 1) if (d !== 0) ctx.push(center + d);

  const start = () => {
    if (posRef.current >= CENTERS - 1) {
      posRef.current = 0;
      force();
    }
    setRunning(true);
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">Skip-gram：拿一个词，去猜它周围</div>
        <div className="demo-hint">
          点「播放」，蓝色中心词一格一格往右挪。每挪一格就产生 4 个训练样本（中间那个词 → 左右各两个）。
          下面那排是负采样：只抽 5 个「假上下文」当反例，输出层三万列里只有 6 列被更新。
          切到 CBOW，箭头整个反过来 —— 用周围猜中间。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 600" className="demo-svg" role="img" aria-label="Skip-gram 滑窗与负采样">
          <defs>
            <marker id="w2v-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#f59e0b" />
            </marker>
            <marker id="w2v-arrow-rev" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#0f766e" />
            </marker>
            <clipPath id="w2v-clip"><rect x="20" y="20" width="840" height="560" /></clipPath>
          </defs>

          <g clipPath="url(#w2v-clip)">
            {/* 窗口底色 */}
            <rect
              x={boxX(center - WIN) - 6}
              y={boxY - 8}
              width={(2 * WIN + 1) * (CW + CGAP) + 4}
              height="72"
              rx="12"
              fill="#fffbeb"
              stroke="#fde68a"
            />
            <text x={boxX(center + WIN) + CW - 4} y={boxY - 16} textAnchor="end" fontSize="9.5" fill="#b45309">
              窗口 5 个词
            </text>

            {/* 词块 */}
            {SEQ.map((w, i) => {
              const isCenter = i === center;
              const inWin = i >= center - WIN && i <= center + WIN;
              return (
                <g key={`${w}-${i}`}>
                  <rect
                    x={boxX(i)}
                    y={boxY}
                    width={CW}
                    height="56"
                    rx="9"
                    fill={isCenter ? '#1d4ed8' : inWin ? '#fff' : '#f8fafc'}
                    stroke={isCenter ? '#1d4ed8' : inWin ? '#fcd34d' : '#e2e8f0'}
                    strokeWidth={isCenter ? 2 : 1.4}
                  />
                  <text
                    x={boxX(i) + CW / 2}
                    y={boxY + 34}
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight={isCenter ? 700 : 500}
                    fill={isCenter ? '#fff' : inWin ? '#334155' : '#94a3b8'}
                  >
                    {w}
                  </text>
                  <text x={boxX(i) + CW / 2} y={boxY + 74} textAnchor="middle" fontSize="8.5" fill="#cbd5e1">
                    {i}
                  </text>
                </g>
              );
            })}

            {/* 中心词 → 上下文：Skip-gram；反向：CBOW */}
            {ctx.map((j) => {
              const x1 = boxX(center) + CW / 2;
              const x2 = boxX(j) + CW / 2;
              const up = 40 + Math.abs(j - center) * 13;
              return (
                <path
                  key={j}
                  d={`M${x1},${boxY - 2} C${x1},${boxY - up} ${x2},${boxY - up} ${x2},${boxY - 6}`}
                  fill="none"
                  stroke={cbow ? '#0f766e' : '#f59e0b'}
                  strokeWidth="1.6"
                  markerEnd={cbow ? 'url(#w2v-arrow-rev)' : 'url(#w2v-arrow)'}
                  markerStart={cbow ? 'url(#w2v-arrow-rev)' : 'none'}
                  opacity="0.85"
                />
              );
            })}

            {/* 目标词标签 */}
            <text x={boxX(center) + CW / 2} y={boxY - 80} textAnchor="middle" fontSize="9.5" fill="#1d4ed8" fontWeight="700">
              {cbow ? '输出：中心词' : '输入：中心词'}
            </text>

            {/* 时间轴 */}
            <line x1={CX0} y1={boxY + 92} x2={boxX(SEQ.length - 1) + CW} y2={boxY + 92} stroke="#e2e8f0" />
            {Array.from({ length: CENTERS }).map((_, k) => (
              <g key={k} style={{ cursor: 'pointer' }} onClick={() => { posRef.current = k; force(); }}>
                <circle
                  cx={boxX(k + WIN) + CW / 2}
                  cy={boxY + 92}
                  r={k === pos ? 5 : 3.5}
                  fill={k === pos ? '#1d4ed8' : '#fff'}
                  stroke={k === pos ? '#1d4ed8' : '#cbd5e1'}
                  strokeWidth="1.4"
                />
              </g>
            ))}
            <text x={CX0} y={boxY + 112} fontSize="9.5" fill="#94a3b8">
              第 {pos + 1} / {CENTERS} 步　这一步的正样本对：{ctx.length} 对
            </text>

            <text x={boxX(SEQ.length - 1) + CW} y={boxY + 116} textAnchor="end" fontSize="9.5" fill="#cbd5e1">
              点下方按钮播放
            </text>

            {/* 负采样区 */}
            <line x1="40" y1={boxY + 150} x2="848" y2={boxY + 150} stroke="#e2e8f0" />
            <text x="40" y={boxY + 176} fontSize="12" fontWeight="700" fill="#0f172a">
              负采样：1 个真上下文 + 5 个假上下文
            </text>
            <text x="40" y={boxY + 194} fontSize="10" fill="#94a3b8">
              假上下文按词频的 0.75 次方抽（高频词更容易被抽到，但不至于垄断）
            </text>

            {/* 正样本 */}
            <rect x="40" y={boxY + 208} width="238" height="52" rx="9" fill="#ecfdf5" stroke="#6ee7b7" />
            <text x="58" y={boxY + 230} fontSize="10" fill="#047857">
              正样本 · 标签 1
            </text>
            <text x="58" y={boxY + 248} fontSize="12.5" fontWeight="700" fill="#065f46">
              {SEQ[center]} → {SEQ[ctx[1]]}
            </text>

            {/* 五个负样本 */}
            {negs.map((w, i) => (
              <g key={w}>
                <rect x={296 + i * 110} y={boxY + 208} width="100" height="52" rx="9" fill="#fef2f2" stroke="#fecaca" />
                <text x={346 + i * 110} y={boxY + 230} textAnchor="middle" fontSize="9" fill="#b91c1c">
                  负样本 · 0
                </text>
                <text x={346 + i * 110} y={boxY + 248} textAnchor="middle" fontSize="12" fontWeight="600" fill="#7f1d1d">
                  {w}
                </text>
              </g>
            ))}

            {/* 输出层 30000 列的示意 */}
            <text x="40" y={boxY + 292} fontSize="10" fill="#475569" fontWeight="600">
              输出层（真实词表 30000 列）
            </text>
            {Array.from({ length: 78 }).map((_, i) => {
              const hot = i < 6;
              return (
                <rect
                  key={i}
                  x={40 + i * 10.3}
                  y={boxY + 302}
                  width="8"
                  height="24"
                  rx="2"
                  fill={hot ? '#1d4ed8' : '#eef2f7'}
                />
              );
            })}
            <text x="40" y={boxY + 344} fontSize="9.5" fill="#94a3b8">
              每步只更新点亮的 6 列 —— 否则光是一个 batch 就要对三万列做 softmax
            </text>

            {/* 公式与模式切换 */}
            <rect x="40" y={boxY + 362} width="500" height="74" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="58" y={boxY + 384} fontSize="10" fill="#334155" fontWeight="600">
              {cbow
                ? 'CBOW：把 4 个上下文向量取平均，去预测中间那个词'
                : 'Skip-gram：用中间那个词，分别去预测 4 个上下文'}
            </text>
            <text x="58" y={boxY + 404} fontSize="10" fill="#64748b">
              loss = −log σ(v·u_pos) − Σ log σ(−v·u_neg)
            </text>
            <text x="58" y={boxY + 422} fontSize="9.5" fill="#94a3b8">
              正样本越像越好，负样本越不像越好 —— 一个 sigmoid 二分类，猜 K+1 次
            </text>

            <g style={{ cursor: 'pointer' }} onClick={() => setCbow((v) => !v)}>
              <rect x="576" y={boxY + 362} width="130" height="30" rx="15" fill={cbow ? '#0f766e' : '#fff'} stroke={cbow ? '#0f766e' : '#cbd5e1'} />
              <text x="641" y={boxY + 382} textAnchor="middle" fontSize="11" fontWeight="600" fill={cbow ? '#fff' : '#475569'}>
                {cbow ? 'CBOW 模式' : '换成 CBOW'}
              </text>
            </g>
            <text x="716" y={boxY + 374} fontSize="9.5" fill="#94a3b8">
              CBOW 训练快，
            </text>
            <text x="716" y={boxY + 390} fontSize="9.5" fill="#94a3b8">
              Skip-gram 小语料更好，
            </text>
            <text x="716" y={boxY + 406} fontSize="9.5" fill="#94a3b8">
              罕见词也更准。
            </text>
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (running ? setRunning(false) : start())}>
          {running ? '暂停' : '播放滑窗'}
        </button>
        <button type="button" className="demo-btn" onClick={() => setCbow((v) => !v)}>
          {cbow ? '当前 CBOW' : '当前 Skip-gram'}
        </button>
        <span className="demo-readout">
          第 <b>{pos + 1}/{CENTERS}</b> 步 · 中心词 <b>{SEQ[center]}</b> · 正样本 <b>{ctx.length}</b> 对 · 负样本 <b>5</b> 个
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />中心词（输入）</span>
        <span><i style={{ background: '#fde68a' }} />窗口内的上下文</span>
        <span><i style={{ background: '#fecaca' }} />负采样抽到的假上下文</span>
      </div>
    </div>
  );
};

export default SkipGramWindow;
