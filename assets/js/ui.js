// Interface : horloge, notifications, puces de lignes, statistiques, panneau « prochains passages ».

import { state, allRoutes } from "./store.js";
import { getArrivalsAtStop, formatEta, formatDelay } from "./eta.js";

/* ===== Notifications ===== */

export function toast(message, type = "info", duration = 2500) {
  const wrap = document.getElementById("toast_wrap");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add("visible"));
  setTimeout(() => {
    el.classList.remove("visible");
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* ===== Horloge ===== */

export function startClock() {
  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("clock_date");
  const tick = () => {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString("fr-FR");
    dateEl.textContent = now.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  };
  tick();
  setInterval(tick, 1000);
}

/* ===== Puces de lignes ===== */

/**
 * Reconstruit les puces de lignes.
 * @param {() => void} onChange appelé après chaque changement de filtre
 */
export function renderRouteChips(onChange) {
  const wrap = document.getElementById("route_chips");
  wrap.textContent = "";

  const routes = allRoutes();
  if (routes.length === 0) {
    const empty = document.createElement("span");
    empty.className = "empty";
    empty.textContent = "Aucune donnée de bus";
    wrap.appendChild(empty);
    return;
  }

  const allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = "chip" + (state.activeRoutes.size === 0 ? " active" : "");
  allChip.textContent = "Toutes";
  allChip.addEventListener("click", () => {
    state.activeRoutes.clear();
    renderRouteChips(onChange);
    onChange();
  });
  wrap.appendChild(allChip);

  for (const [routeId, count] of routes) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip" + (state.activeRoutes.has(routeId) ? " active" : "");
    chip.textContent = routeId;
    const countEl = document.createElement("span");
    countEl.className = "count";
    countEl.textContent = count;
    chip.appendChild(countEl);
    chip.addEventListener("click", () => {
      if (state.activeRoutes.has(routeId)) {
        state.activeRoutes.delete(routeId);
      } else {
        state.activeRoutes.add(routeId);
      }
      renderRouteChips(onChange);
      onChange();
    });
    wrap.appendChild(chip);
  }
}

/* ===== Statistiques ===== */

export function renderStats(shownCount) {
  const busesEl = document.getElementById("stat_buses");
  const updateEl = document.getElementById("stat_update");

  const total = state.vehicles.length;
  busesEl.textContent =
    total === 0 ? "Aucun bus" : `${shownCount} bus affichés / ${total} au total`;

  if (state.lastUpdated) {
    updateEl.textContent =
      "MAJ : " +
      new Date(state.lastUpdated).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
  } else {
    updateEl.textContent = "MAJ : jamais";
  }
}

/* ===== Panneau arrêt sélectionné ===== */

function routeColor(routeId) {
  // Couleur déterministe dérivée du nom de la ligne
  let hash = 0;
  for (const c of String(routeId)) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 62%, 42%)`;
}

function buildArrivalItem(arrival) {
  const li = document.createElement("li");
  li.className = "arrival";

  const badge = document.createElement("span");
  badge.className = "route-badge";
  badge.style.background = routeColor(arrival.routeId);
  badge.textContent = arrival.routeId;

  const eta = document.createElement("span");
  const diffSec = arrival.estimated - Math.floor(Date.now() / 1000);
  eta.className = "arrival-eta" + (diffSec <= 180 ? " soon" : "");
  eta.textContent = formatEta(arrival.estimated);

  const delay = document.createElement("span");
  delay.className =
    "arrival-delay" +
    (arrival.delaySec >= 60 ? " late" : arrival.delaySec <= -60 ? " early" : "");
  delay.textContent = formatDelay(arrival.delaySec);

  const meta = document.createElement("span");
  meta.className = "arrival-meta";
  const parts = [];
  if (arrival.vehicleLabel) parts.push(`Bus ${arrival.vehicleLabel}`);
  if (arrival.distanceM != null) {
    parts.push(
      arrival.distanceM >= 1000
        ? `${(arrival.distanceM / 1000).toFixed(1)} km`
        : `${arrival.distanceM} m`
    );
  }
  meta.textContent = parts.join(" · ");

  li.append(badge, eta, delay, meta);
  return li;
}

/** Affiche ou masque le panneau des prochains passages selon state.selectedStopId. */
export function renderStopPanel() {
  const panel = document.getElementById("stop_panel");
  const title = document.getElementById("stop_panel_title");
  const list = document.getElementById("stop_arrivals");

  if (!state.selectedStopId) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  const stop = state.stopsById.get(String(state.selectedStopId));
  title.textContent = stop?.name ?? `Arrêt ${state.selectedStopId}`;

  list.textContent = "";
  const arrivals = getArrivalsAtStop(state.selectedStopId, 8);
  if (arrivals.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "Aucun passage prévu (données en temps réel limitées)";
    list.appendChild(empty);
    return;
  }
  for (const arrival of arrivals) list.appendChild(buildArrivalItem(arrival));
}