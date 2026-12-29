// What's Going On? — revenus d'un acteur dans SON secteur (infrastructure IA), lus dans ses communiqués de résultats officiels (SEC, 8-K point 2.02).
// Exemples : Data Center chez Nvidia et AMD, Google Cloud chez Alphabet, AWS chez Amazon, puces IA chez Broadcom, unités Data Center chez Micron.
// Rien n'est estimé : un chiffre n'est gardé que s'il est écrit en toutes lettres dans le communiqué ; sinon la fiche affiche « Non disponible ».
// Aucune dépendance.
import { exhibitLink, htmlText } from "./resultats.mjs";

const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unit = (u) => (/billion/i.test(u) ? 1e9 : /million/i.test(u) ? 1e6 : 1);
const money = (n, u) => Math.round(parseFloat(String(n).replace(/,/g, "")) * unit(u));
const pct = (a, b) => (b > 0 ? Math.round((a / b - 1) * 1000) / 10 : null);

/** Fin de trimestre écrite dans le communiqué (« quarter ended October 25, 2026 »), sinon null. */
export function quarterEnd(text) {
  const t0 = String(text);
  const m = t0.match(/(?:quarter|period|months|year)(?: and full year of fiscal \d{4}, which| of fiscal year \d{4},)? ended ([A-Z][a-z]+ \d{1,2}, \d{4})/i)
    || t0.match(/\b([A-Z][a-z]{2,8} \d{1,2}, \d{4}) Intel Products\b/); // tableau des segments d'Intel : « Mar 28, 2026 Intel Products CCG … »
  if (!m) return null;
  const t = Date.parse(m[1] + " UTC");
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
}

/** Une fin de trimestre est plausible si elle précède le dépôt du communiqué de 10 à 130 jours (sinon : une date de l'an dernier ou de l'exercice, lue par erreur). */
export function plausibleEnd(end, filed) {
  const d = (Date.parse(filed + "T12:00:00Z") - Date.parse(end + "T00:00:00Z")) / DAY;
  return Number.isFinite(d) && d >= 10 && d <= 130;
}
/** Repli : la date la plus récente du texte qui est une fin de trimestre plausible (les dates de prévisions, postérieures au dépôt, sont exclues). */
export function endFromText(text, filed) {
  let best = null;
  for (const m of String(text).matchAll(/\b([A-Z][a-z]{2,8}) (\d{1,2}), (\d{4})\b/g)) {
    const t = Date.parse(`${m[1]} ${m[2]}, ${m[3]} UTC`);
    if (!Number.isFinite(t)) continue;
    const iso = new Date(t).toISOString().slice(0, 10);
    if (plausibleEnd(iso, filed) && (!best || iso > best)) best = iso;
  }
  return best;
}

