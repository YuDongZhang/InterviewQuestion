import React, { useState } from 'react';
import { useInView } from './svgkit';

// rel = 相关性，pos 用不到；parent 用来演示父子块重复
const POOL = [
  { id: 1, src: '售后政策 v3.2 · 4.1', date: '2025-03-01', rel: 0.91, parent: 'p1', txt: '审核通过后 7 个工作日内退回原支付账户。' },
  { id: 2, src: '退款 FAQ · Q12', date: '2024-11-20', rel: 0.86, parent: 'p2', txt: '到账时间受银行处理时效影响，通常 1-3 个工作日。' },
  { id: 3, src: '售后政策 v3.1 · 4.1', date: '2023-06-15', rel: 0.79, parent: 'p1', txt: '审核通过后 15 个工作日内退回原支付账户。' },
  { id: 4, src: '定制商品条款 · 2.3', date: '2025-01-10', rel: 0.72, parent: 'p3', txt: '定制商品不支持七天无理由退货。' },
  { id: 5, src: '支付渠道说明 · 5', date: '2024-08-01', rel: 0.64, parent: 'p4', txt: '第三方支付渠道原路退回，最长 5 个工作日。' },
  { id: 6, src: '客服话术模板 · 3', date: '2024-05-01', rel: 0.55, parent: 'p5', txt: '您好，关于退款问题请您耐心等待。' },
];

// 抽材料测试：换成完全不相关的块
const STRIPPED = [
  { id: 1, src: '发票开具说明', date: '2025-02-01', rel: 0.91, parent: 'q1', txt: '电子发票可在开票后 30 天内申请重开。' },
  { id: 2, src: '会员等级规则', date: '2024-09-01', rel: 0.86, parent: 'q2', txt: '钻石会员享 8 折优惠。' },
  { id: 3, src: '仓储作业规范', date: '2024-07-01', rel: 0.79, parent: 'q3', txt: '入库需在 2 小时内完成质检。' },
  { id: 4, src: '差旅报销制度', date: '2025-01-01', rel: 0.72, parent: 'q4', txt: '住宿标准按城市分级执行。' },
  { id: 5, src: '客服排班表', date: '2024-12-01', rel: 0.64, parent: 'q5', txt: '早班 9:00 至 18:00。' },
  { id: 6, src: '办公用品申领', date: '2024-04-01', rel: 0.55, parent: 'q6', txt: '每月 5 日前提交申领单。' },
];

// U 形利用率：位置越靠中间越低（Lost in the Middle 的示意）
const utilization = (pos, n) => {
  const mid = (n - 1) / 2;
  const d = mid === 0 ? 1 : Math.abs(pos - mid) / mid;
  return 0.52 + 0.48 * d ** 1.5;
};

