import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  Clock,
  CloudRain,
  Compass,
  Gauge,
  Layers,
  Leaf,
  Pause,
  Play,
  QrCode,
  Radio,
  Send,
  Sun,
  Wind,
  Zap,
} from "lucide-react";
import { formatCOP, SHIPMENT_STATUS_META } from "../utils/format";

const WEATHER_MODES = {
  clear: {
    id: "clear",
    label: "Despejado",
    icon: Sun,
    speedFactor: 1.0,
    windKmh: 10,
    advisory: "Condiciones óptimas VFR · Corredores directos habilitados",
  },
  windy: {
    id: "windy",
    label: "Viento 28 km/h",
    icon: Wind,
    speedFactor: 0.84,
    windKmh: 28,
    advisory: "Ráfagas en ladera oriental · Compensación automática de guiñada activa",
  },
  rain: {
    id: "rain",
    label: "Lluvia Ligera",
    icon: CloudRain,
    speedFactor: 0.72,
    windKmh: 21,
    advisory: "Protocolo IP55 activo · Altitud reducida a 95 m AGL y desvío de turbulencia",
  },
};

const QUICK_DISPATCH_PRESETS = [
  {
    sender_name: "Hospital San Vicente Fundación",
    recipient_name: "Dr. Sebastián Vélez",
    recipient_phone: "+57 315 555 0164",
    origin_hub: "HUB-CEN",
    dest_hub: "HUB-ENV",
    dest_address: "Clínica del Sur · Pad Médico Piso 6",
    category: "Farmacéutico / Cadena de Frío",
    weight_kg: 1.4,
    priority: "critical",
    extras: ["cold_chain", "pin_lock"],
    notes: "Despacho autónomo urgente de hemoderivados.",
  },
  {
    sender_name: "E-Commerce NovaTech",
    recipient_name: "Laura Catalina Mora",
    recipient_phone: "+57 302 555 0131",
    origin_hub: "HUB-POB",
    dest_hub: "HUB-BEL",
    dest_address: "Centro Empresarial Norte · Torre 2",
    category: "E-Commerce / Electrónica",
    weight_kg: 2.1,
    priority: "express",
    extras: ["insurance", "photo_proof"],
    notes: "Entrega express con validación fotográfica al aterrizar.",
  },
  {
    sender_name: "Estudio Jurídico Aburrá",
    recipient_name: "Carlos Mario Quintero",
    recipient_phone: "+57 318 555 0190",
    origin_hub: "HUB-LAU",
    dest_hub: "HUB-POB",
    dest_address: "Edificio Milla de Oro · Piso 9",
    category: "Documentos / Express",
    weight_kg: 0.5,
    priority: "express",
    extras: ["pin_lock"],
    notes: "Escritura notarial prioritaria.",
  },
];