/** Un analyseur par entreprise : renvoie { value, yoy, qoq } ou null si la phrase attendue n'est pas dans le texte. */
export const PARSERS = {
  Nvidia(t) {
    let m = t.match(/Data Center[^.]{0,40}?revenue (?:was|of) (?:a record )?\$\s?([\d.,]+)\s*(billion|million),? up (\d+(?:\.\d+)?)% from the (?:previous|prior) quarter and up (\d+(?:\.\d+)?)% from a year ago/i);
    if (m) return { value: money(m[1], m[2]), qoq: +m[3], yoy: +m[4] };
    m = t.match(/Data Center revenue of \$\s?([\d.,]+)\s*(billion|million),? up (\d+(?:\.\d+)?)% from a year ago/i);
    return m ? { value: money(m[1], m[2]), qoq: null, yoy: +m[3] } : null;
  },
  AMD(t) {
    const m = t.match(/Data Center segment revenue (?:in the quarter )?was (?:a record )?\$\s?([\d.,]+)\s*(billion|million),? (up|down) (\d+(?:\.\d+)?)% year-over-year/i);
    return m ? { value: money(m[1], m[2]), qoq: null, yoy: (m[3].toLowerCase() === "down" ? -1 : 1) * +m[4] } : null;
  },
  Alphabet(t) {
    const m = t.match(/Google Cloud[^.]{0,140}?revenues? (?:increased|grew) (\d+(?:\.\d+)?)% to \$\s?([\d.,]+)\s*(billion|million)/i);
    return m ? { value: money(m[2], m[3]), qoq: null, yoy: +m[1] } : null;
  },
  Amazon(t) {
    const m = t.match(/AWS segment sales (increased|decreased) (\d+(?:\.\d+)?)% year-over-year to \$\s?([\d.,]+)\s*(billion|million)/i);
    return m ? { value: money(m[3], m[4]), qoq: null, yoy: (m[1].toLowerCase() === "decreased" ? -1 : 1) * +m[2] } : null;
  },
  Broadcom(t) {
    // le verbe change d'un trimestre à l'autre (« grew », « increased », « rose ») : on l'accepte tel quel
    const V = "(?:grew|increased|rose|was up|up)(?: by)?";
    const m = t.match(new RegExp("AI semiconductor revenue of \\$\\s?([\\d.,]+)\\s*(billion|million) " + V + " (\\d+(?:\\.\\d+)?)%(?: year-over-year| from a year ago| from the prior year period)(?:, and (\\d+(?:\\.\\d+)?)% quarter-over-quarter)?", "i"));
    if (m) return { value: money(m[1], m[2]), qoq: m[4] != null ? +m[4] : null, yoy: +m[3] };
    // communiqués d'autres trimestres : « Q2 semiconductor revenue from AI of $10.8 billion grew 143% year-over-year », « In Q4, AI semiconductor revenue of $22.3 billion increased 245% year-over-year »
    const n = t.match(new RegExp("Q\\d,? (?:AI semiconductor revenue|semiconductor revenue from AI|AI revenue) of \\$\\s?([\\d.,]+)\\s*(billion|million) " + V + " (\\d+(?:\\.\\d+)?)% year-over-year", "i"));
    return n ? { value: money(n[1], n[2]), qoq: null, yoy: +n[3] } : null;
  },
  /** Micron publie deux unités tournées vers les centres de données (cloud, entreprises) : on les additionne, colonnes « trimestre / précédent / an passé », en millions. */
  Micron(t) {
    const row = (name) => {
      const m = t.match(new RegExp(name + " Business Unit Revenue \\$\\s?([\\d,]+) \\$\\s?([\\d,]+) \\$\\s?([\\d,]+)", "i"));
      return m ? m.slice(1, 4).map((x) => parseInt(x.replace(/,/g, ""), 10) * 1e6) : null;
    };
    const a = row("Cloud Memory"), b = row("Core Data Center");
    if (!a || !b) return null;
    const cur = a[0] + b[0], prev = a[1] + b[1], ago = a[2] + b[2];
    return { value: cur, qoq: pct(cur, prev), yoy: pct(cur, ago) };
  },
  /** Segment Foundry d'Intel : « Intel Foundry 6.7 up 58% » (milliards, tableau de synthèse du communiqué). */
  "Intel Foundry"(t) {
    const m = t.match(/Intel Foundry\s+([\d.]+)(?:\s+billion)?\s+(up|down)\s+(\d+)%/i);
    return m ? { value: Math.round(parseFloat(m[1]) * 1e9), qoq: null, yoy: (m[2].toLowerCase() === "down" ? -1 : 1) * +m[3] } : null;
  },
  /** Marvell : ligne « Data center » du tableau des revenus par marché (millions : trimestre, précédent, an passé, % an, % trimestre). */
  Marvell(t) {
    const m = t.match(/Data center \$\s?([\d,.]+) \$\s?([\d,.]+) \$\s?([\d,.]+) (-?\d+) ?% (-?\d+) ?%/i);
    return m ? { value: Math.round(parseFloat(m[1].replace(/,/g, "")) * 1e6), qoq: +m[5], yoy: +m[4] } : null;
  },
  /** Microsoft : « Microsoft Cloud revenue was $63.9 billion and increased 30% ». */
  Microsoft(t) {
    const m = t.match(/Microsoft Cloud revenue was \$\s?([\d.,]+)\s*(billion|million) and increased (\d+(?:\.\d+)?)%/i);
    return m ? { value: money(m[1], m[2]), qoq: null, yoy: +m[3] } : null;
  },
  /** SpaceX : ligne « SI revenues » du segment Super Intelligence (millions : trimestre, précédent, an passé). */
  SpaceX(t) {
    const m = t.match(/SI revenues \$\s?([\d,]+) \$\s?([\d,]+) \$\s?([\d,]+)/i);
    if (!m) return null;
    const [a, b, c] = m.slice(1, 4).map((x) => parseInt(x.replace(/,/g, ""), 10) * 1e6);
    return { value: a, qoq: pct(a, b), yoy: pct(a, c) };
  },
};

