// Insiders de l'Espace : lecture des Form 4 (achat/vente sur le marché seulement), nom, rôle, plan 10b5-1, regroupement, et collecte sans réseau.
import assert from "node:assert/strict";
import { parseForm4, personName, collectDepots, collectInsiders, domainTopic, domainStatement } from "./insiders.mjs";
import { loadPacks } from "./packs.mjs";
const PACK = loadPacks().find((p) => p.slug === "espace"), SPACE_PEOPLE = PACK.personnes.people, spaceTopic = domainTopic(PACK), spaceStatement = domainStatement(PACK);

const form4 = (owner, txs, extra = "") => `<?xml version="1.0"?><ownershipDocument><documentType>4</documentType>${extra}<issuer><issuerName>Rocket Lab Corp</issuerName><issuerTradingSymbol>RKLB</issuerTradingSymbol></issuer>
<reportingOwner><reportingOwnerId><rptOwnerName>${owner.name}</rptOwnerName></reportingOwnerId><reportingOwnerRelationship>${owner.rel}</reportingOwnerRelationship></reportingOwner><nonDerivativeTable>${txs.map((t) => `<nonDerivativeTransaction><transactionDate><value>${t.d}</value></transactionDate><transactionCoding><transactionCode>${t.c}</transactionCode></transactionCoding><transactionAmounts><transactionShares><value>${t.s}</value></transactionShares><transactionPricePerShare><value>${t.p}</value></transactionPricePerShare></transactionAmounts><postTransactionAmounts><sharesOwnedFollowingTransaction><value>${t.after ?? 1000}</value></sharesOwnedFollowingTransaction></postTransactionAmounts></nonDerivativeTransaction>`).join("")}</nonDerivativeTable></ownershipDocument>`;

assert.equal(personName("Ricupati Agostino"), "Agostino Ricupati");
assert.equal(personName("SPICE ADAM C"), "Adam C Spice");
assert.equal(personName("Ponder L Barbee IV"), "L Barbee Ponder IV");
assert.equal(personName("Smith John Jr."), "John Smith Jr.");
assert.equal(personName("Raymond John w"), "John W Raymond");

// ventes du même jour regroupées, prix moyen pondéré ; attribution (A) et retenue d'impôt (F) ignorées
const xml = form4({ name: "Spice Adam C.", rel: "<isOfficer>true</isOfficer><officerTitle>Chief Financial Officer</officerTitle>" }, [
  { d: "2026-12-01", c: "S", s: 100, p: 50 }, { d: "2026-12-01", c: "S", s: 300, p: 60 }, { d: "2026-12-01", c: "A", s: 999, p: 0 }, { d: "2026-12-02", c: "F", s: 5, p: 55 }, { d: "2026-12-03", c: "P", s: 10, p: 40 },
], "<aff10b5One>1</aff10b5One>");
const rows = parseForm4(xml, { accession: "0001234567-26-000001", company: "Rocket Lab", url: "https://x" });
assert.equal(rows.length, 2);
const sale = rows.find((r) => r.side === "vente"), buy = rows.find((r) => r.side === "achat");
assert.deepEqual([sale.shares, sale.price, sale.value, sale.plan, sale.who, sale.role, sale.company], [400, 57.5, 23000, true, "Adam C. Spice", "Chief Financial Officer", "Rocket Lab"]);
assert.deepEqual([buy.shares, buy.price, buy.plan], [10, 40, true]);
assert.equal(new Set(rows.map((r) => r.id)).size, 2, "identifiants uniques par dépôt, sens et jour");
// rôles de repli
assert.equal(parseForm4(form4({ name: "Doe Jane", rel: "<isDirector>true</isDirector>" }, [{ d: "2026-12-01", c: "S", s: 1, p: 1 }]))[0].role, "Administrateur");
assert.equal(parseForm4(form4({ name: "Doe Jane", rel: "<isTenPercentOwner>1</isTenPercentOwner>" }, [{ d: "2026-12-01", c: "S", s: 1, p: 1 }]))[0].role, "Actionnaire de plus de 10 %");
// rien d'exploitable → aucune ligne ; autre type de formulaire → aucune ligne
assert.deepEqual(parseForm4(form4({ name: "A B", rel: "" }, [{ d: "2026-12-01", c: "A", s: 5, p: 0 }])), []);
assert.deepEqual(parseForm4(xml.replace("<documentType>4</documentType>", "<documentType>3</documentType>")), []);

