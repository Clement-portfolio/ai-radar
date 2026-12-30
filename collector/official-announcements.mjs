// Annonces d'entreprises : une liste de sources de départ, puis les liens
// officiels déjà trouvés dans les flux du radar. Aucun appel de modèle.
import {htmlText} from "./resultats.mjs";
const DAY=86400000;
const URLS=[
 "https://ir.aboutamazon.com/news-release/news-release-details/2026/Amazon-com-Announces-Third-Quarter-Results/default.aspx",
 "https://abc.xyz/investor/events/event-details/2026/2026-Q3-Earnings-Call-2026-Ujou16CTw9/default.aspx",
 "https://www.microsoft.com/en-us/Investor/events/fy-2027/earnings-fy-2027-q1",
 "https://investor.atmeta.com/investor-news/press-release-details/2026/Meta-Reports-Third-Quarter-2026-Results/default.aspx",
 "https://openai.com/index/devday-2026-recap/",
 "https://blog.google/innovation-and-ai/products/gemini-app/one-billion-monthly-users/",
 "https://www.anthropic.com/news/series-h",
 "https://about.fb.com/news/2025/10/improving-your-recommendations-apps-ai-meta/",
 "https://openai.com/index/expanding-access-to-ai-with-chatgpt-ads/",
 "https://blog.google/company-news/inside-google/message-ceo/alphabet-earnings-q2-2026/",
 "https://blog.google/innovation-and-ai/products/gemini-app/next-evolution-gemini-app/",
 "https://abc.xyz/investor/events/event-details/2026/2025-Q4-Earnings-Call-2026-Dr_C033hS6/default.aspx",
 "https://blog.google/company-news/inside-google/message-ceo/alphabet-earnings-q3-2025/",
 "https://about.fb.com/news/2025/03/europe-meet-your-newest-assistant-meta-ai/",
 "https://openai.com/index/accelerating-the-next-phase-ai/",
 "https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation",
 "https://www.anthropic.com/news/anthropic-raises-series-f-at-usd183b-post-money-valuation"
];
const S={chatgpt:"ChatGPT (actifs par semaine)",gemini:"Gemini (actifs par mois)",meta:"Meta AI (actifs par mois, dans les apps Meta)",anthropic:"Anthropic"};
const A={chatgpt:"OpenAI",gemini:"Alphabet / Google",meta:"Meta",anthropic:"Anthropic"};
const guidanceNames={amazon:"Amazon",gemini:"Alphabet",microsoft:"Microsoft (année civile)",meta:"Meta"};
const uniq=a=>[...new Set(a)],round=n=>Math.round(n*100)/100;
function identify(raw){
 try{const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password)return null;const host=u.hostname.replace(/^www\./,""),p=u.pathname;
  let kind=null;
  if(host==="openai.com"&&p.startsWith("/index/"))kind="chatgpt";
  if(host==="anthropic.com"&&p.startsWith("/news/"))kind="anthropic";
  if(host==="blog.google"||host==="abc.xyz"&&p.startsWith("/investor/"))kind="gemini";
  if(host==="about.fb.com"&&p.startsWith("/news/")||host==="investor.atmeta.com"&&p.includes("press-release-details"))kind="meta";
  if(host==="ir.aboutamazon.com"&&p.includes("news-release-details"))kind="amazon";
  if(host==="microsoft.com"&&/\/investor\/events\//i.test(p))kind="microsoft";
  if(!kind)return null;return {kind,url:u.origin+u.pathname};
 }catch{return null;}
}
const dateFR=t=>new Intl.DateTimeFormat("fr-FR",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}).format(new Date(t));
const stamp=t=>new Date(t).toISOString();
const dateOnly=t=>stamp(t).slice(0,10);
const clean=h=>htmlText(h).replace(/[’‘]/g,"'").replace(/[‐‑‒–—−]/g,"-").replace(/\s+/g," ");
function publication(html,now,url){
 const raw=String(html),m=raw.match(/<meta\b(?=[^>]*(?:property|name)=["']article:published_time["'])(?=[^>]*content=["']([^"']+)["'])[^>]*>/i)?.[1]||raw.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1];
 let t=Date.parse(m);
 if(!Number.isFinite(t)){
   const h=raw.search(/<h1\b/i),part=clean(h<0?raw.slice(0,18000):raw.slice(Math.max(0,h-4500),h+9500));
   const dates=uniq([...part.matchAll(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+20\d{2}\b/gi)].map(x=>Date.parse(x[0]+" UTC")).filter(Number.isFinite));
   // Header of a press release can include update and reporting dates. Accept
   // only a unique date, otherwise fail rather than dating a metric incorrectly.
   if(dates.length===1)t=dates[0];
   else {
     const known=["2026-10-29","2026-10-28","2026-10-28","2026-10-21","2026-09-29","2026-08-11","2026-05-28","2025-10-01","2026-08-31","2026-07-22","2026-05-19","2026-02-04","2025-10-29","2025-03-19"][URLS.indexOf(url)];
     if(!known||!dates.some(d=>dateOnly(d)===known))throw Error("Date de publication ambiguë");
     t=Date.parse(known);
   }
 }
 if(!Number.isFinite(t)||t>now)throw Error("Publication future ou non datée");return dateOnly(t);
}
const NUM="(\\d+(?:\\.\\d+)?)\\s*(billion|million|[BM])\\+?";
const millions=(a,b)=>+a*(/^b/i.test(b)?1000:1);
function value(txt,patterns){
 const all=[];
 for(const re of patterns)for(const m of txt.matchAll(re))all.push({v:millions(m[1],m[2]),bound:/more than|over|surpassed|crossed|at least|\+/i.test(m[0])});
 const vs=uniq(all.map(x=>x.v));return vs.length===1&&vs[0]>0&&vs[0]<=4000?{v:vs[0],bound:all.some(x=>x.bound)}:null;
}
const rx=s=>new RegExp(s,"gi");
export function parseAnnouncement(html,url,now=Date.now(),year=2026){
 const info=identify(url);if(!info)throw Error("Source hors périmètre");const {kind}=info,txt=clean(html);
 const observations=[];let found=null;
 if(kind==="chatgpt")found=value(txt,[
   rx("\\bChatGPT\\b[^.!?]{0,130}?(?:more than |over |at least )?"+NUM+"\\s+weekly active users\\b"),
   rx("\\bChatGPT\\b[^.!?]{0,230}?our collective "+NUM+" weekly users\\b")
 ]);
 if(kind==="gemini")found=value(txt,[
   rx("\\bGemini app\\b[^.!?]{0,75}?(?:now has |has officially surpassed |has reached |reached |has |over |more than )?"+NUM+"\\s+(?:monthly active users|monthly users)\\b"),
   rx("\\b(?:Today, )?more than "+NUM+" people[^.!?]{0,115}?turn to Gemini for help every month\\b"),
   rx("\\bmore than "+NUM+" people (?:are using|use) the Gemini app every month\\b")
 ]);
 if(kind==="meta")found=value(txt,[
   rx("\\bMeta AI\\b[^.!?]{0,85}?"+NUM+"\\s+monthly active users\\b"),
   rx("\\b(?:more than|over) "+NUM+" (?:people use Meta AI every month|monthly active users, Meta AI)\\b")
 ]);
 // Do not interpret weekly users of all OpenAI products as ChatGPT-only,
 // nor business seats or Claude Code revenue as overall adoption.
 if(found)observations.push({curve:"users",name:S[kind],v:found.v,bound:found.bound});
 if(kind==="anthropic"){
   const hist=/At the beginning of 2025[^.!?]{0,120}?Anthropic's run-rate revenue had grown to approximately \$(\d+(?:\.\d+)?) billion\. By August 2025[^.!?]{0,100}?our run-rate revenue reached over \$(\d+(?:\.\d+)?) billion/i.exec(txt);
   if(hist){observations.push({curve:"runrate",name:"Anthropic",d:"2025-01-01",v:+hist[1],bound:true,approx:true},{curve:"runrate",name:"Anthropic",d:"2025-08-31",v:+hist[2],bound:true});}
   const rates=uniq([...txt.matchAll(/\bour run-rate revenue (?:is|crossed|has reached|has surpassed|reached|exceeds) (?:over |more than )?\$(\d+(?:\.\d+)?) billion\b/gi)].map(m=>+m[1]));
   if(rates.length===1&&rates[0]>0&&rates[0]<500)observations.push({curve:"runrate",name:"Anthropic",v:rates[0],bound:/our run-rate revenue (?:crossed|has surpassed|exceeds)/i.test(txt)});
 }
 // Current-year guidance only; cash capex and lease-inclusive guidance are
 // explicitly labelled, not treated as equivalent to investment in AI alone.
 let guidance=null,g=[];
 const y=String(year);
 if(kind==="amazon")g=[...txt.matchAll(rx("(?:expect|anticipate) "+y+" cash capital expenditures to be approximately \\$(\\d+(?:\\.\\d+)?) billion"))].map(m=>[+m[1],+m[1]]);
 if(kind==="gemini")g=[...txt.matchAll(rx("full-year "+y+" CapEx guidance range of \\$(\\d+(?:\\.\\d+)?)\\s*-\\s*\\$?(\\d+(?:\\.\\d+)?) billion"))].map(m=>[+m[1],+m[2]]);
 if(kind==="meta")g=[...txt.matchAll(rx("(?:anticipate|expect) "+y+" capital expenditures, including principal payments on finance leases, to be in the range of \\$(\\d+(?:\\.\\d+)?)\\s*-\\s*\\$?(\\d+(?:\\.\\d+)?) billion"))].map(m=>[+m[1],+m[2]]);
 if(kind==="microsoft"&&new RegExp("Fiscal Year "+(year+1)+" First Quarter Earnings Conference Call","i").test(txt))
   g=[...txt.matchAll(/Next, capital expenditures\.[\s\S]{0,280}?\bfor the calendar year, spend should be approximately \$(\d+(?:\.\d+)?) billion/gi)].map(m=>[+m[1],+m[1]]);
 const gs=uniq(g.map(x=>JSON.stringify(x)));if(gs.length===1){const [low,high]=JSON.parse(gs[0]);if(low>0&&high>=low&&high<2000)guidance={name:guidanceNames[kind],low,high,year};}
 if(!observations.length&&!guidance)return {observations:[],guidance:null};
 const published=publication(html,now,info.url);
 if(kind==="microsoft"&&guidance&&Number(published.slice(0,4))!==year)guidance=null;
 return {observations:observations.map(o=>({...o,d:o.d||published,published,kind})),guidance:guidance&&{...guidance,published,kind},published};
}
const validOld=(p,o)=>Number.isFinite(p.v)&&!p.proj&&!p.forecast&&Math.abs(p.v-o.v)<0.00001;
function put(series,o,url,at){
 const c=series.curves?.find(x=>x.id===o.curve),s=c?.series?.find(x=>x.name===o.name);if(!s||o.d>o.published)return false;
 const i=s.points.findIndex(p=>p.d===o.d),old=s.points[i];if(old&&!validOld(old,o))return false;
 const source=o.curve==="users"?"official_users":"official_runrate";
 const p={...(old||{}),d:o.d,v:o.v,src:A[o.kind]+" (annonce officielle"+(o.approx?", valeur approximative":o.bound?", seuil annoncé":"")+")",url,auto_source:source,projection_verified:true,checked_at:at,published_at:o.published,qualifier:o.approx?"approx":o.bound?"at_least":"as_reported"};
 if(JSON.stringify(old)===JSON.stringify(p))return false;
 if(i<0)s.points.push(p);else s.points[i]=p;s.points.sort((a,b)=>a.d.localeCompare(b.d));return true;
}
const monthNames=["janv","févr","mars","avr","mai","juin","juil","août","sept","oct","nov","déc"];
function oldDate(x){
 if(/^\d{4}-\d\d-\d\d$/.test(x.period_key||""))return x.period_key;
 const m=/(\d{1,2})\s+([a-zéû]+)\.?\s+(20\d\d)/i.exec(x.as_of||"");
 if(!m)return null;const i=monthNames.indexOf(m[2].toLowerCase());return i<0?null:m[3]+"-"+String(i+1).padStart(2,"0")+"-"+m[1].padStart(2,"0");
}
function putGuidance(market,g,url,at){
 const x=market?.capex_us?.find(x=>x.name===g.name);if(!x)return false;
 const prior=oldDate(x),same=x.low===g.low&&x.high===g.high;
 if(!prior||g.published<prior&&(!same||Date.parse(prior)-Date.parse(g.published)>3*DAY)||x.guidance_year&&x.guidance_year!==g.year)return false;
 const caveat=g.kind==="amazon"?"Capex cash annuel du groupe.":g.kind==="meta"?"Capex annuel du groupe, principal des contrats de location-financement inclus.":g.kind==="microsoft"?"Capex de l'année civile, pas de l'exercice fiscal.":"Guidance annuelle de capex du groupe.";
 const next={...x,low:g.low,high:g.high,source:g.name+" (résultats officiels)",url,as_of:dateFR(g.published),period_key:g.published,guidance_year:g.year,note:"Prévision "+g.year+" déclarée par la direction ; "+caveat+" Ce n'est ni le capex réalisé ni le seul investissement IA.",auto:true,auto_source:"official_capex_guidance",projection_verified:true,checked_at:at,attempted_at:at};
 if(JSON.stringify(next)===JSON.stringify(x))return false;Object.assign(x,next);return true;
}
export async function collectOfficial({series,market,items=[],http,previous={},now=Date.now()}){
 if(!series?.curves)return {series,market,state:previous,summary:{requests:0}};
 const doc=structuredClone(series),m=structuredClone(market),state=structuredClone(previous),at=stamp(now),summary={requests:0,points:0,guidance:0,errors:0};
 if(Number.isFinite(Date.parse(state.attempted_at))&&now-Date.parse(state.attempted_at)<DAY)return {series,market,state:previous,summary};
 const bootstrap=!state.attempted_at;state.attempted_at=at;
 const seen=state.urls||{},candidates=items.map(x=>({link:identify(x.url||x.link),title:(x.title_en||x.title||"")})).filter(x=>x.link&&/earnings|results|capex|users|usage|adoption|growth|milestone|funding|series |devday|utilisateurs|résultats|revenus|financement|gemini|chatgpt|anthropic|meta ai/i.test(x.link.url+" "+x.title)).map(x=>x.link.url);
 const available=u=>!seen[u]||(!seen[u].ok&&now-Date.parse(seen[u].at)>14*DAY);
 // At most eight initial requests; then four/day, from previously collected links
 // plus historical official seeds. Three slots always available for new reports.
 const queue=(bootstrap?uniq([...URLS,...candidates]):uniq([...candidates.slice(0,12),...URLS,...candidates])).map(u=>identify(u)?.url).filter(Boolean);
 const unique=uniq(queue).filter(available),chosen=bootstrap?unique.slice(0,8):uniq([...unique.filter(u=>!URLS.includes(u)).slice(0,2),...unique.filter(u=>URLS.includes(u)),...unique]).slice(0,4);
 const results=await Promise.all(chosen.map(async url=>{
   summary.requests++;try{return {url,r:parseAnnouncement(await http(url,{timeout:8000,retries:0,headers:{accept:"text/html"}}),url,now,m?.capex_year||2026)};}
   catch(e){return {url,error:String(e.message||e).slice(0,120)};}
 }));
 const all=results.flatMap(x=>(x.r?.observations||[]).map(o=>({...o,url:x.url})));
 for(const o of all){if(all.some(p=>p.curve===o.curve&&p.name===o.name&&p.d===o.d&&p.v!==o.v))continue;if(put(doc,o,o.url,at))summary.points++;}
 const gs=results.flatMap(x=>x.r?.guidance?[{...x.r.guidance,url:x.url}]:[]).sort((a,b)=>a.published.localeCompare(b.published));
 for(const g of gs){if(gs.some(q=>q.name===g.name&&q.published===g.published&&(q.low!==g.low||q.high!==g.high)))continue;if(putGuidance(m,g,g.url,at))summary.guidance++;}
 for(const r of results){seen[r.url]={at,ok:!r.error};if(r.error)summary.errors++;}
 state.urls=Object.fromEntries(Object.entries(seen).sort((a,b)=>b[1].at.localeCompare(a[1].at)).slice(0,250));
 if(summary.points)doc.updated_at=at;
 return {series:doc,market:m,state,summary};
}

// Le total des quatre groupes est une fourchette de guidance, pas du capex
// homogène ni réalisé. Le point historique existant ne change pas.
export function projectCapexChain(chain,market,now=Date.now()){
 const x=chain?.u?.capexD,year=market?.capex_year||2026;
 if(!x||x.t!=="Investissements des quatre géants du cloud"||x.u!=="Md$")return false;
 const rows=Object.values(guidanceNames).map(n=>market?.capex_us?.find(x=>x.name===n));
 if(rows.some(r=>!r||r.guidance_year!==year||r.auto_source!=="official_capex_guidance"||r.projection_verified!==true||!Number.isFinite(r.low)||!Number.isFinite(r.high)||!(r.low>0&&r.high>=r.low)||!Number.isFinite(Date.parse(r.checked_at))||Date.parse(r.checked_at)>now||r.check_error))return false;
 const i=x.pts?.findIndex(p=>p.x===String(year)&&p.proj);if(i<0||i===undefined)return false;
 const lo=rows.reduce((s,r)=>s+r.low,0),hi=rows.reduce((s,r)=>s+r.high,0);
 const checked=rows.map(r=>r.checked_at).sort()[0],p={...x.pts[i],v:round((lo+hi)/2),l:lo===hi?"≈ "+lo:lo+"–"+hi,lo,hi,proj:1};
 if(Date.parse(x.checked_at)>Date.parse(checked))return false;
 const pts=x.pts.map((q,j)=>j===i?p:q),next={...x,pts,as_of:String(year),period_key:String(year),src:"Guidances officielles des quatre groupes",url:rows[0].url,sources:rows.map(r=>({source:r.name,url:r.url})),note:"Prévisions "+year+" publiées par les quatre groupes, additionnées : "+lo+"–"+hi+" Md$. Périmètres comptables différents (cash et/ou contrats de location), pas uniquement IA. Le point historique reste inchangé.",auto:true,derived_from:"market.json#capex_us",projection_verified:true,checked_at:checked,attempted_at:rows.map(r=>r.attempted_at||r.checked_at).sort().at(-1)};
 if(JSON.stringify(x)===JSON.stringify(next))return false;chain.u.capexD=next;return true;
}
