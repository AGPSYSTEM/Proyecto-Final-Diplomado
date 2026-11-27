"""AeroPulse Autonomous Logistics — Backend API (Flask + SQLite WAL + Gunicorn)."""

from __future__ import annotations

import json
import math
import os
import random
import secrets
import socket
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request, send_from_directory

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = Path(os.getenv("STATIC_DIR", str(BASE_DIR / "static")))
APP_NAME = os.getenv("APP_NAME", "AeroPulse Autonomous Logistics")
APP_ENV = os.getenv("APP_ENV", "production")
APP_VERSION = os.getenv("APP_VERSION", "4.0.0")
NODE_NAME = os.getenv("NODE_NAME", socket.gethostname())
NODE_AZ = os.getenv("NODE_AZ", "local-dev")
DB_PATH = Path(os.getenv("DB_PATH", "/data/aeropulse.db"))
START_TIME = time.monotonic()

app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="")

STATUS_FLOW = ["created", "boarding", "in_flight", "landing", "delivered"]
STATUS_PROGRESS = {
    "created": 10,
    "boarding": 28,
    "in_flight": 62,
    "landing": 88,
    "delivered": 100,
    "cancelled": 0,
}

EXTRAS_CATALOG: dict[str, dict[str, Any]] = {
    "insurance": {"label": "Seguro Carga Premium", "price_cop": 4500},
    "pin_lock": {"label": "Sellado Biométrico + PIN", "price_cop": 2500},
    "cold_chain": {"label": "Cadena de Frío 2°C–8°C", "price_cop": 6000},
    "photo_proof": {"label": "Evidencia Foto Aterrizaje", "price_cop": 2000},
}

PRIORITY_CONFIG: dict[str, dict[str, Any]] = {
    "standard": {"label": "Estándar (20–30 min)", "multiplier": 1.0, "speed_factor": 1.0},
    "express": {"label": "Prioritario (12–18 min)", "multiplier": 1.35, "speed_factor": 1.2},
    "critical": {"label": "Médico Crítico (<10 min)", "multiplier": 1.65, "speed_factor": 1.35},
}

SEED_HUBS = [
    {
        "code": "HUB-POB",
        "name": "Vertipuerto El Poblado",
        "zone": "Zona Sur · Distrito Financiero",
        "address": "Cra. 43A # 7-50, Milla de Oro",
        "map_x": 62.0,
        "map_y": 68.0,
        "pads_total": 6,
        "pads_active": 5,
        "wind_kmh": 11.4,
        "status": "operational",
    },
    {
        "code": "HUB-LAU",
        "name": "Vertipuerto Laureles",
        "zone": "Zona Occidente · Residencial",
        "address": "Av. Nutibara # 74B-28, Segundo Parque",
        "map_x": 31.0,
        "map_y": 54.0,
        "pads_total": 4,
        "pads_active": 4,
        "wind_kmh": 9.8,
        "status": "operational",
    },
    {
        "code": "HUB-CEN",
        "name": "Vertipuerto Ruta N",
        "zone": "Distrito de Innovación",
        "address": "Cl. 67 # 52-20, Complejo Ruta N",
        "map_x": 52.0,
        "map_y": 35.0,
        "pads_total": 8,
        "pads_active": 7,
        "wind_kmh": 12.1,
        "status": "operational",
    },
    {
        "code": "HUB-ENV",
        "name": "Vertipuerto Envigado",
        "zone": "Sur Metropolitano",
        "address": "Cra. 43A # 36 Sur-18, Viva Envigado",
        "map_x": 56.0,
        "map_y": 86.0,
        "pads_total": 5,
        "pads_active": 5,
        "wind_kmh": 10.2,
        "status": "operational",
    },
    {
        "code": "HUB-BEL",
        "name": "Vertipuerto Bello Norte",
        "zone": "Corredor Norte Logístico",
        "address": "Dg. 55 # 37-41, Niquía",
        "map_x": 64.0,
        "map_y": 15.0,
        "pads_total": 4,
        "pads_active": 4,
        "wind_kmh": 14.5,
        "status": "operational",
    },
]

