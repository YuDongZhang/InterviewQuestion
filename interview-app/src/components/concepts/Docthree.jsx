import React, { useState } from 'react';
import { useInView } from './svgkit';

const DOCS = [
  {
    id: 'pdf',
    name: '有文本层的 PDF',
    sub: '券商年报、Word 导出的 PDF',
    A: { tok: 9216, acc: 99.2, fake: 1.1, lat: 1760 },
    B: { tok: 1500, acc: 99.5, fake: 0.0, lat: 50 },
    C: { tok: 1500, acc: 97.5, fake: 0.1, lat: 180 },
    verdict: '直接抽文本，模型完全不必参与',
  },
  {
    id: 'scan',
    name: '扫描件',
    sub: '打印后拍的合同、传真件',
    A: { tok: 9216, acc: 98.0, fake: 4.2, lat: 1760 },
    B: null,
    C: { tok: 1500, acc: 97.0, fake: 0.3, lat: 180 },
    verdict: 'OCR 加版面，错了是「空着」，规则能抓住',
  },
  {
    id: 'hand',
    name: '手写票据',
    sub: '报销单、货运单',
    A: { tok: 9216, acc: 91.0, fake: 8.5, lat: 1760 },
    B: null,
    C: { tok: 1500, acc: 76.0, fake: 1.2, lat: 180 },
    verdict: '只有这里多模态明显赢，但必须配数字校验',
  },
];

const ROUTES = [
  { k: 'A', name: '截图直喂多模态', c: '#b45309' },
  { k: 'B', name: 'PDF 抽文本', c: '#15803d' },
  { k: 'C', name: 'OCR + 版面分析', c: '#2563eb' },
];

const PRICE = 1.0;

