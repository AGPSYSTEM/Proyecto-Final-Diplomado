export async function fetchNodeInfo() {
  const res = await fetch("/api/info", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar /api/info`);
  }
  return res.json();
}

export async function fetchIncidents() {
  const res = await fetch("/api/incidents", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar /api/incidents`);
  }
  return res.json();
}

export async function createIncident(payload) {
  const res = await fetch("/api/incidents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function updateIncidentStatus(id, status) {
  const res = await fetch(`/api/incidents/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al actualizar incidente #${id}`);
  }
  return res.json();
}

export async function deleteIncident(id) {
  const res = await fetch(`/api/incidents/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al eliminar incidente #${id}`);
  }
  return res.json();
}
