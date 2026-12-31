// Hors ligne : valide chaque dossier collector/domaines/<slug>/ (forme, unicité, références croisées) et l'assemblage de la watchlist publique.
// C'est le garde-fou des PR qui n'ajoutent qu'un domaine : si ce test passe, le code commun sait lire le dossier.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { loadPacks, readWatchlistBase, readRssConfig, PACK_FILES, PACKS_DIR, dataFile, mergeWatchlist } from "./packs.mjs";
import { buildWatchlist, WATCHLIST_FILE } from "./build.mjs";
import { MODULES } from "./modules/index.mjs";
import { slug } from "../acteurs.mjs";

let ko = 0; const fail = (m) => { console.error("✗ " + m); ko++; };
const ok = (c, m) => { if (!c) fail(m); };
const rx = (src, flags, where) => { try { return new RegExp(src, flags || ""); } catch (e) { fail(`${where} : expression invalide (${e.message})`); return null; } };
const isUrl = (u) => typeof u === "string" && /^https:\/\/[^\s]+$/.test(u);

const packs = loadPacks();
ok(packs.length >= 1, "aucun dossier de domaine");
const base = readWatchlistBase(), rssBase = JSON.parse(fs.readFileSync(path.join(PACKS_DIR, "..", "listes", "flux-rss.json"), "utf8"));
const groupIds = new Set(base.groups.map((g) => g.id)), rssNames = new Set(rssBase.rss.map((r) => r.name)), domainIds = new Set(), slugs = new Set();
ok(base.groups.every((g) => !g.domain), "watchlist-base.json : aucun groupe de domaine dans la base (ils vivent dans leur dossier)");
ok(rssBase.rss.every((r) => !r.domain), "flux-rss.json : aucun flux de domaine dans la liste commune (ils vivent dans leur dossier)");

