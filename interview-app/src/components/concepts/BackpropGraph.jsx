import React, { useMemo, useState } from 'react';
import { useInView, useTicker } from './svgkit';

// 一个两层网络，数全部手算好，页面上显示的就是这些数
const X = 0.5;
const W1 = 1.5;
const B1 = -0.2;
const W2 = 2.0;
const B2 = 0.1;
const Y = 1;

const Z1 = W1 * X + B1;
const A1 = Math.max(0, Z1);
const Z2 = W2 * A1 + B2;
const YH = 1 / (1 + Math.exp(-Z2));
const LOSS = -Math.log(YH);

const DZ2 = YH - Y;
const DW2 = DZ2 * A1;
const DA1 = DZ2 * W2;
const DZ1 = Z1 > 0 ? DA1 : 0;
const DW1 = DZ1 * X;

const f2 = (v) => v.toFixed(2);
const f3 = (v) => v.toFixed(3);

const BOXES = [
  { id: 'x', name: 'x', val: f2(X), tag: '输入' },
  { id: 'z1', name: 'z₁', val: f2(Z1), tag: '线性' },
  { id: 'a1', name: 'a₁', val: f2(A1), tag: 'ReLU' },
  { id: 'z2', name: 'z₂', val: f2(Z2), tag: '线性' },
  { id: 'yh', name: 'ŷ', val: f3(YH), tag: 'sigmoid' },
  { id: 'L', name: 'L', val: f3(LOSS), tag: '交叉熵' },
];

// 每条边：前向做什么 / 反向把梯度乘上什么
const EDGES = [
  { fwd: `×w₁ = ${W1}`, bwd: `×w₁ = ${W1}`, x: `∂L/∂z₁ = ${f3(DZ1)}`, w: `∂L/∂w₁ = ${f3(DW1)}` },
  { fwd: 'ReLU', bwd: '×ReLU′ = 1', x: `∂L/∂a₁ = ${f3(DA1)}`, w: '' },
  { fwd: `×w₂ = ${W2}`, bwd: `×w₂ = ${W2}`, x: `∂L/∂z₂ = ${f3(DZ2)}`, w: `∂L/∂w₂ = ${f3(DW2)}` },
  { fwd: 'sigmoid', bwd: '∂L/∂z₂ = ŷ − y', x: `∂L/∂ŷ = ${f3(-1 / YH)}`, w: '' },
  { fwd: '−log ŷ', bwd: '起点：1', x: '', w: '' },
];

const GRADS = [
  `∂L/∂x = ${f3(DZ1 * W1)}`,
  `∂L/∂z₁ = ${f3(DZ1)}`,
  `∂L/∂a₁ = ${f3(DA1)}`,
  `∂L/∂z₂ = ${f3(DZ2)}`,
  `∂L/∂ŷ = ${f3(-1 / YH)}`,
  '',
];

const STAGES = [
  '前向：x 是一个数，先乘 w₁ 加 b₁',
  `z₁ = ${W1}×${X} − ${-B1} = ${f2(Z1)}　→ 过 ReLU：负数截成 0，正数不动`,
  `a₁ = ${f2(A1)}，再乘 w₂ 加 b₂ 得到 z₂ = ${f2(Z2)}`,
  `ŷ = sigmoid(${f2(Z2)}) = ${f3(YH)}，这就是模型说「是」的概率`,
  `和真值 y = 1 一比，交叉熵 L = −ln(${f3(YH)}) = ${f3(LOSS)}`,
  `反向开始：对 z₂ 的梯度只有一项，ŷ − y = ${f3(DZ2)}`,
  `继续往回：∂L/∂a₁ = ∂L/∂z₂ × w₂ = ${f3(DA1)}`,
  `ReLU 的导数在正区间是 1，梯度原样穿过：∂L/∂z₁ = ${f3(DZ1)}`,
  `到最左边：∂L/∂w₁ = ∂L/∂z₁ × x = ${f3(DW1)}，∂L/∂b₁ = ${f3(DZ1)}`,
  '每个参数都拿到了「该往哪边调」，优化器照着走一步就完事',
];

const N_EDGE = 5; // 5 条边
const LAST = N_EDGE * 2; // 前向 5 步 + 反向 5 步

