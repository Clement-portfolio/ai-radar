// Tests des fiches de l'infrastructure : trimestres, fraîcheur, mise à jour automatique (SEC simulée, hors réseau).
import assert from "node:assert/strict";
import { qOfEnd, idxOf, labelOf, dueIdx, staleCharts, updateChain, frDate } from "./chainauto.mjs";

// Cas de test figés : les fichiers de production évoluent automatiquement.
const chain = {"u":{},"fm":{"cool":{"name":"Refroidissement des datacenters","chart":{"t":"Chiffre d'affaires trimestriel","x":["T4 24","T1 25","T2 25","T3 25","T4 25","T1 26","T2 26","T3 26"],"ser":[{"n":"Vertiv","v":[2.3464,2.036,2.6381,2.6758,2.88,2.6495,3.2743,4.3128]},{"n":"nVent","v":[0.7522,0.8093,0.9631,1.054,1.0667,1.242,1.4713,1.5149]},{"n":"Modine","v":[0.6168,0.6472,0.6828,0.7389,0.805,0.9544,0.8741,0.9944]}],"u":"Md$ par trimestre (sociétés entières)","auto":{"sec":{"Vertiv":1674101,"nVent":1720635,"Modine":67347}},"note":"Chiffres des dépôts 10-Q et 10-K de la SEC (données XBRL) ; un trimestre sans publication propre (le quatrième) est calculé par différence avec les neuf mois. Modine clôt son exercice fin mars : ses trimestres sont ramenés au calendrier. Vertiv T3 2026 : + 61 % sur un an, dont environ 6 points d'acquisitions.","srcs":[["Vertiv, 10-Q du T3 2026 (SEC)","https://www.sec.gov/Archives/edgar/data/0001674101/000162828026067893/vrt-20260930.htm"],["nVent, dépôts 10-Q et 10-K (SEC)","https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1720635&type=10-Q&dateb=&owner=include&count=10"],["Modine, dépôts 10-Q et 10-K (SEC)","https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=67347&type=10-Q&dateb=&owner=include&count=10"]]},"pie":{"m":"T3 2026 · sociétés entières, le refroidissement n'en est qu'une partie","items":[{"n":"Vertiv","v":4.3128},{"n":"nVent","v":1.5149},{"n":"Modine","v":0.9944}],"src":"SEC (10-Q de Vertiv, nVent et Modine)","u":"https://www.sec.gov/Archives/edgar/data/0001674101/000162828026067893/vrt-20260930.htm"}},"dc":{"name":"Datacenters : qui investit","chart":{"t":"Dépenses d'investissement trimestrielles","x":["T4 24","T1 25","T2 25","T3 25","T4 25","T1 26","T2 26","T3 26"],"ser":[{"n":"Amazon","v":[27.8,25,32.2,35.1,39.5,44.2,54.2,77.3]},{"n":"Alphabet","v":[14.3,17.2,22.4,24,27.9,35.7,44.9,51.4]},{"n":"Microsoft","v":[15.8,16.7,17.1,19.4,29.9,30.9,35.8,39.4]},{"n":"Meta","v":[14.4,12.9,16.5,18.8,21.4,19,30.1,33.9]}],"u":"Md$ par trimestre (capex, pas chiffre d'affaires)","auto":{"from":{"curve":"capex","map":{"Amazon":"Amazon","Alphabet":"Alphabet","Microsoft":"Microsoft","Meta":"Meta"}}},"note":"Le « marché » des datacenters est la dépense de ses clients : ce graphique montre donc l'investissement, non un chiffre d'affaires. Trimestres calendaires ; Microsoft décalé de son exercice (T1 2027 = T3 2026). Les quatre ensemble : 72 Md$ au T4 2024, 202 Md$ au T3 2026.","srcs":[["Walnut Invest, capex IA (SEC)","https://walnutinvest.com/stats/ai-capex-statistics"]]},"pie":{"m":"T3 2026 · ≈ 202 Md$ de dépenses d'investissement sur le trimestre","items":[{"n":"Amazon","v":77.3},{"n":"Alphabet","v":51.4},{"n":"Microsoft","v":39.4},{"n":"Meta","v":33.9}],"src":"Walnut Invest (dépôts SEC 10-Q et 10-K)","u":"https://walnutinvest.com/stats/ai-capex-statistics"}},"tsmc":{"name":"Fonderie","chart":{"x":["T3 26"],"lag":50}}}};
const series = {"curves":[{"id":"capex","url":"https://www.sec.gov/edgar/search/","series":[{"name":"Microsoft","points":[{"d":"2024-12-31","v":15.8},{"d":"2025-03-31","v":16.7},{"d":"2025-06-30","v":17.1},{"d":"2025-09-30","v":19.4},{"d":"2025-12-31","v":29.9},{"d":"2026-03-31","v":30.9},{"d":"2026-06-30","v":35.8},{"d":"2026-09-30","v":39.4}]},{"name":"Alphabet","points":[{"d":"2024-12-31","v":14.3},{"d":"2025-03-31","v":17.2},{"d":"2025-06-30","v":22.4},{"d":"2025-09-30","v":24},{"d":"2025-12-31","v":27.9},{"d":"2026-03-31","v":35.7},{"d":"2026-06-30","v":44.9},{"d":"2026-09-30","v":51.4}]},{"name":"Amazon","points":[{"d":"2024-12-31","v":27.8},{"d":"2025-03-31","v":25},{"d":"2025-06-30","v":32.2},{"d":"2025-09-30","v":35.1},{"d":"2025-12-31","v":39.5},{"d":"2026-03-31","v":44.2},{"d":"2026-06-30","v":54.2},{"d":"2026-09-30","v":77.3}]},{"name":"Meta","points":[{"d":"2024-12-31","v":14.4},{"d":"2025-03-31","v":12.9},{"d":"2025-06-30","v":16.5},{"d":"2025-09-30","v":18.8},{"d":"2025-12-31","v":21.4},{"d":"2026-03-31","v":19},{"d":"2026-06-30","v":30.1},{"d":"2026-09-30","v":33.9}]}]}]};
const L = (e) => labelOf(qOfEnd(e));

