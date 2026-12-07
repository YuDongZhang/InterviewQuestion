# stage0-lab —— FastAPI 最小 POST 服务（三道闸）

对应课程 stage0 第二块：把工程平移到 AI 服务上。最小闭环演示参数校验、超时兜底、异常统一处理。

## 三道闸

| 闸 | 位置 | 触发结果 |
|---|---|---|
| ① Pydantic 校验 | `Req` 模型声明，进函数前拦截 | 脏数据 → 422 |
| ② 显式超时 | `HTTP_TIMEOUT = 2.0`，到点切断 | 下游超时 → 504 |
| ③ 异常兜底 | `except Exception` 统一捕获 | 未捕获异常 → 500，不外泄堆栈 |

## 启动

```powershell
.venv\Scripts\python -m uvicorn main:app --reload --port 8000
```

## 实测三态（本机已跑通）

| 场景 | 请求 | 状态码 |
|---|---|---|
| 合法请求 | `POST /ask` `{"question":"什么是 RAG","top_k":3}` | 200 |
| 缺必填字段 | `POST /ask` `{"top_k":3}` | 422 |
| top_k 越界 | `POST /ask` `{"question":"x","top_k":99}` | 422 |
| 下游超时 | `POST /ask/slow`（故意慢 3s，阈值 2s） | 504 |

## 接本地模型

`/ask` 当前走 `mock_answer` 占位。接通后端后改为 `call_model_http`：
- Ollama 备用：`http://localhost:11434/api/generate`
- 本地 transformers 后端：见 `../local-lab/backend.py` 的 `get_llm()`

## 目录

- `main.py` —— 服务本体（`/healthz`、`/ask`、`/ask/slow`）
