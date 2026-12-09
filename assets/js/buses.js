// Rendu des bus sur la carte : markers par ligne, popups détaillées, focus/recherche.

import { state, visibleVehicles } from "./store.js";
import { getMap, getLayers } from "./maps.js";
import { getNextDelayForTrip, formatDelay } from "./eta.js";

const STATUS_FR = {
  IN_TRANSIT_TO: "En transit",
  STOPPED_AT: "À l'arrêt",
  AT_STOP: "À l'arrêt",
  INCOMING_AT: "En approche",
  INCOMMING_AT: "En approche",
  UNKNOWN: "Non renseigné",
  REPLACED: "Véhicule remplacé",
};

const markersById = new Map(); // busId -> marker Leaflet
const vehiclesById = new Map(); // busId -> entité véhicule
const missingIcons = new Set(); // routeIds sans image (fallback déjà vérifié)
let baseUrl = "";
let openBusId = null;

export function initBuses(base) {
  baseUrl = base;
}

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function routeIconUrl(routeId) {
  return `${baseUrl}/assets/img/${encodeURIComponent(routeId)}.png`;
}

function makeIcon(url, fallbackUrl) {
  return L.icon({
    iconUrl: url,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15],
  });
}

function busPopupHtml(vehicle) {
  const v = vehicle.vehicle ?? {};
  const trip = v.trip ?? {};
  const pos = v.position ?? {};
  const route = trip.routeId ?? "Non attribué";
  const label = v.vehicle?.label ?? vehicle.id;
  const speed =
    pos.speed != null ? `${Math.floor(pos.speed * 3.6)} km/h` : "Inconnue";
  const status = STATUS_FR[v.currentStatus] ?? "Non renseigné";
  const stopName = v.stopId
    ? state.stopsById.get(String(v.stopId))?.name ?? `Arrêt ${v.stopId}`
    : "—";
  const ageSec = Math.max(
    0,
    Math.floor(Date.now() / 1000) - Number(v.timestamp ?? 0)
  );
  const ageText =
    ageSec < 60
      ? `il y a ${ageSec} s`
      : `${Math.floor(ageSec / 60)} min ${ageSec % 60} s`;
  const delaySec = trip.tripId ? getNextDelayForTrip(trip.tripId) : null;

  return (
    `<b>Bus ${escapeHtml(label)}</b> — Ligne <b>${escapeHtml(route)}</b><br>` +
    `Vitesse : ${escapeHtml(speed)}<br>` +
    `Statut : ${escapeHtml(status)}<br>` +
    `Prochain arrêt : ${escapeHtml(stopName)}<br>` +
    `${escapeHtml(formatDelay(delaySec))}<br>` +
    `<span class="popup-hint">Position : ${escapeHtml(ageText)}</span>`
  );
}

/** (Re)dessine tous les bus visibles selon les filtres actifs. Retourne le nombre affiché. */
export function renderBuses() {
  const { buses } = getLayers();
  buses.clearLayers();
  markersById.clear();
  vehiclesById.clear();

  const vehicles = visibleVehicles();
  const defaultIconUrl = `${baseUrl}/assets/img/bus_icon.png`;

  for (const vehicle of vehicles) {
    const pos = vehicle.vehicle.position;
    const routeId = vehicle.vehicle.trip?.routeId ?? null;

    let iconUrl = defaultIconUrl;
    if (routeId && !missingIcons.has(routeId)) {
      iconUrl = routeIconUrl(routeId);
    }

    const marker = L.marker([pos.latitude, pos.longitude], {
      icon: makeIcon(iconUrl, defaultIconUrl),
      title: `Bus ${vehicle.vehicle?.vehicle?.label ?? vehicle.id}`,
    })
      .bindPopup(busPopupHtml(vehicle))
      .addTo(buses);

    if (routeId && iconUrl !== defaultIconUrl) {
      // Fallback si l'image de la ligne n'existe pas
      const img = new Image();
      img.onerror = () => {
        missingIcons.add(routeId);
        marker.setIcon(makeIcon(defaultIconUrl, defaultIconUrl));
      };
      img.src = iconUrl;
    }

    marker.on("click", () => {
      openBusId = String(vehicle.id);
    });

    markersById.set(String(vehicle.id), marker);
    vehiclesById.set(String(vehicle.id), vehicle);
  }

  return vehicles.length;
}

/** Centre la carte sur un bus et ouvre sa popup. Retourne true si trouvé. */
export function focusBus(busId) {
  const marker = markersById.get(String(busId));
  if (!marker) return false;
  const map = getMap();
  map.setView(marker.getLatLng(), Math.max(map.getZoom(), 16), {
    animate: true,
  });
  marker.openPopup();
  openBusId = String(busId);
  return true;
}

/** Rafraîchit le contenu de la popup ouverte (âge de la position, retard). */
export function refreshOpenPopup() {
  if (!openBusId) return;
  const marker = markersById.get(openBusId);
  const vehicle = vehiclesById.get(openBusId);
  if (!marker || !vehicle || !marker.isPopupOpen()) return;
  marker.setPopupContent(busPopupHtml(vehicle));
}