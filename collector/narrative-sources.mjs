// Sources publiques non structurées : extraction ciblée, preuve explicite et conservation de la dernière observation.
// Aucun modèle, aucun workflow supplémentaire. Une tentative par semaine au maximum et uniquement dans la fenêtre de publication.
import {htmlText, exhibitLink} from "./resultats.mjs";
const DAY=86400000, WEEK=7*DAY;
const IPO="https://www.sec.gov/Archives/edgar/data/2130357/000162828026074937/anthropicpbc-fwppricing.htm";
const GE="https://www.sec.gov/Archives/edgar/data/1996810/000199681026000162/gevpressrelease3q26.htm";
const NV="https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm";
const KSAT="https://www.ksat.no/ground-network-services/the-ksat-global-ground-station-network/";
const SEC=(cik)=>"https://data.sec.gov/submissions/CIK"+cik.padStart(10,"0")+".json";
const archive=(cik,acc)=>"https://www.sec.gov/Archives/edgar/data/"+cik+"/"+acc.replace(/-/g,"")+"/";
const day=(t)=>new Date(t).toISOString().slice(0,10);
const stamp=t=>new Date(t).toISOString();
const validTime=(v,now)=>Number.isFinite(Date.parse(v))&&Date.parse(v)<=now;
const n=s=>Number(String(s).replace(/,/g,""));
const fmt=(v,d=1)=>v.toLocaleString("fr-FR",{maximumFractionDigits:d}).replace(/\u202f/g," ");
const label=(p)=>"T"+p.slice(-1)+" "+p.slice(0,4);
const one=(txt,rx,fn)=>{const vals=[...new Set([...txt.matchAll(rx)].map(m=>JSON.stringify(fn(m))))];if(vals.length!==1)throw Error("Signature absente ou contradictoire");return JSON.parse(vals[0]);};
const getFig=(doc,block,sub,index)=>doc?.blocks?.find(b=>b.id===block)?.subs?.find(s=>s.name===sub)?.figs?.[index];
const meta=(source,url,period,at,derived)=>({source,url,period_key:period,checked_at:at,attempted_at:at,auto:true,projection_verified:true,derived_from:derived});
export function parseIpo(raw){
 const t=htmlText(raw);
 if(!/Issuer Free Writing Prospectus dated November 18, 2026/i.test(t)||!/Issuer:\s*Anthropic,\s*PBC/i.test(t)||!/Pricing Date:\s*November 18, 2026/i.test(t))throw Error("Identité ou date du prospectus absente");
 const gross=one(t,/Size \(excluding Option to Purchase Additional Shares\):\s*\$\s*([\d,]+)/gi,m=>n(m[1]));
 const issued=one(t,/Base Shares Offered by Anthropic:\s*([\d,]+)\s+shares/gi,m=>n(m[1]));
 const secondary=one(t,/Base Shares Offered by Selling Stockholders:\s*([\d,]+)\s+shares/gi,m=>n(m[1]));
 const price=one(t,/Price to Public:\s*\$\s*([\d,.]+)\s+per share/gi,m=>n(m[1]));
 if(!Number.isSafeInteger(issued)||!Number.isSafeInteger(secondary)||issued<=0||secondary<0||price<=0||Math.abs((issued+secondary)*price-gross)>1)throw Error("Montant de l'offre incohérent");
 return {price,issued,secondary,gross};
}
export function parseGas(raw,period){
 const t=htmlText(raw),q=Number(period.slice(-1)),y=period.slice(0,4),word=["","first","second","third","fourth"][q];
 if(!new RegExp("GE Vernova (?:reports|announces)[^.]{0,180}"+word+" quarter "+y,"i").test(t))throw Error("Trimestre non attesté");
 const [before,after,oldHold,hold]=one(t,/backlog (?:growth|increase|decrease|change) from (\d+) to (\d+) GW and (?:a|an) (?:increase|decrease|change) in slot reservation agreements from (\d+) to (\d+) GW/gi,m=>m.slice(1).map(Number));
 const [totalPrev,total]=one(t,/Gas Power equipment backlog and slot reservation agreements (?:grew|increased|decreased|changed) from (\d+) to (\d+) GW/gi,m=>m.slice(1).map(Number));
 if(before+oldHold!==totalPrev||after+hold!==total||after<=0||hold<0||total>1000)throw Error("Somme carnet/réservations incohérente");
 return {firm:after,reservations:hold,total};
}
export function parseGround(raw){
 const t=htmlText(raw),p=one(t,/Our network consists of (more than |over |approximately |about )?([\d,]+) antennas in ([\d,]+) selected locations/gi,m=>({qualifier:(m[1]||"").trim().toLowerCase(),antennas:n(m[2]),locations:n(m[3])}));
 if(!Number.isSafeInteger(p.antennas)||!Number.isSafeInteger(p.locations)||p.locations<1||p.locations>1000||p.antennas<p.locations||p.antennas>100000)throw Error("Comptage réseau incohérent");
 return p;
}
// Les montants de fin d'exercice sont lus uniquement dans le tableau Revenue by End Market,
// dont les colonnes ont des années explicites. Compute + Networking doivent égaler Data Center.
export function parseNvidia(raw,year){
 const tables=[...String(raw).matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].map(x=>htmlText(x[0]));
 const dateRx=(y)=>new RegExp("Jan(?:uary)?\\.?\\s+\\d{1,2},?\\s+"+y,"i");
 const results=[];
 for(const t of tables){
  if(!/Revenue by End Market/i.test(t)||!dateRx(year).test(t)||!dateRx(year-1).test(t)||!dateRx(year-2).test(t)||!/in millions/i.test(t))continue;
  const rows=(name)=>one(t,new RegExp("\\b"+name+"\\s+\\$?\\s*([\\d,]+)\\s+\\$?\\s*([\\d,]+)\\s+\\$?\\s*([\\d,]+)","gi"),m=>m.slice(1).map(n));
  try{const dc=rows("Data Center"),compute=rows("Compute"),net=rows("Networking");if(dc.every((v,i)=>Number.isSafeInteger(v)&&v>0&&v===compute[i]+net[i]))results.push(dc);}catch{}
 }
 const uniq=[...new Set(results.map(JSON.stringify))];
 if(uniq.length!==1)throw Error("Table annuelle Nvidia non corroborée");
 return JSON.parse(uniq[0]).map(v=>v/1000);
}
const quarter=(now)=>{const d=new Date(now-15*DAY);const y=d.getUTCFullYear(),q=Math.floor(d.getUTCMonth()/3);return q===0?(y-1)+"Q4":y+"Q"+q;};
const annual=(now)=>{const d=new Date(now);return d.getUTCMonth()>=1?d.getUTCFullYear():d.getUTCFullYear()-1;};
function recent(json){const r=json?.filings?.recent||{};return (r.form||[]).map((form,i)=>({form,acc:r.accessionNumber?.[i],filed:r.filingDate?.[i],end:r.reportDate?.[i],doc:r.primaryDocument?.[i],items:r.items?.[i]})).filter(x=>/^\d{10}-\d{2}-\d{6}$/.test(x.acc)&&/^[a-z0-9_.-]+\.htm$/i.test(x.doc)&&/^\d{4}-\d{2}-\d{2}$/.test(x.filed));}
export async function collectNarrative({chain,space,indicators,market,http,ua,previous={},now=Date.now()}){
 const state=structuredClone(previous||{}),summary={requests:0,updated:[],errors:[]},at=stamp(now);
 const changes={chain:false,space:false,indicators:false,market:false};
 const read=async(url,json=false)=>{if(summary.requests>=6)throw Error("Plafond de six lectures");summary.requests++;return http(url,{headers:{accept:json?"application/json":"text/html",...(ua?{"user-agent":ua}:{})},json,timeout:8000,retries:0});};
 const job=async(key,needed,work,onError)=>{
  if(!needed||validTime(state[key]?.attempted_at,now)&&now-Date.parse(state[key].attempted_at)<WEEK)return;
  state[key]={attempted_at:at};
  try{await work();summary.updated.push(key);}
  catch(e){const error=String(e.message||e).slice(0,160);state[key].error=error;summary.errors.push({key,error});onError?.(error);}
 };
 const fail=(x,domain,error)=>{if(x?.projection_verified){Object.assign(x,{attempted_at:at,check_error:error});changes[domain]=true;}};
 const ipo=indicators?.stats?.find(x=>x.id==="anthropic_ipo");
 await job("ipo",!!(ua&&ipo&&ipo.auto_source!=="sec_ipo_pricing"),async()=>{
  const p=parseIpo(await read(IPO)),total=p.issued+p.secondary;
  Object.assign(ipo,{...meta("Anthropic, prospectus de fixation du prix déposé à la SEC",IPO,"2026-11-18",at,"sec#ipo-pricing"),auto_source:"sec_ipo_pricing",value:fmt(p.gross/1e9,2)+" Md$ (offre de base)",sub:fmt(p.price,2)+" $ par action ; "+fmt(total/1e6,3)+" millions d'actions, dont "+fmt(p.issued/1e6,3)+" millions émises par Anthropic. Montant brut des actions nouvelles : "+fmt(p.issued*p.price/1e9,2)+" Md$.",as_of:"18 nov. 2026",confidence:"haute",caveat:"Prix définitif de l'offre de base ; montant brut théorique au prix public, hors commissions, option de surallocation et placement privé simultané. Les titres secondaires ne financent pas l'entreprise. Ne mesure pas les fonds effectivement encaissés.",links:[{t:"SEC — prix définitif (18 nov. 2026)",u:IPO}],observation:p});
  delete ipo.check_error;changes.indicators=true;
 },e=>fail(ipo,"indicators",e));
 const gas=chain?.u?.gasD,fig=getFig(chain,"energie","Turbines à gaz",0),period=quarter(now);
 await job("gas",!!(ua&&gas?.t==="GE Vernova : turbines à gaz sous contrat (carnet + réservations)"&&fig&&(!gas.projection_verified||gas.period_key<period)),async()=>{
  let url=GE;
  if(period!=="2026Q3"){
   const end=Date.UTC(+period.slice(0,4),+period.slice(-1)*3,0);
   const filings=recent(await read(SEC("1996810"),true)).filter(x=>x.form==="8-K"&&String(x.items).split(",").map(x=>x.trim()).includes("2.02")&&Date.parse(x.filed)>end&&Date.parse(x.filed)<=Math.min(now,end+65*DAY)).sort((a,b)=>b.filed.localeCompare(a.filed));
   if(!filings.length)throw Error("Résultats non publiés");
   const f=filings[0],dir=archive("1996810",f.acc),ex=exhibitLink(await read(dir+f.doc),f.doc);if(!/^[a-z0-9_.-]+\.htm$/i.test(ex||""))throw Error("Communiqué absent");url=dir+ex;
  }
  const p=parseGas(await read(url),period),x=label(period),m=meta("GE Vernova — résultats trimestriels déposés à la SEC",url,period,at,"sec#ge-gas");
  const pts=gas.pts.filter(v=>v.x!==x);pts.push({x,v:p.total});pts.sort((a,b)=>{const key=s=>s.x.slice(-4)+s.x.slice(1,2);return key(a).localeCompare(key(b));});
  Object.assign(gas,m,{pts,as_of:x,src:m.source,note:"Carnet ferme et réservations de créneaux, pas uniquement des commandes fermes.",observation:p});
  Object.assign(fig,m,{v:p.total+" GW",l:"Carnet GE Vernova ("+p.firm+" GW fermes + "+p.reservations+" GW de réservations)",as_of:x,src:m.source,u:url,observation:p});
  delete gas.check_error;delete fig.check_error;changes.chain=true;
 },e=>{fail(gas,"chain",e);fail(fig,"chain",e);});
 const ground=getFig(space,"sol","Stations sol en service",0);
 await job("ground",!!ground,async()=>{
  const p=parseGround(await read(KSAT)),m=meta("KSAT — réseau officiel",KSAT,day(now),at,"official#ksat-network");
  const mark=/more than|over/.test(p.qualifier)?"> ":p.qualifier?"≈ ":"";
  Object.assign(ground,m,{v:fmt(p.locations,0)+" · "+mark+fmt(p.antennas,0),l:"Implantations · antennes du réseau KSAT (décompte déclaré sur son site)",as_of:"Vérifié le "+day(now),src:m.source,u:KSAT,observation:p});
  delete ground.check_error;changes.space=true;
 },e=>fail(ground,"space",e));
 const chip=chain?.u?.chipD,year=annual(now);
 await job("nvidia",!!(ua&&chip?.t==="Chiffre d'affaires datacenter de Nvidia"&&(!chip.projection_verified||Number(chip.period_key)<year)),async()=>{
  let url=NV;
  if(year!==2026){
   const f=recent(await read(SEC("1045810"),true)).find(x=>x.form==="10-K"&&x.end?.startsWith(year+"-01-")&&Date.parse(x.filed)<=now);
   if(!f)throw Error("Rapport annuel non publié");url=archive("1045810",f.acc)+f.doc;
  }
  const values=parseNvidia(await read(url),year),m=meta("Nvidia — rapport annuel 10-K",url,String(year),at,"sec#nvidia-datacenter");
  const pts=chip.pts.filter(p=>![year,year-1,year-2].some(y=>p.x==="exercice "+y));
  values.forEach((v,i)=>pts.push({x:"exercice "+(year-i),v:Math.round(v*1000)/1000}));pts.sort((a,b)=>a.x.localeCompare(b.x));
  Object.assign(chip,m,{pts,as_of:"Exercice "+year,src:m.source,note:"Revenus Data Center de Nvidia en milliards de dollars, exercices clos fin janvier. Compute et Networking inclus ; ne mesure pas exclusivement la demande en puces IA."});
  delete chip.check_error;changes.chain=true;
 },e=>fail(chip,"chain",e));
 // Projeter le fait IPO dans la fiche acteur, pas une nouvelle appréciation éditoriale.
 if(projectNarrative({indicators,market},now).market)changes.market=true;
 return {state,summary,changes};
}
export function projectNarrative({indicators,market,series,marcheLive},now=Date.now()){
 const changes={indicators:false,market:false};
 const set=(x,next,domain)=>{if(JSON.stringify(x)!==JSON.stringify(next)){Object.assign(x,next);changes[domain]=true;}};
 const d=marcheLive?.debt,stat=indicators?.stats?.find(x=>x.id==="debt_2026");
 const names=["Amazon","Alphabet","Meta"],concepts=["ProceedsFromIssuanceOfLongTermDebt","ProceedsFromDebtNetOfIssuanceCosts","ProceedsFromIssuanceOfLongTermDebt"];
 if(stat&&d&&validTime(d.fetched_at,now)&&/^\d{4}-01-01$/.test(d.start)&&/^\d{4}-(03-31|06-30|09-30)$/.test(d.end)&&d.start.slice(0,4)===d.end.slice(0,4)&&Date.parse(d.end)<=Date.parse(d.fetched_at)&&d.companies?.length===3&&names.every((name,i)=>d.companies.some(r=>r.name===name&&r.concept===concepts[i]&&r.start===d.start&&r.end===d.end&&Number.isFinite(r.value)&&r.value>=0&&validTime(r.filed,Date.parse(d.fetched_at))&&r.filed>d.end&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//.test(r.url)))&&d.companies.reduce((a,r)=>a+r.value,0)===d.value&&(!stat.period_key||stat.period_key<=d.end)&&(!validTime(stat.checked_at,now)||Date.parse(stat.checked_at)<=Date.parse(d.fetched_at))){
  const year=d.start.slice(0,4),q=+d.end.slice(5,7)/3,rows=names.map(name=>d.companies.find(r=>r.name===name));
  set(stat,{...stat,title:"Émissions de dette de trois grands groupes technologiques",value:"≈ "+fmt(d.value/1e9,1)+" Md$ en "+q*3+" mois",sub:rows.map(r=>r.name+" ("+fmt(r.value/1e9,2)+" Md$)").join(" ; ")+". De janvier à "+["","mars","juin","septembre"][q]+" "+year+".",as_of:"Au "+d.end,period_key:d.end,source:"SEC — tableaux de flux de trésorerie",url:rows[0].url,links:rows.map(r=>({t:r.name+" — SEC",u:r.url})),confidence:"haute",caveat:"Somme des produits d'émissions de dette déclarés par les trois groupes ; concepts comptables distincts (Alphabet net des frais). Ni affectation exclusive à l'IA, ni dette nette, ni total des cinq groupes.",auto:true,auto_source:"sec_debt_projection",projection_verified:true,checked_at:d.fetched_at,attempted_at:d.fetched_at,derived_from:"marche-live.json#debt"},"indicators");
 }
 const ipo=indicators?.stats?.find(x=>x.id==="anthropic_ipo"&&x.projection_verified===true&&x.auto_source==="sec_ipo_pricing"&&x.url===IPO&&validTime(x.checked_at,now));
 const actor=market?.actors?.find(x=>x.name==="Anthropic");
 if(ipo&&actor&&ipo.observation?.price>0&&(!actor.ipo_verified||actor.ipo_verified!==ipo.period_key)){
  // Le texte antérieur contenait des spéculations sur une IPO désormais datée.
  set(actor,{...actor,note:"Prix définitif de l'introduction en Bourse : "+fmt(ipo.observation.price,2)+" $ par action ; offre de base brute de "+fmt(ipo.observation.gross/1e9,2)+" Md$ (incluant les actions secondaires).",src:ipo.source,u:ipo.url,ipo_verified:ipo.period_key,checked_at:ipo.checked_at},"market");
 }
 const revenue=market?.revenue?.find(x=>x.name==="Anthropic"),s=series?.curves?.find(c=>c.id==="runrate")?.series?.find(x=>x.name==="Anthropic");
 const p=[...(s?.points||[])].filter(p=>p.auto_source==="official_runrate"&&p.projection_verified===true&&!p.proj&&!p.forecast&&p.v>0&&validTime(p.checked_at,now)&&/^\d{4}-\d\d-\d\d$/.test(p.d)&&/^https:\/\/(?:www\.)?anthropic\.com\//.test(p.url||"")).sort((a,b)=>b.d.localeCompare(a.d))[0];
 // La fiche actuelle a un seuil éditorial fin juillet 2026. Ne jamais régresser vers un historique.
 if(revenue&&p&&p.d>=(revenue.period_key||"2026-07-31")){
  set(revenue,{...revenue,num:p.v,value:(p.qualifier==="at_least"?"> ":p.qualifier==="approx"?"≈ ":"")+fmt(p.v,2),as_of:p.d,period_key:p.d,confidence:"haute",note:"Run-rate annualisé déclaré par Anthropic ; ni chiffre d'affaires réalisé sur douze mois, ni comparaison homogène avec OpenAI.",source:p.src,url:p.url,auto:true,auto_source:"official_runrate_projection",projection_verified:true,checked_at:p.checked_at,attempted_at:p.checked_at},"market");
 }
 return changes;
}
