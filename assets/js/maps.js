// Singleton carte Leaflet + calques partagés (corrige le bug stopsLayer: null de l'ancienne version).

let mapInstance = null;
let layers = null;

export function getMap() {
  if (!mapInstance) {
    mapInstance = L.map("map", { zoomControl: false }).setView(
      [49.884287, 2.309166],
      13
    );
    L.control.zoom({ position: "bottomright" }).addTo(mapInstance);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapInstance);
    layers = {
      // Arrêts masqués par défaut (ajoutés/retirés par toggleStops)
      stops: L.layerGroup(),
      buses: L.layerGroup().addTo(mapInstance),
    };
  }
  return mapInstance;
}

export function getLayers() {
  getMap();
  return layers;
}