// fin de période → trimestre calendaire (exercices décalés rattachés au trimestre précédent)
assert.equal(L("2024-10-27"), "T3 24"); assert.equal(L("2025-08-02"), "T2 25"); assert.equal(L("2026-01-31"), "T4 25");
assert.equal(L("2026-09-30"), "T3 26"); assert.equal(L("2025-12-28"), "T4 25"); assert.equal(L("2026-03-31"), "T1 26");
assert.equal(frDate("2026-11-04"), "4 nov. 2026");
// trimestre attendu : fin du trimestre + délai
assert.equal(labelOf(dueIdx(Date.parse("2026-11-18T12:00:00Z"), 50)), "T2 26");
assert.equal(labelOf(dueIdx(Date.parse("2026-11-20T12:00:00Z"), 50)), "T3 26");
assert.equal(labelOf(dueIdx(Date.parse("2026-11-20T12:00:00Z"), 75)), "T2 26");
// fraîcheur sur les vraies fiches (les graphiques ayant été mis à jour, rien n'est en retard fin novembre 2026 ; la fiche fonderie l'est fin février 2027)
assert.deepEqual(staleCharts(chain, Date.parse("2026-11-20T12:00:00Z")).map((s) => s.key), []);
const st = staleCharts(chain, Date.parse("2027-02-20T12:00:00Z"));
assert.ok(st.some((s) => s.key === "tsmc" && s.last === "T3 26" && s.due === "T4 26"), "fonderie en retard le 20 févr. 2027");
assert.ok(!staleCharts(chain, Date.parse("2027-01-20T12:00:00Z")).some((s) => s.key === "tsmc"), "fonderie à jour en janvier 2027");

