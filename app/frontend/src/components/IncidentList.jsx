import { useState } from "react";
import { deleteIncident, updateIncidentStatus } from "../services/api";

const STATUS_FILTERS = ["Todos", "Abierto", "En progreso", "Resuelto"];

export default function IncidentList({ incidents, onRefresh }) {
  const [filter, setFilter] = useState("Todos");
  const [busyId, setBusyId] = useState(null);

  const visible =
    filter === "Todos"
      ? incidents
      : incidents.filter((item) => item.status === filter);

  async function handleToggle(item) {
    setBusyId(item.id);
    try {
      const nextStatus = item.status === "Resuelto" ? "Abierto" : "Resuelto";
      await updateIncidentStatus(item.id, nextStatus);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    setBusyId(id);
    try {
      await deleteIncident(id);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">Incidentes registrados ({visible.length})</h2>
        <button className="btn btn-outline" type="button" onClick={onRefresh}>
          Recargar
        </button>
      </div>

      <div className="filter-tabs" role="tablist" aria-label="Filtrar incidentes por estado">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            className={`tab-btn ${filter === status ? "active" : ""}`}
            onClick={() => setFilter(status)}
          >
            {status}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">No hay incidentes en este estado.</div>
      ) : (
        <div className="incident-list">
          {visible.map((item) => {
            const statusClass = `status-${item.status.replace(/\s+/g, "-")}`;
            return (
              <article className="incident-card" key={item.id}>
                <div className="incident-head">
                  <div className="incident-title">
                    #{item.id} · {item.title}
                  </div>
                  <span className={`tag ${statusClass}`}>{item.status}</span>
                </div>
                <div className="badges">
                  <span className={`tag sev-${item.severity}`}>
                    Severidad: {item.severity}
                  </span>
                  <span className="tag">{item.service}</span>
                  <span className="tag">{item.created_at}</span>
                </div>
                {item.description && (
                  <p className="incident-desc">{item.description}</p>
                )}
                <div className="incident-actions">
                  <button
                    className="btn btn-sm"
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleToggle(item)}
                  >
                    {item.status === "Resuelto" ? "Reabrir" : "Marcar resuelto"}
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item.id)}
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