const Docthree = ({ initialDoc = 'scan' }) => {
  const [wrapRef] = useInView();
  const [did, setDid] = useState(initialDoc);

  const cur = DOCS.find((d) => d.id === did) || DOCS[1];
  const rows = ROUTES.map((r) => ({ ...r, d: cur[r.k] }));

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">文档解析的三条路</div>
        <div className="demo-hint">
          切换文档类型，看三条路的表现。注意最下面那根条是「可信准确率」——把「编造」从准确率里扣掉之后剩下的东西。
          扫描件这一档最能说明问题：截图直喂的声称准确率 98%，看着比 OCR 的 97% 高，但扣掉 4.2% 的编造只剩 93.8%，反而更低。
          漏读会让你发现（字段空着，校验规则能抓），编造不会（数字有值、格式正确、语气自信）。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 424" className="demo-svg" role="img" aria-label="文档解析三条路的成本与可信度对比">
          <defs>
            <clipPath id="dt-clip"><rect x="4" y="2" width="872" height="420" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#dt-clip)">
            <text x="40" y="26" fontSize="8.5" fontWeight="700" fill="#0f172a">{cur.name} · 一页 A4 的三条路</text>
            <text x="40" y="40" fontSize="6.5" fill="#94a3b8">{cur.sub}　—　{cur.verdict}</text>

            {rows.map((r, i) => {
              const x = 40 + i * 272;
              const no = !r.d;
              return (
                <g key={r.k}>
                  <rect
                    x={x} y="52" width="256" height="132" rx="9"
                    fill={no ? '#fafafa' : '#ffffff'}
                    stroke={no ? '#e2e8f0' : r.c}
                    strokeOpacity={no ? 1 : 0.45}
                    strokeDasharray={no ? '4 3' : '0'}
                  />
                  <rect x={x} y="52" width="256" height="22" rx="9" fill={no ? '#f1f5f9' : r.c} fillOpacity={no ? 1 : 0.1} />
                  <text x={x + 14} y="67" fontSize="7.8" fontWeight="700" fill={no ? '#94a3b8' : r.c}>
                    {r.k} · {r.name}
                  </text>

                  {no ? (
                    <>
                      <text x={x + 14} y="98" fontSize="7" fill="#94a3b8">这一路不适用</text>
                      <text x={x + 14} y="114" fontSize="6.5" fill="#cbd5e1">没有文本层，抽不出字符</text>
                      <text x={x + 14} y="130" fontSize="6.5" fill="#cbd5e1">强行抽会得到空字符串</text>
                      <text x={x + 14} y="158" fontSize="6.5" fill="#94a3b8">不是「效果差」，是「做不了」</text>
                    </>
                  ) : (
                    <>
                      <text x={x + 14} y="92" fontSize="6.3" fill="#94a3b8">token/页</text>
                      <text x={x + 62} y="92" fontSize="8.2" fontWeight="700" fill="#0f172a">{r.d.tok.toLocaleString()}</text>
                      <text x={x + 130} y="92" fontSize="6.3" fill="#94a3b8">成本/页</text>
                      <text x={x + 172} y="92" fontSize="7.2" fill="#475569">¥{((r.d.tok * PRICE) / 1e6).toFixed(4)}</text>

                      <text x={x + 14} y="110" fontSize="6.3" fill="#94a3b8">延迟/页</text>
                      <text x={x + 62} y="110" fontSize="7.2" fill="#475569">{r.d.lat.toLocaleString()} ms</text>

                      <line x1={x + 14} y1="120" x2={x + 242} y2="120" stroke="#f1f5f9" />

                      <text x={x + 14} y="134" fontSize="6.3" fill="#94a3b8">声称准确率</text>
                      <text x={x + 74} y="134" fontSize="7.4" fontWeight="700" fill="#0f172a">{r.d.acc.toFixed(1)}%</text>
                      <text x={x + 140} y="134" fontSize="6.3" fill="#94a3b8">编造</text>
                      <text x={x + 168} y="134" fontSize="7.4" fontWeight="700" fill={r.d.fake > 2 ? '#dc2626' : '#64748b'}>
                        {r.d.fake.toFixed(1)}%
                      </text>

                      <text x={x + 14} y="158" fontSize="6.5" fontWeight="700" fill={r.c}>可信 {(r.d.acc - r.d.fake).toFixed(1)}%</text>
                      <rect x={x + 74} y="149" width="168" height="11" rx="5.5" fill="#f1f5f9" />
                      <rect x={x + 74} y="149" width={Math.max(2, ((r.d.acc - r.d.fake) / 100) * 168)} height="11" rx="5.5" fill={r.c} fillOpacity="0.8" />
                      <rect
                        x={x + 74 + Math.max(2, ((r.d.acc - r.d.fake) / 100) * 168) - 1}
                        y="149" width="2" height="11" fill="#ffffff"
                      />
                    </>
                  )}
                </g>
              );
            })}

            {/* 对比表 */}
            <text x="40" y="206" fontSize="8" fontWeight="700" fill="#0f172a">为什么「98% 对 97%」不代表前者更好</text>

            {[
              { k: 'acc', label: '声称准确率', fmt: (d) => `${d.acc.toFixed(1)}%`, sub: '把它当成「模型对了多少」' },
              { k: 'fake', label: '其中是编的', fmt: (d) => `${d.fake.toFixed(1)}%`, sub: '数字有值、格式正确，但没读到' },
              { k: 'real', label: '扣掉编造剩下', fmt: (d) => `${(d.acc - d.fake).toFixed(1)}%`, sub: '这才是能进下游系统的比例' },
            ].map((row, ri) => {
              const y = 220 + ri * 44;
              return (
                <g key={row.k}>
                  <text x="40" y={y + 12} fontSize="7" fontWeight="600" fill="#475569">{row.label}</text>
                  <text x="40" y={y + 24} fontSize="6.2" fill="#94a3b8">{row.sub}</text>
                  {rows.map((r, i) => {
                    const x = 218 + i * 212;
                    if (!r.d) {
                      return (
                        <text key={r.k} x={x + 8} y={y + 15} fontSize="6.5" fill="#cbd5e1">不适用</text>
                      );
                    }
                    const v = row.k === 'real' ? r.d.acc - r.d.fake : r.d[row.k];
                    const isKey = row.k === 'real';
                    return (
                      <g key={r.k}>
                        <rect x={x} y={y + 2} width="192" height="20" rx="4" fill={isKey ? '#f8fafc' : '#ffffff'} />
                        <rect
                          x={x} y={y + 2}
                          width={Math.max(row.k === 'fake' ? 5 : 1.5, (v / 100) * 192)}
                          height="20" rx="4"
                          fill={row.k === 'fake' ? '#dc2626' : r.c}
                          fillOpacity={isKey ? 0.75 : row.k === 'fake' ? 0.9 : 0.2}
                        />
                        <text
                          x={row.k === 'fake' ? x + 12 : x + 8}
                          y={y + 16}
                          fontSize={row.k === 'fake' ? 7.6 : 7.2}
                          fontWeight={isKey || row.k === 'fake' ? 700 : 500}
                          fill={isKey || row.k === 'fake' ? '#ffffff' : '#475569'}
                        >
                          {row.fmt(r.d)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            <rect x="40" y="356" width="800" height="54" rx="9" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="56" y="374" fontSize="7.4" fontWeight="700" fill="#b45309">多模态的 98% 里，有一部分不是「读错」而是「没读到却编了一个」</text>
            <text x="56" y="390" fontSize="6.6" fill="#475569">
              漏读会让流程卡住（必填项缺失 → 人工介入），系统失败得明显；编造会直接流进下游，失败得隐蔽。
            </text>
            <text x="56" y="402" fontSize="6.6" fill="#475569">
              所以选型不能只看准确率一个数，要看错的时候是怎么错的 —— 结构化校验（明细之和等于合计）比模型更可靠。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>文档</span>
        {DOCS.map((d) => (
          <button key={d.id} type="button" className={'demo-btn' + (did === d.id ? ' primary' : '')} onClick={() => setDid(d.id)}>
            {d.name}
          </button>
        ))}
        <span className="demo-readout" style={{ marginLeft: 'auto' }}>
          A {(cur.A.acc - cur.A.fake).toFixed(1)}% · C {(cur.C.acc - cur.C.fake).toFixed(1)}%
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#b45309' }} />截图直喂多模态</span>
        <span><i style={{ background: '#15803d' }} />PDF 抽文本</span>
        <span><i style={{ background: '#2563eb' }} />OCR + 版面分析</span>
      </div>
    </div>
  );
};

export default Docthree;
