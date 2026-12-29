// Collecteurs spécialisés : uniquement des valeurs effectivement publiées dans des tableaux.
import {parseTables} from "./shares.mjs";
import {idxOf,labelOf} from "./chainauto.mjs";
import {htmlText} from "./resultats.mjs";

const DAY=86400000, stamp=now=>new Date(now).toISOString();
const qkey=i=>Math.floor(i/4)+"Q"+(i%4+1);
const qend=i=>Date.UTC(Math.floor(i/4),(i%4+1)*3,0);
const isoDay=t=>new Date(t).toISOString().slice(0,10);
const num=s=>/^\d+(?:\.\d+)?$/.test(String(s).replace(/,/g,"").trim())?Number(String(s).replace(/,/g,"")):NaN;
const unique=a=>[...new Set(a)];
const fmt=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:3});
const close=(a,b)=>a>0&&b>0&&Math.abs(a/b-1)<=0.03;
const projectMeta=(x,reading,origin,checked)=>({...x,auto:true,derived_from:origin,period_key:reading.period,as_of:reading.period,src:reading.source,u:reading.url,checked_at:checked,attempted_at:checked});
function clear(x){delete x.check_error;return x;}
function tables(html){return parseTables(html).map(t=>[t.header,...t.rows]);}
async function get(url,fetchImpl){
  const r=await fetchImpl(url,{headers:{"user-agent":"AI Radar contact: https://whatsgoingonwithai.com",accept:"text/html"},signal:AbortSignal.timeout(12000),redirect:"manual"});
  if(!r.ok)throw Error("HTTP "+r.status);
  if(Number(r.headers?.get("content-length"))>2e6)throw Error("Page volumineuse");
  if(!r.body?.getReader){const s=await r.text();if(s.length>2e6)throw Error("Page volumineuse");return s;}
  const reader=r.body.getReader(),dec=new TextDecoder();let n=0,s="";
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2e6)throw Error("Page volumineuse");s+=dec.decode(value,{stream:true});}return s+dec.decode();}finally{await reader.cancel().catch(()=>{});}
}

