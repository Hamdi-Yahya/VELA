FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    VELA_DATA_DIR=/data

WORKDIR /app

COPY requirements-web.txt ./requirements-web.txt
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements-web.txt

COPY app ./app
COPY backend ./backend

EXPOSE 8000

CMD ["sh", "-c", "exec uvicorn backend.web_api:app --host 0.0.0.0 --port ${PORT:-8000}"]
