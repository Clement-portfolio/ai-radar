// Mode Finance : pour chaque société cotée de la chaîne IA qui a des chiffres SEC,
//  1) un libellé haussier / neutre / baissier PAR ARTICLE, toujours rattaché à la société nommée (jamais un libellé flottant) ;
//  2) trois scénarios (baissier / de base / haussier) bâtis uniquement sur des faits sourcés : chiffres SEC, articles libellés, contexte macro.
// Aucun objectif de cours, aucune probabilité, aucun conseil : chaque point renvoie à son article ou à son chiffre.
import { digitsOf } from "./brief.mjs";
import { foreignScript } from "./translate.mjs";
import { unitsOk, normalizeFr, stripAmounts, UNITS_RULE } from "./units.mjs";
import { nameRe, TERMS } from "./acteurs.mjs";

export const FIN_RULES = { insiderDays: 7, keepInsiders: 500, maxInsiderCalls: 2, days: 30, perCompany: 12, keepLabels: 40, labelBatch: 40, maxLabelCalls: 8, tries: 2, minLabeled: 3, minNew: 2, genDays: 7, marketDays: 30, keepGeneral: 700, fullGeneral: 80, maxGeneralCalls: 3, regenH: 20, maxCases: 10, whyMax: 140, pointMax: 170, pointsMax: 3, tone: 0.25, macro: 3 };
const STANCES = ["haussier", "neutre", "baissier"], SCOPES = ["societe", "secteur", "macro"];
const clean = (s) => String(s || "").trim().replace(/\s+/g, " ");
const DAY = 864e5, HOUR = 36e5;

export const LV = 2; // version des consignes de libellé : les libellés plus anciens sont refaits au fil des collectes
const STRICT = `« haussier » UNIQUEMENT si l'article apporte un fait nouveau et concret favorable (contrat ou commande signés, capacité ajoutée, revenus ou résultats en hausse, autorisation obtenue, levée de fonds chiffrée) ; « baissier » UNIQUEMENT s'il apporte un fait nouveau et concret défavorable (client perdu, restriction, retard, sanction, procès, recul des revenus, pénurie) ; « neutre » dans tous les autres cas : lancement de produit, benchmark, record technique, partenariat ou discussion sans accord signé, opinion ou analyse sans fait nouveau, simple mention, article mitigé ou hors sujet.`;
export const LABEL_SYSTEM = `Tu classes des articles de presse pour la page « Finance » d'un site sur l'infrastructure de l'intelligence artificielle. Pour chaque article (i, societe, titre, resume), juge ce qu'il implique pour l'activité de CETTE société (ses revenus, sa demande, ses coûts, ses risques, sa position concurrentielle), pas pour son cours de bourse.
Renvoie :
- main : true si la société est le sujet principal de l'article (le titre porte sur elle), false si elle n'est citée qu'au passage, dans une liste ou comme simple contexte.
- stance : ${STRICT} Si main est false, stance est « neutre ».
- scope : « societe » si l'article parle de la société elle-même, « secteur » s'il parle de son secteur ou de ses concurrents, « macro » s'il parle de l'économie, des taux, du commerce ou de la réglementation.
- why : une phrase française de 140 caractères au plus qui dit pourquoi, en reprenant uniquement ce que disent le titre et le résumé.
Règles : aucun chiffre, nom ou date absent du texte ; aucune prédiction ; en cas de doute, « neutre ». ${UNITS_RULE} Réponds uniquement par un tableau JSON, un objet par article, avec le même champ i.`;
export const GENERAL_SCHEMA = {
  type: "ARRAY",
  items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, stance: { type: "STRING", enum: STANCES }, scope: { type: "STRING", enum: SCOPES }, why: { type: "STRING" } }, required: ["i", "stance", "scope", "why"] },
};
export const INSIDER_SCHEMA = GENERAL_SCHEMA;
export const LABEL_SCHEMA = {
  type: "ARRAY",
  items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, main: { type: "BOOLEAN" }, stance: { type: "STRING", enum: STANCES }, scope: { type: "STRING", enum: SCOPES }, why: { type: "STRING" } }, required: ["i", "main", "stance", "scope", "why"] },
};

