import { useState } from "react";
import { createIncident } from "../services/api";

export default function IncidentForm({ onCreated }) {
  const [title, setTitle] = useState("");
  const [service, setService] = useState("alb-frontend");
  const [severity, setSeverity] = useState("Media");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setFeedback("");

    try {
      const result = await createIncident({ title, service, severity, description });
      setTitle("");
      setService("alb-frontend");
      setSeverity("Media");
      setDescription("");
      setFeedback(
        `Incidente #${result.incident.id} guardado en ${result.served_by.node} (${result.served_by.availability_zone}).`
      );
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">Registrar incidente operativo</h2>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="title">
            Título del incidente
          </label>
          <input
            id="title"
            className="form-control"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej: Pico de latencia en Target Group"
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="service">
            Servicio afectado
          </label>
          <input
            id="service"
            className="form-control"
            required
            maxLength={60}
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="severity">
            Severidad
          </label>
          <select
            id="severity"
            className="form-control"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="Alta">Alta</option>
            <option value="Media">Media</option>
            <option value="Baja">Baja</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="description">
            Descripción
          </label>
          <textarea
            id="description"
            className="form-control"
            rows={3}
            maxLength={400}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detalle técnico del evento..."
          />
        </div>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? "Guardando..." : "Guardar incidente"}
        </button>

        {feedback && <p className="form-feedback">{feedback}</p>}
        {error && <p className="form-error">{error}</p>}
      </form>
    </section>
  );
}
