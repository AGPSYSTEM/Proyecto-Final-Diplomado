export default function HeroBanner({ meta, loading, onRefresh }) {
  return (
    <header className="hero">
      <div>
        <h1 className="hero-title">
          {meta ? `${meta.service} · Alta Disponibilidad AWS` : "ESUMER OpsHub · Alta Disponibilidad AWS"}
        </h1>
        <p className="hero-subtitle">
          Frontend React + Vite y API Flask en contenedor Docker multi-stage, provisionado con Terraform y Ansible detrás de un ALB Multi-AZ.
        </p>
      </div>
      <div className="hero-actions">
        <div className="az-pill">
          <span className="status-dot" />
          <span>
            {meta ? `${meta.node} · ${meta.availability_zone}` : "Conectando con el ALB..."}
          </span>
        </div>
        <button
          className="btn btn-hero"
          type="button"
          onClick={onRefresh}
          disabled={loading}
        >
          {loading ? "Consultando..." : "Consultar nodo"}
        </button>
      </div>
    </header>
  );
}