SEED_DRONES = [
    {
        "id": "DRN-FLC-01",
        "model": "AeroPulse Falcon-X",
        "tier": "Express Urbano",
        "max_payload_kg": 5.0,
        "range_km": 22.0,
        "cruise_kmh": 74.0,
        "thermal_box": 0,
        "battery_pct": 84,
        "status": "in_flight",
        "home_hub": "HUB-CEN",
        "total_flights": 318,
        "tagline": "Hexacóptero de fibra de carbono con navegación LiDAR y aterrizaje de precisión.",
    },
    {
        "id": "DRN-MED-02",
        "model": "AeroPulse MedCryo-2",
        "tier": "Cadena de Frío",
        "max_payload_kg": 4.0,
        "range_km": 26.0,
        "cruise_kmh": 82.0,
        "thermal_box": 1,
        "battery_pct": 76,
        "status": "in_flight",
        "home_hub": "HUB-POB",
        "total_flights": 244,
        "tagline": "Cámara termoeléctrica activa 2°C–8°C certificada para muestras clínicas y medicamentos.",
    },
    {
        "id": "DRN-CRG-03",
        "model": "AeroPulse CargoMax-HD",
        "tier": "Carga Pesada",
        "max_payload_kg": 12.0,
        "range_km": 18.0,
        "cruise_kmh": 60.0,
        "thermal_box": 0,
        "battery_pct": 91,
        "status": "in_flight",
        "home_hub": "HUB-ENV",
        "total_flights": 162,
        "tagline": "Octocóptero industrial de doble redundancia para repuestos técnicos y comercio B2B.",
    },
    {
        "id": "DRN-SWF-04",
        "model": "AeroPulse SwiftMini-S",
        "tier": "Ultra Ligero",
        "max_payload_kg": 2.0,
        "range_km": 16.0,
        "cruise_kmh": 86.0,
        "thermal_box": 0,
        "battery_pct": 98,
        "status": "available",
        "home_hub": "HUB-LAU",
        "total_flights": 412,
        "tagline": "Dron silencioso (<54 dB) para entregas exprés de documentos, llaves y electrónica compacta.",
    },
    {
        "id": "DRN-FLC-05",
        "model": "AeroPulse Falcon-X",
        "tier": "Express Urbano",
        "max_payload_kg": 5.0,
        "range_km": 22.0,
        "cruise_kmh": 74.0,
        "thermal_box": 0,
        "battery_pct": 94,
        "status": "available",
        "home_hub": "HUB-POB",
        "total_flights": 287,
        "tagline": "Hexacóptero de fibra de carbono con evasión inteligente de obstáculos 360°.",
    },
    {
        "id": "DRN-MED-06",
        "model": "AeroPulse MedCryo-2",
        "tier": "Cadena de Frío",
        "max_payload_kg": 4.0,
        "range_km": 26.0,
        "cruise_kmh": 82.0,
        "thermal_box": 1,
        "battery_pct": 61,
        "status": "charging",
        "home_hub": "HUB-BEL",
        "total_flights": 195,
        "tagline": "Módulo criogénico autónomo en estación de carga rápida en Vertipuerto Bello Norte.",
    },
]

