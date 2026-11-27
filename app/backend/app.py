import copy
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
APP_NAME = os.getenv("APP_NAME", "EGG·OS Robotics Lab")
APP_ENV = os.getenv("APP_ENV", "production")
APP_VERSION = os.getenv("APP_VERSION", "3.0.0")
NODE_NAME = os.getenv("NODE_NAME", socket.gethostname())
NODE_AZ = os.getenv("NODE_AZ", "local-az")
CONTAINER_ID = socket.gethostname()
DATA_FILE = Path(os.getenv("DATA_FILE", "/data/robotics_lab.json"))

_lock = threading.Lock()

DEFAULT_MODULES = {
    "neural_core": {
        "name": "Núcleo Neural AI",
        "code": "NC-900",
        "status": "Óptimo",
        "power": 94,
        "temp_c": 36.4,
        "integrity": 99,
        "description": "Procesador cognitivo cuántico con red sináptica adaptable y síntesis emocional.",
    },
    "optical_array": {
        "name": "Matriz de Visión Óptica",
        "code": "OPT-4K",
        "status": "Óptimo",
        "power": 88,
        "temp_c": 33.1,
        "integrity": 98,
        "description": "Sensores biométricos de reconocimiento gestual, profundidad estereoscópica y seguimiento ocular.",
    },
    "chassis_frame": {
        "name": "Chasis Bio-Mecánico",
        "code": "TIT-X2",
        "status": "Óptimo",
        "power": 82,
        "temp_c": 31.0,
        "integrity": 100,
        "description": "Exoesqueleto ligero en aleación titanio-grafeno con dispersión térmica holográfica.",
    },
    "fusion_cell": {
        "name": "Batería de Fusión",
        "code": "FUS-08",
        "status": "Óptimo",
        "power": 96,
        "temp_c": 39.2,
        "integrity": 97,
        "description": "Celda energética de ciclo continuo con balanceo inteligente de carga y protección térmica.",
    },
    "motor_actuators": {
        "name": "Actuadores Motrices",
        "code": "SRV-12",
        "status": "Calibrando",
        "power": 79,
        "temp_c": 35.8,
        "integrity": 95,
        "description": "Servomotores de precisión submilimétrica en extremidades superiores y articulaciones.",
    },
    "cloud_uplink": {
        "name": "Enlace Cloud AWS Multi-AZ",
        "code": "ALB-HA",
        "status": "Óptimo",
        "power": 100,
        "temp_c": 29.5,
        "integrity": 100,
        "description": "Telemetría redundante detrás del Application Load Balancer en us-east-2a y us-east-2b.",
    },
}

DEFAULT_STATE = {
    "robots": [
        {
            "id": 1,
            "code": "FRK-01",
            "name": "Franky Andrade",
            "generation": "Gen-IV Bio-Androide",
            "role": "Asistente Cognitivo & Emocional",
            "status": "Operativo",
            "holo_color": "#00f0ff",
            "energy": 96,
            "created_at": "2026-11-26T22:00:00Z",
            "modules": copy.deepcopy(DEFAULT_MODULES),
        },
        {
            "id": 2,
            "code": "RBY-12",
            "name": "Roby Mejía",
            "generation": "Gen-III Prototipo Velocidad",
            "role": "Exploración Autónoma & Telemetría",
            "status": "En calibración",
            "holo_color": "#38bdf8",
            "energy": 84,
            "created_at": "2026-11-26T22:20:00Z",
            "modules": copy.deepcopy(DEFAULT_MODULES),
        },
        {
            "id": 3,
            "code": "EGG-X9",
            "name": "Aura Sentinel",
            "generation": "Gen-V Laboratorio EGG",
            "role": "Seguridad Perimetral & Hardening Cloud",
            "status": "Operativo",
            "holo_color": "#10b981",
            "energy": 92,
            "created_at": "2026-11-26T22:45:00Z",
            "modules": copy.deepcopy(DEFAULT_MODULES),
        },
    ],
    "diagnostics": [
        {
            "id": 1,
            "title": "Sincronización holográfica Multi-AZ validada",
            "robot_code": "FRK-01",
            "module": "Enlace Cloud AWS Multi-AZ",
            "severity": "Info",
            "status": "Resuelto",
            "description": "Health checks HTTP 200 activos en /health a través del ALB en us-east-2a y us-east-2b.",
            "created_at": "2026-11-26T22:05:00Z",
        },
        {
            "id": 2,
            "title": "Calibración de sensores de seguimiento gestual",
            "robot_code": "FRK-01",
            "module": "Matriz de Visión Óptica",
            "severity": "Media",
            "status": "En progreso",
            "description": "Ajuste de umbral de pellizco y suavizado de 21 landmarks de mano para manipulación 3D.",
            "created_at": "2026-11-26T22:30:00Z",
        },
        {
            "id": 3,
            "title": "Simulación de failover ante pérdida de nodo AZ-a",
            "robot_code": "EGG-X9",
            "module": "Enlace Cloud AWS Multi-AZ",
            "severity": "Crítica",
            "status": "Abierto",
            "description": "Verificar continuidad del laboratorio holográfico cuando falla uno de los contenedores EC2.",
            "created_at": "2026-11-26T22:50:00Z",
        },
    ],
}


