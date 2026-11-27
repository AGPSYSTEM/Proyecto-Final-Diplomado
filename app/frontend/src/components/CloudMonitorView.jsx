import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Cloud,
  Database,
  Lock,
  RefreshCw,
  Server,
  Shield,
} from "lucide-react";
import { api } from "../services/api";

export default function CloudMonitorView({ cloudInfo, onRefreshInfo }) {
  const [probes, setProbes] = useState([]);
  const [probing, setProbing] = useState(false);

  async function runLoadBalancerTest() {
    setProbing(true);
    const results = [];
    for (let i = 1; i <= 10; i += 1) {
      const start = performance.now();
      try {
        const res = await api.getHealth();
        results.push({
          seq: i,
          node: res.node,
          az: res.availability_zone,
          ms: Math.round(performance.now() - start),
          ok: true,
        });
      } catch {
        results.push({ seq: i, node: "error", az: "—", ms: 0, ok: false });
      }
    }
    setProbes(results);
    setProbing(false);
    onRefreshInfo?.();
  }

  const azACount = probes.filter((p) => p.az?.endsWith("a")).length;
  const azBCount = probes.filter((p) => p.az?.endsWith("b")).length;
  const totalProbes = probes.length || 1;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">
            <Cloud size={14} />
            <span>Arquitectura Cloud Producción · AWS us-east-2</span>
          </div>
          <h1 className="page-title">Observabilidad Multi-AZ &amp; Seguridad DevOps</h1>
          <p className="page-subtitle">
            Verifica en vivo cómo el Application Load Balancer distribuye el tráfico entre nodos EC2
            independientes provisionados con Terraform y endurecidos con Ansible + Docker.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={runLoadBalancerTest}
          disabled={probing}
        >
          <RefreshCw size={15} />
          <span>{probing ? "Ejecutando 10 peticiones..." : "Probar Balanceo ALB (10x)"}</span>
        </button>
      </div>

      {/* Node Telemetry KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Instancia EC2 Actual</span>
            <div className="kpi-icon indigo">
              <Server size={17} />
            </div>
          </div>
          <div className="kpi-value mono">{cloudInfo?.node || "—"}</div>
          <div className="kpi-foot">Ubuntu 24.04 LTS · Docker multi-stage</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Availability Zone</span>
            <div className="kpi-icon emerald">
              <Cloud size={17} />
            </div>
          </div>
          <div className="kpi-value mono">{cloudInfo?.availability_zone || "—"}</div>
          <div className="kpi-foot">Alta disponibilidad activa Multi-AZ</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Motor de Persistencia</span>
            <div className="kpi-icon sky">
              <Database size={17} />
            </div>
          </div>
          <div className="kpi-value" style={{ fontSize: "1.2rem" }}>
            {cloudInfo?.db_engine || "SQLite 3 WAL"}
          </div>
          <div className="kpi-foot mono">{cloudInfo?.db_path || "/data/aeropulse.db"}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Versión / Uptime</span>
            <div className="kpi-icon amber">
              <Activity size={17} />
            </div>
          </div>
          <div className="kpi-value mono">v{cloudInfo?.app_version || "4.0.0"}</div>
          <div className="kpi-foot mono">
            Activo hace {Math.round(cloudInfo?.uptime_seconds || 0)} s
          </div>
        </div>
      </div>

      {/* Live ALB Round-Robin Proof */}
      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2 className="card-title">
            <Activity size={18} color="var(--accent)" />
            <span>Verificador en Vivo de Balanceo Round-Robin (ALB → Target Group :8000)</span>
          </h2>
          <span className="badge badge-emerald">Health Check /health HTTP 200</span>
        </div>

        <p style={{ margin: "0 0 12px", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
          Pulsa <strong>Probar Balanceo ALB (10x)</strong> para enviar 10 solicitudes consecutivas
          sin caché contra <code>/health</code> y confirmar la alternancia real entre{" "}
          <span className="mono">ec2-web-1 (us-east-2a)</span> y{" "}
          <span className="mono">ec2-web-2 (us-east-2b)</span>.
        </p>

        {probes.length > 0 && (
          <>
            <div className="az-bars">
              <div className="az-bar-card">
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "0.84rem", marginBottom: 6 }}>
                  <span className="mono">us-east-2a (ec2-web-1)</span>
                  <span className="mono" style={{ color: "var(--accent)" }}>
                    {azACount} / {probes.length} ({Math.round((azACount / totalProbes) * 100)}%)
                  </span>
                </div>
                <div className="battery-bar">
                  <div
                    className="battery-fill"
                    style={{ width: `${(azACount / totalProbes) * 100}%`, background: "var(--accent)" }}
                  />
                </div>
              </div>

              <div className="az-bar-card">
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "0.84rem", marginBottom: 6 }}>
                  <span className="mono">us-east-2b (ec2-web-2)</span>
                  <span className="mono" style={{ color: "var(--emerald)" }}>
                    {azBCount} / {probes.length} ({Math.round((azBCount / totalProbes) * 100)}%)
                  </span>
                </div>
                <div className="battery-bar">
                  <div
                    className="battery-fill"
                    style={{ width: `${(azBCount / totalProbes) * 100}%`, background: "var(--emerald)" }}
                  />
                </div>
              </div>
            </div>

            <div className="probe-log">
              {probes.map((p) => (
                <div key={p.seq} className="probe-chip">
                  <span className="mono" style={{ fontWeight: 800, color: p.az?.endsWith("a") ? "var(--accent)" : "var(--emerald)" }}>
                    #{p.seq} · {p.node}
                  </span>
                  <span className="mono" style={{ color: "var(--text-muted)" }}>
                    {p.az} · {p.ms} ms
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Hardening & Architecture Compliance */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">
            <Shield size={18} color="var(--emerald)" />
            <span>Controles de Hardening Linux, Red y Contenedor</span>
          </h2>
          <span className="badge badge-indigo">Ansible Idempotente</span>
        </div>

        <div className="fleet-grid">
          {[
            {
              title: "Aislamiento de Red (AWS SG + UFW)",
              desc: "El puerto 8000 solo acepta tráfico desde el Security Group del ALB y la CIDR interna de la VPC. Acceso directo externo bloqueado.",
            },
            {
              title: "Hardening SSH + Fail2ban",
              desc: "PermitRootLogin no, PasswordAuthentication no, SSH restringido a IP administrativa /32 y jail sshd de Fail2ban activo.",
            },
            {
              title: "Contenedor Endurecido (No-Root)",
              desc: "Build multi-stage Node 22 → Python 3.12-slim ejecutado como appuser (UID 10001), cap_drop ALL y no-new-privileges.",
            },
          ].map((item) => (
            <div key={item.title} className="az-bar-card">
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: "0.88rem", marginBottom: 6 }}>
                <CheckCircle2 size={16} color="var(--emerald)" />
                <span>{item.title}</span>
              </div>
              <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 14,
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: "0.78rem",
            color: "var(--text-muted)",
          }}
        >
          <Lock size={14} />
          <span>
            Provisionado con Terraform (29 recursos en AWS us-east-2) · Volúmenes EBS GP3 cifrados · IMDSv2 obligatorio.
          </span>
        </div>
      </section>
    </div>
  );
}
