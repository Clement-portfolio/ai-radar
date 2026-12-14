// Lecture des rapports 10-Q / 10-K : on isole les passages sur l'approvisionnement, la capacité et les engagements d'achat, puis Gemini en extrait
// les faits de tension. Même garde-fou que partout : chaque fait cite une phrase retrouvée MOT POUR MOT ; le texte n'est jamais conservé.
import { htmlText } from "./resultats.mjs";
import { validateFacts, slug } from "./lecture.mjs";

const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HOT = /(purchase obligations?|purchase commitments?|supply (?:and capacity )?commitments?|supply agreements?|long-term (?:supply|capacity)|capacity (?:reservation|commitment|agreement)s?|prepayments?|prepaid|non-cancelable|lead times?|wafer supply|supply constraints?|supply shortages?|allocation|sold out|backlog|remaining performance obligations?|utili[sz]ation|capacity constraints?|constrained)/gi;

/** Passages autour des mots d'approvisionnement : fenêtres fusionnées, les plus denses d'abord, au plus `chars` caractères au total. */
export function extractSections(html, chars = 14000, win = 700) {
  const t = htmlText(html), spans = [];
  for (const m of t.matchAll(HOT)) { const a = Math.max(0, m.index - win), b = Math.min(t.length, m.index + m[0].length + win); const last = spans[spans.length - 1]; if (last && a <= last.b) { last.b = Math.max(last.b, b); last.n++; } else spans.push({ a, b, n: 1 }); }
  const ranked = spans.sort((x, y) => y.n - x.n || x.a - y.a); let used = 0; const keep = [];
  for (const s of ranked) { const len = s.b - s.a; if (used + len > chars) continue; keep.push(s); used += len; }
  keep.sort((x, y) => x.a - y.a);
  return keep.map((s) => t.slice(s.a, s.b)).join(" [...] ");
}

/**
 * Lit le dernier 10-Q / 10-K de chaque société de la liste (hors `depots: false`), au plus `max` lectures par passage et une seule requête Gemini.
 * Document : { v, items: [{acc, company, cik, filed, form, url, read_at, facts, ecartes}] } — un seul rapport conservé par société.
 */
