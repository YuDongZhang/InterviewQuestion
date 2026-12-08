# -*- coding: utf-8 -*-
"""
stage3 ① 量化瘦身：体积对照 + 规格建议（纯计算，不导出模型）。

用法：
  python demo_quant.py

权重体积 = 参数量 × 每参数字节；位宽越低体积越小、速度越快，精度略掉。
规格规则（课程口径）：0.5–1B 用 int8；1–3B 一律 int4，int8 在中端手机会 OOM。
格式：GGUF 偏 CPU/端侧，AWQ 偏 GPU 服务。
"""
import math

MODELS = {"0.5B": 0.5, "1.5B": 1.5, "7B": 7.0}
QUANTS = {"fp16": 2, "int8": 1, "int4": 0.5}  # 每参数字节


def weight_gb(params_b: float, bytes_per_param: float) -> float:
    return params_b * bytes_per_param


def recommend(params_b: float) -> str:
    return "int8" if params_b <= 1.0 else "int4"


def main():
    print("===== 量化体积对照（仅权重，GB） =====")
    header = "模型   " + "".join(f"{q:>8}" for q in QUANTS) + "   建议位宽"
    print(header)
    for name, p in MODELS.items():
        cells = "".join(f"{weight_gb(p, b):8.1f}" for b in QUANTS.values())
        print(f"{name:<6}{cells}   {recommend(p)}")

    print("\n规格规则：")
    print("  · 0.5–1B：int8；1–3B：int4（int8 的 1–3B 在中端手机会 OOM）")
    print("  · GGUF → CPU/端侧（llama.cpp）；AWQ → GPU 服务（vLLM）")
    print("  · 压完必须在自己的问答上比质量，别只看体积；盲目 int4 质量掉得肉眼可见。")

    print("\n端侧 vs 云端（取舍）：")
    print("  · 端侧：离线可用、隐私不出端、首 token 延迟低；模型小、能力弱、吃内存")
    print("  · 云端：模型大能力强；要过网络，弱网首帧卡，断网就废")
    print("  · 离线/隐私/低延迟走端侧，复杂推理走云端，两端协同。")

    print("\n算子兼容：")
    print("  · 导出 ONNX/LiteRT 后，每个算子要目标运行时有实现；缺算子要么换实现，要么掉回 CPU 变慢")
    print("  · GELU / Attention / RoPE 是常见踩坑点；桌面转成功 ≠ 车机/手机能跑，必须真机测速确认 GPU 没掉回 CPU。")


if __name__ == "__main__":
    main()
