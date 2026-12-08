# -*- coding: utf-8 -*-
"""
中文 embedding 客户端（bge-small-zh-v1.5，512 维，CPU 推理）。

用于 RAG 检索向量化：文本 → L2 归一化向量，归一化后点积即 cos 相似度。
模型目录缺失或加载失败时，上层回退到词袋向量演示流程。
"""
import os

import numpy as np

DEFAULT_MODEL = r"E:\models\bge-small-zh"


class EmbedClient:
    def __init__(self, model: str = DEFAULT_MODEL):
        self.model_id = model
        self._tok = None
        self._model = None

    def available(self) -> bool:
        """模型目录是否就绪（含 config 与权重文件）。"""
        if not os.path.isdir(self.model_id):
            return False
        names = os.listdir(self.model_id)
        has_config = any(n.startswith("config") for n in names)
        has_weight = any(n.endswith((".safetensors", ".bin")) for n in names)
        return has_config and has_weight

    def _ensure(self):
        if self._model is not None:
            return
        from transformers import AutoModel, AutoTokenizer

        self._tok = AutoTokenizer.from_pretrained(self.model_id)
        self._model = AutoModel.from_pretrained(self.model_id)
        self._model.eval()

    def encode(self, texts: list[str]) -> np.ndarray:
        """输入文本列表，返回 (N, dim) 的 L2 归一化向量。"""
        import torch

        self._ensure()
        inp = self._tok(
            texts, padding=True, truncation=True, max_length=512, return_tensors="pt"
        )
        with torch.no_grad():
            out = self._model(**inp)
        emb = out.last_hidden_state
        mask = inp["attention_mask"].unsqueeze(-1).float()
        emb = (emb * mask).sum(1) / mask.sum(1).clamp(min=1e-9)  # mean pooling
        emb = torch.nn.functional.normalize(emb, p=2, dim=1)
        return emb.numpy()
