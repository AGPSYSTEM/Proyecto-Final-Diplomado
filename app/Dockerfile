FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_PORT=8000 \
    DATA_FILE=/data/incidents.json

WORKDIR /app

# Crear usuario no-root con UID/GID fijos para permisos coherentes en volumen /data
RUN groupadd --gid 10001 --system appuser && \
    useradd --uid 10001 --gid 10001 --system --no-create-home --shell /usr/sbin/nologin appuser && \
    mkdir -p /data && \
    chown -R 10001:10001 /app /data

COPY --chown=10001:10001 requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=10001:10001 app.py ./
COPY --chown=10001:10001 templates ./templates

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)" || exit 1

CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "2", "--access-logfile", "-", "app:app"]
