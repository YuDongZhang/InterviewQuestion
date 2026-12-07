"""
stage0 最小 FastAPI 服务 —— 演示「三道闸」。

三道闸对应课程 stage0：
  ① Pydantic 校验：进函数前挡掉脏数据，不合规直接 422
  ② 显式超时：调用下游模型到点切断，超时转 504
  ③ 异常兜底：未捕获异常统一转 500，不把栈抛给前端

启动：
  .venv\\Scripts\\python -m uvicorn main:app --reload --port 8000

验证：
  200  curl -X POST http://localhost:8000/ask -H "Content-Type: application/json" -d "{\"question\":\"什么是 RAG\"}"
  422  缺 question / top_k 越界 / 类型错误
  504  curl -X POST http://localhost:8000/ask/slow -H "Content-Type: application/json" -d "{\"question\":\"测试超时\"}"
"""

import asyncio

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import Field, BaseModel

app = FastAPI(title="stage0 最小服务")

# 备用：本机 Ollama 地址（当前未装；接通后把 mock 路径换成下面的 http 调用）
MODEL_URL = "http://localhost:11434/api/generate"
HTTP_TIMEOUT = 2.0  # 第二道闸：超时阈值（秒）


class Req(BaseModel):
    """第一道闸：请求模型声明。question 必填且非空，top_k 限制在 1~20。"""

    question: str = Field(..., min_length=1, description="必填，问题")
    top_k: int = Field(3, ge=1, le=20, description="候选条数，1~20")


def mock_answer(question: str, top_k: int) -> str:
    """教学占位回答：不依赖外部模型，先把服务闭环跑通。"""
    return f"收到问题「{question}」，取 top_k={top_k} 条候选（mock 回答，后续接本地模型）。"


async def call_model_http(question: str, top_k: int) -> str:
    """接通 Ollama / 本地后端后的真实调用形态（课程示例）。

    用 httpx 显式带 timeout；超时抛 httpx.TimeoutException，由上层转 504。
    当前本机后端未走此路径，保留作对照。
    """
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        resp = await client.post(
            MODEL_URL,
            json={"model": "qwen2.5:0.5b", "prompt": question, "stream": False},
        )
        resp.raise_for_status()
        return resp.json().get("response", "")


@app.get("/healthz")
def healthz():
    return {"ok": True}


@app.post("/ask")
def ask(body: Req):
    """主接口：校验已由 Pydantic 完成；这里处理超时与兜底。"""
    try:
        # 当前用 mock 跑通闭环；接通后端后改为 await call_model_http(...)
        answer = mock_answer(body.question, body.top_k)
        return {"answer": answer}
    except httpx.TimeoutException:
        # 第二道闸：下游超时 → 504，不挂死在请求上
        raise HTTPException(status_code=504, detail="模型超时")
    except Exception:  # 第三道闸：统一兜底，不外泄堆栈
        raise HTTPException(status_code=500, detail="服务内部错误")


@app.post("/ask/slow")
async def ask_slow(body: Req):
    """演示超时兜底：下游故意慢 3 秒，超过 2 秒阈值 → 504。"""

    async def downstream():
        await asyncio.sleep(3)  # 模拟下游挂死

    try:
        await asyncio.wait_for(downstream(), timeout=HTTP_TIMEOUT)
        return {"answer": "不该走到这里"}
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="模型超时")