// Le catalogue GCAT distingue explicitement en orbite / actifs / lancés.
// Ne pas compter les lignes détaillées ni additionner les sous-totaux.
export const FLEETS=Object.freeze({Starlink:"star",OneWeb:"ow","Amazon Leo":"kp",Qianfan:"qf",Guowang:"xw"});
const FLEET_LABELS={star:"Starlink",ow:"OneWeb",kp:"Kuiper",qf:"Qianfan",xw:"Xingwang"};
const FLEET_SOURCE="Jonathan McDowell (GCAT, CC BY)";
const FLEET_ORIGIN="gcat#constellations";
const fleetURL=code=>"https://planet4589.org/space/con/"+code+"/stats.html";
export function parseFleet(html,code,now){
  const plain=htmlText(html), bits=plain.match(/Summary status table\s+Data last updated:\s*(\d{4})\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{2})(\d{2}):(\d{2})/i);
  if(!FLEET_LABELS[code]||!new RegExp(FLEET_LABELS[code]+" (?:Launch )?Statistics","i").test(plain)||!bits) throw Error("Identité ou date GCAT manquante");
  const date=Date.parse(bits[2]+" "+bits[3]+", "+bits[1]+" "+bits[4]+":"+bits[5]+":"+bits[6]+" UTC");
  if(!Number.isFinite(date)||date>now||now-date>7*DAY)throw Error("Instantané GCAT futur ou périmé");
  const rows=tables(html).filter(t=>t[0]?.includes("Total In Orbit")&&t[0]?.includes("Total Sats Launched")&&t[0]?.includes("Total Down")&&t[0]?.includes("Total Working"))
    .flatMap(t=>t.filter(r=>r[0]==="Total").map(r=>({r,h:t[0]})));
  if(rows.length!==1)throw Error("Total GCAT absent ou ambigu");
  const {r,h}=rows[0],v=k=>num(r[h.indexOf(k)]);
  const launched=v("Total Sats Launched"),down=v("Total Down"),orbit=v("Total In Orbit"),working=v("Total Working");
  if(![launched,down,orbit,working].every(x=>Number.isSafeInteger(x)&&x>=0)||orbit<=0||orbit+down!==launched||working>orbit||launched>100000)throw Error("Totaux GCAT incohérents");
  return {value:orbit,period:isoDay(date),url:fleetURL(code),source:FLEET_SOURCE};
}
export function applyFleets(space,readings,now){
  const f=space?.fm?.constel?.rev,sub=space?.blocks?.find(b=>b.id==="connect")?.subs?.find(s=>s.name==="Constellations en orbite basse");
  if(!f||f.t!=="Satellites en orbite"||!sub||!Array.isArray(sub.figs)||sub.figs.length<3||!readings||Object.keys(readings).length!==5)return false;
  const names=Object.keys(FLEETS);
  if(!names.every(n=>readings[n]?.url===fleetURL(FLEETS[n])&&Number.isSafeInteger(readings[n].value)&&readings[n].value>0))return false;
  const periods=names.map(n=>readings[n].period).sort();
  if(periods.some(d=>!Number.isFinite(Date.parse(d))||Date.parse(d)>now)||Date.parse(periods.at(-1))-Date.parse(periods[0])>2*DAY||periods[0]<(f.period_key||"2026-10-01"))return false;
  // Sur une source identique, ne pas écraser un instantané plus récent ; la méthode GCAT peut inclure des prototypes.
  if(f.derived_from===FLEET_ORIGIN && names.some(n=>readings[n].value/(f.pts.find(p=>p.x===n)?.v||0)>1.5||readings[n].value/(f.pts.find(p=>p.x===n)?.v||0)<0.5))return false;
  const checked=stamp(now),ref={period:periods[0],source:FLEET_SOURCE,url:readings.Starlink.url},srcs=names.map(n=>[n,readings[n].url]);
  const next=clear(projectMeta({...f,pts:names.map(n=>({x:n,v:readings[n].value,l:fmt(readings[n].value)})),note:"Satellites présents en orbite, opérationnels ou non, selon GCAT (Jonathan McDowell, CC BY). Dates des instantanés : "+periods[0]+" à "+periods.at(-1)+". OneWeb inclut tous les satellites en orbite ; Guowang (Xingwang) et Qianfan incluent les précurseurs classés dans la constellation par GCAT.",srcs},ref,FLEET_ORIGIN,checked));
  const old=sub.figs.slice(0,3);
  const values=[fmt(readings.Starlink.value),fmt(readings["Amazon Leo"].value),fmt(readings.Qianfan.value)+" · "+fmt(readings.Guowang.value)];
  const labels=["satellites Starlink en orbite (actifs ou non)","satellites Amazon Leo (Kuiper) en orbite (actifs ou non)","satellites Qianfan · Guowang (Xingwang) en orbite, précurseurs GCAT inclus"];
  const refs=[readings.Starlink,readings["Amazon Leo"],{...readings.Qianfan,period:[readings.Qianfan.period,readings.Guowang.period].sort()[0]}];
  const figs=old.map((x,i)=>clear(projectMeta({...x,v:values[i],l:labels[i],...(i===2?{srcs:srcs.slice(3)}:{})},refs[i],FLEET_ORIGIN+"/"+i,checked)));
  next.u="Nombre de satellites en orbite";next.url=ref.url;
  // Conserver les autorisations et objectifs historiques comme faits distincts :
  // le comptage orbital ne prouve ni le plafond FCC ni les plans futurs.
  if(!old[1].derived_from&&old[1].v==="392 / 3 236"&&old[1].u){
    sub.figs.push({v:"3 236",l:"satellites Amazon Leo autorisés par la FCC (plafond rapporté ; non actualisé par le comptage GCAT)",as_of:old[1].as_of,src:old[1].src,u:old[1].u});
  }
  if(!old[2].derived_from&&old[2].v==="248 · 222"&&old[2].u){
    sub.figs.push({v:"> 15 000 · ≈ 13 000",l:"objectifs annoncés Qianfan · Guowang (prévisions, non actualisées par le comptage GCAT)",as_of:old[2].as_of,src:old[2].src,u:old[2].u});
  }
  space.fm.constel.rev=next;figs.forEach((x,i)=>sub.figs[i]=x);return true;
}
export async function collectFleets({space,fetchImpl=fetch,now=Date.now()}){
  const f=space?.fm?.constel?.rev;
  if(!f||Date.parse(f.attempted_at)>now-DAY)return {changed:false,reason:"contrôlé récemment ou absent",requests:0};
  let requests=0;f.attempted_at=stamp(now);
  try{
    const entries=await Promise.all(Object.entries(FLEETS).map(async([n,code])=>{requests++;return [n,parseFleet(await get(fleetURL(code),fetchImpl),code,now)];}));
    if(!applyFleets(space,Object.fromEntries(entries),now))throw Error("Projection GCAT incompatible");
    return {changed:true,reason:"ok",requests};
  }catch(e){f.check_error=String(e.message||e).slice(0,160);const sub=space.blocks?.find(b=>b.id==="connect")?.subs?.find(s=>s.name==="Constellations en orbite basse");for(const x of sub?.figs?.slice(0,3)||[])if(x.derived_from?.startsWith(FLEET_ORIGIN)){x.check_error=f.check_error;x.attempted_at=f.attempted_at;}return {changed:true,failed:true,reason:f.check_error,requests};}
}

