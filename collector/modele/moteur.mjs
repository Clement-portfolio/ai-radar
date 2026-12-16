// Moteur v2 de la tension (note actuelle, tronc commun T1–T7), tournant en parallèle de la v1 sans être affiché.
// Entrées : public/data/tension-facts.json (mêmes faits que la v1) + grille-v2.json (réglages provisoires).
// Sorties internes : public/data/tension-v2.json, tension-v2-history.json. Aucun appel réseau.
// Chaque fait reçoit une fiabilité (source × fraîcheur × confirmation × précision) et une directivité (0,5 à 1) ; une famille sans fait est « non couverte ».
import fs from "node:fs/promises"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { dayNum, subScore, freshWeight } from "./tension.mjs";
import { buildPrimaryFacts } from "./faits-primaires.mjs";
import { factsFromLectures } from "../lecture.mjs";
import { factsFromPages } from "../lecture-pages.mjs";
import { buildDemandFacts } from "./faits-demande.mjs";
import { factsFromDepots } from "../lecture-depots.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const loadGrid = async () => JSON.parse(await fs.readFile(path.join(HERE, "grille-v2.json"), "utf8"));
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const familyOf = (f, grid) => f.family || grid.kind_famille[f.kind] || null;
/** Directivité d'un fait : mesure directe = 1, proxy de plus en plus lointain jusqu'à 0,5 ; en dessous, le fait est exclu. */
export function directivity(f, grid) {
  const d = f.dir ?? (f.kind === "flag" && f.primary && f.quote && grid.directivite.flag_primaire_cite != null ? grid.directivite.flag_primaire_cite : grid.directivite.par_type[f.kind]);
  const lv = grid.directivite.niveaux;
  if (!Number.isFinite(d) || d < lv[0]) return null; // sous le plus bas niveau : exclu
  return lv.reduce((b, x) => (Math.abs(x - d) < Math.abs(b - d) ? x : b), lv[0]);
}
export const sourceFactor = (f, grid) => grid.source.classes[f.primary ? "primaire" : grid.source.groupes[f.group] || grid.source.defaut];
export const confirmFactor = (nGroups, grid) => grid.confirmation[String(Math.min(3, Math.max(1, nGroups)))];

