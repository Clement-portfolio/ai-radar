// Hors ligne : comptage des lancements (réponses simulées), cadence, repli sur l'ancienne valeur, intégrité de la liste des sociétés.
import { collectLaunches } from "./modules/launches.mjs";
import { collectLive } from "./live.mjs";
import { loadPacks } from "./packs.mjs";
const PACK = loadPacks().find((p) => p.slug === "espace"), OPERATORS = PACK.live.launches.operators, SEC_ESPACE = PACK.sec;
let ko = 0; const t = (c, m) => { if (!c) { console.error("✗ " + m); ko++; } };
const NOW = Date.UTC(2026, 11, 27, 12), sleep = async () => {};
const calls = [];
const fake = (counts) => async (url) => {
  calls.push(url); const u = new URL(url), lsp = u.searchParams.get("lsp__id"), yr = u.searchParams.get("net__gte").slice(0, 4);
  const c = counts[yr + ":" + (lsp || "all")];
  return c == null ? { ok: false, status: 429, text: async () => "" } : { ok: true, status: 200, text: async () => JSON.stringify({ count: c }) };
};
const full = { "2025:all": 324, "2025:121": 165, "2025:88": 69, "2025:147": 18, "2026:all": 308, "2026:121": 139, "2026:88": 67, "2026:147": 23 };

let r = await collectLaunches({ operators: OPERATORS, fetchImpl: fake(full), now: NOW, sleep });
t(r.summary.refreshed && r.doc.years[2026].total === 308 && r.doc.years[2026]["Rocket Lab"] === 23 && r.doc.years[2025].SpaceX === 165, "comptages lus");
t(calls.length === 2 * (1 + OPERATORS.length), "8 requêtes : " + calls.length);
t(r.doc.years[2026].through === "2026-12-27" && r.doc.years[2025].through === "2025-12-31", "dates de fin de période");
t(calls.every((u) => u.includes("include_suborbital=false")), "vols suborbitaux exclus");

calls.length = 0;
const again = await collectLaunches({ operators: OPERATORS, fetchImpl: fake(full), prev: r.doc, now: NOW + 3600e3, sleep });
t(!again.summary.refreshed && calls.length === 0 && again.doc === r.doc, "relu avant 6 h : aucune requête (limite gratuite)");
calls.length = 0;
const due = await collectLaunches({ operators: OPERATORS, fetchImpl: fake(full), prev: r.doc, now: NOW + 6 * 3600e3, sleep });
t(due.summary.refreshed && calls.length === 2 * (1 + OPERATORS.length), "relu à 6 h : nouvelle collecte");

const failing = await collectLaunches({ operators: OPERATORS, fetchImpl: fake({ ...full, "2026:88": null }), prev: r.doc, now: NOW + 48 * 3600e3, sleep });
t(!failing.summary.refreshed && failing.doc === r.doc && /429/.test(failing.summary.reason), "échec : l'ancienne valeur est gardée et la raison notée");

const wrong = await collectLaunches({ operators: OPERATORS, fetchImpl: fake({ ...full, "2026:121": 999 }), now: NOW, sleep });
t(!wrong.summary.refreshed && wrong.doc === null && /dépasse/.test(wrong.summary.reason), "opérateur > total : refusé");

const noua = await collectLive({ pack: PACK, ua: "", fetchImpl: fake(full), now: NOW, sleep });
t(noua.doc?.launches?.years?.[2026]?.total === 308 && noua.summary.sec.refreshed === false && noua.summary.launches.refreshed === true, "sans SEC_USER_AGENT : lancements gardés, SEC ignorée proprement");
t(noua.doc.fm.launch?.includes("Rocket Lab") && noua.doc.fm.logis?.length === 2, "sociétés rattachées aux fiches");

const ciks = SEC_ESPACE.map((c) => c.cik);
t(new Set(ciks).size === ciks.length && ciks.every((c) => /^\d+$/.test(c)), "CIK uniques et numériques");
t(SEC_ESPACE.every((c) => ["launch", "constel", "eo", "manuf", "logis", "sol"].includes(c.fm)), "chaque société pointe une fiche existante");
if (ko) { console.error(`test-live : ${ko} échec(s)`); process.exit(1); }
console.log("test-live : OK");
