FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt requirements.lock.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && groupadd --system teko \
    && useradd --system --gid teko teko \
    && install -d -o teko -g teko /var/lib/teko

COPY app ./app
COPY examples ./examples

USER teko
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