// TSMC : tableau Guidance où seule la colonne « Actual » de la période est admise.
export function parseTsmc(html,i){
  const q=i%4+1,y=Math.floor(i/4),qshort=q+"Q"+String(y).slice(2);
  const matches=[];
  for(const t of tables(html)){
    const header=t[0]||[],second=t[1]||[];
    if(header[1]?.trim()!==qshort || second[1]?.trim()!=="Actual")continue;
    for(const r of t.slice(2))if(/^Net Revenue\s*\(US\$\s*billion\)$/i.test(r[0]))matches.push(num(r[1]));
  }
  const vals=unique(matches);if(vals.length!==1||!(vals[0]>0))throw Error("Revenu TSMC réalisé en USD non trouvé");
  return vals[0];
}
// ASML : tableau de résultats trimestriels (millions EUR, pas les guidance ni les commandes).
export function parseAsml(html,i){
  const label="Q"+(i%4+1)+" "+Math.floor(i/4), results=[];
  for(const t of tables(html)){
    const h=t[0]||[],col=h.indexOf(label);
    if(col<1||!/millions of euros/i.test(h[0]))continue;
    for(const r of t.slice(1))if(r[0]==="Total net sales")results.push(num(r[col])/1000);
  }
  const vals=unique(results);if(vals.length!==1||!(vals[0]>0))throw Error("Ventes ASML réalisées en EUR non trouvées");
  return vals[0];
}
const ASML_SEED="https://www.investor.asml.com/news-releases/news-release-details/asml-reports-eu11.7-billion-total-net-sales-and-eu5.0-billion-net-income-q3-2026";
const REPORTS={
  tsmc:{name:"TSMC",title:"Chiffre d'affaires trimestriel de TSMC",unit:"Md$",source:"TSMC (résultats trimestriels, colonne Actual)",url:i=>"https://investor.tsmc.com/english/quarterly-results/"+Math.floor(i/4)+"/q"+(i%4+1),parse:parseTsmc},
  euv:{name:"ASML",title:"Chiffre d'affaires trimestriel d'ASML",unit:"Md€ par trimestre",source:"ASML (résultats trimestriels)",url:i=>qkey(i)==="2026Q3"?ASML_SEED:"https://www.asml.com/en/news/press-releases/"+(Math.floor(i/4)+(i%4===3?1:0))+"/q"+(i%4+1)+"-"+Math.floor(i/4)+"-financial-results",parse:parseAsml}
};
export async function collectQuarterReports({chain,fetchImpl=fetch,now=Date.now()}){
  const summary={changed:[],errors:[],requests:0};
  for(const [id,cfg] of Object.entries(REPORTS)){
    const c=chain?.fm?.[id]?.chart;
    if(!c||c.t!==cfg.title||c.ser?.length!==1||c.ser[0].n!==cfg.name||!(c.u||"").startsWith(cfg.unit))continue;
    const last=idxOf(c.x?.at(-1));if(last==null||Date.parse(c.attempted_at)>now-DAY)continue;
    // D'abord corroborer le dernier point ; ensuite, ne vérifier le trimestre suivant que dans sa fenêtre de publication.
    const ready=c.derived_from==="quarter-report#"+id, next=last+1;
    if(ready&&now<qend(next)+12*DAY)continue;
    const i=ready?next:last,url=cfg.url(i),at=stamp(now);c.attempted_at=at;
    try{
      summary.requests++;
      const v=cfg.parse(await get(url,fetchImpl),i),prev=c.ser[0].v.at(-1);
      if(i===last?!close(v,prev):!(v/prev>=0.4&&v/prev<=3))throw Error("Valeur trimestrielle hors contrôle");
      if(i!==last){c.x=[...c.x.slice(1),labelOf(i)];c.ser[0].v=[...c.ser[0].v.slice(1),v];c.ser[0].hol=(c.ser[0].hol||[]).map(x=>x-1).filter(x=>x>=0);}
      else c.ser[0].v[c.ser[0].v.length-1]=v;
      c.auto=true;c.derived_from="quarter-report#"+id;c.checked_at=at;c.period_key=qkey(i);c.as_of="T"+(i%4+1)+" "+Math.floor(i/4);
      c.srcs=[[cfg.source,url],...(c.srcs||[]).filter(x=>x[1]!==url)];c.url=url;c.src=cfg.source;delete c.check_error;
      c.note=id==="tsmc"?"Revenus consolidés réalisés publiés en dollars par TSMC. Les parts par procédé figurent séparément, avec leur propre date.":"Ventes nettes totales publiées par ASML, en milliards d'euros. Les ventes par activité restent datées séparément.";
      // Les anciennes prévisions restent identifiables comme prévisions datées, jamais comme données réelles.
      summary.changed.push(id);
      if(id==="tsmc"){
        const f=chain.blocks?.find(b=>b.id==="fabrication")?.subs?.find(s=>s.name==="Fonderie avancée")?.figs?.[0];
        if(f){Object.assign(f,projectMeta({...f,v:fmt(v)+" Md$",l:"revenu consolidé de TSMC en dollars (trimestre réalisé)"},{period:qkey(i),source:cfg.source,url},"quarter-report#tsmc",at),{as_of:"T"+(i%4+1)+" "+Math.floor(i/4)});delete f.check_error;}
      }
    }catch(e){c.check_error=String(e.message||e).slice(0,160);summary.changed.push(id);summary.errors.push(id+": "+c.check_error);
      const f=id==="tsmc"&&chain.blocks?.find(b=>b.id==="fabrication")?.subs?.find(s=>s.name==="Fonderie avancée")?.figs?.[0];if(f?.derived_from==="quarter-report#tsmc"){f.check_error=c.check_error;f.attempted_at=at;}}
  }
  return summary;
}
