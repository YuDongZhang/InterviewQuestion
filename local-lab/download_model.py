# -*- coding: utf-8 -*-
"""从 ModelScope 下载教学模型到本地目录（国内源，避开 hf-mirror 限流）。"""
import sys
from modelscope import snapshot_download

MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"
LOCAL_DIR = r"E:\models\qwen2.5-0.5b"

if __name__ == "__main__":
    path = snapshot_download(MODEL_ID, local_dir=LOCAL_DIR)
    print("DONE:", path, flush=True)
