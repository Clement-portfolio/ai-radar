// Chiffres clés de la page Marché lus à la source (SEC), jamais estimés :
//  - capex réel des cinq géants sur 12 mois (somme de sec.json) ;
//  - dette nouvelle levée depuis le 1er janvier par Amazon, Alphabet et Meta (flux de trésorerie, 10-Q).
// Les chiffres annoncés par des sociétés ou l'IEA (run-rate de l'IA générative, utilisateurs, électricité des datacenters) ne peuvent pas être lus automatiquement : ils sont suivis par une alerte de fraîcheur.
import { getConcept } from "./sec.mjs";

export const GIANTS = ["Microsoft", "Alphabet", "Amazon", "Meta", "Oracle"];
// Concept XBRL propre à chaque société, vérifié le 27/12/2026 : au T3 2026 la somme reproduit les 225 Md$ du chiffre rédigé (115,1 + 85,2 + 24,9).
export const DEBT = [
  { name: "Amazon", cik: "1018724", concept: "ProceedsFromIssuanceOfLongTermDebt" },
  { name: "Alphabet", cik: "1652044", concept: "ProceedsFromDebtNetOfIssuanceCosts" },
  { name: "Meta", cik: "1326801", concept: "ProceedsFromIssuanceOfLongTermDebt" },
];
const DAY = 86400000, ms = (d) => Date.parse(d + "T00:00:00Z");
const idx = (cik, accn) => `https://www.sec.gov/Archives/edgar/data/${+cik}/${String(accn).replace(/-/g, "")}/${accn}-index.htm`;

/** Capex réel sur 12 mois des cinq géants : somme des valeurs de sec.json ; refus si une société manque ou n'est pas sur 12 mois. */
export function capexReal(sec) {
  const rows = [];
  for (const n of GIANTS) {
    const c = (sec?.companies || []).find((x) => x.name === n), v = c?.capex;
    if (!v || !(v.value > 0) || v.basis !== "ttm" || !v.end || !v.url) return null;
    rows.push({ name: n, value: v.value, end: v.end, url: v.url });
  }
  return { value: rows.reduce((s, r) => s + r.value, 0), end: rows.map((r) => r.end).sort().pop(), companies: rows };
}

/** Cumul depuis le 1er janvier du dernier 10-Q publié ; les trois sociétés doivent s'arrêter à la même date. */
export function pickYtd(entries) {
  let best = null;
  for (const e of entries || []) {
    if (e.form !== "10-Q" || !e.start || !e.end || !(e.val > 0) || !e.start.endsWith("-01-01")) continue;
    const d = (ms(e.end) - ms(e.start)) / DAY; if (d < 80 || d > 280) continue;
    if (!best || e.end > best.end || (e.end === best.end && e.filed > best.filed)) best = e;
  }
  return best;
}

export async function collectDebt({ ua, fetchImpl = fetch, now = Date.now(), sleep = (t) => new Promise((r) => setTimeout(r, t)) } = {}) {
  const rows = [];
  for (const c of DEBT) {
    const e = pickYtd(await getConcept({ cik: c.cik }, c.concept, { ua, fetchImpl, sleep })); await sleep(150);
    if (!e) throw new Error(`${c.name} : aucun cumul depuis janvier`);
    rows.push({ name: c.name, value: e.val, start: e.start, end: e.end, filed: e.filed, concept: c.concept, url: idx(c.cik, e.accn) });
  }
  if (new Set(rows.map((r) => r.end)).size !== 1) throw new Error("les trois sociétés ne s'arrêtent pas à la même date : " + rows.map((r) => `${r.name} ${r.end}`).join(", "));
  return { value: rows.reduce((s, r) => s + r.value, 0), start: rows[0].start, end: rows[0].end, companies: rows, fetched_at: new Date(now).toISOString() };
}

/** Assemble marche-live.json ; une source en échec garde l'ancienne valeur. La dette n'est relue qu'une fois par jour. */
export async function collectMarcheLive({ ua, fetchImpl = fetch, sec, prev = null, now = Date.now(), sleep, log = () => {} } = {}) {
  const capex = capexReal(sec) || prev?.capex_real || null;
  let debt = prev?.debt || null, reason = null;
  const fresh = debt?.fetched_at && now - Date.parse(debt.fetched_at) < 20 * 3600e3;
  if (!fresh) {
    if (!ua) reason = "SEC_USER_AGENT absente";
    else try {
      const d = await collectDebt({ ua, fetchImpl, now, sleep });
      if (prev?.debt?.value && (d.value < prev.debt.value * 0.2 || d.value > prev.debt.value * 5)) throw new Error(`total ${Math.round(d.value / 1e9)} Md$ hors plage plausible (précédent ${Math.round(prev.debt.value / 1e9)})`);
      debt = d;
    } catch (e) { reason = String(e.message || e); log("Marché en direct (dette) : " + reason); }
  }
  const doc = capex || debt ? { updated_at: new Date(now).toISOString(), capex_real: capex, debt } : prev;
  return { doc, summary: { debt_refreshed: !fresh && !reason, reason } };
}