const Assemble = ({ initialOrder = 'score', initialDedupe = true }) => {
  const [wrapRef] = useInView();
  const [order, setOrder] = useState(initialOrder);
  const [dedupe, setDedupe] = useState(initialDedupe);
  const [stripped, setStripped] = useState(false);

  const pool = stripped ? STRIPPED : POOL;

  // 排序
  let list = [...pool].sort((a, b) => b.rel - a.rel);
  if (order === 'sandwich' && list.length > 2) {
    const [first, ...rest] = list;
    const next = rest.shift();
    list = [next, ...rest, first];
  }

  // 去重：同一 parent 只留一条（rel 最高的）
  let finalList = list;
  let removed = 0;
  if (dedupe) {
    const seen = new Set();
    finalList = list.filter((c) => {
      if (seen.has(c.parent)) { removed += 1; return false; }
      seen.add(c.parent);
      return true;
    });
  }

  const n = finalList.length;
  const scores = finalList.map((c, i) => c.rel * utilization(i, n));
  const effective = scores.reduce((a, b) => a + b, 0);
  // 最优排法：把最相关的放到利用率最高的位置，两边各放一个，最弱的留在中间
  const us = finalList.map((_, i) => utilization(i, n)).sort((a, b) => b - a);
  const rs = [...finalList].map((c) => c.rel).sort((a, b) => b - a);
  const ideal = us.reduce((a, u, i) => a + u * rs[i], 0);

  const hasConflict = finalList.some((c) => c.src.includes('v3.1')) && finalList.some((c) => c.src.includes('v3.2'));
  // 引用编号必须跟着实际位置走，否则会出现「只有 4 块却引用 [4] 是另一份文档」
  const idxOf = (kw) => {
    const i = finalList.findIndex((c) => c.src.includes(kw));
    return i >= 0 ? i + 1 : null;
  };
  const iCur = idxOf('v3.2');
  const iFaq = idxOf('Q12');
  const iOld = idxOf('v3.1');
  const iCus = idxOf('定制商品');

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">六块材料怎么排：顺序、去重、还有一个抽材料测试</div>
        <div className="demo-hint">
          左列是候选池，中间是按不同规则拼装后的上下文，右边是模型输出。切到「两头强」——最相关的那块从第 1 位移到最后，
          因为它紧贴问题，而第 3、4 位落在中间最容易被忽略。关掉「去重」看同一段政策怎么占掉两个位置。
          最后点「抽走材料」：材料全换成不相关的，回答必须变成「文档里没有」——如果不变，这台 RAG 就是假的。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 400" className="demo-svg" role="img" aria-label="RAG 上下文拼装的顺序与去重">
          <defs>
            <clipPath id="as-clip"><rect x="8" y="6" width="864" height="388" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#as-clip)">
            <text x="40" y="28" fontSize="8.5" fontWeight="700" fill="#64748b">候选池</text>
            <text x="300" y="28" fontSize="8.5" fontWeight="700" fill="#64748b">
              拼装后的上下文（{finalList.length} 块）
            </text>
            <text x="620" y="28" fontSize="8.5" fontWeight="700" fill="#64748b">模型输出</text>

            {pool.map((c, i) => {
              const y = 38 + i * 38;
              const used = finalList.some((f) => f.id === c.id && f.src === c.src);
              return (
                <g key={`${c.src}-${i}`}>
                  <rect x="40" y={y} width="236" height="32" rx="5" fill={used ? '#f8fafc' : '#fef2f2'} stroke={used ? '#e2e8f0' : '#fecaca'} />
                  <text x="52" y={y + 13} fontSize="8" fill="#0f172a">{c.src.length > 16 ? `${c.src.slice(0, 16)}…` : c.src}</text>
                  <text x="52" y={y + 25} fontSize="7" fill="#94a3b8">{c.date}　rel {c.rel.toFixed(2)}</text>
                  {!used && dedupe ? <text x="264" y={y + 19} textAnchor="end" fontSize="7" fill="#b91c1c">去重删除</text> : null}
                  <text x="264" y={y + 32} textAnchor="end" fontSize="6.5" fill="#cbd5e1">{c.parent}</text>
                </g>
              );
            })}

            {/* 拼装顺序 */}
            {finalList.map((c, i) => {
              const y = 38 + i * 38;
              const u = utilization(i, finalList.length);
              return (
                <g key={`${c.id}-${i}`}>
                  <rect x="300" y={y} width="290" height="32" rx="5" fill={u > 0.8 ? '#f0fdf4' : u > 0.62 ? '#fffbeb' : '#fef2f2'} stroke="#e2e8f0" />
                  <text x="312" y={y + 13} fontSize="7.5" fontWeight="700" fill="#64748b">[{i + 1}]</text>
                  <text x="332" y={y + 13} fontSize="8" fill="#0f172a">{c.src.length > 15 ? `${c.src.slice(0, 15)}…` : c.src}</text>
                  <text x="332" y={y + 25} fontSize="7" fill="#94a3b8">{c.txt.length > 22 ? `${c.txt.slice(0, 22)}…` : c.txt}</text>
                  <text x="578" y={y + 18} textAnchor="end" fontSize="7.5" fontWeight="700" fill={u > 0.8 ? '#15803d' : u > 0.62 ? '#b45309' : '#b91c1c'}>
                    利用率 {(u * 100).toFixed(0)}%
                  </text>
                </g>
              );
            })}

            {/* 输出 */}
            <rect x="620" y="38" width="220" height="150" rx="8" fill="#0f172a" />
            <text x="632" y="54" fontSize="7" fill="#64748b">// 模型输出</text>
            <foreignObject x="630" y="60" width="200" height="122">
              <div style={{ fontSize: '8px', lineHeight: 1.65, color: '#e2e8f0', fontFamily: 'inherit' }}>
                {stripped ? (
                  <>
                    <span style={{ color: '#fca5a5' }}>材料中没有关于「退款多久到账」的信息，无法回答。</span>
                    <br />
                    <br />
                    缺少：退款审核通过后的到账时限。
                  </>
                ) : (
                  <>
                    {iCur ? `审核通过后 7 个工作日内退回原支付账户 [${iCur}]` : '审核通过后 7 个工作日内退回原支付账户'}
                    {iFaq ? `，银行处理时效另需 1-3 个工作日 [${iFaq}]。` : '。'}
                    <br />
                    <br />
                    {hasConflict && iOld
                      ? `注：库内另有一版说明为 15 个工作日 [${iOld}]，以 2025-03 版的 7 个工作日为准。`
                      : iCus
                        ? `定制商品不支持七天无理由退货 [${iCus}]。`
                        : ''}
                  </>
                )}
              </div>
            </foreignObject>

            <rect x="620" y="196" width="220" height="60" rx="8" fill={stripped ? '#f0fdf4' : '#f8fafc'} stroke={stripped ? '#bbf7d0' : '#e2e8f0'} />
            <text x="632" y="212" fontSize="7.5" fill="#64748b">有效信息量（相关性 × 利用率）</text>
            <text x="632" y="236" fontSize="15" fontWeight="700" fill={effective >= ideal * 0.995 ? '#15803d' : '#b45309'}>
              {effective.toFixed(2)}
            </text>
            <text x="700" y="236" fontSize="7.5" fill="#94a3b8">理想 {ideal.toFixed(2)}</text>
            <text x="632" y="250" fontSize="7" fill="#94a3b8">
              {effective >= ideal * 0.995 ? '当前排法已接近上限' : `还能再提高 ${((ideal - effective) / ideal * 100).toFixed(0)}%`}
            </text>

            {/* 底部说明 */}
            <line x1="40" y1="278" x2="840" y2="278" stroke="#e2e8f0" />
            <rect x="40" y="288" width="800" height="42" rx="8" fill={stripped ? '#f0fdf4' : '#eff6ff'} stroke={stripped ? '#bbf7d0' : '#bfdbfe'} />
            <text x="54" y="306" fontSize="8.5" fontWeight="600" fill={stripped ? '#15803d' : '#1e40af'}>
              {stripped
                ? '抽走材料后回答变成了「无法回答」—— 这说明模型确实在读材料。如果回答没变，它就是拿着先验在答，检索只是装饰。'
                : order === 'sandwich'
                  ? `最相关的那块被挪到最后一位紧贴问题；第 3、4 位落在中间，利用率掉到 ${(utilization(2, n) * 100).toFixed(0)}%。`
                  : '按相关性降序排，最强的放最前 —— 但这样一来第 3、4 位就正落在长上下文的「中间盲区」。'}
            </text>
            <text x="54" y="322" fontSize="8" fill={stripped ? '#15803d' : '#1e40af'}>
              {dedupe
                ? `去重删掉 ${removed} 条重复（同一 parent 只留一条），同预算下多出 ${removed} 个位置给不同材料。`
                : '未去重：v3.2 和 v3.1 是同一节的父子块，各占一个位置，实际信息只有一份。'}
            </text>

            <text x="40" y="352" fontSize="8" fill="#94a3b8">
              利用率曲线是 U 形示意：位置越靠中间越低，取自「Lost in the Middle」的实测趋势，不是精确公式。
            </text>
            <text x="40" y="368" fontSize="8" fill="#94a3b8">
              冲突提示：[3] 是 2023 版，比 [1] 早两年。拼装时同时给日期，模型才有依据判断以谁为准。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className={'demo-btn' + (order === 'score' ? ' primary' : '')} onClick={() => setOrder('score')}>
          相关度降序
        </button>
        <button type="button" className={'demo-btn' + (order === 'sandwich' ? ' primary' : '')} onClick={() => setOrder('sandwich')}>
          两头强
        </button>
        <button type="button" className={'demo-btn' + (dedupe ? ' primary' : '')} onClick={() => setDedupe(!dedupe)}>
          去重
        </button>
        <button type="button" className={'demo-btn' + (stripped ? ' primary' : '')} onClick={() => setStripped(!stripped)}>
          {stripped ? '恢复材料' : '抽走材料'}
        </button>
        <span className="demo-readout">
          有效信息 <b>{effective.toFixed(2)}</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {finalList.length} 块
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#bbf7d0' }} />利用率高（贴两端）</span>
        <span><i style={{ background: '#fde68a' }} />中等</span>
        <span><i style={{ background: '#fecaca' }} />低（落中间）</span>
        <span><i style={{ background: '#0f172a' }} />模型输出</span>
      </div>
    </div>
  );
};

export default Assemble;
