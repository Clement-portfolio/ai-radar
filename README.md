# What's Going On? (dépôt : ai-radar)

Site de veille sur l'IA : actualités classées par pays, état du marché, infrastructure.

## Fonctionnement
- **Agent de collecte** (`collector/`, GitHub Actions toutes les 3 h) : lit ~44 flux RSS, Google News (11 éditions), GDELT, NewsData.io, Hacker News, Hugging Face, arXiv, SEC EDGAR et le Federal Register ; dédoublonne ; Gemini classe (pays, thème, importance, couche) et résume en français ; les données sont enregistrées dans `public/data/`.
- **Site** (`worker.js` + `public/`, hébergé sur Cloudflare Workers, déployé à chaque push sur `main`) : sert le site et lit les dernières données directement sur GitHub (cache de 2 min). `server.js` n'est qu'un serveur local pour les tests. Ouvrir le site ou cliquer sur « Actualiser » ne lance aucune collecte : elle tourne uniquement sur GitHub Actions.
- `public/data/market.json`, `layers.json` : état du marché et couches. Rédigés à la main avec sources ; relus chaque jour par le robot (propositions ouvertes le lundi) (voir `collector/review.mjs`).

## Configuration
| Où | Nom | Rôle |
|---|---|---|
| GitHub › Settings › Secrets › Actions | `GEMINI_API_KEY`, `NEWSDATA_API_KEY` | classement et NewsData |
| GitHub › Settings › Variables › Actions | `SEC_USER_AGENT` | ex. `AI Radar contact@exemple.com` (exigé par la SEC) |
| Cloudflare › Workers › ai-radar | aucune variable obligatoire | le Worker ne fait que servir le site |

## Commandes
`npm test` (hors ligne) · `npm run collect` · `npm start`
