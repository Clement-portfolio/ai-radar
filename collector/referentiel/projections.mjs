// Projections déterministes de mesures déjà vérifiées ; pas de réseau ni de rapprochement approximatif.
const qIndex = (y,q) => Number(y)*4+Number(q)-1;
export const quarter = s => {const m=/^T([1-4]) (\d{4})$/.exec(s||"");return m?qIndex(m[2],m[1]):null;};
const labels={"SK hynix":"SK Hynix",Samsung:"Samsung",Micron:"Micron"};
export const HBM_TITLE="Parts de revenu HBM";
export const HBM_IDS=["sk-hynix","samsung","micron"];
export function verifiedHbm(shares, now=Date.now()) {
  const x=shares?.charts?.find(c=>c.id==="hbm");
  if(!x || x.auto!==true || x.metric!=="Part du chiffre d'affaires HBM" || x.source!=="Counterpoint Research") return null;
  let url; try { url=new URL(x.url); } catch { return null; }
  if(url.protocol!=="https:" || !["counterpointresearch.com","www.counterpointresearch.com"].includes(url.hostname)) return null;
  const k=/^(\d{4})Q([1-4])$/.exec(x.period_key||"");
  if(!k || x.period!==`T${k[2]} ${k[1]}` || Date.UTC(+k[1],+k[2]*3,1)>now ||
    !Number.isFinite(Date.parse(x.checked_at)) || Date.parse(x.checked_at)>now) return null;
  if(!Array.isArray(x.segments)||x.segments.length!==3||
    new Set(x.segments.map(s=>s.label)).size!==3||
    x.segments.some(s=>!Object.hasOwn(labels,s.label)||!Number.isFinite(s.pct)||s.pct<0||s.pct>100)) return null;
  if(Math.abs(x.segments.reduce((s,p)=>s+p.pct,0)-100)>2) return null;
  // En cas d'échec plus récent, la dernière mesure réussie reste historique, jamais présentée comme nouvellement vérifiée.
  return {t:HBM_TITLE,su:"%",items:x.segments.map(s=>({n:labels[s.label],v:s.pct})),as_of:x.period,src:x.source,u:x.url,
    auto:true,checked_at:x.checked_at,derived_from:"shares.json#hbm"};
}
export function syncHbm(chain, shares, now=Date.now()) {
  const dest=chain?.u?.hbmS, h=verifiedHbm(shares,now);
  if(!dest || dest.t!==HBM_TITLE || dest.su!=="%" || !h) return null;
  const old=quarter(dest.as_of), next=quarter(h.as_of);
  if(old===null || next<old || (next===old && Date.parse(dest.checked_at)>Date.parse(h.checked_at))) return null;
  const projected={...dest,...h};
  return JSON.stringify(projected)===JSON.stringify(dest)?null:projected;
}
export function hbmMarket(h, actor) {
  if(!h || h.derived_from!=="shares.json#hbm" || !HBM_IDS.includes(actor.id)) return null;
  const items=h.items.map(x=>({...x,self:x.n.toLowerCase()===actor.n.toLowerCase()}));
  const mine=items.find(x=>x.self);
  if(!mine) return null;
  return {t:HBM_TITLE,m:"",items,as_of:h.as_of,src:h.src,u:h.u,calc:false,pct:mine.v,
    top:items.every(x=>x.self||mine.v>x.v),derived_from:h.derived_from,checked_at:h.checked_at};
}
// Une fiche éditoriale HBM ne doit pas écraser une mesure vérifiée plus récente.
// Ne touche ni aux rangs DRAM ni aux autres informations des acteurs.
export function projectHbmActor(actor,h) {
  const m=hbmMarket(h,actor);
  if(!m) return actor;
  const existing=(actor.markets||[]).find(x=>x.t===HBM_TITLE);
  if(existing && (quarter(existing.as_of)>quarter(m.as_of) || (existing.as_of===m.as_of && Date.parse(existing.checked_at)>Date.parse(m.checked_at)))) return actor;
  const out={...actor,markets:[m,...(actor.markets||[]).filter(x=>x.t!==HBM_TITLE)].slice(0,3)};
  const hbmRank=out.rank && /\bHBM\b/i.test(out.rank.text||"");
  if(hbmRank && quarter(out.rank.as_of)>quarter(m.as_of)) return out;
  if(hbmRank || !out.rank) {
    if(m.top) out.rank={text:`n° 1 de la HBM (${String(m.pct).replace(".",",")} % du chiffre d'affaires)`,src:m.src,u:m.u,as_of:m.as_of,auto:true,derived_from:m.derived_from};
    else if(hbmRank) delete out.rank;
  }
  return out;
}
