// Lecture de pages publiques gratuites et des titres/résumés du fil pour les faits de tension (puces IA en tête). Trois entrées, une seule méthode :
//  1. « listing » : pages de communiqués d'un institut (TrendForce) ; 2. « slugs » : page officielle de résultats d'une société hors SEC (SK hynix) ;
//  3. le fil collecté (titre + résumé). Gemini extrait les faits ; chaque fait doit citer une phrase retrouvée MOT POUR MOT dans le texte lu,
//  avec son chiffre. Le texte lu n'est jamais conservé : seuls le fait et sa courte citation le sont. Les prévisions ne sont pas des faits.
import { htmlText } from "./resultats.mjs";
import { validateFacts, slug } from "./lecture.mjs";

const DAY = 86400000, HOUR = 3600000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SUPPLY = /(supply|shortage|capacity|tight|constrain|bottleneck|utili[sz]ation|lead[ -]time|sold[ -]out|booked|allocation|backlog|CoWoS|HBM|rationn|pénurie|rupture|capacité|délai|saturé|épuis|carnet|commandes)/i;
const CHIPS = /(GPU|HBM|DRAM|CoWoS|Blackwell|Rubin|TSMC|Nvidia|ASIC|TPU|Trainium|packaging|conditionnement|accélérat|puce|chip|wafer|foundry|fonderie|substrat|T-glass|laser|optical|transformer|turbine|EUV|ASML)/i;

export const PAGES_SYSTEM = `Tu lis des textes publics (communiqué d'un institut, page officielle de résultats d'une société, extraits d'un rapport 10-Q ou 10-K, titre et résumé d'un article) et tu en extrais UNIQUEMENT les faits qui disent où en est la tension (rareté) d'un composant de l'infrastructure IA. Tu ne déduis rien, tu n'estimes rien, tu ne complètes rien.
Chaque texte est un objet { i, source, date, allowed_keys, text }. Chaque fait renvoyé porte le champ i du texte dont il vient.
Types de faits autorisés :
- util : taux d'utilisation des capacités de production, en % (value = le pourcentage).
- lead : délai de livraison, en semaines (value = le nombre de semaines).
- sold : production ou capacité déjà vendue ou réservée, en mois (value = le nombre de mois).
- carnet : carnet de commandes de produits IA (value) ET livraisons ou ventes de produits IA du dernier trimestre (flow), les deux écrits en chiffres, dans la même unité, dans la MÊME phrase citée. Si une seule des deux valeurs est écrite, ou si les unités diffèrent, n'extrais rien.
- gap : écart constaté entre la demande et l'offre disponible, en % de la demande non couverte (value = le pourcentage).
- price : hausse du prix OBSERVÉE sur un an, en % (value = le pourcentage). Une hausse sur un trimestre n'est pas une hausse annuelle : ne l'extrais pas.
- flag : déclaration explicite, avec flag = "booked" (capacité ou volumes déjà réservés ou contractualisés pour une période donnée), "bottleneck" (goulot ou contrainte d'approvisionnement constatés), "soldout" (épuisé, rationnement) ou "easing" (détente, offre qui rattrape la demande).
Règles :
- Seule la situation CONSTATÉE ou une déclaration de la société sur ses propres contrats compte. Une prévision, une projection ou une attente (« devrait », « expected to », « forecast », « projected », « outlook ») n'est PAS un fait : ne l'extrais pas.
- Un facteur de risque n'est pas un fait : une phrase au conditionnel ou à l'éventuel (« pourrait », « may », « could », « if », « there can be no assurance ») décrit un risque possible, pas une situation constatée. Ne l'extrais pas.
- Un chiffre n'existe que s'il est écrit en chiffres dans le texte. Pas de calcul, pas de conversion.
- "quote" = un morceau de phrase COPIÉ MOT POUR MOT du texte (40 à 220 caractères) qui contient le fait et, pour un type chiffré, le chiffre tel qu'écrit.
- "key" = l'un des composants listés dans allowed_keys, UNIQUEMENT si la phrase nomme explicitement ce composant ou son procédé. Sinon, ne renvoie aucun fait. Glossaire : dies = puces IA (GPU, ASIC, accélérateurs) ; hbm = mémoire HBM et DRAM ; ip = assemblage 2,5D / CoWoS / packaging avancé ; sub = substrats ABF et verre T-glass ; opt = lasers, modules optiques, silicium photonique ; tsmc = fonderie de pointe (3 nm, 2 nm) ; fnd = autres fonderies (matures, SMIC, UMC, GlobalFoundries) ; euv = lithographie EUV ; gas = turbines à gaz ; trf = transformateurs de puissance. Un accord ou une pénurie « pour les composants » en général n'est rattaché à aucun composant.
- Les ventes, bénéfices, marges, rachats d'actions, cours de bourse, financements de datacenters, litiges, sanctions et nominations ne sont PAS des faits de tension.
- Si un texte ne contient aucun fait de ce type, ne renvoie rien pour lui. Réponse : un tableau JSON, vide si rien.
- "label_fr" et "label_en" : une courte description factuelle, sans adjectif ni opinion, sans nom de la source.
- 4 faits au plus par texte.`;

