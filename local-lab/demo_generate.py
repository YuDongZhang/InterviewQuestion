# -*- coding: utf-8 -*-
"""
教学演示 2：本地生成，看 token 吞吐、耗时与 temperature 的影响。

用法：
  python demo_generate.py

同一提示词，分别用 temperature 0.2（保守）和 0.9（发散）各跑一次，
对比回答长度、吞吐 tok/s。后端没起时给出启动步骤，不报错退出。
"""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm

PROMPT = "用三句话解释：为什么 RAG 能减少模型胡说。"
TEMPS = [0.2, 0.9]


def run_one(llm, temp: float) -> dict:
    t0 = time.perf_counter()
    out = llm.generate(PROMPT, temperature=temp, num_ctx=2048)
    wall_ms = (time.perf_counter() - t0) * 1000
    out["wall_ms"] = round(wall_ms, 1)
    return out


def main():
    llm = get_llm()
    if not llm.ping():
        print("[后端未就绪] 本地模型还没起来，先检查依赖与模型目录。")
        return

    print(f"[后端已连接] 模型 = {getattr(llm, 'model_id', getattr(llm, 'model', ''))}\n")
    print(f"提示词：{PROMPT}\n")

    for temp in TEMPS:
        print(f"===== temperature = {temp} =====")
        try:
            out = run_one(llm, temp)
        except Exception as e:
            print(f"  生成中断：{e}")
            return
        print(f"  回答：\n{out['text'].strip()}")
        print(f"  输入 token : {out['prompt_count']}")
        print(f"  输出 token : {out['eval_count']}")
        print(f"  生成吞吐   : {out['tok_per_s']} tok/s")
        print(f"  总耗时     : {out['total_ms']} ms（含加载）")
        print()

    print("读法：temperature 越低越稳、越保守；越高越发散、越容易自由发挥。")
    print("吞吐 tok/s 是部署容量估算的基础数据（见阶段 4 算卡数）。")


if __name__ == "__main__":
    main()
