# -*- coding: utf-8 -*-
"""
stage2 ④ 评测：golden set 跑通过率，失败归类，新旧 prompt 对比。

用法：
  python demo_eval.py

- golden set：一批提前知道正确答案的题，固定下来，谁改都跑同一套。
- 通过率 = 通过数 / 总数；失败先归类：召回错 / 生成错 / 源数据错。
- 旧版、新版各跑一遍，差值要能解释；质量 + 延迟两条线一起看。
后端不可用时用 mock 答案演示统计与归类流程。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm

# 题集：q 问题，answer 命中任一关键词即通过，kind 题型
CASES = [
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


def judge(ans: str, keywords: list) -> bool:
    return any(k in ans for k in keywords)


def run(llm, prompt_tpl: str, ready: bool):
    passed = 0
    fails = []
    for c in CASES:
        prompt = prompt_tpl.format(q=c["q"])
        if ready:
            ans = llm.generate(prompt, temperature=0.0, max_new_tokens=96)["text"]
        else:
            ans = MOCK_ANSWERS[c["q"]]
        if judge(ans, c["answer"]):
            passed += 1
        else:
            fails.append(c["kind"])
    return passed / len(CASES), fails


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    for label, tpl in [("旧 prompt", OLD_PROMPT), ("新 prompt", NEW_PROMPT)]:
        rate, fails = run(llm, tpl, ready)
        print(f"[{label}] 通过率 {rate * 100:.0f}%  失败题型：{fails or '无'}")

    print("\n失败先归类：召回错（没找到证据）/ 生成错（证据在但编错）/ 源数据错（文档过期矛盾）。")
    print("版本对比：通过率差值要能解释是哪类题变了；质量 + 延迟两条线一起看。")


if __name__ == "__main__":
    main()
