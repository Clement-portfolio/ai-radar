// Hors ligne : un domaine « neuf » (watchlist + flux + SEC, rien d'autre) est lu par tout le code commun sans une ligne propre à l'Espace.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import assert from "node:assert/strict";
import { loadPacks, mergeWatchlist, mergeRss, domainsConfig, dataFile, readWatchlistBase } from "./packs.mjs";
import { buildDomaines } from "../domaines.mjs";
import { buildActeursDomaine, acteursList } from "./acteurs.mjs";
import { collectLive } from "./live.mjs";
import { collectInsiders } from "./insiders.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "packs-"));
const dir = path.join(root, "robotique"); fs.mkdirSync(dir);
const J = (f, o) => fs.writeFileSync(path.join(dir, f), JSON.stringify(o));
J("domaine.json", { id: "robotics", slug: "robotique", agent_externe: true, label: "Robotique", label_en: "Robotics", intro: "Robots humanoïdes et industriels.", intro_en: "Humanoid and industrial robots.", sources: ["The Robot Report"], pattern: "\\b(humanoids?|robotics?)\\b" });
J("watchlist.json", { groups: [{ id: "robotics-humanoides", name: "Robotique · Humanoïdes", name_en: "Robotics · Humanoids", domain: "robotics", scope: "Humanoïdes", q: ["humanoid robot"], cos: [
  { n: "Figure AI", c: "US", k: "k", d: "Robots humanoïdes", d_en: "Humanoid robots", ac: 1 }, { n: "Unitree", c: "CN", k: "e", d: "Robots quadrupèdes et humanoïdes", d_en: "Quadruped and humanoid robots", ac: 1 }] }] });
J("flux-rss.json", { rss: [{ name: "The Robot Report", url: "https://www.therobotreport.com/feed/", tier: "press", hint: "US", filter: true, strict_ai: true, domain: "robotics" }] });
J("sec.json", { companies: [{ name: "Symbotic", cik: "1837240", fm: "logis" }] });

const packs = loadPacks(root);
assert.equal(packs.length, 1); const pk = packs[0];
assert.equal(dataFile(pk, "acteurs"), "acteurs-robotique.json"); assert.equal(dataFile(pk, "live"), "live-robotique.json");
const wl = mergeWatchlist(readWatchlistBase(), packs);
assert.ok(wl.groups.some((g) => g.id === "robotics-humanoides") && wl.groups.length > 1);
assert.ok(mergeRss({ rss: [] }, packs).rss[0].domain === "robotics");
// classement : l'article est reconnu par la regex et par la watchlist du domaine
const now = Date.parse("2026-12-31T12:00:00Z");
const items = [{ id: "a", ts: "2026-12-30T10:00:00Z", title: "Figure AI raises funds", orig: "Figure AI raises funds", source: "X" }, { id: "b", ts: "2026-12-30T10:00:00Z", title: "Humanoid robots ship", source: "X" }, { id: "c", ts: "2026-12-30T10:00:00Z", title: "Chip news", source: "X" }];
const doc = buildDomaines({ cfg: domainsConfig(packs), items, now, watchlist: wl, chains: {} });
assert.deepEqual(doc.domains.map((d) => d.id), ["robotics"]);
assert.equal(doc.domains[0].counts.total, 2, "les deux articles de la robotique, pas l'autre");
assert.equal(doc.domains[0].groups[0].cos.length, 2);
// fiches : liste, construction sans module ni fiche éditoriale
assert.deepEqual(acteursList(wl, "robotics").map((c) => c.id), ["figure-ai", "unitree"]);
const act = buildActeursDomaine({ pack: pk, watchlist: wl, chain: null, sec: null, now });
assert.equal(act.actors.length, 2); assert.equal(act.actors[0].sector, "robotique"); assert.ok(act.actors.every((a) => a.desc && a.pays));
// chiffres en direct : SEC seule, sans module
let calls = 0;
const live = await collectLive({ pack: pk, ua: "t", fetchImpl: async () => { calls++; return { ok: false, status: 500, text: async () => "" }; }, now, sleep: async () => {} });
assert.ok(calls > 0 && live.summary.sec && !live.summary.launches, "SEC lue, aucun module d'Espace");
// insiders : sans personnes, seulement les dépôts
const ins = await collectInsiders({ pack: pk, http: async () => "<rss></rss>", parseFeed: () => [], ua: "t", fetchImpl: async () => ({ ok: false, status: 500 }), now, sleep: async () => {} });
assert.equal(ins.doc.voix.people.length, 0); assert.ok(Array.isArray(ins.doc.depots));
fs.rmSync(root, { recursive: true });
console.log("test-domaine-neuf : OK");
