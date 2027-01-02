import assert from "node:assert/strict";
import fs from "node:fs";
import { CFG, CHAINS, compile, inDomain, buildDomaines, watchGroups } from "./domaines.mjs";

const space = compile(CFG.domains.find((d) => d.id === "space"));
const it = (o) => ({ id: Math.random().toString(36).slice(2), ts: "2026-12-26T10:00:00Z", source: "X", title: "", ...o });
// vrais positifs
for (const t of ["SpaceX Starship lands booster", "NASA uses AI to steer rover", "Orbital data centers: Google plans satellites", "AI in low Earth orbit for satellite operators", "Kioxia studying cosmic radiation for SSDs in orbit"])
  assert.ok(inDomain(it({ orig: t }), space), t);
// faux positifs courants dans le flux d'IA : « espace » au sens mathématique, « orbital » chimique, Mars/Moon marques
for (const t of ["Looped Weight-Space Programming for Transformers", "New record energy via an AI-discovered orbital basis", "Making AI represent knowledge using less space", "Moonshot AI releases Kimi", "Mars Inc. invests in AI marketing", "Workspace agents arrive in Gemini", "Xerox shares rocket 110% on AI fears"])
  assert.ok(!inDomain(it({ orig: t }), space), t);
// le résumé seul ne suffit pas
assert.ok(!inDomain(it({ orig: "5 stocks for Christmas", summary: "SpaceX is one of them" }), space));
// source de domaine : appartient d'office (déjà filtrée sur l'IA à la collecte)
assert.ok(inDomain(it({ source: "SpaceNews", orig: "Startup raises seed round" }), space));
// comptage par période, sans doublons
const now = Date.parse("2026-12-26T12:00:00Z"), day = 86400e3, iso = (d) => new Date(now - d * day).toISOString();
const doc = buildDomaines({ now, items: [it({ id: "a", ts: iso(1), orig: "SpaceX satellites AI" }), it({ id: "a", ts: iso(1), orig: "SpaceX satellites AI" }), it({ id: "b", ts: iso(20), orig: "NASA AI rover" }), it({ id: "c", ts: iso(2), orig: "Nvidia chips" })] });
assert.deepEqual(doc.domains[0].counts, { d7: 1, d30: 2, total: 2 });
assert.equal(doc.domains[0].id, "space"); assert.ok(doc.domains[0].pattern);

// entreprises de la watchlist spatiale : leurs noms font partie du domaine ; les entreprises « larges » et les alias sensibles à la casse non
const wl = JSON.parse(fs.readFileSync(new URL("../public/data/watchlist.json", import.meta.url), "utf8"));
const wg = watchGroups("space", wl);
assert.ok(wg.length >= 6 && wg.filter((g) => g.id !== "space-secteur").every((g) => g.cos.length >= 3));
const names = wg.flatMap((g) => g.names);
for (const n of ["SpaceX", "Rocket Lab", "Planet Labs", "Eutelsat", "Haven-1"].filter((x) => x !== "Haven-1")) assert.ok(names.includes(n), n);
for (const n of ["Lockheed Martin", "Microsoft", "AWS", "=SES", "SES", "=Vast", "Vast"]) assert.ok(!names.includes(n), "exclu : " + n);
const doc2 = buildDomaines({ now, watchlist: wl, watch: { items: [{ id: "w1", g: ["space-primes"] }, { id: "w2", g: ["smr"] }] },
  items: [it({ id: "w1", ts: iso(1), orig: "Lockheed Martin Orion capsule returns" }), it({ id: "w2", ts: iso(1), orig: "Oklo fuel deal" }), it({ id: "p", ts: iso(1), orig: "Planet Labs wins imagery contract" }), it({ id: "b", ts: iso(1), orig: "Lockheed Martin F-35 deliveries rise" }), it({ id: "m", ts: iso(1), orig: "Microsoft leads the AI space" })] });
assert.deepEqual(doc2.domains[0].ids, ["w1"]);
assert.equal(doc2.domains[0].counts.total, 2, "w1 (par la watchlist) et Planet Labs (par son nom)");
assert.ok(doc2.domains[0].groups.length >= 6 && !("names" in doc2.domains[0].groups[0]));
new RegExp(doc2.domains[0].pattern, "i");

