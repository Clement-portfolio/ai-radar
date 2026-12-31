// Hors ligne : lecture des dates, seuils, détection des chiffres périmés, et contrôle du vrai chain-espace.json.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { parseAsOf, figures, problems, staleFigures } from "./figures.mjs";
let ko = 0; const t = (c, m) => { if (!c) { console.error("✗ " + m); ko++; } };
const D = (y, m, d) => Date.UTC(y, m - 1, d);

t(parseAsOf("2025")?.end === D(2025, 12, 31) && parseAsOf("2025").precision === "year", "année");
t(parseAsOf("oct. 2026")?.end === D(2026, 10, 31), "mois abrégé : fin de mois");
t(parseAsOf("juin 2026")?.end === D(2026, 6, 30), "mois sans point");
t(parseAsOf("25 août 2026")?.end === D(2026, 8, 25), "jour + mois accentué");
t(parseAsOf("7 avr. 2026")?.end === D(2026, 4, 7), "jour + mois abrégé");
t(parseAsOf("2026-12-26")?.end === D(2026, 12, 26), "ISO");
t(parseAsOf("2025–2034") === null && parseAsOf("bientôt") === null && parseAsOf(null) === null, "plages et inconnus → null");

const doc = { as_of: "2026-12-26", fm: { a: { pie: { t: "A", as_of: "2025", src: "S", u: "https://x.org/a" }, rev: { t: "B", as_of: "avr. 2026", src: "S", url: "https://x.org/b" } } }, blocks: [{ subs: [{ figs: [{ v: "1", l: "chiffre sans lien", as_of: "oct. 2026", src: "S" }, { v: "2", l: "projection", as_of: "2025–2034", src: "S", u: "https://x.org/c" }] }] }] };
t(figures(doc).length === 4, "4 blocs sourcés trouvés (racine exclue) : " + figures(doc).length);
const pb = problems(doc);
t(pb.length === 1 && /lien https absent/.test(pb[0]), "un seul problème : le lien manquant — " + JSON.stringify(pb));
const now = D(2026, 12, 27);
const st = staleFigures(doc, now);
t(st.length === 1 && st[0].as_of === "avr. 2026", "seul « avr. 2026 » (241 j) est périmé : " + JSON.stringify(st));
t(staleFigures({ x: { as_of: "janv. 2026", src: "S", u: "https://x.org", max_age_d: 400 } }, now).length === 0, "seuil propre au chiffre");
t(staleFigures({ x: { as_of: "2025", src: "S", u: "https://x.org" } }, D(2027, 6, 1)).length === 0 && staleFigures({ x: { as_of: "2025", src: "S", u: "https://x.org" } }, D(2027, 7, 15)).length === 1, "annuel : 548 j");

const real = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "data", "chain-espace.json"), "utf8"));
const rp = problems(real);
t(rp.length === 0, "chain-espace.json : chiffres sans source, lien ou date lisible → " + rp.slice(0, 5).join(" | "));
t(figures(real).length >= 20, "chain-espace.json : au moins 20 blocs sourcés (" + figures(real).length + ")");
if (ko) { console.error(`test-figures : ${ko} échec(s)`); process.exit(1); }
console.log("test-figures : OK");