def _resolve_store_path() -> Path:
    try:
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        return DATA_FILE
    except OSError:
        fallback = Path("/tmp/robotics_lab.json")
        fallback.parent.mkdir(parents=True, exist_ok=True)
        return fallback


STORE_PATH = _resolve_store_path()


def load_state() -> dict:
    with _lock:
        if not STORE_PATH.exists():
            STORE_PATH.write_text(
                json.dumps(DEFAULT_STATE, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            return copy.deepcopy(DEFAULT_STATE)
        try:
            data = json.loads(STORE_PATH.read_text(encoding="utf-8"))
            if "robots" not in data or "diagnostics" not in data:
                return copy.deepcopy(DEFAULT_STATE)
            return data
        except (json.JSONDecodeError, OSError):
            return copy.deepcopy(DEFAULT_STATE)


def save_state(state: dict) -> None:
    with _lock:
        STORE_PATH.write_text(
            json.dumps(state, indent=2, ensure_ascii=False),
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


# =============================================================================
# API REST · Prototipos robóticos y calibración de módulos
# =============================================================================
@app.get("/api/robots")
def list_robots():
    state = load_state()
    return jsonify({"served_by": node_metadata(), "robots": state["robots"]}), 200


@app.post("/api/robots")
def create_robot():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    code = str(data.get("code", "")).strip().upper()
    generation = str(data.get("generation", "Gen-IV Bio-Androide")).strip() or "Gen-IV Bio-Androide"
    role = str(data.get("role", "Investigación Robótica")).strip() or "Investigación Robótica"
    holo_color = str(data.get("holo_color", "#00f0ff")).strip()

    if not name or len(name) > 80:
        return jsonify({"error": "El nombre del prototipo es obligatorio (máx. 80 caracteres)."}), 400
    if not code or len(code) > 16:
        return jsonify({"error": "El código del prototipo es obligatorio (máx. 16 caracteres)."}), 400
    if holo_color not in {"#00f0ff", "#38bdf8", "#10b981", "#a855f7", "#f59e0b"}:
        holo_color = "#00f0ff"

    state = load_state()
    next_id = max((r["id"] for r in state["robots"]), default=0) + 1
    robot = {
        "id": next_id,
        "code": code,
        "name": name,
        "generation": generation[:60],
        "role": role[:100],
        "status": "Operativo",
        "holo_color": holo_color,
        "energy": 95,
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "modules": copy.deepcopy(DEFAULT_MODULES),
    }
    state["robots"].insert(0, robot)
    save_state(state)
    return jsonify({"served_by": node_metadata(), "robot": robot}), 201


@app.patch("/api/robots/<int:robot_id>")
def update_robot(robot_id: int):
    data = request.get_json(silent=True) or {}
    state = load_state()
    for robot in state["robots"]:
        if robot["id"] == robot_id:
            if "status" in data and data["status"] in {"Operativo", "En calibración", "Mantenimiento"}:
                robot["status"] = data["status"]
            if "energy" in data:
                try:
                    robot["energy"] = max(0, min(100, int(data["energy"])))
                except (TypeError, ValueError):
                    pass
            if "holo_color" in data and data["holo_color"] in {"#00f0ff", "#38bdf8", "#10b981", "#a855f7", "#f59e0b"}:
                robot["holo_color"] = data["holo_color"]
            save_state(state)
            return jsonify({"served_by": node_metadata(), "robot": robot}), 200
    return jsonify({"error": "Prototipo no encontrado."}), 404


@app.patch("/api/robots/<int:robot_id>/modules/<string:module_key>")
def calibrate_module(robot_id: int, module_key: str):
    data = request.get_json(silent=True) or {}
    state = load_state()
    for robot in state["robots"]:
        if robot["id"] == robot_id:
            module = robot.get("modules", {}).get(module_key)
            if not module:
                return jsonify({"error": "Módulo no encontrado."}), 404
            if "power" in data:
                try:
                    module["power"] = max(10, min(100, int(data["power"])))
                except (TypeError, ValueError):
                    pass
            if "status" in data and data["status"] in {"Óptimo", "Calibrando", "Alerta"}:
                module["status"] = data["status"]
            if data.get("auto_optimize"):
                module["power"] = 98
                module["integrity"] = 100
                module["status"] = "Óptimo"
                module["temp_c"] = round(max(28.0, float(module.get("temp_c", 34.0)) - 1.2), 1)
            # Recalcular energía promedio del prototipo
            powers = [m["power"] for m in robot["modules"].values()]
            robot["energy"] = int(sum(powers) / max(1, len(powers)))
            save_state(state)
            return jsonify({"served_by": node_metadata(), "robot": robot, "module": module}), 200
    return jsonify({"error": "Prototipo no encontrado."}), 404


@app.delete("/api/robots/<int:robot_id>")
def delete_robot(robot_id: int):
    state = load_state()
    if len(state["robots"]) <= 1:
        return jsonify({"error": "Debe permanecer al menos un prototipo activo en el laboratorio."}), 400
    filtered = [r for r in state["robots"] if r["id"] != robot_id]
    if len(filtered) == len(state["robots"]):
        return jsonify({"error": "Prototipo no encontrado."}), 404
    state["robots"] = filtered
    save_state(state)
    return jsonify({"served_by": node_metadata(), "deleted_id": robot_id}), 200


# =============================================================================
# API REST · Diagnósticos y Telemetría (con alias /api/incidents compatible)
# =============================================================================
@app.get("/api/diagnostics")
@app.get("/api/incidents")
def list_diagnostics():
    state = load_state()
    return jsonify({"served_by": node_metadata(), "diagnostics": state["diagnostics"], "incidents": state["diagnostics"]}), 200


@app.post("/api/diagnostics")
@app.post("/api/incidents")
def create_diagnostic():
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    robot_code = str(data.get("robot_code", "FRK-01")).strip().upper() or "FRK-01"
    module = str(data.get("module", data.get("service", "Núcleo Neural AI"))).strip() or "Núcleo Neural AI"
    severity = str(data.get("severity", "Media")).strip()
    description = str(data.get("description", "")).strip()

    if not title or len(title) > 120:
        return jsonify({"error": "El título del diagnóstico es obligatorio (máx. 120 caracteres)."}), 400
    if severity not in {"Crítica", "Alta", "Media", "Baja", "Info"}:
        severity = "Media"

    state = load_state()
    next_id = max((d["id"] for d in state["diagnostics"]), default=0) + 1
    item = {
        "id": next_id,
        "title": title,
        "robot_code": robot_code[:16],
        "module": module[:60],
        "severity": severity,
        "status": "Abierto",
        "description": description[:400],
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    state["diagnostics"].insert(0, item)
    save_state(state)
    return jsonify({"served_by": node_metadata(), "diagnostic": item, "incident": item}), 201


@app.patch("/api/diagnostics/<int:diag_id>")
@app.patch("/api/incidents/<int:diag_id>")
def update_diagnostic(diag_id: int):
    data = request.get_json(silent=True) or {}
    new_status = str(data.get("status", "")).strip()
    if new_status not in {"Abierto", "En progreso", "Resuelto"}:
        return jsonify({"error": "Estado inválido."}), 400

    state = load_state()
    for item in state["diagnostics"]:
        if item["id"] == diag_id:
            item["status"] = new_status
            save_state(state)
            return jsonify({"served_by": node_metadata(), "diagnostic": item, "incident": item}), 200
    return jsonify({"error": "Registro no encontrado."}), 404


@app.delete("/api/diagnostics/<int:diag_id>")
@app.delete("/api/incidents/<int:diag_id>")
def delete_diagnostic(diag_id: int):
    state = load_state()
    filtered = [d for d in state["diagnostics"] if d["id"] != diag_id]
    if len(filtered) == len(state["diagnostics"]):
        return jsonify({"error": "Registro no encontrado."}), 404
    state["diagnostics"] = filtered
    save_state(state)
    return jsonify({"served_by": node_metadata(), "deleted_id": diag_id}), 200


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
