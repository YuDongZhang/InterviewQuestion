# -*- coding: utf-8 -*-
"""
stage2 ① 结构化输出：schema 校验 + 带错重试 + 兜底默认值。

用法：
  python demo_structured.py

链路：prompt 写清 schema → 模型生成文本 → 代码解析 + Pydantic 校验 →
通过才进业务；不通过把校验错误塞回 prompt 再问一次，上限 2 次；仍不行走兜底。
后端不可用时用 mock 文本把解析/校验/重试流程跑通。
"""
import json
import os
import re
import sys
from typing import Literal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from backend import get_llm
from pydantic import BaseModel, ValidationError


class Item(BaseModel):
    name: str
    price: float
    currency: Literal["CNY", "USD"]


DEFAULT = Item(name="未知商品", price=0.0, currency="CNY")

PROMPT = (
    "从下面句子抽出商品，只输出 JSON：字段 name(字符串)、price(数字)、"
    "currency(枚举 CNY/USD)。句子：买了一本书，价格 39.9 元。"
)

# 退化模式 mock：第一次缺 currency（校验失败），第二次修正通过
MOCK_RAW = [
    '{"name": "书", "price": 39.9}',
    '{"name": "书", "price": 39.9, "currency": "CNY"}',
]


def extract_json(raw: str) -> dict:
    """兼容模型把 JSON 包在 ```json 代码块里的情况。"""
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        raise ValueError("找不到 JSON 对象")
    return json.loads(m.group(0))


def main():
    llm = get_llm()
    ready = False
    try:
        ready = bool(llm.ping())
    except Exception:
        ready = False

    prompt = PROMPT
    data = None
    last_err = None

    for attempt in range(2):  # 最多重试 2 次
        raw = llm.generate(prompt, temperature=0.0, max_new_tokens=128)["text"] if ready else MOCK_RAW[attempt]
        print(f"--- 第 {attempt + 1} 次 ---")
        print(f"原始输出: {raw.strip()}")
        try:
            data = Item(**extract_json(raw))
            print(f"校验通过: {data}")
            break
        except (ValidationError, ValueError, json.JSONDecodeError) as e:
            last_err = str(e).replace("\n", " ")[:120]
            print(f"校验失败: {last_err}")
            prompt += f"\n上次错误：{last_err}，请修正后只输出 JSON。"
    else:
        data = DEFAULT
        print(f"两次仍失败，走兜底默认值: {data}（不把脏数据写进库）")

    print("\n要点：重试要带着错回去；降温只是兜底，关键是 schema 写清、校验写严。")


if __name__ == "__main__":
    main()
