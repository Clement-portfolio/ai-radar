import { MAPPING, validObservation } from "../market-reports.mjs";
// Projections déterministes de chiffres déjà lus par segments.mjs et sec.mjs.
// Aucun appel réseau ; ne jamais confondre les périmètres Azure, Microsoft Cloud,
// Google Cloud, AWS et les chiffres consolidés des groupes.
const SOURCE_SEG="sec_segment_yoy", SOURCE_CORE="sec_coreweave_yoy";
const stamp=(x,now)=>typeof x==="string" && /^\d{4}-\d{2}-\d{2}T/.test(x) && Number.isFinite(Date.parse(x)) && Date.parse(x)<=now ? x : null;
const date=(x)=>typeof x==="string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x));
const quarterlyEnd=(x)=>date(x)&&/-(03-31|06-30|09-30|12-31)$/.test(x);
const secLink=(x)=>typeof x==="string" && /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\//.test(x);
const validYoy=(x)=>Number.isFinite(x)&&x>=-100&&x<=10000;
const mappings=[
  ["Amazon","AWS (Amazon)","AWS (cloud)","1018724"],
  ["Alphabet","Google Cloud","Google Cloud","1652044"]
];
function put(series, p, report) {
  const i=series.points.findIndex(x=>x.d===p.d);
  const old=i<0?null:series.points[i];
  if(old && (!Number.isFinite(old.v)||old.proj||old.forecast)) return;
  // L'éditeur peut disposer d'une autre définition : en cas d'écart au-delà
  // du simple arrondi de 0,5 point, conserver la valeur publiée et signaler.
  if(!p.check_error && old && (old.auto_source!==p.auto_source||old.projection_verified!==true) && Math.abs(old.v-p.v)>0.5+1e-8){
    const v={...old,auto_source:p.auto_source,projection_verified:false,checked_at:null,attempted_at:p.attempted_at||p.checked_at,
      check_error:"Écart entre le chiffre publié et la source SEC de même périmètre"};
    if(JSON.stringify(v)!==JSON.stringify(old)){series.points[i]=v;report.conflicts++}
    return;
  }
  if(p.check_error && old){
    // Conserver la dernière donnée utilisable, jamais la remplacer par une source en échec.
    const v={...old,auto_source:p.auto_source,attempted_at:p.attempted_at,check_error:p.check_error};
    if(JSON.stringify(v)!==JSON.stringify(old)){series.points[i]=v;report.failed++}
    return;
  }
  if(p.check_error)return;
  if(JSON.stringify(old)===JSON.stringify(p))return;
  if(i<0){series.points.push(p);series.points.sort((a,b)=>a.d.localeCompare(b.d));report.added++}
  else{series.points[i]=p;report.updated++}
}
export function projectFinancialSeries({series,segments,sec,now=Date.now()}){
  const report={added:0,updated:0,conflicts:0,failed:0};
  if(!series)return {doc:series,report};
  const doc=structuredClone(series),curve=doc.curves?.find(c=>c.id==="cloud_growth");
  if(!curve || curve.unit!=="% de croissance sur un an du chiffre d'affaires du trimestre")return {doc:series,report};
  for(const [name,seriesName,label,cik] of mappings){
    const item=segments?.items?.[name],target=curve.series?.find(s=>s.name===seriesName);
    if(!item||!target||item.label!==label)continue;
    const checked=stamp(item.source_checked_at,now);
    // Les anciennes dates checked_at n'attestent pas une lecture réussie :
    // attendre le prochain passage normal de segments.mjs pour amorcer la preuve.
    if(!checked)continue;
    const attempted=stamp(item.attempted_at,now)||checked;
    const error=item.check_error||item.unread?"Dernier communiqué SEC non vérifié":null;
    for(const h of item.hist||[]){
      const gap=(Date.parse(h.filed)-Date.parse(h.end))/86400000;
      if(!quarterlyEnd(h.end)||!date(h.filed)||gap<10||gap>130||Date.parse(h.filed)>now||
         !validYoy(h.yoy)||!secLink(h.url)||!/^\d{10}-\d{2}-\d{6}$/.test(h.acc||"")||
         h.acc.slice(0,10)!==cik.padStart(10,"0")||!h.url.includes("/"+cik+"/"+h.acc.replace(/-/g,"")+"/")||
         item.hist.filter(x=>x.end===h.end).length!==1)continue;
      const point={d:h.end,v:h.yoy,src:"Communiqué de résultats (SEC)",url:h.url,auto_source:SOURCE_SEG,projection_verified:true,
        checked_at:checked,attempted_at:attempted,source_filed:h.filed,
        caveat:"Croissance publiée, arrondie telle que déclarée ; historique extrait des communiqués SEC, dernier dépôt contrôlé à la date indiquée."};
      if(error)point.check_error=error;
      put(target,point,report);
    }
  }
  // CoreWeave est suivi sur le chiffre d'affaires de la société entière.
  // Les trimestres et comparables sont issus du même concept XBRL USD.
  const co=sec?.companies?.find(c=>c.name==="CoreWeave"&&String(c.cik)==="1769628"),r=co?.revenue;
  const target=curve.series?.find(s=>s.name==="CoreWeave"),checked=stamp(r?.fetched_at,now);
  if(target&&checked&&!r.cur&&["RevenueFromContractWithCustomerExcludingAssessedTax","Revenues","SalesRevenueNet"].includes(r.concept)&&Array.isArray(r.quarters)){
    const q=r.quarters.filter(x=>quarterlyEnd(x.end)&&date(x.filed)&&x.filed>=x.end&&Date.parse(x.filed)<=now&&x.value>0&&["trimestre","cumul"].includes(x.basis));
    for(const x of q){
      const prior=(+x.end.slice(0,4)-1)+x.end.slice(4);
      const old=q.filter(y=>y.end===prior);
      if(old.length!==1||q.filter(y=>y.end===x.end).length!==1)continue;
      const v=Math.round((x.value/old[0].value-1)*1000)/10;if(!validYoy(v))continue;
      const point={d:x.end,v,src:"SEC XBRL (chiffre d'affaires CoreWeave)",url:"https://data.sec.gov/api/xbrl/companyconcept/CIK0001769628/us-gaap/"+encodeURIComponent(r.concept)+".json",auto_source:SOURCE_CORE,projection_verified:true,checked_at:checked,attempted_at:checked,source_filed:x.filed,
        caveat:"Croissance calculée sur les revenus trimestriels en USD de la société entière, comparés au même trimestre de l'année précédente."};
      put(target,point,report);
    }
  }
  // Les séries de marché partielles reçoivent uniquement les métriques explicitement attestées.
  for(const [metric,[curveId,seriesName,caveat]] of Object.entries(MAPPING)){
    const c=doc.curves?.find(x=>x.id===curveId);
    if(!c || (curveId==="backlog"&&c.unit!=="milliards de dollars de revenus futurs contractés") ||
      (curveId==="cloud_growth"&&c.unit!=="% de croissance sur un an du chiffre d'affaires du trimestre"))continue;
    const target=c.series?.find(s=>s.name===seriesName); if(!target)continue;
    const rows=[];
    for(const row of Object.values(segments?.market_reports?.issuers||{})){
      const valid=Object.values(row.filings||{}).map(x=>({...x,metric,v:x.values?.[metric]})).filter(x=>validObservation(x,metric,now));
      if(!valid.length)continue;
      const latest=valid.sort((a,b)=>b.end.localeCompare(a.end))[0];
      const latestOk=valid.some(x=>x.acc===row.latest)&&!row.check_error;
      const check=latestOk?stamp(row.checked_at,now):null;
      for(const o of valid)rows.push({...o,checked_at:check||o.checked_at,attempted_at:stamp(row.attempted_at,now)||o.attempted_at,
        ...(o.acc===latest.acc&&!latestOk?{check_error:row.check_error||"Dernier dépôt : métrique non vérifiée"}:{})});
    }
    const seen=new Set();
    for(const o of rows){
      if(seen.has(o.end)||rows.filter(x=>x.end===o.end).length!==1)continue;seen.add(o.end);
      if(metric==="coreweave_yoy"&&target.points.some(x=>x.d===o.end&&x.auto_source===SOURCE_CORE&&x.projection_verified===true&&!x.check_error))continue;
      const pt={d:o.end,v:o.v,src:"Dépôt de résultats SEC",url:o.url,auto_source:"sec_market_report_"+metric,projection_verified:true,
        checked_at:o.checked_at,attempted_at:o.attempted_at,source_filed:o.filed,caveat};
      if(o.check_error)pt.check_error=o.check_error;
      put(target,pt,report);
    }
  }
  const changed=report.added+report.updated+report.conflicts+report.failed>0;
  if(changed)doc.updated_at=new Date(now).toISOString();
  return {doc:changed?doc:series,report};
}
