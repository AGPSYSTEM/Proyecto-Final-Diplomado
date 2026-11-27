export function formatCOP(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(num);
}

export const SHIPMENT_STATUS_META = {
  created: { label: "Guía Creada", badge: "badge-neutral", step: 0 },
  boarding: { label: "Cargando Dron", badge: "badge-amber", step: 1 },
  in_flight: { label: "En Vuelo", badge: "badge-indigo", step: 2 },
  landing: { label: "Aproximación", badge: "badge-sky", step: 3 },
  delivered: { label: "Entregado", badge: "badge-emerald", step: 4 },
  cancelled: { label: "Cancelado", badge: "badge-rose", step: -1 },
};

export const DRONE_STATUS_META = {
  available: { label: "Disponible", badge: "badge-emerald" },
  in_flight: { label: "En Vuelo", badge: "badge-indigo" },
  charging: { label: "Recargando", badge: "badge-amber" },
  maintenance: { label: "Mantenimiento", badge: "badge-rose" },
};

export function formatShortTime(isoStr) {
  if (!isoStr) return "—";
  try {
    const d = new Date(isoStr);
    return d.toLocaleString("es-CO", {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoStr;
  }
}
