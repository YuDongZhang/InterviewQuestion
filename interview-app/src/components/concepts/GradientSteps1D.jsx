import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

// 一条抛物线 f(w) = (w-3)²，谷底在 w = 3。
// 五个球同时从 w = 0 出发，只差学习率——这是 1-2 第四节那三种命运的动画版。
const TARGET = 3;
const loss = (w) => (w - TARGET) ** 2;
const grad = (w) => 2 * (w - TARGET);

const SX = 1.3;               // w → 世界 X
const SY = 0.36;              // loss → 世界 Y
const BASE_Y = -3.4;          // 谷底的世界 Y
const W_MIN = -1.2;
const W_MAX = 7.2;
const W0 = 0;
const TRAIL_MAX = 44;
const PRESET_STEPS = 5;       // 进场先跑几步，避免五颗球叠在起点上看着像一颗

const clampW = (w) => Math.max(W_MIN, Math.min(W_MAX, w));
const wx = (w) => (clampW(w) - TARGET) * SX;
const wy = (w) => loss(clampW(w)) * SY + BASE_Y;

const LRS = [
  { v: 0.01, color: '#2563EB', note: '太慢' },
  { v: 0.1, color: '#1D9E75', note: '正好' },
  { v: 0.4, color: '#BA7517', note: '偏大' },
  { v: 0.9, color: '#7C3AED', note: '来回弹' },
  { v: 1.1, color: '#E24B4A', note: '发散' },
];

const createSim = () => LRS.map(() => ({ w: W0, steps: 0, status: 'run', trail: [] }));

const snapshotOf = (sim) => sim.map((s) => ({ w: s.w, steps: s.steps, status: s.status }));

const advance = (s, lr) => {
  if (s.status !== 'run') return;
  const next = s.w - lr * grad(s.w);
  s.steps += 1;
  s.w = next;
  // 学得太快时数值会指数膨胀，判个「飞出画面」就停，别让它把浮点跑成 Infinity
  if (!Number.isFinite(next) || Math.abs(next) > 24) {
    s.status = 'escaped';
    return;
  }
  // 只在画面范围内留脚印：跑出边界的那些点如果夹到边缘，会堆成假痕迹
  if (next >= W_MIN && next <= W_MAX) {
    s.trail.push([wx(next), wy(next)]);
    if (s.trail.length > TRAIL_MAX) s.trail.shift();
  }
  if (Math.abs(grad(next)) < 0.02) s.status = 'done';
};

const outside = (w) => w < W_MIN || w > W_MAX;

const statusText = (s, lr) => {
  if (s.status === 'escaped') return '发散';
  if (outside(s.w)) return '出画面了';
  if (s.status === 'done') return '到谷底';
  if (lr >= 0.85) return '来回弹';
  if (lr <= 0.02) return '还没走到';
  return '下降中';
};

const fmtW = (w) => (Math.abs(w) > 999 ? w.toExponential(1) : w.toFixed(2));

