require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3001;

// Délai minimum entre deux scrapes réels (protège data.gouv.fr et le frontend)
const CACHE_TTL_MS = 20 * 1000;

// En-têtes de sécurité (complètent la CSP définie dans index.html)
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  // Attention : OSM exige un Referer pour ses tuiles → surtout pas "no-referrer"
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(self)");
  next();
});

// Fichiers statiques : uniquement /assets.
// Le reste (server.js, package.json, node_modules, dotfiles…) n'est jamais exposé.
const staticOptions = { dotfiles: "deny", index: false };
app.use("/assets", express.static(path.join(__dirname, "assets"), staticOptions));

// Page d'accueil et point d'entrée frontend (modules ES)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});
app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

/** Cache mémoire : clé -> { time, data } */
const cache = new Map();

async function fetchFeed(envVar, cacheKey) {
  const url = process.env[envVar];
  if (!url) throw new Error(`Variable d'environnement manquante : ${envVar}`);

  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.time < CACHE_TTL_MS) return hit.data;

  const { data } = await axios.get(url, { timeout: 15000 });
  const $ = cheerio.load(data);
  const payload = $("#feed_payload").text();

  if (!payload) throw new Error("Contenu cible introuvable (#feed_payload).");

  let parsed;
  try {
    parsed = JSON.parse(payload);
  } catch (parseError) {
    throw new Error(`JSON invalide dans le feed : ${parseError.message}`);
  }

  const json = { content: parsed, fetchedAt: Date.now() };
  cache.set(cacheKey, { time: Date.now(), data: json });
  return json;
}

async function handleScrape(res, envVar, cacheKey, outFile, label) {
  try {
    const json = await fetchFeed(envVar, cacheKey);
    fs.writeFileSync(path.join(__dirname, outFile), JSON.stringify(json, null, 2), "utf-8");
    res.json(json);
  } catch (error) {
    console.error(`Erreur lors du scraping (${label}) :`, error.message);
    res
      .status(502)
      .json({ error: `Une erreur s'est produite lors du scraping : ${label}.` });
  }
}

// Scraping des positions de bus
app.get("/scrape", (req, res) =>
  handleScrape(res, "TOKEN_BUS_DATA", "buses", "assets/json/scrapedData.json", "bus")
);

// Scraping des retards (trip updates)
app.get("/scrapeDelays", (req, res) =>
  handleScrape(res, "TOKEN_BUS_RETARD", "delays", "assets/json/scrapedDelays.json", "retards")
);

// État du serveur et du cache (diagnostic)
app.get("/api/status", (req, res) => {
  const status = {};
  for (const [key, hit] of cache) {
    status[key] = {
      lastFetch: new Date(hit.time).toISOString(),
      fresh: Date.now() - hit.time < CACHE_TTL_MS,
    };
  }
  res.json({ ok: true, uptime: Math.round(process.uptime()), cache: status });
});

app.listen(PORT, () => {
  console.log(`Serveur en cours d'exécution sur http://localhost:${PORT}`);
});