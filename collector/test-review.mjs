// Tests hors ligne de la revue hebdomadaire et de l'application des propositions.
import assert from "node:assert/strict";
import fs from "node:fs";
import { flatten, pickArticles, validate, applyProposals, renderIssue, parseCommand, dec, review, fmt, flattenPoints, validatePoints } from "./review.mjs";
import { fmtSeries } from "./evolution.mjs";

const mkFiles = () => ({
  market: { as_of: "9 nov. 2026", tiles: [{ label: "Run-rate Anthropic", value: "> 65 Md$", sub: "fin juillet 2026", src: "Old", u: "https://old.example/a" }],
    capex_us: [{ name: "Amazon", low: 220, high: 220, as_of: "30 oct. 2026", note: "Guidance maintenue", source: "HL", url: "https://hl.example/x" }], capex_cn: [],
    revenue: [{ name: "OpenAI", country: "US", num: 70, value: "≈ 70", as_of: "29 sept. 2026", confidence: "moyenne", note: "Run-rate proche de 70 Md$", source: "Axios", url: "https://axios.example/a" }], actors: [{ name: "Nvidia", country: "US", role: "Puces", note: "Plus de 60 %", src: "AJ", u: "https://aj.example/n" }] },
  layers: { as_of: "9 nov. 2026", layers: [{ id: "apps", name: "Applications", tension: 4, key_stat: "Run-rate cumulé ≈ 105 Md$", note: "Note", sources: [{ t: "S", u: "https://s.example/1" }] }] },
});
const feed = [
  { id: "a1", title: "OpenAI run-rate reaches 80 billion dollars", summary: "OpenAI annualized revenue hit $80B, up from 70B", source: "Reuters", url: "https://reuters.example/oa", ts: "2026-11-15T10:00:00Z", importance: 3 },
  { id: "a2", title: "Amazon raises 2026 capex to 230 billion", summary: "Amazon now guides $230B", source: "CNBC", url: "https://cnbc.example/amz", ts: "2026-11-14T10:00:00Z", importance: 2 },
  { id: "a3", title: "Vieil article", summary: "x", source: "Z", url: "https://z.example", ts: "2026-09-01T10:00:00Z", importance: 3 },
  { id: "a4", title: "Brouillon", summary: "", source: "Z", url: "https://z.example/b", ts: "2026-11-15T09:00:00Z", importance: 3, pending: true },
  { id: "a5", title: "Mineur", summary: "x", source: "Z", url: "https://z.example/c", ts: "2026-11-15T08:00:00Z", importance: 1 },
];
const now = Date.parse("2026-11-16T12:00:00Z");
const files = mkFiles(), items = flatten(files);
assert.deepEqual(items.map((x) => x.k), ["tiles:0", "capex_us:0", "revenue:0", "actors:0", "layers:0"]);
const arts = pickArticles(feed, now);
assert.deepEqual(arts.map((a) => a.id), ["a1", "a2"], "récents, importants, classés par IA seulement");

const good = [
  { k: "revenue:0", changes: [{ field: "num", value: "80" }, { field: "value", value: "≈ 80" }, { field: "note", value: "Run-rate proche de 80 Md$" }], sources: [1], reason: "Nouveau run-rate." },
  { k: "capex_us:0", changes: [{ field: "low", value: "230" }, { field: "high", value: "230" }], sources: [2], reason: "Guidance relevée." },
];
let v = validate(good, items, arts);
assert.equal(v.length, 2); assert.equal(v[0].label, "Marché › Revenus › OpenAI"); assert.equal(v[0].changes.find((c) => c.field === "num").new, 80);
// rejets : chiffre inventé, élément inconnu, champ interdit, pas de changement, sans source, low > high, nombre en lettres
const bad = [
  { k: "revenue:0", changes: [{ field: "num", value: "95" }], sources: [1], reason: "inventé" },
  { k: "inconnu:9", changes: [{ field: "note", value: "x" }], sources: [1], reason: "" },
  { k: "layers:0", changes: [{ field: "tension", value: "9" }], sources: [1], reason: "éditorial" },
  { k: "actors:0", changes: [{ field: "note", value: "Plus de 60 %" }], sources: [1], reason: "identique" },
  { k: "tiles:0", changes: [{ field: "value", value: "> 66 Md$" }], sources: [], reason: "sans source" },
  { k: "capex_us:0", changes: [{ field: "low", value: "230" }, { field: "high", value: "220" }], sources: [2], reason: "ordre" },
  { k: "revenue:0", changes: [{ field: "num", value: "quatre-vingts" }], sources: [1], reason: "lettres" },
];
assert.equal(validate(bad, items, arts).length, 0);
// hors sujet : une description remplacée par un autre chiffre (cas réel de la première revue)
const offTopic = [{ k: "tiles:0", changes: [{ field: "sub", value: "financement circulaire de 80 Md$ (FMI)" }], sources: [1], reason: "hors sujet" }];
assert.equal(validate(offTopic, items, arts).length, 0, "changement de sujet rejeté");
assert.equal(validate([{ k: "tiles:0", changes: [{ field: "sub", value: "fin octobre 2026, annualisé à 80 Md$" }], sources: [1], reason: "ok" }], items, arts).length, 0, "aucun mot commun : rejeté");
assert.equal(validate([{ k: "tiles:0", changes: [{ field: "sub", value: "run-rate annualisé à 80 Md$" }], sources: [1], reason: "ok" }], items, arts).length, 1, "même sujet : accepté");
assert.equal(validate("pas un tableau", items, arts).length, 0);

