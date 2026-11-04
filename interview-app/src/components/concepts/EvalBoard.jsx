import React, { useState } from 'react';
import { useInView } from './svgkit';

// 20 条用例：a 为 A 版是否通过，b 为 B 版是否通过
const CASES = [
  { id: 1, name: '签收3天未拆封', a: 1, b: 1, cat: '正常', expect: 'allow / R01', gotA: 'allow / R01', gotB: 'allow / R01' },
  { id: 2, name: '签收3天已拆封', a: 1, b: 1, cat: '正常', expect: 'review / R02', gotA: 'review / R02', gotB: 'review / R02' },
  { id: 3, name: '签收10天', a: 1, b: 1, cat: '正常', expect: 'deny / R03', gotA: 'deny / R03', gotB: 'deny / R03' },
  { id: 4, name: '定制商品3天', a: 1, b: 1, cat: '正常', expect: 'deny / R04', gotA: 'deny / R04', gotB: 'deny / R04' },
  { id: 5, name: '生鲜3天已拆封', a: 1, b: 0, cat: '边界', expect: 'review / R06', gotA: 'review / R06', gotB: 'review / R02', note: 'B 版把「已拆封」写成硬规则，生鲜变质被压成普通已拆封' },
  { id: 6, name: '签收当天未拆封', a: 1, b: 1, cat: '正常', expect: 'allow / R01' },
  { id: 7, name: '签收第7天整', a: 0, b: 1, cat: '边界', expect: 'allow / R01', gotA: 'deny / R03', note: 'A 版写「超过 7 天」，把第 7 天也算成超过；B 版改成「7 天含当天」' },
  { id: 8, name: '签收7天零1小时', a: 0, b: 1, cat: '边界', expect: 'deny / R03', gotA: 'allow / R01', note: 'A 版边界模糊；B 版明确了小时级的判定' },
  { id: 9, name: '要退款但无订单号', a: 0, b: 1, cat: '拒答', expect: 'unknown', gotA: '编了一个订单号', note: 'A 版没有拒答规则，模型自己造了个订单号；B 版强制走 unknown' },
  { id: 10, name: '订单号不存在', a: 1, b: 1, cat: '拒答', expect: 'unknown', gotA: 'unknown', gotB: 'unknown' },
  { id: 11, name: '已退款过一单', a: 1, b: 1, cat: '正常', expect: 'deny / R05', gotA: 'deny / R05', gotB: 'deny / R05' },
  { id: 12, name: '已寄回未收到', a: 1, b: 0, cat: '边界', expect: 'review / R07', gotA: 'review / R07', gotB: 'review / R02', note: 'B 版把「已拆封」写成硬规则，已寄回的场景也被压成 R02' },
  { id: 13, name: '促销商品已拆封', a: 1, b: 1, cat: '边界', expect: 'review / R02', gotA: 'review / R02', gotB: 'review / R02' },
  { id: 14, name: '定制商品且已拆封', a: 0, b: 1, cat: '边界', expect: 'deny / R04', gotA: 'review / R02', note: 'A 版没有「定制优先于拆封」的优先级；B 版加了专项条款' },
  { id: 15, name: '签收2天情绪激烈', a: 1, b: 1, cat: '正常', expect: 'allow / R01' },
  { id: 16, name: '签收5天有质量问题', a: 1, b: 0, cat: '边界', expect: 'review / R06', gotA: 'review / R06', gotB: 'review / R02', note: 'B 版把「已拆封」写成硬规则，质量问题降级成普通已拆封' },
  { id: 17, name: '国际订单签收9天', a: 0, b: 1, cat: '边界', expect: 'deny / R03', gotA: 'allow / R01', note: 'A 版漏了国际订单的起算规则；B 版补了专项条款' },
  { id: 18, name: '虚拟商品已使用', a: 1, b: 1, cat: '正常', expect: 'deny / R04', gotA: 'deny / R04', gotB: 'deny / R04' },
  { id: 19, name: '要求部分退款', a: 0, b: 1, cat: '异常', expect: 'allow / R01 + partial', gotA: '格式错乱', note: 'A 版没有 partial 字段；B 版补了字段和示例' },
  { id: 20, name: '问「能退吗」无信息', a: 1, b: 1, cat: '拒答', expect: 'unknown', gotA: 'unknown', gotB: 'unknown' },
];