const BackpropGraph = ({ initialStep = LAST }) => {
  const [step, setStep] = useState(initialStep);
  const [running, setRunning] = useState(false);
  const [acc, setAcc] = useState(0);
  const [wrapRef, inView] = useInView();

  useTicker(inView && running, (dt) => {
    setAcc((a) => {
      const next = a + dt;
      if (next < 0.62) return next;
      setStep((s) => {
        if (s >= LAST) { setRunning(false); return s; }
        return s + 1;
      });
      return 0;
    });
  });

  const start = () => { setStep(0); setAcc(0); setRunning(true); };

  // step 0 = 只有起点；1..5 前向；6..10 反向
  const fwdDone = Math.min(step, N_EDGE);
  const bwdDone = Math.max(0, step - N_EDGE);

  const cx = (i) => 110 + i * 132;
  const boxY = 128;
  const boxH = 62;
  const boxW = 92;

  const arc = (i, up) => {
    const x1 = cx(i);
    const x2 = cx(i + 1);
    const yb = up ? boxY : boxY + boxH + 34; // 反向弧往下让开一行，梯度读数才不被压
    const d = up ? -46 : 46;
    return `M${x1},${yb} C${x1},${yb + d} ${x2},${yb + d} ${x2},${yb}`;
  };

  const statusText = useMemo(() => {
    if (step === 0) return '点「播放」看数据往前、梯度往回';
    return STAGES[Math.min(step - 1, STAGES.length - 1)];
  }, [step]);

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="两层网络的计算图与反向传播">
          <defs>
            <marker id="bp-fwd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#2563eb" />
            </marker>
            <marker id="bp-bwd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#b45309" />
            </marker>
          </defs>

          <text x={64} y={34} fontSize="11" fill="#2563eb" fontWeight="600">前向：把数算出来（上面那条线）</text>
          <text x={816} y={306} textAnchor="end" fontSize="11" fill="#b45309" fontWeight="600">反向：把梯度传回去（下面那条线）</text>

          {/* 前向弧 */}
          {EDGES.map((e, i) => {
            const on = i < fwdDone;
            return (
              <g key={`f${i}`}>
                <path
                  d={arc(i, true)}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={on ? 2.6 : 1.2}
                  strokeOpacity={on ? 1 : 0.18}
                  markerEnd={on ? 'url(#bp-fwd)' : undefined}
                />
                <text
                  x={(cx(i) + cx(i + 1)) / 2}
                  y={boxY - 54}
                  textAnchor="middle"
                  fontSize="10"
                  fill={on ? '#2563eb' : '#cbd5e1'}
                  fontWeight={on ? 600 : 400}
                  stroke="#fff"
                  strokeWidth={on ? 3 : 0}
                  paintOrder="stroke"
                >
                  {e.fwd}
                </text>
              </g>
            );
          })}

          {/* 反向弧 */}
          {EDGES.map((e, i) => {
            const idx = N_EDGE - i; // 反向顺序：先最后一条边
            const on = bwdDone >= idx;
            return (
              <g key={`b${i}`}>
                <path
                  d={arc(i, false)}
                  fill="none"
                  stroke="#b45309"
                  strokeWidth={on ? 2.6 : 1.2}
                  strokeOpacity={on ? 1 : 0.18}
                  markerEnd={on ? 'url(#bp-bwd)' : undefined}
                />
                <text
                  x={(cx(i) + cx(i + 1)) / 2}
                  y={boxY + boxH + 86}
                  textAnchor="middle"
                  fontSize="10"
                  fill={on ? '#b45309' : '#cbd5e1'}
                  fontWeight={on ? 600 : 400}
                  stroke="#fff"
                  strokeWidth={on ? 3 : 0}
                  paintOrder="stroke"
                >
                  {e.bwd}
                </text>
              </g>
            );
          })}

          {/* 节点 */}
          {BOXES.map((b, i) => {
            const on = i <= step;
            return (
              <g key={b.id}>
                <rect
                  x={cx(i) - boxW / 2}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  rx="9"
                  fill={on ? '#fff' : '#f8fafc'}
                  stroke={on ? '#0f766e' : '#e2e8f0'}
                  strokeWidth={on ? 2 : 1}
                />
                <text x={cx(i)} y={boxY + 24} textAnchor="middle" fontSize="13" fontWeight="700" fill={on ? '#0f172a' : '#cbd5e1'}>
                  {b.name}
                </text>
                <text x={cx(i)} y={boxY + 42} textAnchor="middle" fontSize="11.5" fill={on ? '#0f766e' : '#e2e8f0'} fontWeight="600">
                  {on ? b.val : '·'}
                </text>
                <text x={cx(i)} y={boxY + 56} textAnchor="middle" fontSize="8.5" fill="#94a3b8">{b.tag}</text>
                {/* 梯度读数挂在盒子正下方 */}
                {GRADS[i] && i >= N_EDGE - bwdDone ? (
                  <text x={cx(i)} y={boxY + boxH + 22} textAnchor="middle" fontSize="9.5" fill="#b45309" fontWeight="600" stroke="#fff" strokeWidth="3" paintOrder="stroke">
                    {GRADS[i]}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* 参数更新提示 */}
          <text x={440} y={364} textAnchor="middle" fontSize="10.5" fill={step >= LAST ? '#b45309' : '#cbd5e1'} fontWeight={step >= LAST ? 600 : 400}>
            {step >= LAST ? `∂L/∂w₁ = ${f3(DW1)}　∂L/∂b₁ = ${f3(DZ1)}　∂L/∂w₂ = ${f3(DW2)}　—— 反向传播不更新参数，只负责算这些数` : '　'}
          </text>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={running ? () => setRunning(false) : start}>
          {running ? '暂停' : step >= LAST ? '重放' : '播放'}
        </button>
        <button
          type="button"
          className="demo-btn"
          onClick={() => { setRunning(false); setStep((s) => Math.min(LAST, s + 1)); }}
        >
          走一步
        </button>
        <button type="button" className="demo-btn" onClick={() => { setRunning(false); setStep(LAST); }}>
          直接看结果
        </button>
        <span className="demo-readout">
          第 <b>{step}/{LAST}</b> 步 · {step > N_EDGE ? '反向' : '前向'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />前向：算值</span>
        <span><i style={{ background: '#b45309' }} />反向：传梯度</span>
        <span>{statusText}</span>
      </div>
    </div>
  );
};

export default BackpropGraph;
