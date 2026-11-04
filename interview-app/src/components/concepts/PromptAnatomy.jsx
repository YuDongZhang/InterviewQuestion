import React, { useState } from 'react';
import { useInView } from './svgkit';

const PARTS = [
  {
    key: 'role',
    name: '角色',
    sub: '语域与知识范围',
    broken: '亲，这单可以退的哦～ 您先别着急哈，我帮您看看呢 😊',
    why: '没有角色约束，语域漂到「热情客服」，和规则引擎的冷输出不符。',
    block: '语域漂移',
  },
  {
    key: 'task',
    name: '任务',
    sub: '一个可执行的动词',
    broken: '这个问题需要综合来看。首先，退款涉及订单状态、商品状态、时间窗口等多个维度，\n建议您结合实际情况判断……（下略 300 字）',
    why: '「判断能否退款」被理解成「谈谈退款这件事」，模型自由发挥。',
    block: '输出发散',
  },
  {
    key: 'context',
    name: '上下文',
    sub: '模型不知道的事实',
    broken: '根据平台通用政策，签收后 30 天内均可无理由退货，本单符合条件。',
    why: '没有给「7 天」这条业务规则，模型用训练数据里的电商常识填空。',
    block: '编造事实',
  },
  {
    key: 'constraint',
    name: '约束',
    sub: '长度、术语、冲突优先级',
    broken: '经综合评估，本单在逆向物流成本与资损风险之间处于可接受区间，\n建议准予退款，同时需关注后续的库存周转效率……（下略 800 字）',
    why: '没限长度也没限术语，输出 800 字还带「逆向物流」「资损」。',
    block: '超长带术语',
  },
  {
    key: 'example',
    name: '示例',
    sub: '格式锚点与边界',
    broken: '| 判定 | 理由码 | 说明 |\n|---|---|---|\n| 允许 | R01 | 签收 3 天未拆封 |',
    why: '没给示例，格式跟着「客服常用 Markdown 表格」走。',
    block: '格式跑偏',
  },
  {
    key: 'format',
    name: '输出格式',
    sub: '下游怎么解析',
    broken: '结论：可以退款，理由码 R01，请知悉。',
    why: '没定义 JSON 契约，输出是给人读的句子，解析器直接崩。',
    block: '解析崩溃',
  },
];

