// Tests du moteur v2 de la tension (note actuelle). Aucun appel réseau.
import assert from "node:assert/strict"; import fs from "node:fs/promises"; import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { buildPrimaryFacts } from "./faits-primaires.mjs";
import { loadGrid, familyOf, directivity, sourceFactor, scoreV2, publishV2, computeAllV2, zoneOf, main } from "./moteur.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), DATA = path.join(HERE, "..", "..", "public", "data");
const real = JSON.parse(await fs.readFile(path.join(DATA, "tension-facts.json"), "utf8"));
const grid = await loadGrid(), TODAY = "2026-12-11";
const doc = (facts, keys = { a: {} }) => ({ maps: real.maps, fresh: real.fresh, keys, facts });
const F = (o) => ({ id: "f" + Math.random().toString(36).slice(2, 7), keys: ["a"], kind: "gap", as_of: "2026-12-01", group: "g1", primary: true, value: 20, ...o });
const sc = (facts) => scoreV2(facts, doc(facts), grid, TODAY);

// grille cohérente
assert.ok(Math.abs(Object.values(grid.familles).reduce((s, x) => s + x.poids, 0) - 1) < 1e-9, "les poids des familles font 1");
assert.equal(grid.version, "v0-provisoire");

// famille, directivité, source
assert.equal(familyOf({ kind: "gap" }, grid), "T1"); assert.equal(familyOf({ kind: "sold" }, grid), "T2"); assert.equal(familyOf({ kind: "flag" }, grid), "T6"); assert.equal(familyOf({ kind: "note" }, grid), null);
assert.equal(familyOf({ kind: "gap", family: "T7" }, grid), "T7", "une famille imposée l'emporte");
assert.equal(directivity({ kind: "gap" }, grid), 1); assert.equal(directivity({ kind: "kgcost" }, grid), 0.6); assert.equal(directivity({ kind: "gap", dir: 0.83 }, grid), 0.8, "la directivité tombe sur l'un des 6 niveaux");
assert.equal(sourceFactor({ primary: true, group: "trendforce" }, grid), 1); assert.equal(sourceFactor({ group: "trendforce" }, grid), 0.9); assert.equal(sourceFactor({ group: "etnews" }, grid), 0.8); assert.equal(sourceFactor({ group: "goldman" }, grid), 0.7);

// un fait primaire récent : sous-note de la grille, poids = source × fraîcheur × confirmation × précision × directivité
let r = sc([F({})]);
assert.equal(r.raw, 8, "écart de 20 % → sous-note 8"); const row = r.rows[0];
assert.deepEqual([row.S, row.F, row.C, row.P, row.d], [1, 1, 0.8, 1, 1]); assert.ok(Math.abs(row.w - 0.8) < 1e-9);
assert.equal(row.state, "used");

// une donnée approximative et ancienne pèse moins
r = sc([F({ approx: true, as_of: "2026-07-01", primary: false, group: "etnews" })]);
assert.ok(r.rows[0].F < 1 && r.rows[0].F > 0 && r.rows[0].P === 0.85 && r.rows[0].S === 0.8, "fraîcheur, précision et source réduisent la fiabilité");

// confirmation : deux émetteurs indépendants sur la même famille
r = sc([F({ group: "g1" }), F({ group: "g2", value: 22 })]);
assert.ok(r.rows.every((x) => x.C === 0.9), "2 émetteurs → 0,9"); r = sc([F({ group: "g1" }), F({ group: "g2" }), F({ group: "g3" })]); assert.ok(r.rows.every((x) => x.C === 1), "3 émetteurs → 1");

// plafond par émetteur : trois faits d'un même émetteur ne pèsent pas trois fois
r = sc([F({ group: "g1" }), F({ group: "g1" }), F({ group: "g1" })]);
const sumG = r.rows.reduce((s, x) => s + x.w, 0);
assert.ok(Math.abs(sumG - 1.5 * 0.8) < 1e-9 && r.rows.every((x) => x.capped), "plafond : 1,5 × le meilleur indicateur (0,8)");

// exclusions : trop ancien, remplacé, simple contexte, directivité sous le minimum
r = sc([F({ as_of: "2026-01-01" })]); assert.equal(r.rows[0].state, "stale"); assert.equal(r.raw, null); assert.equal(r.nStale, 1); assert.equal(r.conf, "non mesurable");
r = sc([F({ id: "old", superseded_by: "new" }), F({ id: "new", value: 30 })]); assert.equal(r.rows.find((x) => x.f.id === "old").state, "replaced"); assert.equal(r.raw, 9);
r = sc([F({ kind: "note", value: undefined }), F({})]); assert.equal(r.rows[0].state, "note"); assert.equal(r.nUsed, 1);
r = sc([F({ dir: 0.2 })]); assert.equal(r.rows[0].state, "excluded", "directivité sous 0,5 : exclu"); assert.equal(r.raw, null);
assert.equal(directivity({ kind: "gap", dir: 0.5 }, grid), 0.5);

