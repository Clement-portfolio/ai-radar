// Test hors ligne : sources et Gemini simulés.
import fs from "node:fs/promises"; import os from "node:os"; import path from "node:path";
import assert from "node:assert/strict";
import { run, parseFeed, canonicalUrl, isHubPage, isSponsored } from "./collect.mjs";

assert.ok(isHubPage({ title: "AI (artificial intelligence) - The Guardian", url: "https://news.google.com/rss/articles/X?oc=5" }) && isHubPage({ title: "Technology", url: "https://ex.com/a" }) && isHubPage({ title: "x", url: "https://www.theguardian.com/technology/artificialintelligenceai" }) && isHubPage({ title: "Page", url: "https://ex.com/topics/ai" }), "pages de rubrique détectées");
assert.ok(!isHubPage({ title: "Nvidia unveils new AI chip", url: "https://www.theguardian.com/technology/2026/nov/20/nvidia-ai-chip" }) && !isHubPage({ title: "AI chip demand surges - Reuters", url: "https://news.google.com/rss/articles/Y" }), "articles conservés");
assert.ok(isSponsored({ title: "Sponsored: A guide to agentic AI" }) && isSponsored({ title: "Sponsorisé : La sécurité" }) && isHubPage({ title: "Sponsored: X", url: "https://example.com/a/b/c" }) && !isSponsored({ title: "Sponsors of the AI summit announce funding" }));
const now = Date.parse("2026-11-09T15:00:00Z");
const rss = `<?xml version="1.0"?><rss><channel>
<item><title><![CDATA[Nvidia unveils new AI chip &amp; HBM4 plan]]></title><link>https://ex.com/a?utm_source=x</link><pubDate>Mon, 09 Nov 2026 12:00:00 GMT</pubDate><description>&lt;p&gt;Big news on GPUs.&lt;/p&gt;</description></item>
<item><title>Recette de cuisine du jour</title><link>https://ex.com/cook</link><pubDate>Mon, 09 Nov 2026 11:00:00 GMT</pubDate></item>
<item><title>Old story about AI</title><link>https://ex.com/old</link><pubDate>Mon, 01 Jan 2026 11:00:00 GMT</pubDate></item>
</channel></rss>`;
const atom = `<feed><entry><title>Paper on LLM scaling</title><link rel="alternate" href="https://arxiv.org/abs/1"/><published>2026-11-09T10:00:00Z</published><summary>We study LLM scaling.</summary></entry></feed>`;
const gn = `<rss><channel><item><title>Nvidia unveils new AI chip and HBM4 plan - Reuters</title><link>https://news.google.com/rss/articles/XYZ</link><pubDate>Mon, 09 Nov 2026 12:05:00 GMT</pubDate><source url="https://reuters.com">Reuters</source></item></channel></rss>`;
let geminiCalls = 0;
const fetchImpl = async (url, init = {}) => {
  const u = String(url); const ok = (body, status = 200) => ({ ok: status < 400, status, text: async () => typeof body === "string" ? body : JSON.stringify(body) });
  if (u.includes("generativelanguage") && u.includes("/models?")) return ok({ models: [{ name: "models/gemini-3.5-flash", supportedGenerationMethods: ["generateContent"] }, { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] }, { name: "models/embedding-001", supportedGenerationMethods: ["embedContent"] }] });
  if (u.includes("generativelanguage")) {
    geminiCalls++;
    if (u.includes("gemini-3.5-flash")) return ok({ error: { message: "model not found" } }, 404);
    const list = JSON.parse(JSON.parse(init.body).contents[0].parts[0].text);
    assert.ok(init.headers["x-goog-api-key"], "clé dans l'en-tête");
    const res = list.map((x) => ({ i: x.i, relevant: !/cuisine/i.test(x.title), title_fr: "FR " + x.title, summary_fr: "Résumé " + x.title, country: /Nvidia/.test(x.title) ? "US" : "OTHER", category: /LLM/.test(x.title) ? "recherche" : "puces", importance: 3, layer: "Puces" }));
    return ok({ candidates: [{ content: { parts: [{ text: JSON.stringify(res) }] } }] });
  }
  if (u.includes("news.google.com")) return ok(gn);
  if (u.includes("arxiv.org")) return ok(atom);
  if (u.includes("gdeltproject")) return ok({ articles: [{ url: "https://cn.example/ai", title: "DeepSeek releases new AI model", seendate: "20261109T130000Z", domain: "cn.example", language: "English", sourcecountry: "China" }] });
  if (u.includes("newsdata.io")) { assert.ok(init.headers["X-ACCESS-KEY"]); return ok({ status: "success", results: [{ link: "https://ae.example/x", title: "Humain expands AI datacenter", description: "d", pubDate: "2026-11-09 09:00:00", source_name: "Gulf News", language: "english" }] }); }
  if (u.includes("hn.algolia")) return ok({ hits: [] });
  if (u.includes("huggingface.co/api")) return ok([{ paper: { id: "2611.1", title: "A paper", summary: "s", upvotes: 99, publishedAt: "2026-11-09T01:00:00Z" } }]);
  if (u.includes("data.sec.gov")) return ok({ filings: { recent: { form: ["8-K", "4"], filingDate: ["2026-11-08", "2026-11-08"], accessionNumber: ["0001-26-1", "0001-26-2"], primaryDocument: ["d.htm", "e.htm"], primaryDocDescription: ["8-K", ""], items: ["2.02,9.01", ""] } } });
  if (u.includes("federalregister")) return ok({ results: [] });
  if (u.endsWith("rss.xml") || u.includes("feed") || u.includes("rss") || u.includes("atom")) return u.includes("openai") ? ok(rss) : ok(`<rss><channel></channel></rss>`);
  return ok("", 404);
};