export const GENERAL_SYSTEM = `Tu classes des articles de presse pour la page « Finance » d'un site sur l'infrastructure de l'intelligence artificielle (puces, mémoire, serveurs, réseaux, centres de données, énergie, financement). Pour chaque article (i, titre, resume), juge ce qu'il implique pour la dynamique de CETTE industrie en général (demande, financement, capacité de production, contraintes d'énergie ou de réglementation), pas pour une société en particulier.
Renvoie :
- stance : ${STRICT} Un article qui ne parle ni de l'infrastructure de l'IA ni de ses acteurs (voitures, robots grand public, formation, politique générale, litige entre deux entreprises, publication d'un modèle) est « neutre ».
- scope : « macro » si l'article parle de l'économie, des taux, du commerce, des droits de douane, des sanctions ou de la politique publique ; « secteur » s'il parle de l'industrie de l'IA ou de ses acteurs.
- why : une phrase française de 140 caractères au plus qui dit pourquoi, en reprenant uniquement ce que disent le titre et le résumé.
Règles : aucun chiffre, nom ou date absent du texte ; aucune prédiction ; en cas de doute, « neutre ». ${UNITS_RULE} Réponds uniquement par un tableau JSON, un objet par article, avec le même champ i.`;

export const INSIDER_SYSTEM = `Tu classes des propos d'insiders de l'intelligence artificielle (posts sur X, déclarations de dirigeants, chercheurs, analystes) pour la page « Finance » d'un site sur l'infrastructure de l'IA. Pour chaque propos (i, auteur, texte), juge ce qu'il implique pour l'activité de la société ou de l'industrie dont il parle (demande, revenus, capacité, coûts, risques).
Renvoie :
- stance : « haussier » si le propos apporte un élément favorable, « baissier » s'il apporte un élément défavorable, « neutre » s'il ne change rien de clair, s'il est mitigé, s'il est une simple opinion sans fait, ou s'il ne parle pas de l'activité d'une société ou de l'industrie.
- scope : « secteur » dans tous les cas (champ requis).
- why : une phrase française de 140 caractères au plus, en reprenant uniquement ce que dit le texte.
Règles : aucune prédiction ; en cas de doute, « neutre ». Réponds uniquement par un tableau JSON, un objet par propos, avec le même champ i.`;

export const CASES_SYSTEM = `Tu rédiges, pour la page « Finance » d'un site sur l'infrastructure de l'intelligence artificielle, trois scénarios pour une société cotée : baissier, de base, haussier. Pour chaque société (i, nom, faits), les faits sont des éléments sourcés, chacun avec une référence (ref) : « f… » = chiffres officiels, « n… » = articles déjà classés, « m… » = contexte macro.
Renvoie, pour chaque société, trois listes de 1 à 3 points chacune (bear, base, bull). Chaque point a :
- t : une phrase française de 170 caractères au plus ;
- ref : la référence du fait unique sur lequel il s'appuie (une des références fournies).
Sens : bull = ce qui pourrait jouer en faveur de la société si les faits favorables se confirment ; bear = ce qui pourrait jouer contre elle ; base = ce qui se dégage de l'ensemble si la tendance actuelle se poursuit.
Règles : n'utilise que les faits fournis ; aucun chiffre, nom ou date absent de ces faits ; aucun objectif de cours, aucune probabilité, aucun conseil d'achat ou de vente, aucune formule accrocheuse ; ton neutre, au conditionnel quand c'est une hypothèse. ${UNITS_RULE} Réponds uniquement par un tableau JSON, un objet par société, avec les champs i, bear, base, bull.`;
const POINT = { type: "OBJECT", properties: { t: { type: "STRING" }, ref: { type: "STRING" } }, required: ["t", "ref"] };
export const CASES_SCHEMA = {
  type: "ARRAY",
  items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, bear: { type: "ARRAY", items: POINT }, base: { type: "ARRAY", items: POINT }, bull: { type: "ARRAY", items: POINT } }, required: ["i", "bear", "base", "bull"] },
};

