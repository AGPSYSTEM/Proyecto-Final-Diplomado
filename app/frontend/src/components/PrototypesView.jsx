import { useState } from "react";
import { Bot, Plus, Trash2 } from "lucide-react";
import { createRobot, deleteRobot, updateRobot } from "../services/api";

const HOLO_COLORS = ["#00f0ff", "#38bdf8", "#10b981", "#a855f7", "#f59e0b"];

export default function PrototypesView({
  robots,
  activeRobotId,
  onSelectRobot,
  onRefresh,
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [generation, setGeneration] = useState("Gen-V Bio-Androide");
  const [role, setRole] = useState("");
  const [holoColor, setHoloColor] = useState("#00f0ff");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function handleCreate(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await createRobot({ code, name, generation, role, holo_color: holoColor });
      setCode("");
      setName("");
      setRole("");
      setFeedback(`Prototipo ${res.robot.code} creado en ${res.served_by.node} (${res.served_by.availability_zone}).`);
      await onRefresh();
      onSelectRobot(res.robot.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function cycleStatus(robot) {
    const order = ["Operativo", "En calibración", "Mantenimiento"];
    const next = order[(order.indexOf(robot.status) + 1) % order.length];
    await updateRobot(robot.id, { status: next });
    await onRefresh();
  }

  async function handleDelete(id) {
    setError("");
    try {
      await deleteRobot(id);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="two-col">
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Plus size={17} />
            <span>Ensamblar nuevo prototipo</span>
          </h2>
        </div>

        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label" htmlFor="robot-code">Código de serie</label>
            <input
              id="robot-code"
              className="form-control"
              required
              maxLength={16}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ej: FRK-02"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="robot-name">Nombre del androide</label>
            <input
              id="robot-name"
              className="form-control"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Sofía Neural Unit"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="robot-gen">Generación</label>
            <input
              id="robot-gen"
              className="form-control"
              maxLength={60}
              value={generation}
              onChange={(e) => setGeneration(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="robot-role">Función / Especialidad</label>
            <input
              id="robot-role"
              className="form-control"
              maxLength={100}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Ej: Cirugía robótica asistida por visión"
            />
          </div>

          <div className="form-group">
            <span className="form-label">Frecuencia cromática del holograma</span>
            <div className="color-swatches">
              {HOLO_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={`swatch-btn ${holoColor === hex ? "active" : ""}`}
                  style={{ backgroundColor: hex }}
                  onClick={() => setHoloColor(hex)}
                  aria-label={`Color ${hex}`}
                />
              ))}
            </div>
          </div>

          <button className="btn btn-holo btn-full" type="submit" disabled={busy}>
            {busy ? "Registrando en API..." : "Registrar prototipo"}
          </button>

          {feedback && <p className="feedback-ok">{feedback}</p>}
          {error && <p className="feedback-err">{error}</p>}
        </form>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Bot size={17} />
            <span>Flota de Prototipos EGG ({robots.length})</span>
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
            Sincronizar
          </button>
        </div>

        <div className="item-list">
          {robots.map((robot) => (
            <article
              key={robot.id}
              className={`item-card ${robot.id === activeRobotId ? "active-robot" : ""}`}
            >
              <div className="item-head">
                <div>
                  <div className="item-title">
                    {robot.code} · {robot.name}
                  </div>
                  <p className="item-desc">{robot.role}</p>
                </div>
                <span className={`tag ${robot.status === "Operativo" ? "tag-ok" : "tag-warn"}`}>
                  {robot.status}
                </span>
              </div>

              <div className="badges">
                <span className="tag tag-info">{robot.generation}</span>
                <span className="tag">Energía: {robot.energy}%</span>
                <span className="tag">Holograma: {robot.holo_color}</span>
              </div>

              <div className="item-actions">
                <button
                  type="button"
                  className="btn btn-holo btn-sm"
                  onClick={() => onSelectRobot(robot.id, true)}
                >
                  Proyectar en 3D
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => cycleStatus(robot)}
                >
                  Cambiar estado
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(robot.id)}
                >
                  <Trash2 size={13} />
                  <span>Eliminar</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
