# -*- coding: utf-8 -*-
"""
stage2 ② RAG 最小闭环：切块 → 向量化 → 混合检索（向量路 + 关键词路 RRF 合并）
→ 粗筛 top10 → 精排 top3，回答带原文引用。

用法：
  python demo_rag.py

- 向量路：优先本地 bge-small-zh 真实 embedding；模型缺失时回退词袋向量。
- 关键词路：词面重叠，补向量不擅长的专有名词 / 编号。
- 两路用 RRF（Reciprocal Rank Fusion）合并排序；后端可用时把 top3 证据拼进 prompt 作答。

切分长度要点（W6-7）：256 token 保局部完整、512 上下文连贯但易混主题；
相邻块留约 32 token 重叠，别把一句答案从中间切断。本机语料已是分好的小段，不做真实切块。
"""
import math
import os
import re
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm
from embed_client import EmbedClient

# 语料段：id 与 data/golden_set.jsonl 的 source 对应，便于核对召回
DOCS = [
    {"id": "c1", "text": "RAG 先把公司文档切块，算出 embedding 存进向量库；提问时用问题向量取最近的几段塞回提示词。"},
    {"id": "c2", "text": "温度 T 在 softmax 前除以 T：T 小于 1 概率被拉大，输出更稳；T 大于 1 概率压平，冷门词也有机会。"},
    {"id": "c3", "text": "KV cache 随序列长度和 batch 线性增长，长上下文和高并发最吃这块显存。"},
    {"id": "c4", "text": "切块长度建议 256 到 512 token，相邻块留 32 左右重叠，别把一句话答案从中间切断。"},
    {"id": "c5", "text": "两段式检索：粗筛先取 10 到 20 段，便宜快；rerank 精排只留 top 3，准但慢。"},
    {"id": "c6", "text": "混合检索用向量管语义相似，关键词管专有名词和编号，两路合并再排序。"},
    {"id": "c7", "text": "上下文窗口 = 系统提示 + 历史对话 + 检索材料 + 当前问题；超窗丢最旧历史，首尾记得牢、中间易被忽略。"},
    {"id": "c8", "text": "显存装四块：模型权重、KV cache、激活、临时 buffer；权重 = 参数量 × 每参数字节，fp16 为 2 字节/参数。"},
    {"id": "c9", "text": "量化规格：0.5–1B 用 int8，1–3B 一律 int4；GGUF 偏 CPU/端侧，AWQ 偏 GPU 服务。"},
    {"id": "c10", "text": "梯度下降：loss 是锅底，梯度指上升最快方向，参数往反方向走；学习率是步幅，太大来回横跳甚至发散。"},
    {"id": "c11", "text": "过拟合：训练集是背过的题，验证集是没见过的题，两份必须分开；验证 loss 最低点那一拐早停。"},
    {"id": "c12", "text": "结构化输出：prompt 写清 schema，代码解析 + 校验，失败带错重试上限 2 次，仍不行走兜底默认值。"},
    {"id": "c13", "text": "Agent 护栏：max_steps、单步超时、工具调用连续失败的重试上限、token 总预算四条硬边界，必须写在代码里不靠提示词。"},
]

QUESTION = "RAG 是怎么把相关资料找出来的？"
RRF_K = 60

embed = EmbedClient()
USE_EMBED = embed.available()


# ---------- 词袋回退（embedding 模型缺失时演示流程） ----------

def tokenize(text: str) -> list:
    return re.findall(r"[a-z0-9]+|[\u4e00-\u9fa5]", text.lower())


def bag(tokens: list) -> dict:
    vec: dict = {}
    for t in tokens:
        vec[t] = vec.get(t, 0) + 1
    return vec


def bag_cosine(a: dict, b: dict) -> float:
    if not a or not b:
        return 0.0
    common = set(a) & set(b)
    dot = sum(a[k] * b[k] for k in common)
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


# ---------- 两路检索 ----------

def _vec_rank(question: str) -> list:
    """向量路：返回 doc index 按相似度降序的排名列表。"""
    if USE_EMBED:
        docs_vec = embed.encode([d["text"] for d in DOCS])
        qv = embed.encode([question])[0]
        scores = (docs_vec @ qv).tolist()
    else:
        vecs = [bag(tokenize(d["text"])) for d in DOCS]
        qv = bag(tokenize(question))
        scores = [bag_cosine(qv, v) for v in vecs]
    return sorted(range(len(DOCS)), key=lambda i: scores[i], reverse=True)


def _kw_rank(question: str) -> list:
    """关键词路：词面重叠数降序（简化 BM25，教学演示）。"""
    q_tokens = set(tokenize(question))

    def overlap(i: int) -> int:
        return len(q_tokens & set(tokenize(DOCS[i]["text"])))

    return sorted(range(len(DOCS)), key=lambda i: overlap(i), reverse=True)


def _rrf(rank_lists: list, k: int = RRF_K) -> tuple[list, dict]:
    """RRF 合并：score = Σ 1/(k+rank+1)，只看排名不看原始分，避免两路量纲不一致。"""
    scores: dict = {i: 0.0 for i in range(len(DOCS))}
    for rl in rank_lists:
        for rank, i in enumerate(rl):
            scores[i] += 1.0 / (k + rank + 1)
    order = sorted(range(len(DOCS)), key=lambda i: scores[i], reverse=True)
    return order, scores


def retrieve(question: str, top_k: int = 3):
    vec_order = _vec_rank(question)
    kw_order = _kw_rank(question)
    mixed, scores = _rrf([vec_order, kw_order])
    return mixed[:10], mixed[:top_k], scores


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    top10, top3, scores = retrieve(QUESTION)
    backend = "真实 embedding（bge-small-zh）" if USE_EMBED else "词袋向量（回退）"

    print(f"问题：{QUESTION}")
    print(f"向量后端：{backend}；检索方式：向量路 + 关键词路 RRF 混合\n")
    print("粗筛 top10（RRF 分）：")
    for i in top10:
        print(f"  {scores[i]:.4f}  [{DOCS[i]['id']}] {DOCS[i]['text'][:26]}")

    print("\n精排 top3（塞进 prompt 的证据，带引用）：")
    for rank, i in enumerate(top3, 1):
        d = DOCS[i]
        print(f"  {rank}. [{d['id']}] {d['text']}")

    if ready:
        ctx = "\n".join(f"[{DOCS[i]['id']}] {DOCS[i]['text']}" for i in top3)
        prompt = (
            "根据下面资料回答问题，资料不足就说不知道；回答末尾标注用到的证据段编号。\n"
            f"资料：\n{ctx}\n问题：{QUESTION}"
        )
        out = llm.generate(prompt, temperature=0.2, max_new_tokens=128)
        print("\n模型回答：", out["text"].strip())
        print(f"输入 {out['prompt_count']} / 输出 {out['eval_count']} token，{out['tok_per_s']} tok/s")
    else:
        print("\n[生成后端未就绪] 只演示检索链路；接通后把 top3 拼进 prompt 交模型作答。")

    print("\n要点：先分是召回错还是生成错；k 不是越大越好；两段式粗筛 + 精排是标配；回答必须能溯源到证据段。")


if __name__ == "__main__":
    main()
