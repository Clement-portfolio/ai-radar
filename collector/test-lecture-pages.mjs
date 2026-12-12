// Tests de la lecture de pages publiques et du fil (hors réseau : fausses pages, fausse réponse de Gemini).
import assert from "node:assert/strict";
import { listingLinks, slugUrls, articleText, collectPages, factsFromPages } from "./lecture-pages.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const list = JSON.parse(fs.readFileSync(path.join(HERE, "listes", "pages-lues.json"), "utf8"));
const TF = list.sources[0], SK = list.sources[1];
const NOW = Date.parse("2026-12-12T12:00:00Z");

// liens d'une page de liste : relatifs ou absolus, dédoublonnés, date lue dans l'adresse
const LIST = `<a href="/presscenter/news/20261210-13349.html">a</a><a href="https://www.trendforce.com/presscenter/news/20261211-13353.html">b</a><a href="/presscenter/news/20261210-13349.html">c</a><a href="/presscenter/news/Semiconductors">d</a>`;
const links = listingLinks(LIST, TF);
assert.deepEqual(links.map((l) => l.day).sort(), ["2026-12-10", "2026-12-11"]); assert.ok(links.every((l) => l.url.startsWith("https://www.trendforce.com/presscenter/news/")));
// pages « slugs » : trimestres récents, du plus récent au plus ancien
assert.deepEqual(slugUrls({ pattern: "https://x/q{q}-{y}/", quarters: 3 }, NOW).map((u) => u.url), ["https://x/q4-2026/", "https://x/q3-2026/", "https://x/q2-2026/"]);
assert.equal(slugUrls({ pattern: "https://x/q{q}-{y}/", quarters: 2 }, Date.parse("2027-01-15T00:00:00Z"))[1].url, "https://x/q4-2026/", "passage d'année");
// le menu du site est écarté : le texte commence au titre
assert.ok(articleText("<html><body><nav>Menu Press Center Home</nav><h1>CoWoS supply stays tight</h1><p>Body here.</p></body></html>", "CoWoS supply stays tight", 100).startsWith("CoWoS supply stays tight"));

// pages
const BODY1 = "TrendForce reports that CoWoS capacity remains short of demand. Advanced packaging utilization at leading foundries stays above 100% in 4Q26, and lead times for substrates reached 30 weeks. ".repeat(4);
const BODY2 = "Smartphone panel shipments fell in the quarter. Nothing else to report here about displays. ".repeat(12) + " 3% lower than last year.";
const art = (title, body) => `<html><head><meta property="og:title" content="${title}"><title>${title} | TrendForce</title></head><body><nav>Menu</nav><h1>${title}</h1><p>29 September 2026</p><p>${body}</p></body></html>`;
const SKPAGE = `<html><head><title>SK hynix Announces 3Q26 Financial Results</title></head><body><nav>Menu</nav><p>SK hynix Announces 3Q26 Financial Results October 28, 2026 ▪ Long-term agreements secured for more than 50% of 2027~2028 production capacity. ` + "Sales of HBM4 expanded and shortages are expected to continue. ".repeat(10) + `</p></body></html>`;
const pagesHttp = (calls = []) => async (u) => {
  calls.push(u);
  if (u.includes("/presscenter/news") && !/\d{8}-/.test(u)) return LIST;
  if (u.endsWith("20261210-13349.html")) return art("CoWoS supply stays tight, says TrendForce", BODY1);
  if (u.endsWith("20261211-13353.html")) return art("Panel shipments fall", BODY2);
  if (u.endsWith("q3-2026-business-results/")) return SKPAGE;
  throw new Error("HTTP 404");
};
const QUOTE1 = "Advanced packaging utilization at leading foundries stays above 100% in 4Q26";
const gen1 = (seen = []) => async (inputs) => { seen.push(inputs); return inputs.flatMap((x) => {
  if (x.source === "TrendForce") return [{ i: x.i, key: "ip", kind: "util", value: 100, label_fr: "utilisation du packaging avancé", label_en: "advanced packaging utilization", quote: QUOTE1 }, { i: x.i, key: "ip", kind: "gap", value: 40, label_fr: "faux", label_en: "fake", quote: "cette phrase n'existe pas dans la page lue par le modèle" }];
  if (/SK hynix/.test(x.source)) return [{ i: x.i, key: "hbm", kind: "flag", flag: "booked", label_fr: "accords long terme sur plus de la moitié de la capacité 2027-2028", label_en: "long-term agreements cover over half of 2027-2028 capacity", quote: "Long-term agreements secured for more than 50% of 2027~2028 production capacity" }];
  return [];
}); };

