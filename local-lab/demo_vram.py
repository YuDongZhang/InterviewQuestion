# -*- coding: utf-8 -*-
"""
教学演示：显存账本 = 权重 + KV cache + 激活（纯计算，不加载模型）。

用法：
  python demo_vram.py

对齐课程公式：
  权重   = 参数量(B) × 每参数字节
  KV     = 2 × 层数 × 隐藏维 × 序列长度 × batch × 每元素字节 / 1e9
  合计   = 权重 + KV + 激活预留，对比显卡上限。
"""

# 模型: 参数量(B), 层数, 隐藏维（常见配置取整示意）
MODELS = {
    "0.5B": {"p": 0.5, "L": 24, "h": 896},
    "1.5B": {"p": 1.5, "L": 28, "h": 1536},
    "7B":   {"p": 7.0, "L": 32, "h": 4096},
    "13B":  {"p": 13.0, "L": 40, "h": 5120},
}
QUANTS = {"fp16": 2, "int8": 1, "int4": 0.5}  # 每参数字节
SEQ, BATCH, ACTIVATION = 2048, 1, 0.8
GPU_LIMIT = 24.0


def weight_gb(params_b: float, bytes_per_param: float) -> float:
    return params_b * bytes_per_param


def kv_gb(layers: int, hidden: int, seq: int, batch: int, bytes_per_elt: int = 2) -> float:
    # 注意力 K / V 各一份，fp16
    return 2 * layers * hidden * seq * batch * bytes_per_elt / 1e9


def main():
    print(f"配置：seq={SEQ}, batch={BATCH}, 激活预留 {ACTIVATION}GB, 显卡上限 {GPU_LIMIT}GB\n")
    for name, m in MODELS.items():
        print(f"===== {name} =====")
        for q, bpp in QUANTS.items():
            w = weight_gb(m["p"], bpp)
            k = kv_gb(m["L"], m["h"], SEQ, BATCH)
            total = w + k + ACTIVATION
            flag = "OOM!" if total > GPU_LIMIT else "装得下"
            print(f"  {q:<5} 权重 {w:5.1f}GB  KV {k:5.2f}GB  合计 {total:5.1f}GB  {flag}")
        print()

    print("读法：先算权重，再加 KV（随 seq / batch 涨），留激活余量；")
    print("超了就 int4 量化 / 砍 seq / 减 batch。只算权重就报显存，长对话一跑 OOM。")


if __name__ == "__main__":
    main()
