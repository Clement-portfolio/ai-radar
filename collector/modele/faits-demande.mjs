// T7 « demande aval » : croissance annuelle du capex trimestriel des cinq géants, lue dans la courbe SEC de series.json.
// Pour chaque société on compare le dernier trimestre publié au même trimestre un an avant ; on somme sur les sociétés qui ont les deux (au moins min_societes).
const DAY = 86400000;
const dms = (s) => Date.parse(s + "T12:00:00Z");
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function buildDemandFacts({ series, cfg }) {
  const curve = ((series && series.curves) || []).find((c) => c.id === cfg.courbe);
  if (!curve || !Array.isArray(curve.series)) return { facts: [], skipped: "courbe absente" };
  const [lo, hi] = cfg.ecart_jours; let now = 0, before = 0, n = 0, last = "", names = [];
  for (const s of curve.series) {
    const pts = (s.points || []).filter((p) => p && p.d && Number.isFinite(p.v) && p.v > 0).sort((a, b) => a.d.localeCompare(b.d));
    const cur = pts[pts.length - 1]; if (!cur) continue;
    const prev = pts.find((p) => { const g = (dms(cur.d) - dms(p.d)) / DAY; return g >= lo && g <= hi; });
    if (!prev) continue;
    now += cur.v; before += prev.v; n++; names.push(s.name); if (cur.d > last) last = cur.d;
  }
  if (n < cfg.min_societes) return { facts: [], skipped: `${n} société(s) comparables sur ${cfg.min_societes} requises` };
  const yoy = Math.round((now / before - 1) * 1000) / 10;
  const facts = Object.entries(cfg.composants).map(([key, dir]) => ({
    id: `d-capex-${key}`, keys: [key], kind: "capex", value: yoy, disp: String(yoy).replace(".", ","), dir,
    as_of: last, hold_until: iso(dms(last) + (cfg.hold_days || 100) * DAY), group: "sec-capex", primary: true, auto: true, lu: false,
    l: `Capex trimestriel des ${n} géants : ${yoy > 0 ? "+" : ""}${String(yoy).replace(".", ",")} % sur un an (dépôts SEC)`,
    l_en: `Quarterly capex of the ${n} hyperscalers: ${yoy > 0 ? "+" : ""}${yoy}% year on year (SEC filings)`,
    src: `SEC, trimestre clos le ${last}`, u: "https://www.sec.gov/edgar/search/",
  }));
  return { facts, skipped: null, yoy, n, names, last };
}
