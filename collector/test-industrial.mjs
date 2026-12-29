// Tests sans réseau ni clé Gemini. Le vrai inventaire est uniquement lu.
import assert from "node:assert/strict";
import fs from "node:fs";
import {TARGETS} from "./industrial-targets.mjs";
import {collectIndustrial,parseEvidence,publishedDay,hasIndustrialEvidence,isIndustrialObservation,directoryLinks,directoryStatus,POLICY} from "./industrial.mjs";
import {recordFreshness} from "./referentiel/quality.mjs";
import {normalize,INPUTS} from "./referentiel/adapters.mjs";
const read=n=>JSON.parse(fs.readFileSync(new URL("../public/data/"+n+".json",import.meta.url)));
const docs=Object.fromEntries(INPUTS.map(n=>[n,read(n)]));
const ids=[...docs.fabs.fabs,...docs["dc-extra"].sites].map(x=>x.id);
assert.ok(ids.every(id=>TARGETS[id]),"Tout site du référentiel a un registre d'identité");
assert.ok(Object.keys(TARGETS).length>=98);
const now=Date.parse("2026-12-29T20:00:00Z");
const day="2026-12-28";
const html=(body,date=day)=>'<html><meta property="article:published_time" content="'+date+'T10:00:00Z"><article>'+body+'</article></html>';
assert.equal(publishedDay(html("foo")),day);
assert.equal(publishedDay(html("foo").replace("</html>",'<meta property="article:published_time" content="2026-12-27T10:00:00Z"></html>')),null);
assert.equal(publishedDay('<meta property="article:modified_time" content="2026-12-28">'),null);
assert.deepEqual(parseEvidence("TSMC Fab 20 has begun volume production.",TARGETS["tsmc-fab20"],"fab"),[{metric:"status",value:"operating"}]);
assert.deepEqual(parseEvidence("TSMC Fab 20 will begin production next year.",TARGETS["tsmc-fab20"],"fab"),[]);
assert.deepEqual(parseEvidence("TSMC Fab 20 is not in production.",TARGETS["tsmc-fab20"],"fab"),[]);
assert.deepEqual(parseEvidence("TSMC Fab 20 and Fab 22 are in production.",TARGETS["tsmc-fab20"],"fab"),[]);
assert.deepEqual(parseEvidence("TSMC Fab 20 phase 2 is under construction.",TARGETS["tsmc-fab20"],"fab"),[]);
assert.deepEqual(parseEvidence("Google plans to build the Pine Island data center but has cancelled the project.",TARGETS["google-pine-island"],"dc"),[]);
assert.deepEqual(parseEvidence("Meta El Paso data center has an announced electrical capacity of 1.5 GW.",TARGETS["meta-el-paso"],"dc"),[{metric:"announced_power_mw",value:1500}]);
assert.deepEqual(parseEvidence("Meta El Paso data center has an announced electrical capacity of 500-700 MW.",TARGETS["meta-el-paso"],"dc"),[]);
assert.deepEqual(parseEvidence("Meta El Paso data center has an announced electrical capacity of 1,5 GW.",TARGETS["meta-el-paso"],"dc"),[]);
assert.deepEqual(parseEvidence("Intel Fab 52 is in production.",TARGETS["intel-fab52"],"fab"),[]);
const fabs={as_of:"2026-11-19",fabs:[{id:"tsmc-fab20",name:"Fab 20",status:"ramp",src:{t:"TSMC",u:"https://www.tsmc.com/english/news/test"}},{id:"tsmc-fab22",name:"Fab 22",status:"ramp",src:{t:"TSMC",u:"https://www.tsmc.com/english/news/test"}},{id:"micron-boise",name:"Micron Boise",status:"build",src:{t:"Micron",u:"https://www.micron.com/news/boise"}}]};
const extra={as_of:"2026-11-20",sites:[{id:"meta-el-paso",name:"Meta El Paso",status:"build",mw:1000,src:{t:"Meta",u:"https://about.fb.com/news/test"}},{id:"iren-childress-h1",name:"IREN Childress",status:"live",mw:50,src:{t:"IREN",u:"https://www.iren.com/news/old"}}]};
const mock={
 "https://www.tsmc.com/english/news/test":html("TSMC Fab 20 has begun volume production. TSMC Fab 22 is under construction."),
 "https://www.micron.com/news/boise":html("Micron provided an update. The Boise fab is under construction."),
 "https://about.fb.com/news/test":html("Meta El Paso data center has an announced electrical capacity of 1.5 GW."),
 "https://www.iren.com/news/old":html("IREN Horizon 1 data center is operational.","2026-01-01")
};
let calls=0,model=0;
const fetchImpl=async url=>{calls++;assert.ok(mock[url],"aucune URL inattendue "+url);return {ok:true,text:async()=>mock[url]};};
const generate=async inputs=>{model++;const i=inputs.find(x=>x.sites.includes("micron-boise"));assert.ok(i);return [{i:i.i,site:"micron-boise",quote:"Micron provided an update. The Boise fab is under construction."},{i:i.i,site:"micron-boise",quote:"Micron Boise fab is in production."}];};
const res=await collectIndustrial({fabs,extra,fetchImpl,generate,now});
assert.equal(calls,4,"une lecture par URL distincte, même si partagée entre sites");
assert.equal(model,1);
assert.equal(res.summary.tracked,5);
assert.equal(res.summary.verified,4);
assert.equal(res.summary.accepted,4);
assert.equal(res.fabs.fabs[0].industrial_observations.status.value,"operating");
assert.equal(res.fabs.fabs[1].industrial_observations.status.value,"build");
assert.equal(res.fabs.fabs[2].industrial_observations.status.value,"build");
assert.equal(res.extra.sites[0].industrial_observations.announced_power_mw.value,1500);
assert.equal(res.extra.sites[0].mw,1000,"puissance initiale inchangée");
assert.equal(res.extra.sites[0].status,"build","statut cartographique historique conservé");
assert.equal(res.extra.sites[1].industrial_observations,undefined,"une page historique n'est pas une vérification actuelle");
assert.equal(fabs.fabs[0].industrial_observations,undefined,"entrée non modifiée");
const proof=res.fabs.fabs[0].industrial_observations.status;
assert.ok(hasIndustrialEvidence(res.fabs.fabs[0])&&isIndustrialObservation(proof,"status"));
assert.equal(proof.period,day);assert.match(proof.proof_sha256,/^[a-f0-9]{64}$/);assert.equal(proof.quote,undefined);
const again=await collectIndustrial({fabs:res.fabs,extra:res.extra,previous:res.state,fetchImpl,generate,now:now+3600000});
assert.equal(calls,4);assert.equal(model,1);assert.deepEqual(again.fabs,res.fabs);
const f=structuredClone(docs.fabs);const i=f.fabs.findIndex(x=>x.id==="tsmc-fab20");f.fabs[i].industrial_observations={status:proof};
const records=normalize({...docs,fabs:f});
const fact=records.find(r=>r.id==="fabs:tsmc-fab20/industrial/status");
assert.ok(fact&&fact.automation==="auto");assert.equal(fact.period,day);
assert.equal(recordFreshness(fact,now).state,"ok");
assert.equal(recordFreshness({...fact,checked_at:new Date(now+121*86400000).toISOString()},now+121*86400000).state,"late");
assert.equal(records.find(r=>r.id==="fabs:tsmc-fab20").automation,"manual");
// L'annuaire distingue la présence, le statut explicite et la capacité non publiée.
const directory="https://baxtel.com/data-centers/coreweave";
const link="https://baxtel.com/data-center/coreweave-kenilworth-nest-11";
const list='<h3><a href="/data-center/coreweave-kenilworth-nest-11">CoreWeave: Kenilworth NEST 11</a></h3><a href="/data-center/coreweave-plano">CoreWeave Plano</a>';
assert.deepEqual(directoryLinks(list),{"cw-kenilworth":link},"Plano Lincoln n'est pas Plano Flexential");
assert.equal(directoryStatus("<h1>CoreWeave: Kenilworth NEST 11</h1>Under Construction New facility under construction Operated by:","cw-kenilworth"),"build");
assert.equal(directoryStatus("<h1>CoreWeave: Kenilworth Expansion</h1>New facility under construction Operated by:","cw-kenilworth"),null);
const directoryRows={as_of:"2026-11-20",sites:[{id:"cw-kenilworth",status:"build",src:{t:"Baxtel",u:directory}},{id:"cw-plano",status:"live",src:{t:"Baxtel",u:directory}}]};
const dFetch=async u=>({ok:true,text:async()=>u===directory?list:u===link?"<h1>CoreWeave: Kenilworth NEST 11</h1>Under Construction New facility under construction Operated by:":""});
const directoryRun=await collectIndustrial({fabs:{fabs:[],as_of:"2026-11-19"},extra:directoryRows,fetchImpl:dFetch,now});
assert.equal(directoryRun.summary.directory_listed,1);assert.equal(directoryRun.summary.status_verified,0);
const nextDirectory=await collectIndustrial({fabs:directoryRun.fabs,extra:directoryRun.extra,previous:directoryRun.state,fetchImpl:dFetch,now:now+86400000});
assert.equal(nextDirectory.summary.status_verified,1);assert.equal(nextDirectory.extra.sites[0].industrial_observations.directory_status.value,"build");
assert.equal(nextDirectory.extra.sites[1].industrial_observations,undefined);

