// Observations limitées au périmètre annoncé par les exploitants. Une capacité de raccordement
// n'est pas une puissance IT en service ; une usine en exploitation n'indique pas la cadence de ses lignes.
import {createHash} from "node:crypto";
const WEEK=7*86400000;
const RETRY=24*3600000;
export const IREN_URL="https://www.iren.com/data-centers";
export const TSMC_URL="https://www.tsmc.com/english/dedicatedFoundry/manufacturing/gigafab";
const SITES=[
  {id:"iren-mackenzie",slug:"mackenzie",name:"Mackenzie",place:"British Columbia, Canada"},
  {id:"iren-prince-george",slug:"prince-george",name:"Prince George",place:"British Columbia, Canada"},
  {id:"iren-canal-flats",slug:"canal-flats",name:"Canal Flats",place:"British Columbia, Canada"},
  {id:"iren-sweetwater",slug:"sweetwater",name:"Sweetwater",place:"Texas, USA"},
  {id:"iren-kiowa",slug:"oklahoma",name:"Oklahoma",place:"Oklahoma, USA"}
];
const FABS=[{id:"tsmc-fab20",name:"Fab 20"},{id:"tsmc-fab22",name:"Fab 22"}];
export const UMC_URL="https://www.umc.com/en/About/about_overview";
export const GF_URL="https://gf.com/manufacturing/malta/";
const strip=s=>String(s).replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;|&#xA0;/gi," ").replace(/&amp;/gi,"&").replace(/\s+/g," ").trim();
const due=(check,now)=>!Number.isFinite(Date.parse(check?.attempted_at))||now-Date.parse(check.attempted_at)>=(check.check_error&&!/HTTP (403|429)/.test(check.check_error)?RETRY:WEEK);
function parseLinkPath(url) {
  try {const u=new URL(url,IREN_URL);return u.protocol==="https:"&&["iren.com","www.iren.com"].includes(u.hostname)?u.pathname.replace(/\/$/,""):null;}catch{return null;}
}
export function parseIren(html) {
  const anchors=[...String(html).matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  const out={};
  for(const s of SITES) {
    const candidates=[];
    for(const a of anchors){
      if(parseLinkPath(a[1])!=="/data-centers/"+s.slug)continue;
      const t=strip(a[2]);
      if(!t.toLowerCase().includes(s.name.toLowerCase())||!t.toLowerCase().includes(s.place.toLowerCase()))continue;
      const mw=[...t.matchAll(/\b(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*MW\b/gi)].map(x=>Number(x[1].replace(/,/g,"")));
      if(mw.length!==1||!(mw[0]>0&&mw[0]<=10000))continue;
      const build=/\bunder construction\b/i.test(t),plan=/\b(?:in development|planned)\b/i.test(t);
      if(build&&plan)continue;
      candidates.push({mw:mw[0],status:build?"build":plan?"plan":null});
    }
    const unique=[...new Map(candidates.map(c=>[JSON.stringify(c),c])).values()];
    if(unique.length===1)out[s.id]=unique[0];
  }
  return out;
}
export function parseTsmc(html) {
  const t=strip(html);
  // Exiger l'énumération exacte de capacités en exploitation, pas un titre de navigation ni un projet.
  const m=t.match(/currently\s+operates\s+(?:six|\d+)\s+12[- ]inch\s+GIGAFAB\s*(?:®|\(R\))?\s*facilities\s*[–—:-]\s*([^.!?]{20,180})[.!?]/i);
  if(!m||!["12","14","15","18"].every(n=>new RegExp("\\bFab "+n+"\\b","i").test(m[1])))return {};
  return Object.fromEntries(FABS.filter(f=>new RegExp("\\b"+f.name+"\\b","i").test(m[1])).map(f=>[f.id,true]));
}
// Ces pages officielles attestent le périmètre du site, pas le volume de production réel.
export function parseUmc(html) {
  const t=strip(html);
  return /Fab\s+12i,?\s+is\s+located\s+in\s+Singapore[^.!?]*[.!?]\s*This\s+second-generation\s+12-inch\s+facility\s+is\s+also\s+in\s+volume\s+production\b/i.test(t)?{"umc-12i":true}:{};
}
export function parseGf(html) {
  const t=strip(html).replace(/[\u2010-\u2015]/g,"-").replace(/&(?:#8209|#8211|ndash);/gi,"-");
  return /\bGF Malta is a highly-automated manufacturing site\b/i.test(t)&&/\bProducts manufactured here enable\b/i.test(t)&&/\b300\s*mm facility\b/i.test(t)?{"gf-malta":true}:{};
}
export const GOOGLE_URL="https://www.datacenters.google/locations/";
export const META_URL="https://datacenters.atmeta.com/us-locations/";
export const KIOXIA_YOKKAICHI="https://www.kioxia.com/en-jp/about/yokkaichi.html";
export const KIOXIA_KITAKAMI="https://www.kioxia.com/en-jp/about/kitakami.html";
export const TOWER_URL="https://towersemi.com/tpsco-manufacturing-facilities/";
const GOOGLE={
 "google-pine-island":"Pine Island, Minnesota","google-chesterfield":"Chesterfield County, Virginia",
 "google-haskell":"Haskell, Texas","google-sc-dorchester":"Dorchester County, South Carolina","google-dietzenbach":"Dietzenbach, Germany"
};
const META={"meta-el-paso":{name:"El Paso",state:"Texas"},"meta-lebanon":{name:"Lebanon",state:"Indiana"}};
export function parseGoogleDirectory(html){
  const s=String(html).replace(/&quot;|&#34;/gi,'"'),out={};
  // La liste structurée du site associe location et inDevelopment dans le même objet.
  for(const [id,name] of Object.entries(GOOGLE)){
    const escaped=name.replace(/[.*+?^$\{\}()|[\]\\]/g,"\\$&");
    const rx=new RegExp('"location"\\s*:\\s*"'+escaped+'"\\s*,\\s*"latitude"\\s*:\\s*(?:null|-?[\\d.]+)\\s*,\\s*"longitude"\\s*:\\s*(?:null|-?[\\d.]+)\\s*,\\s*"inDevelopment"\\s*:\\s*(true|false)','gi');
    const vals=[...new Set([...s.matchAll(rx)].map(m=>m[1]))];
    // HTML visible: une liste de lieux, jamais un article ou un extrait de texte arbitraire.
    const visible=[...s.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(x=>strip(x[1]));
    const flags=visible.filter(x=>x===name+" (in development)");
    if(vals.length===1)out[id]={listing:true,stage:vals[0]==="true"?"development":"listed"};
    else if(vals.length===0&&flags.length)out[id]={listing:true,stage:"development"};
  }
  return out;
}
export function parseMetaDirectory(html,now){
  const h=[...String(html).matchAll(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi)];
  const out={};
  for(const [id,v] of Object.entries(META)){
    const hits=h.filter(m=>strip(m[1]).toLowerCase()===v.name.toLowerCase());
    if(hits.length!==1)continue;
    const m=hits[0],next=h.find(x=>x.index>m.index);
    const before=strip(String(html).slice(Math.max(0,m.index-1300),m.index));
    const tail=strip(String(html).slice(m.index+m[0].length,Math.min(next?.index??html.length,m.index+3000)));
    if(!new RegExp("\\b"+v.state+"\\s*$","i").test(before)||!/\b(?:investment|operational jobs)\b/i.test(tail))continue;
    const year=[...new Set([...tail.matchAll(/\b(20\d{2})\s+break ground\b/gi)].map(x=>+x[1]))];
    if(year.length===1&&year[0]<=new Date(now).getUTCFullYear())out[id]={listing:true,year:year[0]};
  }
  return out;
}
export const parseKioxiaYokkaichi=html=>/\b(?:flash memories|flash memory products)\s+(?:are fabricated|are manufactured)\s+at Yokkaichi Plant\b/i.test(strip(html))&&/\bKIOXIA\b/i.test(strip(html))?{"kioxia-yokkaichi":true}:{};
export const parseKioxiaKitakami=html=>/\bKitakami Plant operated by Kioxia Iwate Corporation\b/i.test(strip(html))&&/\bFab1 started operation in \d{4}\b/i.test(strip(html))&&/\bProduction of flash memory products\b/i.test(strip(html))?{"kioxia-kitakami":true}:{};
export const parseTower=html=>/\bTPSCo has semiconductor manufacturing processes for 8-inch and 12-inch wafers at its fabs in Hokuriku, Japan \(Uozu and Tonami\)/i.test(strip(html))&&/\bOperation started:\s*[A-Za-z]+,\s*\d{4}\b/i.test(strip(html))?{"tower-uozu":true}:{};
const sha=s=>createHash("sha256").update(s).digest("hex");
const officialProof=(id,metric,value,source,url,now)=>({metric,value,source,url,period:new Date(now).toISOString().slice(0,10),checked_at:new Date(now).toISOString(),attempted_at:new Date(now).toISOString(),primary:true,method:"operator_directory",proof_sha256:sha([id,metric,value,url].join("|")),caveat:"État ou jalon déclaré par l’exploitant ; ne prouve ni la capacité informatique en service ni le statut de toutes les phases."});
async function collectOperatorDirectories(extra,fetchImpl,now,summary){
  const at=new Date(now).toISOString();
  for(const j of [{targets:GOOGLE,url:GOOGLE_URL,parse:parseGoogleDirectory,source:"Google Data Centers"},{targets:META,url:META_URL,parse:parseMetaDirectory,source:"Meta Data Centers"}]){
    const pending=(extra?.sites||[]).filter(x=>j.targets[x.id]&&due(x.operator_directory_attempt,now));
    if(!pending.length)continue;
    let data={},err;
    try{data=j.parse(await get(j.url,fetchImpl),now);}catch(e){err=String(e.message||e).slice(0,120);}
    for(const x of pending){
      const r=data[x.id];x.operator_directory_attempt={attempted_at:at};
      if(!r){
        x.operator_directory_attempt.check_error=err||"Site ou statut introuvable";
        for(const v of Object.values(x.industrial_observations||{}))if(v.method==="operator_directory"){v.check_error=x.operator_directory_attempt.check_error;v.attempted_at=at;}
        summary.failed++;continue;
      }
      const metrics={directory_listing:true,...(r.stage?{directory_status:r.stage}:{}),...(r.year?{construction_start_year:r.year}:{})};
      for(const [metric,value] of Object.entries(metrics))x.industrial_observations={...x.industrial_observations,[metric]:officialProof(x.id,metric,value,j.source,j.url,now)};
      summary.checked++;
    }
  }
}
// Rapport annuel SEC : période de constat et technologie publiées, distinctes du statut instantané.
const ANNUAL_SEED="https://www.sec.gov/Archives/edgar/data/1046179/000162828026025362/tsm-20251231.htm";
const ANNUAL_IDS={"20":"tsmc-fab20","21":"tsmc-fab21","22":"tsmc-fab22","23":"tsmc-jasm"};
const SEC_LIST="https://data.sec.gov/submissions/CIK0001046179.json",MONTH=30*86400000;
export function parseTsmcAnnual(html,now){
  const text=strip(html),date=text.match(/wafer fabs and those of our subsidiaries in operation as of\s+([A-Za-z]+\s+\d{1,2},\s+20\d{2})/i);
  if(!date||!Number.isFinite(Date.parse(date[1]))||Date.parse(date[1])>now)throw Error("Date de constat annuelle TSMC manquante");
  const period=new Date(date[1]+" UTC").toISOString().slice(0,10),technologyYear=text.match(/In nanometers, as of (20\d{2}) year.end/i)?.[1],out={},tables=[...String(html).matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].filter(t=>/year of commencement of commercial production/i.test(strip(t[0]))&&/most advanced technology for volume production/i.test(strip(t[0]))&&/wafer size/i.test(strip(t[0])));
  if(tables.length!==1)throw Error("Tableau annuel de sites TSMC absent ou ambigu");
  for(const r of tables[0][0].matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
    const cells=[...r[0].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m=>strip(m[1])).filter(Boolean);
    if(cells.length!==4||!ANNUAL_IDS[cells[0]])continue;
    const [fab,year,wafer,node]=cells,yy=Number(year),nn=Number(node);
    if(out[ANNUAL_IDS[fab]]||!/^20\d{2}$/.test(year)||yy>Number(period.slice(0,4))||!/^12[- ]inch$/i.test(wafer)||!Number.isFinite(nn)||nn<=0||nn>100)throw Error("Ligne annuelle TSMC incohérente");
    out[ANNUAL_IDS[fab]]={fab:Number(fab),commercial_production_year:yy,wafer_inches:12,advanced_node_nm:nn,technology_as_of:technologyYear+"-12-31"};
  }
  // Les numéros de fabs ne sont valides que dans le tableau et avec leurs localisations.
  if(!/Fab 21\s+is located in Arizona/i.test(text)||!/Fab 23\s+is located in Kumamoto/i.test(text)||!/Fab 20\s+are located in Hsinchu/i.test(text)||!/Fab 22\s+are located in the Southern Taiwan/i.test(text)||!technologyYear||technologyYear>period.slice(0,4))throw Error("Périmètre ou unité TSMC non corroboré");
  if(Object.keys(out).length!==4)throw Error("Fabs TSMC incomplètes");
  return {period,sites:out};
}
export function validAnnualFabProfile(v,id){
  return !!v&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/1046179\/\d{18}\/[a-z0-9_.-]+\.html?$/i.test(v.url)&&v.source==="TSMC (rapport annuel SEC 20-F)"&&/^\d{4}-\d{2}-\d{2}$/.test(v.period)&&Number.isFinite(Date.parse(v.period))&&Date.parse(v.period)<=Date.parse(v.checked_at)&&/^\d{4}-12-31$/.test(v.value?.technology_as_of||"")&&v.value.technology_as_of<=v.period&&v.value?.fab===Number(Object.entries(ANNUAL_IDS).find(([,x])=>x===id)?.[0])&&Number.isInteger(v.value.commercial_production_year)&&v.value.wafer_inches===12&&v.value.advanced_node_nm>0&&v.value.advanced_node_nm<=100;
}
async function collectTsmcAnnual(fabs,fetchImpl,ua,now,summary){
  if(!ua||!fabs?.fabs?.some(x=>Object.values(ANNUAL_IDS).includes(x.id)))return;
  const old=fabs.tsmc_annual_check||{},at=new Date(now).toISOString();
  if(Date.parse(old.attempted_at)>now-(old.check_error?WEEK:MONTH))return;
  const state=fabs.tsmc_annual_check={...old,attempted_at:at};
  const request=async(url,json=false)=>{
    const r=await fetchImpl(url,{headers:{"user-agent":ua,accept:json?"application/json":"text/html"},signal:AbortSignal.timeout(20000),redirect:"manual"});
    if(!r.ok)throw Error("SEC HTTP "+r.status);
    const max=json?3e6:18e6;if(Number(r.headers?.get("content-length"))>max)throw Error("Document SEC trop volumineux");
    const t=await r.text();if(t.length>max)throw Error("Document SEC trop volumineux");
    return json?JSON.parse(t):t;
  };
  try{
    let url=ANNUAL_SEED;
    if(now>=Date.UTC(2027,2,1)||old.url){
      const r=(await request(SEC_LIST,true)).filings?.recent;
      if(!r)throw Error("Index SEC TSMC absent");
      const hits=(r.form||[]).map((form,i)=>({form,acc:r.accessionNumber[i],file:r.primaryDocument[i],filed:r.filingDate[i]})).filter(x=>x.form==="20-F"&&/^\d{10}-\d{2}-\d{6}$/.test(x.acc)&&/^[a-z0-9_.-]+\.html?$/i.test(x.file)&&Date.parse(x.filed)<=now).sort((a,b)=>b.filed.localeCompare(a.filed));
      if(!hits.length)throw Error("20-F TSMC introuvable");
      url="https://www.sec.gov/Archives/edgar/data/1046179/"+hits[0].acc.replace(/-/g,"")+"/"+hits[0].file;
    }
    const rows=fabs.fabs.filter(x=>Object.values(ANNUAL_IDS).includes(x.id));
    if(old.url===url&&rows.every(x=>validAnnualFabProfile(x.annual_fab_profile,x.id))){
      delete state.check_error;for(const x of rows){delete x.annual_fab_profile.check_error;x.annual_fab_profile.attempted_at=at;}return;
    }
    const result=parseTsmcAnnual(await request(url),now);
    if(old.period&&result.period<old.period)throw Error("Rapport TSMC antérieur");
    for(const x of rows){x.annual_fab_profile={value:result.sites[x.id],source:"TSMC (rapport annuel SEC 20-F)",url,period:result.period,checked_at:at,attempted_at:at,caveat:"Usine en exploitation à la date de constat du rapport ; technologie publiée à la clôture annuelle, pas cadence ni capacité en temps réel."};summary.checked++;}
    Object.assign(state,{url,period:result.period,checked_at:at});delete state.check_error;
  }catch(e){state.check_error=String(e.message||e).slice(0,120);for(const x of fabs.fabs)if(x.annual_fab_profile){x.annual_fab_profile.check_error=state.check_error;x.annual_fab_profile.attempted_at=at;}summary.failed++;}
}
async function get(url,fetchImpl) {
  const r=await fetchImpl(url,{headers:{"user-agent":"AI Radar (https://whatsgoingonwithai.com)","accept":"text/html"},signal:AbortSignal.timeout(15000),redirect:"follow"});
  if(!r.ok)throw Error("HTTP "+r.status);
  return r.text();
}
export async function collectVerifiedSites({extra,fabs,fetchImpl=fetch,ua,now=Date.now(),log=()=>{}}) {
  const out={extra:extra?structuredClone(extra):null,fabs:fabs?structuredClone(fabs):null,summary:{checked:0,failed:0,skipped:0}};
  const at=new Date(now).toISOString();
  const jobs=[
    {doc:out.extra,field:"sites",targets:SITES,check:"capacity_check",url:IREN_URL,parse:parseIren},
    {doc:out.fabs,field:"fabs",targets:FABS,check:"operation_check",url:TSMC_URL,parse:parseTsmc,source:"TSMC"},
    {doc:out.fabs,field:"fabs",targets:[{id:"umc-12i"}],check:"operation_check",url:UMC_URL,parse:parseUmc,source:"UMC"},
    {doc:out.fabs,field:"fabs",targets:[{id:"gf-malta"}],check:"operation_check",url:GF_URL,parse:parseGf,source:"GlobalFoundries"},
    {doc:out.fabs,field:"fabs",targets:[{id:"kioxia-yokkaichi"}],check:"operation_check",url:KIOXIA_YOKKAICHI,parse:parseKioxiaYokkaichi,source:"Kioxia"},
    {doc:out.fabs,field:"fabs",targets:[{id:"kioxia-kitakami"}],check:"operation_check",url:KIOXIA_KITAKAMI,parse:parseKioxiaKitakami,source:"Kioxia"},
    {doc:out.fabs,field:"fabs",targets:[{id:"tower-uozu"}],check:"operation_check",url:TOWER_URL,parse:parseTower,source:"Tower Semiconductor / TPSCo"}
  ];
  for(const j of jobs){
    const rows=(j.doc?.[j.field]||[]).filter(x=>j.targets.some(t=>t.id===x.id));
    const pending=rows.filter(x=>due(x[j.check],now));out.summary.skipped+=rows.length-pending.length;
    if(!pending.length)continue;
    let readings={},error=null;
    try{readings=j.parse(await get(j.url,fetchImpl));}catch(e){error=String(e.message||e).slice(0,120);}
    for(const x of pending){
      const old=x[j.check]||{},value=readings[x.id];
      const check={...old,attempted_at:at};
      if(error||value==null){
        check.check_error=error||"Mesure ou site introuvable/ambigu à la source";
        out.summary.failed++;
      }else if(j.check==="capacity_check"){
        // Champs de puissance et statut publiés par IREN ; laisse les coordonnées et le reste intacts.
        check.value=value.mw;check.checked_at=at;check.metric="site_power_capacity";check.unit="MW";
        check.source="IREN";check.url=j.url;
        check.status=value.status;delete check.check_error;
        // Un MW de phase déjà livrée ne doit pas être remplacé par la capacité globale du campus.
        if(["live","ramp"].includes(x.status)){x[j.check]=check;out.summary.checked++;continue;}
        if(!x.editorial_snapshot)x.editorial_snapshot={fr:x.fr,en:x.en,src:x.src,mw:x.mw,status:x.status};
        x.mw=value.mw;
        if(value.status)x.status=value.status;
        const frStatus=value.status==="build"?" En construction selon IREN.":value.status==="plan"?" En développement selon IREN.":"";
        const enStatus=value.status==="build"?" Under construction according to IREN.":value.status==="plan"?" In development according to IREN.":"";
        x.fr="Capacité de puissance du site déclarée par IREN : "+value.mw.toLocaleString("fr-FR")+" MW."+frStatus+" Ne représente pas la puissance informatique en service.";
        x.en="Site power capacity reported by IREN: "+value.mw.toLocaleString("en-US")+" MW."+enStatus+" Not live IT power.";
        x.src={t:"IREN — Data Centers",u:j.url};
        out.summary.checked++;
      }else{
        check.value=true;check.checked_at=at;check.metric="listed_operating_fab";
        check.source=j.source;check.url=j.url;delete check.check_error;
        // Ne déduit pas une capacité, technologie ou phase de production de la présence dans la liste.
        out.summary.checked++;
      }
      x[j.check]=check;
    }
  }
  await collectOperatorDirectories(out.extra,fetchImpl,now,out.summary);
  await collectTsmcAnnual(out.fabs,fetchImpl,ua,now,out.summary);
  log("Sites officiels : "+out.summary.checked+" vérifiés, "+out.summary.failed+" échecs, "+out.summary.skipped+" non dus");
  return out;
}
