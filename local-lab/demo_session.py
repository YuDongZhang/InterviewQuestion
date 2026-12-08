# -*- coding: utf-8 -*-
"""
stage2 会话状态：Redis 三结构的内存模拟（不依赖真实 Redis，纯数据结构演示）。

用法：
  python demo_session.py

对应关系：
  String  压缩后的 session state（摘要 / 关键变量 → JSON 字符串）
  List    最近 N 轮对话（append，超窗截断最旧）
  Set     幂等键集合（同一请求重复提交只处理一次）

两种记忆做法：
  短期窗口压缩：老对话压成摘要进 state，控制上下文长度。
  长期记忆召回：把历史向量化入库，按问题检索相关片段（Mem0 / MemGPT 知道即可，本机不实操）。
"""
import json
from collections import deque


class SessionStore:
    def __init__(self, window: int = 5):
        self.state = None                    # String: 压缩 session state
        self.turns = deque(maxlen=window)    # List: 最近 N 轮
        self.idempotent = set()              # Set: 幂等键

    def save_state(self, summary: str, vars: dict):
        self.state = json.dumps({"summary": summary, "vars": vars}, ensure_ascii=False)

    def load_state(self):
        return json.loads(self.state) if self.state else None

    def append_turn(self, user: str, assistant: str):
        self.turns.append({"user": user, "assistant": assistant})

    def recent_turns(self, n: int = 3):
        return list(self.turns)[-n:]

    def seen(self, key: str) -> bool:
        if key in self.idempotent:
            return True
        self.idempotent.add(key)
        return False


def main():
    store = SessionStore(window=5)

    turns = [
        ("我想查 RAG 怎么切块", "建议 256–512 token，留 32 重叠。"),
        ("那 embedding 用什么模型", "中文可用 bge-small-zh，CPU 可跑。"),
        ("混合检索补什么短板", "关键词补向量不擅长的专有名词和编号。"),
    ]
    for u, a in turns:
        store.append_turn(u, a)

    store.save_state("用户在问 RAG 检索链路选型", {"topic": "rag", "stage": "检索"})

    print("最近 3 轮：")
    for t in store.recent_turns(3):
        print(f"  问：{t['user']}\n  答：{t['assistant']}")

    print("\n压缩后 session state：", store.load_state())

    print("\n幂等键去重：")
    for key in ["req-001", "req-001", "req-002"]:
        dup = store.seen(key)
        print(f"  {key}：{'重复提交，跳过' if dup else '首次处理'}")

    print("\n记忆做法：短期窗口压缩 = 老对话摘要进 state；长期记忆召回 = 历史向量化按需检索（Mem0/MemGPT 了解即可）。")


if __name__ == "__main__":
    main()
