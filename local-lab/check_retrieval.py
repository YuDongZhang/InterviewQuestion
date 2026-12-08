# -*- coding: utf-8 -*-
"""检索命中率核对：逐题看 top1 / top3 是否落在 golden_set.jsonl 标注的 source 段。"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import demo_rag

CASES = [json.loads(x) for x in open("data/golden_set.jsonl", encoding="utf-8") if x.strip()]

top1 = top3 = 0
for c in CASES:
    t10, t3, _ = demo_rag.retrieve(c["q"])
    ids = [demo_rag.DOCS[i]["id"] for i in t10]
    ids3 = [demo_rag.DOCS[i]["id"] for i in t3]
    hit1 = ids[0] == c["source"]
    hit3 = c["source"] in ids3
    top1 += hit1
    top3 += hit3
    mark = "✓" if hit1 else ("◯" if hit3 else "✗")
    print(f"{mark} top1={ids[0]:<3} 目标={c['source']:<3} top3={','.join(ids3)}  {c['q'][:20]}")

print(f"\ntop1 命中率 {top1}/{len(CASES)}，top3 命中率 {top3}/{len(CASES)}")
print("向量后端：", "bge 真实 embedding" if demo_rag.USE_EMBED else "词袋回退")