function quadBezierPoint(p0, p1, p2, t) {
  const mt = 1 - t;
  const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
  const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
  const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

function getControlPoint(p0, p2, weatherId) {
  const midX = (p0.x + p2.x) / 2;
  const midY = (p0.y + p2.y) / 2;
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const bend = weatherId === "rain" ? 0.28 : weatherId === "windy" ? 0.21 : 0.14;
  return {
    x: midX - dy * bend,
    y: midY + dx * bend,
  };
}

export default function AirspaceMapView({
  hubs,
  drones,
  shipments,
  cloudInfo,
  focusedTrackingCode,
  onQuickDispatch,
  onAdvanceShipment,
  onOpenAirwayBill,
  onOpenWizard,
}) {
  const [weatherId, setWeatherId] = useState("clear");
  const [simSpeed, setSimSpeed] = useState(1);
  const [showNoFly, setShowNoFly] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [selectedCode, setSelectedCode] = useState("");
  const [dispatching, setDispatching] = useState(false);
  const [animProgress, setAnimProgress] = useState({});
  const presetIndexRef = useRef(0);

  const weather = WEATHER_MODES[weatherId];

  const hubsByCode = useMemo(() => {
    const map = {};
    hubs.forEach((h) => {
      map[h.code] = {
        ...h,
        px: (h.map_x / 100) * 1000,
        py: (h.map_y / 100) * 620,
      };
    });
    return map;
  }, [hubs]);

  const activeShipments = useMemo(
    () =>
      shipments.filter((s) =>
        ["created", "boarding", "in_flight", "landing"].includes(s.status)
      ),
    [shipments]
  );

  useEffect(() => {
    if (focusedTrackingCode) {
      setSelectedCode(focusedTrackingCode);
    } else if (!selectedCode && activeShipments.length > 0) {
      setSelectedCode(activeShipments[0].tracking_code);
    }
  }, [focusedTrackingCode, activeShipments, selectedCode]);

  // Animación continua fluida a 60 FPS de los drones en vuelo
  useEffect(() => {
    if (simSpeed === 0) return undefined;
    let rafId = 0;
    let prev = performance.now();

    const step = (now) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;

      setAnimProgress((current) => {
        const next = { ...current };
        for (const s of activeShipments) {
          const base = current[s.tracking_code] ?? Math.max(0.08, s.progress_pct / 100);
          const velocity = 0.014 * simSpeed * weather.speedFactor;
          let updated = base + dt * velocity;
          if (updated >= 0.98) updated = 0.08;
          next[s.tracking_code] = updated;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [activeShipments, simSpeed, weather.speedFactor]);

  const selectedShipment = useMemo(
    () =>
      activeShipments.find((s) => s.tracking_code === selectedCode) ||
      activeShipments[0] ||
      shipments[0] ||
      null,
    [activeShipments, shipments, selectedCode]
  );

  const selectedProgress = selectedShipment
    ? Math.round(
        (animProgress[selectedShipment.tracking_code] ??
          selectedShipment.progress_pct / 100) * 100
      )
    : 0;

  async function handleQuickDispatch() {
    setDispatching(true);
    try {
      const preset =
        QUICK_DISPATCH_PRESETS[presetIndexRef.current % QUICK_DISPATCH_PRESETS.length];
      presetIndexRef.current += 1;
      const created = await onQuickDispatch(preset);
      if (created?.tracking_code) {
        setSelectedCode(created.tracking_code);
      }
    } finally {
      setDispatching(false);
    }
  }

  const metrics = cloudInfo?.metrics || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <Radio size={14} />
            <span>Centro de Control Aéreo Metropolitano · Tiempo Real</span>
          </div>
          <h1 className="page-title">Espacio Aéreo Autónomo del Valle de Aburrá</h1>
          <p className="page-subtitle">
            Supervisa vuelos activos con telemetría en vivo, ajusta condiciones climáticas en
            corredores aéreos y despacha drones autónomos sobre infraestructura Multi-AZ en AWS.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleQuickDispatch}
            disabled={dispatching}
          >
            <Zap size={16} />
            <span>{dispatching ? "Despachando..." : "Simular Despacho Rápido"}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenWizard}>
            <Send size={15} />
            <span>Cotizar y Enviar Paquete</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Vuelos Activos Ahora</span>
            <div className="kpi-icon indigo">
              <Activity size={17} />
            </div>
          </div>
          <div className="kpi-value mono">{activeShipments.length}</div>
          <div className="kpi-foot">
            {drones.filter((d) => d.status === "available").length} drones listos en vertipuertos
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Entregas Completadas</span>
            <div className="kpi-icon emerald">
              <CheckCircle2 size={17} />
            </div>
          </div>
          <div className="kpi-value mono">{metrics.delivered_count ?? 0}</div>
          <div className="kpi-foot">
            Ingresos acumulados {formatCOP(metrics.revenue_cop || 0)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Tiempo Promedio de Entrega</span>
            <div className="kpi-icon sky">
              <Clock size={17} />
            </div>
          </div>
          <div className="kpi-value mono">{metrics.avg_eta_min ?? 11} min</div>
          <div className="kpi-foot">68% más rápido que mensajería terrestre</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Emisiones CO₂ Evitadas</span>
            <div className="kpi-icon amber">
              <Leaf size={17} />
            </div>
          </div>
          <div className="kpi-value mono">{metrics.co2_saved_kg ?? 0} kg</div>
          <div className="kpi-foot">Propulsión 100% eléctrica cero emisiones</div>
        </div>
      </div>

      {/* Interactive Airspace Radar + Live Flight Telemetry */}
      <div className="airspace-layout">
        <section className="map-panel">
          <div className="map-toolbar">
            <div className="toolbar-group">
              {Object.values(WEATHER_MODES).map((w) => {
                const Icon = w.icon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    className={`chip-btn ${weatherId === w.id ? "active" : ""}`}
                    onClick={() => setWeatherId(w.id)}
                  >
                    <Icon size={13} />
                    <span>{w.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="toolbar-group">
              <button
                type="button"
                className={`chip-btn ${simSpeed === 0 ? "active" : ""}`}
                onClick={() => setSimSpeed((s) => (s === 0 ? 1 : 0))}
              >
                {simSpeed === 0 ? <Play size={13} /> : <Pause size={13} />}
                <span>{simSpeed === 0 ? "Reanudar" : "Pausar"}</span>
              </button>
              <button
                type="button"
                className={`chip-btn ${simSpeed === 3 ? "active" : ""}`}
                onClick={() => setSimSpeed((s) => (s === 3 ? 1 : 3))}
              >
                <Gauge size={13} />
                <span>{simSpeed === 3 ? "Velocidad 3x" : "Velocidad 1x"}</span>
              </button>
              <button
                type="button"
                className={`chip-btn ${showNoFly ? "active" : ""}`}
                onClick={() => setShowNoFly((v) => !v)}
              >
                <Layers size={13} />
                <span>Zona Restringida</span>
              </button>
              <button
                type="button"
                className={`chip-btn ${showLabels ? "active" : ""}`}
                onClick={() => setShowLabels((v) => !v)}
              >
                <Compass size={13} />
                <span>Etiquetas</span>
              </button>
            </div>
          </div>

          <div className="map-viewport">
            <svg
              className="airspace-svg"
              viewBox="0 0 1000 620"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Mapa interactivo de vuelos autónomos con drones en el Valle de Aburrá"
            >
              <defs>
                <linearGradient id="riverGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.24" />
                </linearGradient>
                <radialGradient id="noFlyGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#e11d48" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#e11d48" stopOpacity="0.02" />
                </radialGradient>
              </defs>

              {/* Curvas topográficas de las laderas del valle */}
              <path
                d="M 80 0 Q 170 290 110 620"
                fill="none"
                stroke="var(--map-contour)"
                strokeWidth="2"
              />
              <path
                d="M 155 0 Q 225 300 185 620"
                fill="none"
                stroke="var(--map-contour)"
                strokeWidth="1.5"
                strokeDasharray="6 8"
              />
              <path
                d="M 860 0 Q 775 290 830 620"
                fill="none"
                stroke="var(--map-contour)"
                strokeWidth="2"
              />
              <path
                d="M 920 0 Q 845 310 905 620"
                fill="none"
                stroke="var(--map-contour)"
                strokeWidth="1.5"
                strokeDasharray="6 8"
              />

              {/* Corredor Río Medellín */}
              <path
                d="M 620 0 C 570 150, 505 255, 488 370 C 474 470, 505 550, 470 620"
                fill="none"
                stroke="url(#riverGrad)"
                strokeWidth="22"
                strokeLinecap="round"
              />

              {/* Principales avenidas estilizadas */}
              <path
                d="M 210 210 L 800 245 M 190 365 L 820 390 M 240 500 L 790 480 M 495 30 L 495 590"
                fill="none"
                stroke="var(--map-road)"
                strokeWidth="1.4"
              />

              {/* Zona restringida Aeropuerto Olaya Herrera */}
              {showNoFly && (
                <g>
                  <circle
                    cx="448"
                    cy="432"
                    r="62"
                    fill="url(#noFlyGrad)"
                    stroke="#e11d48"
                    strokeWidth="1.6"
                    strokeDasharray="6 5"
                  />
                  <text
                    x="448"
                    y="436"
                    textAnchor="middle"
                    fill="#e11d48"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    NFZ · OLAYA HERRERA
                  </text>
                </g>
              )}

              {/* Corredores aéreos activos y drones en movimiento */}
              {activeShipments.map((s) => {
                const origin = hubsByCode[s.origin_hub];
                const dest = hubsByCode[s.dest_hub];
                if (!origin || !dest) return null;

                const p0 = { x: origin.px, y: origin.py };
                const p2 = { x: dest.px, y: dest.py };
                const p1 = getControlPoint(p0, p2, weatherId);
                const t = animProgress[s.tracking_code] ?? Math.max(0.1, s.progress_pct / 100);
                const pos = quadBezierPoint(p0, p1, p2, t);
                const isSelected = selectedShipment?.tracking_code === s.tracking_code;
                const strokeColor =
                  s.priority === "critical"
                    ? "#e11d48"
                    : isSelected
                    ? "#4f46e5"
                    : "#059669";

                return (
                  <g
                    key={s.tracking_code}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedCode(s.tracking_code)}
                  >
                    <path
                      d={`M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p2.x} ${p2.y}`}
                      fill="none"
                      stroke={strokeColor}
                      strokeOpacity={isSelected ? 0.35 : 0.2}
                      strokeWidth={isSelected ? 5 : 3}
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p2.x} ${p2.y}`}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.4 : 1.7}
                      strokeDasharray="8 7"
                      className="route-dash"
                    />

                    {/* Halo pulsante del dron */}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isSelected ? 22 : 15}
                      fill={strokeColor}
                      fillOpacity={isSelected ? 0.16 : 0.11}
                    />

                    {/* Icono vectorial del dron orientado al rumbo */}
                    <g transform={`translate(${pos.x}, ${pos.y}) rotate(${pos.angleDeg})`}>
                      <circle
                        r={isSelected ? 12 : 9.5}
                        fill={strokeColor}
                        stroke="#ffffff"
                        strokeWidth="2.2"
                      />
                      <polygon points="6,0 -4,-4.5 -2,0 -4,4.5" fill="#ffffff" />
                    </g>

                    {showLabels && (
                      <g transform={`translate(${pos.x + 16}, ${pos.y - 12})`}>
                        <rect
                          x="0"
                          y="-12"
                          rx="6"
                          width="122"
                          height="22"
                          fill="var(--bg-surface)"
                          stroke={strokeColor}
                          strokeWidth="1.2"
                        />
                        <text
                          x="9"
                          y="3"
                          fill="var(--text-primary)"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="var(--font-mono)"
                        >
                          {s.drone_id} · {Math.round(t * 100)}%
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Vertipuertos (5 Hubs) */}
              {Object.values(hubsByCode).map((hub) => (
                <g key={hub.code} transform={`translate(${hub.px}, ${hub.py})`}>
                  <circle r="15" fill="var(--accent)" fillOpacity="0.14" />
                  <circle
                    r="8"
                    fill="var(--bg-surface)"
                    stroke="var(--accent)"
                    strokeWidth="3"
                  />
                  <text
                    x="0"
                    y="2.5"
                    textAnchor="middle"
                    fill="var(--accent)"
                    fontSize="8.5"
                    fontWeight="800"
                  >
                    H
                  </text>
                  {showLabels && (
                    <g transform="translate(0, 26)">
                      <rect
                        x="-62"
                        y="-11"
                        rx="6"
                        width="124"
                        height="20"
                        fill="var(--bg-surface)"
                        fillOpacity="0.92"
                        stroke="var(--border-subtle)"
                      />
                      <text
                        x="0"
                        y="2.5"
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        {hub.name.replace("Vertipuerto ", "")}
                      </text>
                    </g>
                  )}
                </g>
              ))}
            </svg>

            <div className="map-hud-bottom">
              <div className="map-legend">
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: "#4f46e5" }} />
                  Vuelo Seleccionado
                </span>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: "#059669" }} />
                  Corredor Estándar
                </span>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: "#e11d48" }} />
                  Médico Crítico / NFZ
                </span>
              </div>
              <div className="weather-alert-pill">
                <Wind size={14} color="var(--accent)" />
                <span>{weather.advisory}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Telemetry & Active Flights Sidebar */}
        <aside className="ops-sidebar">
          {selectedShipment ? (
            <div className="telemetry-panel">
              <div className="card-head" style={{ marginBottom: 10 }}>
                <div>
                  <div className="spec-label">Telemetría del Vuelo</div>
                  <div className="mono" style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                    {selectedShipment.tracking_code}
                  </div>
                </div>
                <span
                  className={`badge ${
                    (SHIPMENT_STATUS_META[selectedShipment.status] || SHIPMENT_STATUS_META.in_flight)
                      .badge
                  }`}
                >
                  {(SHIPMENT_STATUS_META[selectedShipment.status] || SHIPMENT_STATUS_META.in_flight).label}
                </span>
              </div>

              <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--text-primary)" }}>
                {selectedShipment.origin_hub_name} → {selectedShipment.dest_hub_name}
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 2 }}>
                Destinatario: {selectedShipment.recipient_name} · {selectedShipment.category}
              </div>

              <div className="telemetry-grid">
                <div className="telemetry-metric">
                  <span>Altitud AGL</span>
                  <strong className="mono">
                    {weatherId === "rain" ? "95 m" : "118 m"}
                  </strong>
                </div>
                <div className="telemetry-metric">
                  <span>Velocidad</span>
                  <strong className="mono">
                    {Math.round(74 * weather.speedFactor)} km/h
                  </strong>
                </div>
                <div className="telemetry-metric">
                  <span>Batería Dron</span>
                  <strong className="mono" style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <BatteryCharging size={15} color="var(--emerald)" />
                    {selectedShipment.drone_battery}%
                  </strong>
                </div>
                <div className="telemetry-metric">
                  <span>Avance / ETA</span>
                  <strong className="mono">
                    {selectedProgress}% · {Math.max(1, Math.round((selectedShipment.eta_min * (100 - selectedProgress)) / 100))} min
                  </strong>
                </div>
              </div>

              <div className="battery-bar" style={{ marginBottom: 14 }}>
                <div
                  className="battery-fill"
                  style={{ width: `${selectedProgress}%`, background: "var(--accent)" }}
                />
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => onOpenAirwayBill(selectedShipment)}
                >
                  <QrCode size={14} />
                  <span>Guía QR</span>
                </button>
                {selectedShipment.status !== "delivered" && selectedShipment.status !== "cancelled" && (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => onAdvanceShipment(selectedShipment.id)}
                  >
                    <CheckCircle2 size={14} />
                    <span>Avanzar Fase</span>
                  </button>
                )}
              </div>
            </div>
          ) : null}

          <div className="telemetry-panel" style={{ flex: 1 }}>
            <div className="card-head" style={{ marginBottom: 10 }}>
              <h3 className="card-title" style={{ fontSize: "0.94rem" }}>
                Vuelos Activos ({activeShipments.length})
              </h3>
              <span className="badge badge-indigo mono">{weather.windKmh} km/h viento</span>
            </div>

            {activeShipments.length === 0 ? (
              <div style={{ padding: "18px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "0.85rem" }}>
                No hay drones en vuelo en este momento. Usa <strong>Simular Despacho Rápido</strong> o crea un envío nuevo.
              </div>
            ) : (
              <div className="flight-list">
                {activeShipments.map((s) => {
                  const pct = Math.round(
                    (animProgress[s.tracking_code] ?? s.progress_pct / 100) * 100
                  );
                  return (
                    <button
                      key={s.tracking_code}
                      type="button"
                      className={`flight-row ${
                        selectedShipment?.tracking_code === s.tracking_code ? "selected" : ""
                      }`}
                      onClick={() => setSelectedCode(s.tracking_code)}
                    >
                      <div className="flight-row-top">
                        <span className="mono" style={{ fontWeight: 700, fontSize: "0.82rem" }}>
                          {s.tracking_code}
                        </span>
                        <span className="mono" style={{ fontSize: "0.75rem", color: "var(--accent)", fontWeight: 700 }}>
                          {s.drone_id} · {pct}%
                        </span>
                      </div>
                      <div className="flight-route-text">
                        <span>{s.origin_hub}</span>
                        <span>→</span>
                        <span>{s.dest_hub}</span>
                        <span>·</span>
                        <span>{s.recipient_name}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
