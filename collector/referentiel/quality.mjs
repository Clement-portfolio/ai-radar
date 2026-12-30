import { FILES, describe } from "../manifest.mjs";
import { verifiedHbm, HBM_TITLE, HBM_IDS } from "./projections.mjs";
const HOUR=3600000;
const time = x => typeof x==="string" && Number.isFinite(Date.parse(x)) ? Date.parse(x) : null;
const elapsed = (at, now, max) => { const t=time(at); return t===null || t>now ? "unknown" : now-t>max*HOUR ? "late" : "ok"; };
const inactive = new Set(["x.json","brief.json"]);
// Les données trimestrielles ne sont pas périmées avant la fenêtre de publication suivante.
function waiting(period,now,lag=60) {
  const m=/^(\d{4})Q([1-4])$/.exec(period||"");
  return !!m && now < Date.UTC(+m[1],(+m[2]+1)*3,0)+lag*24*HOUR;
}
export function recordFreshness(record, now=Date.now()) {
  if(record.automation==="auto"){
    const id=record.id,checked=time(record.checked_at);
    if(id==="indicators:stats/anthropic_ipo"||id==="market:revenue/Anthropic")return {state:record.check_error?"failed":checked!==null&&checked<=now?"checked_without_target":"unknown",max_age_h:null};
    if(id.startsWith("chain-espace:sol/Stations%20sol%20en%20service/figure/"))return {state:record.check_error?"failed":elapsed(record.checked_at,now,8*24),max_age_h:8*24};
    if(id==="chain:market/gasD"||id==="chain:energie/Turbines%20%C3%A0%20gaz/figure/0")return {state:record.check_error?"failed":checked===null||checked>now?"unknown":waiting(record.period,now,55)?"waiting_publication":"late",max_age_h:null};
    if(id==="chain:market/chipD")return {state:record.check_error?"failed":checked===null||checked>now?"unknown":/^20\d\d$/.test(record.period||"")&&now<Date.UTC(+record.period+1,3,1)?"waiting_publication":"late",max_age_h:null};
    if(id==="indicators:stats/debt_2026"){const q=/^(\d{4})-(03|06|09)-\d{2}$/.exec(record.period||"");return {state:checked===null||checked>now?"unknown":elapsed(record.checked_at,now,36)!=="ok"?"late":q&&(q[2]==="09"?now<Date.UTC(+q[1]+1,4,15):waiting(q[1]+"Q"+(+q[2]/3),now,60))?"waiting_publication":"late",max_age_h:36};}
  }
  // Les dates de lecture ne rajeunissent jamais une annonce industrielle historique.
  if(record.type==="annual_fab_profile"){const max=450*24;if(record.check_error)return {state:"failed",max_age_h:max};return {state:elapsed(record.period,now,max),max_age_h:max};}
  if(record.type?.startsWith("industrial_")){
    const max=record.type.startsWith("industrial_directory_")||record.type==="industrial_construction_start_year"?14*24:120*24,proof=time(record.period),checked=time(record.checked_at);
    if(record.check_error)return {state:"failed",max_age_h:max};
    if(proof===null||checked===null||proof>now||checked>now||checked<proof)return {state:"unknown",max_age_h:max};
    return {state:elapsed(record.period,now,max),max_age_h:max};
  }
  // Les observations mensuelles historiques vérifiées sont immuables ; la fraîcheur
  // de la série courante est surveillée sur le camembert canonique.
  if(record.automation==="auto"&&record.id.startsWith("series:traffic/")&&time(record.checked_at)!==null&&time(record.checked_at)<=now)return {state:"checked_without_target",max_age_h:null};
  if(record.automation==="auto"&&["shares:traffic_share","indicators:stats/vc_ai"].includes(record.id)){
    const max=8*24;
    if(record.check_error)return {state:"failed",max_age_h:max};
    if(elapsed(record.checked_at,now,max)!=="ok")return {state:elapsed(record.checked_at,now,max),max_age_h:max};
    const m=/^(\d{4})-(\d{2})$/.exec(record.period||"");
    const recent=m?now<Date.UTC(+m[1],+m[2]+1,20):waiting(record.period,now,20);
    return {state:recent?"waiting_publication":"late",max_age_h:max};
  }
  if(record.automation==="auto"&&["shares:dev_requests","shares:origin_requests","shares:api","shares:open_spend","chain:card/models/pie","shares:backlog"].includes(record.id)){
    const weekly=["shares:dev_requests","shares:origin_requests"].includes(record.id),backlog=record.id==="shares:backlog",max=weekly?48:backlog?8*24:35*24;
    if(record.check_error)return {state:"failed",max_age_h:max};
    const check=elapsed(record.checked_at,now,max);
    if(check!=="ok")return {state:check,max_age_h:max};
    const valid=weekly?elapsed(record.period,now,15*24)==="ok":backlog?elapsed(record.period,now,140*24)==="ok":/^20\d\d$/.test(record.period||"")&&now<Date.UTC(+record.period+1,11,1);
    return {state:valid?"ok":"late",max_age_h:max};
  }
  // Les annonces officielles et prévisions millésimées sont des observations
  // événementielles : ne pas les considérer périmées 30 heures après publication.
  if(record.automation==="auto"&&(/^(series:(users|runrate)\/|market:capex_us\/|chain:market\/capexD$)/.test(record.id))){
    if(record.check_error)return {state:"failed",max_age_h:null};
    return {state:time(record.checked_at)!==null&&time(record.checked_at)<=now?"checked_without_target":"unknown",max_age_h:null};
  }
  const site=["site_power_capacity","listed_operating_fab"].includes(record.type);
  const chip=/^chain:card\/dies\/(chart|pie)$/.test(record.id);
  const launchProjection=record.origin.file==="chain-espace.json" && record.automation==="auto";
  const fleet=record.origin.file==="chain-espace.json"&&(record.id==="chain-espace:card/constel/rev"||record.id.startsWith("chain-espace:connect/Constellations%20en%20orbite%20basse/figure/"))&&record.automation==="auto";
  const quarterly=record.origin.file==="chain.json"&&record.automation==="auto"&&(/^chain:card\/(cool|cu|dc|opt)\/pie$/.test(record.id)||/^(chain:card\/(tsmc|euv)\/chart|chain:card\/tsmc\/pie|chain:card\/fnd\/(chart|pie)|chain:fabrication\/Fonderie|chain:datacenter\/xAI|chain:memoire\/DRAM)/.test(record.id));
  const hbmFigure=record.origin.file==="chain.json" && record.type==="figure"&&record.value?.label==="parts de revenu HBM : SK Hynix, Samsung, Micron";
  const max=site?240:fleet?168:quarterly?null:launchProjection?30:chip?48:record.origin.file==="shares.json" || record.id==="chain:market/hbmS" || hbmFigure ? 48 : FILES[record.origin.file]?.max_age_h ?? null;
  if(record.automation==="manual") return {state:"manual",max_age_h:null};
  if(record.check_error) return {state:"failed",max_age_h:max};
  if(!record.checked_at || time(record.checked_at)===null || time(record.checked_at)>now) return {state:"unknown",max_age_h:max};
  if(fleet)return {state:elapsed(record.period,now,168),max_age_h:168};
  if(quarterly&&/^\d{4}Q[1-4]$/.test(record.period||""))return {state:waiting(record.period,now,record.id.includes("DRAM")||/chain:card\/(cu|opt)\/pie/.test(record.id)||record.id.startsWith("chain:card/fnd/")?75:/chain:card\/(dc|cool)\/pie/.test(record.id)?50:45)?"waiting_publication":"late",max_age_h:null};
  if((record.id==="shares:foundry"&&waiting(record.period,now)) || (record.id.startsWith("chain:card/hbm/")&&record.automation==="auto"&&waiting(record.period,now,55))) return {state:"waiting_publication",max_age_h:null};
  if(record.id.startsWith("chain:card/hbm/")&&record.automation==="auto"&&/^\d{4}Q[1-4]$/.test(record.period||""))return {state:"late",max_age_h:null};
  if(max===null) return {state:"checked_without_target",max_age_h:null};
  return {state:elapsed(record.checked_at,now,max),max_age_h:max};
}
const same = (a,b) => Array.isArray(a)&&Array.isArray(b)&&a.length===b.length &&
  a.every(x=>b.some(y=>y.n===x.n&&y.v===x.v));
