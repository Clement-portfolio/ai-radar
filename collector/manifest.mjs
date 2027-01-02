// Inventaire des fichiers de public/data : nature, producteur, sources et licences, fraîcheur attendue.
// Génère public/data/manifest.json. Sert de base à la page Sources, aux alertes de fraîcheur et au futur catalogue d'API.
// Règle : on n'affirme une licence que si elle est connue ; sinon « à vérifier ». Rien n'est supposé.
import fs from "node:fs/promises"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { loadPacks, dataFile } from "./domaines/packs.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, "..", "public", "data");

// statut : domaine_public | libre | attribution | a_verifier. exposition : brut (republication possible) | lien_titre (lien et titre seulement).
export const SOURCES = {
  company_announcements: { nom:"Annonces des sociétés et résultats officiels (OpenAI, Alphabet, Meta, Anthropic, Amazon, Microsoft)", statut:"a_verifier", exposition:"lien_titre", note:"Quelques faits numériques explicitement publiés, distinguant annonces, seuils et prévisions." },
  openrouter_rankings: { nom:"OpenRouter (classements publics)", url:"https://openrouter.ai/rankings", statut:"a_verifier", exposition:"lien_titre", note:"Parts hebdomadaires agrégées publiées, sans API ni accès utilisateur." },
  menlo_enterprise: { nom:"Menlo Ventures (State of Enterprise AI)", url:"https://menlovc.com/perspective/2026-the-state-of-enterprise-ai/", statut:"a_verifier", exposition:"lien_titre", note:"Quelques chiffres attribués de l'enquête annuelle ; pas de reproduction du rapport." },
  similarweb_officechai: { nom: "Similarweb (OfficeChai)", url: "https://officechai.com/category/ai/", statut: "a_verifier", exposition: "lien_titre", note: "Trois parts de trafic web mensuelles publiées et attribuées ; aucun tableau ni texte republié." },
  crunchbase_news: { nom: "Crunchbase News", url: "https://news.crunchbase.com/sections/quarterly-and-annual-reports/", statut: "a_verifier", exposition: "lien_titre", note: "Trois chiffres trimestriels mondiaux issus des publications publiques ; aucun accès payant." },
  gcat: { nom: "Jonathan McDowell (GCAT, statistiques de constellations)", url: "https://planet4589.org/space/con/", statut: "attribution", exposition: "brut", note: "Données CC BY ; mention Jonathan McDowell et lien source. Totaux en orbite, actifs ou non." },
  corporate_results: { nom: "TSMC et ASML (publications de résultats)", statut: "a_verifier", exposition: "lien_titre", note: "Uniquement les chiffres publiés ; aucun tableau reproduit." },
  sec: { nom: "SEC EDGAR", url: "https://www.sec.gov", statut: "domaine_public", exposition: "brut", note: "Œuvre du gouvernement fédéral américain. Un User-Agent identifié est exigé (SEC_USER_AGENT)." },
  federal_register: { nom: "Federal Register", url: "https://www.federalregister.gov", statut: "domaine_public", exposition: "brut", note: "Œuvre du gouvernement fédéral américain." },
  census: { nom: "US Census Bureau", url: "https://www.census.gov", statut: "domaine_public", exposition: "brut", note: "Œuvre du gouvernement fédéral américain." },
  arxiv: { nom: "arXiv", url: "https://arxiv.org", statut: "libre", exposition: "brut", note: "Métadonnées descriptives (titre, résumé, auteurs, catégories) en CC0 selon les conditions de l'API ; le texte intégral des articles reste soumis à la licence choisie par leurs auteurs. Mention demandée : « Thank you to arXiv for use of its open access interoperability »." },
  biorxiv: { nom: "bioRxiv", url: "https://www.biorxiv.org", statut: "a_verifier", exposition: "lien_titre" },
  huggingface: { nom: "Hugging Face", url: "https://huggingface.co", statut: "a_verifier", exposition: "lien_titre" },
  iren: { nom: "IREN (capacités des campus)", url: "https://www.iren.com/data-centers", statut: "a_verifier", exposition: "lien_titre", note: "Faits numériques annoncés, pas de texte ni d’images republiés." },
  tsmc: { nom: "TSMC (GIGAFAB)", url: "https://www.tsmc.com/english/dedicatedFoundry/manufacturing/gigafab", statut: "a_verifier", exposition: "lien_titre", note: "Statut d’exploitation déclaré, sans déduire les capacités." },
  epoch: { nom: "Epoch AI", url: "https://epoch.ai", statut: "attribution", exposition: "brut", note: "Attribution exigée, à confirmer sur les conditions du jeu de données utilisé (confiance moyenne)." },
  osm: { nom: "OpenStreetMap (Nominatim)", url: "https://nominatim.openstreetmap.org", statut: "attribution", exposition: "brut", note: "Licence ODbL : attribution obligatoire ; politique d'usage du service de géocodage à respecter." },
  gdelt: { nom: "GDELT", url: "https://www.gdeltproject.org", statut: "a_verifier", exposition: "lien_titre" },
  google_news: { nom: "Google News (flux RSS)", url: "https://news.google.com", statut: "a_verifier", exposition: "lien_titre", note: "Ne jamais republier en données brutes." },
  newsdata: { nom: "NewsData.io (palier gratuit)", url: "https://newsdata.io", statut: "a_verifier", exposition: "lien_titre", note: "Usage commercial à confirmer ; un palier payant est prévu." },
  hn: { nom: "Hacker News (Algolia)", url: "https://hn.algolia.com", statut: "a_verifier", exposition: "lien_titre" },
  pages_web: { nom: "Pages publiques gratuites lues par IA (TrendForce, SK hynix) et titres du fil — faits de tension", statut: "a_verifier", exposition: "lien_titre", note: "Seuls le fait et une courte citation sont conservés, jamais le texte lu. Usage interne (tension v2)." },
  google_dc: { nom:"Google Data Centers (annuaire officiel)", url:"https://www.datacenters.google/locations/", statut:"a_verifier", exposition:"lien_titre", note:"Présence et état de développement déclaré, sans puissance." },
  meta_dc: { nom:"Meta Data Centers (annuaire officiel)", url:"https://datacenters.atmeta.com/us-locations/", statut:"a_verifier", exposition:"lien_titre", note:"Présence et année déclarée du début des travaux." },
  kioxia_fabs: { nom:"Kioxia (usines japonaises)", url:"https://www.kioxia.com/en-jp/about/kitakami.html", statut:"a_verifier", exposition:"lien_titre", note:"Exploitation déclarée, sans extrapolation de capacité." },
  tower_fabs: { nom:"Tower Semiconductor / TPSCo", url:"https://towersemi.com/tpsco-manufacturing-facilities/", statut:"a_verifier", exposition:"lien_titre", note:"Exploitation déclarée, sans extrapolation de capacité." },
  baxtel_public: { nom: "Baxtel (annuaire public)", url: "https://baxtel.com/data-centers/coreweave", statut: "a_verifier", exposition: "lien_titre", note: "Seulement présence et libellé de statut visibles sur les fiches publiques ; aucune donnée du dataset payant." },
  rss_presse: { nom: "Flux RSS de la presse et des blogs (collector/listes/flux-rss.json)", statut: "a_verifier", exposition: "lien_titre", note: "Titre, courte synthèse produite par l'IA et lien vers l'original." },
  x: { nom: "X (API)", url: "https://x.com", statut: "a_verifier", exposition: "lien_titre", note: "Conditions de l'API à respecter ; ne pas republier le contenu brut." },
  youtube: { nom: "YouTube", url: "https://www.youtube.com", statut: "a_verifier", exposition: "lien_titre" },
  polymarket: { nom: "Polymarket (API publique)", url: "https://polymarket.com", statut: "a_verifier", exposition: "brut", note: "Probabilités de marché utilisées pour le calendrier ; conditions d'usage à vérifier." },
  fx: { nom: "Taux de change (jsDelivr)", url: "https://cdn.jsdelivr.net", statut: "a_verifier", exposition: "brut" },
  analystes: { nom: "Counterpoint Research, TrendForce (parts de marché citées)", statut: "a_verifier", exposition: "lien_titre", note: "Chiffres cités avec leur source ; pas de republication de tableaux." },
  umc: { nom: "UMC (Fab 12i)", url: "https://www.umc.com/en/About/about_overview", statut: "a_verifier", exposition: "lien_titre", note: "Seule la présence en production déclarée est conservée." },
  gf: { nom: "GlobalFoundries (Malta)", url: "https://gf.com/manufacturing/malta/", statut: "a_verifier", exposition: "lien_titre", note: "Seule la présence en production déclarée est conservée." },
  ll2: { nom: "Launch Library 2 (The Space Devs)", url: "https://thespacedevs.com/llapi", statut: "a_verifier", exposition: "brut", note: "Seuls des comptages de lancements agrégés par année et opérateur sont conservés. Palier gratuit limité (~15 requêtes/h) ; conditions d'usage commercial à confirmer." },
  editorial: { nom: "Rédaction du site", statut: "libre", exposition: "brut", note: "Texte propre au site, chaque chiffre est sourcé dans le fichier." },
};

