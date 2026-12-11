// Tests hors ligne des fiches acteurs : parsing, règles de rang et de parts, fiches curées, cohérence du seed.
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseActor, parseRelease, nameRe, slug, buildActeurs, KEEP } from "./acteurs.mjs";

// noms ambigus : sensibles à la casse
assert.ok(nameRe(["Arm"]).test("Arm unveils a new core") && !nameRe(["Arm"]).test("the arm of the robot"), "Arm sensible à la casse");
assert.ok(nameRe(["Meta"]).test("Meta signs a deal") && !nameRe(["Meta"]).test("a meta-analysis"), "Meta sensible à la casse");
assert.equal(slug("SK Hynix"), "sk-hynix");

// communiqué de résultats
const r = parseRelease("NVIDIA today reported revenue for the quarter ended October 25, 2026, of $115.8 billion, up 20% from the previous quarter and up 103% from a year ago.");
assert.ok(r, "communiqué lu"); assert.deepEqual([r.value, r.qoq, r.yoy, r.end], [115.8e9, 20, 103, "2026-10-25"]);
// Broadcom, T4 de l'exercice 2026 : pas de variation sur le trimestre, « percent » écrit en toutes lettres
assert.deepEqual(parseRelease("Broadcom Inc. Announces Fourth Quarter and Fiscal Year 2026 Financial Results • Revenue of $35.4 billion for the fourth quarter, up 97 percent from the prior year period • GAAP operating income of $19.4 billion for the fourth quarter. PALO ALTO – Broadcom today reported financial results for its fourth quarter and fiscal year ended November 1, 2026"), { value: 35.4e9, qoq: null, yoy: 97, end: "2026-11-01" });
assert.equal(parseRelease("Rien de chiffré ici."), null, "texte sans chiffre : rien d'inventé");

// seed : cohérence de chaque fiche
const doc = JSON.parse(fs.readFileSync(new URL("../public/data/acteurs.json", import.meta.url), "utf8"));

assert.equal(doc.actors.length, KEEP.size, "la page Acteurs ne contient que la liste retenue");
assert.deepEqual(doc.actors.map((a) => a.id).sort(), [...KEEP].map(slug).sort());
const ids = new Set(doc.actors.map((a) => a.id)); assert.equal(ids.size, doc.actors.length, "identifiants uniques");
for (const a of doc.actors) {
  assert.ok(a.n && a.pays && a.roles.length, a.id + " : nom, pays, rôle");
  assert.ok((a.markets || []).length <= 3, a.id + " : 3 camemberts au plus");
  for (const m of a.markets || []) { assert.ok(m.src && m.u, a.id + " : part sourcée"); assert.ok(m.items.every((x) => x.v >= 0 && x.v <= 100), a.id + " : parts en %"); }
  assert.ok(a.news.length <= 5);
  for (const g of a.rivals || []) for (const id of g.ids) assert.ok(ids.has(id) && id !== a.id, a.id + " : concurrent connu et différent");
  const q = a.fin && a.fin.quarter; if (q) { assert.ok(q.value > 0 && q.url && q.end, a.id + " : trimestre sourcé et daté"); }
  for (const c of a.clients || []) assert.ok(c.src && c.u, a.id + " : client sourcé");
  if (a.rank) assert.ok(a.rank.src && a.rank.u, a.id + " : rang sourcé");
}
for (const a of doc.actors) { if (a.valuation) assert.ok(a.valuation.src && a.valuation.u && a.valuation.as_of, a.id + " : valorisation sourcée et datée"); }
assert.ok(doc.actors.filter((a) => a.bourse).length >= 45, "statut boursier renseigné pour presque toutes les fiches");
const nv = doc.actors.find((a) => a.id === "nvidia");
assert.equal(nv.fin.quarter.value > 1e11, true, "Nvidia : trimestre > 100 Md$");
assert.equal(doc.actors.find((a) => a.id === "tsmc").clients_ranked, true);
assert.equal(doc.actors.find((a) => a.id === "nvidia").clients_ranked, false, "Nvidia : ordre non publié");
// émetteurs étrangers (20-F) : exercice annuel en devise d'origine, ni trimestre ni conversion en dollars
for (const [id, cur] of [["tsmc", "TWD"], ["asml", "EUR"], ["alibaba", "CNY"]]) {
  const f = doc.actors.find((a) => a.id === id).fin;
  assert.equal(f.foreign.cur, cur, id + " : devise d'origine"); assert.ok(f.foreign.revenue.url && f.foreign.revenue.end, id + " : chiffre daté et sourcé");
  assert.equal(f.quarter, undefined, id + " : pas de trimestre inventé"); assert.equal(f.ttm, undefined, id + " : pas de 12 mois converti");
}
console.log("test-acteurs OK");