// Rotation sur l'inventaire complet, budget dur. Chaque batch quotidien essaie au plus 12 sites.
let queries=0,pages=0;
const probe=async url=>{if(url.startsWith("https://news.google.com/rss/search?")){queries++;return {ok:true,text:async()=>"<rss/>"};}pages++;return {ok:false,status:403,text:async()=>""};};
let rotation={};
for(let j=0;j<9;j++){const q=await collectIndustrial({fabs:docs.fabs,extra:docs["dc-extra"],previous:rotation,fetchImpl:probe,parseFeed:()=>[],now:now+j*86400000});rotation=q.state;assert.ok(q.summary.searches<=POLICY.searches&&q.summary.pages<=POLICY.pages);assert.ok(q.summary.accepted===0);}
assert.equal(Object.keys(rotation.searches).length,ids.length);
assert.ok(queries<=9*POLICY.searches&&pages<=9*POLICY.pages);
// Une panne ne modifie jamais une preuve précédemment collectée.
const offline=await collectIndustrial({fabs:res.fabs,extra:res.extra,previous:{},fetchImpl:async()=>{throw Error("offline");},now:now+86400000});
assert.deepEqual(offline.fabs.fabs[0].industrial_observations,res.fabs.fabs[0].industrial_observations);
console.log("test-industrial : OK (98 identités, rotation, budgets, preuves, dates, refus et conservation)");
