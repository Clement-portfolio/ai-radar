// Vérifie la cohérence des catégories du site (public/categories.js) avec le code du front, l'HTML et les couches du collecteur.
import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
import { loadPacks, domainsConfig } from "./domaines/packs.mjs";
const root = new URL("../", import.meta.url);
const rd = (f) => fs.readFileSync(new URL(f, root), "utf8");
const app = rd("public/app.js"), html = rd("public/index.html"), col = rd("collector/collect.mjs");
const CATS = JSON.parse(vm.runInNewContext(rd("public/categories.js") + ";JSON.stringify(CATEGORIES)"));
const TABS = JSON.parse(app.match(/var TABS=(\[[^\]]*\])/)[1]);
const LAYERS = JSON.parse(col.match(/const LAYERS = (\[[^\]]*\])/)[1]);
// boutons du panneau « Données » : ils viennent de PN_DATA (app.js), un par page et par secteur
const PN = vm.runInNewContext(app.match(/var PN_DATA=(\[[\s\S]*?\]);\s*\nfunction pnCur/)[1].replace(/\n/g, " ").replace(/;\s*$/, ""));
const navTabs = [...new Set(PN.flatMap((it) => Object.values(it.t)))];
assert.ok(/id="pn-sec"/.test(html) && /id="pn-dat"/.test(html) && /id="tsw"/.test(html) && /data-lang="fr"/.test(html), "le panneau (Secteurs, Données, Langues, Thème) doit être dans index.html");

assert.deepEqual(CATS.map((c) => c.id), ["ia", "infra", "plateformes", "applications"], "catégories attendues, dans cet ordre");
assert.equal(new Set(CATS.map((c) => c.id)).size, CATS.length);
const seen = new Map();
for (const c of CATS) {
  assert.ok(c.label && c.label_en && c.intro && c.intro_en, `${c.id} : libellés FR/EN et introduction requis`);
  assert.ok(c.tabs.some((t) => t.split("/")[0] === c.home), `${c.id} : la page d'accueil ${c.home} doit être dans ses onglets`);
  for (const t of c.tabs) assert.ok(TABS.includes(t.split("/")[0]), `${c.id} : onglet inconnu ${t}`);
  for (const l of c.layers || []) {
    assert.ok(LAYERS.includes(l), `${c.id} : couche inconnue ${l}`);
    assert.ok(!seen.has(l), `couche ${l} dans deux catégories (${seen.get(l)} et ${c.id})`);
    seen.set(l, c.id);
  }
}
assert.equal(CATS[0].layers, null, "la vue macro ne filtre rien");
// la vue macro donne accès à tous les onglets du menu ; chaque bouton du menu est dans au moins une catégorie
// exception : « chaine-espace » (Chaîne de valeur de l'Espace) n'existe que dans Applications, pour ne pas doubler le bouton « Chaîne de valeur » de la vue macro
const SEULEMENT_APPLICATIONS = ["espace", "chaine-espace", "acteurs-espace", "insiders-espace", "domaines", "marche-espace", "infrastructure", "carte", "plateformes"];
for (const t of navTabs) if (!SEULEMENT_APPLICATIONS.includes(t)) assert.ok(CATS[0].tabs.includes(t), `onglet du menu ${t} absent de la vue macro`);
// « espace » (Général d'un domaine) est atteint par le bouton Général quand un domaine est choisi : il n'a pas de bouton propre
const SANS_BOUTON = ["espace"];
for (const c of CATS) for (const t of c.tabs) if (!["une", c.home, ...SANS_BOUTON].includes(t)) assert.ok(navTabs.includes(t), `${c.id} : ${t} n'a pas de bouton dans le menu`);
// chaque bouton du panneau, pour un secteur, pointe vers un onglet de ce secteur
for (const it of PN) for (const [k, t] of Object.entries(it.t)) assert.ok(CATS.find((c) => c.id === k).tabs.includes(t), `panneau : ${it.fr} → ${t} absent du secteur ${k}`);
// les couches hors catégories (financement, régulation…) ne sont visibles qu'en vue macro : la liste doit rester explicite
const hors = LAYERS.filter((l) => !seen.has(l));
assert.deepEqual(hors.sort(), ["Autre", "Financement", "Recherche", "Régulation"].sort(), `couches sans catégorie inattendues : ${hors}`);
// chaque domaine de domaines.json vit dans Applications
const dom = domainsConfig(loadPacks()); // dossiers collector/domaines/<slug>/
assert.ok(CATS.find((c) => c.id === "infra").label === "Infrastructure IA" && CATS.find((c) => c.id === "plateformes").label === "Modèles et Clouds" && CATS.find((c) => c.id === "applications").label === "Applications de l'IA");
assert.ok(dom.domains.length >= 1 && CATS.find((c) => c.id === "applications").tabs.includes("domaines"));
assert.ok(CATS.find((c) => c.id === "applications").tabs.includes("chaine-espace") && navTabs.includes("chaine-espace") && TABS.includes("chaine-espace"), "la chaîne de valeur de l'Espace doit être dans Applications, le menu et TABS");
assert.ok(!CATS[0].tabs.includes("chaine-espace"), "pas de doublon du bouton Chaîne de valeur dans la vue macro");
// « bientôt » = domaines pas encore créés : un domaine existant n'y figure pas (doublon dans le menu)
const bientot = CATS.find((c) => c.id === "applications").soon || [];
for (const d of dom.domains) assert.ok(!bientot.some((x) => x.label === d.label || x.label_en === d.label_en), `« ${d.label} » est déjà un domaine : le retirer de soon dans categories.js`);
console.log("test-categories : OK");