// familles : une famille peu documentée pèse moins ; une famille absente est « non couverte » et on renormalise
r = sc([F({ value: 30, group: "g1" }), F({ kind: "sold", value: 0, group: "g2", primary: false })]);
assert.ok(r.fam.T1.eff > r.fam.T2.eff, "T1 documentée pèse plus que T2 faible"); assert.ok(r.raw > 6 && r.raw < 9, "la note reste entre les deux, plus près de T1");
assert.equal(r.fam.T5.n, 0); assert.equal(r.fam.T5.eff, 0);

// intervalle à 90 % : borné à [0, 10], plus large quand les faits divergent
const agree = sc([F({ group: "g1", value: 20 }), F({ group: "g2", value: 22 }), F({ group: "g3", value: 21 })]);
const diverge = sc([F({ group: "g1", value: 5 }), F({ group: "g2", value: 40 }), F({ kind: "sold", group: "g3", value: 3 })]);
for (const x of [agree, diverge]) assert.ok(x.lo >= 0 && x.hi <= 10 && x.lo <= x.raw && x.raw <= x.hi);
assert.ok(diverge.hi - diverge.lo > agree.hi - agree.lo, "fourchette plus large en cas de désaccord"); assert.ok(diverge.c < agree.c);

// publication : première mesure, jour même, lissage 0,5 par semaine, rupture
let p = publishV2({ raw: 8.04 }, null, "2026-12-01", false, grid); assert.deepEqual([p.t, p.pub_day], [8, "2026-12-01"]);
p = publishV2({ raw: 8.04 }, { t: 5, pub_day: "2026-12-11" }, "2026-12-11", false, grid); assert.equal(p.t, 5, "même jour : la note publiée ne bouge pas");
p = publishV2({ raw: 8 }, { t: 5, pub_day: "2026-12-01" }, "2026-12-08", false, grid); assert.equal(p.t, 5.5, "7 jours : +0,5 au plus");
p = publishV2({ raw: 8 }, { t: 5, pub_day: "2026-12-01" }, "2026-12-04", false, grid); assert.equal(p.t, 5.2, "3 jours : proratisé, 1 décimale");
p = publishV2({ raw: 2 }, { t: 5, pub_day: "2026-12-01" }, "2026-12-15", false, grid); assert.equal(p.t, 4, "14 jours : −1 au plus");
p = publishV2({ raw: 6 }, { t: 5.9, pub_day: "2026-12-01" }, "2026-12-15", false, grid); assert.equal(p.t, 6, "on n'avance pas au-delà de la cible");
p = publishV2({ raw: 7 }, { t: 5, pub_day: "2026-12-01" }, "2026-12-02", true, grid); assert.equal(p.t, 10, "rupture avérée : 10");
p = publishV2({ raw: 9.99 }, null, "2026-12-01", false, grid); assert.equal(p.t, 9.9, "10 réservé à la rupture");
// un composant garde toujours sa dernière note quand tous ses faits ont vieilli
p = publishV2({ raw: null }, { t: 7.4, pub_day: "2026-11-01" }, TODAY, false, grid); assert.deepEqual([p.t, p.stale], [7.4, true]);
p = publishV2({ raw: null }, null, TODAY, false, grid); assert.deepEqual([p.t, p.stale], [null, true]);


