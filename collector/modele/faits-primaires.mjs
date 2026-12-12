// Faits « sources primaires » lus dans les derniers dépôts SEC (sec-acteurs.json), sans saisie à la main.
// Un fait reste pris en compte jusqu'au prochain dépôt : hold_until = date de dépôt + hold_days ; un dépôt plus récent remplace le fait (même identifiant).
import { frDate, enDate } from "./tension.mjs";

const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const day = (s) => String(s || "").slice(0, 10);

/** Carnet de commandes déclaré ÷ chiffre d'affaires sur 12 mois, en mois : lu seulement quand les deux existent et que le carnet date de moins de 400 jours. */
export function buildPrimaryFacts({ sec, list, today }) {
  const by = Object.fromEntries(((sec && sec.companies) || []).map((c) => [c.name, c])), out = [], skipped = [];
  for (const it of list.items || []) {
    const c = by[it.company], b = c && c.backlog, r = c && c.revenue;
    if (!(b && b.value > 0 && r && r.value > 0)) { skipped.push({ company: it.company, why: "carnet ou chiffre d'affaires absent" }); continue; }
    const filed = day(b.filed) || day(b.end);
    if (!filed || (Date.parse(today) - Date.parse(filed)) / 864e5 > 400) { skipped.push({ company: it.company, why: "carnet trop ancien" }); continue; }
    const months = Math.round((b.value / r.value) * 12 * 10) / 10, g = slug(it.company);
    out.push({
      id: `p-${g}-rpo`, keys: it.keys, kind: "sold", value: months, disp: `≈ ${Math.round(months)} mois`, dir: it.dir, auto: true, primary: true, group: g,
      as_of: filed, hold_until: addDays(filed, list.hold_days || 100),
      l: `${it.l} (${(b.value / 1e9).toFixed(1).replace(".", ",")} Md$ ÷ ${(r.value / 1e9).toFixed(1).replace(".", ",")} Md$)`, l_en: `${it.l_en} ($${(b.value / 1e9).toFixed(1)}bn / $${(r.value / 1e9).toFixed(1)}bn)`,
      src: `${b.form} ${it.company}, déposé le ${frDate(filed)}`, src_en: `${b.form} ${it.company}, filed ${enDate(filed)}`, u: b.url,
    });
  }
  return { facts: out, skipped };
}
