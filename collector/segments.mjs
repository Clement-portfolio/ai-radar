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
  const m = String(text).match(/(?:quarter|period|months|year)(?: and full year of fiscal \d{4}, which)? ended ([A-Z][a-z]+ \d{1,2}, \d{4})/);
  if (!m) return null;
  const t = Date.parse(m[1] + " UTC");
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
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
    const m = t.match(/Data Center segment revenue was (?:a record )?\$\s?([\d.,]+)\s*(billion|million),? (up|down) (\d+(?:\.\d+)?)% year-over-year/i);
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
    const m = t.match(/AI semiconductor revenue of \$\s?([\d.,]+)\s*(billion|million) grew (\d+(?:\.\d+)?)% year-over-year(?:, and (\d+(?:\.\d+)?)% quarter-over-quarter)?/i);
    return m ? { value: money(m[1], m[2]), qoq: m[4] != null ? +m[4] : null, yoy: +m[3] } : null;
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
};

/** Libellé de l'activité mesurée, tel qu'affiché sous le chiffre. */
export const SEGMENTS = [
  { name: "Nvidia", cik: "1045810", label: "Data Center (calcul, réseau)" },
  { name: "AMD", cik: "2488", label: "Segment Data Center" },
  { name: "Alphabet", cik: "1652044", label: "Google Cloud" },
  { name: "Amazon", cik: "1018724", label: "AWS (cloud)" },
  { name: "Broadcom", cik: "1730168", label: "Puces IA (accélérateurs sur mesure, réseau)" },
  { name: "Micron", cik: "723125", label: "Unités Cloud Memory et Core Data Center" },
];

/** Sociétés dont l'activité est presque entièrement dans leur secteur : le chiffre d'affaires total sert de mesure (déjà collecté dans sec-acteurs.json). */
export const WHOLE = ["Arista", "Astera Labs", "Credo", "Lumentum", "Coherent", "CoreWeave", "Vertiv", "GE Vernova", "Constellation Energy", "Vistra"];

/**
 * Lit, pour chaque entreprise configurée, le dernier communiqué de résultats (8-K 2.02) et en extrait le revenu de son activité IA.
 * `http(url, opts)` renvoie le texte (ou le JSON avec opts.json). Un échec garde la valeur précédente. Un communiqué déjà lu n'est pas relu.
 */
export async function collectSegments({ http, ua, now = Date.now(), prev = null, companies = SEGMENTS, lookbackDays = 140, maxAgeH = 20, pause = 300, log = () => {} }) {
  const doc = { v: 1, updated_at: new Date(now).toISOString(), items: { ...(prev?.items || {}) } };
  if (!ua) return { doc: prev || doc, changed: 0, failed: 0, reason: "SEC_USER_AGENT absente" };
  const hdr = { "user-agent": ua };
  let changed = 0, failed = 0, fresh = 0;
  for (const c of companies) {
    const old = doc.items[c.name];
    if (old?.checked_at && now - Date.parse(old.checked_at) < maxAgeH * 3600000) { fresh++; continue; }
    try {
      const j = await http(`https://data.sec.gov/submissions/CIK${String(c.cik).padStart(10, "0")}.json`, { json: true, headers: { ...hdr, accept: "application/json" } });
      const r = j.filings?.recent || {};
      let hit = -1;
      for (let i = 0; i < (r.form || []).length; i++) {
        if (r.form[i] !== "8-K" || !String(r.items?.[i] || "").split(",").map((x) => x.trim()).includes("2.02")) continue;
        const day = Date.parse(r.filingDate[i] + "T12:00:00Z");
        if (day >= now - lookbackDays * DAY && day <= now + DAY) { hit = i; break; }
      }
      if (hit < 0) { if (old) old.checked_at = new Date(now).toISOString(); continue; }
      const acc = String(r.accessionNumber[hit]);
      if (old?.acc === acc) { old.checked_at = new Date(now).toISOString(); continue; }
      const dir = `https://www.sec.gov/Archives/edgar/data/${+c.cik}/${acc.replace(/-/g, "")}/`;
      const link = exhibitLink(await http(dir + r.primaryDocument[hit], { headers: hdr }), r.primaryDocument[hit]);
      if (!link) { failed++; continue; }
      const text = htmlText(await http(dir + link, { headers: hdr, timeout: 30000 }));
      const p = PARSERS[c.name]?.(text);
      if (!p || !(p.value > 0)) { failed++; log(`Segments ${c.name} : phrase attendue introuvable dans le communiqué`); if (old) old.checked_at = new Date(now).toISOString(); continue; }
      const filed = r.filingDate[hit];
      doc.items[c.name] = { label: c.label, value: p.value, yoy: p.yoy ?? null, qoq: p.qoq ?? null, end: quarterEnd(text), filed, acc, url: dir + link, src: "Communiqué de résultats (SEC)", checked_at: new Date(now).toISOString() };
      changed++;
      await sleep(pause);
    } catch (e) { failed++; log(`Segments ${c.name} : ${String(e.message || e).slice(0, 100)}`); }
    await sleep(pause);
  }
  return { doc, changed, failed, reason: `${changed} activité(s) lue(s), ${fresh} à jour${failed ? `, ${failed} échec(s)` : ""}` };
}
