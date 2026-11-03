import React, { useMemo, useState } from 'react';
import { useInView, useTicker } from './svgkit';

// 20 个样本按模型分数从高到低排好，8 个正类（红）、12 个负类（蓝）
const SAMPLE = [
  [0.96, 1], [0.91, 0], [0.87, 1], [0.82, 1], [0.78, 0],
  [0.73, 1], [0.69, 0], [0.64, 1], [0.6, 0], [0.55, 1],
  [0.5, 0], [0.44, 0], [0.38, 1], [0.33, 0], [0.27, 0],
  [0.21, 1], [0.16, 0], [0.11, 0], [0.07, 0], [0.03, 0],
];

const POS = SAMPLE.filter((s) => s[1] === 1).length;
const NEG = SAMPLE.length - POS;

// k = 被判为正的样本数（阈值从高往低扫），ROC 就是这条路径
const ROC = Array.from({ length: SAMPLE.length + 1 }, (_, k) => {
  const tp = SAMPLE.slice(0, k).filter((s) => s[1] === 1).length;
  const fp = k - tp;
  return { k, tp, fp, fn: POS - tp, tn: NEG - fp, tpr: tp / POS, fpr: fp / NEG };
});

const AUC = ROC.slice(1).reduce((s, p, i) => {
  const prev = ROC[i];
  return s + ((p.fpr - prev.fpr) * (p.tpr + prev.tpr)) / 2;
}, 0);

const BX = 46;
const STEP = 16.4;
const BW = 13;
const BASE = 352;
const MAXH = 246;

const T_TOP = 1.04;
const T_BOT = -0.04;

const Rx0 = 616;
const Ry0 = 112;
const Rx1 = 836;
const Ry1 = 332;
const rx = (v) => Rx0 + v * (Rx1 - Rx0);
const ry = (v) => Ry1 - v * (Ry1 - Ry0);

