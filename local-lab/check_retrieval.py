# -*- coding: utf-8 -*-
"""检索质量核对：recall@1/3、MRR、nDCG@3，逐题对照 golden_set.jsonl 标注的 source 段。

指标口径：
- recall@k：目标段是否进 top k。
- MRR：目标段排名 r（1 起），命中记 1/r，未命中记 0，取平均。
- nDCG@3：二档相关（命中=1），DCG 除以理想 DCG（目标段排首位），取平均。
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import demo_rag

CASES = [json.loads(x) for x in open("data/golden_set.jsonl", encoding="utf-8") if x.strip()]


def dcg(rel: list) -> float:
    return sum(r / math.log2(i + 2) for i, r in enumerate(rel))


def main():
    n = len(CASES)
    recall1 = recall3 = 0
    mrr = ndcg = 0.0

    for c in CASES:
        vec = demo_rag._vec_rank(c["q"])
        kw = demo_rag._kw_rank(c["q"])
        order, _ = demo_rag._rrf([vec, kw])
        ids = [demo_rag.DOCS[i]["id"] for i in order]
        target = c["source"]

        rank = ids.index(target) + 1 if target in ids else None
        hit1 = rank == 1
        hit3 = rank is not None and rank <= 3
        recall1 += hit1
        recall3 += hit3
        mrr += (1 / rank) if rank else 0.0

        rel = [1 if ids[i] == target else 0 for i in range(min(3, len(ids)))]
        ndcg += dcg(rel) / dcg([1])  # 理想 DCG：目标段排首位

        mark = "✓" if hit1 else ("◯" if hit3 else "✗")
        ids3 = ids[:3]
        print(f"{mark} top1={ids[0]:<3} 目标={target:<3} top3={','.join(ids3)}  {c['q'][:20]}")

    print(f"\n题数 {n}")
    print(f"recall@1 {recall1}/{n}  recall@3 {recall3}/{n}")
    print(f"MRR {mrr / n:.3f}  nDCG@3 {ndcg / n:.3f}")
    print("向量后端：", "bge 真实 embedding" if demo_rag.USE_EMBED else "词袋回退")


if __name__ == "__main__":
    main()
