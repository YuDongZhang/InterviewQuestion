# AI 应用工程学习仓库

> 定位：不卷造模型，走「把现成模型接进业务」的应用工程岗。本地小模型跑最小闭环，配套课程站。

## 本机实测数字

| 项 | 实测结论 |
|---|---|
| 硬件 | i5-1335U / 31.6GB 内存 / Intel 核显，**无 CUDA 独显**，纯 CPU 推理 |
| 模型 | Qwen2.5-0.5B-Instruct（fp32，ModelScope 拉取，权重落 E 盘） |
| 生成吞吐 | 单句 5.32 tok/s；温度 0.2 为 4.49；温度 0.9 为 3.41 |
| 显存估算 | 0.5B fp16 2.0GB；7B fp16 15.9GB；13B fp16 28.5GB **OOM** |
| 容量估算 | 20 QPS × 300 token，单卡 1500 tok/s，留 30% 余量 → **6 张卡** |
| 服务闭环 | FastAPI 三态实测通过：200 正常 / 422 校验拦截 / 504 超时兜底 |

## 目录导航

- `local-lab/` —— 本地模型实验台：后端封装 + 各阶段演示脚本 + 实测说明
- `stage0-lab/` —— FastAPI 最小 POST 服务（三道闸）+ Docker 分层对照
- `interview-app/public/ai-lab/` —— 课程站静态页：`stage0`–`stage5` + `math`
- `AI应用工程学习作战图.md` —— 阶段规划与取舍口径

## 实验脚本清单（`local-lab/`）

| 阶段 | 脚本 | 作用 |
|---|---|---|
| ① 切词 | `demo_tokenizer.py` | token ≠ 字符 ≠ 字节，真实分词对照 |
| ② 温度采样 | `demo_softmax.py` | 固定 logits，变温度看概率分布与抽样命中 |
| ② 真实生成 | `demo_generate.py` | 同提示词温度 0.2 / 1.2 各 5 次存证，看长度与吞吐 |
| ③ 上下文 | `demo_context.py` | 按 token 预算截断历史，先保系统/资料/问题 |
| ④ 显存账本 | `demo_vram.py` | 权重 + KV + 激活，多规模 × 精度对照 24GB |
| ⑤ 微调三选 | 见 `README.md` 对照表 | 全参 / LoRA / 只训头，概念对照不实操 |
| 结构化输出 | `demo_structured.py` | Pydantic 校验 + 带错重试(≤2) + 兜底默认值 |
| RAG 检索 | `demo_rag.py` | 13 段语料 / 向量路 + 关键词路 RRF 混合 / 粗筛 top10 / 精排 top3，带段编号引用 |
| Agent 循环 | `demo_agent.py` | 解析 tool_call→执行→回填→再决策；四重护栏 + 幂等键 + 状态快照 |
| 评测对比 | `demo_eval.py` | golden set 通过率 + 失败归类 + 新旧 prompt 对比 |
| 韧性路由 | `demo_resilience.py` | 熔断降级四路径 + 难度路由大小模型 + trace 与 token 成本记账 |
| 注入防护 | `demo_guard.py` | 分区隔离 / 敏感指令扫描 / 工具夹带检测 |
| 会话状态 | `demo_session.py` | String 压缩 state / List 最近 N 轮 / Set 幂等键内存模拟 |
| 数学 | `demo_math.py` | 余弦相似度 / 梯度下降 / 过拟合早停 |
| 端侧量化 | `demo_quant.py` | 体积对照 + 位宽建议；端云取舍、算子兼容要点 |
| 部署容量 | `demo_capacity.py` | 并发吞吐/P95 曲线 + 算卡数 |

基础设施：`backend.py`（后端工厂）、`hf_client.py`（本地 transformers）、`llm_client.py`（备用 Ollama）、`embed_client.py`（中文 bge 向量）、`env_check.py`（环境探测）、`download_model.py`（拉生成模型）、`download_embedding.py`（拉 bge）、`check_retrieval.py`（recall/MRR/nDCG 核对）、`smoke_hf.py`（冒烟）。评测题集：`local-lab/data/golden_set.jsonl`（50 条）。

## 快速开始

详见 `local-lab/README.md`。概要：

```powershell
# 1. 建虚拟环境并装依赖（独立 Python 在 E:\python313）
E:\python313\python.exe -m venv local-lab\.venv
local-lab\.venv\Scripts\python.exe -m pip install -r local-lab\requirements.txt -i https://mirrors.aliyun.com/pypi/simple/

# 2. 拉教学模型（约 0.94GB，ModelScope 国内源）
local-lab\.venv\Scripts\python.exe local-lab\download_model.py

# 3. 跑演示（在 local-lab 目录下）
.venv\Scripts\python.exe demo_tokenizer.py
.venv\Scripts\python.exe demo_vram.py
.venv\Scripts\python.exe demo_capacity.py
```

课程站启动：`interview-app/` 目录下 `npm run dev`，访问 `http://localhost:5173/`。

## 环境限制与未实操项（如实标注）

- **无 N 卡**：未跑 vLLM 并发压测、AWQ/GGUF 量化导出、真机端侧测速；相关容量/体积为公式估算。
- **Ollama 未装**：安装包托管 GitHub，当前网络不可达；脚本预留 `LAB_BACKEND=ollama` 接口，装上即用。
- **0.5B 质量有限**：会把概念答错，教学重点是流程、指标与工程闭环，不是回答对错。
- 微调（LoRA/全参）、LangGraph、Mem0 等为了解项，本机未做深度实操。

## 阶段对应

| 课程阶段 | 本地落点 |
|---|---|
| 阶段0 地基 | `stage0-lab/`：FastAPI 三道闸 + Docker 分层 + 租卡要点 |
| 阶段1 模型基础 | `demo_tokenizer / softmax / context / vram / generate` |
| 阶段2 应用层 | `demo_structured / rag / agent / eval / resilience / guard / session` |
| 数学最小集 | `demo_math` |
| 阶段3 端侧（选做） | `demo_quant`；导出与真机测速受环境限制 |
| 阶段4 部署（选做） | `demo_capacity`；vLLM/AWQ 实操需 GPU |
