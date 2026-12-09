// Calcul des prochains passages à un arrêt + utilitaires de retard/distance.

import { state } from "./store.js";

const nowSeconds = () => Math.floor(Date.now() / 1000);

/**
 * Bus à venir pour un arrêt donné (à partir des trip updates).
 * Retourne jusqu'à `limit` passages triés par heure d'arrivée estimée.
 */
export function getArrivalsAtStop(stopId, limit = 8) {
  const now = nowSeconds();
  const arrivals = [];

  for (const entity of state.tripUpdates) {
    const updates = entity.tripUpdate;
    if (!updates?.stopTimeUpdate || !Array.isArray(updates.stopTimeUpdate)) continue;

    const tripId = updates.trip?.tripId ?? entity.id;
    const vehicle = state.vehicleByTripId.get(tripId);

    for (const stopTime of updates.stopTimeUpdate) {
      if (String(stopTime.stopId) !== String(stopId)) continue;
      const arrival = stopTime.arrival ?? stopTime.departure;
      if (!arrival?.time) continue;

      const estimated = Number(arrival.time) + Number(arrival.delay ?? 0);
      if (estimated < now - 60) continue; // déjà passé

      arrivals.push({
        routeId: updates.trip?.routeId ?? "?",
        estimated,
        delaySec: Number(arrival.delay ?? 0),
        vehicleLabel: vehicle?.vehicle?.label ?? updates.vehicle?.label ?? null,
        distanceM:
          vehicle?.position && state.stopsById.get(String(stopId))
            ? distanceMeters(
                vehicle.position.latitude,
                vehicle.position.longitude,
                state.stopsById.get(String(stopId)).lat,
                state.stopsById.get(String(stopId)).lng
              )
            : null,
      });
    }
  }

  arrivals.sort((a, b) => a.estimated - b.estimated);
  return arrivals.slice(0, limit);
}

/** Retard (secondes) du prochain arrêt à passer pour un trip, ou null. */
export function getNextDelayForTrip(tripId) {
  const now = nowSeconds();
  for (const entity of state.tripUpdates) {
    const updates = entity.tripUpdate;
    if (!updates) continue;
    if ((updates.trip?.tripId ?? entity.id) !== tripId) continue;
    const stops = (updates.stopTimeUpdate ?? []).filter(
      (s) => s.arrival?.time && Number(s.arrival.time) + Number(s.arrival.delay ?? 0) >= now - 60
    );
    if (stops.length === 0) return null;
    return Number(stops[0].arrival.delay ?? 0);
  }
  return null;
}

/** Distance à vol d'oiseau en mètres (haversine). */
export function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** Texte lisible pour un retard en secondes. */
export function formatDelay(delaySec) {
  if (delaySec === null || delaySec === undefined) {
    return "Retard : inconnu";
  }
  const abs = Math.abs(delaySec);
  const min = Math.floor(abs / 60);
  const sec = abs % 60;
  const value = min > 0 ? `${min} min ${sec} s` : `${sec} s`;
  if (delaySec >= 30) return `Retard : +${value}`;
  if (delaySec <= -30) return `Avance : ${value}`;
  return `À l'heure (${value})`;
}

/** Heure d'arrivée estimée formatée : "dans X min" ou "14:32". */
export function formatEta(estimatedTs) {
  const diffSec = estimatedTs - nowSeconds();
  if (diffSec <= 0) return "En approche";
  if (diffSec < 90) return "Dans ~1 min";
  const time = new Date(estimatedTs * 1000).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `Dans ${Math.round(diffSec / 60)} min · ${time}`;
}