import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Navigation,
  PackageCheck,
  QrCode,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { formatCOP, formatShortTime, SHIPMENT_STATUS_META } from "../utils/format";

const STAGES = [
  { key: "created", label: "Guía Creada" },
  { key: "boarding", label: "Cargando Dron" },
  { key: "in_flight", label: "En Vuelo" },
  { key: "landing", label: "Aproximación" },
  { key: "delivered", label: "Entregado" },
];

export default function TrackingView({
  shipments,
  initialQuery,
  onAdvanceShipment,
  onCancelShipment,
  onDeleteShipment,
  onOpenAirwayBill,
  onFocusOnMap,
}) {
  const [search, setSearch] = useState(initialQuery || "");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (initialQuery) {
      setSearch(initialQuery);
      const found = shipments.find(
        (s) => s.tracking_code.toUpperCase() === initialQuery.toUpperCase()
      );
      if (found) setSelectedId(found.id);
    }
  }, [initialQuery, shipments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((s) => {
      if (statusFilter === "active" && !["created", "boarding", "in_flight", "landing"].includes(s.status)) {
        return false;
      }
      if (statusFilter === "delivered" && s.status !== "delivered") return false;
      if (statusFilter === "cancelled" && s.status !== "cancelled") return false;
      if (!q) return true;
      return (
        s.tracking_code.toLowerCase().includes(q) ||
        s.recipient_name.toLowerCase().includes(q) ||
        s.sender_name.toLowerCase().includes(q) ||
        s.dest_address.toLowerCase().includes(q) ||
        s.drone_id.toLowerCase().includes(q)
      );
    });
  }, [shipments, search, statusFilter]);

  const activeDetail =
    filtered.find((s) => s.id === selectedId) || filtered[0] || null;
  const activeStageIndex = activeDetail
    ? (SHIPMENT_STATUS_META[activeDetail.status]?.step ?? 0)
    : -1;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <PackageCheck size={14} />
            <span>Trazabilidad de Extremo a Extremo</span>
          </div>
          <h1 className="page-title">Rastreo de Envíos y Guías Aéreas</h1>
          <p className="page-subtitle">
            Consulta cualquier guía por código, avanza fases operativas en vivo, abre el código QR
            escaneable o audita todo el historial persistido en la base de datos.
          </p>
        </div>
      </div>

      {/* Featured Selected Shipment Stepper */}
      {activeDetail && (
        <section className="card" style={{ marginBottom: 18 }}>
          <div className="card-head" style={{ marginBottom: 8 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span className="mono" style={{ fontSize: "1.2rem", fontWeight: 800 }}>
                  {activeDetail.tracking_code}
                </span>
                <span
                  className={`badge ${
                    (SHIPMENT_STATUS_META[activeDetail.status] || SHIPMENT_STATUS_META.created)
                      .badge
                  }`}
                >
                  {(SHIPMENT_STATUS_META[activeDetail.status] || SHIPMENT_STATUS_META.created).label}
                </span>
                <span className="badge badge-neutral mono">PIN {activeDetail.delivery_pin}</span>
              </div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: 4 }}>
                <strong>{activeDetail.origin_hub_name}</strong> →{" "}
                <strong>{activeDetail.dest_hub_name}</strong> · {activeDetail.dest_address}
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenAirwayBill(activeDetail)}
              >
                <QrCode size={14} />
                <span>Ver Guía QR</span>
              </button>
              {activeDetail.status !== "delivered" && activeDetail.status !== "cancelled" && (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onFocusOnMap(activeDetail.tracking_code)}
                  >
                    <Navigation size={14} />
                    <span>Ubicar en Mapa</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    onClick={() => onAdvanceShipment(activeDetail.id)}
                  >
                    <CheckCircle2 size={14} />
                    <span>Avanzar Estado</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => onCancelShipment(activeDetail.id)}
                  >
                    <XCircle size={14} />
                    <span>Cancelar</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="stepper">
            {STAGES.map((st, idx) => {
              const isDone = activeStageIndex > idx || activeDetail.status === "delivered";
              const isCurrent = activeStageIndex === idx && activeDetail.status !== "delivered";
              return (
                <div
                  key={st.key}
                  className={`step-box ${isDone ? "done" : isCurrent ? "current" : ""}`}
                >
                  <span className="step-label">
                    {idx + 1}. {st.label}
                  </span>
                  <span className="step-state">
                    {isDone ? "Completado" : isCurrent ? "Fase actual" : "Pendiente"}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: "flex",
              gap: 18,
              flexWrap: "wrap",
              fontSize: "0.8rem",
              color: "var(--text-muted)",
            }}
          >
            <span>
              Destinatario: <strong style={{ color: "var(--text-primary)" }}>{activeDetail.recipient_name}</strong>
            </span>
            <span>
              Dron: <strong className="mono" style={{ color: "var(--text-primary)" }}>{activeDetail.drone_id} ({activeDetail.drone_model})</strong>
            </span>
            <span>
              Tarifa: <strong className="mono" style={{ color: "var(--text-primary)" }}>{formatCOP(activeDetail.price_cop)}</strong>
            </span>
            <span>
              Creado en AWS: <strong className="mono" style={{ color: "var(--text-primary)" }}>{activeDetail.served_by_node} · {activeDetail.served_by_az}</strong>
            </span>
          </div>
        </section>
      )}

      {/* Search + Ledger Table */}
      <section className="card">
        <div className="card-head">
          <div style={{ position: "relative", flex: "1 1 280px", maxWidth: 420 }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por guía (AP-2026-...), destinatario o dron..."
            />
          </div>

          <div className="toolbar-group">
            {[
              { id: "all", label: `Todos (${shipments.length})` },
              { id: "active", label: "Activos" },
              { id: "delivered", label: "Entregados" },
              { id: "cancelled", label: "Cancelados" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`chip-btn ${statusFilter === f.id ? "active" : ""}`}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Guía</th>
                <th>Ruta</th>
                <th>Destinatario</th>
                <th>Dron / Carga</th>
                <th>Tarifa</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th style={{ textAlign: "right" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const meta = SHIPMENT_STATUS_META[s.status] || SHIPMENT_STATUS_META.created;
                return (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    style={{
                      cursor: "pointer",
                      background:
                        activeDetail?.id === s.id ? "var(--accent-soft)" : undefined,
                    }}
                  >
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {s.tracking_code}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {s.origin_hub} → {s.dest_hub}
                      </div>
                      <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                        {s.distance_km} km · {s.eta_min} min
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.recipient_name}</div>
                      <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                        {s.category}
                      </div>
                    </td>
                    <td>
                      <div className="mono" style={{ fontWeight: 600 }}>
                        {s.drone_id}
                      </div>
                      <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                        {s.weight_kg} kg
                      </div>
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {formatCOP(s.price_cop)}
                    </td>
                    <td>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {formatShortTime(s.created_at)}
                    </td>
                    <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onOpenAirwayBill(s)}
                          title="Abrir Guía QR"
                        >
                          <QrCode size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => onDeleteShipment(s.id)}
                          title="Eliminar registro"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                    No se encontraron guías con ese criterio de búsqueda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
