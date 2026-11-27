import { useCallback, useEffect, useState } from "react";
import HeroBanner from "./components/HeroBanner";
import IncidentForm from "./components/IncidentForm";
import IncidentList from "./components/IncidentList";
import LoadBalancerTester from "./components/LoadBalancerTester";
import NodeMetrics from "./components/NodeMetrics";
import { fetchIncidents } from "./services/api";

export default function App() {
  const [meta, setMeta] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchIncidents();
      setMeta(data.served_by);
      setIncidents(data.incidents);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const themeClass = meta?.availability_zone?.endsWith("b")
    ? "theme-az-b"
    : "theme-az-a";

  return (
    <div className={`app-shell ${themeClass}`}>
      <div className="container">
        <HeroBanner meta={meta} loading={loading} onRefresh={loadData} />
        <NodeMetrics meta={meta} />
        <LoadBalancerTester onLatestNode={setMeta} />

        <div className="two-col">
          <IncidentForm onCreated={loadData} />
          <IncidentList incidents={incidents} onRefresh={loadData} />
        </div>

        <footer className="app-footer">
          Stack: <code>React 19 + Vite</code> (Frontend) · <code>Flask + Gunicorn</code> (API REST) · Health Check ALB: <code>/health</code>
        </footer>
      </div>
    </div>
  );
}
