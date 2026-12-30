// Lectures déterministes des communiqués trimestriels et 10-Q déjà publiés à la SEC.
// Jamais de substitution entre Azure/Microsoft Cloud, RPO consolidé et backlog de segment.
import { exhibitLink, htmlText } from "./resultats.mjs";
const DAY=86400000, VERSION=1;
export const REPORTS=[
  {name:"Microsoft",cik:"789019",months:[3,6,9,12],form:"8-K",metrics:["azure_yoy","ms_commercial_backlog"]},
  {name:"Oracle",cik:"1341439",months:[2,5,8,11],form:"8-K",metrics:["oci_yoy","oracle_rpo"]},
  {name:"CoreWeave",cik:"1769628",months:[3,6,9,12],form:"8-K",metrics:["coreweave_yoy","coreweave_backlog"]},
  {name:"Alphabet",cik:"1652044",months:[3,6,9,12],form:"10-Q/K",metrics:["google_cloud_backlog"]},
  {name:"Amazon",cik:"1018724",months:[3,6,9,12],form:"8-K",metrics:["aws_backlog"]},
];
export const MAPPING={
  azure_yoy:["cloud_growth","Azure (Microsoft)","Croissance nominale des revenus Azure et autres services cloud"],
  oci_yoy:["cloud_growth","Oracle (infrastructure cloud)","Croissance des revenus OCI (IaaS), en dollars, non à devises constantes"],
  coreweave_yoy:["cloud_growth","CoreWeave","Croissance annuelle publiée du chiffre d’affaires de CoreWeave"],
  ms_commercial_backlog:["backlog","Microsoft (carnet commercial)","Obligations de prestation restantes commerciales Microsoft, non RPO consolidé"],
  oracle_rpo:["backlog","Oracle (RPO)","Obligations de prestation restantes Oracle (RPO)"],
  coreweave_backlog:["backlog","CoreWeave","Revenue backlog tel que défini par CoreWeave, distinct du RPO"],
  google_cloud_backlog:["backlog","Google Cloud","Part des obligations de prestation restantes explicitement attribuée à Google Cloud"],
  aws_backlog:["backlog","AWS (Amazon)","Carnet de commandes explicitement attribué à AWS, non au groupe"],
};
const clean=t=>String(t).replace(/&nbsp;|&#160;|\u00a0/gi," ").replace(/[“”]/g,'"').replace(/[’]/g,"'").replace(/\s+/g," ").trim();
const num=s=>Number(String(s).replace(/,/g,""));
const n="([\\d,]+(?:\\.\\d+)?)";
const dollars="\\$\\s*"+n+"\\s*(billion|million)";
const asBn=(a,b)=>num(a)/(b.toLowerCase()==="million"?1000:1);
const unique=(vals,kind)=>{
  const v=[...new Set(vals.filter(Number.isFinite))];
  return v.length===1 && (kind==="growth"?v[0]>=-100&&v[0]<=10000:v[0]>0&&v[0]<10000)?v[0]:null;
};
const matches=(t,rx,fn)=>[...t.matchAll(rx)].map(fn);
const sign=(x,str)=>/decreased|down|declined/i.test(str)?-x:x;
const date=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
const monthName=(d)=>new Date(d+"T12:00:00Z").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
// Date de clôture attendue d'après le calendrier fiscal déclaré ; les dates historiques
// ne sont pas déduites du dépôt seul. Le rapport doit contenir la date exacte ET un contexte de trimestre.
export function reportPeriod(company,filed,reportDate,text){
  if(!date(filed))return null;
  const d=new Date(filed+"T12:00:00Z"), y=d.getUTCFullYear();
  const choices=[];
  for(const yr of [y-1,y])for(const m of company.months){
    const end=new Date(Date.UTC(yr,m,0)).toISOString().slice(0,10), lag=(Date.parse(filed)-Date.parse(end))/DAY;
    if(lag>=10&&lag<=130)choices.push(end);
  }
  const e=choices.sort().at(-1);if(!e)return null;
  if(company.form==="10-Q/K")return reportDate===e&&clean(text).toLowerCase().includes(monthName(e).toLowerCase())?e:null;
  const t=clean(text);
  if(!t.toLowerCase().includes(monthName(e).toLowerCase())||!/(?:quarter|quarterly|Q[1-4])\b/i.test(t.slice(0,20000)))return null;
  return e;
}
export function extractMetrics(company,text,end){
  // Exclude guidance, year-to-date, constant currency and historical comparisons when ambiguous.
  const full=clean(text), t=full.slice(0,50000), result={};
  const set=(k,v)=>{if(v!==null)result[k]=v;};
  const moneyMatches=(rx,src=t)=>matches(src,rx,m=>asBn(m[1],m[2]));
  if(company==="Microsoft"){
    // Business Highlights: period-on-period comparison is explicitly defined in the release.
    if(/(?:growth comparisons relate to the corresponding period|year.over.year|same period last year)/i.test(t)){
      set("azure_yoy",unique(matches(t,/Azure and other cloud services revenue (increased|decreased|grew|declined)\s+(\d+(?:\.\d+)?)%/gi,m=>sign(+m[2],m[1])),"growth"));
    }
    set("ms_commercial_backlog",unique(moneyMatches(new RegExp("commercial remaining performance obligations?\\s+(?:increased|decreased|grew|declined)\\s+[\\d.]+%\\s+to\\s+"+dollars,"gi")),"money"));
  }else if(company==="Oracle"){
    const fyQ=end?({ "02":3,"05":4,"08":1,"11":2 }[end.slice(5,7)]):null;
    const v=matches(t,new RegExp("Q"+fyQ+" Cloud Infra(?:structure)?\\s*\\(IaaS\\)\\s*Revenues?\\s+(?:"+dollars+",?\\s*)?(up|down)\\s+(\\d+(?:\\.\\d+)?)%\\s+(?:in )?USD","gi"),m=>sign(+m[4],m[3]));
    set("oci_yoy",unique(v,"growth"));
    // Also explicit "RPO ended the quarter at" and "RPO grew ... to".
    const r2=moneyMatches(new RegExp("(?:Remaining Performance Obligations(?:,?\\s*(?:or RPO|\\(RPO\\)),?)?|\\bRPO)\\s+(?:ended the quarter at|(?:increased|grew|up|down)[^.;]{0,70}?\\bto|was|were)\\s+"+dollars,"gi"));
    set("oracle_rpo",unique(r2,"money"));
  }else if(company==="CoreWeave"){
    // Headline tables may contain full-year or guidance values: insist on a stated comparison.
    const growth=matches(t,/(?:total )?revenue (?:increased|grew)\s+(\d+(?:\.\d+)?)%\s+(?:year.over.year|compared (?:to|with) the (?:same|prior.year) quarter)/gi,m=>+m[1]);
    const growth2=matches(t,new RegExp("(?:total )?revenue (?:was|of)\\s+"+dollars+",?\\s+(up|down)\\s+(\\d+(?:\\.\\d+)?)%\\s+year.over.year","gi"),m=>sign(+m[4],m[3]));
    set("coreweave_yoy",unique([...growth,...growth2],"growth"));
    const dateTxt=monthName(end).replace(",","[,]?");
    // Explicit revenue backlog, not RPO or financing requirement.
    set("coreweave_backlog",unique(moneyMatches(new RegExp("Revenue backlog(?:\\s*[1-9])?\\s+(?:was|totaled|of)\\s+(?:approximately\\s+)?"+dollars+"\\s+as of\\s+"+dateTxt,"gi")),"money"));
  }else if(company==="Alphabet"){
    const dateTxt=monthName(end).replace(",","[,]?");
    const rx=new RegExp("As of "+dateTxt+",?\\s+we had\\s+"+dollars+"\\s+(?:of )?remaining performance obligations[^.;]{0,110}?of which\\s+"+dollars+"\\s+related to Google Cloud","gi");
    set("google_cloud_backlog",unique(matches(full,rx,m=>{let total=asBn(m[1],m[2]),cloud=asBn(m[3],m[4]);return cloud<=total?cloud:NaN}),"money"));
  }else if(company==="Amazon"){
    // This is often only said on the earnings call; no company-wide substitution.
    const r=moneyMatches(new RegExp("(?:AWS(?:'s)? (?:revenue )?backlog|backlog for AWS)\\s+(?:was|totaled|of|stood at)\\s+"+dollars,"gi"));
    set("aws_backlog",unique(r,"money"));
  }
  return result;
}
const accession=(s)=>typeof s==="string"&&/^\d{10}-\d{2}-\d{6}$/.test(s);
const safeFile=f=>typeof f==="string"&&/^[a-z0-9_.-]+\.html?$/i.test(f);
const stamp=(ms)=>new Date(ms).toISOString();
const archive=(c,acc)=>"https://www.sec.gov/Archives/edgar/data/"+c.cik+"/"+acc.replace(/-/g,"")+"/";
export function validObservation(o,metric,now){
  const c=REPORTS.find(x=>x.metrics.includes(metric));
  if(!c||!o||typeof o.url!=="string"||o.metric!==metric||!date(o.end)||!date(o.filed)||Date.parse(o.filed)>now||Date.parse(o.end)>=Date.parse(o.filed)||!accession(o.acc,c.cik)||!o.url?.startsWith(archive(c,o.acc))||!safeFile(o.url.slice(archive(c,o.acc).length))||!Number.isFinite(o.v)||!Number.isFinite(Date.parse(o.checked_at))||Date.parse(o.checked_at)>now||Date.parse(o.checked_at)<Date.parse(o.filed))return false;
  const lag=(Date.parse(o.filed)-Date.parse(o.end))/DAY, end=new Date(o.end+"T00:00:00Z");
  return lag>=10&&lag<=130&&c.months.includes(end.getUTCMonth()+1)&&new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).toISOString().slice(0,10)===o.end&&unique([o.v],MAPPING[metric][0]==="cloud_growth"?"growth":"money")!==null;
}
// 5 index au maximum par jour ; deux dépôts par société, 16 lectures HTTP et 60 secondes au maximum par passage.
// Cache immuable par accession ; erreur HTTP retentée au passage suivant, non-publication à J+7.
export async function collectMarketReports({http,ua,prev,segments,now=Date.now(),log=()=>{},sleep=ms=>new Promise(r=>setTimeout(r,ms)),maxPerIssuer=2,maxRequests=16,maxRuntimeMs=60000}={}){
  const doc=structuredClone(prev?.v===VERSION&&prev.issuers&&typeof prev.issuers==="object"?prev:{v:VERSION,issuers:{}}), summary={requests:0,parsed:0,observations:0,failed:0,skipped:0};
  if(!ua)return {doc:prev,summary};
  const deadline=Date.now()+maxRuntimeMs;
  const available=(need=1)=>summary.requests+need<=maxRequests&&Date.now()+1000<deadline;
  const read=async(url,json=false)=>{if(!available())throw Error("Budget de lecture atteint");summary.requests++;return http(url,{json,headers:{"user-agent":ua,accept:json?"application/json":"text/html"},timeout:Math.min(10000,deadline-Date.now()),retries:0});};
  for(const c of REPORTS){
    if(!available())break;
    const row=doc.issuers[c.name]||={filings:{}};
    row.filings ||= {};
    if(row.attempted_at&&now-Date.parse(row.attempted_at)<20*3600000){summary.skipped++;continue;}
    row.attempted_at=stamp(now);
    try{
      let hits=[];
      // Microsoft est déjà indexé et ses liens EX-99.1 sont conservés par segments.mjs.
      const existing=c.name==="Microsoft"?segments?.items?.Microsoft:null;
      if(existing?.source_checked_at&&now-Date.parse(existing.source_checked_at)<30*3600000&&!existing.check_error){
        hits=(existing.hist||[]).filter(h=>accession(h.acc,c.cik)&&date(h.filed)&&h.url?.startsWith(archive(c,h.acc))&&safeFile(h.url.slice(archive(c,h.acc).length))).map(h=>({acc:h.acc,filed:h.filed,url:h.url,reportDate:null}));
      }else{
        const x=await read("https://data.sec.gov/submissions/CIK"+c.cik.padStart(10,"0")+".json",true),r=x.filings?.recent||{};
        hits=(r.form||[]).map((form,i)=>({form,acc:r.accessionNumber?.[i],filed:r.filingDate?.[i],reportDate:r.reportDate?.[i],primary:r.primaryDocument?.[i],items:r.items?.[i]}))
          .filter(h=>accession(h.acc,c.cik)&&date(h.filed)&&Date.parse(h.filed)<=now&&Date.parse(h.filed)>=now-550*DAY&&safeFile(h.primary)&&(c.form==="8-K"?h.form==="8-K"&&String(h.items).split(",").map(x=>x.trim()).includes("2.02"):["10-Q","10-K"].includes(h.form))).slice(0,6);
      }
      hits=hits.filter(h=>Date.parse(h.filed)<=now&&Date.parse(h.filed)>=now-550*DAY).sort((a,b)=>b.filed.localeCompare(a.filed)).slice(0,6);
      if(!hits.length)throw Error("Aucun dépôt trimestriel exploitable");
      row.latest=hits[0].acc;
      let used=0;
      for(const h of hits){
        const old=row.filings[h.acc];
        if(old?.values&&Object.keys(old.values).length===c.metrics.length)continue;
        if(old?.attempted_at&&now-Date.parse(old.attempted_at)<(old.error?DAY:7*DAY))continue;
        if(used>=maxPerIssuer||!available(!h.url&&c.form==="8-K"?2:1))break;
        used++;
        try{
          const dir=archive(c,h.acc);
          let url=h.url||dir+h.primary;
          if(!h.url&&c.form==="8-K"){
            const link=exhibitLink(await read(url),h.primary);
            if(!safeFile(link))throw Error("Exhibit de résultats absent");
            url=dir+link;
          }
          const raw=await read(url),t=htmlText(raw),end=reportPeriod(c,h.filed,h.reportDate,t);
          if(!end)throw Error("Date du trimestre non attestée dans le dépôt");
          const values=extractMetrics(c.name,t,end);
          row.filings[h.acc]={acc:h.acc,filed:h.filed,end,url,values:{...(old?.values||{}),...values},checked_at:stamp(now),attempted_at:stamp(now)};
          summary.parsed++;summary.observations+=Object.keys(values).length;
        }catch(e){row.filings[h.acc]={...old,acc:h.acc,filed:h.filed,attempted_at:stamp(now),error:String(e.message||e).slice(0,140)};summary.failed++;}
        await sleep(150);
      }
      row.checked_at=stamp(now);delete row.check_error;
      // Conserver les dépôts déjà lus (historique) et le dernier check, sans inventer de valeur.
      const keep=Object.values(row.filings).sort((a,b)=>b.filed.localeCompare(a.filed)).slice(0,12);
      row.filings=Object.fromEntries(keep.map(f=>[f.acc,f]));
    }catch(e){row.check_error=String(e.message||e).slice(0,160);summary.failed++;log("Rapports marché "+c.name+" : "+row.check_error);}
  }
  return {doc,summary};
}