/** Libellé de l'activité mesurée, tel qu'affiché sous le chiffre. */
export const SEGMENTS = [
  { name: "Nvidia", cik: "1045810", label: "Data Center (calcul, réseau)" },
  { name: "AMD", cik: "2488", label: "Segment Data Center" },
  { name: "Alphabet", cik: "1652044", label: "Google Cloud" },
  { name: "Amazon", cik: "1018724", label: "AWS (cloud)" },
  { name: "Broadcom", cik: "1730168", label: "Puces IA (accélérateurs sur mesure, réseau)" },
  { name: "Micron", cik: "723125", label: "Unités Cloud Memory et Core Data Center" },
  { name: "Intel Foundry", cik: "50863", label: "Intel Foundry (fabrication pour Intel et ses clients, ventes internes comprises)" },
  { name: "Marvell", cik: "1835632", label: "Data center (puces et connectique pour centres de données)" },
  { name: "Microsoft", cik: "789019", label: "Microsoft Cloud (Azure, Microsoft 365 en ligne, autres services cloud)" },
  { name: "SpaceX", cik: "1181412", label: "Segment Super Intelligence (xAI : calcul, Grok, publicité sur X)" },
];

/** Sociétés dont l'activité est presque entièrement dans leur secteur : le chiffre d'affaires total sert de mesure (déjà collecté dans sec-acteurs.json). */
/* Cumul des quatre derniers trimestres : quatre communiqués consécutifs (écart de 2 à 4 mois), dont chaque variation d'un trimestre à l'autre cadre avec la précédente */
export function cumul12(entries) {
  const e = entries.filter((x) => x.end && x.value > 0).sort((a, b) => (a.end < b.end ? 1 : -1)).slice(0, 4);
  if (e.length < 4) return null;
  for (let k = 0; k < 3; k++) {
    const gap = (Date.parse(e[k].end) - Date.parse(e[k + 1].end)) / DAY;
    if (!(gap >= 60 && gap <= 125)) return null;
    if (e[k].qoq != null && Math.abs(e[k + 1].value - e[k].value / (1 + e[k].qoq / 100)) / e[k + 1].value > 0.04) return null;
  }
  return { value: e.reduce((t, x) => t + x.value, 0), end: e[0].end, from: e[3].end, label: "Somme des quatre derniers trimestres" };
}

export const WHOLE = ["Arista", "Astera Labs", "Credo", "Lumentum", "Coherent", "CoreWeave", "Vertiv", "GE Vernova", "Constellation Energy", "Vistra"];

/**
 * Lit, pour chaque entreprise configurée, le dernier communiqué de résultats (8-K 2.02) et en extrait le revenu de son activité IA.
 * `http(url, opts)` renvoie le texte (ou le JSON avec opts.json). Un échec garde la valeur précédente. Un communiqué déjà lu n'est pas relu.
 */