SEED_SHIPMENTS = [
    {
        "tracking_code": "AP-2026-4101",
        "sender_name": "Laboratorio CliniMed S.A.S.",
        "recipient_name": "Dra. Camila Restrepo",
        "recipient_phone": "+57 301 555 0142",
        "origin_hub": "HUB-POB",
        "dest_hub": "HUB-LAU",
        "dest_address": "Clínica Occidente · Helipuerto Nivel 4",
        "category": "Farmacéutico / Cadena de Frío",
        "weight_kg": 1.8,
        "priority": "critical",
        "extras": ["cold_chain", "pin_lock"],
        "drone_id": "DRN-MED-02",
        "status": "in_flight",
        "progress_pct": 64,
        "delivery_pin": "8492",
        "notes": "Muestras biológicas a 4°C. Entrega prioritaria con validación PIN.",
    },
    {
        "tracking_code": "AP-2026-4102",
        "sender_name": "TechStore Innovación",
        "recipient_name": "Mateo Arango",
        "recipient_phone": "+57 314 555 0198",
        "origin_hub": "HUB-CEN",
        "dest_hub": "HUB-POB",
        "dest_address": "Torre Santillana · Piso 12 · Recepción Drone",
        "category": "E-Commerce / Electrónica",
        "weight_kg": 2.4,
        "priority": "express",
        "extras": ["insurance", "photo_proof"],
        "drone_id": "DRN-FLC-01",
        "status": "in_flight",
        "progress_pct": 42,
        "delivery_pin": "3174",
        "notes": "Estación de trabajo portátil con empaque antiestático.",
    },
    {
        "tracking_code": "AP-2026-4103",
        "sender_name": "InduParts Valle",
        "recipient_name": "Ing. Sofía Mejía",
        "recipient_phone": "+57 320 555 0175",
        "origin_hub": "HUB-ENV",
        "dest_hub": "HUB-BEL",
        "dest_address": "Parque Industrial Norte · Bodega 14",
        "category": "Repuestos Industriales",
        "weight_kg": 7.6,
        "priority": "standard",
        "extras": ["insurance"],
        "drone_id": "DRN-CRG-03",
        "status": "in_flight",
        "progress_pct": 53,
        "delivery_pin": "6059",
        "notes": "Válvula servocontrolada para línea automatizada.",
    },
    {
        "tracking_code": "AP-2026-4104",
        "sender_name": "Notaría 18 Digital",
        "recipient_name": "Andrés Felipe Giraldo",
        "recipient_phone": "+57 311 555 0119",
        "origin_hub": "HUB-LAU",
        "dest_hub": "HUB-CEN",
        "dest_address": "Edificio Ruta N · Torre B · Lobby",
        "category": "Documentos / Express",
        "weight_kg": 0.4,
        "priority": "express",
        "extras": ["pin_lock"],
        "drone_id": "DRN-SWF-04",
        "status": "delivered",
        "progress_pct": 100,
        "delivery_pin": "2240",
        "notes": "Contratos apostillados entregados con firma biométrica.",
    },
    {
        "tracking_code": "AP-2026-4105",
        "sender_name": "Farmacia Vital Express",
        "recipient_name": "Valeria Ospina",
        "recipient_phone": "+57 300 555 0183",
        "origin_hub": "HUB-POB",
        "dest_hub": "HUB-ENV",
        "dest_address": "Urbanización Bosques del Sur · Portería",
        "category": "Farmacéutico / Cadena de Frío",
        "weight_kg": 1.1,
        "priority": "express",
        "extras": ["cold_chain", "photo_proof"],
        "drone_id": "DRN-FLC-05",
        "status": "delivered",
        "progress_pct": 100,
        "delivery_pin": "9015",
        "notes": "Entrega completada en 11 minutos sin incidencias.",
    },
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def get_db() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def compute_distance_km(origin_hub: dict[str, Any], dest_hub: dict[str, Any]) -> float:
    dx = (float(dest_hub["map_x"]) - float(origin_hub["map_x"])) * 0.24
    dy = (float(dest_hub["map_y"]) - float(origin_hub["map_y"])) * 0.26
    dist = math.hypot(dx, dy)
    return round(max(1.8, dist), 1)


def calculate_quote(
    origin_hub: dict[str, Any],
    dest_hub: dict[str, Any],
    weight_kg: float,
    priority: str,
    extras: list[str],
    category: str,
) -> dict[str, Any]:
    prio = PRIORITY_CONFIG.get(priority, PRIORITY_CONFIG["standard"])
    distance_km = compute_distance_km(origin_hub, dest_hub)
    base_cop = 9500
    distance_cop = round(distance_km * 1450)
    weight_cop = round(max(0.0, weight_kg - 0.5) * 1900)
    subtotal_flight = round((base_cop + distance_cop + weight_cop) * prio["multiplier"])

    extras_detail = []
    extras_total = 0
    clean_extras = []
    for key in extras:
        if key in EXTRAS_CATALOG and key not in clean_extras:
            clean_extras.append(key)
            item = EXTRAS_CATALOG[key]
            extras_detail.append({"key": key, "label": item["label"], "price_cop": item["price_cop"]})
            extras_total += int(item["price_cop"])

    total_cop = int(round((subtotal_flight + extras_total) / 100.0) * 100)
    cruise_kmh = 72.0 * prio["speed_factor"]
    flight_min = (distance_km / cruise_kmh) * 60.0
    eta_min = max(5, round(flight_min + 4.0))
    co2_saved_kg = round(distance_km * 0.22 + weight_kg * 0.08, 2)
    needs_thermal = "cold_chain" in clean_extras or "Frío" in category

    return {
        "distance_km": distance_km,
        "eta_min": eta_min,
        "base_cop": base_cop,
        "distance_cop": distance_cop,
        "weight_cop": weight_cop,
        "priority_label": prio["label"],
        "priority_multiplier": prio["multiplier"],
        "subtotal_flight_cop": subtotal_flight,
        "extras": extras_detail,
        "extras_total_cop": extras_total,
        "total_cop": total_cop,
        "co2_saved_kg": co2_saved_kg,
        "needs_thermal": needs_thermal,
    }


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS hubs (
                code TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                zone TEXT NOT NULL,
                address TEXT NOT NULL,
                map_x REAL NOT NULL,
                map_y REAL NOT NULL,
                pads_total INTEGER NOT NULL,
                pads_active INTEGER NOT NULL,
                wind_kmh REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'operational'
            );

            CREATE TABLE IF NOT EXISTS drones (
                id TEXT PRIMARY KEY,
                model TEXT NOT NULL,
                tier TEXT NOT NULL,
                max_payload_kg REAL NOT NULL,
                range_km REAL NOT NULL,
                cruise_kmh REAL NOT NULL,
                thermal_box INTEGER NOT NULL DEFAULT 0,
                battery_pct INTEGER NOT NULL DEFAULT 100,
                status TEXT NOT NULL DEFAULT 'available',
                home_hub TEXT NOT NULL,
                total_flights INTEGER NOT NULL DEFAULT 0,
                tagline TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS shipments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tracking_code TEXT UNIQUE NOT NULL,
                sender_name TEXT NOT NULL,
                recipient_name TEXT NOT NULL,
                recipient_phone TEXT NOT NULL,
                origin_hub TEXT NOT NULL,
                dest_hub TEXT NOT NULL,
                dest_address TEXT NOT NULL,
                category TEXT NOT NULL,
                weight_kg REAL NOT NULL,
                priority TEXT NOT NULL,
                extras_json TEXT NOT NULL DEFAULT '[]',
                distance_km REAL NOT NULL,
                eta_min INTEGER NOT NULL,
                price_cop INTEGER NOT NULL,
                co2_saved_kg REAL NOT NULL,
                drone_id TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'in_flight',
                progress_pct INTEGER NOT NULL DEFAULT 25,
                delivery_pin TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                served_by_node TEXT NOT NULL,
                served_by_az TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        hub_count = conn.execute("SELECT COUNT(*) FROM hubs").fetchone()[0]
        if hub_count == 0:
            conn.executemany(
                """
                INSERT OR IGNORE INTO hubs
                (code, name, zone, address, map_x, map_y, pads_total, pads_active, wind_kmh, status)
                VALUES (:code, :name, :zone, :address, :map_x, :map_y, :pads_total, :pads_active, :wind_kmh, :status)
                """,
                SEED_HUBS,
            )

        drone_count = conn.execute("SELECT COUNT(*) FROM drones").fetchone()[0]
        if drone_count == 0:
            conn.executemany(
                """
                INSERT OR IGNORE INTO drones
                (id, model, tier, max_payload_kg, range_km, cruise_kmh, thermal_box, battery_pct, status, home_hub, total_flights, tagline)
                VALUES (:id, :model, :tier, :max_payload_kg, :range_km, :cruise_kmh, :thermal_box, :battery_pct, :status, :home_hub, :total_flights, :tagline)
                """,
                SEED_DRONES,
            )

        ship_count = conn.execute("SELECT COUNT(*) FROM shipments").fetchone()[0]
        if ship_count == 0:
            hubs_map = {h["code"]: h for h in SEED_HUBS}
            now = utc_now_iso()
            for item in SEED_SHIPMENTS:
                q = calculate_quote(
                    hubs_map[item["origin_hub"]],
                    hubs_map[item["dest_hub"]],
                    item["weight_kg"],
                    item["priority"],
                    item["extras"],
                    item["category"],
                )
                conn.execute(
                    """
                    INSERT OR IGNORE INTO shipments (
                        tracking_code, sender_name, recipient_name, recipient_phone,
                        origin_hub, dest_hub, dest_address, category, weight_kg, priority,
                        extras_json, distance_km, eta_min, price_cop, co2_saved_kg,
                        drone_id, status, progress_pct, delivery_pin, notes,
                        served_by_node, served_by_az, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["tracking_code"],
                        item["sender_name"],
                        item["recipient_name"],
                        item["recipient_phone"],
                        item["origin_hub"],
                        item["dest_hub"],
                        item["dest_address"],
                        item["category"],
                        item["weight_kg"],
                        item["priority"],
                        json.dumps(item["extras"]),
                        q["distance_km"],
                        q["eta_min"],
                        q["total_cop"],
                        q["co2_saved_kg"],
                        item["drone_id"],
                        item["status"],
                        item["progress_pct"],
                        item["delivery_pin"],
                        item["notes"],
                        NODE_NAME,
                        NODE_AZ,
                        now,
                        now,
                    ),
                )


def serialize_shipment(row: sqlite3.Row, hubs_by_code: dict[str, dict[str, Any]], drones_by_id: dict[str, dict[str, Any]]) -> dict[str, Any]:
    data = dict(row)
    try:
        extras_keys = json.loads(data.pop("extras_json", "[]"))
    except json.JSONDecodeError:
        extras_keys = []
    data["extras"] = extras_keys
    data["extras_labels"] = [EXTRAS_CATALOG[k]["label"] for k in extras_keys if k in EXTRAS_CATALOG]
    origin = hubs_by_code.get(data["origin_hub"])
    dest = hubs_by_code.get(data["dest_hub"])
    drone = drones_by_id.get(data["drone_id"])
    data["origin_hub_name"] = origin["name"] if origin else data["origin_hub"]
    data["dest_hub_name"] = dest["name"] if dest else data["dest_hub"]
    data["drone_model"] = drone["model"] if drone else data["drone_id"]
    data["drone_battery"] = drone["battery_pct"] if drone else 85
    data["priority_label"] = PRIORITY_CONFIG.get(data["priority"], PRIORITY_CONFIG["standard"])["label"]
    return data


def load_lookup_maps(conn: sqlite3.Connection) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]]]:
    hubs = {r["code"]: dict(r) for r in conn.execute("SELECT * FROM hubs ORDER BY code").fetchall()}
    drones = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM drones ORDER BY id").fetchall()}
    return hubs, drones


init_db()


@app.after_request
def add_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.path.startswith("/api/") or request.path == "/health":
        response.headers["Cache-Control"] = "no-store"
    return response


# =============================================================================
# Endpoints de Salud y Telemetría Cloud AWS Multi-AZ
# =============================================================================


@app.get("/health")
def health():
    with get_db() as conn:
        conn.execute("SELECT 1").fetchone()
    return (
        jsonify(
            {
                "status": "healthy",
                "app_name": APP_NAME,
                "app_version": APP_VERSION,
                "environment": APP_ENV,
                "node": NODE_NAME,
                "availability_zone": NODE_AZ,
                "db_engine": "sqlite-wal",
                "uptime_seconds": round(time.monotonic() - START_TIME, 1),
                "timestamp": utc_now_iso(),
            }
        ),
        200,
    )


@app.get("/api/info")
def api_info():
    with get_db() as conn:
        total_shipments = conn.execute("SELECT COUNT(*) FROM shipments").fetchone()[0]
        active_flights = conn.execute(
            "SELECT COUNT(*) FROM shipments WHERE status IN ('created', 'boarding', 'in_flight', 'landing')"
        ).fetchone()[0]
        delivered_count = conn.execute(
            "SELECT COUNT(*) FROM shipments WHERE status = 'delivered'"
        ).fetchone()[0]
        total_drones = conn.execute("SELECT COUNT(*) FROM drones").fetchone()[0]
        available_drones = conn.execute(
            "SELECT COUNT(*) FROM drones WHERE status = 'available'"
        ).fetchone()[0]
        sums = conn.execute(
            "SELECT COALESCE(SUM(price_cop), 0) AS rev, COALESCE(SUM(co2_saved_kg), 0) AS co2, COALESCE(AVG(eta_min), 12) AS avg_eta FROM shipments WHERE status != 'cancelled'"
        ).fetchone()

    return jsonify(
        {
            "app_name": APP_NAME,
            "app_version": APP_VERSION,
            "environment": APP_ENV,
            "node": NODE_NAME,
            "availability_zone": NODE_AZ,
            "hostname": socket.gethostname(),
            "db_engine": "SQLite 3 (WAL mode)",
            "db_path": str(DB_PATH),
            "uptime_seconds": round(time.monotonic() - START_TIME, 1),
            "timestamp": utc_now_iso(),
            "metrics": {
                "total_shipments": total_shipments,
                "active_flights": active_flights,
                "delivered_count": delivered_count,
                "total_drones": total_drones,
                "available_drones": available_drones,
                "revenue_cop": int(sums["rev"]),
                "co2_saved_kg": round(float(sums["co2"]), 2),
                "avg_eta_min": round(float(sums["avg_eta"]), 1),
            },
        }
    )


# =============================================================================
# Vertipuertos y Flota Autónoma
# =============================================================================


@app.get("/api/hubs")
def list_hubs():
    with get_db() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM hubs ORDER BY code").fetchall()]
    return jsonify({"hubs": rows, "node": NODE_NAME, "availability_zone": NODE_AZ})


@app.get("/api/drones")
def list_drones():
    with get_db() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM drones ORDER BY status, id").fetchall()]
    for r in rows:
        r["thermal_box"] = bool(r["thermal_box"])
    return jsonify({"drones": rows, "node": NODE_NAME, "availability_zone": NODE_AZ})


@app.post("/api/drones")
def create_drone():
    payload = request.get_json(silent=True) or {}
    model = str(payload.get("model", "")).strip() or "AeroPulse Falcon-X"
    tier = str(payload.get("tier", "")).strip() or "Express Urbano"
    home_hub = str(payload.get("home_hub", "HUB-CEN")).strip()
    max_payload = float(payload.get("max_payload_kg", 5.0))
    range_km = float(payload.get("range_km", 22.0))
    cruise_kmh = float(payload.get("cruise_kmh", 75.0))
    thermal_box = 1 if payload.get("thermal_box") else 0
    tagline = str(payload.get("tagline", "")).strip() or "Unidad autónoma incorporada a la red metropolitana AeroPulse."

    prefix = "MED" if thermal_box else ("CRG" if max_payload >= 8 else "FLC")
    drone_id = f"DRN-{prefix}-{random.randint(10, 99)}"

    with get_db() as conn:
        existing = conn.execute("SELECT 1 FROM drones WHERE id = ?", (drone_id,)).fetchone()
        if existing:
            drone_id = f"DRN-{prefix}-{secrets.token_hex(2).upper()}"
        conn.execute(
            """
            INSERT INTO drones (id, model, tier, max_payload_kg, range_km, cruise_kmh, thermal_box, battery_pct, status, home_hub, total_flights, tagline)
            VALUES (?, ?, ?, ?, ?, ?, ?, 100, 'available', ?, 0, ?)
            """,
            (drone_id, model, tier, max_payload, range_km, cruise_kmh, thermal_box, home_hub, tagline),
        )
        row = dict(conn.execute("SELECT * FROM drones WHERE id = ?", (drone_id,)).fetchone())

    row["thermal_box"] = bool(row["thermal_box"])
    return jsonify({"drone": row, "node": NODE_NAME, "availability_zone": NODE_AZ}), 201


@app.patch("/api/drones/<drone_id>")
def update_drone(drone_id: str):
    payload = request.get_json(silent=True) or {}
    action = str(payload.get("action", "")).strip().lower()

    with get_db() as conn:
        row = conn.execute("SELECT * FROM drones WHERE id = ?", (drone_id,)).fetchone()
        if not row:
            return jsonify({"error": "Dron no encontrado"}), 404

        new_battery = int(row["battery_pct"])
        new_status = str(row["status"])

        if action == "recharge":
            new_battery = 100
            if new_status in ("charging", "maintenance"):
                new_status = "available"
        elif action == "toggle_maintenance":
            if new_status == "in_flight":
                return jsonify({"error": "No se puede poner en mantenimiento un dron actualmente en vuelo"}), 409
            new_status = "available" if new_status == "maintenance" else "maintenance"
        else:
            if "battery_pct" in payload:
                new_battery = max(5, min(100, int(payload["battery_pct"])))
            if "status" in payload and payload["status"] in ("available", "in_flight", "charging", "maintenance"):
                new_status = str(payload["status"])

        conn.execute(
            "UPDATE drones SET battery_pct = ?, status = ? WHERE id = ?",
            (new_battery, new_status, drone_id),
        )
        updated = dict(conn.execute("SELECT * FROM drones WHERE id = ?", (drone_id,)).fetchone())

    updated["thermal_box"] = bool(updated["thermal_box"])
    return jsonify({"drone": updated, "node": NODE_NAME, "availability_zone": NODE_AZ})


# =============================================================================
# Cotizador Dinámico y Gestión de Envíos
# =============================================================================


@app.post("/api/quote")
def quote_shipment():
    payload = request.get_json(silent=True) or {}
    origin_code = str(payload.get("origin_hub", "HUB-CEN")).strip()
    dest_code = str(payload.get("dest_hub", "HUB-POB")).strip()
    weight_kg = max(0.1, min(12.0, float(payload.get("weight_kg", 1.5))))
    priority = str(payload.get("priority", "express")).strip()
    category = str(payload.get("category", "E-Commerce / Electrónica")).strip()
    extras = payload.get("extras") if isinstance(payload.get("extras"), list) else []

    if origin_code == dest_code:
        return jsonify({"error": "El vertipuerto de origen y destino deben ser diferentes"}), 400

    with get_db() as conn:
        hubs, drones = load_lookup_maps(conn)
        if origin_code not in hubs or dest_code not in hubs:
            return jsonify({"error": "Vertipuerto no reconocido"}), 400

        quote = calculate_quote(hubs[origin_code], hubs[dest_code], weight_kg, priority, extras, category)
        compatible = []
        for d in drones.values():
            if d["max_payload_kg"] >= weight_kg and d["status"] != "maintenance":
                if quote["needs_thermal"] and not d["thermal_box"]:
                    continue
                compatible.append({**d, "thermal_box": bool(d["thermal_box"])})

        # Fallback si no hay dron térmico libre: incluir drones por peso con módulo térmico acoplable
        if not compatible:
            compatible = [
                {**d, "thermal_box": bool(d["thermal_box"])}
                for d in drones.values()
                if d["max_payload_kg"] >= weight_kg and d["status"] != "maintenance"
            ]

        compatible.sort(key=lambda d: (0 if d["status"] == "available" else 1, -d["battery_pct"]))

    return jsonify(
        {
            "quote": quote,
            "compatible_drones": compatible,
            "extras_catalog": EXTRAS_CATALOG,
            "node": NODE_NAME,
            "availability_zone": NODE_AZ,
        }
    )


@app.get("/api/shipments")
def list_shipments():
    status_filter = request.args.get("status", "").strip().lower()
    query = request.args.get("q", "").strip().lower()

    with get_db() as conn:
        hubs, drones = load_lookup_maps(conn)
        rows = conn.execute("SELECT * FROM shipments ORDER BY id DESC").fetchall()

    items = [serialize_shipment(r, hubs, drones) for r in rows]
    if status_filter and status_filter != "all":
        if status_filter == "active":
            items = [s for s in items if s["status"] in ("created", "boarding", "in_flight", "landing")]
        else:
            items = [s for s in items if s["status"] == status_filter]
    if query:
        items = [
            s
            for s in items
            if query in s["tracking_code"].lower()
            or query in s["recipient_name"].lower()
            or query in s["sender_name"].lower()
            or query in s["dest_address"].lower()
            or query in s["category"].lower()
        ]

    return jsonify({"shipments": items, "count": len(items), "node": NODE_NAME, "availability_zone": NODE_AZ})


@app.get("/api/shipments/<tracking_code>")
def get_shipment(tracking_code: str):
    code = tracking_code.strip().upper()
    with get_db() as conn:
        hubs, drones = load_lookup_maps(conn)
        row = conn.execute(
            "SELECT * FROM shipments WHERE UPPER(tracking_code) = ? OR CAST(id AS TEXT) = ?",
            (code, code),
        ).fetchone()
        if not row:
            return jsonify({"error": f"No existe ningún envío con la guía {tracking_code}"}), 404
        shipment = serialize_shipment(row, hubs, drones)
    return jsonify({"shipment": shipment, "node": NODE_NAME, "availability_zone": NODE_AZ})


@app.post("/api/shipments")
def create_shipment():
    payload = request.get_json(silent=True) or {}
    sender_name = str(payload.get("sender_name", "")).strip() or "Cliente Corporativo AeroPulse"
    recipient_name = str(payload.get("recipient_name", "")).strip()
    recipient_phone = str(payload.get("recipient_phone", "")).strip() or "+57 300 555 0100"
    origin_code = str(payload.get("origin_hub", "HUB-CEN")).strip()
    dest_code = str(payload.get("dest_hub", "HUB-POB")).strip()
    dest_address = str(payload.get("dest_address", "")).strip()
    category = str(payload.get("category", "E-Commerce / Electrónica")).strip()
    priority = str(payload.get("priority", "express")).strip()
    weight_kg = max(0.1, min(12.0, float(payload.get("weight_kg", 1.5))))
    extras = payload.get("extras") if isinstance(payload.get("extras"), list) else []
    requested_drone = str(payload.get("drone_id", "")).strip()
    notes = str(payload.get("notes", "")).strip()

    if not recipient_name or not dest_address:
        return jsonify({"error": "Debes indicar el nombre del destinatario y la dirección de aterrizaje"}), 400
    if origin_code == dest_code:
        return jsonify({"error": "El origen y destino deben ser vertipuertos diferentes"}), 400

    with get_db() as conn:
        hubs, drones = load_lookup_maps(conn)
        if origin_code not in hubs or dest_code not in hubs:
            return jsonify({"error": "Vertipuerto de origen o destino no válido"}), 400

        quote = calculate_quote(hubs[origin_code], hubs[dest_code], weight_kg, priority, extras, category)

        # Seleccionar dron asignado
        chosen_drone = None
        if requested_drone and requested_drone in drones and drones[requested_drone]["status"] != "maintenance":
            chosen_drone = drones[requested_drone]
        else:
            candidates = [
                d
                for d in drones.values()
                if d["max_payload_kg"] >= weight_kg and d["status"] != "maintenance"
            ]
            if not candidates:
                candidates = list(drones.values())
            candidates.sort(
                key=lambda d: (
                    0 if d["status"] == "available" else 1,
                    0 if (not quote["needs_thermal"] or d["thermal_box"]) else 1,
                    -d["battery_pct"],
                )
            )
            chosen_drone = candidates[0]

        tracking_code = f"AP-2026-{random.randint(4200, 9899)}"
        while conn.execute("SELECT 1 FROM shipments WHERE tracking_code = ?", (tracking_code,)).fetchone():
            tracking_code = f"AP-2026-{random.randint(4200, 9899)}"

        delivery_pin = f"{random.randint(1000, 9999)}"
        now = utc_now_iso()

        cursor = conn.execute(
            """
            INSERT INTO shipments (
                tracking_code, sender_name, recipient_name, recipient_phone,
                origin_hub, dest_hub, dest_address, category, weight_kg, priority,
                extras_json, distance_km, eta_min, price_cop, co2_saved_kg,
                drone_id, status, progress_pct, delivery_pin, notes,
                served_by_node, served_by_az, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_flight', 18, ?, ?, ?, ?, ?, ?)
            """,
            (
                tracking_code,
                sender_name,
                recipient_name,
                recipient_phone,
                origin_code,
                dest_code,
                dest_address,
                category,
                weight_kg,
                priority,
                json.dumps([e["key"] for e in quote["extras"]]),
                quote["distance_km"],
                quote["eta_min"],
                quote["total_cop"],
                quote["co2_saved_kg"],
                chosen_drone["id"],
                delivery_pin,
                notes,
                NODE_NAME,
                NODE_AZ,
                now,
                now,
            ),
        )
        new_id = cursor.lastrowid

        conn.execute(
            "UPDATE drones SET status = 'in_flight', battery_pct = MAX(25, battery_pct - 6) WHERE id = ?",
            (chosen_drone["id"],),
        )

        hubs, drones = load_lookup_maps(conn)
        row = conn.execute("SELECT * FROM shipments WHERE id = ?", (new_id,)).fetchone()
        shipment = serialize_shipment(row, hubs, drones)

    return jsonify({"shipment": shipment, "node": NODE_NAME, "availability_zone": NODE_AZ}), 201


@app.patch("/api/shipments/<int:shipment_id>")
def update_shipment(shipment_id: int):
    payload = request.get_json(silent=True) or {}
    action = str(payload.get("action", "")).strip().lower()

    with get_db() as conn:
        row = conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone()
        if not row:
            return jsonify({"error": "Envío no encontrado"}), 404

        cur_status = str(row["status"])
        new_status = cur_status
        new_progress = int(row["progress_pct"])

        if action == "advance":
            if cur_status in STATUS_FLOW:
                idx = STATUS_FLOW.index(cur_status)
                if idx < len(STATUS_FLOW) - 1:
                    new_status = STATUS_FLOW[idx + 1]
                    new_progress = STATUS_PROGRESS[new_status]
        elif action == "cancel":
            new_status = "cancelled"
            new_progress = 0
        elif "status" in payload and payload["status"] in STATUS_PROGRESS:
            new_status = str(payload["status"])
            new_progress = int(payload.get("progress_pct", STATUS_PROGRESS[new_status]))

        conn.execute(
            "UPDATE shipments SET status = ?, progress_pct = ?, updated_at = ? WHERE id = ?",
            (new_status, new_progress, utc_now_iso(), shipment_id),
        )

        if new_status in ("delivered", "cancelled"):
            drone_id = row["drone_id"]
            other_active = conn.execute(
                "SELECT COUNT(*) FROM shipments WHERE drone_id = ? AND id != ? AND status IN ('created', 'boarding', 'in_flight', 'landing')",
                (drone_id, shipment_id),
            ).fetchone()[0]
            if other_active == 0:
                inc_flights = 1 if new_status == "delivered" else 0
                conn.execute(
                    """
                    UPDATE drones
                    SET status = CASE WHEN battery_pct <= 35 THEN 'charging' ELSE 'available' END,
                        total_flights = total_flights + ?
                    WHERE id = ?
                    """,
                    (inc_flights, drone_id),
                )

        hubs, drones = load_lookup_maps(conn)
        updated_row = conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone()
        shipment = serialize_shipment(updated_row, hubs, drones)

    return jsonify({"shipment": shipment, "node": NODE_NAME, "availability_zone": NODE_AZ})


@app.delete("/api/shipments/<int:shipment_id>")
def delete_shipment(shipment_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone()
        if not row:
            return jsonify({"error": "Envío no encontrado"}), 404
        conn.execute("DELETE FROM shipments WHERE id = ?", (shipment_id,))
    return jsonify({"deleted": shipment_id, "node": NODE_NAME, "availability_zone": NODE_AZ})


# =============================================================================
# SPA Frontend (React 19 + Vite)
# =============================================================================


@app.get("/")
def serve_index():
    return send_from_directory(str(STATIC_DIR), "index.html")


@app.get("/<path:asset_path>")
def serve_static_or_spa(asset_path: str):
    if asset_path.startswith("api/") or asset_path == "health":
        return jsonify({"error": "Endpoint no encontrado"}), 404
    candidate = STATIC_DIR / asset_path
    if candidate.is_file():
        return send_from_directory(str(STATIC_DIR), asset_path)
    return send_from_directory(str(STATIC_DIR), "index.html")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("APP_PORT", "8000")), debug=False)
