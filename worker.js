// What's Going On? — version Cloudflare Workers (gratuit, sans mise en veille). Même comportement que server.js :
// pages statiques (dossier public/), données lues sur GitHub avec cache court, lien Google News résolu au clic, illustrations.
import { isGnewsUrl, resolveOne } from "./collector/gnews.mjs";

const DATA_URL = "https://raw.githubusercontent.com/Clement-portfolio/ai-radar/main/public/data/";
// Fichiers produits pour chaque domaine (collector/domaines/<slug>/) : chain-, acteurs-, insiders-, live-<slug>.json
const DOMAIN_FILE = /^(?:chain|acteurs|insiders|live)-[a-z0-9-]+\.json$/;
const DATA_FILES = new Set(["retro-2026.json", "referentiel.json", "feed.json", "fast-feed.json", "market.json", "layers.json", "status.json", "brief.json", "focus.json", "chiffres.json", "acteurs.json", "acteurs-espace.json", "voix.json", "voix-fast.json", "stories.json", "resume.json", "finance.json", "recherche.json", "x.json", "sec.json", "shares.json", "series.json", "indicators.json", "outlook.json", "chain.json", "chain-espace.json", "tension.json", "tension-history.json", "manifest.json", "revue.json", "en.json", "watch.json", "watchlist.json", "datacenters.json", "fabs.json", "dc-extra.json", "domaines.json", "espace-live.json", "insiders-espace.json", "marche-live.json"]);
// La durée du cache navigateur est volontairement très inférieure aux cadences de collecte.
const QUICK = new Set(["status.json","fast-feed.json","voix-fast.json","stories.json"]);
const SLOW = new Set(["market.json","layers.json","sec.json","shares.json","series.json","indicators.json","outlook.json","chain.json","chain-espace.json","espace-live.json","marche-live.json","en.json","fabs.json","dc-extra.json","datacenters.json","referentiel.json","manifest.json"]);
const browserTTL = name => QUICK.has(name) ? 60 : SLOW.has(name) ? 300 : 120;
const SEC = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };
const GO = new Map(); // lien Google News → adresse réelle (mémoire de l'instance)

const text = (code, body, extra = {}) => new Response(body, { status: code, headers: { ...SEC, "content-type": "text/plain; charset=utf-8", ...extra } });

async function data(name, env) {
  try {
    const r = await fetch(DATA_URL + name, { signal: AbortSignal.timeout(5000), cf: { cacheTtl: 120, cacheEverything: true } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const buf = await r.arrayBuffer();
    JSON.parse(new TextDecoder().decode(buf)); // refuse une réponse tronquée ou une page d'erreur
    return { buf, source: "github" };
  } catch (e) {
    console.error(`données ${name} : ${e.message}`);
    const a = await env.ASSETS.fetch(new Request("https://assets.local/data/" + name)); // copie du dernier déploiement
    if (!a.ok) return null;
    const buf = await a.arrayBuffer();
    JSON.parse(new TextDecoder().decode(buf));
    return { buf, source: "deployment" };
  }
}

export default {
  async fetch(req, env) {
    try {
      const url = new URL(req.url), p = decodeURIComponent(url.pathname);
      if (p === "/healthz") return text(200, "ok");
      if (req.method !== "GET" && req.method !== "HEAD") return text(405, "Method Not Allowed");

      if (p === "/go") {
        const g = url.searchParams.get("u") || "";
        if (!isGnewsUrl(g)) return text(400, "Lien non pris en charge");
        let to = GO.get(g);
        if (!to) { try { to = await resolveOne(g); GO.set(g, to); if (GO.size > 3000) GO.delete(GO.keys().next().value); } catch (e) { console.error("go:", e.message); to = g; } }
        return new Response(null, { status: 302, headers: { ...SEC, location: to, "cache-control": "no-store" } });
      }

      if (p.startsWith("/data/")) {
        const name = p.slice(6);
        if (!DATA_FILES.has(name) && !DOMAIN_FILE.test(name)) return text(404, "Not found");
        const result = await data(name, env);
        if (!result) return text(404, "Not found", { "cache-control": "no-store" });
        const { buf, source } = result;
        return new Response(req.method === "HEAD" ? null : buf, { headers: {
          ...SEC, "content-type": "application/json; charset=utf-8", "x-data-source": source,
          "cache-control": source === "github" ? "public, max-age=" + browserTTL(name) : "no-store"
        } });
      }

      return env.ASSETS.fetch(req);
    } catch (e) { console.error(e); return text(500, "Erreur serveur"); }
  },
};
