import { MAPPING } from "../market-reports.mjs";
// Adaptateurs spécialisés des données déjà produites par les collecteurs du radar.
import {isIndustrialObservation} from "../industrial.mjs";
import {validAnnualFabProfile} from "../site-verified.mjs";
// Ne convertit jamais un libellé approximatif en nombre, ni une prévision en observation.
export const INPUTS = ["fabs","dc-extra","datacenters","shares","series","chain","chain-espace","market","layers","indicators","sec","marche-live","espace-live"];
const list = (x) => Array.isArray(x) ? x : [];
const entries = (x) => Object.entries(x || {});
const http = (x) => typeof x === "string" && /^https?:\/\//i.test(x) ? x : null;
const iso = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}T/.test(x) && Number.isFinite(Date.parse(x)) ? x : null;
const str = (x) => typeof x === "string" && x.trim() ? x : null;
const pick = (x, names) => Object.fromEntries(names.filter(k => x[k] !== undefined).map(k => [k,x[k]]));
const key = (x) => encodeURIComponent(String(x));
const source = (x, fallback = {}) => {
  const src = x.src && typeof x.src === "object" ? x.src : {};
  const name = str(x.source) || str(x.src) || str(src.t) || str(x.t) || str(x.source?.name) || str(fallback.name);
  const url = http(x.url) || http(x.u) || http(src.u) || http(x.source?.url) || http(fallback.url);
  return {name, url};
};
const sources = (x, fallback) => {
  const a = [source(x, fallback), ...list(x.sources).map(s => source(s)), ...list(x.links).map(s => source(s)), ...list(x.srcs).map(s => Array.isArray(s) ? {name:str(s[0]),url:http(s[1])} : source(s))];
  return a.filter(s => s.name || s.url).filter((s,i,all) => all.findIndex(t => t.name===s.name && t.url===s.url)===i);
};
const chartMode = (id, f) => (f.chart?.auto_source==="trendforce_dram" || f.chart?.auto || (id==="opt" && f.chart?.t==="Chiffre d\u0027affaires trimestriel (société entière)" && f.chart.ser?.map(s=>s.n).sort().join("|")==="Coherent|Lumentum")) ? "auto" : "manual";
const autoMode = x => x.auto === true ? "auto" : x.mode === "semi" ? "semi" : "manual";

