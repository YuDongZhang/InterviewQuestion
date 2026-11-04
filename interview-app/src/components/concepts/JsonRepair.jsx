import React, { useState } from 'react';
import { useInView } from './svgkit';

const LAYERS = {
  local: { name: '本地可修', color: '#0f766e', bg: '#f0fdfa' },
  retry: { name: '重试可修', color: '#b45309', bg: '#fffbeb' },
  config: { name: '改配置', color: '#b91c1c', bg: '#fef2f2' },
};

const CASES = [
  {
    id: 1,
    name: '前后缀',
    layer: 'local',
    raw: '好的，这是分析结果：\n{"decision":"allow","code":"R01"}',
    cause: '模型在 JSON 前加了一句自然语言。解析器在第一个字符就崩。',
    fix: '找第一个 { 或 [，从那里开始截取；前面的全部丢弃。',
    after: '{"decision":"allow","code":"R01"}',
    risk: '如果正文里本身含 {（比如解释代码），可能截错位置。',
  },
  {
    id: 2,
    name: 'Markdown 围栏',
    layer: 'local',
    raw: '```json\n{"decision":"allow","code":"R01"}\n```',
    cause: '系统提示里用了 Markdown，模型有样学样套了围栏。',
    fix: '先剥 ```json 和结尾的 ```，再取中间内容。',
    after: '{"decision":"allow","code":"R01"}',
    risk: '无。这是最安全的一类修复。',
  },
  {
    id: 3,
    name: '尾逗号',
    layer: 'local',
    raw: '{"decision":"allow","code":"R01",}',
    cause: '模型见过大量允许尾逗号的 JS / Python 代码。',
    fix: '正则把 ,\\s*} 换成 }，,\\s*] 换成 ]。',
    after: '{"decision":"allow","code":"R01"}',
    risk: '字符串内部如果正好有 ",}" 会被误伤，需要用 tokenizer 级修复。',
  },
  {
    id: 4,
    name: '单引号',
    layer: 'local',
    raw: "{'decision':'allow','code':'R01'}",
    cause: 'Python 字典的字面量写法。',
    fix: '用 JSON5 或 json_repair 解析；手写则需跳过字符串内部替换。',
    after: '{"decision":"allow","code":"R01"}',
    risk: '直接在全文替换会把 "say \'hi\'" 里的引号也改掉。',
  },
  {
    id: 5,
    name: '字段缺失',
    layer: 'retry',
    raw: '{"decision":"allow"}',
    cause: 'schema 要 3 个字段，只给了 1 个。输出越长越容易漏。',
    fix: '带校验错误回填重试：「缺少字段 code 与 reason，只输出修正后的 JSON」。',
    after: '{"decision":"allow","code":"R01","reason":"签收 3 天未拆封"}',
    risk: '重试仍可能漏；最多 2 次，失败必须降级成结构化错误。',
  },
  {
    id: 6,
    name: '类型漂移',
    layer: 'retry',
    raw: '{"decision":"allow","confidence":"high"}',
    cause: 'schema 要 number，模型给了枚举字符串。解析不报错，下游比较时才炸。',
    fix: '校验类型后回填：「confidence 期望 number，实际是 string "high"」。',
    after: '{"decision":"allow","confidence":0.92}',
    risk: '模型可能改成 "0.92"（字符串）。要有第二道类型断言。',
  },
  {
    id: 7,
    name: '被截断',
    layer: 'config',
    raw: '{"decision":"allow","code":"R01","reason":"签收 3 天且未拆',
    cause: '输出超过 max_tokens，JSON 缺右括号。常被误诊成「模型能力不行」。',
    fix: '调大 max_tokens（且不超过窗口 − 输入），或减少字段/限制长文本。',
    after: '（配置改了才会完整，重试没有用）',
    risk: '宽容解析若自动补全右括号，会得到一个「合法但缺字段」的对象，更危险。',
  },
];

