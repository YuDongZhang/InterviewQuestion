# -*- coding: utf-8 -*-
"""
stage1 温度采样存证：同一 prompt，temperature 0.2 与 1.2 各跑 5 次，记录输出长度与吞吐。

用法：
  python demo_generate.py

- 真实后端：逐次调用本地模型，统计每个温度 5 次的平均输出长度、平均 tok/s 与波动。
- 后端未就绪：用 mock 把统计 / 存证流程跑通，不报错退出。
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm

PROMPT = "用三句话解释：为什么 RAG 能减少模型胡说。"
TEMPS = [0.2, 1.2]
RUNS = 5


def run_one(llm, ready: bool, temp: float) -> dict:
    if not ready:
        return {"text": "退化 mock 回答（后端未就绪，仅演示统计流程）", "eval_count": 12, "tok_per_s": 0.0}
    t0 = time.perf_counter()
    out = llm.generate(PROMPT, temperature=temp, num_ctx=2048)
    out["wall_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return out


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    print(f"提示词：{PROMPT}\n")
    if not ready:
        print("[后端未就绪] 本地模型未连接；下面用 mock 演示多次采样的统计口径。\n")

    for temp in TEMPS:
        print(f"===== temperature = {temp}（{RUNS} 次）=====")
        outs = [run_one(llm, ready, temp) for _ in range(RUNS)]
        lengths = [o["eval_count"] for o in outs]
        tps = [o["tok_per_s"] for o in outs if o["tok_per_s"] > 0]
        for i, o in enumerate(outs, 1):
            print(f"  第 {i} 次：输出 {o['eval_count']} token，{o['tok_per_s']} tok/s")
        avg_len = sum(lengths) / len(lengths)
        avg_tps = (sum(tps) / len(tps)) if tps else 0.0
        print(f"  平均：输出 {avg_len:.1f} token，吞吐 {avg_tps:.2f} tok/s\n")

    print("读法：低温更稳、输出更集中；高温更发散、抽样波动更大。tok/s 是阶段 4 算卡数的原始数据。")


if __name__ == "__main__":
    main()
