import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { purgeIds, CFG_DEFAULT, moneyOf, applyGuard, guardFlux, deviseModifiee, readState, idsConnus } from "./garde-chiffres.mjs";

const T0 = Date.parse("2026-12-23T18:00:00Z"), H = 3600e3;
const iso = (h) => new Date(T0 - h * H).toISOString();
const usd = (t) => Math.round(Math.max(...moneyOf(t).map((x) => x.usd_m)));

// extraction : devise, échelle, langues
assert.equal(usd("Elon Musk’s $1.7 Trillion Acquisition of NVIDIA GPUs"), 1700000);
assert.equal(usd("1.7万亿元 订单"), 238000);
assert.equal(usd("SpaceX to buy $2500 billion (about 1.7 trillion yuan) of GPUs"), 2500000);
assert.equal(usd("CoreWeave raises $1.5B"), 1500);
assert.equal(usd("1 700 milliards de dollars"), 1700000);
assert.equal(usd("390 Md$ d'engagements"), 390000);
assert.equal(usd("€5 billion"), 5500);
assert.equal(usd("valued at $4.2T"), 4200000);
assert.deepEqual(moneyOf("Nvidia gagne 12 %, 3 usines, 2026"), []); // pas de montant sans échelle monétaire

// devise modifiée entre l'original et le titre publié
assert.equal(deviseModifiee({ orig: "Musk buys 1.7 trillion yuan of GPUs", title: "Musk achète 1,7 billion de dollars de GPU" }), true);
assert.equal(deviseModifiee({ orig: "Musk buys $250 billion of GPUs", title: "Musk achète 250 milliards de dollars de GPU" }), false);

const base = { importance: 2, country: "US", category: "capex", layer: "Puces", confidence: "moyenne", url: "https://x/1" };
const kr = { ...base, id: "kr", ts: iso(4), source: "36Kr", orig: "Elon Musk’s $1.7 Trillion Acquisition of NVIDIA GPUs: Fact or Speculation?", title: "Musk : 1 700 milliards de dollars de GPU NVIDIA", summary: "Rumeur d'achat massif de GPU NVIDIA par Elon Musk." };

// 1) gros montant sans autre média : retenu, jamais publié
let r = applyGuard({ items: [kr], now: T0 });
assert.deepEqual(r.published, []); assert.equal(r.held.length, 1); assert.match(r.held[0].garde.raison, /aucun autre média/);

// 2) un montant du même ordre dans un autre média : publié
const nyt = { ...base, id: "nyt", ts: iso(6), source: "Reuters", orig: "SpaceX to buy $1.7 trillion of Nvidia GPUs, Elon Musk NYT reports", title: "x", summary: "" };
r = applyGuard({ items: [kr], witnesses: [nyt], now: T0 });
assert.equal(r.published.length, 1); assert.equal(r.held.length, 0);

// 3) même histoire mais montant contredit : retenu, avec la raison
const autre = { ...nyt, id: "bl", source: "Bloomberg", orig: "SpaceX plans about $250 billion of Nvidia GPUs, Elon Musk NYT says" };
r = applyGuard({ items: [kr], witnesses: [autre], now: T0 });
assert.equal(r.published.length, 0); assert.match(r.held[0].garde.raison, /contredit.*Bloomberg/);

// 4) le même média ne se recoupe pas lui-même ; une histoire différente non plus
r = applyGuard({ items: [kr], witnesses: [{ ...nyt, source: "36Kr" }, { ...nyt, id: "z", source: "FT", orig: "Alphabet considers $1.7 trillion buyback" }], now: T0 });
assert.equal(r.published.length, 0);

// 5) source primaire, petit montant, ancien article : non touchés
const prim = { ...kr, id: "p", confidence: "haute" };
const petit = { ...kr, id: "s", orig: "CoreWeave raises $1.5B", title: "CoreWeave lève 1,5 Md$" };
const vieux = { ...kr, id: "v", ts: iso(200) };
r = applyGuard({ items: [prim, petit, vieux], now: T0 });
assert.equal(r.published.length, 3);

