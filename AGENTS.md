# AGENTS.md — règles pour un agent externe (ChatGPT / Codex)

Projet : What's Going On? (https://whatsgoingonwithai.com). Ce dépôt contient le site (`public/`) et les collecteurs (`collector/`).
**Ton rôle ici est limité à enrichir un dossier de domaine.** Tout le reste est du code commun, géré par Claude.

## Ton périmètre (et rien d'autre)

Tu peux créer ou modifier **uniquement** les fichiers d'un dossier `collector/domaines/<slug>/` dont `domaine.json` porte `"agent_externe": true`, plus `public/data/watchlist.json` (fichier **généré**, jamais édité à la main).

- Pas de modification de code (`*.mjs`, `*.js`, `*.html`, `*.css`, workflows, `package.json`), pas de nouveau script, pas de sous-dossier, pas de module.
- Pas de modification du dossier d'un autre domaine (ex. `espace/` est fermé : `agent_externe: false`).
- Une PR = un domaine. Branche : `domaine/<slug>/<sujet-court>` (ex. `domaine/robotique/watchlist-humanoides`).
- Tu ne fusionnes jamais. Clément (ou Claude) fusionne après lecture.
- Si ton travail demande du code (nouvelle source de chiffres, nouvel écran, nouveau format), **n'en écris pas** : décris le besoin dans la PR sous « À faire par Claude ».

La garde `Garde de périmètre` (CI) rejette toute PR qui sort de ce cadre, et `test-packs.mjs` rejette un dossier mal formé.

## Ce que tu ajoutes (format : `collector/domaines/README.md`)

1. **`watchlist.json`** — groupes d'entreprises du domaine, un groupe par étage ou segment. Modèle : `collector/domaines/espace/watchlist.json`.
   - Groupe : `id` (unique, préfixé par le domaine), `name`, `name_en`, `domain` (= `id` de `domaine.json`), `scope`, `q` (3 requêtes Google Actualités), `kw`/`cx` (regex de mots-clés du segment), `cos`.
   - Société : `n` (nom), `c` (pays, 2 lettres majuscules), `k` (`k` = acteur clé, `e` = émergent), `d` et `d_en` (une phrase sans chiffre : ce que fait la société), `a` (alias : produits, anciens noms ; un alias commençant par `=` respecte la casse), `x:1` (le nom seul est ambigu : seuls les alias comptent), `w:1` (société très large, ne sert pas à classer les articles), `ac:1` (retenue pour les fiches Acteurs : dominants, innovants, challengers ; à décider avec Clément, pas de ton propre chef).
2. **`flux-rss.json`** — pour chaque entreprise ou segment, les sources utiles et **gratuites** : flux RSS de salle de presse officielle (`tier: primary`), presse spécialisée (`tier: press`). Chaque flux : `name`, `url` (https), `tier`, `hint` (pays), `filter: true`, `strict_ai: true`, `domain` (= `id`). Vérifie que l'URL renvoie bien du XML RSS/Atom avant de l'ajouter ; ne mets jamais un flux que tu n'as pas ouvert. Liste ensuite le nom du flux dans `domaine.json > sources`.
3. **`sec.json`** — pour les sociétés cotées aux États-Unis : `name`, `cik` (numérique, relevé sur https://www.sec.gov/files/company_tickers.json), `fm` (famille d'affichage). Les sociétés cotées ailleurs n'ont pas de CIK : n'invente rien.
4. **`domaine.json`** — au démarrage d'un domaine seulement, avec Clément : identité, `pattern` (regex des titres, sans mot ambigu), `sources`, `agent_externe: true`.

## Règles éditoriales (non négociables)

- **Gratuit uniquement** : aucune source payante, aucun compte, aucun contournement d'un paywall.
- **Rien d'inventé** : une société, une URL, un CIK, un pays, une description non vérifiés ne sont pas écrits. Mieux vaut un champ absent qu'un champ faux.
- **Chaque chiffre est sourcé et daté** (`src`, `u`, `as_of`) : dans ton périmètre, tu n'ajoutes pas de chiffre ; les descriptions `d` n'en contiennent pas.
- **Le site suit l'industrie, pas la Bourse** : pas de cours, d'objectifs d'analystes ni de conseil d'investissement.
- Textes en français, plus `*_en` en anglais naturel (pas de traduction mot à mot).
- Pas de doublon : une société citée une seule fois dans un domaine ; noms de flux uniques sur tout le dépôt.

## Avant d'ouvrir la PR

```
node collector/domaines/build.mjs          # régénère public/data/watchlist.json : à commiter
node collector/domaines/test-packs.mjs     # doit afficher « OK »
```

Corps de la PR : liste des sociétés ajoutées (avec pays et segment), liste des flux (avec comment chacun a été vérifié), ce qui n'a pas pu être trouvé, et « À faire par Claude » si besoin.
