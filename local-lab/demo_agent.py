# -*- coding: utf-8 -*-
"""
stage2 ③ Agent 护栏：决策 → 执行 → 回填循环，四条硬边界。

用法：
  python demo_agent.py

四条护栏（代码硬判断，不靠提示词）：
  max_steps   最多调几步，到点就停
  单步超时    一次工具调用等多久（真实场景包超时）
  重试上限    同一工具连续失败几次不再重试
  token 预算  整个任务累计消耗，到顶就停
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

MAX_STEPS = 8
MAX_RETRY = 3
BUDGET = 4000

TOOLS = {
    "search": lambda q: {"ok": True, "result": f"关于「{q}」的检索结果"},
    "calc": lambda expr: {"ok": True, "result": "42"},  # 教学 mock，不做真实计算
}


class FlakyTool:
    """模拟一个前几次会连续失败的工具，用来演示重试上限止损。"""

    def __init__(self, fail_times: int = 2):
        self.fail_times = fail_times
        self.calls = 0

    def __call__(self, q: str) -> dict:
        self.calls += 1
        if self.calls <= self.fail_times:
            return {"ok": False, "error": "工具暂时不可用"}
        return {"ok": True, "result": f"重试成功：{q}"}


def main():
    tools = dict(TOOLS)
    # 默认 fail_times=2：能在重试上限内救回；改成 4 可观察「重试上限」止损。
    tools["flaky"] = FlakyTool(fail_times=2)

    steps = 0
    retry = 0
    tokens = 0
    state = []
    stop_reason = None

    def run(name: str, arg: str) -> dict:
        nonlocal steps, tokens
        if steps >= MAX_STEPS:
            raise _Stop("max_steps")
        if tokens >= BUDGET:
            raise _Stop("预算到顶")
        result = tools[name](arg)
        steps += 1
        tokens += 200  # 示意累计消耗
        return result

    # 第 1 步：检索
    r = run("search", "RAG 是什么")
    state.append(r["result"])
    print(f"[step {steps}] 工具 search 成功：{r['result']}")

    # 第 2 段：反复调 flaky，直到成功或触发重试上限（真实循环：失败回填后再决策）
    while True:
        try:
            r = run("flaky", "查库存")
        except _Stop as e:
            stop_reason = str(e)
            break
        if not r["ok"]:
            retry += 1
            print(f"[step {steps}] 工具 flaky 失败：{r['error']}（连续重试 {retry}）")
            if retry > MAX_RETRY:
                stop_reason = "重试上限"
                break
        else:
            retry = 0
            state.append(r["result"])
            print(f"[step {steps}] 工具 flaky 成功：{r['result']}")
            break

    # 第 3 步：兜底计算（若护栏中途停下则不再继续）
    if stop_reason is None:
        r = run("calc", "1+1")
        state.append(r["result"])
        print(f"[step {steps}] 工具 calc 成功：{r['result']}")

    print("\n循环结束。")
    print(f"  停止原因：{stop_reason or '模型判断够了，正常结束'}")
    print(f"  累计步数：{steps}，连续重试：{retry}，示意 token：{tokens}")
    print("配套：幂等键防重复副作用，状态落库断了能续跑。")


class _Stop(Exception):
    def __str__(self):
        return self.args[0]


if __name__ == "__main__":
    main()
