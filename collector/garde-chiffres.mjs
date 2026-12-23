// What's Going On? — garde sur les gros chiffres : un article dont le montant est très élevé n'est publié que si un AUTRE média rapporte
// le même ordre de grandeur (même histoire, montant proche) ; sinon il est mis en attente, puis écarté. Les sources primaires (confiance « haute ») sont exemptées.
// S'ajoute au garde-fou « billion / trillion » de units.mjs, qui ne compare que le texte et sa traduction : ici on vérifie aussi la devise et on exige un recoupement.
// Aucune dépendance. Réglages dans listes/garde-chiffres.json.
import fs from "node:fs";

export const CFG_DEFAULT = JSON.parse(fs.readFileSync(new URL("./listes/garde-chiffres.json", import.meta.url), "utf8"));

const CUR = { "us$": "USD", usd: "USD", $: "USD", dollar: "USD", dollars: "USD", "€": "EUR", eur: "EUR", euro: "EUR", euros: "EUR", "£": "GBP", gbp: "GBP", pound: "GBP", pounds: "GBP", livre: "GBP", livres: "GBP",
  "¥": "CNY", "cn¥": "CNY", rmb: "CNY", cny: "CNY", yuan: "CNY", yuans: "CNY", "元": "CNY", "人民币": "CNY", "美元": "USD", "美金": "USD", "欧元": "EUR", "英镑": "GBP", "日元": "JPY", "韩元": "KRW", "港元": "HKD", "円": "JPY", "달러": "USD", "원": "KRW",
  yen: "JPY", yens: "JPY", wons: "KRW", jpy: "JPY", won: "KRW", krw: "KRW", "₩": "KRW", "nt$": "TWD", twd: "TWD", hkd: "HKD", inr: "INR", roupies: "INR" };
const SCALE = { trillion: 1e12, tn: 1e12, billion: 1e9, bn: 1e9, million: 1e6, mn: 1e6, milliard: 1e9, milliards: 1e9, md: 1e9, mds: 1e9, "mille milliards": 1e12, millions: 1e6, "万亿": 1e12, "亿": 1e8, "万": 1e4, "兆": 1e12, "億": 1e8, "조": 1e12, "억": 1e8 };
const SHORT = { t: 1e12, b: 1e9, m: 1e6 }; // « $1.7T » : seulement derrière un symbole monétaire

const N = String.raw`(\d{1,3}(?:[,\s\u00a0\u202f]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)`;
const SYM = String.raw`(US\$|CN¥|NT\$|HK\$|USD|EUR|GBP|CNY|RMB|JPY|KRW|[$€£¥₩])`;
const SC = String.raw`(mille\s+milliards|trillion|billion|million|milliards?|millions?|tn|bn|mn|Mds?)`;
const CW = String.raw`(dollars?|usd|euros?|eur|yuans?|rmb|cny|yens?|jpy|wons?|krw|pounds?|livres?|twd|hkd|inr|roupies)(?:\s+(ta[ïi]wanais|hongkongais|canadiens?|australiens?|singapouriens?|n[ée]o-z[ée]landais|am[ée]ricains?))?`;
const RX = [
  { re: new RegExp(String.raw`${SYM}\s?${N}\s?(?:${SC}\b|([tbm])\b)?`, "gi"), cur: 1, num: 2, sc: 3, short: 4 },
  { re: new RegExp(String.raw`(?<![\d.,])${N}\s?-?${SC}\b\s?(?:of\s|de\s|d')?${CW}\b`, "gi"), num: 1, sc: 2, cur: 3, qual: 4 },
  { re: new RegExp(String.raw`(?<![\d.,])${N}\s?-?${SC}\s?(\$|€|£)`, "gi"), num: 1, sc: 2, cur: 3 }, // « 390 Md$ » ; un nombre sans devise (« 552 billion parameters ») n'est jamais un montant
  { re: /(\d+(?:\.\d+)?)\s?(万亿|亿|万|兆|億|조|억)\s?(美元|美金|人民币|元|欧元|日元|円|韩元|港元|英镑|달러|원)/g, num: 1, sc: 2, cur: 3, cjk: true },
];

