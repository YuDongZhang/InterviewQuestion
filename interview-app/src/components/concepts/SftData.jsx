import React, { useState } from 'react';
import { useInView } from './svgkit';

const SYS = 60;
const USER = 200;
const ASST = 400;
const TOTAL = SYS + USER + ASST;

const TIERS = [
  { n: 1000, t: '改语气、改格式', d: '教不会任何新任务，模型只是换了个腔调' },
  { n: 10000, t: '教会一个窄任务', d: '字段抽取、分类、固定流程的问答，这里最划算' },
  { n: 100000, t: '改一个领域的行为', d: '医疗、法务这种有大量隐含惯例的场景' },
  { n: 1000000, t: '接近重新 SFT', d: '到这个量级，你在做的是二次预训练，不是微调' },
];

const SftData = ({ initialMasked = true, initialDedup = true }) => {
  const [wrapRef] = useInView();
  const [masked, setMasked] = useState(initialMasked);
  const [dedup, setDedup] = useState(initialDedup);
  const [tier, setTier] = useState(1);

  const n = TIERS[tier].n;
  const nAfter = dedup ? Math.round(n * 0.7) : n;
  const lossPct = masked ? ASST / TOTAL : 1;

  const BX = 60;
  const BW = 540;
  const w = (v) => (v / TOTAL) * BW;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">一条样本里，哪些 token 该被算 loss</div>
        <div className="demo-hint">
          上面那条是 660 个 token 的样本：system 60、用户 200、回答 400。
          切「loss 只算回答」和「全算」，看下面绿条怎么变——全算的时候，有 39% 的梯度在教模型「怎么提问」。
          右边是数据量的四档，底下是去重的账：10 万条里有 30% 是近似重复。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="SFT 样本结构与 loss mask">
          <defs>
            <clipPath id="sd-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#sd-clip)">
            <text x="40" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">一条训练样本（共 {TOTAL} token）</text>

            {/* 三段 */}
            {(() => {
              let acc = 0;
              return [
                { k: 'system', v: SYS, c: '#64748b', bg: '#f1f5f9', bd: '#cbd5e1' },
                { k: '用户提问', v: USER, c: '#2563eb', bg: '#dbeafe', bd: '#93c5fd' },
                { k: '回答', v: ASST, c: '#15803d', bg: '#dcfce7', bd: '#86efac' },
              ].map((s) => {
                const x = BX + acc;
                const ww = w(s.v);
                acc += ww;
                return (
                  <g key={s.k}>
                    <rect x={x} y="48" width={ww} height="40" fill={s.bg} stroke={s.bd} />
                    <text x={x + ww / 2} y="64" textAnchor="middle" fontSize="7.5" fontWeight="600" fill={s.c}>{s.k}</text>
                    <text x={x + ww / 2} y="78" textAnchor="middle" fontSize="6.5" fill={s.c} opacity="0.8">{s.v} tok</text>
                  </g>
                );
              });
            })()}

            {/* loss 覆盖 */}
            <text x="40" y="112" fontSize="7.5" fill="#64748b">参与梯度计算的 token</text>
            <rect x={BX} y="120" width={BW} height="22" rx="3" fill="#f1f5f9" stroke="#e2e8f0" />
            {masked ? (
              <rect x={BX + w(SYS + USER)} y="120" width={w(ASST)} height="22" rx="3" fill="#15803d" fillOpacity="0.85" />
            ) : (
              <rect x={BX} y="120" width={BW} height="22" rx="3" fill="#b45309" fillOpacity="0.85" />
            )}
            <text x={BX + BW + 10} y="135" fontSize="8" fontWeight="700" fill={masked ? '#15803d' : '#b45309'}>
              {(lossPct * 100).toFixed(0)}%
            </text>

            <rect x={BX} y="152" width={BW} height="0" />
            <text x="40" y="164" fontSize="7.5" fill="#64748b">
              {masked
                ? '只算回答段：模型学到的是「给定这段前文，接着写这段回答」——这才是推理时它要做的事。'
                : '全算：其中 39%（260 token）在教模型「怎么把问题问出来」。它不会让你答得更好，只会让你答得更像标注员。'}
            </text>
            <text x="40" y="180" fontSize="7" fill="#94a3b8">
              这不是理论洁癖：模板写错、mask 漏设，是「微调完模型开始自问自答」这个经典故障的唯一原因。
            </text>

            {/* 数据量 */}
            <text x="640" y="32" fontSize="8.5" fontWeight="700" fill="#0f172a">数据量决定「能学到什么」</text>
            {TIERS.map((t, i) => {
              const y = 44 + i * 58;
              const on = tier === i;
              return (
                <g key={t.n}>
                  <rect x="640" y={y} width="200" height="50" rx="7" fill={on ? '#eff6ff' : '#f8fafc'} stroke={on ? '#93c5fd' : '#e2e8f0'} />
                  <text x="652" y={y + 20} fontSize="9" fontWeight="700" fill={on ? '#1e40af' : '#0f172a'}>
                    {t.n >= 10000 ? `${t.n / 10000} 万条` : `${t.n} 条`}
                  </text>
                  <text x="652" y={y + 36} fontSize="7.5" fontWeight="600" fill={on ? '#1e40af' : '#475569'}>{t.t}</text>
                  {on && (
                    <text x="828" y={y + 20} textAnchor="end" fontSize="6.5" fontWeight="700" fill="#1e40af">当前</text>
                  )}
                </g>
              );
            })}
            <text x="640" y="286" fontSize="7" fill="#94a3b8">{TIERS[tier].d}</text>

            {/* 质量三查 */}
            <text x="40" y="222" fontSize="8.5" fontWeight="700" fill="#0f172a">数据质量的三个硬指标</text>
            {[
              {
                k: '模板一致',
                bad: '训练用 alpaca、推理用 chat',
                res: '效果砍半，输出里混进 ### Human',
                c: '#b91c1c',
              },
              {
                k: '答案可推导',
                bad: '标注幻觉率 5% 到 10%',
                res: '模型把幻觉当事实学进去，更糟',
                c: '#b45309',
              },
              {
                k: '近似去重',
                bad: '10 万条里约 30% 是改写重复',
                res: '记住具体答案，学不会解法',
                c: '#2563eb',
              },
            ].map((q, i) => {
              const y = 232 + i * 30;
              return (
                <g key={q.k}>
                  <rect x="40" y={y} width="560" height="26" rx="6" fill="#ffffff" stroke="#e2e8f0" />
                  <rect x="40" y={y} width="4" height="26" rx="2" fill={q.c} />
                  <text x="54" y={y + 17} fontSize="7.5" fontWeight="700" fill="#0f172a">{q.k}</text>
                  <text x="126" y={y + 17} fontSize="7" fill="#94a3b8">{q.bad}</text>
                  <text x="316" y={y + 17} fontSize="7" fill={q.c}>{q.res}</text>
                </g>
              );
            })}

            {/* 去重的账 */}
            <rect x="40" y="336" width="800" height="118" rx="10" fill="#f0fdf4" stroke="#bbf7d0" />
            <text x="56" y="358" fontSize="9" fontWeight="700" fill="#15803d">去重的账：{n.toLocaleString()} 条 → {nAfter.toLocaleString()} 条</text>

            <text x="56" y="382" fontSize="7.5" fill="#15803d">
              近似重复（MinHash 相似度 &gt; 0.8）通常占 25% 到 35%，去掉之后训练 token 少 30%，效果持平甚至更好。
            </text>
            <text x="56" y="400" fontSize="7.5" fill="#15803d">
              原因是重复样本会主导梯度：一条出现十次，等于把学习率给它乘了十。模型于是记住这条的答案，而不是这类题的解法。
            </text>

            {/* 训练 token 对比 */}
            <text x="56" y="424" fontSize="7" fill="#166534">训练 token（3 epoch，平均 600 token 一条）</text>
            <rect x="240" y="414" width="360" height="12" rx="3" fill="#bbf7d0" />
            <rect x="240" y="414" width={360 * (nAfter / n)} height="12" rx="3" fill="#15803d" fillOpacity="0.85" />
            <text x="608" y="424" fontSize="7" fontWeight="700" fill="#15803d">
              {((nAfter * 600 * 3) / 1e6).toFixed(0)}M
              <tspan fill="#94a3b8" fontWeight="400"> / {((n * 600 * 3) / 1e6).toFixed(0)}M</tspan>
            </text>
            <text x="56" y="446" fontSize="7" fill="#166534" opacity="0.85">
              少 30% 的 token 就是少 30% 的 GPU 小时。去重是唯一一种「既省钱又提效果」的数据操作，没有理由跳过。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>loss</span>
        <button type="button" className={'demo-btn' + (masked ? ' primary' : '')} onClick={() => setMasked(true)}>
          只算回答
        </button>
        <button type="button" className={'demo-btn' + (!masked ? ' primary' : '')} onClick={() => setMasked(false)}>
          全算
        </button>
        <button type="button" className={'demo-btn' + (dedup ? ' primary' : '')} onClick={() => setDedup(!dedup)}>
          去重
        </button>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)', marginLeft: '0.4rem' }}>数据量</span>
        {TIERS.map((t, i) => (
          <button
            key={t.n}
            type="button"
            className={'demo-btn' + (tier === i ? ' primary' : '')}
            onClick={() => setTier(i)}
          >
            {t.n >= 10000 ? `${t.n / 10000}万` : t.n}
          </button>
        ))}
        <span className="demo-readout">
          {(lossPct * 100).toFixed(0)}%
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {nAfter.toLocaleString()} 条
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#2563eb' }} />用户输入</span>
        <span><i style={{ background: '#15803d' }} />被算 loss</span>
        <span><i style={{ background: '#b45309' }} />误算进 loss</span>
      </div>
    </div>
  );
};

export default SftData;
