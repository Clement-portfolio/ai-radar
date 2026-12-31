// Insiders d'un domaine : (1) ce que disent les dirigeants et responsables du secteur (presse, mêmes règles que « Voix » : la personne doit être celle qui parle) ;
// (2) les dépôts SEC « Form 4 » des dirigeants et administrateurs des sociétés cotées du domaine (sec.json) : achats et ventes sur le marché, tels que déclarés. Aucune source payante.
// Les personnes et le filtre de sujet viennent de collector/domaines/<slug>/personnes.json.
import { collectVoix, isStatement } from "../voix.mjs";

export const DEPOTS_DAYS = 90;
/** Un titre n'a sa place que s'il parle du domaine : ces personnalités parlent de bien d'autres choses. */
export const domainTopic = (pack) => (_p, title) => !pack.personnes?.sujet || pack.personnes.sujet.test(title);
/** Même règle que « Voix » (la personne doit être celle qui parle), plus deux écartés : un autre dirigeant du secteur qui parle de lui (« Musk praises Bezos »), et un article d'archive (année passée seule dans le titre). */
export const domainStatement = (pack) => (title, re, extra = "") => {
  const m = re.exec(title);
  if (!m) return false;
  const before = title.slice(0, m.index);
  if ((pack.personnes?.people || []).some((o) => o.re.source !== re.source && o.re.test(before))) return false;
  const years = title.match(/\b20\d\d\b/g) || [];
  if (years.length && years.every((y) => +y <= 2025)) return false;
  return isStatement(title, re, extra);
};

const dec = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
const tag = (xml, name) => { const m = new RegExp(`<${name}>\\s*([\\s\\S]*?)\\s*</${name}>`).exec(xml); return m ? dec(m[1]) : ""; };
const val = (xml, name) => { const m = new RegExp(`<${name}>[\\s\\S]*?<value>\\s*([^<]*?)\\s*</value>`).exec(xml); return m ? dec(m[1]) : ""; };
const titleCase = (s) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s);
/** « Ricupati Agostino » (format EDGAR : nom puis prénoms) → « Agostino Ricupati » */
export function personName(edgar) {
  const t = titleCase(String(edgar || "").replace(/\s+/g, " ").trim()).split(" ").map((x) => (/^[a-z]$/.test(x) ? x.toUpperCase() : x));
  const suf = t.length > 2 && /^(?:Jr\.?|Sr\.?|II|III|IV|V)$/i.test(t[t.length - 1]) ? [t.pop()] : [];
  return t.length > 1 ? [...t.slice(1), t[0], ...suf].join(" ") : t[0] || "";
}
const yes = (v) => v === "1" || v === "true";
const roleOf = (owner) => {
  const title = tag(owner, "officerTitle");
  if (title) return title;
  if (yes(tag(owner, "isDirector"))) return "Administrateur";
  if (yes(tag(owner, "isTenPercentOwner"))) return "Actionnaire de plus de 10 %";
  return yes(tag(owner, "isOfficer")) ? "Dirigeant" : "Initié";
};

