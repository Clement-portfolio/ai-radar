// Hors ligne : capex réel, cumul de dette (réponses SEC simulées), lecture des dates libres, alertes de fraîcheur de la page Marché.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { capexReal, pickYtd, collectMarcheLive, dateOf, staleMarche } from "./marche-live.mjs";
let ko = 0; const t = (c, m) => { if (!c) { console.error("✗ " + m); ko++; } };
const D = (y, m, d) => Date.UTC(y, m - 1, d), NOW = D(2026, 12, 27), sleep = async () => {};
const sec = { companies: ["Microsoft", "Alphabet", "Amazon", "Meta", "Oracle"].map((n, i) => ({ name: n, cik: "1", capex: { value: (i + 1) * 1e9, basis: "ttm", end: n === "Oracle" ? "2026-11-30" : "2026-09-30", url: "https://www.sec.gov/x" + i } })) };
const c = capexReal(sec);
t(c && c.value === 15e9 && c.end === "2026-11-30" && c.companies.length === 5, "capex = somme des cinq, date la plus récente");
t(capexReal({ companies: sec.companies.slice(0, 4) }) === null, "une société manque : refusé");
t(capexReal({ companies: sec.companies.map((x) => ({ ...x, capex: { ...x.capex, basis: "annuel" } })) }) === null, "pas sur 12 mois : refusé");

const e = (start, end, val, form = "10-Q", filed = "2026-10-30", accn = "0001-26-000001") => ({ start, end, val, form, filed, accn });
const ytd = pickYtd([e("2026-01-01", "2026-03-31", 1), e("2026-01-01", "2026-06-30", 2), e("2026-01-01", "2026-09-30", 3), e("2026-07-01", "2026-09-30", 9), e("2025-01-01", "2025-12-31", 99, "10-K")]);
t(ytd && ytd.val === 3 && ytd.end === "2026-09-30", "cumul depuis janvier du dernier 10-Q (ni le trimestre seul ni le 10-K)");
t(pickYtd([e("2026-07-01", "2026-09-30", 9)]) === null, "sans cumul depuis janvier : null");

const facts = { "1018724": 115.1e9, "1652044": 85.2e9, "1326801": 24.9e9 };
const fake = (over = {}) => async (url) => {
  const cik = String(+/CIK(\d+)/.exec(url)[1]); const end = over[cik] || "2026-09-30";
  return { ok: true, status: 200, text: async () => JSON.stringify({ units: { USD: [e("2026-01-01", end, facts[cik])] } }) };
};
let r = await collectMarcheLive({ ua: "t", fetchImpl: fake(), sec, now: NOW, sleep });
t(r.doc.debt && Math.round(r.doc.debt.value / 1e8) === 2252 && r.doc.capex_real.value === 15e9, "dette 225,2 Md$ et capex");
const again = await collectMarcheLive({ ua: "t", fetchImpl: async () => { throw new Error("ne doit pas être appelé"); }, sec, prev: r.doc, now: NOW + 3600e3, sleep });
t(again.doc.debt === r.doc.debt && !again.summary.reason, "dette relue au plus toutes les 20 h");
const split = await collectMarcheLive({ ua: "t", fetchImpl: fake({ 1326801: "2026-06-30" }), sec, prev: r.doc, now: NOW + 48 * 3600e3, sleep });
t(split.doc.debt === r.doc.debt && /même date/.test(split.summary.reason), "dates différentes entre sociétés : ancienne valeur gardée");
const noua = await collectMarcheLive({ ua: "", sec, now: NOW, sleep });
t(noua.doc.capex_real && noua.doc.debt === null && /SEC_USER_AGENT/.test(noua.summary.reason), "sans SEC_USER_AGENT : capex gardé, dette absente signalée");

t(dateOf("Données au T3 2026").end === D(2026, 9, 30), "T3 2026");
t(dateOf("à fin sept. 2026 (publiés en oct. 2026)").end === D(2026, 9, 30), "à fin sept. 2026");
t(dateOf("10 nov. 2026").end === D(2026, 11, 10) && dateOf("juin 2026").end === D(2026, 6, 30) && dateOf("2026").end === D(2026, 12, 31), "jour, mois, année");
t(dateOf("bientôt") === null && dateOf(null) === null, "illisible : null");

const st = staleMarche({ market: { tiles: [{ label: "vieux", as_of: "janv. 2026" }, { label: "récent", as_of: "Données au T3 2026" }] }, ind: { as_of: "1 oct. 2026", stats: [{ title: "ancien", as_of: "2025" }] },
  series: { curves: [{ title: "manuelle périmée", series: [{ points: [{ d: "2026-01-31" }] }] }, { title: "auto", auto: true, series: [{ points: [{ d: "2025-01-01" }] }] }, { title: "projection", series: [{ points: [{ d: "2025-12-31" }, { d: "2030-12-31" }] }] }, { title: "annuelle", series: [{ points: [{ d: "2024-12-31" }, { d: "2025-12-31" }] }] }] } }, NOW);
const labels = st.map((x) => x.label).sort();
t(JSON.stringify(labels) === JSON.stringify(["indicators.json", "manuelle périmée", "vieux"]), "alertes : " + JSON.stringify(labels));

const real = (f) => JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "data", f), "utf8"));
const live = real("marche-live.json");
t(live.capex_real?.companies?.length === 5 && live.debt?.companies?.length === 3 && live.debt.companies.every((x) => /^https:\/\/www\.sec\.gov\//.test(x.url)), "marche-live.json : cinq sociétés de capex, trois de dette, tous liés à la SEC");
// Renvois composant ↔ page Marché (chain.json › fmk) : chaque renvoi pointe une carte qui existe, avec son titre exact, et une fiche qui existe.
const chain = real("chain.json"), ser = real("series.json"), indi = real("indicators.json");
const cards = new Map([...ser.curves, ...ser.pies, ...indi.stats].map((c) => [c.id, c]));
const ETAGES = { compute: 1, modeles: 2, adoption: 3, financement: 4, perspectives: 5 };
let nfmk = 0;
for (const [fk, list] of Object.entries(chain.fmk || {})) {
  t(chain.fm[fk], `fmk : fiche « ${fk} » inconnue`);
  for (const x of list) {
    nfmk++; const c = cards.get(x.id);
    t(c, `fmk ${fk} : carte « ${x.id} » introuvable`);
    t(c && (c.title === x.t), `fmk ${fk} : titre de « ${x.id} » différent (« ${x.t} » ≠ « ${c && c.title} »)`);
    t(c && ETAGES[x.e] === c.etage, `fmk ${fk} : « ${x.id} » est à l'étage ${c && c.etage}, pas « ${x.e} »`);
  }
}
t(nfmk >= 7, "fmk : au moins 7 renvois (" + nfmk + ")");
if (ko) { console.error(`test-marche-live : ${ko} échec(s)`); process.exit(1); }
console.log("test-marche-live : OK");
