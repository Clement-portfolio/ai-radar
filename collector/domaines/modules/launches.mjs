// Module « launches » (domaine Espace) : lancements orbitaux par année et opérateur, Launch Library 2 (The Space Devs), gratuit.
// Un module est du code propre à une source de chiffres d'un secteur : réservé à Claude, jamais écrit dans un dossier de domaine par un autre agent.
// Contrat : { key, collect({ pack, fetchImpl, prev, now, sleep, log }) → { doc, summary }, decorateActors(by, live, ctx), stale?(doc, now) }
const LL2 = "https://ll.thespacedevs.com/2.2.0/launch/previous/";
const iso = (ms) => new Date(ms).toISOString();
const isCount = (n) => Number.isInteger(n) && n >= 0;
export const key = "launches";

async function ll2Count(fetchImpl, { from, to, lsp }) {
  const q = new URLSearchParams({ net__gte: from, net__lte: to, include_suborbital: "false", limit: "1" });
  if (lsp) q.set("lsp__id", String(lsp));
  const r = await fetchImpl(`${LL2}?${q}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = JSON.parse(await r.text());
  if (!isCount(j?.count)) throw new Error("réponse sans « count »");
  return j.count;
}

/** Lancements orbitaux (tentatives, réussies ou non) de l'année précédente et de l'année en cours. Gratuit mais limité à ~15 requêtes/h : relu au plus toutes les maxAgeH heures.
 *  Identifiants Launch Library 2 vérifiés le 27/12/2026 : 2025 → SpaceX 165, CASC 69, Rocket Lab 18, total 324 (liste dans live.json > launches.operators). */
export async function collectLaunches({ operators, fetchImpl = fetch, prev = null, now = Date.now(), maxAgeH = 6, sleep = (t) => new Promise((r) => setTimeout(r, t)), log = () => {} } = {}) {
  if (prev?.fetched_at && now - Date.parse(prev.fetched_at) < maxAgeH * 3600e3 && prev.years?.[new Date(now).getUTCFullYear()]) return { doc: prev, summary: { refreshed: false, reason: "déjà à jour" } };
  const y = new Date(now).getUTCFullYear(), years = {};
  try {
    for (const yr of [y - 1, y]) {
      const from = `${yr}-01-01T00:00:00Z`, to = yr === y ? iso(now) : `${yr}-12-31T23:59:59Z`, row = { through: yr === y ? iso(now).slice(0, 10) : `${yr}-12-31` };
      row.total = await ll2Count(fetchImpl, { from, to }); await sleep(600);
      for (const o of operators) { row[o.n] = await ll2Count(fetchImpl, { from, to, lsp: o.id }); await sleep(600); }
      if (operators.some((o) => row[o.n] > row.total)) throw new Error(`${yr} : un opérateur dépasse le total`);
      years[yr] = row;
    }
  } catch (e) { log("Launch Library 2 : " + e.message); return { doc: prev, summary: { refreshed: false, reason: String(e.message || e) } }; }
  return { doc: { source: "Launch Library 2 (The Space Devs)", url: "https://thespacedevs.com/llapi", fetched_at: iso(now), note: "Tentatives de lancement orbital, réussies ou non, hors vols suborbitaux.", years }, summary: { refreshed: true } };
}
export const collect = ({ pack, ...rest }) => collectLaunches({ operators: pack.live.launches.operators, ...rest });

/** Alerte de fraîcheur : lancements non relus depuis plus de 12 h. */
export const stale = (doc, now) => { const ft = doc?.fetched_at; return !ft || now - Date.parse(ft) > 12 * 3600e3 ? "Chaîne de valeur Espace : lancements non rafraîchis depuis plus de 12 h (Launch Library 2)" : null; };

/** Classement des lanceurs sur l'année en cours (déjà collecté dans live-<domaine>.json) : camembert et rang, calculés, jamais saisis. */
export function launchMarket(live, operators) {
  const L = live?.launches, y = L?.years;
  if (!y) return null;
  const yr = Object.keys(y).sort().reverse().find((k) => y[k].total >= 100);
  if (!yr) return null;
  const Y = y[yr], named = operators.map((o) => ({ n: o.short || o.n.replace(/\s*\(.*\)$/, ""), id: o.actor, v: +Y[o.n] || 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const rest = Y.total - named.reduce((s, x) => s + x.v, 0);
  const asOf = new Date(Y.through + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return { yr, total: Y.total, named, rest, asOf, src: L.source, u: L.url };
}

/** Ajoute à chaque fiche d'acteur concerné le camembert « qui domine » et son rang. */
export function decorateActors(by, live, { pack }) {
  const lm = launchMarket(live, pack.live.launches.operators);
  if (!lm) return;
  lm.named.forEach((x, i) => {
    const o = by.get(x.id); if (!o) return;
    const items = [...lm.named.map((y) => ({ n: y.n, v: Math.round((y.v / lm.total) * 1000) / 10, self: y.id === x.id })), { n: "Autres", v: Math.round((lm.rest / lm.total) * 1000) / 10, self: false }];
    o.markets.push({ t: `Lancements orbitaux ${lm.yr} : qui domine`, m: `${lm.total} tentatives depuis le 1er janvier`, items, as_of: lm.asOf, src: lm.src, u: lm.u, calc: true, pct: items[i].v, top: i === 0, note: "Part du nombre de lancements orbitaux (réussis ou non) ; « Autres » = solde calculé." });
    o.rank = { text: `n° ${i + 1} des lancements ${lm.yr} (${x.v} sur ${lm.total})`, src: lm.src, u: lm.u, as_of: lm.asOf, auto: true };
  });
}
