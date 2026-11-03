import React from 'react';
import GradientDescent3D from './GradientDescent3D';
import GradientSteps1D from './GradientSteps1D';
import BoundarySampling3D from './BoundarySampling3D';
import LayerNesting3D from './LayerNesting3D';
import MatrixTransform3D from './MatrixTransform3D';

// markdown 里写 ```demo-<id> 就会渲染成对应的 three.js 演示
const REGISTRY = {
  gradient: {
    title: '损失曲面与梯度下降',
    hint: '拖拽旋转、滚轮缩放。把学习率调大，看它怎么在谷底来回弹甚至飞出去。',
    Comp: GradientDescent3D,
  },
  gradsteps: {
    title: '五个学习率，同一条抛物线',
    hint: '五个球只差学习率。点下面任意一行切换焦点，看它脚下的切线：红箭头是梯度（上坡），绿箭头是负梯度（下坡），箭头越长坡越陡。跑出画面的球会贴在边缘。',
    Comp: GradientSteps1D,
  },
  boundary: {
    title: '判别式划界 与 生成式采样',
    hint: '切到「判别式」，它只画一条边界；切到「生成式」，它按分布造出新点。',
    Comp: BoundarySampling3D,
  },
  matrix: {
    title: '矩阵就是一次空间变形',
    hint: '点上面的按钮换矩阵，看整张网格怎么被拉动。两个彩色箭头是矩阵的两列——它们就是基向量被搬到的位置。',
    Comp: MatrixTransform3D,
  },
  nesting: {
    title: '五层包含关系',
    hint: '拖拽旋转。每一层都被外面那层完全包住，这就是 AI ⊃ ML ⊃ DL ⊃ LLM ⊃ Agent。',
    Comp: LayerNesting3D,
  },
};

// jsdom / 无 WebGL 环境（例如内容校验脚本）里不挂 Canvas，退化成一块说明
const supportsWebGL = (() => {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
})();

const ConceptDemo = ({ id }) => {
  const entry = REGISTRY[id];
  if (!entry) {
    return <div className="demo-missing">未注册的演示：{id}</div>;
  }
  const { title, hint, Comp } = entry;

  if (!supportsWebGL) {
    return (
      <figure className="concept-demo">
        <div className="concept-demo-head">
          <span className="concept-demo-badge">3D 演示</span>
          <strong>{title}</strong>
          <span className="concept-demo-hint">当前环境不支持 WebGL，用浏览器打开可看交互动画</span>
        </div>
      </figure>
    );
  }

  return (
    <figure className="concept-demo">
      <div className="concept-demo-head">
        <span className="concept-demo-badge">3D 演示</span>
        <strong>{title}</strong>
        <span className="concept-demo-hint">{hint}</span>
      </div>
      <Comp />
    </figure>
  );
};

export default ConceptDemo;
