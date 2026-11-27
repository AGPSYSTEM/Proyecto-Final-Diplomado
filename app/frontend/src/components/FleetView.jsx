import { useState } from "react";
import {
  BatteryCharging,
  Cpu,
  MapPin,
  Plus,
  Snowflake,
  Wind,
  Wrench,
  X,
} from "lucide-react";
import { DRONE_STATUS_META } from "../utils/format";

export default function FleetView({
  drones,
  hubs,
  onRechargeDrone,
  onToggleMaintenance,
  onCreateDrone,
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newDrone, setNewDrone] = useState({
    model: "AeroPulse Falcon-X",
    tier: "Express Urbano",
    max_payload_kg: 5.0,
    range_km: 22.0,
    cruise_kmh: 74.0,
    thermal_box: false,
    home_hub: "HUB-CEN",
  });

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateDrone(newDrone);
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <Cpu size={14} />
            <span>Gestión Operativa de Flota Autónoma</span>
          </div>
          <h1 className="page-title">Flota de Drones y Red de Vertipuertos</h1>
          <p className="page-subtitle">
            Administra aeronaves autónomas, controla ciclos de carga rápida, activa ventanas de
            mantenimiento preventivo y monitorea la operación de los 5 vertipuertos.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={16} />
          <span>Registrar Nuevo Dron</span>
        </button>
      </div>

      {/* Drone Fleet Cards */}
      <div className="fleet-grid" style={{ marginBottom: 24 }}>
        {drones.map((d) => {
          const meta = DRONE_STATUS_META[d.status] || DRONE_STATUS_META.available;
          const barColor =
            d.battery_pct >= 70
              ? "var(--emerald)"
              : d.battery_pct >= 40
              ? "var(--amber)"
              : "var(--rose)";

          return (
            <article key={d.id} className="drone-card">
              <div className="card-head" style={{ marginBottom: 0 }}>
                <div>
                  <div className="mono" style={{ fontSize: "0.75rem", color: "var(--accent)", fontWeight: 700 }}>
                    {d.id} · {d.home_hub}
                  </div>
                  <h3 style={{ margin: "2px 0 0", fontSize: "1.02rem", fontWeight: 800 }}>
                    {d.model}
                  </h3>
                </div>
                <span className={`badge ${meta.badge}`}>{meta.label}</span>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <span className="badge badge-neutral">{d.tier}</span>
                {d.thermal_box && (
                  <span className="badge badge-sky">
                    <Snowflake size={12} />
                    Cadena de Frío
                  </span>
                )}
              </div>

              <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                {d.tagline}
              </p>

              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.76rem",
                    fontWeight: 700,
                    marginBottom: 5,
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>Batería LiPo Inteligente</span>
                  <span className="mono">{d.battery_pct}%</span>
                </div>
                <div className="battery-bar">
                  <div
                    className="battery-fill"
                    style={{ width: `${d.battery_pct}%`, background: barColor }}
                  />
                </div>
              </div>

              <div className="specs-mini">
                <div className="spec-cell">
                  <span className="spec-label">Carga Máx</span>
                  <span className="spec-val mono">{d.max_payload_kg} kg</span>
                </div>
                <div className="spec-cell">
                  <span className="spec-label">Autonomía</span>
                  <span className="spec-val mono">{d.range_km} km</span>
                </div>
                <div className="spec-cell">
                  <span className="spec-label">Vuelos</span>
                  <span className="spec-val mono">{d.total_flights}</span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  disabled={d.battery_pct === 100 && d.status === "available"}
                  onClick={() => onRechargeDrone(d.id)}
                >
                  <BatteryCharging size={14} />
                  <span>Recargar 100%</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={d.status === "in_flight"}
                  onClick={() => onToggleMaintenance(d.id)}
                >
                  <Wrench size={14} />
                  <span>{d.status === "maintenance" ? "Reactivar" : "Mant."}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Metropolitan Vertiports Table */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">
            <MapPin size={18} color="var(--accent)" />
            <span>Red de Vertipuertos Metropolitanos ({hubs.length})</span>
          </h2>
          <span className="badge badge-emerald">Operación 24/7 Activa</span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Vertipuerto</th>
                <th>Ubicación</th>
                <th>Plataformas Activas</th>
                <th>Viento Local</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {hubs.map((h) => (
                <tr key={h.code}>
                  <td className="mono" style={{ fontWeight: 700, color: "var(--accent)" }}>
                    {h.code}
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{h.name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{h.zone}</div>
                  </td>
                  <td style={{ color: "var(--text-secondary)" }}>{h.address}</td>
                  <td className="mono" style={{ fontWeight: 700 }}>
                    {h.pads_active} / {h.pads_total} pads
                  </td>
                  <td className="mono">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <Wind size={13} color="var(--sky)" />
                      {h.wind_kmh} km/h
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-emerald">Operativo</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Register Drone Modal */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-card" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="card-head">
              <h2 className="card-title">Incorporar Nuevo Dron a la Flota</h2>
              <button type="button" className="icon-btn" onClick={() => setShowAdd(false)}>
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="field">
                <label>Modelo de Aeronave</label>
                <select
                  className="select"
                  value={newDrone.model}
                  onChange={(e) => {
                    const m = e.target.value;
                    if (m === "AeroPulse MedCryo-2") {
                      setNewDrone({ ...newDrone, model: m, tier: "Cadena de Frío", max_payload_kg: 4.0, range_km: 26, cruise_kmh: 82, thermal_box: true });
                    } else if (m === "AeroPulse CargoMax-HD") {
                      setNewDrone({ ...newDrone, model: m, tier: "Carga Pesada", max_payload_kg: 12.0, range_km: 18, cruise_kmh: 60, thermal_box: false });
                    } else if (m === "AeroPulse SwiftMini-S") {
                      setNewDrone({ ...newDrone, model: m, tier: "Ultra Ligero", max_payload_kg: 2.0, range_km: 16, cruise_kmh: 86, thermal_box: false });
                    } else {
                      setNewDrone({ ...newDrone, model: m, tier: "Express Urbano", max_payload_kg: 5.0, range_km: 22, cruise_kmh: 74, thermal_box: false });
                    }
                  }}
                >
                  <option value="AeroPulse Falcon-X">AeroPulse Falcon-X (5 kg · Express Urbano)</option>
                  <option value="AeroPulse MedCryo-2">AeroPulse MedCryo-2 (4 kg · Cadena de Frío)</option>
                  <option value="AeroPulse CargoMax-HD">AeroPulse CargoMax-HD (12 kg · Carga Pesada)</option>
                  <option value="AeroPulse SwiftMini-S">AeroPulse SwiftMini-S (2 kg · Ultra Ligero)</option>
                </select>
              </div>

              <div className="field">
                <label>Vertipuerto Base</label>
                <select
                  className="select"
                  value={newDrone.home_hub}
                  onChange={(e) => setNewDrone({ ...newDrone, home_hub: e.target.value })}
                >
                  {hubs.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.name} ({h.code})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Registrando..." : "Guardar Aeronave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
