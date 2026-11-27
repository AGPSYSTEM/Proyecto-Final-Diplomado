import {
  Cloud,
  Cpu,
  Moon,
  Navigation,
  PackageCheck,
  Plus,
  Send,
  Sun,
} from "lucide-react";

const TABS = [
  { id: "map", label: "Mapa Aéreo", icon: Navigation },
  { id: "ship", label: "Cotizar y Enviar", icon: Send },
  { id: "tracking", label: "Rastreo y Guías", icon: PackageCheck },
  { id: "fleet", label: "Flota y Hubs", icon: Cpu },
  { id: "cloud", label: "Cloud AWS", icon: Cloud },
];

export default function Navbar({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  cloudInfo,
}) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => onSelectTab("map")}
        >
          <div className="brand-logo" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="5.5" cy="5.5" r="2.75" stroke="currentColor" strokeWidth="1.9" />
              <circle cx="18.5" cy="5.5" r="2.75" stroke="currentColor" strokeWidth="1.9" />
              <circle cx="5.5" cy="18.5" r="2.75" stroke="currentColor" strokeWidth="1.9" />
              <circle cx="18.5" cy="18.5" r="2.75" stroke="currentColor" strokeWidth="1.9" />
              <path
                d="M7.6 7.6L16.4 16.4M16.4 7.6L7.6 16.4"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <rect x="9.5" y="9.5" width="5" height="5" rx="1.4" fill="currentColor" />
            </svg>
          </div>
          <div>
            <div className="brand-title">AeroPulse</div>
            <div className="brand-sub">Autonomous Air Logistics</div>
          </div>
        </button>

        <nav className="nav-tabs" aria-label="Navegación principal">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => onSelectTab(tab.id)}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="az-pill mono"
            onClick={() => onSelectTab("cloud")}
            title="Ver telemetría Multi-AZ en AWS"
          >
            <span className="pulse-dot" />
            <span>
              {cloudInfo?.availability_zone || "us-east-2"} · {cloudInfo?.node || "ec2"}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onSelectTab("ship")}
          >
            <Plus size={15} />
            <span>Nuevo Envío</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={theme === "light" ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
            aria-label={theme === "light" ? "Activar modo oscuro" : "Activar modo claro"}
          >
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>
      </div>
    </header>
  );
}
