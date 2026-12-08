# -*- coding: utf-8 -*-
"""
stage4 部署：并发曲线 + 算卡数（纯计算，不起服务）。

用法：
  python demo_capacity.py

① 并发曲线：吞吐先快后平，P95 尾延迟随并发加速涨；并发上限卡在“P95 还能接受”的点，不是吞吐峰值。
② 算卡数：需求 tok/s = QPS × 每请求输出 token；除单卡吞吐；乘 1.3 余量；再核权重 + KV 不超单卡显存。
"""
import math

# 课程示意模型：吞吐先快后平，P95 线性加速上涨
def capacity(c: int) -> tuple[float, float]:
    tps = c * 180 / (1 + c / 20)
    p95 = 70 + 9 * c
    return tps, p95


def cards_needed(qps: int, out_tok: int, single_card_tps: float = 1500,
                headroom: float = 1.3) -> tuple[int, int, float]:
    need = qps * out_tok                 # 需求 tok/s
    padded = need * headroom             # 留 30% 余量
    cards = math.ceil(padded / single_card_tps)
    return cards, need, padded


def main():
    print("===== ① 并发 → 吞吐 / P95 =====")
    print(f"{'并发':>4} {'吞吐(tok/s)':>12} {'P95(ms)':>10}")
    for c in [1, 4, 16, 32]:
        tps, p95 = capacity(c)
        print(f"{c:>4} {tps:12.1f} {p95:10.1f}")
    print("读法：吞吐有饱和点，再加并发不增产；P95 加速上涨，上限按 P95 可接受处定。")

    print("\n===== ② 算卡数（示例：20 QPS，每答 300 token，单卡 1500 tok/s） =====")
    qps, out_tok = 20, 300
    cards, need, padded = cards_needed(qps, out_tok)
    print(f"  需求吞吐 = {qps} × {out_tok} = {need} tok/s")
    print(f"  加 30% 余量 = {padded:.0f} tok/s")
    print(f"  卡数 = ⌈{padded:.0f} / 1500⌉ = {cards} 张")
    print("  再核对：模型权重 + KV cache 不能超过单卡显存（见 demo_vram.py）。")

    print("\n要点：别只按平均流量算不留峰值；也别只算算力不看显存。")
    print("批处理：静态批整批等齐，连续批空位即补；请求越参差，差距越大（vLLM 默认连续批）。")


if __name__ == "__main__":
    main()