// SEC simulée : trimestres de Vertiv, nVent et Modine, avec un nouveau T4 26
const cool = chain.fm.cool.chart;
const stub = (extra, mutate) => async (url) => {
  const m = /CIK(\d+)\/us-gaap\/(\w+)\.json/.exec(String(url));
  const byCik = { "0001674101": "Vertiv", "0001720635": "nVent", "0000067347": "Modine" };
  const name = m && byCik[m[1]];
  if (!name || m[2] !== "RevenueFromContractWithCustomerExcludingAssessedTax") return { ok: false, status: 404, text: async () => "{}" };
  const s = cool.ser.find((x) => x.n === name);
  const ends = ["2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"];
  const rows = s.v.slice(1).map((v, i) => ({ end: ends[i], val: Math.round(v * 1e9) }));
  if (extra) rows.push({ end: "2026-12-31", val: Math.round(s.v[7] * 1.1 * 1e9) });
  if (mutate) mutate(name, rows);
  const facts = rows.map((r) => { const d = new Date(Date.parse(r.end) - 89 * 86400000).toISOString().slice(0, 10); return { start: d, end: r.end, val: r.val, form: "10-Q", filed: r.end === "2026-12-31" ? "2027-02-12" : "2026-10-30", accn: "x" }; });
  return { ok: true, status: 200, text: async () => JSON.stringify({ units: { USD: facts } }) };
};
const base = { chain, series, ua: "t", sleep: async () => {}, now: Date.parse("2027-02-20T12:00:00Z") };
let r = await updateChain({ ...base, fetchImpl: stub(true) });
assert.deepEqual(r.changes, [{ key: "cool", added: ["T4 26"] }]);
const c2 = r.chain.fm.cool;
assert.equal(c2.chart.x.join(), "T1 25,T2 25,T3 25,T4 25,T1 26,T2 26,T3 26,T4 26", "fenêtre glissée d'un trimestre");
assert.equal(c2.chart.ser[0].v.length, 8); assert.equal(c2.chart.ser[0].v[7], Math.round(cool.ser[0].v[7] * 1.1 * 1e4) / 1e4);
assert.equal(c2.pie.items[0].v, c2.chart.ser[0].v[7], "camembert = dernier point");
assert.ok(c2.pie.m.startsWith("T4 2026"), "libellé du camembert : " + c2.pie.m);
assert.equal(c2.chart.as_of, "12 févr. 2027"); assert.equal(chain.fm.cool.chart.x[7], "T3 26", "entrée non modifiée");
// pas de nouveau trimestre publié : rien ne change
r = await updateChain({ ...base, fetchImpl: stub(false) });
// Aucun trimestre ajouté : seule la preuve du camembert (valeurs confirmées par la SEC) est inscrite.
assert.deepEqual(r.changes, [{ key: "cool", added: [] }]);
assert.equal(r.chain.fm.cool.pie.projection_verified, true, "camembert confirmé par la SEC");
assert.equal(r.chain.fm.cool.chart.x.join(), chain.fm.cool.chart.x.join(), "aucun trimestre ajouté");
// trimestre suivant trop récent et camembert déjà confirmé : on ne cherche même pas
const verified = JSON.parse(JSON.stringify(chain)); verified.fm.cool.pie.projection_verified = true;
r = await updateChain({ ...base, chain: verified, now: Date.parse("2027-01-05T00:00:00Z"), fetchImpl: async () => { throw new Error("pas d'appel réseau attendu"); } });
assert.ok(r.skipped.some((s) => s.key === "cool" && /trop récent/.test(s.reason)));
// contrôle : un trimestre déjà affiché qui ne correspond plus à la SEC bloque la mise à jour
r = await updateChain({ ...base, fetchImpl: stub(true, (n, rows) => { if (n === "Vertiv") rows[6].val *= 1.2; }) });
// (seule la date de tentative est inscrite : ni trimestre ajouté, ni camembert confirmé)
assert.ok(r.changes.every((c) => c.added.length === 0), JSON.stringify(r.changes)); assert.notEqual(r.chain.fm.cool.pie.projection_verified, true);
assert.ok(r.skipped.some((s) => s.key === "cool" && /≠ SEC/.test(s.reason)), JSON.stringify(r.skipped));
// contrôle : une valeur aberrante (× 5) est refusée
r = await updateChain({ ...base, fetchImpl: stub(true, (n, rows) => { if (n === "Modine") rows[7].val *= 5; }) });
assert.ok(r.changes.every((c) => c.added.length === 0), JSON.stringify(r.changes)); assert.notEqual(r.chain.fm.cool.pie.projection_verified, true);
assert.ok(r.skipped.some((s) => /plage plausible/.test(s.reason)));
// sans identifiant SEC : jamais d'appel, jamais de changement
r = await updateChain({ ...base, ua: null, fetchImpl: async () => { throw new Error("non"); } });
assert.equal(r.changes.length, 0);

