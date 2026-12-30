// Projections locales de collecteurs existants. Aucun réseau, aucune extrapolation.
// Les sources doivent correspondre au périmètre et à la période du graphique affiché.
import { idxOf, labelOf, qOfEnd } from "../chainauto.mjs";
import { quarter, verifiedHbm } from "./projections.mjs";

const labels={"Nvidia":"Data Center (calcul, réseau)","Broadcom":"Puces IA (accélérateurs sur mesure, réseau)","AMD":"Segment Data Center","Marvell":"Data center (puces et connectique pour centres de données)"};
const names=Object.keys(labels);
const SEC="segments.json#ai-chip-revenue";
const LL="espace-live.json#launches";
const HBM="shares.json#hbm";
const time=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))?Date.parse(x):NaN;
const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(time(x));
const sameNames=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===b.length&&b.every(x=>a.includes(x));
const round=x=>Math.round(x*1e4)/1e4;
const close=(a,b)=>Number.isFinite(a)&&a>0&&b>0&&Math.abs(a-b)/b<=0.03;
const validSec=u=>typeof u==="string"&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\//i.test(u);
const stamp=(meta,checked,attempted,period,origin)=>({...meta,auto:true,derived_from:origin,checked_at:checked,attempted_at:attempted||checked,period_key:period});
function clearError(x){delete x.check_error;return x;}
function failed(x,message,attempted){
  if(x?.derived_from===SEC){x.check_error=message;if(attempted)x.attempted_at=attempted;}
}
// Le trimestre de référence suit les conventions déjà utilisées dans chainauto (fin de période fiscale).
export function projectChipRevenue(chain,segments,now){
  const f=chain?.fm?.dies,c=f?.chart,p=f?.pie;
  if(!c||!p||c.t!=="Chiffre d'affaires IA / data center par vendeur"||
     p.t!=="Part du chiffre d'affaires des vendeurs de puces IA qui publient"||
     !sameNames(c.ser?.map(s=>s.n),names)||!sameNames(p.items?.map(s=>s.n),names))return false;
  const before=JSON.stringify(f);
  const attempts=names.map(n=>segments?.items?.[n]?.attempted_at).filter(v=>time(v)<=now).sort();
  const reject=reason=>{failed(c,reason,attempts.at(-1));failed(p,reason,attempts.at(-1));return JSON.stringify(f)!==before;};
  const n=c.x?.length,ends=c.x?.map(idxOf)||[],last=ends.at(-1);
  if(n!==8||ends.some((q,i)=>q==null||(i>0&&q!==ends[i-1]+1))||c.ser.some(s=>s.v?.length!==n))return reject("Fenêtre trimestrielle invalide");
  const histories={},checks=[];
  for(const name of names){
    const s=segments?.items?.[name];
    if(!s||s.label!==labels[name]||s.check_error||s.unread||!(time(s.checked_at)<=now)||!Array.isArray(s.hist))return reject("Segment absent, non vérifié ou en échec : "+name);
    checks.push(s.checked_at);
    const byQuarter=new Map();
    for(const h of s.hist){
      if(!date(h.end)||!date(h.filed)||h.end>h.filed||time(h.filed)>now||h.value<=0||!Number.isFinite(h.value)||!validSec(h.url))return reject("Historique SEC invalide : "+name);
      const q=qOfEnd(h.end);if(q==null||byQuarter.has(q))return reject("Trimestre fiscal ambigu : "+name);
      byQuarter.set(q,h);
    }
    const old=c.ser.find(x=>x.n===name);
    // Le dernier trimestre affiché doit être retrouvé ; contrôler aussi le précédent si disponible.
    if(!close(byQuarter.get(last)?.value/1e9,old.v[n-1])||
       (byQuarter.has(last-1)&&!close(byQuarter.get(last-1).value/1e9,old.v[n-2])))return reject("Historique incompatible : "+name);
    histories[name]=byQuarter;
  }
  const checked=checks.sort()[0]; // preuve la plus ancienne des quatre entreprises
  if(time(c.checked_at)>time(checked))return false;
  let latest=last;
  while(latest<last+4&&names.every(name=>histories[name].has(latest+1)))latest++;
  const appended=latest-last, newLabels=[...ends,...Array.from({length:appended},(_,i)=>last+i+1)].slice(-n);
  const series=c.ser.map(s=>{
    const vals=[...s.v], h=histories[s.n];
    vals[n-1]=round(h.get(last).value/1e9);
    for(let q=last+1;q<=latest;q++)vals.push(round(h.get(q).value/1e9));
    return {...s,v:vals.slice(-n),hol:(s.hol||[]).filter(i=>i<n-1).map(i=>i-appended).filter(i=>i>=0)};
  });
  if(series.some(s=>s.v.some((v,i)=>!(v>0)||(i>=n-appended&&i>0&&(v/s.v[i-1]<0.4||v/s.v[i-1]>3)))))return reject("Variation ou valeur hors contrôle");
  const rows=names.map(name=>[name,histories[name].get(latest)]);
  const srcs=rows.map(([name,h])=>[name+" (communiqué SEC)",h.url]);
  const asOf=rows.map(([,h])=>h.filed).sort().at(-1);
  const attempted=attempts.at(-1)||checked;
  const period=Math.floor(latest/4)+"Q"+(latest%4+1);
  const sources=[...srcs,...(c.srcs||[]).filter(s=>!srcs.some(x=>x[1]===s[1]))];
  // Limiter les sources aux liens distincts ; conserver les références historiques du graphique.
  const unique=[...new Map(sources.map(x=>[x[1],x])).values()];
  const note="Revenus publiés des segments data center de Nvidia, AMD et Marvell, et des puces IA de Broadcom. Périmètres différents : réseau, processeurs serveur et connectique inclus selon le vendeur. Trimestres alignés selon les clôtures fiscales ; aucun chiffre prévisionnel. Les points creux historiques sont des estimations calculées à partir des croissances publiées.";
  f.chart=clearError(stamp({...c,x:newLabels.map(labelOf),ser:series,src:"Communiqués de résultats (SEC)",url:srcs[0][1],srcs:unique,as_of:asOf,note},checked,attempted,period,SEC));
  const items=p.items.map(x=>({...x,v:series.find(s=>s.n===x.n).v.at(-1)}));
  f.pie=clearError(stamp({...p,items,m:labelOf(latest)+" · ≈ "+Math.round(items.reduce((a,x)=>a+x.v,0))+" Md$ au total",as_of:asOf,src:"Communiqués de résultats (SEC)",u:srcs[0][1],srcs,note:"Répartition des revenus publiés des quatre vendeurs seulement, pas une part du marché mondial des puces IA. Les périmètres diffèrent et incluent selon le vendeur des activités non exclusivement IA."},checked,attempted,period,SEC));
  return JSON.stringify(f)!==before;
}