const calls = [], seenIn = [];
let r = await collectPages({ list, http: pagesHttp(calls), feed: { items: [] }, now: NOW, prev: null, generate: gen1(seenIn), pause: 0 });
assert.ok(calls.filter((u) => u.endsWith("/presscenter/news") || u.endsWith("/Semiconductors")).length === 2 && calls.every((u) => !u.includes("page=3")), "la chaîne s'arrête quand une page ne contient que des liens déjà vus ou quand la page 2 est identique");
assert.equal(r.read, 2, "une page TrendForce utile + la page de résultats SK hynix");
assert.equal(r.filtered, 1, "la page sans mot d'offre est écartée avant Gemini"); assert.equal(r.kept, 2);
assert.equal(seenIn.length, 1, "une seule requête Gemini pour toutes les pages"); assert.equal(seenIn[0].length, 2);
const tf = r.doc.items.find((x) => x.group === "trendforce"), sk = r.doc.items.find((x) => x.group === "skhynix");
assert.equal(tf.facts.length, 1, "la citation inventée est écartée"); assert.equal(tf.ecartes, 1); assert.equal(tf.day, "2026-12-10");
assert.equal(sk.day, "2026-10-28"); assert.equal(sk.primary, true);
assert.ok(JSON.stringify(r.doc).indexOf("Smartphone panel shipments") < 0 && JSON.stringify(r.doc).indexOf("Menu") < 0, "le texte lu n'est jamais conservé");
assert.ok(Object.keys(r.doc.seen).some((u) => u.endsWith("20261211-13353.html")), "la page écartée est mémorisée");

// moins de 6 h plus tard : rien n'est relu ni redemandé
const n0 = calls.length; let r2 = await collectPages({ list, http: pagesHttp(calls), feed: { items: [] }, now: NOW + 3600e3, prev: r.doc, generate: gen1(seenIn), pause: 0 });
assert.equal(calls.length, n0); assert.equal(seenIn.length, 1); assert.equal(r2.doc.items.length, 2);
// plus tard : tout est déjà lu, aucune requête Gemini
r2 = await collectPages({ list, http: pagesHttp(calls), feed: { items: [] }, now: NOW + 8 * 3600e3, prev: r.doc, generate: gen1(seenIn), pause: 0 });
assert.equal(seenIn.length, 1, "aucune relecture d'une page déjà lue"); assert.equal(r2.read, 0);
// Gemini sans réponse : rien n'est marqué lu, reprise au prochain passage
let g = await collectPages({ list, http: pagesHttp(), feed: { items: [] }, now: NOW, prev: null, generate: async () => null, pause: 0 });
assert.match(g.reason, /Gemini sans réponse/); assert.equal(g.doc.items.length, 0); assert.equal(g.doc.last.pages, undefined);
assert.ok(!Object.keys(g.doc.seen).some((u) => u.includes("13349")), "page utile non marquée lue");
// une liste en panne n'arrête pas les autres sources
const flaky = async (u) => { if (u.includes("presscenter")) throw new Error("HTTP 403"); return pagesHttp()(u); };
g = await collectPages({ list, http: flaky, feed: { items: [] }, now: NOW, prev: null, generate: gen1(), pause: 0 });
assert.ok(g.failed >= 1 && g.read === 1, "SK hynix lu malgré l'échec de TrendForce");
// pas de Gemini : lecture reportée
assert.match((await collectPages({ list, http: pagesHttp(), feed: { items: [] }, now: NOW, prev: null, generate: null })).reason, /Gemini indisponible/);

