// Sources publiques : faits numériques seulement, jamais les textes ou tableaux originaux.
// Une seule observation de trafic alimente la courbe ET le camembert. Aucun LLM.
import {htmlText} from "./resultats.mjs";
import {parseTables} from "./shares.mjs";
const DAY=86400000;
const MONTHS="January February March April May June July August September October November December".split(" ");
const FR="janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
const NAMES=["ChatGPT","Gemini","Claude"];
export const TRAFFIC_SOURCE="similarweb_officechai_monthly",VC_SOURCE="crunchbase_global_vc";
const TRAFFIC_INDEX="https://officechai.com/?s=similarweb+traffic+share";
const VC_INDEX="https://news.crunchbase.com/sections/quarterly-and-annual-reports/";
const TRAFFIC_SEED="https://officechai.com/ai/claude-takes-share-from-both-chatgpt-and-gemini-in-generative-ai-traffic-in-november-2026-similarweb-data/";
const VC_SEED="https://news.crunchbase.com/venture/q3-2026-global-startup-funding-ai-billion-dollar-rounds-exits-data/";
const uniq=xs=>[...new Set(xs.filter(Boolean))];
const frac=x=>Number(String(x).replace(/,/g,""));
const monthKey=s=>{
  const m=/^([a-z]+)\s+(20\d{2})$/i.exec(String(s).trim());
  if(!m)return null;
  const i=MONTHS.findIndex(n=>n.toLowerCase()===m[1].toLowerCase()||n.slice(0,3).toLowerCase()===m[1].toLowerCase());
  return i<0?null:m[2]+"-"+String(i+1).padStart(2,"0");
};
const monthEnd=k=>new Date(Date.UTC(+k.slice(0,4),+k.slice(5),0)).toISOString().slice(0,10);
const quarterEnd=k=>Date.UTC(+k.slice(0,4),+k.slice(-1)*3,0,23,59,59);
const dateFR=s=>new Intl.DateTimeFormat("fr-FR",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}).format(new Date(s));
const fnum=n=>String(n).replace(".",",");
const article=html=>String(html).match(/<article\b[^>]*>[\s\S]*?<\/article>/i)?.[0]||String(html);
function published(html,now){
  // Prefer datePublished, not dateModified. Fallback: explicit date in article header.
  let raw=String(html).match(/<meta\b(?=[^>]*(?:property|name)=["']article:published_time["'])(?=[^>]*content=["']([^"']+)["'])[^>]*>/i)?.[1]
    ||String(html).match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1];
  if(!raw){
    const h=article(html), header=h.slice(0,Math.min(3500,h.indexOf("</header>")>0?h.indexOf("</header>")+9:3500));
    raw=htmlText(header).match(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2}\b/i)?.[0];
  }
  const t=Date.parse(raw);
  if(!Number.isFinite(t)||t>now)throw Error("date de publication non vérifiable");
  return new Date(t).toISOString();
}
function validPeriod(end,pub,days){
  const t=Date.parse(pub);
  if(t<=end||t-end>days*DAY)throw Error("période de publication incompatible");
}
function safeValues(v){
  if(!NAMES.every(n=>Number.isFinite(v[n])&&v[n]>0&&v[n]<100)||Object.values(v).reduce((a,b)=>a+b,0)>=100)throw Error("parts de trafic incohérentes");
  return v;
}
export function parseTrafficReport(html,now=Date.now()){
  const h=article(html), txt=htmlText(h), pub=published(html,now);
  // Ne pas confondre installations, MAU, trafic d'un seul pays ou trafic d'un autre secteur.
  if(!/Similarweb/i.test(txt)||!/generative AI/i.test(txt)||!/\b(?:global|worldwide|world)\b/i.test(txt)||!/(?:web(?:site)? traffic|traffic share)/i.test(txt))throw Error("périmètre Similarweb non établi");
  const reports=[];
  for(const t of parseTables(h)){
    if(!/^(?:platform|chatbot|service|website)$/i.test(t.header[0]||""))continue;
    const cols=t.header.map((s,i)=>({i,key:monthKey(s)})).filter(c=>c.key).sort((a,b)=>b.key.localeCompare(a.key));
    if(!cols.length)continue;
    const col=cols[0], values={};
    for(const n of NAMES){
      const rows=t.rows.filter(r=>r[0]?.trim().toLowerCase()===n.toLowerCase());
      if(rows.length!==1)break;
      const m=/^(\d+(?:\.\d+)?)\s*%$/.exec(rows[0][col.i]||"");
      if(!m)break;values[n]=+m[1];
    }
    if(Object.keys(values).length===3)reports.push({key:col.key,values:safeValues(values)});
  }
  // Fallback étroit : l'article précise le mois et la nouvelle part de chacun.
  // La valeur introduite par "from" est la période précédente, jamais le nouveau chiffre.
  if(!reports.length){
    const paragraphs=[...h.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].slice(0,12).map(m=>htmlText(m[1]));
    const lead=paragraphs.find(p=>NAMES.every(n=>p.includes(n))&&/Similarweb/i.test(p))||paragraphs.slice(0,2).join(" ");
    const periods=uniq([...lead.matchAll(/\b(?:in|for)\s+([A-Za-z]+\s+20\d{2})\b/gi)].map(m=>monthKey(m[1])));
    if(periods.length!==1)throw Error("mois de trafic ambigu");
    const values={};
    for(const n of NAMES){
      const matches=[...lead.matchAll(new RegExp("\\b"+n+"(?:[’']s)?\\b(?:(?!\\b(?:ChatGPT|Gemini|Claude)\\b)[^.!?%]){0,95}?\\b(?:climbing|climbed|rose|rising|increased|gained|slipped|fell|falling|dropped|declined|edged|stood|stood at)\\s+(?:to|at)\\s+(\\d+(?:\\.\\d+)?)\\s*%","gi"))];
      const nums=uniq(matches.map(m=>+m[1]));
      if(nums.length!==1)throw Error("nouvelle part non explicite : "+n);
      values[n]=nums[0];
    }
    reports.push({key:periods[0],values:safeValues(values)});
  }
  if(reports.some(r=>JSON.stringify(r)!==JSON.stringify(reports[0])))throw Error("tableaux contradictoires");
  const r=reports[0];
  validPeriod(Date.parse(monthEnd(r.key)+"T23:59:59Z"),pub,55);
  return {...r,published_at:pub};
}
export function parseVentureReport(html,now=Date.now()){
  const h=article(html), txt=htmlText(h),pub=published(html,now);
  // Seul le total mondial trimestriel et la part IA du même rapport, explicitement chiffrés.
  const totals=[...txt.matchAll(/\bglobal venture funding\s+(?:totaled|totalled|reached|was|hit)\s+\$(\d+(?:[.,]\d+)?)\s+billion\s+in\s+Q([1-4])\s+(20\d{2})\b/gi),
    ...txt.matchAll(/\bglobal venture funding\s+in\s+Q([1-4])\s+(20\d{2})\s+(?:totaled|totalled|reached|was|hit)\s+\$(\d+(?:[.,]\d+)?)\s+billion\b/gi)].map(m=>m[2].length===4?{key:m[2]+"Q"+m[1],total:frac(m[3])}:{key:m[3]+"Q"+m[2],total:frac(m[1])});
  const amounts=[...txt.matchAll(/\b(?:AI[- ]driven startups|AI startups|AI companies|artificial intelligence startups)\b[^.!?%$]{0,140}?\b(?:raised|received|attracted|secured)\s+\$(\d+(?:[.,]\d+)?)\s+billion,?\s+(?:or|representing|accounting for)\s+(\d+(?:\.\d+)?)%\s+of\s+(?:the\s+)?global venture (?:capital|funding)\b/gi)].map(m=>({ai:frac(m[1]),pct:+m[2]}));
  if(!totals.length||!amounts.length||totals.some(x=>JSON.stringify(x)!==JSON.stringify(totals[0]))||amounts.some(x=>JSON.stringify(x)!==JSON.stringify(amounts[0])))throw Error("total trimestriel mondial ou part IA ambigus");
  const r={...totals[0],...amounts[0],published_at:pub};
  validPeriod(quarterEnd(r.key),pub,75);
  if(!(r.total>0&&r.ai>0&&r.ai<=r.total&&r.pct>0&&r.pct<=100&&Math.abs(r.ai/r.total*100-r.pct)<=1))throw Error("ratio IA incohérent");
  const ytd=txt.match(/\btotaling \$(\d+(?:[.,]\d+)?) billion in venture funding globally in Q1 through Q([2-4]) (20\d{2})\b/i);
  if(ytd&&ytd[3]+"Q"+ytd[2]===r.key&&frac(ytd[1])>=r.total)r.ytd=frac(ytd[1]);
  return r;
}
function urlFor(s,kind){
  try{
    const u=new URL(s,kind==="traffic"?TRAFFIC_INDEX:VC_INDEX);
    const host=kind==="traffic"?"officechai.com":"news.crunchbase.com";
    if(u.protocol!=="https:"||u.hostname!==host||u.username||u.password)return null;
    if(kind==="traffic"&&!/^\/ai\/[^/]+\/?$/.test(u.pathname))return null;
    if(kind==="vc"&&!/^\/venture\/[^/]+\/?$/.test(u.pathname))return null;
    return u.origin+u.pathname.replace(/\/?$/,"/");
  }catch{return null;}
}
function prospects(html,kind){
  const out=[];
  for(const m of String(html).matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
    const url=urlFor(m[1],kind),s=(url||"")+" "+htmlText(m[2]);
    if(!url)continue;
    if(kind==="traffic"&&/traffic/i.test(s)&&/share/i.test(s)&&/(similarweb|chatgpt|gemini|claude)/i.test(s))out.push(url);
    if(kind==="vc"&&/global/i.test(s)&&/(funding|venture|startup)/i.test(s)&&/\bq[1-4]\b|q[1-4]-|quarter/i.test(s))out.push(url);
  }
  return uniq(out);
}
function due(old,now,kind){
  const d=new Date(now), window=d.getUTCDate()<=20&&(kind==="traffic"||d.getUTCMonth()%3===0);
  const t=Date.parse(old?.attempted_at);
  return !Number.isFinite(t)||now-t>=(window?DAY:7*DAY);
}
const sameValues=(a,b)=>NAMES.every(n=>Math.abs(a[n]-b[n])<0.00001);
const samePct=(a,b)=>Math.abs(a-b)<0.00001;
function applyTraffic(curve,chart,r,url,stamp){
  const end=monthEnd(r.key),registered=curve.series.filter(s=>NAMES.includes(s.name));
  if(registered.length!==3||new Set(registered.map(s=>s.name)).size!==3)throw Error("séries de trafic inattendues");
  // Une révision du millésime historique ne remplace pas une donnée déjà affichée.
  if(registered.some(s=>s.points.some(p=>p.d===end&&(!samePct(p.v,r.values[s.name])||p.proj||p.forecast))))return false;
  for(const s of registered){
    const old=s.points.find(p=>p.d===end);
    const p={d:end,v:r.values[s.name],src:"Similarweb, relayé par OfficeChai",url,auto_source:TRAFFIC_SOURCE,projection_verified:true,checked_at:stamp,published_at:r.published_at};
    if(old)Object.assign(old,p);else{s.points.push(p);s.points.sort((a,b)=>a.d.localeCompare(b.d));}
  }
  const last=registered.map(s=>s.points.at(-1)?.d).sort().at(-1);
  if(last!==end||chart.period_key&&chart.period_key>r.key)return true;
  const oldKey=chart.period_key||(()=>{const m=/^(.+) (20\d{2})$/.exec(chart.period||"");const i=m?FR.indexOf(m[1]):-1;return i>=0?m[2]+"-"+String(i+1).padStart(2,"0"):null;})();
  if(oldKey&&oldKey>r.key)return true;
  if(oldKey===r.key&&NAMES.some(n=>!samePct(chart.segments?.find(s=>s.label===n)?.pct,r.values[n])))return true;
  Object.assign(chart,{period:FR[+r.key.slice(5)-1]+" "+r.key.slice(0,4),period_key:r.key,segments:[...NAMES.map(n=>({label:n,pct:r.values[n]})),{label:"Autres",pct:Math.round((100-Object.values(r.values).reduce((a,b)=>a+b,0))*100)/100}],source:"Similarweb, relayé par OfficeChai",url,auto:true,auto_source:TRAFFIC_SOURCE,projection_verified:true,checked_at:stamp,published_at:r.published_at});
  delete chart.check_error;curve.url=url;
  return true;
}
function applyVc(x,r,url,stamp){
  const m=/\bT([1-4])\s+(20\d{2})\b/.exec(x.sub||""),oldKey=x.period_key||(m?m[2]+"Q"+m[1]:null);
  if(!oldKey||oldKey>r.key)return false;
  if(oldKey===r.key){
    const p=/([\d]+(?:[,.]\d+)?)\s*%/.exec(x.value||""),s=/([\d]+(?:[,.]\d+)?)\s*Md\$\s+sur\s+([\d]+(?:[,.]\d+)?)\s*Md\$/.exec(x.sub||"");
    if(!p||!s||![p[1],s[1],s[2]].map(v=>Number(v.replace(",","."))).every((v,i)=>samePct(v,[r.pct,r.ai,r.total][i])))return false;
  }
  Object.assign(x,{value:"≈ "+fnum(r.pct)+" % du total mondial",sub:"Environ "+fnum(r.ai)+" Md$ sur "+fnum(r.total)+" Md$ levés par les start-up dans le monde au T"+r.key.slice(-1)+" "+r.key.slice(0,4)+"."+(r.ytd?" Financement total de "+fnum(r.ytd)+" Md$ sur "+(Number(r.key.slice(-1))*3)+" mois.":""),as_of:dateFR(r.published_at),source:"Crunchbase News",url,auto:true,auto_source:VC_SOURCE,projection_verified:true,period_key:r.key,published_at:r.published_at,checked_at:stamp,caveat:"Capital-risque mondial selon la classification de Crunchbase. La part IA dépend de cette définition."});
  delete x.check_error;return true;
}
export function fmtIndicators({stats,...head}){
  return JSON.stringify(head).slice(0,-1)+',\n"stats":[\n'+stats.map(x=>JSON.stringify(x)).join(",\n")+"\n]}\n";
}
export async function collectPublicMarket({series,shares,indicators,http,now=Date.now(),log=()=>{}}){
  const docs={series:structuredClone(series),shares:structuredClone(shares),indicators:structuredClone(indicators)};
  const stamp=new Date(now).toISOString(),summary={traffic:{requests:0,state:"non dû"},vc:{requests:0,state:"non dû"}};
  const read=async(url,kind)=>{summary[kind].requests++;return http(url,{timeout:8000,retries:0,headers:{accept:"text/html"}});};
  const scan=async(kind,previous,seed,max,parse)=>{
    const out=summary[kind];let urls=[];
    try{urls=prospects(await read(kind==="traffic"?TRAFFIC_INDEX:VC_INDEX,kind),kind);}catch(e){out.discovery_error=String(e.message||e).slice(0,120);}
    // Si la recherche WordPress est indisponible, l'index IA public sert de repli.
    // Le plafond de lectures ne change pas : une lecture d'index remplace un article.
    if(kind==="traffic"&&!urls.length){
      try{urls=prospects(await read("https://officechai.com/category/ai/",kind),kind);}catch(e){out.discovery_error=String(e.message||e).slice(0,120);}
      max--;
    }
    // Reserve a slot for the previously linked publication (bootstrap and verification).
    const old=urlFor(previous,kind),fixed=urlFor(seed,kind);
    const list=uniq([...urls.filter(u=>u!==old).slice(0,max-1),fixed,old]).slice(0,max);
    if(old&&!list.includes(old)){list[max-1]=old;}
    const found=[];
    for(const url of uniq(list)){
      try{found.push({r:parse(await read(url,kind),now),url});}
      catch(e){out.last_error=String(e.message||e).slice(0,120);}
    }
    return found.sort((a,b)=>b.r.key.localeCompare(a.r.key));
  };
  const traffic=async()=>{
    const c=docs.series?.curves?.find(x=>x.id==="traffic"),p=docs.shares?.charts?.find(x=>x.id==="traffic_share");
    if(!c||!p||!due(p,now,"traffic"))return;
    p.attempted_at=stamp;
    const found=await scan("traffic",p.url,TRAFFIC_SEED,3,parseTrafficReport),out=summary.traffic;
    let accepted=0;
    for(const {r,url} of found){
      if(found.some(x=>x.r.key===r.key&&!sameValues(x.r.values,r.values)))continue;
      if(applyTraffic(c,p,r,url,stamp))accepted++;
    }
    if(p.checked_at===stamp){out.state="vérifié";out.period=p.period_key;docs.series.updated_at=stamp;}
    else{p.check_error="Aucune publication mensuelle cohérente avec les données affichées";out.state="ancien chiffre conservé";}
    out.accepted=accepted;
  };
  const vc=async()=>{
    const x=docs.indicators?.stats?.find(x=>x.id==="vc_ai");
    if(!x||!due(x,now,"vc"))return;
    x.attempted_at=stamp;
    const found=await scan("vc",x.url,VC_SEED,2,parseVentureReport),out=summary.vc;
    const latest=found[0];
    if(latest&&!found.some(y=>y.r.key===latest.r.key&&["total","pct","ai"].some(k=>y.r[k]!==latest.r[k]))&&applyVc(x,latest.r,latest.url,stamp)){
      out.state="vérifié";out.period=x.period_key;docs.indicators.as_of=dateFR(stamp);
    }else{x.check_error="Aucun rapport trimestriel mondial cohérent";out.state="ancien chiffre conservé";}
  };
  await Promise.all([traffic().catch(e=>{summary.traffic.state=String(e.message||e).slice(0,120);}),vc().catch(e=>{summary.vc.state=String(e.message||e).slice(0,120);})]);
  log("Marché public : "+JSON.stringify(summary));
  return {...docs,summary};
}
