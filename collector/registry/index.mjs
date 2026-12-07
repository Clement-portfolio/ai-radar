// Lecture et déduction des registres. Les sources et onglets d'une collecte ne sont jamais saisis : ils se déduisent des fichiers produits.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { FILES } from "../manifest.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const rd = (n) => JSON.parse(fs.readFileSync(path.join(HERE, n), "utf8"));

export const sources = () => rd("sources.json").sources;
export const collectes = () => rd("collectes.json").collectes;
export const onglets = () => rd("onglets.json");

// Pour chaque collecte : sources (union des sources de ses fichiers) et onglets (union des onglets qui affichent ses fichiers).
export function derive() {
  const on = onglets().onglets, out = {};
  for (const [id, c] of Object.entries(collectes())) {
    const src = new Set(), tabs = new Set();
    for (const f of c.sorties) {
      for (const s of (FILES[f] && FILES[f].sources) || []) src.add(s);
      for (const [tab, files] of Object.entries(on)) if (files.includes(f)) tabs.add(tab);
    }
    out[id] = { sources: [...src].sort(), onglets: [...tabs] };
  }
  return out;
}
