import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { syncHbm, verifiedHbm, projectHbmActor, HBM_TITLE } from "./referentiel/projections.mjs";
import { recordFreshness, checkHbm, buildQuality } from "./referentiel/quality.mjs";
import { publish } from "./referentiel/index.mjs";
import { INPUTS } from "./referentiel/adapters.mjs";

const now=Date.parse("2026-12-29T18:00:00Z");
const shares={charts:[{id:"hbm",metric:"Part du chiffre d'affaires HBM",auto:true,source:"Counterpoint Research",url:"https://counterpointresearch.com/en/insights/global-dram-and-hbm-market-share",period:"T3 2026",period_key:"2026Q3",checked_at:"2026-12-29T09:00:00Z",attempted_at:"2026-12-29T09:00:00Z",segments:[{label:"SK hynix",pct:44},{label:"Samsung",pct:35},{label:"Micron",pct:21}]}]};
const chain={u:{hbmS:{t:HBM_TITLE,su:"%",as_of:"T2 2026",items:[]}}};
const h=verifiedHbm(shares,now);assert.ok(h);
const projected=syncHbm(chain,shares,now);assert.deepEqual(projected.items,h.items);
assert.equal(syncHbm({u:{hbmS:projected}},shares,now),null);
const corrected=structuredClone(shares);corrected.charts[0].checked_at="2026-12-29T10:00:00Z";corrected.charts[0].segments[0].pct=43;corrected.charts[0].segments[1].pct=36;
assert.equal(syncHbm({u:{hbmS:projected}},corrected,now).items[0].v,43);
assert.equal(syncHbm({u:{hbmS:{...projected,as_of:"T4 2026"}}},shares,now),null);
assert.equal(syncHbm({u:{hbmS:projected}}, {...shares,charts:[{...shares.charts[0],checked_at:"2026-12-30T00:00:00Z"}]},now),null);
assert.equal(verifiedHbm({charts:[{...shares.charts[0],url:"https://other.example/hbm"}]},now),null);
const names=[["sk-hynix","SK Hynix"],["samsung","Samsung"],["micron","Micron"]];
const actors=names.map(([id,n])=>({id,n,markets:[{t:HBM_TITLE,as_of:"T2 2026",pct:50}],rank:id==="sk-hynix"?{text:"n° 1 de la HBM (50 % du chiffre d'affaires)",as_of:"T2 2026"}:id==="samsung"?{text:"n° 1 de la DRAM",as_of:"T2 2026"}:undefined}));
const updated=actors.map(a=>projectHbmActor(a,h));
assert.equal(updated[0].rank.text,"n° 1 de la HBM (44 % du chiffre d'affaires)");
assert.equal(updated[1].rank.text,"n° 1 de la DRAM");
assert.equal(updated[2].markets[0].pct,21);
assert.deepEqual(projectHbmActor(updated[0],h),updated[0]);
const swapped={...h,items:[{n:"Samsung",v:50},{n:"SK Hynix",v:30},{n:"Micron",v:20}]};
assert.equal(projectHbmActor(updated[0],swapped).rank,undefined);
const series={curves:[{id:"hbm",source:h.src,unit:"% du chiffre d'affaires HBM",series:h.items.map(x=>({name:x.n,points:[{d:"2026-09-30",v:x.v}]}))}]};
const docs={shares,chain:{u:{hbmS:projected}},series,acteurs:{actors:updated},status:{updated_at:"2026-12-29T15:00:00Z",last_run:{sources:[{ok:false}]}}};
assert.deepEqual(checkHbm(docs,now),[]);
assert.ok(checkHbm({...docs,chain},now).some(x=>x.scope==="chain.json"));
assert.ok(checkHbm({...docs,acteurs:{actors}},now).some(x=>x.scope.startsWith("acteurs")));
assert.ok(checkHbm({...docs,series:{curves:[]}},now).some(x=>x.scope==="series.json#hbm"));
const rec={id:"shares:hbm",origin:{file:"shares.json"},automation:"auto",checked_at:"2026-12-29T09:00:00Z"};
assert.equal(recordFreshness(rec,now).state,"ok");
assert.equal(recordFreshness(rec,now+3*864e5).state,"late");
assert.equal(recordFreshness({...rec,checked_at:null},now).state,"unknown");
assert.equal(recordFreshness({...rec,automation:"manual"},now).state,"manual");
assert.equal(recordFreshness({...rec,check_error:"test"},now).state,"failed");
const qual=buildQuality(docs,[rec],now);
assert.equal(qual.files["x.json"].state,"inactive");
assert.equal(qual.files["brief.json"].state,"inactive");
assert.equal(qual.source_failures,1);
assert.ok(!("segments.json" in qual.files),"Pas de détail interne dans le statut public");

// Intégration sur un snapshot réel, sans écrire dans public/data du dépôt.
const data=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../public/data");
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"qualite-test-"));
try {
  for(const n of [...INPUTS,"segments","feed","fast-feed","acteurs","status"]) await fs.copyFile(path.join(data,n+".json"),path.join(tmp,n+".json"));
  const old=JSON.parse(await fs.readFile(path.join(tmp,"status.json"),"utf8"));
  const liveNow=Date.now();
  await publish(tmp,liveNow);
  const fresh=JSON.parse(await fs.readFile(path.join(tmp,"status.json"),"utf8"));
  assert.equal(fresh.updated_at,old.updated_at);
  assert.deepEqual(fresh.last_run,old.last_run);
  assert.ok(fresh.quality&&fresh.quality.freshness);
  const output=JSON.parse(await fs.readFile(path.join(tmp,"referentiel.json"),"utf8"));
  assert.ok(output.records.every(r=>r.freshness?.state));
  const target=JSON.parse(await fs.readFile(path.join(tmp,"chain.json"),"utf8"));
  const src=JSON.parse(await fs.readFile(path.join(tmp,"shares.json"),"utf8"));
  const valid=verifiedHbm(src,liveNow);
  if(valid&&target.u.hbmS?.derived_from===valid.derived_from&&target.u.hbmS.as_of===valid.as_of) {
    assert.deepEqual(target.u.hbmS.items,valid.items);
  }
  const prior=await fs.readFile(path.join(tmp,"referentiel.json"),"utf8");
  await publish(tmp,liveNow);
  assert.equal(await fs.readFile(path.join(tmp,"referentiel.json"),"utf8"),prior);
} finally {await fs.rm(tmp,{recursive:true,force:true});}
console.log("test-qualite : OK (projections, fraîcheur, contrôles et publication hors réseau)");
