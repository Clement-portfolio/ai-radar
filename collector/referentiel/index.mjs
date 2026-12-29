// Référentiel de faits versionné. Les producteurs existants restent responsables des données sources.
// Publication atomique : une source structurée illisible ou un identifiant ambigu arrête la publication.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { FILES } from "../manifest.mjs";
import { onglets } from "../registry/index.mjs";
import { INPUTS, normalize } from "./adapters.mjs";
import { discover } from "./watch.mjs";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const CATALOG_MODE = {
  "x.json":"inactive","brief.json":"inactive","watchlist.json":"editorial",
  "chain.json":"mixed","chain-espace.json":"manual","dc-extra.json":"manual","fabs.json":"manual",
  "shares.json":"mixed","series.json":"mixed","market.json":"mixed","layers.json":"mixed","indicators.json":"mixed",
  "outlook.json":"mixed","tension.json":"mixed","tension-history.json":"mixed"
};
const stable = x => JSON.stringify(x)+"\n";
const hash = x => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const read = async (d,n) => JSON.parse(await fs.readFile(path.join(d,n+".json"),"utf8"));
const groups = rs => {
  const out={};
  for(const r of rs) {
    const c=out[r.domain] ||= {total:0,auto:0,semi:0,manual:0,without_source_link:0};
    c.total++; c[r.automation]++; if(r.evidence==="no_source_link") c.without_source_link++;
  }
  return out;
};
export async function build(dataDir=path.join(ROOT,"public/data")) {
  const docs={};
  for(const n of INPUTS) docs[n]=await read(dataDir,n);
  const records=normalize(docs);
  const tabs=onglets().onglets;
  const catalog={};
  // Inventory: references rather than duplication of articles, translations or internal raw data.
  for(const [name,m] of Object.entries(FILES)) {
    if(m.interne || name==="referentiel.json" || name==="garde-chiffres.json") continue;
    catalog[name]={producer:m.producteur,check_cadence:m.cadence,max_age_h:m.max_age_h,mode:CATALOG_MODE[name]||(m.nature==="editorial"?"manual":"auto"),
      sources:m.sources,tabs:Object.keys(tabs).filter(t=>tabs[t].includes(name)),record_count:records.filter(r=>r.origin.file===name).length};
  }
  catalog["manifest.json"]={producer:"manifest.mjs",check_cadence:"toutes les 3 h",mode:"auto",record_count:0};
  const feeds=await Promise.all(["feed","fast-feed"].map(n=>read(dataDir,n)));
  for(const f of feeds) if(!Array.isArray(f.items)) throw new Error("Flux de veille invalide");
  return {schema_version:1,
    note:"Référentiel normalisé des faits. automation = capacité du producteur, pas fraîcheur constatée. checked_at et attempted_at restent nuls sans preuve explicite. Les pistes de veille ne sont jamais publiées comme faits. Les autres données du site sont indexées par fichier.",
    catalog,
    input_digests:Object.fromEntries(INPUTS.map(n=>[n+".json",hash(docs[n])])),
    coverage:groups(records),records,candidates:discover(feeds)};
}
export async function write(dataDir=path.join(ROOT,"public/data")) {
  const output=stable(await build(dataDir)), file=path.join(dataDir,"referentiel.json");
  if(await fs.readFile(file,"utf8").catch(()=>null)===output) return false;
  const tmp=file+".tmp-"+process.pid;
  try { await fs.writeFile(tmp,output); await fs.rename(tmp,file); }
  finally { await fs.rm(tmp,{force:true}); }
  return true;
}
if(process.argv[1] && fileURLToPath(import.meta.url)===path.resolve(process.argv[1])) {
  if(process.argv.includes("--check")) {
    const d=await build(); console.log("Référentiel valide :",d.records.length,"fiches ;",JSON.stringify(d.coverage));
  } else console.log(await write()?"Référentiel mis à jour":"Référentiel inchangé");
}
