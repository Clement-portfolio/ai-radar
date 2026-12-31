// AI Radar — collecteur. Aucune dépendance (Node >= 20).
// Usage : node collector/collect.mjs   (variables : GEMINI_API_KEY, NEWSDATA_API_KEY, SEC_USER_AGENT)
import fs from "node:fs/promises";
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { hasNumberWords, digitsOf } from "./brief.mjs";
import { unitsOk, normalizeFr, stripAmounts, UNITS_RULE } from "./units.mjs";
import { translateData, I18N_SYSTEM, I18N_SCHEMA } from "./i18n.mjs";
import { resolveGoogleLinks } from "./gnews.mjs";
import { translateMissing, TRANSLATE_SYSTEM, TRANSLATE_SCHEMA, foreignScript } from "./translate.mjs";
import { buildResume, RESUME_SYSTEM, RESUME_SCHEMA } from "./resume.mjs";
import { buildStories, summarizeStories, STORY_SYSTEM, STORY_SCHEMA } from "./stories.mjs";
import { makeFocus, FOCUS_SYSTEM, FOCUS_SCHEMA } from "./focus.mjs";
import { makeFigures, FIG_SYSTEM, FIG_SCHEMA } from "./chiffres.mjs";
import { collectResults } from "./resultats.mjs";
import { collectLectures, LECT_SYSTEM, LECT_SCHEMA } from "./lecture.mjs";
import { collectPages, PAGES_SYSTEM, PAGES_SCHEMA } from "./lecture-pages.mjs";
import { collectDepots } from "./lecture-depots.mjs";
import { collectSec, SEC_ACTORS } from "./sec.mjs";
import { buildActeurs } from "./acteurs.mjs";
import { collectSegments } from "./segments.mjs";
import { collectMarketReports } from "./market-reports.mjs";
import { collectNarrative, projectNarrative } from "./narrative-sources.mjs";
import { projectFinancialSeries } from "./referentiel/financial-series.mjs";
import { collectFx } from "./fx.mjs";
import { guardFlux, idsConnus, purgeIds, readState, noteTemoins, writeState } from "./garde-chiffres.mjs";
import { buildFinance, LABEL_SYSTEM, LABEL_SCHEMA, GENERAL_SYSTEM, GENERAL_SCHEMA, INSIDER_SYSTEM, INSIDER_SCHEMA } from "./finance.mjs";
import { collectVoix, translateVoix, hotVoix, annotateVoix, VOIX_SYSTEM, VOIX_SCHEMA } from "./voix.mjs";
import { collectShares } from "./shares.mjs";
import { collectPublicMarket, fmtIndicators } from "./public-market.mjs";
import {collectExtraShares,projectBacklog,projectMenloChain} from "./public-shares.mjs";
import {collectOfficial,projectCapexChain} from "./official-announcements.mjs";
import {fmt as fmtMarket} from "./review.mjs";
import { collectDatacenters } from "./datacenters.mjs";
import { collectVerifiedSites } from "./site-verified.mjs";
import { collectIndustrial } from "./industrial.mjs";
import { collectDram } from "./dram.mjs";
import {collectQuarterReports, collectFleets, collectActiveSatellites} from "./chain-sources.mjs";
import { collectRecherche, RECH_SYSTEM, RECH_SCHEMA } from "./recherche.mjs";
import { collectEvolution, fmtSeries } from "./evolution.mjs";
import { updateChain, staleCharts } from "./chainauto.mjs";
import { staleFigures as staleChain } from "./domaines/figures.mjs";
import { collectLive } from "./domaines/live.mjs";
import { collectInsiders } from "./domaines/insiders.mjs";
import { buildActeursDomaine } from "./domaines/acteurs.mjs";
import { loadPacks, readRssConfig, dataFile } from "./domaines/packs.mjs";
import { modulesOf } from "./domaines/modules/index.mjs";
import { collectMarcheLive, staleMarche } from "./marche-live.mjs";
import { compileWatchlist, watchJobs, watchCandidateOk, buildWatch } from "./watch.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

import { COUNTRIES, paysRule, refineCountry } from "./pays.mjs";
const CATEGORIES = ["modeles", "puces", "energie", "capex", "politique", "regul", "adoption", "recherche"];
const LAYERS = ["Applications", "Modèles", "Datacenters", "Puces", "Mémoire HBM", "Fonderie", "Énergie", "Financement", "Régulation", "Recherche", "Autre"];
const CONF = { primary: "haute", press: "moyenne" };
const TIER_RANK = { primary: 0, press: 1, aggregator: 2 };

const AI_RE = /\b(AI|A\.I\.|artificial intelligence|machine learning|deep learning|LLMs?|GPT-?\d*|OpenAI|Anthropic|Claude|Gemini|DeepSeek|Qwen|Mistral|Nvidia|GPUs?|TPUs?|HBM\d*|TSMC|data ?cent(?:er|re)s?|chatbots?|neural|generative|foundation models?|semiconductors?|chips?|inference|agentic|copilot|Ascend|Moonshot|Kimi|xAI|Grok|Llama|hyperscalers?|gigawatts?)\b/i;
// IA au sens strict, pour les sources de domaine : on veut l'IA appliquée au domaine, pas toute l'actualité du domaine
const STRICT_AI_RE = /\b(AI|A\.I\.|artificial intelligence|machine learning|deep learning|neural|LLMs?|generative|foundation models?|autonomous|autonomy|computer vision|OpenAI|Anthropic|Gemini|xAI|Grok|agentic|Nvidia|GPUs?|data ?cent(?:er|re)s?)\b/i;
const AI_CJK = /人工智能|人工智慧|大模型|大語言模型|算力|芯片|晶片|半導體|半导体|인공지능|반도체|人工知能|半導体|الذكاء الاصطناعي|KI-|künstliche Intelligenz|intelligence artificielle/;

