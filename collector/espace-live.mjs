// Chiffres « en direct » de la chaîne de valeur de l'Espace, lus à la source, jamais estimés :
//  1. lancements orbitaux par année (Launch Library 2, The Space Devs) : total + SpaceX, CASC, Rocket Lab ;
//  2. chiffre d'affaires trimestriel déclaré par les sociétés spatiales cotées (SEC, XBRL, via sec.mjs).
// Une source qui échoue ne remplace jamais la valeur précédente : on garde l'ancienne, on signale l'échec.
import { collectSec } from "./sec.mjs";

const LL2 = "https://ll.thespacedevs.com/2.2.0/launch/previous/";
// Identifiants Launch Library 2 vérifiés le 27/12/2026 : 2025 → SpaceX 165, CASC 69, Rocket Lab 18, total 324.
export const OPERATORS = [{ n: "SpaceX", id: 121 }, { n: "CASC (Chine)", id: 88 }, { n: "Rocket Lab", id: 147 }];
// Sociétés cotées (CIK relevés dans la liste officielle de la SEC, files/company_tickers.json) et fiche Espace où elles s'affichent.
export const SEC_ESPACE = [
  { name: "Rocket Lab", cik: "1819994", fm: "launch" }, { name: "Firefly Aerospace", cik: "1860160", fm: "launch" },
  { name: "AST SpaceMobile", cik: "1780312", fm: "constel" }, { name: "Iridium", cik: "1418819", fm: "constel" },
  { name: "Viasat", cik: "797721", fm: "constel" }, { name: "Globalstar", cik: "1366868", fm: "constel" },
  { name: "Planet Labs", cik: "1836833", fm: "eo" }, { name: "BlackSky", cik: "1753539", fm: "eo" }, { name: "Spire Global", cik: "1816017", fm: "eo" },
  { name: "Redwire", cik: "1819810", fm: "manuf" },
  { name: "Intuitive Machines", cik: "1844452", fm: "logis" }, { name: "Voyager Technologies", cik: "1788060", fm: "logis" },
];

const iso = (ms) => new Date(ms).toISOString();
const isCount = (n) => Number.isInteger(n) && n >= 0;

async function ll2Count(fetchImpl, { from, to, lsp }) {
  const q = new URLSearchParams({ net__gte: from, net__lte: to, include_suborbital: "false", limit: "1" });
  if (lsp) q.set("lsp__id", String(lsp));
  const r = await fetchImpl(`${LL2}?${q}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = JSON.parse(await r.text());
  if (!isCount(j?.count)) throw new Error("réponse sans « count »");
  return j.count;
}

/** Lancements orbitaux (tentatives, réussies ou non) de l'année précédente et de l'année en cours. Gratuit mais limité à ~15 requêtes/h : relu au plus toutes les maxAgeH heures. */
export async function collectLaunches({ fetchImpl = fetch, prev = null, now = Date.now(), maxAgeH = 20, sleep = (t) => new Promise((r) => setTimeout(r, t)), log = () => {} } = {}) {
  if (prev?.fetched_at && now - Date.parse(prev.fetched_at) < maxAgeH * 3600e3 && prev.years?.[new Date(now).getUTCFullYear()]) return { doc: prev, summary: { refreshed: false, reason: "déjà à jour" } };
  const y = new Date(now).getUTCFullYear(), years = {};
  try {
    for (const yr of [y - 1, y]) {
      const from = `${yr}-01-01T00:00:00Z`, to = yr === y ? iso(now) : `${yr}-12-31T23:59:59Z`, row = { through: yr === y ? iso(now).slice(0, 10) : `${yr}-12-31` };
      row.total = await ll2Count(fetchImpl, { from, to }); await sleep(600);
      for (const o of OPERATORS) { row[o.n] = await ll2Count(fetchImpl, { from, to, lsp: o.id }); await sleep(600); }
      if (OPERATORS.some((o) => row[o.n] > row.total)) throw new Error(`${yr} : un opérateur dépasse le total`);
      years[yr] = row;
    }
  } catch (e) { log("Launch Library 2 : " + e.message); return { doc: prev, summary: { refreshed: false, reason: String(e.message || e) } }; }
  return { doc: { source: "Launch Library 2 (The Space Devs)", url: "https://thespacedevs.com/llapi", fetched_at: iso(now), note: "Tentatives de lancement orbital, réussies ou non, hors vols suborbitaux.", years }, summary: { refreshed: true } };
}

/** Assemble espace-live.json : lancements + CA trimestriel SEC des sociétés spatiales cotées. */
export async function collectEspaceLive({ ua, fetchImpl = fetch, prev = null, now = Date.now(), sleep, log = () => {} } = {}) {
  const launches = await collectLaunches({ fetchImpl, prev: prev?.launches || null, now, sleep, log });
  let sec = { doc: prev?.sec || null, summary: { refreshed: false, reason: "erreur" } };
  try { sec = await collectSec({ ua, fetchImpl, prev: prev?.sec || null, now, companies: SEC_ESPACE, metrics: ["revenue"], maxAgeH: 24, sleep, log }); }
  catch (e) { sec.summary.reason = String(e.message || e); log("SEC espace : " + sec.summary.reason); }
  const fm = {}; for (const c of SEC_ESPACE) (fm[c.fm] ||= []).push(c.name);
  const doc = launches.doc || sec.doc ? { updated_at: launches.summary.refreshed || sec.summary.refreshed ? iso(now) : prev?.updated_at || null, launches: launches.doc, sec: sec.doc, fm } : prev;
  return { doc, summary: { launches: launches.summary, sec: sec.summary } };
}
