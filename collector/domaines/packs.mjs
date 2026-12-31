// Dossiers de domaine : tout ce qui est propre à un secteur (Espace, Robotique…) vit dans collector/domaines/<slug>/.
// Le code commun (collector/*.mjs, public/app.js) ne contient aucune donnée de secteur : il lit ces dossiers.
// Format et règles : collector/domaines/README.md et AGENTS.md.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PACKS_DIR = HERE;

/** Fichiers d'un dossier de domaine. « domaine.json » est obligatoire ; les autres sont facultatifs (un domaine peut commencer par sa seule watchlist et ses flux). */
export const PACK_FILES = ["domaine.json", "watchlist.json", "flux-rss.json", "sec.json", "personnes.json", "chaine.json", "fiches.json", "live.json"];

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const tryJson = (file) => { try { return readJson(file); } catch (e) { if (e.code === "ENOENT") return null; throw new Error(`${file} : ${e.message}`); } };

/** Un dossier → un objet « pack ». Les expressions des personnes sont compilées ici, une seule fois. */
export function loadPack(dir) {
  const domaine = readJson(path.join(dir, "domaine.json"));
  const slug = path.basename(dir);
  const pers = tryJson(path.join(dir, "personnes.json"));
  return {
    slug, dir, domaine, id: domaine.id,
    watchlist: tryJson(path.join(dir, "watchlist.json")) || { groups: [] },
    rss: (tryJson(path.join(dir, "flux-rss.json")) || {}).rss || [],
    sec: (tryJson(path.join(dir, "sec.json")) || {}).companies || [],
    personnes: pers && { sujet: pers.sujet ? new RegExp(pers.sujet, pers.sujet_flags || "i") : null, people: (pers.people || []).map((p) => ({ ...p, re: new RegExp(p.re, p.re_flags || "") })) },
    chaine: tryJson(path.join(dir, "chaine.json")),
    fiches: (tryJson(path.join(dir, "fiches.json")) || {}).actors || {},
    live: tryJson(path.join(dir, "live.json")) || {},
  };
}

/** Tous les domaines, dans l'ordre alphabétique des dossiers (ordre stable pour les fichiers produits). */
export function loadPacks(root = PACKS_DIR) {
  return fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(root, e.name, "domaine.json"))).map((e) => e.name).sort().map((n) => loadPack(path.join(root, n)));
}

/** Nom du fichier produit dans public/data : <genre>-<slug>.json, sauf exception historique déclarée dans domaine.json (« fichiers »). */
export const dataFile = (pack, kind) => pack.domaine.fichiers?.[kind] || `${kind}-${pack.slug}.json`;
/** Genres de fichiers produits pour un domaine. */
export const KINDS = ["chain", "acteurs", "insiders", "live"];
export const dataFiles = (pack) => KINDS.map((k) => dataFile(pack, k));

/** Configuration de classement (ancien listes/domaines.json) : ce que lit domaines.mjs et que le site reprend tel quel. */
export const domainsConfig = (packs = loadPacks()) => ({ domains: packs.map((p) => { const { slug, alias_acteurs, etage_par_groupe, modules, fichiers, ...d } = p.domaine; return d; }) });

/** Watchlist publique = base (infrastructure IA) + groupes de chaque domaine. À régénérer par `node collector/domaines/build.mjs`. */
export function mergeWatchlist(base, packs = loadPacks()) {
  return { ...base, groups: [...base.groups, ...packs.flatMap((p) => p.watchlist.groups || [])] };
}
export const readWatchlistBase = () => readJson(path.join(HERE, "..", "listes", "watchlist-base.json"));

/** Flux RSS : liste commune + flux de chaque domaine. */
export function mergeRss(cfg, packs = loadPacks()) {
  return { ...cfg, rss: [...cfg.rss, ...packs.flatMap((p) => p.rss || [])] };
}
export const readRssConfig = (file = path.join(HERE, "..", "listes", "flux-rss.json"), packs = loadPacks()) => mergeRss(readJson(file), packs);
