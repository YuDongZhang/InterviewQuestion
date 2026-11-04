import React, { useState } from 'react';
import { useInView } from './svgkit';

const KIND = {
  T: { c: '#7c3aed', bg: '#f5f3ff', label: '思考' },
  A: { c: '#1d4ed8', bg: '#eff6ff', label: '动作' },
  O: { c: '#0f766e', bg: '#f0fdfa', label: '观察' },
  F: { c: '#b45309', bg: '#fffbeb', label: '结论' },
};

const STEPS = [
  { k: 'T', txt: '用户问能不能退，先确认订单状态' },
  { k: 'A', txt: 'query_order({"order_id":"A1024"})' },
  { k: 'O', txt: '{"error":"order not found"}' },
  { k: 'A', txt: 'query_order({"order_id":"A1024"})', flag: 'repeat1' },
  { k: 'O', txt: '{"error":"order not found"}' },
  { k: 'A', txt: 'query_order({"order_id":"A1024"})', flag: 'repeat2' },
  { k: 'A', txt: 'get_refund_status({"order_id":"A1024"})', flag: 'halluc' },
  { k: 'O', txt: '该商品为定制类，拆封后不支持无理由退货' },
  { k: 'F', txt: '根据政策，7 天内可以退（与上一步观察相反）', flag: 'conflict' },
];

const FLAGS = {
  repeat1: { tag: '绕圈 ①', color: '#b45309', act: '提示换路' },
  repeat2: { tag: '绕圈 ②', color: '#b91c1c', act: '直接终止' },
  halluc: { tag: '幻觉工具', color: '#b91c1c', act: '白名单拒绝' },
  conflict: { tag: '忽略观察', color: '#b91c1c', act: '拒绝输出' },
};

const DETECTORS = [
  { name: '同参数重复计数', hit: '第 4、6 步', ok: true },
  { name: '工具与参数白名单', hit: '第 7 步', ok: true },
  { name: '结论与观察一致性', hit: '第 9 步', ok: true },
  { name: '必填槽位检查', hit: '未命中', ok: false },
];

