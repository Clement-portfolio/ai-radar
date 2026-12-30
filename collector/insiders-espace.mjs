// Insiders de l'Espace : (1) ce que disent les dirigeants et responsables du secteur (presse, mêmes règles que « Voix » : la personne doit être celle qui parle) ;
// (2) les dépôts SEC « Form 4 » des dirigeants et administrateurs des sociétés spatiales cotées : achats et ventes sur le marché, tels que déclarés. Aucune source payante.
import { collectVoix, isStatement } from "./voix.mjs";
import { SEC_ESPACE } from "./espace-live.mjs";

export const DEPOTS_DAYS = 90;
// Intitulés vérifiés le 30/12/2026 pour Isaacman (NASA), Limp (Blue Origin) et Aschbacher (ESA) ; les autres sont les fonctions publiques connues, à revoir si la presse signale un changement.
export const SPACE_PEOPLE = [
  { id: "elon-musk", w: 1.6, cat: "dirigeants", n: "Elon Musk", role: "PDG de SpaceX", co: "SpaceX", actor: null, re: /\bMusk\b/, q: '"Elon Musk" (SpaceX OR Starship OR Starlink OR Mars OR rocket)' },
  { id: "gwynne-shotwell", cat: "dirigeants", n: "Gwynne Shotwell", role: "Présidente et directrice des opérations de SpaceX", co: "SpaceX", actor: null, re: /\bShotwell\b|\bSpaceX (?:president|COO)\b/i, q: '"Gwynne Shotwell"' },
  { id: "peter-beck", cat: "dirigeants", n: "Peter Beck", role: "Fondateur et PDG de Rocket Lab", co: "Rocket Lab", actor: null, re: /\bPeter Beck\b|\bRocket Lab (?:CEO|chief|founder)\b/i, q: '"Peter Beck" "Rocket Lab"' },
  { id: "dave-limp", cat: "dirigeants", n: "Dave Limp", role: "PDG de Blue Origin", co: "Blue Origin", actor: null, re: /\bDave Limp\b|\bBlue Origin (?:CEO|chief)\b/i, q: '"Dave Limp" "Blue Origin"' },
  { id: "jeff-bezos", w: 1.3, cat: "dirigeants", n: "Jeff Bezos", role: "Fondateur de Blue Origin et d'Amazon", co: "Blue Origin", actor: null, re: /\bBezos\b/, q: '"Jeff Bezos" ("Blue Origin" OR "New Glenn" OR "Blue Moon" OR Kuiper OR "Amazon Leo")' },
  { id: "abel-avellan", cat: "dirigeants", n: "Abel Avellan", role: "Fondateur et PDG d'AST SpaceMobile", co: "AST SpaceMobile", actor: null, re: /\bAvellan\b|\bAST SpaceMobile (?:CEO|chief|founder)\b/i, q: '"Abel Avellan" AST SpaceMobile' },
  { id: "will-marshall", cat: "dirigeants", n: "Will Marshall", role: "Cofondateur et PDG de Planet Labs", co: "Planet Labs", actor: null, re: /\bWill Marshall\b|\bPlanet(?: Labs)? (?:CEO|chief|founder)\b/i, q: '"Will Marshall" "Planet Labs"' },
  { id: "jared-isaacman", w: 1.3, cat: "pouvoirs", n: "Jared Isaacman", role: "Administrateur de la NASA", co: "NASA", actor: null, re: /\bIsaacman\b|\bNASA (?:chief|administrator|head|boss)\b/i, q: '"Isaacman" NASA' },
  { id: "josef-aschbacher", cat: "pouvoirs", n: "Josef Aschbacher", role: "Directeur général de l'ESA", co: "ESA", actor: null, re: /\bAschbacher\b|\bESA (?:chief|director[- ]general|head|boss)\b/i, q: '"Aschbacher" ESA' },
];
export const SPACE_TOPIC = /\b(?:SpaceX|Starship|Starlink|Falcon(?: ?\d| Heavy)?|rockets?|launch(?:es|ed|ers?)?|NASA|Artemis|Moon|lunar|satellites?|space(?:craft|flight|port| station| force| agency)?|orbit(?:al|er)?|Blue Origin|New Glenn|Blue Moon|Rocket Lab|Neutron|AST SpaceMobile|Amazon Leo|Kuiper|ESA|Ariane|astronauts?|Mars|ISS|constellations?|Planet Labs|Golden Dome)\b/i;
/** Un titre n'a sa place que s'il parle d'espace : ces personnalités parlent de bien d'autres choses. */
export const spaceTopic = (_p, title) => SPACE_TOPIC.test(title);
/** Même règle que « Voix » (la personne doit être celle qui parle), plus deux écartés propres à l'Espace : un autre dirigeant du secteur qui parle de lui (« Musk praises Bezos »), et un article d'archive (année passée seule dans le titre). */
export function spaceStatement(title, re, extra = "") {
  const m = re.exec(title);
  if (!m) return false;
  const before = title.slice(0, m.index);
  if (SPACE_PEOPLE.some((o) => o.re.source !== re.source && o.re.test(before))) return false;
  const years = title.match(/\b20\d\d\b/g) || [];
  if (years.length && years.every((y) => +y <= 2025)) return false;
  return isStatement(title, re, extra);
}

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
export async function collectDepots({ ua, fetchImpl = fetch, prev = [], now = Date.now(), companies = SEC_ESPACE, days = DEPOTS_DAYS, maxNew = 200, sleep = pause, log = () => {} } = {}) {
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

/** Document public/data/insiders-espace.json : déclarations (même forme que voix.json) et dépôts SEC. */
export async function collectInsidersEspace({ http, parseFeed, ua, fetchImpl, now, prev = null, log = () => {}, sleep, pauseMs }) {
  const voix = await collectVoix({ http, parseFeed, now, prev: prev?.voix || null, log, people: SPACE_PEOPLE, channels: [], topic: spaceTopic, statement: spaceStatement, ...(sleep ? { sleep } : {}), ...(pauseMs != null ? { pause: pauseMs } : {}) });
  const dep = await collectDepots({ ua, fetchImpl, prev: prev?.depots || [], now, log, ...(sleep ? { sleep } : {}) });
  const doc = { v: 1, generated_at: new Date(now).toISOString(), voix: voix.doc, depots: dep.rows, depots_days: DEPOTS_DAYS, source: "SEC EDGAR (Form 4)" };
  return { doc, summary: { voix: voix.summary, depots: dep.summary } };
}
