import assert from "node:assert/strict";
import {parseFleet,collectFleets,FLEETS,parseAsml,parseTsmc,parseTsmcRelease,parseActiveSatellites,collectActiveSatellites,collectQuarterReports} from "./chain-sources.mjs";
import {parseDramShare,parseFoundry,parseFoundryRevenue} from "./shares.mjs";
import {parseDramRelease} from "./dram.mjs";
import {projectSpaceXRevenue,projectDramShare,projectFoundryRevenue} from "./referentiel/chain-projections.mjs";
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

const tsmcSec="<p>TSMC today announced consolidated revenue and earnings for the third quarter ended September 30, 2026.</p><p>In US dollars, third quarter revenue was $46.72 billion.</p><p>In the third quarter, shipments of 2-nanometer accounted for 8% of total wafer revenue; 3-nanometer accounted for 33%; 5-nanometer accounted for 28%; and 7-nanometer accounted for 10%. Advanced technologies, defined as 7-nanometer and more advanced technologies, accounted for 79% of total wafer revenue.</p>";
assert.equal(parseTsmcRelease(tsmcSec,2026*4+2).nodes["2 nm"],8);
assert.throws(()=>parseTsmcRelease(tsmcSec,2026*4+3),/Clôture/);
const fallback=read("chain");
fallback.fm.tsmc.pie.t="Chiffre d'affaires de TSMC par procédé";
let count=0;
q=await collectQuarterReports({chain:fallback,ua:"AI Radar contact test@example.com",fetchImpl:async url=>{count++;return url.includes("sec.gov")?{ok:true,text:async()=>url.includes("1046179")?tsmcSec:asml("Q3 2026","11,662")}:{ok:false,status:403};},now});
assert.deepEqual(q.errors,[]);assert.equal(count,4);assert.equal(fallback.fm.tsmc.pie.items.find(x=>x.n==="2 nm").v,8);
const active="<p>Data as of 2026 Dec 23</p><p>Active Starlinks, orbit: 11146</p><p>Other active maneuverable payloads, orbit: 4049</p><p>Active non-maneuverable payloads, orbit: 2277</p><p>Total all active payloads, orbit: 17472</p>";
assert.equal(parseActiveSatellites(active,now).total,17472);
assert.throws(()=>parseActiveSatellites(active.replace("17472","17000"),now),/incohérent/);
fallback.fm.olnc={pie:{t:"Satellites en orbite aujourd'hui et satellites de calcul demandés",items:[{n:"Starlink",v:11177},{n:"Autres satellites actifs",v:6139},{n:"Calcul orbital demandé, pas lancé",v:1139600}]}};
assert.equal((await collectActiveSatellites({chain:fallback,fetchImpl:async()=>({ok:true,text:async()=>active}),now})).changed,true);
assert.equal(fallback.fm.olnc.pie.items[1].v,6326);assert.equal(fallback.fm.olnc.pie.items[2].v,1139600);
assert.equal((await collectActiveSatellites({chain:fallback,fetchImpl:async()=>{throw Error("unexpected")},now})).requests,0);
const foundryRevenue='<h2>Global Top Ten Foundry Revenue Rises in 3Q26</h2><p>The combined revenue of the world’s top ten foundries reached a new record of US$60.94 billion.</p><p>TSMC benefited from shipments. Both shipments and ASP increased, driving revenue up 16.2% to over $46.7 billion.</p><p>Samsung Foundry benefited from demand. Quarterly revenue increased by 5.2% QoQ to $3.43 billion.</p><p>SMIC quarterly revenue reached $3.19 billion.</p><p>Fourth-ranked UMC benefited from shipments, lifting third-quarter revenue by 6.7% QoQ to $2.32 billion.</p><p>GlobalFoundries ranked fifth. Growth drove revenue up 6.3% QoQ to nearly $1.9 billion.</p>';
const revenue=parseFoundryRevenue(foundryRevenue,"2026Q3");assert.equal(revenue.values.Samsung,3.43);
assert.throws(()=>parseFoundryRevenue(foundryRevenue,"2026Q4"),/Trimestre/);
fallback.fm.fnd={chart:{t:"Chiffre d'affaires trimestriel des autres fonderies",x:["T2 26","T3 26"],ser:[{n:"Samsung (fonderie)",v:[3.26,null]},{n:"SMIC",v:[3.01,3.19]},{n:"UMC",v:[2.18,2.32]},{n:"GlobalFoundries",v:[1.79,1.9]}]},pie:{t:"Chiffre d'affaires des fonderies hors TSMC"}};
const sr={foundry_observation:{...revenue,period_key:"2026Q3",source:"TrendForce",url:"https://www.trendforce.com/presscenter/news/20261210-13349.html",checked_at:new Date(now).toISOString()}};
assert.ok(projectFoundryRevenue(fallback,sr,now));assert.equal(fallback.fm.fnd.chart.ser[0].v.at(-1),3.43);assert.ok(!projectFoundryRevenue(fallback,sr,now));
console.log("test-chain-sources : nouvelles projections OK");