function parseNum(s) {
  const t = String(s).replace(/[\s\u00a0\u202f]/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ""));
  return Number(t.replace(",", "."));
}

/** Montants d'un texte : [{ raw, cur, cur_connue, local_m (millions en devise d'origine), usd_m }]. */
export function moneyOf(text, cfg = CFG_DEFAULT) {
  const out = [], taken = [];
  const s = String(text || "");
  for (const { re, cur, num, sc, short, cjk, qual } of RX) {
    re.lastIndex = 0;
    for (let m; (m = re.exec(s));) {
      const a = m.index, b = a + m[0].length;
      if (taken.some(([x, y]) => a < y && b > x)) continue;
      const v = parseNum(m[num]);
      const scName = m[sc] ? m[sc].toLowerCase().replace(/\s+/g, " ") : null;
      const mult = scName ? SCALE[scName.replace(/s$/, "")] || SCALE[scName] : short && m[short] ? SHORT[m[short].toLowerCase()] : null;
      if (!(v > 0) || !mult) continue;
      const raw = cur != null && m[cur] ? String(m[cur]).toLowerCase() : null;
      let code = raw ? CUR[raw] || null : null;
      if (qual && m[qual] && code === "USD") { const q = norm(m[qual]); code = /taiwan/.test(q) ? "TWD" : /hongkong/.test(q) ? "HKD" : /americ/.test(q) ? "USD" : null; }
      if (!code) continue; // pas de devise identifiée : pas un montant
      const known = !!code, c = code || "USD";
      const local = v * mult / 1e6, fx = cfg.fx_approx[c] ?? 1;
      taken.push([a, b]);
      out.push({ raw: m[0].trim(), cur: c, cur_connue: known, val: v, local_m: local, usd_m: local * fx });
    }
  }
  return out;
}

const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const STOP = new Set(("the and for with from will that this how why what who new says said say report reports according fact speculation rumor rumour billion trillion million gpu gpus chip chips ai tech news " +
  "acquisition purchase buy buys order orders deal deals plan plans could would after before over into about than more less year next last week month day monday tuesday wednesday thursday friday saturday sunday " +
  "january february march april may june july august september october november december les des une pour dans avec sur par aux est sont leur milliards dollars selon rapport").split(" "));
export function entities(it) {
  const s = `${it.orig || ""} ${it.title_en || ""} ${it.title || ""}`;
  const toks = new Set();
  for (const m of s.matchAll(/\b([A-Z][A-Za-z0-9]{2,}|[a-z]+[A-Z][A-Za-z0-9]*|[A-Z]{2,})\b/g)) { const t = norm(m[1]); if (!STOP.has(t) && t.length >= 2) toks.add(t); }
  return toks;
}

const outlet = (s) => norm(s).replace(/\.(com|net|org|co\.uk|fr)$/, "").replace(/[^a-z0-9\u4e00-\u9fff\uac00-\ud7af]/g, "");
const textOf = (it) => `${it.orig || ""} ${it.title_en || ""} ${it.title || ""} ${it.summary || ""}`;

/** Un autre média, dans la fenêtre, rapporte-t-il la même histoire avec un montant du même ordre ? */
export function corroboration(a, amountsA, pool, cfg = CFG_DEFAULT) {
  const ea = entities(a), ta = Date.parse(a.ts);
  let autreMontant = null;
  for (const b of pool) {
    if (b.id === a.id || outlet(b.source) === outlet(a.source)) continue;
    if (Math.abs(Date.parse(b.ts) - ta) > cfg.fenetre_recoupement_h * 3600e3) continue;
    const eb = entities(b);
    if ([...ea].filter((t) => eb.has(t)).length < cfg.entites_communes_min) continue;
    const mb = moneyOf(textOf(b), cfg);
    if (mb.some((x) => amountsA.some((y) => Math.abs(x.usd_m / y.usd_m - 1) <= cfg.tolerance))) return { ok: true, par: b.source };
    if (mb.length && [...ea].filter((t) => eb.has(t)).length >= Math.max(3, cfg.entites_communes_min)) autreMontant = { source: b.source, montant: mb.reduce((m, x) => (x.usd_m > m.usd_m ? x : m)).raw };
  }
  return { ok: false, autreMontant };
}

