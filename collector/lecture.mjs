// Lecture des derniers communiqués de résultats des sources primaires (SEC : 8-K point 2.02, 6-K pour les émetteurs étrangers).
// Gemini extrait les faits qui parlent de tension (utilisation, délais, capacités vendues, déclarations) ; chaque fait doit citer une phrase
// du communiqué, retrouvée MOT POUR MOT dans le texte, et chaque chiffre doit figurer dans cette phrase. Sinon le fait est écarté.
// Le texte du communiqué n'est pas conservé : seuls les faits et leur citation courte le sont. Un fait reste pris en compte jusqu'au prochain communiqué.
import { htmlText, exhibitLink, pressText } from "./resultats.mjs";

const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
const KINDS = { util: [0, 100], gap: [0, 100], lead: [0, 400], sold: [0, 120], carnet: [0, 1e6], price: [-100, 500], flag: null };
const FLAGS = ["booked", "bottleneck", "soldout", "easing"];

export const LECT_SYSTEM = `Tu lis un communiqué de résultats officiel et tu en extrais UNIQUEMENT les faits qui disent où en est la tension (rareté) du composant concerné. Tu ne déduis rien, tu n'estimes rien, tu ne complètes rien.
Types de faits autorisés :
- util : taux d'utilisation des capacités de production, en % (value = le pourcentage).
- lead : délai de livraison, en semaines (value = le nombre de semaines).
- sold : production ou capacité déjà vendue ou réservée, en mois (value = le nombre de mois).
- carnet : carnet de commandes de produits IA (value) ET livraisons ou ventes de produits IA du dernier trimestre (flow), les deux écrits en chiffres, dans la même unité (par ex. milliards de dollars), dans la MÊME phrase citée. Si une seule des deux valeurs est écrite, ou si les unités diffèrent, n'extrais rien.
- gap : écart entre la demande et l'offre disponible, en % de la demande non couverte (value = le pourcentage).
- price : hausse annuelle du prix de vente moyen, en % (value = le pourcentage).
- flag : déclaration qualitative explicite de l'entreprise, avec flag = "booked" (capacité ou carnet complet pour une période donnée), "bottleneck" (goulot ou contrainte d'approvisionnement), "soldout" (épuisé, rationnement) ou "easing" (détente, offre qui rattrape la demande).
Règles :
- Un fait n'existe que si le communiqué l'énonce en toutes lettres ET en chiffres pour les types chiffrés. Pas de chiffre écrit en lettres, pas de calcul.
- "quote" = une phrase ou un morceau de phrase COPIÉ MOT POUR MOT du communiqué (60 à 300 caractères) qui contient le fait et, pour un type chiffré, le chiffre tel qu'écrit.
- "key" = l'un des composants listés dans allowed_keys, celui que la phrase concerne vraiment.
- Les ventes, bénéfices, marges, rachats d'actions, dividendes et prévisions de chiffre d'affaires ne sont PAS des faits de tension : ne les extrais pas.
- Si le communiqué ne contient aucun fait de ce type, réponds par un tableau vide [].
- "label_fr" et "label_en" : une courte description factuelle du fait, sans adjectif ni opinion, sans reprendre le nom de l'entreprise (qui est ajouté ensuite).
- 6 faits au plus. La réponse est un tableau JSON.`;

export const LECT_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      key: { type: "STRING" }, kind: { type: "STRING", enum: Object.keys(KINDS) }, flag: { type: "STRING" }, value: { type: "NUMBER" }, flow: { type: "NUMBER" },
      label_fr: { type: "STRING" }, label_en: { type: "STRING" }, quote: { type: "STRING" },
    },
    required: ["key", "kind", "label_fr", "label_en", "quote"],
  },
};

