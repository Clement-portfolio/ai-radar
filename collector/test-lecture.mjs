// Tests de la lecture des communiqués (hors réseau : faux SEC, fausse réponse de Gemini).
import assert from "node:assert/strict";
import { validateFacts, collectLectures, factsFromLectures, slug } from "./lecture.mjs";

const company = { name: "TSMC", cik: "1046179", forms: ["6-K"], keys: ["tsmc", "ip"] };
const TEXT = "TSMC Reports Third Quarter Results. Net revenue was NT$ 989.9 billion. “Our leading-edge capacity is fully utilized, and utilization of our N3 technology exceeded 100% in the quarter,” said the CFO. " +
  "Advanced packaging capacity remains tight, and lead times for CoWoS are about 30 weeks. We expect fourth quarter margins to be stable. ".repeat(8) + " Revenue growth was 40% year over year.";
const ok = { key: "tsmc", kind: "util", value: 100, label_fr: "utilisation des capacités de pointe", label_en: "leading-edge utilization", quote: "utilization of our N3 technology exceeded 100% in the quarter" };

// citation retrouvée mot pour mot (guillemets et espaces normalisés), chiffre présent dans la citation
let r = validateFacts([ok], TEXT, company); assert.equal(r.facts.length, 1); assert.deepEqual([r.facts[0].key, r.facts[0].kind, r.facts[0].value], ["tsmc", "util", 100]);
// citations inventées ou modifiées : écartées
r = validateFacts([{ ...ok, quote: "utilization of our N3 technology reached 100% in the quarter of the year" }], TEXT, company); assert.equal(r.facts.length, 0); assert.match(r.dropped[0].why, /introuvable/);
// chiffre absent de la citation
r = validateFacts([{ ...ok, value: 95 }], TEXT, company); assert.equal(r.facts.length, 0); assert.match(r.dropped[0].why, /chiffre/);
// composant non autorisé, type inconnu, valeur hors plage, drapeau inconnu, citation trop courte
r = validateFacts([{ ...ok, key: "gas" }, { ...ok, kind: "magie" }, { ...ok, value: 250, quote: "utilization of our N3 technology exceeded 250% in the quarter, said the CFO" }, { key: "tsmc", kind: "flag", flag: "joli", label_fr: "a", label_en: "b", quote: "Advanced packaging capacity remains tight, and lead times" }, { ...ok, quote: "exceeded 100%" }], TEXT, company);
assert.equal(r.facts.length, 0); assert.equal(r.dropped.length, 5);
// drapeau qualitatif valide, doublon écarté, plafond de 6
const flag = { key: "ip", kind: "flag", flag: "bottleneck", label_fr: "capacité de packaging avancé tendue", label_en: "advanced packaging capacity is tight", quote: "Advanced packaging capacity remains tight, and lead times for CoWoS are about 30 weeks" };
r = validateFacts([flag, flag, { key: "ip", kind: "lead", value: 30, label_fr: "délai CoWoS", label_en: "CoWoS lead time", quote: "lead times for CoWoS are about 30 weeks" }], TEXT, company);
assert.deepEqual(r.facts.map((f) => f.kind), ["flag", "lead"]); assert.equal(r.dropped.length, 1);
assert.deepEqual(validateFacts(null, TEXT, company).facts, []); assert.deepEqual(validateFacts([], TEXT, company).facts, [], "aucun fait : tableau vide accepté");
// un chiffre d'affaires ou une croissance n'est pas un fait de tension : c'est au prompt de les écarter, mais un type inconnu ne passe pas
assert.equal(validateFacts([{ key: "tsmc", kind: "growth", value: 40, label_fr: "croissance", label_en: "growth", quote: "Revenue growth was 40% year over year" }], TEXT, company).facts.length, 0);