const fmtMoney = (v) => { const a = Math.abs(v); return a >= 1e9 ? `${(v / 1e9).toFixed(1).replace(".", ",")} Md$` : `${Math.round(v / 1e6).toLocaleString("fr-FR")} M$`; };
const fmtCur = (v, cur) => (Math.abs(v) >= 1e9 ? `${(v / 1e9).toFixed(1).replace(".", ",")} Md ${cur}` : `${Math.round(v / 1e6).toLocaleString("fr-FR")} M ${cur}`);
const pct = (x) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1).replace(".", ",")} %`;
const dFr = (d) => { const [y, m, j] = String(d).slice(0, 10).split("-"); return `${+j}/${+m}/${y}`; };

/** Chiffres officiels de la fiche → faits numérotés (f1, f2…), reformulés mécaniquement (aucune IA). */
export function fundamentals(fin) {
  const out = [];
  const q = fin?.quarter;
  if (q?.value) out.push({ k: "f1", text: `Revenus du trimestre clos le ${dFr(q.end)} : ${fmtMoney(q.value)}${q.yoy != null ? ` (${pct(q.yoy)} sur un an${q.qoq != null ? `, ${pct(q.qoq)} sur le trimestre` : ""})` : ""}.`, url: q.url || "", src: q.src || "SEC" });
  if (fin?.ttm?.value) out.push({ k: "f2", text: `Revenus sur les douze derniers mois (au ${dFr(fin.ttm.end)}) : ${fmtMoney(fin.ttm.value)}.`, url: q?.url || "", src: "SEC" });
  if (fin?.capex?.value) out.push({ k: "f3", text: `Investissements (capex) sur douze mois (au ${dFr(fin.capex.end)}) : ${fmtMoney(fin.capex.value)}${fin.ttm?.value ? `, soit ${Math.round((fin.capex.value / fin.ttm.value) * 100)} % des revenus` : ""}.`, url: fin.capex.url || "", src: `SEC (${fin.capex.form || "dépôt"})` });
  const fr = fin?.foreign;
  if (fr?.revenue?.value) out.push({ k: "f4", text: `Revenus de l'exercice clos le ${dFr(fr.revenue.end)} : ${fmtCur(fr.revenue.value, fr.cur)} (dépôt annuel ${fr.revenue.form}, devise d'origine).`, url: fr.revenue.url || "", src: `SEC (${fr.revenue.form})` });
  if (fr?.capex?.value) out.push({ k: "f5", text: `Investissements (capex) de l'exercice clos le ${dFr(fr.capex.end)} : ${fmtCur(fr.capex.value, fr.cur)}.`, url: fr.capex.url || "", src: `SEC (${fr.capex.form})` });
  return out;
}

