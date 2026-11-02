import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

// 四层嵌套立方体 + 中心球：外层完整包住内层，这就是「层层收窄」的包含关系
const LAYERS = [
  { size: 4.4, color: '#85B7EB', opacity: 0.06 },
  { size: 3.35, color: '#378ADD', opacity: 0.09 },
  { size: 2.3, color: '#185FA5', opacity: 0.12 },
  { size: 1.25, color: '#0C447C', opacity: 0.16 },
];

const Stack = () => {
  const group = useRef();

  const edges = useMemo(
    () => LAYERS.map((l) => new THREE.EdgesGeometry(new THREE.BoxGeometry(l.size, l.size, l.size))),
    [],
  );

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.16;
  });

  return (
    <group ref={group}>
      {LAYERS.map((l, i) => (
        <mesh key={`face-${i}`}>
          <boxGeometry args={[l.size, l.size, l.size]} />
          <meshStandardMaterial
            color={l.color}
            transparent
            opacity={l.opacity}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {edges.map((g, i) => (
        <lineSegments key={`edge-${i}`} geometry={g}>
          <lineBasicMaterial color={LAYERS[i].color} transparent opacity={0.95} />
        </lineSegments>
      ))}

      <mesh>
        <sphereGeometry args={[0.26, 24, 24]} />
        <meshStandardMaterial color="#BA7517" roughness={0.4} metalness={0.15} />
      </mesh>

      <mesh rotation={[Math.PI / 2.6, 0.4, 0]}>
        <torusGeometry args={[1.05, 0.028, 12, 96]} />
        <meshStandardMaterial color="#0F6E56" />
      </mesh>
      <mesh rotation={[Math.PI / 2.6, 0.4, Math.PI / 2.4]}>
        <torusGeometry args={[1.05, 0.028, 12, 96]} />
        <meshStandardMaterial color="#0F6E56" />
      </mesh>
    </group>
  );
};

const LayerNesting3D = () => (
  <div className="demo-shell">
    <div className="demo-stage">
      <Canvas camera={{ position: [5.9, 4.2, 5.9], fov: 44 }} dpr={[1, 2]}>
        <color attach="background" args={['#FBFAF7']} />
        <ambientLight intensity={0.7} />
        <hemisphereLight args={['#ffffff', '#d8d3c6', 0.5]} />
        <directionalLight position={[5, 8, 6]} intensity={1.3} />
        <directionalLight position={[-5, -3, -6]} intensity={0.45} />
        <Stack />
        <OrbitControls enablePan={false} minDistance={4} maxDistance={16} />
      </Canvas>
    </div>

    <div className="demo-legend">
      <span><i style={{ background: '#85B7EB' }} />最外层 = AI</span>
      <span><i style={{ background: '#378ADD' }} />机器学习</span>
      <span><i style={{ background: '#185FA5' }} />深度学习</span>
      <span><i style={{ background: '#042C53' }} />最内层 = LLM</span>
    </div>
    <div className="demo-legend">
      <span><i style={{ background: '#BA7517', borderRadius: '50%' }} />中心球 = 一个具体的模型</span>
      <span><i style={{ background: '#0F6E56', borderRadius: '50%' }} />双环 = Agent（套在模型外面用它，不是被包含的子集）</span>
    </div>
  </div>
);

export default LayerNesting3D;
