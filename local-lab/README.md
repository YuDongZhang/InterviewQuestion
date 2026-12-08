# local-lab · 本地模型教学实验台

不接外网大模型，在本机跑本地小模型，配合课程站 `public/ai-lab/` 讲清楚
token、embedding、上下文、温度、吞吐这些概念。

## 一、本机结论（已实测）

| 部件 | 规格 | 说明 |
|---|---|---|
| CPU | i5-1335U，10 核 12 线程（15W 低压） | 推理主力，算力偏弱 |
| 内存 | 31.6 GB | 放模型足够 |
| 显卡 | Intel Iris Xe 核显 | **无 CUDA 独显**，只能 CPU 推理 |
| 磁盘 | C 剩约 5G / D 剩 77G / E 剩 130G | 模型、缓存都落 E 盘 |
| Python | 独立 3.13.14（`E:\python313`），venv 在 `.venv` | 系统自带的是嵌入式 Python，无 pip |

**判断**：没有 N 卡，瓶颈是 CPU 算力，不是内存。教学先上 **0.5B** 跑通流程；
想要质量可再试 1.5B（本机偏慢）。

### 实测吞吐（Qwen2.5-0.5B-Instruct，CPU，fp32）

| 场景 | 输入 token | 输出 token | 吞吐 | 总耗时(含加载) |
|---|---|---|---|---|
| 单句冒烟 | 36 | 47 | 5.32 tok/s | 11.8 s |
| temperature 0.2 | 44 | 128 | 4.49 tok/s | 28.5 s |
| temperature 0.9 | 44 | 128 | 3.41 tok/s | 37.6 s |

> 0.5B 回答质量有限（会把 RAG 误认成别的技术），教学重点是流程与指标，
> 不是回答对错。

### 中文 embedding 模型（RAG 检索用）

| 模型 | 维度 | 体积 | 落盘路径 | 说明 |
|---|---|---|---|---|
| bge-small-zh-v1.5 | 512 | 约 92MB | `E:\models\bge-small-zh` | BERT 类，CPU 可跑；mean pooling + L2 归一化，归一化后点积即 cos |

**检索实测**（50 条 golden set，bge 真实向量 + 关键词路 RRF 混合）：
recall@3 **50/50**，recall@1 44/50，MRR 0.933，nDCG@3 0.950。
少量 top1 偏差的目标段均已进 top3；模型目录缺失时 `demo_rag.py` 自动回退词袋向量演示流程。

### token ≠ 字符 ≠ 字节（真实分词）

| 原文 | 字符 | UTF-8 字节 | token |
|---|---|---|---|
| 今天天气怎么样？ | 8 | 24 | 4 |
| Hello, how are you? | 19 | 19 | 6 |
| tokenization 把文本切成模型认识的单位。 | 26 | 52 | 11 |

## 二、脚本说明

