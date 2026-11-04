import React, { useState } from 'react';
import { useInView } from './svgkit';

const SETS = {
  fine: {
    label: '细粒度',
    tools: [
      { k: 'get_order', d: '按订单号查状态', p: 1 },
      { k: 'check_refund_policy', d: '按商品类型查退货规则', p: 2 },
      { k: 'submit_refund', d: '提交退款申请（带幂等键）', p: 2 },
    ],
    tasks: [
      { q: 'A001024 帮我退了', steps: 3, tok: 4500, ok: true, note: '查单 → 查政策 → 提交' },
      { q: '定制商品能退吗，A001024', steps: 3, tok: 4500, ok: true, note: '同上' },
      { q: '单纯问下政策，不退款', steps: 2, tok: 3150, ok: true, note: '只调 check_refund_policy' },
    ],
  },
  coarse: {
    label: '粗粒度',
    tools: [{ k: 'refund_order', d: '退款：内部依次查单、查政策、提交（8 个参数）', p: 8 }],
    tasks: [
      { q: 'A001024 帮我退了', steps: 1, tok: 1100, ok: true, note: '一次调用，内部三步' },
      { q: '定制商品能退吗，A001024', steps: 1, tok: 1100, ok: true, note: '一次调用' },
      { q: '单纯问下政策，不退款', steps: 2, tok: 2300, ok: false, note: '做不到：只能连退款一起做' },
    ],
  },
  bad: {
    label: '设计糟糕',
    tools: [
      { k: 'process_data_v1', d: '（无说明）', p: 4 },
      { k: 'process_data_v2', d: '（无说明）', p: 5 },
      { k: 'process_data_v3', d: '（无说明）', p: 6 },
    ],
    tasks: [
      { q: 'A001024 帮我退了', steps: 3, tok: 4800, ok: false, note: '三个工具都 500，重试三次' },
      { q: '定制商品能退吗，A001024', steps: 3, tok: 4800, ok: false, note: '撞步数上限终止' },
      { q: '单纯问下政策，不退款', steps: 3, tok: 4800, ok: false, note: '同样失败' },
    ],
  },
};

const MODES = [
  { k: 'fine', label: '细粒度' },
  { k: 'coarse', label: '粗粒度' },
  { k: 'bad', label: '设计糟糕' },
];

