# stage0-lab —— 地基练习：FastAPI 三道闸 + Docker 分层

对应课程 stage0。两块最小闭环：先把服务的校验/超时/兜底写对，再用分层 Dockerfile 保证改代码不重装依赖。

## 一、FastAPI 三道闸

| 闸 | 位置 | 触发结果 |
|---|---|---|
| ① Pydantic 校验 | `Req` 模型声明，进函数前拦截 | 脏数据 → 422 |
| ② 显式超时 | `HTTP_TIMEOUT = 2.0`，到点切断 | 下游超时 → 504 |
| ③ 异常兜底 | `except Exception` 统一捕获 | 未捕获异常 → 500，不外泄堆栈 |

### 启动

```powershell
.venv\Scripts\python -m uvicorn main:app --reload --port 8000
```

### 实测三态（本机已跑通）

| 场景 | 请求 | 状态码 |
|---|---|---|
| 合法请求 | `POST /ask` `{"question":"什么是 RAG","top_k":3}` | 200 |
| 缺必填字段 | `POST /ask` `{"top_k":3}` | 422 |
| top_k 越界 | `POST /ask` `{"question":"x","top_k":99}` | 422 |
| 下游超时 | `POST /ask/slow`（故意慢 3s，阈值 2s） | 504 |

## 二、Docker 分层

镜像是一层层叠上去的只读层：改了第 k 层，k 以上重建、k 以下命中缓存复用。所以 **少变的（系统、依赖）放下面，常改的（源码）放最上面**。

### 正确顺序（`Dockerfile`）

```dockerfile
FROM python:3.11-slim
WORKDIR /app

COPY requirements.txt .              # 依赖先拷
RUN pip install -r requirements.txt  # 依赖层单独缓存

COPY . .                             # 源码最后拷，改代码只重建这层
```

### 反例（`Dockerfile.bad`，踩坑对照）

先 `COPY . .` 再装依赖：源码最常改，放在依赖层之下，任何改动都会击穿依赖层缓存，每次改代码重装一遍依赖。

### 一键起服务（有 Docker 环境时）

```powershell
docker compose up --build     # 等价于构建镜像并把 8000 端口映射出来
```

### 有 Docker 环境时验证缓存

```powershell
docker build -t stage0-lab .          # 第一次：全量构建
# 只改 main.py 一行，再构建一次
docker build -t stage0-lab .          # 第二次：依赖层命中缓存，只重建源码层
```

> 本机当前未安装 Docker，镜像文件已按可复现方式写好；缓存命中对比待有 Docker 环境执行。

## 三、租卡（AutoDL）要点

GPU 按小时计费，是唯一「睡着了还在花钱」的成本项；本机无卡，这块只记流程与避坑，不实操。

- **流程**：选镜像（环境预装）→ 挂数据盘（代码/数据集持久化）→ 用完关机。关机不计费、磁盘保留，别直接删实例。
- **三个坑**：镜像选错要重装环境；数据不存盘关机就丢；忘关机跑一夜白交一天钱。
- **原则**：按时计费、用完就关；实验先用 0.5B–3B 小模型压住预算。

## 接本地模型

`/ask` 当前走 `mock_answer` 占位。接通后端后改为 `call_model_http`：
- Ollama 备用：`http://localhost:11434/api/generate`
- 本地 transformers 后端：见 `../local-lab/backend.py` 的 `get_llm()`

## 目录

- `main.py` —— 服务本体（`/healthz`、`/ask`、`/ask/slow`）
- `requirements.txt` —— 顶层依赖版本（与本机 venv 实测一致）
- `Dockerfile` —— 正确分层顺序
- `docker-compose.yml` —— 一键 `docker compose up --build` 起服务，映射 8000 端口
- `Dockerfile.bad` —— 反例对照（先源码后依赖）
- `.dockerignore` —— 排除 `.venv/`、缓存、日志，不进构建上下文