// 二维箭头：一段扁平面条 + 一个锥形头，比 ArrowHelper 的 1px 线更清楚
const Arrow2D = ({ x, y, ux, uy, length, color, width = 0.055, opacity = 1 }) => {
  const head = 0.28;
  const shaft = Math.max(0.04, length - head);
  const ang = Math.atan2(uy, ux);
  return (
    <group position={[x, y, 0.14]} rotation={[0, 0, ang]}>
      <mesh position={[shaft / 2, 0, 0]}>
        <planeGeometry args={[shaft, width]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[shaft + head / 2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[width * 2.3, head, 16]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const Curve = () => {
  const points = useMemo(() => {
    const out = [];
    const n = 220;
    for (let i = 0; i <= n; i++) {
      const w = W_MIN + ((W_MAX - W_MIN) * i) / n;
      out.push([wx(w), wy(w), 0]);
    }
    return out;
  }, []);

  return (
    <>
      <Line points={points} color="#0f172a" lineWidth={2.4} />
      {/* w 轴：曲线坐在它上面 */}
      <Line
        points={[[wx(W_MIN) - 0.4, BASE_Y, 0], [wx(W_MAX) + 0.4, BASE_Y, 0]]}
        color="#cbd5e1"
        lineWidth={1.2}
      />
      {/* 谷底参考线 */}
      <Line
        points={[[0, BASE_Y - 0.12, 0], [0, BASE_Y + 0.9, 0]]}
        color="#1D9E75"
        lineWidth={1.2}
        dashed
        dashSize={0.12}
        gapSize={0.08}
      />
      <mesh position={[0, BASE_Y, 0.02]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshBasicMaterial color="#1D9E75" />
      </mesh>
    </>
  );
};

// 焦点球上的切线 + 梯度箭头：红色 = 梯度（上坡），绿色 = 负梯度（下坡）
const Tangent = ({ w }) => {
  const cw = clampW(w);
  const cx = wx(cw);
  const cy = wy(cw);
  const k = grad(cw);
  const dx = SX;
  const dy = k * SY;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const ang = Math.atan2(uy, ux);
  const up = k >= 0 ? 1 : -1;      // 上坡在右边还是左边
  const flat = Math.abs(k) < 0.08; // 谷底附近切线几乎是平的
  // 箭头长度跟梯度大小走：坡越陡箭头越长，到了谷底缩短成一个记号
  const arrowLen = flat ? 0.55 : 0.5 + Math.min(1.7, Math.abs(k) * 0.28);

  return (
    <group>
      <mesh position={[cx, cy, 0.01]} rotation={[0, 0, ang]}>
        <planeGeometry args={[3.6, 0.028]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>
      <Arrow2D
        x={cx} y={cy}
        ux={ux * up} uy={uy * up}
        length={arrowLen}
        color="#E24B4A"
      />
      <Arrow2D
        x={cx} y={cy}
        ux={-ux * up} uy={-uy * up}
        length={arrowLen}
        color="#1D9E75"
      />
    </group>
  );
};

// z 与半径都随序号微调：两条轨迹碰巧走到同一点时，还能看出是两颗而不是一颗
const ballZ = (i) => 0.04 + i * 0.02;
const ballR = (i) => 0.17 - i * 0.012;

const Ball = ({ color, index, register }) => (
  <mesh ref={(el) => register(index, el)} position={[wx(W0), wy(W0), ballZ(index)]}>
    <sphereGeometry args={[ballR(index), 20, 20]} />
    <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} />
  </mesh>
);

const Trail = ({ color, index, register }) => (
  <instancedMesh
    ref={(el) => register(index, el)}
    args={[null, null, TRAIL_MAX]}
    count={0}
    frustumCulled={false}
  >
    <sphereGeometry args={[0.055, 8, 8]} />
    <meshBasicMaterial color={color} transparent opacity={0.55} />
  </instancedMesh>
);

const Scene = ({ sim, running, onStep, resetToken, focusW }) => {
  const { viewport } = useThree();
  // 窄屏时整体缩一缩，否则抛物线两端会被裁掉
  const k = Math.min(1, viewport.width / 13.2);

  const balls = useRef([]);
  const trails = useRef([]);
  const timer = useRef(0);
  const steps = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    timer.current = 0;
    steps.current = 0;
    balls.current.forEach((b, i) => b && b.position.set(wx(W0), wy(W0), ballZ(i)));
    trails.current.forEach((t) => {
      if (t) t.count = 0;
    });
    // 进场先替用户跑几步：五颗球叠在一个点上，看着像只有一颗。
    // 点「重新出发」才从真正的同一起点重来。
    if (resetToken === 0 && steps.current === 0) {
      for (let i = 0; i < PRESET_STEPS; i++) {
        steps.current += 1;
        sim.current.forEach((s, j) => advance(s, LRS[j].v));
      }
      onStep();
    }
    // onStep 在外层是 useCallback，引用稳定
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken]);

  useFrame((_, delta) => {
    // 某些环境（离屏渲染 / 标签页刚唤醒）delta 会是 0，兜一个 60fps 的默认值，
    // 否则动画会一直停在起点，看着像坏了
    const dt = delta > 0 ? Math.min(delta, 0.1) : 1 / 60;
    if (running) {
      timer.current += dt;
      // 前几步慢一点看清方向，后面加速，免得 1.1 那条要等太久才飞出画面
      const pace = steps.current < 8 ? 0.36 : steps.current < 22 ? 0.24 : 0.14;
      let guard = 0;
      while (timer.current >= pace && guard < 6) {
        timer.current -= pace;
        steps.current += 1;
        guard += 1;
        sim.current.forEach((s, i) => advance(s, LRS[i].v));
      }
      if (guard > 0) onStep();
    }

    sim.current.forEach((s, i) => {
      const ball = balls.current[i];
      if (ball) ball.position.set(wx(s.w), wy(s.w), ballZ(i));
      const trail = trails.current[i];
      if (!trail) return;
      const n = Math.min(s.trail.length, TRAIL_MAX);
      for (let j = 0; j < n; j++) {
        const p = s.trail[j];
        dummy.position.set(p[0], p[1], 0.02);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        trail.setMatrixAt(j, dummy.matrix);
      }
      trail.count = n;
      trail.instanceMatrix.needsUpdate = true;
    });
  });

  const registerBall = useCallback((i, el) => { balls.current[i] = el; }, []);
  const registerTrail = useCallback((i, el) => { trails.current[i] = el; }, []);

  return (
    <group scale={[k, k, 1]}>
      <Curve />
      {LRS.map((lr, i) => (
        <React.Fragment key={lr.v}>
          <Trail color={lr.color} index={i} register={registerTrail} />
          <Ball color={lr.color} index={i} register={registerBall} />
        </React.Fragment>
      ))}
      <Tangent w={focusW} />
    </group>
  );
};

const GradientSteps1D = () => {
  const sim = useRef(createSim());
  const [snap, setSnap] = useState(() => snapshotOf(sim.current));
  const [focus, setFocus] = useState(1);
  const [running, setRunning] = useState(true);
  const [resetToken, setResetToken] = useState(0);

  const handleStep = useCallback(() => setSnap(snapshotOf(sim.current)), []);

  const reset = () => {
    sim.current = createSim();
    setSnap(snapshotOf(sim.current));
    setResetToken((v) => v + 1);
    setRunning(true);
  };

  const f = snap[focus] || snap[0];
  const g = grad(f.w);
  const step = LRS[focus].v * Math.abs(g);

  return (
    <div className="demo-shell">
      <div className="demo-stage">
        <Canvas camera={{ position: [0, 0, 12], fov: 40 }} dpr={[1, 2]}>
          <color attach="background" args={['#FBFAF7']} />
          <ambientLight intensity={0.85} />
          <directionalLight position={[3, 8, 10]} intensity={1.1} />
          <Scene
            sim={sim}
            running={running}
            onStep={handleStep}
            resetToken={resetToken}
            focusW={f.w}
          />
        </Canvas>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => setRunning((v) => !v)}>
          {running ? '暂停' : '继续'}
        </button>
        <button type="button" className="demo-btn" onClick={reset}>
          重新出发
        </button>
        <span className="demo-readout">
          当前焦点 lr={LRS[focus].v} · 梯度 <b>{g.toFixed(2)}</b> · 这一步走 <b>{step.toFixed(2)}</b>
        </span>
      </div>

      <div className="demo-lr-table">
        {LRS.map((lr, i) => {
          const s = snap[i];
          return (
            <button
              type="button"
              key={lr.v}
              className={`demo-lr-row${focus === i ? ' is-focus' : ''}`}
              onClick={() => setFocus(i)}
              title={`只看 lr=${lr.v} 的切线与箭头`}
            >
              <i style={{ background: lr.color }} />
              <span>lr={lr.v}</span>
              <b>{fmtW(s.w)}</b>
              <em>{statusText(s, lr.v)}</em>
            </button>
          );
        })}
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#0f172a' }} />曲线 = 损失 f(w)</span>
        <span><i style={{ background: '#E24B4A' }} />红箭头 = 梯度（上坡）</span>
        <span><i style={{ background: '#1D9E75' }} />绿箭头 = 负梯度（下坡）</span>
        <span><i style={{ background: '#94a3b8' }} />灰线 = 当前位置的切线</span>
      </div>
    </div>
  );
};

export default GradientSteps1D;
