import { useState } from "react";
import { Activity, Plus, Trash2 } from "lucide-react";
import {
  createDiagnostic,
  deleteDiagnostic,
  updateDiagnosticStatus,
} from "../services/api";

const FILTERS = ["Todos", "Abierto", "En progreso", "Resuelto"];

export default function DiagnosticsView({ diagnostics, robots, onRefresh }) {
  const [title, setTitle] = useState("");
  const [robotCode, setRobotCode] = useState(robots[0]?.code || "FRK-01");
  const [moduleName, setModuleName] = useState("Núcleo Neural AI");
  const [severity, setSeverity] = useState("Media");
  const [description, setDescription] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const visible =
    filter === "Todos"
      ? diagnostics
      : diagnostics.filter((item) => item.status === filter);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await createDiagnostic({
        title,
        robot_code: robotCode,
        module: moduleName,
        severity,
        description,
      });
      setTitle("");
      setDescription("");
      setFeedback(`Evento #${res.diagnostic.id} guardado vía ${res.served_by.node} (${res.served_by.availability_zone}).`);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(item) {
    const next = item.status === "Resuelto" ? "Abierto" : "Resuelto";
    await updateDiagnosticStatus(item.id, next);
    await onRefresh();
  }

  async function handleDelete(id) {
    await deleteDiagnostic(id);
    await onRefresh();
  }

  return (
    <div className="two-col">
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Plus size={17} />
            <span>Registrar evento de telemetría</span>
          </h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="diag-title">Título del evento</label>
            <input
              id="diag-title"
              className="form-control"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Recalibración óptica en cámara gestual"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="diag-robot">Prototipo</label>
            <select
              id="diag-robot"
              className="form-control"
              value={robotCode}
              onChange={(e) => setRobotCode(e.target.value)}
            >
              {robots.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.code} · {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="diag-mod">Módulo / Subsistema</label>
            <input
              id="diag-mod"
              className="form-control"
              value={moduleName}
              onChange={(e) => setModuleName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="diag-sev">Severidad</label>
            <select
              id="diag-sev"
              className="form-control"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="Crítica">Crítica</option>
              <option value="Media">Media</option>
              <option value="Info">Info</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="diag-desc">Observaciones</label>
            <textarea
              id="diag-desc"
              className="form-control"
              rows={3}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalle técnico del diagnóstico..."
            />
          </div>

          <button className="btn btn-holo btn-full" type="submit" disabled={busy}>
            {busy ? "Registrando..." : "Guardar diagnóstico"}
          </button>

          {feedback && <p className="feedback-ok">{feedback}</p>}
          {error && <p className="feedback-err">{error}</p>}
        </form>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Activity size={17} />
            <span>Bitácora de Diagnósticos ({visible.length})</span>
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
            Recargar
          </button>
        </div>

        <div className="filter-tabs">
          {FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              className={`tab-pill ${filter === st ? "active" : ""}`}
              onClick={() => setFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="item-list">
          {visible.map((item) => {
            const sevClass =
              item.severity === "Crítica" || item.severity === "Alta"
                ? "tag-crit"
                : item.severity === "Media"
                  ? "tag-warn"
                  : "tag-info";
            return (
              <article key={item.id} className="item-card">
                <div className="item-head">
                  <div className="item-title">
                    #{item.id} · {item.title}
                  </div>
                  <span className={`tag ${item.status === "Resuelto" ? "tag-ok" : "tag-warn"}`}>
                    {item.status}
                  </span>
                </div>
                <div className="badges">
                  <span className={`tag ${sevClass}`}>{item.severity}</span>
                  <span className="tag tag-info">{item.robot_code}</span>
                  <span className="tag">{item.module}</span>
                  <span className="tag">{item.created_at}</span>
                </div>
                {item.description && <p className="item-desc">{item.description}</p>}
                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => toggleStatus(item)}
                  >
                    {item.status === "Resuelto" ? "Reabrir" : "Marcar resuelto"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 size={13} />
                    <span>Eliminar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
