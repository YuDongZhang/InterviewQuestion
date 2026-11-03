import React, { useMemo, useState } from 'react';
import { useInView, useTicker } from './svgkit';

const EP = 60;
const YMAX = 1.6;

// 四条曲线都是按症状造出来的：真训练时看到的 shape 就是这四种
const CASES = [
  {
    id: 'ok',
    name: '正常收敛',
    badge: '健康',
    color: '#0f766e',
    train: (e) => 1.2 * Math.exp(-e / 17) + 0.055,
    val: (e) => 1.32 * Math.exp(-e / 21) + 0.16,
    symptom: '两条曲线一起往下走，最后靠得很近',
    check: '不用查，这就是你要的样子',
    fix: '接下来该看的是「val 还能不能再降」：加深、加宽、加数据，一次只动一个',
  },
  {
    id: 'swing',
    name: '学习率太大',
    badge: '震荡',
    color: '#b45309',
    train: (e) => 1.15 + 0.42 * Math.sin(e * 1.15) * Math.exp(-e / 90),
    val: (e) => 1.28 + 0.5 * Math.sin(e * 1.15 + 0.3) * Math.exp(-e / 90),
    symptom: 'loss 像锯齿一样上下跳，降不下去，也不发散',
    check: '先把 lr 除以 10 再跑 200 步，看曲线是不是立刻变平滑',
    fix: '降 lr、加 warmup、把 batch 调大（大 batch 能容忍更大的 lr）',
  },
  {
    id: 'nan',
    name: '数值爆炸',
    badge: 'NaN',
    color: '#e11d48',
    train: (e) => (e < 24 ? 1.2 * Math.exp(-e / 16) + 0.08 : Math.min(9.9, 0.6 * Math.pow(1.32, e - 24))),
    val: (e) => (e < 24 ? 1.35 * Math.exp(-e / 19) + 0.18 : Math.min(9.9, 0.8 * Math.pow(1.28, e - 24))),
    symptom: '前几十步好端端的，然后突然冲出画面，接着全是 nan',
    check: '打印每层的激活最大值和梯度范数，看是哪一层先爆的',
    fix: '梯度裁剪、降 lr、检查有没有 log(0) / 除零 / 学习率乘上了大 loss；混合精度要开 loss scaling',
  },
  {
    id: 'over',
    name: '过拟合',
    badge: '验证回升',
    color: '#7c3aed',
    train: (e) => 1.15 * Math.exp(-e / 12) + 0.015,
    val: (e) => 1.28 * Math.exp(-e / 14) + 0.14 + Math.max(0, (e - 26) * 0.009),
    symptom: '训练 loss 一路贴地，验证 loss 降到某点后掉头往上',
    check: '掉头的那一点就是该早停的地方，先确认它是不是噪声（多跑几个种子）',
    fix: '早停、权重衰减、dropout、数据增强、加数据；或者干脆换小一点的模型',
  },
];

const CARDS = CASES.map((c, i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return { ...c, x: 44 + col * 316, y: 58 + row * 172, w: 290, h: 148 };
});

const PADL = 34;
const PADR = 10;
const PADT = 30;
const PADB = 24;

