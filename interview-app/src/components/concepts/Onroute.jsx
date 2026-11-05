import React, { useState } from 'react';
import { useInView } from './svgkit';

// 端侧 vs 云：交叉点在哪里，以及阈值怎么定
const LOCAL = (n) => 0.35 + n / 18;
const CLOUD = (n) => 1.9 + n / 42;
const CROSS = (() => { const n = 1.55 / (1 / 18 - 1 / 42); return n; })(); // ≈ 48.8

const Onroute = ({ initialTok = 60 }) => {
  const [wrapRef] = useInView();
  const [T, setT] = useState(initialTok);

  const X0 = 116, X1 = 596;
  const Y0 = 300, H = 220;
  const XL = Math.log10(10), XR = Math.log10(500);
  const px = (n) => X0 + ((Math.log10(n) - XL) / (XR - XL)) * (X1 - X0);
  const py = (s) => Y0 - (s / 30) * H;

  // 输出长度分布：对数正态，中位数 28 token；积分区间 5..800 并按总质量归一
  const MU = Math.log(28), SD = 1.0;
  const A = Math.log10(5), B = Math.log10(800);
  const steps = 160;
  let mass = 0, massLocal = 0, wLocal = 0, wCloud = 0;
  for (let k = 0; k < steps; k++) {
    const a = A + ((B - A) * k) / steps;
    const b = A + ((B - A) * (k + 1)) / steps;
    const n = Math.pow(10, (a + b) / 2);
    const z = (Math.log(n) - MU) / SD;
    const dens = (1 / (n * SD * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
    const w = dens * (Math.pow(10, b) - Math.pow(10, a));
    mass += w;
    if (n < T) { massLocal += w; wLocal += w * LOCAL(n); }
    else wCloud += w * CLOUD(n);
  }
  const share = Math.min(99, Math.round((massLocal / mass) * 100));
  const avg = (wLocal + wCloud) / mass;

  const tag = [10, 20, 50, 100, 200, 500];
  const pts = [];
  for (let n = 10; n <= 500; n *= 1.12) pts.push(n);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">端侧只在输出短于 49 token 时更快，超过就输给云端</div>
        <div className="demo-hint">
          端侧首字快（0.35s，不用过网），但吐字只有 18 token/s；云端首字慢 1.5s，之后 42 token/s。拖动分流阈值看本地占比和平均延迟怎么变。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="端侧与云端的延迟交叉点">
          <defs>
            <clipPath id="or-clip"><rect x="2" y="2" width="876" height="396" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#or-clip)">
            <text x="40" y="26" fontSize="8.6" fontWeight="700" fill="#0f172a">同一句话，端侧跑和云跑：延迟随输出长度怎么变（秒）</text>
            <text x="40" y="42" fontSize="6.5" fill="#94a3b8">横轴对数刻度。交叉点在 49 token —— 左边端侧赢，右边云端赢，赢的量都不一样</text>

            {[0, 6, 12, 18, 24, 30].map((v) => (
              <g key={v}>
                <line x1="104" y1={py(v)} x2="600" y2={py(v)} stroke="#f1f5f9" />
                <text x="98" y={py(v) + 2.5} textAnchor="end" fontSize="6.1" fill="#94a3b8">{v}</text>
              </g>
            ))}
            {tag.map((n) => (
              <text key={n} x={px(n)} y={Y0 + 15} textAnchor="middle" fontSize="6" fill="#94a3b8">{n}</text>
            ))}
            <text x="350" y={Y0 + 44} textAnchor="middle" fontSize="6" fill="#94a3b8">输出 token 数（对数轴）</text>

            <polyline points={pts.map((n) => `${px(n)},${py(LOCAL(n))}`).join(' ')} fill="none" stroke="#7c3aed" strokeWidth="2" />
            <polyline points={pts.map((n) => `${px(n)},${py(CLOUD(n))}`).join(' ')} fill="none" stroke="#0ea5e9" strokeWidth="2" />

            {/* 交叉点 */}
            <line x1={px(CROSS)} y1={py(LOCAL(CROSS))} x2={px(CROSS)} y2={Y0} stroke="#94a3b8" strokeDasharray="3 3" />
            <circle cx={px(CROSS)} cy={py(LOCAL(CROSS))} r="3.6" fill="#ffffff" stroke="#dc2626" strokeWidth="1.8" />
            <text x={px(CROSS) + 7} y={py(LOCAL(CROSS)) - 8} fontSize="6.3" fontWeight="700" fill="#dc2626">交叉点 {Math.round(CROSS)} token</text>

            {/* 阈值线 */}
            <line x1={px(T)} y1="64" x2={px(T)} y2={Y0} stroke="#059669" strokeWidth="1.4" />
            <rect x={px(T) - 44} y="56" width="88" height="15" rx="4" fill="#ecfdf5" stroke="#a7f3d0" />
            <text x={px(T)} y="66.5" textAnchor="middle" fontSize="5.9" fontWeight="700" fill="#047857">阈值 {T} token</text>
            <text x={px(T)} y={Y0 + 26} textAnchor="middle" fontSize="5.6" fill="#047857">{T < CROSS ? '端侧更快' : '这一段端侧更慢'}</text>

            <text x={px(14)} y={py(LOCAL(14)) + 14} fontSize="6" fontWeight="700" fill="#7c3aed">端侧 0.35s 首字</text>
            <text x={px(360)} y={py(CLOUD(360)) + 14} fontSize="6" fontWeight="700" fill="#0ea5e9" stroke="#ffffff" strokeWidth="2.2" paintOrder="stroke">云端 1.9s 起步</text>

            <rect x="620" y="76" width="220" height="112" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="632" y="92" fontSize="6" fill="#94a3b8">阈值 {T} token 时</text>
            <text x="632" y="114" fontSize="15" fontWeight="700" fill="#047857">{share}%</text>
            <text x="686" y="114" fontSize="6.2" fill="#64748b">请求走端侧</text>
            <text x="632" y="132" fontSize="6.1" fill="#475569">平均延迟 {avg.toFixed(2)}s（按输出长度分布加权）</text>
            <text x="632" y="147" fontSize="6.1" fill="#475569">云端调用 {100 - share}%，每 100 万次省</text>
            <text x="632" y="161" fontSize="6.1" fill="#475569">¥{(share * 0.012).toFixed(0)} 的 API 钱</text>
            <text x="632" y="178" fontSize="5.9" fill={T <= CROSS ? '#059669' : '#b45309'}>
              {T <= CROSS ? '每个走端侧的请求都真的更快' : '有请求被分流到更慢的一端'}
            </text>

            <rect x="620" y="200" width="220" height="100" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="632" y="216" fontSize="6" fontWeight="700" fill="#0f172a">端侧真正赢的三件事</text>
            <text x="632" y="232" fontSize="5.8" fill="#475569">① 弱网和离线：地铁里也能用</text>
            <text x="632" y="246" fontSize="5.8" fill="#475569">② 隐私：原文不出设备</text>
            <text x="632" y="260" fontSize="5.8" fill="#475569">③ 边际成本为零（但更费电：</text>
            <text x="632" y="272" fontSize="5.8" fill="#475569">　　30 token 6.7J vs 云端 4.7J）</text>
            <text x="632" y="290" fontSize="5.8" fill="#dc2626">吞吐从来不是端侧的卖点</text>

            <rect x="40" y="344" width="800" height="40" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <rect x="40" y="344" width="4" height="40" rx="2" fill="#059669" />
            <text x="56" y="360" fontSize="6.8" fontWeight="700" fill="#0f172a">混合调度的判断条件要写两个：预期输出长度 + 置信度，只写一个都会翻车</text>
            <text x="56" y="374" fontSize="6.1" fill="#475569">只看置信度不看长度：一个自信的长答案会被塞给端侧，用户等 22 秒。两个都看，才既有 76% 的本地率又不掉体验。</text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>分流阈值</span>
        <input
          type="range"
          min="20"
          max="200"
          step="5"
          value={T}
          onChange={(e) => setT(Number(e.target.value))}
          style={{ width: 150 }}
          aria-label="端侧分流阈值"
        />
        <span className="demo-readout">{T} token</span>
        <span className="demo-readout" style={{ marginLeft: 'auto', color: T > CROSS ? '#b45309' : undefined }}>
          本地 {share}% · 平均 {avg.toFixed(2)}s
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#7c3aed' }} />端侧 int4（0.35s + n/18）</span>
        <span><i style={{ background: '#0ea5e9' }} />云端（1.9s + n/42）</span>
        <span>交叉点 ≈ 49 token</span>
      </div>
    </div>
  );
};

export default Onroute;