/** Note d'un composant à partir de ses faits (ne lit rien d'autre). */
export function scoreV2(facts, doc, grid, today, key) {
  const t0 = dayNum(today), byId = Object.fromEntries(facts.map((f) => [f.id, f]));
  const rows = [];
  for (const f of facts) {
    const age = t0 - dayNum(f.as_of), fam = familyOf(f, grid), sub = subScore(f, { ...doc.maps, ...(grid.maps_v2 || {}) });
    const newer = f.superseded_by && byId[f.superseded_by] && freshWeight(t0 - dayNum(byId[f.superseded_by].as_of), doc.fresh, byId[f.superseded_by].valid_days) > 0;
    // un fait « jusqu'au prochain dépôt » (hold_until) garde sa pleine fraîcheur jusque-là, puis vieillit comme les autres
    const F = freshWeight(f.hold_until ? Math.max(0, t0 - dayNum(f.hold_until)) + doc.fresh.full_days : age, doc.fresh, f.valid_days), d = directivity(f, grid);
    let state = "used";
    if (sub == null || !fam) state = "note"; else if (newer) state = "replaced"; else if (F === 0) state = "stale"; else if (d == null || d < grid.directivite.niveaux[0]) state = "excluded";
    rows.push({ f, fam, sub, age, F, d, S: sourceFactor(f, grid), P: f.approx ? grid.precision.approx : grid.precision.exacte, state, C: 1, r: 0, w: 0 });
  }
  const used = rows.filter((r) => r.state === "used");
  // confirmation : nombre d'émetteurs indépendants qui parlent de la même famille
  // un dépôt officiel n'a pas besoin d'être confirmé par un second émetteur
  for (const r of used) r.C = r.f.primary && r.f.auto ? grid.confirmation_primaire : confirmFactor(new Set(used.filter((x) => x.fam === r.fam).map((x) => x.f.group)).size, grid);
  for (const r of used) { r.r = r.S * r.F * r.C * r.P; r.w = r.r * r.d; }
  // plafond par émetteur : la somme des poids d'un même émetteur ne dépasse pas 1,5 × son meilleur indicateur
  const byGroup = {};
  for (const r of used) (byGroup[r.f.group] ||= []).push(r);
  for (const g of Object.values(byGroup)) {
    const sum = g.reduce((s, r) => s + r.w, 0), cap = grid.plafond_emetteur * Math.max(...g.map((r) => r.w));
    if (sum > cap) for (const r of g) { r.w *= cap / sum; r.capped = true; }
  }
  // familles : note de la famille et masse (somme des poids, 0,8 = pleinement couverte)
  const fam = {};
  for (const [id, def] of Object.entries(grid.familles)) {
    const rs = used.filter((r) => r.fam === id), mass = rs.reduce((s, r) => s + r.w, 0);
    fam[id] = { l: def.l, poids: def.poids, n: rs.length, mass: r2(mass), score: mass > 0 ? rs.reduce((s, r) => s + r.sub * r.w, 0) / mass : null, eff: mass > 0 ? def.poids * Math.min(1, mass / grid.masse_pleine) : 0 };
  }
  const present = Object.values(fam).filter((x) => x.score != null), sumEff = present.reduce((s, x) => s + x.eff, 0);
  const raw = sumEff > 0 ? present.reduce((s, x) => s + x.score * x.eff, 0) / sumEff : null;
  // confiance : fiabilité moyenne (pondérée) × accord des faits × couverture des familles ; l'incertitude qui en découle élargit la fourchette
  let c = 0, spread = 0, sigma = null;
  if (raw != null) {
    const sw = used.reduce((s, r) => s + r.w, 0), rbar = used.reduce((s, r) => s + r.w * r.r * r.d, 0) / sw; // pondérée par le poids du fait : un fait faible ne dilue pas un fait fort
    // l'accord se mesure entre faits d'OFFRE : la demande aval (T7) mesure autre chose que la rareté du composant, son écart n'est pas un désaccord
    // dispersion pondérée par le poids des faits (et non plus max − min, qu'un seul fait atypique suffisait à faire exploser) ; ×2 pour rester à l'échelle d'un écart : deux faits de même poids donnent exactement leur écart
    const off = used.filter((r) => r.fam !== "T7"), swo = off.reduce((s, r) => s + r.w, 0), mo = swo > 0 ? off.reduce((s, r) => s + r.w * r.sub, 0) / swo : 0;
    spread = off.length > 1 && swo > 0 ? 2 * Math.sqrt(off.reduce((s, r) => s + r.w * (r.sub - mo) ** 2, 0) / swo) : 0;
    const accord = 1 - 0.5 * Math.min(1, spread / grid.confiance.accord_ecart_max);
    // couverture mesurée sur les familles qui existent pour ce composant (grid.applicables) : on ne pénalise pas ce que personne ne publie
    const appl = grid.applicables && grid.applicables[key], plein = Math.min(grid.confiance.familles_pour_pleine, appl ? appl.length : Infinity);
    const nf = Object.entries(fam).filter(([id, x]) => x.score != null && (!appl || appl.includes(id))).length, cov = grid.confiance.couverture_min + (1 - grid.confiance.couverture_min) * Math.min(1, nf / plein);
    c = clamp(rbar * accord * cov, 0, 1);
    const mean = used.reduce((s, r) => s + r.sub * r.w, 0) / sw, varw = used.reduce((s, r) => s + r.w * (r.sub - mean) ** 2, 0) / sw;
    sigma = Math.sqrt(varw + (grid.intervalle.sigma0 * (1 - c)) ** 2);
  }
  const c2 = Math.round(c * 100) / 100, conf = raw == null ? "non mesurable" : c2 >= grid.confiance.seuils.elevee ? "élevée" : c2 >= grid.confiance.seuils.moyenne ? "moyenne" : "faible"; // le libellé suit la valeur affichée (2 décimales)
  const half = sigma == null ? null : Math.min(grid.intervalle.max, grid.intervalle.z * sigma);
  return { rows, fam, raw, c, conf, spread, lo: raw == null ? null : clamp(raw - half, 0, 10), hi: raw == null ? null : clamp(raw + half, 0, 10), nUsed: used.length, nStale: rows.filter((r) => r.state === "stale").length };
}

