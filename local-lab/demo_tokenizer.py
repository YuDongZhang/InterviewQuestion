# -*- coding: utf-8 -*-
"""
教学演示 1：token 到底是什么。

用法：
  python demo_tokenizer.py

后端可用时：调本地模型真实分词，打印 token 数 vs 字符数 vs 字节数。
后端没起时：退化为字符/字节切分演示，先把概念讲明白。
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from llm_client import LocalLLM, BackendUnavailable

SAMPLES = [
    "今天天气怎么样？",
    "Hello, how are you?",
    "tokenization 把文本切成模型认识的单位。",
]


def fallback_split(text: str):
    """没有后端时的退化演示：字符 vs 字节。"""
    chars = list(text)
    bytes_ = list(text.encode("utf-8"))
    print(f"  原文      : {text}")
    print(f"  字符数    : {len(chars)}")
    print(f"  UTF-8 字节: {len(bytes_)}")
    print("  说明      : token 既不等于字符，也不等于字节；")
    print("              它是模型词表里的子词单位，数量决定上下文占用和成本。")


def real_tokenize(llm: LocalLLM, text: str):
    ids = llm.tokenize(text)
    print(f"  原文        : {text}")
    print(f"  字符数      : {len(text)}")
    print(f"  UTF-8 字节  : {len(text.encode('utf-8'))}")
    print(f"  token 数    : {len(ids)}")
    print(f"  前 10 个 id : {ids[:10]}")


def main():
    llm = LocalLLM()
    if not llm.ping():
        print("[后端未连接] 先启动 Ollama 并拉模型：")
        print("    ollama pull qwen2.5:1.5b")
        print("  下面用退化方式演示概念。\n")
        for s in SAMPLES:
            fallback_split(s)
            print("-" * 48)
        return

    print(f"[后端已连接] 模型 = {llm.model}\n")
    for s in SAMPLES:
        real_tokenize(llm, s)
        print("-" * 48)


if __name__ == "__main__":
    main()
