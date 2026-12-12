// Tests de la lecture des 10-Q / 10-K (hors réseau : faux dépôts SEC, fausse réponse de Gemini).
import assert from "node:assert/strict";
import { extractSections, collectDepots, factsFromDepots } from "./lecture-depots.mjs";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const FILL = "Revenue grew and operating expenses were stable across the period under review. ".repeat(60);
const KEY = "We have entered into long-term supply agreements and made prepayments to secure wafer capacity through fiscal 2028";
const HTML = `<html><body><p>${FILL}</p><p>${KEY}, and our purchase obligations were 50.3 billion dollars at quarter end.</p><p>${FILL}</p><p>${FILL}</p><p>Lead times for certain components extended to 30 weeks.</p><p>${FILL}</p></body></html>`;

// passages utiles : les phrases d'approvisionnement sont gardées avec leur contexte, le reste est écarté, le total est borné
const sec = extractSections(HTML, 6000);
assert.ok(sec.includes(KEY) && sec.includes("Lead times for certain components extended to 30 weeks"));
assert.ok(sec.length <= 6200 && sec.length < HTML.length / 2, "le texte envoyé est une fraction du rapport");
assert.equal(extractSections("<p>rien à signaler</p>", 5000), "", "sans mot d'approvisionnement : aucun passage");

const list = { depots_chars: 14000, companies: [
  { name: "Nvidia", cik: "1045810", forms: ["8-K"], keys: ["dies", "hbm", "ip"] },
  { name: "TSMC", cik: "1046179", forms: ["6-K"], keys: ["tsmc"], depots: false },
  { name: "Micron", cik: "723125", forms: ["8-K"], keys: ["hbm"] },
] };
const subs = (acc, filed, form = "10-Q") => ({ filings: { recent: { form: ["8-K", form, "10-K"], filingDate: ["2026-11-20", filed, "2026-02-20"], accessionNumber: ["0000000000-26-000001", acc, "0000000000-26-000003"], primaryDocument: ["a.htm", "doc.htm", "k.htm"], items: ["2.02", "", ""] } } });
const mkHttp = (calls = []) => async (u) => { calls.push(u); if (u.includes("CIK0001045810")) return subs("0001045810-26-000200", "2026-11-19"); if (u.includes("CIK0000723125")) return subs("0000723125-26-000050", "2026-10-02"); if (u.endsWith("doc.htm")) return HTML; throw new Error("HTTP 404"); };
const QUOTE = "long-term supply agreements and made prepayments to secure wafer capacity through fiscal 2028";
const gen = (seen = []) => async (inputs) => { seen.push(inputs); return inputs.flatMap((x) => /Nvidia/.test(x.source) ? [
  { i: x.i, key: "dies", kind: "flag", flag: "booked", label_fr: "capacité de fonderie réservée jusqu'en 2028", label_en: "foundry capacity booked through 2028", quote: QUOTE },
  { i: x.i, key: "hbm", kind: "lead", value: 30, label_fr: "faux", label_en: "fake", quote: "Lead times for certain components extended to 45 weeks, an invented sentence" },
] : []); };

const seen = [], calls = [];
let r = await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: mkHttp(calls), now: NOW, prev: null, generate: gen(seen), pause: 0 });
assert.equal(r.read, 2, "Nvidia et Micron lus, TSMC (depots:false) ignoré"); assert.equal(seen.length, 1, "une seule requête Gemini"); assert.equal(seen[0].length, 2);
const nv = r.doc.items.find((x) => x.company === "Nvidia"); assert.equal(nv.facts.length, 1); assert.equal(nv.ecartes, 1); assert.equal(nv.form, "10-Q"); assert.equal(nv.filed, "2026-11-19");
assert.ok(!calls.some((u) => u.includes("CIK0001046179")), "TSMC n'est pas même interrogé");
assert.ok(JSON.stringify(r.doc).indexOf("operating expenses were stable") < 0, "le texte lu n'est jamais conservé");
// déjà lu : rien n'est redemandé
const seen2 = []; r = await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: mkHttp(), now: NOW + 86400e3, prev: r.doc, generate: gen(seen2), pause: 0 });
assert.equal(r.read, 0); assert.equal(seen2.length, 0);
// Gemini sans réponse : rien n'est marqué lu
r = await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: mkHttp(), now: NOW, prev: null, generate: async () => null, pause: 0 });
assert.match(r.reason, /Gemini sans réponse/); assert.equal(r.doc.items.length, 0);
// max par passage
r = await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: mkHttp(), now: NOW, prev: null, generate: gen(), max: 1, pause: 0 }); assert.equal(r.read, 1);
// erreur réseau isolée, SEC_USER_AGENT absente, pas de Gemini
r = await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: async (u) => { if (u.includes("0001045810")) throw new Error("HTTP 500"); return mkHttp()(u); }, now: NOW, prev: null, generate: gen(), pause: 0 });
assert.equal(r.failed, 1); assert.equal(r.read, 1, "Micron lu malgré l'échec de Nvidia");
assert.match((await collectDepots({ list, env: {}, http: mkHttp(), now: NOW, prev: null, generate: gen() })).reason, /SEC_USER_AGENT/);
assert.match((await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: mkHttp(), now: NOW, prev: null, generate: null })).reason, /Gemini indisponible/);
// un rapport trop ancien n'est pas lu
r = await collectDepots({ list, env: { SEC_USER_AGENT: "x" }, http: mkHttp(), now: Date.parse("2027-06-01T00:00:00Z"), prev: null, generate: gen(), pause: 0 }); assert.equal(r.read, 0);

// faits du moteur : source primaire, tenus jusqu'au prochain rapport, même émetteur que le communiqué
const ff = factsFromDepots(nv ? { items: [nv] } : null, { holdDays: 100 });
assert.equal(ff.length, 1); assert.equal(ff[0].id, "k-nvidia-dies-flag-booked"); assert.equal(ff[0].primary, true); assert.equal(ff[0].group, "nvidia"); assert.equal(ff[0].hold_until, "2027-02-27"); assert.equal(ff[0].flag, "booked");
assert.deepEqual(factsFromDepots(null), []);
console.log("test-lecture-depots OK");
