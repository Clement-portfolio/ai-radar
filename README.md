# What's Going On? (dépôt : ai-radar)

Site de veille sur l'IA : actualités classées par pays, état du marché, infrastructure.

## Fonctionnement
- **Agent de collecte** (`collector/`, GitHub Actions toutes les 3 h) : lit ~44 flux RSS, Google News (11 éditions), GDELT, NewsData.io, Hacker News, Hugging Face, arXiv, SEC EDGAR et le Federal Register ; dédoublonne ; Gemini classe (pays, thème, importance, couche) et résume en français ; les données sont enregistrées dans `public/data/`.
- **Site** (`worker.js` + `public/`, hébergé sur Cloudflare Workers, déployé lors des changements de code sur `main` et une fois par jour pour la copie de secours) : sert le site et lit les dernières données directement sur GitHub (cache de 2 min). `server.js` n'est qu'un serveur local pour les tests. Ouvrir le site ou cliquer sur « Actualiser » ne lance aucune collecte : elle tourne uniquement sur GitHub Actions.
- **Collecte rapide** : cron-job.org déclenche GitHub Actions toutes les 5 min (actualités, insiders presse). Pas de collecte X active.
- `public/data/market.json`, `layers.json`, `indicators.json` : revue quotidienne des pages fixes ; seuls les changements suffisamment étayés sont publiés automatiquement, les autres sont proposés le lundi (voir `collector/review.mjs`).
- `collector/manifest.mjs` : inventaire des données, producteurs, sources et fréquence. Le contrôle d'une source et la date de sa dernière publication sont distincts.

## Politique de fraîcheur
La cible est de vérifier automatiquement toutes les données, pas de modifier un chiffre dont la source n'a pas publié de nouvelle mesure. Pas de donnée inventée, pas d'estimation en remplacement d'une donnée déclarée, pas d'augmentation automatique des coûts API.
| Nature | Cadence de contrôle cible | Cadence effective / état |
|---|---|---|
| Actualités, déclarations presse | 5 min | Collecte rapide existante |
| Résumé, recherche, finance et calculs | ~3 h | Collecte approfondie ; résumé régénéré à chaque passage utile |
| Lancements orbitaux | 6 h | Launch Library 2 (quota gratuit) |
| SEC, résultats, capex, dette et CA | Quotidienne, données à la publication | Collecteurs SEC existants |
| Séries, parts de marché | Quotidienne, publication mensuelle / trimestrielle / annuelle | Partiellement couverte par evolution.mjs et shares.mjs |
| Graphiques de chaîne | Quotidienne en période de résultats | Capex, refroidissement, cuivre, optique : source directe ; autres : adaptateurs restant à construire |
| Capital-risque | Quotidienne, mise à jour trimestrielle | Flux RSS Crunchbase ajouté ; revue des chiffres avec contrôle de source, trimestre, ratio et unités |
| Fabs, datacenters complémentaires, autres chiffres marché/chaîne Espace | Hebdomadaire ou quotidienne selon la source, publication événementielle/trimestrielle | Données manuelles restantes à migrer vers des adaptateurs vérifiés |
Les définitions, descriptions, règles de classement et listes de suivi sont des configurations éditoriales ; elles ne sont pas des séries à écraser automatiquement.

## Déploiements et fraîcheur
Le filtre Cloudflare `public/data/*` exclut les commits de données des déclencheurs de builds. Le Worker continue de lire les JSON de GitHub (cache court) et conserve une copie de secours issue du dernier déploiement. Le workflow `cloudflare-snapshot.yml`, à 03 h 13 UTC, effectue un commit vide quotidien sur `main` pour rafraîchir cette copie. Il est également déclenchable manuellement ; un seul commit de secours est créé par jour UTC. Cette exception aux filtres de build est documentée par Cloudflare. Aucun secret supplémentaire.