const JsonRepair = ({ initialCase = 7 }) => {
  const [wrapRef] = useInView();
  const [active, setActive] = useState(initialCase);

  const cur = CASES.find((c) => c.id === active);
  const L = LAYERS[cur.layer];
  const counts = {
    local: CASES.filter((c) => c.layer === 'local').length,
    retry: CASES.filter((c) => c.layer === 'retry').length,
    config: CASES.filter((c) => c.layer === 'config').length,
  };

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">七种解析失败，三层修法</div>
        <div className="demo-hint">
          生产日志里反复出现的就这么七种。前四种是格式瑕疵，本地宽容解析就能救；中间两种是语义问题，只能带错误信息重试；
          最后一种根本不是 Prompt 的问题，是 max_tokens 配小了 —— 它最常被误诊成模型能力不足。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 430" className="demo-svg" role="img" aria-label="结构化输出七种失败模式与三层修复">
          <defs>
            <clipPath id="jr-clip"><rect x="8" y="6" width="864" height="418" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#jr-clip)">
            {CASES.map((c, i) => {
              const on = c.id === active;
              const ly = LAYERS[c.layer];
              return (
                <g key={c.id} onClick={() => setActive(c.id)} style={{ cursor: 'pointer' }}>
                  <rect
                    x="40"
                    y={62 + i * 44}
                    width="228"
                    height="38"
                    rx="6"
                    fill={on ? ly.bg : '#ffffff'}
                    stroke={on ? ly.color : '#e2e8f0'}
                    strokeWidth={on ? 1.6 : 1}
                  />
                  <circle cx="60" cy={81 + i * 44} r="9" fill={on ? ly.color : '#f1f5f9'} />
                  <text x="60" y={84 + i * 44} textAnchor="middle" fontSize="8.5" fontWeight="700" fill={on ? '#ffffff' : '#94a3b8'}>
                    {c.id}
                  </text>
                  <text x="78" y={85 + i * 44} fontSize="10.5" fontWeight={on ? 700 : 500} fill={on ? '#0f172a' : '#475569'}>
                    {c.name}
                  </text>
                  <text x="250" y={85 + i * 44} textAnchor="end" fontSize="8.5" fill={on ? ly.color : '#cbd5e1'} fontWeight="600">
                    {ly.name}
                  </text>
                </g>
              );
            })}

            {/* 右侧 */}
            <rect x="288" y="58" width="552" height="92" rx="8" fill="#0f172a" />
            <text x="304" y="78" fontSize="8.5" fill="#64748b" fontFamily="monospace">// 模型原始输出</text>
            {cur.raw.split('\n').map((ln, i) => (
              <text key={i} x="304" y={98 + i * 16} fontSize="9" fill="#fca5a5" fontFamily="monospace">
                {ln.length > 62 ? `${ln.slice(0, 62)}…` : ln}
              </text>
            ))}
            <rect x="304" y="128" width="90" height="14" rx="7" fill={L.color} />
            <text x="349" y="138" textAnchor="middle" fontSize="8" fontWeight="700" fill="#ffffff">{L.name}</text>
            <text x="406" y="139" fontSize="8.5" fill="#94a3b8">
              {cur.layer === 'local' ? '语义没丢，本地改文本' : cur.layer === 'retry' ? '语义错了，只能重来' : '不是 Prompt 的事'}
            </text>

            <rect x="288" y="162" width="552" height="52" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="304" y="180" fontSize="8.5" fill="#b45309" fontWeight="600">为什么会这样</text>
            <foreignObject x="302" y="186" width="524" height="26">
              <div style={{ fontSize: '9px', lineHeight: 1.35, color: '#475569', fontFamily: 'inherit' }}>{cur.cause}</div>
            </foreignObject>

            <rect x="288" y="224" width="552" height="52" rx="8" fill="#f0fdfa" stroke="#bbf7d0" />
            <text x="304" y="242" fontSize="8.5" fill="#0f766e" fontWeight="600">修复动作</text>
            <foreignObject x="302" y="248" width="524" height="26">
              <div style={{ fontSize: '9px', lineHeight: 1.35, color: '#134e4a', fontFamily: 'inherit' }}>{cur.fix}</div>
            </foreignObject>

            <rect x="288" y="286" width="552" height="42" rx="8" fill="#ffffff" stroke="#e2e8f0" />
            <text x="304" y="302" fontSize="8.5" fill="#64748b">修完之后</text>
            <text x="304" y="318" fontSize="9" fill="#0f172a" fontFamily="monospace">
              {cur.after.length > 64 ? `${cur.after.slice(0, 64)}…` : cur.after}
            </text>

            <rect x="288" y="336" width="552" height="30" rx="8" fill="#fffbeb" stroke="#fde68a" />
            <text x="302" y="355" fontSize="8.5" fill="#92400e">
              残余风险：{cur.risk}
            </text>

            {/* 统计 */}
            <text x="40" y="385" fontSize="9" fill="#94a3b8">
              三层各能救回：
            </text>
            {[
              { k: 'local', x: 150 },
              { k: 'retry', x: 250 },
              { k: 'config', x: 350 },
            ].map((it) => (
              <g key={it.k}>
                <rect x={it.x} y="374" width="84" height="16" rx="8" fill={LAYERS[it.k].bg} stroke={LAYERS[it.k].color} strokeWidth="0.8" />
                <text x={it.x + 42} y="385" textAnchor="middle" fontSize="8.5" fill={LAYERS[it.k].color} fontWeight="600">
                  {LAYERS[it.k].name} {counts[it.k]} 类
                </text>
              </g>
            ))}
            <text x="460" y="385" fontSize="9" fill="#64748b">
              修复率与重试率要做成 metric：突然升高通常意味着模型版本换了。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        {CASES.map((c) => (
          <button key={c.id} type="button" className={'demo-btn' + (c.id === active ? ' primary' : '')} onClick={() => setActive(c.id)}>
            {c.id}
          </button>
        ))}
        <span className="demo-readout">
          当前 <b>{cur.name}</b>
          <span style={{ margin: '0 0.7rem', opacity: 0.4 }}>|</span>
          {L.name} · {cur.layer === 'local' ? '改文本' : cur.layer === 'retry' ? '回填重试' : '调参数'}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f766e' }} />本地可修 4 类</span>
        <span><i style={{ background: '#b45309' }} />重试可修 2 类</span>
        <span><i style={{ background: '#b91c1c' }} />改配置 1 类</span>
        <span>重试必须有上限，否则一次故障会被放大</span>
      </div>
    </div>
  );
};

export default JsonRepair;
