# -*- coding: utf-8 -*-
"""
本机环境探测 + 本地大模型可跑档位建议（教学用）。
只依赖 Python 标准库，直接跑：  python env_check.py

判断口径：
- 没有 NVIDIA 独显 -> 只能 CPU 推理，瓶颈是 CPU 算力，不是内存。
- 有 N 卡才按显存给档位；核显(Intel Iris Xe / AMD 核显)不计入 CUDA。
"""
import os
import platform
import shutil
import subprocess
import sys
import winreg


def cpu_name():
    try:
        key = winreg.OpenKey(
            winreg.HKEY_LOCAL_MACHINE,
            r"HARDWARE\DESCRIPTION\System\CentralProcessor\0",
        )
        name, _ = winreg.QueryValueEx(key, "ProcessorNameString")
        winreg.CloseKey(key)
        return name.strip()
    except OSError:
        return platform.processor() or "未知 CPU"


def mem_gb():
    """总量优先走 CIM；可用内存取不到就只报总量。"""
    ps = "(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory"
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            capture_output=True, text=True, timeout=15,
        ).stdout.strip()
        total = int(out) / 1024**3
        return total, None
    except Exception:  # noqa: BLE001
        return 0.0, None


def gpu_list():
    """走 PowerShell 读显卡；读失败返回空列表。"""
    ps = (
        "Get-CimInstance Win32_VideoController | "
        "ForEach-Object { $_.Name }"
    )
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            capture_output=True, text=True, timeout=15,
        ).stdout
        return [line.strip() for line in out.splitlines() if line.strip()]
    except Exception as e:  # noqa: BLE001
        return [f"(读取失败: {e})"]


def has_nvidia(gpus):
    return any("nvidia" in g.lower() for g in gpus)


def disks():
    rows = []
    for drive in "CDEFG":
        p = f"{drive}:\\"
        if os.path.exists(p):
            total, _, free = shutil.disk_usage(p)
            rows.append((drive, free / 1024**3, total / 1024**3))
    return rows


def installed_ml_pkgs():
    try:
        out = subprocess.run(
            [sys.executable, "-m", "pip", "list"],
            capture_output=True, text=True, timeout=30,
        ).stdout.lower()
    except Exception:  # noqa: BLE001
        return []
    keys = ["torch", "transformers", "llama", "gguf", "ollama",
            "sentencepiece", "accelerate", "onnx", "fastapi", "uvicorn"]
    return [k for k in keys if k in out]


def recommend(has_nv, mem, gpus):
    if has_nv:
        return [
            "检测到 NVIDIA 独显：按显存选模型（显存够可跑 7B/14B）。",
            "本机脚本默认仍走本地后端；CUDA 加速需另装 torch 对应版本。",
        ]
    # 纯 CPU / 核显路径
    rows = [
        ("0.5B  Q4 量化", "~0.4GB", "8–12 tok/s", "很流畅，纯跑流程"),
        ("1.5B  Q4 量化", "~1.0GB", "4–8 tok/s", "推荐：速度质量平衡"),
        ("3B    Q4 量化", "~2.0GB", "2–4 tok/s", "能用，偏慢"),
        ("7B    Q4_K_M", "~4.5GB", "1–2 tok/s", "能跑但卡，只够离线演示"),
        ("7B    fp16 / 13B+", "13GB+", "极慢 / 不可用", "不要碰"),
    ]
    note = (
        "本机无 CUDA 独显，只能 CPU 推理；瓶颈是 CPU 算力(i5-1335U 低压)，不是内存。"
        if not has_nv else ""
    )
    return rows, note


def main():
    print("=" * 56)
    print(" 本地教学环境探测")
    print("=" * 56)
    print(f"Python      : {platform.python_version()}  ({sys.executable})")
    print(f"操作系统    : {platform.platform()}")
    print(f"CPU         : {cpu_name()}")
    print(f"逻辑核心    : {os.cpu_count()}")
    total, avail = mem_gb()
    avail_txt = f" / 可用 {avail:.1f} GB" if avail else ""
    print(f"内存        : 共 {total:.1f} GB{avail_txt}")

    gpus = gpu_list()
    print("显卡        :")
    for g in gpus:
        print(f"  - {g}")
    nv = has_nvidia(gpus)
    print(f"CUDA 独显   : {'是' if nv else '否（仅 CPU / 核显推理）'}")

    print("磁盘空闲    :")
    for d, free, total in disks():
        print(f"  - {d}: 盘 空闲 {free:.1f} GB / 共 {total:.1f} GB")

    pkgs = installed_ml_pkgs()
    print(f"已装 ML 相关包: {', '.join(pkgs) if pkgs else '无（干净环境）'}")

    print("-" * 56)
    print(" 可跑模型档位建议（CPU 推理）")
    print("-" * 56)
    rec = recommend(nv, total, gpus)
    if isinstance(rec[0], str):
        for line in rec:
            print("  " + line)
    else:
        rows, note = rec
        if note:
            print("  " + note)
        print(f"  {'规格':<18}{'体积':<10}{'预期速度':<12}{'评价'}")
        for spec, size, spd, verdict in rows:
            print(f"  {spec:<16}{size:<10}{spd:<12}{verdict}")
    print("=" * 56)


if __name__ == "__main__":
    main()
