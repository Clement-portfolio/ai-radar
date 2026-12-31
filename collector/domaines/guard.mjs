// Garde de périmètre : une PR d'un agent externe (branche « codex/… » ou « domaine/… ») ne peut toucher que le dossier d'UN domaine ouvert aux agents externes
// (collector/domaines/<slug>/, domaine.json > agent_externe = true) et la watchlist publique qui en est assemblée.
// Usage : node collector/domaines/guard.mjs <référence de base> <nom de la branche>   (ex. origin/main codex/robotique-watchlist)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PACK_FILES } from "./packs.mjs";

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const EXTERNAL = /^(?:codex|domaine)\//;
const GENERATED = new Set(["public/data/watchlist.json"]);

/** → liste des violations (vide = la PR est dans son périmètre). `agentOuvert(slug)` dit si le dossier accepte les agents externes. */
export function violations(files, branch, agentOuvert) {
  if (!EXTERNAL.test(branch)) return [];
  const out = [], slugs = new Set();
  for (const f of files) {
    if (GENERATED.has(f)) continue;
    const m = /^collector\/domaines\/([a-z][a-z0-9-]*)\/([^/]+)$/.exec(f);
    if (!m || !PACK_FILES.includes(m[2])) { out.push(`${f} : hors du périmètre d'un dossier de domaine`); continue; }
    slugs.add(m[1]);
  }
  for (const s of slugs) if (!agentOuvert(s)) out.push(`collector/domaines/${s}/ : domaine non ouvert aux agents externes (domaine.json > agent_externe)`);
  if (slugs.size > 1) out.push(`une PR = un domaine (touchés : ${[...slugs].join(", ")})`);
  const m = /^domaine\/([a-z][a-z0-9-]*)\//.exec(branch);
  if (m && slugs.size && !(slugs.size === 1 && slugs.has(m[1]))) out.push(`la branche annonce le domaine « ${m[1]} »`);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, branch] = process.argv.slice(2);
  if (!base || !branch) { console.error("usage : guard.mjs <base> <branche>"); process.exit(2); }
  const files = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { cwd: REPO, encoding: "utf8" }).split("\n").filter(Boolean);
  // L'ouverture se lit sur la BASE de la PR (un agent ne peut pas s'ouvrir un domaine fermé en modifiant son propre domaine.json) ; un domaine créé par la PR se lit dans la PR.
  const open = (s) => {
    const rel = `collector/domaines/${s}/domaine.json`;
    try { return JSON.parse(execFileSync("git", ["show", `${base}:${rel}`], { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })).agent_externe === true; } catch { /* absent de la base : domaine nouveau */ }
    try { return JSON.parse(fs.readFileSync(path.join(REPO, rel), "utf8")).agent_externe === true; } catch { return false; }
  };
  const v = violations(files, branch, open);
  if (v.length) { console.error(`Garde de périmètre : ${branch}\n- ` + v.join("\n- ")); process.exit(1); }
  console.log(EXTERNAL.test(branch) ? `Garde de périmètre : OK (${files.length} fichier(s))` : "Garde de périmètre : branche non concernée");
}
