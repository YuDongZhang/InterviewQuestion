import React, { useMemo, useState } from 'react';
import { useInView } from './svgkit';

// 一个手工摆出来的二维「词向量」空间。真实向量是 768 维，这里压到 2 维只为看清楚：
// 方向 = 语义，长度 = 这个词有多「重」（高频词往往向量更长）。
const WORDS = [
  { w: '猫', x: 0.82, y: 0.02, g: 0 },
  { w: '狗', x: 0.78, y: 0.19, g: 0 },
  { w: '马', x: 0.95, y: 0.28, g: 0 },
  { w: '鸟', x: 0.4, y: 0.3, g: 0 },
  { w: '苹果', x: 0.1, y: 0.92, g: 1 },
  { w: '香蕉', x: 0.3, y: 1.0, g: 1 },
  { w: '葡萄', x: -0.12, y: 0.84, g: 1 },
  { w: '桃', x: 0.26, y: 0.66, g: 1 },
  { w: '中国', x: -0.78, y: 0.32, g: 2 },
  { w: '日本', x: -0.66, y: 0.52, g: 2 },
  { w: '法国', x: -0.88, y: 0.56, g: 2 },
  { w: '埃及', x: -0.52, y: 0.76, g: 2 },
  { w: 'python', x: -0.62, y: -0.98, g: 3 },
  { w: 'GPU', x: -0.42, y: -0.66, g: 3 },
  { w: '芯片', x: -0.3, y: -0.84, g: 3 },
  { w: '机器人', x: -0.66, y: -0.58, g: 3 },
];

const GROUPS = [
  { name: '动物', color: '#0f766e' },
  { name: '水果', color: '#b45309' },
  { name: '国家', color: '#7c3aed' },
  { name: '科技', color: '#1d4ed8' },
];

const CX = 272;
const CY = 272;
const R = 196;
const LIM = 1.2;
const sx = (x) => CX + (x / LIM) * R;
const sy = (y) => CY - (y / LIM) * R;