const RocMix = ({ initialT = T_TOP }) => {
  const [t, setT] = useState(initialT);
  const [running, setRunning] = useState(true);
  const [wrapRef, inView] = useInView();

  useTicker(inView && running, (dt) => {
    setT((cur) => {
      const next = cur - dt * 0.17;
      return next < T_BOT ? T_TOP : next;
    });
  });

  const k = useMemo(() => SAMPLE.filter((s) => s[0] >= t).length, [t]);
  const cur = ROC[k];
  const precision = k ? cur.tp / k : 1;
  const recall = cur.tpr;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;

  const rocPath = ROC.slice(0, k + 1).map((p, i) => `${i ? 'L' : 'M'}${rx(p.fpr).toFixed(1)},${ry(p.tpr).toFixed(1)}`).join(' ');

  const cell = (x, y, val, label, color) => (
    <g>
      <rect x={x} y={y} width="72" height="56" rx="7" fill={color} fillOpacity="0.1" stroke={color} strokeOpacity="0.35" />
      <text x={x + 36} y={y + 26} textAnchor="middle" fontSize="19" fontWeight="700" fill={color}>{val}</text>
      <text x={x + 36} y={y + 44} textAnchor="middle" fontSize="9.5" fill="#64748b">{label}</text>
    </g>
  );

  return (
    <div className="demo-shell" ref={wrapRef}>
      <div className="demo-stage is-svg">
        <svg viewBox="0 0 880 420" className="demo-svg" role="img" aria-label="阈值扫描、混淆矩阵与 ROC 曲线">
          {/* 左：20 根分数条，阈值线左边的都判为正类 */}
          <text x={BX} y={72} fontSize="10.5" fill="#64748b">20 个样本按预测分数排序</text>
          <rect x={BX - 4} y={84} width={Math.max(0, STEP * k)} height={BASE - 84} fill="#e11d48" fillOpacity="0.05" />
          {SAMPLE.map(([score, y], i) => (
            <rect
              key={i}
              x={BX + i * STEP}
              y={BASE - score * MAXH}
              width={BW}
              height={score * MAXH}
              rx="2"
              fill={y ? '#e11d48' : '#2563eb'}
              fillOpacity="0.75"
            />
          ))}
          <line x1={BX - 4} y1={BASE} x2={BX + 20 * STEP} y2={BASE} stroke="#cbd5e1" />
          <line x1={BX - 4 + k * STEP} y1={84} x2={BX - 4 + k * STEP} y2={BASE} stroke="#0f172a" strokeWidth="1.8" />
          <text x={BX - 4 + k * STEP} y={78} textAnchor="middle" fontSize="10" fill="#0f172a">阈值 {t.toFixed(2)}</text>
          <text x={BX} y={BASE + 18} fontSize="9.5" fill="#94a3b8">← 判为正类（分数高于阈值）</text>

          {/* 中：混淆矩阵 */}
          <text x={404} y={72} fontSize="10.5" fill="#64748b">混淆矩阵</text>
          <text x={440} y={96} textAnchor="middle" fontSize="9.5" fill="#94a3b8">预测正</text>
          <text x={512} y={96} textAnchor="middle" fontSize="9.5" fill="#94a3b8">预测负</text>
          <text x={396} y={140} textAnchor="end" fontSize="9.5" fill="#94a3b8">实际正</text>
          <text x={396} y={208} textAnchor="end" fontSize="9.5" fill="#94a3b8">实际负</text>
          {cell(404, 104, cur.tp, 'TP 抓对', '#0f766e')}
          {cell(484, 104, cur.fn, 'FN 漏检', '#b45309')}
          {cell(404, 172, cur.fp, 'FP 误检', '#b45309')}
          {cell(484, 172, cur.tn, 'TN 放对', '#0f766e')}
          <text x={404} y={258} fontSize="10" fill="#64748b">精确率 = TP/(TP+FP)</text>
          <text x={404} y={274} fontSize="10" fill="#64748b">召回率 = TP/(TP+FN)</text>
          <text x={404} y={300} fontSize="13" fontWeight="700" fill="#0f766e">
            P {precision.toFixed(2)} · R {recall.toFixed(2)} · F1 {f1.toFixed(2)}
          </text>

          {/* 右：ROC */}
          <line x1={Rx0} y1={Ry1} x2={Rx1} y2={Ry1} stroke="#cbd5e1" />
          <line x1={Rx0} y1={Ry0} x2={Rx0} y2={Ry1} stroke="#cbd5e1" />
          <line x1={Rx0} y1={Ry1} x2={Rx1} y2={Ry0} stroke="#e2e8f0" strokeDasharray="4 4" />
          <path d={rocPath} fill="none" stroke="#7c3aed" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx={rx(cur.fpr)} cy={ry(cur.tpr)} r="4.5" fill="#7c3aed" />
          <text x={Rx0} y={Ry0 - 12} fontSize="10.5" fill="#64748b">ROC 曲线（每扫一次阈值画一段）</text>
          <text x={Rx1} y={Ry1 + 18} textAnchor="end" fontSize="10" fill="#94a3b8">假正例率 →</text>
          <text x={Rx0 - 8} y={Ry0 + 10} textAnchor="end" fontSize="10" fill="#94a3b8">真正例率</text>
          <text x={Rx1 - 4} y={Ry0 + 16} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#7c3aed">AUC {AUC.toFixed(3)}</text>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => setRunning((v) => !v)}>
          {running ? '暂停' : '继续扫'}
        </button>
        <label className="demo-slider">
          阈值 {t.toFixed(2)}
          <input
            type="range"
            min={T_BOT}
            max={T_TOP}
            step={0.01}
            value={t}
            onChange={(e) => { setRunning(false); setT(parseFloat(e.target.value)); }}
          />
        </label>
        <span className="demo-readout">
          TP <b>{cur.tp}</b> · FP <b>{cur.fp}</b> · FN <b>{cur.fn}</b> · TN <b>{cur.tn}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#e11d48' }} />真实正类</span>
        <span><i style={{ background: '#2563eb' }} />真实负类</span>
        <span><i style={{ background: '#7c3aed' }} />ROC 曲线</span>
        <span>阈值调到最高：一个都不抓（召回 0）；调到最低：全抓（召回 1，但误检一堆）。0.5 只是习惯，不是最优</span>
      </div>
    </div>
  );
};

export default RocMix;
