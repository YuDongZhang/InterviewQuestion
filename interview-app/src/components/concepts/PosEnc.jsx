import React, { useMemo, useState } from 'react';
import { makeRandom, useInView } from './svgkit';

const POS = 64; // 位置 0..63，位置够多才看得出谁在动
const DIM = 8; // 画 8 个维度（4 对 sin/cos）
const DMODEL = 32; // 假装模型宽度是 32，频率阶梯和 512 维同构
const CW = 11;
const CH = 22;
const X0 = 96;
const Y0 = 132;
const TRAIN = 48; // 可学习编码的训练长度

// 第 k 维的频率：θ = 10000^(−2·floor(k/2)/d)
const freq = (k) => Math.pow(10000, (2 * Math.floor(k / 2)) / DMODEL);
const SIN = (pos, k) => (k % 2 === 0 ? Math.sin(pos / freq(k)) : Math.cos(pos / freq(k)));

const PosEnc = ({ initialTab = 'sin' }) => {
  const [wrapRef] = useInView();
  const [tab, setTab] = useState(initialTab);
  const [shift, setShift] = useState(0);

  // 可学习编码：训练时只见过 0..47，后面 16 个位置完全没见过
  const learned = useMemo(() => {
    const rnd = makeRandom(7);
    return Array.from({ length: POS }, () => Array.from({ length: DIM }, () => (rnd() - 0.5) * 1.8));
  }, []);

  const grid = tab === 'learned' ? learned : Array.from({ length: POS }, (_, p) => Array.from({ length: DIM }, (_, k) => SIN(p, k)));

  const cellFill = (v) => {
    const a = Math.min(1, Math.abs(v));
    return v >= 0 ? `rgba(29,78,216,${(0.05 + a * 0.88).toFixed(3)})` : `rgba(180,83,9,${(0.05 + a * 0.88).toFixed(3)})`;
  };

  const angleOf = (p) => ((p + shift) * 30 * Math.PI) / 180;

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">位置信息：从「加一串波」到「转一个角」</div>
        <div className="demo-hint">
          注意力本身对顺序一无所知 —— 打乱词序，结果一模一样。三种补救办法：正弦编码把位置加成固定波形，
          可学习编码给每个位置一个自由参数（但超出训练长度就失效），RoPE 则是把向量按位置旋转一个角度。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 480" className="demo-svg" role="img" aria-label="三种位置编码的对比">
          <defs>
            <clipPath id="pos-clip"><rect x="8" y="6" width="864" height="468" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#pos-clip)">
            {tab !== 'rope' ? (
              <g>
                <text x={X0} y="70" fontSize="10" fill="#94a3b8">
                  横轴 = 位置（0 到 63）　纵轴 = 前 8 个维度（4 对 sin / cos，蓝正橙负）
                </text>
                <text x={X0} y="88" fontSize="9.5" fill="#64748b">
                  {tab === 'sin'
                    ? '频率阶梯：第 0 维周期 6.3，第 6 维周期 352 —— 越往下越慢，最慢的几维在这 64 个位置里几乎看不出动'
                    : '每个位置是一整排自由参数，训练中自己学出来。前 48 个位置有数据，后 16 个位置训练时从没见过'}
                </text>

                {/* 竖线每隔 4 个位置 */}
                {Array.from({ length: POS }, (_, p) => p).filter((p) => p % 8 === 0).map((p) => (
                  <text key={`px${p}`} x={X0 + p * CW + CW / 2} y={Y0 - 8} textAnchor="middle" fontSize="9" fill="#94a3b8">
                    {p}
                  </text>
                ))}

                {grid.map((col, p) => (
                  <g key={p}>
                    {col.map((v, k) => (
                      <rect
                        key={k}
                        x={X0 + p * CW}
                        y={Y0 + k * CH}
                        width={CW - 1.5}
                        height={CH - 1.5}
                        rx="2.5"
                        fill={tab === 'learned' && p >= TRAIN ? '#f1f5f9' : cellFill(v)}
                      />
                    ))}
                  </g>
                ))}

                {/* 行标 */}
                {Array.from({ length: DIM }, (_, k) => k).map((k) => (
                  <text key={k} x={X0 - 8} y={Y0 + k * CH + 14} textAnchor="end" fontSize="8.5" fill="#64748b">
                    {k % 2 === 0 ? `sin ${k / 2}` : `cos ${Math.floor(k / 2)}`}
                  </text>
                ))}

                {tab === 'learned' ? (
                  <g>
                    <rect x={X0 + TRAIN * CW} y={Y0 - 2} width={(POS - TRAIN) * CW - 2} height={DIM * CH} fill="none" stroke="#e11d48" strokeDasharray="4 3" />
                    <text x={X0 + (TRAIN + POS) / 2 * CW} y={Y0 - 10} textAnchor="middle" fontSize="9" fill="#e11d48" fontWeight="600">
                      没见过（16 个位置）
                    </text>
                    <text x={X0} y={Y0 + DIM * CH + 24} fontSize="9.5" fill="#e11d48">
                      位置 48–63 没有训练数据，编码是随机的 —— 这就是可学习编码无法外推的原因。
                    </text>
                  </g>
                ) : (
                  <text x={X0} y={Y0 + DIM * CH + 24} fontSize="9.5" fill="#64748b">
                    低维的变化像二进制的最低位（转得快），高维像高位（几乎不动）—— 八个数码合起来，每个位置都有一个独有的组合。
                  </text>
                )}

                <text x={X0} y={Y0 + DIM * CH + 50} fontSize="9.5" fill="#475569">
                  真实模型是 512 维、位置到 4096：最慢的那几维在整个窗口里只转几十分之一圈，所以「远距离」天然由低频维度承载。
                </text>
              </g>
            ) : (
              <g>
                <text x={60} y="80" fontSize="10" fill="#94a3b8">
                  把每个二维小块当成一个指针，按位置旋转一个角度：位置 m 的向量转 mθ
                </text>

                {/* 圆 */}
                <circle cx="300" cy="262" r="118" fill="#f8fafc" stroke="#e2e8f0" />
                {Array.from({ length: 12 }, (_, i) => {
                  const a = (i * 30 * Math.PI) / 180;
                  return (
                    <line
                      key={i}
                      x1={300 + Math.cos(a) * 108}
                      y1={262 + Math.sin(a) * 108}
                      x2={300 + Math.cos(a) * 118}
                      y2={262 + Math.sin(a) * 118}
                      stroke="#cbd5e1"
                    />
                  );
                })}
                <circle cx="300" cy="262" r="2.2" fill="#94a3b8" />

                {/* 两个向量 */}
                {[{ p: 2, c: '#1d4ed8', label: '位置 m' }, { p: 5, c: '#b45309', label: '位置 n' }].map((it) => {
                  const a = angleOf(it.p);
                  const ex = 300 + Math.cos(a) * 104;
                  const ey = 262 + Math.sin(a) * 104;
                  return (
                    <g key={it.p}>
                      <line x1="300" y1="262" x2={ex} y2={ey} stroke={it.c} strokeWidth="2.4" markerEnd={`url(#pos-arrow-${it.p})`} />
                      <circle cx={ex} cy={ey} r="3.4" fill={it.c} />
                      <text
                        x={300 + Math.cos(a) * 128}
                        y={262 + Math.sin(a) * 128 + 4}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="700"
                        fill={it.c}
                      >
                        {it.label}
                      </text>
                    </g>
                  );
                })}

                {/* 夹角弧 */}
                <path
                  d={`M ${300 + Math.cos(angleOf(2)) * 54} ${262 + Math.sin(angleOf(2)) * 54} A 54 54 0 0 1 ${300 + Math.cos(angleOf(5)) * 54} ${
                    262 + Math.sin(angleOf(5)) * 54
                  }`}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="2"
                />
                <text
                  x={300 + Math.cos((angleOf(2) + angleOf(5)) / 2) * 74}
                  y={262 + Math.sin((angleOf(2) + angleOf(5)) / 2) * 74 + 3}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#0f766e"
                >
                  (n − m)θ = {(5 - 2) * 30}°
                </text>

                <text x="500" y="120" fontSize="11" fontWeight="700" fill="#0f172a">
                  为什么旋转能编码相对位置
                </text>
                <text x="500" y="144" fontSize="10" fill="#475569">
                  两个旋转后的向量做点积，夹角只由角度差决定：
                </text>
                <text x="500" y="168" fontSize="10.5" fontWeight="600" fill="#1d4ed8">
                  ⟨R(mθ)q, R(nθ)k⟩ = qᵀR((n−m)θ)k
                </text>
                <text x="500" y="194" fontSize="10" fill="#475569">
                  所以「绝对位置」被换成了「相对位移」，只跟 n − m 有关。
                </text>

                <rect x="500" y="214" width="330" height="88" rx="8" fill="#f0fdfa" stroke="#99f6e4" />
                <text x="516" y="236" fontSize="10" fontWeight="700" fill="#0f766e">
                  {shift === 0 ? '点下面的按钮，把整句话往后挪' : `已经整体后移 ${shift} 个位置`}
                </text>
                <text x="516" y="256" fontSize="9.5" fill="#334155">
                  绝对角度：m = {(2 + shift) * 30}° → n = {(5 + shift) * 30}°
                </text>
                <text x="516" y="274" fontSize="9.5" fill="#334155">
                  相对夹角：还是 {30 * 3}° —— 这就是平移不变
                </text>
                <text x="516" y="292" fontSize="9" fill="#94a3b8">
                  对比可学习编码：位置一变，参数全变。
                </text>

                <text x="500" y="330" fontSize="9.5" fill="#64748b">
                  工程上的好处：不用额外加参数、不受训练长度限制（配 NTK / YaRN 还能外推）、
                </text>
                <text x="500" y="348" fontSize="9.5" fill="#64748b">
                  而且只作用在 q 和 k 上，v 不动 —— 因为要算的只有内积。
                </text>

                <text x="60" y="404" fontSize="9.5" fill="#475569">
                  真实模型里不是二维，而是把 128 维切成 64 个二维小块，每块用不同的角速度 θᵢ = 10000^(−2i/d)。
                </text>
                <text x="60" y="424" fontSize="9.5" fill="#475569">
                  低维转得快（管近距离细节），高维转得慢（管远距离粗定位），和正弦编码的频率阶梯是一回事。
                </text>
              </g>
            )}

            <line x1="40" y1="442" x2="840" y2="442" stroke="#e2e8f0" />
          </g>

          {[{ p: 2, c: '#1d4ed8' }, { p: 5, c: '#b45309' }].map((it) => (
            <defs key={it.p}>
              <marker id={`pos-arrow-${it.p}`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" fill={it.c} />
              </marker>
            </defs>
          ))}
        </svg>
      </div>

      <div className="demo-controls">
        <button type="button" className={'demo-btn' + (tab === 'sin' ? ' primary' : '')} onClick={() => setTab('sin')}>
          正弦编码
        </button>
        <button type="button" className={'demo-btn' + (tab === 'learned' ? ' primary' : '')} onClick={() => setTab('learned')}>
          可学习编码
        </button>
        <button type="button" className={'demo-btn' + (tab === 'rope' ? ' primary' : '')} onClick={() => setTab('rope')}>
          RoPE
        </button>
        {tab === 'rope' ? (
          <button type="button" className="demo-btn" onClick={() => setShift((v) => v + 3)}>
            整体后移 3 位
          </button>
        ) : null}
        <span className="demo-readout">
          {tab === 'sin' ? '64 个位置 × 8 维，没有两个位置完全一样' : tab === 'learned' ? '训练长度 48，用到 64 就开始瞎猜' : `已后移 ${shift} 位 · 相对夹角恒为 90°`}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1d4ed8' }} />正值 / 位置 m</span>
        <span><i style={{ background: '#b45309' }} />负值 / 位置 n</span>
        <span><i style={{ background: '#0f766e' }} />相对夹角</span>
        <span>RoPE 只旋转 q 和 k，不动 v</span>
      </div>
    </div>
  );
};

export default PosEnc;
