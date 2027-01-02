# Dossiers de domaine

Un secteur d'application de l'IA (Espace, Robotique, Biologie…) = **un dossier** `collector/domaines/<slug>/`. Le code commun (collecteurs, site) n'en contient aucune donnée : il lit ces dossiers.

| Fichier | Rôle | Obligatoire |
|---|---|---|
| `domaine.json` | Identité et règles de classement des articles (`id`, `slug`, libellés FR/EN, `pattern`, `sources`, régions, `agent_externe`) | oui |
| `watchlist.json` | Les entreprises suivies, en groupes (`domain` = `id` du domaine) | non |
| `flux-rss.json` | Flux RSS du domaine : presse spécialisée, sites officiels des entreprises | non |
| `sec.json` | Sociétés cotées aux États-Unis : CIK → revenus trimestriels et dépôts Form 4 de leurs dirigeants | non |
| `personnes.json` | Dirigeants dont on suit les déclarations (Insiders) | non |
| `chaine.json` | Chaîne de valeur : étages, sous-segments, entreprises (renvoie à la watchlist) | non |
| `fiches.json` | Fiches éditoriales des acteurs `ac` : chiffres sourcés absents de la SEC | non |
| `live.json` | Réglages des modules de chiffres en direct (code, réservé à Claude) | non |

Fichiers produits (ne pas éditer) : `public/data/chain-<slug>.json`, `acteurs-<slug>.json`, `insiders-<slug>.json`, `live-<slug>.json` (Espace garde l'ancien nom `espace-live.json`, déclaré dans `domaine.json > fichiers`), et `public/data/watchlist.json`, **assemblé** par `node collector/domaines/build.mjs` à partir de `collector/listes/watchlist-base.json` (infrastructure IA) et des `watchlist.json` des domaines.

Le site lit, pour le domaine choisi, les fichiers que `domaines.json` déclare (`files`) : Général, Marché, Acteurs et Insiders suivent le domaine. `chain-<slug>.json` est la chaîne éditoriale avec schémas (écrite par Claude, jamais par un agent externe) ; tant qu'elle n'existe pas, l'onglet « Chaîne de valeur » est masqué pour ce domaine. Les étages de `chaine.json` servent au filtre des actualités, pas à cet onglet.

## Après toute modification

```
node collector/domaines/build.mjs          # régénère public/data/watchlist.json (à commiter)
node collector/domaines/test-packs.mjs     # valide tous les dossiers
```

Le test dit précisément quel champ est faux. Le code commun (`packs.mjs`, `acteurs.mjs`, `insiders.mjs`, `live.mjs`, `modules/`) est testé par `test-domaine-neuf.mjs` avec un domaine minimal sans aucune ligne propre à l'Espace.

## Modules (code)

Un chiffre « en direct » qui vient d'une source particulière (ex. lancements orbitaux, Launch Library 2) est un **module** : `collector/domaines/modules/<nom>.mjs`, déclaré dans `domaine.json > modules`. Un module est du code ; seul Claude en ajoute.
