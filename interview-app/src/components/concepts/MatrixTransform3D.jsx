import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import * as THREE from 'three';

// 网格半径：-3..3，正好把单位正方形放在中间看得清
const N = 3;

// 矩阵按 [[a, b], [c, d]] 存，行主序。
// 第 1 列 (a, c) = 基向量 e1 被搬到哪里，第 2 列 (b, d) = e2 被搬到哪里。
const PRESETS = [
  {
    id: 'identity',
    label: '不变',
    m: [1, 0, 0, 1],
    note: '还没动手：网格原样不动，两个基向量各就各位，单位正方形面积 1。',
  },
  {
    id: 'rotate',
    label: '旋转 90°',
    m: [0, -1, 1, 0],
    note: '整个平面被转了 90°（det = 1）。网格看着没变，因为方格转 90° 还是方格——但两个箭头和那个绿正方形都换位置了，说明空间确实动了。',
  },
  {
    id: 'stretch',
    label: '横向拉 2 倍',
    m: [2, 0, 0, 1],
    note: '横向拉长一倍，纵向没动。正方形变成长方形，面积翻倍（det = 2）。',
  },
  {
    id: 'shear',
    label: '剪切',
    m: [1, 1, 0, 1],
    note: '正方形被推成平行四边形。面积居然没变（det = 1）——剪切只是把上层推开，没拉开。',
  },
  {
    id: 'squeeze',
    label: '压扁纵向',
    m: [1, 0, 0, 0.4],
    note: '纵向压到 0.4。形状变扁、面积缩小到 0.4 倍（det = 0.4），但信息还在，还能还原。',
  },
  {
    id: 'flatten',
    label: '压成一条线',
    m: [1, 0, 0, 0],
    note: 'det = 0：整个二维平面被压成了 x 轴这一条线。纵向的信息彻底丢了，再怎么乘都还原不回来。',
  },
  {
    id: 'mirror',
    label: '镜像',
    m: [-1, 0, 0, 1],
    note: '左右翻转，det = -1。面积为负不是错，负号表示「手性翻了」，就是照镜子。',
  },
];

// 原始单位正方形（灰色虚线，做参照物用，永远不动）
const REF_SQUARE = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 0],
];