// 6) en attente puis recoupé plus tard : publié automatiquement ; sinon écarté après attente_h
let held = applyGuard({ items: [kr], now: T0 }).held;
r = applyGuard({ items: [], held, witnesses: [nyt], now: T0 + 5 * H });
assert.equal(r.published.length, 1); assert.equal(r.published[0].garde, undefined);
r = applyGuard({ items: [], held, now: T0 + 80 * H });
assert.deepEqual(r.dropped, ["kr"]); assert.equal(r.held.length, 0); assert.ok(r.ecartes.kr);

// 7) devise changée par la traduction : le titre d'origine est rétabli (et le résumé fautif retiré), l'article n'est pas perdu
const dev = { ...base, id: "d", ts: iso(1), source: "Presse", orig: "Firm to spend 15 billion yuan on chips", title: "Firm dépensera 15 milliards de dollars en puces", summary: "Dépenses de 15 milliards de dollars." };
r = applyGuard({ items: [dev], now: T0 });
assert.equal(r.published.length, 1); assert.equal(r.held.length, 0);
assert.equal(r.published[0].title, "Firm to spend 15 billion yuan on chips"); assert.equal(r.published[0].summary, "");
// source exemptée par réglage
r = applyGuard({ items: [kr], now: T0, cfg: { ...CFG_DEFAULT, sources_exemptees: ["36Kr"] } });
assert.equal(r.published.length, 1);

// 8) persistance : état écrit, ids connus, témoin à gros montant conservé même si l'article n'est pas publié
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garde-"));
let pub = await guardFlux({ dataDir: dir, flux: "main", items: [kr], now: T0, log() {} });
assert.deepEqual(pub, []);
assert.ok((await idsConnus(dir)).has("kr"));
// un autre média apparaît seulement comme candidat brut (écarté ensuite par le dédoublonnage) : il sert de témoin
pub = await guardFlux({ dataDir: dir, flux: "main", items: [], cands: [{ id: "t1", ts: iso(2), source: "Reuters", title: "SpaceX to buy $1.7 trillion of Nvidia GPUs, Elon Musk NYT reports", snippet: "" }], now: T0 + H, log() {} });
assert.equal(pub.length, 1); assert.equal(pub[0].id, "kr");
assert.equal((await readState(dir)).held.length, 0);
// un article retenu par le flux rapide n'est libéré que par ce flux
const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "garde-"));
await guardFlux({ dataDir: dir2, flux: "fast", items: [{ ...kr, id: "kr2", source: "Autre" }], now: T0, log() {} });
assert.deepEqual(await guardFlux({ dataDir: dir2, flux: "main", items: [], now: T0 + H, log() {} }), []);
assert.equal((await readState(dir2)).held.length, 1);

// devises à qualificatif (dollar taïwanais) et « Md$ » ; nombres sans devise (paramètres, jetons) jamais traités comme des montants
assert.equal(moneyOf("14,65 milliards de dollars taïwanais")[0].cur, "TWD");
assert.equal(deviseModifiee({ orig: "Kinsus adds NT$14.65 billion in capex", title: "Kinsus ajoute 14,65 milliards de dollars taïwanais" }), false);
assert.deepEqual(moneyOf("552-billion-parameter model, 110 Trillion Tokens"), []);
assert.equal(usd("1.2조달러"), 1200000);
assert.equal(usd("66 000 milliards de yens"), 429000);
// purge d'un document dérivé : entrées par id (listes) et compteurs par id, le reste intact
{
  const doc = { companies: [{ id: "nvda", news: [{ id: "kr", t: 1 }, { id: "ok", t: 2 }] }], general: [{ id: "kr" }, { id: "ok2" }], tries: { kr: 1, ok: 1 }, sig: "x" };
  const r = purgeIds(doc, new Set(["kr"]));
  assert.equal(r.n, 2); assert.deepEqual(r.doc.companies[0].news, [{ id: "ok", t: 2 }]); assert.deepEqual(r.doc.general, [{ id: "ok2" }]);
  assert.deepEqual(r.doc.tries, { ok: 1 }); assert.equal(r.doc.companies[0].id, "nvda");
  assert.equal(purgeIds(doc, new Set(["zz"])).doc, doc);
}
console.log("test-garde-chiffres : OK");
