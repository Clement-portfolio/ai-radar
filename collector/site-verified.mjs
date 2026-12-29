// Observations limitées au périmètre annoncé par les exploitants. Une capacité de raccordement
// n'est pas une puissance IT en service ; une usine en exploitation n'indique pas la cadence de ses lignes.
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
const due=(check,now)=>!Number.isFinite(Date.parse(check?.attempted_at))||now-Date.parse(check.attempted_at)>=(check.check_error?RETRY:WEEK);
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
async function get(url,fetchImpl) {
  const r=await fetchImpl(url,{headers:{"user-agent":"AI Radar (https://whatsgoingonwithai.com)","accept":"text/html"},signal:AbortSignal.timeout(15000),redirect:"follow"});
  if(!r.ok)throw Error("HTTP "+r.status);
  return r.text();
}
export async function collectVerifiedSites({extra,fabs,fetchImpl=fetch,now=Date.now(),log=()=>{}}) {
  const out={extra:extra?structuredClone(extra):null,fabs:fabs?structuredClone(fabs):null,summary:{checked:0,failed:0,skipped:0}};
  const at=new Date(now).toISOString();
  const jobs=[
    {doc:out.extra,field:"sites",targets:SITES,check:"capacity_check",url:IREN_URL,parse:parseIren},
    {doc:out.fabs,field:"fabs",targets:FABS,check:"operation_check",url:TSMC_URL,parse:parseTsmc,source:"TSMC"},
    {doc:out.fabs,field:"fabs",targets:[{id:"umc-12i"}],check:"operation_check",url:UMC_URL,parse:parseUmc,source:"UMC"},
    {doc:out.fabs,field:"fabs",targets:[{id:"gf-malta"}],check:"operation_check",url:GF_URL,parse:parseGf,source:"GlobalFoundries"}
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
  log("Sites officiels : "+out.summary.checked+" vérifiés, "+out.summary.failed+" échecs, "+out.summary.skipped+" non dus");
  return out;
}
