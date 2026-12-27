// Chaîne de valeur de l'Espace (public/data/chain-espace.json) : contrôle des sources et alerte de fraîcheur.
// Règles : un chiffre sans source, sans lien ou sans date lisible est refusé par le test ; un chiffre qui vieillit est signalé, jamais corrigé tout seul.
const DAY = 86400000;
const MOIS = { janv: 1, janvier: 1, févr: 2, fevr: 2, février: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7, août: 8, aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, déc: 12, dec: 12, décembre: 12 };

/** « 2025 », « oct. 2026 », « 25 août 2026 », « 2026-12-26 » → { end: ms de fin de période, precision } ; plages (« 2025–2034 ») et formes inconnues → null. */
export function parseAsOf(s) {
  if (typeof s !== "string") return null;
  const t = s.trim().toLowerCase();
  let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) return { end: Date.UTC(+m[1], +m[2] - 1, +m[3]), precision: "day" };
  if ((m = /^(\d{4})$/.exec(t))) return { end: Date.UTC(+m[1], 11, 31), precision: "year" };
  if ((m = /^(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})$/.exec(t)) && MOIS[m[2]]) return { end: Date.UTC(+m[3], MOIS[m[2]] - 1, +m[1]), precision: "day" };
  if ((m = /^([a-zéû]+)\.?\s+(\d{4})$/.exec(t)) && MOIS[m[1]]) return { end: Date.UTC(+m[2], MOIS[m[1]], 0), precision: "month" };
  return null;
}

/** Âge toléré (jours) après la fin de la période : 240 j pour un chiffre daté au jour ou au mois, 548 j pour un chiffre annuel. */
export const maxAgeDays = (precision) => (precision === "year" ? 548 : 240);

/** Tous les blocs sourcés : tout objet qui porte `as_of` (hors racine). */
export function figures(doc) {
  const out = [];
  const walk = (o, path) => {
    if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${path}[${i}]`));
    if (!o || typeof o !== "object") return;
    if (path && typeof o.as_of === "string") out.push({ path, label: o.l || o.t || o.name || path, as_of: o.as_of, src: o.src, url: [o.url, o.u].find((x) => typeof x === "string" && /^https?:\/\//.test(x)) || null, /* dans `rev`, `u` est une unité (« Md$ ») et `url` le lien */ srcs: o.srcs || null, max_age_d: o.max_age_d });
    for (const [k, v] of Object.entries(o)) walk(v, `${path}/${k}`);
  };
  for (const [k, v] of Object.entries(doc || {})) if (k !== "as_of") walk(v, `/${k}`);
  return out;
}

/** Problèmes bloquants : chiffre sans source, sans lien https ou sans date lisible (les plages comme « 2025–2034 » sont admises pour les projections). */
export function problems(doc) {
  const bad = [];
  for (const f of figures(doc)) {
    const link = f.url || (Array.isArray(f.srcs) && f.srcs.length && f.srcs.every((s) => /^https:\/\//.test(s[1])) ? "ok" : null);
    if (!f.src && !f.srcs) bad.push(`${f.path} : source absente`);
    if (!link || (typeof link === "string" && link !== "ok" && !/^https:\/\//.test(link))) bad.push(`${f.path} : lien https absent`);
    if (!parseAsOf(f.as_of) && !/^\d{4}\s*[–-]\s*\d{4}$/.test(f.as_of)) bad.push(`${f.path} : date illisible « ${f.as_of} »`);
  }
  return bad;
}

/** Chiffres à revoir : plus vieux que leur seuil (par défaut 240 j au jour ou au mois, 548 j à l'année). */
export function staleFigures(doc, nowMs = Date.now()) {
  const out = [];
  for (const f of figures(doc)) {
    const p = parseAsOf(f.as_of); if (!p) continue;
    const limit = (Number.isFinite(f.max_age_d) ? f.max_age_d : maxAgeDays(p.precision));
    const age = Math.floor((nowMs - p.end) / DAY);
    if (age > limit) out.push({ path: f.path, label: String(f.label).slice(0, 80), as_of: f.as_of, age_d: age });
  }
  return out;
}