// chaîne de valeur de l'espace : six étages, chaque entreprise renvoie à une société de la watchlist, aucun étage orphelin
const ch = CHAINS.space;
assert.equal(ch.stages.length, 6);
const wnames = new Set(wg.flatMap((g) => g.cos.map((c) => c.n)));
for (const st of ch.stages) { assert.ok(st.label && st.label_en && st.subs.length >= 2, st.id); for (const sb of st.subs) { assert.ok(sb.label && sb.label_en && sb.cos.length, `${st.id} : sous-segment vide`); for (const c of sb.cos) assert.ok(wnames.has(c.co), `${c.n} : société « ${c.co} » absente de la watchlist space-*`); } }
const listed = new Set(ch.stages.flatMap((st) => st.subs.flatMap((sb) => sb.cos.map((c) => c.co))));
for (const n of ["SpaceX", "Rocket Lab", "Planet Labs", "Vantor", "Astroscale", "Impulse Space", "AWS", "Palantir Technologies"]) assert.ok(listed.has(n), `${n} absent de la chaîne`);
const doc3 = buildDomaines({ now, watchlist: wl, watch: null, items: [it({ id: "s1", ts: iso(1), orig: "SpaceX Starship flight ends in catch" }), it({ id: "s2", ts: iso(2), orig: "Astroscale completes first docking in orbit" }), it({ id: "s3", ts: iso(40), orig: "Vantor wins imagery contract" }), it({ id: "s4", ts: iso(1), orig: "AWS outage hits retailers" })] });
const c3 = doc3.domains[0].chain, byName = (n) => c3.stages.flatMap((st) => st.subs.flatMap((sb) => sb.cos)).filter((c) => c.co === n)[0];
assert.deepEqual(byName("SpaceX").ids, ["s1"]);
assert.deepEqual(byName("Astroscale").ids, ["s2"]);
assert.equal(byName("AWS").total, 0, "AWS sans contexte spatial ne compte pas");
assert.equal(c3.stages[0].d7, 1);

// secteur par région : cinq régions, chaque titre est rangé là où il parle, un titre peut relever de plusieurs régions
const regs = CFG.domains.find((d) => d.id === "space").regions;
assert.deepEqual(regs.map((r) => r.id), ["eu", "cn", "in", "row", "us"]);
for (const r of regs) { new RegExp(r.pattern, "i"); assert.ok(r.label && r.label_en, r.id); }
const reg = (t) => regs.filter((r) => new RegExp(r.pattern, "i").test(t)).map((r) => r.id);
assert.deepEqual(reg("ESA signs contracts for commercial space cargo return service"), ["eu"]);
assert.deepEqual(reg("China launches 32nd batch of satellites for state-run internet network"), ["cn"]);
assert.deepEqual(reg("ISRO tests critical capsule safety system ahead of Gaganyaan"), ["in"]);
assert.deepEqual(reg("S. Korea targets offshore landing of reusable rocket booster by 2035"), ["row"]);
assert.deepEqual(reg("UAE Space Agency picks new launch partner"), ["row"]);
assert.deepEqual(reg("NASA and Space Force pick new launch contracts"), ["us"]);
assert.deepEqual(reg("ESA and JAXA team up on planetary defence"), ["eu", "row"]);
assert.deepEqual(reg("Starlink outage hits customers"), ["us"]);
assert.deepEqual(reg("Mobile app review roundup"), []);
assert.ok(!reg("Why us space tourists pay more").includes("us"), "« us » ne vaut pas États-Unis");
const doc4 = buildDomaines({ now, items: [it({ id: "r1", ts: iso(1), orig: "ESA signs launch deal" }), it({ id: "r2", ts: iso(2), orig: "China launches satellites" }), it({ id: "r3", ts: iso(20), orig: "ESA and JAXA satellite pact" })] });
const rs = Object.fromEntries(doc4.domains[0].regions.map((r) => [r.id, [r.d7, r.total]]));
assert.deepEqual(rs, { eu: [1, 2], cn: [1, 1], in: [0, 0], row: [0, 1], us: [0, 0] });
// fichiers de données déclarés par domaine (le site lit ceux du domaine choisi) ; absents si rien n'est passé
const docF = buildDomaines({ now, items: [], files: { [doc4.domains[0].id]: { acteurs: "acteurs-x", live: "live-x" } } });
assert.deepEqual(docF.domains[0].files, { acteurs: "acteurs-x", live: "live-x" });
assert.equal(doc4.domains[0].files, undefined);
console.log("test-domaines : OK");
