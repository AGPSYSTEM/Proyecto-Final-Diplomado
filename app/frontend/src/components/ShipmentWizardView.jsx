import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Cpu,
  Leaf,
  Package,
  Route,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from "lucide-react";
import { api } from "../services/api";
import { formatCOP } from "../utils/format";

const CATEGORIES = [
  {
    id: "E-Commerce / Electrónica",
    sub: "Gadgets, compras express, paquetes sellados",
  },
  {
    id: "Farmacéutico / Cadena de Frío",
    sub: "Medicamentos, laboratorio y módulo 2°C–8°C",
  },
  {
    id: "Documentos / Express",
    sub: "Contratos notariales, llaves, sobres confidenciales",
  },
  {
    id: "Repuestos Industriales",
    sub: "Piezas técnicas críticas hasta 12 kg",
  },
];

const PRIORITIES = [
  { id: "standard", title: "Estándar", desc: "20–30 min · Tarifa base" },
  { id: "express", title: "Prioritario", desc: "12–18 min · Corredor rápido" },
  { id: "critical", title: "Médico Crítico", desc: "<10 min · Despacho inmediato" },
];

const EXTRAS_OPTIONS = [
  { key: "insurance", label: "Seguro Carga Premium", price: 4500, desc: "Cobertura hasta $4.000.000 COP" },
  { key: "pin_lock", label: "Sellado Biométrico + PIN", price: 2500, desc: "Apertura de compuerta solo con PIN" },
  { key: "cold_chain", label: "Cadena de Frío 2°C–8°C", price: 6000, desc: "Control termoeléctrico en vuelo" },
  { key: "photo_proof", label: "Evidencia Foto Aterrizaje", price: 2000, desc: "Captura HD georreferenciada" },
];

