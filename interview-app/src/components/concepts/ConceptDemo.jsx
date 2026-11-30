import React, { Suspense, lazy } from 'react';
// 这 5 个演示用 WebGL（three + fiber + drei）。124 个演示里只有 6 个需要三维，
// 所以它们各自切成独立 chunk：不点开就不下载那套三维依赖。
const GradientDescent3D = lazy(() => import('./GradientDescent3D'));
const GradientSteps1D = lazy(() => import('./GradientSteps1D'));
const BoundarySampling3D = lazy(() => import('./BoundarySampling3D'));
const LayerNesting3D = lazy(() => import('./LayerNesting3D'));
const MatrixTransform3D = lazy(() => import('./MatrixTransform3D'));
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
import RnnBottleneck from './RnnBottleneck';
import QkvLookup from './QkvLookup';
import AttnHeat from './AttnHeat';
import PosEnc from './PosEnc';
import TrainStages from './TrainStages';
import ScalingLaw from './ScalingLaw';
import DecodeDist from './DecodeDist';
import KvCache from './KvCache';
import ResidualFlow from './ResidualFlow';
import PromptShrink from './PromptShrink';
import PromptAnatomy from './PromptAnatomy';
import FewShotBoard from './FewShotBoard';
import CotDepth from './CotDepth';
import JsonRepair from './JsonRepair';
import InjectionWall from './InjectionWall';
import ContextBudget from './ContextBudget';
import EvalBoard from './EvalBoard';
import RagWhy from './RagWhy';
import RagPipe from './RagPipe';
import ChunkSplit from './ChunkSplit';
import VecIndex from './VecIndex';
import HybridRank from './HybridRank';
import RerankStage from './RerankStage';
import QueryRewrite from './QueryRewrite';
import Assemble from './Assemble';
import RagEval from './RagEval';
import AgentLoop from './AgentLoop';
import ToolSchema from './ToolSchema';
import ReactTrace from './ReactTrace';
import PlanExec from './PlanExec';
import Reflect from './Reflect';
import AgentMemory from './AgentMemory';
import ToolDesign from './ToolDesign';
import McpHub from './McpHub';
import Guard from './Guard';
import AgentCost from './AgentCost';
import FtDecision from './FtDecision';
import FtMem from './FtMem';
import LoraRank from './LoraRank';
import QloraFit from './QloraFit';
import SftData from './SftData';
import DataMine from './DataMine';
import DpoBoard from './DpoBoard';
import ForgetCurve from './ForgetCurve';
import DistillTemp from './DistillTemp';
import FtEval from './FtEval';
import Inftwo from './Inftwo';
import Kvbudget from './Kvbudget';
import Contbatch from './Contbatch';
import Quantstep from './Quantstep';
import Pagekv from './Pagekv';
import Specdec from './Specdec';
import Ttftbar from './Ttftbar';
import Qosgate from './Qosgate';
import Costline from './Costline';
import Router from './Router';
import Modroute from './Modroute';
import Patchcount from './Patchcount';
import Projratio from './Projratio';
import Infonce from './Infonce';
import Docthree from './Docthree';
import Whisperwin from './Whisperwin';
import Framebudget from './Framebudget';
import Mmrag from './Mmrag';
import Mmeval from './Mmeval';
import Pipebudget from './Pipebudget';
import Evalnoise from './Evalnoise';
import Centsize from './Centsize';
import Metricmap from './Metricmap';
import Judgebias from './Judgebias';
import Kapkappa from './Kapkappa';
import Simpson from './Simpson';
import Latpercent from './Latpercent';
import Cigate from './Cigate';
import Halludenom from './Halludenom';
import Evaldecay from './Evaldecay';
import Layertrace from './Layertrace';
import Tierroute from './Tierroute';
import Cachecurve from './Cachecurve';
import Canarydays from './Canarydays';
import Fallbackchain from './Fallbackchain';
import Fbfunnel from './Fbfunnel';
import Injectgate from './Injectgate';
import Piimask from './Piimask';
import Promptvcs from './Promptvcs';
import Sloburn from './Sloburn';
import Projmatrix from './Projmatrix';
import Chunkpick from './Chunkpick';
import Reranklift from './Reranklift';
import Refusetau from './Refusetau';
import Evalsetmix from './Evalsetmix';
import Toolcrowd from './Toolcrowd';
import Stepbudget from './Stepbudget';
import Loramem from './Loramem';
import Loradata from './Loradata';
import Onroute from './Onroute';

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
  rnn: {
    title: '同一句话，两种走法',
    hint: '左边 RNN 必须一格一格往前传，右边注意力一步看到全部。点播放看两种走法的差距：路径长度 6 对 1，梯度 0.59 对 1.00。',
    Comp: RnnBottleneck,
    svg: true,
  },
  qkv: {
    title: '注意力就是一次带权重的查字典',
    hint: '当前词「猫」拿查询向量 q 去和四个词条的索引 k 做点积，softmax 变成权重，再加权取回 value。点按钮去掉 ÷√d，看分布怎么被压成 one-hot。',
    Comp: QkvLookup,
    svg: true,
  },
  attn: {
    title: '一个头，一张 6×6 的关系表',
    hint: '同一个句子，四个头看到四种不同的关系：看前一个词、代词找先行词、都去看动词、几乎平摊。打开因果遮罩，右上角就被挖空了。',
    Comp: AttnHeat,
    svg: true,
  },
  pos: {
    title: '位置信息：从「加一串波」到「转一个角」',
    hint: '正弦编码给每个位置一串固定波形，可学习编码超出训练长度就失效，RoPE 把向量按位置旋转 —— 点「整体后移」看相对夹角为什么不变。',
    Comp: PosEnc,
    svg: true,
  },
  stage: {
    title: '一个基座模型的三次改造',
    hint: '预训练 15 万亿 token 学知识，SFT 一百万条学格式，对齐十万对学偏好。三步结构相同，数据量差七个数量级。',
    Comp: TrainStages,
    svg: true,
  },
  resid: {
    title: '残差流：每层只往主线上加一点',
    hint: '注意力的输出是加回主干，不是替换。增量正交时模长按 √L 涨，同向时按 L 涨 —— 这就是深层必须归一化的原因。',
    Comp: ResidualFlow,
    svg: true,
  },
  scale: {
    title: '算力固定，参数和数据怎么分',
    hint: '固定算力下损失曲线有个最低点。切三档预算看最优点怎么移动：D/N 从 42 涨到 61，算力越大数据的相对配比越高（「20 倍」只是粗略口径）。右边是同一笔钱的三种花法。',
    Comp: ScalingLaw,
    svg: true,
  },
  decode: {
    title: '同一个分布，五种取词方式',
    hint: '温度改分布的陡峭程度，top-k 砍名次，top-p 砍概率质量。拖两个滑块，看哪些候选被裁掉、剩下的怎么重新归一化。',
    Comp: DecodeDist,
    svg: true,
  },
  kv: {
    title: '上下文越长，显存去哪儿了',
    hint: '7B 模型每 token 的 KV Cache 是 512KB：128k 上下文就是 68.7GB，比权重还大。切 GQA / MQA 看省下多少。',
    Comp: KvCache,
    svg: true,
  },
  shrink: {
    title: '一句 Prompt 怎么把 24 条路砍到 1 条',
    hint: '四层约束依次叠加：角色砍闲聊腔开头，schema 砍字段结构，示例砍前缀，拒答规则砍尾注。最后剩下的那 1 条形状对了，但内容对不对是另一件事。',
    Comp: PromptShrink,
    svg: true,
  },
  anatomy: {
    title: '六个部件，少一个就换一种坏法',
    hint: '点任意一块把它关掉，右边立刻变成「缺了这块」的典型输出：语域漂移、自由发挥、编造规则、超长带术语、格式跑偏、解析不了。',
    Comp: PromptAnatomy,
    svg: true,
  },
  fewshot: {
    title: '24 条候选，三种挑法',
    hint: '随机挑方差最大，最相似的四条全同类、边界学不到，分层覆盖每类一条且优先边界。看三个指标怎么变，尤其「最大同类」那一栏。',
    Comp: FewShotBoard,
    svg: true,
  },
  cot: {
    title: '草稿纸值多少层',
    hint: '一次前向穿 32 层，八步推理就是 8×32=256 层。GSM8K 上 17.9% 与 56.9% 的差距就在这里。切到事实问答，同一套机制变成负收益。',
    Comp: CotDepth,
    svg: true,
  },
  jsonout: {
    title: '七种解析失败，三层修法',
    hint: '前四种是格式瑕疵，本地宽容解析就能救；字段缺失和类型漂移只能带错误回填重试；截断根本不是 Prompt 的问题，是 max_tokens 配小了。',
    Comp: JsonRepair,
    svg: true,
  },
  inject: {
    title: '三道防线，只有一道真能兜住',
    hint: '攻击者只在会被检索到的文档里埋了段白字。标记声明只能降概率，工具白名单让危险动作不存在，输出校验拦住越权参数。看右下角的最大损失。',
    Comp: InjectionWall,
    svg: true,
  },
  budget: {
    title: '8192 的窗口，六张嘴在抢',
    hint: '默认配置只剩 54 个 token 余量。加一块检索就变负，右侧给出四种应对各能省多少——注意任何单一策略都填不满那个坑。',
    Comp: ContextBudget,
    svg: true,
  },
  eval: {
    title: '20 条用例的逐条 diff',
    hint: 'A 版 14/20，B 版 17/20，净增 3。切到「逐条对比」看那三条从绿变橙的用例——它们全是「已拆封但应当退」，平均通过率把这次退化藏起来了。',
    Comp: EvalBoard,
    svg: true,
  },
  ragwhy: {
    title: '三条路的年成本，差三个数量级',
    hint: '2250 万 token 全塞进上下文，每次查询要付 11 元；RAG 只处理 2880 token，每次 6 厘。差的不在模型，在 prefill 了多少 token。',
    Comp: RagWhy,
    svg: true,
  },
  ragpipe: {
    title: '35000 块到 6 块，每段都在丢什么',
    hint: '点任意一段看它坏了会表现成什么样。保留率最低的召回段（0.14%）决定上限，后面几段只能力所能及地挑。',
    Comp: RagPipe,
    svg: true,
  },
  chunksplit: {
    title: '同一篇 4500 token，四种切法',
    hint: '固定长度切断 3 处语义边界，重叠补回上下文但 token 涨 16.7%，父子块同时拿到「小块检索准」和「大块生成全」。',
    Comp: ChunkSplit,
    svg: true,
  },
  vecindex: {
    title: '延迟随规模的曲线：三万块只要 3ms',
    hint: '暴力检索是斜线，HNSW 几乎平。两条线在 50 万块附近交叉——在那之前，索引换不到任何东西。',
    Comp: VecIndex,
    svg: true,
  },
  hybrid: {
    title: '同一批候选，三种排名',
    hint: '切到「错误码」看 BM25 怎么救场，切到「口语提问」看向量怎么救场。RRF 把头部压平，两路共识常常压过单路第一。',
    Comp: HybridRank,
    svg: true,
  },
  rerank: {
    title: '重排前后：谁从门外跳进了前六',
    hint: '「售后政策第二章」从第 7 跳到第 1，「支付渠道说明」从第 3 掉到第 6。recall@6 从 60% 到 80%，代价 50ms。',
    Comp: RerankStage,
    svg: true,
  },
  queryrw: {
    title: '同一句提问，四种改写命中的块',
    hint: '不改写只命中 1 块，多查询命中 5 块。多花的 9ms 相对生成 2400ms 可以忽略，这是全链路性价比最高的一步。',
    Comp: QueryRewrite,
    svg: true,
  },
  assemble: {
    title: '六块材料怎么排，以及抽材料测试',
    hint: '最相关那块贴最后，「两头强」能多榨出 20% 的有效信息。点「抽走材料」——回答必须变成「无法回答」，否则这台 RAG 是假的。',
    Comp: Assemble,
    svg: true,
  },
  rageval: {
    title: '20 条用例：90% 的召回，55% 的通过',
    hint: 'recall@50 是 90.6%，看着能上线；但它一路掉到端到端只剩 11 条通过。7 条是材料没进 top8，2 条是把没答案的题编了出来。',
    Comp: RagEval,
    svg: true,
  },
  agentloop: {
    title: '循环怎么把钱烧掉',
    hint: '每根柱子是那一次调用发进去的 token，一根比一根高。8 步合计 21000，是单次问答的 20 倍。',
    Comp: AgentLoop,
    svg: true,
  },
  toolschema: {
    title: 'schema 怎么写，选择就怎么错',
    hint: '同一批请求、同一组工具，只改 description。切到「只写名字」看第 3、5、8 条开始选错。',
    Comp: ToolSchema,
    svg: true,
  },
  reacttrace: {
    title: '一次跑歪的 ReAct，四个检测器各抓到什么',
    hint: '绕圈、幻觉工具、忽略观察、过早收敛，四类都被宿主侧的代码标出来了 —— 关掉检测就一个都拦不住。',
    Comp: ReactTrace,
    svg: true,
  },
  planexec: {
    title: '同一件事，两种范式的账',
    hint: 'ReAct 平方级涨，Plan 线性涨。6 步省 30%，重规划一次仍省 20%。',
    Comp: PlanExec,
    svg: true,
  },
  reflect: {
    title: '有信号和没信号，反思差多少',
    hint: '有测试信号时 62% → 82.9%；没有信号时反思内容变成「我认为没问题」，成本照付、收益为零。',
    Comp: Reflect,
    svg: true,
  },
  agentmemory: {
    title: '三层记忆，各自装了什么',
    hint: '50 轮全塞历史会在第 39 轮爆窗，丢掉的正是第 1 轮的订单号；状态机那 80 token 反而一直在。',
    Comp: AgentMemory,
    svg: true,
  },
  tooldesign: {
    title: '同一个能力，三种接口设计',
    hint: '细粒度贵但都能做，粗粒度便宜但做不到「只查政策」，设计糟糕那套又贵又全失败。',
    Comp: ToolDesign,
    svg: true,
  },
  mcp: {
    title: 'M×N 变 M+N：这个账不用争',
    hint: '5 个宿主 8 个工具是 40 份适配，走协议只需 13 份。纯算术，和向量库选型一样。',
    Comp: McpHub,
    svg: true,
  },
  guard: {
    title: '五个动作，三道闸各拦什么',
    hint: '全自动时「发邮件到外部地址」直接执行；全部确认时四次确认已进入审批疲劳区。',
    Comp: Guard,
    svg: true,
  },
  agentcost: {
    title: '四个杠杆，各压多少',
    hint: '分流 90% 省 86%，缓存和早停是个位数到两位数。但优化顺序要反过来 —— 先提成功率。',
    Comp: AgentCost,
    svg: true,
  },
  ftdecision: {
    title: '三岔口的账：7500 条是分水岭',
    hint: '微调的成本在标注，RAG 的成本在建档。两条线在 7500 条处交叉；再乘上一年要更新几次，答案可能整个反过来。',
    Comp: FtDecision,
    svg: true,
  },
  ftmem: {
    title: '全参微调的账本里，权重只占一成七',
    hint: '全参微调时 Adam 的两份 FP32 状态吃掉 53 GB。切到 LoRA 看它们怎么缩成一条线，切到 QLoRA 看权重塌到 3.3。',
    Comp: FtMem,
    svg: true,
  },
  lora: {
    title: '16.78M 的改动，0.13M 就能装下',
    hint: '两张热图是同一个 ΔW 的低秩近似。默认停在 r=4 是为了看清差别 —— 切到 16，两张图几乎一样，那正是结论。',
    Comp: LoraRank,
    svg: true,
  },
  qlora: {
    title: '塞得进哪张卡，是一道除法题',
    hint: '四行模型、三列精度，格子里是训练总显存。70B 在 80G 卡上也得走 NF4；标橙的那几格余量不到 3 GB，实际会 OOM。',
    Comp: QloraFit,
    svg: true,
  },
  sftdata: {
    title: '一条样本里，哪些 token 该被算 loss',
    hint: '切到「全算」，39% 的梯度在教模型怎么提问 —— 这就是「微调完开始自问自答」的成因。底下还有去重的账。',
    Comp: SftData,
    svg: true,
  },
  datamine: {
    title: '十万条数据，三条来路差 3.3 倍',
    hint: '人工最贵最准，生成最便宜最单调，难例挖掘最贴真实流量。成本按合格率折算过，所以条数不是同一条基准。',
    Comp: DataMine,
    svg: true,
  },
  dpo: {
    title: 'DPO 把四张卡的事，做成两个向量的差',
    hint: 'RLHF 要挂四个模型，DPO 只要两个。四行 loss 里，第四行「两个都跌」也能拿低分 —— 它只看相对差。',
    Comp: DpoBoard,
    svg: true,
  },
  forget: {
    title: '微调拿走的东西，要用通用数据买回来',
    hint: '掺到 20% 时领域只丢 0.8 点，通用多保住 4.1 点。LoRA 天生忘得少，但 0% 混入时同样掉 3 点。',
    Comp: ForgetCurve,
    svg: true,
  },
  distill: {
    title: '软标签里那 0.116，就是「狗和猫很像」',
    hint: '硬标签只有一个 1。拉高温度，第二三名被放大到看得见 —— 这才是蒸馏真正在传的东西。',
    Comp: DistillTemp,
    svg: true,
  },
  fteval: {
    title: '200 条测不出 3 个点',
    hint: 'A 版 80%、B 版 83%，n=200 时误差棒大幅重叠。拖到 1400 条，差异的标准误才压到 3 点以内；下面三行是三种「假提升」。',
    Comp: FtEval,
    svg: true,
  },
  inftwo: {
    title: 'decode 吃带宽，prefill 吃算力',
    hint: 'decode 每 token 读一遍权重，加 batch 摊薄；撞到算力屋顶就再也压不下去。切 INT4 屋顶抬四倍，落点还是那条红线。',
    Comp: Inftwo,
    svg: true,
  },
  kvbudget: {
    title: 'KV Cache 才是并发数的天花板',
    hint: '一个 token 的 KV 是 512 KB。4k 上下文一条就 2.1 GB，80G 卡扣掉权重只装得下 30 路；拉到 32k 只剩 3 路。',
    Comp: Kvbudget,
    svg: true,
  },
  contbatch: {
    title: '静态批处理在等最慢的那个',
    hint: '短请求陪着长请求干等，浪费的不是算力是槽位。长度越不均衡，静态批越亏 —— 切到「极不均衡」看那半边的红框。',
    Comp: Contbatch,
    svg: true,
  },
  quantstep: {
    title: '4bit 省的是带宽，掉的是精度',
    hint: 'INT4 的量化误差是 INT8 的十倍以上，困惑度却只多 0.1 —— 噪声被下一层平均掉了。3bit 以下才是真崩。',
    Comp: Quantstep,
    svg: true,
  },
  pagekv: {
    title: '预分配按最大长度占坑，分页按需发页',
    hint: '按 max_len 预分配，九成显存是空坑；分页后浪费 1%。拖平均长度看坑有多浪费，并发数从 30 涨到 300 多。',
    Comp: Pagekv,
    svg: true,
  },
  specdec: {
    title: '小模型猜 k 个，大模型一次验完',
    hint: 'α=0.7、k=4 净赚 2.19 倍；α 掉到 0.5 只剩 1.5 倍。k 不是越大越好，每条曲线都有拐点。',
    Comp: Specdec,
    svg: true,
  },
  ttftbar: {
    title: '首字延迟里排队往往比算得快慢更致命',
    hint: '1000 token 的 prefill 只要 85 ms，QPS 到 9 时排队吃掉 450 ms。利用率过 80% 那条曲线就陡起来。',
    Comp: Ttftbar,
    svg: true,
  },
  qosgate: {
    title: '队列是缓冲，也是放大器',
    hint: '这张卡每秒做完 12 个，QPS 14 时队列先涨。加大队列上限不提高成功率，只是把失败换成超时。',
    Comp: Qosgate,
    svg: true,
  },
  costline: {
    title: '自建的单价随用量下降，API 是一条平线',
    hint: '满负荷 ¥1.33/M，利用率掉到 60% 就是 ¥2.22。交叉点随租价和利用率一起移动。',
    Comp: Costline,
    svg: true,
  },
  router: {
    title: '七成问题不需要最大的模型',
    hint: '七成流量给小模型，成本 ¥9 降到 ¥3.6，质量只掉 7 分。路由准确率掉到 80%，质量立刻崩。',
    Comp: Router,
    svg: true,
  },
  modroute: {
    title: '三条拼装路：图能不能提前算',
    hint: '双塔只编码一句 query 就能检索百万张图，融合编码器每换一句 query 都要把图重算一遍。切到「100 万张」，两者差近百万倍。',
    Comp: Modroute,
    svg: true,
  },
  patchcount: {
    title: '分辨率决定 token 数',
    hint: '224² 是 256 个 token，4K 截图是 42,625 个。token 涨 4 倍，注意力涨 16 倍。切到 4K 看它能吃掉多少上下文。',
    Comp: Patchcount,
    svg: true,
  },
  projratio: {
    title: '投影层决定压不压、压多少',
    hint: 'MLP 直通不压，一张图 288 MB KV；Q-Former 压到 32 个，只剩 16 MB，并发翻 18 倍，但「表格有几行」从 91% 掉到 52%。',
    Comp: Projratio,
    svg: true,
  },
  infonce: {
    title: 'batch size 就是负样本数',
    hint: 'batch 从 256 到 32768，负样本多 128 倍，loss 下界只从 5.55 抬到 10.40 nats。大 batch 买的是「撞到难负样本」的概率。',
    Comp: Infonce,
    svg: true,
  },
  docthree: {
    title: '文档解析的三条路',
    hint: '扫描件这一档：截图直喂声称 98%，扣掉 4.2% 的编造只剩 93.8%，反而低于 OCR 的 96.7%。漏读能被规则抓住，编造不能。',
    Comp: Docthree,
    svg: true,
  },
  whisperwin: {
    title: '30 秒窗口与它的边界问题',
    hint: '不重叠时切点钉在 30/60/90 秒，被切断的词两边都没有完整上下文；加 2 秒重叠（超过一个词的长度），这些词就都能找到备份窗，救不回的断点从 6 个降到 0。',
    Comp: Whisperwin,
    svg: true,
  },
  framebudget: {
    title: '帧率是第一决策，不是模型',
    hint: '30fps 全帧 1,037 万 token，是 32k 的 316 倍；关键帧 60 帧只有 3.5 万。全帧和关键帧差 300 倍，比模型价差大两个数量级。',
    Comp: Framebudget,
    svg: true,
  },
  mmrag: {
    title: '图片进检索的三个错法',
    hint: '「先写描述再检索」最差：61%，因为描述是有损压缩。切到「精确文字类」，CLIP 掉到 51%、描述 68%，融合才到 79%。',
    Comp: Mmrag,
    svg: true,
  },
  mmeval: {
    title: '200 条样本测不出 3 个点',
    hint: '200 条时 95% 区间是 ±4.9 个点，新旧模型两条线大面积重叠；要到 1,000 条才收窄到 ±2.2 个点、开始分离。',
    Comp: Mmeval,
    svg: true,
  },
  pipebudget: {
    title: '延迟看输出，成本看输入',
    hint: '输出 200→80：延迟省 37%，成本只省 2.5%。切块 9→4：成本省 53%，延迟只省一点。两个方向的优化手段是相反的。',
    Comp: Pipebudget,
    svg: true,
  },
  evalnoise: {
    title: '什么都不改，跑两次能差多少',
    hint: '300 条评测集、通过率 84% 时，三次里有一次会看到假的 3 点提升；拉到 1000 条才降到 6.7%。单题方差 91.1% 来自题目难度，所以配对设计能省掉大部分噪声。',
    Comp: Evalnoise,
    svg: true,
  },
  centsize: {
    title: '评测集能抓到多罕见的错',
    hint: '5% 的错 59 条就够，1% 的要 299 条，0.3% 的要 998 条。这就是为什么对抗集和边界集只能人工构造，随机抽样抽不到罕见问题。',
    Comp: Centsize,
    svg: true,
  },
  metricmap: {
    title: '自动指标测的是「像不像」',
    hint: '四种指标与人工的 kappa 都在 0.32 到 0.48。向量相似度 AUC 0.824 看着还行，但把误判压到 5% 时只有 24.1% 的正确回答能过——两个分布重叠太多。',
    Comp: Metricmap,
    svg: true,
  },
  judgebias: {
    title: 'Judge 的四种偏见',
    hint: '位置偏见让 47.1% 的样本只换个显示顺序就翻转结论；长度偏见让加 40% 客套话多拿 13 个点；自我偏好虚高 9 个点；评分刻度把 78% 的分数挤在 7/8/9 三档。',
    Comp: Judgebias,
    svg: true,
  },
  kapkappa: {
    title: 'kappa 悖论：基准率越偏它越苛刻',
    hint: '一致率 96% 的一组，因为 95% 的样本本来就都是「对」，kappa 只有 0.579，反而低于一致率 94% 那组的 0.751。报 kappa 必须连边际分布一起报。',
    Comp: Kapkappa,
    svg: true,
  },
  simpson: {
    title: '离线 +6 点、在线 -0.4 点',
    hint: '短问题涨 0.3、长问题跌 3.6，加权后就是 -0.4，而离线两组都是正的。临界点只有 7.7%——长问题超过这个占比，在线就是负的，离线永远看不出来。',
    Comp: Simpson,
    svg: true,
  },
  latpercent: {
    title: '平均值 821ms，但有人等 3.5 秒',
    hint: 'p50 620、p90 1621、p99 3549、均值 821。日活一万时每天 300 次请求落在 p99 上，而仪表盘上平均值一直是绿的。',
    Comp: Latpercent,
    svg: true,
  },
  cigate: {
    title: '门禁：只有加样本才能同时变好',
    hint: '300 条 + 2 点阈值误报 17.2%、检出 68.2%；抬阈值到 4 点，误报降到 2.9% 但检出只剩 31.8%；1200 条 + 2 点才是误报 2.9%、检出 82.8%，而且总成本更低。',
    Comp: Cigate,
    svg: true,
  },
  halludenom: {
    title: '幻觉率 3.1% 还是 0.9%？看分母',
    hint: '同一个 37 条，分母取回答数得 3.1%、取声明数得 0.9%、取有核查机会的回答得 4.7%，最大差 5.4 倍。下面是拒答的两难：拦住 98% 的代价是误拒 13.2%。',
    Comp: Halludenom,
    svg: true,
  },
  evaldecay: {
    title: '分数一直是 84%，但尺子在变形',
    hint: '标注腐坏最快（第 3 季度 11.8% 判定失效），过拟合次之（4.3 点虚高），分布漂移最慢但最隐蔽。评分那条线一动不动，这正是问题。',
    Comp: Evaldecay,
    svg: true,
  },
  layertrace: {
    title: '1330ms 里，900ms 在等模型吐字',
    hint: '五层串行相加，模型首字加解码占 67.7%。拖动输出长度看解码段线性增长，到 1330 token 左右撞上 1500ms 的 SLO 线。',
    Comp: Layertrace,
    svg: true,
  },
  tierroute: {
    title: '质量、延迟、成本：混法决定斜率',
    hint: '固定比例混合画出来是一条直线，每提升 1 个点恒定 ¥0.0082。所以决策不是找最优点，而是先定质量底线再读横轴。',
    Comp: Tierroute,
    svg: true,
  },
  cachecurve: {
    title: '阈值调低一点，命中率涨得很欢，答错也涨',
    hint: '语义缓存的命中率与错配率此消彼长，净收益（命中 − 3×错配）在 τ=0.94 见顶。日常拍脑袋定的 0.92 比最优点少赚 0.5 个百分点。',
    Comp: Cachecurve,
    svg: true,
  },
  canarydays: {
    title: '灰度 1% 要跑 18 天，才够判 2 个点',
    hint: '灰度比例同时控制风险与样本量。1% 只有 300 条/天，判 2 点要 17.6 天；10% 只要 1.8 天。',
    Comp: Canarydays,
    svg: true,
  },
  fallbackchain: {
    title: '四级降级：把「失败」摊成「变差」',
    hint: '成功率几乎不掉，但期望质量从 91.2 掉到 72.8。注意这个模型假设各层独立失败，真实故障多半同源。',
    Comp: Fallbackchain,
    svg: true,
  },
  fbfunnel: {
    title: '10 万次请求，换来 242 条能用的难例',
    hint: '五级漏斗丢 99.8%，最狠一刀是「能定位到 trace」——58% 的反馈没有可回放上下文，根本无从修起。',
    Comp: Fbfunnel,
    svg: true,
  },
  injectgate: {
    title: '三道闸把 68% 打到 2.6%，代价在另一根柱子上',
    hint: '每加一道闸，攻击成功率掉一截、误拦率涨一截。闸二（工具白名单与参数校验）才是真正管用的那道。',
    Comp: Injectgate,
    svg: true,
  },
  piimask: {
    title: '遮得越狠，漏得越少，模型也越读不懂',
    hint: '正则换成正则+NER，漏出降 5.8 倍而退化不变；再换全遮，漏出不变但退化从 4.1% 翻到 9.3%。',
    Comp: Piimask,
    svg: true,
  },
  promptvcs: {
    title: 'prompt 也是代码：8 个版本，两次事故',
    hint: 'v3 改输出格式被门禁拦下，v5 只删两行 system 没走 review，线上格式合规率从 98.2% 掉到 91.5%。',
    Comp: Promptvcs,
    svg: true,
  },
  sloburn: {
    title: '99.5% 的可用性，只给了 216 分钟',
    hint: '第 4 天一次供应商故障吃掉 42 分钟，按当时速率外推月底要烧到 315 分钟。预算烧掉一半就该冻结发布。',
    Comp: Sloburn,
    svg: true,
  },
  projmatrix: {
    title: '四个项目练四种肌肉，别指望一个项目全占',
    hint: '点每一行看这个项目真正的难点和被追问的点。一个项目做到 5 分，比四个都做到 3 分好卖。',
    Comp: Projmatrix,
    svg: true,
  },
  chunkpick: {
    title: '切片大小：512 token 是召回的最高点',
    hint: '拖动看三本账怎么变。块数按 4 倍的速度涨，向量存储跟着涨，而嵌入成本一直是 ¥3.07 —— 总 token 是不变的。',
    Comp: Chunkpick,
    svg: true,
  },
  reranklift: {
    title: '重排不改召回上限，只把好料挪到前 5 块',
    hint: '向量召回 94% 的天花板在 top-20 就摸到了，但模型只吃前 5 块。重排花 120ms 把 5 到 20 名里的正确答案提上来。',
    Comp: Reranklift,
    svg: true,
  },
  refusetau: {
    title: '拒答阈值：两条线一个往下走，一个往上走',
    hint: '阈值调到 0.30，域外问题有一多半会被硬答；调到 0.70，域内问题反而被自己的系统拒掉 3/4。等权正确率在 0.45 到 0.50 是平台。',
    Comp: Refusetau,
    svg: true,
  },
  evalsetmix: {
    title: '42 条错题，一半以上死在检索',
    hint: '点每一行看修法。先按「没召回 / 排得靠后 / 切块切坏 / 模型自己编」归因，再决定改哪儿。',
    Comp: Evalsetmix,
    svg: true,
  },
  toolcrowd: {
    title: '工具从 5 个加到 40 个，选对率从 94% 掉到 58%',
    hint: '工具定义要全塞进上下文，更麻烦的是相邻工具互相干扰。深色是 schema 写清楚的一组。',
    Comp: Toolcrowd,
    svg: true,
  },
  stepbudget: {
    title: '步数上限从 5 放到 20，成功率只多 8 个点',
    hint: '折线是成功率，柱是单任务成本（对数轴）。第 8 步之后每多花一元只换 25 个点，成本却涨得比步数快。',
    Comp: Stepbudget,
    svg: true,
  },
  loramem: {
    title: '7.6B 全参要 121.6GB，QLoRA 只要 10.5GB',
    hint: '拖动改 rank：从 8 拉到 64，参数多 8 倍，显存只涨 1.8GB —— 大头是 4bit 底座和激活。',
    Comp: Loramem,
    svg: true,
  },
  loradata: {
    title: '同样 2000 条数据：风格涨 18 点，知识只涨 3 点',
    hint: '微调教的是「怎么说」，不是「说什么」。灰线几乎平的，这就是证据。',
    Comp: Loradata,
    svg: true,
  },
  onroute: {
    title: '端侧只在输出短于 49 token 时更快',
    hint: '端侧首字快但吐字慢，云端反过来。拖动分流阈值看本地占比和平均延迟怎么变。',
    Comp: Onroute,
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
    <figure className="concept-demo" id={`demo-${id}`}>
      <div className="concept-demo-head">
        <span className="concept-demo-badge">{svg ? '图示演示' : '3D 演示'}</span>
        <strong>{title}</strong>
        <span className="concept-demo-hint" style={svg ? { display: 'none' } : undefined}>{hint}</span>
      </div>
      <Suspense fallback={<div className="demo-loading">正在加载 3D 演示…</div>}>
        <Comp {...rest} />
      </Suspense>
    </figure>
  );
};

export default ConceptDemo;