// fiche alimentée par la courbe capex : identique aujourd'hui, puis nouveau trimestre dans la courbe
// (la fiche ne suit la courbe que si celle-ci est vérifiée par la SEC : auto, unité, date de contrôle, aucune erreur)
Object.assign(series.curves.find((c) => c.id === "capex"), { auto: true, unit: "milliards de dollars", checked_at: "2026-11-17T00:00:00Z" });
r = await updateChain({ chain, series, now: Date.parse("2026-11-18T00:00:00Z") });
assert.ok(!r.changes.some((c) => c.key === "dc" && c.added.length), "capex déjà synchronisé (aucun trimestre ajouté)");
const s2 = JSON.parse(JSON.stringify(series)), cx = s2.curves.find((c) => c.id === "capex");
for (const n of ["Amazon", "Alphabet", "Microsoft", "Meta"]) cx.series.find((s) => s.name === n).points.push({ d: "2026-12-31", v: 80 });
r = await updateChain({ chain, series: s2, now: Date.parse("2027-02-20T00:00:00Z") });
const dc = r.chain.fm.dc;
assert.deepEqual(r.changes, [{ key: "dc", added: ["T4 26"] }]);
assert.equal(dc.chart.x[7], "T4 26"); assert.equal(dc.chart.x[0], "T1 25"); assert.equal(dc.pie.items.find((i) => i.n === "Amazon").v, 80);
assert.ok(dc.pie.m.startsWith("T4 2026") && dc.pie.m.includes("≈ 320 Md$"), dc.pie.m);
assert.match(dc.chart.note, /Md\$ au T1 2025, 320 Md\$ au T4 2026/);
// dates différentes entre sociétés : rien
cx.series.find((s) => s.name === "Meta").points.pop();
r = await updateChain({ chain, series: s2, now: Date.parse("2027-02-20T00:00:00Z") });
assert.equal(r.changes.length, 0);
// courbe non vérifiée (pas de contrôle SEC) : la fiche ne bouge pas, même avec un nouveau trimestre
cx.series.find((s) => s.name === "Meta").points.push({ d: "2026-12-31", v: 80 }); delete cx.checked_at;
r = await updateChain({ chain, series: s2, now: Date.parse("2027-02-20T00:00:00Z") });
assert.ok(!r.changes.some((c) => c.key === "dc") && r.skipped.some((x) => x.key === "dc" && /non vérifiée/.test(x.reason)), JSON.stringify(r));
console.log("test-chainauto : OK");

 
// L'optique suit deux sociétés entières et ne remplace jamais les segments IA/réseau.
const optOnly = { fm: { opt: {"name":"Optique","chart":{"t":"Chiffre d'affaires trimestriel (société entière)","x":["T1 26","T2 26"],"ser":[{"n":"Coherent","v":[1.8,2.046]},{"n":"Lumentum","v":[0.8,1.0063]}],"note":"Lumentum a presque triplé en huit trimestres (+ 199 %).","srcs":[]},"pie":{"m":"T2 2026 · sociétés entières","items":[{"n":"Coherent","v":2.046},{"n":"Lumentum","v":1.0063}]}} } };
const optStub = async (url) => {
  const m = /CIK(\d+)\/us-gaap\/(\w+)\.json/.exec(String(url));
  const nm = { "0000820318": "Coherent", "0001633978": "Lumentum" }[m?.[1]];
  if (!nm || m[2] !== "RevenueFromContractWithCustomerExcludingAssessedTax") return { ok: false, status: 404, text: async () => "{}" };
  const vals = optOnly.fm.opt.chart.ser.find(s => s.n === nm).v.slice(-2);
  const dates = ["2026-03-31", "2026-06-30", "2026-09-30"];
  const all = [...vals, vals[1] * 1.15];
  return { ok: true, status: 200, text: async () => JSON.stringify({ units: { USD: dates.map((end, i) => ({ start: new Date(Date.parse(end) - 89 * 86400000).toISOString().slice(0, 10), end, val: Math.round(all[i] * 1e9), form: "10-Q", filed: "2026-11-15" })) } }) };
};
const optics = await updateChain({ chain: optOnly, ua: "t", fetchImpl: optStub, sleep: async () => {}, now: Date.parse("2026-12-29") });
assert.deepEqual(optics.changes, [{ key: "opt", added: ["T3 26"] }]);
assert.equal(optics.chain.fm.opt.chart.x.at(-1), "T3 26");
assert.equal(optics.chain.fm.opt.pie.items[0].v, optics.chain.fm.opt.chart.ser[0].v.at(-1));
assert.ok(optics.chain.fm.opt.chart.srcs[0][1].startsWith("https://data.sec.gov/"), "source actualisée");
assert.ok(optics.chain.fm.opt.chart.note.includes("Entre le T3 2024 et le T2 2026"), "ancien commentaire daté");
assert.equal(optOnly.fm.opt.chart.x.at(-1), "T2 26");
console.log("test-chainauto optique : OK");
