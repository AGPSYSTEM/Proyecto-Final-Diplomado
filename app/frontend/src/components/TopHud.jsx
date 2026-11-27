import { Activity, Bot, Cloud, Cpu, RefreshCw } from "lucide-react";

const TABS = [
  { id: "lab", label: "Holograma 3D", icon: Cpu },
  { id: "prototypes", label: "Prototipos", icon: Bot },
  { id: "diagnostics", label: "Telemetría", icon: Activity },
  { id: "cloud", label: "Cloud AWS · ALB", icon: Cloud },
];

export default function TopHud({
  activeTab,
  onSelectTab,
  meta,
  loading,
  onRefreshNode,
}) {
  return (
    <header className="top-hud">
      <div className="brand-block">
        <div className="brand-emblem" aria-hidden="true">
          <Cpu size={24} />
        </div>
        <div>
          <h1 className="brand-title">EGG·OS Robotics Lab</h1>
          <p className="brand-sub">
            Interfaz Holográfica Gestual 3D · AWS High Availability Multi-AZ · v{meta?.version || "3.0.0"}
          </p>
        </div>
      </div>

      <nav className="hud-nav" aria-label="Navegación del laboratorio">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              data-air-clickable="true"
              className={`nav-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => onSelectTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="hud-status-group">
        <div className="az-pill">
          <span className="pulse-dot" />
          <span>
            {meta ? `${meta.node} · ${meta.availability_zone}` : "Enlazando ALB..."}
          </span>
        </div>
        <button
          type="button"
          data-air-clickable="true"
          className="btn btn-ghost btn-sm"
          onClick={onRefreshNode}
          disabled={loading}
          title="Consultar nodo detrás del ALB"
        >
          <RefreshCw size={14} />
          <span>{loading ? "..." : "Nodo"}</span>
        </button>
      </div>
    </header>
  );
}