export function normalize(docs) {
  const records = [];
  function add(file, path, id, domain, type, subject, value, meta = {}, mode = "manual", unit = null, period = null, fallback = {}) {
    if (value === undefined || value === null) return;
    const src = sources(meta, fallback);
    records.push({
      id: file + ":" + id, domain, type, subject: String(subject), value, unit: str(unit),
      period: str(period) || str(meta.period_key) || str(meta.period) || str(meta.as_of) || str(meta.end) || null,
      sources: src, confidence: str(meta.confidence), caveat: str(meta.caveat) || str(meta.note),
      automation: mode,
      checked_at: iso(meta.checked_at) || iso(meta.fetched_at),
      attempted_at: iso(meta.attempted_at),
      ...(meta.check_error ? {check_error:String(meta.check_error).slice(0,200)} : {}),
      origin: {file: file + ".json", pointer: path},
      // La présence d'une URL n'est pas une validation de la valeur.
      evidence: src.some(s=>s.url) ? "source_link" : "no_source_link"
    });
  }
  // Cartographie : ne pas fusionner les sites Epoch et les compléments non exhaustifs.
  for (const [file,field,mode] of [["fabs","fabs","manual"],["dc-extra","sites","manual"],["datacenters","sites","auto"]]) {
    const d=docs[file]; if (!Array.isArray(d[field])) throw new Error(file + ": liste manquante");
    d[field].forEach((x,i) => {
      const fallback = d.source || {};
      add(file,"/"+field+"/"+i,key(x.id),file === "fabs" ? "fabs" : "datacenters","site",x.name,
        pick(x,["id","name","co","owner","owner_conf","users","project","country","cc","kind","status","mw","h100e","cost_bn","chips","lat","lon","prec","next","peak","fr","en"]),
        file==="datacenters"&&d.source?.name==="Epoch AI — Frontier Data Centers" ? {...x,checked_at:d.checked_at||d.generated_at,attempted_at:d.attempted_at,check_error:d.check_error,sources:[{source:d.source.name,url:d.source.url}],caveat:"Date de lecture de la base Epoch ; ne valide pas séparément ses estimations ni les coordonnées."}:x,mode,null,x.as_of || d.as_of,fallback);
      // Les champs vérifiés sont distincts du contenu éditorial de la fiche.
      // Aucun changement du mode de la fiche composite : elle reste éditoriale. Une preuve de
      // statut ou de capacité ne valide pas les coordonnées, les textes ou la capacité historique.
      if(file!=="datacenters")for(const [metric,v] of Object.entries(x.industrial_observations||{}))if(isIndustrialObservation(v,metric))add(file,"/"+field+"/"+i+"/industrial_observations/"+metric,key(x.id)+"/industrial/"+metric,file==="fabs"?"fabs":"datacenters","industrial_"+metric,x.name,v.value,v,"auto",metric==="announced_power_mw"?"MW":metric==="wafer_capacity_wpm"?"wafers/month":null,v.period);
      if(file==="dc-extra"&&Number.isFinite(x.capacity_check?.value))add(file,"/"+field+"/"+i+"/capacity_check",key(x.id)+"/capacity","datacenters","site_power_capacity",x.name,x.capacity_check.value,x.capacity_check,"auto","MW",null);
      if(file==="fabs"&&validAnnualFabProfile(x.annual_fab_profile,x.id))add(file,"/"+field+"/"+i+"/annual_fab_profile",key(x.id)+"/annual-profile","fabs","annual_fab_profile",x.name,x.annual_fab_profile.value,x.annual_fab_profile,"auto",null,x.annual_fab_profile.period);
      if(file==="fabs"&&x.operation_check?.value===true)add(file,"/"+field+"/"+i+"/operation_check",key(x.id)+"/operation","fabs","listed_operating_fab",x.name,true,x.operation_check,"auto",null,null);
    });
  }
  // Parts : conserver l'unité et la métrique (dollars, trafic, compute, etc.).
  for (const [file,field] of [["shares","charts"],["series","pies"]]) {
    const d=docs[file]; if (!Array.isArray(d[field])) throw new Error(file + ": " + field + " manquant");
    d[field].forEach((x,i)=>add(file,"/"+field+"/"+i,key(x.id),"market_shares","distribution",x.title,{metric:x.metric,segments:x.segments},x,autoMode(x),"%"));
  }
  // Séries : une observation par entité et période, projections conservées comme telles.
  const sd=docs.series; if(!Array.isArray(sd.curves)) throw new Error("series: courbes manquantes");
  sd.curves.forEach((c,i)=>list(c.series).forEach((s,j)=>list(s.points).forEach((p,k)=>{
    add("series","/curves/"+i+"/series/"+j+"/points/"+k,[key(c.id),key(s.name),key(p.d),key(p.name||"")].join("/"),"market","series_point",s.name,
      {...pick(p,["v","proj","forecast","name","lo","hi","low","high"]),metric:c.title,series_id:c.id,series_mode:c.mode||null,kind:c.kind||null,nature:c.id==="capex_proj"?(p.d<="2025-12-31"?"estimate":"projection"):c.id==="dc_power"?(p.d<="2025-12-31"?"estimate":"projection"):p.proj||p.forecast?"projection":"as_reported"}, {...c,...p,source:p.auto_source?p.src||p.source||c.source:c.source,as_of:null},p.projection_verified===true&&((c.id==="users"&&p.auto_source==="official_users"&&["ChatGPT (actifs par semaine)","Gemini (actifs par mois)","Meta AI (actifs par mois, dans les apps Meta)"].includes(s.name)&&!p.proj&&!p.forecast)||(c.id==="runrate"&&s.name==="Anthropic"&&p.auto_source==="official_runrate"&&!p.proj&&!p.forecast)||(c.id==="traffic"&&["ChatGPT","Gemini","Claude"].includes(s.name)&&p.auto_source==="similarweb_officechai_monthly"&&!p.proj&&!p.forecast)||(c.id==="cloud_growth"&&["sec_segment_yoy","sec_coreweave_yoy"].includes(p.auto_source))||Object.entries(MAPPING).some(([metric,[curve,name]])=>p.auto_source==="sec_market_report_"+metric&&c.id===curve&&s.name===name))?"auto":autoMode(c),c.unit,p.d,source(c));
  })));
  // Chaînes IA et Espace : chiffres sourcés, distributions et graphiques.
  for (const file of ["chain","chain-espace"]) {
    const d=docs[file], domain=file==="chain"?"ai_chain":"space_chain";
    if (!Array.isArray(d.blocks) || !d.fm) throw new Error(file+": structure manquante");
    d.blocks.forEach((b,i)=>list(b.subs).forEach((s,j)=>list(s.figs).forEach((f,k)=>{
      add(file,"/blocks/"+i+"/subs/"+j+"/figs/"+k,[key(b.id),key(s.name),"figure",k].join("/"),domain,"figure",s.name,{label:f.l,value:f.v},f, f.auto===true&&((file==="chain"&&b.id==="energie"&&s.name==="Turbines à gaz"&&k===0&&f.derived_from==="sec#ge-gas"&&f.projection_verified===true)||(file==="chain-espace"&&b.id==="sol"&&s.name==="Stations sol en service"&&k===0&&f.derived_from==="official#ksat-network"&&f.projection_verified===true)||(file==="chain"&&b.id==="memoire"&&f.derived_from==="shares.json#hbm")||(file==="chain"&&b.id==="memoire"&&f.derived_from==="shares.json#dram")||(file==="chain"&&b.id==="datacenter"&&f.derived_from==="segments.json#SpaceX")||(file==="chain"&&b.id==="fabrication"&&f.derived_from==="quarter-report#tsmc")||(file==="chain-espace"&&b.id==="connect"&&/^gcat#constellations\/[0-2]$/.test(f.derived_from))||(file==="chain-espace"&&b.id==="acces"&&/^espace-live\.json#launches\/(total|spacex|casc)$/.test(f.derived_from)))?"auto":"manual");
    })));
    for(const [id,x] of entries(d.u)) add(file,"/u/"+id,"market/"+key(id),domain,"distribution",x.t,{metric:x.t,...pick(x,["items","pts","note"])},x,x.auto===true&&((file==="chain"&&id==="gasD"&&x.derived_from==="sec#ge-gas"&&x.projection_verified===true)||(file==="chain"&&id==="chipD"&&x.derived_from==="sec#nvidia-datacenter"&&x.projection_verified===true)||x.derived_from==="shares.json#hbm"||(file==="chain"&&id==="capexD"&&x.derived_from==="market.json#capex_us"&&x.projection_verified===true))?"auto":"manual",x.su);
    for(const [id,f] of entries(d.fm)){
      for(const part of ["pie","rev","chart"]) {
        const x=f[part]; if(!x) continue;
        const projected=x.auto===true&&((file==="chain"&&id==="tsmc"&&part==="pie"&&x.derived_from==="quarter-report#tsmc-nodes")||(file==="chain"&&id==="fnd"&&["pie","chart"].includes(part)&&x.derived_from==="shares.json#foundry-revenue")||(file==="chain"&&id==="models"&&part==="pie"&&x.derived_from==="shares.json#api"&&x.projection_verified===true)||(file==="chain"&&part==="pie"&&["cool","cu","dc","opt"].includes(id)&&x.derived_from==="chain-chart#"+id&&x.projection_verified===true)||(file==="chain"&&part==="chart"&&["tsmc","euv"].includes(id)&&x.derived_from==="quarter-report#"+id)||(file==="chain-espace"&&id==="constel"&&part==="rev"&&x.derived_from==="gcat#constellations")||(file==="chain"&&id==="dies"&&["chart","pie"].includes(part)&&x.derived_from==="segments.json#ai-chip-revenue")||(file==="chain-espace"&&id==="launch"&&part==="pie"&&x.derived_from==="espace-live.json#launches"));
        const mode=projected||x.auto_source==="trendforce_dram"?"auto":file==="chain"&&id==="olnc"&&part==="pie"&&x.active_observation?.checked_at?"semi":file==="chain" && part==="chart" ? chartMode(id,f) : file==="chain" && part==="pie" && !f.chart?.derived_from?.startsWith("quarter-report#") && chartMode(id,f)==="auto" ? "semi" : "manual";
        // Le mode automatique concerne les chiffres des séries, pas les notes éditoriales.
        add(file,"/fm/"+id+"/"+part,"card/"+key(id)+"/"+part,domain,part,f.name,
          pick(x,["t","m","items","pts","x","ser","same","bars","conf","note","proj","oth","lag","active_observation"]),x.auto_source==="trendforce_dram"?{...x,period_key:f.chart.dram_observation?.period_key}:x,mode,part==="rev"||part==="chart"?(http(x.u)?x.unit:x.u):x.unit,x.auto_source==="trendforce_dram"?f.chart.dram_observation?.period_key:x.period_key||x.as_of);
      }
    }
    for(const [id,x] of entries(d.ia)) if(x && (x.u || x.url || x.src)) add(file,"/ia/"+id,"ia/"+key(id),domain,"figure",id,pick(x,["t","v","l"]),x);
  }
  for (const [file,fields] of [["market",["tiles","capex_us","capex_cn","revenue","actors"]],["indicators",["stats"]],["layers",["layers"]]]) {
    const d=docs[file];
    for(const field of fields) {
      if(!Array.isArray(d[field])) throw new Error(file+": "+field+" manquant");
      d[field].forEach((x,i)=>add(file,"/"+field+"/"+i,field+"/"+key(x.id||x.name||x.label),file==="layers"?"ai_chain":"market",field,x.title||x.name||x.label,
        pick(x,["value","num","low","high","sub","key_stat","tension","tension_label","note","role","country"]),x,x.auto===true&&x.projection_verified===true&&((file==="market"&&field==="capex_us"&&x.auto_source==="official_capex_guidance")||(file==="market"&&field==="revenue"&&x.name==="Anthropic"&&x.auto_source==="official_runrate_projection")||(file==="indicators"&&((x.id==="debt_2026"&&x.auto_source==="sec_debt_projection")||(x.id==="anthropic_ipo"&&x.auto_source==="sec_ipo_pricing"))))?"auto":file==="indicators"?(x.id!=="vc_ai"?"manual":x.auto===true&&x.projection_verified===true&&x.auto_source==="crunchbase_global_vc"?"auto":"semi"):"semi",null,x.period_key||x.as_of||d.as_of));
    }
  }
  for (const [file,d,ptr,domain] of [["sec",docs.sec,"","finance"],["espace-live",docs["espace-live"].sec,"/sec","space_chain"]]) {
    if (!Array.isArray(d?.companies)) throw new Error(file+": sociétés SEC manquantes");
    d.companies.forEach((c,i)=>{ for(const [metric,x] of entries(c)) if(x && typeof x==="object" && Number.isFinite(x.value)) add(file,ptr+"/companies/"+i+"/"+metric,"sec/"+key(c.cik||c.name)+"/"+metric,domain,"financial_fact",c.name,{metric,...pick(x,["value","basis","start","end","form","filed","accn","concept"])},x,"auto","USD",x.end); });
  }
  const m=docs["marche-live"];
  for(const metric of ["capex_real","debt"]){
    const x=m[metric]; if(!x) continue;
    add("marche-live","/"+metric,metric,"finance","aggregate",metric,pick(x,["value","start","end","companies"]),x,"auto","USD",x.end,{name:"SEC EDGAR",url:"https://www.sec.gov"});
  }
  const ll=docs["espace-live"].launches;
  for(const [year,x] of entries(ll?.years)) add("espace-live","/launches/years/"+year,"launches/"+year,"space_chain","orbital_launches",year,x,ll,"auto","launches",x.through);
  records.sort((a,b)=>a.id.localeCompare(b.id,"en"));
  const seen=new Set();
  for(const r of records) {
    if(seen.has(r.id)) throw new Error("Identifiant dupliqué : "+r.id);
    seen.add(r.id);
    if(!r.subject || !["auto","manual","semi"].includes(r.automation)) throw new Error("Fiche invalide : "+r.id);
  }
  return records;
}

