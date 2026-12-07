// Tests de la notation de tension (hors réseau).
import assert from "node:assert/strict";
import { interp, subScore, freshWeight, scoreKey, publish, computeAll, updateHistory, dayNum, frDate } from "./tension.mjs";
import fs from "node:fs";

const doc = JSON.parse(fs.readFileSync(new URL("../../public/data/tension-facts.json", import.meta.url), "utf8"));
const M = doc.maps, FR = doc.fresh;

// grille de conversion : points d'ancrage et bornes
assert.equal(interp(M.gap.pts, 0), 1); assert.equal(interp(M.gap.pts, 30), 9); assert.equal(interp(M.gap.pts, 99), 9.5);
assert.equal(interp(M.gap.pts, 15), 7, "interpolation linéaire entre 10 % (6) et 20 % (8)");
assert.equal(interp(M.lead.pts, 156), 9); assert.ok(interp(M.util.pts, 97.3) > 8 && interp(M.util.pts, 97.3) < 8.2);
assert.equal(subScore({ kind: "flag", flag: "booked" }, M), 8); assert.equal(subScore({ kind: "note" }, M), null);
assert.throws(() => subScore({ kind: "gap" }, M), /valeur manquante/); assert.throws(() => subScore({ kind: "inconnu", value: 1 }, M), /inconnu/);

// fraîcheur : plein poids, décroissance, exclusion
assert.equal(freshWeight(90, FR), 1); assert.equal(freshWeight(135, FR), 0.75); assert.equal(freshWeight(180, FR), 0.5); assert.equal(freshWeight(181, FR), 0);
assert.equal(freshWeight(270, FR, 270), 0.5, "durée de validité propre à un fait"); assert.equal(freshWeight(-3, FR), 1);

// jours et dates
assert.equal(dayNum("2026-12-03") - dayNum("2026-11-26"), 7); assert.equal(frDate("2026-10-01"), "1er oct. 2026"); assert.equal(frDate("2026-10-15", true), "oct. 2026");

// note d'un composant : moyenne pondérée, fait périmé exclu, fait remplacé exclu, contexte hors calcul
const T = "2026-12-03", mk = (id, kind, value, as_of, o = {}) => ({ id, keys: ["x"], kind, value, as_of, l: id, l_en: id, src: "s", u: "https://x", group: o.group || id, ...o });
let r = scoreKey([mk("a", "gap", 30, "2026-12-01"), mk("b", "gap", 10, "2026-11-20"), mk("c", "gap", 50, "2025-01-01"), mk("n", "note", null, "2026-12-01")], doc, T);
assert.equal(r.nUsed, 2); assert.equal(r.nStale, 1); assert.equal(r.raw, 7.5); assert.equal(r.rows.find((x) => x.f.id === "n").state, "note");
r = scoreKey([mk("old", "gap", 10, "2026-09-01", { superseded_by: "new" }), mk("new", "gap", 30, "2026-12-01")], doc, T);
assert.equal(r.nUsed, 1); assert.equal(r.raw, 9); assert.equal(r.rows.find((x) => x.f.id === "old").state, "replaced");
r = scoreKey([mk("old", "gap", 10, "2026-09-01", { superseded_by: "new" }), mk("new", "gap", 30, "2025-01-01")], doc, T);
assert.equal(r.nUsed, 1, "le fait plus récent est lui-même périmé : l'ancien redevient utilisable (s'il est valide)");
assert.equal(scoreKey([mk("z", "gap", 30, "2025-01-01")], doc, T).conf, "non mesurable");

// confiance
const three = [mk("a", "gap", 30, "2026-12-01", { group: "g1", primary: true }), mk("b", "sold", 24, "2026-12-01", { group: "g2" }), mk("c", "gap", 30, "2026-12-01", { group: "g3" })];
assert.equal(scoreKey(three, doc, T).conf, "élevée");
assert.equal(scoreKey(three.slice(0, 1), doc, T).conf, "faible", "un seul fait : faible");
assert.equal(scoreKey([mk("a", "gap", 30, "2026-12-01", { group: "g", primary: true }), mk("b", "sold", 24, "2026-12-01", { group: "g", primary: true })], doc, T).conf, "moyenne", "source primaire unique, deux faits");
assert.equal(scoreKey([mk("a", "gap", 30, "2026-12-01", { group: "g1" }), mk("b", "gap", 30, "2026-12-01", { group: "g1" })], doc, T).conf, "faible", "même source, non primaire");
assert.equal(scoreKey([mk("a", "gap", 30, "2026-12-01", { group: "g1" }), mk("b", "gap", 2, "2026-12-01", { group: "g2" }), mk("c", "gap", 30, "2026-12-01", { group: "g3" })], doc, T).conf, "faible", "faits qui divergent fortement : faible");
assert.equal(scoreKey([mk("a", "gap", 30, "2026-12-01", { group: "g1" }), mk("b", "gap", 1, "2026-12-01", { group: "g2" })], doc, T).spread >= 4, true);
const aged = ["2026-04-01", "2026-04-01", "2026-04-01"].map((d, i) => mk("a" + i, "gap", 30, d, { group: "g" + i, primary: i == 0, valid_days: 270 }));
assert.equal(scoreKey(aged, doc, T).conf, "moyenne", "faits vieillissants : plafonné à moyenne");

