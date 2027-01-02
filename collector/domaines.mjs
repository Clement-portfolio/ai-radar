// What's Going On? — domaines d'application de l'IA (espace d'abord) : produit public/data/domaines.json.
// Le site reprend « pattern » et « sources » pour classer lui-même les articles du flux (y compris le flux rapide, plus récent que ce fichier) ;
// ce fichier ajoute le comptage par période. Aucun appel externe, aucun coût IA.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileWatchlist, tagText, itemText, titleText } from "./watch.mjs";
import { slug } from "./acteurs.mjs";
import { loadPacks, domainsConfig, dataFile, KINDS } from "./domaines/packs.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Les domaines (règles de classement, chaîne de valeur) viennent des dossiers collector/domaines/<slug>/ ; ce fichier n'en contient aucun.
export const PACKS = loadPacks();
export const CFG = domainsConfig(PACKS);
export const CHAINS = Object.fromEntries(PACKS.filter((p) => p.chaine).map((p) => [p.id, p.chaine]));

const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Groupes de la watchlist rattachés à un domaine : entreprises suivies, noms utilisables dans une regex (hors alias sensibles à la casse et entreprises « larges »), contexte. */
export function watchGroups(domain, wl) {
  return (wl?.groups || []).filter((g) => g.domain === domain).map((g) => ({
    id: g.id, name: g.name, ...(g.name_en ? { name_en: g.name_en } : {}), scope: g.scope || "", cos: (g.cos || []).map((c) => ({ n: c.n, c: c.c, k: c.k, ...(c.d ? { d: c.d, d_en: c.d_en } : {}), ...(c.w ? { w: 1 } : {}), ...(c.ac ? { ac: 1, id: slug(c.n) } : {}) })),
    names: (g.cos || []).filter((c) => !c.w).flatMap((c) => [...(c.x ? [] : [c.n]), ...(c.a || [])]).filter((n) => n && !n.startsWith("=")),
  }));
}
export function compile(d) { return { ...d, re: new RegExp(d.pattern, "i"), srcSet: new Set(d.sources || []) }; }
// titres seulement : un résumé qui cite SpaceX en passant (« 5 actions à offrir ») ne fait pas un article du domaine
const textOf = (it) => [it.orig, it.title_en, it.title].filter(Boolean).join(" ");
export const inDomain = (it, c) => c.srcSet.has(it.source) || c.re.test(textOf(it));

/** Chaîne de valeur d'un domaine : par étage et sous-segment, les entreprises avec les articles du domaine qui les nomment (titre seul, règles de la watchlist). */
export function buildChain(chain, mine, watchlist, now) {
  if (!chain) return null;
  const W = watchlist ? compileWatchlist(watchlist) : null, byCo = new Map();
  if (W) for (const it of [...mine].sort((a, b) => b.ts.localeCompare(a.ts))) for (const n of tagText(itemText(it), W, titleText(it)).cos) { if (!byCo.has(n)) byCo.set(n, []); byCo.get(n).push(it); }
  const day = 86400e3, tsOf = new Map(mine.map((it) => [it.id, it.ts])), stat = (ids) => ({ ids, d7: ids.filter((i) => now - Date.parse(tsOf.get(i)) <= 7 * day).length, total: ids.length });
  const stages = chain.stages.map((st) => {
    const all = new Set();
    const subs = st.subs.map((sb) => ({ label: sb.label, label_en: sb.label_en, cos: sb.cos.map((c) => { const ids = (byCo.get(c.co) || []).map((it) => it.id); ids.forEach((i) => all.add(i)); return { n: c.n, co: c.co, ...stat(ids) }; }) }));
    return { id: st.id, label: st.label, label_en: st.label_en, subs, ...stat([...all]) };
  });
  return { title: chain.title, title_en: chain.title_en, stages };
}

/** Régions du secteur : une regex sur les titres (orig, anglais, français) ; un article peut relever de plusieurs régions. */
export function regionStats(regions, mine, now) {
  return (regions || []).map((r) => {
    const re = new RegExp(r.pattern, "i"), hit = mine.filter((it) => re.test(textOf(it))), day = 86400e3;
    return { id: r.id, label: r.label, label_en: r.label_en, pattern: r.pattern, d7: hit.filter((it) => now - Date.parse(it.ts) <= 7 * day).length, total: hit.length };
  });
}

export function buildDomaines({ cfg = CFG, items, now = Date.now(), watchlist = null, watch = null, chains = CHAINS, files = {} }) {
  const seen = new Set(), uniq = [];
  for (const it of items) if (!seen.has(it.id)) { seen.add(it.id); uniq.push(it); }
  const day = 86400e3;
  const domains = cfg.domains.map((base) => {
    const wg = watchGroups(base.id, watchlist), names = [...new Set(wg.flatMap((g) => g.names))];
    const d = names.length ? { ...base, pattern: `(?:${base.pattern})|\\b(?:${names.map((n) => esc(n).replace(/\s+/g, "\\s+")).join("|")})\\b` } : base;
    const gids = new Set(wg.map((g) => g.id)), ids = [...new Set((watch?.items || []).filter((x) => (x.g || []).some((g) => gids.has(g))).map((x) => x.id))];
    const c = compile(d), idSet = new Set(ids), mine = uniq.filter((it) => idSet.has(it.id) || inDomain(it, c));
    const age = (it) => now - Date.parse(it.ts);
    const last = mine.reduce((m, it) => (it.ts > m ? it.ts : m), "");
    const { id, label, label_en, intro, intro_en, sources, pattern, links } = d;
    return { id, label, label_en, intro, intro_en, sources, pattern, ids, groups: wg.map(({ names, ...g }) => g), links: links || [], regions: regionStats(d.regions, mine, now), chain: buildChain(chains[id], mine, watchlist, now), counts: { d7: mine.filter((it) => age(it) <= 7 * day).length, d30: mine.filter((it) => age(it) <= 30 * day).length, total: mine.length }, last_ts: last || null, ...(files[id] ? { files: files[id] } : {}) };
  });
  return { v: 1, domains };
}

async function main() {
  const dir = path.join(HERE, "..", "public", "data");
  const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).items || []; } catch { return []; } };
  const json = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch { return null; } };
  // fichiers de données du domaine (sans « .json ») ; « chain » (chaîne éditoriale avec schémas) seulement s'il existe : le site masque l'onglet sinon
  const files = Object.fromEntries(PACKS.map((p) => [p.id, Object.fromEntries(KINDS.filter((k) => k !== "chain" || fs.existsSync(path.join(dir, dataFile(p, k)))).map((k) => [k, dataFile(p, k).replace(/\.json$/, "")]))]));
  const doc = buildDomaines({ items: [...read("fast-feed.json"), ...read("feed.json")], watchlist: json("watchlist.json"), watch: json("watch.json"), files });
  const file = path.join(dir, "domaines.json");
  let prev = null; try { prev = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  if (prev && JSON.stringify(prev.domains) === JSON.stringify(doc.domains)) { console.log("Domaines : inchangé"); return; }
  fs.writeFileSync(file, JSON.stringify({ ...doc, generated_at: new Date().toISOString() }, null, 1));
  console.log("Domaines : " + doc.domains.map((d) => `${d.label} ${d.counts.d7} (7 j) / ${d.counts.d30} (30 j)`).join(" ; "));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
