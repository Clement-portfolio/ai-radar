import assert from "node:assert/strict";
import {parseAnnouncement,collectOfficial,projectCapexChain} from "./official-announcements.mjs";
const now=Date.parse("2026-12-30T12:00:00Z");
const h=(date,x)=>'<meta property="article:published_time" content="'+date+'T12:00:00Z"><article>'+x+'</article>';
const urls=[
 "https://ir.aboutamazon.com/news-release/news-release-details/2026/Amazon-com-Announces-Third-Quarter-Results/default.aspx",
 "https://abc.xyz/investor/events/event-details/2026/2026-Q3-Earnings-Call-2026-Ujou16CTw9/default.aspx",
 "https://www.microsoft.com/en-us/Investor/events/fy-2027/earnings-fy-2027-q1",
 "https://investor.atmeta.com/investor-news/press-release-details/2026/Meta-Reports-Third-Quarter-2026-Results/default.aspx",
 "https://openai.com/index/devday-2026-recap/",
 "https://blog.google/innovation-and-ai/products/gemini-app/one-billion-monthly-users/",
 "https://www.anthropic.com/news/series-h",
 "https://about.fb.com/news/2025/10/improving-your-recommendations-apps-ai-meta/"
];
const fixtures=[
 h("2026-10-29","We continue to expect 2026 cash capital expenditures to be approximately $220 billion."),
 h("2026-10-28","Our full-year 2026 CapEx guidance range of $195–$205 billion remains unchanged."),
 h("2026-10-28","Microsoft Fiscal Year 2027 First Quarter Earnings Conference Call. Next, capital expenditures. In Q2, we expect CapEx spend will be over $50 billion. Therefore, for the calendar year, spend should be approximately $170 billion."),
 h("2026-10-21","We anticipate 2026 capital expenditures, including principal payments on finance leases, to be in the range of $135-145 billion."),
 h("2026-09-29","We opened ChatGPT as a shared surface where developers can launch experiences to our collective 1.2B weekly users."),
 h("2026-08-11","The Gemini app has officially surpassed 1 billion monthly users."),
 h("2026-05-28","Our run-rate revenue crossed $47 billion earlier this month."),
 h("2025-10-01","More than 1 billion people use Meta AI every month.")
];
for(let i=0;i<4;i++)assert.equal(parseAnnouncement(fixtures[i],urls[i],now).guidance.low,[220,195,170,135][i]);
for(let i=4;i<8;i++)assert.equal(parseAnnouncement(fixtures[i],urls[i],now).observations[0].v,[1200,1000,47,1000][i-4]);
assert.equal(parseAnnouncement(h("2026-12-20","Today 1.2 billion people use our products every week."),urls[4],now).observations.length,0);
assert.equal(parseAnnouncement(h("2026-10-21","We anticipate 2027 capital expenditures, including principal payments on finance leases, to be in the range of $135-145 billion."),urls[3],now).guidance,null);
assert.throws(()=>parseAnnouncement(fixtures[4],"https://evil.example/index/devday/",now));
assert.throws(()=>parseAnnouncement(fixtures[4].replace("2026-09-29","2027-01-01"),urls[4],now));
const series={curves:[{id:"users",series:[{name:"ChatGPT (actifs par semaine)",points:[{d:"2026-09-29",v:1200}]},{name:"Gemini (actifs par mois)",points:[{d:"2026-08-11",v:1000}]},{name:"Meta AI (actifs par mois, dans les apps Meta)",points:[]}]},{id:"runrate",series:[{name:"Anthropic",points:[{d:"2026-05-28",v:47}]}]}]};
const market={capex_us:[{name:"Amazon",as_of:"30 oct. 2026",low:220,high:220},{name:"Alphabet",as_of:"22 juil. 2026",low:195,high:205},{name:"Microsoft (année civile)",as_of:"29 oct. 2026",low:170,high:170},{name:"Meta",as_of:"30 avr. 2026",low:125,high:145}]};
let n=0;const http=async u=>{n++;const i=urls.indexOf(u);if(i<0)throw Error("Unexpected URL");return fixtures[i];};
const r=await collectOfficial({series,market,http,now});assert.equal(n,8);assert.equal(r.summary.points,4);assert.equal(r.summary.guidance,4);assert.equal(r.market.capex_us[3].low,135);
const chain={u:{capexD:{t:"Investissements des quatre géants du cloud",u:"Md$",pts:[{x:"2025",v:410},{x:"2026",v:715,proj:1}]}}};
assert(projectCapexChain(chain,r.market,now));assert.equal(chain.u.capexD.pts[1].lo,720);assert.equal(chain.u.capexD.pts[1].hi,740);assert.equal(chain.u.capexD.pts[0].v,410);
await collectOfficial({series:r.series,market:r.market,previous:r.state,http,now:now+3600000});assert.equal(n,8);
const x=await collectOfficial({series:r.series,market:r.market,previous:r.state,http:async()=>{throw Error("503");},now:now+DAY()});assert.equal(x.summary.requests,4);assert.equal(x.market.capex_us[3].low,135);
function DAY(){return 86400000;}
console.log("OK — adoption officielle, revenus, guidance, projection et cadence.");