/** Devise changée entre le titre d'origine et le titre publié (même nombre, autre devise). */
export function deviseModifiee(it, cfg = CFG_DEFAULT) {
  const o = moneyOf(it.orig || it.title_en || "", cfg).filter((x) => x.cur_connue), p = moneyOf(it.title || "", cfg).filter((x) => x.cur_connue);
  return p.some((x) => o.some((y) => y.cur !== x.cur && Math.abs(y.val / x.val - 1) < 0.02));
}

/**
 * items : articles à publier (en vigueur) ; held : articles déjà en attente ; witnesses : autres articles (ex. l'autre flux) servant de témoins.
 * Renvoie { published, held, dropped, ecartes, log }.
 */
export function applyGuard({ items, held = [], witnesses = [], ecartes = {}, now = Date.now(), cfg = CFG_DEFAULT }) {
  const pool = [...items, ...held, ...witnesses.filter((w) => !items.some((i) => i.id === w.id))];
  const published = [], nextHeld = [], dropped = [], log = [];
  const horizon = now - cfg.fenetre_application_h * 3600e3;
  const fixCur = (it) => {
    const o = it.orig || it.title_en || it.title, sum = deviseModifiee({ orig: o, title: it.summary }, cfg) ? "" : it.summary;
    log.push(`devise corrigée (titre d'origine rétabli) : ${it.source} — « ${String(o).slice(0, 70)} »`);
    return { ...it, title: o, summary: sum };
  };
  const verdict = (it) => {
    if (it.confidence === "haute" || (cfg.sources_exemptees || []).some((n) => outlet(n) === outlet(it.source))) return { ok: true };
    const ms = moneyOf(textOf(it), cfg), big = ms.filter((x) => x.usd_m >= cfg.seuil_md_usd * 1000);
    if (deviseModifiee(it, cfg)) return { ok: true, corrige: true }; // devise changée par la traduction : on republie le titre d'origine, sans résumé erroné
    if (!big.length) return { ok: true };
    const c = corroboration(it, big, pool, cfg);
    if (c.ok) return { ok: true, recoupe_par: c.par };
    const raison = c.autreMontant ? `montant contredit : ${c.autreMontant.source} rapporte « ${c.autreMontant.montant} »` : "aucun autre média ne rapporte ce montant";
    return { ok: false, raison, montants: big.map((x) => x.raw) };
  };
  for (const it of items) {
    if (Date.parse(it.ts) < horizon) { published.push(it); continue; } // anciens articles : non réévalués
    const v = verdict(it);
    if (v.corrige) { published.push(fixCur(it)); continue; }
    if (v.ok) { published.push(it); continue; }
    nextHeld.push({ ...it, garde: { etat: "attente", depuis: new Date(now).toISOString(), raison: v.raison, montants: v.montants } });
    log.push(`retenu : ${it.source} — « ${String(it.orig || it.title).slice(0, 70)} » (${v.raison})`);
  }
  for (const it of held) {
    const { garde, ...rest } = it, v = verdict(rest);
    if (v.ok) { published.push(v.corrige ? fixCur(rest) : rest); log.push(`recoupé et publié : ${it.source} (par ${v.recoupe_par || "—"})`); continue; }
    if (now - Date.parse(garde?.depuis || it.ts) > cfg.attente_h * 3600e3) { ecartes[it.id] = now; dropped.push(it.id); log.push(`écarté après ${cfg.attente_h} h : ${it.source} — « ${String(it.orig || it.title).slice(0, 70)} »`); continue; }
    nextHeld.push({ ...rest, garde: { ...garde, raison: v.raison, montants: v.montants } });
  }
  for (const [id, ts] of Object.entries(ecartes)) if (now - ts > 30 * 86400e3) delete ecartes[id];
  published.sort((a, b) => b.ts.localeCompare(a.ts));
  return { published, held: nextHeld, dropped, ecartes, log };
}

