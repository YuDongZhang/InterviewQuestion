import React, { useState } from 'react';
import { useInView } from './svgkit';

const OUTS = [40, 80, 120, 200, 300];
const TILES = [1, 2, 4, 6, 9];

const PRICE_IN = 1.0;
const PRICE_OUT = 2.0;
const DECODE_MS = 6.5;

const Pipebudget = ({ initialOut = 3, initialTiles = 4 }) => {
  const [wrapRef] = useInView();
  const [oi, setOi] = useState(initialOut);
  const [ti, setTi] = useState(initialTiles);

  const outTok = OUTS[oi];
  const tiles = TILES[ti];
  const inTok = tiles * 1024;

  const stages = [
    { k: '上传/网络', v: 30, c: '#94a3b8' },
    { k: '预处理', v: 120, c: '#64748b' },
    { k: '视觉编码', v: tiles * 15, c: '#7c3aed' },
    { k: 'prefill', v: (inTok / 20000) * 1000, c: '#2563eb' },
    { k: 'decode', v: outTok * DECODE_MS, c: '#b45309' },
    { k: '后处理', v: 40, c: '#94a3b8' },
  ];
  const total = stages.reduce((s, x) => s + x.v, 0);

  const costIn = (inTok * PRICE_IN) / 1e6;
  const costOut = (outTok * PRICE_OUT) / 1e6;
  const costAll = costIn + costOut;
  const inPct = (costIn / costAll) * 100;
  const outPct = (costOut / costAll) * 100;

  const decodePct = (stages[4].v / total) * 100;

  // 两个基准：输出 200 token、切块 9 块 —— 用来算「相对基准省了多少」
  const baseTotal = total - stages[4].v + 200 * DECODE_MS;
  const baseCost = (9216 * PRICE_IN + 200 * PRICE_OUT) / 1e6;
  const delaySave = (1 - total / baseTotal) * 100;
  const costSave = (1 - costAll / baseCost) * 100;
  const tileSave = (1 - costAll / ((9216 * PRICE_IN + outTok * PRICE_OUT) / 1e6)) * 100;
  const isBaseOut = outTok === 200;

  const BX = 96;
  const BW = 736;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">延迟看输出，成本看输入</div>
        <div className="demo-hint">
          这是一张发票识别请求的完整链路。把输出 token 从 200 拖到 80：上面的延迟条大幅缩短（decode 从 1,300 ms 降到 520 ms），
          但下面的成本条几乎不动 —— 因为成本里输入占 96%，输出只占 4%。反过来把切块数从 9 降到 4：成本直接砍半，延迟只降一点。
          两个问题的优化方向是相反的，别用同一个手段去解。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 436" className="demo-svg" role="img" aria-label="流水线延迟与成本拆解">
          <defs>
            <clipPath id="pb-clip"><rect x="4" y="2" width="872" height="432" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pb-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">延迟构成（合计 {Math.round(total).toLocaleString()} ms）</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">
              decode 占 {decodePct.toFixed(0)}%　—　灰段是上传 30 + 预处理 120 + 后处理 40，紫段是视觉编码 {tiles * 15}
            </text>

            {(() => {
              let acc = 0;
              return stages.map((s, i) => {
                const w = (s.v / total) * BW;
                const x = BX + acc;
                acc += w;
                const showName = w > 62;
                const showNum = w > 34;
                return (
                  <g key={s.k}>
                    <rect x={x} y="52" width={Math.max(w, 1)} height="34" fill={s.c} fillOpacity={i === 4 ? 0.92 : 0.55} />
                    {showNum && (
                      <>
                        {showName && <text x={x + w / 2} y="68" textAnchor="middle" fontSize="6.2" fill="#ffffff">{s.k}</text>}
                        <text x={x + w / 2} y={showName ? 80 : 74} textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#ffffff">{Math.round(s.v)}</text>
                      </>
                    )}
                  </g>
                );
              });
            })()}

            <line x1={BX} y1="52" x2={BX} y2="86" stroke="#cbd5e1" />
            <line x1={BX + BW} y1="52" x2={BX + BW} y2="86" stroke="#cbd5e1" />
            <text x={BX} y="98" fontSize="6.2" fill="#94a3b8">0</text>
            <text x={BX + BW} y="98" textAnchor="end" fontSize="6.2" fill="#94a3b8">{Math.round(total)} ms</text>

            <text x="40" y="122" fontSize="8.5" fontWeight="700" fill="#0f172a">成本构成（合计 ¥{costAll.toFixed(5)}/张）</text>
            <text x="40" y="136" fontSize="6.5" fill="#94a3b8">
              输入 {inTok.toLocaleString()} token 占 {inPct.toFixed(0)}%　—　这一段的唯一驱动是「一张图切几块」
            </text>

            {(() => {
              const BW2 = BW - 108;
              const inW = (inPct / 100) * BW2;
              const outW = Math.max((outPct / 100) * BW2, 4);
              return (
                <>
                  <rect x={BX} y="148" width={inW} height="34" fill="#2563eb" fillOpacity="0.85" />
                  <rect x={BX + inW} y="148" width={outW} height="34" fill="#b45309" fillOpacity="0.85" />
                  <text x={BX + inW / 2} y="164" textAnchor="middle" fontSize="6.4" fill="#ffffff">输入 {inTok.toLocaleString()} token</text>
                  <text x={BX + inW / 2} y="176" textAnchor="middle" fontSize="7.2" fontWeight="700" fill="#ffffff">¥{costIn.toFixed(5)}　{inPct.toFixed(0)}%</text>
                  <text x={BX + BW2 + 10} y="163" fontSize="6.4" fontWeight="700" fill="#b45309">输出只占 {outPct.toFixed(1)}%</text>
                  <text x={BX + BW2 + 10} y="175" fontSize="6.4" fill="#94a3b8">¥{costOut.toFixed(5)} · {outTok} token</text>
                </>
              );
            })()}

            <line x1={BX} y1="148" x2={BX} y2="182" stroke="#cbd5e1" />
            <line x1={BX + BW} y1="148" x2={BX + BW} y2="182" stroke="#cbd5e1" />
            <text x={BX + BW} y="194" textAnchor="end" fontSize="6.2" fill="#94a3b8">¥{costAll.toFixed(5)}</text>

            <g>
              <rect x="40" y="208" width="392" height="106" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
              <text x="56" y="226" fontSize="7.4" fontWeight="700" fill="#b45309">要降延迟：动输出</text>
              {[
                ['少输出（200 → 80 token）', '1,300 → 520 ms'],
                ['JSON schema 约束格式', '不写解释性文字'],
                ['加并发（batch 32）', '吞吐 4,938 tok/s'],
                ['投机解码（模板化场景）', 'α 可到 0.85'],
              ].map((r, i) => (
                <g key={r[0]}>
                  <text x="56" y={244 + i * 17} fontSize="6.6" fill="#475569">{r[0]}</text>
                  <text x="416" y={244 + i * 17} textAnchor="end" fontSize="6.6" fontWeight="600" fill="#b45309">{r[1]}</text>
                </g>
              ))}
            </g>

            <g>
              <rect x="448" y="208" width="392" height="106" rx="9" fill="#ffffff" stroke="#2563eb" strokeOpacity="0.4" />
              <text x="464" y="226" fontSize="7.4" fontWeight="700" fill="#2563eb">要降成本：动输入</text>
              {[
                ['切块 9 → 4', '¥' + costAll.toFixed(5) + ' → ¥' + (((4 * 1024 * PRICE_IN + outTok * PRICE_OUT) / 1e6)).toFixed(5)],
                ['整图缩到 448²', '1,024 token，省 85%'],
                ['按页路由（有文本层就抽）', '省 6 倍'],
                ['image_hash 缓存', '命中 20% 到 40%'],
              ].map((r, i) => (
                <g key={r[0]}>
                  <text x="464" y={244 + i * 17} fontSize="6.6" fill="#475569">{r[0]}</text>
                  <text x="824" y={244 + i * 17} textAnchor="end" fontSize="6.6" fontWeight="600" fill="#2563eb">{r[1]}</text>
                </g>
              ))}
            </g>

            <rect x="40" y="326" width="800" height="96" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="345" fontSize="7.6" fontWeight="700" fill="#0f172a">同一条请求，两个方向</text>
            <text x="56" y="362" fontSize="6.7" fill="#475569">
              {isBaseOut
                ? '当前就是基准：输出 200 token、切块 9 块，延迟 2,086 ms、成本 ¥0.00962/张。'
                : `输出 200 → ${outTok} token：延迟省 ${delaySave.toFixed(1)}%，成本只省 ${costSave.toFixed(1)}% —— 动输出几乎不省钱。`}
            </text>
            <text x="56" y="376" fontSize="6.7" fill="#475569">
              {tiles === 9
                ? '切块保持 9 块不变。改成 4 块：成本省 53.2%，延迟省 43.8%（只省了视觉编码和 prefill 那两段）。'
                : `切块 9 → ${tiles} 块：成本省 ${tileSave.toFixed(1)}%，延迟只省视觉编码和 prefill 那两段 —— 成本随之腰斩，但准确率可能下降。`}
            </text>
            <text x="56" y="392" fontSize="6.7" fontWeight="600" fill="#b45309">
              所以「太慢又太贵」得分开治：慢在输出，贵在输入。能异步的话，异步比任何模型优化都值钱。
            </text>
            <text x="56" y="410" fontSize="6.4" fill="#94a3b8">
              注：切块数改变时准确率也会变 —— 少切块可能切掉关键区域，这是「准确率换成本」的曲线，不是免费的优化。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>输出 token</span>
        {OUTS.map((v, i) => (
          <button key={v} type="button" className={'demo-btn' + (oi === i ? ' primary' : '')} onClick={() => setOi(i)}>
            {v}
          </button>
        ))}
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>切块</span>
        {TILES.map((v, i) => (
          <button key={v} type="button" className={'demo-btn' + (ti === i ? ' primary' : '')} onClick={() => setTi(i)}>
            {v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {Math.round(total)} ms · ¥{costAll.toFixed(5)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />输入相关</span>
        <span><i style={{ background: '#b45309' }} />输出相关</span>
        <span>延迟的大头是 decode（橙色），成本的大头是输入（蓝色）</span>
      </div>
    </div>
  );
};

export default Pipebudget;
