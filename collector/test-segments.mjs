// Tests : revenus par activité IA lus dans les communiqués de résultats (phrases réelles, copiées des communiqués du T3 2026).
import assert from "node:assert/strict";
import { PARSERS, quarterEnd, collectSegments, WHOLE, plausibleEnd, endFromText } from "./segments.mjs";

const NV = "NVIDIA (NASDAQ: NVDA) today reported revenue for the third quarter ended October 25, 2026. Highlights Data Center • Third-quarter revenue was $107.6 billion, up 21% from the previous quarter and up 110% from a year ago.";
assert.deepEqual(PARSERS.Nvidia(NV), { value: 107.6e9, qoq: 21, yoy: 110 });
assert.deepEqual(PARSERS.Nvidia("• Data Center revenue of $107.6 billion, up 110% from a year ago"), { value: 107.6e9, qoq: null, yoy: 110 });
assert.equal(quarterEnd(NV), "2026-10-25");
assert.equal(PARSERS.Nvidia("revenue was strong"), null);

assert.deepEqual(PARSERS.AMD("Segment Summary • Data Center segment revenue was a record $8.5 billion, up 97% year-over-year, driven by"), { value: 8.5e9, qoq: null, yoy: 97 });
assert.deepEqual(PARSERS.Alphabet("• Google Cloud delivered record growth as revenues increased 103% to $30.7 billion, led by"), { value: 30.7e9, qoq: null, yoy: 103 });
assert.deepEqual(PARSERS.Amazon("• AWS segment sales increased 39% year-over-year to $46.0 billion."), { value: 46e9, qoq: null, yoy: 39 });
assert.deepEqual(PARSERS.Amazon("• AWS segment sales decreased 5% year-over-year to $10.0 billion."), { value: 10e9, qoq: null, yoy: -5 });
assert.deepEqual(PARSERS.Broadcom("Q3 AI semiconductor revenue of $16.7 billion grew 221% year-over-year, and 54% quarter-over-quarter,"), { value: 16.7e9, qoq: 54, yoy: 221 });
const mu = PARSERS.Micron("Cloud Memory Business Unit Revenue $ 16,283 $ 13,769 $ 4,543 Gross margin 83 % Core Data Center Business Unit Revenue $ 18,002 $ 11,524 $ 1,577 Gross margin 90 %");
assert.equal(mu.value, 34285e6); assert.equal(mu.yoy, 460.2); assert.equal(mu.qoq, 35.6);
assert.equal(PARSERS.Micron("Cloud Memory Business Unit Revenue $ 1 $ 2 $ 3"), null);

// nouveaux analyseurs (phrases réelles du T3 2026)
assert.deepEqual(PARSERS["Intel Foundry"]("Intel Products CCPG 8.1 DCAI 7.3 up 78% Total Intel Products revenue 15.4 up 22% Intel Foundry 6.7 up 58% All Other 3 0.7 down 30%"), { value: 6.7e9, qoq: null, yoy: 58 });
assert.deepEqual(PARSERS.Marvell("Revenue by End Market (In millions) August 1, 2026 May 2, 2026 August 2, 2025 YoY QoQ Data center $ 2,171.5 $ 1,832.7 $ 1,490.5 46 % 18 % Communications and other $ 567.8"), { value: 2171.5e6, qoq: 18, yoy: 46 });
assert.deepEqual(PARSERS.Microsoft("• Microsoft Cloud revenue was $63.9 billion and increased 30% (up 31% in constant currency)"), { value: 63.9e9, qoq: null, yoy: 30 });
const sx = PARSERS.SpaceX("Advertising revenues $538 $367 $454 SI solutions & infrastructure revenues 7,022 2,194 359 SI revenues $7,560 $2,561 $813 Less: Cost of revenue");
assert.equal(sx.value, 7560e6); assert.equal(sx.yoy, 829.9); assert.equal(sx.qoq, 195.2);
assert.equal(PARSERS.Marvell("Marvell to acquire Lumentum"), null);

// cumul 12 mois : quatre trimestres consécutifs et cohérents, sinon rien
import { cumul12 } from "./segments.mjs";
const q = (end, value, qoq = null) => ({ end, value, qoq });
assert.equal(cumul12([q("2026-09-30", 40, 33.3), q("2026-06-30", 30, 20), q("2026-03-31", 25, 25), q("2025-12-31", 20)]).value, 115);
assert.equal(cumul12([q("2026-09-30", 40), q("2026-06-30", 30), q("2026-03-31", 25)]), null, "trois trimestres : pas de cumul");
assert.equal(cumul12([q("2026-09-30", 40), q("2026-03-31", 25), q("2025-12-31", 20), q("2025-09-30", 18)]), null, "trimestre manquant : pas de cumul");
assert.equal(cumul12([q("2026-09-30", 40, 10), q("2026-06-30", 30), q("2026-03-31", 25), q("2025-12-31", 20)]), null, "variation incohérente : pas de cumul");
assert.deepEqual(PARSERS["Intel Foundry"]("Intel Foundry 5.8 billion up 31% All other"), { value: 5.8e9, qoq: null, yoy: 31 });
// T4 FY2026 (communiqué du 9 déc. 2026) : le verbe est « increased », et non « grew »
assert.deepEqual(PARSERS.Broadcom("In Q4, AI semiconductor revenue of $22.3 billion increased 245% year-over-year,” said Hock Tan. We expect AI semiconductor revenue of $26.0 billion."), { value: 22.3e9, qoq: null, yoy: 245 });
assert.equal(PARSERS.Broadcom("Q2 semiconductor revenue from AI of $10.8 billion grew 143% year-over-year, above our forecast").value, 10.8e9);
assert.equal(PARSERS.AMD("Data Center segment revenue in the quarter was a record $5.4 billion, up 39% year-over-year").value, 5.4e9);
assert.ok(WHOLE.includes("Arista") && !WHOLE.includes("Nvidia"));

