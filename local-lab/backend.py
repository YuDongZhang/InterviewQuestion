# -*- coding: utf-8 -*-
"""后端选择工厂：默认本地 transformers(HfLocalLLM)，可用环境变量切到 Ollama。

  LAB_BACKEND=hf      本地加载权重（默认，当前已跑通）
  LAB_BACKEND=ollama  连本地 Ollama HTTP 服务（备用，需另装 Ollama）

两类后端对外接口一致：ping / generate / tokenize。
"""
import os


def get_llm():
    backend = os.environ.get("LAB_BACKEND", "hf").lower()
    if backend == "ollama":
        from llm_client import LocalLLM
        return LocalLLM()
    from hf_client import HfLocalLLM
    return HfLocalLLM()
