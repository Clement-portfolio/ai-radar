// Une mesure déjà collectée et vérifiée est réutilisée, sans nouvelle extraction.
// HBM uniquement : ne jamais la substituer à la DRAM entière.
const qIndex = (y,q) => Number(y)*4+Number(q)-1;
const quarter = s => {const m=/^T([1-4]) (\d{4})$/.exec(s||"");return m?qIndex(m[2],m[1]):null;};
export function syncHbm(chain, shares, now=Date.now()) {
  const dest=chain?.u?.hbmS, x=shares?.charts?.find(c=>c.id==="hbm");
  if(!dest || dest.t!=="Parts de revenu HBM" || dest.su!=="%" || !x || x.auto!==true ||
    x.metric!=="Part du chiffre d'affaires HBM" || x.source!=="Counterpoint Research") return null;
  let url; try { url=new URL(x.url); } catch { return null; }
  if(url.protocol!=="https:" || !["counterpointresearch.com","www.counterpointresearch.com"].includes(url.hostname)) return null;
  const k=/^(\d{4})Q([1-4])$/.exec(x.period_key||"");
  if(!k || x.period!==`T${k[2]} ${k[1]}` || Date.UTC(+k[1],+k[2]*3,1)>now ||
    !Number.isFinite(Date.parse(x.checked_at)) || Date.parse(x.checked_at)>now) return null;
  const old=quarter(dest.as_of);
  if(old===null || qIndex(k[1],k[2])<=old) return null;
  const labels={"SK hynix":"SK Hynix",Samsung:"Samsung",Micron:"Micron"};
  if(!Array.isArray(x.segments)||x.segments.length!==3||
    new Set(x.segments.map(s=>s.label)).size!==3||
    x.segments.some(s=>!Object.hasOwn(labels,s.label)||!Number.isFinite(s.pct)||s.pct<0||s.pct>100)) return null;
  const total=x.segments.reduce((s,p)=>s+p.pct,0); if(Math.abs(total-100)>2) return null;
  return {...dest,items:x.segments.map(s=>({n:labels[s.label],v:s.pct})),as_of:x.period,src:x.source,u:x.url,
    auto:true,checked_at:x.checked_at,derived_from:"shares.json#hbm"};
}
