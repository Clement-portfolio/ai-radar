// Cohérence des registres (hors réseau) : sources, collectes, onglets, manifeste, code du front et workflows.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { SOURCES, FILES } from "./manifest.mjs";
import { sources, collectes, onglets, derive } from "./registry/index.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..");
const errs = []; const ko = (m) => errs.push(m);
const src = sources(), col = collectes(), on = onglets();
const FAMILLES = ["fil", "donnees", "modele"], USAGES = ["fil", "partagee", "modele"], STATUTS = ["domaine_public", "libre", "attribution", "a_verifier"];

// sources
for (const [id, s] of Object.entries(src)) {
  if (!FAMILLES.includes(s.famille)) ko(`source ${id} : famille « ${s.famille} » inconnue`);
  if (!USAGES.includes(s.usage)) ko(`source ${id} : usage « ${s.usage} » inconnu`);
  if (!STATUTS.includes(s.statut)) ko(`source ${id} : statut « ${s.statut} » inconnu`);
  if (!["actif", "a_ajouter"].includes(s.etat)) ko(`source ${id} : etat « ${s.etat} » inconnu`);
  if (s.famille === "modele" && s.usage !== "modele") ko(`source ${id} : famille modele mais usage ${s.usage}`);
  if (s.etat === "a_ajouter") {
    if (!s.collecte_cible || !col[s.collecte_cible]) ko(`source ${id} : collecte_cible « ${s.collecte_cible} » absente de collectes.json`);
    if (!s.verification) ko(`source ${id} : une source à ajouter doit porter sa verification`);
  }
  if (s.liste && !fs.existsSync(path.join(HERE, s.liste))) ko(`source ${id} : liste ${s.liste} introuvable`);
}
// sources actives ↔ manifeste (une seule vérité sur les licences)
for (const [id, m] of Object.entries(SOURCES)) {
  if (!src[id]) { ko(`source ${id} du manifeste absente du registre`); continue; }
  if (src[id].statut !== m.statut) ko(`source ${id} : statut ${src[id].statut} (registre) ≠ ${m.statut} (manifeste)`);
}
for (const [id, s] of Object.entries(src)) if (s.etat === "actif" && !SOURCES[id]) ko(`source active ${id} absente du manifeste`);
// une source à ajouter ne peut être lue par aucun fichier du manifeste
for (const [f, m] of Object.entries(FILES)) for (const id of m.sources || []) {
  if (!src[id]) ko(`${f} : source ${id} absente du registre`);
  else if (src[id].etat === "a_ajouter") ko(`${f} lit la source ${id} qui n'est pas encore activée`);
}

// collectes
const produits = new Map();
for (const [id, c] of Object.entries(col)) {
  if (![1, 2].includes(c.logique)) ko(`collecte ${id} : logique ${c.logique} invalide`);
  if (!["auto", "semi", "manuel"].includes(c.mode)) ko(`collecte ${id} : mode ${c.mode} invalide`);
  if (c.etat === "actif") {
    if (!fs.existsSync(path.join(HERE, c.script))) ko(`collecte ${id} : script ${c.script} introuvable`);
    for (const f of c.sorties) {
      if (!FILES[f]) ko(`collecte ${id} : sortie ${f} absente du manifeste`);
      if (produits.has(f)) ko(`${f} produit par deux collectes (${produits.get(f)}, ${id})`); produits.set(f, id);
    }
  } else if (c.sorties.length) ko(`collecte ${id} : à construire mais déclare des sorties`);
}
// sorties partielles : une collecte qui ne réécrit que certains champs d'un fichier produit ailleurs (ex. la tension de quelques couches) ; le fichier doit avoir un producteur principal
for (const [id, c] of Object.entries(collectes)) for (const f of c.sorties_partielles || []) {
  if (!FILES[f]) ko(`collecte ${id} : sortie partielle ${f} absente du manifeste`);
  if (c.sorties.includes(f)) ko(`collecte ${id} : ${f} déclaré à la fois en sortie et en sortie partielle`);
  if (!produits.has(f)) ko(`collecte ${id} : sortie partielle ${f} sans producteur principal`);
}
for (const [id, s] of Object.entries(src)) if (s.etat === "a_ajouter" && col[s.collecte_cible] && col[s.collecte_cible].etat === "actif" && !["collect"].includes(s.collecte_cible)) ko(`source ${id} : ne peut cibler une collecte déjà active sans passer par la revue`);