// faits primaires tirés des derniers dépôts SEC : carnet ÷ CA en mois, maintenus jusqu'au prochain dépôt, remplacés par un dépôt plus récent
const secDoc = { companies: [
  { name: "Broadcom", revenue: { value: 89.1e9 }, backlog: { value: 179.2e9, end: "2026-08-02", filed: "2026-09-10", form: "10-Q", url: "https://x/avgo" } },
  { name: "Micron", revenue: { value: 133.2e9 }, backlog: { value: 134e9, end: "2026-09-03", filed: "2026-10-09", form: "10-K", url: "https://x/mu" } },
  { name: "GE Vernova", revenue: { value: 44e9 }, backlog: { value: 100e9, end: "2024-01-01", filed: "2024-02-01", form: "10-K" } },
] };
const plist = JSON.parse(await fs.readFile(path.join(HERE, "..", "listes", "faits-primaires.json"), "utf8"));
const pf = buildPrimaryFacts({ sec: secDoc, list: plist, today: TODAY });
assert.equal(pf.facts.length, 2, "GE Vernova ignoré : carnet de 2024"); assert.equal(pf.skipped.length, 1);
const avgo = pf.facts.find((x) => x.id === "p-broadcom-rpo");
assert.equal(avgo.value, 24.1, "179,2 ÷ 89,1 × 12 mois"); assert.equal(avgo.as_of, "2026-09-10"); assert.equal(avgo.hold_until, "2026-12-19"); assert.deepEqual([avgo.kind, avgo.primary, avgo.auto, avgo.keys], ["sold", true, true, ["dies"]]);
assert.equal(buildPrimaryFacts({ sec: { companies: [] }, list: plist, today: TODAY }).facts.length, 0, "sans données : aucun fait, aucune erreur");
// maintenu jusqu'au prochain dépôt, puis vieillit
const keep = (today) => scoreV2([avgo], doc([avgo], { dies: {} }), grid, today).rows[0];
assert.equal(keep("2026-12-11").F, 1); assert.equal(keep("2026-12-19").F, 1, "plein jusqu'à la date de maintien");
assert.ok(keep("2027-01-20").F < 1 && keep("2027-01-20").F > 0, "puis vieillit"); assert.equal(keep("2027-09-01").state, "stale", "et finit exclu");
const ro = keep("2026-12-11"); assert.equal(ro.C, 1, "un dépôt officiel n'a pas besoin de confirmation"); assert.equal(ro.S, 1);
assert.ok(Math.abs(scoreV2([avgo], doc([avgo]), grid, TODAY).raw - 8.5) < 0.01, "24 mois de carnet → sous-note ≈ 8,5");
// un dépôt plus récent (même identifiant) remplace le fait : la valeur change, l'identifiant non
const newer = buildPrimaryFacts({ sec: { companies: [{ ...secDoc.companies[0], backlog: { ...secDoc.companies[0].backlog, value: 200e9, filed: "2026-12-18", end: "2026-11-01" } }] }, list: plist, today: "2026-12-20" }).facts[0];
assert.equal(newer.id, avgo.id); assert.ok(newer.value > avgo.value && newer.hold_until > avgo.hold_until);

// zones de couleur
assert.deepEqual([zoneOf(4.9, grid), zoneOf(5, grid), zoneOf(7.4, grid), zoneOf(7.5, grid), zoneOf(null, grid)], ["vert", "orange", "orange", "rouge", null]);

// déterminisme et données réelles
const a1 = computeAllV2({ doc: real, grid, prevDoc: null, v1: null, today: TODAY }), a2 = computeAllV2({ doc: real, grid, prevDoc: null, v1: null, today: TODAY });
assert.deepEqual(a1, a2, "même entrée, même sortie");
assert.equal(Object.keys(a1).length, Object.keys(real.keys).length);
for (const [k, o] of Object.entries(a1)) { assert.ok(o.t == null || (o.t >= 0 && o.t <= 10), k + " : note hors 0–10"); assert.ok(o.lo == null || (o.lo <= o.hi)); assert.ok(["élevée", "moyenne", "faible", "non mesurable"].includes(o.conf)); }

// main : écrit, reste stable dans la journée, une ligne d'historique par jour
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "tension-v2-"));
for (const n of ["tension-facts.json", "tension.json"]) await fs.copyFile(path.join(DATA, n), path.join(tmp, n));
const quiet = () => {};
await main({ dir: tmp, today: TODAY, log: quiet });
const first = await fs.readFile(path.join(tmp, "tension-v2.json"), "utf8"), h1 = JSON.parse(await fs.readFile(path.join(tmp, "tension-v2-history.json"), "utf8"));
await main({ dir: tmp, today: TODAY, log: quiet });
const second = JSON.parse(await fs.readFile(path.join(tmp, "tension-v2.json"), "utf8")), h2 = JSON.parse(await fs.readFile(path.join(tmp, "tension-v2-history.json"), "utf8"));
assert.deepEqual(JSON.parse(first).keys, second.keys, "2e passage le même jour : mêmes notes"); assert.equal(h1.keys.hbm.length, 1); assert.equal(h2.keys.hbm.length, 1);
assert.equal(second.affiche, false, "la v2 est marquée non affichée");
await main({ dir: tmp, today: "2026-12-12", log: quiet });
assert.equal(JSON.parse(await fs.readFile(path.join(tmp, "tension-v2-history.json"), "utf8")).keys.hbm.length, 2, "un nouveau jour ajoute une ligne");
await fs.rm(tmp, { recursive: true, force: true });

