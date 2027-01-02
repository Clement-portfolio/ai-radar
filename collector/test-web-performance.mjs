/* Offline regression: use the repository's public JSON snapshots and a minimal DOM.
   The test does not call GitHub, Cloudflare or any paid API. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
const root = new URL("../public/",import.meta.url);
const source = await fs.readFile(new URL("app.js",root),"utf8");
const categories = await fs.readFile(new URL("categories.js",root),"utf8");
const html = await fs.readFile(new URL("index.html",root),"utf8");
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const wait = async predicate => {for(let i=0;i<300;i++){if(predicate())return;await sleep(5)}throw Error("Timed out");};
function harness(hash="",hold=[],fail=[]){
  const nodes=new Map(),calls=[],errors=[],released=new Map(),blocked=new Set(hold),fallback=new Map(),failed=new Set(fail);
  class Element {
    constructor(id=""){this.id=id;this.style={};this.hidden=false;this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.attributes={};this.children=[];this._html="";}
    set innerHTML(v){this._html=v;for(const m of String(v).matchAll(/\bid="([^"]+)"/g))if(!nodes.has(m[1]))nodes.set(m[1],new Element(m[1]));}
    get innerHTML(){return this._html}
    setAttribute(k,v){this.attributes[k]=v}
    getAttribute(k){return this.attributes[k]??null}
    appendChild(e){this.children.push(e);if(e.id)nodes.set(e.id,e)}
    addEventListener(){} querySelectorAll(){return []} querySelector(){return null} closest(){return null} scrollIntoView(){} focus(){}
  }
  for(const m of html.matchAll(/\bid="([^"]+)"/g))nodes.set(m[1],new Element(m[1]));
  nodes.get("sov").hidden=true;
  const doc={getElementById:id=>nodes.get(id)||null,body:new Element(),documentElement:new Element(),querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>new Element(),addEventListener(){}};
  const context=vm.createContext({document:doc,location:{hash,search:"",origin:"http://localhost"},localStorage:{getItem:()=>null,setItem(){}},console:{error:e=>errors.push(String(e)),warn(){},log(){}},Date,Map,Set,URLSearchParams,AbortController,setTimeout,clearTimeout,requestAnimationFrame:fn=>setTimeout(fn,0),addEventListener(){},scrollTo(){},I18N:{set(){},extra(){},tr:x=>x},
    fetch:async(p,opts)=>{
      assert(!p.includes("?"),"URL cache busting returned");
      const name=p.split("/").pop();
      calls.push({name,cache:opts.cache});
      if(blocked.has(name))await new Promise(r=>{released.set(name,r)});
      if(failed.has(name))throw Error("simulated failure");
      const fb=fallback.get(name);
      return {ok:true,headers:{get:()=>fb?"deployment":"github"},json:async()=>fb??JSON.parse(await fs.readFile(new URL("data/"+name,root),"utf8"))};
    }});
  context.window=context;
  vm.runInContext(categories,context);
  const needle='show(location.hash.slice(1));\n})();';
  assert(source.includes(needle),"test startup hook no longer matches");
  vm.runInContext(source.replace(needle,'globalThis.test={S,DATA_STATE,show,refresh,loadFile,sOpen,sRun,renderAll,startup:show(location.hash.slice(1))};\n})();'),context);
  return {api:context.test,calls,nodes,errors,failed,fallback,release:n=>{blocked.delete(n);released.get(n)?.()},context};
}
const h=harness("",["feed.json"]);
assert.match(h.nodes.get("v-une").innerHTML,/Chargement des données/);
assert.deepEqual(h.calls.map(x=>x.name).sort(),["status.json","resume.json","focus.json","feed.json","fast-feed.json"].sort());
await wait(()=>h.nodes.get("v-une").innerHTML.includes("Chargement des histoires du jour"));
assert.equal(h.calls.length,5,"secondary data must wait for headlines");
h.release("feed.json");await h.api.startup;
assert.equal(h.calls.length,12,"homepage should use only its 12 data files");
assert.match(h.nodes.get("v-une").innerHTML,/Les trois histoires du jour/);
assert(!h.nodes.has("chain-frame")&&!h.nodes.has("carte-frame"),"hidden frames have been created");
assert.deepEqual(h.errors,[]);
const initialCalls=h.calls.length;await h.api.show("une");assert.equal(h.calls.length,initialCalls,"fresh in-memory data should be reused");
for(const route of ["actualites","recherche","marche/calendrier","finance","finance/entreprises","infrastructure","plateformes","domaines/space","espace","marche-espace","chaine-espace","acteurs-espace","insiders-espace","acteurs","acteurs/voix","carte","methode","retro"]){
  h.api.S.fm=false;await h.api.show(route);
  assert.equal(h.api.S.tab,route.split("/")[0]);
  assert(h.nodes.get("v-"+h.api.S.tab).innerHTML.length>50,route+" did not render");
  assert(!h.nodes.get("v-"+h.api.S.tab).innerHTML.includes("Données indisponibles"),route+" displayed an error");
  assert.deepEqual(h.errors,[],route+" threw");
}
const before=h.calls.length;await h.api.refresh();
assert(h.calls.slice(before).every(c=>c.cache==="reload"),"manual refresh must bypass the browser cache");
const old=h.api.S.status;h.fallback.set("status.json",{updated_at:"2000-01-01"});assert.equal(await h.api.loadFile("status",true),false);assert.equal(h.api.S.status,old,"deployment fallback overwrote newer in-memory data");
h.fallback.delete("status.json");assert.equal(await h.api.loadFile("status",false),true,"fallback should be retried");
const q=harness("#recherche");await q.api.startup;assert.deepEqual(q.calls.map(c=>c.name).sort(),["status.json","recherche.json"].sort());
q.api.sOpen();q.nodes.get("sq").value="Nvidia";q.api.sRun("Nvidia");await wait(()=>Object.values(q.api.DATA_STATE).every(d=>!d.pending));
assert(q.nodes.get("sres").innerHTML.length>50);assert.deepEqual(q.errors,[]);
const race=harness("",["feed.json"]);await race.api.show("recherche");race.release("feed.json");await race.api.startup;
assert.equal(race.api.S.tab,"recherche");assert(!race.calls.some(c=>c.name==="shares.json"),"obsolete navigation launched secondary home data");
const failure=harness("#marche",[],["market.json"]);await failure.api.startup;
assert.match(failure.nodes.get("v-marche").innerHTML,/Données indisponibles/);
assert.deepEqual(failure.errors,[]);
failure.failed.delete("market.json");await failure.api.show("marche");assert(!failure.nodes.get("v-marche").innerHTML.includes("Données indisponibles"));
console.log("OK: priority load, 12 homepage files, route loading, no hidden iframes, search, races, retry, refresh and fallback.");

// Worker contract: upstream TTL remains unchanged; cache only successful network data.
const worker=(await import("../worker.js")).default;
const savedFetch=globalThis.fetch;
let upstreamOK=true;
const env={ASSETS:{fetch:async()=>new Response('{"fallback":true}')}};
try{
  globalThis.fetch=async(url,options)=>{
    assert.equal(options.cf.cacheTtl,120);
    return upstreamOK?new Response('{"current":true}'):new Response("failure",{status:503});
  };
  const ask=(file,method="GET")=>worker.fetch(new Request("https://example.test/data/"+file,{method}),env);
  for(const [file,ttl] of [["fast-feed.json",60],["feed.json",120],["shares.json",300]]){
    const r=await ask(file);assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"public, max-age="+ttl);assert.equal(r.headers.get("x-data-source"),"github");assert.deepEqual(await r.json(),{current:true});
  }
  const head=await ask("feed.json","HEAD");assert.equal(await head.text(),"");
  upstreamOK=false;
  const warn=console.error;console.error=()=>{};
  try{
    const r=await ask("feed.json");assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");assert.equal(r.headers.get("x-data-source"),"deployment");assert.deepEqual(await r.json(),{fallback:true});
  }finally{console.error=warn}
  assert.equal((await ask("invalid.json")).status,404);
}finally{globalThis.fetch=savedFetch}
console.log("OK: Worker TTL tiers, HEAD and uncached fallback.");
