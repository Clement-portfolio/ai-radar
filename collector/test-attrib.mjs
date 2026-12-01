// Vérifie le retrait des sources dans les titres de piles, et que le code client (public/app.js) reste identique au code serveur.
import fs from "node:fs";
import vm from "node:vm";
import { stripAttribution } from "./attrib.mjs";
let bad = 0;
const eq = (a, b, m) => { if (a !== b) { bad++; console.error(`✗ ${m}\n   attendu : ${b}\n   obtenu  : ${a}`); } };
const CASES = [
  ["SpaceX utilisera les piles à combustible de Bloom pour un datacenter IA au Texas, selon Bloomberg", "SpaceX utilisera les piles à combustible de Bloom pour un datacenter IA au Texas"],
  ["Selon Bloomberg, OpenAI prépare une levée de 40 milliards de dollars", "OpenAI prépare une levée de 40 milliards de dollars"],
  ["OpenAI prépare une levée, d'après les Echos", "OpenAI prépare une levée"],
  ["Nvidia dévoile une puce (Reuters)", "Nvidia dévoile une puce"],
  ["Nvidia dévoile une puce - Reuters", "Nvidia dévoile une puce"],
  ["Bloomberg rapporte que Meta négocie avec Google", "Meta négocie avec Google"],
  ["Meta négocie avec Google, rapporte le Wall Street Journal.", "Meta négocie avec Google."],
  ["Samsung livre HBM4 à Nvidia, selon Yonhap", "Samsung livre HBM4 à Nvidia"],
  ["SpaceX will use Bloom fuel cells for a Texas AI data center, according to Bloomberg", "SpaceX will use Bloom fuel cells for a Texas AI data center"],
  // à ne pas toucher : citation d'une personne, titre sans source
  ["Selon Sam Altman, l'IA va tout changer", "Selon Sam Altman, l'IA va tout changer"],
  ["Rapidus lance sa ligne pilote", "Rapidus lance sa ligne pilote"],
  ["Bloomberg Law lance un outil d'IA", "Bloomberg Law lance un outil d'IA"],
];
for (const [i, o] of CASES) eq(stripAttribution(i), o, i);
// le bloc client doit se comporter comme le bloc serveur
const app = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const m = app.match(/\/\*ATTRIB-START\*\/([\s\S]*?)\/\*ATTRIB-END\*\//);
if (!m) { bad++; console.error("✗ bloc ATTRIB absent de public/app.js"); }
else {
  const ctx = {}; vm.createContext(ctx); vm.runInContext(m[1] + "\nthis.f=stripAttribution;", ctx);
  for (const [i] of CASES) eq(ctx.f(i), stripAttribution(i), "client ≠ serveur : " + i);
  const srv = fs.readFileSync(new URL("./attrib.mjs", import.meta.url), "utf8").match(/\/\*ATTRIB-START\*\/([\s\S]*?)\/\*ATTRIB-END\*\//)[1];
  eq(m[1], srv, "le bloc client doit être identique au bloc serveur");
}
console.log(bad ? `test-attrib : ${bad} échec(s)` : `test-attrib : OK (${CASES.length} cas)`);
process.exit(bad ? 1 : 0);