// ───── état persistant (public/data/garde-chiffres.json) ─────
// held : articles en attente ; ecartes : id → date d'écartement ; temoins : candidats bruts à gros montant (même s'ils sont écartés
// ensuite par le dédoublonnage ou le tri), conservés fenetre_recoupement_h pour pouvoir recouper un article d'un autre média.
import path from "node:path";
export const STATE_FILE = "garde-chiffres.json";

export async function readState(dataDir) {
  try { const d = JSON.parse(await fs.promises.readFile(path.join(dataDir, STATE_FILE), "utf8")); return { held: d.held || [], ecartes: d.ecartes || {}, temoins: d.temoins || [] }; }
  catch { return { held: [], ecartes: {}, temoins: [] }; }
}
export async function writeState(dataDir, st, prevJson) {
  const json = JSON.stringify({ held: st.held, ecartes: st.ecartes, temoins: st.temoins }, null, 1);
  if (json !== prevJson) await fs.promises.writeFile(path.join(dataDir, STATE_FILE), json);
}
const stateJson = (st) => JSON.stringify({ held: st.held, ecartes: st.ecartes, temoins: st.temoins }, null, 1);

/** Enregistre comme témoins les candidats bruts dont le texte contient un montant ≥ seuil (avant tout dédoublonnage). */
export function noteTemoins(st, cands, now = Date.now(), cfg = CFG_DEFAULT) {
  const seen = new Set(st.temoins.map((t) => t.id));
  for (const c of cands) {
    const id = c.id || c.cu; if (!id || seen.has(id)) continue;
    const text = `${c.title || c.orig || ""} ${c.snippet || c.summary || ""}`;
    if (!moneyOf(text, cfg).some((x) => x.usd_m >= cfg.seuil_md_usd * 1000)) continue;
    st.temoins.push({ id, ts: c.ts || c.date || new Date(now).toISOString(), source: c.source, orig: String(c.title || c.orig || "").slice(0, 200), summary: String(c.snippet || c.summary || "").slice(0, 300) });
    seen.add(id);
  }
  st.temoins = st.temoins.filter((t) => now - Date.parse(t.ts) < cfg.fenetre_recoupement_h * 3600e3 * 1.5);
}

/** Applique la garde à une liste d'articles d'un flux (« main » ou « fast ») et met à jour l'état. Renvoie les articles à publier. */
export async function guardFlux({ dataDir, flux, items, witnesses = [], cands = [], now = Date.now(), cfg = CFG_DEFAULT, log = console.log }) {
  const st = await readState(dataDir), before = stateJson(st);
  noteTemoins(st, cands, now, cfg);
  const mine = st.held.filter((h) => (h.garde?.flux || "main") === flux), other = st.held.filter((h) => (h.garde?.flux || "main") !== flux);
  const r = applyGuard({ items, held: mine, witnesses: [...witnesses, ...other, ...st.temoins], ecartes: st.ecartes, now, cfg });
  st.held = [...other, ...r.held.map((h) => ({ ...h, garde: { ...h.garde, flux } }))];
  for (const l of r.log) log("Garde chiffres — " + l);
  await writeState(dataDir, st, before);
  return r.published;
}

/** Identifiants à considérer comme déjà connus (en attente ou écartés) pour ne pas les rajouter ni les retraduire à chaque passage. */
export async function idsConnus(dataDir) {
  const st = await readState(dataDir);
  return new Set([...st.held.map((h) => h.id), ...Object.keys(st.ecartes)]);
}

/** Retire d'un document dérivé (ex. finance.json) tout objet portant un id retenu ou écarté : certains documents reprennent leurs entrées précédentes sans les relire dans le flux. */
export function purgeIds(doc, ids) {
  let n = 0;
  const walk = (v) => {
    if (Array.isArray(v)) return v.filter((x) => !(x && typeof x === "object" && ids.has(x.id) && ++n)).map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([k]) => !ids.has(k) || typeof v[k] !== "number").map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const out = walk(doc);
  return { doc: n ? out : doc, n };
}
