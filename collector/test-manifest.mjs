// Garde-fous du manifeste : chaque fichier de données est inventorié, chaque source citée existe, rien n'est déclaré sans fichier.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { FILES, SOURCES, build } from "./manifest.mjs";
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "data");
let fails = 0; const ko = (m) => { fails++; console.error("  ✗ " + m); };
const present = fs.readdirSync(D).filter((f) => f.endsWith(".json") && f !== "manifest.json");
for (const f of present) if (!FILES[f]) ko(`${f} n'est pas inventorié dans collector/manifest.mjs`);
for (const f of Object.keys(FILES)) if (!present.includes(f)) ko(`${f} est inventorié mais n'existe pas`);
for (const [f, m] of Object.entries(FILES)) {
  if (!["collecte", "calcul", "editorial"].includes(m.nature)) ko(`${f} : nature inconnue`);
  for (const s of m.sources) if (!SOURCES[s]) ko(`${f} cite la source inconnue « ${s} »`);
}
for (const [id, s] of Object.entries(SOURCES)) {
  if (!["domaine_public", "libre", "attribution", "a_verifier"].includes(s.statut)) ko(`source ${id} : statut inconnu`);
  if (!["brut", "lien_titre"].includes(s.exposition)) ko(`source ${id} : exposition inconnue`);
}
// Les fichiers servis aux visiteurs (hors internes) doivent être déclarés dans le Worker, et inversement.
const w = fs.readFileSync(path.join(D, "..", "..", "worker.js"), "utf8");
const served = new Set([...w.match(/DATA_FILES = new Set\(\[([^\]]*)\]/)[1].matchAll(/"([a-z0-9-]+\.json)"/g)].map((m) => m[1]));
for (const f of served) if (f !== "manifest.json" && FILES[f] && FILES[f].interne) ko(`${f} est marqué interne mais servi par le Worker`);
if (!served.has("manifest.json")) ko("worker.js ne sert pas manifest.json");
const doc = await build();
if (Object.keys(doc.files).length !== Object.keys(FILES).length) ko("manifeste incomplet");
if (fails) { console.error(`test-manifest : ${fails} échec(s)`); process.exit(1); }
console.log("test-manifest : OK");