| 文件 | 作用 | 依赖后端 |
|---|---|---|
| `env_check.py` | 探测 CPU/内存/显卡/磁盘/已装包，给档位建议 | 否，标准库直接跑 |
| `backend.py` | 后端工厂：`LAB_BACKEND=hf`(默认) / `ollama` | — |
| `hf_client.py` | 本地 transformers 后端封装，`generate / tokenize / ping` | 被上层调用 |
| `llm_client.py` | 备用：Ollama HTTP API 封装，接口同上 | 被上层调用 |
| `embed_client.py` | 中文 embedding 客户端：bge-small-zh 编码 + mean pooling + L2 归一化；模型缺失供上层回退 | 被上层调用 |
| `download_embedding.py` | 从 ModelScope 拉 bge-small-zh-v1.5 到 `E:\models\bge-small-zh` | 一次性 |
| `data/golden_set.jsonl` | 50 条评测题集：q / answer(关键词) / kind / source(对应语料段 c1–c13) | 数据文件 |
| `demo_tokenizer.py` | 演示 token ≠ 字符 ≠ 字节；有后端用真实分词，无后端退化讲概念 | 可降级 |
| `demo_generate.py` | 同一 prompt，温度 0.2 / 1.2 各跑 5 次存证，统计平均输出长度与吞吐 | 可降级 |
| `demo_softmax.py` | 固定 logits 下变温度（0.3/1.0/1.8），看概率分布与抽样命中；纯标准库 | 否 |
| `demo_context.py` | 按 token 预算截断历史，先保系统/资料/问题，旧对话从旧往新丢；可降级 | 可降级 |
| `demo_vram.py` | 权重 + KV + 激活显存账本，多规模 × 精度对照 24GB 上限；纯计算 | 否 |
| `demo_structured.py` | 结构化输出：Pydantic 校验 + 带错重试(≤2) + 兜底默认值 | 可降级 |
| `demo_rag.py` | 最小 RAG：13 段语料 / 向量路 + 关键词路 RRF 混合 / 粗筛 top10 / 精排 top3，回答带段编号引用；后端可接模型作答 | 可降级 |
| `check_retrieval.py` | 检索质量核对：recall@1/3、MRR、nDCG@3，逐题对照 jsonl 标注的 source 段 | 否（仅检索） |
| `demo_agent.py` | 手写 Agent 循环：解析 tool_call→执行→回填→再决策；四重护栏 + 幂等键 + 状态快照 | 否 |
| `demo_resilience.py` | 熔断降级四路径 + 按难度模型路由 + 调用 trace 与 token 成本记账；纯逻辑 | 否 |
| `demo_guard.py` | prompt 注入最小规则防护：分区隔离 / 敏感指令扫描 / 工具夹带检测 | 否 |
| `demo_session.py` | 会话状态内存模拟：String 压缩 state / List 最近 N 轮 / Set 幂等键；短期压缩与长期召回概念 | 否 |
| `demo_eval.py` | golden set 通过率 + 失败归类 + 新旧 prompt 对比 | 可降级 |
| `demo_math.py` | 余弦相似度 / 梯度下降学习率轨迹 / 过拟合早停；纯标准库计算 | 否 |
| `demo_quant.py` | 量化体积对照 + 位宽规格建议；端云取舍、算子兼容要点；纯计算 | 否 |
| `demo_capacity.py` | 并发吞吐/P95 曲线 + 算卡数；纯计算，不起服务 | 否 |
| `download_model.py` | 从 ModelScope 拉教学模型到 `E:\models` | 一次性 |
| `smoke_hf.py` | 最小冒烟：加载模型 + 生成一句话，打印 token 数与吞吐 | 一次性 |
| `requirements.txt` | transformers 后端依赖清单 | — |

## 三、快速开始

### 1. 建虚拟环境并装依赖

```powershell
# 独立 Python 已装在 E:\python313
E:\python313\python.exe -m venv E:\webprojects\InterviewQuestion\local-lab\.venv
E:\webprojects\InterviewQuestion\local-lab\.venv\Scripts\python.exe -m pip install -r E:\webprojects\InterviewQuestion\local-lab\requirements.txt -i https://mirrors.aliyun.com/pypi/simple/
```

### 2. 下载教学模型（约 0.94GB，ModelScope 国内源）

```powershell
E:\webprojects\InterviewQuestion\local-lab\.venv\Scripts\python.exe E:\webprojects\InterviewQuestion\local-lab\download_model.py
```

模型落 `E:\models\qwen2.5-0.5b`。

### 2.5 下载中文 embedding 模型（约 92MB，RAG 检索用）

```powershell
.venv\Scripts\python.exe download_embedding.py
```

落 `E:\models\bge-small-zh`；不下载也能跑，`demo_rag.py` 会回退词袋向量。

### 3. 跑演示

```powershell
cd E:\webprojects\InterviewQuestion\local-lab
.venv\Scripts\python.exe env_check.py        # 再看一遍本机档位
.venv\Scripts\python.exe demo_tokenizer.py  # 看真实 token 切分
.venv\Scripts\python.exe demo_generate.py    # 看吞吐、耗时、temperature 对比
.venv\Scripts\python.exe demo_softmax.py     # 温度怎么改变概率分布和采样
.venv\Scripts\python.exe demo_context.py      # 上下文超窗怎么截旧历史
.venv\Scripts\python.exe demo_vram.py        # 显存账本估算（权重+KV+激活）
.venv\Scripts\python.exe demo_structured.py # 结构化输出：校验/重试/兜底
.venv\Scripts\python.exe demo_rag.py         # RAG 两段式检索最小闭环
.venv\Scripts\python.exe check_retrieval.py # 核对检索命中率与 MRR/nDCG
.venv\Scripts\python.exe demo_agent.py      # 手写 Agent 循环 + 护栏 + 幂等落库
.venv\Scripts\python.exe demo_resilience.py # 熔断降级 / 模型路由 / 成本记账
.venv\Scripts\python.exe demo_guard.py      # prompt 注入规则防护
.venv\Scripts\python.exe demo_session.py    # 会话状态三结构模拟
.venv\Scripts\python.exe demo_eval.py        # golden set 通过率与新旧对比
.venv\Scripts\python.exe demo_math.py        # 余弦相似度 / 梯度下降 / 过拟合早停
.venv\Scripts\python.exe demo_quant.py      # 量化体积对照与位宽建议
.venv\Scripts\python.exe demo_capacity.py   # 并发曲线与算卡数
```

