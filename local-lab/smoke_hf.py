# -*- coding: utf-8 -*-
"""一次性冒烟：加载本地 0.5B 模型，生成一句话，打印 token 数与吞吐。"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hf_client import HfLocalLLM

llm = HfLocalLLM()
print("ping:", llm.ping(), flush=True)

t0 = time.perf_counter()
out = llm.generate("用一句话解释什么是 RAG。", temperature=0.2, max_new_tokens=64)
wall = (time.perf_counter() - t0) * 1000

print("加载+生成总耗时 ms:", round(wall, 1), flush=True)
print("回答:", out["text"], flush=True)
print("输入 token:", out["prompt_count"], flush=True)
print("输出 token:", out["eval_count"], flush=True)
print("吞吐 tok/s:", out["tok_per_s"], flush=True)