const DebugChart = ({ initialT = EP, initialSel = 'over' }) => {
  const [t, setT] = useState(initialT);
  const [running, setRunning] = useState(initialT < EP);
  const [sel, setSel] = useState(initialSel);
  const [wrapRef, inView] = useInView();

  useTicker(inView && running, (dt) => {
    setT((cur) => {
      const next = cur + dt * 26;
      if (next >= EP) { setRunning(false); return EP; }
      return next;
    });
  });

  const data = useMemo(() => CARDS.map((c) => {
    const tr = [];
    const va = [];
    for (let e = 0; e <= EP; e += 1) {
      tr.push(c.train(e));
      va.push(c.val(e));
    }
    return { tr, va };
  }), []);

  const picked = CARDS.find((c) => c.id === sel) || CARDS[0];
  const pickedData = data[CARDS.indexOf(picked)];

  const px = (c, e) => c.x + PADL + (e / EP) * (c.w - PADL - PADR);
  const py = (c, v) => c.y + c.h - PADB - (Math.min(v, YMAX) / YMAX) * (c.h - PADT - PADB);

  const line = (c, arr) => {
    const upto = Math.min(EP, Math.floor(t));
    const pts = [];
    for (let e = 0; e <= upto; e += 1) pts.push(`${e ? 'L' : 'M'}${px(c, e).toFixed(1)},${py(c, arr[e]).toFixed(1)}`);
    return pts.join(' ');
  };

  const endV = pickedData.va[EP];
  const endT = pickedData.tr[EP];

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="四种训练故障的 loss 曲线">
          {CARDS.map((c, i) => {
            const on = c.id === sel;
            const d = data[i];
            const overflow = Math.max(...d.tr) > YMAX;
            return (
              <g key={c.id} style={{ cursor: 'pointer' }} onClick={() => setSel(c.id)}>
                <rect x={c.x} y={c.y} width={c.w} height={c.h} rx="10" fill={on ? '#fff' : '#fbfcfe'} stroke={on ? c.color : '#e2e8f0'} strokeWidth={on ? 2 : 1} />
                <text x={c.x + 12} y={c.y + 19} fontSize="10.5" fontWeight="700" fill={on ? c.color : '#475569'}>{c.name}</text>
                <text x={c.x + c.w - 12} y={c.y + 19} textAnchor="end" fontSize="9" fill={on ? c.color : '#94a3b8'}>{c.badge}</text>
                <line x1={c.x + 10} y1={c.y + 26} x2={c.x + c.w - 10} y2={c.y + 26} stroke="#eef1f5" />

                <line x1={c.x + PADL} y1={c.y + c.h - PADB} x2={c.x + c.w - PADR} y2={c.y + c.h - PADB} stroke="#cbd5e1" />
                <line x1={c.x + PADL} y1={c.y + PADT} x2={c.x + PADL} y2={c.y + c.h - PADB} stroke="#cbd5e1" />
                <text x={c.x + PADL - 6} y={c.y + PADT + 8} textAnchor="end" fontSize="8.5" fill="#94a3b8">{YMAX}</text>
                <text x={c.x + PADL - 6} y={c.y + c.h - PADB + 2} textAnchor="end" fontSize="8.5" fill="#94a3b8">0</text>

                <path d={line(c, d.tr)} fill="none" stroke="#2563eb" strokeWidth="1.8" />
                <path d={line(c, d.va)} fill="none" stroke="#e11d48" strokeWidth="1.8" />
                {overflow && Math.floor(t) >= EP ? (
                  <text x={c.x + PADL + 6} y={c.y + c.h - PADB - 8} fontSize="9" fill="#e11d48">↑ 已飞出画外</text>
                ) : null}
                <text x={c.x + c.w - PADR} y={c.y + c.h - 8} textAnchor="end" fontSize="8.5" fill="#94a3b8">第 {EP} 步</text>
              </g>
            );
          })}

          {/* 诊断面板 */}
          <rect x={672} y={58} width={172} height={318} rx="10" fill="#f8fafc" stroke="#e2e8f0" />
          <text x={684} y={78} fontSize="11" fontWeight="700" fill={picked.color}>{picked.name}</text>
          <text x={684} y={94} fontSize="8.5" fill="#94a3b8">点击左边任意一张图切换</text>

          <text x={684} y={116} fontSize="9" fontWeight="700" fill="#0f172a">症状</text>
          <foreignObject x={682} y={120} width={152} height={52}>
            <div style={{ fontSize: '9px', lineHeight: 1.5, color: '#475569' }}>{picked.symptom}</div>
          </foreignObject>

          <text x={684} y={184} fontSize="9" fontWeight="700" fill="#0f172a">先查什么</text>
          <foreignObject x={682} y={188} width={152} height={62}>
            <div style={{ fontSize: '9px', lineHeight: 1.5, color: '#475569' }}>{picked.check}</div>
          </foreignObject>

          <text x={684} y={262} fontSize="9" fontWeight="700" fill="#0f172a">处方</text>
          <foreignObject x={682} y={266} width={152} height={70}>
            <div style={{ fontSize: '9px', lineHeight: 1.5, color: '#475569' }}>{picked.fix}</div>
          </foreignObject>

          <text x={684} y={352} fontSize="8.5" fill="#94a3b8">
            末尾 train {endT.toFixed(2)} / val {endV.toFixed(2)}
          </text>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => (t >= EP ? (setT(0), setRunning(true)) : setRunning((v) => !v))}>
          {t >= EP ? '重画' : running ? '暂停' : '继续'}
        </button>
        {CARDS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="demo-btn"
            onClick={() => setSel(c.id)}
            style={c.id === sel ? { borderColor: c.color, color: c.color, fontWeight: 700 } : undefined}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />训练 loss</span>
        <span><i style={{ background: '#e11d48' }} />验证 loss</span>
        <span>四条曲线的形状，就是你排查问题时最先看到的东西 —— 形状决定了该往哪个方向查</span>
      </div>
    </div>
  );
};

export default DebugChart;