/** Index article → histoire (stories.json) : plusieurs articles d'une même histoire ne comptent qu'une fois. */
export function storyIndex(stories) {
  const m = new Map();
  for (const st of stories?.stories || []) for (const id of st.ids || []) m.set(id, st.id);
  return (id) => m.get(id) || null;
}
/** Regroupe des libellés par histoire ; le sens d'une histoire = le solde de ses libellés (haussier − baissier). */
export function groupLabels(labels, storyOf) {
  const g = new Map();
  for (const l of labels) {
    const key = (storyOf && storyOf(l.id)) || l.id;
    const o = g.get(key) || { key, ts: l.ts, h: 0, b: 0, labels: [] };
    if (l.stance === "haussier") o.h++; else if (l.stance === "baissier") o.b++;
    if (l.ts > o.ts) o.ts = l.ts;
    o.labels.push(l); g.set(key, o);
  }
  return [...g.values()].map((o) => ({ ...o, stance: o.h > o.b && o.h * 2 >= o.labels.length ? "haussier" : o.b > o.h && o.b * 2 >= o.labels.length ? "baissier" : "neutre" }));
}
/** Ton des actualités libellées sur `days` jours, comptées par histoire : comptes et indice net (haussiers − baissiers) / total. */
export function tone(labels, now, storyOf = null, days = FIN_RULES.days) {
  const L = labels.filter((l) => now - Date.parse(l.ts) <= days * DAY);
  const c = { haussier: 0, neutre: 0, baissier: 0 };
  const G = groupLabels(L, storyOf);
  for (const x of G) c[x.stance]++;
  const n = G.length, net = n ? (c.haussier - c.baissier) / n : 0;
  return { ...c, n, net: +net.toFixed(2), label: n < FIN_RULES.minLabeled ? "peu d'articles" : net >= FIN_RULES.tone ? "haussière" : net <= -FIN_RULES.tone ? "baissière" : "mitigée" };
}
/** Classement de la semaine : par société, nombre d'histoires haussières / baissières (une histoire = un compte). */
export function weekTrend(labels, now, storyOf, weeks = 4) {
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const hi = now - w * 7 * DAY, lo = hi - 7 * DAY;
    const G = groupLabels((labels || []).filter((l) => { const t = Date.parse(l.ts); return t > lo && t <= hi; }), storyOf);
    out.push({ haussier: G.filter((x) => x.stance === "haussier").length, neutre: G.filter((x) => x.stance === "neutre").length, baissier: G.filter((x) => x.stance === "baissier").length, n: G.length });
  }
  return out;
}
export function weekRanking({ companies, now, storyOf, days = 7, top = 3 }) {
  const pick = (x, st) => { const l = x.labels.slice().sort((a, b) => (a.stance === st ? 0 : 1) - (b.stance === st ? 0 : 1) || b.ts.localeCompare(a.ts))[0];
    return { id: l.id, title: l.title, title_en: l.title_en || "", source: l.source, url: l.url, ts: x.ts, media: x.labels.length }; };
  const rank = companies.map((c) => {
    const L = (c.labels || []).filter((l) => now - Date.parse(l.ts) <= days * DAY);
    const G = groupLabels(L, storyOf);
    const bull = G.filter((x) => x.stance === "haussier").sort((a, b) => b.ts.localeCompare(a.ts));
    const bear = G.filter((x) => x.stance === "baissier").sort((a, b) => b.ts.localeCompare(a.ts));
    return { id: c.id, n: c.n, bull: bull.length, bear: bear.length, neu: G.filter((x) => x.stance === "neutre").length, total: G.length,
      top: bull.slice(0, top).map((x) => pick(x, "haussier")), topBear: bear.slice(0, top).map((x) => pick(x, "baissier")) };
  }).filter((r) => r.total > 0);
  const byBear = rank.slice().sort((a, b) => b.bear - a.bear || (a.bull - a.bear) - (b.bull - b.bear) || a.bull - b.bull || b.total - a.total);
  rank.sort((a, b) => b.bull - a.bull || (b.bull - b.bear) - (a.bull - a.bear) || a.bear - b.bear || b.total - a.total);
  return { days, ranking: rank, top: rank[0] && rank[0].bull >= 1 ? rank[0].id : null, bear: byBear[0] && byBear[0].bear >= 1 ? byBear[0].id : null };
}

/** Articles du fil qui nomment la société (30 jours, les plus récents d'abord). */
export function companyArticles(actor, feed, now) {
  const re = nameRe([actor.n, ...(TERMS[actor.n] || [])]), items = feed?.items || [], linked = new Set((actor.news || []).map((x) => x.id));
  return items
    .filter((i) => (i.importance || 1) >= 1 && now - Date.parse(i.ts) <= FIN_RULES.days * DAY && (re.test(`${i.title} ${i.summary || ""}`) || linked.has(i.id)))
    .sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, FIN_RULES.perCompany);
}

export function macroFacts(outlook, now = Date.now()) {
  const out = [], today = new Date(now).toISOString().slice(0, 10);
  for (const c of (outlook?.catalysts || []).filter((c) => !c.date || String(c.date) >= today)) out.push(`${c.kind || "Rendez-vous"} : ${c.title}${c.detail ? " — " + c.detail : ""}`.slice(0, 320));
  for (const r of outlook?.risks || []) out.push(`Risque : ${r.title}${r.value ? " — " + r.value : ""}${r.sub ? ". " + r.sub : ""}`.slice(0, 320));
  return out.slice(0, FIN_RULES.macro).map((text, i) => ({ k: "m" + (i + 1), text }));
}

