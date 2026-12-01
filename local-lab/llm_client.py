# -*- coding: utf-8 -*-
"""
本地模型后端封装（教学用，标准库实现，不装第三方包）。

默认后端：Ollama，本地服务 http://localhost:11434
- 安装并启动 Ollama 后：  ollama pull qwen2.5:1.5b
- 本模块只走 HTTP，不直接加载权重；后端没起时会抛 BackendUnavailable。

若以后换 llama.cpp server，只需改 _post / 接口路径，上层演示脚本不动。
"""
import json
import urllib.request
import urllib.error

DEFAULT_BASE = "http://localhost:11434"
DEFAULT_MODEL = "qwen2.5:1.5b"


class BackendUnavailable(RuntimeError):
    """本地推理后端没起 / 连不上。"""


class LocalLLM:
    def __init__(self, base_url: str = DEFAULT_BASE, model: str = DEFAULT_MODEL):
        self.base_url = base_url.rstrip("/")
        self.model = model

    # ---------- 底层 HTTP ----------
    def _post(self, path: str, payload: dict, timeout: float = 120.0) -> dict:
        body = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            self.base_url + path, data=body,
            headers={"Content-Type": "application/json"}, method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.URLError as e:
            raise BackendUnavailable(
                f"连不上本地后端 {self.base_url}：{e}. 请先启动 Ollama 并拉取模型。"
            ) from e

    def _get(self, path: str, timeout: float = 10.0) -> dict:
        try:
            with urllib.request.urlopen(self.base_url + path, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.URLError as e:
            raise BackendUnavailable(
                f"连不上本地后端 {self.base_url}：{e}"
            ) from e

    # ---------- 教学接口 ----------
    def ping(self) -> bool:
        """后端在不在。"""
        try:
            self._get("/api/tags")
            return True
        except BackendUnavailable:
            return False

    def generate(self, prompt: str, temperature: float = 0.2,
                 num_ctx: int = 2048) -> dict:
        """
        非流式生成。返回：
          text          模型回答
          eval_count    生成 token 数
          prompt_count 输入 token 数
          total_ms      总耗时(毫秒)
          tok_per_s     生成吞吐 tok/s
        """
        data = self._post("/api/generate", {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "options": {"temperature": temperature, "num_ctx": num_ctx},
        })
        eval_n = data.get("eval_count", 0)
        eval_s = data.get("eval_duration", 0) / 1e9
        tok_per_s = round(eval_n / eval_s, 2) if eval_s > 0 else 0.0
        return {
            "text": data.get("response", ""),
            "eval_count": eval_n,
            "prompt_count": data.get("prompt_eval_count", 0),
            "total_ms": round(data.get("total_duration", 0) / 1e6, 1),
            "tok_per_s": tok_per_s,
        }

    def tokenize(self, text: str) -> list:
        """返回 token id 列表（后端支持时）。"""
        data = self._post("/api/tokenize", {"model": self.model, "prompt": text})
        return data.get("tokens", [])