## Chargement du site
L’accueil affiche immédiatement son en-tête et, dès lecture de `status.json` et `resume.json`, son résumé. Il charge le fil et le focus en parallèle (5 fichiers prioritaires), puis les 7 jeux de données des tuiles complémentaires. Les autres vues chargent leurs jeux de données à l’ouverture ; la recherche charge son index à la demande. En français, aucun dictionnaire anglais n’est téléchargé. Le Worker laisse le navigateur réutiliser les lectures GitHub pendant 60, 120 ou 300 secondes selon le type de donnée ; la copie du dernier déploiement est toujours servie sans cache et signalée. L’actualisation manuelle contourne le cache navigateur et revalide uniquement la vue affichée ; le cache amont GitHub reste de 120 secondes. Les collectes et leurs crons sont inchangés.

## Configuration
| Où | Nom | Rôle |
|---|---|---|
| GitHub › Settings › Secrets › Actions | `GEMINI_API_KEY`, `NEWSDATA_API_KEY` | classement et NewsData |
| GitHub › Settings › Variables › Actions | `SEC_USER_AGENT` | ex. `AI Radar contact@exemple.com` (exigé par la SEC) |
| Cloudflare › Workers › ai-radar | aucune variable obligatoire | le Worker ne fait que servir le site |

## Commandes
`npm test` (hors ligne) · `node collector/test-web-performance.mjs` (chargement et cache, hors ligne) · `npm run collect` · `npm start`

## Référentiel central des données

Le référentiel `public/data/referentiel.json` est une vue structurée commune, accessible via `/data/referentiel.json`. Le workflow `referentiel.yml` le régénère chaque heure sur la dernière version de main (ainsi qu'au changement du code et à la demande). Il ne déclenche aucune collecte réseau supplémentaire ni appel IA payant. Les collecteurs spécialisés existants gardent leurs cadences : SEC, Epoch, Launch Library 2, parts de marché, séries, etc.

- `catalog` indexe les fichiers publics, leur producteur, cadence, sources et onglets. Les fils et calculs non encore normalisés restent accessibles via leurs fichiers existants ; record_count = 0 signifie indexé, pas absent du site.
- `records` : identifiant, domaine, sujet, type, valeur (numérique ou libellé original), unité si explicitée, période, sources, provenance (fichier + pointeur JSON), état d'automatisation, dates de contrôle/tentative lorsqu'elles sont attestées. Une source citée n'est pas une nouvelle vérification. Les projections restent distinctes des mesures réalisées.
- `coverage` détaille les fiches auto / semi / manuelles, sans prétendre mesurer le pourcentage de fraîcheur du site. Les modes décrivent la capacité du producteur. Les descriptions éditoriales ne sont pas converties arbitrairement en mesures.
- `candidates` : veille spécialisée (fabs, datacenters, parts de marché, chaîne IA, chaîne Espace), titres et liens des fils existants. Les pistes ne modifient jamais les chiffres publiés. Les sources historiques restent inchangées jusqu'à une preuve compatible (périmètre, unité, période).
- `input_digests` identifie les versions des fichiers normalisés. La génération est déterministe ; un fichier manquant, illisible ou un identifiant ambigu empêche la nouvelle publication.

Phase de migration : les pages existantes continuent de lire les JSON historiques. Ce référentiel matérialise les données de ces collecteurs dans un format commun, avec une API de lecture ; il ne constitue pas encore l'unique source d'écriture des pages. Les prochains adaptateurs pourront écrire des observations vérifiées puis projeter les formats historiques. Les données manuelles (fabs, datacenters hors Epoch, marchés et chaînes partiellement couverts) ne sont pas déclarées automatisées tant qu'un adaptateur de mesure n'est pas validé.

Tests : `node collector/test-referentiel.mjs` · `node collector/referentiel/index.mjs --check` (hors réseau).

## Cohérence et contrôle qualité

Le workflow horaire existant publie dans le même commit les projections HBM de `shares.json` vers `chain.json` et les fiches Acteurs, après validation stricte (source, unité, période, somme, acteurs). Une correction du même trimestre peut être propagée, sans régression vers une période antérieure. Le classement HBM n'est plus écrit en dur. Le contrôle compare aussi le point de même trimestre dans la série historique ; une divergence non résolue est signalée, jamais écrasée arbitrairement. Ce premier rapprochement concerne exclusivement le HBM (pas la DRAM globale ni d'autres marchés non équivalents).

