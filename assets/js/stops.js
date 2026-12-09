// Couche des arrêts : chargement du GeoJSON statique, sélection d'un arrêt, visibilité.

import { state } from "./store.js";
import { getMap, getLayers } from "./maps.js";

const markerByStopId = new Map();
let selectedStopMarker = null;

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

const BASE_STYLE = {
  radius: 5,
  fillColor: "#ef4444",
  color: "#0f172a",
  weight: 1,
  opacity: 0.9,
  fillOpacity: 0.55,
};

const SELECTED_STYLE = {
  radius: 8,
  fillColor: "#38bdf8",
  color: "#e2e8f0",
  weight: 2,
  opacity: 1,
  fillOpacity: 0.85,
};

/**
 * Charge assets/json/stop.geoJson, remplit state.stopsById et ajoute la couche.
 * @param {string} baseUrl préfixe de l'application (sous-déploiement possible)
 * @param {(stopId: string) => void} onSelectStop callback déclenché au clic sur un arrêt
 */
export async function loadStopData(baseUrl, onSelectStop) {
  const { stops } = getLayers();
  try {
    const response = await fetch(`${baseUrl}/assets/json/stop.geoJson`, {
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const geoJsonData = await response.json();

    geoJsonData.features.forEach((feature) => {
      const id = String(feature.properties.id);
      const coords = feature.geometry?.coordinates;
      state.stopsById.set(id, {
        name: feature.properties.name || `Arrêt ${feature.properties.code ?? id}`,
        lat: coords ? coords[1] : null,
        lng: coords ? coords[0] : null,
      });
    });

    L.geoJSON(geoJsonData, {
      pointToLayer: (feature, latlng) =>
        L.circleMarker(latlng, { ...BASE_STYLE }),
      onEachFeature: (feature, layer) => {
        const id = String(feature.properties.id);
        const stopName = state.stopsById.get(id)?.name ?? id;
        layer.bindPopup(
          `<b>Arrêt :</b> ${escapeHtml(stopName)}<br><span class="popup-hint">Cliquez pour voir les prochains bus</span>`
        );
        layer.on("click", () => onSelectStop(id));
        markerByStopId.set(id, layer);
      },
    }).addTo(stops);
  } catch (err) {
    console.error("Erreur de chargement des arrêts :", err);
    throw err;
  }
}

/** Met en surbrillance l'arrêt sélectionné (null pour tout désélectionner). */
export function setSelectedStop(stopId) {
  if (selectedStopMarker) selectedStopMarker.setStyle(BASE_STYLE);
  selectedStopMarker = stopId ? markerByStopId.get(String(stopId)) ?? null : null;
  if (selectedStopMarker) selectedStopMarker.setStyle(SELECTED_STYLE);
}

/** Bascule l'affichage des arrêts. Retourne la nouvel état (visible ou non). */
export function toggleStops() {
  const map = getMap();
  const { stops } = getLayers();
  state.stopLayerVisible = !state.stopLayerVisible;
  if (state.stopLayerVisible) {
    map.addLayer(stops);
  } else {
    map.removeLayer(stops);
  }
  return state.stopLayerVisible;
}