/**
 * Risques structurels qui pèsent sur l'IA cotée. Les thèmes sont fixes (le texte est côté site) ; pour chacun, on retient les articles
 * des 30 derniers jours qui en parlent (aucune IA : simple repérage de mots), les plus importants d'abord.
 */
export const RISK_THEMES = [
  { k: "us-politique", all: [/midterm|mi-mandat|d[ée]mocrates?\b|democrats?\b|republicans?\b|r[ée]publicains?|congr[eè]s\b|congress|s[ée]nat\b|senate|house of representatives|chambre des repr[ée]sentants/i] },
  { k: "datacenters", all: [/data ?cent(?:er|re)s?|centres? de donn[ée]es/i, /moratoire|moratorium|permis|permit|zoning|opposition|riverains|communaut|r[ée]seau [ée]lectrique|power grid|[ée]lectricit[ée]|electricity|[ée]nergie|energy|factures?|\bbills?\b|nucl[ée]aire|nuclear|gigawatts?|\bGW\b|p[ée]nurie|shortage|taxe|tax|subvention/i] },
  { k: "taiwan", all: [/ta[iï]w[aà]n|d[ée]troit de ta|\bTSMC\b|packaging avanc|advanced packaging|CoWoS/i, /chine|china|chinois|chinese|\bPLA\b|militaire|military|blocus|blockade|invasion|tensions?|d[ée]troit|strait|s[ée]isme|earthquake|pression|coercion|exercices?|drills?/i] },
  { k: "export-chine", all: [/export controls?|contr[oô]les? (?:[àa] l.)?export|restrictions? (?:[àa] l.)?export|droits de douane|tariffs?|section 232|entity list|guerre commerciale|trade war|rare earths?|terres rares/i] },
  { k: "financement", all: [/bulle|bubble|effondrement|krach|\bcrash|dette|\bdebt\b|cr[ée]dit priv[ée]|private credit|crise de financement|funding crunch|surévalu|overvalu/i] },
  { k: "taux", all: [/\bFed\b|FOMC|taux d.int[ée]r[êe]t|interest rates?|treasury yields?|rendements? (?:des )?bons du tr[ée]sor|inflation|r[ée]cession|recession/i] },
];
export function macroRisks(feed, now = Date.now()) {
  const items = (feed?.items || []).filter((i) => now - Date.parse(i.ts) <= FIN_RULES.marketDays * DAY);
  return RISK_THEMES.map((t) => {
    const hit = items.filter((i) => { const txt = `${i.title} ${i.summary || ""}`; return t.all.every((r) => r.test(txt)); }).sort((a, b) => (b.importance || 1) - (a.importance || 1) || b.ts.localeCompare(a.ts));
    return { k: t.k, n: hit.length, items: hit.slice(0, 3).map((i) => ({ id: i.id, ts: i.ts, title: i.title, title_en: i.title_en, url: i.url, source: i.source })) };
  });
}

/**
 * buildFinance({ acteurs, feed, outlook, prev, now, generateLabels, generateCases }) → { doc, reason, stats }
 * Le périmètre = les acteurs qui ont des chiffres SEC. Les libellés déjà posés ne sont jamais refaits ; les scénarios ne sont réécrits
 * que s'il y a au moins `minNew` nouveaux articles libellés (ou de nouveaux chiffres) depuis la dernière rédaction.
 */
/** Sociétés cotées sans chiffres SEC exploitables pour l'instant (introduction récente : premier 10-Q pas encore déposé). */
export const LISTED_NO_FIGURES = new Set(["anthropic"]);