const PromptAnatomy = ({ initialOff = [] }) => {
  const [wrapRef] = useInView();
  const [off, setOff] = useState(initialOff);

  const toggle = (k) => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k]);
  const firstOff = PARTS.find((p) => off.includes(p.key));
  const okCount = PARTS.length - off.length;

  const output = firstOff
    ? firstOff.broken
    : '{"decision":"allow","code":"R01","reason":"签收 3 天且未拆封，符合 7 天无理由"}';

  const lines = output.split('\n');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">六个部件，少一个就换一种坏法</div>
        <div className="demo-hint">
          一份能上线的 Prompt 由六块拼成，每块负责挡住一类失败。点任意一块把它关掉，
          右边立刻变成「缺了这块」的典型输出——六种坏法各不相同，但都能在线上日志里找到。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="Prompt 六部件与缺失后的坏输出">
          <defs>
            <clipPath id="an-clip"><rect x="8" y="6" width="864" height="418" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#an-clip)">
            {PARTS.map((p, i) => {
              const x = 40 + (i % 2) * 178;
              const y = 62 + Math.floor(i / 2) * 96;
              const isOff = off.includes(p.key);
              return (
                <g key={p.key} onClick={() => toggle(p.key)} style={{ cursor: 'pointer' }}>
                  <rect
                    x={x}
                    y={y}
                    width="168"
                    height="82"
                    rx="8"
                    fill={isOff ? '#f8fafc' : '#eff6ff'}
                    stroke={isOff ? '#e2e8f0' : '#93c5fd'}
                    strokeDasharray={isOff ? '4 3' : 'none'}
                    strokeWidth="1.2"
                  />
                  <text x={x + 12} y={y + 24} fontSize="11.5" fontWeight="700" fill={isOff ? '#cbd5e1' : '#1e40af'}>
                    {i + 1}. {p.name}
                  </text>
                  <text x={x + 12} y={y + 42} fontSize="9" fill={isOff ? '#cbd5e1' : '#64748b'}>
                    {p.sub}
                  </text>
                  <text x={x + 12} y={y + 66} fontSize="8.5" fill={isOff ? '#e2e8f0' : '#94a3b8'}>
                    {isOff ? '（已关闭）' : '点击关闭试试'}
                  </text>
                </g>
              );
            })}

            {/* 右侧输出面板 */}
            <rect x="404" y="62" width="436" height="152" rx="10" fill="#0f172a" />
            <text x="420" y="86" fontSize="9" fill="#64748b" fontFamily="monospace">
              {firstOff ? `// 缺「${firstOff.name}」时的实际输出` : '// 六块齐全时的输出'}
            </text>
            {lines.map((ln, i) => (
              <text key={i} x="420" y={112 + i * 17} fontSize="9.5" fill={firstOff ? '#fca5a5' : '#86efac'} fontFamily="monospace">
                {ln.length > 46 ? `${ln.slice(0, 46)}…` : ln}
              </text>
            ))}

            <rect x="404" y="226" width="436" height="62" rx="8" fill={firstOff ? '#fef2f2' : '#f0fdf4'} stroke={firstOff ? '#fecaca' : '#bbf7d0'} />
            <foreignObject x="418" y="234" width="408" height="48">
              <div style={{ fontSize: '9.5px', lineHeight: 1.45, color: firstOff ? '#b91c1c' : '#15803d', fontFamily: 'inherit' }}>
                {firstOff ? firstOff.why : '六块齐全：语域冷、任务明确、有业务规则、限了长度、示例定了形状、输出是合法 JSON。注意这只是形状对，事实对不对仍要校验。'}
              </div>
            </foreignObject>

            <text x="404" y="310" fontSize="9" fill="#94a3b8">每块各挡住一种失败</text>
            {PARTS.map((p, i) => {
              const x = 404 + (i % 2) * 220;
              const y = 330 + Math.floor(i / 2) * 26;
              const isOff = off.includes(p.key);
              return (
                <g key={`map-${p.key}`}>
                  <text x={x} y={y} fontSize="9" fill={isOff ? '#cbd5e1' : '#475569'} fontWeight="600">
                    {p.name}
                  </text>
                  <text x={x + 66} y={y} fontSize="8.5" fill={isOff ? '#e2e8f0' : '#94a3b8'}>
                    → {p.block}
                  </text>
                </g>
              );
            })}

            <line x1="40" y1="340" x2="380" y2="340" stroke="#e2e8f0" />
            <text x="40" y="360" fontSize="9.5" fill="#64748b">
              齐全度 <tspan fontWeight="700" fill={okCount === 6 ? '#0f766e' : '#b45309'}>{okCount}/6</tspan>
            </text>
            <text x="40" y="380" fontSize="9" fill="#94a3b8">
              其中「约束」和「输出格式」合计不到
            </text>
            <text x="40" y="396" fontSize="9" fill="#94a3b8">
              全文 15% 的字数，却决定了 90% 的线上事故
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn" onClick={() => setOff(PARTS.map((p) => p.key))}>全部关掉</button>
        <button type="button" className="demo-btn primary" onClick={() => setOff([])}>全部打开</button>
        <button type="button" className="demo-btn" onClick={() => setOff(['format'])}>只缺输出格式</button>
        <span className="demo-readout">
          缺失部件 <b>{off.length}</b> 个
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          {firstOff ? `当前坏法：${firstOff.name}` : '输出形状稳定'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#93c5fd' }} />已启用</span>
        <span><i style={{ background: '#cbd5e1' }} />已关闭</span>
        <span>六块缺任何一块，输出都会退化</span>
      </div>
    </div>
  );
};

export default PromptAnatomy;
