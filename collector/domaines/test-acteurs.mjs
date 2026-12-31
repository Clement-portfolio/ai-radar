// Tests hors ligne des fiches « Acteurs » de l'Espace : liste retenue, forme identique à l'infrastructure IA, sources, conversion en dollars.
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildActeursDomaine, acteursList } from "./acteurs.mjs";
import { slug } from "../acteurs.mjs";
import { loadPacks } from "./packs.mjs";
const PACK = loadPacks().find((p) => p.slug === "espace");

const J = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const watch = J("../../public/data/watchlist.json"), doc = J("../../public/data/acteurs-espace.json"), fiches = J("./espace/fiches.json").actors;

// liste : exactement les sociétés marquées « ac », toutes dans la watchlist globale (Actualités, Insiders), qui reste plus large
const list = acteursList(watch, "space").map((c) => c.n);
assert.equal(list.length, 19, "19 acteurs retenus");
assert.ok(list.includes("HawkEye 360") && list.includes("MDA Space") && list.includes("Capella Space"), "HawkEye 360, MDA Space, Capella retenus");
const global = watch.groups.flatMap((g) => g.cos).length;
assert.ok(global > list.length, "la watchlist globale reste plus large que la liste des Acteurs");
assert.deepEqual(doc.actors.map((a) => a.id).sort(), list.map(slug).sort(), "une fiche par acteur retenu");
const ids = new Set(doc.actors.map((a) => a.id));

for (const a of doc.actors) {
  assert.equal(a.sector, "espace", a.id + " : secteur");
  assert.ok(a.n && a.pays && a.roles.length && a.desc, a.id + " : nom, pays, rôle, description");
  for (const g of a.rivals || []) for (const r of g.ids) assert.ok(ids.has(r) && r !== a.id, a.id + " : concurrent connu et différent");
  const sg = a.fin && a.fin.segment;
  if (sg) { assert.ok(sg.value > 0 && sg.url && sg.src && sg.end, a.id + " : chiffre d'affaires sourcé et daté"); if (sg.cur && sg.cur !== "USD") assert.ok(sg.fx && sg.usd > 0 && sg.fx.rate > 0, a.id + " : converti en dollars au taux du jour"); }
  const b = a.fin && a.fin.backlog; if (b) assert.ok(b.url || b.u, a.id + " : carnet sourcé");
  for (const c of a.clients || []) assert.ok(c.src && c.u, a.id + " : client sourcé");
  for (const m of a.markets || []) assert.ok(m.src && m.u, a.id + " : part sourcée");
  if (a.rank) assert.ok(a.rank.src && a.rank.u, a.id + " : rang sourcé");
}
// fiches éditoriales : toutes sourcées, aucune société hors liste
for (const [id, f] of Object.entries(fiches)) {
  assert.ok(ids.has(id), id + " : société de la liste");
  if (f.segment) assert.ok(f.segment.url && f.segment.src && f.segment.end, id + " : CA éditorial sourcé");
  for (const c of f.clients || []) assert.ok(c.src && c.u, id + " : client sourcé");
}
// couverture minimale : CA ou carnet pour les cotées américaines, lancements classés pour SpaceX/CASC/Rocket Lab
for (const id of ["rocket-lab", "firefly-aerospace", "ast-spacemobile", "viasat", "planet-labs", "redwire", "intuitive-machines", "voyager-technologies", "blacksky-technology", "iridium"]) assert.ok(doc.actors.find((a) => a.id === id).fin.segment, id + " : CA lu à la SEC");
assert.ok(doc.actors.find((a) => a.id === "spacex").fin.segment.value > 1e10, "SpaceX : CA du trimestre");
for (const id of ["spacex", "casc", "rocket-lab"]) assert.ok(/lancements 2026/.test(doc.actors.find((a) => a.id === id).rank.text), id + " : rang des lancements");

// construction : sans fiche ni SEC, rien n'est inventé
const empty = buildActeursDomaine({ pack: PACK, watchlist: watch, chain: J("../../public/data/chain-espace.json"), sec: null, fiches: {}, live: null, now: 0 });
assert.equal(empty.actors.length, 19);
assert.ok(empty.actors.every((a) => !a.fin?.segment && !(a.clients || []).length), "sans source : rien de chiffré");
console.log("test-acteurs : OK");