const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };
const domainIn = (host, list) => !!host && list.some((d) => host === d || host.endsWith("." + d));
const DISCOVERY = new Set(["googlenews", "gdelt", "newsdata", "hn"]);
const OUTLETS = { "reuters.com": "Reuters", "ft.com": "Financial Times", "nytimes.com": "The New York Times", "wsj.com": "WSJ", "bloomberg.com": "Bloomberg", "businessinsider.com": "Business Insider", "fortune.com": "Fortune", "tomshardware.com": "Tom's Hardware", "developer.nvidia.com": "NVIDIA blog", "nvidianews.nvidia.com": "NVIDIA", "theguardian.com": "The Guardian", "npr.org": "NPR", "wired.com": "Wired", "blog.google": "Google blog", "nbcnews.com": "NBC News", "cbsnews.com": "CBS News", "bbc.co.uk": "BBC", "bbc.com": "BBC", "cnn.com": "CNN", "theverge.com": "The Verge", "arstechnica.com": "Ars Technica", "techcrunch.com": "TechCrunch", "cnbc.com": "CNBC", "washingtonpost.com": "The Washington Post" };
// Nom du média d'origine à partir de son domaine (Hacker News n'est qu'un canal de découverte, jamais une source affichée).
export const outletName = (host) => { const h = String(host || "").toLowerCase().replace(/^www\./, ""); const k = Object.keys(OUTLETS).find((d) => h === d || h.endsWith("." + d)); if (k) return OUTLETS[k]; const parts = h.split("."); const base = parts.length > 2 && parts[parts.length - 2].length <= 3 ? parts[parts.length - 3] : parts[parts.length - 2]; return base ? base.charAt(0).toUpperCase() + base.slice(1) : "Web"; };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Page de rubrique, de tag ou de sélection d'articles (et non un article) : à écarter, on ne publie que des articles.
// Contenu sponsorisé (publicité déguisée en article) : exclu de la collecte.
export const SPONSORED_RE = /^\s*(\[?\s*(sponsored|sponsorisé|sponsorisée|sponsored content|contenu sponsorisé|partner content|advertorial|paid post|promoted)\s*\]?)\s*[:|\-–—]/i;
export const isSponsored = (c) => SPONSORED_RE.test(String(c.title || "")) || SPONSORED_RE.test(String(c.title_en || ""));
export function isHubPage(c) {
  if (isSponsored(c)) return true;
  const core = String(c.title || "").replace(/\s+[-–—|]\s+[^-–—|]{2,40}$/, "").trim().toLowerCase().replace(/[“”"«»]/g, "");
  const words = core.match(/[\p{L}\p{N}]+/gu) || [];
  const GEN = /^(a\.?i\.?|artificial intelligence|machine learning|technology|tech|business|economy|world|news|latest|chips?|semiconductors?|robots?|robotics|data ?cent(er|re)s?|intelligence artificielle|ia)( \(.*\))?( news| latest| topics?)?$/;
  if (words.length && words.length <= 6 && GEN.test(core)) return true;
  let u; try { u = new URL(c.url); } catch { return false; }
  if (/(^|\.)news\.google\./.test(u.hostname)) return false;
  const segs = u.pathname.split("/").filter(Boolean);
  if (/(^|\.)theguardian\.com$/.test(u.hostname)) return !/\/\d{4}\/[a-z]{3}\/\d{1,2}\//.test(u.pathname) && !/^(live|ng-interactive|video|audio|gallery)$/.test(segs[0] || "") && segs.length <= 2;
  return /\/(tags?|topics?|section|category|categories|collection|hub)(\/|$)/i.test(u.pathname) && segs.length <= 3;
}

const sha = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);

/* ---------- utilitaires ---------- */
export function decodeEntities(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
export function stripTags(s) {
  return decodeEntities(decodeEntities(s)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
export function canonicalUrl(u) {
  try {
    const x = new URL(u);
    x.hash = "";
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|ref_|mc_|cmp|cid$|at_)/i.test(k)) x.searchParams.delete(k);
    let p = x.pathname.replace(/\/+$/, "");
    return (x.protocol + "//" + x.host.toLowerCase().replace(/^www\./, "") + p + (x.search || "")).toLowerCase();
  } catch { return String(u || "").toLowerCase(); }
}
function tokens(t) {
  return new Set(String(t || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2));
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let i = 0; for (const x of a) if (b.has(x)) i++;
  return i / (a.size + b.size - i);
}
function parseDate(s, fallback) {
  if (!s) return fallback;
  let v = String(s).trim();
  if (/^\d{8}T\d{6}Z$/.test(v)) v = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T${v.slice(9, 11)}:${v.slice(11, 13)}:${v.slice(13, 15)}Z`;
  else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v)) v = v.replace(" ", "T") + "Z";
  const d = new Date(v);
  return isNaN(d) ? fallback : d.toISOString();
}

/* ---------- parseur RSS / Atom ---------- */
export function parseFeed(xml) {
  const out = [];
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks) {
    const tag = (n) => {
      const m = b.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, "i"));
      return m ? m[1] : "";
    };
    let link = "";
    const alt = b.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) || b.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i);
    if (alt) link = alt[1];
    if (!link) { const t = tag("link"); if (t.trim()) link = stripTags(t); }
    if (!link) { const h = b.match(/<link[^>]*href=["']([^"']+)["']/i); if (h) link = h[1]; }
    if (!link) { const g = tag("guid"); if (/^https?:/i.test(g.trim())) link = g.trim(); }
    const src = b.match(/<source([^>]*)>([\s\S]*?)<\/source>/i);
    out.push({
      title: stripTags(tag("title")),
      link: decodeEntities(link).trim(),
      date: stripTags(tag("pubDate") || tag("published") || tag("updated") || tag("dc:date")),
      summary: stripTags(tag("description") || tag("summary") || tag("content:encoded") || tag("content")).slice(0, 600),
      source: src ? stripTags(src[2]) : "",
      sourceUrl: src ? ((src[1].match(/url=["']([^"']+)["']/i) || [])[1] || "") : "",
    });
  }
  return out.filter((x) => x.title && x.link);
}

/* ---------- HTTP ---------- */
function makeHttp(fetchImpl) {
  return async function http(url, { headers = {}, timeout = 20000, retries = 1, json = false } = {}) {
    let err;
    for (let a = 0; a <= retries; a++) {
      try {
        const r = await fetchImpl(url, { headers: { "user-agent": UA, accept: json ? "application/json" : "application/rss+xml, application/atom+xml, application/xml, text/xml, */*", ...headers }, signal: AbortSignal.timeout(timeout), redirect: "follow" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const text = await r.text();
        if (json) { try { return JSON.parse(text); } catch { throw new Error("réponse non JSON : " + text.slice(0, 80).replace(/\s+/g, " ")); } }
        return text;
      } catch (e) { err = e; if (a < retries) await sleep(1500 * (a + 1)); }
    }
    throw err;
  };
}

/* ---------- collecte ---------- */
async function pool(items, n, fn) {
  const res = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; res[k] = await fn(items[k], k); }
  }));
  return res;
}

async function collectAll(cfg, env, http, now, log, W = null) {
  const cands = []; const health = [];
  const add = (name, kind, ok, n, err) => health.push({ name, kind, ok, n, err: err ? String(err.message || err).slice(0, 140) : undefined });

  // RSS
  await pool(cfg.rss, 6, async (s) => {
    try {
      const items = parseFeed(await http(s.url, { retries: 1 })).slice(0, 25);
      for (const it of items) cands.push({ url: it.link, title: it.title, snippet: it.summary, date: it.date, source: s.name, tier: s.tier, hint: s.hint, filter: s.filter, strictAi: s.strict_ai, via: "rss", domain: hostOf(it.link) });
      add(s.name, "rss", true, items.length);
    } catch (e) { add(s.name, "rss", false, 0, e); }
  });

  // Google News RSS
  const gn = cfg.googleNews;
  if (gn) {
    const jobs = [];
    for (const ed of gn.editions) for (const q of (ed.queries || gn.queries)) jobs.push({ ed, q });
    await pool(jobs, 4, async ({ ed, q }) => {
      const name = `Google News ${ed.name} · ${q}`;
      try {
        const u = `https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:1d")}&hl=${ed.hl}&gl=${ed.gl}&ceid=${encodeURIComponent(ed.ceid)}`;
        const items = parseFeed(await http(u)).slice(0, gn.maxPerFeed || 12);
        for (const it of items) {
          const m = it.title.match(/^(.*) - ([^-]+)$/);
          cands.push({ url: it.link, title: m ? m[1] : it.title, snippet: "", date: it.date, source: it.source || (m ? m[2] : "Google News"), tier: "press", via: "googlenews", edition: ed.gl, domain: hostOf(it.sourceUrl) });
        }
        add(name, "googlenews", true, items.length);
      } catch (e) { add(name, "googlenews", false, 0, e); }
    });
  }

  // Watchlist : une requête Google News par groupe d'entreprises (14 jours, édition États-Unis) — c'est ce qui fait remonter les acteurs de niche (SMR, refroidissement, optique…)
  if (W) {
    await pool(watchJobs(W), 4, async ({ group, q }) => {
      const name = `Watchlist ${group} · ${q.slice(0, 48)}`;
      try {
        const u = `https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:14d")}&hl=en-US&gl=US&ceid=${encodeURIComponent("US:en")}`;
        const items = parseFeed(await http(u)).slice(0, 30);
        for (const it of items) {
          const m = it.title.match(/^(.*) - ([^-]+)$/);
          cands.push({ url: it.link, title: m ? m[1] : it.title, snippet: "", date: it.date, source: it.source || (m ? m[2] : "Google News"), tier: "press", via: "googlenews", edition: "US", domain: hostOf(it.sourceUrl), watch: group });
        }
        add(name, "watchlist", true, items.length);
      } catch (e) { add(name, "watchlist", false, 0, e); }
    });
  }

  // GDELT (1 requête / 5 s)
  if (cfg.gdelt) {
    let gFails = 0;
    for (const g of cfg.gdelt.queries) {
      const name = `GDELT ${g.label}`;
      if (gFails >= 2) { add(name, "gdelt", false, 0, "ignoré (GDELT indisponible)"); continue; }
      try {
        const u = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(g.q)}&mode=artlist&maxrecords=${cfg.gdelt.maxrecords || 75}&format=json&sort=datedesc&timespan=${env.GDELT_TIMESPAN || cfg.gdelt.timespan || "6h"}`;
        let j;
        try { j = await http(u, { json: true, retries: 0 }); } catch (e) { await sleep(7000); j = await http(u, { json: true, retries: 0 }); }
        const arts = j.articles || [];
        for (const a of arts) cands.push({ url: a.url, title: a.title, snippet: "", date: a.seendate, source: a.domain, tier: "press", via: "gdelt", lang: a.language, edition: a.sourcecountry, domain: String(a.domain || hostOf(a.url)).toLowerCase().replace(/^www\./, "") });
        gFails = 0; add(name, "gdelt", true, arts.length);
      } catch (e) { gFails++; add(name, "gdelt", false, 0, e); }
      await sleep(5500);
    }
  }

  // NewsData.io
  if (cfg.newsdata && env.NEWSDATA_API_KEY) {
    const nd = cfg.newsdata; let used = env.__ndUsed || 0; let stop = false;
    for (const c of nd.countries) {
      const name = `NewsData ${c.toUpperCase()}`;
      if (stop) { add(name, "newsdata", false, 0, "interrompu"); continue; }
      if (used >= (nd.dailyCreditCap || 180)) { add(name, "newsdata", false, 0, "plafond quotidien atteint"); continue; }
      try {
        const u = `https://newsdata.io/api/1/latest?q=${encodeURIComponent(nd.q)}&country=${c}&size=10`;
        const j = await http(u, { json: true, retries: 0, headers: { "X-ACCESS-KEY": env.NEWSDATA_API_KEY } });
        used++; env.__ndUsedOut = used;
        if (j.status !== "success") { const msg = j.results?.message || j.results?.code || "erreur"; if (/rate|limit|quota/i.test(msg)) stop = true; throw new Error(msg); }
        for (const a of j.results || []) cands.push({ url: a.link, title: a.title, snippet: (a.description || "").slice(0, 500), date: a.pubDate, source: a.source_name || a.source_id || "NewsData", tier: "press", via: "newsdata", lang: a.language, edition: c.toUpperCase(), domain: hostOf(a.link) });
        add(name, "newsdata", true, (j.results || []).length);
      } catch (e) { used++; env.__ndUsedOut = used; if (/HTTP 429|HTTP 401|HTTP 403/.test(String(e.message))) stop = true; add(name, "newsdata", false, 0, e); }
    }
  } else if (cfg.newsdata) add("NewsData", "newsdata", false, 0, "NEWSDATA_API_KEY absente");

  // Hacker News
  if (cfg.hackernews) {
    const since = Math.floor(now / 1000) - 2 * 86400;
    for (const q of cfg.hackernews.queries) {
      const name = `Hacker News · ${q}`;
      try {
        const u = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&numericFilters=${encodeURIComponent(`points>${cfg.hackernews.minPoints},created_at_i>${since}`)}&hitsPerPage=${cfg.hackernews.perQuery}`;
        const j = await http(u, { json: true });
        for (const h of j.hits || []) if (h.url) cands.push({ url: h.url, title: h.title, snippet: `${h.points} points sur Hacker News`, date: h.created_at, source: outletName(hostOf(h.url)), tier: "press", via: "hn", domain: hostOf(h.url) });
        add(name, "hn", true, (j.hits || []).length);
      } catch (e) { add(name, "hn", false, 0, e); }
    }
  }

  // Hugging Face Daily Papers
  if (cfg.huggingfaceDailyPapers) {
    try {
      const j = await http(`https://huggingface.co/api/daily_papers?limit=${cfg.huggingfaceDailyPapers.limit}`, { json: true });
      let n = 0;
      for (const x of j) {
        const p = x.paper || x; if ((p.upvotes || 0) < cfg.huggingfaceDailyPapers.minUpvotes) continue; n++;
        cands.push({ url: `https://huggingface.co/papers/${p.id}`, title: p.title || x.title, snippet: stripTags(p.summary || x.summary || "").slice(0, 500), date: p.publishedAt || x.publishedAt, source: "Hugging Face Papers", tier: "press", via: "hf", research: true });
      }
      add("Hugging Face Daily Papers", "hf", true, n);
    } catch (e) { add("Hugging Face Daily Papers", "hf", false, 0, e); }
  }

  // arXiv
  if (cfg.arxiv) {
    try {
      const sq = cfg.arxiv.categories.map((c) => `cat:${c}`).join("+OR+");
      const items = parseFeed(await http(`https://export.arxiv.org/api/query?search_query=${sq}&sortBy=submittedDate&sortOrder=descending&max_results=${cfg.arxiv.max}`, { timeout: 30000 }));
      for (const it of items) cands.push({ url: it.link, title: it.title.replace(/\s+/g, " "), snippet: it.summary, date: it.date, source: "arXiv", tier: "primary", via: "arxiv", research: true });
      add("arXiv", "arxiv", true, items.length);
    } catch (e) { add("arXiv", "arxiv", false, 0, e); }
  }

  // SEC EDGAR
  if (cfg.edgar && !env.SEC_USER_AGENT) add("SEC EDGAR", "edgar", false, 0, "SEC_USER_AGENT absente (la SEC exige un contact dans l'en-tête User-Agent)");
  else if (cfg.edgar) {
    const ua = env.SEC_USER_AGENT;
    const cutoff = now - cfg.edgar.lookbackDays * 86400000;
    for (const c of cfg.edgar.companies) {
      const name = `SEC ${c.name}`;
      try {
        const j = await http(`https://data.sec.gov/submissions/CIK${String(c.cik).padStart(10, "0")}.json`, { json: true, headers: { "user-agent": ua, accept: "application/json" } });
        const r = j.filings?.recent || {}; let n = 0;
        for (let i = 0; i < (r.form || []).length; i++) {
          if (!cfg.edgar.forms.includes(r.form[i])) continue;
          const d = new Date(r.filingDate[i] + "T12:00:00Z"); if (d.getTime() < cutoff) continue; n++;
          const acc = String(r.accessionNumber[i]).replace(/-/g, "");
          cands.push({ url: `https://www.sec.gov/Archives/edgar/data/${+c.cik}/${acc}/${r.primaryDocument[i]}`, title: `${c.name} files ${r.form[i]}${r.primaryDocDescription?.[i] ? " — " + r.primaryDocDescription[i] : ""}`, snippet: `Form ${r.form[i]} filed ${r.filingDate[i]} by ${c.name}${r.items?.[i] ? "; 8-K items " + r.items[i] + " (2.02 = results of operations, 1.01 = material agreement, 7.01/8.01 = other events, 5.02 = officer changes)" : ""}.`, date: d.toISOString(), source: `SEC EDGAR (${c.name})`, tier: "primary", hint: c.hint, via: "edgar" });
        }
        add(name, "edgar", true, n);
      } catch (e) { add(name, "edgar", false, 0, e); }
      await sleep(250);
    }
  }

  // Federal Register
  if (cfg.federalRegister) {
    try {
      const j = await http(`https://www.federalregister.gov/api/v1/documents.json?conditions[term]=${encodeURIComponent(cfg.federalRegister.term)}&order=newest&per_page=${cfg.federalRegister.perPage}`, { json: true });
      for (const d of j.results || []) cands.push({ url: d.html_url, title: d.title, snippet: stripTags(d.abstract || "") + (d.agencies?.length ? " Agence : " + d.agencies.map((a) => a.name).join(", ") : ""), date: d.publication_date, source: "Federal Register", tier: "primary", hint: "US", via: "fedreg" });
      add("Federal Register", "fedreg", true, (j.results || []).length);
    } catch (e) { add("Federal Register", "fedreg", false, 0, e); }
  }
  return { cands, health };
}