// ---- Fraîcheur des chiffres de la page Marché saisis à la main (ou relus par l'IA) ----
import { parseAsOf, maxAgeDays } from "./domaines/figures.mjs";
const MOIS = { janv: 1, févr: 2, fevr: 2, mars: 3, avr: 4, mai: 5, juin: 6, juil: 7, août: 8, aout: 8, sept: 9, oct: 10, nov: 11, déc: 12, dec: 12 };

/** Date de fin de période d'un libellé libre (« T3 2026 », « à fin sept. 2026 (publiés…) », « 5 oct. 2026 », « 2026 ») ; null si rien de lisible. */
export function dateOf(s) {
  if (typeof s !== "string") return null;
  const direct = parseAsOf(s.trim()); if (direct) return direct;
  let m;
  if ((m = /\bT([1-4])\s+(\d{4})\b/.exec(s))) return { end: Date.UTC(+m[2], +m[1] * 3, 0), precision: "quarter" };
  if ((m = /(?:(\d{1,2})\s+)?(janv|févr|fevr|mars|avr|mai|juin|juil|août|aout|sept|oct|nov|déc|dec)[a-zéû]*\.?\s+(\d{4})/i.exec(s))) {
    const mo = MOIS[m[2].toLowerCase()];
    return m[1] ? { end: Date.UTC(+m[3], mo - 1, +m[1]), precision: "day" } : { end: Date.UTC(+m[3], mo, 0), precision: "month" };
  }
  if ((m = /\b(20\d\d)\b/.exec(s))) return { end: Date.UTC(+m[1], 11, 31), precision: "year" };
  return null;
}

/** Chiffres à revoir : tuiles, chiffres clés, courbes non automatiques (dernier point passé) et date de relecture de chaque fichier. */
export function staleMarche({ market, ind, shares, outlook, series } = {}, nowMs = Date.now(), fileMaxAgeDays = 45) {
  const out = [], DAYMS = DAY;
  const age = (p) => Math.floor((nowMs - p.end) / DAYMS);
  const check = (label, asOf, kind) => {
    const p = dateOf(asOf); if (!p) return;
    const a = age(p), lim = p.precision === "year" ? maxAgeDays("year") : maxAgeDays("month");
    if (a > lim) out.push({ label, as_of: asOf, age_d: a, kind });
  };
  for (const t of market?.tiles || []) check(t.label, t.as_of, "tuile");
  for (const s of ind?.stats || []) check(s.title, s.as_of, "chiffre clé");
  for (const c of series?.curves || []) {
    if (c.auto) continue;
    const all = (c.series || []).flatMap((s) => (s.points || []).map((p) => p.d));
    if (all.some((d) => ms(d) > nowMs)) continue; // courbe de projection : chaque série porte sa propre date de publication
    const pts = all.filter((d) => ms(d) <= nowMs).sort().filter((d, i, a) => i === 0 || d !== a[i - 1]);
    if (!pts.length) continue;
    const gap = pts.length > 1 ? (ms(pts[pts.length - 1]) - ms(pts[pts.length - 2])) / DAY : 0; // série annuelle : le prochain point n'est attendu qu'un an plus tard
    const last = pts[pts.length - 1], a = Math.floor((nowMs - ms(last)) / DAY);
    if (a > (gap >= 300 ? maxAgeDays("year") : maxAgeDays("month"))) out.push({ label: c.title, as_of: last, age_d: a, kind: "courbe" });
  }
  // market.json est relu chaque jour par review.mjs (sa date ne bouge que si un chiffre change) : on contrôle ses chiffres un par un, pas sa date
  const files = [["indicators.json", ind?.as_of], ["shares.json", shares?.as_of], ["outlook.json", outlook?.as_of]];
  for (const [f, a] of files) { const p = dateOf(a); if (p && age(p) > fileMaxAgeDays) out.push({ label: f, as_of: a, age_d: age(p), kind: "fichier" }); }
  return out;
}