export default function ShipmentWizardView({ hubs, onShipmentCreated }) {
  const [form, setForm] = useState({
    sender_name: "Corporación TechMed S.A.S.",
    recipient_name: "",
    recipient_phone: "+57 300 555 0148",
    origin_hub: "HUB-CEN",
    dest_hub: "HUB-POB",
    dest_address: "",
    category: "E-Commerce / Electrónica",
    weight_kg: 1.8,
    priority: "express",
    extras: ["pin_lock"],
    drone_id: "",
    notes: "",
  });

  const [quoteData, setQuoteData] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!form.origin_hub || !form.dest_hub || form.origin_hub === form.dest_hub) {
      setQuoteData(null);
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    setErrorMsg("");

    api
      .getQuote({
        origin_hub: form.origin_hub,
        dest_hub: form.dest_hub,
        weight_kg: form.weight_kg,
        priority: form.priority,
        category: form.category,
        extras: form.extras,
      })
      .then((res) => {
        if (cancelled) return;
        setQuoteData(res);
        if (
          res.compatible_drones?.length > 0 &&
          !res.compatible_drones.some((d) => d.id === form.drone_id)
        ) {
          setForm((prev) => ({ ...prev, drone_id: res.compatible_drones[0].id }));
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err.message);
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    form.origin_hub,
    form.dest_hub,
    form.weight_kg,
    form.priority,
    form.category,
    form.extras,
  ]);

  function toggleExtra(key) {
    setForm((prev) => {
      const exists = prev.extras.includes(key);
      return {
        ...prev,
        extras: exists ? prev.extras.filter((k) => k !== key) : [...prev.extras, key],
      };
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    if (!form.recipient_name.trim() || !form.dest_address.trim()) {
      setErrorMsg("Completa el nombre del destinatario y la dirección exacta de aterrizaje.");
      return;
    }
    if (form.origin_hub === form.dest_hub) {
      setErrorMsg("Selecciona vertipuertos de origen y destino diferentes.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await onShipmentCreated(form);
      if (created) {
        setForm((prev) => ({
          ...prev,
          recipient_name: "",
          dest_address: "",
          notes: "",
        }));
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const quote = quoteData?.quote;
  const compatibleDrones = quoteData?.compatible_drones || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <Sparkles size={14} />
            <span>Cotizador Inteligente &amp; Despacho Autónomo</span>
          </div>
          <h1 className="page-title">Cotiza y Despacha un Envío por Dron</h1>
          <p className="page-subtitle">
            Calcula tarifa en tiempo real, selecciona el dron óptimo para tu carga y obtén tu Guía
            Aérea Digital con código QR escaneable al instante.
          </p>
        </div>
      </div>

      <form className="wizard-grid" onSubmit={handleSubmit}>
        {/* Left Column — Structured Commercial Form */}
        <div className="card">
          {/* Step 1: Route */}
          <div className="form-section">
            <h2 className="form-section-title">
              <span className="step-num">1</span>
              <span>Corredor Aéreo y Destinatario</span>
            </h2>

            <div className="field-grid-2" style={{ marginBottom: 12 }}>
              <div className="field">
                <label htmlFor="origin-hub">Vertipuerto de Origen</label>
                <select
                  id="origin-hub"
                  className="select"
                  value={form.origin_hub}
                  onChange={(e) => setForm({ ...form, origin_hub: e.target.value })}
                >
                  {hubs.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.name} ({h.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="dest-hub">Vertipuerto de Destino</label>
                <select
                  id="dest-hub"
                  className="select"
                  value={form.dest_hub}
                  onChange={(e) => setForm({ ...form, dest_hub: e.target.value })}
                >
                  {hubs.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.name} ({h.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-grid-2" style={{ marginBottom: 12 }}>
              <div className="field">
                <label htmlFor="sender-name">Remitente / Empresa</label>
                <input
                  id="sender-name"
                  className="input"
                  value={form.sender_name}
                  onChange={(e) => setForm({ ...form, sender_name: e.target.value })}
                  placeholder="Ej. Farmacia Vital S.A.S."
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="recipient-name">Nombre del Destinatario *</label>
                <input
                  id="recipient-name"
                  className="input"
                  value={form.recipient_name}
                  onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
                  placeholder="Ej. Dra. Juliana Patiño"
                  required
                />
              </div>
            </div>

            <div className="field-grid-2">
              <div className="field">
                <label htmlFor="dest-address">Punto Exacto de Aterrizaje / Dirección *</label>
                <input
                  id="dest-address"
                  className="input"
                  value={form.dest_address}
                  onChange={(e) => setForm({ ...form, dest_address: e.target.value })}
                  placeholder="Ej. Torre Médica Piso 8 · Zona Drone"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="recipient-phone">Teléfono de Contacto</label>
                <input
                  id="recipient-phone"
                  className="input"
                  value={form.recipient_phone}
                  onChange={(e) => setForm({ ...form, recipient_phone: e.target.value })}
                  placeholder="+57 300 000 0000"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Cargo & Weight */}
          <div className="form-section">
            <h2 className="form-section-title">
              <span className="step-num">2</span>
              <span>Tipo de Carga, Peso y Nivel de Prioridad</span>
            </h2>

            <div className="choice-grid" style={{ marginBottom: 14 }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`choice-card ${form.category === cat.id ? "selected" : ""}`}
                  onClick={() => {
                    const nextExtras =
                      cat.id.includes("Frío") && !form.extras.includes("cold_chain")
                        ? [...form.extras, "cold_chain"]
                        : form.extras;
                    setForm({ ...form, category: cat.id, extras: nextExtras });
                  }}
                >
                  <div className="choice-title">
                    <span>{cat.id}</span>
                    {cat.id.includes("Frío") && <Snowflake size={14} color="var(--sky)" />}
                  </div>
                  <div className="choice-sub">{cat.sub}</div>
                </button>
              ))}
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label htmlFor="weight-range">
                Peso del paquete:{" "}
                <strong className="mono" style={{ color: "var(--accent)" }}>
                  {form.weight_kg.toFixed(1)} kg
                </strong>{" "}
                (Máx. 12.0 kg en CargoMax-HD)
              </label>
              <div className="range-wrap">
                <span className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  0.2 kg
                </span>
                <input
                  id="weight-range"
                  type="range"
                  min="0.2"
                  max="12.0"
                  step="0.2"
                  value={form.weight_kg}
                  onChange={(e) =>
                    setForm({ ...form, weight_kg: parseFloat(e.target.value) })
                  }
                />
                <span className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  12.0 kg
                </span>
              </div>
            </div>

            <div className="priority-row">
              {PRIORITIES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`choice-card ${form.priority === p.id ? "selected" : ""}`}
                  onClick={() => setForm({ ...form, priority: p.id })}
                >
                  <div className="choice-title">{p.title}</div>
                  <div className="choice-sub">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Drone Selection & Add-ons */}
          <div className="form-section">
            <h2 className="form-section-title">
              <span className="step-num">3</span>
              <span>Aeronave Compatible y Servicios Adicionales</span>
            </h2>

            {compatibleDrones.length > 0 && (
              <div className="choice-grid" style={{ marginBottom: 14 }}>
                {compatibleDrones.slice(0, 4).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`choice-card ${form.drone_id === d.id ? "selected" : ""}`}
                    onClick={() => setForm({ ...form, drone_id: d.id })}
                  >
                    <div className="choice-title">
                      <span>{d.model}</span>
                      <span className="badge badge-indigo mono">{d.id}</span>
                    </div>
                    <div className="choice-sub">
                      Máx {d.max_payload_kg} kg · {d.cruise_kmh} km/h · Bat {d.battery_pct}%
                      {d.thermal_box ? " · Criogénico" : ""}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="choice-grid" style={{ marginBottom: 14 }}>
              {EXTRAS_OPTIONS.map((ex) => {
                const active = form.extras.includes(ex.key);
                return (
                  <button
                    key={ex.key}
                    type="button"
                    className={`choice-card ${active ? "selected" : ""}`}
                    onClick={() => toggleExtra(ex.key)}
                  >
                    <div className="choice-title">
                      <span>{ex.label}</span>
                      <span className="mono" style={{ color: "var(--accent)", fontSize: "0.78rem" }}>
                        +{formatCOP(ex.price)}
                      </span>
                    </div>
                    <div className="choice-sub">{ex.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="field">
              <label htmlFor="notes">Instrucciones de Aterrizaje (Opcional)</label>
              <textarea
                id="notes"
                rows={2}
                className="textarea"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Ej. Aterrizar en terraza norte, entregar únicamente con PIN."
              />
            </div>
          </div>
        </div>

        {/* Right Sticky Commercial Quote Summary */}
        <aside className="card sticky-summary">
          <div className="card-head" style={{ marginBottom: 12 }}>
            <h2 className="card-title">
              <Package size={18} color="var(--accent)" />
              <span>Resumen de Cotización</span>
            </h2>
            {quoteLoading && <span className="badge badge-neutral">Calculando...</span>}
          </div>

          {quote ? (
            <>
              <div className="specs-mini" style={{ marginBottom: 14 }}>
                <div className="spec-cell">
                  <span className="spec-label">Distancia</span>
                  <span className="spec-val mono" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Route size={13} color="var(--accent)" />
                    {quote.distance_km} km
                  </span>
                </div>
                <div className="spec-cell">
                  <span className="spec-label">ETA Estimado</span>
                  <span className="spec-val mono" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Clock size={13} color="var(--emerald)" />
                    {quote.eta_min} min
                  </span>
                </div>
                <div className="spec-cell">
                  <span className="spec-label">Dron</span>
                  <span className="spec-val mono" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Cpu size={13} color="var(--sky)" />
                    {form.drone_id || "Auto"}
                  </span>
                </div>
              </div>

              <div className="quote-row">
                <span>Tarifa base de despegue</span>
                <span className="mono">{formatCOP(quote.base_cop)}</span>
              </div>
              <div className="quote-row">
                <span>Corredor aéreo ({quote.distance_km} km)</span>
                <span className="mono">{formatCOP(quote.distance_cop)}</span>
              </div>
              <div className="quote-row">
                <span>Carga ({form.weight_kg.toFixed(1)} kg)</span>
                <span className="mono">{formatCOP(quote.weight_cop)}</span>
              </div>
              <div className="quote-row">
                <span>Prioridad ({quote.priority_label})</span>
                <span className="mono">×{quote.priority_multiplier}</span>
              </div>

              {quote.extras.map((ex) => (
                <div key={ex.key} className="quote-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Check size={13} color="var(--emerald)" />
                    {ex.label}
                  </span>
                  <span className="mono">{formatCOP(ex.price_cop)}</span>
                </div>
              ))}

              <div className="quote-divider" />

              <div className="quote-total">
                <span>Total a Pagar</span>
                <span className="mono">{formatCOP(quote.total_cop)}</span>
              </div>

              <div className="eco-banner">
                <Leaf size={18} />
                <span>
                  Ahorras <strong>{quote.co2_saved_kg} kg de CO₂</strong> frente a una entrega
                  tradicional en motocicleta o furgoneta.
                </span>
              </div>
            </>
          ) : (
            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
              Elige dos vertipuertos distintos para calcular el corredor aéreo y la tarifa.
            </p>
          )}

          {errorMsg && (
            <div
              style={{
                marginTop: 12,
                padding: "10px 12px",
                borderRadius: 10,
                background: "var(--rose-soft)",
                color: "var(--rose)",
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 16, padding: "12px 16px" }}
            disabled={submitting || !quote}
          >
            <Send size={16} />
            <span>{submitting ? "Despachando Dron..." : "Despachar Dron y Generar Guía QR"}</span>
          </button>

          <div
            style={{
              marginTop: 11,
              fontSize: "0.74rem",
              color: "var(--text-muted)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <ShieldCheck size={14} color="var(--emerald)" />
            <span>Persistencia SQLite WAL · Balanceo Multi-AZ en AWS</span>
          </div>
        </aside>
      </form>
    </div>
  );
}
