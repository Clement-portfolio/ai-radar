import assert from "node:assert/strict";
import fs from "node:fs";
import { applyLayers, labelOf, LAYER_COMPONENT } from "./couches.mjs";

// données figées (layers.json avant la première application) : le vrai fichier change chaque jour et ne doit pas faire échouer le test
const real = fs.readFileSync(new URL("./fixtures/layers-avant-couches.json", import.meta.url), "utf8");
const T = (o) => ({ keys: o });
const today = "2026-12-18";

// libellés : mêmes mots que le site
assert.deepEqual([4, 5, 6, 7, 8, 9].map(labelOf), ["Modéré", "Modéré", "Élevé", "Élevé", "Critique", "Critique"]);
assert.deepEqual(LAYER_COMPONENT, { puces: "dies", memoire: "hbm", fonderie: "tsmc", energie: "gas" });

// sans note calculée fiable, le fichier est identique à l'octet
const none = applyLayers({ text: real, tension: T({ dies: { t: null }, hbm: { t: 8, stale: true } }), today });
assert.equal(none.text, real, "aucun changement sans note fiable");
assert.deepEqual(none.changed, []);
assert.ok(none.skipped.includes("puces") && none.skipped.includes("memoire"));

// avec les notes calculées : seules les couches de la correspondance bougent, le reste du fichier est inchangé
const r = applyLayers({ text: real, tension: T({ dies: { t: 8 }, hbm: { t: 8 }, tsmc: { t: 8 }, gas: { t: 9 } }), today });
const doc = JSON.parse(r.text), by = Object.fromEntries(doc.layers.map((l) => [l.id, l]));
assert.equal(by.puces.tension, 8); assert.equal(by.puces.tension_label, "Critique"); assert.equal(by.puces.tension_src, "calculée");
assert.equal(by.memoire.tension, 8); assert.equal(by.memoire.tension_label, "Critique");
assert.equal(by.fonderie.tension, 8); assert.equal(by.energie.tension, 9);
const orig = Object.fromEntries(JSON.parse(real).layers.map((l) => [l.id, l]));
for (const id of ["apps", "modeles", "datacenters", "orbite"]) assert.deepEqual(by[id], orig[id], id + " : saisie à la main, intacte");
assert.deepEqual(r.changed.map((c) => c.id).sort(), ["energie", "fonderie", "memoire", "puces"].sort().filter((x) => x), "les couches de la correspondance reçoivent la source");
assert.equal(by.puces.key_stat, orig.puces.key_stat, "textes intacts");
// première application : l'historique saisi à la main n'est pas comparable, on repart de zéro (pas de faux mouvement)
assert.deepEqual(by.puces.history, [{ d: today, t: 8 }]);
// même jour, même note : idempotent à l'octet
assert.equal(applyLayers({ text: r.text, tension: T({ dies: { t: 8 }, hbm: { t: 8 }, tsmc: { t: 8 }, gas: { t: 9 } }), today }).text, r.text);
// jour suivant : un point de plus ; même jour, nouvelle note : le point du jour est remplacé
const r2 = applyLayers({ text: r.text, tension: T({ dies: { t: 9 } }), today: "2026-12-19" });
assert.deepEqual(JSON.parse(r2.text).layers.find((l) => l.id === "puces").history, [{ d: today, t: 8 }, { d: "2026-12-19", t: 9 }]);
const r3 = applyLayers({ text: r2.text, tension: T({ dies: { t: 8 } }), today: "2026-12-19" });
assert.deepEqual(JSON.parse(r3.text).layers.find((l) => l.id === "puces").history, [{ d: today, t: 8 }, { d: "2026-12-19", t: 8 }]);
// le fichier reste sur une ligne par couche
assert.equal(r.text.split("\n").length, real.split("\n").length);
console.log("test-couches OK");
