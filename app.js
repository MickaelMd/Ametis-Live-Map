// Point d'entrée frontend : initialization, rafraîchissement, filtres, raccourcis.

import { getMap } from "./assets/js/maps.js";
import { state, setFeeds, visibleVehicles } from "./assets/js/store.js";
import { loadStopData, toggleStops, setSelectedStop } from "./assets/js/stops.js";
import { initBuses, renderBuses, focusBus, refreshOpenPopup } from "./assets/js/buses.js";
import {
  startClock,
  toast,
  renderRouteChips,
  renderStats,
  renderStopPanel,
} from "./assets/js/ui.js";

// Support du sous-déploiement (ex. /mon-chemin/) comme dans l'ancienne version.
const getBaseURL = () => {
  const path = window.location.pathname;
  const match = path.match(/^\/([a-zA-Z0-9_-]+)(\/|$)/);
  return match ? `/${match[1]}` : "";
};

const BASE_URL = getBaseURL();
const AUTO_REFRESH_MS = 30 * 1000;
let autoRefreshTimer = null;
let isRefreshing = false;

/* ===== Chargement des données ===== */

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status} sur ${url}`);
  return response.json();
}

/** Charge les JSON locaux (dernier état scrapé). Retourne true si au moins un feed est valide. */
async function loadLocalFeeds() {
  const [busResult, delayResult] = await Promise.allSettled([
    fetchJson(`${BASE_URL}/assets/json/scrapedData.json`),
    fetchJson(`${BASE_URL}/assets/json/scrapedDelays.json`),
  ]);

  const buses = busResult.status === "fulfilled" ? busResult.value : null;
  const delays = delayResult.status === "fulfilled" ? delayResult.value : null;

  if (!buses?.content?.entity && !delays?.content?.entity) {
    if (busResult.status === "rejected") console.error(busResult.reason);
    if (delayResult.status === "rejected") console.error(delayResult.reason);
    return false;
  }
  setFeeds(buses, delays);
  return true;
}

/** Déclenche le scraping serveur puis recharge tout l'affichage. */
async function refresh() {
  if (isRefreshing) return;
  isRefreshing = true;
  toast("Mise à jour des données…", "info", 2000);

  try {
    const [busResult, delayResult] = await Promise.allSettled([
      fetchJson(`${BASE_URL}/scrape`),
      fetchJson(`${BASE_URL}/scrapeDelays`),
    ]);

    const buses = busResult.status === "fulfilled" ? busResult.value : null;
    const delays = delayResult.status === "fulfilled" ? delayResult.value : null;

    if (!buses && !delays) {
      // Repli sur les derniers JSON locaux connus
      await loadLocalFeeds();
      toast("Serveur injoignable — dernières données locales affichées.", "error", 4000);
    } else {
      setFeeds(buses, delays);
      const count = state.vehicles.length;
      toast(
        count > 0 ? `${count} bus en circulation.` : "Aucun bus en circulation.",
        count > 0 ? "ok" : "warn"
      );
    }
    renderAll();
  } finally {
    isRefreshing = false;
  }
}

/** Redessine carte + panneau après un changement de données ou de filtre. */
function renderAll() {
  const shown = renderBuses();
  renderRouteChips(renderAll);
  renderStats(shown);
  renderStopPanel();
}

/* ===== Interaction arrêt ===== */

function selectStop(stopId) {
  state.selectedStopId = stopId;
  setSelectedStop(stopId);
  renderStopPanel();
}

/* ===== Rafraîchissement automatique ===== */

function setAutoRefresh(enabled) {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
  if (enabled) {
    autoRefreshTimer = setInterval(refresh, AUTO_REFRESH_MS);
    toast("Rafraîchissement automatique activé (30 s).", "ok");
  }
}

/* ===== Géolocalisation ===== */

function locateUser() {
  if (!navigator.geolocation) {
    toast("Géolocalisation non supportée par ce navigateur.", "warn");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const map = getMap();
      const { latitude, longitude } = position.coords;
      const marker = L.marker([latitude, longitude], {
        icon: L.icon({
          iconUrl: `${BASE_URL}/assets/img/user_icon.png`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
        title: "Vous êtes ici",
      }).addTo(map);
      map.setView([latitude, longitude], 15, { animate: true });
      marker.bindPopup("<b>Vous êtes ici</b>").openPopup();
    },
    () => toast("Position indisponible — autorisation refusée ?", "warn", 3500)
  );
}

/* ===== Initialisation ===== */

window.addEventListener("load", async () => {
  getMap();
  initBuses(BASE_URL);
  startClock();

  try {
    await loadStopData(BASE_URL, selectStop);
  } catch {
    toast("Impossible de charger les arrêts.", "error", 4000);
  }

  const hasLocalData = await loadLocalFeeds();
  renderAll();

  if (!hasLocalData || state.vehicles.length === 0) {
    toast("Aucune donnée locale — cliquez sur « Mettre à jour ».", "warn", 5000);
    refresh();
  }

  /* --- Événements --- */

  document.getElementById("refresh_btn").addEventListener("click", refresh);

  // Bouton flottant mobile : rafraîchissement sans ouvrir le panneau
  document.getElementById("fab_refresh").addEventListener("click", refresh);

  document.getElementById("stopbus_btn").addEventListener("click", (event) => {
    const visible = toggleStops();
    event.currentTarget.classList.toggle("on", visible);
    toast(visible ? "Arrêts affichés." : "Arrêts masqués.");
  });

  document.getElementById("locate_btn").addEventListener("click", locateUser);

  document.getElementById("auto_refresh").addEventListener("change", (event) => {
    setAutoRefresh(event.target.checked);
  });

  document
    .getElementById("search_input")
    .addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderAll();
    });

  document.getElementById("search_input").addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const first = visibleVehicles()[0];
    if (first && focusBus(first.id)) {
      toast(`Bus ${first.vehicle?.vehicle?.label ?? first.id} localisé.`, "ok");
    } else {
      toast("Aucun bus ne correspond à la recherche.", "warn");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.code !== "Space") return;
    const tag = event.target.tagName;
    if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag)) return;
    event.preventDefault();
    refresh();
  });

  // Panneau mobile
  const panel = document.getElementById("panel");
  const panelToggle = document.getElementById("panel_toggle");
  const panelClose = document.getElementById("panel_close");

  function setPanelOpen(open) {
    panel.classList.toggle("open", open);
    panelToggle.classList.toggle("is-open", open);
    panelToggle.setAttribute("aria-expanded", open ? "true" : "false");
  }

  panelToggle.addEventListener("click", () => {
    setPanelOpen(!panel.classList.contains("open"));
  });

  panelClose.addEventListener("click", () => {
    setPanelOpen(false);
  });

  // Popup bus : contenu « âge de la position » vivant
  setInterval(refreshOpenPopup, 1000);

  // Panneau arrêts : recalcul périodique des ETA
  setInterval(() => {
    if (state.selectedStopId && !document.getElementById("stop_panel").hidden) {
      renderStopPanel();
    }
  }, 30 * 1000);
});