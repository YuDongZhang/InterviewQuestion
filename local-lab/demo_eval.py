# -*- coding: utf-8 -*-
"""
stage2 ④ 评测：golden set 跑通过率，按题型分组，失败归类，新旧 prompt 对比。

用法：
  python demo_eval.py

- golden set：固定一批提前知道答案的题（data/golden_set.jsonl），谁改都跑同一套。
- 通过率 = 通过数 / 总数；按题型分组看；失败先归类：召回错 / 生成错 / 源数据错。
- 旧版、新版各跑一遍，差值要能解释；质量 + 延迟两条线一起看。
后端不可用时用内置 mock 答案演示统计与归类流程。
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm
import demo_rag

DATA_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "golden_set.jsonl")

# 回退题集：jsonl 读不到时使用
FALLBACK_CASES = [
    {"q": "RAG 三个步骤是什么？", "answer": ["切块", "embedding", "检索"], "kind": "检索"},
    {"q": "温度 T 大于 1 会怎样？", "answer": ["随机", "多样", "压平"], "kind": "概念"},
    {"q": "KV cache 跟什么有关？", "answer": ["序列", "batch"], "kind": "概念"},
    {"q": "rerank 一般留几段？", "answer": ["3"], "kind": "抽取"},
    {"q": "混合检索补的是什么？", "answer": ["关键词", "编号"], "kind": "检索"},
]

MOCK_ANSWERS = {
    "RAG 三个步骤是什么？": "先切块，再算 embedding 入库，最后按检索取最近几段。",
    "温度 T 大于 1 会怎样？": "概率被压平，输出更随机、更多样。",
    "KV cache 跟什么有关？": "随序列长度和 batch 增长。",
    "rerank 一般留几段？": "精排后一般留 top 3。",
    "混合检索补的是什么？": "关键词和编号，补上向量不擅长的专有名词。",
}

OLD_PROMPT = "简答：{q}"
NEW_PROMPT = "只根据已知概念作答，回答要短，并包含关键术语：{q}"


def load_cases() -> list:
    """从 jsonl 加载 golden set；读不到/解析失败回退内置题集。"""
    if not os.path.exists(DATA_FILE):
        return FALLBACK_CASES
    cases = []
    with open(DATA_FILE, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                cases.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return cases or FALLBACK_CASES


def judge(ans: str, keywords: list) -> bool:
    return any(k in ans for k in keywords)


def classify(case: dict) -> str:
    """失败归类：目标段没进 top3 → 召回错；进了 top3 仍答错 → 生成错。
    源数据错（文档过期/矛盾）需人工复核，脚本不自动判定。"""
    source = case.get("source")
    if not source:
        return "未知"
    _, top3, _ = demo_rag.retrieve(case["q"])
    ids = [demo_rag.DOCS[i]["id"] for i in top3]
    return "召回错" if source not in ids else "生成错"


def run(llm, prompt_tpl: str, ready: bool, cases: list):
    passed = 0
    fails = []
    by_kind: dict = {}
    by_class: dict = {}
    for c in cases:
        prompt = prompt_tpl.format(q=c["q"])
        if ready:
            ans = llm.generate(prompt, temperature=0.0, max_new_tokens=96)["text"]
        else:
            ans = MOCK_ANSWERS.get(c["q"], "")
        ok = judge(ans, c["answer"])
        by_kind.setdefault(c["kind"], [0, 0])
        by_kind[c["kind"]][1] += 1
        if ok:
            passed += 1
            by_kind[c["kind"]][0] += 1
        else:
            fails.append(c["kind"])
            cls = classify(c)
            by_class[cls] = by_class.get(cls, 0) + 1
    return passed / len(cases), fails, by_kind, by_class


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    cases = load_cases()
    print(f"golden set：{len(cases)} 条（{'真实后端' if ready else '退化 mock'}）\n")

    for label, tpl in [("旧 prompt", OLD_PROMPT), ("新 prompt", NEW_PROMPT)]:
        rate, fails, by_kind, by_class = run(llm, tpl, ready, cases)
        kind_str = "  ".join(f"{k} {v[0]}/{v[1]}" for k, v in by_kind.items())
        class_str = "  ".join(f"{k} {v}" for k, v in by_class.items()) or "无"
        print(f"[{label}] 通过率 {rate * 100:.0f}%  失败题型：{fails or '无'}")
        print(f"         分组：{kind_str}")
        print(f"         失败归类：{class_str}")

    print("\n失败先归类：召回错（没找到证据）/ 生成错（证据在但编错）/ 源数据错（文档过期矛盾）。")
    print("版本对比：通过率差值要能解释是哪类题变了；质量 + 延迟两条线一起看。")


if __name__ == "__main__":
    main()
