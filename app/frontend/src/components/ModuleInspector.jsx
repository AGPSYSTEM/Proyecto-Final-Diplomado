import { useState } from "react";
import { Sliders, Sparkles } from "lucide-react";
import { calibrateRobotModule } from "../services/api";

export default function ModuleInspector({
  robot,
  selectedModule,
  onSelectModule,
  onRobotUpdated,
}) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  if (!robot || !robot.modules) return null;

  const entries = Object.entries(robot.modules);
  const activeMod = robot.modules[selectedModule] || entries[0]?.[1];
  const activeKey = robot.modules[selectedModule] ? selectedModule : entries[0]?.[0];

  async function handlePowerChange(newPower) {
    setBusy(true);
    setFeedback("");
    try {
      const res = await calibrateRobotModule(robot.id, activeKey, { power: Number(newPower) });
      onRobotUpdated(res.robot, res.served_by);
      setFeedback(`Potencia calibrada en ${res.served_by.node} (${res.served_by.availability_zone}).`);
    } finally {
      setBusy(false);
    }
  }

  async function handleAutoOptimize() {
    setBusy(true);
    setFeedback("");
    try {
      const res = await calibrateRobotModule(robot.id, activeKey, { auto_optimize: true });
      onRobotUpdated(res.robot, res.served_by);
      setFeedback(`Módulo optimizado al 100% vía ${res.served_by.node} (${res.served_by.availability_zone}).`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <Sliders size={17} />
          <span>Inspector de Módulos · {robot.code}</span>
        </h2>
        <span className="tag tag-info">{entries.length} subsistemas</span>
      </div>

      <div className="module-chips">
        {entries.map(([key, mod]) => (
          <button
            key={key}
            type="button"
            data-air-clickable="true"
            className={`module-chip ${activeKey === key ? "selected" : ""}`}
            onClick={() => onSelectModule(key)}
          >
            <div className="module-chip-code">{mod.code} · {mod.status}</div>
            <div className="module-chip-name">{mod.name}</div>
          </button>
        ))}
      </div>

      {activeMod && (
        <div className="inspector-detail">
          <div className="item-head">
            <div>
              <div className="item-title">{activeMod.name}</div>
              <p className="item-desc">{activeMod.description}</p>
            </div>
            <span className={`tag ${activeMod.status === "Óptimo" ? "tag-ok" : "tag-warn"}`}>
              {activeMod.status}
            </span>
          </div>

          <div className="inspector-metrics">
            <div className="mini-stat">
              <div className="mini-stat-label">Potencia</div>
              <div className="mini-stat-val">{activeMod.power}%</div>
            </div>
            <div className="mini-stat">
              <div className="mini-stat-label">Temperatura</div>
              <div className="mini-stat-val">{activeMod.temp_c}°C</div>
            </div>
            <div className="mini-stat">
              <div className="mini-stat-label">Integridad</div>
              <div className="mini-stat-val">{activeMod.integrity}%</div>
            </div>
          </div>

          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${activeMod.power}%` }} />
          </div>

          <div className="slider-group">
            <span>Ajuste fino de potencia:</span>
            <input
              type="range"
              min="20"
              max="100"
              value={activeMod.power}
              disabled={busy}
              onChange={(e) => handlePowerChange(e.target.value)}
            />
          </div>

          <button
            type="button"
            data-air-clickable="true"
            className="btn btn-holo"
            disabled={busy}
            onClick={handleAutoOptimize}
          >
            <Sparkles size={15} />
            <span>{busy ? "Calibrando en API..." : "Auto-calibrar módulo"}</span>
          </button>

          {feedback && <p className="feedback-ok">{feedback}</p>}
        </div>
      )}
    </section>
  );
}
