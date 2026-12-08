# -*- coding: utf-8 -*-
"""
教学演示：logits → softmax → 温度 → 掷骰子（纯数学，不加载模型）。

用法：
  python demo_softmax.py

固定一组候选词的 logits，温度 T 分别取 0.3 / 1.0 / 1.8，各抽 20 次，
看概率分布形状和冷门词命中次数怎么随温度变。
"""
import math
import random

LOGITS = {"好": 4, "不错": 3, "热": 2, "糟": 0.5, "香蕉": -2}
TEMPS = [0.3, 1.0, 1.8]
DRAWS = 20


def probs(logits: dict, T: float) -> dict:
    """先除以 T 再 exp，归一化成概率分布。温度只改分布形状，不改候选词。"""
    ex = [math.exp(v / T) for v in logits.values()]
    s = sum(ex)
    return {k: e / s for k, e in zip(logits, ex)}


def main():
    random.seed(42)
    keys = list(LOGITS)
    for T in TEMPS:
        p = probs(LOGITS, T)
        counts = {k: 0 for k in keys}
        for _ in range(DRAWS):
            nxt = random.choices(keys, weights=[p[k] for k in keys])[0]
            counts[nxt] += 1
        print(f"===== T = {T} =====")
        for k in keys:
            bar = "█" * counts[k]
            print(f"  {k:<3} 概率 {p[k] * 100:5.1f}%  抽到 {counts[k]:2d} 次 {bar}")
        print()

    print("读法：T<1 概率被拉大，高分词必中；T>1 概率压平，冷门词也冒头；")
    print("温度高 ≠ 更聪明，是更随机、更多样，也更容易跑题胡编。")


if __name__ == "__main__":
    main()