export const PAGES_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      i: { type: "NUMBER" }, key: { type: "STRING" }, kind: { type: "STRING", enum: ["util", "lead", "sold", "carnet", "gap", "price", "flag"] }, flag: { type: "STRING" }, value: { type: "NUMBER" }, flow: { type: "NUMBER" },
      label_fr: { type: "STRING" }, label_en: { type: "STRING" }, quote: { type: "STRING" },
    },
    required: ["i", "key", "kind", "label_fr", "label_en", "quote"],
  },
};

const rel = (t) => (String(t).match(new RegExp(CHIPS.source, "gi")) || []).length + 2 * (String(t).match(new RegExp(SUPPLY.source, "gi")) || []).length;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (iso) => Date.parse(iso + "T12:00:00Z");

/** Liens d'articles d'une page de liste : { url, day } pour chaque lien de motif link dont le groupe 1 est une date AAAAMMJJ. */
export function listingLinks(html, src) {
  const re = new RegExp(src.link, "g"), out = new Map();
  for (const m of String(html).matchAll(re)) {
    const d = m[1]; if (!/^\d{8}$/.test(d)) continue;
    const url = new URL(m[0].replace(/^href="|"$/g, ""), src.base).href.split("#")[0];
    out.set(url, `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
  }
  return [...out].map(([url, day]) => ({ url, day }));
}

/** Pages « slugs » : une URL par trimestre récent (q{n}-{année}), du plus récent au plus ancien. */
export function slugUrls(src, now) {
  const d = new Date(now), out = [];
  let y = d.getUTCFullYear(), q = Math.floor(d.getUTCMonth() / 3) + 1;
  for (let k = 0; k < (src.quarters || 3); k++) { out.push({ url: src.pattern.replace("{q}", q).replace("{y}", y), q, y }); if (--q < 1) { q = 4; y--; } }
  return out;
}

/** Texte d'un article : la page est coupée au titre (le menu du site est écarté) puis tronquée. */
export function articleText(html, title, chars) {
  const t = htmlText(html);
  const k = title ? t.indexOf(title.slice(0, 40)) : -1;
  return (k >= 0 ? t.slice(k) : t).slice(0, chars);
}
const pageTitle = (html) => { const m = String(html).match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) || String(html).match(/<title[^>]*>([^<]+)/i); return m ? htmlText(m[1]).replace(/\s*[|–-]\s*(TrendForce|SK hynix).*$/i, "").trim() : ""; };

/**
 * Lit les pages et le fil, au plus une requête Gemini pour les pages (min_gap_h) et une pour le fil (min_gap_h). Rien n'est marqué lu si Gemini ne répond pas.
 * Document : { v, seen: {id: jour}, last: {pages, fil}, items: [{id, url, title, source, group, primary, day, read_at, facts, ecartes}] }.
 */
export async function collectPages({ list, http, feed, now, prev, generate, log = () => {}, pause = 250 }) {
  const base = { v: 1, seen: { ...((prev && prev.seen) || {}) }, last: { ...((prev && prev.last) || {}) }, items: Array.isArray(prev && prev.items) ? prev.items.slice() : [] };
  if (!list || !Array.isArray(list.sources)) return { doc: base, read: 0, reason: "aucune liste de pages" };
  if (!generate) return { doc: base, read: 0, reason: "Gemini indisponible : lecture reportée" };
  const today = isoDay(now), stats = { fetched: 0, filtered: 0, offered: 0, read: 0, kept: 0, failed: 0 };
  const due = (k, gapH) => !(base.last[k] && now - Date.parse(base.last[k]) < gapH * HOUR);
  const batches = { pages: [], fil: [] };

  // 1. pages de listes et pages officielles
  if (due("pages", list.min_gap_h || 6)) {
    for (const s of list.sources) {
      try {
        const cands = [];
        if (s.type === "listing") {
          for (const ch of s.listing) { // chaîne de pages ?page=2, 3… ; on s'arrête dès qu'une page ne contient que des articles déjà vus
            for (let pg = 1; pg <= (ch.pages || 1); pg++) {
              const l = pg === 1 ? ch.url : `${ch.url}?page=${pg}`;
              try { const got = listingLinks(await http(l, { headers: { accept: "text/html" } }), s), had = new Set(cands.map((x) => x.url)); for (const a of got) cands.push({ ...a, title: "" }); if (!got.length || got.every((a) => base.seen[a.url] || had.has(a.url))) break; }
              catch (e) { stats.failed++; log(`Pages · ${s.name} : liste ${l} : ${String(e.message || e).slice(0, 80)}`); break; }
              await sleep(pause);
            }
          }
        } else if (s.type === "slugs") {
          for (const u of slugUrls(s, now)) cands.push({ url: u.url, day: null, q: u.q, y: u.y, title: "" });
        }
        const uniq = [...new Map(cands.map((c) => [c.url, c])).values()].filter((c) => !base.seen[c.url] && (!c.day || dayMs(c.day) >= now - (s.lookback_days || list.lookback_days || 60) * DAY));
        uniq.sort((a, b) => String(b.day).localeCompare(String(a.day)));
        for (const c of uniq.slice(0, s.fetch_max || 10)) {
          let html; try { html = await http(c.url, { headers: { accept: "text/html" }, timeout: 25000 }); } catch (e) { if (s.type !== "slugs") { stats.failed++; log(`Pages · ${s.name} : ${c.url.slice(-40)} : ${String(e.message || e).slice(0, 80)}`); } continue; }
          stats.fetched++;
          const title = pageTitle(html), text = articleText(html, title, s.chars || list.chars || 9000);
          let day = c.day;
          if (!day) { const m = text.match(/(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (20\d\d)/); if (m) day = `${m[3]}-${String(MONTH_EN.indexOf(m[1]) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`; }
          if (!day) { base.seen[c.url] = today; continue; }
          if (!(text.length > 400 && /\d/.test(text) && (s.always || (CHIPS.test(text) && SUPPLY.test(text))))) { base.seen[c.url] = today; stats.filtered++; continue; }
          batches.pages.push({ id: c.url, url: c.url, title, source: s.name, group: s.group, primary: !!s.primary, hold_days: s.hold_days || null, day, keys: s.keys, text, mode: "pages" });
          await sleep(pause);
        }
      } catch (e) { stats.failed++; log(`Pages · ${s.name} : ${String(e.message || e).slice(0, 100)}`); }
    }
  }

  // 3. le fil collecté : titre + résumé des articles qui parlent d'une puce et d'une tension
  const F = list.feed;
  if (F && feed && Array.isArray(feed.items) && due("fil", F.min_gap_h || 24)) {
    const cut = now - (F.lookback_days || 30) * DAY;
    for (const it of feed.items) {
      const id = "fil:" + (it.id || it.url);
      if (base.seen[id] || !it.url) continue;
      const ts = Date.parse(it.ts); if (!(ts >= cut)) continue;
      const text = `${it.title || ""}. ${it.summary || ""}`.trim();
      if (!(CHIPS.test(text) && SUPPLY.test(text) && /\d/.test(text))) { base.seen[id] = today; continue; }
      batches.fil.push({ id, url: it.url, title: it.title, source: it.source, group: slug(it.source || "fil"), primary: false, hold_days: null, day: isoDay(ts), keys: F.keys, text, mode: "fil" });
    }
    batches.fil = batches.fil.slice(0, F.max || 30);
  }

  // Gemini : une requête par lot (pages / fil)
  let stop = null;
  for (const [name, arr] of Object.entries(batches)) {
    if (!arr.length || stop) continue;
    if (name === "pages") arr.sort((a, b) => (b.primary - a.primary) || (rel(b.text) - rel(a.text)) || b.day.localeCompare(a.day));
    const maxN = name === "pages" ? list.pages_per_request || 6 : arr.length, chunk = arr.slice(0, maxN);
    stats.offered += chunk.length;
    const raw = await generate(chunk.map((x, i) => ({ i, source: x.source, date: x.day, allowed_keys: x.keys, text: x.text })));
    if (raw === null) { stop = "Gemini sans réponse (quota ou saturation) : reprise au prochain passage"; break; }
    base.last[name] = new Date(now).toISOString();
    chunk.forEach((x, i) => {
      const mine = (Array.isArray(raw) ? raw : []).filter((f) => f && +f.i === i);
      const { facts, dropped } = validateFacts(mine, x.text, { keys: x.keys }, { qMin: 40, qMax: 220 });
      base.seen[x.id] = today; stats.read++; stats.kept += facts.length;
      if (facts.length) {
        const item = { id: x.id, url: x.url, title: String(x.title || "").slice(0, 160), source: x.source, group: x.group, primary: x.primary, hold_days: x.hold_days, day: x.day, read_at: new Date(now).toISOString(), facts, ecartes: dropped.length };
        const at = base.items.findIndex((y) => y.id === x.id); if (at >= 0) base.items[at] = item; else base.items.push(item);
      }
      log(`Pages · ${x.source} (${x.day}) ${x.title ? "« " + String(x.title).slice(0, 50) + " » " : ""}: ${x.text.length} car. lus ; ${facts.length} fait(s) retenu(s), ${dropped.length} écarté(s)`);
    });
  }
  // nettoyage : faits plus vieux que leur fenêtre, mémoire des pages lues bornée
  const keep = (list.keep_days || 120) * DAY;
  base.items = base.items.filter((x) => now - dayMs(x.day) <= keep);
  for (const [k, v] of Object.entries(base.seen)) if (now - dayMs(v) > keep) delete base.seen[k];
  return { doc: base, ...stats, reason: stop || `${stats.read} texte(s) lu(s), ${stats.kept} fait(s) retenu(s), ${stats.filtered} écarté(s) sans mot d'offre, ${stats.failed} échec(s)` };
}

/** Faits du moteur v2 : le plus récent par (source, composant, type, drapeau). Une page officielle d'une société compte comme source primaire et tient jusqu'à la prochaine publication. */
export function factsFromPages(doc, { holdDays = 100 } = {}) {
  const best = new Map();
  const addDays = (iso, n) => isoDay(dayMs(iso) + n * DAY);
  const items = (doc && doc.items) || [], lastPrimary = {};
  for (const it of items) if (it.primary && (!lastPrimary[it.group] || lastPrimary[it.group] < it.day)) lastPrimary[it.group] = it.day;
  for (const it of items) {
    if (it.primary && it.day < lastPrimary[it.group]) continue; // une société : seul son dernier communiqué compte
    for (const f of it.facts || []) {
      const k = `${it.group}|${f.key}|${f.kind}|${f.flag || ""}`, cur = best.get(k);
      if (!cur || cur.it.day < it.day) best.set(k, { it, f });
    }
  }
  const out = [];
  for (const { it, f } of best.values()) {
    const disp = f.kind === "flag" ? null : String(f.value).replace(".", ",");
    out.push({
      id: `w-${it.group}-${f.key}-${f.kind}${f.flag ? "-" + f.flag : ""}`, keys: [f.key], kind: f.kind, ...(f.flag ? { flag: f.flag } : { value: f.value, disp }),
      ...(f.calc ? { approx: true } : {}), as_of: it.day, ...(it.primary ? { hold_until: addDays(it.day, it.hold_days || holdDays) } : {}), group: it.group, primary: !!it.primary, auto: true, lu: true,
      l: `${f.label_fr} (${it.source})`, l_en: `${f.label_en} (${it.source})`, src: `${it.source}, ${it.day}`, u: it.url, quote: f.quote,
    });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