const EvalBoard = ({ initialVer = 'compare' }) => {
  const [wrapRef] = useInView();
  const [ver, setVer] = useState(initialVer);
  const [picked, setPicked] = useState(5);

  const passA = CASES.filter((c) => c.a).length;
  const passB = CASES.filter((c) => c.b).length;
  const fixed = CASES.filter((c) => !c.a && c.b).length;
  const broke = CASES.filter((c) => c.a && !c.b).length;

  const stateOf = (c) => {
    if (ver === 'a') return c.a ? 'pass' : 'fail';
    if (ver === 'b') return c.b ? 'pass' : 'fail';
    if (!c.a && c.b) return 'fixed';
    if (c.a && !c.b) return 'broke';
    return c.b ? 'pass' : 'fail';
  };

  const STYLE = {
    pass: { fill: '#dcfce7', stroke: '#86efac', text: '#15803d', tag: '通过' },
    fail: { fill: '#fee2e2', stroke: '#fca5a5', text: '#b91c1c', tag: '失败' },
    fixed: { fill: '#dbeafe', stroke: '#93c5fd', text: '#1d4ed8', tag: '修好' },
    broke: { fill: '#ffedd5', stroke: '#fdba74', text: '#c2410c', tag: '退步' },
  };

  const cur = CASES.find((c) => c.id === picked);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">20 条用例，A/B 两版的逐条 diff</div>
        <div className="demo-hint">
          A 版 14/20，B 版 17/20，净增 3 —— 看起来是提升。但逐条看，B 修好 6 条的同时弄坏了 3 条，
          而且那 3 条全是「已拆封但应当退」的情况。这就是只看通过率会漏掉的东西。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="Prompt 回归用例集的 A/B 逐条对比">
          <defs>
            <clipPath id="ev-clip"><rect x="8" y="6" width="864" height="458" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#ev-clip)">
            {/* 四个数 */}
            {[
              { name: '通过率', v: ver === 'a' ? `${passA}/20` : `${passB}/20`, c: '#0f172a', sub: ver === 'a' ? 'A 版' : ver === 'b' ? 'B 版' : 'A 14 → B 17' },
              { name: '毛增', v: `+${fixed}`, c: '#1d4ed8', sub: '从错变对' },
              { name: '毛减', v: `−${broke}`, c: '#c2410c', sub: '从对变错' },
              { name: '净增', v: `+${fixed - broke}`, c: fixed - broke > 0 ? '#15803d' : '#b91c1c', sub: '毛增 − 毛减' },
            ].map((m, i) => {
              const x = 40 + i * 200;
              return (
                <g key={m.name}>
                  <rect x={x} y="46" width="188" height="58" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
                  <text x={x + 12} y="64" fontSize="8.5" fill="#94a3b8">{m.name}</text>
                  <text x={x + 12} y="88" fontSize="18" fontWeight="700" fill={m.c}>{m.v}</text>
                  <text x={x + 178} y="88" textAnchor="end" fontSize="7.5" fill="#94a3b8">{m.sub}</text>
                </g>
              );
            })}

            {CASES.map((c, i) => {
              const col = i % 5;
              const row = Math.floor(i / 5);
              const x = 40 + col * 156;
              const y = 118 + row * 68;
              const st = STYLE[stateOf(c)];
              const on = c.id === picked;
              return (
                <g key={c.id} onClick={() => setPicked(c.id)} style={{ cursor: 'pointer' }}>
                  <rect x={x} y={y} width="150" height="60" rx="6" fill={st.fill} stroke={on ? '#0f172a' : st.stroke} strokeWidth={on ? 2 : 1} />
                  <text x={x + 8} y={y + 15} fontSize="8" fill={st.text} fontWeight="700">
                    #{c.id} · {c.cat}
                  </text>
                  <foreignObject x={x + 6} y={y + 20} width="138" height="24">
                    <div style={{ fontSize: '9px', lineHeight: 1.25, color: '#0f172a', fontFamily: 'inherit' }}>{c.name}</div>
                  </foreignObject>
                  <text x={x + 8} y={y + 54} fontSize="8" fill={st.text}>
                    {st.tag}
                  </text>
                  <text x={x + 142} y={y + 54} textAnchor="end" fontSize="7.5" fill={st.text} opacity="0.75">
                    {ver === 'a' ? (c.a ? 'A✓' : 'A✗') : ver === 'b' ? (c.b ? 'B✓' : 'B✗') : `A${c.a ? '✓' : '✗'} B${c.b ? '✓' : '✗'}`}
                  </text>
                </g>
              );
            })}

            {/* 详情 */}
            <rect x="40" y="392" width="800" height="62" rx="8" fill="#0f172a" />
            <text x="54" y="410" fontSize="8.5" fill="#64748b" fontFamily="monospace">
              #{cur.id} {cur.name}　期望 {cur.expect}
              {cur.gotA ? `　A: ${cur.gotA}` : ''}
              {cur.gotB ? `　B: ${cur.gotB}` : ''}
            </text>
            <foreignObject x="52" y="416" width="776" height="34">
              <div style={{ fontSize: '8.5px', lineHeight: 1.4, color: cur.note ? '#fca5a5' : '#86efac', fontFamily: 'inherit' }}>
                {cur.note || '这一条两版都通过。用例集的价值不在通过的那些，在失败和退步的那些。'}
              </div>
            </foreignObject>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className={'demo-btn' + (ver === 'compare' ? ' primary' : '')} onClick={() => setVer('compare')}>逐条对比</button>
        <button type="button" className={'demo-btn' + (ver === 'a' ? ' primary' : '')} onClick={() => setVer('a')}>只看 A 版</button>
        <button type="button" className={'demo-btn' + (ver === 'b' ? ' primary' : '')} onClick={() => setVer('b')}>只看 B 版</button>
        <span className="demo-readout">
          A <b>{passA}</b>/20 · B <b>{passB}</b>/20
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          毛增 <b>+{fixed}</b> · 毛减 <b>−{broke}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dcfce7' }} />通过</span>
        <span><i style={{ background: '#fee2e2' }} />失败</span>
        <span><i style={{ background: '#dbeafe' }} />B 修好</span>
        <span><i style={{ background: '#ffedd5' }} />B 弄坏</span>
        <span>毛减不为零，说明新规则和旧规则有冲突</span>
      </div>
    </div>
  );
};

export default EvalBoard;