/** Lit un Form 4 : une ligne par sens (achat P / vente S sur le marché), plusieurs opérations du même sens regroupées. Les autres codes (attributions, retenues d'impôt, exercices) sont ignorés. */
export function parseForm4(xml, meta = {}) {
  if (tag(xml, "documentType") !== "4" && tag(xml, "documentType") !== "4/A") return [];
  const owner = /<reportingOwner>[\s\S]*?<\/reportingOwner>/.exec(xml)?.[0] || "";
  const who = personName(tag(owner, "rptOwnerName")), role = roleOf(owner), plan = yes(tag(xml, "aff10b5One"));
  const issuer = tag(xml, "issuerName"), ticker = tag(xml, "issuerTradingSymbol");
  const agg = new Map();
  for (const t of xml.match(/<nonDerivativeTransaction>[\s\S]*?<\/nonDerivativeTransaction>/g) || []) {
    const code = tag(t, "transactionCode");
    if (code !== "P" && code !== "S") continue;
    const shares = Number(val(t, "transactionShares")), price = Number(val(t, "transactionPricePerShare")), date = val(t, "transactionDate");
    if (!(shares > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const k = code + date, a = agg.get(k) || { code, date, shares: 0, value: 0, priced: 0, after: null };
    a.shares += shares; if (price > 0) { a.value += shares * price; a.priced += shares; }
    const after = Number(val(t, "sharesOwnedFollowingTransaction")); if (after >= 0 && val(t, "sharesOwnedFollowingTransaction") !== "") a.after = after;
    agg.set(k, a);
  }
  return [...agg.values()].map((a) => ({
    id: `${meta.accession || "x"}-${a.code}-${a.date}`, ts: a.date, company: meta.company || issuer, ticker, who, role,
    side: a.code === "P" ? "achat" : "vente", shares: Math.round(a.shares), price: a.priced ? Math.round((a.value / a.priced) * 100) / 100 : null,
    value: a.priced ? Math.round(a.value) : null, plan, url: meta.url || "",
  }));
}

const pause = (t) => new Promise((r) => setTimeout(r, t));
/**
 * Dépôts SEC Form 4 des sociétés spatiales cotées sur les DEPOTS_DAYS derniers jours. Les dépôts déjà lus (prev) ne sont pas relus ; une société en échec garde ses lignes précédentes.
 */
export async function collectDepots({ ua, fetchImpl = fetch, prev = [], now = Date.now(), companies = [], days = DEPOTS_DAYS, maxNew = 200, sleep = pause, log = () => {} } = {}) {
  const cutoff = new Date(now - days * 864e5).toISOString().slice(0, 10), headers = { "user-agent": ua || "whatsgoingonwithai.com research", accept: "application/json" };
  const accOf = (id) => (/^(\d{10}-\d{2}-\d{6})/.exec(id) || [])[1], rows = new Map(prev.map((r) => [r.id, r])), doneAcc = new Set(prev.map((r) => accOf(r.id)).filter(Boolean));
  let fetched = 0, failed = 0;
  for (const c of companies) {
    try {
      const cik = String(c.cik).padStart(10, "0");
      const r = await fetchImpl(`https://data.sec.gov/submissions/CIK${cik}.json`, { headers, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const rec = JSON.parse(await r.text())?.filings?.recent;
      if (!rec?.form) throw new Error("réponse sans dépôts");
      await sleep(150);
      for (let i = 0; i < rec.form.length && fetched < maxNew; i++) {
        if ((rec.form[i] !== "4" && rec.form[i] !== "4/A") || rec.filingDate[i] < cutoff) continue;
        const acc = rec.accessionNumber[i], nd = acc.replace(/-/g, "");
        if (doneAcc.has(acc)) continue;
        const file = String(rec.primaryDocument[i] || "").split("/").pop(), base = `https://www.sec.gov/Archives/edgar/data/${Number(c.cik)}/${nd}`;
        const x = await fetchImpl(`${base}/${file}`, { headers: { ...headers, accept: "application/xml" }, signal: AbortSignal.timeout(20000) });
        fetched++; await sleep(150);
        if (!x.ok) continue;
        doneAcc.add(acc);
        const parsed = parseForm4(await x.text(), { accession: acc, company: c.name, url: `${base}/${acc}-index.htm` });
        if (!parsed.length) rows.set(acc + "-none", { id: acc + "-none", ts: rec.filingDate[i], none: 1 });
        for (const row of parsed) rows.set(row.id, row);
      }
    } catch (e) { failed++; log(`Dépôts ${c.name} : ${String(e.message || e).slice(0, 80)}`); }
  }
  const out = [...rows.values()].filter((r) => r.ts >= cutoff).sort((a, b) => b.ts.localeCompare(a.ts) || a.id.localeCompare(b.id));
  return { rows: out, summary: { fetched, failed, total: out.filter((r) => !r.none).length, reason: failed >= companies.length ? "toutes les sociétés en échec" : "" } };
}

/** Document public/data/insiders-<slug>.json : déclarations (même forme que voix.json) et dépôts SEC. */
export async function collectInsiders({ pack, http, parseFeed, ua, fetchImpl, now, prev = null, log = () => {}, sleep, pauseMs }) {
  const voix = await collectVoix({ http, parseFeed, now, prev: prev?.voix || null, log, people: pack.personnes?.people || [], channels: [], topic: domainTopic(pack), statement: domainStatement(pack), ...(sleep ? { sleep } : {}), ...(pauseMs != null ? { pause: pauseMs } : {}) });
  const dep = await collectDepots({ ua, fetchImpl, prev: prev?.depots || [], now, log, companies: pack.sec, ...(sleep ? { sleep } : {}) });
  const doc = { v: 1, generated_at: new Date(now).toISOString(), voix: voix.doc, depots: dep.rows, depots_days: DEPOTS_DAYS, source: "SEC EDGAR (Form 4)" };
  return { doc, summary: { voix: voix.summary, depots: dep.summary } };
}