// collecte sans réseau : un dépôt lu, un échec par société tolérée, un dépôt déjà lu n'est pas relu
const now = Date.parse("2026-12-30T12:00:00Z");
let calls = [];
const fetchImpl = async (url) => {
  calls.push(url);
  if (url.includes("CIK0000000001")) return { ok: true, text: async () => JSON.stringify({ filings: { recent: { form: ["4", "4", "8-K"], filingDate: ["2026-12-01", "2026-08-01", "2026-12-02"], accessionNumber: ["0000000001-26-000001", "0000000001-26-000002", "0000000001-26-000003"], primaryDocument: ["xslF345X06/a.xml", "xslF345X06/b.xml", "c.htm"] } } }) };
  if (url.includes("CIK0000000002")) return { ok: false, status: 503, text: async () => "" };
  if (url.endsWith("/a.xml")) return { ok: true, text: async () => xml };
  throw new Error("URL inattendue " + url);
};
const comps = [{ name: "Alpha", cik: 1 }, { name: "Beta", cik: 2 }];
const r1 = await collectDepots({ fetchImpl, companies: comps, now, sleep: async () => {} });
assert.equal(r1.summary.failed, 1);
assert.equal(r1.rows.filter((r) => !r.none).length, 2, "le dépôt de plus de 90 jours n'est pas lu");
assert.ok(r1.rows.every((r) => r.ts >= "2026-10-01"));
assert.ok(r1.rows[0].url.includes("/data/1/000000000126000001/"), "lien vers le dépôt SEC");
calls = [];
const r2 = await collectDepots({ fetchImpl, companies: comps, now, prev: r1.rows, sleep: async () => {} });
assert.ok(!calls.some((u) => u.endsWith("/a.xml")), "un dépôt déjà lu n'est pas relu");
assert.equal(r2.rows.filter((r) => !r.none).length, 2);
// tout en échec → la raison est donnée
assert.match((await collectDepots({ fetchImpl: async () => ({ ok: false, status: 500 }), companies: comps, now, sleep: async () => {} })).summary.reason, /échec/);

// déclarations : seuls les titres qui parlent d'espace passent
assert.ok(spaceTopic(null, "Musk says Starship will fly again in January") && !spaceTopic(null, "Musk comments on the election"));
const BZ = SPACE_PEOPLE.find((p) => p.id === "jeff-bezos").re, MU = SPACE_PEOPLE.find((p) => p.id === "elon-musk").re;
assert.ok(spaceStatement("Elon Musk says Starship will reach orbit this year", MU));
assert.ok(!spaceStatement("Elon Musk Praises Jeff Bezos After Blue Origin Reveal", BZ), "un autre dirigeant parle de lui");
assert.ok(spaceStatement("Bezos says Blue Moon will land in 2026", BZ));
assert.ok(!spaceStatement("Early Signals, 2021: Elon Musk Spoke Weeks Before Launch", MU), "article d'archive");
assert.ok(SPACE_PEOPLE.every((p) => p.id && p.n && p.role && p.re && p.q && p.cat));
assert.equal(new Set(SPACE_PEOPLE.map((p) => p.id)).size, SPACE_PEOPLE.length);
const feed = `<rss><channel><item><title>Isaacman says NASA will return to the Moon in 2028 - SpaceNews</title><link>https://example.com/a</link><pubDate>Mon, 29 Dec 2026 10:00:00 GMT</pubDate><source url="https://spacenews.com">SpaceNews</source></item><item><title>Isaacman on the budget fight - Politico</title><link>https://example.com/b</link><pubDate>Mon, 29 Dec 2026 11:00:00 GMT</pubDate><source url="https://politico.com">Politico</source></item></channel></rss>`;
const out = await collectInsiders({ pack: PACK, http: async () => feed, parseFeed: (x) => [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => ({ title: (/<title>(.*?)<\/title>/.exec(m[1]) || [])[1], url: (/<link>(.*?)<\/link>/.exec(m[1]) || [])[1], ts: new Date((/<pubDate>(.*?)<\/pubDate>/.exec(m[1]) || [])[1]).toISOString(), source: (/<source[^>]*>(.*?)<\/source>/.exec(m[1]) || [])[1] })), fetchImpl, now, sleep: async () => {}, pauseMs: 0 }).catch((e) => ({ err: e }));
assert.ok(!out.err, out.err && out.err.message);
assert.equal(out.doc.v, 1);
assert.ok(Array.isArray(out.doc.voix.people) && Array.isArray(out.doc.depots) && out.doc.depots_days === 90);
const isa = out.doc.voix.people.find((p) => p.id === "jared-isaacman");
assert.ok(isa.items.every((i) => /Moon/.test(i.title)), "le titre hors espace est écarté");
console.log("test-insiders OK");
