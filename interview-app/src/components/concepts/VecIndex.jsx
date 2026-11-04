import React, { useState } from 'react';
import { useInView } from './svgkit';

const STEPS = [5000, 30000, 100000, 300000, 1000000, 10000000];
const DIMS = [1024, 1536];

const GFLOPS = 20e9; // 单核有效算力，偏保守

const bruteMs = (n, d) => (n * d * 2) / GFLOPS * 1000;
const hnswMs = (n) => 1.0 + 1.0 * Math.log10(n / 1000);
const memMB = (n, d) => (n * d * 4) / 1048576;

// 对数坐标
const X0 = 78;
const X1 = 548;
const Y0 = 60;
const Y1 = 296;
const lx = (n) => X0 + ((Math.log10(n) - Math.log10(3000)) / (Math.log10(2e7) - Math.log10(3000))) * (X1 - X0);
const ly = (ms) => Y1 - ((Math.log10(Math.max(0.1, ms)) - Math.log10(0.1)) / 4) * (Y1 - Y0);

const fmtMs = (v) => (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v));

const VecIndex = ({ initialN = 30000, initialDim = 1024 }) => {
  const [wrapRef] = useInView();
  const [n, setN] = useState(initialN);
  const [dim, setDim] = useState(initialDim);

  const bms = bruteMs(n, dim);
  const hms = hnswMs(n);
  const mem = memMB(n, dim);
  const verdict = n <= 300000 ? 'brute' : n <= 1000000 ? 'mid' : 'hnsw';

  // 曲线采样
  const samples = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const nn = 10 ** (Math.log10(3000) + t * (Math.log10(2e7) - Math.log10(3000)));
    samples.push({ n: nn, b: bruteMs(nn, dim), h: hnswMs(nn) });
  }
  const path = (key) => samples.map((s, i) => `${i ? 'L' : 'M'}${lx(s.n).toFixed(1)},${ly(s[key]).toFixed(1)}`).join(' ');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">延迟随规模的曲线：三万块暴力只要 3ms</div>
        <div className="demo-hint">
          双对数坐标。暴力检索是斜线（延迟和块数成正比），HNSW 几乎是平的（对数增长）。两条线在 50 万块附近交叉 ——
          在交叉点之前，索引带来的复杂度换不到任何东西。切到 1536 维，两条线的位置都会上移 50%，因为算力和内存都是按维度线性涨的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="暴力检索与 HNSW 的延迟随规模变化">
          <defs>
            <clipPath id="vi-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#vi-clip)">
            {/* 网格 */}
            {[0.1, 1, 10, 100, 1000].map((ms) => (
              <g key={ms}>
                <line x1={X0} y1={ly(ms)} x2={X1} y2={ly(ms)} stroke="#e2e8f0" strokeDasharray={ms === 1 ? '' : '3 3'} />
                <text x={X0 - 8} y={ly(ms) + 3} textAnchor="end" fontSize="7.5" fill="#94a3b8">
                  {ms < 1 ? `${ms}ms` : `${ms}`}
                </text>
              </g>
            ))}
            {[5000, 30000, 100000, 1000000, 10000000].map((v) => (
              <g key={v}>
                <line x1={lx(v)} y1={Y0} x2={lx(v)} y2={Y1} stroke="#e2e8f0" strokeDasharray="3 3" />
                <text x={lx(v)} y={Y1 + 16} textAnchor="middle" fontSize="7.5" fill="#94a3b8">
                  {v >= 10000 ? `${v / 10000}万` : v >= 1000 ? `${v / 1000}k` : v}
                </text>
              </g>
            ))}
            <text x={(X0 + X1) / 2} y={Y1 + 32} textAnchor="middle" fontSize="8" fill="#64748b">块数</text>
            <text x={X0 - 46} y={Y0 - 8} fontSize="8" fill="#64748b">毫秒</text>

            {/* 坐标轴 */}
            <line x1={X0} y1={Y0 - 6} x2={X0} y2={Y1} stroke="#cbd5e1" />
            <line x1={X0} y1={Y1} x2={X1 + 12} y2={Y1} stroke="#cbd5e1" />

            {/* 曲线 */}
            <path d={path('b')} fill="none" stroke="#be123c" strokeWidth="2.2" />
            <path d={path('h')} fill="none" stroke="#1d4ed8" strokeWidth="2.2" />

            {/* 交叉点 */}
            <circle cx={lx(500000)} cy={ly(bruteMs(500000, dim))} r="4" fill="none" stroke="#f59e0b" strokeWidth="2" />
            <text x={lx(500000) - 10} y={ly(bruteMs(500000, dim)) - 10} textAnchor="end" fontSize="7.5" fill="#b45309">交叉点 ~50 万</text>

            {/* 当前点 */}
            <circle cx={lx(n)} cy={ly(bms)} r="5" fill="#be123c" stroke="#fff" strokeWidth="1.5" />
            <circle cx={lx(n)} cy={ly(hms)} r="5" fill="#1d4ed8" stroke="#fff" strokeWidth="1.5" />
            <line x1={lx(n)} y1={ly(bms)} x2={lx(n)} y2={ly(hms)} stroke="#cbd5e1" strokeDasharray="2 3" />
            <text x={lx(n) + (lx(n) > 480 ? -10 : 10)} y={ly(bms) - 10} textAnchor={lx(n) > 480 ? "end" : "start"} fontSize="8.5" fontWeight="700" fill="#be123c" stroke="#ffffff" strokeWidth="3" paintOrder="stroke">{fmtMs(bms)}ms</text>
            <text x={lx(n) + (lx(n) > 480 ? -10 : 10)} y={ly(hms) + 18} textAnchor={lx(n) > 480 ? "end" : "start"} fontSize="8.5" fontWeight="700" fill="#1d4ed8" stroke="#ffffff" strokeWidth="3" paintOrder="stroke">{fmtMs(hms)}ms</text>

            {/* 右侧读数 */}
            <rect x="590" y="52" width="250" height="86" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="606" y="70" fontSize="8" fill="#64748b">
              {n.toLocaleString()} 块 × {dim} 维
            </text>
            <text x="606" y="96" fontSize="20" fontWeight="700" fill="#0f172a">{mem.toFixed(0)}</text>
            <text x="664" y="96" fontSize="9" fill="#64748b">MB 向量</text>
            <text x="606" y="118" fontSize="8" fill="#94a3b8">
              {(n * dim).toLocaleString()} 次乘加 / 次查询
            </text>

            <rect x="590" y="150" width="250" height="86" rx="10" fill={verdict === 'brute' ? '#f0fdf4' : verdict === 'hnsw' ? '#fef2f2' : '#fffbeb'} stroke={verdict === 'brute' ? '#bbf7d0' : verdict === 'hnsw' ? '#fecaca' : '#fde68a'} />
            <text x="606" y="170" fontSize="8" fill="#64748b">这个规模该用什么</text>
            <text x="606" y="194" fontSize="12" fontWeight="700" fill={verdict === 'brute' ? '#15803d' : verdict === 'hnsw' ? '#b91c1c' : '#b45309'}>
              {verdict === 'brute' ? '暴力检索' : verdict === 'hnsw' ? 'HNSW / IVF' : '看 QPS 决定'}
            </text>
            <foreignObject x="606" y="202" width="222" height="30">
              <div style={{ fontSize: '7.5px', lineHeight: 1.5, color: '#64748b', fontFamily: 'inherit' }}>
                {verdict === 'brute'
                  ? '精确、零维护、删除即时，延迟在总链路里不可见'
                  : verdict === 'hnsw'
                    ? '全量扫描超 100ms，必须换成近似索引'
                    : '单机暴力还能撑，但要开始算 QPS 和分片了'}
              </div>
            </foreignObject>

            <rect x="590" y="248" width="250" height="60" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="606" y="266" fontSize="8" fill="#1e40af">参考：一次 LLM 生成</text>
            <text x="606" y="288" fontSize="13" fontWeight="700" fill="#1e40af">2000 - 5000 ms</text>
            <text x="606" y="300" fontSize="7.5" fill="#1e40af">检索延迟要和这个数比，不是和 0 比</text>

            <line x1="40" y1="330" x2="840" y2="330" stroke="#e2e8f0" />
            <rect x="40" y="340" width="800" height="30" rx="6" fill="#f8fafc" />
            <text x="54" y="359" fontSize="8.5" fill="#475569">
              {bms < 10
                ? `暴力 ${fmtMs(bms)}ms，占端到端 2 秒的 ${(bms / 2000 * 100).toFixed(1)}% —— 这个开销不值得为它引入一个索引系统。`
                : `暴力 ${fmtMs(bms)}ms，已经能被用户感知；HNSW 能压到 ${fmtMs(hms)}ms，代价是 95-99% 的近似召回。`}
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>块数</span>
        <button
          type="button"
          className="demo-btn"
          onClick={() => setN(STEPS[Math.max(0, STEPS.indexOf(n) - 1)])}
        >
          −
        </button>
        <span className="demo-readout" style={{ minWidth: '4.2rem', textAlign: 'center' }}>
          {n >= 10000 ? `${n / 10000} 万` : n.toLocaleString()}
        </span>
        <button
          type="button"
          className="demo-btn"
          onClick={() => setN(STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(n) + 1)])}
        >
          +
        </button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.6rem' }}>维度</span>
        {DIMS.map((d) => (
          <button key={d} type="button" className={'demo-btn' + (dim === d ? ' primary' : '')} onClick={() => setDim(d)}>
            {d}
          </button>
        ))}
        <span className="demo-readout">
          内存 <b>{mem.toFixed(0)}MB</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          暴力 <b>{fmtMs(bms)}ms</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#be123c' }} />暴力检索（线性）</span>
        <span><i style={{ background: '#1d4ed8' }} />HNSW（近似对数）</span>
        <span><i style={{ background: '#f59e0b' }} />交叉点</span>
      </div>
    </div>
  );
};

export default VecIndex;