for (const p of packs) {
  const w = `[${p.slug}]`, d = p.domaine;
  // fichiers : seuls ceux du format
  for (const f of fs.readdirSync(p.dir)) ok(PACK_FILES.includes(f), `${w} fichier inattendu « ${f} » (autorisés : ${PACK_FILES.join(", ")})`);
  // identité
  ok(/^[a-z][a-z0-9-]*$/.test(p.slug) && d.slug === p.slug, `${w} domaine.json : « slug » doit valoir le nom du dossier`);
  ok(/^[a-z][a-z0-9_-]*$/.test(d.id || ""), `${w} domaine.json : « id » (minuscules, sans espace)`);
  ok(!domainIds.has(d.id) && !slugs.has(p.slug), `${w} id ou slug déjà pris`); domainIds.add(d.id); slugs.add(p.slug);
  ok(typeof d.agent_externe === "boolean", `${w} domaine.json : « agent_externe » (true si un agent externe peut modifier ce dossier, false sinon)`);
  for (const k of ["label", "label_en", "intro", "intro_en", "pattern"]) ok(typeof d[k] === "string" && d[k].trim(), `${w} domaine.json : « ${k} » manquant`);
  rx(d.pattern, "i", `${w} domaine.json > pattern`);
  ok(Array.isArray(d.sources) && d.sources.every((s) => typeof s === "string"), `${w} domaine.json : « sources » = noms des flux du domaine`);
  for (const r of d.regions || []) { ok(r.id && r.label && r.label_en, `${w} région sans id ou libellés`); rx(r.pattern, "i", `${w} région ${r.id}`); }
  for (const m of d.modules || []) ok(MODULES[m], `${w} module inconnu « ${m} » (réservé à Claude : collector/domaines/modules/)`);
  for (const k of Object.keys(d.fichiers || {})) ok(["chain", "acteurs", "insiders", "live"].includes(k), `${w} « fichiers » : genre inconnu « ${k} »`);
  // watchlist
  const cos = new Map();
  for (const g of p.watchlist.groups) {
    ok(g.id && /^[a-z][a-z0-9-]*$/.test(g.id), `${w} groupe sans id valide`);
    ok(!groupIds.has(g.id), `${w} groupe « ${g.id} » : id déjà pris`); groupIds.add(g.id);
    ok(g.domain === d.id, `${w} groupe « ${g.id} » : « domain » doit valoir « ${d.id} »`);
    ok(Array.isArray(g.cos), `${w} groupe « ${g.id} » : « cos » (liste de sociétés)`);
    const sectoriel = !g.cos?.length; // groupe de mots-clés du secteur, sans société (ex. space-secteur)
    ok(g.name && (g.name_en || sectoriel), `${w} groupe « ${g.id} » : « name » et « name_en »`);
    ok(!sectoriel || g.kw, `${w} groupe « ${g.id} » : aucune société et aucun mot-clé « kw »`);
    for (const k of ["kw", "cx"]) if (g[k] != null) rx(g[k], "i", `${w} groupe ${g.id} > ${k}`);
    for (const c of g.cos || []) {
      ok(c.n && /^[A-Z]{2}$/.test(c.c || ""), `${w} « ${c.n} » : nom et pays (code à deux lettres)`);
      ok(c.k === "k" || c.k === "e", `${w} « ${c.n} » : « k » vaut k (acteur clé) ou e (émergent)`);
      ok(typeof c.d === "string" && c.d && typeof c.d_en === "string" && c.d_en, `${w} « ${c.n} » : « d » et « d_en » (description sans chiffre)`);
      ok(!cos.has(c.n), `${w} « ${c.n} » : société en double dans le domaine`); cos.set(c.n, c);
      ok((c.a || []).every((a) => typeof a === "string"), `${w} « ${c.n} » : alias = liste de textes`);
    }
  }
  // flux
  const mine = new Set();
  for (const r of p.rss) {
    ok(r.name && isUrl(r.url), `${w} flux « ${r.name} » : nom et lien https`);
    ok(["primary", "press", "aggregator"].includes(r.tier), `${w} flux « ${r.name} » : « tier » = primary | press | aggregator`);
    ok(r.domain === d.id && r.strict_ai === true && r.filter === true, `${w} flux « ${r.name} » : « domain »: « ${d.id} », « strict_ai »: true et « filter »: true`);
    ok(!rssNames.has(r.name) && !mine.has(r.name), `${w} flux « ${r.name} » : nom déjà pris`); mine.add(r.name);
  }
  ok((d.sources || []).every((s) => mine.has(s)), `${w} domaine.json > sources : ${[...(d.sources || [])].filter((s) => !mine.has(s)).join(", ")} absent(s) de flux-rss.json`);
  for (const r of p.rss) rssNames.add(r.name);
  // SEC
  const ciks = new Set();
  for (const s of p.sec) { ok(s.name && /^\d{1,10}$/.test(String(s.cik)) && s.fm, `${w} sec.json : « ${s.name} » (nom, cik numérique, fm)`); ok(!ciks.has(String(s.cik)), `${w} sec.json : CIK ${s.cik} en double`); ciks.add(String(s.cik)); }
  // personnes
  if (p.personnes) {
    const ids = new Set();
    for (const x of p.personnes.people) {
      ok(x.id && x.n && x.role && x.co && x.q && ["dirigeants", "pouvoirs"].includes(x.cat), `${w} personne « ${x.n} » : id, n, role, co, q, cat (dirigeants | pouvoirs)`);
      ok(!ids.has(x.id), `${w} personne « ${x.id} » en double`); ids.add(x.id);
    }
  }
  // chaîne : chaque société citée est dans la watchlist du domaine
  if (p.chaine) {
    ok(p.chaine.domain === d.id && Array.isArray(p.chaine.stages), `${w} chaine.json : « domain » et « stages »`);
    for (const st of p.chaine.stages || []) for (const sb of st.subs || []) for (const c of sb.cos || []) ok(cos.has(c.co), `${w} chaine.json : « ${c.co} » n'est pas dans la watchlist du domaine`);
  }
  // fiches : seulement des sociétés « ac »
  const ac = new Set([...cos.values()].filter((c) => c.ac).map((c) => slug(c.n)));
  for (const id of Object.keys(p.fiches)) ok(ac.has(id), `${w} fiches.json : « ${id} » n'est pas une société « ac » de la watchlist`);
  for (const c of cos.values()) if (c.ac) ok(c.d && c.d_en, `${w} « ${c.n} » (ac) : description obligatoire`);
  // un domaine déclaré avec des modules a ses réglages
  if ((d.modules || []).includes("launches")) ok(p.live.launches?.operators?.length, `${w} live.json : « launches.operators » (module launches)`);
  // fichiers produits : noms distincts d'un domaine à l'autre
}
const outs = packs.flatMap((p) => ["chain", "acteurs", "insiders", "live"].map((k) => dataFile(p, k)));
ok(new Set(outs).size === outs.length, "deux domaines écrivent le même fichier de données");
// assemblage
ok(buildWatchlist(packs) === (fs.existsSync(WATCHLIST_FILE) ? fs.readFileSync(WATCHLIST_FILE, "utf8") : ""), "public/data/watchlist.json n'est pas à jour : lancer `node collector/domaines/build.mjs` et le commiter");
const merged = readRssConfig(undefined, packs);
ok(new Set(merged.rss.map((r) => r.name)).size === merged.rss.length, "noms de flux en double après fusion");
ok(mergeWatchlist(base, packs).groups.length === base.groups.length + packs.reduce((n, p) => n + p.watchlist.groups.length, 0), "groupes perdus à la fusion");

if (ko) { console.error(`test-packs : ${ko} échec(s)`); process.exit(1); }
console.log(`test-packs : OK (${packs.map((p) => p.slug).join(", ")})`);
