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
import { syncHbm, projectHbmActor, verifiedHbm } from "./projections.mjs";
import {projectMenloChain} from "../public-shares.mjs";
import {projectNarrative} from "../narrative-sources.mjs";
import { recordFreshness, buildQuality, jobSummary } from "./quality.mjs";
import { projectChipRevenue, projectHbmFigure, projectLaunches, projectSpaceXRevenue, projectDramShare, projectFoundryRevenue } from "./chain-projections.mjs";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const CATALOG_MODE = {
  "x.json":"inactive","brief.json":"inactive","watchlist.json":"editorial",
  "chain.json":"mixed","chain-espace.json":"mixed","dc-extra.json":"mixed","fabs.json":"mixed",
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
export async function build(dataDir=path.join(ROOT,"public/data"), now=Date.now()) {
  const docs={};
  for(const n of INPUTS) docs[n]=await read(dataDir,n);
  const records=normalize(docs).map(r=>({...r,freshness:recordFreshness(r,now)}));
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
async function writeDoc(file,output) {
  if(await fs.readFile(file,"utf8").catch(()=>null)===output) return false;
  const tmp=file+".tmp-"+process.pid;
  try { await fs.writeFile(tmp,output); await fs.rename(tmp,file); }
  finally { await fs.rm(tmp,{force:true}); }
  return true;
}
export async function write(dataDir=path.join(ROOT,"public/data"),now=Date.now()) {
  return writeDoc(path.join(dataDir,"referentiel.json"),stable(await build(dataDir,now)));
}
// Publication horaire : même snapshot Git, mêmes preuves. Aucune lecture réseau.
export async function publish(dataDir=path.join(ROOT,"public/data"),now=Date.now()) {
  const names=Object.keys(FILES).filter(n=>!["referentiel.json"].includes(n));
  const docs=Object.fromEntries(await Promise.all(names.map(async n=>[n.slice(0,-5),await read(dataDir,n.slice(0,-5)).catch(()=>null)])));
  if(!docs.status || !Array.isArray(docs.acteurs?.actors) || !docs.chain?.u || !Array.isArray(docs.shares?.charts)) throw new Error("Données nécessaires à la publication absentes ou invalides");
  // Valider les entrées du référentiel avant de toucher aux projections.
  normalize(Object.fromEntries(INPUTS.map(n=>[n,docs[n]])));
  const hbm=syncHbm(docs.chain,docs.shares,now), h=verifiedHbm(docs.shares,now);
  if(hbm) docs.chain.u.hbmS=hbm;
  const chipsChanged=projectChipRevenue(docs.chain,docs.segments,now),hbmFigureChanged=projectHbmFigure(docs.chain,docs.shares,now);
  const spacexChanged=projectSpaceXRevenue(docs.chain,docs.segments,now),dramShareChanged=projectDramShare(docs.chain,docs.shares,now);
  const foundryChanged=projectFoundryRevenue(docs.chain,docs.shares,now);
  const menloChanged=projectMenloChain(docs.chain,docs.shares,now);
  if(hbm||chipsChanged||hbmFigureChanged||spacexChanged||dramShareChanged||foundryChanged||menloChanged) await writeDoc(path.join(dataDir,"chain.json"),JSON.stringify(docs.chain,null,1));
  if(projectLaunches(docs["chain-espace"],docs["espace-live"],now)) await writeDoc(path.join(dataDir,"chain-espace.json"),JSON.stringify(docs["chain-espace"],null,1));
  const narrative=projectNarrative({indicators:docs.indicators,market:docs.market,series:docs.series,marcheLive:docs["marche-live"]},now);
  if(narrative.indicators)await writeDoc(path.join(dataDir,"indicators.json"),JSON.stringify(docs.indicators,null,1));
  if(narrative.market)await writeDoc(path.join(dataDir,"market.json"),JSON.stringify(docs.market,null,1));
  const chart=docs.chain.u.hbmS;
  // On ne propage jamais un chiffre antérieur ou non vérifié ; si la projection ne correspond pas,
  // le rapport de cohérence le signale au lieu d'inventer une correction.
  if(h && chart?.derived_from===h.derived_from && chart.as_of===h.as_of && chart.checked_at===h.checked_at) {
    let changed=false;
    docs.acteurs.actors=docs.acteurs.actors.map(a=>{
      const out=projectHbmActor(a,chart);
      if(JSON.stringify(a)===JSON.stringify(out)) return a;
      changed=true;
      out.sig=createHash("sha1").update(JSON.stringify([out.roles,out.figs,out.markets,out.backlog,out.fin,(out.news||[]).map(n=>n.id)])).digest("hex").slice(0,8);
      return out;
    });
    if(changed) await writeDoc(path.join(dataDir,"acteurs.json"),JSON.stringify(docs.acteurs));
  }
  const ref=await build(dataDir,now);
  await writeDoc(path.join(dataDir,"referentiel.json"),stable(ref));
  const quality=buildQuality(docs,ref.records,now);
  // updated_at reste exclusivement la date de la collecte, pas du contrôle qualité.
  const previous=docs.status.quality, prevAt=Date.parse(previous?.audited_at||"");
  const same=previous && JSON.stringify({...previous,audited_at:null})===JSON.stringify({...quality,audited_at:null});
  // Évite une réécriture pour un simple horodatage ; un signal de vie au plus toutes les deux heures.
  const stored=same && now>=prevAt && now-prevAt<2*3600000 ? previous : quality;
  await writeDoc(path.join(dataDir,"status.json"),JSON.stringify({...docs.status,quality:stored},null,1));
  return quality;
}
if(process.argv[1] && fileURLToPath(import.meta.url)===path.resolve(process.argv[1])) {
  if(process.argv.includes("--check")) {
    const d=await build(); console.log("Référentiel valide :",d.records.length,"fiches ;",JSON.stringify(d.coverage));
  } else if(process.argv.includes("--publish")) {
    const q=await publish();
    console.log(jobSummary(q));
    if(process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,jobSummary(q));
    if(q.consistency.length || q.file_warnings || q.shares.some(x=>x.state==="failed"||x.state==="late")) console.log("::warning::Contrôle qualité : consulter le résumé du job");
  } else console.log(await write()?"Référentiel mis à jour":"Référentiel inchangé");
}
