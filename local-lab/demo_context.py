# -*- coding: utf-8 -*-
"""
教学演示：上下文窗口——先保系统/资料/问题，历史从新到旧补，超预算丢最旧。

用法：
  python demo_context.py

后端可用时用真实 tokenizer 数 token；未就绪时按字符近似，先把截断流程讲明白。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm

SYSTEM = "你是客服，简洁回答。"
DOCS = ["RAG 先检索相关资料，再把资料塞进提示词让模型作答。"]
QUESTION = "为什么 RAG 能减少胡说？"
HISTORY = [
    {"role": "user", "content": f"第 {i} 轮：这是一段较早的历史对话内容。"}
    for i in range(1, 11)
]

BUDGET = 64  # 教学预算（token）


def count_tokens(llm, text: str) -> int:
    try:
        if llm and llm.ping():
            return len(llm.tokenize(text))
    except Exception:
        pass
    return len(text)  # 退化：按字符近似


def fit_messages(llm, budget: int):
    """不可丢的先放：系统、资料、当前问题；历史从新到旧补，超预算就停。"""
    fixed = [("system", SYSTEM), ("doc", DOCS[0]), ("user", QUESTION)]
    used = sum(count_tokens(llm, c) for _, c in fixed)

    kept = []
    for msg in reversed(HISTORY):  # 最新一轮先补
        n = count_tokens(llm, msg["content"])
        if used + n > budget:
            break
        kept.append(msg)
        used += n
    kept.reverse()
    return fixed, kept, used


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False
    print(f"[后端{'已连接，真实分词' if ready else '未就绪，按字符近似演示流程'}] 预算 {BUDGET} token\n")

    fixed, kept, used = fit_messages(llm, BUDGET)
    for role, content in fixed:
        print(f"  [固定/{role}] {content[:30]}")
    dropped = len(HISTORY) - len(kept)
    print(f"  [保留历史] {len(kept)} 轮（最新的几轮）")
    print(f"  [被截断]   {dropped} 轮最旧历史")
    print(f"  占用约 {used} token / 预算 {BUDGET}")

    print("\n原则：系统/资料/问题不可丢；历史从旧往新丢；发请求前先数 token。")


if __name__ == "__main__":
    main()
