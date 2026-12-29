// Veille spécialisée : détecte des pistes dans les flux déjà collectés, sans les assimiler à des faits.
// Cherche un signal de changement et un objet du bon domaine (titre seulement).
const norm = s => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
const signal = /\b(announce\w*|annonce\w*|open\w*|ouvert\w*|launch\w*|lancement\w*|build\w*|construct\w*|expan\w*|production|capacity|capacite|commission\w*|operational|operationnel\w*|delay\w*|retard\w*|market share|part de marche|revenue\w*|revenu\w*|quarter\w*|trimestre\w*|earnings|resultat\w*)\b/;
const rules = {
  fabs: /\b(fab\w*|foundr\w*|fonderie\w*|wafer\w*|semiconductor plant|usine de puces|chip plant)\b/,
  datacenters: /\b(data[ -]?cent[er]+\w*|centre de donnees|campus ia|compute campus|hyperscale\w*)\b/,
  market_shares: /\b(market share|part de marche|parts de marche|hbm|foundry share|compute share|token share)\b/,
  ai_chain: /\b(hbm|dram|gpu|asic|semiconductor\w*|puce\w*|transformer\w*|turbine\w*|cooling|refroidissement|optical|optique|packaging|lithograph\w*)\b/,
  space_chain: /\b(satellite\w*|orbital|orbit\w*|spatial\w*|spacecraft|rocket\w*|fusee\w*|launch vehicle|constellation\w*)\b/
};
export function discover(feeds, limit=20) {
  const out=Object.fromEntries(Object.keys(rules).map(k=>[k,[]]));
  const seen=new Set();
  const items=feeds.flatMap(x=>Array.isArray(x?.items)?x.items:[]).filter(x=>x && !x.pending && typeof x.url==="string" && /^https?:\/\//i.test(x.url) && Number.isFinite(Date.parse(x.ts)));
  items.sort((a,b)=>Date.parse(b.ts)-Date.parse(a.ts)||a.url.localeCompare(b.url));
  for(const x of items) {
    if(seen.has(x.url)) continue;
    seen.add(x.url);
    const title=x.orig||x.title_en||x.title;
    const n=norm([x.title,x.orig,x.title_en].filter(Boolean).join(" "));
    if(!title || !signal.test(n)) continue;
    for(const [domain,rule] of Object.entries(rules)) {
      if(out[domain].length>=limit || !rule.test(n)) continue;
      out[domain].push({title,source:x.source||null,url:x.url,published_at:x.ts,state:"candidate_only"});
    }
  }
  return out;
}
