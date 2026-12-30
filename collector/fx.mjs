/* Taux de change pour convertir en dollars les revenus publiés en devise locale.
   Un taux est celui du jour de clôture de la période (il ne change plus : relu une seule fois, puis gardé).
   Source : currency-api (jeu de données ouvert, taux du jour), qui couvre aussi le dollar taïwanais. */
export const FX_SRC = "currency-api (taux du jour de clôture)";
const ALIAS = { "NT$": "TWD", "€": "EUR", "RMB": "CNY", "¥": "CNY" };
const CODES = ["eur", "cny", "krw", "twd", "jpy", "hkd", "gbp", "cad"];
export const fxCode = (c) => { const u = ALIAS[c] || String(c || "").toUpperCase(); return u || null; };

/* dates : liste de AAAA-MM-JJ ; prev : document précédent ; renvoie { doc, reason } */
export async function collectFx({ http, dates, prev = null, log = () => {} }) {
  const rates = { ...((prev && prev.rates) || {}) };
  let fetched = 0, failed = 0;
  for (const d of [...new Set(dates.filter(Boolean))]) {
    if (rates[d] && CODES.every((c) => rates[d][c.toUpperCase()] > 0)) continue; // une date déjà lue est relue si une devise a été ajoutée depuis
    let j = null;
    for (const url of [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/usd.json`, `https://${d}.currency-api.pages.dev/v1/currencies/usd.json`]) {
      try { j = await http(url, { json: true, retries: 0 }); if (j && j.usd) break; j = null; } catch { j = null; }
    }
    if (!j) { failed++; log("Taux de change " + d + " : indisponible"); continue; }
    const o = {};
    for (const c of CODES) { const r = Number(j.usd[c]); if (r > 0) o[c.toUpperCase()] = Math.round(r * 1e4) / 1e4; }
    rates[d] = o; fetched++;
  }
  return { doc: { v: 1, src: FX_SRC, rates }, reason: `${fetched} date(s) lue(s), ${failed} échec(s)` };
}

/* convertit un montant en devise locale en dollars au taux du jour de clôture (ou du dernier jour connu avant) */
export function toUsd(value, cur, date, fx) {
  const code = fxCode(cur);
  if (!(value > 0) || !code || code === "USD") return null;
  const days = Object.keys((fx && fx.rates) || {}).filter((k) => !date || k <= date).sort();
  const k = days.length ? days[days.length - 1] : null;
  const r = k && fx.rates[k][code];
  return r > 0 ? { usd: value / r, rate: r, date: k } : null;
}
