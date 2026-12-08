# -*- coding: utf-8 -*-
"""
stage2 ② RAG 最小闭环：切块 → 向量 → 粗筛 top10 → 精排 top3。

用法：
  python demo_rag.py

教学用纯标准库词袋向量演示检索流程（真实场景换 embedding 模型 + 向量库）。
后端可用时，把 top3 证据拼进 prompt 交本地模型作答；未就绪只演示检索链路。
"""
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm

DOCS = [
    "RAG 先把公司文档切块，算出 embedding 存进向量库；提问时用问题向量取最近的几段塞回提示词。",
    "温度 T 在 softmax 前除以 T：T 小于 1 概率被拉大，输出更稳；T 大于 1 概率压平，冷门词也有机会。",
    "KV cache 随序列长度和 batch 线性增长，长上下文和高并发最吃这块显存。",
    "切块长度建议 256 到 512 token，相邻块留 32 左右重叠，别把一句话答案从中间切断。",
    "两段式检索：粗筛先取 10 到 20 段，便宜快；rerank 精排只留 top 3，准但慢。",
    "混合检索用向量管语义相似，关键词管专有名词和编号，两路合并再排序。",
]

QUESTION = "RAG 是怎么把相关资料找出来的？"


def tokenize(text: str) -> list:
    return re.findall(r"[a-z0-9]+|[\u4e00-\u9fa5]", text.lower())


def bag(tokens: list) -> dict:
    vec: dict = {}
    for t in tokens:
        vec[t] = vec.get(t, 0) + 1
    return vec


def cosine(a: dict, b: dict) -> float:
    if not a or not b:
        return 0.0
    common = set(a) & set(b)
    dot = sum(a[k] * b[k] for k in common)
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    chunks = DOCS  # 演示：每篇一段；真实场景按 256/512 切块
    vecs = [bag(tokenize(c)) for c in chunks]
    qv = bag(tokenize(QUESTION))

    scored = sorted(enumerate(vecs), key=lambda x: cosine(qv, x[1]), reverse=True)
    top10 = scored[:10]
    top3 = top10[:3]

    print(f"问题：{QUESTION}\n")
    print("粗筛 top10 得分：")
    for i, v in top10:
        print(f"  {cosine(qv, v):.3f}  {chunks[i][:28]}")

    print("\n精排 top3（塞进 prompt 的证据）：")
    for rank, (i, _) in enumerate(top3, 1):
        print(f"  {rank}. {chunks[i]}")

    if ready:
        ctx = "\n".join(chunks[i] for i, _ in top3)
        prompt = f"根据下面资料回答问题，资料不足就说不知道。\n资料：\n{ctx}\n问题：{QUESTION}"
        out = llm.generate(prompt, temperature=0.2, max_new_tokens=128)
        print("\n模型回答：", out["text"].strip())
        print(f"输入 {out['prompt_count']} / 输出 {out['eval_count']} token，{out['tok_per_s']} tok/s")
    else:
        print("\n[后端未就绪] 只演示检索链路；接通后把 top3 拼进 prompt 交模型作答。")

    print("\n要点：先分是召回错还是生成错；k 不是越大越好；两段式粗筛 + 精排是标配。")


if __name__ == "__main__":
    main()