// application
const p = renderIssue(v, "2026-11-16"); const payload = dec(p.match(/<!--radar-proposals:([A-Za-z0-9+/=]+)-->/)[1]);
assert.deepEqual(payload, JSON.parse(JSON.stringify(v))); assert.match(p, /\/appliquer tout/); assert.match(p, /### 1\. Marché › Revenus › OpenAI/);
const f1 = mkFiles(); let r = applyProposals(f1, payload, [1], new Date("2026-11-16T10:00:00Z"));
assert.deepEqual(r.applied, [1]); assert.equal(f1.market.revenue[0].num, 80); assert.equal(f1.market.revenue[0].source, "Reuters"); assert.equal(f1.market.revenue[0].url, "https://reuters.example/oa");
assert.equal(f1.market.revenue[0].as_of, "15 nov. 2026"); assert.equal(f1.market.as_of, "16 nov. 2026"); assert.equal(f1.market.capex_us[0].low, 220, "proposition 2 non choisie");
assert.equal(f1.layers.as_of, "9 nov. 2026", "fichier non touché");
// toutes ; et une valeur modifiée entre-temps est ignorée
const f2 = mkFiles(); f2.market.capex_us[0].low = 225; r = applyProposals(f2, payload, null);
assert.deepEqual(r.applied, [1]); assert.equal(r.skipped[0].n, 2); assert.match(r.skipped[0].why, /a changé/); assert.equal(f2.market.capex_us[0].low, 225);
// sources des couches : ajout sans doublon
const lay = [{ k: "layers:0", label: "Infra", changes: [{ field: "key_stat", old: "Run-rate cumulé ≈ 105 Md$", new: "Run-rate cumulé ≈ 110 Md$" }], reason: "", evidence: [{ title: "t", source: "Reuters", url: "https://reuters.example/oa", ts: "2026-11-15T10:00:00Z" }] }];
const f3 = mkFiles(); applyProposals(f3, [...lay, ...lay], null); assert.equal(f3.layers.layers[0].sources.length, 2); assert.equal(f3.layers.layers[0].key_stat, "Run-rate cumulé ≈ 110 Md$");

// commande
assert.deepEqual(parseCommand("/appliquer 1 3"), [1, 3]); assert.equal(parseCommand("/appliquer tout"), "all"); assert.equal(parseCommand("/appliquer"), null); assert.equal(parseCommand("merci"), null);

// revue complète avec un faux modèle ; un appel en échec n'empêche pas les autres
const many = Array.from({ length: 12 }, (_, i) => ({ ...feed[0], id: "m" + i, title: "OpenAI run-rate reaches 80 billion dollars " + i }));
let calls = 0;
const out = await review({ files, feed: [...many, feed[1]], now, generate: async () => (++calls === 2 ? null : good) });
assert.equal(calls, 2); assert.equal(out.failed, 1); assert.ok(out.proposals.length >= 1 && out.proposals.length <= 15);
assert.deepEqual((await review({ files, feed: [feed[0]], now, generate: async () => good })).proposals, [], "trop peu d'articles : aucune proposition");
// mise en forme identique à celle des fichiers saisis à la main (différences Git minimales)
for (const f of ["market", "layers"]) {
  const txt = fs.readFileSync(new URL(`../public/data/${f}.json`, import.meta.url), "utf8");
  assert.equal(fmt(JSON.parse(txt), /\}\]\}\s*$/.test(txt)), txt, f + ".json : format préservé");
}