const Inside = ({ target }) => {
  const gridRef = useRef();
  const squareRef = useRef();
  const e1Ref = useRef();
  const e2Ref = useRef();
  const e1Tip = useRef();
  const e2Tip = useRef();
  const mxRef = useRef();
  const mxTip = useRef();

  // 当前矩阵。初值直接用目标矩阵，避免首帧动画（截图和无头环境里帧数少会看起来没变形）
  const cur = useRef([...target]);

  // 网格线段：横竖各 2N+1 条
  const segs = useMemo(() => {
    const out = [];
    for (let i = -N; i <= N; i++) {
      out.push([i, -N, i, N]);
      out.push([-N, i, N, i]);
    }
    return out;
  }, []);

  const gridPos = useMemo(() => new Float32Array(segs.length * 2 * 3), [segs]);

  // 单位正方形（会被矩阵扭成平行四边形）
  const squareGeom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }, []);

  // 那个跟着一起走的输入向量
  const INPUT = [1.7, 0.9];

  // 原始网格（灰色底图，永不动）。有它作对照，「压成一条线」才看得出「原来铺满整个平面」
  const ghostPos = useMemo(() => {
    const arr = new Float32Array(segs.length * 2 * 3);
    segs.forEach(([x1, y1, x2, y2], i) => {
      const o = i * 6;
      arr[o] = x1;
      arr[o + 1] = y1;
      arr[o + 3] = x2;
      arr[o + 4] = y2;
    });
    return arr;
  }, [segs]);

  useFrame((_, delta) => {
    const c = cur.current;
    const k = 1 - Math.exp(-delta * 7); // 指数趋近，速度与帧率无关
    for (let i = 0; i < 4; i++) c[i] += (target[i] - c[i]) * k;

    const [a, b, cc, d] = c; // 注意 cc 是第 2 行第 1 列，别和变量 c 混了
    const apply = (x, y) => [a * x + b * y, cc * x + d * y];

    // 1. 网格
    if (gridRef.current) {
      for (let i = 0; i < segs.length; i++) {
        const [x1, y1, x2, y2] = segs[i];
        const p1 = apply(x1, y1);
        const p2 = apply(x2, y2);
        const o = i * 6;
        gridPos[o] = p1[0];
        gridPos[o + 1] = p1[1];
        gridPos[o + 2] = 0;
        gridPos[o + 3] = p2[0];
        gridPos[o + 4] = p2[1];
        gridPos[o + 5] = 0;
      }
      const attr = gridRef.current.geometry.getAttribute('position');
      attr.needsUpdate = true;
      gridRef.current.geometry.computeBoundingSphere();
    }

    // 2. 单位正方形填充
    if (squareRef.current) {
      const corners = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
      const pos = squareRef.current.geometry.getAttribute('position');
      corners.forEach(([x, y], i) => {
        const p = apply(x, y);
        pos.setXYZ(i, p[0], p[1], 0.002);
      });
      pos.needsUpdate = true;
      squareRef.current.geometry.computeBoundingSphere();
    }

    // 3. 两个基向量 = 矩阵的两列
    if (e1Ref.current) e1Ref.current.geometry.setPositions([0, 0, 0.01, a, cc, 0.01]);
    if (e2Ref.current) e2Ref.current.geometry.setPositions([0, 0, 0.01, b, d, 0.01]);
    if (e1Tip.current) e1Tip.current.position.set(a, cc, 0.01);
    if (e2Tip.current) e2Tip.current.position.set(b, d, 0.01);

    // 4. 一个普通向量跟着走
    const [ix, iy] = INPUT;
    const mp = apply(ix, iy);
    if (mxRef.current) mxRef.current.geometry.setPositions([0, 0, 0.012, mp[0], mp[1], 0.012]);
    if (mxTip.current) mxTip.current.position.set(mp[0], mp[1], 0.012);
  });

  return (
    <group>
      {/* 原始网格，做对照 */}
      <lineSegments position={[0, 0, -0.02]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[ghostPos, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#D8D1C3" transparent opacity={0.42} />
      </lineSegments>

      {/* 扭曲后的网格 */}
      <lineSegments ref={gridRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[gridPos, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#9FB8AE" transparent opacity={0.85} />
      </lineSegments>

      {/* 原来的单位正方形，做参照 */}
      <Line points={REF_SQUARE} color="#B9B2A2" lineWidth={1.5} dashed dashSize={0.09} gapSize={0.07} />

      {/* 变形后的单位正方形 */}
      <mesh ref={squareRef} geometry={squareGeom}>
        <meshBasicMaterial color="#1D9E75" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* 基向量 e1 / e2 */}
      <Line ref={e1Ref} points={[[0, 0, 0.01], [1, 0, 0.01]]} color="#E24B4A" lineWidth={4} />
      <Line ref={e2Ref} points={[[0, 0, 0.01], [0, 1, 0.01]]} color="#378ADD" lineWidth={4} />
      <mesh ref={e1Tip}>
        <sphereGeometry args={[0.075, 16, 16]} />
        <meshBasicMaterial color="#E24B4A" />
      </mesh>
      <mesh ref={e2Tip}>
        <sphereGeometry args={[0.075, 16, 16]} />
        <meshBasicMaterial color="#378ADD" />
      </mesh>

      {/* 一个输入向量，以及它被搬到的地方 */}
      <mesh position={[INPUT[0], INPUT[1], 0.004]}>
        <sphereGeometry args={[0.06, 14, 14]} />
        <meshBasicMaterial color="#B3AB99" />
      </mesh>
      <Line ref={mxRef} points={[[0, 0, 0.012], [INPUT[0], INPUT[1], 0.012]]} color="#D97706" lineWidth={4} />
      <mesh ref={mxTip}>
        <sphereGeometry args={[0.085, 16, 16]} />
        <meshBasicMaterial color="#D97706" />
      </mesh>
    </group>
  );
};

const MatrixTransform3D = ({ initial = 'identity' }) => {
  const [presetId, setPresetId] = useState(initial);
  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const [a, b, c, d] = preset.m;
  const det = a * d - b * c;

  return (
    <div className="demo-shell">
      <div className="demo-stage">
        <Canvas camera={{ position: [0, 0, 8.6], fov: 46 }} dpr={[1, 2]}>
          <color attach="background" args={['#FBFAF7']} />
          <Inside target={preset.m} />
          <OrbitControls enablePan={false} minDistance={5} maxDistance={16} />
        </Canvas>
      </div>

      <div className="demo-controls">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`demo-btn ${p.id === presetId ? 'primary' : ''}`}
            onClick={() => setPresetId(p.id)}
          >
            {p.label}
          </button>
        ))}
        <span className="demo-readout">
          det = <b>{det.toFixed(2)}</b>
          <span className="demo-det-note">
            {det > 0 ? '面积 ×' + det.toFixed(2) : det < 0 ? '翻转，面积 ×' + Math.abs(det).toFixed(2) : '塌成一条线'}
          </span>
        </span>
      </div>

      <div className="demo-legend">
        <span><i style={{ background: '#E24B4A' }} />红箭头 = 矩阵第 1 列（e₁ 的去向）</span>
        <span><i style={{ background: '#378ADD' }} />蓝箭头 = 矩阵第 2 列（e₂ 的去向）</span>
        <span><i style={{ background: '#D97706' }} />橙箭头 = 任意向量 x，跟着被搬走</span>
        <span><i style={{ background: '#1D9E75' }} />绿面 = 单位正方形变成什么样</span>
      </div>

      <p className="demo-caption">{preset.note}</p>
    </div>
  );
};

export default MatrixTransform3D;