export function projectHbmFigure(chain,shares,now){
  const h=verifiedHbm(shares,now),source=shares?.charts?.find(x=>x.id==="hbm");
  const sub=chain?.blocks?.find(x=>x.id==="memoire")?.subs?.find(x=>x.name==="HBM (mémoire empilée à haute bande passante)");
  const f=sub?.figs?.find(x=>x.l==="parts de revenu HBM : SK Hynix, Samsung, Micron");
  if(!h||!f||quarter(f.as_of)>quarter(h.as_of)||time(f.checked_at)>time(h.checked_at))return false;
  const value=["SK Hynix","Samsung","Micron"].map(n=>String(h.items.find(x=>x.n===n).v).replace(".",",")+" %").join(" / ");
  const out=stamp({...f,v:value,as_of:h.as_of,src:h.src,u:h.u},h.checked_at,source.attempted_at,source.period_key,HBM);
  if(source.check_error)out.check_error=source.check_error;else delete out.check_error;
  if(JSON.stringify(out)===JSON.stringify(f))return false;
  Object.assign(f,out);if(!out.check_error)delete f.check_error;return true;
}

const operators=["SpaceX","CASC (Chine)","Rocket Lab"];
const legacy=["lancements orbitaux dans le monde en 2025 (+25 % sur 2024) ; 4 544 engins déployés (+54 %)","lancements SpaceX (près de 51 % du total) ; 85 % des satellites lancés","lancements de CASC (Chine), deuxième rang ; Rocket Lab 18, Roscosmos 17"];
const count=x=>Number.isInteger(x)&&x>=0;
export function projectLaunches(space,live,now){
  const pie=space?.fm?.launch?.pie, sub=space?.blocks?.find(x=>x.id==="acces")?.subs?.find(x=>x.name==="Lanceurs");
  const l=live?.launches,year=new Date(now).getUTCFullYear()-1,r=l?.years?.[year];
  if(!pie||pie.t!=="Lancements orbitaux par opérateur"||!sub||!r||l.source!=="Launch Library 2 (The Space Devs)"||
    l.url!=="https://thespacedevs.com/llapi"||!(time(l.fetched_at)<=now)||r.through!==year+"-12-31"||
    !count(r.total)||r.total===0||!operators.every(n=>count(r[n]))||operators.reduce((s,n)=>s+r[n],0)>r.total||
    Number(pie.as_of)>year||time(pie.checked_at)>time(l.fetched_at))return false;
  const figures=legacy.map((label,i)=>sub.figs?.find(x=>x.l===label||x.derived_from===LL+"/"+["total","spacex","casc"][i]));
  if(figures.some(x=>!x))return false;
  const other=r.total-operators.reduce((s,n)=>s+r[n],0);
  const meta={as_of:String(year),src:l.source,u:l.url};
  const mk=(old,origin)=>clearError(stamp({...old,...meta},l.fetched_at,l.attempted_at,String(year),origin));
  const next=mk({...pie,m:"Nombre de tentatives de lancement orbital en "+year,items:[...operators.map(n=>({n,v:r[n]})),{n:"Autres (calculé)",v:other}],note:r.total+" tentatives orbitales, réussies ou non, hors vols suborbitaux ; Autres = solde après les trois opérateurs suivis. L'année en cours reste disponible dans le bloc En direct."},LL);
  const nextFigs=[
    mk({...figures[0],v:String(r.total),l:"tentatives de lancement orbital dans le monde en "+year},LL+"/total"),
    mk({...figures[1],v:String(r.SpaceX),l:"tentatives de lancement orbital de SpaceX en "+year},LL+"/spacex"),
    mk({...figures[2],v:String(r["CASC (Chine)"]),l:"tentatives de lancement orbital de CASC (Chine) en "+year+" ; Rocket Lab : "+r["Rocket Lab"]},LL+"/casc")
  ];
  if(JSON.stringify([pie,...figures])===JSON.stringify([next,...nextFigs]))return false;
  space.fm.launch.pie=next;
  figures.forEach((f,i)=>sub.figs[sub.figs.indexOf(f)]=nextFigs[i]);
  return true;
}


