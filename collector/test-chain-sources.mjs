import assert from "node:assert/strict";
import {parseFleet,collectFleets,FLEETS,parseAsml,parseTsmc,collectQuarterReports} from "./chain-sources.mjs";
import {parseDramShare,parseFoundry} from "./shares.mjs";
import {parseDramRelease} from "./dram.mjs";
import {projectSpaceXRevenue,projectDramShare} from "./referentiel/chain-projections.mjs";
const now=Date.parse("2026-12-29T20:00:00Z"),day=86400000;
// Fixtures indépendantes des prochaines collectes en production.
const fixtures={
  "chain-espace":{fm:{constel:{rev:{t:"Satellites en orbite",u:"Nombre de satellites",pts:[],as_of:"oct. 2026"}}},blocks:[{id:"connect",subs:[{name:"Constellations en orbite basse",figs:[{v:"11 150"},{v:"392 / 3 236"},{v:"248 · 222"}]}]}]},
  chain:{fm:{tsmc:{chart:{t:"Chiffre d'affaires trimestriel de TSMC",u:"Md$ par trimestre",x:["T2 26","T3 26"],ser:[{n:"TSMC",v:[40.2,46.72]}]},pie:{items:[]}},euv:{chart:{t:"Chiffre d'affaires trimestriel d'ASML",u:"Md€ par trimestre",x:["T2 26","T3 26"],ser:[{n:"ASML",v:[9.326,11.662]}]},pie:{items:[]}}},blocks:[{id:"fabrication",subs:[{name:"Fonderie avancée",figs:[{v:"46,72 Md$"}]}]},{id:"memoire",subs:[{name:"DRAM standard",figs:[{l:"parts de revenu DRAM : Samsung, SK Hynix, Micron, CXMT",v:"38 % / 29 % / 21 % / 9 %"}]}]},{id:"datacenter",subs:[{name:"xAI (Grok) et supercalculateurs Colossus",figs:[{}, {v:"7,56 Md$"}]}]}]},
  shares:{charts:[]},
  segments:{items:{SpaceX:{label:"Segment Super Intelligence (xAI : calcul, Grok, publicité sur X)",src:"Communiqué de résultats (SEC)",value:7560000000,checked_at:"2026-12-29T19:00:00Z",hist:[{value:7560000000,end:"2026-09-30",filed:"2026-10-20",url:"https://www.sec.gov/Archives/edgar/data/1181412/000162828026066482/spaceexplorationtechnologi.htm"}]}}}
};
const read=n=>structuredClone(fixtures[n]);
const table=rows=>"<table>"+rows.map((row,i)=>"<tr>"+row.map(c=>"<"+(i?"td":"th")+">"+c+"</"+(i?"td":"th")+">").join("")+"</tr>").join("")+"</table>";
const names={star:"Starlink",ow:"OneWeb",kp:"Kuiper",qf:"Qianfan",xw:"Xingwang"};
const values={star:11185,ow:686,kp:452,qf:276,xw:301};
function fleet(code,v=values[code]){
  return "<h2>"+names[code]+" Launch Statistics</h2><h2>Summary status table</h2><p>Data last updated: 2026 Dec 28 0840:23</p>"+table([["Mission","Total Sats Launched","Failed to orbit","Early Deorbit","Disposal Complete","Reentry after Fail","Total Down","Total In Orbit","Screened","Failed, decaying","Graveyard","Total Working"],["Total",v+20,0,2,18,0,20,v,0,2,0,v-2]]);
}
assert.equal(parseFleet(fleet("star"),"star",now).value,11185);
assert.throws(()=>parseFleet(fleet("star").replace("2026 Dec 28","2026 Dec 10"),"star",now),/périmé/);
assert.throws(()=>parseFleet(fleet("star"),"ow",now),/Identité/);
assert.throws(()=>parseFleet(fleet("star").replace("<td>11185</td>","<td>999</td>"),"star",now),/incohérents/);
const space=read("chain-espace");let calls=0;
const fetchF=async url=>({ok:true,text:async()=>{calls++;return fleet(url.split("/").at(-2));}});
let res=await collectFleets({space,fetchImpl:fetchF,now});
assert.equal(res.requests,5);assert.equal(res.reason,"ok");assert.equal(space.fm.constel.rev.pts[0].v,11185);assert.equal(space.fm.constel.rev.as_of,"2026-12-28");assert.match(space.fm.constel.rev.note,/GCAT/);
const saved=JSON.stringify(space.fm.constel.rev.pts);
assert.equal((await collectFleets({space,fetchImpl:fetchF,now:now+3600000})).requests,0);assert.equal(calls,5);
res=await collectFleets({space,fetchImpl:async()=>({ok:false,status:503}),now:now+day});
assert.equal(res.failed,true);assert.equal(JSON.stringify(space.fm.constel.rev.pts),saved);assert.equal(space.fm.constel.rev.as_of,"2026-12-28");assert.equal(space.fm.constel.rev.checked_at,new Date(now).toISOString());
const tsmc=(q,v)=>table([["",q,q],["","Actual","Guidance"],["Net Revenue (US$ billion)",v,"99-100"]]);
const asml=(q,v)=>table([["(Figures in millions of euros unless otherwise indicated)","Q2 2026","",q],["Total net sales","9,326","",v]]);
assert.equal(parseTsmc(tsmc("3Q26",46.72),2026*4+2),46.72);
assert.throws(()=>parseTsmc(tsmc("3Q26",46.72).replace("Actual","Guidance"),2026*4+2),/non trouvé/);
assert.throws(()=>parseTsmc(tsmc("3Q26",46.72),2026*4+3),/non trouvé/);
assert.equal(parseAsml(asml("Q3 2026","11,662"),2026*4+2),11.662);
assert.throws(()=>parseAsml(asml("Q3 2026","11,662").replace("millions of euros","millions of dollars"),2026*4+2),/EUR/);
const chain=read("chain");
const fetchQ=async url=>({ok:true,text:async()=>url.includes("tsmc")?tsmc("3Q26",46.72):asml("Q3 2026","11,662")});
let q=await collectQuarterReports({chain,fetchImpl:fetchQ,now});
assert.deepEqual(q.errors,[]);assert.equal(q.requests,2);assert.equal(chain.fm.tsmc.chart.derived_from,"quarter-report#tsmc");assert.equal(chain.fm.euv.chart.derived_from,"quarter-report#euv");assert.equal(chain.fm.tsmc.pie.auto,undefined);
assert.equal((await collectQuarterReports({chain,fetchImpl:fetchQ,now:now+day})).requests,0);
q=await collectQuarterReports({chain,fetchImpl:async url=>({ok:true,text:async()=>url.includes("tsmc")?tsmc("4Q26",52.5):asml("Q4 2026","14,200")}),now:Date.parse("2027-01-21T10:00:00Z")});
assert.deepEqual(q.errors,[]);assert.equal(chain.fm.tsmc.chart.x.at(-1),"T4 26");assert.equal(chain.fm.euv.chart.ser[0].v.at(-1),14.2);
const dram=table([["Revenue Share","Q3 2026"],["Samsung","38%"],["SK Hynix","29%"],["Micron","21%"],["CXMT","9%"],["Nanya","2%"],["Others","2%"]]);
const d=parseDramShare(dram);assert.equal(d.key,"2026Q3");assert.equal(d.values.cxmt,9);assert.throws(()=>parseDramShare(dram.replace("CXMT","Foo")),/absent/);
const sh=read("shares");sh.dram_observation={...d,period_key:d.key,source:"Counterpoint Research",url:"https://counterpointresearch.com/en/insights/global-dram-and-hbm-market-share",checked_at:new Date(now).toISOString()};
assert.ok(projectDramShare(chain,sh,now));assert.ok(!projectDramShare(chain,sh,now));
const seg=read("segments");assert.ok(projectSpaceXRevenue(chain,seg,now));assert.ok(!projectSpaceXRevenue(chain,seg,now));
const tf='<h1>Press Center</h1><h2>Global DRAM Industry Revenue Rises in 3Q26, Says TrendForce</h2><p>Global DRAM industry revenue grew to more than US$192.6 billion.</p><p>Samsung ranked first. Its revenue rose 19.4% to $72.8 billion. Its market share edged down to 37.8%.</p><p>SK hynix ranked second with quarterly revenue of $55.34 billion and market share of 28.7%. Meanwhile, Micron’s revenue reached $39.75 billion and market share of 20.6%.</p>';
assert.equal(parseDramRelease(tf,"2026Q3").total,192.6);
const foundry='<h1>Press Center</h1><h2>Global Top Ten Foundry Revenue Rises in 3Q26</h2><p>TSMC led with a market share of 74%.</p><p>Samsung increased revenue, with a market share of 5.4%.</p><p>SMIC ranked third with a market share of 5.1%.</p><p>UMC recorded a market share of 3.7%.</p>';
assert.equal(parseFoundry(foundry).values.TSMC,74);
console.log("test-chain-sources : OK");
