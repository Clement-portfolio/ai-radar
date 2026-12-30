// Fiches « Acteurs » de l'Espace (public/data/acteurs-espace.json) : même forme que acteurs.json (infrastructure IA), pour que le site ouvre la même fiche.
// Liste = sociétés de la watchlist marquées « ac » (choix éditorial : dominants, innovants, challengers). La watchlist globale (Actualités, Insiders) reste plus large.
// Rien n'est estimé : chiffres SEC lus tels quels, le reste vient de listes/acteurs-espace-fiches.json (sources citées) ; un champ sans source reste vide et le site écrit « Non disponible ».
import crypto from "node:crypto";
import { secFin, slug } from "./acteurs.mjs";
import { toUsd, fxCode } from "./fx.mjs";

const PAYS = { US: "États-Unis", CN: "Chine", EU: "Europe", FR: "France", DE: "Allemagne", CA: "Canada", LU: "Luxembourg", JP: "Japon", GB: "Royaume-Uni", UK: "Royaume-Uni", FI: "Finlande" };
/** Noms sous lesquels la chaîne de valeur et la presse désignent ces sociétés (en plus du nom de la watchlist). */
const NAMES = {
  "planet-labs": ["Planet"], "airbus-defence-and-space": ["Airbus"], "eutelsat-group": ["Eutelsat", "OneWeb"], "blacksky-technology": ["BlackSky"],
  "voyager-technologies": ["Voyager", "Starlab"], casc: ["China Aerospace Science and Technology Corporation", "Long March"], "firefly-aerospace": ["Firefly"],
  "capella-space": ["Capella"], "mda-space": ["MDA"], "hawkeye-360": ["HawkEye 360", "HawkEye360"],
};
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Expression du nom isolé dans un texte ; les sigles courts (SES, CASC, MDA) exigent la casse exacte. */
export function nameRx(names) {
  const strict = names.filter((n) => n === n.toUpperCase() && n.length <= 4), loose = names.filter((n) => !strict.includes(n));
  const part = (l) => (l.length ? "(?<![\\p{L}\\p{N}])(?:" + l.map(esc).join("|") + ")(?![\\p{L}\\p{N}])" : null);
  const a = part(loose) && new RegExp(part(loose), "iu"), b = part(strict) && new RegExp(part(strict), "u");
  return { test: (t) => !!((a && a.test(t)) || (b && b.test(t))) };
}
const lc = (s) => String(s || "").charAt(0).toLowerCase() + String(s || "").slice(1);

/** Étage de la chaîne (id du bloc de chain-espace.json) auquel appartient une société quand la chaîne ne la nomme nulle part. */
const GROUP_BLOCK = { "space-acces": "acces", "space-connect": "connect", "space-eo": "obs", "space-primes": "equip", "space-orbital": "logis", "space-sol": "sol" };

export function acteursEspaceList(watchlist) {
  const out = [];
  for (const g of watchlist?.groups || []) {
    if (g.domain !== "space") continue;
    for (const c of g.cos || []) if (c.ac) out.push({ ...c, id: slug(c.n), group: g.id });
  }
  return out;
}