const norm = (s) => String(s).normalize("NFKC").replace(/[‘’‛′`´]/g, "'").replace(/[“”„″]/g, '"').replace(/[‐‑‒–—―]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
const numbersIn = (s) => [...String(s).matchAll(/-?\d[\d,]*(?:\.\d+)?/g)].map((m) => parseFloat(m[0].replace(/,/g, ""))).filter(Number.isFinite);

/** Garde seulement les faits dont la citation figure mot pour mot dans le communiqué et dont le chiffre figure dans la citation. */
export function validateFacts(raw, text, company, opts = {}) {
  const qMin = opts.qMin || 30, qMax = opts.qMax || 400;
  const out = [], dropped = [], T = norm(text), seen = new Set();
  for (const f of Array.isArray(raw) ? raw : []) {
    const why = (m) => dropped.push({ key: f && f.key, kind: f && f.kind, why: m });
    if (!f || typeof f !== "object") { why("format"); continue; }
    if (!company.keys.includes(f.key)) { why("composant non autorisé"); continue; }
    if (!(f.kind in KINDS)) { why("type inconnu"); continue; }
    const quote = String(f.quote || "").trim();
    if (quote.length < qMin || quote.length > qMax) { why("citation trop courte ou trop longue"); continue; }
    if (!T.includes(norm(quote))) { why("citation introuvable mot pour mot"); continue; }
    if (!String(f.label_fr || "").trim() || !String(f.label_en || "").trim()) { why("description absente"); continue; }
    const fact = { key: f.key, kind: f.kind, label_fr: String(f.label_fr).trim().slice(0, 200), label_en: String(f.label_en).trim().slice(0, 200), quote };
    if (f.kind === "flag") { if (!FLAGS.includes(f.flag)) { why("drapeau inconnu"); continue; } fact.flag = f.flag; }
    else if (f.kind === "carnet") { // carnet ET flux trimestriel cités tous deux ; le moteur reçoit des mois de production vendus, calculés ici
      const q = numbersIn(quote), has = (v) => q.some((n) => Math.abs(n - v) < 1e-9);
      if (!(f.value > 0) || !(f.flow > 0) || !has(f.value) || !has(f.flow)) { why("carnet ou flux absent de la citation"); continue; }
      const months = Math.round((f.value / (f.flow / 3)) * 10) / 10;
      if (!(months > 0 && months <= 120)) { why("durée hors plage"); continue; }
      fact.kind = "sold"; fact.value = months; fact.calc = { backlog: f.value, flow: f.flow };
    } else {
      const [lo, hi] = KINDS[f.kind];
      if (!Number.isFinite(f.value) || f.value < lo || f.value > hi) { why("valeur absente ou hors plage"); continue; }
      if (!numbersIn(quote).some((n) => Math.abs(n - f.value) < 1e-9 || Math.abs(Math.abs(n) - Math.abs(f.value)) < 1e-9)) { why("le chiffre n'est pas dans la citation"); continue; }
      fact.value = f.value;
    }
    const id = `${fact.key}|${fact.kind}|${fact.flag || ""}`;
    if (seen.has(id)) { why("doublon"); continue; }
    seen.add(id); out.push(fact);
    if (out.length >= 6) break;
  }
  return { facts: out, dropped };
}

const EARNINGS_6K = /(first|second|third|fourth)[ -]quarter|\bQ[1-4]\b|full[ -]year|fiscal year/i;
const EARNINGS_WORDS = /(results|earnings|net income|revenue|EPS)/i;

/**
 * Pour chaque entreprise de la liste, ouvre le dernier communiqué de résultats pas encore lu et le fait lire (au plus `max` lectures par passage).
 * Retourne le document à enregistrer : un seul communiqué conservé par entreprise (le plus récent).
 */
export async function collectLectures({ list, env, http, now, prev, generate, log = () => {}, max = 4, pause = 250 }) {
  const base = { v: 1, items: Array.isArray(prev && prev.items) ? prev.items.slice() : [] };
  if (!list || !Array.isArray(list.companies)) return { doc: base, read: 0, reason: "aucune liste de sociétés" };
  if (!env.SEC_USER_AGENT) return { doc: base, read: 0, reason: "SEC_USER_AGENT absente" };
  if (!generate) return { doc: base, read: 0, reason: "Gemini indisponible : lecture reportée" };
  const hdr = { "user-agent": env.SEC_USER_AGENT }, cutoff = now - (list.lookbackDays || 120) * DAY;
  let read = 0, failed = 0, empty = 0, offered = 0, stop = null;
  for (const c of list.companies) {
    if (read >= max) break;
    try {
      const cur = base.items.find((x) => x.company === c.name);
      const j = await http(`https://data.sec.gov/submissions/CIK${String(c.cik).padStart(10, "0")}.json`, { json: true, headers: { ...hdr, accept: "application/json" } });
      const r = j.filings && j.filings.recent || {};
      const cands = [];
      for (let i = 0; i < (r.form || []).length; i++) {
        const form = r.form[i];
        if (!(c.forms || ["8-K"]).includes(form)) continue;
        if (form === "8-K" && !String(r.items && r.items[i] || "").split(",").map((x) => x.trim()).includes("2.02")) continue;
        const day = Date.parse(r.filingDate[i] + "T12:00:00Z");
        if (!(day >= cutoff) || day > now + DAY) continue;
        cands.push({ i, form, day, acc: String(r.accessionNumber[i]), filed: r.filingDate[i] });
      }
      cands.sort((a, b) => b.day - a.day);
      const why = { autre6K: 0, court: 0 };
      for (const k of cands.slice(0, 20)) { // TSMC dépose beaucoup de 6-K (chiffre d'affaires mensuel…) : le communiqué de résultats peut être plus loin
        if (cur && (cur.acc === k.acc || cur.filed >= k.filed)) break; // déjà lu, ou plus ancien que le communiqué conservé
        const dir = `https://www.sec.gov/Archives/edgar/data/${+c.cik}/${k.acc.replace(/-/g, "")}/`, doc = r.primaryDocument[k.i];
        const html = await http(dir + doc, { headers: hdr });
        const link = exhibitLink(html, doc);
        let text = link ? pressText(await http(dir + link, { headers: hdr, timeout: 30000 }), list.chars || 60000).summary : pressText(html, list.chars || 60000).summary;
        const head = text.slice(0, 700);
        if (k.form === "6-K" && !(EARNINGS_6K.test(head) && EARNINGS_WORDS.test(head))) { why.autre6K++; continue; } // 6-K qui n'est pas un communiqué de résultats
        if (!/\d/.test(text) || text.length < 800) { why.court++; continue; }
        offered++;
        const raw = await generate([{ company: c.name, filed: k.filed, allowed_keys: c.keys, communique: text }]);
        if (raw === null) { stop = "Gemini sans réponse (quota ou saturation) : reprise au prochain passage"; break; }
        const { facts, dropped } = validateFacts(raw, text, c);
        const item = { acc: k.acc, company: c.name, cik: String(c.cik), filed: k.filed, form: k.form, url: dir + (link || doc), read_at: new Date(now).toISOString(), facts: facts.map((f) => ({ ...f })), ecartes: dropped.length };
        const at = base.items.findIndex((x) => x.company === c.name);
        if (at >= 0) base.items[at] = item; else base.items.push(item);
        read++; if (!facts.length) empty++;
        const kw = (text.match(/supply|capacity|utili[sz]ation|lead time|backlog|sold out|constrain|shortage|tight/gi) || []).length; // sert à juger si « aucun fait » est crédible
        log(`Lecture · ${c.name} (${k.form} du ${k.filed}) : ${text.length} car. lus, ${kw} mot(s) liés à l'offre ; ${facts.length} fait(s) retenu(s), ${dropped.length} écarté(s)`);
        break;
      }
      if (stop) break;
      if (!cands.length || (!(cur && cands.some((k) => cur.acc === k.acc)) && !base.items.some((x) => x.company === c.name && x.read_at === new Date(now).toISOString()))) log(`Lecture · ${c.name} : ${cands.length} dépôt(s) ${(c.forms || ["8-K"]).join("/")} sur ${list.lookbackDays || 120} jours, aucun communiqué de résultats exploitable (${why.autre6K} autre(s) 6-K, ${why.court} texte(s) trop court(s))`);
      await sleep(pause);
    } catch (e) { failed++; log(`Lecture · ${c.name} : ${String(e.message || e).slice(0, 100)}`); }
  }
  return { doc: base, read, failed, empty, reason: stop || `${read} communiqué(s) lu(s), ${empty} sans fait de tension, ${failed} échec(s)` };
}

/** Faits du moteur v2 : un par fait lu, maintenu jusqu'au prochain communiqué (hold_until), source primaire. */
export function factsFromLectures(doc, { holdDays = 100 } = {}) {
  const out = [];
  const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  for (const it of (doc && doc.items) || []) {
    (it.facts || []).forEach((f, n) => {
      const g = slug(it.company), disp = f.kind === "flag" ? null : String(f.value).replace(".", ",");
      out.push({
        id: `l-${g}-${f.key}-${f.kind}${f.flag ? "-" + f.flag : ""}`, keys: [f.key], kind: f.kind, ...(f.flag ? { flag: f.flag } : { value: f.value, disp }), ...(f.calc ? { approx: true } : {}),
        as_of: it.filed, hold_until: addDays(it.filed, holdDays), group: g, primary: true, auto: true, lu: true,
        l: `${f.label_fr} (communiqué de résultats de ${it.company})`, l_en: `${f.label_en} (${it.company} earnings release)`, src: `Communiqué de résultats ${it.company}, ${it.form} du ${it.filed}`, u: it.url, quote: f.quote,
      });
    });
  }
  return out;
}
