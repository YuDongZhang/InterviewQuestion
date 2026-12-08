# -*- coding: utf-8 -*-
"""
stage2 ③ 手写 Agent 循环（不用框架）：解析 tool_call → 执行 → 回填 observation → 再决策。

用法：
  python demo_agent.py

四重护栏（代码硬判断，不靠提示词）：
  max_steps  最多几步；单步超时  一次工具调用等多久；
  重试上限  同一工具连续失败几次不再重试；token 预算  累计消耗到顶就停。

另含：幂等键（同一 tool+args 复用结果，防重复副作用）、状态落库（内存快照，断了能续跑）。
后端不可用时用预设 PLAN 模拟模型决策，把循环 / 护栏 / 幂等流程跑通。
"""
import hashlib
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm

MAX_STEPS = 8
MAX_RETRY = 3
BUDGET = 4000
STEP_TIMEOUT = 5.0

TOOLS = {
    "search": lambda q: {"ok": True, "result": f"关于「{q}」的检索结果"},
    "calc": lambda e: {"ok": True, "result": "42"},
}


class FlakyTool:
    """前几次连续失败，演示重试上限止损；fail_times 调成 4 可观察到上限触发。"""

    def __init__(self, fail_times: int = 2):
        self.fail_times = fail_times
        self.calls = 0

    def __call__(self, q: str) -> dict:
        self.calls += 1
        if self.calls <= self.fail_times:
            return {"ok": False, "error": "工具暂时不可用"}
        return {"ok": True, "result": f"重试成功：{q}"}


class AgentState:
    """内存状态落库：步数 / 累计 token / 历史 / 幂等缓存，可快照恢复。"""

    def __init__(self):
        self.steps = 0
        self.tokens = 0
        self.retry = 0
        self.history = []
        self.idempotent = {}
        self.stop_reason = None

    def snapshot(self) -> dict:
        return {
            "steps": self.steps, "tokens": self.tokens, "retry": self.retry,
            "history": self.history, "idempotent": self.idempotent,
        }

    def restore(self, snap: dict):
        self.steps = snap["steps"]
        self.tokens = snap["tokens"]
        self.retry = snap["retry"]
        self.history = snap["history"]
        self.idempotent = snap["idempotent"]


def call_key(tool: str, args: str) -> str:
    return hashlib.md5(f"{tool}:{args}".encode("utf-8")).hexdigest()[:8]


def decide(llm, ready: bool, task: str, history: list, plan: list) -> dict:
    """模型决策：真实后端从输出解析 {tool, args}；退化按预设 PLAN 依次给出。"""
    if not ready:
        return plan.pop(0) if plan else {"finish": True}
    raw = llm.generate(
        f"根据任务决定下一步工具调用，只输出 JSON：{{\"tool\":..,\"args\":..}}。任务：{task}",
        temperature=0.0, max_new_tokens=64,
    )["text"]
    try:
        m = re.search(r"\{.*\}", raw, re.S)
        return json.loads(m.group(0))
    except Exception:
        return {"finish": True}


def run_agent(task: str, plan: list, tools: dict, ready: bool, llm) -> AgentState:
    state = AgentState()
    while not state.stop_reason:
        if state.steps >= MAX_STEPS:
            state.stop_reason = "max_steps"
            break
        if state.tokens >= BUDGET:
            state.stop_reason = "预算到顶"
            break

        call = decide(llm, ready, task, state.history, plan)
        if call.get("finish"):
            break

        tool, args = call["tool"], str(call["args"])
        key = call_key(tool, args)

        if key in state.idempotent:
            state.history.append({"tool": tool, "args": args, "obs": "幂等命中，复用上次结果", "cached": True})
            print(f"[step {state.steps}] 幂等命中 {tool}({args})，复用缓存结果")
            continue

        t0 = time.perf_counter()
        res = None
        while True:
            res = tools[tool](args)
            elapsed = time.perf_counter() - t0
            if elapsed > STEP_TIMEOUT:
                state.stop_reason = "单步超时"
                break
            if res["ok"]:
                state.retry = 0
                break
            state.retry += 1
            print(f"[step {state.steps}] {tool} 失败：{res['error']}（连续重试 {state.retry}）")
            if state.retry > MAX_RETRY:
                state.stop_reason = "重试上限"
                break

        if state.stop_reason:
            break

        state.idempotent[key] = res["result"]
        state.history.append({"tool": tool, "args": args, "obs": res["result"]})
        state.steps += 1
        state.tokens += 200
        print(f"[step {state.steps}] {tool}({args}) → {res['result']}")

    return state


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    tools = dict(TOOLS)
    tools["flaky"] = FlakyTool(fail_times=2)

    # 预设决策序列（退化模式模拟模型先后要调的工具；真实后端由模型输出决定）
    plan = [
        {"tool": "search", "args": "RAG 是什么"},
        {"tool": "flaky", "args": "查库存"},
        {"tool": "search", "args": "RAG 是什么"},  # 重复调用 → 演示幂等复用
        {"tool": "calc", "args": "1+1"},
        {"finish": True},
    ]

    state = run_agent("查资料并算个数", plan, tools, ready, llm)

    print("\n循环结束。")
    print(f"  停止原因：{state.stop_reason or '模型判断够了，正常结束'}")
    print(f"  累计步数：{state.steps}，连续重试：{state.retry}，示意 token：{state.tokens}")
    print(f"  历史回填：{len(state.history)} 条；幂等缓存：{len(state.idempotent)} 条")
    print("要点：循环本体=决策→执行→回填→再决策；护栏写在代码里；幂等防重复副作用；状态落库断了能续跑。")


if __name__ == "__main__":
    main()