// ── points des courbes semi-automatiques
const mkSeries = () => ({ as_of: "9 nov. 2026", curves: [
  { id: "runrate", auto: false, title: "Revenu annualisé", unit: "milliards de dollars (run rate)", series: [{ name: "OpenAI", points: [{ d: "2026-02-28", v: 25 }, { d: "2026-08-13", v: 40 }] }, { name: "Anthropic", points: [{ d: "2026-07-31", v: 65 }] }] },
  { id: "traffic", auto: false, title: "Trafic", unit: "% des visites", series: [{ name: "ChatGPT", points: [{ d: "2026-10-31", v: 55.7 }] }] },
  { id: "capex", auto: true, title: "Capex", unit: "Md$", series: [{ name: "Microsoft", points: [{ d: "2026-09-30", v: 39 }] }] },
] });
const sf = mkSeries(), pts = flattenPoints(sf);
assert.deepEqual(pts.map((x) => x.k), ["point:runrate:0", "point:runrate:1", "point:traffic:0"], "seules les courbes semi-automatiques sont révisables");
assert.equal(pts[0].last.v, 40);
const parts = [{ i: 1, title: "OpenAI annualized revenue hits $55 billion", summary: "Run rate of $55B in late October", source: "Bloomberg", url: "https://b.example/oa", ts: "2026-11-10T10:00:00Z" },
  { i: 2, title: "Similarweb: ChatGPT at 54.9% of gen AI web traffic in November", summary: "", source: "Similarweb", url: "https://sw.example", ts: "2026-11-12T10:00:00Z" }];
const okPt = [{ k: "point:runrate:0", date: "2026-10-31", value: "55", sources: [1], reason: "Nouveau run-rate." }, { k: "point:traffic:0", date: "2026-11-12", value: "54,9", sources: [2], reason: "Nouvelle part." }];
const vp = validatePoints(okPt, pts, parts, now);
assert.equal(vp.length, 2); assert.deepEqual(vp[0].point, { d: "2026-10-31", v: 55 }); assert.deepEqual(vp[1].point, { d: "2026-11-12", v: 54.9 }); assert.match(vp[0].label, /OpenAI/);
const badPt = [
  { k: "point:runrate:0", date: "2026-08-01", value: "55", sources: [1], reason: "date antérieure au dernier point" },
  { k: "point:runrate:0", date: "2026-12-31", value: "55", sources: [1], reason: "date dans le futur" },
  { k: "point:runrate:0", date: "2026-10-31", value: "58", sources: [1], reason: "chiffre absent de l'article" },
  { k: "point:runrate:0", date: "2026-10-31", value: "55000", sources: [1], reason: "unité confondue (millions)" },
  { k: "point:runrate:0", date: "2026-10-31", value: "55", sources: [], reason: "sans source" },
  { k: "point:runrate:0", date: "2026-10-31", value: "cinquante-cinq", sources: [1], reason: "en lettres" },
  { k: "point:traffic:0", date: "2026-11-12", value: "154,9", sources: [2], reason: "pourcentage > 100" },
  { k: "point:capex:0", date: "2026-10-31", value: "55", sources: [1], reason: "courbe automatique : non révisable" },
];
assert.equal(validatePoints(badPt, pts, parts, now).length, 0);
assert.equal(validatePoints(okPt, pts, parts, now).length, 2); assert.equal(validatePoints("x", pts, parts, now).length, 0);
assert.equal(validatePoints([okPt[0], okPt[0]], pts, parts, now).length, 1, "une seule proposition par série");
const issue = renderIssue(vp, "2026-11-16"), pl = dec(issue.match(/<!--radar-proposals:([A-Za-z0-9+/=]+)-->/)[1]);
assert.match(issue, /nouveau point/); assert.deepEqual(pl[0].point, { d: "2026-10-31", v: 55 });
const fs1 = { ...mkFiles(), series: mkSeries() }; r = applyProposals(fs1, pl, null, new Date("2026-11-16T10:00:00Z"));
assert.deepEqual(r.applied, [1, 2]); assert.deepEqual(r.touched, ["series"]);
const added = fs1.series.curves[0].series[0].points.at(-1); assert.deepEqual(added, { d: "2026-10-31", v: 55, src: "Bloomberg", url: "https://b.example/oa" }, "le point garde sa source et son lien");
assert.equal(fs1.series.as_of, "16 nov. 2026"); assert.equal(fs1.market.as_of, "9 nov. 2026", "autres fichiers intacts");
// un point plus récent ajouté entre-temps : la proposition est ignorée
const fs2 = { ...mkFiles(), series: mkSeries() }; fs2.series.curves[0].series[0].points.push({ d: "2026-11-01", v: 50 });
r = applyProposals(fs2, pl, [1]); assert.deepEqual(r.applied, []); assert.match(r.skipped[0].why, /plus récent/);
// revue complète : le groupe « séries » fait un appel de plus, en mode « points »
const modes = []; const rv = await review({ files: { ...files, series: mkSeries() }, feed: [...many, feed[1]], now, generate: async (inp) => { modes.push(inp.mode || "page"); return inp.mode === "points" ? [] : good; } });
assert.deepEqual(modes, ["page", "page", "points"]); assert.ok(rv.proposals.length >= 1);
// mise en forme de series.json : identique à celle écrite par le collecteur
const stxt = fs.readFileSync(new URL("../public/data/series.json", import.meta.url), "utf8");
assert.equal(fmtSeries(JSON.parse(stxt)), stxt, "series.json : format préservé");
console.log("Tests revue : OK");