Chaque fiche du référentiel dispose d'un état `freshness` : contrôle vérifié dans le seuil, retard, échec, inconnu, manuel ou contrôle attesté sans seuil défini. `status.json.quality` contient la synthèse horaire (sans modifier `updated_at`), les dates de génération des fichiers, les anomalies de cohérence et les lectures HBM/fonderies. Les dates de génération ne sont pas des preuves de contrôle individuel. L'interface affiche un état prudent et le détail en pied de page ; aucun nouveau fichier JSON n'est téléchargé par le navigateur. Les résumés GitHub Actions donnent les diagnostics et avertissements de chaque exécution (le dépôt étant public, ces résumés ne constituent pas une interface privée). Les données privées de facturation restent dans les espaces authentifiés GitHub et Cloudflare : aucun quota personnel n'est exposé sur le site.

Le statut n'est réécrit pour un simple signal de vie qu'au bout de deux heures. Aucun workflow planifié ni appel API ajouté ; les tests sont exécutés dans le workflow existant, sans réseau. Le filtre Cloudflare exclut toujours les commits `public/data/*`. Test : `node collector/test-qualite.mjs`.

## Collecteurs industriels spécialisés
- TrendForce : parseur de parts fonderies robuste aux phrases successives dans le même paragraphe (notamment UMC). Les parts ne sont pas extrapolées de la croissance du chiffre d'affaires. Après publication validée, l'attente du trimestre suivant est distinguée d'un retard de contrôle.
- DRAM : le classement trimestriel TrendForce alimente le graphique DRAM/HBM, le camembert des revenus et le rang DRAM Samsung. Les trois revenus et leurs parts doivent correspondre au total publié, sans confondre avec le seul HBM. Les autres revenus sont calculés sur un total arrondi. Première lecture T3 2026, puis recherche du trimestre suivant à partir de 55 jours après clôture ; au plus une tentative par jour.
- Cartes : 5 sites IREN contrôlés sur le répertoire officiel (capacité de site, non puissance IT en service), 2 fabs TSMC contrôlées sur la liste GIGAFAB en exploitation (pas de déduction de rendement, phase ou capacité). Deux lectures publiques par semaine, une par source ; réessai au plus quotidien après erreur. Les observations vérifiées sont des faits séparés des fiches manuelles, les détails éditoriaux historiques sont conservés dans `editorial_snapshot` pour IREN. Les 97 sites Epoch portent la date de lecture effective de la base, pas une validation indépendante des estimations.
- Pas de nouveau cron, secret, service Cloudflare ou appel IA. Les adaptateurs tournent dans la collecte approfondie existante. Les futures lectures en échec conservent les dernières valeurs validées.

## Projection financière depuis les collectes existantes
Les séries historiques de croissance du cloud sont mixtes. AWS et Google Cloud sont alimentés par les historiques de communiqués SEC de `segments.json`, CoreWeave par les revenus trimestriels comparables de `sec-acteurs.json`. Le périmètre source et chaque observation sont contrôlés (les chiffres arrondis restent explicitement arrondis). Azure, Oracle et les points historiques sans dépôt comparable ne sont pas déduits d’autres métriques. La source doit avoir une lecture réussie attestée ; un échec conserve les dernières valeurs et ne renouvelle pas la date de contrôle. Les projections sont faites pendant la collecte approfondie, sans requête supplémentaire ; le référentiel et son contrôle qualité sont également régénérés après cette collecte, en plus du contrôle horaire existant. Tests : `node collector/test-financial-projections.mjs`.

## Domaines d'application (Espace, Robotique…)

Chaque domaine vit dans `collector/domaines/<slug>/` (watchlist, flux, sociétés cotées, personnes, chaîne, fiches). Le code commun ne contient aucune donnée de secteur. Format : `collector/domaines/README.md` ; règles pour un agent externe : `AGENTS.md`.