/** Classement des lanceurs sur l'année en cours (Launch Library 2, déjà collecté dans espace-live.json) : camembert et rang, calculés, jamais saisis. */
export function launchMarket(live) {
  const L = live?.launches, y = L?.years;
  if (!y) return null;
  const yr = Object.keys(y).sort().reverse().find((k) => y[k].total >= 100);
  if (!yr) return null;
  const Y = y[yr], map = [["SpaceX", "SpaceX", "spacex"], ["CASC (Chine)", "CASC", "casc"], ["Rocket Lab", "Rocket Lab", "rocket-lab"]];
  const named = map.map(([k, n, id]) => ({ n, id, v: +Y[k] || 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const rest = Y.total - named.reduce((s, x) => s + x.v, 0);
  const asOf = new Date(Y.through + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return { yr, total: Y.total, named, rest, asOf, src: L.source, u: L.url };
}

/**
 * buildActeursEspace({ watchlist, chain, sec, fiches, revenus, live, now }) → { v, generated_at, actors }
 *  - chain : chain-espace.json (blocs et sous-segments nommant les acteurs) ; sec : sec-acteurs.json ; fiches : liste éditoriale sourcée ; live : espace-live.json.
 */
export function buildActeursEspace({ watchlist, chain, sec, fiches = {}, live = null, fx = null, now = Date.now() }) {
  const cos = acteursEspaceList(watchlist), blocks = new Map((chain?.blocks || []).map((b) => [b.id, b]));
  const rx = new Map(cos.map((c) => [c.id, nameRx([c.n, ...(c.a || []).filter((x) => !x.startsWith("=")), ...(NAMES[c.id] || [])])]));
  const by = new Map(cos.map((c) => [c.id, { id: c.id, n: c.n, c: c.c, pays: PAYS[c.c] || c.c, sector: "espace", roles: [], figs: [], markets: [], backlog: [], news: [], desc: c.d || "", desc_en: c.d_en || "" }]));
  // rôles : chaque sous-segment de la chaîne qui nomme la société
  for (const b of chain?.blocks || []) for (const s of b.subs || []) for (const a of s.actors || []) {
    for (const c of cos) if (rx.get(c.id).test(a.n)) {
      const o = by.get(c.id);
      if (!o.roles.some((r) => r.block === b.name && r.sub === s.name)) o.roles.push({ block: b.name, blockId: b.id, sub: s.name, why: s.why || "", via: /\(([^)]*)\)/.exec(a.n)?.[1] || "" });
    }
  }
  for (const c of cos) { // société que la chaîne ne nomme pas : son étage de la watchlist
    const o = by.get(c.id);
    if (!o.roles.length) { const b = blocks.get(GROUP_BLOCK[c.group]); if (b) o.roles.push({ block: b.name, blockId: b.id, sub: c.d || "", why: "", via: "" }); }
  }
  // parts de marché calculées : lancements orbitaux de l'année
  const lm = launchMarket(live);
  if (lm) {
    lm.named.forEach((x, i) => {
      const o = by.get(x.id); if (!o) return;
      const items = [...lm.named.map((y) => ({ n: y.n, v: Math.round((y.v / lm.total) * 1000) / 10, self: y.id === x.id })), { n: "Autres", v: Math.round((lm.rest / lm.total) * 1000) / 10, self: false }];
      o.markets.push({ t: `Lancements orbitaux ${lm.yr} : qui domine`, m: `${lm.total} tentatives depuis le 1er janvier`, items, as_of: lm.asOf, src: lm.src, u: lm.u, calc: true, pct: items[i].v, top: i === 0, note: "Part du nombre de lancements orbitaux (réussis ou non) ; « Autres » = solde calculé." });
      o.rank = { text: `n° ${i + 1} des lancements ${lm.yr} (${x.v} sur ${lm.total})`, src: lm.src, u: lm.u, as_of: lm.asOf, auto: true };
    });
  }
  // chiffres SEC et éditoriaux
  const sy = new Map(((sec && sec.companies) || []).map((c) => [slug(c.name), c]));
  for (const o of by.values()) {
    const c = sy.get(o.id), fin = c ? secFin(c) : {}, f = fiches[o.id] || {}, ed = f.segment;
    if (ed) fin.segment = { ...ed, editorial: true };
    else if (fin.quarter) {
      const q = fin.quarter;
      fin.segment = { label: "Chiffre d'affaires total", whole: true, value: q.value, yoy: q.yoy, qoq: q.qoq, end: q.end, filed: q.filed, url: q.url, src: q.src || `SEC (${q.form})`, calc: q.calc };
      if (fin.ttm?.value > 0) fin.segment.t12 = { value: fin.ttm.value, end: fin.ttm.end, label: "Somme des quatre derniers trimestres", url: q.url, src: q.src || `SEC (${q.form})` };
    }
    // devise locale : converti en dollars au taux du jour de clôture, comme pour l'infrastructure IA (le chiffre d'origine reste dans la note)
    if (fin.segment && fin.segment.cur && fxCode(fin.segment.cur) !== "USD") {
      const sg = fin.segment, day = sg.end || sg.filed || null, c = toUsd(sg.value, sg.cur, day, fx), ca = sg.ann ? toUsd(sg.ann.value, sg.cur, day, fx) : null, ct = sg.t12 ? toUsd(sg.t12.value, sg.cur, sg.t12.end || day, fx) : null, r = c || ca || ct;
      if (r) { sg.fx = { cur: fxCode(sg.cur), rate: r.rate, date: r.date }; if (c) sg.usd = Math.round(c.usd); if (ca) sg.annUsd = Math.round(ca.usd); if (ct) sg.t12Usd = Math.round(ct.usd); }
    }
    if (f.backlog && !fin.backlog) fin.backlog = { ...f.backlog, kind: "press" };
    if (Object.keys(fin).length) o.fin = fin;
    if (f.desc) o.desc = f.desc;
    if (f.desc_en) o.desc_en = f.desc_en;
    if (f.bourse) o.bourse = f.bourse;
    if (f.rank) o.rank = f.rank;
    if (f.valuation) o.valuation = f.valuation;
    if (Array.isArray(f.markets)) o.markets = [...f.markets.map((m) => ({ ...m, items: m.items.map((x) => ({ ...x, self: x.self ?? new RegExp("^" + esc(o.n) + "(?![\\p{L}\\p{N}])", "iu").test(x.n) })) })), ...o.markets];
    if (Array.isArray(f.clients)) { o.clients = f.clients; o.clients_ranked = f.clients_ranked === true; if (f.clients_note) o.clients_note = f.clients_note; }
    o.markets = o.markets.slice(0, 3);
  }
  // concurrents : les autres sociétés de la liste dans les mêmes sous-segments
  const subs = new Map();
  for (const o of by.values()) for (const r of o.roles) { const k = r.block + " > " + r.sub; if (!subs.has(k)) subs.set(k, new Set()); subs.get(k).add(o.id); }
  for (const o of by.values()) o.rivals = o.roles.map((r) => ({ sub: r.sub, block: r.block, ids: [...subs.get(r.block + " > " + r.sub)].filter((id) => id !== o.id) })).filter((x) => x.ids.length);
  // actualités : le site les rattache à la société à l'affichage (flux Espace, flux rapide compris) avec ces noms
  for (const o of by.values()) {
    o.terms = [...new Set([o.n, ...(cos.find((c) => c.id === o.id).a || []).filter((x) => !x.startsWith("=")), ...(NAMES[o.id] || [])])];
    o.feeds = []; o.needs = [];
    o.sig = crypto.createHash("sha1").update(JSON.stringify([o.roles, o.markets, o.backlog, o.fin, o.rank, o.clients])).digest("hex").slice(0, 8);
  }
  const actors = [...by.values()].sort((a, b) => a.n.localeCompare(b.n, "fr"));
  return { v: 1, generated_at: new Date(now).toISOString(), actors };
}
