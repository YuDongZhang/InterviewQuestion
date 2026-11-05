import React, { useState } from 'react';
import { useInView } from './svgkit';

const SCHEMES = [
  { id: 'full', name: '30 fps 全帧', fps: '30 fps', res: '336²', frames: 18000, per: 576, c: '#dc2626' },
  { id: 'f1_336', name: '1 fps', fps: '1 fps', res: '336²', frames: 600, per: 576, c: '#b45309' },
  { id: 'f1_224', name: '1 fps 小图', fps: '1 fps', res: '224²', frames: 600, per: 256, c: '#b45309' },
  { id: 'f05_224', name: '0.5 fps 小图', fps: '0.5 fps', res: '224²', frames: 300, per: 256, c: '#15803d' },
  { id: 'key', name: '关键帧 60 帧', fps: '场景切换', res: '336²', frames: 60, per: 576, c: '#15803d' },
];

const CTX = 32768;

const Framebudget = ({ initialScheme = 'f1_336' }) => {
  const [wrapRef] = useInView();
  const [sid, setSid] = useState(initialScheme);

  const cur = SCHEMES.find((s) => s.id === sid) || SCHEMES[1];
  const rows = SCHEMES.map((s) => ({ ...s, t: s.frames * s.per }));

  const maxT = 10368000;
  const X0 = 178;
  const XW = 400;
  const lx = (t) => X0 + ((Math.log10(t) - 4) / (Math.log10(maxT) - 4)) * XW;

  const curT = cur.frames * cur.per;
  const over = curT / CTX;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">帧率是第一决策，不是模型</div>
        <div className="demo-hint">
          一个 10 分钟视频，30fps 全帧是 1,800 万帧里的 18,000 帧，配 336² 就是 1,037 万 token——是 32k 上下文的 316 倍，根本塞不进去。
          所以视频理解的第一决策是「采多少帧」：全帧和关键帧差 300 倍，这个差距比模型之间的价差还大两个数量级。
          帧率该由「你关心的事件有多快」定：数人 1 fps 够，判有没有摔倒至少要 5 fps，因为摔倒过程只有零点几秒。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 408" className="demo-svg" role="img" aria-label="视频帧采样方案的 token 预算">
          <defs>
            <clipPath id="fb-clip"><rect x="4" y="2" width="872" height="404" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#fb-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">10 分钟视频（600 秒）的五种采法</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">条长按对数刻度；最右一列是「比 32k 上下文大多少倍」</text>

            <text x="40" y="62" fontSize="6.4" fill="#94a3b8">方案</text>
            <text x={X0} y="62" fontSize="6.4" fill="#94a3b8">总 token（对数）</text>
            <text x="626" y="62" fontSize="6.4" fill="#94a3b8">token</text>
            <text x="700" y="62" fontSize="6.4" fill="#94a3b8">成本/视频</text>
            <text x="782" y="62" fontSize="6.4" fill="#94a3b8">超 32k</text>

            {rows.map((r, i) => {
              const y = 74 + i * 34;
              const on = r.id === cur.id;
              const ov = r.t / CTX;
              return (
                <g key={r.id}>
                  <rect x="40" y={y} width="800" height="30" rx="5" fill={on ? '#f8fafc' : '#ffffff'} />
                  {on && <rect x="40" y={y} width="3" height="30" rx="1.5" fill={r.c} />}

                  <text x="52" y={y + 13} fontSize="7" fontWeight={on ? 700 : 500} fill={on ? '#0f172a' : '#64748b'}>{r.name}</text>
                  <text x="52" y={y + 24} fontSize="6" fill="#94a3b8">{r.fps} · {r.frames.toLocaleString()} 帧 · {r.res}</text>

                  <rect x={X0} y={y + 9} width={Math.max(2, lx(r.t) - X0)} height="12" rx="6" fill={r.c} fillOpacity={on ? 0.85 : 0.28} />

                  <text x="626" y={y + 18} fontSize="6.8" fontWeight={on ? 700 : 400} fill={on ? r.c : '#94a3b8'}>
                    {r.t >= 1e6 ? `${(r.t / 1e6).toFixed(2)} M` : `${(r.t / 1000).toFixed(1)}k`}
                  </text>
                  <text x="700" y={y + 18} fontSize="6.8" fill={on ? '#475569' : '#94a3b8'}>¥{((r.t * 1) / 1e6).toFixed(3)}</text>
                  <text x="782" y={y + 18} fontSize="6.8" fontWeight={on ? 700 : 400} fill={ov > 10 ? '#dc2626' : ov > 3 ? '#b45309' : '#15803d'}>
                    {ov >= 2 ? `${ov.toFixed(ov > 100 ? 0 : 1)}×` : ov > 1 ? `${ov.toFixed(1)}×` : '放得下'}
                  </text>
                </g>
              );
            })}

            <text x="40" y="252" fontSize="6.3" fill="#94a3b8">
              全帧与关键帧相差 300 倍 —— 模型之间的价差通常只有 10 到 30 倍，所以先定帧率再看模型。
            </text>

            <g>
              <rect x="40" y="264" width="256" height="72" rx="9" fill="#ffffff" stroke={cur.c} strokeOpacity="0.45" />
              <text x="54" y="282" fontSize="6.4" fill="#94a3b8">当前方案</text>
              <text x="54" y="300" fontSize="8" fontWeight="700" fill={cur.c}>{cur.name}</text>
              <text x="54" y="316" fontSize="6.6" fill="#475569">{cur.frames.toLocaleString()} 帧 × {cur.per} token</text>
              <text x="54" y="328" fontSize="6.6" fill="#475569">合计 {curT.toLocaleString()} token</text>

              <rect x="312" y="264" width="256" height="72" rx="9" fill="#ffffff" stroke="#e2e8f0" />
              <text x="326" y="282" fontSize="6.4" fill="#94a3b8">能不能塞进上下文</text>
              <text x="326" y="300" fontSize="8" fontWeight="700" fill={over > 1 ? '#dc2626' : '#15803d'}>
                {over > 1 ? `超 32k 的 ${over.toFixed(over > 100 ? 0 : 1)} 倍` : '放得进 32k'}
              </text>
              <text x="326" y="316" fontSize="6.6" fill="#475569">
                {over > 4 ? '必须走两级漏斗：粗扫定时间段，再精查' : over > 1 ? '要分段处理，或者上长上下文模型' : '可以一次喂完，延迟可控'}
              </text>
              <text x="326" y="328" fontSize="6.6" fill="#94a3b8">128k 模型能放宽 4 倍，但单价也更贵</text>

              <rect x="584" y="264" width="256" height="72" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
              <text x="598" y="282" fontSize="6.4" fill="#94a3b8">这一档能看清多快的事</text>
              <text x="598" y="300" fontSize="7.4" fontWeight="700" fill="#0f172a">
                {cur.frames >= 18000 ? '连续动作' : cur.frames >= 600 ? '1 秒级事件' : cur.frames >= 300 ? '2 秒级事件' : '场景切换'}
              </text>
              <text x="598" y="316" fontSize="6.6" fill="#475569">
                {cur.frames >= 18000 ? '能判动作是否规范，但几乎不可能全用' : cur.frames >= 600 ? '数人数、找人、看流程步骤' : cur.frames >= 300 ? '看整个片段的主题变化' : '知道「讲了哪几段」，不知道「怎么动的」'}
              </text>
              <text x="598" y="328" fontSize="6.6" fill="#94a3b8">帧率由「事件有多快」定，不是越高越好</text>
            </g>

            <rect x="40" y="348" width="800" height="46" rx="9" fill="#ffffff" stroke="#e2e8f0" />
            <text x="56" y="366" fontSize="7" fontWeight="700" fill="#b45309">别忘了解码：10 分钟 1080p 视频在 CPU 上要 3 到 10 分钟</text>
            <text x="56" y="380" fontSize="6.5" fill="#475569">
              ffmpeg 的 -vf fps=1 是「全解码再丢帧」，白干 17,400 帧的活；走关键帧索引或 GPU 硬解能快 5 到 20 倍。GPU 算力省下来了，CPU 全花在解码上，是最常见的一类白忙。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>采样</span>
        {SCHEMES.map((s) => (
          <button key={s.id} type="button" className={'demo-btn' + (sid === s.id ? ' primary' : '')} onClick={() => setSid(s.id)}>
            {s.name}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          {curT.toLocaleString()} token · ¥{((curT * 1) / 1e6).toFixed(3)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#dc2626' }} />放不进上下文</span>
        <span><i style={{ background: '#b45309' }} />要分段</span>
        <span><i style={{ background: '#15803d' }} />能一次喂完</span>
      </div>
    </div>
  );
};

export default Framebudget;