export async function collectSegments({ http, ua, now = Date.now(), prev = null, companies = SEGMENTS, lookbackDays = 470, maxAgeH = 20, pause = 300, log = () => {} }) {
  const doc = { v: 1, updated_at: new Date(now).toISOString(), items: structuredClone(prev?.items || {}) };
  if (!ua) return { doc: prev || doc, changed: 0, failed: 0, reason: "SEC_USER_AGENT absente" };
  const hdr = { "user-agent": ua };
  let changed = 0, failed = 0, fresh = 0; const unread = [];
  const stamp = new Date(now).toISOString();
  const markFailed = (old, error) => { if(old) { old.attempted_at=stamp; old.check_error=String(error).slice(0,160); } };
  const markChecked = old => { old.checked_at=stamp; old.source_checked_at=stamp; old.attempted_at=stamp; delete old.check_error; delete old.unread; };
  for (const c of companies) {
    const old = doc.items[c.name];
    if (old?.check_error && old.attempted_at && now-Date.parse(old.attempted_at)<6*3600000) { fresh++; continue; }
    if (!old?.check_error && old?.checked_at && now - Date.parse(old.checked_at) < maxAgeH * 3600000 && !(old.hist || []).some((h) => h.end && !plausibleEnd(h.end, h.filed))) { fresh++; continue; }
    try {
      const j = await http(`https://data.sec.gov/submissions/CIK${String(c.cik).padStart(10, "0")}.json`, { json: true, headers: { ...hdr, accept: "application/json" } });
      const r = j.filings?.recent || {};
      const hits = [];
      for (let i = 0; i < (r.form || []).length && hits.length < 6; i++) {
        if (r.form[i] !== "8-K" || !String(r.items?.[i] || "").split(",").map((x) => x.trim()).includes("2.02")) continue;
        const day = Date.parse(r.filingDate[i] + "T12:00:00Z");
        if (day >= now - lookbackDays * DAY && day <= now + DAY) hits.push(i);
      }
      if (!hits.length) { failed++; markFailed(old,"Aucun communiqué 8-K 2.02 récent"); continue; }
      if (old?.acc && old.hist?.length && String(r.accessionNumber[hits[0]]) === old.acc && !old.hist.some((h) => h.end && !plausibleEnd(h.end, h.filed))) { markChecked(old); continue; }
      // un communiqué par trimestre : ceux déjà lus sont repris tels quels, seuls les nouveaux sont téléchargés
      const entries = [], miss = [];
      for (const i of hits) {
        const acc = String(r.accessionNumber[i]);
        let e = (old?.hist || []).find((h) => h.acc === acc);
        if (e && e.end && !plausibleEnd(e.end, e.filed)) e = null; // date de fin erronée gardée d'un ancien passage : on relit le communiqué
        if (!e) {
          const dir = `https://www.sec.gov/Archives/edgar/data/${+c.cik}/${acc.replace(/-/g, "")}/`;
          const link = exhibitLink(await http(dir + r.primaryDocument[i], { headers: hdr }), r.primaryDocument[i]);
          if (link) {
            const text = htmlText(await http(dir + link, { headers: hdr, timeout: 30000 }));
            const p = PARSERS[c.name]?.(text);
            if (p && p.value > 0) { let end = quarterEnd(text); if (!end || !plausibleEnd(end, r.filingDate[i])) end = endFromText(text, r.filingDate[i]) || end; e = { acc, end, value: p.value, yoy: p.yoy ?? null, qoq: p.qoq ?? null, filed: r.filingDate[i], url: dir + link }; }
          }
          await sleep(pause);
        }
        if (e && !entries.some((x) => x.end && x.end === e.end)) entries.push(e);
        if (!e) miss.push({ acc, filed: r.filingDate[i] });
      }
      if (!entries.length) { failed++; log(`Segments ${c.name} : phrase attendue introuvable dans le communiqué`); markFailed(old,"Phrase attendue introuvable dans le communiqué"); continue; }
      const head = entries[0], t12 = cumul12(entries);
      if (!t12 && entries.length >= 4) log(`Segments ${c.name} : cumul 12 mois non retenu (trimestres non consécutifs ou incohérents)`);
      // passerelle : un communiqué plus récent que celui affiché mais illisible ne doit jamais passer inaperçu (la fiche resterait sur l'ancien trimestre)
      const newer = miss.filter((m) => !entries.some((x) => x.filed >= m.filed));
      if (newer.length) { failed++; unread.push({ name: c.name, ...newer[0] }); log(`Segments ${c.name} : communiqué du ${newer[0].filed} (${newer[0].acc}) non lu, la fiche reste sur le trimestre précédent : phrase attendue introuvable`); }
      doc.items[c.name] = { label: c.label, value: head.value, yoy: head.yoy, qoq: head.qoq, end: head.end, filed: head.filed, acc: head.acc, url: head.url, src: "Communiqué de résultats (SEC)", ...(t12 ? { t12: { ...t12, url: head.url, src: "Communiqués de résultats (SEC)" } } : {}), hist: entries, ...(newer.length ? { unread: newer[0],check_error:"Communiqué plus récent non lu",checked_at:old?.checked_at||null,source_checked_at:old?.source_checked_at||null } : {checked_at:stamp,source_checked_at:stamp}), attempted_at:stamp };
      changed++;
      await sleep(pause);
    } catch (e) { failed++; markFailed(old,e.message||e); log(`Segments ${c.name} : ${String(e.message || e).slice(0, 100)}`); }
    await sleep(pause);
  }
  return { doc, changed, failed, unread, reason: `${changed} activité(s) lue(s), ${fresh} à jour${failed ? `, ${failed} échec(s)` : ""}` };
}
