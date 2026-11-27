const JSON_HEADERS = { "Content-Type": "application/json" };

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      ...(options.body ? JSON_HEADERS : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Error HTTP ${response.status}`);
  }
  return data;
}

export const api = {
  getHealth: () => requestJson("/health"),
  getInfo: () => requestJson("/api/info"),
  getHubs: () => requestJson("/api/hubs"),
  getDrones: () => requestJson("/api/drones"),
  createDrone: (payload) =>
    requestJson("/api/drones", { method: "POST", body: JSON.stringify(payload) }),
  updateDrone: (droneId, payload) =>
    requestJson(`/api/drones/${encodeURIComponent(droneId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getQuote: (payload) =>
    requestJson("/api/quote", { method: "POST", body: JSON.stringify(payload) }),
  getShipments: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== "all") qs.set("status", params.status);
    if (params.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson(`/api/shipments${suffix}`);
  },
  getShipment: (code) =>
    requestJson(`/api/shipments/${encodeURIComponent(code)}`),
  createShipment: (payload) =>
    requestJson("/api/shipments", { method: "POST", body: JSON.stringify(payload) }),
  updateShipment: (id, payload) =>
    requestJson(`/api/shipments/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteShipment: (id) =>
    requestJson(`/api/shipments/${id}`, { method: "DELETE" }),
};