也可以在课程站里直接点“▶ 运行看输出”（`interview-app` 起 `npm run dev` 后访问 `/ai-lab/stage*.html`，打开配套代码弹窗即可）：

- 退化模式：`LAB_BACKEND=ollama`，不加载模型，秒级出结果，适合看链路与打印；
- 真实后端：`LAB_BACKEND=hf`，加载本地 Qwen2.5-0.5B / bge，十几秒到一分钟；
- 执行方是 `local-lab\.venv\Scripts\python.exe`，cwd=`local-lab`，超时 180s 终止、stdout/stderr 各 600KB 截断；
- 接口只放行 `local-lab/*.py`，`stage0-lab/main.py` 是常驻服务不放行（端口会撞）。

### 4. 换模型（可选）

改 `hf_client.py` 顶部 `DEFAULT_MODEL`，或构造时传 `model=`：
- 质量好一点：`Qwen/Qwen2.5-1.5B-Instruct`（本机 CPU 偏慢，权重约 2.9GB）
- 换模型后用 `download_model.py` 同样从 ModelScope 拉到本地目录。

## 四、和课程阶段的对应

| 课程阶段 | 本目录对应实验 |
|---|---|
| 阶段1 模型基础：tokenizer / 温度采样 / 上下文 / 显存 / 微调 | `demo_tokenizer.py`、`demo_softmax.py`、`demo_context.py`、`demo_vram.py`、`demo_generate.py` |
| 阶段2 应用层：结构化 / RAG / Agent / 评测 / 韧性 / 安全 / 会话 | `demo_structured.py`、`demo_rag.py`、`demo_agent.py`、`demo_eval.py`、`demo_resilience.py`、`demo_guard.py`、`demo_session.py`；用 `HfLocalLLM.generate` 替换课程在线模型调用 |
| 数学最小集：点积余弦 / 梯度下降 / 过拟合 | `demo_math.py`（纯计算，配阶段1 温度、阶段2 embedding 选型） |
| 阶段3 端侧（选做）：量化 / 端云 / 算子 | `demo_quant.py`；ONNX/LiteRT 导出与真机测速受本机环境限制，只记规格与要点 |
| 阶段4 部署（选做）：批处理 / 并发 / 算卡数 | `demo_capacity.py`；vLLM 压测、AWQ 实操需 GPU，本机只做容量估算 |
| 阶段4 部署：吞吐、算卡数 | `demo_generate.py` 打出的 `tok_per_s` 就是单卡吞吐估算的原始数据 |

## 五、微调三选（概念对照，本机不实操训练）

| 方式 | 可训练占比 | 显存门槛 | 什么时候用 |
|---|---|---|---|
| 全参 | 100% | 多卡起步，优化器状态≈权重数倍 | 几乎不用：改底座才需要；数据少上全参会训坏 |
| LoRA | 约 0.1%–1% | 单卡可跑 | 格式/口径不稳、领域风格适配；应用层最常用 |
| 只训头部 | <0.1% | 最省 | 极窄分类/打分任务 |

**顺序**：先改 prompt、补 RAG、洗数据；格式口径稳不住再 LoRA；微调是最后手段。本机无 CUDA、未装 peft，这块只记对照，不跑训练。

## 六、网络实测备注（2026-12 本机）

| 源 | 连通性 | 用途 / 备注 |
|---|---|---|
| modelscope.cn | 通，约 4MB/s | **当前模型下载源**，最稳 |
| mirrors.aliyun.com | 通，约 1–1.5MB/s | pip 装包镜像 |
| registry.ollama.ai | 通 | 备用 Ollama 拉模型 |
| hf-mirror.com | 通但大文件限流/卡死 | 只适合取小配置文件，权重别从这拉 |
| pypi.org | 直连文件域不通 | 走阿里镜像 |
| github.com | 首页 200，但 release 大文件 0.02MB/s 卡死 | Ollama 安装包、llama.cpp 二进制都在这 |
| huggingface.co | 不通 | 别直连 HF |

