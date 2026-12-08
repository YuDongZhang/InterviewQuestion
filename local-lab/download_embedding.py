# -*- coding: utf-8 -*-
"""从 ModelScope 下载中文 embedding 小模型到本地目录（国内源）。

模型：bge-small-zh-v1.5，512 维，BERT 类，CPU 可跑，用于 RAG 检索向量化。
"""
from modelscope import snapshot_download

MODEL_ID = "Xorbits/bge-small-zh-v1.5"
LOCAL_DIR = r"E:\models\bge-small-zh"

if __name__ == "__main__":
    path = snapshot_download(MODEL_ID, local_dir=LOCAL_DIR)
    print("DONE:", path, flush=True)