// le fil : titre + résumé, filtre avant Gemini, citation retrouvée dans « titre. résumé »
const FEED = { items: [
  { id: "a1", url: "https://d/1", ts: "2026-12-10T08:00:00Z", source: "Digitimes", title: "TSMC : la capacité CoWoS reste saturée en 2026", summary: "Selon la chaîne d'approvisionnement, la capacité CoWoS est réservée à 100 % jusqu'à la fin 2026." },
  { id: "a2", url: "https://d/2", ts: "2026-12-10T08:00:00Z", source: "CNBC Tech", title: "Jensen Huang fera sa troisième apparition au Congrès", summary: "Nvidia est interrogé 10 jours de suite." },
  { id: "a3", url: "https://d/3", ts: "2026-09-01T08:00:00Z", source: "Digitimes", title: "Pénurie de substrats : 30 semaines", summary: "Ancien article." },
] };
const FQ = "la capacité CoWoS est réservée à 100 % jusqu'à la fin 2026";
const genF = async (inputs) => inputs.length === 1 && /CoWoS/.test(inputs[0].text) ? [{ i: 0, key: "ip", kind: "flag", flag: "booked", label_fr: "capacité CoWoS réservée jusqu'à fin 2026", label_en: "CoWoS capacity booked through end-2026", quote: FQ }] : [];
const f = await collectPages({ list, http: async () => { throw new Error("no"); }, feed: FEED, now: NOW, prev: null, generate: genF, pause: 0 });
assert.equal(f.read, 1, "seul l'article qui parle d'une puce ET d'une tension, avec un chiffre, et récent, est lu"); assert.equal(f.doc.items[0].group, "digitimes"); assert.equal(f.doc.items[0].facts[0].flag, "booked");
assert.ok(f.doc.seen["fil:a2"] && f.doc.seen["fil:a1"], "les articles écartés ou lus sont mémorisés");
const f2 = await collectPages({ list, http: async () => { throw new Error("no"); }, feed: { items: [...FEED.items, { ...FEED.items[0], id: "a9", url: "https://d/9" }] }, now: NOW + 3600e3, prev: f.doc, generate: genF, pause: 0 });
assert.equal(f2.read, 0, "le fil n'est lu qu'une fois par jour");

// faits du moteur : le plus récent par source/composant/type, source primaire tenue jusqu'à la prochaine publication
const doc = { items: [
  { id: "o", url: "u1", source: "TrendForce", group: "trendforce", primary: false, day: "2026-09-01", facts: [{ key: "ip", kind: "util", value: 90, label_fr: "ancien", label_en: "old", quote: "q" }] },
  { id: "n", url: "u2", source: "TrendForce", group: "trendforce", primary: false, day: "2026-12-10", facts: [{ key: "ip", kind: "util", value: 100, label_fr: "récent", label_en: "new", quote: "q2" }] },
  sk,
] };
const ff = factsFromPages(doc, { holdDays: 100 });
assert.equal(ff.length, 2); const a = ff.find((x) => x.group === "trendforce"), b = ff.find((x) => x.group === "skhynix");
assert.equal(a.value, 100); assert.equal(a.hold_until, undefined); assert.equal(a.primary, false); assert.equal(a.as_of, "2026-12-10"); assert.equal(a.id, "w-trendforce-ip-util");
assert.equal(b.primary, true); assert.equal(b.hold_until, "2027-02-05"); assert.deepEqual(b.keys, ["hbm"]); assert.equal(b.flag, "booked");
const skOld = { ...sk, id: "old", day: "2026-07-29", facts: [{ key: "hbm", kind: "flag", flag: "bottleneck", label_fr: "ancien", label_en: "old", quote: "q" }] };
assert.equal(factsFromPages({ items: [skOld, sk] }).filter((x) => x.group === "skhynix").length, 1, "un communiqué plus ancien de la même société est ignoré");
assert.deepEqual(factsFromPages(null), []);
console.log("test-lecture-pages OK");
