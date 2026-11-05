import React, { useState } from 'react';
import { useInView } from './svgkit';

const DUR = 300; // 5 分钟音频
const WIN = 30;

const rnd = (s) => {
  let x = s >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
};

// 模拟一段 5 分钟语音的「词」边界
const WORDS = (() => {
  const R = rnd(4711);
  const out = [];
  let t = 0;
  while (t < DUR) {
    const d = 0.22 + R() * 0.5;
    out.push([t, Math.min(t + d, DUR)]);
    t += d + R() * 0.16;
  }
  return out;
})();

// 波形：每 0.5 秒一个点
const WAVE = Array.from({ length: 600 }, (_, i) => {
  const v = Math.abs(Math.sin(i * 0.17) * 0.55 + Math.sin(i * 0.61) * 0.3 + Math.sin(i * 1.37) * 0.15);
  return 0.18 + v * 0.82;
});

const inWord = (t) => WORDS.some(([a, b]) => t > a + 0.02 && t < b - 0.02);

const OVS = [0, 2, 5, 10];

const Whisperwin = ({ initialOv = 0 }) => {
  const [wrapRef] = useInView();
  const [ov, setOv] = useState(initialOv);

  const step = WIN - ov;
  const starts = [];
  for (let s = 0; s < DUR; s += step) starts.push(s);
  const nWin = starts.length;

  // 切点 = 各窗的结束时刻（不含整段结尾）
  const cuts = [...new Set(starts.map((s) => Math.min(s + WIN, DUR)))].filter((c) => c < DUR).sort((a, b) => a - b);
  // 只算「切在词内、而且没有任何一个窗能把整个词完整包住」—— 这种才真的救不回来
  const covered = (w) => starts.some((s) => s <= w[0] + 1e-9 && w[1] <= s + WIN + 1e-9);
  const cutWord = (c) => WORDS.find(([a2, b2]) => c > a2 && c < b2);
  const risky = cuts.filter((c) => {
    const w = cutWord(c);
    return w && !covered(w);
  });
  const cutCount = cuts.filter((c) => cutWord(c)).length;

  const compute = (nWin * WIN) / DUR;

  const X0 = 62;
  const XW = 756;
  const tx = (t) => X0 + (t / DUR) * XW;
  const WY0 = 84;
  const WY1 = 156;
  const mid = (WY0 + WY1) / 2;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">30 秒窗口与它的边界问题</div>
        <div className="demo-hint">
          Whisper 一次只吃 30 秒，长音频必须切窗，而窗与窗之间没有注意力——上下文在第 30 秒硬断。
          重叠为 0 时切点死死钉在 30、60、90 秒：被切在中间的那个词，前半在后一窗开头、后半在前一窗结尾，两边都没有完整上下文，这就是错字的来源（红点）。
          加 2 秒重叠——只要超过一个词的长度——被切断的词就总能找到另一个完整包住它的窗（橙点），救不回的断点从 6 个降到 0，代价是窗口数和算力一起涨。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 412" className="demo-svg" role="img" aria-label="Whisper 30 秒窗口与重叠切分">
          <defs>
            <clipPath id="ww-clip"><rect x="4" y="2" width="872" height="408" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ww-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">5 分钟音频，切成 {nWin} 个窗</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">
              每窗 30 秒；{ov > 0 ? `相邻窗重叠 ${ov} 秒，有效步长 ${step} 秒` : '不重叠，步长就是 30 秒'}
            </text>

            {starts.map((s, i) => {
              const x1 = tx(s);
              const x2 = tx(Math.min(s + WIN, DUR));
              return (
                <rect
                  key={s}
                  x={x1} y={WY0} width={Math.max(x2 - x1, 1)} height={WY1 - WY0}
                  fill={i % 2 === 0 ? '#dbeafe' : '#fef3c7'}
                  fillOpacity="0.55"
                />
              );
            })}

            <line x1={X0} y1={mid} x2={X0 + XW} y2={mid} stroke="#cbd5e1" strokeWidth="0.8" />
            {WAVE.map((v, i) => {
              const x = X0 + (i / WAVE.length) * XW;
              const h = (v * (WY1 - WY0)) / 2;
              return <line key={i} x1={x} y1={mid - h} x2={x} y2={mid + h} stroke="#475569" strokeWidth="0.7" strokeOpacity="0.5" />;
            })}

            {starts.map((s) => (
              <line key={`s${s}`} x1={tx(s)} y1={WY0 - 6} x2={tx(s)} y2={WY1 + 4} stroke="#94a3b8" strokeWidth="0.7" strokeDasharray="2 2" />
            ))}

            {cuts.map((c) => {
              const w = cutWord(c);
              const lost = !!w && !covered(w);
              const saved = !!w && covered(w);
              const col = lost ? '#dc2626' : saved ? '#d97706' : '#94a3b8';
              return (
                <g key={`c${c}`}>
                  <line x1={tx(c)} y1={WY0 - 8} x2={tx(c)} y2={WY1 + 6} stroke={col} strokeWidth={lost ? 1.8 : saved ? 1.3 : 0.9} />
                  {(lost || saved) && <circle cx={tx(c)} cy={WY1 + 12} r={lost ? 2.8 : 2.2} fill={col} />}
                </g>
              );
            })}

            {[0, 60, 120, 180, 240, 300].map((t) => (
              <g key={t}>
                <line x1={tx(t)} y1={WY1 + 20} x2={tx(t)} y2={WY1 + 25} stroke="#cbd5e1" />
                <text x={tx(t)} y={WY1 + 35} textAnchor="middle" fontSize="6.3" fill="#94a3b8">{t} 秒</text>
              </g>
            ))}

            <text x={X0} y={WY0 - 14} fontSize="6.3" fill="#94a3b8">
              蓝/黄交替是各窗覆盖范围；<tspan fill="#d97706" fontWeight="700">橙</tspan> = 切在词内但被相邻窗救回，<tspan fill="#dc2626" fontWeight="700">红</tspan> = 切在词内且没有任何窗能完整包住
            </text>

            <g>
              {[
                { label: '窗口数', v: `${nWin} 个`, s: ov === 0 ? '基准' : `+${((nWin / Math.ceil(DUR / WIN)) * 100 - 100).toFixed(0)}%`, c: '#2563eb' },
                { label: '总计算量', v: `${compute.toFixed(2)} 倍`, s: '相对原始音频时长', c: compute > 1.1 ? '#b45309' : '#15803d' },
                { label: '真·救不回的断点', v: `${risky.length} / ${cutCount}`, s: '落在词内且无窗完整覆盖', c: risky.length > 0 ? '#dc2626' : '#15803d' },
              ].map((k, i) => {
                const x = 40 + i * 272;
                return (
                  <g key={k.label}>
                    <rect x={x} y="216" width="256" height="66" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
                    <text x={x + 14} y="234" fontSize="6.5" fill="#94a3b8">{k.label}</text>
                    <text x={x + 14} y="254" fontSize="12" fontWeight="700" fill={k.c}>{k.v}</text>
                    <text x={x + 14} y="270" fontSize="6.3" fill="#94a3b8">{k.s}</text>
                  </g>
                );
              })}
            </g>

            <rect x="40" y="294" width="800" height="96" rx="9" fill="#ffffff" stroke="#e2e8f0" />
            <text x="56" y="314" fontSize="7.4" fontWeight="700" fill="#0f172a">
              {ov === 0 ? '不重叠：算力最省，但被切断的词没有任何补救机会' : ov <= 2 ? '重叠 2 秒：只要超过一个词的长度，被切断的词就都能找到备份' : '重叠再大也是 0 个：收益已经到顶，多出来的只是算力'}
            </text>
            <text x="56" y="330" fontSize="6.6" fill="#475569">
              {ov === 0
                ? '切点固定在 30、60、90 秒的网格上，落点完全由音频内容决定；被切断的词前半在后一窗开头、后半在前一窗结尾，两边都没有完整上下文。'
                : `相邻窗重叠 ${ov} 秒，被切断的词总能找到另一个把它完整包住的窗（词的平均长度不到 1 秒，${ov} 秒足够）。有效步长从 30 秒降到 ${step} 秒，`}
            </text>
            <text x="56" y="342" fontSize="6.6" fill="#475569">
              {ov === 0 ? '这就是为什么整段转写里「数字、单位、专有名词」最容易错：它们本来就是短音节，最容易被切在中间，而且错了没人兜底。' : `所以算力按 ${compute.toFixed(2)} 倍算。实践里 2 到 3 秒就够，5 秒是保险；再往上加，救回的错字不会变多，只是多付 GPU。`}
            </text>
            <line x1="56" y1="350" x2="824" y2="350" stroke="#f1f5f9" />
            <text x="56" y="366" fontSize="6.5" fill="#64748b">
              工程账：整段批处理 RTF 约 0.02，1 小时音频 72 秒跑完，还能批 32 路；改成流式（2 秒 chunk + 2 秒左上下文）算力乘 4，
            </text>
            <text x="56" y="380" fontSize="6.5" fill="#64748b">
              首字延迟至少 2 秒，而且批不起来 —— 真实成本可能是整段的 10 倍以上。所以「要不要流式」是产品决策，不是技术决策。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>重叠</span>
        {OVS.map((o) => (
          <button key={o} type="button" className={'demo-btn' + (ov === o ? ' primary' : '')} onClick={() => setOv(o)}>
            {o === 0 ? '不重叠' : `${o} 秒`}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {nWin} 窗 · 算力 {compute.toFixed(2)}× · 救不回的断点 {risky.length}/{cutCount}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dbeafe' }} />偶数窗</span>
        <span><i style={{ background: '#fef3c7' }} />奇数窗</span>
        <span><i style={{ background: '#d97706' }} />切在词内但被救回</span>
        <span><i style={{ background: '#dc2626' }} />救不回来</span>
      </div>
    </div>
  );
};

export default Whisperwin;
