export async function fetchNodeInfo() {
  const res = await fetch("/api/info", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} al consultar /api/info`);
  return res.json();
}

export async function fetchHealth() {
  const res = await fetch("/health", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} al consultar /health`);
  return res.json();
}

export async function fetchRobots() {
  const res = await fetch("/api/robots", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} al consultar /api/robots`);
  return res.json();
}

export async function createRobot(payload) {
  const res = await fetch("/api/robots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function updateRobot(id, payload) {
  const res = await fetch(`/api/robots/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function calibrateRobotModule(robotId, moduleKey, payload) {
  const res = await fetch(`/api/robots/${robotId}/modules/${moduleKey}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function deleteRobot(id) {
  const res = await fetch(`/api/robots/${id}`, { method: "DELETE" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function fetchDiagnostics() {
  const res = await fetch("/api/diagnostics", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} al consultar /api/diagnostics`);
  return res.json();
}

export async function createDiagnostic(payload) {
  const res = await fetch("/api/diagnostics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function updateDiagnosticStatus(id, status) {
  const res = await fetch(`/api/diagnostics/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function deleteDiagnostic(id) {
  const res = await fetch(`/api/diagnostics/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
