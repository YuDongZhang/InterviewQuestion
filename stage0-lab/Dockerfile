# 顺序原则：少变的（系统、依赖）放下面，常改的（源码）放最上面。
# 依赖层单独成一层，requirements.txt 不变就命中缓存，改代码不重装依赖。

FROM python:3.11-slim
WORKDIR /app

# ① 依赖先拷、先装：这一层只跟 requirements.txt 挂钩
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ② 源码最后拷：改代码只重建这一层，上面的依赖层原样复用
COPY . .

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
