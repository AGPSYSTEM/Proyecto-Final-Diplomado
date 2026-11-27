export default function NodeMetrics({ meta }) {
  return (
    <section className="grid-metrics" aria-label="Métricas del nodo actual">
      <article className="card">
        <div className="metric-label">Nodo EC2 que respondió</div>
        <div className="metric-value highlight">{meta?.node || "..."}</div>
      </article>
      <article className="card">
        <div className="metric-label">Availability Zone</div>
        <div className="metric-value highlight">{meta?.availability_zone || "..."}</div>
      </article>
      <article className="card">
        <div className="metric-label">Contenedor Docker</div>
        <div className="metric-value">{meta?.container_id || "..."}</div>
      </article>
      <article className="card">
        <div className="metric-label">Entorno / Versión</div>
        <div className="metric-value">
          {meta ? `${meta.environment} · v${meta.version}` : "..."}
        </div>
      </article>
    </section>
  );
}