/** « Pourquoi c'est important » : gardé seulement pour importance 2 ou 3, sans chiffre absent du titre et de l'extrait. */
/** Version anglaise renvoyée par le classement : gardée seulement si ses chiffres viennent du titre et de l'extrait. */
function enFields(r, c, hasWhy) {
  const src = `${c.title} ${c.snippet || ""}`, known = new Set(digitsOf(stripAmounts(src)));
  const okEn = (t, max, strict = false) => { const x = String(t || "").trim().replace(/\s+/g, " "); return x && x.length <= max && !foreignScript(x) && digitsOf(stripAmounts(x)).every((d) => known.has(d)) && unitsOk(strict ? c.title : src, x, "en", strict) ? x : ""; };
  const title_en = okEn(r.title_en, 240, true);
  if (!title_en) return {};
  const summary_en = okEn(r.summary_en, 420), why_en = hasWhy ? okEn(r.why_en, 320) : "";
  return { title_en, ...(summary_en ? { summary_en } : {}), ...(why_en ? { why_en } : {}) };
}
function whyOk(r, c) {
  const w = String(r.why_fr || "").trim();
  if (!w || w.length > 260 || (Number(r.importance) || 1) < 2 || hasNumberWords(w)) return false;
  if (w.length < 25 || w.split(/\s+/).length < 5 || !/^[\p{L}"«'’(]/u.test(w) || /why_|summary_|title_|[{}\[\]]/.test(w)) return false; // fuite de structure JSON (« », « why_en »: »)
  const src = `${c.title} ${c.snippet || ""}`, known = new Set(digitsOf(stripAmounts(src)));
  return digitsOf(stripAmounts(w)).every((d) => known.has(d)) && unitsOk(src, w, "fr");
}

/* ---------- Gemini ---------- */
const SYSTEM = `Tu es l'analyste d'un radar d'actualité sur l'intelligence artificielle et son économie. Pour chaque article fourni (champ i, source, title, snippet, date), renvoie un objet JSON.
Règles :
- relevant : true si l'article se rattache à l'IA ou à son économie : modèles et produits d'IA, puces/mémoire/fonderie, datacenters, énergie pour l'IA, financement, résultats et cours de bourse des acteurs de l'IA, décisions et polémiques politiques qui touchent l'IA (Maison Blanche, Département du Commerce, Congrès, gouvernements, liens entre dirigeants de l'IA et pouvoir), régulation, usages, adoption, recherche. En cas de doute, mets true avec importance 1. Mets false seulement si l'article n'a clairement aucun rapport avec l'IA (autre sujet, publicité, bons de réduction, conseils boursiers sans fait) ; mets aussi false pour une page de rubrique, de tag ou de sélection d'articles (titre générique sans fait précis, par exemple « AI (artificial intelligence) » : on ne publie que des articles) ; donne alors, dans reason, la raison en 8 mots maximum.
- Ordres de grandeur : ${UNITS_RULE}
- title_fr : titre en français, fidèle à l'original, sans ajout. Toujours en écriture latine : traduis les titres chinois, japonais, coréens, arabes ou russes.
- title_en : le même titre en anglais (recopie l'original s'il est déjà en anglais).
- summary_fr : 1 à 2 phrases en français, 260 caractères maximum, UNIQUEMENT à partir des faits présents dans le titre et l'extrait. N'ajoute aucun chiffre, aucune date, aucun nom absent du texte. Si l'extrait est vide, reformule le titre.
- summary_en : le même résumé, traduit en anglais (chaîne vide si summary_fr est vide).
- why_fr : pour importance 2 ou 3 seulement (sinon chaîne vide) : UNE phrase en français, 200 caractères maximum, qui explique pourquoi c'est important (l'enjeu, ce que cela change), UNIQUEMENT à partir du titre et de l'extrait. N'ajoute aucun chiffre, date ou nom absent du texte, aucune prédiction.
- why_en : la même phrase traduite en anglais (chaîne vide si why_fr est vide).
- country : pays de l'acteur principal dont parle l'information (pas le pays du média). US, CN, EU (Europe, Royaume-Uni inclus), GULF (Arabie saoudite, Émirats, Qatar...), JP (Japon), KR (Corée du Sud), TW (Taïwan), IN (Inde), OTHER (tout le reste : Singapour, Asie du Sud-Est, Israël, Canada, Australie, Amérique latine, Afrique...). Choisis le pays de l'entreprise ou du gouvernement dont parle l'article : TSMC, Foxconn et MediaTek = TW ; Samsung, SK hynix et Naver = KR ; Rapidus, SoftBank, Sony et Toyota = JP ; Reliance, Tata et Sarvam = IN. Une information sur une entreprise américaine qui cite seulement un fabricant asiatique reste US.
- category : modeles (modèles, labos, produits), puces (GPU, ASIC, mémoire, fonderie, export), energie (électricité, réseau, refroidissement), capex = rubrique « Finance » (investissements, levées de fonds, résultats, valorisations, bourse), politique (décisions, nominations, déclarations, conflits ou polémiques de l'administration américaine, du Congrès ou d'autres gouvernements et de leurs responsables quand ils touchent l'IA ou ses dirigeants), regul (lois, règles, procès, contrôles à l'export), adoption (usages, revenus, déploiements), recherche (articles scientifiques).
- importance : 3 = événement majeur (nouveau modèle de pointe, résultats ou investissement supérieur à 1 Md$, décision réglementaire ou restriction à l'export majeure, crise politique ou décision de la Maison Blanche touchant un grand acteur de l'IA, forte chute ou envolée boursière du secteur, pénurie ou goulot structurel) ; 2 = notable ; 1 = mineur ou redondant.
- layer : Applications, Modèles, Datacenters, Puces, Mémoire HBM, Fonderie, Énergie, Financement, Régulation, Recherche ou Autre.
- trading : true si l'article porte surtout sur un cours de Bourse, une note ou un objectif d'analyste, un consensus, une valorisation boursière ou un conseil d'investissement ; false si c'est un fait d'industrie (produit, usine, contrat, capacité, résultat chiffré, décision).
Réponds uniquement par un tableau JSON, un objet par article, avec le même champ i.`;

const SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      i: { type: "INTEGER" }, relevant: { type: "BOOLEAN" }, title_fr: { type: "STRING" }, summary_fr: { type: "STRING" }, why_fr: { type: "STRING" }, title_en: { type: "STRING" }, summary_en: { type: "STRING" }, why_en: { type: "STRING" },
      country: { type: "STRING", enum: COUNTRIES }, category: { type: "STRING", enum: CATEGORIES },
      importance: { type: "INTEGER" }, layer: { type: "STRING", enum: LAYERS }, reason: { type: "STRING" }, trading: { type: "BOOLEAN" },
    },
    required: ["i", "relevant", "title_fr", "summary_fr", "country", "category", "importance", "layer"],
  },
};

