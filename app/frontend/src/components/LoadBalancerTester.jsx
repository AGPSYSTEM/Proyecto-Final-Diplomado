import { useState } from "react";
import { fetchNodeInfo } from "../services/api";

export default function LoadBalancerTester({ onLatestNode }) {
  const [logs, setLogs] = useState([]);
  const [running, setRunning] = useState(false);

  async function runBalanceCheck() {
    setRunning(true);
    setLogs([]);
    const results = [];

    for (let i = 1; i <= 6; i += 1) {
      try {
        const data = await fetchNodeInfo();
        results.push({
          index: i,
          ok: true,
          node: data.node,
          az: data.availability_zone,
          container: data.container_id,
        });
        onLatestNode(data);
      } catch (err) {
        results.push({ index: i, ok: false, error: err.message });
      }
      setLogs([...results]);
    }
    setRunning(false);
  }

  const counts = logs.reduce((acc, item) => {
    if (item.ok) {
      const key = `${item.node} (${item.az})`;
      acc[key] = (acc[key] || 0) + 1;
    }
    return acc;
  }, {});

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">Verificación en vivo del balanceo ALB</h2>
        <button
          className="btn btn-outline"
          type="button"
          onClick={runBalanceCheck}
          disabled={running}
        >
          {running ? "Probando..." : "Probar 6 peticiones al ALB"}
        </button>
      </div>
      <p className="helper-text">
        Envía 6 solicitudes consecutivas a <code>/api/info</code> mediante el Application Load Balancer para evidenciar la distribución entre ambas Availability Zones.
      </p>

      {Object.keys(counts).length > 0 && (
        <div className="az-summary">
          {Object.entries(counts).map(([label, total]) => (
            <span className="az-chip" key={label}>
              {label}: {total} req
            </span>
          ))}
        </div>
      )}

      <div className="lb-log">
        {logs.length === 0
          ? "Listo. Presiona «Probar 6 peticiones al ALB» para observar el balanceo en vivo."
          : logs
              .map((entry) =>
                entry.ok
                  ? `[#${entry.index}] HTTP 200 -> Nodo: ${entry.node} | AZ: ${entry.az} | Contenedor: ${entry.container}`
                  : `[#${entry.index}] Error -> ${entry.error}`
              )
              .join("\n")}
      </div>
    </section>
  );
}
