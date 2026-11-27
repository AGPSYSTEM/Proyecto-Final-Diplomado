import json
import os
import socket
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="")

START_TIME = time.time()
APP_NAME = os.getenv("APP_NAME", "ESUMER OpsHub")
APP_ENV = os.getenv("APP_ENV", "production")
APP_VERSION = os.getenv("APP_VERSION", "2.0.0")
NODE_NAME = os.getenv("NODE_NAME", socket.gethostname())
NODE_AZ = os.getenv("NODE_AZ", "local-az")
CONTAINER_ID = socket.gethostname()
DATA_FILE = Path(os.getenv("DATA_FILE", "/data/incidents.json"))

_lock = threading.Lock()

DEFAULT_INCIDENTS = [
    {
        "id": 1,
        "title": "Validación de balanceo Multi-AZ en ALB",
        "service": "alb-frontend",
        "severity": "Baja",
        "status": "Resuelto",
        "description": "Verificación de health checks HTTP 200 en /health para ambas zonas de disponibilidad.",
        "created_at": "2026-11-26T22:00:00Z",
    },
    {
        "id": 2,
        "title": "Monitoreo de intentos SSH bloqueados por Fail2ban",
        "service": "openssh-hardening",
        "severity": "Media",
        "status": "En progreso",
        "description": "Revisión periódica de la jail sshd y reglas activas de UFW.",
        "created_at": "2026-11-26T22:15:00Z",
    },
    {
        "id": 3,
        "title": "Prueba controlada de alta disponibilidad (failover)",
        "service": "docker-runtime",
        "severity": "Alta",
        "status": "Abierto",
        "description": "Detener temporalmente una instancia/contenedor y confirmar continuidad del servicio tras el ALB.",
        "created_at": "2026-11-26T22:30:00Z",
    },
]


def _resolve_store_path() -> Path:
    try:
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        return DATA_FILE
    except OSError:
        fallback = Path("/tmp/incidents.json")
        fallback.parent.mkdir(parents=True, exist_ok=True)
        return fallback


STORE_PATH = _resolve_store_path()


def load_incidents() -> list[dict]:
    with _lock:
        if not STORE_PATH.exists():
            STORE_PATH.write_text(
                json.dumps(DEFAULT_INCIDENTS, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            return list(DEFAULT_INCIDENTS)
        try:
            return json.loads(STORE_PATH.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            return list(DEFAULT_INCIDENTS)


def save_incidents(items: list[dict]) -> None:
    with _lock:
        STORE_PATH.write_text(
            json.dumps(items, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )


def node_metadata() -> dict:
    return {
        "service": APP_NAME,
        "version": APP_VERSION,
        "environment": APP_ENV,
        "node": NODE_NAME,
        "availability_zone": NODE_AZ,
        "container_id": CONTAINER_ID,
        "uptime_seconds": int(time.time() - START_TIME),
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


@app.after_request
def add_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.path.startswith("/api/") or request.path == "/health":
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/")
def serve_spa():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/health")
def health():
    payload = node_metadata()
    payload["status"] = "healthy"
    return jsonify(payload), 200


@app.get("/api/info")
def api_info():
    return jsonify(node_metadata()), 200


@app.get("/api/incidents")
def list_incidents():
    return jsonify({"served_by": node_metadata(), "incidents": load_incidents()}), 200


@app.post("/api/incidents")
def create_incident():
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    service = str(data.get("service", "general")).strip() or "general"
    severity = str(data.get("severity", "Media")).strip()
    description = str(data.get("description", "")).strip()

    if not title or len(title) > 120:
        return jsonify({"error": "El título es obligatorio (máx. 120 caracteres)."}), 400
    if severity not in {"Alta", "Media", "Baja"}:
        return jsonify({"error": "Severidad inválida. Usa Alta, Media o Baja."}), 400

    items = load_incidents()
    next_id = max((item["id"] for item in items), default=0) + 1
    new_item = {
        "id": next_id,
        "title": title,
        "service": service[:60],
        "severity": severity,
        "status": "Abierto",
        "description": description[:400],
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    items.insert(0, new_item)
    save_incidents(items)
    return jsonify({"served_by": node_metadata(), "incident": new_item}), 201


@app.patch("/api/incidents/<int:incident_id>")
def update_incident(incident_id: int):
    data = request.get_json(silent=True) or {}
    new_status = str(data.get("status", "")).strip()
    if new_status not in {"Abierto", "En progreso", "Resuelto"}:
        return jsonify({"error": "Estado inválido."}), 400

    items = load_incidents()
    for item in items:
        if item["id"] == incident_id:
            item["status"] = new_status
            save_incidents(items)
            return jsonify({"served_by": node_metadata(), "incident": item}), 200
    return jsonify({"error": "Incidente no encontrado."}), 404


@app.delete("/api/incidents/<int:incident_id>")
def delete_incident(incident_id: int):
    items = load_incidents()
    filtered = [item for item in items if item["id"] != incident_id]
    if len(filtered) == len(items):
        return jsonify({"error": "Incidente no encontrado."}), 404
    save_incidents(filtered)
    return jsonify({"served_by": node_metadata(), "deleted_id": incident_id}), 200


@app.errorhandler(404)
def handle_404(_error):
    if request.path.startswith("/api/"):
        return jsonify({"error": "Ruta de API no encontrada."}), 404
    index_file = STATIC_DIR / "index.html"
    if index_file.exists():
        return send_from_directory(app.static_folder, "index.html")
    return jsonify({"error": "Frontend no compilado."}), 404


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("APP_PORT", "8000")))