// modèles Flash réellement disponibles pour cette clé (les anciens sont retirés régulièrement)
async function discoverModels(env, fetchImpl) {
  const r = await fetchImpl("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": env.GEMINI_API_KEY }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = JSON.parse(await r.text());
  const ver = (n) => +(n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1];
  return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini-[\d.]+-flash/.test(m.name) && !/image|tts|live|audio|embed|robotics|computer|exp|thinking|8b/.test(m.name))
    .map((m) => m.name.replace(/^models\//, ""))
    .sort((a, b) => (/preview/.test(a) - /preview/.test(b)) || (/lite/.test(b) - /lite/.test(a)) || (ver(b) - ver(a)));
}
/* ---------- compteur d'usage Gemini ----------
   Tous les appels Gemini du dépôt passent par makeClassifier : on les compte ici, une seule fois. Un fichier par script
   (public/data/usage/<script>.json), un compartiment par jour du Pacifique (le quota journalier se renouvelle à minuit, heure du Pacifique).
   On ne stocke ni clé, ni texte de requête ou de réponse : seulement des compteurs. Une panne d'écriture ne doit JAMAIS gêner la collecte. */
const USAGE_KEEP_DAYS = 8;
export const pacificDayOf = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(ms));
const emptyDay = () => ({ calls: 0, ok: 0, r429_day: 0, r429_min: 0, r5xx: 0, other: 0, net: 0, tokens_in: 0, tokens_out: 0, tokens: 0, models: {}, dead: [], exhausted_at: null, first_at: null, last_at: null, last_ok_at: null });
export function recordUsage(env, ev) {
  try {
    const agent = env.USAGE_AGENT || path.basename(process.argv[1] || "").replace(/\.mjs$/, "");
    if (!agent || (/^test/.test(agent) && !env.USAGE_DIR)) return; // les tests ne polluent pas les données réelles
    const dir = env.USAGE_DIR || path.join(HERE, "..", "public", "data", "usage");
    const file = path.join(dir, agent + ".json");
    const now = ev.now ?? Date.now();
    let doc; try { doc = JSON.parse(readFileSync(file, "utf8")); } catch { doc = null; }
    if (!doc || doc.v !== 1 || typeof doc.days !== "object") doc = { v: 1, agent, tz: "America/Los_Angeles", days: {} };
    const day = (doc.days[pacificDayOf(now)] ||= emptyDay());
    const iso = new Date(now).toISOString();
    if (ev.dead) day.dead = [...new Set([...day.dead, ...ev.dead])].slice(0, 20);
    if (ev.cooldown) (day.cooldowns ||= {})[ev.model] = ev.cooldown;
    if (ev.event === "exhausted") day.exhausted_at ||= iso;
    if (ev.kind) {
      const m = (day.models[ev.model || "?"] ||= { calls: 0, ok: 0, r429: 0, tokens: 0 });
      day.calls++; m.calls++; day.first_at ||= iso; day.last_at = iso;
      if (ev.kind === "ok") { day.ok++; m.ok++; day.last_ok_at = iso; }
      else if (ev.kind === "429day") { day.r429_day++; m.r429++; }
      else if (ev.kind === "429min") { day.r429_min++; m.r429++; }
      else if (ev.kind === "5xx") day.r5xx++;
      else if (ev.kind === "net") day.net++;
      else day.other++;
      const u = ev.usage || {};
      const n = (x) => (Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);
      day.tokens_in += n(u.in); day.tokens_out += n(u.out); day.tokens += n(u.total); m.tokens += n(u.total);
      const task = ((day.tasks ||= {})[ev.task || "classification"] ||= { calls: 0, ok: 0, tokens: 0 });
      task.calls++; if (ev.kind === "ok") task.ok++; task.tokens += n(u.total);
    }
    doc.updated_at = iso;
    for (const k of Object.keys(doc.days).sort().slice(0, -USAGE_KEEP_DAYS)) delete doc.days[k];
    mkdirSync(dir, { recursive: true });
    const tmp = file + ".tmp";
    writeFileSync(tmp, JSON.stringify(doc)); renameSync(tmp, file);
  } catch { /* jamais bloquant */ }
}
const quotaBody = (body) => /PerDay|per[_ ]day|daily.{0,25}quota|limit:\s*0\b/i.test(body);
const AGENT_BUDGETS = {collect: [150, 24], fast: [16, 2], "fast-voix": [8, 2], review: [6, 4]};
// Les titres (classement, traduction) passent avant les synthèses : les autres tâches ne peuvent pas entamer
// la réserve (25 % du budget du jour, un tiers de celui de la collecte) qui leur reste destinée.
const PRIORITY_TASKS = new Set(["classification", "translation"]);
const usageAgent = (env) => env.USAGE_AGENT || path.basename(process.argv[1] || "").replace(/\.mjs$/, "");
const limit = (value, fallback) => value != null && value !== "" && Number.isSafeInteger(+value) && +value >= 0 ? +value : fallback;
function usageToday(env, agent) {
  try {
    const dir = env.USAGE_DIR || path.join(HERE, "..", "public", "data", "usage");
    return JSON.parse(readFileSync(path.join(dir, agent + ".json"), "utf8")).days?.[pacificDayOf(Date.now())] || {};
  } catch { return {}; }
}
export async function makeClassifier(env, fetchImpl, log, deadInit = []) {
  const agent = usageAgent(env), [defaultDaily, defaultRun] = AGENT_BUDGETS[agent] || AGENT_BUDGETS.collect;
  const daily = limit(env.GEMINI_DAILY_CALLS, defaultDaily), perRun = limit(env.GEMINI_RUN_CALLS, defaultRun);
  const initial = usageToday(env, agent);
  let models = (env.GEMINI_MODELS || "").split(",").map((s) => s.trim()).filter(Boolean);
  let discovered = null;
  if (!models.length && daily > (initial.calls || 0) && perRun > 0) {
    try { discovered = await discoverModels(env, fetchImpl); } catch (e) { discovered = []; log("Gemini · liste des modèles indisponible : " + e.message); }
    models = discovered.slice(0, 2);
  }
  if (!models.length) models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  models = [...new Set(models)];
  let last = 0, calls = 0, countedDay = pacificDayOf(Date.now()), dayCalls = initial.calls || 0;
  const minGap = +env.GEMINI_MIN_GAP_MS || 4500;
  const peers = Object.hasOwn(AGENT_BUDGETS, agent) ? Object.keys(AGENT_BUDGETS) : [agent];
  const dead = new Set(deadInit.filter(m => models.includes(m)));
  const cooldowns = new Map();
  function readPeers() {
    for (const peer of peers) {
      const d = usageToday(env, peer);
      for (const m of d.dead || []) if (models.includes(m)) dead.add(m);
      for (const [m, until] of Object.entries(d.cooldowns || {})) if (until > Date.now()) cooldowns.set(m, Math.max(until, cooldowns.get(m) || 0));
    }
  }
  readPeers();
  const state = { error: null, model: null, fatal: false, diag: [], dead, get calls() { return calls; }, get budget() { return { daily, perRun, dayCalls, runCalls: calls }; } };
  const note = m => { log("Gemini · " + m); if (state.diag.length < 40) state.diag.push(m); };
  const kill = m => { dead.add(m); recordUsage(env, { event: "dead", dead: [m] }); };
  const cool = (m, duration) => { const until = Date.now() + duration; cooldowns.set(m, until); recordUsage(env, { event: "cooldown", model: m, cooldown: until }); };
  const exhausted = () => { recordUsage(env, { event: "exhausted", dead: [...dead] }); state.error = "quota Gemini épuisé sur les modèles disponibles (minuit, heure du Pacifique)"; state.fatal = true; return null; };
  const reserveDay = Math.floor(daily * 0.25), reserveRun = Math.floor(perRun / 3);
  const budgetOk = (task = "classification") => {
    const day = pacificDayOf(Date.now());
    if (day !== countedDay) { countedDay = day; dayCalls = usageToday(env, agent).calls || 0; dead.clear(); cooldowns.clear(); readPeers(); }
    if (dayCalls >= daily || calls >= perRun) {
      state.error = dayCalls >= daily ? "quota interne quotidien Gemini atteint" : "budget Gemini par collecte atteint";
      state.fatal = true; return false;
    }
    // Réserve des titres : une synthèse s'arrête avant, sans bloquer le classement ni la traduction qui suivent.
    if (!PRIORITY_TASKS.has(task) && (dayCalls >= daily - reserveDay || calls >= perRun - reserveRun)) {
      state.error = "budget Gemini réservé au classement et à la traduction des titres"; return false;
    }
    return true;
  };
  // Une panne passagère (503, délai dépassé) coûte une minute de repos au modèle, pas cinq : la collecte attend
  // au plus 90 s qu'il revienne au lieu d'abandonner tous les lots restants.
  const transientMs = +env.GEMINI_COOLDOWN_MS || 60000, maxWaitMs = env.GEMINI_COOLDOWN_WAIT_MS != null && env.GEMINI_COOLDOWN_WAIT_MS !== "" ? +env.GEMINI_COOLDOWN_WAIT_MS : 90000;
  // Deux essais physiques maximum par lot, jamais de répétition d'un modèle en échec.
  // Une erreur de quota ou de disponibilité est mémorisée entre collectes via usage/.
  async function call(list, opts = {}) {
    const task = opts.task || "classification";
    if (!budgetOk(task) || state.fatal) return null;
    if (models.every(m => dead.has(m))) return exhausted();
    const order = state.model ? [state.model, ...models.filter(m => m !== state.model)] : models;
    const pick = () => order.filter(m => !dead.has(m) && (cooldowns.get(m) || 0) <= Date.now()).slice(0, 2);
    let usable = pick();
    if (!usable.length) {
      const back = Math.min(...order.filter(m => !dead.has(m)).map(m => cooldowns.get(m) || 0)) - Date.now();
      if (Number.isFinite(back) && back <= maxWaitMs) { note(`pause de ${Math.max(0, Math.round(back / 1000))} s : modèles au repos après une panne passagère`); await sleep(Math.max(0, back) + 50); usable = pick(); }
    }
    if (!usable.length) { state.error = "Gemini temporairement indisponible (pause des modèles)"; return null; }
    for (const model of usable) {
      const wait = last + minGap - Date.now(); if (wait > 0) await sleep(wait);
      if (!budgetOk(task)) return null;
      last = Date.now(); calls++; dayCalls++;
      let r, body;
      try {
        r = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, signal: AbortSignal.timeout(60000),
          body: JSON.stringify({ systemInstruction: { parts: [{ text: opts.system || SYSTEM }] }, contents: [{ role: "user", parts: [{ text: JSON.stringify(list) }] }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: opts.schema || SCHEMA } }),
        });
        body = await r.text();
      } catch (e) { recordUsage(env, { kind: "net", model, task }); note(`${model} : réseau (${e.message})`); cool(model, transientMs); continue; }
      if (r.ok) {
        let um = {}; try { um = JSON.parse(body).usageMetadata || {}; } catch {}
        recordUsage(env, { kind: "ok", model, task, usage: { in: um.promptTokenCount, out: um.candidatesTokenCount, total: um.totalTokenCount } });
        try {
          const j = JSON.parse(body); const txt = j.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
          const arr = JSON.parse(txt); if (!Array.isArray(arr)) throw new Error("pas un tableau");
          state.model = model; state.error = null; return arr;
        } catch (e) { note(`${model} : réponse illisible (${e.message})`); continue; }
      }
      const daily429 = r.status === 429 && quotaBody(body);
      recordUsage(env, { kind: r.status === 429 ? (daily429 ? "429day" : "429min") : (r.status >= 500 ? "5xx" : "other"), model, task });
      note(`${model} : HTTP ${r.status}`);
      if (/API_KEY_INVALID|API key not valid/i.test(body) || (r.status === 403 && /API key|PERMISSION|leaked/i.test(body))) { state.error = "clé Gemini invalide ou refusée"; state.fatal = true; return null; }
      if (daily429 || r.status === 404) kill(model);
      else if (r.status === 429) cool(model, Math.max(10 * 60000, 1000 * (+(body.match(/"retryDelay":\s*"(\d+)/)?.[1] || 0) + 2)));
      else if (r.status >= 500 || r.status === 403) cool(model, transientMs);
      // Un 400 peut dépendre du lot ou du schéma : ne pas invalider le modèle pour toute la journée.
    }
    if (models.every(m => dead.has(m))) return exhausted();
    state.error = "Gemini : lot non traité après deux essais maximum"; return null;
  }
  return { call, state };
}

/* ---------- classement de secours, sans IA (titre d'origine conservé) ---------- */
const GULF_DOM = /thenationalnews|arabnews|saudigazette|gulfnews|khaleejtimes|zawya|aljazeera|alarabiya|spa\.gov\.sa|wam\.ae|aawsat|argaam|arabianbusiness|agbi/;
export function ruleClassify(c) {
  const t = `${c.title} ${c.snippet || ""}`; const d = c.domain || "";
  let country = c.hint && COUNTRIES.includes(c.hint) ? c.hint : null;
  if (!country) {
    if (/\.(cn|hk)$/.test(d) || /scmp|caixin|xinhua|chinadaily|globaltimes|cgtn|yicai|36kr|technode|pandaily|kr-asia|sixthtone|thepaper|chinatalk/.test(d) || /DeepSeek|Qwen|Alibaba|Baidu|Huawei|Tencent|Moonshot|Kimi|ByteDance|SMIC|China|Chinese|Beijing/i.test(t)) country = "CN";
    else if (GULF_DOM.test(d) || /Humain|G42|Saudi|\bUAE\b|Emirates|Abu Dhabi|Qatar|Gulf/i.test(t)) country = "GULF";
    else if (/\.(fr|de|uk|eu|it|es|nl)$/.test(d) || /euractiv|euronews|sifted|handelsblatt|lemonde|lesechos/.test(d) || /Mistral|ASML|European|\bEU\b|Brussels|Europe|\bUK\b|Britain/i.test(t)) country = "EU";
    else if ((country = paysRule(t, d))) { /* JP, KR, TW, IN ou OTHER (Singapour) */ }
    else country = "US";
  }
  const category = c.research ? "recherche"
    : /Trump|White House|Lutnick|Commerce Secretary|Commerce Department|Congress|Senat|\bGOP\b|Democrat|Republican/i.test(t) ? "politique"
    : /HBM|TSMC|foundry|semiconductor|\bchips?\b|GPUs?|Nvidia|export control|Blackwell|Ascend/i.test(t) ? "puces"
    : /electric|\bpower\b|energy|nuclear|gigawatt|\bgrid\b|cooling|turbine/i.test(t) ? "energie"
    : /billion|funding|raises?|valuation|capex|earnings|revenue|\bIPO\b|invest|stock|shares/i.test(t) ? "capex"
    : /regulat|\blaws?\b|\bact\b|\bban\b|lawsuit|court|policy|commission|sanction|tariff/i.test(t) ? "regul"
    : /model|GPT|Claude|Gemini|Llama|Qwen|DeepSeek|launch|release|unveil/i.test(t) ? "modeles" : "adoption";
  const layer = /HBM/i.test(t) ? "Mémoire HBM" : /TSMC|foundry/i.test(t) ? "Fonderie" : /data ?cent/i.test(t) ? "Datacenters"
    : { puces: "Puces", energie: "Énergie", capex: "Financement", regul: "Régulation", politique: "Régulation", recherche: "Recherche", modeles: "Modèles", adoption: "Applications" }[category];
  return { country, category, layer };
}

/* ---------- exécution ---------- */
// Même mise en page que le fichier écrit à la main : un camembert par ligne (diffs lisibles)
function fmtShares(d) {
  const { charts, ...head } = d;
  return JSON.stringify(head).slice(0, -1) + ',\n"charts":[\n' + charts.map((c) => JSON.stringify(c)).join(",\n") + "\n]}\n";
}

export async function run(opts = {}) {
  const env = opts.env || process.env;
  const fetchImpl = opts.fetchImpl || fetch;
  const log = opts.log || ((m) => console.log(m));
  const dataDir = opts.dataDir || path.join(HERE, "..", "public", "data");
  const PACKS = opts.packs || loadPacks(); // un dossier par domaine : collector/domaines/<slug>/
  const cfg = opts.sourcesFile ? JSON.parse(await fs.readFile(opts.sourcesFile, "utf8")) : readRssConfig(undefined, PACKS);
  const nowMs = opts.now || Date.now();
  const started = Date.now();
  const http = makeHttp(fetchImpl);
  const readJson = async (f, d) => { try { return JSON.parse(await fs.readFile(path.join(dataDir, f), "utf8")); } catch { return d; } };

  const wlDoc = opts.watchlist || await readJson("watchlist.json", null);
  const W = wlDoc ? compileWatchlist(wlDoc) : null;
  const feedDoc = await readJson("feed.json", { items: [] });
  const state = await readJson("state.json", {});
  const today = new Date(nowMs).toISOString().slice(0, 10);
  const nd = state.newsdata && state.newsdata.date === today ? state.newsdata : { date: today, n: 0 };
  const e2 = { ...env, __ndUsed: nd.n };
  log("Collecte des sources…");
  const { cands, health } = await collectAll(cfg, e2, http, nowMs, log, W);
  if (e2.__ndUsedOut != null) nd.n = e2.__ndUsedOut;

  const okCount = health.filter((h) => h.ok).length;
  log(`Sources : ${okCount}/${health.length} répondent, ${cands.length} candidats bruts`);

  // filtrage, âge, dédoublonnage
  const maxAge = (+env.MAX_AGE_DAYS || 4) * 86400000;
  const known = new Set(); const knownTok = [];
  for (const it of feedDoc.items) {
    known.add(canonicalUrl(it.url)); known.add(it.id);
    if (nowMs - new Date(it.ts).getTime() < 10 * 86400000) { knownTok.push(tokens(it.title)); if (it.orig) knownTok.push(tokens(it.orig)); }
  }
  for (const id of await idsConnus(dataDir)) known.add(id);
  { const st = await readState(dataDir), before = JSON.stringify({ held: st.held, ecartes: st.ecartes, temoins: st.temoins }, null, 1); noteTemoins(st, cands.filter((c) => c.url).map((c) => ({ ...c, id: sha(canonicalUrl(c.url)), ts: c.date ? parseDate(c.date, new Date(nowMs).toISOString()) : undefined })), nowMs); await writeState(dataDir, st, before); } // témoins : avant le dédoublonnage
  const PROMPT_V = 3; // changer cette valeur relance le jugement des articles précédemment écartés
  const rejected = state.promptV === PROMPT_V ? (state.rejected || {}) : {};
  const yieldStats = state.yield || {}; const rejSamples = state.rejSamples || [];
  const yk = (c) => (c.via === "rss" ? c.source : `${c.via}${c.edition ? " · " + c.edition : ""}`);
  for (const [k, ts] of Object.entries(rejected)) if (nowMs - ts > 30 * 86400000) delete rejected[k];
  const Q = cfg.quality || {}; const allow = Q.allowDomains || []; const blockPaths = Q.blockPaths || [];
  const fresh = []; const seen = new Set(); let untrusted = 0;
  for (const c of cands) {
    if (!c.url || !c.title) continue;
    if (DISCOVERY.has(c.via) && allow.length && !domainIn(c.domain, allow)) { untrusted++; continue; }
    if (blockPaths.some((b) => `${c.domain}${(() => { try { return new URL(c.url).pathname; } catch { return ""; } })()}`.includes(b))) { untrusted++; continue; }
    const cu = canonicalUrl(c.url); const id = sha(cu);
    if (isHubPage(c)) { rejected[id] = nowMs; continue; }
    if (known.has(cu) || known.has(id) || rejected[id] || seen.has(cu)) continue;
    const text = `${c.title} ${c.snippet || ""}`;
    if (c.watch && !(W && watchCandidateOk(c, W))) continue; // requête de la watchlist : nom d'entreprise ou sujet suivi, jamais du trading
    if (c.strictAi && !STRICT_AI_RE.test(text)) continue; // sources de domaine (ex. espace) : l'IA doit être le sujet, pas seulement un mot de la liste large (puces, data center…)
    if (!c.watch && (c.filter || c.via === "gdelt" || c.via === "googlenews" || c.via === "newsdata" || c.via === "fedreg") && !(AI_RE.test(text) || AI_CJK.test(text))) continue;
    const ts = parseDate(c.date, new Date(nowMs).toISOString());
    if (nowMs - new Date(ts).getTime() > maxAgeFor(c, maxAge)) continue;
    if (new Date(ts).getTime() > nowMs + 86400000) continue;
    if (knownTok.some((k) => jaccard(k, tokens(c.title)) >= 0.6)) { rejected[id] = nowMs; continue; }
    seen.add(cu);
    fresh.push({ ...c, id, ts, cu, tok: tokens(c.title) });
  }
  fresh.sort((a, b) => b.ts.localeCompare(a.ts));
  const uniq = [];
  for (const c of fresh) {
    if (uniq.some((u) => jaccard(u.tok, c.tok) >= 0.6)) continue;
    uniq.push(c);
  }
  // file d'attente équilibrée : plafonds par source et par type (évite qu'arXiv ou un blog n'occupe tout)
  const cap = +env.MAX_CLASSIFY || 200;
  const KIND_CAP = { arxiv: 8, hf: 5, fedreg: 8, hn: 8 }; const perSource = +env.MAX_PER_SOURCE || 8;
  const cntSrc = {}, cntKind = {}; const queue = [];
  const WATCH_FIRST = +env.WATCH_QUEUE || 60;
  const wFirst = uniq.filter((c) => c.watch).slice(0, WATCH_FIRST), wSet = new Set(wFirst);
  const ordered = [...wFirst, ...uniq.filter((c) => !wSet.has(c))];
  for (const c of ordered) {
    if (queue.length >= cap) break;
    const ks = String(c.source).toLowerCase();
    if ((cntSrc[ks] || 0) >= perSource || (cntKind[c.via] || 0) >= (KIND_CAP[c.via] ?? 999)) continue;
    cntSrc[ks] = (cntSrc[ks] || 0) + 1; cntKind[c.via] = (cntKind[c.via] || 0) + 1; queue.push(c);
  }
  // articles publiés sans IA lors d'un passage précédent : on retente leur classement en priorité
  const pendingOld = feedDoc.items.filter((x) => x.pending).sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, 100)
    .map((x) => ({ id: x.id, url: x.url, title: x.orig || x.title, snippet: x.summary || "", source: x.source, ts: x.ts, tier: x.confidence === "haute" ? "primary" : "press", conf: x.confidence, domain: hostOf(x.url), pendingOld: true, research: x.category === "recherche" }));
  queue.unshift(...pendingOld);
  log(`À classer : ${queue.length} (sur ${uniq.length} nouveaux uniques ; ${untrusted} écartés car média hors liste de confiance)`);

  // classement Gemini
  const added = []; let rejectedNow = 0; let classifier = null; let calls = 0; const handled = new Set(); const dropIds = new Set();
  if (queue.length && env.GEMINI_API_KEY) {
    const pacificDay = pacificDayOf(nowMs);
    const gs = state.gemini && state.gemini.date === pacificDay ? state.gemini : { date: pacificDay, dead: [] };
    classifier = await makeClassifier(env, fetchImpl, log, gs.dead);
    const BATCH = +env.GEMINI_BATCH || 50; const maxCalls = +env.GEMINI_MAX_CALLS || 3;
    const batches = []; for (let b = 0; b < queue.length; b += BATCH) batches.push(queue.slice(b, b + BATCH));
    const failed = []; const maxTotal = maxCalls + 2; const budgetMs = (+env.RUN_BUDGET_S || 840) * 1000; let consecFail = 0;
    for (let bi = 0; bi < batches.length || (failed.length && calls < maxTotal); bi++) {
      const slice = bi < batches.length ? batches[bi] : failed.shift();
      if (Date.now() - started > budgetMs) { log("Budget de temps atteint : arrêt du classement"); classifier.state.diag.push("budget de temps atteint, reste à classer au prochain passage"); break; }
      if (!slice || calls >= maxTotal || (bi < batches.length && calls >= maxCalls)) break;
      const res = await classifier.call(slice.map((c, i) => ({ i, source: c.source, title: c.title, snippet: (c.snippet || "").slice(0, 400), date: c.ts.slice(0, 10) })));
      calls++;
      if (!res) {
        log("Gemini : " + classifier.state.error);
        if (classifier.state.fatal || ++consecFail >= 2) break;
        if (!slice.retried) { slice.retried = true; failed.push(slice); }
        await sleep(+env.GEMINI_PAUSE_MS || 30000);
        continue;
      }
      consecFail = 0;
      const by = new Map(res.map((r) => [r.i, r]));
      slice.forEach((c, i) => {
        const r = by.get(i); if (!r) return;
        handled.add(c.id);
        { // garde-fou « billion / trillion » : réécrit en milliards si l'ordre de grandeur est juste, sinon refuse la traduction
          const gsrc = `${c.title} ${c.snippet || ""}`;
          for (const k of ["title_fr", "summary_fr", "why_fr"]) if (r[k]) r[k] = normalizeFr(k === "title_fr" ? c.title : gsrc, String(r[k]));
          if (r.title_fr && !(unitsOk(c.title, r.title_fr, "fr", true) && digitsOf(stripAmounts(r.title_fr)).every((d) => new Set(digitsOf(stripAmounts(c.title))).has(d)))) r.title_fr = "";
          if (r.summary_fr && !unitsOk(gsrc, r.summary_fr, "fr")) r.summary_fr = "";
        }
        const y = c.pendingOld ? null : (yieldStats[yk(c)] ||= { k: 0, r: 0 });
        const forced = !r.relevant && c.watch && W && watchCandidateOk(c, W);
        if (!r.relevant && !forced) {
          rejected[c.id] = nowMs; rejectedNow++; if (c.pendingOld) dropIds.add(c.id); else y.r++;
          rejSamples.push({ ti: c.title.slice(0, 110), s: c.source, r: String(r.reason || "").slice(0, 70), d: new Date(nowMs).toISOString().slice(0, 10) }); if (rejSamples.length > 60) rejSamples.shift();
          return;
        }
        if (y) y.k++;
        const conf = c.conf || ((c.tier === "primary" || domainIn(c.domain, Q.primaryDomains || [])) ? "haute" : "moyenne");
        const country = refineCountry(COUNTRIES.includes(r.country) ? r.country : (c.hint && COUNTRIES.includes(c.hint) ? c.hint : "OTHER"), `${r.title_fr || c.title} ${r.summary_fr || ""} ${c.title}`);
        added.push({
          id: c.id, ts: c.ts, title: (r.title_fr || c.title).trim(), orig: c.title.slice(0, 200), summary: (r.summary_fr || "").trim().slice(0, 300),
          country, category: CATEGORIES.includes(r.category) ? r.category : (c.research ? "recherche" : "adoption"),
          importance: Math.min(3, Math.max(1, Math.round(r.importance) || 1)), layer: LAYERS.includes(r.layer) ? r.layer : "Autre",
          source: c.source, url: c.url, confidence: conf,
          ...(whyOk(r, c) ? { why: String(r.why_fr).trim().replace(/\s+/g, " ") } : {}),
          ...(r.trading === true ? { trading: true } : {}),
          ...enFields(r, c, whyOk(r, c)),
        });
      });
    }
  } else if (queue.length) log("GEMINI_API_KEY absente : aucun article classé");

  // secours : les articles non classés par l'IA sont publiés tels quels (titre d'origine), à reclasser plus tard
  let fallback = 0;
  for (const c of queue) {
    if (handled.has(c.id) || c.pendingOld) continue;
    if (!c.watch && !(AI_RE.test(`${c.title} ${c.snippet || ""}`) || AI_CJK.test(`${c.title} ${c.snippet || ""}`))) continue;
    const rc = ruleClassify(c);
    added.push({ id: c.id, ts: c.ts, title: c.title.trim(), orig: c.title.slice(0, 200), summary: (c.snippet || "").slice(0, 260), country: rc.country, category: rc.category, importance: 1, layer: rc.layer, source: c.source, url: c.url, confidence: (c.tier === "primary" || domainIn(c.domain, Q.primaryDomains || [])) ? "haute" : "moyenne", pending: true });
    fallback++;
  }

  // fusion et purge
  const byId = new Map();
  for (const it of [...feedDoc.items, ...added]) byId.set(it.id, it);
  for (const id of dropIds) byId.delete(id);
  let keep = [...byId.values()].filter((it) => !isHubPage({ title: it.title, title_en: it.title_en, url: it.url })).filter((it) => nowMs - new Date(it.ts).getTime() < (it.importance >= 3 ? 180 : it.importance === 2 ? 120 : 45) * 86400000)
    .sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, 1500);
  { // garde sur les gros chiffres : en attente de recoupement par un autre média, avant tout usage en aval (regroupements, À retenir, chiffres clés…)
    const fastW = (await readJson("fast-feed.json", { items: [] })).items || [];
    keep = await guardFlux({ dataDir, flux: "main", items: keep, witnesses: fastW, now: nowMs, log });
  }

  // Aujourd'hui : 5 puces « À retenir » (focus.json)
  const pacificNow = pacificDayOf(nowMs);
  const mkGen = (system, schema, task) => env.GEMINI_API_KEY && !classifier?.state.fatal ? async (inputs) => {
    classifier ||= await makeClassifier(env, fetchImpl, log, state.gemini && state.gemini.date === pacificNow ? state.gemini.dead : []);
    if (classifier.state.fatal) return null;
    return classifier.call(inputs, { system, schema, task });
  } : null;
  // titres restés dans une autre écriture + version anglaise des articles (par lots, les plus récents d'abord)
  let tr = { changed: 0, reason: "erreur" };
  try { tr = await translateMissing({ items: keep, generate: mkGen(TRANSLATE_SYSTEM, TRANSLATE_SCHEMA, "translation"), max: +env.TRANSLATE_BATCH || 60, rounds: +env.TRANSLATE_ROUNDS || 3 }); }
  catch (e) { tr.reason = String(e.message || e).slice(0, 120); }
  log("Traductions : " + tr.reason + (tr.left ? ` (reste ${tr.left})` : ""));
  // liens Google News → adresse réelle du média (les liens Google affichent parfois une page « automated queries »)
  let gl = { changed: 0, failed: 0, left: 0, reason: "erreur" };
  try { gl = await resolveGoogleLinks({ items: keep, fetchImpl, max: +env.GNEWS_MAX || 0, log }); }
  catch (e) { gl.reason = String(e.message || e).slice(0, 120); }
  // Watchlist : articles rattachés à un composant de l'infrastructure (hors trading), conservés au-delà du flux principal ; ne bloque jamais la collecte
  const watchPrev = await readJson("watch.json", null);
  let watchRes = { doc: null, summary: { reason: W ? "erreur" : "watchlist.json absente" } };
  try { if (W) watchRes = buildWatch({ prev: watchPrev, items: keep, W, now: nowMs }); }
  catch (e) { watchRes.summary.reason = String(e.message || e).slice(0, 120); }
  log("Watchlist : " + (watchRes.summary.total != null ? `${watchRes.summary.total} articles rattachés (${watchRes.summary.tagged} mis à jour)` : watchRes.summary.reason));
  // Actualités regroupées : un titre et un résumé par actualité couverte par plusieurs médias (le flux rapide est pris en compte) ; ne bloque jamais la collecte
  const storiesPrev = await readJson("stories.json", null);
  let stories = { doc: null, reason: "erreur" };
  try {
    const fastDoc = await readJson("fast-feed.json", { items: [] }), pool = new Map();
    for (const x of fastDoc.items || []) pool.set(x.id, x);
    for (const x of keep) pool.set(x.id, x);
    const built = buildStories({ items: [...pool.values()], prev: storiesPrev, now: nowMs });
    const sum = await summarizeStories({ stories: built, byId: pool, generate: mkGen(STORY_SYSTEM, STORY_SCHEMA, "stories") });
    stories = { doc: { v: 1, generated_at: new Date(nowMs).toISOString(), stories: built }, reason: `${built.length} histoire(s) ; ${sum.reason}` };
  } catch (e) { stories.reason = String(e.message || e).slice(0, 120); }
  log("Actualités regroupées : " + stories.reason);
  const generateFocus = mkGen(FOCUS_SYSTEM, FOCUS_SCHEMA, "focus");
  const focusPrev = await readJson("focus.json", null);
  let focus = { doc: focusPrev, regenerated: false, reason: "erreur" };
  try { focus = await makeFocus({ items: keep, now: nowMs, prev: focusPrev, generate: generateFocus, modelName: () => classifier?.state.model || null }); }
  catch (e) { focus.reason = String(e.message || e).slice(0, 120); }
  log("À retenir : " + focus.reason);
  // Chiffres clés de la Une : 3 chiffres tirés des articles collectés, une mise à jour par jour ; ne bloque jamais la collecte
  const figPrev = await readJson("chiffres.json", null);
  // communiqués de résultats officiels (SEC) : réservés aux chiffres clés, jamais ajoutés au fil ni au briefing
  const srcPrev = await readJson("chiffres-src.json", null);
  let resSrc = { doc: srcPrev, added: 0, reason: "erreur" };
  try { resSrc = await collectResults({ cfg, env: e2, http, now: nowMs, prev: srcPrev, log }); }
  catch (e) { resSrc.reason = String(e.message || e).slice(0, 120); }
  log("Communiqués de résultats : " + resSrc.reason);
  // Lecture des derniers communiqués des sources primaires (faits de tension, citation vérifiée mot pour mot) : alimente la tension v2 ; ne bloque jamais la collecte
  const lectPrev = await readJson("faits-lus.json", null);
  let lect = { doc: lectPrev, read: 0, reason: "erreur" };
  try { lect = await collectLectures({ list: JSON.parse(await fs.readFile(path.join(HERE, "listes", "communiques.json"), "utf8")), env: e2, http, now: nowMs, prev: lectPrev, generate: mkGen(LECT_SYSTEM, LECT_SCHEMA, "lectures"), log, max: +env.LECTURE_MAX || 4 }); }
  catch (e) { lect.reason = String(e.message || e).slice(0, 120); }
  log("Lecture des communiqués : " + lect.reason);
  // Lecture de pages publiques gratuites (TrendForce, SK hynix) et des titres/résumés du fil : faits de tension pour la v2 ; ne bloque jamais la collecte
  const pagesPrev = await readJson("faits-pages.json", null);
  let pgs = { doc: pagesPrev, read: 0, reason: "erreur" };
  try { pgs = await collectPages({ list: JSON.parse(await fs.readFile(path.join(HERE, "listes", "pages-lues.json"), "utf8")), http: (u, o = {}) => http(u, { ...o, retries: 0 }), feed: { items: keep }, now: nowMs, prev: pagesPrev, generate: mkGen(PAGES_SYSTEM, PAGES_SCHEMA, "pages"), log }); }
  catch (e) { pgs.reason = String(e.message || e).slice(0, 120); }
  log("Lecture des pages : " + pgs.reason);
  // Lecture des 10-Q / 10-K (engagements d'achat, capacité, délais) : une seule requête Gemini, au plus 3 sociétés par passage ; ne bloque jamais la collecte
  const depPrev = await readJson("faits-depots.json", null);
  let dep = { doc: depPrev, read: 0, reason: "erreur" };
  try { dep = await collectDepots({ list: JSON.parse(await fs.readFile(path.join(HERE, "listes", "communiques.json"), "utf8")), env: e2, http, now: nowMs, prev: depPrev, generate: mkGen(PAGES_SYSTEM, PAGES_SCHEMA, "pages"), log, max: +env.DEPOTS_MAX || 3 }); }
  catch (e) { dep.reason = String(e.message || e).slice(0, 120); }
  log("Lecture des dépôts 10-Q/10-K : " + dep.reason);
  let figs = { doc: figPrev, regenerated: false, reason: "erreur" };
  try { figs = await makeFigures({ items: [...keep, ...((resSrc.doc && resSrc.doc.items) || [])], now: nowMs, prev: figPrev, generate: mkGen(FIG_SYSTEM, FIG_SCHEMA, "figures"), modelName: () => classifier?.state.model || null }); }
  catch (e) { figs.reason = String(e.message || e).slice(0, 120); }
  log("Chiffres clés : " + figs.reason);

  // Capex et revenus déclarés à la SEC (XBRL) : ne bloque jamais la collecte
  let secRes = { doc: null, summary: { refreshed: false, reason: "erreur" } };
  try { secRes = await collectSec({ ua: env.SEC_USER_AGENT, fetchImpl, prev: await readJson("sec.json", null), now: nowMs, sleep: opts.sleep, log }); }
  catch (e) { secRes.summary.reason = String(e.message || e); log("SEC XBRL : " + secRes.summary.reason); }

  // Parts de marché relues à la source (Counterpoint, TrendForce) : ne bloque jamais la collecte, garde l'ancien chiffre en cas d'échec
  const sharesPrev = await readJson("shares.json", null);
  let sharesRes = { doc: null, summary: { refreshed: false, reason: "erreur" } };
  try { sharesRes = await collectShares({ prev: sharesPrev, fetchImpl, now: nowMs, sleep: opts.sleep, log }); }
  catch (e) { sharesRes.summary.reason = String(e.message || e); log("Parts de marché : " + sharesRes.summary.reason); }

  // Courbes et camemberts d'évolution (Epoch, SEC, Census, Counterpoint) : même règle, l'ancien résultat reste en cas d'échec
  const seriesPrev = await readJson("series.json", null);
  let evoRes = { doc: null, summary: { refreshed: false, reason: "erreur" }, alerts: [] };
  try { evoRes = await collectEvolution({ prev: seriesPrev, ua: env.SEC_USER_AGENT, fetchImpl, now: nowMs, sleep: opts.sleep, log }); }
  catch (e) { evoRes.summary.reason = String(e.message || e); log("Évolution : " + evoRes.summary.reason); }

  // Trafic web mensuel et VC trimestriel : sources publiques, cadence bornée, sans Gemini.
  const indicatorsPrev=await readJson("indicators.json",null);
  let indicatorsDoc=indicatorsPrev;
  try {
    const pm=await collectPublicMarket({series:evoRes.doc||seriesPrev,shares:sharesRes.doc||sharesPrev,indicators:indicatorsPrev,http,now:nowMs,log});
    evoRes.doc=pm.series;sharesRes.doc=pm.shares;indicatorsDoc=pm.indicators;
    evoRes.summary.public_market=pm.summary;
    (sharesRes.summary.charts??={}).traffic_share=pm.summary.traffic.state;
  } catch(e){log("Marché public : "+String(e.message||e).slice(0,160));}

  try {
    const extra=await collectExtraShares({shares:sharesRes.doc||sharesPrev,http,now:nowMs});
    sharesRes.doc=extra.doc;sharesRes.summary.extra=extra.summary;
  } catch(e){log("Parts publiques : "+String(e.message||e).slice(0,120));}

  const marketPrev=await readJson("market.json",null);
  let marketDoc=marketPrev,officialState=state.official_announcements||{};
  try {
    const official=await collectOfficial({series:evoRes.doc||seriesPrev,market:marketPrev,items:[...keep,...cands,...((await readJson("fast-feed.json",{items:[]})).items||[])],http,previous:officialState,now:nowMs});
    evoRes.doc=official.series;marketDoc=official.market;officialState=official.state;evoRes.summary.official_announcements=official.summary;
  }catch(e){log("Annonces officielles : "+String(e.message||e).slice(0,140));}

  // Fiches de l'infrastructure (chain.json) : nouveaux trimestres lus à la source (SEC, courbe capex) si tous les contrôles passent ; sinon alerte de fraîcheur
  const chainPrev = await readJson("chain.json", null);
  let chainRes = { chain: chainPrev, changes: [], skipped: [], stale: [] };
  try { if (chainPrev) chainRes = await updateChain({ chain: chainPrev, secCache: await readJson("sec-acteurs.json", null), series: evoRes.doc || seriesPrev, shares: sharesRes.doc || sharesPrev, ua: env.SEC_USER_AGENT, fetchImpl, now: nowMs, sleep: opts.sleep, log }); }
  catch (e) { log("Fiches infrastructure : " + String(e.message || e)); }
  // DRAM : communiqué trimestriel, vérifié par parseur dédié, sans appel IA.
  let dramRes={changed:false,reason:"pas de collecte"};
  if(chainRes.chain) {
    const candidate=structuredClone(chainRes.chain);
    dramRes=await collectDram({chain:candidate,fetchImpl,now:nowMs});
    if(dramRes.changed){chainRes.chain=candidate;chainRes.changes.push({key:"dram",added:dramRes.period?[dramRes.period]:[]});chainRes.stale=staleCharts(candidate,nowMs);}
  }
  // Sources structurées des chaînes : deux rapports financiers et cinq comptages GCAT.
  // Limite de 7 lectures/jour, fenêtres de résultats pour TSMC/ASML ; aucun modèle.
  let quarterReports={changed:[],errors:[],requests:0};
  const chainSpacePrev=await readJson("chain-espace.json",null),chainSpace=chainSpacePrev?structuredClone(chainSpacePrev):null;
  let fleetRes={changed:false,reason:"non exécuté",requests:0};
  if(chainRes.chain){const candidate=structuredClone(chainRes.chain);quarterReports=await collectQuarterReports({chain:candidate,fetchImpl,ua:env.SEC_USER_AGENT,now:nowMs});if(quarterReports.changed.length){chainRes.chain=candidate;chainRes.changes.push(...quarterReports.changed.map(key=>({key,added:[]})));chainRes.stale=staleCharts(candidate,nowMs);}}
  let activeRes={changed:false,requests:0};
  if(chainRes.chain){activeRes=await collectActiveSatellites({chain:chainRes.chain,fetchImpl,now:nowMs});if(activeRes.changed)chainRes.changes.push({key:"olnc-active",added:[]});}
  if(chainSpace)fleetRes=await collectFleets({space:chainSpace,fetchImpl,now:nowMs});
  log(`Chaînes structurées : ${quarterReports.requests} rapport(s), ${fleetRes.requests} lecture(s) GCAT ; ${fleetRes.reason}`);
  log(`Fiches infrastructure : ${chainRes.changes.length} mise(s) à jour, ${chainRes.stale.length} série(s) à actualiser`);

  // Fiches « Acteurs » : chiffres SEC des sociétés cotées de la chaîne (sec-acteurs.json), puis assemblage sans IA (acteurs.json)
  const secActPrev = await readJson("sec-acteurs.json", null), actPrev = await readJson("acteurs.json", null);
  let secAct = { doc: secActPrev, summary: { refreshed: false, reason: "erreur" } }, acteurs = null;
  try { secAct = await collectSec({ ua: env.SEC_USER_AGENT, fetchImpl, prev: secActPrev, now: nowMs, companies: SEC_ACTORS, metrics: ["revenue", "capex", "backlog", "stakes"], maxAgeH: 24, sleep: opts.sleep, log }); }
  catch (e) { secAct.summary.reason = String(e.message || e); log("SEC acteurs : " + secAct.summary.reason); }
  // Chiffres en direct de chaque domaine (modules du domaine, ex. lancements orbitaux de l'Espace, et revenus SEC des sociétés cotées) ; une source en échec garde l'ancienne valeur
  const DOM = {};
  for (const pk of PACKS) {
    const prev = await readJson(dataFile(pk, "live"), null);
    let live = { doc: prev, summary: { reason: "erreur" } };
    try { live = await collectLive({ pack: pk, ua: env.SEC_USER_AGENT, fetchImpl, prev, now: nowMs, sleep: opts.sleep, log }); }
    catch (e) { log(`${pk.slug} en direct : ` + String(e.message || e)); }
    DOM[pk.slug] = { pack: pk, live, livePrev: prev };
  }
  // Page Marché : capex réel des cinq géants et dette levée (SEC) ; une source en échec garde l'ancienne valeur
  const mlPrev = await readJson("marche-live.json", null);
  let mlive = { doc: mlPrev, summary: {} };
  try { mlive = await collectMarcheLive({ ua: env.SEC_USER_AGENT, fetchImpl, sec: secRes.doc, prev: mlPrev, now: nowMs, sleep: opts.sleep, log }); }
  catch (e) { log("Marché en direct : " + String(e.message || e)); }
  if(indicatorsDoc)indicatorsDoc=structuredClone(indicatorsDoc);
  if(marketDoc)marketDoc=structuredClone(marketDoc);
  // Rapports de sociétés et réseau sol : six lectures HTTP max, échéances calendaires, aucune IA.
  let narrative={state:state.narrative||{},summary:{requests:0,errors:[]},changes:{}};
  try {
    narrative=await collectNarrative({chain:chainRes.chain,space:chainSpace,indicators:indicatorsDoc,market:marketDoc,http,ua:env.SEC_USER_AGENT,previous:state.narrative,now:nowMs});
    if(narrative.changes.chain&&chainRes.chain){chainRes.changes.push({key:"narrative",added:[]});chainRes.stale=staleCharts(chainRes.chain,nowMs);}
    if(narrative.changes.space)fleetRes.changed=true;
    projectNarrative({indicators:indicatorsDoc,market:marketDoc,series:evoRes.doc||seriesPrev,marcheLive:mlive.doc},nowMs);
  }catch(e){log("Rapports spécialisés : "+String(e.message||e).slice(0,140));}
  // Revenus par activité IA (communiqués de résultats officiels) ; ne bloque jamais la collecte
  const segPrev = await readJson("segments.json", null);
  let seg = { doc: segPrev, reason: "erreur" };
  try { seg = await collectSegments({ http, ua: env.SEC_USER_AGENT, now: nowMs, prev: segPrev, log, ...(opts.sleep ? { pause: 0 } : {}) }); }
  catch (e) { seg.reason = String(e.message || e).slice(0, 120); }
  log("Revenus par activité : " + seg.reason);
  // Compléments stricts de rapports SEC : cache par accession, plafonné et vérifié quotidiennement, sans Gemini.
  try {
    const marketReports=await collectMarketReports({http,ua:env.SEC_USER_AGENT,prev:segPrev?.market_reports,segments:seg.doc,now:nowMs,log,...(opts.sleep?{sleep:opts.sleep}: {})});
    if(seg.doc&&marketReports.doc)seg.doc={...seg.doc,market_reports:marketReports.doc};
    evoRes.summary.market_reports=marketReports.summary;
  } catch(e){log("Rapports marché : "+String(e.message||e).slice(0,120));}
  // Projection locale des chiffres SEC déjà collectés, aucun nouvel appel.
  try {
    const projected=projectFinancialSeries({series:evoRes.doc||seriesPrev,segments:seg.doc,sec:secAct.doc,now:nowMs});
    evoRes.doc=projected.doc; evoRes.summary.financial_projection=projected.report;
    projectBacklog(sharesRes.doc,evoRes.doc,nowMs);
    if(projectMenloChain(chainRes.chain,sharesRes.doc,nowMs))chainRes.changes.push({key:"models",added:[]});
    if(projectCapexChain(chainRes.chain,marketDoc,nowMs))chainRes.changes.push({key:"capexD",added:[]});
    log("Courbes financières (SEC): "+JSON.stringify(projected.report));
  } catch(e){log("Projection des courbes financières : "+String(e.message||e).slice(0,160));}
  // Taux de change du jour de clôture des revenus en devise locale ; ne bloque jamais la collecte
  const revEd = JSON.parse(await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "listes", "revenus-editorial.json"), "utf8"));
  const fxPrev = await readJson("fx.json", null);
  let fxRes = { doc: fxPrev, reason: "erreur" };
  try {
    const domFiches = PACKS.flatMap((pk) => Object.values(pk.fiches));
    const ends = [...Object.values((seg.doc && seg.doc.items) || {}), ...Object.values(revEd.items || {}), ...domFiches.map((f) => f.segment)].filter((x) => x && x.cur && x.cur !== "USD").map((x) => x.end || x.filed);
    fxRes = await collectFx({ http, dates: ends, prev: fxPrev, log });
  } catch (e) { fxRes.reason = String(e.message || e).slice(0, 120); }
  log("Taux de change : " + fxRes.reason);
  try { if (chainRes.chain) acteurs = buildActeurs({ chain: chainRes.chain, feed: { items: keep }, sec: secAct.doc, segments: seg.doc, releases: (resSrc.doc && resSrc.doc.items) || [], fiches: JSON.parse(await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "listes", "acteurs-fiches.json"), "utf8")).actors, revenus: revEd, fx: fxRes.doc, now: nowMs }); }
  catch (e) { log("Fiches acteurs : " + String(e.message || e).slice(0, 120)); }
  // Fiches « Acteurs » de chaque domaine : même assemblage sans IA, liste réduite (sociétés « ac » de la watchlist du domaine)
  for (const d of Object.values(DOM)) {
    d.actPrev = await readJson(dataFile(d.pack, "acteurs"), null); d.act = d.actPrev;
    try {
      const chainDom = d.pack.id === "space" && chainSpace ? chainSpace : await readJson(dataFile(d.pack, "chain"), null);
      d.act = buildActeursDomaine({ pack: d.pack, watchlist: JSON.parse(await fs.readFile(path.join(dataDir, "watchlist.json"), "utf8")), chain: chainDom, sec: secAct.doc, live: d.live.doc, fx: fxRes.doc, now: nowMs });
    } catch (e) { log(`Acteurs ${d.pack.slug} : ` + String(e.message || e).slice(0, 120)); }
  }
  log(`Fiches acteurs : ${acteurs ? acteurs.actors.length : 0} fiche(s)`);
  // Voix : ce que disent les dirigeants (presse et vidéos), titres traduits ; ne bloque jamais la collecte
  const voixPrev = await readJson("voix.json", null);
  let voix = { doc: voixPrev, summary: { added: 0, failed: 0, total: 0, reason: "erreur" } };
  try {
    voix = await collectVoix({ http, parseFeed, now: nowMs, prev: voixPrev, log, ...(opts.sleep ? { sleep: opts.sleep } : {}) });
    // les titres déjà traduits restent traduits
    const known = new Map(((voixPrev && voixPrev.people) || []).flatMap((p) => p.items).filter((i) => i.title_fr).map((i) => [i.url, i]));
    for (const it of voix.doc.people.flatMap((p) => p.items)) { const k = known.get(it.url); if (k && k.title === it.title) it.title_fr = k.title_fr; } // seulement si le titre n'a pas changé (titres raccourcis : retraduits)
    voix.summary.translate = (await translateVoix({ doc: voix.doc, generate: mkGen(VOIX_SYSTEM, VOIX_SCHEMA, "voix") })).reason;
    await resolveGoogleLinks({ items: voix.doc.people.flatMap((p) => p.items), fetchImpl, max: +env.GNEWS_MAX || 0, log });
    annotateVoix(voix.doc);
    voix.doc.hot = hotVoix(voix.doc, nowMs); // les titres déjà traduits et les liens résolus sont repris tels quels
  } catch (e) { voix.summary.reason = String(e.message || e).slice(0, 120); }
  log(`Voix : ${voix.summary.total} déclaration(s), ${voix.summary.added} nouvelle(s)${voix.summary.reason ? " — " + voix.summary.reason : ""}`);
  // Insiders de chaque domaine : déclarations des dirigeants du secteur + dépôts SEC Form 4 des sociétés cotées ; ne bloque jamais la collecte
  for (const d of Object.values(DOM)) {
    if (!d.pack.personnes && !d.pack.sec.length) continue;
    d.insPrev = await readJson(dataFile(d.pack, "insiders"), null); d.ins = { doc: d.insPrev, summary: { reason: "erreur" } };
    try {
      d.ins = await collectInsiders({ pack: d.pack, http, parseFeed, ua: env.SEC_USER_AGENT, fetchImpl, now: nowMs, prev: d.insPrev, log, ...(opts.sleep ? { sleep: opts.sleep } : {}) });
      const known = new Map(((d.insPrev && d.insPrev.voix && d.insPrev.voix.people) || []).flatMap((p) => p.items).filter((i) => i.title_fr).map((i) => [i.url, i]));
      for (const it of d.ins.doc.voix.people.flatMap((p) => p.items)) { const k = known.get(it.url); if (k && k.title === it.title) it.title_fr = k.title_fr; }
      d.ins.summary.translate = (await translateVoix({ doc: d.ins.doc.voix, generate: mkGen(VOIX_SYSTEM, VOIX_SCHEMA, "voix") })).reason;
      await resolveGoogleLinks({ items: d.ins.doc.voix.people.flatMap((p) => p.items), fetchImpl, max: +env.GNEWS_MAX || 0, log });
      annotateVoix(d.ins.doc.voix);
    } catch (e) { d.ins.summary.reason = String(e.message || e).slice(0, 120); }
    log(`Insiders ${d.pack.slug} : ${d.ins.doc && d.ins.doc.voix ? d.ins.doc.voix.people.reduce((n, p) => n + p.items.length, 0) : 0} déclaration(s), ${d.ins.doc && d.ins.doc.depots ? d.ins.doc.depots.filter((r) => !r.none).length : 0} dépôt(s) SEC${d.ins.summary.reason ? " — " + d.ins.summary.reason : ""}`);
  }
  // Résumé du jour : un paragraphe de synthèse (à chaque collecte approfondie, au plus toutes les 2 h 30) ; ne bloque jamais la collecte
  const resumePrev = await readJson("resume.json", null);
  let resume = { doc: resumePrev, regenerated: false, reason: "erreur" };
  try {
    resume = await buildResume({ prev: resumePrev, stories: stories.doc || storiesPrev, voix: voix.doc, x: await readJson("x.json", { items: [] }), outlook: await readJson("outlook.json", {}), now: nowMs, generate: mkGen(RESUME_SYSTEM, RESUME_SCHEMA, "resume") });
  } catch (e) { resume.reason = String(e.message || e).slice(0, 120); }
  log("Résumé du jour : " + resume.reason);
  // Finance : libellés haussier/neutre/baissier par article ; ne bloque jamais la collecte
  let finPrev = await readJson("finance.json", null), finPurged = false;
  if (finPrev) { const r = purgeIds(finPrev, await idsConnus(dataDir)); if (r.n) { log(`Garde chiffres — ${r.n} entrée(s) retirée(s) de finance.json`); finPrev = r.doc; finPurged = true; } } // finance reprend ses entrées précédentes : on en retire les articles retenus
  let fin = { doc: finPrev, reason: "erreur" };
  try {
    const xd = await readJson("x.json", { items: [] }), vd = voix.doc || (await readJson("voix.json", { people: [] }));
    const insiders = [
      ...(xd.items || []).map((it) => ({ id: it.id, ts: it.ts, who: xd.who?.[it.handle]?.name || "@" + it.handle, text: it.text_fr || it.text || it.title })),
      ...(vd.people || []).flatMap((p) => (p.items || []).map((n) => ({ id: n.url, ts: n.ts, who: p.n, text: n.title_fr || n.title }))),
    ];
    fin = await buildFinance({ insiders, generateInsiders: mkGen(INSIDER_SYSTEM, INSIDER_SCHEMA, "finance-insiders"), acteurs, feed: { items: keep }, outlook: await readJson("outlook.json", {}), prev: finPrev, now: nowMs, generateLabels: mkGen(LABEL_SYSTEM, LABEL_SCHEMA, "finance-labels"), generateGeneral: mkGen(GENERAL_SYSTEM, GENERAL_SCHEMA, "finance-general"), stories: stories.doc || storiesPrev });
  } catch (e) { fin.reason = String(e.message || e).slice(0, 120); }
  log("Finance : " + fin.reason);

  // Recherche : papiers, labos de modèles, recherche des hyperscalers, agences ; ne bloque jamais la collecte
  const rechPrev = await readJson("recherche.json", null);
  let rech = { doc: rechPrev, summary: { total: 0, added: 0, reason: "erreur" } };
  try {
    const rsrc = opts.rechercheSources || JSON.parse(await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "listes", "recherche-sources.json"), "utf8")).sources;
    rech = await collectRecherche({ sources: rsrc, http: (u, o = {}) => http(u, { ...o, retries: 0 }), generate: mkGen(RECH_SYSTEM, RECH_SCHEMA, "recherche"), translate: mkGen(VOIX_SYSTEM, VOIX_SCHEMA, "voix"), prev: rechPrev, now: nowMs, log, batch: +env.RECH_BATCH || 20, rounds: +env.RECH_ROUNDS || 2, ...(opts.sleep ? { sleep: opts.sleep } : {}) });
    await resolveGoogleLinks({ items: rech.doc.items, fetchImpl, max: +env.GNEWS_MAX || 0, log });
  } catch (e) { rech.summary.reason = String(e.message || e).slice(0, 120); }
  log(`Recherche : ${rech.summary.total} entrée(s), ${rech.summary.added} nouvelle(s)${rech.summary.failed ? `, ${rech.summary.failed} flux en échec` : ""} — ${rech.summary.reason}`);

  // carte des datacenters (Epoch AI, CC BY 4.0) : une panne de la source garde la carte précédente
  const dcPrev = await readJson("datacenters.json", null);
  const extraPrev=await readJson("dc-extra.json",null), fabsPrev=await readJson("fabs.json",null);
  const sitesRes=await collectVerifiedSites({extra:extraPrev,fabs:fabsPrev,fetchImpl,ua:env.SEC_USER_AGENT,now:nowMs,log});
  // Veille mutualisée : stock de preuves par site, pas de remplacement des capacités historiques.
  // État du budget et de la rotation dans state.json (non chargé par les visiteurs).
  let industrialRes={fabs:sitesRes.fabs,extra:sitesRes.extra,state:state.industrial,summary:{reason:"erreur"}};
  try {
    industrialRes=await collectIndustrial({fabs:sitesRes.fabs,extra:sitesRes.extra,
      feeds:[{items:keep},await readJson("fast-feed.json",{items:[]}),watchRes.doc],
      previous:state.industrial||{},fetchImpl,parseFeed,
      resolveLinks:(items,max)=>resolveGoogleLinks({items,max,fetchImpl,log,...(opts.sleep?{sleep:opts.sleep}:{})}),
      now:nowMs,log,enabled:env.INDUSTRIAL_WATCH!=="0"});
    sitesRes.fabs=industrialRes.fabs;sitesRes.extra=industrialRes.extra;
  } catch(e){industrialRes.summary.reason=String(e.message||e).slice(0,120);log("Veille industrielle : "+industrialRes.summary.reason);}
  let dcRes = { doc: null, summary: { reason: "erreur" } };
  try {
    const seed = JSON.parse(await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "listes", "geo-seed.json"), "utf8"));
    dcRes = await collectDatacenters({ fetchImpl, prev: dcPrev, seed, now: nowMs, log, ...(opts.sleep ? { sleep: opts.sleep } : {}) });
  } catch (e) { dcRes.summary.reason = String(e.message || e).slice(0, 120); }
  if(dcRes.doc){dcRes.doc.checked_at=new Date(nowMs).toISOString();dcRes.doc.attempted_at=dcRes.doc.checked_at;}
  else if(dcPrev){dcRes.doc={...dcPrev,attempted_at:new Date(nowMs).toISOString(),check_error:dcRes.summary.reason};}
  log(`Datacenters : ${dcRes.summary.sites != null ? dcRes.summary.sites + " site(s) localisé(s), " + dcRes.summary.unplaced + " sans coordonnées" : "carte précédente gardée — " + dcRes.summary.reason}`);

  // textes des pages de données en anglais (public/data/en.json) : par lots, ne bloque jamais la collecte
  const enPrev = await readJson("en.json", {});
  let enRes = { dict: enPrev, changed: false, added: 0, left: 0, reason: "erreur" };
  try {
    const docs = [marketDoc || {}, await readJson("layers.json", {}), evoRes.doc || seriesPrev || {}, sharesRes.doc || sharesPrev || {}, indicatorsDoc || {}, await readJson("outlook.json", {}), chainRes.chain || {}, { roles: [...new Set(((await readJson("voix.json", {})).people || []).map((p) => p.role).filter(Boolean))] }, acteurs ? { actors: acteurs.actors.map((a) => ({ ...a, news: undefined, rivals: undefined })) } : {}, fin.doc ? { fin: fin.doc.companies.map((c) => ({ f: c.fund.map((f) => f.text), w: c.labels.map((l) => l.why), c: ["bear", "base", "bull"].flatMap((k) => (c.cases?.[k] || []).map((p) => p.t)) })), m: (fin.doc.macro || []).map((m) => m.text), g: (fin.doc.general || []).map((l) => l.why).filter(Boolean) } : {}, ...(await Promise.all(["chain-espace.json", "acteurs-espace.json", "espace-live.json", "domaines.json", "insiders-espace.json"].map((f) => readJson(f, {})))), { st: { e: (await readJson("status.json", {})).last_run?.errors || [], r: ((await readJson("status.json", {})).last_run?.rejected_samples || []).map((x) => x.r) } }];
    enRes = await translateData({ docs, prev: enPrev, generate: mkGen(I18N_SYSTEM, I18N_SCHEMA, "i18n"), batch: +env.I18N_BATCH || 50, rounds: +env.I18N_ROUNDS || 3 });
  } catch (e) { enRes.reason = String(e.message || e).slice(0, 120); }
  log("Textes en anglais : " + enRes.reason + (enRes.left ? ` (reste ${enRes.left})` : ""));

  const status = await readJson("status.json", {});
  const errors = [...evoRes.alerts];
  for(const e of narrative.summary.errors||[])errors.push("Rapport spécialisé "+e.key+" : "+e.error+" ; ancienne valeur conservée");
  if(chainRes.chain?.fm?.hbm?.chart?.check_error)errors.push("DRAM : lecture impossible, ancien chiffre conservé ("+chainRes.chain.fm.hbm.chart.check_error+")");
  const sitesFailed=(sitesRes.extra?.sites||[]).filter(x=>x.capacity_check?.check_error||x.operator_directory_attempt?.check_error).length+(sitesRes.fabs?.fabs||[]).filter(x=>x.operation_check?.check_error||x.annual_fab_profile?.check_error).length+(sitesRes.fabs?.tsmc_annual_check?.check_error?1:0);
  if(sitesFailed)errors.push("Sites officiels : "+sitesFailed+" vérifications en échec, données précédentes conservées");
  if(dcRes.doc?.check_error)errors.push("Epoch datacenters : "+dcRes.doc.check_error);
  for (const c of sharesRes.doc?.charts || []) if (c.auto && c.check_error) errors.push(`Parts de marché « ${c.title} » : lecture impossible, ancien chiffre conservé (${c.check_error})`);
  for (const d of Object.values(DOM)) for (const m of modulesOf(d.pack)) { const w = m.stale?.(d.live.doc?.[m.key], nowMs); if (w) errors.push(w); }
  { const ft = mlive.doc?.debt?.fetched_at; if (!ft || nowMs - Date.parse(ft) > 36 * 3600e3) errors.push("Marché : dette SEC non vérifiée depuis plus de 36 h"); }
  { const ft = resume.doc?.generated_at; if (!ft || nowMs - Date.parse(ft) > 8 * 3600e3) errors.push("Résumé du jour : non régénéré depuis plus de 8 h (" + resume.reason + ")"); }
  try {
    const sm = staleMarche({ market: marketDoc, ind: indicatorsDoc, shares: sharesRes.doc||sharesPrev, outlook: await readJson("outlook.json", null), series: evoRes.doc||seriesPrev }, nowMs);
    if (sm.length) errors.push(`Page Marché : ${sm.length} chiffre(s) à revoir — ` + sm.slice(0, 5).map((x) => `« ${x.label} » (${x.as_of})`).join(" ; ") + (sm.length > 5 ? " …" : ""));
  } catch { /* fichiers absents en test */ }
  try {
    for (const pk of PACKS) {
    const sp = staleChain(await readJson(dataFile(pk, "chain"), null), nowMs);
    if (sp.length) errors.push(`Chaîne de valeur ${pk.domaine.label} : ${sp.length} chiffre(s) à revoir, plus vieux que leur seuil — ` + sp.slice(0, 5).map((x) => `« ${x.label} » (${x.as_of})`).join(" ; ") + (sp.length > 5 ? " …" : ""));
    }
  } catch { /* fichier absent ou illisible : signalé par test-figures */ }
  for (const s of chainRes.stale) errors.push(`Fiche « ${s.name} » : le trimestre ${s.due} est attendu, le graphique s'arrête à ${s.last}${s.auto ? " (mise à jour automatique impossible, voir lastRun.chain)" : " (à mettre à jour à la main)"}`);
  if (okCount === 0) errors.push("aucune source n'a répondu");
  if (classifier?.state.error) errors.push(classifier.state.error);
  if (!env.GEMINI_API_KEY) errors.push("GEMINI_API_KEY absente");
  const lastRun = {
    started_at: new Date(started).toISOString(), duration_s: Math.round((Date.now() - started) / 1000),
    candidates: cands.length, new_unique: uniq.length, queued: queue.length, classified_calls: calls, generation_attempts: classifier?.state.calls || 0, gemini_budget: classifier?.state.budget || null, model: classifier?.state.model || null,
    added: added.length, fallback, watch: watchRes.summary.counts ? { total: watchRes.summary.total, counts: watchRes.summary.counts } : watchRes.summary, rejected: rejectedNow, total_items: keep.length, errors, stories: stories.reason, translate: { changed: tr.changed, reason: tr.reason, left: tr.left || 0 }, gnews: { changed: gl.changed, failed: gl.failed, left: gl.left, reason: gl.reason }, i18n: { added: enRes.added, left: enRes.left, reason: enRes.reason }, focus: { regenerated: focus.regenerated, reason: focus.reason, ...(focus.diag && focus.diag.length ? { diag: focus.diag.slice(0, 8) } : {}) }, figures: { regenerated: figs.regenerated, reason: figs.reason, results: resSrc.reason }, ...(seg.unread && seg.unread.length ? { segments_unread: seg.unread } : {}), sec: secRes.summary, acteurs: { n: acteurs ? acteurs.actors.length : 0, sec: secAct.summary }, voix: voix.summary, datacenters: dcRes.summary, sites_verifies:sitesRes.summary, industrial:industrialRes.summary, dram:dramRes, chain_sources:{quarterly:quarterReports,fleets:fleetRes,active_satellites:activeRes,narrative:narrative.summary}, chain: { changes: chainRes.changes, skipped: chainRes.skipped, stale: chainRes.stale.map((s) => s.key) }, shares: sharesRes.summary, evolution: evoRes.summary, resume: { regenerated: resume.regenerated, reason: resume.reason, generated_at: resume.doc?.generated_at || null }, espace_live: DOM.espace?.live.summary, domaines: Object.fromEntries(Object.entries(DOM).map(([k, d]) => [k, d.live.summary])), marche_live: mlive.summary, gemini: classifier?.state.diag || [], yield: Object.entries(yieldStats).map(([name, v]) => ({ name, k: v.k, r: v.r })).sort((a, b) => (b.k + b.r) - (a.k + a.r)).slice(0, 40), rejected_samples: rejSamples.slice(-30).reverse(), sources: health,
  };
  const out = { ...status, last_run: lastRun, last_attempt: new Date().toISOString(), mode: "live" };
  if (okCount > 0) out.updated_at = new Date().toISOString();
  if (!opts.dry) {
    await fs.mkdir(dataDir, { recursive: true });
    if (okCount > 0 && (added.length || tr.changed || gl.changed || gl.failed || keep.length !== feedDoc.items.length)) await fs.writeFile(path.join(dataDir, "feed.json"), JSON.stringify({ items: keep }, null, 1));
    await fs.writeFile(path.join(dataDir, "state.json"), JSON.stringify({ official_announcements:officialState, industrial:industrialRes.state||state.industrial||{}, narrative:narrative.state, promptV: PROMPT_V, yield: yieldStats, rejSamples, newsdata: nd, rejected, gemini: classifier ? { date: pacificDayOf(nowMs), dead: [...classifier.state.dead] } : state.gemini }));
    if (focus.doc) await fs.writeFile(path.join(dataDir, "focus.json"), JSON.stringify(focus.doc, null, 1));
    if (fin.doc && (fin.doc !== finPrev || finPurged)) await fs.writeFile(path.join(dataDir, "finance.json"), JSON.stringify(fin.doc, null, 1));
    if (resume.regenerated && resume.doc) await fs.writeFile(path.join(dataDir, "resume.json"), JSON.stringify(resume.doc, null, 1));
    else if (!resume.doc && resumePrev) await fs.rm(path.join(dataDir, "resume.json"), { force: true }); // trop ancien : retiré plutôt que périmé
    if (stories.doc && JSON.stringify({ ...stories.doc, generated_at: 0 }) !== JSON.stringify({ ...(storiesPrev || {}), generated_at: 0 })) await fs.writeFile(path.join(dataDir, "stories.json"), JSON.stringify(stories.doc));
    if (figs.doc) await fs.writeFile(path.join(dataDir, "chiffres.json"), JSON.stringify(figs.doc, null, 1));
    if (resSrc.doc) await fs.writeFile(path.join(dataDir, "chiffres-src.json"), JSON.stringify(resSrc.doc, null, 1));
    if (lect.doc && JSON.stringify(lect.doc) !== JSON.stringify(lectPrev)) await fs.writeFile(path.join(dataDir, "faits-lus.json"), JSON.stringify(lect.doc, null, 1));
    if (pgs.doc && JSON.stringify(pgs.doc) !== JSON.stringify(pagesPrev)) await fs.writeFile(path.join(dataDir, "faits-pages.json"), JSON.stringify(pgs.doc, null, 1));
    if (dep.doc && JSON.stringify(dep.doc) !== JSON.stringify(depPrev)) await fs.writeFile(path.join(dataDir, "faits-depots.json"), JSON.stringify(dep.doc, null, 1));
    if (watchRes.doc && JSON.stringify({ ...watchRes.doc, updated_at: 0 }) !== JSON.stringify({ ...(watchPrev || {}), updated_at: 0 })) await fs.writeFile(path.join(dataDir, "watch.json"), JSON.stringify(watchRes.doc));
    if (chainRes.changes.length) await fs.writeFile(path.join(dataDir, "chain.json"), JSON.stringify(chainRes.chain, null, 1));
    if(fleetRes.changed&&chainSpace) await fs.writeFile(path.join(dataDir,"chain-espace.json"),JSON.stringify(chainSpace,null,1));
    if (enRes.changed) await fs.writeFile(path.join(dataDir, "en.json"), JSON.stringify(enRes.dict, null, 1));
    if (secRes.doc) await fs.writeFile(path.join(dataDir, "sec.json"), JSON.stringify(secRes.doc, null, 1));
    if (fxRes.doc && JSON.stringify(fxRes.doc) !== JSON.stringify(fxPrev || {})) await fs.writeFile(path.join(dataDir, "fx.json"), JSON.stringify(fxRes.doc, null, 1));
    if (seg.doc && JSON.stringify({ ...seg.doc, updated_at: 0 }) !== JSON.stringify({ ...(segPrev || {}), updated_at: 0 })) await fs.writeFile(path.join(dataDir, "segments.json"), JSON.stringify(seg.doc, null, 1));
    if (secAct.doc && JSON.stringify(secAct.doc) !== JSON.stringify(secActPrev)) await fs.writeFile(path.join(dataDir, "sec-acteurs.json"), JSON.stringify(secAct.doc, null, 1));
    for (const d of Object.values(DOM)) if (d.live.doc && JSON.stringify(d.live.doc) !== JSON.stringify(d.livePrev)) await fs.writeFile(path.join(dataDir, dataFile(d.pack, "live")), JSON.stringify(d.live.doc, null, 1));
    if (mlive.doc && JSON.stringify({ ...mlive.doc, updated_at: 0 }) !== JSON.stringify({ ...mlPrev, updated_at: 0 })) await fs.writeFile(path.join(dataDir, "marche-live.json"), JSON.stringify(mlive.doc, null, 1));
    if (voix.doc && JSON.stringify({ ...voix.doc, generated_at: 0 }) !== JSON.stringify({ ...(voixPrev || {}), generated_at: 0 })) await fs.writeFile(path.join(dataDir, "voix.json"), JSON.stringify(voix.doc, null, 1));
    for (const d of Object.values(DOM)) if (d.ins && d.ins.doc && JSON.stringify({ ...d.ins.doc, generated_at: 0 }) !== JSON.stringify({ ...(d.insPrev || {}), generated_at: 0 })) await fs.writeFile(path.join(dataDir, dataFile(d.pack, "insiders")), JSON.stringify(d.ins.doc, null, 1));
    if (rech.doc && JSON.stringify({ ...rech.doc, generated_at: 0 }) !== JSON.stringify({ ...(rechPrev || {}), generated_at: 0 })) await fs.writeFile(path.join(dataDir, "recherche.json"), JSON.stringify(rech.doc));
    if (dcRes.doc && JSON.stringify(dcRes.doc)!==JSON.stringify(dcPrev)) await fs.writeFile(path.join(dataDir,"datacenters.json"),JSON.stringify(dcRes.doc));
    if (sitesRes.extra && JSON.stringify(sitesRes.extra)!==JSON.stringify(extraPrev)) await fs.writeFile(path.join(dataDir,"dc-extra.json"),JSON.stringify(sitesRes.extra,null,1));
    if (sitesRes.fabs && JSON.stringify(sitesRes.fabs)!==JSON.stringify(fabsPrev)) await fs.writeFile(path.join(dataDir,"fabs.json"),JSON.stringify(sitesRes.fabs,null,1));
    if (acteurs && JSON.stringify({ ...acteurs, generated_at: 0 }) !== JSON.stringify({ ...(actPrev || {}), generated_at: 0 })) await fs.writeFile(path.join(dataDir, "acteurs.json"), JSON.stringify(acteurs));
    for (const d of Object.values(DOM)) if (d.act && JSON.stringify({ ...d.act, generated_at: 0 }) !== JSON.stringify({ ...(d.actPrev || {}), generated_at: 0 })) await fs.writeFile(path.join(dataDir, dataFile(d.pack, "acteurs")), JSON.stringify(d.act));
    if (marketDoc && JSON.stringify(marketDoc)!==JSON.stringify(marketPrev)) await fs.writeFile(path.join(dataDir,"market.json"),fmtMarket(marketDoc));
    if (indicatorsDoc && JSON.stringify(indicatorsDoc)!==JSON.stringify(indicatorsPrev)) await fs.writeFile(path.join(dataDir,"indicators.json"),fmtIndicators(indicatorsDoc));
    if (sharesRes.doc && JSON.stringify(sharesRes.doc) !== JSON.stringify(sharesPrev)) await fs.writeFile(path.join(dataDir, "shares.json"), fmtShares(sharesRes.doc));
    if (evoRes.doc && JSON.stringify(evoRes.doc) !== JSON.stringify(seriesPrev)) await fs.writeFile(path.join(dataDir, "series.json"), fmtSeries(evoRes.doc));
    await fs.writeFile(path.join(dataDir, "status.json"), JSON.stringify(out, null, 1));
  }
  log(`Terminé : +${added.length} articles, ${rejectedNow} écartés, ${keep.length} au total, ${errors.length} alerte(s)`);
  return out;
}
function maxAgeFor(c, base) { return c.watch ? 14 * 86400000 : c.via === "edgar" || c.via === "fedreg" ? 8 * 86400000 : base; }

if (import.meta.url === `file://${process.argv[1]}`) {
  run({ dry: process.argv.includes("--dry") }).then((s) => { if (s.last_run.errors.length) console.log("Alertes :", s.last_run.errors.join(" | ")); }).catch((e) => { console.error(e); process.exit(1); });
}
