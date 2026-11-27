import { useState } from "react";
import { Cloud, ShieldCheck, Zap } from "lucide-react";
import { fetchHealth } from "../services/api";

export default function CloudMonitorView({ meta, onLatestNode }) {
  const [logs, setLogs] = useState([]);
  const [running, setRunning] = useState(false);

  async function runAlbTest() {
    setRunning(true);
    setLogs([]);
    const out = [];
    for (let i = 1; i <= 6; i += 1) {
      try {
        const data = await fetchHealth();
        out.push({
          index: i,
          ok: true,
          node: data.node,
          az: data.availability_zone,
          container: data.container_id,
          version: data.version,
        });
        onLatestNode(data);
      } catch (err) {
        out.push({ index: i, ok: false, error: err.message });
      }
      setLogs([...out]);
    }
    setRunning(false);
  }

  const counts = logs.reduce((acc, row) => {
    if (row.ok) {
      const k = `${row.node} (${row.az})`;
      acc[k] = (acc[k] || 0) + 1;
    }
    return acc;
  }, {});

  return (
    <div>
      <section className="cloud-metrics">
        <article className="cloud-metric-card">
          <div className="cloud-metric-label">Nodo EC2 activo</div>
          <div className="cloud-metric-value">{meta?.node || "..."}</div>
        </article>
        <article className="cloud-metric-card">
          <div className="cloud-metric-label">Availability Zone</div>
          <div className="cloud-metric-value">{meta?.availability_zone || "..."}</div>
        </article>
        <article className="cloud-metric-card">
          <div className="cloud-metric-label">Contenedor Docker</div>
          <div className="cloud-metric-value">{meta?.container_id || "..."}</div>
        </article>
        <article className="cloud-metric-card">
          <div className="cloud-metric-label">Entorno / Versión</div>
          <div className="cloud-metric-value">
            {meta ? `${meta.environment} · v${meta.version}` : "..."}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Cloud size={18} />
            <span>Prueba de Balanceo Multi-AZ detrás del Application Load Balancer</span>
          </h2>
          <button
            type="button"
            data-air-clickable="true"
            className="btn btn-holo"
            onClick={runAlbTest}
            disabled={running}
          >
            <Zap size={15} />
            <span>{running ? "Consultando /health..." : "Probar 6 peticiones al ALB"}</span>
          </button>
        </div>

        <p className="item-desc">
          Envía 6 peticiones consecutivas a <code>/health</code> a través del ALB en AWS (<code>us-east-2</code>) para comprobar el balanceo activo entre <code>us-east-2a</code> y <code>us-east-2b</code> o la continuidad durante un failover.
        </p>

        {Object.keys(counts).length > 0 && (
          <div className="az-summary">
            {Object.entries(counts).map(([label, total]) => (
              <span className="tag tag-info" key={label}>
                {label}: {total} req
              </span>
            ))}
          </div>
        )}

        <div className="lb-log">
          {logs.length === 0
            ? "Presiona «Probar 6 peticiones al ALB» para auditar el balanceo Multi-AZ en vivo."
            : logs
                .map((row) =>
                  row.ok
                    ? `[#${row.index}] HTTP 200 -> Nodo: ${row.node} | AZ: ${row.az} | Contenedor: ${row.container} | v${row.version}`
                    : `[#${row.index}] ERROR -> ${row.error}`
                )
                .join("\n")}
        </div>

        <div className="panel-header" style={{ marginTop: "18px", marginBottom: "6px" }}>
          <h3 className="panel-title">
            <ShieldCheck size={17} />
            <span>Postura de Seguridad Aplicada (Terraform + Ansible)</span>
          </h3>
        </div>

        <div className="security-grid">
          <div className="sec-card">
            <strong>Security Groups Encadenados</strong>
            Puerto 8000 en EC2 accesible únicamente desde el Security Group del ALB; SSH restringido a /32.
          </div>
          <div className="sec-card">
            <strong>Hardening Linux (SSH + UFW + Fail2ban)</strong>
            Sin root ni contraseñas en OpenSSH (sshd -t), firewall UFW denegando por defecto y jail sshd activa.
          </div>
          <div className="sec-card">
            <strong>Docker Multi-Stage Endurecido</strong>
            Usuario no-root appuser (UID 10001), cap_drop ALL, no-new-privileges y reinicio unless-stopped.
          </div>
          <div className="sec-card">
            <strong>IAM Mínimo Privilegio + IMDSv2</strong>
            Rol SSM + DescribeTags sin permisos de administrador, IMDSv2 obligatorio y volúmenes EBS cifrados.
          </div>
        </div>
      </section>
    </div>
  );
}
