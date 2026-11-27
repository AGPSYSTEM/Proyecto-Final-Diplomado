import { useCallback, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "./services/api";
import Navbar from "./components/Navbar";
import AirspaceMapView from "./components/AirspaceMapView";
import ShipmentWizardView from "./components/ShipmentWizardView";
import TrackingView from "./components/TrackingView";
import FleetView from "./components/FleetView";
import CloudMonitorView from "./components/CloudMonitorView";
import AirwayBillModal from "./components/AirwayBillModal";

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("aeropulse-theme") || "light";
    } catch {
      return "light";
    }
  });

  const [activeTab, setActiveTab] = useState("map");
  const [cloudInfo, setCloudInfo] = useState(null);
  const [hubs, setHubs] = useState([]);
  const [drones, setDrones] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [focusedCode, setFocusedCode] = useState("");
  const [initialTrackQuery, setInitialTrackQuery] = useState("");
  const [modalShipment, setModalShipment] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("aeropulse-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Detectar escaneo de QR (?track=AP-2026-...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const track = params.get("track");
    if (track) {
      setInitialTrackQuery(track);
      setActiveTab("tracking");
    }
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(window.__aeropulseToastTimer);
    window.__aeropulseToastTimer = window.setTimeout(() => setToast(""), 3600);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [infoRes, hubsRes, dronesRes, shipRes] = await Promise.all([
        api.getInfo(),
        api.getHubs(),
        api.getDrones(),
        api.getShipments(),
      ]);
      setCloudInfo(infoRes);
      setHubs(hubsRes.hubs || []);
      setDrones(dronesRes.drones || []);
      setShipments(shipRes.shipments || []);
    } catch (err) {
      showToast(`Error sincronizando con la API: ${err.message}`);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateShipment(payload) {
    const res = await api.createShipment(payload);
    await loadAll();
    setModalShipment(res.shipment);
    showToast(`Dron ${res.shipment.drone_id} despachado · Guía ${res.shipment.tracking_code}`);
    return res.shipment;
  }

  async function handleQuickDispatch(preset) {
    const res = await api.createShipment(preset);
    await loadAll();
    showToast(`Despacho rápido lanzado: ${res.shipment.tracking_code} (${res.shipment.drone_id})`);
    return res.shipment;
  }

  async function handleAdvanceShipment(id) {
    try {
      const res = await api.updateShipment(id, { action: "advance" });
      await loadAll();
      showToast(`Guía ${res.shipment.tracking_code} actualizada a: ${res.shipment.status}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleCancelShipment(id) {
    try {
      const res = await api.updateShipment(id, { action: "cancel" });
      await loadAll();
      showToast(`Envío ${res.shipment.tracking_code} cancelado`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDeleteShipment(id) {
    try {
      await api.deleteShipment(id);
      await loadAll();
      showToast("Registro eliminado de la base de datos");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleRechargeDrone(droneId) {
    try {
      await api.updateDrone(droneId, { action: "recharge" });
      await loadAll();
      showToast(`Batería de ${droneId} recargada al 100%`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleToggleMaintenance(droneId) {
    try {
      await api.updateDrone(droneId, { action: "toggle_maintenance" });
      await loadAll();
      showToast(`Estado operativo de ${droneId} actualizado`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleCreateDrone(payload) {
    const res = await api.createDrone(payload);
    await loadAll();
    showToast(`Aeronave ${res.drone.id} incorporada a la flota`);
  }

  return (
    <>
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        cloudInfo={cloudInfo}
      />

      <main className="page-shell">
        {activeTab === "map" && (
          <AirspaceMapView
            hubs={hubs}
            drones={drones}
            shipments={shipments}
            cloudInfo={cloudInfo}
            focusedTrackingCode={focusedCode}
            onQuickDispatch={handleQuickDispatch}
            onAdvanceShipment={handleAdvanceShipment}
            onOpenAirwayBill={setModalShipment}
            onOpenWizard={() => setActiveTab("ship")}
          />
        )}

        {activeTab === "ship" && (
          <ShipmentWizardView
            hubs={hubs}
            onShipmentCreated={handleCreateShipment}
          />
        )}

        {activeTab === "tracking" && (
          <TrackingView
            shipments={shipments}
            initialQuery={initialTrackQuery}
            onAdvanceShipment={handleAdvanceShipment}
            onCancelShipment={handleCancelShipment}
            onDeleteShipment={handleDeleteShipment}
            onOpenAirwayBill={setModalShipment}
            onFocusOnMap={(code) => {
              setFocusedCode(code);
              setActiveTab("map");
            }}
          />
        )}

        {activeTab === "fleet" && (
          <FleetView
            drones={drones}
            hubs={hubs}
            onRechargeDrone={handleRechargeDrone}
            onToggleMaintenance={handleToggleMaintenance}
            onCreateDrone={handleCreateDrone}
          />
        )}

        {activeTab === "cloud" && (
          <CloudMonitorView cloudInfo={cloudInfo} onRefreshInfo={loadAll} />
        )}
      </main>

      <AirwayBillModal
        shipment={modalShipment}
        onClose={() => setModalShipment(null)}
        onGoToMap={(code) => {
          setFocusedCode(code);
          setActiveTab("map");
        }}
      />

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={16} color="var(--emerald)" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
