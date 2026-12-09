<div align="center">
  <img src="thumbnail.png" width="600" alt="Aperçu d'Amétis Live : carte des bus d'Amiens avec panneau de contrôle">

# Amétis Live 🚌

**Carte interactive des bus en temps réel — Amiens Métropole**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900?logo=leaflet&logoColor=white)](https://leafletjs.com)
[![Données](https://img.shields.io/badge/donn%C3%A9es-data.gouv.fr-2A56C6)](https://transport.data.gouv.fr/datasets/ametis)
[![Licence](https://img.shields.io/badge/licence-GPL--3.0-blue)](./LICENSE)

</div>

---

## À propos

**Amétis Live** visualise en temps réel le réseau de bus **Amétis** (CA Amiens Métropole) : positions des véhicules, arrêts, retards et prochains passages. Les données proviennent des flux officiels publiés sur [data.gouv.fr](https://transport.data.gouv.fr/datasets/ametis) (GTFS-RT pour le temps réel, GTFS statique pour les arrêts).

## ✨ Fonctionnalités

- 🗺️ **Carte interactive** (Leaflet + OpenStreetMap) avec la position des bus, actualisée en continu
- 🎯 **Filtres par ligne** : puces cliquables avec compteur de bus par ligne (multi-sélection)
- 🔍 **Recherche de bus** par numéro ou ligne, centrage map via `Entrée`
- 🚏 **Prochains passages par arrêt** : cliquez sur un arrêt pour voir les bus attendus (heure estimée, retard, véhicule, distance)
- ⏱️ **Horloge** en temps réel et indicateur de fraîcheur des données
- 🔄 **Rafraîchissement manuel** (bouton ou `Espace`) ou **automatique** (toutes les 30 s)
- 📍 **Géolocalisation** pour se situer sur la carte
- 📱 **Interface responsive** : thème sombre, panneau rétractable sur mobile, bouton de rafraîchissement flottant
- 🛡️ **Sécurité** : CSP stricte, en-têtes protecteurs, exposition minimale des fichiers serveur

## 🛠️ Technologies

| Côté         | Stack                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Backend**  | Node.js + Express — scraping des flux GTFS-RT (Axios + Cheerio), cache mémoire 20 s                                                  |
| **Frontend** | JavaScript vanilla (modules ES natifs, **aucun build**) + Leaflet 1.9.4                                                              |
| **Données**  | GTFS-RT (positions + retards) et GTFS statique (arrêts) via [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/ametis) |

## 🚀 Installation

```bash
git clone https://github.com/MickaelMd/Ametis-Live-Map.git
cd Ametis-Live-Map
npm install
```

Créez un fichier `.env` à partir du modèle fourni :

```bash
cp .env.example .env    # Windows : copy .env.example .env
```

```env
PORT=3001
TOKEN_BUS_DATA="https://transport.data.gouv.fr/resources/80710"
TOKEN_BUS_RETARD="https://transport.data.gouv.fr/resources/80708"
```

> `TOKEN_BUS_DATA` et `TOKEN_BUS_RETARD` sont les URL des ressources GTFS-RT du dataset Ametis (positions des véhicules et mises à jour des trajets). Ce ne sont pas des clés secrètes.

Puis lancez le serveur :

```bash
npm start        # ou : npm run dev (redémarrage auto)
```

Ouvrez **http://localhost:3001**. Au premier lancement, cliquez sur « ⟳ Mettre à jour » pour récupérer les données du jour (ou appuyez sur `Espace`).

## 🔌 API

| Route               | Description                                                                         |
| ------------------- | ----------------------------------------------------------------------------------- |
| `GET /scrape`       | Positions des véhicules (GTFS-RT) — écrit et renvoie `assets/json/scrapedData.json` |
| `GET /scrapeDelays` | Retards / horaires temps réel — écrit et renvoie `assets/json/scrapedDelays.json`   |
| `GET /api/status`   | État du serveur et du cache (diagnostic)                                            |

Les scrapes sont mis en cache **20 s** côté serveur pour protéger la source de données.

## 📁 Architecture

```
├── server.js              # Serveur Express : scraping, cache, sécurité, statiques
├── app.js                 # Point d'entrée frontend (orchestration)
├── index.html             # Page unique (CSP stricte)
└── assets/
    ├── css/style.css      # Thème sombre responsive
    ├── js/
    │   ├── store.js       # État central (données + filtres)
    │   ├── maps.js        # Carte Leaflet + calques
    │   ├── buses.js       # Markers bus, popups, focus
    │   ├── stops.js       # Couche des arrêts, sélection
    │   ├── eta.js         # Calcul des prochains passages
    │   └── ui.js          # Horloge, toasts, filtres, panneau
    ├── json/              # Données scrapées + arrêts statiques
    └── img/               # Icônes de bus par ligne
```

## 📊 Sources des données

- [Dataset Ametis sur transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/ametis) — flux GTFS-RT temps réel et GTFS statique
- [Ametis](https://www.ametis.fr/) — réseau de transport de CA Amiens Métropole
- Cartographie : © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors

## ⚖️ Licence

Ce projet est sous licence [GNU GPL v3](./LICENSE).
