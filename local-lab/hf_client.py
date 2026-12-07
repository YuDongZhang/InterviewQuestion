# -*- coding: utf-8 -*-
"""
本地 transformers 后端封装（CPU 推理，教学用）。

与 llm_client.LocalLLM 对齐同一套接口，上层演示脚本不感知后端差异：
  ping() / generate(prompt, temperature, num_ctx) / tokenize(text)

模型走 hf-mirror 镜像下载，权重与缓存落在 E:\\hf-cache，避免占用 C 盘。
默认小模型 Qwen2.5-0.5B-Instruct（CPU 友好、下载约 0.9GB）；
想换更大模型，传 model= 即可，例如 Qwen/Qwen2.5-1.5B-Instruct。
"""
import os
import time

# 必须在 import transformers 之前设置：镜像端点 + 缓存目录
os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
os.environ.setdefault("HF_HOME", r"E:\hf-cache")

import torch  # noqa: E402
from transformers import AutoModelForCausalLM, AutoTokenizer  # noqa: E402

DEFAULT_MODEL = r"E:\models\qwen2.5-0.5b"


class HfLocalLLM:
    def __init__(self, model: str = DEFAULT_MODEL, device: str = "cpu"):
        self.model_id = model
        self.device = device
        self._tok = None
        self._model = None

    # ---------- 懒加载 ----------
    def _ensure(self):
        if self._model is None:
            self._tok = AutoTokenizer.from_pretrained(self.model_id)
            self._model = AutoModelForCausalLM.from_pretrained(
                self.model_id,
                dtype=torch.float32,  # CPU 上 float32 最稳
                device_map=self.device,
            )
            self._model.eval()

    # ---------- 教学接口（与 LocalLLM 对齐） ----------
    def ping(self) -> bool:
        """本地后端语义：依赖可导入即视为就绪；权重在首次调用时加载。"""
        try:
            import transformers  # noqa: F401
            import torch as _t  # noqa: F401
            return True
        except Exception:
            return False

    def tokenize(self, text: str) -> list:
        self._ensure()
        enc = self._tok(text, return_tensors="pt")
        return enc["input_ids"][0].tolist()

    def generate(self, prompt: str, temperature: float = 0.2,
                 num_ctx: int = 2048, max_new_tokens: int = 128) -> dict:
        """
        非流式生成，返回结构与 Ollama 版一致：
          text / eval_count / prompt_count / total_ms / tok_per_s
        """
        self._ensure()
        messages = [{"role": "user", "content": prompt}]
        enc = self._tok.apply_chat_template(
            messages, add_generation_prompt=True, return_tensors="pt"
        )
        input_ids = enc["input_ids"].to(self.device)

        t0 = time.perf_counter()
        with torch.no_grad():
            out = self._model.generate(
                input_ids,
                max_new_tokens=max_new_tokens,
                do_sample=temperature > 0,
                temperature=temperature,
                top_p=0.9,
                pad_token_id=self._tok.eos_token_id,
            )
        dt = time.perf_counter() - t0

        prompt_len = int(input_ids.shape[1])
        out_ids = out[0][prompt_len:]
        text = self._tok.decode(out_ids, skip_special_tokens=True).strip()
        eval_n = int(len(out_ids))
        tok_per_s = round(eval_n / dt, 2) if dt > 0 else 0.0

        return {
            "text": text,
            "eval_count": eval_n,
            "prompt_count": prompt_len,
            "total_ms": round(dt * 1000, 1),
            "tok_per_s": tok_per_s,
        }