// ── mise à jour automatique : garde-fous
import { autoOk, applyAuto } from "./review.mjs";
{
  const ev2 = [{ title: "a", source: "Reuters", url: "https://reuters.example/a", ts: "2026-11-15T10:00:00Z" }, { title: "b", source: "CNBC", url: "https://cnbc.example/b", ts: "2026-11-15T11:00:00Z" }];
  const ev1 = [ev2[0]], evSec = [{ title: "10-Q", source: "SEC", url: "https://www.sec.gov/x", ts: "2026-11-15T10:00:00Z" }];
  const P = (k, changes, evidence) => ({ k, label: "L " + k, changes, reason: "r", evidence });
  const f = mkFiles();
  const rev = [{ field: "num", old: 70, new: 80 }, { field: "value", old: "≈ 70", new: "≈ 80" }];
  assert.equal(autoOk(P("revenue:0", rev, ev2), f), true, "deux médias distincts : automatique");
  assert.equal(autoOk(P("revenue:0", rev, evSec), f), true, "source officielle : automatique");
  assert.equal(autoOk(P("revenue:0", rev, ev1), f), false, "un seul média : à valider");
  assert.equal(autoOk(P("revenue:0", [{ field: "num", old: 70, new: 700 }], ev2), f), false, "ordre de grandeur invraisemblable (×10)");
  assert.equal(autoOk(P("revenue:0", [{ field: "num", old: 70, new: 20 }], ev2), f), false, "baisse de plus de moitié : à valider");
  assert.equal(autoOk(P("actors:0", [{ field: "note", old: "x", new: "y" }], ev2), f), false, "description : jamais automatique");
  assert.equal(autoOk(P("layers:0", [{ field: "key_stat", old: "a", new: "b" }], ev2), f), false, "couche : jamais automatique");
  assert.equal(autoOk(P("revenue:0", [{ field: "note", old: "Run-rate proche de 70 Md$", new: "Run-rate proche de 80 Md$ " + "x".repeat(120) }], ev2), f), false, "texte qui s'allonge trop");
  // application + journal
  const files = mkFiles(), props = [P("revenue:0", rev, ev2), P("actors:0", [{ field: "note", old: files.market.actors[0].note, new: "Autre" }], ev2)];
  const r = applyAuto({ files, proposals: props, prevLog: { applied: [{ ts: "old", label: "ancien" }] }, now: new Date("2026-11-30T05:30:00Z") });
  assert.equal(files.market.revenue[0].num, 80); assert.equal(files.market.as_of, "30 nov. 2026");
  assert.equal(r.applied.length, 1); assert.equal(r.manual.length, 1); assert.deepEqual(r.touched, ["market"]);
  assert.equal(r.log.applied.length, 2); assert.equal(r.log.applied[0].label, "L revenue:0"); assert.equal(r.log.pending, 1); assert.equal(r.log.last_run, "2026-11-30T05:30:00.000Z");
  // une valeur déjà modifiée entre-temps n'est pas écrasée
  const f2 = mkFiles(); f2.market.revenue[0].num = 75;
  assert.equal(applyAuto({ files: f2, proposals: [P("revenue:0", rev, ev2)] }).applied.length, 0);
  console.log("test-review auto OK");
}

 
// Indicateur VC : seul le nouveau trimestre achevé et cohérent publié par Crunchbase est automatisé.
{
  const files = { ...mkFiles(), indicators: { as_of: "5 oct. 2026", stats: [
    { id: "vc_ai", title: "Capital-risque : la part de l'IA", value: "≈ 64 % du total mondial", sub: "Environ 102 Md$ sur 159 Md$ levés par les start-up dans le monde au T3 2026.", source: "Crunchbase News", url: "https://news.crunchbase.com/old/", as_of: "5 oct. 2026", caveat: "Ancien chiffre : 159 Md$." },
    { id: "debt_2026", title: "Dette levée", value: "225 Md$", sub: "Une donnée SEC." }
  ] } };
  const it = flatten(files).filter(x => x.kind === "indicators");
  assert.deepEqual(it.map(x => x.id), ["vc_ai"], "pas de doublon avec la dette SEC");
  const source = { title: "T4 2026 : 120 Md$ sur 200 Md$ dans l'IA (60 %)", summary: "Capital-risque mondial T4 2026 : 120 Md$ sur 200 Md$ levés par les start-up dans le monde, soit 60 %.", source: "Crunchbase News", url: "https://news.crunchbase.com/new/", ts: "2027-01-12T08:00:00Z" };
  const prop = { k: "indicators:0", changes: [{ field: "value", value: "≈ 60 % du total mondial" }, { field: "sub", value: "120 Md$ sur 200 Md$ levés par les start-up dans le monde au T4 2026." }], sources: [1], reason: "Nouveau trimestre publié." };
  const [p] = validate([prop], it, [source]);
  assert.ok(p && autoOk(p, files), "trimestre complet, source primaire et ratio cohérent");
  const bad = JSON.parse(JSON.stringify(p)); bad.changes[0].new = "≈ 80 % du total mondial";
  assert.equal(autoOk(bad, files), false, "ratio incohérent");
  assert.equal(autoOk({ ...p, evidence: [{ ...p.evidence[0], url: "https://other.example/funding" }] }, files), false, "source secondaire");
  assert.equal(autoOk({ ...p, evidence: [{ ...p.evidence[0], ts: "2026-12-15T08:00:00Z" }] }, files), false, "trimestre non terminé");
  const res = applyAuto({ files, proposals: [p], now: new Date("2027-01-12") });
  assert.equal(res.applied.length, 1); assert.equal(files.indicators.stats[0].value, "≈ 60 % du total mondial");
  assert.equal(files.indicators.stats[0].url, source.url);
  assert.ok(!files.indicators.stats[0].caveat.includes("159 Md$"), "caveat historique non recyclé");
  assert.equal(autoOk(p, files), false, "pas de republication du même trimestre");
  console.log("test-review indicateur VC : OK");
}

// Une série prise en charge par la projection SEC n'est plus modifiée par la revue Gemini.
{
  const series={curves:[{id:"cloud_growth",auto:false,title:"Cloud",unit:"%",series:[{name:"Azure",points:[{d:"2026-09-30",v:48,auto_source:"sec_market_report_azure_yoy",projection_verified:true}]},{name:"OCI",points:[{d:"2026-08-31",v:121}]}]}]};
  assert.deepEqual(flattenPoints(series).map(x=>x.k),["point:cloud_growth:1"]);
  const r=applyProposals({series},[{k:"point:cloud_growth:0",point:{d:"2026-12-31",v:52},evidence:[{source:"Média",url:"https://example.test"}]}]);
  assert.equal(r.applied.length,0);assert.equal(series.curves[0].series[0].points.length,1);
}