const ToolDesign = ({ initialMode = 'fine' }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);

  const set = SETS[mode];
  const okN = set.tasks.filter((t) => t.ok).length;
  const totalTok = set.tasks.reduce((a, t) => a + t.tok, 0);

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">同一个能力，三种接口设计</div>
        <div className="demo-hint">
          细粒度准确但贵（三任务共 12150 token），粗粒度便宜（4500）却做不到「只查政策」，设计糟糕那套三个工具同名同义、错误只回 500 ——
          模型在同一个错误上重试三次然后撞上步数上限。粒度、幂等、错误可读，缺一个都会以另一种方式付账。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="工具粒度与错误设计对成本的影响">
          <defs>
            <clipPath id="td-clip"><rect x="6" y="4" width="868" height="462" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#td-clip)">
            <text x="40" y="30" fontSize="9.5" fill="#94a3b8">工具定义（{set.tools.length} 个）</text>
            <text x="424" y="30" fontSize="9.5" fill="#94a3b8">同一批任务的实际执行</text>

            {set.tools.map((t, i) => {
              const y = 44 + i * 66;
              return (
                <g key={t.k}>
                  <rect x="40" y={y} width="360" height="58" rx="8" fill="#ffffff" stroke="#e2e8f0" />
                  <rect x="40" y={y} width="3.5" height="58" rx="2" fill={mode === 'bad' ? '#b91c1c' : '#0f766e'} />
                  <text x="54" y={y + 20} fontSize="9" fontWeight="700" fill="#0f172a" fontFamily="monospace">{t.k}</text>
                  <text x="386" y={y + 20} textAnchor="end" fontSize="7" fill="#94a3b8">{t.p} 个参数</text>
                  <text x="54" y={y + 38} fontSize="7.5" fill={mode === 'bad' ? '#b91c1c' : '#475569'}>
                    {t.d.length > 40 ? `${t.d.slice(0, 40)}…` : t.d}
                  </text>
                  {mode === 'bad' ? (
                    <text x="54" y={y + 51} fontSize="7" fill="#b91c1c">错误只回 500 Internal Error，金额单位未标</text>
                  ) : null}
                </g>
              );
            })}

            {mode === 'fine' ? (
              <text x="40" y="252" fontSize="7.5" fill="#64748b">
                三个工具各管一件事；退款前必查订单、必查政策，所以合并也能省两步 —— 但「只查政策」就做不到了。
              </text>
            ) : null}
            {mode === 'coarse' ? (
              <text x="40" y="252" fontSize="7.5" fill="#64748b">
                一个工具覆盖全部退款路径，代价是 8 个参数、8 个可能填错的位置，且无法单独使用。
              </text>
            ) : null}
            {mode === 'bad' ? (
              <text x="40" y="252" fontSize="7.5" fill="#b91c1c">
                三个工具名只差版本号，描述为空 —— 模型只能猜，猜错后拿到的还是同一个 500。
              </text>
            ) : null}

            {set.tasks.map((t, i) => {
              const y = 44 + i * 96;
              return (
                <g key={t.q}>
                  <rect x="424" y={y} width="416" height="88" rx="8" fill={t.ok ? '#f0fdf4' : '#fef2f2'} stroke={t.ok ? '#bbf7d0' : '#fecaca'} />
                  <text x="438" y={y + 20} fontSize="8.5" fill="#0f172a">{t.q}</text>
                  <rect x="438" y={y + 30} width="70" height="16" rx="8" fill={t.ok ? '#dcfce7' : '#fee2e2'} />
                  <text x="473" y={y + 41} textAnchor="middle" fontSize="7" fontWeight="700" fill={t.ok ? '#15803d' : '#b91c1c'}>
                    {t.ok ? '成功' : '失败'}
                  </text>
                  <text x="518" y={y + 41} fontSize="7.5" fill="#475569">{t.steps} 步 · {t.tok} token</text>
                  <text x="438" y={y + 62} fontSize="7.5" fill={t.ok ? '#166534' : '#b91c1c'}>{t.note}</text>
                  <rect x="438" y={y + 70} width={Math.max(2, (t.tok / 4800) * 360)} height="9" rx="4" fill={t.ok ? '#15803d' : '#b91c1c'} fillOpacity="0.55" />
                </g>
              );
            })}

            <rect x="424" y="336" width="416" height="64" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="438" y="356" fontSize="8" fill="#64748b">三个任务合计</text>
            <text x="438" y="382" fontSize="18" fontWeight="700" fill={okN === 3 ? '#15803d' : '#b91c1c'}>
              {okN}/3 成功
            </text>
            <text x="560" y="382" fontSize="16" fontWeight="700" fill="#0f172a">{totalTok.toLocaleString()} token</text>
            <text x="438" y="394" fontSize="7" fill="#94a3b8">
              {mode === 'fine' ? '贵但都能做' : mode === 'coarse' ? '便宜但第 3 个任务做不到' : '又贵又都失败'}
            </text>

            <line x1="40" y1="292" x2="400" y2="292" stroke="#e2e8f0" />
            <rect x="40" y="304" width="360" height="96" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="54" y="324" fontSize="8.5" fontWeight="700" fill="#1e40af">三条原则各自的账</text>
            {[
              '粒度：总一起做的合并（省 4 倍），不必合并的别合并',
              '幂等：8 步任务 14.9% 会碰到一次失败，重试不能重复扣款',
              '错误：给 error/message/hint/retryable，模型才有路可走',
            ].map((t, i) => (
              <text key={t} x="54" y={344 + i * 18} fontSize="7.5" fill="#1e40af">· {t}</text>
            ))}

            <line x1="40" y1="414" x2="840" y2="414" stroke="#e2e8f0" />
            <rect x="40" y="426" width="800" height="40" rx="8" fill={mode === 'bad' ? '#fef2f2' : '#fffbeb'} stroke={mode === 'bad' ? '#fecaca' : '#fed7aa'} />
            <text x="56" y="451" fontSize="8.5" fontWeight="600" fill={mode === 'bad' ? '#b91c1c' : '#b45309'}>
              {mode === 'bad'
                ? '最贵的一种设计：成本最高、成功率最低。而它的问题全在接口，不在模型。'
                : mode === 'coarse'
                  ? '粗粒度不是「更好」，是「换」：用复用性和可定位性换成本。'
                  : '细粒度是默认起点：先能用，再按「是否总是一起发生」合并。'}
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>工具集</span>
        {MODES.map((m) => (
          <button key={m.k} type="button" className={'demo-btn' + (mode === m.k ? ' primary' : '')} onClick={() => setMode(m.k)}>
            {m.label}
          </button>
        ))}
        <span className="demo-readout">
          成功 <b style={{ color: okN === 3 ? '#15803d' : '#b91c1c' }}>{okN}/3</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          {totalTok.toLocaleString()} token
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f766e' }} />工具定义</span>
        <span><i style={{ background: '#dcfce7' }} />成功</span>
        <span><i style={{ background: '#fee2e2' }} />失败</span>
      </div>
    </div>
  );
};

export default ToolDesign;
