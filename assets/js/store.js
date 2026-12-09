// État central partagé — source de vérité unique des données et filtres.

export const state = {
  vehicles: [], // entités GTFS-RT VehiclePosition
  tripUpdates: [], // entités GTFS-RT TripUpdate (retards / horaires)
  vehicleByTripId: new Map(), // tripId -> entité véhicule
  stopsById: new Map(), // stopId -> { name, lat, lng }
  stopLayerVisible: false, // masqué par défaut, activé via le bouton « Arrêts »
  selectedStopId: null,
  activeRoutes: new Set(), // vide = toutes les lignes
  searchQuery: "",
  lastUpdated: null, // ms du dernier chargement de données réussi
};

export function setFeeds(vehiclesJson, delaysJson) {
  state.vehicles = vehiclesJson?.content?.entity ?? [];
  state.tripUpdates = delaysJson?.content?.entity ?? [];

  state.vehicleByTripId = new Map();
  for (const v of state.vehicles) {
    const tripId = v.vehicle?.trip?.tripId;
    if (tripId) state.vehicleByTripId.set(tripId, v);
  }

  state.lastUpdated = Date.now();
}

/** Liste des lignes présentes dans les données, triée, avec le nombre de bus. */
export function allRoutes() {
  const counts = new Map();
  for (const v of state.vehicles) {
    const route = v.vehicle?.trip?.routeId;
    if (route) counts.set(route, (counts.get(route) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) =>
    a[0].localeCompare(b[0], "fr", { numeric: true })
  );
}

/** Véhicules respectant les filtres actifs (lignes + recherche) et avec position valide. */
export function visibleVehicles() {
  const query = state.searchQuery.trim().toLowerCase();
  return state.vehicles.filter((v) => {
    const route = v.vehicle?.trip?.routeId;
    if (state.activeRoutes.size > 0 && (!route || !state.activeRoutes.has(route)))
      return false;
    if (query) {
      const label = String(v.vehicle?.vehicle?.label ?? v.id ?? "").toLowerCase();
      const routeText = String(route ?? "").toLowerCase();
      if (!label.includes(query) && !routeText.includes(query)) return false;
    }
    const pos = v.vehicle?.position;
    return Boolean(pos && pos.latitude && pos.longitude);
  });
}