export function checkHbm(docs, now=Date.now()) {
  const issues=[], h=verifiedHbm(docs.shares,now), chain=docs.chain?.u?.hbmS;
  const add=(scope,reason)=>issues.push({metric:"hbm",scope,reason});
  if(!h) { add("shares.json","canonical_unverified"); return issues; }
  if(!chain || chain.as_of!==h.as_of || !same(chain.items,h.items)) add("chain.json","period_or_value_mismatch");
  for(const id of HBM_IDS) {
    const a=docs.acteurs?.actors?.find(x=>x.id===id), m=a?.markets?.find(x=>x.t===HBM_TITLE);
    const mine=h.items.find(x=>x.n.toLowerCase()===a?.n.toLowerCase());
    if(!a || !mine || !m || m.as_of!==h.as_of || m.pct!==mine?.v || !same(m.items,h.items)) add("acteurs.json#"+id,"period_or_value_mismatch");
    else if(a.rank && /\bHBM\b/i.test(a.rank.text||"") && (a.rank.as_of!==h.as_of || a.rank.u!==h.u || h.items.some(x=>x!==mine&&x.v>=mine?.v) || !a.rank.text.includes(String(mine.v).replace(".",",")+" %"))) add("acteurs.json#"+id,"rank_mismatch");
  }
  const series=docs.series?.curves?.find(x=>x.id==="hbm");
  const m=/^T([1-4]) (\d{4})$/.exec(h.as_of);
  const end=new Date(Date.UTC(+m[2],+m[1]*3,0)).toISOString().slice(0,10);
  // Une série reste historique ; on compare uniquement les observations du même trimestre et du même périmètre.
  if(!series || series.unit!=="% du chiffre d'affaires HBM" || series.source!==h.src ||
     !h.items.every(x=>series.series?.find(s=>s.name===x.n)?.points?.some(p=>p.d===end&&p.v===x.v))) add("series.json#hbm","period_or_value_mismatch");
  return issues;
}
export function countFreshness(records,now=Date.now()) {
  const counts={};
  for(const r of records) {const s=recordFreshness(r,now).state;counts[s]=(counts[s]||0)+1;}
  return counts;
}
// Les dates du fichier servent d'indicateur de publication / génération, pas de validation individuelle.
export function inspectFiles(docs, now=Date.now()) {
  return Object.fromEntries(Object.entries(FILES).filter(([name])=>name!=="referentiel.json").map(([name,meta])=>{
    const doc=docs[name.replace(/\.json$/,"")];
    const d=describe(doc);
    const at=name==="feed.json"?docs.status?.updated_at||null:d.date;
    const state=inactive.has(name)?"inactive":doc==null?"missing":meta.max_age_h===null?"no_target":elapsed(at,now,meta.max_age_h);
    return [name,{state,at:at||null,as_of:d.as_of,max_age_h:meta.max_age_h,internal:!!meta.interne||name==="garde-chiffres.json"}];
  }));
}
export function buildQuality(docs, records, now=Date.now()) {
  const files=inspectFiles(docs,now), consistency=checkHbm(docs,now), freshness=countFreshness(records,now);
  const sourceFailures=(docs.status?.last_run?.sources||[]).filter(s=>s.ok===false).length;
  const shares=(docs.shares?.charts||[]).filter(s=>s.auto).map(s=>({id:s.id,period:s.period,checked_at:s.checked_at||null,attempted_at:s.attempted_at||null,state:["traffic_share","dev_requests","origin_requests","api","open_spend","backlog"].includes(s.id)?recordFreshness({automation:"auto",id:"shares:"+s.id,period:s.period_key,checked_at:s.checked_at,check_error:s.check_error},now).state:s.check_error?"failed":s.id==="foundry"&&time(s.checked_at)!==null&&waiting(s.period_key,now)?"waiting_publication":elapsed(s.checked_at,now,48),max_age_h:["traffic_share","backlog"].includes(s.id)?8*24:["api","open_spend"].includes(s.id)?35*24:48}));
  return {v:1,audited_at:new Date(now).toISOString(),files:Object.fromEntries(Object.entries(files).filter(([,x])=>!x.internal).map(([n,{internal,...x}])=>[n,x])),
    freshness,consistency,shares,source_failures:sourceFailures,
    file_warnings:Object.values(files).filter(x=>["missing","late","unknown"].includes(x.state)).length,
    note:"Dates des fichiers : publication ou génération, pas vérification du chiffre. Les données sans contrôle attesté restent non vérifiées ; les périodes historiques ne sont pas des retards en soi."};
}
export function jobSummary(q) {
  const rows=Object.entries(q.files).filter(([,x])=>["missing","late","unknown"].includes(x.state)).map(([n,x])=>`| ${n} | ${x.state} | ${x.at||"—"} | ${x.max_age_h??"—"} |`);
  return ["## Qualité des données — "+q.audited_at,"","**Contrôle hors réseau.** Les dates de fichier ne prouvent pas la vérification individuelle.","",
    "- Cohérence HBM : "+(q.consistency.length?q.consistency.map(x=>x.scope+" ("+x.reason+")").join("; "):"OK"),
    "- Fichiers à contrôler (internes inclus) : "+q.file_warnings,
    "- Sources en échec au dernier passage : "+q.source_failures,
    "- Fiches : "+Object.entries(q.freshness).map(([k,v])=>k+" = "+v).join(" ; "),
    "- Parts suivies : "+q.shares.map(x=>x.id+" : "+x.state+" ("+(x.checked_at||"sans date")+")").join(" ; "),
    "", "| Fichier public | État | Dernière génération / collecte | Seuil (h) |","|---|---|---|---:|",...rows,
    "", "Les quotas réels restent dans les tableaux de bord authentifiés GitHub Billing et Cloudflare ; aucune collecte de facturation ni secret n’est publié.",""].join("\n");
}

