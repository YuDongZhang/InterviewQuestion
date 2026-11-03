import React from 'react';
import GradientDescent3D from './GradientDescent3D';
import GradientSteps1D from './GradientSteps1D';
import BoundarySampling3D from './BoundarySampling3D';
import LayerNesting3D from './LayerNesting3D';
import MatrixTransform3D from './MatrixTransform3D';
import ParadigmFlow from './ParadigmFlow';
import LinearFit from './LinearFit';
import Sigmoid from './Sigmoid';
import TreeSplit from './TreeSplit';
import KMeans from './KMeans';
import Overfit from './Overfit';
import RocMix from './RocMix';

// markdown 里写 ```demo-<id> 就会渲染成对应的 three.js 演示
const REGISTRY = {
  paradigm: {
    title: '四种范式：只差那条弯回来的箭头',
    hint: '监督、自监督、强化学习都有「误差/奖励回传」的弯箭头，无监督没有——它右边那一格是空的。点左边的名字可以单独看一条。',
    Comp: ParadigmFlow,
    svg: true,
  },
  linfit: {
    title: '两条路，同一个终点',
    hint: '蓝线是梯度下降一小步一小步挪过去，灰虚线是最小二乘一步算出来的解。两者最终完全重合。竖直的细线是残差，平方和就是损失。',
    Comp: LinearFit,
    svg: true,
  },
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
  sigmoid: {
    title: 'sigmoid：把分数变成概率，边界一步没动',
    hint: '权重 w 变大时曲线变陡，每个样本的预测概率（空心小圈）被推向 0 或 1，但 z=0 那条边界没动——分错的还是分错。',
    Comp: Sigmoid,
    svg: true,
  },
  treesplit: {
    title: '决策树：一刀一刀切出来的方块',
    hint: '每点一次加一层，右边同步给出这一刀翻成的 if-else。注意区域边界永远横平竖直，橙圈是这块的多数类压不住的点。',
    Comp: TreeSplit,
    svg: true,
  },
  kmeans: {
    title: 'KMeans：分配、更新，直到不动',
    hint: '细线是「分配给谁」，✕ 是簇心。每一步 inertia 都往下掉，但换一组初始中心，停下的地方会略有不同。',
    Comp: KMeans,
    svg: true,
  },
  overfit: {
    title: '阶数越高越能穿点，也越能乱飞',
    hint: '拖阶数滑杆：训练误差一路贴地，测试误差先降后升。蓝线是训练误差，红线是测试误差，绿虚线是真正最好的那个阶数。',
    Comp: Overfit,
    svg: true,
  },
  rocmx: {
    title: '扫一遍阈值：混淆矩阵与 ROC',
    hint: '阈值从高扫到低，左边框住的范围就是「判为正」的样本，中间四个格子跟着变，右边 ROC 被一笔一笔画出来。',
    Comp: RocMix,
    svg: true,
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
  const { title, hint, Comp, svg } = entry;

  // SVG 演示不需要 WebGL，任何环境都能画
  if (!supportsWebGL && !svg) {
    return (
      <figure className="concept-demo">
        <div className="concept-demo-head">
          <span className="concept-demo-badge">{svg ? '图示演示' : '3D 演示'}</span>
          <strong>{title}</strong>
          <span className="concept-demo-hint">当前环境不支持 WebGL，用浏览器打开可看交互动画</span>
        </div>
      </figure>
    );
  }

  return (
    <figure className="concept-demo">
      <div className="concept-demo-head">
        <span className="concept-demo-badge">{svg ? '图示演示' : '3D 演示'}</span>
        <strong>{title}</strong>
        <span className="concept-demo-hint">{hint}</span>
      </div>
      <Comp />
    </figure>
  );
};

export default ConceptDemo;
