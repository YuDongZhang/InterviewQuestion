# -*- coding: utf-8 -*-
"""
数学最小集：点积/余弦相似度 · 梯度下降 · 过拟合早停（纯计算，不加载模型）。

用法：
  python demo_math.py

三块对应课程 math.html：
  ① 点积=相似：cos 相似度对照 0°/90°/180°，并对一批文档向量取 top-k
  ② 梯度下降：loss 锅底，不同学习率的收敛/震荡轨迹
  ③ 过拟合：训练/验证双线，验证 loss 最低点早停
"""
import math

# ---------- ① 点积 / 余弦相似度 ----------

def cosine(a: list, b: list) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def part_dot():
    print("===== ① 余弦相似度（方向越近越像） =====")
    cases = [
        ("同向", [1, 1], [2, 2]),
        ("正交(无关)", [1, 0], [0, 1]),
        ("反向(反义)", [1, 1], [-1, -1]),
        ("相近", [1, 2], [1, 2.2]),
    ]
    for name, a, b in cases:
        print(f"  {name:<10} cos = {cosine(a, b):+.3f}")

    # 文档向量检索（示意；真实场景由 embedding 模型产出）
    query = [1.0, 0.9, 0.2]
    docs = {
        "RAG 先检索相关资料再塞进提示词": [0.9, 0.85, 0.1],
        "温度高输出更随机多样": [0.2, 0.1, 0.9],
        "切块长度建议 256 到 512 token": [0.85, 0.8, 0.15],
        "KV cache 随序列长度增长": [0.1, 0.2, 0.8],
    }
    ranked = sorted(docs.items(), key=lambda kv: cosine(query, kv[1]), reverse=True)
    print("\n  检索 top-k（按 cos 排序）：")
    for i, (text, vec) in enumerate(ranked, 1):
        print(f"    {i}. cos={cosine(query, vec):.3f}  {text}")
    print("  要点：比方向不比长度；归一化后点积就是 cos，范围 -1~1。\n")


# ---------- ② 梯度下降 ----------

def loss(x: float) -> float:
    return 0.06 * x * x


def grad(x: float) -> float:
    return 0.12 * x  # 导数 = 上升最快方向


def descend(lr: float, x0: float = 9.0, steps: int = 20) -> list:
    x = x0
    traj = []
    for _ in range(steps):
        traj.append((x, loss(x)))
        x = x - lr * grad(x)  # 往梯度反方向走一步
    return traj


def part_gd():
    print("===== ② 梯度下降（学习率=一步迈多远） =====")
    for lr in [0.1, 1.0, 10.0]:
        traj = descend(lr)
        x_last, l_last = traj[-1]
        crossed = sum(
            1 for i in range(1, len(traj))
            if traj[i][0] * traj[i - 1][0] < 0
        )
        print(f"  lr={lr:<4} 末步 x={x_last:+.3f}  loss={l_last:.4f}  穿过谷底 {crossed} 次")
    print("  要点：学习率太小收敛慢；太大来回横跳甚至发散；loss 抖动着往下掉往往是步子太大。\n")


# ---------- ③ 过拟合 / 早停 ----------

def train_loss(e: int) -> float:
    return 1.0 * math.exp(-0.06 * e) + 0.05


def val_loss(e: int) -> float:
    base = 0.55 * math.exp(-0.12 * e) + 0.08
    rise = 0.02 * max(0, e - 15) ** 2  # 第 15 轮后开始回升
    return base + rise


def part_overfit():
    print("===== ③ 过拟合：验证 loss 最低点早停 =====")
    best_val = 1e9
    best_epoch = 0
    stopped = None
    for e in range(1, 61):
        v = val_loss(e)
        if v < best_val:
            best_val, best_epoch = v, e
        else:
            stopped = e  # 验证不降反升，早停（真实场景可加耐心值：连续 N 轮不降再停）
            break
    print(f"  最佳轮次：第 {best_epoch} 轮，验证 loss={best_val:.4f}")
    print(f"  该轮训练 loss={train_loss(best_epoch):.4f}，第 {stopped} 轮验证开始回升而停手")
    print("  要点：训练/验证集必须分开；只看训练集表现不算数，盯没见过的验证集。\n")


if __name__ == "__main__":
    part_dot()
    part_gd()
    part_overfit()
