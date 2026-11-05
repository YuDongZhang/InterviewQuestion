import React, { useState } from 'react';
import { useInView } from './svgkit';

const KV_TOK = 524288; // 512 KB / token（BF16, 32 层 32 头 128 维）
const MAXLEN = 4096;
const PAGE = 16;
const CARD_FREE = 64.8; // 80G - 13.2 权重 - 2 预留

const SAMPLE = [420, 90, 300, 500, 60, 150];

const Pagekv = ({ initialAvg = 380 }) => {
  const [wrapRef] = useInView();
  const [avg, setAvg] = useState(initialAvg);

  const N = 100;
  const reservedTok = N * MAXLEN;
  const actualTok = N * avg;
  const pagedTok = N * Math.ceil(avg / PAGE) * PAGE;

  const reservedGB = (reservedTok * KV_TOK) / 1e9;
  const actualGB = (actualTok * KV_TOK) / 1e9;
  const pagedGB = (pagedTok * KV_TOK) / 1e9;

  const concOld = Math.floor((CARD_FREE * 1e9) / (MAXLEN * KV_TOK));
  const concNew = Math.floor((CARD_FREE * 1e9) / (Math.ceil(avg / PAGE) * PAGE * KV_TOK));

  const wasteOld = 1 - actualTok / reservedTok;
  const wasteNew = 1 - actualTok / pagedTok;

  const BX = 150;
  const BWID = 640;
  const scale = (gb) => Math.max(2, (gb / Math.max(reservedGB, pagedGB)) * BWID);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">预分配按最大长度占坑，分页按需发页</div>
        <div className="demo-hint">
          100 个请求、平均 380 token，但服务端不知道谁会聊多长，只能按 max_len=4096 预留。结果 90% 的显存是空坑，
          能同时在线的人被压到几十个。PagedAttention 把 KV 切成 16 token 一页，用多少给多少，浪费从 91% 掉到 1%。
          拖平均长度看：请求越短，预分配的坑越浪费 —— 这也解释了为什么聊天场景比文档场景更吃这套调度。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="预分配与分页的 KV 显存对比">
          <defs>
            <clipPath id="pk-clip"><rect x="4" y="2" width="872" height="426" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pk-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">100 个请求，KV 占多少显存</text>

            {/* 预分配 */}
            <text x="40" y="60" fontSize="7.5" fontWeight="700" fill="#b91c1c">预分配 max_len</text>
            <rect x={BX} y="50" width={scale(reservedGB)} height="20" rx="3" fill="#fecaca" stroke="#f87171" />
            <rect x={BX} y="50" width={scale(actualGB)} height="20" rx="3" fill="#dc2626" fillOpacity="0.75" />
            <text x={BX + scale(reservedGB) + 8} y="64" fontSize="7" fontWeight="700" fill="#b91c1c">
              {reservedGB.toFixed(1)} GB
            </text>
            <text x={BX + 8} y="64" fontSize="6.5" fill="#ffffff">
              真正用到 {actualGB.toFixed(1)} GB
            </text>

            {/* 分页 */}
            <text x="40" y="98" fontSize="7.5" fontWeight="700" fill="#15803d">分页 16 token/页</text>
            <rect x={BX} y="88" width={scale(pagedGB)} height="20" rx="3" fill="#bbf7d0" stroke="#34d399" />
            <rect x={BX} y="88" width={scale(actualGB)} height="20" rx="3" fill="#15803d" fillOpacity="0.75" />
            <text x={BX + scale(pagedGB) + 8} y="102" fontSize="7" fontWeight="700" fill="#15803d">
              {pagedGB.toFixed(1)} GB
            </text>

            {/* 两个结论 */}
            <rect x="40" y="124" width="392" height="86" rx="8" fill="#fef2f2" stroke="#fecaca" />
            <text x="56" y="144" fontSize="7" fill="#64748b">浪费</text>
            <text x="56" y="168" fontSize="16" fontWeight="700" fill="#b91c1c">{(wasteOld * 100).toFixed(0)}%</text>
            <text x="120" y="168" fontSize="6.8" fill="#475569">· 同卡并发 {concOld} 路</text>
            <text x="56" y="188" fontSize="6.5" fill="#94a3b8">
              坑按 max_len 占，请求聊得短就白占；结束前别人也用不了
            </text>
            <text x="56" y="202" fontSize="6.5" fill="#94a3b8">
              外部碎片更狠：剩余空间够 2 GB，但没有一段连续的 2 GB
            </text>

            <rect x="448" y="124" width="392" height="86" rx="8" fill="#f0fdf4" stroke="#bbf7d0" />
            <text x="464" y="144" fontSize="7" fill="#64748b">浪费</text>
            <text x="464" y="168" fontSize="16" fontWeight="700" fill="#15803d">{(wasteNew * 100).toFixed(1)}%</text>
            <text x="536" y="168" fontSize="6.8" fill="#475569">· 同卡并发 {concNew} 路</text>
            <text x="464" y="188" fontSize="6.5" fill="#94a3b8">
              页可以不连续，物理上散着装，逻辑上靠页表拼起来
            </text>
            <text x="464" y="202" fontSize="6.5" fill="#94a3b8">
              尾部最多浪费半页（8 token），剩下的都是可用配额
            </text>

            {/* 块级示意 */}
            <text x="40" y="240" fontSize="8" fontWeight="700" fill="#0f172a">按需分页后每个请求用了多少（每格 16 token，窗口画到 512）</text>
            {SAMPLE.map((len, i) => {
              const pages = Math.ceil(len / PAGE);
              const total = 32; // 512 token / 16
              const y = 254 + i * 22;
              return (
                <g key={i}>
                  <text x="40" y={y + 11} fontSize="6.5" fill="#94a3b8">{len}t</text>
                  {Array.from({ length: total }, (_, p) => (
                    <rect
                      key={p}
                      x={78 + p * 8.6}
                      y={y}
                      width="7.4"
                      height="15"
                      rx="1.5"
                      fill={p < pages ? '#15803d' : '#fecaca'}
                      fillOpacity={p < pages ? 0.8 : 0.5}
                    />
                  ))}
                  <text x={78 + total * 8.6 + 8} y={y + 11} fontSize="6.3" fill="#94a3b8">
                    {pages} / {total} 页
                  </text>
                </g>
              );
            })}
            <text x="40" y="400" fontSize="6.5" fill="#94a3b8">
              每行只画前 512 token；真实 max_len 是 4096，所以预分配那一行要长 8 倍。红色是这段窗口里还没用到的页。
            </text>
            <text x="40" y="414" fontSize="6.5" fill="#94a3b8">
              vLLM 的实测是浪费从 60% 到 80% 降到 4% 以内，吞吐 2 到 4 倍；这里的 91% 是「一点不共享」的极端情形。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>平均长度</span>
        {[180, 380, 800, 1600].map((v) => (
          <button key={v} type="button" className={'demo-btn' + (avg === v ? ' primary' : '')} onClick={() => setAvg(v)}>
            {v}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {reservedGB.toFixed(0)} GB → {pagedGB.toFixed(1)} GB · 并发 {concOld} → {concNew}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dc2626' }} />真正用到</span>
        <span><i style={{ background: '#fecaca' }} />白占的坑</span>
        <span><i style={{ background: '#15803d' }} />分页后用到</span>
      </div>
    </div>
  );
};

export default Pagekv;
