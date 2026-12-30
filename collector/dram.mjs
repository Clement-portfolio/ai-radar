// Revenus DRAM totaux (HBM comprise), jamais les seules ventes HBM ou les revenus entiers des sociétés.
import { parseList, releaseTitle } from "./shares.mjs";
const DAY=86400000;
const LIST="https://www.trendforce.com/presscenter/news/Semiconductors";
// Communiqué identifié lors de la migration. Les trimestres suivants sont recherchés dans la liste officielle.
const SEED={"2026Q3":"https://www.trendforce.com/presscenter/news/20261201-13333.html"};
const NAMES=["Samsung","SK Hynix","Micron"];
const strip=s=>String(s).replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&rsquo;|&#8217;/gi,"’").replace(/\s+/g," ").trim();
const quarterShort=k=>"T"+k[5]+" "+k.slice(2,4);
const keyOf=(y,q)=>y+"Q"+q;
const nextKey=k=>+k[5]===4?keyOf(+k.slice(0,4)+1,1):keyOf(+k.slice(0,4),+k[5]+1);
const qEnd=k=>Date.UTC(+k.slice(0,4),+k[5]*3,0);
const previousKey=x=>{const m=/^T([1-4]) (\d{2})$/.exec(x||"");return m?keyOf(2000+ +m[2],+m[1]):null;};
const nameRe=n=>new RegExp("\\b"+n.replace(" ","\\s+")+"\\b","i");
const money=/(?:US)?\$\s*(\d+(?:\.\d+)?)\s*billion\b/gi;
const share=/(?:(?:its|the company's)\s+)?market share[^.%]{0,45}?\b(?:to|of|at)\s*(\d+(?:\.\d+)?)\s*%/gi;
const unique=a=>[...new Set(a)];
export function parseDramRelease(html,expected) {
  const title=releaseTitle(html,t=>/\bGlobal DRAM Industry Revenue\b/i.test(t)&&/\b(?:[1-4]Q\d{2}|Q[1-4]\s+20\d{2})\b/i.test(t));
  const m=title.match(/\b([1-4])Q(\d{2})\b/i),alt=title.match(/\bQ([1-4])\s+(20\d{2})\b/i);
  if((m?keyOf(2000+ +m[2],+m[1]):alt?keyOf(+alt[2],+alt[1]):null)!==expected)throw Error("Titre ou trimestre DRAM incompatible");
  const paragraphs=[...String(html).matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>strip(m[1]));
  const totals=unique(paragraphs.filter(p=>/\bglobal DRAM industry revenue\b/i.test(p)).flatMap(p=>[...p.matchAll(money)].map(m=>+m[1])));
  if(totals.length!==1||totals[0]<=0)throw Error("Total DRAM ambigu");
  const total=totals[0],values={},shares={};
  for(const p of paragraphs){
    let context=null;
    for(const sentence of p.split(/(?<=[a-z0-9%)])\.\s+(?=[A-Z])/)){
      const names=NAMES.filter(n=>nameRe(n).test(sentence));
      if(names.length)context=names.length===1?names[0]:null;
      else if(/\b(?:Nanya|Winbond|PSMC|CXMT)\b/i.test(sentence))context=null;
      if(!context)continue;
      const v=/\brevenue\b/i.test(sentence)?unique([...sentence.matchAll(money)].map(m=>+m[1])):[];
      const s=unique([...sentence.matchAll(share)].map(m=>+m[1]));
      if(v.length>1||s.length>1)throw Error("Valeur DRAM ambiguë : "+context);
      if(v.length){if(values[context]!=null&&values[context]!==v[0])throw Error("CA contradictoire");values[context]=v[0];}
      if(s.length){if(shares[context]!=null&&shares[context]!==s[0])throw Error("Part contradictoire");shares[context]=s[0];}
    }
  }
  if(!NAMES.every(n=>values[n]>0&&shares[n]>0&&shares[n]<100))throw Error("CA ou part DRAM manquant");
  if(NAMES.some(n=>Math.abs(100*values[n]/total-shares[n])>0.6)||NAMES.reduce((s,n)=>s+values[n],0)>=total)throw Error("CA et parts DRAM incompatibles");
  return {key:expected,total,values,shares};
}
const frDate=u=>{const d=u.match(/\/(\d{4})(\d{2})(\d{2})-/);return d?new Date(Date.UTC(+d[1],+d[2]-1,+d[3])).toLocaleDateString("fr-FR",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}):null;};
const get=async(url,fetchImpl)=>{const res=await fetchImpl(url,{headers:{"user-agent":"Mozilla/5.0 (compatible; AIRadar/1.0)","accept":"text/html"},signal:AbortSignal.timeout(15000),redirect:"follow"});if(!res.ok)throw Error("HTTP "+res.status);return res.text();};
export function applyDram(chain,reading,url,now) {
  const f=chain?.fm?.hbm,c=f?.chart;
  if(!c||c.t!=="Chiffre d'affaires DRAM trimestriel"||c.u!=="Md$ par trimestre (DRAM, HBM comprise)"||c.ser.map(x=>x.n).sort().join("|")!==[...NAMES].sort().join("|"))throw Error("Graphique DRAM incompatible");
  const old=previousKey(c.x.at(-1));
  if(!old||nextKey(old)!==reading.key||qEnd(reading.key)>now)throw Error("Trimestre non consécutif ou futur");
  if(c.ser.some(s=>!(reading.values[s.n]>0)||reading.values[s.n]/s.v.at(-1)<0.3||reading.values[s.n]/s.v.at(-1)>3))throw Error("Variation de CA DRAM hors bornes");
  const date=frDate(url);if(!date)throw Error("Date du communiqué absente");
  const asOf="T"+reading.key[5]+" "+reading.key.slice(0,4);
  const at=new Date(now).toISOString(),sum=NAMES.reduce((s,n)=>s+reading.values[n],0),other=+(reading.total-sum).toFixed(2);
  c.x=[...c.x.slice(1),quarterShort(reading.key)];
  for(const s of c.ser){s.v=[...s.v.slice(1),reading.values[s.n]];s.hol=(s.hol||[]).map(i=>i-1).filter(i=>i>=0);}
  const meta={source:"TrendForce",period_key:reading.key,period:asOf,url,checked_at:at,attempted_at:at,shares:reading.shares,total_approx:reading.total};
  c.as_of=date;c.auto_source="trendforce_dram";c.checked_at=at;c.attempted_at=at;c.dram_observation=meta;delete c.check_error;
  c.srcs=[["TrendForce "+asOf,url],...(c.srcs||[]).filter(x=>x[1]!==url)];
  c.note="Revenus trimestriels DRAM (HBM comprise) publiés par TrendForce. Les points creux sont calculés à partir des variations publiées ou arrondis. Les parts HBM seules proviennent de Counterpoint.";
  c.oth=(c.oth||[]).filter(x=>!/^HBM seule/i.test(x.l||""));
  f.pie={...f.pie,t:"Chiffre d'affaires DRAM par fabricant",m:asOf+" · ≈ "+String(reading.total).replace(".",",")+" Md$ pour le marché DRAM",items:[...NAMES.map(n=>({n,v:reading.values[n]})),{n:"Autres (approx.)",v:other}],as_of:date,src:"TrendForce (classement DRAM, "+asOf+")",u:url,note:"DRAM entière, HBM comprise. Total publié arrondi : les autres sont calculés par différence et approximatifs. Les parts HBM seules sont distinctes.",auto_source:"trendforce_dram",checked_at:at,attempted_at:at};
  return meta;
}
export async function collectDram({chain,fetchImpl=fetch,now=Date.now(),maxPages=6}) {
  const c=chain?.fm?.hbm?.chart;
  if(!c||c.t!=="Chiffre d'affaires DRAM trimestriel"||!Array.isArray(c.x))return {changed:false,reason:"pas de graphique DRAM"};
  const old=previousKey(c.x.at(-1));if(!old)return {changed:false,reason:"trimestre absent"};
  const wanted=nextKey(old);
  if(qEnd(wanted)+55*DAY>now)return {changed:false,reason:"publication suivante non attendue"};
  if(Number.isFinite(Date.parse(c.attempted_at))&&now-Date.parse(c.attempted_at)<DAY)return {changed:false,reason:"contrôlé récemment"};
  c.attempted_at=new Date(now).toISOString();
  try{
    let url=SEED[wanted];
    if(!url){
      for(let p=1;p<=maxPages&&!url;p++){
        const list=parseList(await get(p===1?LIST:LIST+"?page="+p,fetchImpl));
        const match=list.find(x=>/^Global DRAM Industry Revenue\b/i.test(x.title)&&x.title.includes(wanted[5]+"Q"+wanted.slice(2,4))&&/^https:\/\/www\.trendforce\.com\/presscenter\/news\/\d{8}-\d+\.html$/.test(x.url));
        if(match)url=match.url;
      }
    }
    if(!url)throw Error("Communiqué DRAM attendu non trouvé");
    const reading=parseDramRelease(await get(url,fetchImpl),wanted);
    applyDram(chain,reading,url,now);
    return {changed:true,period:wanted,reason:"ok"};
  }catch(e){c.check_error=String(e.message||e).slice(0,160);if(chain.fm.hbm.pie)chain.fm.hbm.pie.check_error=c.check_error;return {changed:true,reason:c.check_error,failed:true};}
}