assert.deepEqual(parseFeed(rss).map((x) => x.title)[0], "Nvidia unveils new AI chip & HBM4 plan");
assert.equal(canonicalUrl("https://www.Ex.com/a/?utm_source=x#f"), "https://ex.com/a");

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "radar-"));
await fs.cp(new URL("../public/data/", import.meta.url), dir, { recursive: true });
await fs.rm(path.join(dir, "state.json"), { force: true }); // test hermétique : indépendant de l'état réel
{ const fp = path.join(dir, "feed.json"); const fd = JSON.parse(await fs.readFile(fp, "utf8")); fd.items = fd.items.slice(0, 20); await fs.writeFile(fp, JSON.stringify(fd)); } // flux réduit : le plafond de 1 500 articles ne fausse pas le test
const before = JSON.parse(await fs.readFile(path.join(dir, "feed.json"), "utf8")).items.length;
const cfgFile = path.join(dir, "src.json");
const cfg = JSON.parse(await fs.readFile(new URL("./listes/flux-rss.json", import.meta.url), "utf8"));
cfg.gdelt.queries = cfg.gdelt.queries.slice(0, 1); cfg.newsdata.countries = ["ae"]; cfg.hackernews.queries = ["AI"]; cfg.edgar.companies = cfg.edgar.companies.slice(0, 1);
cfg.googleNews.editions = cfg.googleNews.editions.slice(0, 1); cfg.googleNews.queries = ["artificial intelligence"]; delete cfg.googleNews.editions[0].queries;
await fs.writeFile(cfgFile, JSON.stringify(cfg));
process.env.GEMINI_MIN_GAP_MS = "1";
const logs = [];
const s = await run({ dataDir: dir, sourcesFile: cfgFile, fetchImpl, now, sleep: async () => {}, env: { ...process.env, GEMINI_API_KEY: "k", NEWSDATA_API_KEY: "n", SEC_USER_AGENT: "test", GEMINI_MIN_GAP_MS: "1" }, log: (m) => logs.push(m) });
const feed = JSON.parse(await fs.readFile(path.join(dir, "feed.json"), "utf8")).items;
console.log(logs.join("\n"));
console.log("ajoutés:", feed.length - before, "| appels Gemini:", geminiCalls, "| modèle:", s.last_run.model);
for (const it of feed.slice(0, 7)) console.log(" -", it.ts.slice(0, 16), it.country, it.category, it.confidence, "|", it.title, "|", it.source);
assert.ok(feed.some((x) => x.title.includes("Nvidia")), "article RSS classé");
assert.equal(feed.filter((x) => /Nvidia unveils/.test(x.title)).length, 1, "doublon RSS/Google News fusionné");
assert.ok(!feed.some((x) => /cuisine/.test(x.title)), "hors sujet écarté");
assert.ok(!feed.some((x) => /Old story/.test(x.title)), "article trop ancien écarté");
assert.ok(feed.some((x) => x.source.startsWith("SEC EDGAR") && x.confidence === "haute"), "EDGAR haute confiance");
assert.ok(feed.some((x) => x.category === "recherche"), "recherche");
assert.ok(s.last_run.model === "gemini-2.5-flash", "bascule de modèle après 404");
// 2e passage : rien de nouveau, pas de doublon
const s2 = await run({ dataDir: dir, sourcesFile: cfgFile, fetchImpl, now, sleep: async () => {}, env: { ...process.env, GEMINI_API_KEY: "k", NEWSDATA_API_KEY: "n", GEMINI_MIN_GAP_MS: "1" }, log: () => {} });
const feed2 = JSON.parse(await fs.readFile(path.join(dir, "feed.json"), "utf8")).items;
assert.equal(feed2.length, feed.length, "idempotent");
assert.equal(s2.last_run.added, 0);
// hors ligne : le flux existant n'est pas écrasé et updated_at ne bouge pas
const off = await run({ dataDir: dir, sourcesFile: cfgFile, fetchImpl: async () => { throw new Error("offline"); }, now, sleep: async () => {}, env: { GEMINI_API_KEY: "k", GEMINI_MIN_GAP_MS: "1" }, log: () => {} });
assert.equal(off.updated_at, s2.updated_at); assert.ok(off.last_run.errors.includes("aucune source n'a répondu"));
assert.equal(JSON.parse(await fs.readFile(path.join(dir, "feed.json"), "utf8")).items.length, feed.length);
// Gemini saturé (503) sur le 1er modèle : le lot passe par le modèle suivant, sans abandonner la collecte
{
  const d3 = await fs.mkdtemp(path.join(os.tmpdir(), "radar3-"));
  await fs.cp(new URL("../public/data/", import.meta.url), d3, { recursive: true });
  await fs.rm(path.join(d3, "state.json"), { force: true });
  await fs.writeFile(path.join(d3, "feed.json"), JSON.stringify({ items: [] }));
  const seen3 = [];
  const f503 = async (url, init = {}) => {
    const u = String(url);
    if (u.includes("generativelanguage")) {
      const m = u.match(/models\/([^:]+):/)[1]; seen3.push(m);
      if (m === "gemini-3.5-flash") return { ok: false, status: 503, text: async () => '{"error":{"code":503,"status":"UNAVAILABLE"}}' };
    }
    return fetchImpl(url, init);
  };
  const s3 = await run({ dataDir: d3, sourcesFile: cfgFile, fetchImpl: f503, now, sleep: async () => {}, env: { ...process.env, GEMINI_API_KEY: "k", NEWSDATA_API_KEY: "n", SEC_USER_AGENT: "test", GEMINI_MIN_GAP_MS: "1", GEMINI_BACKOFF_MS: "1", GEMINI_COOLDOWN_WAIT_MS: "0", GEMINI_PAUSE_MS: "1", GEMINI_MODELS: "gemini-3.5-flash,gemini-2.5-flash" }, log: () => {} });
  assert.ok(s3.last_run.added > 0, "classement réussi malgré le 503 du 1er modèle");
  assert.equal(s3.last_run.model, "gemini-2.5-flash");
  assert.ok(s3.last_run.gemini.some((x) => /503/.test(x)), "diagnostic Gemini conservé");
  // saturation totale : pas de crash, rien d'ajouté, erreur signalée, les articles restent à classer au prochain passage
  const d4 = await fs.mkdtemp(path.join(os.tmpdir(), "radar4-"));
  await fs.cp(new URL("../public/data/", import.meta.url), d4, { recursive: true });
  await fs.rm(path.join(d4, "state.json"), { force: true });
  await fs.writeFile(path.join(d4, "feed.json"), JSON.stringify({ items: [] }));
  const fAll = async (url, init = {}) => String(url).includes("generativelanguage") ? { ok: false, status: 503, text: async () => "{}" } : fetchImpl(url, init);
  const s4 = await run({ dataDir: d4, sourcesFile: cfgFile, fetchImpl: fAll, now, sleep: async () => {}, env: { ...process.env, GEMINI_API_KEY: "k", NEWSDATA_API_KEY: "n", GEMINI_MIN_GAP_MS: "1", GEMINI_BACKOFF_MS: "1", GEMINI_COOLDOWN_WAIT_MS: "0", GEMINI_PAUSE_MS: "1" }, log: () => {} });
  assert.ok(s4.last_run.errors.some((e) => /saturé|temporairement indisponible/.test(e)), "saturation signalée");
  const feed4 = JSON.parse(await fs.readFile(path.join(d4, "feed.json"), "utf8")).items;
  assert.ok(s4.last_run.fallback > 0 && feed4.length === s4.last_run.added && feed4.every((x) => x.pending && x.importance === 1), "secours : articles publiés sans IA");
  assert.ok(feed4.some((x) => /Nvidia unveils/.test(x.title)), "titre d'origine conservé");
  // Gemini revient : les articles en attente sont reclassés (plus de drapeau)
  const s5 = await run({ dataDir: d4, sourcesFile: cfgFile, fetchImpl, now, sleep: async () => {}, env: { ...process.env, GEMINI_API_KEY: "k", NEWSDATA_API_KEY: "n", GEMINI_MIN_GAP_MS: "1", GEMINI_BACKOFF_MS: "1", GEMINI_COOLDOWN_WAIT_MS: "0", GEMINI_PAUSE_MS: "1" }, log: () => {} });
  const feed5 = JSON.parse(await fs.readFile(path.join(d4, "feed.json"), "utf8")).items;
  assert.ok(feed5.every((x) => !x.pending) && feed5.some((x) => /^FR /.test(x.title)), "reclassement des articles en attente");
}
// source hors liste de confiance (Google News) écartée
assert.ok(logs.some((l) => /écartés car média hors liste/.test(l) && !/ 0 écartés/.test(l)), "médias hors liste écartés");
assert.ok(!feed.some((x) => /cn\.example|ae\.example/.test(x.url || "")), "GDELT/NewsData hors liste non publiés");
await import("./test-brief.mjs");
await import("./test-sec.mjs");
await import("./test-acteurs.mjs");
await import("./test-voix.mjs");
await import("./test-shares.mjs");
await import("./test-evolution.mjs");
await import("./test-calendar.mjs");
await import("./test-focus.mjs");
await import("./test-chiffres.mjs");
await import("./test-resultats.mjs");
await import("./test-translate.mjs");
await import("./test-units.mjs");
await import("./test-datacenters.mjs");
await import("./test-i18n.mjs");
await import("./test-review.mjs");
await import("./test-gnews.mjs");
await import("./test-data.mjs");
await import("./test-watch.mjs");
await import("./test-chainauto.mjs");
await import("./test-recherche.mjs");
await import("./test-x.mjs");
await import("./test-stories.mjs");
await import("./test-attrib.mjs");
await import("./test-pays.mjs");
await import("./test-resume.mjs");
await import("./test-finance.mjs");
console.log("TOUS LES TESTS PASSENT");