// nature : collecte | calcul | editorial. max_age_h : âge au-delà duquel le fichier est jugé en retard (null : pas de cadence).
// interne : non servi aux visiteurs.
export const FILES = {
  "feed.json": { nature: "collecte", producteur: "collect.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["rss_presse", "google_news", "gdelt", "newsdata", "hn", "huggingface", "arxiv", "sec", "federal_register"], note: "Actualités classées par l'IA (Gemini)." },
  "domaines.json": { nature: "collecte", producteur: "domaines.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["rss_presse"], note: "Domaines d'application de l'IA (espace) : règles de classement et comptage par période." },
  "garde-chiffres.json": { nature: "collecte", producteur: "garde-chiffres.mjs (appelé par collect.mjs et fast.mjs)", cadence: "à chaque collecte", max_age_h: null, sources: ["rss_presse"], note: "État de la garde sur les gros chiffres : articles en attente de recoupement, écartés et témoins. Non publié sur le site." },
  "fast-feed.json": { nature: "collecte", producteur: "fast.mjs", cadence: "toutes les 5 min", max_age_h: 3, sources: ["rss_presse"] },
  "fast-translation.json": { nature: "calcul", producteur: "fast.mjs", cadence: "toutes les 5 min", max_age_h: null, sources: [], interne: true },
  "recherche.json": { nature: "collecte", producteur: "recherche.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["arxiv", "biorxiv", "google_news"], note: "Papiers et laboratoires, sources dans collector/listes/recherche-sources.json." },
  "finance.json": { nature: "collecte", producteur: "finance.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["sec", "rss_presse", "google_news"], note: "Libellés rédigés par l'IA ; ni prévision ni conseil." },
  "voix.json": { nature: "collecte", producteur: "voix.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["google_news", "youtube"] },
  "voix-fast.json": { nature: "collecte", producteur: "fast-voix.mjs", cadence: "toutes les 5 min", max_age_h: 3, sources: ["google_news"] },
  "insiders-espace.json": { nature: "collecte", producteur: "domaines/insiders.mjs (appelé par collect.mjs)", cadence: "toutes les 3 h", max_age_h: 8, sources: ["google_news", "sec"], note: "Déclarations des dirigeants du secteur spatial et dépôts SEC Form 4 (90 jours) des sociétés spatiales cotées." },
  "x.json": { nature: "collecte", producteur: "x.mjs", cadence: "arrêtée", max_age_h: null, sources: ["x"] },
  "stories.json": { nature: "calcul", producteur: "stories.mjs", cadence: "toutes les 5 min", max_age_h: 4, sources: ["rss_presse"] },
  "retro-2026.json": { nature: "editorial", producteur: "à la main (rétrospective 2026 : textes FR et EN, sources liées)", cadence: "manuelle", max_age_h: null, sources: ["editorial"], note: "Rétrospective éditoriale de l’année ; chaque chiffre est daté et sourcé dans le fichier. Comptages électoraux AP au 2 janvier 2027." },
  "resume.json": { nature: "calcul", producteur: "resume.mjs", cadence: "à chaque collecte approfondie (barrière 2 h 30)", max_age_h: 8, sources: ["rss_presse"] },
  "focus.json": { nature: "calcul", producteur: "focus.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["rss_presse"] },
  "brief.json": { nature: "calcul", producteur: "brief.mjs", cadence: "aucun workflow ne le lance", max_age_h: null, sources: ["rss_presse"] },
  "watch.json": { nature: "collecte", producteur: "watch.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["rss_presse", "google_news"] },
  "watchlist.json": { nature: "editorial", producteur: "à la main (complété par watch.mjs)", cadence: "manuelle", max_age_h: null, sources: ["editorial"] },
  "sec.json": { nature: "collecte", producteur: "sec.mjs", cadence: "toutes les 3 h", max_age_h: 30, sources: ["sec"] },
  "espace-live.json": { nature: "collecte", producteur: "domaines/live.mjs + domaines/modules/launches.mjs (appelé par collect.mjs)", cadence: "lancements : toutes les 6 h ; revenus SEC : lecture quotidienne", max_age_h: 30, sources: ["ll2", "sec"], note: "Lancements orbitaux par année et opérateur ; chiffre d'affaires sur 12 mois des sociétés spatiales cotées." },
  "marche-live.json": { nature: "collecte", producteur: "marche-live.mjs (appelé par collect.mjs)", cadence: "toutes les 3 h (dette relue au plus toutes les 20 h)", max_age_h: 72, sources: ["sec"], note: "Capex réel des cinq géants sur 12 mois (somme de sec.json) et dette nouvelle levée depuis janvier par Amazon, Alphabet et Meta." },
  "sec-acteurs.json": { nature: "collecte", producteur: "collect.mjs", cadence: "toutes les 3 h", max_age_h: 72, sources: ["sec"], interne: true },
  "segments.json": { nature: "calcul", producteur: "segments.mjs", cadence: "toutes les 3 h", max_age_h: 72, sources: ["sec"], interne: true },
  "chiffres.json": { nature: "calcul", producteur: "chiffres.mjs", cadence: "toutes les 3 h", max_age_h: 30, sources: ["sec", "rss_presse"] },
  "chiffres-src.json": { nature: "calcul", producteur: "resultats.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["sec"], interne: true },
  "faits-depots.json": { nature: "calcul", producteur: "lecture-depots.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["sec"], interne: true },
  "faits-pages.json": { nature: "calcul", producteur: "lecture-pages.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["pages_web"], interne: true },
  "faits-lus.json": { nature: "calcul", producteur: "lecture.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["sec"], interne: true },
  "acteurs-espace.json": { nature: "calcul", producteur: "domaines/acteurs.mjs (appelé par collect.mjs)", cadence: "toutes les 3 h", max_age_h: 8, sources: ["sec", "ll2", "editorial"], note: "Fiches des 19 acteurs de l'Espace : chiffre d'affaires, carnet, position, clients, concurrents. Même forme que acteurs.json." },
  "acteurs.json": { nature: "calcul", producteur: "acteurs.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: ["sec", "rss_presse", "editorial"] },
  "chain.json": { nature: "editorial", producteur: "chainauto.mjs + chain-sources.mjs + rédaction", cadence: "mixte : collectes existantes, rapports TSMC et ASML en fenêtre trimestrielle, DRAM et SpaceX projetés depuis leurs sources structurées", max_age_h: null, sources: ["editorial", "sec", "analystes", "corporate_results", "menlo_enterprise", "company_announcements"] },
  "chain-espace.json": { nature: "editorial", producteur: "rédaction + chain-sources.mjs + referentiel/chain-projections.mjs", cadence: "quotidienne (constellations GCAT), lancements après collecte LL2 ; autres données éditoriales", max_age_h: null, sources: ["editorial", "ll2", "gcat"] },
  "datacenters.json": { nature: "collecte", producteur: "datacenters.mjs", cadence: "toutes les 3 h", max_age_h: 30, sources: ["epoch", "osm", "editorial"] },
  "dc-extra.json": { nature: "editorial", producteur: "site-verified.mjs + rédaction", cadence: "hebdomadaire pour IREN, Google et Meta ; autres sources en rotation", max_age_h: null, sources: ["editorial","iren","google_dc","meta_dc"] },
  "fabs.json": { nature: "editorial", producteur: "site-verified.mjs + rédaction", cadence: "hebdomadaire pour les sites officiels suivis ; rapport SEC TSMC annuel, index mensuel", max_age_h: null, sources: ["editorial","tsmc","umc","gf","kioxia_fabs","tower_fabs","sec"] },
  "market.json": { nature: "editorial", producteur: "review.mjs + official-announcements.mjs", cadence: "quotidienne (revue et annonces officielles)", max_age_h: null, sources: ["editorial", "company_announcements"] },
  "layers.json": { nature: "editorial", producteur: "à la main, relu chaque jour (review.mjs) ; tension de 4 couches : couches.mjs", cadence: "quotidienne (revue)", max_age_h: null, sources: ["editorial"] },
  "series.json": { nature: "collecte", producteur: "evolution.mjs + referentiel/financial-series.mjs + public-market.mjs + official-announcements.mjs", cadence: "toutes les 3 h", max_age_h: 30, sources: ["epoch", "sec", "census", "editorial", "similarweb_officechai", "company_announcements"], note: "Croissance AWS, Google Cloud et CoreWeave : projection locale des communiqués SEC et des revenus XBRL déjà collectés. Les points sans preuve conservent leur statut." },
  "shares.json": { nature: "editorial", producteur: "shares.mjs + public-market.mjs + public-shares.mjs", cadence: "mixte : HBM/fonderies/cloud ; trafic mensuel ; OpenRouter hebdomadaire (contrôle quotidien), Menlo annuel, carnets SEC par projection", max_age_h: null, sources: ["analystes", "editorial", "similarweb_officechai", "openrouter_rankings", "menlo_enterprise", "sec"] },
  "indicators.json": { nature: "editorial", producteur: "public-market.mjs + review.mjs + rédaction", cadence: "VC trimestriel vérifié quotidiennement en fenêtre de publication ; SEC via marche-live.json ; autres événements manuels", max_age_h: null, sources: ["editorial", "crunchbase_news"] },
  "outlook.json": { nature: "calcul", producteur: "calendar.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["polymarket", "editorial"] },
  "tension.json": { nature: "calcul", producteur: "tension.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["editorial"] },
  "tension-facts.json": { nature: "calcul", producteur: "tension.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["editorial"], interne: true },
  "tension-history.json": { nature: "calcul", producteur: "tension.mjs", cadence: "quotidienne", max_age_h: null, sources: ["editorial"] },
  "tension-v2.json": { nature: "calcul", producteur: "moteur.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["editorial", "sec"], interne: true },
  "tension-v2-history.json": { nature: "calcul", producteur: "moteur.mjs", cadence: "quotidienne", max_age_h: null, sources: ["editorial"], interne: true },
  "fx.json": { nature: "collecte", producteur: "fx.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: ["fx"], interne: true },
  "en.json": { nature: "calcul", producteur: "translate.mjs / i18n.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: [], note: "Traductions anglaises produites par l'IA." },
  "status.json": { nature: "calcul", producteur: "collect.mjs", cadence: "toutes les 3 h", max_age_h: 8, sources: [], note: "Santé de la collecte et des sources." },
  "state.json": { nature: "calcul", producteur: "collect.mjs", cadence: "toutes les 3 h", max_age_h: null, sources: [], interne: true },
  "referentiel.json": { nature: "calcul", producteur: "referentiel/index.mjs", cadence: "horaire (agrégation des collecteurs spécialisés)", max_age_h: null, sources: ["editorial", "sec", "epoch", "ll2", "analystes", "rss_presse"], note: "Fiches structurées, couverture et pistes de veille. Les dates de vérification proviennent uniquement des collecteurs sources." },
  "revue.json": { nature: "calcul", producteur: "review.mjs", cadence: "quotidienne", max_age_h: null, sources: [], note: "Journal des chiffres modifiés par la revue automatique." },
};

// Fichiers produits pour chaque domaine (dossier collector/domaines/<slug>/) : inventoriés ici sans qu'un nouveau domaine oblige à éditer ce fichier. Les entrées écrites à la main ci-dessus priment.
for (const p of loadPacks()) {
  const nom = p.domaine.label, decl = (kind, e) => { const f = dataFile(p, kind); if (!FILES[f]) FILES[f] = e; };
  decl("acteurs", { nature: "calcul", producteur: "domaines/acteurs.mjs (appelé par collect.mjs)", cadence: "toutes les 3 h", max_age_h: 8, sources: ["sec", "editorial"], note: `Fiches des acteurs du domaine ${nom} : chiffre d'affaires, carnet, position, clients, concurrents. Même forme que acteurs.json.` });
  decl("insiders", { nature: "collecte", producteur: "domaines/insiders.mjs (appelé par collect.mjs)", cadence: "toutes les 3 h", max_age_h: 8, sources: ["google_news", "sec"], note: `Déclarations des dirigeants du domaine ${nom} et dépôts SEC Form 4 (90 jours) des sociétés cotées suivies.` });
  decl("live", { nature: "collecte", producteur: "domaines/live.mjs (appelé par collect.mjs)", cadence: "revenus SEC : lecture quotidienne", max_age_h: 30, sources: ["sec"], note: `Chiffre d'affaires sur 12 mois des sociétés cotées suivies du domaine ${nom}.` });
}

const DATE_KEYS = ["generated_at", "updated_at", "fetched_at"];

// La veille industrielle ajoute des champs sourcés aux fiches mixtes, sans changer leur producteur éditorial principal.
for(const f of ["fabs.json","dc-extra.json"]){
  FILES[f].producteur+=" + industrial.mjs";
  FILES[f].cadence+=" ; veille quotidienne, recherche ciblée en rotation";
  FILES[f].sources=[...new Set([...FILES[f].sources,"rss_presse","google_news",...(f==="dc-extra.json"?["baxtel_public"]:[])])];
}

export function describe(doc) {
  const o = { date: null, as_of: null, count: null };
  if (doc && typeof doc === "object" && !Array.isArray(doc)) {
    for (const k of DATE_KEYS) if (typeof doc[k] === "string" && !isNaN(Date.parse(doc[k]))) { o.date = doc[k]; break; }
    if (typeof doc.as_of === "string") o.as_of = doc.as_of;
    if (!o.date && Array.isArray(doc.items) && doc.items.length) {
      const t = doc.items.map((i) => Date.parse(i && i.ts)).filter((n) => !isNaN(n));
      if (t.length) o.date = new Date(Math.max(...t)).toISOString();
    }
    for (const k of ["items", "people", "companies", "groups", "layers", "actors"]) if (Array.isArray(doc[k])) { o.count = doc[k].length; break; }
  }
  return o;
}

export async function build(dataDir = DATA) {
  const files = {};
  for (const [name, meta] of Object.entries(FILES)) {
    let doc = null, bytes = null;
    try { const txt = await fs.readFile(path.join(dataDir, name), "utf8"); bytes = Buffer.byteLength(txt); doc = JSON.parse(txt); } catch { /* absent : signalé par le test */ }
    files[name] = { ...meta, taille: bytes, ...describe(doc) };
  }
  return {
    v: 1,
    note: "Inventaire généré par collector/manifest.mjs. date : dernière mise à jour lisible par machine ; as_of : date rédactionnelle. max_age_h : retard toléré avant alerte. statut « a_verifier » : licence non confirmée, ne pas republier en brut.",
    sources: SOURCES,
    files,
  };
}

export async function write(dataDir = DATA) {
  const doc = await build(dataDir);
  const file = path.join(dataDir, "manifest.json");
  let prev = ""; try { prev = await fs.readFile(file, "utf8"); } catch { /* première écriture */ }
  const next = JSON.stringify(doc, null, 1) + "\n";
  if (prev !== next) await fs.writeFile(file, next);
  return prev !== next;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const changed = await write();
  console.log(changed ? "manifest.json mis à jour" : "manifest.json inchangé");
}

