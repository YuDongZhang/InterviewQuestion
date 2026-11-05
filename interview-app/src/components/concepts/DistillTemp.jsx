import React, { useState } from 'react';
import { useInView } from './svgkit';

const CLS = ['猫', '狗', '狐狸', '汽车', '飞机'];
const TEACHER = [5.0, 3.0, 1.0, 0.5, -1.0];
const STUDENT = [4.6, 2.5, 0.8, 0.3, -0.9];

const softmax = (z, T) => {
  const s = z.map((v) => v / T);
  const m = Math.max(...s);
  const e = s.map((v) => Math.exp(v - m));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
};
const entropy = (p) => -p.reduce((s, q) => s + (q > 0 ? q * Math.log(q) : 0), 0);

const DistillTemp = ({ initialT = 1 }) => {
  const [wrapRef] = useInView();
  const [T, setT] = useState(initialT);

  const hard = [1, 0, 0, 0, 0];
  const tp = softmax(TEACHER, T);
  const sp = softmax(STUDENT, T);
  const hT = entropy(tp);
  const hS = entropy(sp);
  const MAXH = Math.log(CLS.length);

  const PANELS = [
    { k: '硬标签（one-hot）', p: hard, c: '#94a3b8', note: '只有一个 1，其余全 0' },
    { k: `教师软标签 T=${T}`, p: tp, c: '#b45309', note: `熵 ${hT.toFixed(2)} ／ 上限 ${MAXH.toFixed(2)}` },
    { k: '学生（模仿形状）', p: sp, c: '#2563eb', note: `熵 ${hS.toFixed(2)}，与教师差 ${Math.abs(hT - hS).toFixed(3)}` },
  ];

  return (
    <div className="demo-wrap" ref={wrapRef}>
      <div className="demo-head">
        <div className="demo-title">软标签里那 0.116，就是「狗和猫很像」</div>
        <div className="demo-hint">
          同一个教师模型对一张猫图的判断，三种表示。硬标签只告诉你答案是猫；软标签还告诉你狗排第二、狐狸第三。
          拉温度滑块：T 越大，分布越平，那些「第二名、第三名」的相对关系被放大得越清楚——这才是蒸馏真正要传的东西。
          学生那栏不是抄答案，是抄形状。
        </div>
      </div>

      <div className="demo-body">
        <svg viewBox="0 0 880 470" className="demo-svg" role="img" aria-label="硬标签与不同温度下的软标签分布">
          <defs>
            <clipPath id="dt-clip"><rect x="4" y="2" width="872" height="466" rx="12" /></clipPath>
          </defs>
          <g clipPath="url(#dt-clip)">
            {PANELS.map((pan, pi) => {
              const x0 = 40 + pi * 244;
              return (
                <g key={pan.k}>
                  <rect x={x0} y="30" width="228" height="228" rx="10" fill="#ffffff" stroke="#e2e8f0" />
                  <text x={x0 + 12} y="50" fontSize="7.8" fontWeight="700" fill={pan.c}>{pan.k}</text>
                  {CLS.map((c, i) => {
                    const y = 64 + i * 34;
                    const w = pan.p[i] * 150;
                    return (
                      <g key={c}>
                        <text x={x0 + 12} y={y + 14} fontSize="7.5" fill="#475569">{c}</text>
                        <rect x={x0 + 40} y={y + 4} width="150" height="14" rx="2" fill="#f1f5f9" />
                        <rect x={x0 + 40} y={y + 4} width={Math.max(0.8, w)} height="14" rx="2" fill={pan.c} fillOpacity={i === 0 ? 0.9 : 0.55} />
                        <text x={x0 + 194} y={y + 15} fontSize="6.8" fill={pan.p[i] > 0.05 ? pan.c : '#94a3b8'} fontWeight={i === 0 ? 700 : 400}>
                          {pan.p[i].toFixed(3)}
                        </text>
                      </g>
                    );
                  })}
                  <text x={x0 + 12} y="248" fontSize="6.5" fill="#94a3b8">{pan.note}</text>
                </g>
              );
            })}

            {/* 熵条 */}
            <text x="40" y="286" fontSize="7.5" fill="#64748b">教师分布的熵（越大越平）</text>
            <rect x="160" y="276" width="480" height="12" rx="3" fill="#f1f5f9" />
            <rect x="160" y="276" width={(hT / MAXH) * 480} height="12" rx="3" fill="#b45309" fillOpacity="0.8" />
            <line x1={160 + 480} y1="272" x2={160 + 480} y2="292" stroke="#cbd5e1" />
            <text x="646" y="286" fontSize="7" fill="#64748b">{hT.toFixed(2)} / {MAXH.toFixed(2)}</text>

            {/* 说明 */}
            <rect x="40" y="304" width="400" height="150" rx="10" fill="#eff6ff" stroke="#bfdbfe" />
            <text x="56" y="324" fontSize="8" fontWeight="700" fill="#1e40af">温度到底在做什么</text>
            <text x="56" y="344" fontSize="7.2" fill="#1e40af">
              原始的 logit 差是 5.0 对 3.0，指数化之后成了 0.857 对 0.116 —— 第二名被压到感知不到的角落。
            </text>
            <text x="56" y="362" fontSize="7.2" fill="#1e40af">
              除以 T 相当于把「差距」按比例缩小：T=4 时变成 1.25 对 0.75，两者就都看得见了。
            </text>
            <text x="56" y="380" fontSize="7.2" fill="#1e40af">
              小概率类的信息在这个温度下被放大，学生才学得到「狗和猫是一类东西」。
            </text>
            <text x="56" y="402" fontSize="7.2" fill="#1e40af" fontWeight="600">
              蒸馏损失 = α·KL(教师_T ‖ 学生_T) + (1−α)·交叉熵(硬标签)
            </text>
            <text x="56" y="420" fontSize="7" fill="#1e40af" opacity="0.85">
              注意 KL 那一项在训练时要用同一个 T，推理时学生在 T=1 下跑。
            </text>
            <text x="56" y="438" fontSize="7" fill="#1e40af" opacity="0.85">
              T 一般取 2 到 8。T 太大时所有类都趋平，连「猫」这个主信号也糊了。
            </text>

            {/* 右侧：两种蒸馏 */}
            <rect x="460" y="304" width="380" height="150" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
            <text x="476" y="324" fontSize="8" fontWeight="700" fill="#0f172a">你能做的两种蒸馏</text>

            <text x="476" y="344" fontSize="7.5" fontWeight="700" fill="#b45309">黑盒蒸馏（数据蒸馏）</text>
            <text x="476" y="360" fontSize="7" fill="#64748b">拿强模型批量生成「问题→答案」，当 SFT 数据训小模型。</text>
            <text x="476" y="374" fontSize="7" fill="#64748b">只能学输出，学不到分布。几乎所有「用 GPT 造数据」都属这类。</text>

            <text x="476" y="396" fontSize="7.5" fontWeight="700" fill="#2563eb">白盒蒸馏（logit 蒸馏）</text>
            <text x="476" y="412" fontSize="7" fill="#64748b">能拿到教师权重，直接对齐整个分布。要求同架构或能读到 logits。</text>
            <text x="476" y="426" fontSize="7" fill="#64748b">同样数据量下，白盒通常比黑盒多拿 2 到 4 个点。</text>
            <text x="476" y="446" fontSize="6.8" fill="#94a3b8">
              参照：DistilBERT 砍掉一半层数、留 60% 参数，GLUE 保住 97%，推理快 60%。
            </text>
          </g>
        </svg>
      </div>

      <div className="demo-controls">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #64748b)' }}>温度 T</span>
        <input
          type="range"
          min="1"
          max="8"
          step="0.5"
          value={T}
          onChange={(e) => setT(Number(e.target.value))}
          style={{ width: '9rem' }}
        />
        <span className="demo-readout" style={{ minWidth: '2.4rem' }}>T={T}</span>
        <button type="button" className="demo-btn" onClick={() => setT(1)}>回到 1</button>
        <button type="button" className="demo-btn" onClick={() => setT(4)}>常用 4</button>
        <span className="demo-readout">
          熵 {hT.toFixed(2)}
          <span style={{ margin: '0 0.6rem', opacity: 0.4 }}>|</span>
          猫 {tp[0].toFixed(3)} / 狗 {tp[1].toFixed(3)}
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#94a3b8' }} />硬标签</span>
        <span><i style={{ background: '#b45309' }} />教师</span>
        <span><i style={{ background: '#2563eb' }} />学生</span>
      </div>
    </div>
  );
};

export default DistillTemp;
