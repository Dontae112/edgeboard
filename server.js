const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.ODDS_API_KEY;
const BASE = "https://api.the-odds-api.com/v4";

const SPORT_KEYS = {
  NBA: "basketball_nba",
  NFL: "americanfootball_nfl",
  NHL: "icehockey_nhl",
  MLB: "baseball_mlb",
  Soccer: "soccer_epl"
};

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/status", (_req, res) => {
  res.json({ configured: Boolean(API_KEY) });
});

async function oddsRequest(url, res) {
  if (!API_KEY) {
    return res.status(503).json({ error: "Odds API key is missing." });
  }

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.message || "Odds provider error."
      });
    }

    res.json({
      data,
      quota: {
        remaining: response.headers.get("x-requests-remaining"),
        used: response.headers.get("x-requests-used")
      }
    });
  } catch {
    res.status(502).json({ error: "Could not reach odds provider." });
  }
}

app.get("/api/odds", async (req, res) => {
  const sport = SPORT_KEYS[req.query.sport];

  if (!sport) {
    return res.status(400).json({ error: "Unsupported sport." });
  }

  const allowedMarkets = ["h2h", "spreads", "totals"];
  const market = allowedMarkets.includes(req.query.market)
    ? req.query.market
    : "h2h";

  const region = ["us", "us2", "us,us2"].includes(req.query.region)
    ? req.query.region
    : "us";

  const url = new URL(`${BASE}/sports/${sport}/odds`);

  url.search = new URLSearchParams({
    apiKey: API_KEY || "",
    regions: region,
    markets: market,
    oddsFormat: "american",
    dateFormat: "iso"
  }).toString();

  await oddsRequest(url, res);
});

app.get("/api/props", async (req, res) => {
  const sport = SPORT_KEYS[req.query.sport];
  const eventId = String(req.query.eventId || "");
  const requested = String(req.query.markets || "");

  if (!sport) {
    return res.status(400).json({ error: "Unsupported sport." });
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(eventId)) {
    return res.status(400).json({ error: "Choose a valid event first." });
  }

  const markets = requested
    .split(",")
    .map(x => x.trim())
    .filter(x => /^[a-zA-Z0-9_]+$/.test(x))
    .slice(0, 10);

  if (!markets.length) {
    return res.status(400).json({ error: "Invalid prop markets." });
  }

  const url = new URL(
    `${BASE}/sports/${sport}/events/${encodeURIComponent(eventId)}/odds`
  );

  url.search = new URLSearchParams({
    apiKey: API_KEY || "",
    regions: "us,us2",
    markets: markets.join(","),
    oddsFormat: "american",
    dateFormat: "iso"
  }).toString();

  await oddsRequest(url, res);
});

app.listen(PORT, () => {
  console.log(`EdgeBoard server listening on ${PORT}`);
});
