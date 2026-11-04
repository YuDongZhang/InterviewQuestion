import React, { useEffect, useRef, useState } from 'react';
import { useInView } from './svgkit';

// 同一句话，两种走法：RNN 必须逐格往前传，注意力一步看到全部
const TOK = ['小猫', '追', '老鼠', '因为', '它', '饿'];
const N = TOK.length;

const RnnBottleneck = ({ initialStep = 0 }) => {
  const [wrapRef, inView] = useInView();
  const [step, setStep] = useState(initialStep);
  const [running, setRunning] = useState(initialStep < N);
  const tRef = useRef(0);
  const sRef = useRef(initialStep);

  useEffect(() => {
    if (!inView || !running) return undefined;
    let raf = 0;
    let last = 0;
    const loop = (t) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      tRef.current += dt;
      if (tRef.current > 0.55) {
        tRef.current = 0;
        sRef.current += 1;
        if (sRef.current >= N) {
          setStep(N);
          setRunning(false);
          return;
        }
        setStep(sRef.current);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inView, running]);

  const play = () => {
    sRef.current = 0;
    tRef.current = 0;
    setStep(0);
    setRunning(true);
  };

  const LX = 40;
  const RX = 470;
  const BW = 56;
  const GAP = 6;
  const TY = 128;
  const HY = 240;
  const shown = Math.min(step + 1, N);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一句话，两种走法</div>
        <div className="demo-hint">
          「小猫 追 老鼠 因为 它 饿」六个词。左边 RNN 要算第 6 个词，必须先把前 5 步算完 ——
          第 6 步拿到的信息已经过了 5 次压缩，梯度也要连乘 5 次 0.9。右边注意力让每个词直接和每个词相连，
          路径长度永远是 1。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="RNN 串行传递与注意力全连接对比">
          <defs>
            <clipPath id="rnn-clip"><rect x="10" y="10" width="860" height="380" rx="12" /></clipPath>
          </defs>

          <g clipPath="url(#rnn-clip)">
            {/* 左：RNN */}
            <text x={LX} y="46" fontSize="11.5" fontWeight="700" fill="#334155">
              RNN：一个一个传
            </text>
            <text x={LX} y="64" fontSize="9" fill="#94a3b8">
              每一步只能看见「上一个隐状态 + 当前词」
            </text>

            {TOK.map((t, i) => {
              const x = LX + i * (BW + GAP);
              const on = i < shown;
              return (
                <g key={`l${i}`}>
                  <rect
                    x={x}
                    y={TY}
                    width={BW}
                    height="30"
                    rx="6"
                    fill={on ? '#eff6ff' : '#f8fafc'}
                    stroke={on ? '#93b4f5' : '#e2e8f0'}
                  />
                  <text x={x + BW / 2} y={TY + 20} textAnchor="middle" fontSize="11" fill={on ? '#1e40af' : '#94a3b8'}>
                    {t}
                  </text>
                  {/* 隐状态 */}
                  <rect
                    x={x}
                    y={HY}
                    width={BW}
                    height="28"
                    rx="6"
                    fill={on ? '#1d4ed8' : '#f1f5f9'}
                    stroke={on ? '#1d4ed8' : '#e2e8f0'}
                  />
                  <text
                    x={x + BW / 2}
                    y={HY + 19}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={on ? '#fff' : '#cbd5e1'}
                  >
                    h{i + 1}
                  </text>
                  <line x1={x + BW / 2} y1={TY + 30} x2={x + BW / 2} y2={HY} stroke={on ? '#93b4f5' : '#e2e8f0'} strokeWidth="1.2" />
                  {i > 0 ? (
                    <line
                      x1={x - GAP}
                      y1={HY + 14}
                      x2={x}
                      y2={HY + 14}
                      stroke={i < shown ? '#1d4ed8' : '#e2e8f0'}
                      strokeWidth={i < shown ? 2 : 1.2}
                      markerEnd={i < shown ? 'url(#rnn-arrow)' : undefined}
                    />
                  ) : null}
                </g>
              );
            })}

            <text x={LX} y={HY + 54} fontSize="9" fill="#64748b">
              第 6 个词要等前面 5 步：路径长度 <tspan fontWeight="700" fill="#b45309">6</tspan>
              {'　'}梯度连乘 0.9⁵ = <tspan fontWeight="700" fill="#b45309">0.59</tspan>
            </text>

            {/* 右：Attention */}
            <text x={RX} y="46" fontSize="11.5" fontWeight="700" fill="#0f766e">
              Attention：一步全看到
            </text>
            <text x={RX} y="64" fontSize="9" fill="#94a3b8">
              每个词和每个词直接连一条线，谁重要由权重说了算
            </text>

            {TOK.map((t, i) => {
              const x = RX + i * (BW + GAP) - 6;
              return (
                <g key={`r${i}`}>
                  <line
                    x1={x + BW / 2}
                    y1={TY + 30}
                    x2={RX + 175}
                    y2={HY}
                    stroke="#5eead4"
                    strokeWidth="1"
                    strokeOpacity="0.75"
                  />
                  <rect x={x} y={TY} width={BW} height="30" rx="6" fill="#f0fdfa" stroke="#99f6e4" />
                  <text x={x + BW / 2} y={TY + 20} textAnchor="middle" fontSize="11" fill="#0f766e">
                    {t}
                  </text>
                </g>
              );
            })}
            <rect x={RX + 105} y={HY} width="140" height="30" rx="8" fill="#0f766e" />
            <text x={RX + 175} y={HY + 20} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
              第 6 个词的输出
            </text>
            <text x={RX} y={HY + 54} fontSize="9" fill="#64748b">
              任意两词之间 <tspan fontWeight="700" fill="#0f766e">1</tspan> 跳可达
              {'　'}梯度连乘 0.9⁰ = <tspan fontWeight="700" fill="#0f766e">1.00</tspan>
              {'　'}而且六步可以并行算
            </text>

            {/* 底部结论 */}
            <line x1="40" y1="330" x2="840" y2="330" stroke="#e2e8f0" />
            <rect x="40" y="342" width="800" height="34" rx="7" fill="#fffbeb" stroke="#fde68a" />
            <text x="54" y="363" fontSize="10" fill="#92400e">
              瓶颈不在「记不住」，在「必须等」：训练时 GPU 只能沿着时间步排队，长句子的长依赖还会被压成定长向量。注意力的代价是 O(n²)，换来的是可并行。
            </text>
          </g>

          <defs>
            <marker id="rnn-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#1d4ed8" />
            </marker>
          </defs>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={play}>
          {running ? `正在算第 ${step + 1} 步…` : '从头再走一遍'}
        </button>
        <span className="demo-readout">
          已走 <b>{shown}/{N}</b> 步 · 左边第 6 步还需等 <b>{Math.max(0, N - shown)}</b> 步 · 右边 <b>0</b> 步
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />已经算过的隐状态</span>
        <span><i style={{ background: '#e2e8f0' }} />还没轮到</span>
        <span><i style={{ background: '#5eead4' }} />词与词的直接连边</span>
        <span>左边是链，右边是完全图</span>
      </div>
    </div>
  );
};

export default RnnBottleneck;
