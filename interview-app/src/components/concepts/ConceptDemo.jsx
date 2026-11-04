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
import MlpBoundary from './MlpBoundary';
import ActivationZoo from './ActivationZoo';
import LossCurves from './LossCurves';
import BackpropGraph from './BackpropGraph';
import OptimizerRace from './OptimizerRace';
import DepthSignal from './DepthSignal';
import DebugChart from './DebugChart';
import EmbedSpace from './EmbedSpace';
import TfIdfBoard from './TfIdfBoard';
import SkipGramWindow from './SkipGramWindow';
import SentencePool from './SentencePool';
import Analogy from './Analogy';
import AnnIndex from './AnnIndex';
import ChunkBoard from './ChunkBoard';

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
  mlp: {
    title: '同一条数据，一步非线性的差别',
    hint: '左边和右边是同一个网络（8 个隐藏单元）、同一个学习率、同一批数据。唯一的区别是隐藏层加不加 ReLU：左边的边界怎么训都是一条直线，右边会从直线慢慢卷成闭合的圈。',
    Comp: MlpBoundary,
    svg: true,
  },
  act: {
    title: '四个激活函数，以及它们的导数',
    hint: '上半是函数本身，下半是导数 —— 梯度往回传的时候，每层都要乘上这个数。让 z 扫到两端，看下面那条曲线怎么贴到 0。',
    Comp: ActivationZoo,
    svg: true,
  },
  loss: {
    title: '错得越离谱，罚得越狠',
    hint: '真值是 1，模型给出概率 p。左边是两种损失的数值，右边换成对数轴看梯度大小：交叉熵在 p→0 时会飙到几十，MSE 最大只有 2。',
    Comp: LossCurves,
    svg: true,
  },
  backprop: {
    title: '前向算值，反向传梯度',
    hint: '点「播放」：上面的蓝线把数一路算到损失，下面的橙线再一路把梯度乘回来。注意反向传的不是更新量，而是每个参数该往哪边调。',
    Comp: BackpropGraph,
    svg: true,
  },
  optim: {
    title: '五个优化器，同一条峡谷',
    hint: '这是一个横向极平、纵向极陡的损失面。五个优化器同一个起点、同样 300 步：灰的爬不动，蓝的冲过头，绿的到终点还在跳，橙的最稳。',
    Comp: OptimizerRace,
    svg: true,
  },
  depth: {
    title: '信号在 20 层里走了多远',
    hint: '固定的随机权重，只改缩放系数：乘 1.0 是刚刚好，0.85 缩到千分之一，1.3 放大到一百倍。点「加归一化」，所有曲线立刻变成一条平线。',
    Comp: DepthSignal,
    svg: true,
  },
  debug: {
    title: '四种 loss 曲线，四张处方',
    hint: '训练出问题时，最先看到的就是这四条曲线的形状。点任意一张图，右边给出「症状 → 先查什么 → 处方」。',
    Comp: DebugChart,
    svg: true,
  },
  embed: {
    title: '语义空间：方向管像不像，长度管有多重',
    hint: '点任意一个词当查询。四个语义簇本来就各自成团。接着切到「按内积排序」—— 同一个查询名次变了，因为内积把向量长度也算了进去。',
    Comp: EmbedSpace,
    svg: true,
  },
  tfidf: {
    title: '一个词在这篇里到底多重要',
    hint: '点列头选词。TF 高、IDF 高的词权重最大：「喜欢」四篇里三篇都有，压得很低；「鱼」只出现一次，反而被抬高。切换 TF 的三种写法，看长文档的优势怎么被压下去。',
    Comp: TfIdfBoard,
    svg: true,
  },
  w2v: {
    title: '拿一个词，去猜它周围',
    hint: '点「播放滑窗」，蓝色中心词一格一格往右挪，每挪一格产生 4 个训练样本。下面的负采样只抽 5 个假上下文，所以输出层三万列里只更新 6 列。切到 CBOW，箭头整个反过来。',
    Comp: SkipGramWindow,
    svg: true,
  },
  sent: {
    title: '把词向量平均一下，就得到句子向量了吗',
    hint: '左图两句话用的是同一批词向量，只是顺序不同，「猫追狗」和「狗追猫」平均后落在同一个点上，相似度 1.000。右图是 Sentence-BERT 的效果：顺序进了方向，两句话被拉开到 0.29。',
    Comp: SentencePool,
    svg: true,
  },
  analogy: {
    title: '「国王 − 男人 + 女人」到底是什么',
    hint: '左边那个平行四边形，是这句话唯一严格成立的地方 —— 图本来就是照着这个结论画的。右边是真实模型里的 top-5：第一名经常不是女王，原词自己还常挤进前三。',
    Comp: Analogy,
    svg: true,
  },
  ann: {
    title: '三种检索：全比、只比一堆、跳着比',
    hint: '四栏合起来代表 100 万条向量。左边每个点都比一遍，最准也最慢；中间先聚类只进最近两个桶；右边建分层图从上往下跳。点任意一栏，重跑一次扫描。',
    Comp: AnnIndex,
    svg: true,
  },
  chunk: {
    title: '切块：检索质量的分水岭',
    hint: '同一篇文档、同一个查询「退款多久到账」，三种切法。绿色那块刚好是一节，答案完整；最后一行的硬切把「1-3 个工作日」切到了下一块，命中的是半句话。',
    Comp: ChunkBoard,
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

const ConceptDemo = ({ id, ...rest }) => {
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
      <Comp {...rest} />
    </figure>
  );
};

export default ConceptDemo;
