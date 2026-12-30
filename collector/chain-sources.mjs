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
async function get(url,fetchImpl,ua="AI Radar contact: https://whatsgoingonwithai.com",json=false){
  const r=await fetchImpl(url,{headers:{"user-agent":ua,accept:json?"application/json":"text/html"},signal:AbortSignal.timeout(12000),redirect:"manual"});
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
const ASML_SEED="https://investor.asml.com/news-releases/news-release-details/asml-reports-eu11.7-billion-total-net-sales-and-eu5.0-billion-net-income-q3-2026";
// Les communiqués 6-K sont une seconde voie officielle, pas un substitut aux résultats réalisés.
const SEC_REPORTS={
  tsmc:{cik:"1046179",seed:"https://www.sec.gov/Archives/edgar/data/1046179/000104617926000726/a3q26e_withguidancexfinal.htm"},
  euv:{cik:"937966",seed:"https://www.sec.gov/Archives/edgar/data/937966/000162828026065813/pressreleasefinancialresul.htm"}
};
const QUARTERS=["first","second","third","fourth"];
export function parseTsmcRelease(html,i){
  const plain=htmlText(html).replace(/\s+/g," "),q=QUARTERS[i%4],y=Math.floor(i/4);
  const end=new Date(qend(i)).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
  if(!new RegExp("for the "+q+" quarter ended "+end,"i").test(plain))throw Error("Clôture TSMC non corroborée");
  const v=unique([...plain.matchAll(new RegExp("In US dollars, "+q+" quarter revenue was \\$([\\d,.]+) billion","gi"))].map(m=>num(m[1])));
  if(v.length!==1||!(v[0]>0))throw Error("Revenu TSMC réalisé en USD non trouvé");
  let nodes=null;
  // Lire toute la phrase des livraisons et vérifier le total des procédés 7 nm et moins.
  const b=plain.match(new RegExp("In the "+q+" quarter, shipments of ([^.]+)\\. Advanced technologies, defined as 7-nanometer and more advanced technologies, accounted for (\\d+(?:\\.\\d+)?)% of total wafer revenue","i"));
  if(b){
    const rows=[...b[1].matchAll(/(\d+)-nanometer accounted for (\d+(?:\.\d+)?)%/gi)];
    const vals=Object.fromEntries(rows.map(m=>[m[1]+" nm",+m[2]]));
    if(rows.length===Object.keys(vals).length&&rows.length>=3&&rows.every(m=>+m[1]<=7&&+m[2]>0)&&Math.abs(Object.values(vals).reduce((a,v)=>a+v,0)-Number(b[2]))<=0.5&&Number(b[2])<=100)nodes={...vals,"Procédés plus anciens (calculé)":100-Number(b[2])};
  }
  return {value:v[0],nodes};
}
const SEC_SOURCE={tsmc:"TSMC (communiqué SEC 6-K)",euv:"ASML (communiqué SEC 6-K)"};
async function secQuarter(id,i,fetchImpl,ua,request){
  const cfg=SEC_REPORTS[id];
  if(!ua)throw Error("SEC_USER_AGENT absent");
  let requests=0;
  const read=async(u,json=false)=>{if(++requests>6)throw Error("Budget SEC trimestriel atteint");request();const s=await get(u,fetchImpl,ua,json);return json?JSON.parse(s):s;};
  const parse=h=>id==="tsmc"?parseTsmcRelease(h,i):{value:parseAsml(h,i)};
  if(qkey(i)==="2026Q3")return {...parse(await read(cfg.seed)),url:cfg.seed,source:SEC_SOURCE[id]};
  const recent=(await read("https://data.sec.gov/submissions/CIK"+cfg.cik.padStart(10,"0")+".json",true)).filings?.recent;
  if(!recent)throw Error("Index SEC absent");
  const candidates=(recent.form||[]).map((form,j)=>({form,acc:recent.accessionNumber[j],filed:Date.parse(recent.filingDate[j]),desc:recent.primaryDocDescription?.[j]||""}))
    .filter(x=>x.form==="6-K"&&/^\d{10}-\d{2}-\d{6}$/.test(x.acc)&&x.filed>=qend(i)+10*DAY&&x.filed<=qend(i)+45*DAY)
    .sort((a,b)=>Number(/result|quarter|earnings/i.test(b.desc))-Number(/result|quarter|earnings/i.test(a.desc))||Math.abs(a.filed-qend(i)-20*DAY)-Math.abs(b.filed-qend(i)-20*DAY)).slice(0,3);
  for(const x of candidates){
    const base="https://www.sec.gov/Archives/edgar/data/"+cfg.cik+"/"+x.acc.replace(/-/g,"")+"/";
    const index=await read(base+"index.json",true);
    const pattern=id==="tsmc"?/(?:[aq]\d?q\d{2}|[aq][1-4]q\d{2}|guidance|pressrelease|earnings)/i:/pressreleasefinancial|pressrelease|earningsrelease/i;
    const docs=(index.directory?.item||[]).map(x=>x.name).filter(n=>/^[a-z0-9_.-]+\.html?$/i.test(n)&&pattern.test(n)).slice(0,2);
    for(const file of docs)try{return {...parse(await read(base+file)),url:base+file,source:SEC_SOURCE[id]};}catch{}
  }
  throw Error("Communiqué trimestriel SEC non identifié");
}
const REPORTS={
  tsmc:{name:"TSMC",title:"Chiffre d'affaires trimestriel de TSMC",unit:"Md$",source:"TSMC (résultats trimestriels, colonne Actual)",url:i=>"https://investor.tsmc.com/english/quarterly-results/"+Math.floor(i/4)+"/q"+(i%4+1),parse:parseTsmc},
  euv:{name:"ASML",title:"Chiffre d'affaires trimestriel d'ASML",unit:"Md€ par trimestre",source:"ASML (résultats trimestriels)",url:i=>qkey(i)==="2026Q3"?ASML_SEED:"https://www.asml.com/en/news/press-releases/"+(Math.floor(i/4)+(i%4===3?1:0))+"/q"+(i%4+1)+"-"+Math.floor(i/4)+"-financial-results",parse:parseAsml}
};
export async function collectQuarterReports({chain,fetchImpl=fetch,ua,now=Date.now()}){
  const summary={changed:[],errors:[],requests:0};
  for(const [id,cfg] of Object.entries(REPORTS)){
    const c=chain?.fm?.[id]?.chart;
    if(!c||c.t!==cfg.title||c.ser?.length!==1||c.ser[0].n!==cfg.name||!(c.u||"").startsWith(cfg.unit))continue;
    const last=idxOf(c.x?.at(-1));if(last==null||Date.parse(c.attempted_at)>now-DAY)continue;
    // D'abord corroborer le dernier point ; ensuite, ne vérifier le trimestre suivant que dans sa fenêtre de publication.
    const ready=c.derived_from==="quarter-report#"+id, next=last+1;
    const backfill=id==="tsmc"&&ready&&chain.fm.tsmc.pie?.t==="Chiffre d'affaires de TSMC par procédé"&&!chain.fm.tsmc.pie.auto&&!(Date.parse(chain.fm.tsmc.pie.attempted_at)>now-7*DAY)&&ua;
    if(ready&&now<qend(next)+12*DAY&&!backfill)continue;
    const i=ready&&!backfill?next:last,at=stamp(now);let url=cfg.url(i),source=cfg.source,nodes=null,html,v;c.attempted_at=at;
    try{
      try{
        summary.requests++;
        html=await get(url,fetchImpl);v=cfg.parse(html,i);
        if(id==="tsmc"){try{nodes=parseTsmcRelease(html,i).nodes;}catch{}if(!nodes&&ua&&chain.fm.tsmc.pie?.t==="Chiffre d'affaires de TSMC par procédé"){try{const r=await secQuarter(id,i,fetchImpl,ua,()=>summary.requests++);if(close(r.value,v)){nodes=r.nodes;if(nodes){url=r.url;source=r.source;}}}catch{}}}
      }catch(err){
        if(!ua)throw err;
        const r=await secQuarter(id,i,fetchImpl,ua,()=>summary.requests++);
        ({value:v,url,source,nodes}=r);
      }
      const prev=c.ser[0].v.at(-1);
      if(i===last?!close(v,prev):!(v/prev>=0.4&&v/prev<=3))throw Error("Valeur trimestrielle hors contrôle");
      if(i!==last){c.x=[...c.x.slice(1),labelOf(i)];c.ser[0].v=[...c.ser[0].v.slice(1),v];c.ser[0].hol=(c.ser[0].hol||[]).map(x=>x-1).filter(x=>x>=0);}
      else c.ser[0].v[c.ser[0].v.length-1]=v;
      c.auto=true;c.derived_from="quarter-report#"+id;c.checked_at=at;c.period_key=qkey(i);c.as_of="T"+(i%4+1)+" "+Math.floor(i/4);
      c.srcs=[[source,url],...(c.srcs||[]).filter(x=>x[1]!==url)];c.url=url;c.src=source;delete c.check_error;
      c.note=id==="tsmc"?"Revenus consolidés réalisés publiés en dollars par TSMC. Les parts par procédé figurent séparément, avec leur propre date.":"Ventes nettes totales publiées par ASML, en milliards d'euros. Les ventes par activité restent datées séparément.";
      // Les anciennes prévisions restent identifiables comme prévisions datées, jamais comme données réelles.
      summary.changed.push(id);
      if(id==="tsmc"){
        const pie=chain.fm.tsmc.pie;
        if(pie?.t==="Chiffre d'affaires de TSMC par procédé"){pie.attempted_at=at;if(!nodes&&pie.auto)pie.check_error="Répartition par procédé non publiée ou non lisible";}
        if(nodes&&pie?.t==="Chiffre d'affaires de TSMC par procédé"&&qkey(i)>=(pie.period_key||"2026Q3")){
          const items=Object.entries(nodes).map(([n,v])=>({n,v}));
          chain.fm.tsmc.pie=clear(projectMeta({...pie,items,m:"T"+(i%4+1)+" "+Math.floor(i/4)+" · parts du chiffre d’affaires des wafers",note:"Parts de revenu des wafers par procédé publiées par TSMC ; procédés plus anciens = complément à 100 %. Les revenus consolidés en dollars sont présentés séparément."},{period:qkey(i),source,url},"quarter-report#tsmc-nodes",at));
        }
        const f=chain.blocks?.find(b=>b.id==="fabrication")?.subs?.find(s=>s.name==="Fonderie avancée")?.figs?.[0];
        if(f){Object.assign(f,projectMeta({...f,v:fmt(v)+" Md$",l:"revenu consolidé de TSMC en dollars (trimestre réalisé)"},{period:qkey(i),source,url},"quarter-report#tsmc",at),{as_of:"T"+(i%4+1)+" "+Math.floor(i/4)});delete f.check_error;}
      }
    }catch(e){c.check_error=String(e.message||e).slice(0,160);if(id==="tsmc"&&chain.fm.tsmc.pie?.auto){chain.fm.tsmc.pie.check_error=c.check_error;chain.fm.tsmc.pie.attempted_at=at;}summary.changed.push(id);summary.errors.push(id+": "+c.check_error);
      const f=id==="tsmc"&&chain.blocks?.find(b=>b.id==="fabrication")?.subs?.find(s=>s.name==="Fonderie avancée")?.figs?.[0];if(f?.derived_from==="quarter-report#tsmc"){f.check_error=c.check_error;f.attempted_at=at;}}
  }
  return summary;
}

// Une seule page GCAT pour les satellites actifs mondiaux et Starlink (même définition).
const ACTIVE_URL="https://planet4589.org/space/stats/active.html";
export function parseActiveSatellites(html,now){
  const plain=htmlText(html).replace(/\s+/g," ");
  const dates=unique([...plain.matchAll(/Data as of (\d{4}) ([A-Za-z]{3}) (\d{1,2})/gi)].map(m=>Date.parse(m[2]+" "+m[3]+", "+m[1]+" UTC")));
  if(dates.length!==1||!Number.isFinite(dates[0])||dates[0]>now||now-dates[0]>14*DAY)throw Error("Date GCAT active invalide");
  const read=label=>{const a=unique([...plain.matchAll(new RegExp(label+":\\s*([\\d,]+)\\b","gi"))].map(m=>num(m[1])));if(a.length!==1||!Number.isSafeInteger(a[0])||a[0]<=0)throw Error("Total GCAT actif absent : "+label);return a[0];};
  const star=read("Active Starlinks, orbit"),other=read("Other active maneuverable payloads, orbit"),non=read("Active non-maneuverable payloads, orbit"),total=read("Total all active payloads, orbit");
  if(star+other+non!==total||total>100000)throw Error("Total GCAT actif incohérent");
  return {star,total,period:isoDay(dates[0]),url:ACTIVE_URL,source:FLEET_SOURCE};
}
export async function collectActiveSatellites({chain,fetchImpl=fetch,now=Date.now()}){
  const p=chain?.fm?.olnc?.pie;
  if(!p||p.t!=="Satellites en orbite aujourd'hui et satellites de calcul demandés"||Date.parse(p.active_observation?.attempted_at)>now-DAY)return {changed:false,requests:0};
  const old=p.active_observation,at=stamp(now);
  try{
    const r=parseActiveSatellites(await get(ACTIVE_URL,fetchImpl),now);
    if(r.period<(old?.period||"2026-11-26"))throw Error("Instantané antérieur");
    const a=p.items.find(x=>x.n==="Starlink"),b=p.items.find(x=>x.n==="Autres satellites actifs"),c=p.items.find(x=>x.n==="Calcul orbital demandé, pas lancé");
    if(!a||!b||!c||!(c.v>0)||r.star>a.v*1.5||r.star<a.v*0.5)throw Error("Graphique GCAT incompatible");
    a.v=r.star;b.v=r.total-r.star;
    p.active_observation={...r,checked_at:at,attempted_at:at};
    p.m="Nombre de satellites · actifs GCAT ; demandes FCC historiques";
    p.as_of=r.period+" (actifs) ; 26 nov. 2026 (demandes FCC)";
    p.note="Satellites actifs en orbite selon GCAT (statut parfois estimé). Le solde exclut Starlink. Les projets FCC historiques du 26 nov. 2026 sont distincts : SpaceX (Starmind, 1 000 000, autorisation partielle), Starcloud (88 000) et Blue Origin (51 600), soit 1 139 600 demandés. Leur statut n’est pas actualisé par GCAT ; ce ne sont pas des satellites lancés.";
    p.src="GCAT (satellites actifs) ; sources FCC historiques";p.u=ACTIVE_URL;
    p.srcs=[["GCAT (satellites actifs)",ACTIVE_URL],["Sources historiques des demandes FCC","https://satellitetoday.com/connectivity/2026/11/25/fcc-approves-spacexs-1-million-satellite-orbital-data-center-constellation"]];
    return {changed:true,requests:1};
  }catch(e){p.active_observation={...old,attempted_at:at,check_error:String(e.message||e).slice(0,160)};return {changed:true,requests:1,failed:true};}
}
