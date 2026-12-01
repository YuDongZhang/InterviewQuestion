# local-lab · 本地模型教学实验台

不接外网大模型，先在本机跑本地小模型，配合课程站 `public/ai-lab/` 讲清楚
token、embedding、上下文、温度、吞吐这些概念。

## 一、本机结论（已实测）

| 部件 | 规格 | 说明 |
|---|---|---|
| CPU | i5-1335U，10 核 12 线程（15W 低压） | 推理主力，算力偏弱 |
| 内存 | 31.6 GB | 放模型足够 |
| 显卡 | Intel Iris Xe 核显 | **无 CUDA 独显**，只能 CPU 推理 |
| 磁盘 | C 剩 13.9G / D 剩 75.9G / E 剩 117.6G | 模型别放 C 盘 |
| Python | 3.13.14（`D:\software\python\python3.13.14\python.exe`） | 干净环境，无 ML 包 |

**判断**：没有 N 卡，瓶颈是 CPU 算力，不是内存。教学不需要高质量长文，
选 **1.5B 量化（Q4）** 做平衡；想最快跑流程用 0.5B。

| 规格 | 量化体积 | 本机预期速度 | 评价 |
|---|---|---|---|
| 0.5B Q4 | ~0.4GB | 8–12 tok/s | 很流畅，纯跑流程 |
| **1.5B Q4** | ~1.0GB | 4–8 tok/s | **推荐，速度质量平衡** |
| 3B Q4 | ~2.0GB | 2–4 tok/s | 能用，偏慢 |
| 7B Q4_K_M | ~4.5GB | 1–2 tok/s | 能跑但卡，只够离线演示 |
| 7B fp16 / 13B+ | 13GB+ | 极慢 / 不可用 | 不要碰 |

## 二、脚本说明

| 文件 | 作用 | 是否依赖后端 |
|---|---|---|
| `env_check.py` | 探测 CPU/内存/显卡/磁盘/已装包，给档位建议 | 否，标准库直接跑 |
| `llm_client.py` | 本地后端封装（默认 Ollama HTTP API），`generate / tokenize / ping` | 被上层调用 |
| `demo_tokenizer.py` | 演示 token ≠ 字符 ≠ 字节；有后端用真实分词，无后端退化讲概念 | 可降级 |
| `demo_generate.py` | 同提示词对比 temperature 0.2 / 0.9，看输出长度与吞吐 | 可降级 |
| `requirements.txt` | 依赖说明（默认标准库，无需安装） | — |

## 三、快速开始

### 1. 装并启动 Ollama（最省心的 CPU 推理后端）

- 图形安装：下载 https://ollama.com  （registry.ollama.ai 本机可达；HuggingFace 直连不通，别去 HF 拉）
- 或命令行静默安装：

```powershell
winget install Ollama.Ollama
```

- 装完托盘出现小狗图标即后台已起，默认端口 `http://localhost:11434`

### 2. 拉教学模型（约 1GB）

```powershell
ollama pull qwen2.5:1.5b
```

> C 盘只剩 13.9G，先把模型目录迁到 D/E：设环境变量
> `OLLAMA_MODELS=E:\ollama-models` 后重启 Ollama，再 pull。

### 3. 跑演示

```powershell
cd E:\webprojects\InterviewQuestion\local-lab
python env_check.py          # 再看一遍本机档位
python demo_tokenizer.py     # 看真实 token 切分
python demo_generate.py      # 看吞吐、耗时、temperature 对比
```

### 4. 换模型（可选）

改 `llm_client.py` 顶部 `DEFAULT_MODEL`，或调用时传 `model=`：

- 更快：`qwen2.5:0.5b`
- 质量好一点：`qwen2.5:3b`（本机偏慢）

## 四、和课程阶段的对应

| 课程阶段 | 本目录对应实验 |
|---|---|
| 阶段1 模型基础：tokenizer / 上下文 / 温度 | `demo_tokenizer.py`、`demo_generate.py` |
| 阶段2 应用层：结构化输出 / RAG / Agent / 评测 | 后端接通后，用 `LocalLLM.generate` 替换课程里的在线模型调用 |
| 阶段4 部署：吞吐、算卡数 | `demo_generate.py` 打出的 `tok_per_s` 就是单卡吞吐估算的原始数据 |

## 五、网络实测备注（2026-12 本机）

| 源 | 连通性 | 用途 |
|---|---|---|
| registry.ollama.ai | 通 | Ollama 拉模型 |
| modelscope.cn | 通 | 国内模型源备选 |
| hf-mirror.com | 通 | HF 镜像备选 |
| pypi.org / 阿里镜像 | 通 | pip 装包 |
| github.com | **不通（被墙）** | Ollama 安装包、llama.cpp 二进制都托管在这 |
| huggingface.co | 不通 | 别直连 HF |

- Ollama 安装包走 GitHub releases：直连被墙；开 Clash 代理后大文件传输 EOF；GitHub 加速站只返回错误页（146 字节）。**本机当前网络下装不上 Ollama 安装包。**
- 已持久化设置：`OLLAMA_MODELS=E:\ollama-models`（用户级环境变量），后端一旦装上，模型直接落 E 盘，不占 C 盘。
- 网络放开（代理节点稳定 / 可直连 GitHub）后，按上面「快速开始」三步即可，无需改脚本。

## 六、备注

- 脚本只走 HTTP 调本地后端，不在 Python 里直接加载权重；以后换
  llama.cpp server，只改 `llm_client.py` 的路径，上层演示不动。
- 纯 CPU 推理下，首 token 延迟和长文生成都别期待太高；教学重点是流程和指标，不是回答质量。
- Python 3.13 上 torch / transformers 轮子兼容性不稳，本地教学优先 Ollama，不折腾全量 transformers 链路。