// T7 « demande aval » : croissance annuelle du capex des cinq géants (courbe SEC)
import { buildDemandFacts } from "./faits-demande.mjs";
const DCFG = JSON.parse(await fs.readFile(new URL("../listes/faits-demande.json", import.meta.url), "utf8"));
const mk = (name, a, b, dA = "2026-09-30", dB = "2025-09-30") => ({ name, points: [{ d: dB, v: a }, { d: dA, v: b }] });
const curve = (series) => ({ curves: [{ id: "capex", series }] });
let dm = buildDemandFacts({ series: curve([mk("A", 10, 20), mk("B", 10, 20), mk("C", 10, 20), mk("D", 10, 20), mk("E", 10, 20, "2026-08-31", "2025-08-31")]), cfg: DCFG });
assert.equal(dm.yoy, 100); assert.equal(dm.facts.length, Object.keys(DCFG.composants).length); assert.equal(dm.facts[0].primary, true); assert.equal(dm.facts[0].as_of, "2026-09-30"); assert.equal(dm.facts[0].hold_until, "2027-01-08");
assert.equal(buildDemandFacts({ series: curve([mk("A", 10, 20), mk("B", 10, 20), mk("C", 10, 20)]), cfg: DCFG }).facts.length, 0, "moins de 4 sociétés comparables : aucun fait");
assert.equal(buildDemandFacts({ series: curve([mk("A", 10, 20), mk("B", 10, 20), mk("C", 10, 20), mk("D", 10, 20), { name: "E", points: [{ d: "2026-06-30", v: 5 }, { d: "2026-09-30", v: 9 }] }]), cfg: DCFG }).n, 4, "une société sans trimestre un an avant est ignorée");
assert.equal(buildDemandFacts({ series: null, cfg: DCFG }).facts.length, 0);
{ // le fait entre dans la famille T7 avec sa directivité propre, et passe par la carte de la grille
  const f = dm.facts.find((x) => x.keys[0] === "dies"), e = dm.facts.find((x) => x.keys[0] === "euv");
  assert.equal(familyOf(f, grid), "T7"); assert.equal(directivity(f, grid), 0.7); assert.equal(directivity(e, grid), 0.5);
  const r = scoreV2([f], doc([f], { dies: {} }), grid, "2026-12-12");
  assert.ok(r.raw > 8.5 && r.raw < 9.5, "+100 % de capex = demande très forte, note provisoire autour de 9 : " + r.raw);
}
{ // un fait de demande aval ne crée pas de « désaccord » avec les faits d'offre
  const s1 = F({ keys: ["dies"], kind: "util", value: 97 }), t7 = dm.facts.find((x) => x.keys[0] === "dies");
  const sans = scoreV2([s1], doc([s1], { dies: {} }), grid, "2026-12-12"), avec = scoreV2([s1, t7], doc([s1, t7], { dies: {} }), grid, "2026-12-12");
  assert.equal(avec.spread, sans.spread, "l'écart T7 n'entre pas dans l'accord");
}
{ // couverture mesurée sur les familles applicables
  const a = F({ keys: ["dies"], kind: "util", value: 97, primary: true, auto: true }), b = F({ id: "x2", keys: ["dies"], kind: "flag", flag: "booked", primary: true, auto: true });
  const g0 = { ...grid, applicables: undefined }, g1 = { ...grid, applicables: { dies: ["T5", "T6"] } };
  const c0 = scoreV2([a, b], doc([a, b], { dies: {} }), g0, "2026-12-12", "dies").c, c1 = scoreV2([a, b], doc([a, b], { dies: {} }), g1, "2026-12-12", "dies").c;
  assert.ok(c1 > c0, "2 familles sur 2 applicables : couverture pleine, confiance plus haute que 2 familles sur 4");
  assert.equal(scoreV2([a, b], doc([a, b], { dies: {} }), g1, "2026-12-12", "autre").c, c0, "un composant hors liste garde les 7 familles");
}
{ // dispersion pondérée : deux faits de même poids = leur écart ; un fait atypique à faible poids pèse peu
  const mk = (id, sub, extra = {}) => ({ id, keys: ["dies"], kind: "flag", flag: "booked", primary: true, auto: true, as_of: "2026-12-10", group: id, ...extra });
  const a = mk("a1", 0, { flag: "booked" }), b = mk("a2", 0, { flag: "easing" });
  const r2f = scoreV2([a, b], doc([a, b], { dies: {} }), grid, "2026-12-12", "dies");
  assert.ok(Math.abs(r2f.spread - 3) < 1e-6, "booked 8 / easing 5 de même poids : écart 3 : " + r2f.spread);
}
{ // directivité d'une déclaration : 0,9 si primaire avec citation vérifiée, 0,7 sinon
  const base = { id: "fp", keys: ["dies"], kind: "flag", flag: "booked", as_of: "2026-12-10", group: "x" };
  assert.equal(directivity({ ...base, primary: true, quote: "capacity is fully booked through 2027" }, grid), 0.9);
  assert.equal(directivity({ ...base, primary: true }, grid), 0.7, "primaire sans citation vérifiée");
  assert.equal(directivity({ ...base, quote: "x" }, grid), 0.7, "citation sans émetteur primaire");
}
{ // seuil « élevée » à 0,70 et libellé calé sur la valeur affichée (2 décimales)
  assert.equal(grid.confiance.seuils.elevee, 0.7);
}
console.log("test-moteur OK");