// Chiffres déjà lus par deux collecteurs. Aucune requête supplémentaire.
// Le segment Super Intelligence comprend également X : ne pas le qualifier de « revenu IA pur ».
export function projectSpaceXRevenue(chain,segments,now){
  const f=chain?.blocks?.find(b=>b.id==="datacenter")?.subs?.find(s=>s.name==="xAI (Grok) et supercalculateurs Colossus")?.figs?.[1];
  const s=segments?.items?.SpaceX,h=s?.hist?.[0],origin="segments.json#SpaceX";
  if(!f||!h||s.label!=="Segment Super Intelligence (xAI : calcul, Grok, publicité sur X)")return false;
  if(s.check_error||s.unread){if(f.derived_from!==origin)return false;f.check_error=s.check_error||"Communiqué non lu";f.attempted_at=s.attempted_at;return true;}
  if(!(time(s.checked_at)<=now)||!validSec(h.url)||!date(h.end)||!date(h.filed)||h.end>h.filed||time(h.filed)>now||s.value!==h.value||!(h.value>0)||!Number.isFinite(h.value))return false;
  const q=qOfEnd(h.end),period=q==null?"":Math.floor(q/4)+"Q"+(q%4+1);
  if(!period||period<(f.period_key||"2026Q3")||time(f.checked_at)>time(s.checked_at))return false;
  const next=clearError(stamp({...f,v:(h.value/1e9).toLocaleString("fr-FR",{maximumFractionDigits:3})+" Md$",l:"revenu du segment Super Intelligence de SpaceX (xAI, calcul, Grok et publicité sur X)",as_of:"T"+period[5]+" "+period.slice(0,4),src:s.src,u:h.url},s.checked_at,s.attempted_at,period,origin));
  const changed=JSON.stringify(next)!==JSON.stringify(f);Object.assign(f,next);delete f.check_error;return changed;
}
export function projectDramShare(chain,shares,now){
  const f=chain?.blocks?.find(b=>b.id==="memoire")?.subs?.find(s=>s.name==="DRAM standard")?.figs?.[0];
  const d=shares?.dram_observation,origin="shares.json#dram";
  if(!f||!d||f.l!=="parts de revenu DRAM : Samsung, SK Hynix, Micron, CXMT")return false;
  if(d.check_error){if(f.derived_from!==origin)return false;f.check_error=d.check_error;f.attempted_at=d.attempted_at;return true;}
  const names=["samsung","sk hynix","micron","cxmt"],p=d.period_key;
  if(d.source!=="Counterpoint Research"||d.url!=="https://counterpointresearch.com/en/insights/global-dram-and-hbm-market-share"||!/^\d{4}Q[1-4]$/.test(p)||p<(f.period_key||"2026Q3")||!(time(d.checked_at)<=now)||time(f.checked_at)>time(d.checked_at)||!names.every(n=>d.values?.[n]>0&&d.values[n]<100)||names.reduce((a,n)=>a+d.values[n],0)>103)return false;
  const next=clearError(stamp({...f,v:names.map(n=>String(d.values[n]).replace(".",",")+" %").join(" / "),src:d.source,u:d.url,as_of:"T"+p[5]+" "+p.slice(0,4)},d.checked_at,d.attempted_at,p,origin));
  const changed=JSON.stringify(next)!==JSON.stringify(f);Object.assign(f,next);delete f.check_error;return changed;
}

