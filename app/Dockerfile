# =============================================================================
# Stage 1: Compilación del frontend React 19 + Vite (AeroPulse Autonomous Logistics)
# =============================================================================
FROM node:22-alpine AS frontend-builder

ENV NODE_OPTIONS="--max-old-space-size=512"

WORKDIR /build

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY frontend/vite.config.js frontend/index.html ./
COPY frontend/src ./src
RUN npm run build

# =============================================================================
# Stage 2: Runtime endurecido Python + Flask + SQLite WAL + Gunicorn (no-root)
# =============================================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_PORT=8000 \
    DB_PATH=/data/aeropulse.db

WORKDIR /app

# Usuario no-root con UID/GID fijos para permisos coherentes en volumen /data
RUN groupadd --gid 10001 --system appuser && \
    useradd --uid 10001 --gid 10001 --system --no-create-home --shell /usr/sbin/nologin appuser && \
    mkdir -p /data /app/static && \
    chown -R 10001:10001 /app /data

COPY --chown=10001:10001 backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=10001:10001 backend/app.py ./
COPY --from=frontend-builder --chown=10001:10001 /build/dist ./static

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)" || exit 1

CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "2", "--access-logfile", "-", "app:app"]