- Ollama 安装包托管 GitHub releases：直连 release 大文件 0.02MB/s 卡死；公共代理实测也不可用（见下表），
  当前网络下不优先；本地教学走 transformers + ModelScope 已跑通。
- 已持久化：`OLLAMA_MODELS=E:\ollama-models`（用户级环境变量），将来若装 Ollama，模型直接落 E 盘。

### GitHub 代理 / 镜像渠道实测（2026-12-08，同一 1.66GB release 资产）

| 渠道 | 本机实测 | 说明 |
|---|---|---|
| GitHub 直连 release | 0.02 MB/s | 基本卡死 |
| gh-proxy.com 前缀代理 | 0.06 MB/s | 极慢 |
| ghfast.top 前缀代理 | 403 Forbidden | 拒绝下载 |
| ghproxy.net / gh.llkk.cc | 连接超时 | 不可用 |
| hub.gitmirror.com | 域名不存在 | 不可用 |
| api.gitproxy.dev 前缀代理 | 0.23 MB/s | 目前最快，但仍要约 2 小时且易断 |

- **腾讯云 / 阿里云官方镜像站不反代 GitHub release 二进制**：只同步系统包、pip/npm/Maven、容器镜像；
  没有大厂官方的 GitHub 下载代理。`ollama.aliyuncs.com` 本机已解析失败。
- Gitee / kkgithub / gitclone 等国产站只镜像源码仓库，不带 release 二进制附件，对安装包无效。
- winget 仓库有 Ollama 0.40.21（含 Portable），但安装地址仍指向 GitHub release，无国内 CDN 缓存；
  Portable 包 SHA256：`fa72024c5efea1161a595d09838e045f2a100feb8ab0c01f4d5b3c9d92c64130`，下完可校验。
- 决断：当前不装 Ollama，备用后端接口已在 `llm_client.py` 留好；将来网络通畅再装。
  若必须装，用 api.gitproxy.dev 前缀挂断点续传拉 Portable zip，切勿用来历不明的网盘 / 聚合站安装包。

## 七、备注

- 本地后端在 Python 进程内直接加载权重；每次启动首跑含权重加载时间，
  后续同进程重复生成不再重复加载。
- 纯 CPU 推理下，首 token 延迟和长文生成都别期待太高；教学重点是流程和指标。
- 备用 Ollama 后端：设 `LAB_BACKEND=ollama` 即用 `llm_client.py` 连 `http://localhost:11434`，
  接口与本地后端一致，上层演示脚本不用改。

### 端到端链路（W11 面试口径，能讲清每步在干什么）

意图识别 → 检索（混合 + rerank）→ 规划（拆步骤 / 选工具）→ 工具调用（护栏 + 幂等）→
生成（带证据引用）→ 安全校验（注入拦截 / 越权 / 人工确认）→ 渲染返回。
配套横切能力：多轮上下文截断、trace 与花费记账、熔断降级、模型按难度路由、会话状态落库。

## 八、受本机环境限制、只记要点不实操的项

| 类别 | 作战图要求 | 本机现状 / 替代做法 |
|---|---|---|
| GPU 实测 | `nvidia-smi` 核对显存、vLLM 并发压测、AWQ/GGUF 真机导出 | 无 N 卡；`demo_vram.py`/`demo_capacity.py` 只做规格与容量估算 |
| 端侧真机 | ONNX Runtime / LiteRT 跑同一模型、首帧延迟与峰值内存实测 | 无 Android 真机与 GPU；`demo_quant.py` 记位宽规格与端云取舍 |
| 外部服务 | pgvector 向量库、Redis 会话存储、Docker 构建 | 本机未装；`demo_session.py` 用内存数据结构对齐三结构接口与概念 |
| 框架生态 | LangGraph（State/Node/Edge/Interrupt/检查点）、Mem0/MemGPT、Dify/n8n/Coze、多智能体协作 | 了解项，面试能讲概念与适用边界即可，本机不搭框架 |
| 模型训练 | LoRA / QLoRA / 全参微调实操 | 无 CUDA、未装 peft；只保留三选对照表与"什么时候不该微调" |
| 检索选型 | embedding 实测 2 个候选对比 | 当前仅落 bge-small-zh 一个；选型维度（维度、延迟、中文召回、体积）见 `demo_rag.py` 注释 |