// Même publication que le graphique de parts de marché ; jamais de CA extrapolé à partir d'un pourcentage mondial.
export function projectFoundryRevenue(chain,shares,now){
  const f=chain?.fm?.fnd,c=f?.chart,p=f?.pie,o=shares?.foundry_observation,origin="shares.json#foundry-revenue";
  if(!c||!p||!o||c.t!=="Chiffre d'affaires trimestriel des autres fonderies"||p.t!=="Chiffre d'affaires des fonderies hors TSMC")return false;
  const before=JSON.stringify(f);
  if(o.check_error){for(const x of [c,p])if(x.derived_from===origin){x.check_error=o.check_error;x.attempted_at=o.attempted_at;}return before!==JSON.stringify(f);}
  const names=["Samsung (fonderie)","SMIC","UMC","GlobalFoundries"],pieNames=["Samsung","SMIC","UMC","GlobalFoundries"];
  const k=o.period_key,last=idxOf(c.x?.at(-1)),i=+k?.slice(0,4)*4+ +k?.[5]-1;
  if(o.source!=="TrendForce"||!/^https:\/\/www\.trendforce\.com\/presscenter\/news\/\d{8}-\d+\.html$/.test(o.url)||!/^\d{4}Q[1-4]$/.test(k)||!(time(o.checked_at)<=now)||!sameNames(c.ser?.map(s=>s.n),names)||i<last||i>last+1||time(c.checked_at)>time(o.checked_at)||Date.UTC(+k.slice(0,4),+k[5]*3,0)>now||!["TSMC",...pieNames].every(n=>o.values?.[n]>0&&Number.isFinite(o.values[n])))return false;
  const total=o.total-o.values.TSMC,sum=pieNames.reduce((a,n)=>a+o.values[n],0);
  if(!(total>sum&&sum>total*0.6))return false;
  const series=c.ser.map(s=>{
    const v=o.values[s.n==="Samsung (fonderie)"?"Samsung":s.n],prev=s.v.at(i===last?-2:-1)||s.v.at(-1);
    if(!(v/prev>=0.4&&v/prev<=3))return null;
    return {...s,v:i===last?[...s.v.slice(0,-1),v]:[...s.v.slice(1),v],hol:(s.hol||[]).map(j=>i===last?j:j-1).filter(j=>j>=0&&j<c.x.length-1)};
  });
  if(series.some(x=>!x))return false;
  const label="T"+k[5]+" "+k.slice(0,4),meta={as_of:label,src:"TrendForce (classement mondial des fonderies)",url:o.url,srcs:[["TrendForce "+label,o.url]]};
  const mk=x=>clearError(stamp(x,o.checked_at,o.attempted_at,k,origin));
  f.chart=mk({...c,...meta,x:i===last?c.x:[...c.x.slice(1),labelOf(i)],ser:series,srcs:[...meta.srcs,...(c.srcs||[]).filter(x=>x[1]!==o.url)],note:"Revenus trimestriels des fonderies en milliards de dollars. Dernier trimestre : montants publiés par TrendForce, parfois arrondis ; Samsung = activité de fonderie seule. Les points creux historiques restent des estimations."});
  f.pie=mk({...p,...meta,u:o.url,m:label+" · ≈ "+round(total)+" Md$ hors TSMC (neuf autres du top 10)",items:[...pieNames.map(n=>({n,v:o.values[n]})),{n:"Autres du top 10",v:round(total-sum)}],note:"Montants TrendForce du top 10, parfois arrondis. Autres = total des dix moins TSMC et les quatre fonderies nommées ; le solde est approximatif."});
  return JSON.stringify(f)!==before;
}
