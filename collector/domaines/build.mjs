// Assemble les fichiers publics qui mélangent l'infrastructure IA et les domaines :
//   public/data/watchlist.json = collector/listes/watchlist-base.json + les groupes de chaque collector/domaines/<slug>/watchlist.json
// À relancer après toute modification d'un dossier de domaine : `node collector/domaines/build.mjs` (--check : échoue si le fichier public n'est pas à jour).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPacks, mergeWatchlist, readWatchlistBase, HERE } from "./packs.mjs";

export const WATCHLIST_FILE = path.join(HERE, "..", "..", "public", "data", "watchlist.json");
export const buildWatchlist = (packs = loadPacks()) => JSON.stringify(mergeWatchlist(readWatchlistBase(), packs), null, 1);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const want = buildWatchlist(), have = fs.existsSync(WATCHLIST_FILE) ? fs.readFileSync(WATCHLIST_FILE, "utf8") : "";
  if (process.argv.includes("--check")) {
    if (want !== have) { console.error("public/data/watchlist.json n'est pas à jour : lancer `node collector/domaines/build.mjs` et le commiter."); process.exit(1); }
    console.log("watchlist.json à jour");
  } else if (want !== have) { fs.writeFileSync(WATCHLIST_FILE, want); console.log("watchlist.json régénéré"); } else console.log("watchlist.json inchangé");
}
