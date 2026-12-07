// Notation de la tension /10 de chaque composant prioritaire.
// Entrée : public/data/tension-facts.json (faits datés et sourcés, grille de conversion). Sortie : data/tension.json + data/tension-history.json.
// Même grille pour tous, publiée dans la sortie ; aucun appel réseau. Le calcul est rejoué à chaque collecte : les faits vieillissent seuls.
import fs from "node:fs/promises"; import path from "node:path"; import { fileURLToPath } from "node:url";

const DAY = 86400000;
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayNum = (iso) => Math.floor(Date.parse(iso + "T12:00:00Z") / DAY);
export const frDate = (iso, approx) => { const [y, m, d] = iso.split("-").map(Number); return approx ? `${MOIS[m - 1]} ${y}` : `${d}${d === 1 ? "er" : ""} ${MOIS[m - 1]} ${y}`; };
export const enDate = (iso, approx) => { const [y, m, d] = iso.split("-").map(Number); return approx ? `${MONTHS_EN[m - 1]} ${y}` : `${d} ${MONTHS_EN[m - 1]} ${y}`; };

/** Interpolation linéaire par morceaux, bornée aux extrémités. */
export function interp(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
/** Sous-note /10 d'un fait chiffré ; null pour un simple contexte. */
export function subScore(f, maps) {
  if (f.kind === "note") return null;
  const m = maps[f.kind]; if (!m) throw new Error("type de fait inconnu : " + f.kind);
  if (f.kind === "flag") { const v = m.vals[f.flag]; if (v == null) throw new Error("drapeau inconnu : " + f.flag); return v; }
  if (!Number.isFinite(f.value)) throw new Error("valeur manquante : " + f.id);
  return interp(m.pts, f.value);
}
/** Poids lié à la fraîcheur : 1 jusqu'à full_days, puis décroissance linéaire jusqu'à min_weight à valid_days, 0 au-delà. */
export function freshWeight(ageDays, fresh, validDays) {
  const full = fresh.full_days, valid = validDays || fresh.valid_days;
  if (ageDays < 0) return 1;
  if (ageDays <= full) return 1;
  if (ageDays > valid) return 0;
  return 1 - (1 - fresh.min_weight) * ((ageDays - full) / (valid - full));
}
const r1 = (x) => Math.round(x * 10) / 10;

/** Note d'un composant à partir de ses faits ; ne lit rien d'autre. */
export function scoreKey(facts, cfg, today) {
  const t0 = dayNum(today), rows = [], byId = Object.fromEntries(facts.map((f) => [f.id, f]));
  for (const f of facts) {
    const age = t0 - dayNum(f.as_of), sub = subScore(f, cfg.maps);
    let fw = freshWeight(age, cfg.fresh, f.valid_days), w = (f.w ?? 1) * fw;
    const newer = f.superseded_by && byId[f.superseded_by] && freshWeight(t0 - dayNum(byId[f.superseded_by].as_of), cfg.fresh, byId[f.superseded_by].valid_days) > 0;
    if (newer && sub != null) { fw = 0; w = 0; }
    const state = sub == null ? "note" : newer ? "replaced" : fw === 0 ? "stale" : fw < 1 ? "decayed" : "used";
    rows.push({ f, age, sub, fw, w, state });
  }
  const used = rows.filter((r) => r.sub != null && r.w > 0);
  const sumW = used.reduce((s, r) => s + r.w, 0);
  const raw = sumW ? used.reduce((s, r) => s + r.sub * r.w, 0) / sumW : null;
  const subs = used.map((r) => r.sub), spread = subs.length > 1 ? Math.max(...subs) - Math.min(...subs) : 0;
  const groups = new Set(used.map((r) => r.f.group)), indep = used.some((r) => !r.f.primary);
  const avgFw = used.length ? used.reduce((s, r) => s + r.fw, 0) / used.length : 0;
  let conf = "non mesurable";
  if (used.length) {
    if (used.length >= 3 && groups.size >= 2 && indep && spread < 2.5) conf = "élevée";
    else if (used.length >= 2 && (groups.size >= 2 || used.every((r) => r.f.primary))) conf = "moyenne";
    else conf = "faible";
    if (conf === "élevée" && avgFw < 0.6) conf = "moyenne";
    if (spread >= 4 && conf !== "faible") conf = conf === "élevée" ? "moyenne" : "faible";
  }
  return { rows, raw, spread, conf, nUsed: used.length, nStale: rows.filter((r) => r.state === "stale").length, avgFw, groups: groups.size };
}

/** Une étape de publication : arrondi, 10 réservé à la rupture avérée, évolution limitée à ±1 par semaine. */
export function publish(res, prev, today, rupture) {
  if (res.raw == null) return prev ? { t: prev.t, changed: prev.changed, stale: true, target: null } : { t: null, changed: null, stale: true, target: null };
  let target = rupture ? 10 : Math.min(9, Math.max(1, Math.round(res.raw)));
  if (!prev || prev.t == null) return { t: target, changed: today, stale: false, target };
  if (target === prev.t) return { t: prev.t, changed: prev.changed, stale: false, target };
  if (dayNum(today) - dayNum(prev.changed) < 7) return { t: prev.t, changed: prev.changed, stale: false, target };
  return { t: prev.t + Math.sign(target - prev.t), changed: today, stale: false, target };
}

const fmtSub = (x) => String(r1(x)).replace(".", ",");
export function factRow(r) {
  const f = r.f, as = frDate(f.as_of, f.approx), asEn = enDate(f.as_of, f.approx);
  let tag = "", tagEn = "";
  if (r.state === "stale") { tag = " — exclu du calcul (donnée trop ancienne, à actualiser)"; tagEn = " — excluded (data too old, needs updating)"; }
  else if (r.state === "replaced") { tag = " — remplacé par une mesure plus récente, hors calcul"; tagEn = " — replaced by a more recent reading, not in the score"; }
  else if (r.state === "note") { tag = " — contexte, hors calcul"; tagEn = " — context, not in the score"; }
  else { const p = Math.round(r.w * 100); tag = ` — sous-note ${fmtSub(r.sub)}/10, poids ${p} %`; tagEn = ` — sub-score ${r1(r.sub)}/10, weight ${p}%`; }
  return { id: f.id, v: f.disp || String(f.value), l: f.l + tag, l_en: f.l_en + tagEn, as_of: as, as_of_en: asEn, src: f.src, u: f.u, state: r.state, sub: r.sub == null ? null : r1(r.sub), w: Math.round(r.w * 100) / 100, age: r.age };
}

export function computeAll({ doc, prevDoc, today }) {
  const out = {}, keys = Object.keys(doc.keys);
  for (const k of keys) {
    const facts = doc.facts.filter((f) => f.keys.includes(k));
    const res = scoreKey(facts, doc, today), prev = prevDoc?.keys?.[k];
    const pub = publish(res, prev, today, !!doc.keys[k].rupture);
    const dated = res.rows.filter((r) => r.sub != null && r.state !== "stale").map((r) => r.f.as_of).sort();
    out[k] = {
      t: pub.t, target: pub.target, raw: res.raw == null ? null : r1(res.raw), conf: res.conf, stale: pub.stale || res.nStale > 0 && res.nUsed === 0,
      n_used: res.nUsed, n_stale: res.nStale, easing: res.rows.filter((r) => r.sub != null && r.w > 0 && r.f.kind === "flag" && r.f.flag === "easing").length, spread: r1(res.spread), divergence: res.spread >= 4,
      latest: dated.length ? dated[dated.length - 1] : null, changed: pub.changed, since: prev?.since || today,
      facts: res.rows.sort((a, b) => ((a.state === "stale" || a.state === "replaced") ? 1 : 0) - ((b.state === "stale" || b.state === "replaced") ? 1 : 0) || (b.w - a.w)).map(factRow),
    };
  }
  return out;
}

/** Historique : une ligne [date, note] par composant, au plus une par jour, quand la note change ou après 7 jours. Première mesure : on repart de zéro. */
export function updateHistory(hist, keyOut, partsOfKey, today, prevDoc) {
  hist.parts = hist.parts || {};
  for (const [k, o] of Object.entries(keyOut)) {
    if (o.t == null) continue;
    for (const p of partsOfKey[k] || []) {
      const first = !prevDoc?.keys?.[k];
      let h = first ? [] : (hist.parts[p] || []).slice();
      const last = h[h.length - 1];
      if (last && last[0] === today) { last[1] = o.t; }
      else if (!last || last[1] !== o.t || dayNum(today) - dayNum(last[0]) >= 7) h.push([today, o.t]);
      hist.parts[p] = h;
    }
  }
  return hist;
}

export async function main({ dir, today = new Date().toISOString().slice(0, 10), log = console.log } = {}) {
  const rd = async (n, d) => { try { return JSON.parse(await fs.readFile(path.join(dir, n), "utf8")); } catch { return d; } };
  const doc = await rd("tension-facts.json"), prevDoc = await rd("tension.json", null), chain = await rd("chain.json"), hist = await rd("tension-history.json", { v: 1, parts: {} });
  const partsOfKey = {};
  for (const [p, k] of Object.entries(chain.fmap)) (partsOfKey[k] ||= []).push(p);
  const keys = computeAll({ doc, prevDoc, today });
  const outDoc = { v: 1, generated: new Date().toISOString(), today, maps: doc.maps, fresh: doc.fresh, keys };
  const same = prevDoc && JSON.stringify({ ...prevDoc, generated: 0 }) === JSON.stringify({ ...outDoc, generated: 0 });
  if (!same) await fs.writeFile(path.join(dir, "tension.json"), JSON.stringify(outDoc, null, 1) + "\n");
  const h0 = JSON.stringify(hist);
  updateHistory(hist, keys, partsOfKey, today, prevDoc);
  if (JSON.stringify(hist) !== h0) await fs.writeFile(path.join(dir, "tension-history.json"), JSON.stringify(hist, null, 1) + "\n");
  for (const [k, o] of Object.entries(keys)) log(`${k.padEnd(5)} ${o.t ?? "—"}/10 (brut ${o.raw ?? "—"}, cible ${o.target ?? "—"}) confiance ${o.conf} · ${o.n_used} fait(s), ${o.n_stale} exclu(s)`);
  return keys;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "data");
  await main({ dir, today: process.env.TENSION_TODAY });
}
