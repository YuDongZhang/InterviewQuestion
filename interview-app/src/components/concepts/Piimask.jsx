import React, { useState } from 'react';
import { useInView } from './svgkit';

// 四种脱敏策略：漏出条数（每 10 万请求里的 12400 条含 PII 请求）/ 回答退化
const PLANS = [
  { k: '不脱敏', leak: 12400, deg: 0, col: '#dc2626', sub: '日志里就是原文' },
  { k: '正则脱敏', leak: 2728, deg: 4.1, col: '#f59e0b', sub: '手机号/身份证，召回 78%' },
  { k: '正则+NER', leak: 471, deg: 4.1, col: '#0ea5e9', sub: '补人名地名机构，召回 96.2%' },
  { k: '正则+NER 全遮', leak: 471, deg: 9.3, col: '#7c3aed', sub: '整段换成 [姓名]' },
];

const Piimask = ({ initialIdx = 1 }) => {
  const [wrapRef] = useInView();
  const [idx, setIdx] = useState(initialIdx);

  const cur = PLANS[idx];
  const Y0 = 280;
  const Y1 = 80;
  // 漏出用对数轴（400 → 20000），退化用线性轴
  const yLeak = (v) => Y0 - ((Math.log10(Math.max(100, v)) - 2.0) / 2.4) * (Y0 - Y1);
  const yDeg = (v) => Y0 - (v / 12) * (Y0 - Y1);
  const bx = (i) => 144 + i * 118;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">遮得越狠，漏得越少，模型也越读不懂</div>
        <div className="demo-hint">
          左柱是每月漏进日志的 PII 条数（对数轴），右柱是脱敏导致的回答质量退化。从「正则」换到「正则+NER」，漏出降 5.8 倍而退化不变；再换成全遮，漏出不变但退化翻一倍多 —— 这一个决定没有任何收益。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 380" className="demo-svg" role="img" aria-label="四种脱敏策略的漏出与质量退化">
          <defs>
            <clipPath id="pm-clip"><rect x="2" y="2" width="876" height="376" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pm-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">每 10 万次请求：12,400 条含 PII，看你漏掉多少</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">左柱对数轴（漏出条数），右柱线性轴（回答退化 %）</text>

            {[1000, 3000, 10000].map((v) => (
              <g key={v}>
                <line x1="96" y1={yLeak(v)} x2="620" y2={yLeak(v)} stroke="#f1f5f9" />
                <text x="90" y={yLeak(v) + 2.5} textAnchor="end" fontSize="6" fill="#94a3b8">{v.toLocaleString()}</text>
              </g>
            ))}
            <line x1="96" y1={Y0} x2="620" y2={Y0} stroke="#cbd5e1" />

            {PLANS.map((p, i) => {
              const on = i === idx;
              const w = 30;
              const lh = Y0 - yLeak(p.leak);
              const dh = Math.max(1, Y0 - yDeg(p.deg));
              return (
                <g key={p.k}>
                  <rect x={bx(i) - 44} y={Y1 - 20} width="88" height={Y0 - Y1 + 26} rx="7" fill={on ? '#f8fafc' : 'none'} stroke={on ? '#cbd5e1' : 'none'} />
                  <rect x={bx(i) - w - 4} y={yLeak(p.leak)} width={w} height={lh} rx="3" fill={on ? '#dc2626' : '#fca5a5'} />
                  <rect x={bx(i) + 4} y={yDeg(p.deg)} width={w} height={dh} rx="3" fill={on ? '#7c3aed' : '#c4b5fd'} />
                  <text x={bx(i) - w / 2 - 4} y={yLeak(p.leak) - 6} textAnchor="middle" fontSize="6" fontWeight="700" fill="#b91c1c">
                    {p.leak.toLocaleString()}
                  </text>
                  <text x={bx(i) + w / 2 + 4} y={yDeg(p.deg) - 6} textAnchor="middle" fontSize="5.9" fill="#5b21b6">
                    {p.deg === 0 ? '0' : p.deg + '%'}
                  </text>
                  <text x={bx(i)} y={Y0 + 16} textAnchor="middle" fontSize="6.1" fontWeight={on ? 700 : 400} fill={on ? '#0f172a' : '#94a3b8'}>
                    {p.k}
                  </text>
                </g>
              );
            })}

            {/* 右栏 */}
            <rect x="640" y="60" width="202" height="92" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="652" y="76" fontSize="6" fill="#94a3b8">当前策略</text>
            <text x="652" y="92" fontSize="7" fontWeight="700" fill="#0f172a">{cur.k}</text>
            <text x="652" y="108" fontSize="6.2" fill="#b91c1c">每月漏出 {cur.leak.toLocaleString()} 条</text>
            <text x="652" y="123" fontSize="6.2" fill="#5b21b6">回答退化 {cur.deg}%</text>
            <text x="652" y="140" fontSize="5.6" fill="#64748b">{cur.sub}</text>

            <rect x="640" y="164" width="202" height="98" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="652" y="180" fontSize="6" fontWeight="700" fill="#0f172a">两个反直觉的地方</text>
            <text x="652" y="195" fontSize="5.6" fill="#475569">1. 正则召回 78% 不是「够用了」</text>
            <text x="652" y="207" fontSize="5.6" fill="#475569">   剩下的 22% 是每月 2,728 条</text>
            <text x="652" y="222" fontSize="5.6" fill="#475569">2. 全遮并不更安全</text>
            <text x="652" y="234" fontSize="5.6" fill="#475569">   漏出一样，退化从 4.1 到 9.3</text>
            <text x="652" y="250" fontSize="5.5" fill="#94a3b8">名字要保留可区分的形状，不能抹平</text>

            <rect x="40" y="306" width="800" height="52" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="306" width="4" height="52" rx="2" fill="#0ea5e9" />
            <text x="56" y="323" fontSize="6.6" fontWeight="700" fill="#0f172a">正确目标是「既不漏，又让人看得出来这是同一个人」</text>
            <text x="56" y="338" fontSize="6.1" fill="#475569">「张*明」既遮了身份，又保住了指代关系，模型还能推理「张*明和张三是同一人」；换成 [姓名A]、[姓名B] 它就断了。这也是全遮退化 9.3% 的来源。</text>
            <text x="56" y="351" fontSize="6.1" fill="#475569">代价还有存储：单条 4.2KB、留存 180 天，10 万请求/月就是 75.6GB —— 脱敏要在落盘前做，不能事后补。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>策略</span>
        {PLANS.map((p, i) => (
          <button key={p.k} type="button" className={'demo-btn' + (i === idx ? ' primary' : '')} onClick={() => setIdx(i)}>
            {p.k}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>漏 {cur.leak.toLocaleString()}</span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dc2626' }} />每月漏出条数</span>
        <span><i style={{ background: '#7c3aed' }} />回答退化 %</span>
        <span>左对数轴 / 右线性轴</span>
      </div>
    </div>
  );
};

export default Piimask;
