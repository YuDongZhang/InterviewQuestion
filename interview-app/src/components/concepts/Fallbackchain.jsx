import React, { useState } from 'react';
import { useInView } from './svgkit';

// 四级降级链：越往后越便宜、越差
const CHAIN = [
  { k: '大模型正答', q: 91.2, c: 0.086, col: '#7c3aed', sub: '主力' },
  { k: '小模型重答', q: 84.6, c: 0.011, col: '#0ea5e9', sub: '降档' },
  { k: '缓存/历史答案', q: 78.0, c: 0.0005, col: '#059669', sub: '降级' },
  { k: '模板兜底话术', q: 55.0, c: 0, col: '#94a3b8', sub: '保命' },
];

const Fallbackchain = ({ initialP = 15 }) => {
  const [wrapRef] = useInView();
  const [p, setP] = useState(initialP);

  const rate = p / 100;
  const reach = [];
  let rest = 1;
  for (let i = 0; i < 4; i++) {
    reach.push(rest * (1 - rate));
    rest *= rate;
  }
  const dead = rest;
  const ok = 1 - dead;
  const cost = reach.reduce((a, r, i) => a + r * CHAIN[i].c, 0);
  const quality = reach.reduce((a, r, i) => a + r * CHAIN[i].q, 0);
  const retryLoad = 1 + rate + rate * rate;

  const X0 = 210;
  const X1 = 630;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">四级降级：把「失败」摊成「变差」</div>
        <div className="demo-hint">
          拖动单层失败率，看流量怎么一级一级漏下来。成功率几乎不掉（60% 失败率时还剩 87%），但代价写得很清楚：期望质量从 91.2 掉到 72.8，而且这 13% 的「全挂」是加层救不回来的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 372" className="demo-svg" role="img" aria-label="四级降级链的流量衰减">
          <defs>
            <clipPath id="fb-clip"><rect x="2" y="2" width="876" height="368" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fb-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">每一层只接住上一层漏下来的那部分</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">横条长度 = 有多少比例的请求走到了这一级；假设各层独立失败，单层失败率 {p}%</text>

            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={X0 + (v / 100) * (X1 - X0)} y1="62" x2={X0 + (v / 100) * (X1 - X0)} y2="286" stroke="#f1f5f9" />
                <text x={X0 + (v / 100) * (X1 - X0)} y="300" textAnchor="middle" fontSize="6.1" fill="#94a3b8">{v}%</text>
              </g>
            ))}

            {CHAIN.map((s, i) => {
              const y = 70 + i * 42;
              const w = Math.max(2, reach[i] * (X1 - X0));
              return (
                <g key={s.k}>
                  <text x="40" y={y + 11} fontSize="6.6" fontWeight="700" fill="#0f172a">{s.k}</text>
                  <text x="40" y={y + 23} fontSize="5.6" fill="#94a3b8">{s.sub} · Q{s.q} · ¥{s.c}</text>
                  <rect x={X0} y={y} width={w} height="26" rx="4" fill={s.col} opacity="0.9" />
                  <text x={X0 + w + 6} y={y + 17} fontSize="6.3" fontWeight="700" fill={s.col}>
                    {(reach[i] * 100).toFixed(reach[i] < 0.1 ? 2 : 1)}%
                  </text>
                </g>
              );
            })}

            {/* 全挂 */}
            <g>
              <text x="40" y="252" fontSize="6.6" fontWeight="700" fill="#b91c1c">四级全挂</text>
              <text x="40" y="264" fontSize="5.6" fill="#94a3b8">用户看到的是「服务繁忙」</text>
              <rect x={X0} y="244" width={Math.max(2, dead * (X1 - X0))} height="26" rx="4" fill="#dc2626" opacity="0.85" />
              <text x={X0 + Math.max(2, dead * (X1 - X0)) + 6} y="261" fontSize="6.3" fontWeight="700" fill="#b91c1c">
                {(dead * 100).toFixed(2)}%
              </text>
            </g>

            {/* 右栏 */}
            <rect x="664" y="60" width="178" height="104" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="676" y="76" fontSize="6" fill="#94a3b8">用户拿到回答的比例</text>
            <text x="676" y="100" fontSize="17" fontWeight="700" fill={ok > 0.99 ? '#059669' : '#0f172a'}>{(ok * 100).toFixed(2)}</text>
            <text x="742" y="100" fontSize="6.4" fill="#94a3b8">%</text>
            <text x="676" y="118" fontSize="6.1" fill="#64748b">期望成本 ¥{cost.toFixed(4)} / 次</text>
            <text x="676" y="133" fontSize="6.1" fill="#64748b">期望质量 {quality.toFixed(1)} / 91.2</text>
            <text x="676" y="150" fontSize="6.1" fill="#b91c1c">质量损失 {(91.2 - quality).toFixed(1)} 点</text>

            <rect x="664" y="172" width="178" height="70" rx="8" fill="#fffbeb" stroke="#fde68a" />
            <text x="676" y="188" fontSize="6" fontWeight="700" fill="#92400e">重试是另一回事</text>
            <text x="676" y="203" fontSize="5.7" fill="#78350f">每层重试 2 次，故障时</text>
            <text x="676" y="216" fontSize="5.7" fill="#78350f">负载放大 {retryLoad.toFixed(2)} 倍</text>
            <text x="676" y="232" fontSize="5.6" fill="#92400e">降级链不放大负载，重试放大</text>

            <rect x="40" y="310" width="800" height="44" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="310" width="4" height="44" rx="2" fill="#0ea5e9" />
            <text x="56" y="327" fontSize="6.6" fontWeight="700" fill="#0f172a">但这个模型假设各层独立失败 —— 真实故障大多是同源的</text>
            <text x="56" y="342" fontSize="6.1" fill="#475569">供应商整体宕机时 p 不是 30% 而是 100%，四级会一起挂。所以降级链的第四级必须是「不依赖任何模型」的规则或静态话术。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>单层失败率</span>
        <input
          type="range"
          min="1"
          max="60"
          step="1"
          value={p}
          onChange={(e) => setP(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="单层失败率"
        />
        <span className="demo-readout">{p}%</span>
        <button type="button" className="demo-btn" onClick={() => setP(5)}>正常 5%</button>
        <button type="button" className="demo-btn" onClick={() => setP(60)}>故障 60%</button>
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>全挂 {(dead * 100).toFixed(2)}%</span>
      </div>

      <div className="demo-legend">
        {CHAIN.map((s) => (
          <span key={s.k}><i style={{ background: s.col }} />{s.k}</span>
        ))}
        <span>红色 = 四级全挂</span>
      </div>
    </div>
  );
};

export default Fallbackchain;
