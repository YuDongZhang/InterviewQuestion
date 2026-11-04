import React, { useState } from 'react';
import { useInView } from './svgkit';

const CODE1 = [
  'def median(xs):',
  '    xs.sort()',
  '    return xs[len(xs) // 2]',
];

const CODE2 = [
  'def median(xs):',
  '    n = len(xs)',
  '    if n % 2: return xs[n // 2]',
  '    return (xs[n//2 - 1] + xs[n//2]) / 2',
];

const Reflect = ({ initialMode = 'signal' }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);
  const on = mode === 'signal';

  const rate = on ? 0.829 : 0.62;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">有信号和没信号，反思差多少</div>
        <div className="demo-hint">
          同一个任务、同一次失败。切到「有测试信号」，反思能指出「偶数长度取了中间偏右」这个具体错处，第二次改对了；
          切到「没有信号」，反思内容变成「我重新检查了一遍，认为没有问题」—— 成本照付，结果不变。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 450" className="demo-svg" role="img" aria-label="有外部信号与无信号时反思的效果差异">
          <defs>
            <clipPath id="rf-clip"><rect x="6" y="4" width="868" height="442" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rf-clip)">
            <text x="40" y="32" fontSize="9.5" fill="#94a3b8">① 第一次尝试</text>
            <text x="316" y="32" fontSize="9.5" fill="#94a3b8">② 反思</text>
            <text x="572" y="32" fontSize="9.5" fill="#94a3b8">③ 第二次尝试</text>

            {/* 第一次 */}
            <rect x="40" y="44" width="260" height="184" rx="10" fill="#0f172a" />
            {CODE1.map((l, i) => (
              <text key={i} x="56" y={70 + i * 16} fontSize="7.5" fill="#e2e8f0" fontFamily="monospace">{l}</text>
            ))}
            <text x="56" y="132" fontSize="7" fill="#64748b" fontFamily="monospace"># median([1,2,3,4]) → 3</text>
            <text x="56" y="148" fontSize="7" fill="#64748b" fontFamily="monospace"># 期望 2.5</text>
            <rect x="52" y="160" width="236" height="52" rx="6" fill={on ? '#7f1d1d' : '#334155'} />
            <text x="64" y="176" fontSize="7" fill={on ? '#fecaca' : '#cbd5e1'}>
              {on ? 'assert median([1,2,3,4]) == 2.5' : '用户反馈：结果不对'}
            </text>
            <text x="64" y="190" fontSize="7" fill={on ? '#fecaca' : '#cbd5e1'} fontFamily="monospace">
              {on ? 'AssertionError: got 3' : '（没有更具体的信息）'}
            </text>
            <text x="64" y="204" fontSize="6.5" fill={on ? '#fca5a5' : '#94a3b8'}>
              {on ? '← 精确到值，能定位' : '← 开放问题，无法定位'}
            </text>

            {/* 反思 */}
            <rect x="316" y="44" width="240" height="184" rx="10" fill={on ? '#f0fdf4' : '#fef2f2'} stroke={on ? '#bbf7d0' : '#fecaca'} />
            <text x="332" y="66" fontSize="8.5" fontWeight="700" fill={on ? '#15803d' : '#b91c1c'}>
              {on ? '反思（带具体错误）' : '反思（无新信息）'}
            </text>
            <foreignObject x="332" y="74" width="208" height="146">
              <div style={{ fontSize: '7.5px', lineHeight: 1.6, color: on ? '#166534' : '#b91c1c', fontFamily: 'inherit' }}>
                {on ? (
                  <>
                    <b>现象</b>：偶数长度时返回了中间偏右那个值。
                    <br />
                    <b>原因</b>：n=4 时 n//2 = 2，取到索引 2，而正确答案是索引 1 和 2 的平均。
                    <br />
                    <b>修正</b>：先判奇偶，偶数时取中间两个的平均。
                  </>
                ) : (
                  <>
                    <b>现象</b>：用户说结果不对。
                    <br />
                    <b>原因</b>：（说不清，没有更多信息）
                    <br />
                    <b>修正</b>：重新检查一遍，认为逻辑没有问题；或者试着把索引改成 n//2 - 1。
                    <br />
                    <span style={{ opacity: 0.75 }}>← 为改而改，可能改坏另一个分支</span>
                  </>
                )}
              </div>
            </foreignObject>

            {/* 第二次 */}
            <rect x="572" y="44" width="268" height="184" rx="10" fill="#0f172a" />
            {on
              ? CODE2.map((l, i) => (
                  <text key={i} x="588" y={70 + i * 16} fontSize="7.5" fill="#86efac" fontFamily="monospace">{l}</text>
                ))
              : CODE1.map((l, i) => (
                  <text key={i} x="588" y={70 + i * 16} fontSize="7.5" fill="#e2e8f0" fontFamily="monospace">{l}</text>
                ))}
            <rect x="584" y="152" width="244" height="60" rx="6" fill={on ? '#14532d' : '#7f1d1d'} />
            <text x="596" y="170" fontSize="7.5" fontWeight="600" fill={on ? '#86efac' : '#fecaca'}>
              {on ? '✓ 全部用例通过' : '✗ 仍然返回 3'}
            </text>
            <text x="596" y="186" fontSize="7" fill={on ? '#bbf7d0' : '#fecaca'}>
              {on ? '奇偶两个分支都对' : '代码没变（或改坏了一个分支）'}
            </text>
            <text x="596" y="200" fontSize="6.5" fill={on ? '#86efac' : '#fca5a5'}>
              {on ? '修正来自那条 AssertionError' : '没有新信息 → 结论不变'}
            </text>

            {/* 指标 */}
            <rect x="40" y="244" width="256" height="86" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="264" fontSize="8" fill="#64748b">首次成功率</text>
            <text x="56" y="296" fontSize="22" fontWeight="700" fill="#0f172a">62%</text>
            <text x="120" y="296" fontSize="7.5" fill="#94a3b8">同一模型的单次表现</text>

            <rect x="312" y="244" width="256" height="86" rx="10" fill={on ? '#f0fdf4' : '#fef2f2'} stroke={on ? '#bbf7d0' : '#fecaca'} />
            <text x="328" y="264" fontSize="8" fill="#64748b">反思一次后的总成功率</text>
            <text x="328" y="296" fontSize="22" fontWeight="700" fill={on ? '#15803d' : '#b91c1c'}>
              {(rate * 100).toFixed(1)}%
            </text>
            <text x="404" y="296" fontSize="7.5" fill={on ? '#15803d' : '#b91c1c'}>
              {on ? '+20.9pt' : '±0pt'}
            </text>

            <rect x="584" y="244" width="256" height="86" rx="10" fill="#fffbeb" stroke="#fed7aa" />
            <text x="600" y="264" fontSize="8" fill="#64748b">期望成本</text>
            <text x="600" y="296" fontSize="22" fontWeight="700" fill="#b45309">1.38×</text>
            <text x="676" y="296" fontSize="7.5" fill="#b45309">
              {on ? '换 20.9 个点，划算' : '白付 38%，收益为 0'}
            </text>

            <line x1="40" y1="348" x2="840" y2="348" stroke="#e2e8f0" />
            <rect x="40" y="360" width="800" height="56" rx="8" fill={on ? '#eff6ff' : '#fef2f2'} stroke={on ? '#bfdbfe' : '#fecaca'} />
            <text x="56" y="380" fontSize="9" fontWeight="600" fill={on ? '#1e40af' : '#b91c1c'}>
              {on
                ? 'Reflexion 在 HumanEval 上把 GPT-4 从 80.1% 提到 91.0%，靠的就是单元测试这种机械信号 —— 信号里带着改正所需的信息。'
                : '把测试拿掉只让模型「自己检查」，它没有新信息，只能重读同样的内容得出同样的结论，或者为了改而改。'}
            </text>
            <text x="56" y="400" fontSize="8" fill={on ? '#1e40af' : '#b91c1c'}>
              顺序：先找机械验证器（schema 校验、单测、业务规则），没有才退到模型自评，而且必须配多次采样投票。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>反思有没有信号</span>
        <button type="button" className={'demo-btn' + (on ? '' : ' primary')} onClick={() => setMode('none')}>
          无信号
        </button>
        <button type="button" className={'demo-btn' + (on ? ' primary' : '')} onClick={() => setMode('signal')}>
          有测试信号
        </button>
        <span className="demo-readout">
          总成功率 <b style={{ color: on ? '#15803d' : '#b91c1c' }}>{(rate * 100).toFixed(1)}%</b>
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          成本 1.38×
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f172a' }} />代码</span>
        <span><i style={{ background: '#bbf7d0' }} />有用信号</span>
        <span><i style={{ background: '#fecaca' }} />无信号</span>
      </div>
    </div>
  );
};

export default Reflect;