// collecte : un communiqué déjà lu n'est pas relu ; un échec garde la valeur précédente
const NOW = Date.parse("2026-12-01T10:00:00Z");
const calls = [];
const http = async (url, o = {}) => {
  calls.push(url);
  if (url.includes("submissions")) return { filings: { recent: { form: ["8-K"], items: ["2.02,9.01"], filingDate: ["2026-11-17"], accessionNumber: ["0001045810-26-000088"], primaryDocument: ["8k.htm"] } } };
  if (url.endsWith("8k.htm")) return '<a href="/Archives/edgar/data/1045810/000104581026000088/pr.htm">Press release 99.1</a>';
  return `<html><body>${NV}</body></html>`;
};
const co = [{ name: "Nvidia", cik: "1045810", label: "Data Center" }];
let r = await collectSegments({ http, ua: "test", now: NOW, companies: co, pause: 0 });
assert.equal(r.changed, 1); assert.equal(r.doc.items.Nvidia.value, 107.6e9); assert.equal(r.doc.items.Nvidia.end, "2026-10-25"); assert.equal(r.doc.items.Nvidia.filed, "2026-11-17");
assert.equal(r.doc.items.Nvidia.source_checked_at,new Date(NOW).toISOString());
const prior=structuredClone(r.doc),priorRef=r.doc;
const n1 = calls.length;
r = await collectSegments({ http, ua: "test", now: NOW + 25 * 3600000, prev: r.doc, companies: co, pause: 0 });
assert.equal(r.changed, 0); assert.equal(calls.length, n1 + 1, "seul le dépôt des communiqués est interrogé, pas le communiqué");
assert.deepEqual(priorRef,prior,"la preuve de lecture doit être enregistrée sans muter la donnée précédente");
assert.equal(r.doc.items.Nvidia.source_checked_at,new Date(NOW+25*3600000).toISOString());
assert.equal(r.doc.items.Nvidia.value, 107.6e9);
const bad = async () => { throw new Error("HTTP 503"); };
r = await collectSegments({ http: bad, ua: "test", now: NOW + 50 * 3600000, prev: r.doc, companies: co, pause: 0 });
assert.equal(r.failed, 1); assert.equal(r.doc.items.Nvidia.value, 107.6e9, "la valeur précédente est gardée");
assert.equal(r.doc.items.Nvidia.source_checked_at,new Date(NOW+25*3600000).toISOString());
assert.equal(r.doc.items.Nvidia.attempted_at,new Date(NOW+50*3600000).toISOString());
assert.match(r.doc.items.Nvidia.check_error,/503/);
r = await collectSegments({ http, ua: "", now: NOW, companies: co, pause: 0 });
assert.match(r.reason, /SEC_USER_AGENT/);
// passerelle : un communiqué plus récent mais illisible est signalé, la fiche garde le trimestre précédent
const http2 = async (url) => {
  if (url.includes("submissions")) return { filings: { recent: { form: ["8-K", "8-K"], items: ["2.02", "2.02"], filingDate: ["2026-11-25", "2026-11-17"], accessionNumber: ["0001045810-26-000099", "0001045810-26-000088"], primaryDocument: ["new.htm", "8k.htm"] } } };
  if (url.endsWith("new.htm")) return '<a href="/Archives/edgar/data/1045810/000104581026000099/new-pr.htm">Press release 99.1</a>';
  if (url.endsWith("8k.htm")) return '<a href="/Archives/edgar/data/1045810/000104581026000088/pr.htm">Press release 99.1</a>';
  if (url.includes("new-pr")) return "<html><body>Results with a wording the parser does not know.</body></html>";
  return `<html><body>${NV}</body></html>`;
};
const logs = [];
r = await collectSegments({ http: http2, ua: "test", now: NOW, companies: co, pause: 0, log: (m) => logs.push(m) });
assert.equal(r.doc.items.Nvidia.value, 107.6e9, "le trimestre lisible est conservé");
assert.equal(r.unread.length, 1); assert.equal(r.unread[0].acc, "0001045810-26-000099"); assert.equal(r.doc.items.Nvidia.unread.filed, "2026-11-25");
assert.ok(logs.some((m) => /non lu/.test(m)), "l'échec est journalisé");
assert.equal(r.doc.items.Nvidia.source_checked_at,null,"un communiqué plus récent illisible ne constitue pas une vérification");
// fin de trimestre : une date de l'exercice précédent n'est pas retenue, la plus récente plausible l'emporte
assert.ok(plausibleEnd("2026-11-01", "2026-12-09") && !plausibleEnd("2026-01-31", "2026-12-01") && !plausibleEnd("2026-12-01", "2026-12-01"));
const MV = "Marvell reported results for the third quarter of fiscal 2027. Balance sheet as of January 31, 2026. Three Months Ended Nov 1, 2026 Aug 2, 2026 Guidance for the quarter ending January 30, 2027.";
assert.equal(endFromText(MV, "2026-12-01"), "2026-11-01", "ni l'exercice précédent ni la date de prévision");
console.log("test-segments : OK");