export async function collectDepots({ list, env, http, now, prev, generate, log = () => {}, max = 3, pause = 250 }) {
  const base = { v: 1, items: Array.isArray(prev && prev.items) ? prev.items.slice() : [] };
  if (!list || !Array.isArray(list.companies)) return { doc: base, read: 0, reason: "aucune liste de sociétés" };
  if (!env.SEC_USER_AGENT) return { doc: base, read: 0, reason: "SEC_USER_AGENT absente" };
  if (!generate) return { doc: base, read: 0, reason: "Gemini indisponible : lecture reportée" };
  const hdr = { "user-agent": env.SEC_USER_AGENT }, cutoff = now - (list.depots_lookback_days || 150) * DAY;
  const batch = []; let failed = 0, short = 0;
  for (const c of list.companies) {
    if (batch.length >= max) break;
    if (c.depots === false) continue;
    try {
      const cur = base.items.find((x) => x.company === c.name);
      const j = await http(`https://data.sec.gov/submissions/CIK${String(c.cik).padStart(10, "0")}.json`, { json: true, headers: { ...hdr, accept: "application/json" } });
      const r = j.filings && j.filings.recent || {}; let best = null;
      for (let i = 0; i < (r.form || []).length; i++) {
        if (!["10-Q", "10-K"].includes(r.form[i])) continue;
        const day = Date.parse(r.filingDate[i] + "T12:00:00Z"); if (!(day >= cutoff) || day > now + DAY) continue;
        if (!best || day > best.day) best = { i, form: r.form[i], day, acc: String(r.accessionNumber[i]), filed: r.filingDate[i] };
      }
      if (!best || (cur && (cur.acc === best.acc || cur.filed >= best.filed))) continue;
      const dir = `https://www.sec.gov/Archives/edgar/data/${+c.cik}/${best.acc.replace(/-/g, "")}/`, doc = r.primaryDocument[best.i];
      const html = await http(dir + doc, { headers: hdr, timeout: 60000 });
      const text = extractSections(html, list.depots_chars || 14000);
      if (text.length < 1500 || !/\d/.test(text)) { short++; log(`Dépôts · ${c.name} (${best.form} du ${best.filed}) : ${text.length} car. de passages utiles, trop peu`); continue; }
      batch.push({ c, best, text, url: dir + doc });
      await sleep(pause);
    } catch (e) { failed++; log(`Dépôts · ${c.name} : ${String(e.message || e).slice(0, 100)}`); }
  }
  if (!batch.length) return { doc: base, read: 0, failed, reason: `aucun nouveau 10-Q/10-K à lire (${failed} échec(s), ${short} trop court(s))` };
  const raw = await generate(batch.map((b, i) => ({ i, source: `${b.c.name} (${b.best.form})`, date: b.best.filed, allowed_keys: b.c.keys, text: b.text })));
  if (raw === null) return { doc: base, read: 0, failed, reason: "Gemini sans réponse (quota ou saturation) : reprise au prochain passage" };
  let kept = 0;
  batch.forEach((b, i) => {
    const mine = (Array.isArray(raw) ? raw : []).filter((f) => f && +f.i === i);
    const { facts, dropped } = validateFacts(mine, b.text, b.c, { qMin: 40, qMax: 220 });
    const item = { acc: b.best.acc, company: b.c.name, cik: String(b.c.cik), filed: b.best.filed, form: b.best.form, url: b.url, read_at: new Date(now).toISOString(), facts, ecartes: dropped.length };
    const at = base.items.findIndex((x) => x.company === b.c.name); if (at >= 0) base.items[at] = item; else base.items.push(item);
    kept += facts.length;
    log(`Dépôts · ${b.c.name} (${b.best.form} du ${b.best.filed}) : ${b.text.length} car. de passages lus ; ${facts.length} fait(s) retenu(s), ${dropped.length} écarté(s)`);
    // diagnostic : phrases chiffrées sur les engagements, pour juger si un type de fait manque (extraits courts d'un dépôt public)
    const sent = b.text.split(/(?<=[.;])\s+/).filter((x) => /(commitment|obligation|prepay|prepaid)/i.test(x) && /\d/.test(x) && x.length < 400).slice(0, 3);
    for (const x of sent) log(`Dépôts · ${b.c.name} · extrait : ${x.slice(0, 220)}`);
  });
  return { doc: base, read: batch.length, failed, kept, reason: `${batch.length} rapport(s) lu(s), ${kept} fait(s) retenu(s), ${failed} échec(s)` };
}

/** Faits du moteur v2 : source primaire, tenus jusqu'au prochain rapport. Même émetteur que le communiqué de la même société. */
export function factsFromDepots(doc, { holdDays = 100 } = {}) {
  const out = [], add = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * DAY).toISOString().slice(0, 10);
  for (const it of (doc && doc.items) || []) {
    for (const f of it.facts || []) {
      const disp = f.kind === "flag" ? null : String(f.value).replace(".", ",");
      out.push({
        id: `k-${slug(it.company)}-${f.key}-${f.kind}${f.flag ? "-" + f.flag : ""}`, keys: [f.key], kind: f.kind, ...(f.flag ? { flag: f.flag } : { value: f.value, disp }),
        ...(f.calc ? { approx: true } : {}), as_of: it.filed, hold_until: add(it.filed, holdDays), group: slug(it.company), primary: true, auto: true, lu: true,
        l: `${f.label_fr} (${it.company}, ${it.form})`, l_en: `${f.label_en} (${it.company}, ${it.form})`, src: `${it.company}, ${it.form} du ${it.filed}`, u: it.url, quote: f.quote,
      });
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