// workflows : un script lancé par un workflow doit être dans le registre
const wf = fs.readdirSync(path.join(ROOT, ".github", "workflows")).map((f) => fs.readFileSync(path.join(ROOT, ".github", "workflows", f), "utf8")).join("\n");
const declared = new Set(Object.values(col).map((c) => c.script).filter(Boolean));
for (const m of wf.matchAll(/node collector\/([\w\/-]+\.mjs)/g)) {
  const s = m[1]; if (/^(modele\/)?test-|^test/.test(path.basename(s))) continue;
  if (!declared.has(s) && !["apply-proposals.mjs"].includes(s)) ko(`le workflow lance ${s}, absent de collectes.json`);
}

// onglets ↔ fichiers ↔ code du front
const pub = path.join(ROOT, "public");
const reads = {};
for (const f of Object.keys(on.lu_par)) {
  const txt = fs.readFileSync(path.join(pub, f), "utf8"); const found = new Set();
  for (const m of txt.matchAll(/data\/([a-z0-9-]+\.json)/g)) found.add(m[1]);
  // app.js charge désormais les JSON via une table explicite de noms (chargement différé).
  if(f==="app.js"){
    const table=txt.match(/var DATA_FILES\s*=\s*\{([^}]+)\}/);
    if(!table)ko("app.js : table DATA_FILES introuvable");
    else for(const m of table[1].matchAll(/(?:^|,)\s*[\w]+:\s*"([a-z0-9-]+)"/g))found.add(m[1]+".json");
  }
  reads[f] = found;
  for (const d of on.lu_par[f]) if (!found.has(d)) ko(`onglets.json dit que ${f} lit ${d}, le code ne le fait pas`);
  for (const d of found) if (!on.lu_par[f].includes(d)) ko(`${f} lit ${d}, absent de onglets.json (lu_par)`);
}
const placed = new Set(Object.values(on.onglets).flat());
for (const set of Object.values(reads)) for (const d of set) if (!placed.has(d)) ko(`${d} est lu par le site mais n'apparaît dans aucun onglet de onglets.json`);
for (const d of placed) if (!FILES[d]) ko(`onglets.json cite ${d}, absent du manifeste`);

// serveur : tout fichier lu par le site est servi
const srv = fs.readFileSync(path.join(ROOT, "server.js"), "utf8");
for (const set of Object.values(reads)) for (const d of set) if (!srv.includes(`"${d}"`)) ko(`${d} est lu par le site mais absent de DATA_FILES (server.js)`);


// chemins : tout fichier de listes/ cité dans le code existe
for (const f of fs.readdirSync(HERE).filter((n) => n.endsWith(".mjs") && !n.startsWith("test"))) {
  const code = fs.readFileSync(path.join(HERE, f), "utf8");
  for (const m of code.matchAll(/"listes"\s*,\s*"([\w.-]+\.json)"|\.\/listes\/([\w.-]+\.json)/g)) {
    const n = m[1] || m[2]; if (!fs.existsSync(path.join(HERE, "listes", n))) ko(`${f} lit listes/${n}, introuvable`);
  }
}

// la déduction tourne
const dv = derive(); if (!dv.tension || !dv.tension.onglets.includes("infrastructure")) ko("déduction : la tension devrait apparaître dans Infrastructure");

if (errs.length) { console.error(errs.map((e) => "✗ " + e).join("\n")); process.exit(1); }
console.log(`registre : OK (${Object.keys(src).length} sources, ${Object.keys(col).length} collectes, ${placed.size} fichiers affichés)`);