// publication : arrondi, plafond 9, rupture = 10, ±1 par semaine
const res = (raw) => ({ raw });
assert.deepEqual(publish(res(7.4), null, T, false), { t: 7, changed: T, stale: false, target: 7 });
assert.equal(publish(res(9.8), null, T, false).t, 9, "10 réservé à la rupture avérée"); assert.equal(publish(res(8), null, T, true).t, 10);
assert.equal(publish(res(3), { t: 8, changed: "2026-11-20" }, T, false).t, 7, "une marche d'un point par semaine");
assert.equal(publish(res(3), { t: 8, changed: "2026-11-30" }, T, false).t, 8, "moins de 7 jours depuis le dernier changement : on attend");
assert.equal(publish(res(8.2), { t: 8, changed: "2026-11-01" }, T, false).changed, "2026-11-01", "pas de changement : date conservée");
const st = publish(res(null), { t: 8, changed: "2026-11-01" }, T, false); assert.equal(st.t, 8); assert.equal(st.stale, true);
assert.equal(publish(res(null), null, T, false).t, null);

// coût d'envoi : plus le prix au kilo est haut, plus la note est haute ; une étape qui détend est comptée et signalée
assert.equal(subScore({ kind: "kgcost", value: 3600 }, M), 9); assert.ok(subScore({ kind: "kgcost", value: 200 }, M) <= 3.01);
assert.equal(subScore({ kind: "flag", flag: "easing" }, M), 5);
// calcul complet sur le fichier de faits : chaque composant prioritaire a une note entière entre 1 et 9, des faits sourcés et datés
const all = computeAll({ doc, prevDoc: null, today: T });
assert.deepEqual(Object.keys(all).sort(), ["dies", "euv", "fnd", "gas", "hbm", "ip", "olnc", "opt", "osat", "sub", "tsmc", "trf"].sort());
assert.ok(all.olnc.easing >= 1 && all.osat.easing >= 1 && all.dies.easing === 0, "détente comptée là où un fait la documente");
for (const [k, o] of Object.entries(all)) {
  assert.ok(Number.isInteger(o.t) && o.t >= 1 && o.t <= 9, k + " : note entière 1 à 9");
  assert.ok(["élevée", "moyenne", "faible"].includes(o.conf), k + " : confiance");
  for (const f of o.facts) { assert.match(f.u, /^https:\/\//, k + " : lien"); assert.ok(f.src && f.as_of && f.l && f.l_en, k + " : fait complet"); }
}
for (const f of doc.facts) { assert.match(f.as_of, /^\d{4}-\d{2}-\d{2}$/); assert.ok(dayNum(f.as_of) <= dayNum(T), f.id + " : date dans le futur"); f.keys.forEach((k) => assert.ok(doc.keys[k], f.id + " : composant inconnu " + k)); }
// rejouer le même jour ne change rien ; huit jours plus tard les faits ont vieilli mais la note ne bouge pas de plus d'un point
const again = computeAll({ doc, prevDoc: { keys: all }, today: T });
for (const k of Object.keys(all)) assert.equal(again[k].t, all[k].t);
const later = computeAll({ doc, prevDoc: { keys: all }, today: "2026-12-11" });
for (const k of Object.keys(all)) assert.ok(Math.abs(later[k].t - all[k].t) <= 1, k);

// historique : première mesure repart de zéro, une ligne par jour, ajout si changement ou après 7 jours
const pk = { dies: ["dies", "rack"] };
let h = { v: 1, parts: { dies: [["2026-12-03", 8]], rack: [["2026-12-03", 8]] } };
updateHistory(h, { dies: { t: 7 } }, pk, T, null); assert.deepEqual(h.parts.dies, [[T, 7]], "première mesure : historique repart de zéro");
updateHistory(h, { dies: { t: 7 } }, pk, T, { keys: { dies: {} } }); assert.deepEqual(h.parts.dies, [[T, 7]], "même jour, même note : rien");
updateHistory(h, { dies: { t: 6 } }, pk, "2026-12-04", { keys: { dies: {} } }); assert.deepEqual(h.parts.rack, [[T, 7], ["2026-12-04", 6]]);
updateHistory(h, { dies: { t: 6 } }, pk, "2026-12-08", { keys: { dies: {} } }); assert.equal(h.parts.dies.length, 2, "note inchangée depuis moins de 7 jours : pas de nouvelle ligne");
updateHistory(h, { dies: { t: 6 } }, pk, "2026-12-12", { keys: { dies: {} } }); assert.equal(h.parts.dies.length, 3, "7 jours : point de confirmation");
console.log("Tests tension : OK");
