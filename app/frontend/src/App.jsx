import { useCallback, useEffect, useRef, useState } from "react";
import { Layers, RotateCcw, Scan } from "lucide-react";
import CloudMonitorView from "./components/CloudMonitorView";
import DiagnosticsView from "./components/DiagnosticsView";
import HandGestureController from "./components/HandGestureController";
import HologramCanvas3D from "./components/HologramCanvas3D";
import ModuleInspector from "./components/ModuleInspector";
import PrototypesView from "./components/PrototypesView";
import TopHud from "./components/TopHud";
import { fetchDiagnostics, fetchRobots } from "./services/api";

export default function App() {
  const [activeTab, setActiveTab] = useState("lab");
  const [meta, setMeta] = useState(null);
  const [robots, setRobots] = useState([]);
  const [diagnostics, setDiagnostics] = useState([]);
  const [activeRobotId, setActiveRobotId] = useState(1);
  const [selectedModule, setSelectedModule] = useState("neural_core");
  const [loading, setLoading] = useState(true);

  // 3D Hologram controls
  const [explode, setExplode] = useState(0.18);
  const [zoom, setZoom] = useState(0.42);
  const [wireframeMode, setWireframeMode] = useState("holo");
  const [scanPulse, setScanPulse] = useState(0);
  const [gestureLabel, setGestureLabel] = useState("Modo Mouse / Táctil");
  const gestureRotationRef = useRef({ x: 0, y: 0, active: false });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [robotData, diagData] = await Promise.all([
        fetchRobots(),
        fetchDiagnostics(),
      ]);
      setMeta(robotData.served_by);
      setRobots(robotData.robots);
      setDiagnostics(diagData.diagnostics);
      if (robotData.robots.length > 0) {
        setActiveRobotId((prev) =>
          robotData.robots.some((r) => r.id === prev) ? prev : robotData.robots[0].id
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeRobot =
    robots.find((r) => r.id === activeRobotId) || robots[0] || null;

  function handleRobotUpdated(updatedRobot, servedBy) {
    if (servedBy) setMeta(servedBy);
    setRobots((prev) =>
      prev.map((r) => (r.id === updatedRobot.id ? updatedRobot : r))
    );
  }

  function handleSelectRobot(id, switchToLab = false) {
    setActiveRobotId(id);
    if (switchToLab) setActiveTab("lab");
  }

  function resetHologram() {
    setExplode(0.18);
    setZoom(0.42);
    gestureRotationRef.current = { x: 0, y: 0, active: false };
    setScanPulse((n) => n + 1);
  }

  const themeClass = meta?.availability_zone?.endsWith("b")
    ? "theme-az-b"
    : "theme-az-a";

  return (
    <div className={`app-shell ${themeClass}`}>
      <div className="container">
        <TopHud
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          meta={meta}
          loading={loading}
          onRefreshNode={loadAll}
        />

        {activeTab === "lab" && (
          <div className="lab-grid">
            <section className="holo-stage-card">
              <div className="holo-stage-header">
                <div className="holo-title-wrap">
                  <span className="holo-code-badge">
                    {activeRobot?.code || "FRK-01"}
                  </span>
                  <strong>{activeRobot?.name || "Cargando holograma..."}</strong>
                </div>

                <div className="btn-group">
                  {robots.slice(0, 3).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      data-air-clickable="true"
                      className={`tab-pill ${r.id === activeRobot?.id ? "active" : ""}`}
                      onClick={() => setActiveRobotId(r.id)}
                    >
                      {r.code}
                    </button>
                  ))}
                </div>
              </div>

              <HologramCanvas3D
                robot={activeRobot}
                selectedModule={selectedModule}
                onSelectModule={setSelectedModule}
                explode={explode}
                zoom={zoom}
                wireframeMode={wireframeMode}
                scanPulse={scanPulse}
                gestureRotationRef={gestureRotationRef}
                activeGestureLabel={gestureLabel}
              />

              <div className="holo-controls-bar">
                <div className="slider-group">
                  <Layers size={15} />
                  <span>Despiece 3D</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={explode}
                    onChange={(e) => setExplode(Number(e.target.value))}
                  />
                </div>

                <div className="slider-group">
                  <span>Zoom</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                  />
                </div>

                <div className="btn-group">
                  <button
                    type="button"
                    data-air-clickable="true"
                    className={`btn btn-sm ${wireframeMode === "holo" ? "btn-holo" : "btn-ghost"}`}
                    onClick={() => setWireframeMode("holo")}
                  >
                    Holograma
                  </button>
                  <button
                    type="button"
                    data-air-clickable="true"
                    className={`btn btn-sm ${wireframeMode === "wireframe" ? "btn-holo" : "btn-ghost"}`}
                    onClick={() => setWireframeMode("wireframe")}
                  >
                    Malla 3D
                  </button>
                  <button
                    type="button"
                    data-air-clickable="true"
                    className="btn btn-holo btn-sm"
                    onClick={() => setScanPulse((n) => n + 1)}
                  >
                    <Scan size={14} />
                    <span>Escanear</span>
                  </button>
                  <button
                    type="button"
                    data-air-clickable="true"
                    className="btn btn-ghost btn-sm"
                    onClick={resetHologram}
                  >
                    <RotateCcw size={14} />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </section>

            <div className="side-stack">
              <HandGestureController
                gestureRotationRef={gestureRotationRef}
                onExplodeChange={setExplode}
                onZoomChange={setZoom}
                onTriggerScan={() => setScanPulse((n) => n + 1)}
                onGestureLabel={setGestureLabel}
              />

              <ModuleInspector
                robot={activeRobot}
                selectedModule={selectedModule}
                onSelectModule={setSelectedModule}
                onRobotUpdated={handleRobotUpdated}
              />
            </div>
          </div>
        )}

        {activeTab === "prototypes" && (
          <PrototypesView
            robots={robots}
            activeRobotId={activeRobot?.id}
            onSelectRobot={handleSelectRobot}
            onRefresh={loadAll}
          />
        )}

        {activeTab === "diagnostics" && (
          <DiagnosticsView
            diagnostics={diagnostics}
            robots={robots}
            onRefresh={loadAll}
          />
        )}

        {activeTab === "cloud" && (
          <CloudMonitorView meta={meta} onLatestNode={setMeta} />
        )}

        <footer className="app-footer">
          <strong>EGG·OS Robotics Lab v3.0.0</strong> · React 19 + Vite + Three.js + MediaPipe Hand Tracking · Flask + Gunicorn · AWS ALB Multi-AZ (<code>/health</code>)
        </footer>
      </div>
    </div>
  );
}