export async function buildFinance({ acteurs, feed, outlook, prev, now, generateLabels, generateCases, generateGeneral, generateInsiders, insiders: insiderPool, stories }) {
  const R = FIN_RULES, storyOf = storyIndex(stories), actors = acteurs?.actors || []; // tout le périmètre « Acteurs » : cotées avec ou sans chiffres SEC, et non cotées (libellés d'articles ; scénarios dès 3 articles libellés)
  if (!actors.length) return { doc: prev || null, reason: "aucune société avec chiffres SEC", stats: {} };
  const prevBy = new Map((prev?.companies || []).map((c) => [c.id, c]));
  const cos = actors.map((a) => {
    const p = prevBy.get(a.id);
    return { id: a.id, n: a.n, c: a.c, labels: (p?.labels || []).filter((l) => now - Date.parse(l.ts) <= R.days * DAY), tries: { ...(p?.tries || {}) }, cases: p?.cases || null, _arts: companyArticles(a, feed, now), fund: fundamentals(a.fin) };
  });

  // 1) libellés : seulement les articles pas encore classés
  const todo = [];
  for (const co of cos) {
    const have = new Set(co.labels.filter((l) => l.lv >= LV).map((l) => l.id));
    for (const it of co._arts) if (!have.has(it.id) && (co.tries[it.id] || 0) < R.tries) todo.push({ co, it });
  }
  todo.sort((a, b) => b.it.ts.localeCompare(a.it.ts));
  let labeled = 0, rejected = 0, calls = 0;
  if (generateLabels) {
    for (let off = 0; off < todo.length && calls < R.maxLabelCalls; off += R.labelBatch, calls++) {
      const batch = todo.slice(off, off + R.labelBatch);
      const inputs = batch.map((b, i) => ({ i, societe: b.co.n, titre: b.it.title, resume: String(b.it.summary || "").slice(0, 260) }));
      let res = null;
      try { res = await generateLabels(inputs); } catch { res = null; }
      if (!Array.isArray(res)) break;
      const seen = new Set();
      for (const r of res) {
        const b = batch[Number(r?.i)], inp = inputs[Number(r?.i)];
        if (!b || seen.has(r.i)) continue;
        seen.add(r.i);
        b.co.tries[b.it.id] = (b.co.tries[b.it.id] || 0) + 1;
        const why = clean(r.why), src = `${inp.titre} ${inp.resume}`;
        const pool = new Set(digitsOf(stripAmounts(src)));
        if (!STANCES.includes(r.stance) || !SCOPES.includes(r.scope) || !why || why.length > R.whyMax || foreignScript(why) || !digitsOf(stripAmounts(why)).every((d) => pool.has(d)) || !unitsOk(src, why, "fr", false)) { rejected++; continue; }
        const main = r.main !== false;
        b.co.labels = b.co.labels.filter((l) => l.id !== b.it.id);
        b.co.labels.push({ id: b.it.id, ts: b.it.ts, title: b.it.title, title_en: b.it.title_en || "", source: b.it.source, url: b.it.url, stance: main ? r.stance : "neutre", scope: r.scope, main, lv: LV, why: normalizeFr(src, why) });
        labeled++;
      }
    }
  }
  for (const co of cos) { co.labels = co.labels.sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, R.keepLabels); const keep = new Set(co._arts.map((x) => x.id)); for (const k of Object.keys(co.tries)) if (!keep.has(k) && !co.labels.some((l) => l.id === k)) delete co.tries[k]; }

  // 1b) actualités générales (secteur de l'IA, macro) : importance ≥ 2, qui ne nomment aucune société suivie
  const compIds = new Set(cos.flatMap((co) => co._arts.map((x) => x.id)));
  let gen = (prev?.general || []).filter((l) => now - Date.parse(l.ts) <= R.marketDays * DAY);
  const gTries = { ...(prev?.general_tries || {}) }, gHave = new Set(gen.filter((l) => l.lv >= LV).map((l) => l.id)); let gLabeled = 0, gRejected = 0, gCalls = 0;
  const gTodo = (feed?.items || []).filter((i) => (i.importance || 1) >= 2 && now - Date.parse(i.ts) <= R.marketDays * DAY && !compIds.has(i.id) && !gHave.has(i.id) && (gTries[i.id] || 0) < R.tries).sort((a, b) => b.ts.localeCompare(a.ts));
  if (generateGeneral) {
    for (let off = 0; off < gTodo.length && gCalls < R.maxGeneralCalls; off += R.labelBatch, gCalls++) {
      const batch = gTodo.slice(off, off + R.labelBatch);
      const inputs = batch.map((it, i) => ({ i, titre: it.title, resume: String(it.summary || "").slice(0, 260) }));
      let res = null;
      try { res = await generateGeneral(inputs); } catch { res = null; }
      if (!Array.isArray(res)) break;
      const seen = new Set();
      for (const r of res) {
        const it = batch[Number(r?.i)], inp = inputs[Number(r?.i)];
        if (!it || seen.has(r.i)) continue;
        seen.add(r.i); gTries[it.id] = (gTries[it.id] || 0) + 1;
        const why = clean(r.why), src = `${inp.titre} ${inp.resume}`, pool = new Set(digitsOf(stripAmounts(src)));
        if (!STANCES.includes(r.stance) || !SCOPES.includes(r.scope) || !why || why.length > R.whyMax || foreignScript(why) || !digitsOf(stripAmounts(why)).every((d) => pool.has(d)) || !unitsOk(src, why, "fr", false)) { gRejected++; continue; }
        gen = gen.filter((l) => l.id !== it.id);
        gen.push({ id: it.id, ts: it.ts, title: it.title, title_en: it.title_en || "", source: it.source, url: it.url, stance: r.stance, scope: r.scope === "macro" ? "macro" : "secteur", lv: LV, why: normalizeFr(src, why) });
        gLabeled++;
      }
    }
  }
  gen = gen.sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, R.keepGeneral).map((l, k) => (k < R.fullGeneral || !l.title ? l : { id: l.id, ts: l.ts, stance: l.stance, scope: l.scope, lv: l.lv }));
  for (const k of Object.keys(gTries)) if (!gen.some((l) => l.id === k) && !gTodo.some((i) => i.id === k)) delete gTries[k];

  // 1c) insiders (posts X, déclarations) : un simple libellé de ton par propos, affiché sur la page Insiders
  let ins = (prev?.insiders || []).filter((l) => now - Date.parse(l.ts) <= R.insiderDays * DAY);
  const iTries = { ...(prev?.insiders_tries || {}) }, iHave = new Set(ins.map((l) => l.id)); let iLabeled = 0, iCalls = 0;
  const iTodo = (insiderPool || []).filter((i) => i && i.id && i.ts && now - Date.parse(i.ts) <= R.insiderDays * DAY && !iHave.has(i.id) && (iTries[i.id] || 0) < R.tries).sort((a, b) => b.ts.localeCompare(a.ts));
  if (generateInsiders) {
    for (let off = 0; off < iTodo.length && iCalls < R.maxInsiderCalls; off += R.labelBatch, iCalls++) {
      const batch = iTodo.slice(off, off + R.labelBatch);
      const inputs = batch.map((it, i) => ({ i, auteur: it.who || "", texte: String(it.text || "").slice(0, 300) }));
      let res = null;
      try { res = await generateInsiders(inputs); } catch { res = null; }
      if (!Array.isArray(res)) break;
      const seen = new Set();
      for (const r of res) {
        const it = batch[Number(r?.i)];
        if (!it || seen.has(r.i)) continue;
        seen.add(r.i); iTries[it.id] = (iTries[it.id] || 0) + 1;
        if (!STANCES.includes(r.stance)) continue;
        ins.push({ id: it.id, ts: it.ts, stance: r.stance }); iLabeled++;
      }
    }
  }
  ins = ins.sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, R.keepInsiders);
  for (const k of Object.keys(iTries)) if (!ins.some((l) => l.id === k) && !iTodo.some((i) => i.id === k)) delete iTries[k];

  // 2) scénarios : sociétés avec assez d'articles libellés et de la nouveauté, les plus anciennes d'abord
  const macro = macroFacts(outlook, now);
  const sigOf = (co) => JSON.stringify([co.fund.map((f) => f.text), co.labels.slice(0, 8).map((l) => l.id)]);
  const due = cos.filter((co) => {
    const L = co.labels.filter((l) => now - Date.parse(l.ts) <= R.days * DAY);
    if (L.length < R.minLabeled) return false;
    if (!co.cases) return true;
    if ((now - Date.parse(co.cases.at)) / HOUR < R.regenH) return false;
    const used = new Set(co.cases.ids || []);
    return L.filter((l) => !used.has(l.id)).length >= R.minNew || co.cases.sig !== sigOf(co);
  }).sort((a, b) => (Date.parse(a.cases?.at) || 0) - (Date.parse(b.cases?.at) || 0)).slice(0, R.maxCases);
  let written = 0;
  if (generateCases && due.length) {
    const inputs = due.map((co, i) => {
      const L = co.labels.filter((l) => now - Date.parse(l.ts) <= R.days * DAY).slice(0, 8);
      return { i, nom: co.n, faits: [...co.fund.map((f) => ({ ref: f.k, texte: f.text })), ...L.map((l, k) => ({ ref: "n" + (k + 1), texte: `${l.title} (${l.source}) — classé ${l.stance} : ${l.why}` })), ...macro.map((m) => ({ ref: m.k, texte: m.text }))], _L: L };
    });
    let res = null;
    try { res = await generateCases(inputs.map(({ _L, ...x }) => x)); } catch { res = null; }
    if (Array.isArray(res)) for (const r of res) {
      const inp = inputs[Number(r?.i)]; if (!inp) continue;
      const co = due[inp.i], refs = new Map(inp.faits.map((f) => [f.ref, f.texte])), all = inp.faits.map((f) => f.texte).join(" ");
      const pool = new Set(digitsOf(stripAmounts(all)));
      const okPts = (arr) => (Array.isArray(arr) ? arr : []).map((p) => ({ t: clean(p?.t), ref: clean(p?.ref) }))
        .filter((p) => p.t && p.t.length <= R.pointMax && refs.has(p.ref) && !foreignScript(p.t) && digitsOf(stripAmounts(p.t)).every((d) => pool.has(d)) && unitsOk(all, p.t, "fr", false))
        .slice(0, R.pointsMax).map((p) => ({ t: normalizeFr(all, p.t), ref: p.ref }));
      const bear = okPts(r.bear), base = okPts(r.base), bull = okPts(r.bull);
      if (!bear.length || !base.length || !bull.length) continue; // trois scénarios ou rien : on garde les précédents
      co.cases = { at: new Date(now).toISOString(), bear, base, bull, ids: inp._L.map((l) => l.id), refs: inp._L.map((l, k) => ["n" + (k + 1), l.id]), sig: sigOf(co) };
      written++;
    }
  }

  const doc = { v: 1, generated_at: new Date(now).toISOString(), note: "Scénarios et libellés rédigés par IA à partir de sources citées ; ce ne sont ni des prévisions ni un conseil en investissement.", companies: cos.map((co) => ({ id: co.id, n: co.n, c: co.c, tone: tone(co.labels, now, storyOf), trend: weekTrend(co.labels, now, storyOf), fund: co.fund, labels: co.labels, tries: co.tries, cases: co.cases })) };
  doc.macro = macro;
  doc.general = gen; doc.general_tries = gTries; doc.insiders = ins; doc.insiders_tries = iTries;
  doc.market = { all: tone(gen, now, storyOf, R.marketDays), macro: tone(gen.filter((l) => l.scope === "macro"), now, storyOf, R.marketDays), secteur: tone(gen.filter((l) => l.scope !== "macro"), now, storyOf, R.marketDays) };
  doc.marketWeek = { all: tone(gen, now, storyOf, R.genDays), macro: tone(gen.filter((l) => l.scope === "macro"), now, storyOf, R.genDays), secteur: tone(gen.filter((l) => l.scope !== "macro"), now, storyOf, R.genDays) };
  doc.risks = macroRisks(feed, now);
  doc.week = weekRanking({ companies: doc.companies, now, storyOf, days: R.genDays });
  const same = prev && JSON.stringify({ ...prev, generated_at: 0 }) === JSON.stringify({ ...doc, generated_at: 0 });
  return { doc: same ? prev : doc, reason: `${cos.length} société(s) ; ${labeled} libellé(s) posé(s)${rejected ? `, ${rejected} rejeté(s)` : ""} ; ${written} scénario(s) rédigé(s) ; ${gLabeled} actualité(s) générale(s) libellée(s) ; ${iLabeled} propos d'insiders libellé(s)${gRejected ? `, ${gRejected} rejetée(s)` : ""}`, stats: { labeled, rejected, written, todo: todo.length, due: due.length, gLabeled, gRejected, gTodo: gTodo.length } };
}
