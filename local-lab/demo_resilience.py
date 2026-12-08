# -*- coding: utf-8 -*-
"""
stage2 韧性：熔断降级 + 模型路由 + 调用 trace 与 token 成本记账（纯逻辑可降级）。

用法：
  python demo_resilience.py

四条降级路径（先兜底不报错，再查根因）：
  ① 主模型超时 → 切小模型兜底
  ② rerank 失败 → 退回向量召回排序
  ③ 工具不可用 → 旁路跳过，用已有信息作答
  ④ 全局任务超时 → 兜底返回，不挂死请求

模型路由：按任务难度切大 / 小模型；每次调用记 trace（模型、输入/输出 token、耗时、成本）。
"""
import time

# 教学假设单价：元 / 百万 token
PRICE = {
    "large": {"in": 2.0, "out": 8.0},
    "small": {"in": 0.5, "out": 2.0},
}

TRACE = []


def route(difficulty: str) -> str:
    """难度路由：简单 / 抽取走 small，复杂 / 推理走 large。"""
    return "large" if difficulty in {"hard", "complex"} else "small"


def call_model(route_name: str, prompt: str, fail: bool = False) -> dict:
    if fail:
        raise TimeoutError(f"{route_name} 超时")
    return {"text": f"[{route_name}] 回答：{prompt[:12]}", "in_tok": 40, "out_tok": 60}


def rerank(cands: list, fail: bool = False) -> list:
    if fail:
        raise RuntimeError("rerank 服务不可用")
    return cands[:3]


def bill(route_name: str, in_tok: int, out_tok: int) -> float:
    p = PRICE[route_name]
    return in_tok / 1_000_000 * p["in"] + out_tok / 1_000_000 * p["out"]


def record(step: str, route_name: str, in_tok: int, out_tok: int, ms: float, note: str):
    cost = bill(route_name, in_tok, out_tok)
    TRACE.append({
        "step": step, "route": route_name, "in": in_tok, "out": out_tok,
        "ms": round(ms, 1), "cost": cost, "note": note,
    })


def demo_route():
    print("===== ① 模型路由（按难度切大小模型）=====")
    for task, diff in [("抽取订单金额", "easy"), ("多步推理对比方案", "hard")]:
        print(f"  {task}（{diff}）→ {route(diff)}")


def demo_fallback_model():
    print("\n===== ② 主模型超时 → 切小模型兜底 =====")
    try:
        call_model("large", "复杂推理", fail=True)
    except TimeoutError as e:
        print(f"  主模型异常：{e}；降级 small 兜底")
        t0 = time.perf_counter()
        out = call_model("small", "复杂推理")
        record("model-fallback", "small", out["in_tok"], out["out_tok"],
               (time.perf_counter() - t0) * 1000, "主模型超时降级")
        print(f"  兜底输出：{out['text']}")


def demo_fallback_rerank():
    print("\n===== ③ rerank 失败 → 退回召回排序 =====")
    cands = ["c1", "c5", "c9", "c13"]
    try:
        rerank(cands, fail=True)
    except RuntimeError as e:
        print(f"  rerank 异常：{e}；退回向量召回顺序 top3：{cands[:3]}")


def demo_fallback_tool():
    print("\n===== ④ 工具不可用 → 旁路跳过，用已有信息 =====")
    tool_ok = False
    if not tool_ok:
        print("  库存工具不可用，旁路跳过；基于已检索资料作答，不阻塞主流程")


def demo_global_timeout():
    print("\n===== ⑤ 全局任务超时兜底 =====")
    print("  任务总预算到顶：返回已得结果，附兜底提示，不让请求挂死")


def summary():
    print("\n===== 调用 trace 与成本记账 =====")
    total_in = total_out = 0
    total_cost = 0.0
    for t in TRACE:
        print(f"  {t['step']:<16} route={t['route']:<5} in={t['in']} out={t['out']} "
              f"{t['ms']}ms  ¥{t['cost']:.5f}  {t['note']}")
        total_in += t["in"]
        total_out += t["out"]
        total_cost += t["cost"]
    print(f"  合计：输入 {total_in} token / 输出 {total_out} token，估算成本 ¥{total_cost:.5f}")
    print("要点：降级是保可用性的兜底，不是省成本；每条降级路径都要能追溯到 trace。")


def main():
    demo_route()
    demo_fallback_model()
    demo_fallback_rerank()
    demo_fallback_tool()
    demo_global_timeout()
    summary()


if __name__ == "__main__":
    main()
