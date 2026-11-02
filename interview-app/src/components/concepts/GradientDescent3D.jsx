import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const SIZE = 8;
const SEG = 88;
const HALF = SIZE / 2;
const Y_SCALE = 1.15;
const TRAIL_MAX = 120;

// 损失函数：中间一个碗 + 四周起伏，存在多个局部极小，正好演示「梯度只能带你到最近的山谷」
const loss = (x, z) => 0.15 * (x * x + z * z) - Math.cos(1.2 * x) * Math.cos(1.2 * z);
const gradX = (x, z) => 0.3 * x + 1.2 * Math.sin(1.2 * x) * Math.cos(1.2 * z);
const gradZ = (x, z) => 0.3 * z + 1.2 * Math.cos(1.2 * x) * Math.sin(1.2 * z);

const yOf = (x, z) => loss(x, z) * Y_SCALE;

const Surface = () => {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color('#35B48C');
    const cHigh = new THREE.Color('#E24B4A');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = yOf(x, z);
      pos.setY(i, y);
      const t = THREE.MathUtils.clamp((y + 1.15) / 6.5, 0, 1);
      tmp.copy(cLow).lerp(cHigh, t);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors roughness={0.75} metalness={0} flatShading side={THREE.DoubleSide} />
    </mesh>
  );
};

const Runner = ({ running, learningRate, onLoss, resetToken }) => {
  const ball = useRef();
  const trailMesh = useRef();
  const state = useRef({ x: -3.1, z: 3.0, timer: 0 });
  const trail = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const target = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    state.current = { x: -3.1, z: 3.0, timer: 0 };
    trail.current = [];
    if (ball.current) {
      ball.current.position.set(-3.1, yOf(-3.1, 3.0) + 0.24, 3.0);
    }
    onLoss(loss(-3.1, 3.0));
  }, [resetToken, onLoss]);

  useFrame((_, delta) => {
    const s = state.current;
    if (running) {
      s.timer += delta;
      while (s.timer >= 0.12) {
        s.timer -= 0.12;
        let nx = s.x - learningRate * gradX(s.x, s.z);
        let nz = s.z - learningRate * gradZ(s.x, s.z);
        // 学习率过大时可能直接飞出边界，这里夹住但保留「乱跳」现象
        nx = THREE.MathUtils.clamp(nx, -HALF + 0.1, HALF - 0.1);
        nz = THREE.MathUtils.clamp(nz, -HALF + 0.1, HALF - 0.1);
        s.x = nx;
        s.z = nz;
        trail.current.push([nx, nz]);
        if (trail.current.length > TRAIL_MAX) trail.current.shift();
        onLoss(loss(nx, nz));
      }
    }

    if (ball.current) {
      target.set(s.x, yOf(s.x, s.z) + 0.24, s.z);
      ball.current.position.lerp(target, 0.3);
    }

    if (trailMesh.current) {
      for (let i = 0; i < TRAIL_MAX; i++) {
        const p = trail.current[i];
        if (p) {
          dummy.position.set(p[0], yOf(p[0], p[1]) + 0.08, p[1]);
          dummy.scale.setScalar(1);
        } else {
          dummy.position.set(0, 0, 0);
          dummy.scale.setScalar(0);
        }
        dummy.updateMatrix();
        trailMesh.current.setMatrixAt(i, dummy.matrix);
      }
      trailMesh.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[0.22, 24, 24]} />
        <meshStandardMaterial color="#D97706" roughness={0.3} metalness={0.15} />
      </mesh>
      <instancedMesh ref={trailMesh} args={[null, null, TRAIL_MAX]}>
        <sphereGeometry args={[0.07, 10, 10]} />
        <meshStandardMaterial color="#92400E" roughness={0.6} />
      </instancedMesh>
    </group>
  );
};

const GradientDescent3D = () => {
  const [running, setRunning] = useState(true);
  const [learningRate, setLearningRate] = useState(0.12);
  const [lossValue, setLossValue] = useState(loss(-3.1, 3.0));
  const [resetToken, setResetToken] = useState(0);

  const handleLoss = useCallback((v) => setLossValue(v), []);

  return (
    <div className="demo-shell">
      <div className="demo-stage">
        <Canvas camera={{ position: [9.8, 11.0, 9.8], fov: 40 }} dpr={[1, 2]}>
          <color attach="background" args={['#FBFAF7']} />
          <ambientLight intensity={0.5} />
          <hemisphereLight args={['#ffffff', '#c7c2b4', 0.55]} />
          <directionalLight position={[5, 12, 6]} intensity={1.9} />
          <directionalLight position={[-7, 3, -6]} intensity={0.45} />
          <Surface />
          <Runner running={running} learningRate={learningRate} onLoss={handleLoss} resetToken={resetToken} />
          <OrbitControls
            enablePan={false}
            minDistance={6}
            maxDistance={20}
            minPolarAngle={0.15}
            maxPolarAngle={Math.PI / 2.05}
          />
        </Canvas>
      </div>

      <div className="demo-controls">
        <button type="button" className="demo-btn primary" onClick={() => setRunning((v) => !v)}>
          {running ? '暂停' : '继续'}
        </button>
        <button
          type="button"
          className="demo-btn"
          onClick={() => {
            setResetToken((v) => v + 1);
            setRunning(true);
          }}
        >
          重置
        </button>
        <label className="demo-slider">
          <span>学习率 {learningRate.toFixed(2)}</span>
          <input
            type="range"
            min="0.01"
            max="0.6"
            step="0.01"
            value={learningRate}
            onChange={(e) => setLearningRate(Number(e.target.value))}
          />
        </label>
        <span className="demo-readout">
          当前损失 <b>{lossValue.toFixed(3)}</b>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#1D9E75' }} />绿色 = 损失小（谷底）</span>
        <span><i style={{ background: '#E24B4A' }} />红色 = 损失大（山坡）</span>
        <span><i style={{ background: '#BA7517' }} />小球 = 参数当前所在位置</span>
      </div>
    </div>
  );
};

export default GradientDescent3D;
