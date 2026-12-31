// Chiffres « en direct » d'un domaine, lus à la source, jamais estimés :
//  1. chiffre d'affaires trimestriel déclaré par les sociétés cotées aux États-Unis listées dans sec.json (SEC, XBRL, via sec.mjs) ;
//  2. les modules déclarés par le domaine (ex. « launches » pour l'Espace : lancements orbitaux par année).
// Une source qui échoue ne remplace jamais la valeur précédente : on garde l'ancienne, on signale l'échec.
import { collectSec } from "../sec.mjs";
import { modulesOf } from "./modules/index.mjs";

const iso = (ms) => new Date(ms).toISOString();

/** Assemble live-<domaine>.json : modules + CA trimestriel SEC. */
export async function collectLive({ pack, ua, fetchImpl = fetch, prev = null, now = Date.now(), sleep, log = () => {} } = {}) {
  const mods = {};
  for (const m of modulesOf(pack)) mods[m.key] = await m.collect({ pack, fetchImpl, prev: prev?.[m.key] || null, now, sleep, log });
  let sec = { doc: prev?.sec || null, summary: { refreshed: false, reason: pack.sec.length ? "erreur" : "aucune société cotée aux États-Unis" } };
  if (pack.sec.length) {
    try { sec = await collectSec({ ua, fetchImpl, prev: prev?.sec || null, now, companies: pack.sec, metrics: ["revenue"], maxAgeH: 24, sleep, log }); }
    catch (e) { sec.summary.reason = String(e.message || e); log(`SEC ${pack.slug} : ` + sec.summary.reason); }
  }
  const fm = {}; for (const c of pack.sec) (fm[c.fm] ||= []).push(c.name);
  const refreshed = Object.values(mods).some((m) => m.summary.refreshed) || sec.summary.refreshed;
  const any = Object.values(mods).some((m) => m.doc) || sec.doc;
  const doc = any ? { updated_at: refreshed ? iso(now) : prev?.updated_at || null, ...Object.fromEntries(Object.entries(mods).map(([k, m]) => [k, m.doc])), sec: sec.doc, fm } : prev;
  return { doc, summary: { ...Object.fromEntries(Object.entries(mods).map(([k, m]) => [k, m.summary])), sec: sec.summary } };
}