/** Publication : 1 décimale, 10 réservé à la rupture avérée, évolution limitée à 0,5 point par semaine (proratisée au jour). Un composant garde toujours une note. */
export function publishV2(res, prev, today, rupture, grid) {
  const target = res.raw == null ? null : rupture ? 10 : r1(clamp(res.raw, 0, 9.9));
  if (target == null) return prev?.t != null ? { t: prev.t, target: null, pub_day: prev.pub_day, stale: true } : { t: null, target: null, pub_day: null, stale: true };
  if (!prev || prev.t == null) return { t: target, target, pub_day: today, stale: false };
  if (prev.pub_day === today) return { t: prev.t, target, pub_day: today, stale: false };
  const allowed = (grid.lissage_par_semaine * (dayNum(today) - dayNum(prev.pub_day))) / 7;
  const t = rupture ? 10 : r1(clamp(target, prev.t - allowed, prev.t + allowed));
  return { t, target, pub_day: today, stale: false };
}

export const zoneOf = (t, grid) => (t == null ? null : t >= grid.zones.rouge_des ? "rouge" : t >= grid.zones.orange_des ? "orange" : "vert");

export function computeAllV2({ doc, grid, prevDoc, v1, today }) {
  const out = {};
  for (const k of Object.keys(doc.keys)) {
    const res = scoreV2(doc.facts.filter((f) => f.keys.includes(k)), doc, grid, today, k), prev = prevDoc?.keys?.[k];
    const pub = publishV2(res, prev, today, !!doc.keys[k].rupture, grid);
    out[k] = {
      t: pub.t, target: pub.target, raw: res.raw == null ? null : r1(res.raw), lo: res.lo == null ? null : r1(res.lo), hi: res.hi == null ? null : r1(res.hi), level90: true,
      conf: res.conf, c: r2(res.c), zone: zoneOf(pub.t, grid), stale: pub.stale, pub_day: pub.pub_day, since: prev?.since || today,
      n_used: res.nUsed, n_stale: res.nStale, spread: r1(res.spread),
      v1_t: v1?.keys?.[k]?.t ?? null, ecart_v1: pub.t != null && v1?.keys?.[k]?.t != null ? r1(pub.t - v1.keys[k].t) : null,
      familles: Object.fromEntries(Object.entries(res.fam).map(([id, x]) => [id, { n: x.n, masse: x.mass, note: x.score == null ? null : r1(x.score), poids: x.poids }])),
      non_couvertes: Object.entries(res.fam).filter(([id, x]) => x.n === 0 && !(grid.applicables?.[k] && !grid.applicables[k].includes(id))).map(([id]) => id),
      non_applicables: (grid.applicables?.[k] && Object.keys(grid.familles).filter((id) => !grid.applicables[k].includes(id))) || [],
      faits: res.rows.map((r) => ({ id: r.f.id, auto: !!r.f.auto, lu: !!r.f.lu, famille: r.fam, etat: r.state, sous_note: r.sub == null ? null : r1(r.sub), age: r.age, S: r2(r.S), F: r2(r.F), C: r2(r.C), P: r2(r.P), dir: r.d, fiabilite: r2(r.r), poids: r2(r.w), plafonne: !!r.capped })),
    };
  }
  return out;
}