const ReactTrace = ({ initialMode = 'detect' }) => {
  const [wrapRef] = useInView();
  const [mode, setMode] = useState(initialMode);
  const on = mode === 'detect';

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">一次跑歪的 ReAct，四个检测器各抓到什么</div>
        <div className="demo-hint">
          这是同一段 9 步轨迹。切到「宿主侧检测」，四类坏法各在对应那一步被标出来 —— 绕圈的第二次只提示换路、第三次直接终止；
          幻觉工具被白名单挡掉；最后一步的结论和观察相反。切到「只靠提示词」，一个都拦不住。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 540" className="demo-svg" role="img" aria-label="ReAct 轨迹与四类失败检测">
          <defs>
            <clipPath id="rt-clip"><rect x="6" y="4" width="868" height="532" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#rt-clip)">
            <text x="40" y="34" fontSize="9.5" fill="#94a3b8">Thought / Action / Observation 交替</text>
            <text x="556" y="34" fontSize="9.5" fill="#94a3b8">宿主侧检测器</text>

            {STEPS.map((s, i) => {
              const y = 48 + i * 44;
              const kind = KIND[s.k];
              const flag = s.flag && on ? FLAGS[s.flag] : null;
              return (
                <g key={i}>
                  <rect x="40" y={y} width="500" height="38" rx="7" fill={flag ? '#fef2f2' : '#ffffff'} stroke={flag ? '#fecaca' : '#e2e8f0'} />
                  <rect x="40" y={y} width="3.5" height="38" rx="2" fill={flag ? flag.color : kind.c} />
                  <rect x="52" y={y + 10} width="18" height="18" rx="4" fill={kind.bg} />
                  <text x="61" y={y + 23} textAnchor="middle" fontSize="8" fontWeight="700" fill={kind.c}>{s.k}</text>
                  <text x="78" y={y + 17} fontSize="8" fill="#64748b">{i + 1}.</text>
                  <text x="94" y={y + 17} fontSize="8" fill="#0f172a" fontFamily={s.k === 'A' || s.k === 'O' ? 'monospace' : 'inherit'}>
                    {s.txt.length > 44 ? `${s.txt.slice(0, 44)}…` : s.txt}
                  </text>
                  <text x="94" y={y + 30} fontSize="7" fill="#94a3b8">{kind.label}</text>
                  {flag ? (
                    <>
                      <rect x="430" y={y + 8} width="58" height="14" rx="7" fill={flag.color} />
                      <text x="459" y={y + 18} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff">{flag.tag}</text>
                      <text x="532" y={y + 18} textAnchor="end" fontSize="7" fill={flag.color}>{flag.act}</text>
                    </>
                  ) : null}
                </g>
              );
            })}

            {/* 检测器面板 */}
            <rect x="556" y="48" width="284" height="200" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="572" y="68" fontSize="8.5" fontWeight="700" fill="#0f172a">
              {on ? '四个检测器（都在宿主侧）' : '提示词里写的「请注意」'}
            </text>
            {DETECTORS.map((d, i) => {
              const y = 82 + i * 42;
              return (
                <g key={d.name}>
                  <text x="572" y={y + 10} fontSize="8" fill="#334155">{d.name}</text>
                  <rect x="572" y={y + 16} width="74" height="14" rx="7" fill={on ? (d.ok ? '#fef2f2' : '#f1f5f9') : '#f1f5f9'} />
                  <text x="609" y={y + 26} textAnchor="middle" fontSize="6.5" fontWeight="600" fill={on ? (d.ok ? '#b91c1c' : '#94a3b8') : '#94a3b8'}>
                    {on ? d.hit : '未生效'}
                  </text>
                  <text x="656" y={y + 26} fontSize="7" fill="#64748b">
                    {on ? (d.ok ? `已拦 ${d.hit.split('、').length} 处` : '本轨迹未触发') : '和别的 token 一样被忽略'}
                  </text>
                </g>
              );
            })}

            {/* 结果 */}
            <rect x="556" y="272" width="284" height="88" rx="10" fill={on ? '#f0fdf4' : '#fef2f2'} stroke={on ? '#bbf7d0' : '#fecaca'} />
            <text x="572" y="292" fontSize="8.5" fill="#64748b">最终结果</text>
            <text x="572" y="312" fontSize="9.5" fontWeight="700" fill={on ? '#15803d' : '#b91c1c'}>
              {on ? '拒绝输出，转人工' : '输出了错误结论'}
            </text>
            <text x="572" y="330" fontSize="7.5" fill={on ? '#15803d' : '#b91c1c'}>
              {on ? '3 处被拦，1 处提示换路' : '「7 天内可以退」与观察相反'}
            </text>
            <text x="572" y="348" fontSize="7.5" fill={on ? '#15803d' : '#b91c1c'}>
              {on ? '模型全程没有「配合」过' : '提示词本身也在被摊薄的上下文里'}
            </text>

            <rect x="556" y="372" width="284" height="88" rx="10" fill="#ffffff" stroke="#e2e8f0" />
            <text x="572" y="392" fontSize="8.5" fontWeight="700" fill="#0f172a">为什么提示词拦不住</text>
            <foreignObject x="572" y="400" width="252" height="52">
              <div style={{ fontSize: '7.5px', lineHeight: 1.55, color: '#475569', fontFamily: 'inherit' }}>
                提示词是一条要模型主动遵守的指令；检测器是一段不经过模型的代码。前者会被对抗输入覆盖、被长上下文摊薄，后者不会。
              </div>
            </foreignObject>

            <line x1="40" y1="452" x2="840" y2="452" stroke="#e2e8f0" />
            <rect x="40" y="464" width="800" height="56" rx="8" fill={on ? '#eff6ff' : '#fef2f2'} stroke={on ? '#bfdbfe' : '#fecaca'} />
            <text x="56" y="484" fontSize="9" fontWeight="600" fill={on ? '#1e40af' : '#b91c1c'}>
              {on
                ? '四类坏法的对策全在宿主侧：参数重复计数、工具白名单、结论一致性、必填槽位 —— 都不依赖模型配合。'
                : '关掉检测后，同一段轨迹一路跑到底，最后一步的结论和上一步的观察直接相反，也没人拦。'}
            </text>
            <text x="56" y="502" fontSize="8" fill={on ? '#1e40af' : '#b91c1c'}>
              能用代码保证的，绝不用提示词保证。这是 Agent 工程和 Prompt 工程最大的区别。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>防护方式</span>
        <button type="button" className={'demo-btn' + (on ? '' : ' primary')} onClick={() => setMode('prompt')}>
          只靠提示词
        </button>
        <button type="button" className={'demo-btn' + (on ? ' primary' : '')} onClick={() => setMode('detect')}>
          宿主侧检测
        </button>
        <span className="demo-readout">
          拦截 <b style={{ color: on ? '#15803d' : '#b91c1c' }}>{on ? 3 : 0}</b> 处
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          提示 {on ? 1 : 0} 处
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#7c3aed' }} />思考</span>
        <span><i style={{ background: '#1d4ed8' }} />动作</span>
        <span><i style={{ background: '#0f766e' }} />观察</span>
        <span><i style={{ background: '#b45309' }} />结论</span>
        <span><i style={{ background: '#b91c1c' }} />被拦</span>
      </div>
    </div>
  );
};

export default ReactTrace;
