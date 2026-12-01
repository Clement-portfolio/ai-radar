// Vérifie la détection Japon / Corée du Sud / Taïwan / Inde et que « Autres » ne sert plus que de reste.
import { paysFromText, paysRule, refineCountry, COUNTRY_LABELS } from "./pays.mjs";
let bad = 0;
const eq = (a, b, m) => { if (a !== b) { bad++; console.error(`✗ ${m} : attendu ${b}, obtenu ${a}`); } };
eq(paysFromText("Rapidus et Chitose Technology Frontier lancent une ligne 2 nm au Japon"), "JP", "Rapidus");
eq(paysFromText("KIMM, institut sud-coréen, développe un robot humanoïde"), "KR", "KIMM");
eq(paysFromText("Samsung et SK hynix accélèrent la HBM4"), "KR", "Samsung/SK hynix");
eq(paysFromText("TSMC augmente ses prix et Foxconn livre des serveurs"), "TW", "TSMC");
eq(paysFromText("Reliance et Nvidia construisent un datacenter en Inde"), "IN", "Inde");
eq(paysFromText("Nvidia annonce de nouvelles puces Blackwell"), null, "texte sans pays");
eq(paysRule("Digitimes : chaîne d'approvisionnement", "digitimes.com") === "TW" || paysRule("x", "digitimes.com") === "TW", true, "Digitimes → Taïwan");
eq(refineCountry("OTHER", "TSMC ouvre une usine"), "TW", "OTHER → TW");
eq(refineCountry("US", "TSMC ouvre une usine"), "US", "US jamais modifié");
eq(refineCountry("CN", "Samsung investit"), "CN", "CN jamais modifié");
for (const c of ["JP", "KR", "TW", "IN", "OTHER"]) eq(typeof COUNTRY_LABELS[c], "string", "label " + c);
console.log(bad ? `test-pays : ${bad} échec(s)` : "test-pays : OK");
process.exit(bad ? 1 : 0);