export async function main({ dir, today = new Date().toISOString().slice(0, 10), log = console.log } = {}) {
  const rd = async (n, d) => { try { return JSON.parse(await fs.readFile(path.join(dir, n), "utf8")); } catch { return d; } };
  const doc = await rd("tension-facts.json"), grid = await loadGrid(), prevDoc = await rd("tension-v2.json", null), v1 = await rd("tension.json", null), hist = await rd("tension-v2-history.json", { v: 1, keys: {} });
  // faits tirés des derniers dépôts SEC, ajoutés aux faits saisis ; un fait automatique remplace un fait saisi de même identifiant
  const list = JSON.parse(await fs.readFile(path.join(HERE, "..", "listes", "faits-primaires.json"), "utf8")), sec = await rd("sec-acteurs.json", null);
  const auto = buildPrimaryFacts({ sec, list, today }), lus = factsFromLectures(await rd("faits-lus.json", null), { holdDays: JSON.parse(await fs.readFile(path.join(HERE, "..", "listes", "communiques.json"), "utf8")).hold_days });
  const pagesList = JSON.parse(await fs.readFile(path.join(HERE, "..", "listes", "pages-lues.json"), "utf8")), pages = factsFromPages(await rd("faits-pages.json", null), { holdDays: pagesList.hold_days });
  const demande = buildDemandFacts({ series: await rd("series.json", null), cfg: JSON.parse(await fs.readFile(path.join(HERE, "..", "listes", "faits-demande.json"), "utf8")) });
  const depots = factsFromDepots(await rd("faits-depots.json", null), { holdDays: pagesList.hold_days });
  const ids = new Set([...auto.facts, ...lus, ...pages, ...demande.facts, ...depots].map((f) => f.id));
  const exclus = new Set(Object.keys(grid.exclus_v2 || {})); // faits saisis écartés de la v2 seule (la v1 les garde) : motif dans la grille
  const doc2 = { ...doc, facts: [...doc.facts.filter((f) => !ids.has(f.id) && !exclus.has(f.id)), ...auto.facts, ...lus, ...pages, ...demande.facts, ...depots] };
  const keys = computeAllV2({ doc: doc2, grid, prevDoc, v1, today });
  const outDoc = { v: 2, methode: grid.version, today, generated: new Date().toISOString(), affiche: false, faits_auto: auto.facts.map((f) => f.id), faits_lus: lus.map((f) => f.id), faits_pages: pages.map((f) => f.id), faits_demande: demande.facts.map((f) => f.id), faits_depots: depots.map((f) => f.id), faits_auto_ignores: auto.skipped, faits_exclus: [...exclus], keys };
  const same = prevDoc && JSON.stringify({ ...prevDoc, generated: 0 }) === JSON.stringify({ ...outDoc, generated: 0 });
  if (!same) await fs.writeFile(path.join(dir, "tension-v2.json"), JSON.stringify(outDoc, null, 1) + "\n");
  const h0 = JSON.stringify(hist);
  for (const [k, o] of Object.entries(keys)) {
    if (o.t == null) continue;
    const h = hist.keys[k] || (hist.keys[k] = []), last = h[h.length - 1];
    if (last && last[0] === today) { last[1] = o.t; last[2] = o.raw; } else h.push([today, o.t, o.raw]);
  }
  if (JSON.stringify(hist) !== h0) await fs.writeFile(path.join(dir, "tension-v2-history.json"), JSON.stringify(hist, null, 1) + "\n");
  for (const [k, o] of Object.entries(keys)) log(`${k.padEnd(5)} v2 ${o.t ?? "—"} [${o.lo ?? "—"}–${o.hi ?? "—"}] confiance ${o.conf} (${o.c}) · v1 ${o.v1_t ?? "—"} · ${o.n_used} fait(s)${o.non_couvertes.length ? " · non couvert : " + o.non_couvertes.join(",") : ""}`);
  return keys;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main({ dir: path.join(HERE, "..", "..", "public", "data"), today: process.env.TENSION_TODAY });
}
