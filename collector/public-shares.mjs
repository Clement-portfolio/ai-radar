// Collecte groupée des parts publiques, sans clé API ni modèle. Deux lectures max
// par fenêtre. Les calculs dérivés ne font aucune requête réseau.
import {htmlText} from "./resultats.mjs";
import {parseTables} from "./shares.mjs";
import {MAPPING} from "./market-reports.mjs";
const DAY=86400000, OR="https://openrouter.ai/rankings", menlo=y=>"https://menlovc.com/perspective/"+y+"-the-state-of-enterprise-ai/";
const round=x=>Math.round(x*100)/100;
const date=x=>typeof x==="string"&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x));
const iso=t=>new Date(t).toISOString();
const fr=t=>new Intl.DateTimeFormat("fr-FR",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}).format(new Date(t));
const complete=(xs,tol=1)=>xs.length>1&&xs.every(x=>Number.isFinite(x.pct)&&x.pct>=0&&x.pct<=100)&&Math.abs(xs.reduce((s,x)=>s+x.pct,0)-100)<=tol&&new Set(xs.map(x=>x.label)).size===xs.length;
const segments=(xs,other="Autres")=>[...xs,{label:other,pct:round(100-xs.reduce((s,x)=>s+x.pct,0))}];
const china=new Set(["deepseek","qwen","z.ai","tencent","moonshotai","minimax","baidu","bytedance","stepfun","01.ai"]),us=new Set(["openai","google","anthropic","meta","nvidia","xai","microsoft","amazon"]);
const norm=s=>String(s).trim().toLowerCase();
export function parseOpenRouter(html,now){
  const text=htmlText(html);
  const periods=[...new Set([...text.matchAll(/Share of text requests made on OpenRouter in the week beginning ([A-Za-z]{3,9} \d{1,2}, 20\d{2})/gi)].map(x=>Date.parse(x[1]+" UTC")))];
  if(periods.length!==1||!Number.isFinite(periods[0])||periods[0]+7*DAY>now||now-periods[0]>35*DAY||new Date(periods[0]).getUTCDay()!==1)throw Error("Semaine complète non identifiable");
  const tables=parseTables(html).filter(t=>t.header.map(norm).join("|")==="rank|author|share of requests|change in requests");
  if(tables.length!==1)throw Error("Tableau des parts de requêtes absent ou ambigu");
  const rows=tables[0].rows.map(r=>{
    const m=/^(\d+(?:\.\d+)?)\s*%$/.exec(r[2]||"");
    if(!r[1]||!m)throw Error("Ligne OpenRouter invalide");
    return {label:r[1].trim(),pct:+m[1],other:/^(all )?other(s| authors)?$/i.test(r[1].trim())};
  });
  if(!complete(rows)||rows.filter(x=>x.other).length!==1||rows.filter(x=>!x.other).length<5)throw Error("Distribution OpenRouter incomplète");
  const named=rows.filter(x=>!x.other).sort((a,b)=>b.pct-a.pct);
  const top=segments(named.slice(0,5).map(({label,pct})=>({label,pct})));
  const cn=round(named.filter(x=>china.has(norm(x.label))).reduce((s,x)=>s+x.pct,0));
  const usa=round(named.filter(x=>us.has(norm(x.label))).reduce((s,x)=>s+x.pct,0));
  const geography=segments([{label:"Chine",pct:cn},{label:"États-Unis",pct:usa}],"Autres ou non détaillés");
  if(!complete(top,.01)||!complete(geography,.01))throw Error("Agrégation hors limites");
  return {key:iso(periods[0]).slice(0,10),top,geography};
}
export function parseMenlo(html,year,now){
  const title=htmlText(String(html).match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i)?.[0]||"");
  if(!new RegExp("^"+year+"\\s*:\\s*The State of Enterprise AI$","i").test(title))throw Error("Rapport annuel Menlo non identifié");
  if(year>new Date(now).getUTCFullYear())throw Error("Rapport futur");
  const txt=htmlText(html).replace(/[’‘]/g,"'");
  // Les chiffres proviennent du même paragraphe de synthèse, pas de la
  // comparaison des dépenses totales avec les seuls achats d'API.
  const matches=[...txt.matchAll(/Anthropic's share of enterprise API spend increased from \d+(?:\.\d+)?% to (\d+(?:\.\d+)?)%, OpenAI's from \d+(?:\.\d+)?% to (\d+(?:\.\d+)?)%, while Google's (?:fell|rose|increased) from \d+(?:\.\d+)?% to (\d+(?:\.\d+)?)%\.\s*Open-source (?:remains|accounts for|represents) (\d+(?:\.\d+)?)% of spend despite (\d+(?:\.\d+)?)% of usage/gi)];
  if(matches.length!==1)throw Error("Chiffres Menlo de même périmètre non trouvés");
  const [,a,b,c,op,usage]=matches[0].map((x,i)=>i?+x:x);
  const api=segments([{label:"Claude",pct:a},{label:"ChatGPT",pct:b},{label:"Gemini",pct:c}]);
  const open=segments([{label:"Poids ouverts",pct:op}],"Poids fermés");
  if(!complete(api,.01)||!complete(open,.01)||usage<0||usage>100)throw Error("Parts Menlo incompatibles");
  return {key:String(year),api,open,usage};
}
const due=(x,now,days)=>!x?.attempted_at||!Number.isFinite(Date.parse(x.attempted_at))||now-Date.parse(x.attempted_at)>=days*DAY;
const oldWeek=x=>x.period_key||(()=>{const m=/semaine du (\d{1,2}) (janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)\.? (20\d\d)/i.exec(x.period||"");if(!m)return null;return m[3]+"-"+String(["janv","févr","mars","avr","mai","juin","juil","août","sept","oct","nov","déc"].indexOf(m[2].toLowerCase())+1).padStart(2,"0")+"-"+m[1].padStart(2,"0");})();
const oldYear=x=>x.period_key||/20\d\d/.exec(x.period||"")?.[0];
function apply(x,values,key,period,source,url,origin,at,caveat,previous){
  if(!previous||key<previous)throw Error("Publication antérieure / période inconnue");
  if(key===previous&&!x.auto&&x.segments.some(s=>{const v=values.find(q=>q.label===s.label);return v&&Math.abs(v.pct-s.pct)>0.6;}))throw Error("Écart historique");
  Object.assign(x,{segments:values,period_key:key,period,source,url,auto:true,auto_source:origin,projection_verified:true,checked_at:at,attempted_at:at,caveat});
  delete x.check_error;
}
export async function collectExtraShares({shares,http,now=Date.now()}){
  if(!shares?.charts)return {doc:shares,summary:{}};
  const doc=structuredClone(shares),at=iso(now),by=id=>doc.charts.find(x=>x.id===id),summary={requests:0};
  async function run(ids,days,work){
    const items=ids.map(by);if(items.some(x=>!x)||!due(items[0],now,days))return;
    items.forEach(x=>x.attempted_at=at);
    try{const changes=await work(items.map(x=>structuredClone(x)));items.forEach((x,i)=>{Object.assign(x,changes[i]);delete x.check_error;});summary[ids[0]]="vérifié";}
    catch(e){items.forEach(x=>x.check_error=String(e.message||e).slice(0,160));summary[ids[0]]="ancien chiffre conservé";}
  }
  const read=async u=>{summary.requests++;return http(u,{timeout:8000,retries:0,headers:{accept:"text/html"}});};
  await Promise.all([
    run(["dev_requests","origin_requests"],1,async xs=>{
      const r=parseOpenRouter(await read(OR),now),period="semaine du "+fr(r.key);
      apply(xs[0],r.top,r.key,period,"OpenRouter",OR,"openrouter_requests",at,"Cinq principaux éditeurs de la semaine complète ; Autres = solde. Requêtes de texte via OpenRouter, pas les tokens ni le marché mondial.",oldWeek(xs[0]));
      apply(xs[1],r.geography,r.key,period,"OpenRouter",OR,"openrouter_requests",at,"Regroupement des éditeurs nommés dont le pays est connu. Les éditeurs non détaillés et les autres pays restent ensemble ; les parts chinoise et américaine sont donc des minima. Requêtes de texte via OpenRouter seulement.",oldWeek(xs[1]));
      return xs;
    }),
    run(["api","open_spend"],new Date(now).getUTCMonth()>=9?7:30,async xs=>{
      const calendar=new Date(now).getUTCFullYear(),previous=Number(oldYear(xs[0])),year=new Date(now).getUTCMonth()>=9?calendar:previous;
      if(!Number.isInteger(year)||year<2025)throw Error("Année Menlo invalide");
      // Une lecture de la nouvelle édition ; en attente de sa sortie, ancienne valeur conservée.
      const r=parseMenlo(await read(menlo(year)),year,now),period=oldYear(xs[0])===r.key?xs[0].period:r.key+" (rapport annuel)";
      const caveat="Enquête Menlo auprès d'entreprises américaines, pas le marché mondial. Menlo est investisseur d'Anthropic ; confiance moyenne.";
      apply(xs[0],r.api,r.key,period,"Menlo Ventures",menlo(year),"menlo_enterprise",at,caveat+" Dépenses d'API LLM ; Autres = solde.",oldYear(xs[0]));
      apply(xs[1],r.open,r.key,period,"Menlo Ventures",menlo(year),"menlo_enterprise",at,caveat+" Part des dépenses des modèles ouverts ; part déclarée des usages : "+r.usage+" %. Fermés = solde.",oldYear(xs[1]));
      return xs;
    })
  ]);
  return {doc,summary};
}
// Camembert calculé sur les dernières observations SEC validées de chaque vendeur,
// sans remplacer une observation éditoriale plus récente non encore confirmée.
export function projectBacklog(shares,series,now=Date.now()){
  const x=shares?.charts?.find(c=>c.id==="backlog"),c=series?.curves?.find(s=>s.id==="backlog");
  if(!x||!c||c.unit!=="milliards de dollars de revenus futurs contractés")return false;
  const names={"Microsoft (carnet commercial)":"Microsoft","Oracle (RPO)":"Oracle","AWS (Amazon)":"Amazon (AWS)","Google Cloud":"Google Cloud","CoreWeave":"CoreWeave"};
  const rows=[];
  for(const [metric,[id,name]] of Object.entries(MAPPING)){
    if(id!=="backlog")continue;
    const s=c.series.find(y=>y.name===name),p=[...(s?.points||[])].sort((a,b)=>b.d.localeCompare(a.d))[0];
    if(!p||p.auto_source!=="sec_market_report_"+metric||p.projection_verified!==true||p.check_error||p.proj||p.forecast||!(p.v>0)||!date(p.d)||Date.parse(p.d)>now||!Number.isFinite(Date.parse(p.checked_at))||Date.parse(p.checked_at)>now||!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//.test(p.url||""))return false;
    rows.push({...p,label:names[name]});
  }
  if(rows.length!==5||rows.some(r=>!r.label)||new Set(rows.map(r=>r.label)).size!==5)return false;
  const end=rows.map(r=>r.d).sort(),checked=rows.map(r=>r.checked_at).sort()[0];
  if(date(x.period_key)&&x.period_key>end[4]||Date.parse(x.checked_at)>Date.parse(checked)||Date.parse(end[4])-Date.parse(end[0])>140*DAY)return false;
  const total=rows.reduce((s,r)=>s+r.v,0),ordered=rows.sort((a,b)=>b.v-a.v);
  const values=ordered.map(r=>({label:r.label,pct:round(r.v/total*100)}));
  if(!complete(values,.1))return false;
  const next={...x,segments:values,period:"Relevés de "+fr(end[0])+" au "+fr(end[4]),period_key:end[4],source:"Dépôts de résultats SEC",url:ordered[0].url,sources:ordered.map(r=>({source:r.label,url:r.url})),auto:true,auto_source:"sec_backlog_projection",projection_verified:true,checked_at:checked,attempted_at:rows.map(r=>r.attempted_at||r.checked_at).sort().at(-1),caveat:"Parts calculées sur les cinq vendeurs suivis : "+ordered.map(r=>r.label+" "+r.v+" Md$").join(" ; ")+". Dates et définitions différentes (Microsoft : carnet commercial ; Oracle : RPO). Ce ne sont pas des parts du marché mondial ni des revenus garantis."};
  delete next.check_error;if(JSON.stringify(next)===JSON.stringify(x))return false;Object.assign(x,next);delete x.check_error;return true;
}
export function projectMenloChain(chain,shares,now=Date.now()){
  const pie=chain?.fm?.models?.pie,x=shares?.charts?.find(c=>c.id==="api");
  if(!pie||pie.t!=="Dépenses d'API de modèles des entreprises américaines"||!x||x.auto_source!=="menlo_enterprise"||x.projection_verified!==true||x.check_error||!complete(x.segments,.01)||!Number.isFinite(Date.parse(x.checked_at))||Date.parse(x.checked_at)>now||Date.parse(pie.checked_at)>Date.parse(x.checked_at))return false;
  const next={...pie,items:x.segments.map(s=>({n:s.label,v:s.pct})),m:x.period+" · parts des dépenses (enquête)",as_of:x.period,period_key:x.period_key,src:x.source,u:x.url,note:x.caveat,auto:true,derived_from:"shares.json#api",projection_verified:true,checked_at:x.checked_at,attempted_at:x.attempted_at};
  delete next.check_error;if(JSON.stringify(next)===JSON.stringify(pie))return false;chain.fm.models.pie=next;return true;
}