const norm = (a) => Math.hypot(a.x, a.y) || 1;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cos = (a, b) => dot(a, b) / (norm(a) * norm(b));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const EmbedSpace = ({ initialWord = '猫' }) => {
  const [pick, setPick] = useState(initialWord);
  const [byDot, setByDot] = useState(false);
  const [wrapRef] = useInView();

  const q = WORDS.find((v) => v.w === pick) || WORDS[0];

  const ranked = useMemo(() => {
    return WORDS.filter((v) => v.w !== q.w)
      .map((v) => ({ ...v, c: cos(q, v), d: dot(q, v), e: dist(q, v) }))
      .sort((a, b) => (byDot ? b.d - a.d : b.c - a.c));
  }, [q, byDot]);

  const top = ranked.slice(0, 8);
  const topSet = new Set(top.slice(0, 4).map((v) => v.w));

  // 查询词与第 1 名之间的夹角扇形
  const lead = ranked[0];
  const a0 = Math.atan2(-(q.y), q.x);
  const a1 = Math.atan2(-(lead.y), lead.x);
  const arc = () => {
    const r = 52;
    const p0 = [sx(0) + r * Math.cos(a0), sy(0) + r * Math.sin(a0)];
    const p1 = [sx(0) + r * Math.cos(a1), sy(0) + r * Math.sin(a1)];
    const delta = Math.abs(a1 - a0) > Math.PI ? -1 : 1;
    return `M${p0[0]},${p0[1]} A${r},${r} 0 0 ${delta > 0 ? 1 : 0} ${p1[0]},${p1[1]}`;
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">语义空间：方向管「像不像」，长度管「有多重」</div>
        <div className="demo-hint">
          点任意一个词当查询。四个语义簇（动物、水果、国家、科技）本来就各自成团。
          然后切到「按内积排序」—— 同一个查询，名次变了，因为内积还把向量的长度算进去。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 560" className="demo-svg" role="img" aria-label="二维词向量空间与余弦相似度排序">
          <defs>
            <clipPath id="embed-plot">
              <rect x="36" y="36" width="472" height="472" rx="12" />
            </clipPath>
          </defs>

          {/* 同心圆刻度：0.4 / 0.8 / 1.2 */}
          {[0.4, 0.8, 1.2].map((r) => (
            <circle
              key={r}
              cx={sx(0)}
              cy={sy(0)}
              r={(r / LIM) * R}
              fill="none"
              stroke="#e6ebf2"
              strokeDasharray="3 5"
            />
          ))}
          <line x1={36} y1={sy(0)} x2={508} y2={sy(0)} stroke="#e6ebf2" />
          <line x1={sx(0)} y1={36} x2={sx(0)} y2={508} stroke="#e6ebf2" />

          <g clipPath="url(#embed-plot)">
            {/* 四个语义簇的淡色底盘 */}
            {GROUPS.map((g, gi) => {
              const members = WORDS.filter((v) => v.g === gi);
              const ax = members.reduce((s, v) => s + v.x, 0) / members.length;
              const ay = members.reduce((s, v) => s + v.y, 0) / members.length;
              const rr = Math.max(...members.map((v) => Math.hypot(v.x - ax, v.y - ay))) + 0.17;
              return (
                <circle
                  key={g.name}
                  cx={sx(ax)}
                  cy={sy(ay)}
                  r={(rr / LIM) * R}
                  fill={g.color}
                  fillOpacity="0.06"
                  stroke={g.color}
                  strokeOpacity="0.18"
                />
              );
            })}

            {/* 夹角扇形：查询词与第一名之间 */}
            <path d={arc()} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="2 3" />

            {/* 查询箭头 */}
            <line
              x1={sx(0)}
              y1={sy(0)}
              x2={sx(q.x)}
              y2={sy(q.y)}
              stroke={GROUPS[q.g].color}
              strokeWidth="2.4"
            />
            {/* 第一名连线 */}
            <line
              x1={sx(0)}
              y1={sy(0)}
              x2={sx(lead.x)}
              y2={sy(lead.y)}
              stroke={GROUPS[lead.g].color}
              strokeWidth="1.4"
              strokeDasharray="5 3"
              strokeOpacity="0.75"
            />

            {/* 词点 */}
            {WORDS.map((v) => {
              const on = v.w === q.w;
              const active = topSet.has(v.w);
              const c = GROUPS[v.g].color;
              return (
                <g key={v.w} style={{ cursor: 'pointer' }} onClick={() => setPick(v.w)}>
                  <circle cx={sx(v.x)} cy={sy(v.y)} r="12" fill="transparent" />
                  <circle
                    cx={sx(v.x)}
                    cy={sy(v.y)}
                    r={on ? 6.5 : 4.2}
                    fill={on ? c : '#fff'}
                    stroke={c}
                    strokeWidth={on ? 2.6 : 1.8}
                    opacity={on || active ? 1 : 0.42}
                  />
                  <text
                    x={on ? sx(v.x) + 10 : v.x >= 0 ? sx(v.x) - 9 : sx(v.x) + 9}
                    y={sy(v.y) + 3.6}
                    textAnchor={on ? 'start' : v.x >= 0 ? 'end' : 'start'}
                    fontSize="11"
                    fontWeight={on ? 700 : 500}
                    fill={on ? c : '#475569'}
                    opacity={on || active ? 1 : 0.5}
                    stroke="#fff"
                    strokeWidth="3"
                    paintOrder="stroke"
                    style={{ userSelect: 'none' }}
                  >
                    {v.w}
                  </text>
                </g>
              );
            })}
          </g>

          {/* 画布内的说明 */}
          <text x="44" y="524" fontSize="10.5" fill="#94a3b8">
            圆圈半径 0.4 / 0.8 / 1.2，只是刻度；真正决定「谁像谁」的是两个箭头之间的夹角
          </text>

          {/* 右侧面板 */}
          <g>
            <rect x="520" y="36" width="336" height="472" rx="12" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="540" y="64" fontSize="12.5" fontWeight="700" fill="#0f172a">
              查询词
            </text>
            <text x="596" y="64.5" fontSize="15" fontWeight="700" fill={GROUPS[q.g].color}>
              {q.w}
            </text>
            <text x="540" y="86" fontSize="10" fill="#94a3b8">
              长度 {norm(q).toFixed(2)}　方向 {((Math.atan2(q.y, q.x) * 180) / Math.PI).toFixed(0)}°
            </text>

            {/* 切换排序 */}
            <g style={{ cursor: 'pointer' }} onClick={() => setByDot((v) => !v)}>
              <rect
                x="540"
                y="98"
                width="148"
                height="26"
                rx="13"
                fill={byDot ? '#1d4ed8' : '#fff'}
                stroke={byDot ? '#1d4ed8' : '#cbd5e1'}
              />
              <text x="614" y="115" textAnchor="middle" fontSize="11" fontWeight="600" fill={byDot ? '#fff' : '#475569'}>
                {byDot ? '按内积排序' : '按余弦排序'}
              </text>
            </g>
            <text x="700" y="115" fontSize="9.5" fill="#94a3b8">
              点一下换个尺子
            </text>

            {/* 表头 */}
            <line x1="540" y1="136" x2="836" y2="136" stroke="#e2e8f0" />
            <text x="548" y="152" fontSize="9" fill="#94a3b8">#</text>
            <text x="572" y="152" fontSize="9" fill="#94a3b8">词</text>
            <text x="676" y="152" textAnchor="end" fontSize="9" fill="#94a3b8" fontWeight={byDot ? 400 : 700}>
              余弦
            </text>
            <text x="744" y="152" textAnchor="end" fontSize="9" fill="#94a3b8" fontWeight={byDot ? 700 : 400}>
              内积
            </text>
            <text x="820" y="152" textAnchor="end" fontSize="9" fill="#94a3b8">欧氏</text>

            {top.map((v, i) => {
              const moved = byDot && i < 3;
              return (
                <g key={v.w} style={{ cursor: 'pointer' }} onClick={() => setPick(v.w)}>
                  <rect x="536" y={160 + i * 40} width="304" height="34" rx="7" fill={i === 0 ? '#eff6ff' : 'transparent'} />
                  <text x="548" y={181 + i * 40} fontSize="11" fontWeight="700" fill={i === 0 ? '#1d4ed8' : '#94a3b8'}>
                    {i + 1}
                  </text>
                  <text x="572" y={181 + i * 40} fontSize="12" fontWeight={i === 0 ? 700 : 500} fill={GROUPS[v.g].color}>
                    {v.w}
                  </text>
                  <text
                    x="676"
                    y={181 + i * 40}
                    textAnchor="end"
                    fontSize="11"
                    fill={byDot ? '#94a3b8' : '#0f172a'}
                    fontWeight={byDot ? 400 : 600}
                  >
                    {v.c.toFixed(3)}
                  </text>
                  <text
                    x="744"
                    y={181 + i * 40}
                    textAnchor="end"
                    fontSize="11"
                    fill={byDot ? '#0f172a' : '#94a3b8'}
                    fontWeight={byDot ? 600 : 400}
                  >
                    {v.d.toFixed(3)}
                  </text>
                  <text x="820" y={181 + i * 40} textAnchor="end" fontSize="11" fill="#94a3b8">
                    {v.e.toFixed(2)}
                  </text>
                  {moved ? (
                    <text x="832" y={181 + i * 40} textAnchor="end" fontSize="9" fill="#e11d48">
                      ↑
                    </text>
                  ) : null}
                </g>
              );
            })}

            <line x1="540" y1="486" x2="836" y2="486" stroke="#e2e8f0" />
            <text x="540" y="500" fontSize="9.5" fill="#475569">
              余弦 {byDot ? '被晾在一边' : '称王'}：{byDot ? '长向量光是长就能排上前' : '只看夹角，不看长度'}
            </text>
          </g>
        </svg>
      </div>
      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => setByDot((v) => !v)}>
          换成{byDot ? '余弦' : '内积'}排序
        </button>
        <button type="button" className="demo-btn" onClick={() => setPick('猫')}>
          回到「猫」
        </button>
        <span className="demo-readout">
          查询 <b>{q.w}</b> · 第一名 <b>{lead.w}</b> · 夹角 <b>{((Math.acos(Math.min(1, cos(q, lead))) * 180) / Math.PI).toFixed(0)}°</b>
        </span>
      </div>

      <div className="demo-legend">
        {GROUPS.map((g) => (
          <span key={g.name}><i style={{ background: g.color }} />{g.name}</span>
        ))}
        <span>圆点大小表示是否进入前四，颜色表示所属语义簇</span>
      </div>
    </div>
  );
};

export default EmbedSpace;
