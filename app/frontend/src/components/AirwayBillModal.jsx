import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  MapPin,
  Navigation,
  Printer,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatCOP, formatShortTime, SHIPMENT_STATUS_META } from "../utils/format";

export default function AirwayBillModal({ shipment, onClose, onGoToMap }) {
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    if (!shipment) return;
    const trackLink = `${window.location.origin}/?track=${encodeURIComponent(
      shipment.tracking_code
    )}`;
    QRCode.toDataURL(trackLink, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [shipment]);

  if (!shipment) return null;

  const statusMeta = SHIPMENT_STATUS_META[shipment.status] || SHIPMENT_STATUS_META.in_flight;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="card-head no-print" style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <CheckCircle2 size={20} color="var(--emerald)" />
            <h2 className="card-title">Guía Aérea Digital Confirmada</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={17} />
          </button>
        </div>

        <div className="airway-bill">
          <div className="airway-top">
            <div>
              <div className="brand-sub">AEROPULSE · AIRWAY BILL</div>
              <div className="mono" style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: 2 }}>
                {shipment.tracking_code}
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 2 }}>
                Emitida: {formatShortTime(shipment.created_at)} · Nodo AWS{" "}
                <span className="mono">
                  {shipment.served_by_node} ({shipment.served_by_az})
                </span>
              </div>
            </div>
            <span className={`badge ${statusMeta.badge}`}>{statusMeta.label}</span>
          </div>

          <div className="airway-body">
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <div className="spec-label">Corredor Aéreo</div>
                <div style={{ fontWeight: 700, fontSize: "0.94rem", marginTop: 2 }}>
                  {shipment.origin_hub_name} → {shipment.dest_hub_name}
                </div>
                <div
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--text-secondary)",
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    marginTop: 2,
                  }}
                >
                  <MapPin size={13} />
                  <span>{shipment.dest_address}</span>
                </div>
              </div>

              <div className="field-grid-2">
                <div>
                  <div className="spec-label">Remitente</div>
                  <div style={{ fontWeight: 600, fontSize: "0.86rem" }}>
                    {shipment.sender_name}
                  </div>
                </div>
                <div>
                  <div className="spec-label">Destinatario</div>
                  <div style={{ fontWeight: 600, fontSize: "0.86rem" }}>
                    {shipment.recipient_name}
                  </div>
                  <div className="mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                    {shipment.recipient_phone}
                  </div>
                </div>
              </div>

              <div className="specs-mini">
                <div className="spec-cell">
                  <span className="spec-label">Dron Asignado</span>
                  <span className="spec-val mono">{shipment.drone_id}</span>
                </div>
                <div className="spec-cell">
                  <span className="spec-label">Peso / Dist.</span>
                  <span className="spec-val mono">
                    {shipment.weight_kg} kg · {shipment.distance_km} km
                  </span>
                </div>
                <div className="spec-cell">
                  <span className="spec-label">Total</span>
                  <span className="spec-val mono">{formatCOP(shipment.price_cop)}</span>
                </div>
              </div>

              <div className="pin-box">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <ShieldCheck size={18} color="var(--accent)" />
                  <div>
                    <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--accent)" }}>
                      PIN Seguro de Liberación de Carga
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                      El destinatario ingresa este código al aterrizar el dron
                    </div>
                  </div>
                </div>
                <span className="mono" style={{ fontSize: "1.25rem", fontWeight: 800, letterSpacing: "0.14em" }}>
                  {shipment.delivery_pin}
                </span>
              </div>
            </div>

            <div className="qr-box">
              {qrUrl ? (
                <img src={qrUrl} alt={`Código QR de guía ${shipment.tracking_code}`} />
              ) : (
                <div style={{ height: 148, display: "grid", placeItems: "center" }}>
                  Generando QR...
                </div>
              )}
              <div className="qr-caption">Escanea para rastreo vivo</div>
            </div>
          </div>
        </div>

        <div
          className="no-print"
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 18,
            flexWrap: "wrap",
          }}
        >
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={15} />
            <span>Imprimir Guía</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onGoToMap?.(shipment.tracking_code);
            }}
          >
            <Navigation size={15} />
            <span>Ver Vuelo en Mapa Vivo</span>
          </button>
        </div>
      </div>
    </div>
  );
}
