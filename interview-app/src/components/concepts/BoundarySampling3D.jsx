import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const A_CENTER = [-1.35, 0.1, 0.5];
const B_CENTER = [1.35, 0.1, -0.5];
const COLOR_A = new THREE.Color('#378ADD');
const COLOR_B = new THREE.Color('#EF9F27');
const COLOR_MISS = new THREE.Color('#E24B4A');

// 固定种子，保证每次打开看到的点分布一样
const mulberry32 = (seed) => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const makeGauss = (seed) => {
  const rnd = mulberry32(seed);
  return (mean, sd) => {
    let u = 0;
    let v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
};

const gauss = makeGauss(20261102);

const NORMAL = new THREE.Vector3(1, 0, 0).normalize();

const buildPoints = () => {
  const pts = [];
  for (let i = 0; i < 55; i++) {
    pts.push({
      p: [gauss(A_CENTER[0], 0.55), gauss(0, 0.42), gauss(A_CENTER[2], 0.55)],
      label: 'A',
    });
    pts.push({
      p: [gauss(B_CENTER[0], 0.55), gauss(0, 0.42), gauss(B_CENTER[2], 0.55)],
      label: 'B',
    });
  }
  return pts;
};

const Cloud = ({ points, mode }) => {
  const { geometry } = useMemo(() => {
    const positions = [];
    const colors = [];
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (const pt of points) {
      v.set(pt.p[0], pt.p[1], pt.p[2]);
      positions.push(v.x, v.y, v.z);
      if (mode === 'discriminative') {
        // 判别式：只看它落在边界哪一侧，落在对面就是判错了
        const side = v.dot(NORMAL) > 0 ? 'B' : 'A';
        c.copy(side === pt.label ? (pt.label === 'A' ? COLOR_A : COLOR_B) : COLOR_MISS);
      } else {
        c.copy(pt.label === 'A' ? COLOR_A : COLOR_B);
      }
      colors.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return { geometry: g };
  }, [points, mode]);

  return (
    <points geometry={geometry}>
      <pointsMaterial size={0.24} vertexColors sizeAttenuation />
    </points>
  );
};

const SpawnedPoint = ({ item }) => {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    const age = state.clock.elapsedTime - item.t;
    const s = THREE.MathUtils.clamp(age / 0.4, 0, 1);
    ref.current.scale.setScalar(s * (1 + 0.35 * Math.sin(s * Math.PI)));
  });
  return (
    <mesh ref={ref} position={item.p}>
      <sphereGeometry args={[0.1, 16, 16]} />
      <meshStandardMaterial
        color={item.label === 'A' ? '#185FA5' : '#BA7517'}
        emissive={item.label === 'A' ? '#185FA5' : '#BA7517'}
        emissiveIntensity={0.5}
        roughness={0.4}
      />
    </mesh>
  );
};

const BoundarySampling3D = () => {
  const points = useMemo(buildPoints, []);
  const [mode, setMode] = useState('discriminative');
  const [sampled, setSampled] = useState([]);

  const planeQuat = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), NORMAL),
    [],
  );

  const handleSpawn = () => {
    const t = performance.now() / 1000;
    const batch = [];
    for (let i = 0; i < 14; i++) {
      const isA = i % 2 === 0;
      const c = isA ? A_CENTER : B_CENTER;
      batch.push({
        p: [gauss(c[0], 0.6), gauss(0, 0.5), gauss(c[2], 0.6)],
        label: isA ? 'A' : 'B',
        t,
      });
    }
    setSampled((prev) => [...prev, ...batch].slice(-60));
  };

  return (
    <div className="demo-shell">
      <div className="demo-stage">
        <Canvas camera={{ position: [5.4, 4.8, 6.2], fov: 40 }} dpr={[1, 2]}>
          <color attach="background" args={['#FBFAF7']} />
          <ambientLight intensity={0.7} />
          <hemisphereLight args={['#ffffff', '#c7c2b4', 0.5]} />
          <directionalLight position={[6, 9, 5]} intensity={1.4} />

          <Cloud points={points} mode={mode} />

          {mode === 'discriminative' && (
            <mesh quaternion={planeQuat}>
              <planeGeometry args={[4.8, 4.8]} />
              <meshStandardMaterial
                color="#0F6E56"
                transparent
                opacity={0.2}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}

          {mode === 'generative' && (
            <>
              <mesh position={A_CENTER}>
                <sphereGeometry args={[1.15, 24, 24]} />
                <meshStandardMaterial color="#378ADD" transparent opacity={0.09} depthWrite={false} />
              </mesh>
              <mesh position={B_CENTER}>
                <sphereGeometry args={[1.15, 24, 24]} />
                <meshStandardMaterial color="#EF9F27" transparent opacity={0.09} depthWrite={false} />
              </mesh>
            </>
          )}

          {sampled.map((item, i) => (
            <SpawnedPoint key={i} item={item} />
          ))}

          <OrbitControls enablePan={false} minDistance={5} maxDistance={18} />
        </Canvas>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className={`demo-btn ${mode === 'discriminative' ? 'primary' : ''}`}
          onClick={() => setMode('discriminative')}
        >
          判别式：划边界
        </button>
        <button
          type="button"
          className={`demo-btn ${mode === 'generative' ? 'primary' : ''}`}
          onClick={() => setMode('generative')}
        >
          生成式：学分布
        </button>
        <button type="button" className="demo-btn" onClick={handleSpawn}>
          采样 14 个新点
        </button>
        <button type="button" className="demo-btn" onClick={() => setSampled([])}>
          清空
        </button>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#378ADD', borderRadius: '50%' }} />A 类</span>
        <span><i style={{ background: '#EF9F27', borderRadius: '50%' }} />B 类</span>
        <span><i style={{ background: '#E24B4A', borderRadius: '50%' }} />判错的点（落在边界另一侧）</span>
        <span><i style={{ background: '#0F6E56', borderRadius: '2px' }} />判别式画的边界</span>
      </div>
    </div>
  );
};

export default BoundarySampling3D;