// collecte avec faux SEC
const NOW = Date.parse("2026-12-12T12:00:00Z");
const SUB = { filings: { recent: { form: ["6-K", "6-K", "20-F"], filingDate: ["2026-10-16", "2026-11-10", "2026-02-01"], accessionNumber: ["0001-26-000001", "0001-26-000002", "0001-26-000003"], primaryDocument: ["a.htm", "b.htm", "c.htm"], items: ["", "", ""] } } };
const page = (body) => `<html><body><a href="ex99.htm">Press release 99.1</a><p>${body}</p></body></html>`;
const calls = []; const http = async (url) => {
  calls.push(url); if (url.includes("submissions")) return SUB;
  if (url.endsWith("ex99.htm")) return url.includes("000126000001") ? `<html><body>${TEXT}</body></html>` : `<html><body>Monthly revenue report for October. Revenue for October 2026 was NT$ 330 billion, ${"see attached table. ".repeat(5)}</body></html>`;
  return page("cover page");
};
const env = { SEC_USER_AGENT: "test" }, list = { lookbackDays: 120, chars: 60000, companies: [company] };
let gen = 0; const generate = async (inp) => { gen++; assert.equal(inp[0].company, "TSMC"); assert.deepEqual(inp[0].allowed_keys, ["tsmc", "ip"]); return [ok, { ...ok, key: "tsmc", kind: "lead", value: 9, quote: "invented sentence that is not in the release at all" }]; };
let res = await collectLectures({ list, env, http, now: NOW, prev: null, generate, max: 4 });
assert.equal(res.read, 1); assert.equal(gen, 1); assert.equal(res.doc.items.length, 1);
const it = res.doc.items[0]; assert.deepEqual([it.company, it.filed, it.form, it.facts.length, it.ecartes], ["TSMC", "2026-10-16", "6-K", 1, 1], "le 6-K du 10 nov. (CA mensuel) n'est pas un communiqué de résultats");
assert.ok(!JSON.stringify(res.doc).includes("Net revenue was NT$"), "le texte du communiqué n'est pas conservé");
// repassage : déjà lu → aucune requête Gemini
res = await collectLectures({ list, env, http, now: NOW, prev: res.doc, generate, max: 4 }); assert.equal(res.read, 0); assert.equal(gen, 1);
// Gemini indisponible : rien n'est enregistré comme lu, reprise plus tard
res = await collectLectures({ list, env, http, now: NOW, prev: null, generate: async () => null, max: 4 }); assert.equal(res.doc.items.length, 0); assert.match(res.reason, /reprise/);
assert.match((await collectLectures({ list, env, http, now: NOW, prev: null, generate: null })).reason, /Gemini indisponible/);
assert.match((await collectLectures({ list, env: {}, http, now: NOW, prev: null, generate })).reason, /SEC_USER_AGENT/);
// plafond de lectures par passage
const two = { ...list, companies: [company, { ...company, name: "ASML", cik: "937966", keys: ["euv"] }] };
res = await collectLectures({ list: two, env, http, now: NOW, prev: null, generate: async () => [], max: 1 }); assert.equal(res.read, 1);
// une erreur réseau sur une société n'arrête pas les autres
res = await collectLectures({ list: two, env, http: async (u, o) => { if (u.includes("CIK0001046179")) throw new Error("HTTP 503"); return http(u, o); }, now: NOW, prev: null, generate: async () => [], max: 4 });
assert.equal(res.failed, 1); assert.equal(res.read, 1);

// faits du moteur : maintenus jusqu'au prochain communiqué, source primaire, identifiants stables
const facts = factsFromLectures({ items: [{ ...it, facts: [{ ...ok }, { ...flag }] }] }, { holdDays: 100 });
assert.equal(facts.length, 2); assert.deepEqual([facts[0].id, facts[0].keys, facts[0].kind, facts[0].value, facts[0].as_of, facts[0].hold_until, facts[0].primary, facts[0].auto], ["l-tsmc-tsmc-util", ["tsmc"], "util", 100, "2026-10-16", "2026-01-24".replace("2026-01-24", "2027-01-24"), true, true]);
assert.equal(facts[1].flag, "bottleneck"); assert.ok(facts[1].quote.length > 30);
assert.deepEqual(factsFromLectures(null), []); assert.equal(slug("GE Vernova"), "gevernova");

{ // carnet IA : le carnet ET le flux trimestriel sont cités, la durée est calculée ici (approximative)
  const text = "Dell reported AI orders and a record AI backlog of $18.4 billion, while shipping $9.0 billion of AI servers in the quarter, ahead of plan.";
  const q = "a record AI backlog of $18.4 billion, while shipping $9.0 billion of AI servers in the quarter";
  const co = { keys: ["dies"] }, mk = (o) => ({ key: "dies", kind: "carnet", label_fr: "carnet IA", label_en: "AI backlog", quote: q, ...o });
  const ok = validateFacts([mk({ value: 18.4, flow: 9 })], text, co, { qMin: 40, qMax: 220 });
  assert.equal(ok.facts.length, 1); assert.equal(ok.facts[0].kind, "sold"); assert.equal(ok.facts[0].value, 6.1); assert.deepEqual(ok.facts[0].calc, { backlog: 18.4, flow: 9 });
  assert.equal(validateFacts([mk({ value: 18.4 })], text, co, { qMin: 40, qMax: 220 }).facts.length, 0, "sans flux : écarté");
  assert.equal(validateFacts([mk({ value: 18.4, flow: 7 })], text, co, { qMin: 40, qMax: 220 }).facts.length, 0, "un flux absent de la citation : écarté");
  assert.equal(validateFacts([mk({ value: 99, flow: 9 })], text, co, { qMin: 40, qMax: 220 }).facts.length, 0, "un carnet absent de la citation : écarté");
  const ff = factsFromLectures({ items: [{ company: "Dell", filed: "2026-11-27", form: "8-K", url: "u", facts: ok.facts }] }, { holdDays: 100 });
  assert.equal(ff[0].approx, true); assert.equal(ff[0].kind, "sold"); assert.equal(ff[0].value, 6.1);
}
console.log("test-lecture OK");
