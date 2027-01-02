(function(){
"use strict";
/*ATTRIB-START*/
function stripAttribution(t){
  if(!t)return t;
  var O="(?:Bloomberg(?: Law| News)?|Reuters|WSJ|Wall Street Journal|The Wall Street Journal|Financial Times|FT|CNBC|The Information|TechCrunch|Les Echos|Les Échos|Le Monde|Le Figaro|La Tribune|Digitimes|Nikkei(?: Asia)?|Axios|The Verge|Wired|Politico|AP|AFP|Associated Press|Fortune|Business Insider|Barron's|The Economist|Semafor|Forbes|CNN|BBC|NYT|New York Times|The New York Times|Washington Post|The Washington Post|SCMP|South China Morning Post|Yonhap|Caixin|MarketWatch|The Guardian|Handelsblatt|TrendForce|SemiAnalysis|Tom's Hardware|Ars Technica|VentureBeat|Gizmodo|Engadget|Mashable|Sifted|The Register|ZDNet|Korea Herald|Korea Times|Korea JoongAng Daily|Chosun|Economic Times|Mint|Moneycontrol|TheElec|DealStreetAsia|Techmeme|Fast Company|Time|Newsweek|Euronews|Der Spiegel|Reuters Breakingviews|The Times|Telegraph|The Telegraph|Sky News|Al Arabiya|Al Jazeera)";
  var V="(?:selon|d'après|d’après|according to|per|via|rapporte|rapportent|révèle|révèlent|affirme|affirment|indique|indiquent|annonce|écrit|écrivent|says|reports|reported by|reported)";
  var L="(?:le |la |l'|l’|les |the )?";
  var END="(?=$|[\\s,.;:)\\]])";
  var s=String(t).trim(),p;
  for(var k=0;k<4;k++){
    p=s;
    s=s.replace(new RegExp("^\\s*"+V+"\\s+"+L+O+END+"\\s*[,:–—-]?\\s*","i"),"");
    s=s.replace(new RegExp("^\\s*"+L+O+"\\s+"+V+"\\s+(?:que |qu'|qu’|that )?","i"),"");
    s=s.replace(new RegExp("^\\s*"+O+"\\s*[:|]\\s*","i"),"");
    s=s.replace(new RegExp("\\s*[,–—-]\\s*"+V+"\\s+"+L+O+END+"\\s*(?=[,.;:])","i"),"");
    s=s.replace(new RegExp("\\s*[,–—-]?\\s*"+V+"\\s+"+L+O+"\\s*(?:[.!]\\s*)?$","i"),"");
    s=s.replace(new RegExp("\\s*[(\\[]\\s*"+L+O+"\\s*[)\\]]\\s*$","i"),"");
    s=s.replace(new RegExp("\\s+[–—|-]\\s+"+L+O+"\\s*$","i"),"");
    s=s.replace(/\s+([,.;:])/g,"$1").replace(/\s{2,}/g," ").trim();
    if(s===p)break;
  }
  s=s.replace(/^[,;:–—-]\s*/,"");
  return s?s.charAt(0).toUpperCase()+s.slice(1):t;
}
/*ATTRIB-END*/
var COUNTRIES=[["ALL","Tous"],["US","États-Unis"],["CN","Chine"],["EU","Europe"],["GULF","Golfe"],["JP","Japon"],["KR","Corée du Sud"],["TW","Taïwan"],["IN","Inde"],["OTHER","Autres"]];
var CLABEL={US:"États-Unis",CN:"Chine",EU:"Europe",GULF:"Golfe",JP:"Japon",KR:"Corée du Sud",TW:"Taïwan",IN:"Inde",OTHER:"Autres",UK:"Royaume-Uni"};
var CATS={modeles:"LLMs",puces:"Puces",energie:"Énergie",capex:"Finance",politique:"Politique",regul:"Régulation",adoption:"Adoption",recherche:"Recherche"};
var TABS=["une","actualites","recherche","marche","finance","infrastructure","plateformes","espace","marche-espace","domaines","chaine-espace","acteurs-espace","insiders-espace","acteurs","carte","methode","retro"];
var S={catg:"ia",xfo:false,xq:"",nq:"",lang:"fr",feed:[],brief:null,sec:null,market:null,layers:null,status:null,country:"ALL",cat:"ALL",top:false,tab:"une",layerSort:"tension",open:{},limit:120,run:null,fo:null,focus:null,figs:null,acteurs:null,voix:null,vc:"ALL",vv:"flux",vfo:null,vq:"",ve:false,vlimit:80,actor:null,aq:"",ab:"ALL",afo:false,arv:false,rech:null,rd:"ALL",rk:"ALL",rtop:false,rfo:null,rlimit:100,vsrc:"decl",xk:"ALL",xnr:false,xlimit:100};

function frameFin(fr){try{var d=fr&&fr.contentDocument;if(d&&d.documentElement)d.documentElement.classList.toggle("fin",!!S.fm)}catch(e){}}
function fApply(){var on=!!S.fm;if(typeof chainFrame!=="undefined")frameFin(chainFrame);if(typeof carteFrame!=="undefined")frameFin(carteFrame);if(document.body)document.body.classList.toggle("fin",on);var b=document.getElementById("fbtn");if(b)b.setAttribute("aria-pressed",on?"true":"false")}
try{var ql=new URLSearchParams(location.search).get("lang")||localStorage.getItem("lang");if(ql==="en"||ql==="fr")S.lang=ql}catch(e){}
function isEn(){return S.lang==="en"}
try{var qt=new URLSearchParams(location.search).get("theme");S.theme=(qt||localStorage.getItem("theme"))==="dark"?"dark":"light"}catch(e){S.theme="light"}
function loc(){return isEn()?"en-GB":"fr-FR"}
/* texte d'un article dans la langue choisie (retombe sur le français si la version anglaise n'existe pas encore) */
function tx(o,k){return(isEn()&&o[k+"_en"])||o[k]}
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function link(u){u=u||"";if(/^https:\/\/news\.google\.com\/(rss\/)?(articles|read)\//.test(u))return"/go?u="+encodeURIComponent(u);return /^https?:\/\//.test(u)?u:"#"}
function ago(iso){
  if(isEn()){if(!iso)return"never";var m=Math.round((Date.now()-new Date(iso).getTime())/60000);if(m<1)return"just now";if(m<60)return m+" min ago";var h=Math.round(m/60);if(h<24)return h+" h ago";return Math.round(h/24)+" d ago"}
  if(!iso)return"jamais";var m=Math.round((Date.now()-new Date(iso).getTime())/60000);if(m<1)return"à l'instant";if(m<60)return"il y a "+m+" min";var h=Math.round(m/60);if(h<24)return"il y a "+h+" h";return"il y a "+Math.round(h/24)+" j"}
function fmtDay(iso){return new Date(iso).toLocaleDateString(loc(),{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
function dayKey(iso){return new Date(iso).toLocaleDateString("sv-SE")}
function fmtTime(iso){return new Date(iso).toLocaleTimeString(loc(),{hour:"2-digit",minute:"2-digit"})}
function ctag(c){return '<span class="tag c-'+esc(c)+'">'+esc(CLABEL[c]||c)+'</span>'}
function conf(c){var L={haute:'Source primaire',moyenne:'Presse',faible:'Non vérifié'};return '<span class="conf '+esc(c)+'"><i></i>'+(L[c]||esc(c))+'</span>'}
function imp(n){return '<span class="imp" title="Importance '+n+'/3">'+[1,2,3].map(function(i){return'<i class="'+(i<=n?'f':'')+'"></i>'}).join("")+'</span>'}
function cdot(c){var L={haute:'Source primaire',moyenne:'Presse',faible:'Non vérifié'};return '<i class="cd '+esc(c)+'" title="'+esc(L[c]||c)+'"></i>'}
function rowHTML(it,nl){
  var k='f'+it.id,open=S.open[k]?' open':'';
  return '<div class="row i'+it.importance+open+'"'+fSAttr(fLabOf(it))+'><span class="time">'+esc(fmtTime(it.ts))+'</span>'+ctag(it.country)+
   '<a class="ttl" href="'+esc(link(it.url))+'" target="_blank" rel="noopener">'+esc(tx(it,'title'))+'</a>'+
   '<span class="rsrc">'+esc(it.source)+cdot(it.confidence)+'</span>'+
   '<button class="rtog" data-toggle="'+esc(k)+'" aria-label="Afficher le résumé">'+ARW+'</button>'+(nl?'':fLabLine(fLabOf(it)))+(it.why?'<p class="rwhy">'+esc(tx(it,'why'))+'</p>':'')+
   '<div class="sum">'+(it.pending?'<p><i class="small">(titre d\'origine, non classé par l\'IA)</i></p>':'')+'<div class="meta"><span class="cat">'+esc(CATS[it.category]||it.category)+'</span>'+(it.layer?'<span>'+esc(it.layer)+'</span>':'')+imp(it.importance)+conf(it.confidence)+'<a href="'+esc(link(it.url))+'" target="_blank" rel="noopener">Lire sur '+esc(it.source)+' ↗</a></div></div></div>';
}
function srcLinks(a){return (a||[]).map(function(s){return'<a href="'+esc(link(s.u))+'" target="_blank" rel="noopener">'+esc(s.t)+'</a>'}).join("")}

/* Les fichiers publics ont des cycles de collecte différents. Ne pas contourner le cache
   à chaque visite ; l'actualisation explicite demande une nouvelle réponse HTTP. */
var DATA_FILES={retro:"retro-2026",feed:"feed",fast:"fast-feed",market:"market",layers:"layers",status:"status",sec:"sec",shares:"shares",series:"series",focus:"focus",en:"en",ind:"indicators",outlook:"outlook",figs:"chiffres",acteurs:"acteurs",voix:"voix",fastVoix:"voix-fast",rech:"recherche",chain:"chain",stories:"stories",resume:"resume",fin:"finance",revue:"revue",dom:"domaines",live:"marche-live",chsp:"chain-espace",esl:"espace-live",ies:"insiders-espace",aes:"acteurs-espace"};
/* Un domaine = ses propres fichiers (déclarés dans domaines.json > files) : acteurs, insiders, chiffres en direct, chaîne éditoriale. Les pages de domaine lisent ceux du domaine choisi. */
var DOMKEYS={chsp:"chain",esl:"live",ies:"insiders",aes:"acteurs"};
function dmCur(){var ds=(S.dom&&S.dom.domains)||[];if(S.dm==null){try{S.dm=localStorage.getItem("dm")||null}catch(e){}}return ds.filter(function(x){return x.id===S.dm})[0]||ds[0]||null}
function dmHasChain(d){return!d||!d.files||!!d.files.chain}
function fileName(k){var d=DOMKEYS[k]&&dmCur();return d&&d.files?(d.files[DOMKEYS[k]]||null):DATA_FILES[k]}
function setDm(id){
  var a=dmCur(),b=null;S.dm=id;b=dmCur();try{if(id)localStorage.setItem("dm",id)}catch(e){}
  if(a&&b&&a.id!==b.id)Object.keys(DOMKEYS).forEach(function(k){delete S[k];if(DATA_STATE[k]){DATA_STATE[k].at=0;delete DATA_STATE[k].value;delete DATA_STATE[k].good;DATA_STATE[k].epoch=(DATA_STATE[k].epoch||0)+1;DATA_STATE[k].pending=null}});
}
var DATA_STATE={},HOME_FIRST=["status","resume","focus","feed","fast"],HOME_MORE=["voix","fastVoix","figs","outlook","layers","shares","acteurs"];
var PAGE_FILES={
  actualites:["feed","fast","voix","fastVoix","stories","fin"],
  recherche:["rech"],marche:["market","chain","ind","live","outlook","revue","sec","series","shares"],
  finance:["acteurs","feed","fast","fin","stories"],
  infrastructure:["acteurs","layers"],plateformes:["feed","fast","fin","stories"],
  espace:["dom","feed","fast","fin","esl"],
  "marche-espace":["chsp","esl"],domaines:["dom","feed","fast","fin","stories"],
  "chaine-espace":["acteurs","chsp","aes"],"acteurs-espace":["dom","esl","aes","feed","fast"],"insiders-espace":["ies"],acteurs:["acteurs","feed","fast","fin","stories","voix","fastVoix"],
  carte:[],methode:["feed","fast","layers"],retro:["retro"]
};
var SEARCH_FILES=["acteurs","feed","fast","layers","rech","voix","fastVoix"];
function dataTTL(k){
  if(k==="retro")return 600000;
  if(["status","fast","fastVoix","stories"].indexOf(k)>=0)return 60000;
  if(["market","layers","sec","shares","series","ind","outlook","chain","chsp","esl","live","en"].indexOf(k)>=0)return 300000;
  return 120000;
}
function requestJSON(p,force){
  var controller=new AbortController(),timer=setTimeout(function(){controller.abort()},12000);
  return fetch(p,{cache:force?"reload":"default",signal:controller.signal}).then(function(r){
    if(!r.ok)throw new Error(p+" "+r.status);
    return r.json().then(function(v){return {value:v,fallback:r.headers.get("x-data-source")==="deployment"}});
  }).finally(function(){clearTimeout(timer)});
}
function rawData(k){return DATA_STATE[k]&&DATA_STATE[k].value}
function applyData(k,v){
  if(k==="feed"||k==="fast"){
    var merged=new Map();((rawData("fast")||{}).items||[]).forEach(function(x){merged.set(x.id||x.url,x)});((rawData("feed")||{}).items||[]).forEach(function(x){merged.set(x.id||x.url,x)});
    S.feed=Array.from(merged.values()).sort(function(a,b){return b.ts.localeCompare(a.ts)});
  }else if(k==="voix"||k==="fastVoix"){
    var voix=rawData("voix")||{people:[]},fastVoix=rawData("fastVoix")||{people:[]},people=new Map((voix.people||[]).map(function(p){return [p.id,Object.assign({},p)]}));
    (fastVoix.people||[]).forEach(function(fp){
      var p=people.get(fp.id);
      if(!p){p={id:fp.id,cat:fp.cat,w:fp.w,n:fp.n,role:fp.role,co:fp.co,actor:fp.actor,alerts:[],items:[]};people.set(fp.id,p)}
      var items=new Map((fp.items||[]).map(function(it){return[it.url,it]}));
      (p.items||[]).forEach(function(it){items.set(it.url,it)});
      p.items=Array.from(items.values()).sort(function(a,b){return b.ts.localeCompare(a.ts)}).slice(0,8);
    });
    S.voix=Object.assign({},voix,{people:Array.from(people.values()),fast_generated_at:fastVoix.generated_at||null});
  }else if(k==="en"){if(window.I18N)I18N.extra(v||{})}
  else S[k]=v;
}
function loadFile(k,force){
  var d=DATA_STATE[k]||(DATA_STATE[k]={at:0});
  if(d.pending)return d.pending;
  if(!force&&d.at&&Date.now()-d.at<dataTTL(k))return Promise.resolve(!d.failed);
  var ep=d.epoch||0,needDom=DOMKEYS[k]&&rawData("dom")===undefined,pr;
  pr=(needDom?loadFile("dom",force):Promise.resolve()).then(function(){
    var fn=fileName(k);
    // le domaine choisi n'a pas ce fichier (ex. pas de chaîne éditoriale) : rien à lire
    if(!fn){d.value=null;d.good=true;d.failed=false;d.at=Date.now();return true}
    return requestJSON("data/"+fn+".json",force).then(function(r){
      if((d.epoch||0)!==ep)return false;
      // Une copie de déploiement ne doit jamais remplacer une dernière lecture réseau réussie.
      if(!r.fallback||!d.good){d.value=r.value;applyData(k,r.value)}
      d.good=d.good||!r.fallback;d.at=r.fallback?0:Date.now();d.failed=r.fallback;
      return !d.failed;
    });
  }).catch(function(e){
    if((d.epoch||0)===ep){d.failed=true;d.at=0}console.warn("Données "+k+" : "+e.message);return false;
  }).finally(function(){if(d.pending===pr)d.pending=null});
  d.pending=pr;
  return pr;
}
function loadFiles(keys,force){
  return Promise.all(Array.from(new Set(keys)).map(function(k){return loadFile(k,force)})).then(function(a){return a.every(Boolean)});
}
function pageFiles(tab){
  return (tab==="une"?HOME_FIRST.concat(HOME_MORE):["status"].concat(PAGE_FILES[tab]||[])).concat(isEn()?["en"]:[]);
}
function pageReady(keys){return keys.every(function(k){return rawData(k)!==undefined})}
function pageFresh(keys){return keys.every(function(k){var d=DATA_STATE[k];return d&&d.at&&!d.failed&&Date.now()-d.at<dataTTL(k)})}
function setStatus(kind,txt,title){
  var cls=kind==="ok"?"":(kind==="err"?"err":"stale");
  $("status").innerHTML=kind==="ok"?"":'<span class="dot '+cls+'"></span>';
  $("status").title=txt+(title?" · "+title:"");
}
function dataHealth(){
  var q=S.status&&S.status.quality, u=S.status&&S.status.updated_at, en=isEn(), now=Date.now();
  var at=Date.parse(u||""), audit=Date.parse(q&&q.audited_at||"");
  var errs=(S.status&&S.status.last_run&&S.status.last_run.errors)||[];
  var active=q?Object.entries(q.files||{}).filter(function(entry){
    var v=entry[1],t=Date.parse(v.at||"");
    return ["missing","late","unknown"].includes(v.state)||(v.max_age_h!=null&&(!Number.isFinite(t)||t>now||now-t>v.max_age_h*3600000));
  }):[];
  var badShares=q?(q.shares||[]).filter(function(v){var t=Date.parse(v.checked_at||"");return v.state!=="waiting_publication"&&(v.state!=="ok"||!Number.isFinite(t)||t>now||now-t>v.max_age_h*3600000)}):[];
  var stale=!Number.isFinite(at)||at>now||now-at>8*3600*1000||!Number.isFinite(audit)||audit>now||now-audit>3*3600*1000;
  var networkFailures=pageFiles(S.tab).filter(function(k){return DATA_STATE[k]&&DATA_STATE[k].failed});
  var degraded=networkFailures.length>0||stale||errs.length>0||active.length>0||badShares.length>0||!!(q&&(q.file_warnings||q.source_failures||(q.consistency||[]).length));
  var text=degraded?(en?"Data: checks pending":"Données : contrôles à revoir"):(en?"Data: monitoring operational":"Données : surveillance opérationnelle");
  return {text:text,degraded:degraded,active:active,badShares:badShares,q:q,errs:errs,stale:stale,networkFailures:networkFailures};
}
function freshness(extra){
  var h=dataHealth(),en=isEn(),u=S.status&&S.status.updated_at,q=h.q;
  setStatus(h.degraded?"stale":"ok",h.text,h.errs.map(function(e){return en&&window.I18N?I18N.tr(e):e}).join(" · "));
  var summary=$("health-summary"), content=$("health-detail");
  if(!summary||!content)return h;
  summary.textContent=h.text;
  var lines=[(en?"Last collection: ":"Dernière collecte : ")+(u?ago(u):"—"),(en?"Quality audit: ":"Contrôle qualité : ")+(q&&q.audited_at?ago(q.audited_at):"—")];
  if(h.networkFailures.length)lines.push((en?"Requests unavailable or served from the deployment copy: ":"Requêtes indisponibles ou servies depuis la copie de déploiement : ")+h.networkFailures.map(function(k){return DATA_FILES[k]+".json"}).join(", "));
  if(h.stale)lines.push(en?"Collection or quality audit delayed or unavailable.":"Collecte ou contrôle qualité en retard ou indisponible.");
  if(q){
    var f=q.freshness||{}, unverified=(f.manual||0)+(f.unknown||0)+(f.checked_without_target||0)+(f.late||0)+(f.failed||0);
    lines.push((en?"Records without an attested recent check or freshness target: ":"Fiches sans contrôle récent attesté ou sans seuil défini : ")+unverified);
    lines.push((en?"Source errors on last run: ":"Sources en échec au dernier passage : ")+(q.source_failures||0));
    lines.push((en?"Files requiring checks (including internal): ":"Fichiers à contrôler (internes compris) : ")+(q.file_warnings||0));
    h.active.forEach(function(entry){lines.push(entry[0]+" · "+(entry[1].at?ago(entry[1].at):"—"))});
    h.badShares.forEach(function(x){lines.push(x.id+" · "+(en?"last successful check: ":"dernière lecture réussie : ")+(x.checked_at?ago(x.checked_at):"—"))});
    (q.consistency||[]).forEach(function(x){lines.push((en?"Consistency: ":"Cohérence : ")+x.scope)});
  }else lines.push(en?"Quality report not yet available.":"Rapport qualité pas encore disponible.");
  if(h.errs.length)lines.push((en?"Collection warnings: ":"Alertes de collecte : ")+h.errs.length);
  content.innerHTML=lines.map(function(l){return '<div>'+esc(l)+'</div>'}).join("");
  return h;
}
function toast(txt){var t=$("toast");t.textContent=txt;t.classList.add("on");clearTimeout(toast.k);toast.k=setTimeout(function(){t.classList.remove("on")},2200)}
function refresh(){
  if(S.run)return S.run;
  var was=S.status&&S.status.updated_at;$("ptr").classList.add("spin","show");
  // Les autres vues seront revalidées au prochain accès.
  Object.keys(DATA_STATE).forEach(function(k){DATA_STATE[k].at=0});
  S.run=ensurePage(S.route,true).then(function(ok){
    var h=freshness(),now=S.status&&S.status.updated_at;
    toast(!ok?(isEn()?"Some data could not be refreshed":"Actualisation partielle"):h.degraded?h.text:was&&now&&now!==was?(isEn()?"New data":"Nouvelles données"):(isEn()?"Data loaded":"Données chargées"));
  }).catch(function(e){console.error(e);toast(isEn()?"Refresh failed":"Échec de l'actualisation")})
  .finally(function(){var p=$("ptr");p.classList.remove("spin","show");p.style.transform="";S.run=null});
  return S.run;
}
/* tirer vers le bas depuis le haut de la page = actualiser */
(function(){
  var y0=null,dy=0,p=$("ptr");
  window.addEventListener("touchstart",function(e){y0=(window.scrollY<=0&&e.touches.length===1)?e.touches[0].clientY:null;dy=0},{passive:true});
  window.addEventListener("touchmove",function(e){
    if(y0===null||S.run)return;
    dy=e.touches[0].clientY-y0;
    if(dy<=0){p.classList.remove("show");return}
    var k=Math.min(dy,110);p.classList.add("show");p.style.transform="translate(-50%,"+(k*0.6)+"px) rotate("+(k*3)+"deg)";p.style.opacity=Math.min(1,k/70);
  },{passive:true});
  window.addEventListener("touchend",function(){
    if(y0===null)return;
    var go=dy>=80;y0=null;
    if(go){p.style.opacity="";refresh()}else{p.classList.remove("show");p.style.transform="";p.style.opacity=""}
  },{passive:true});
})();

/* filters */
function byCountry(x){return S.country==="ALL"||x.country===S.country}

/* views */
function storyHTML(it,cls){
  return '<article class="'+(cls||"story")+'"><div class="meta">'+ctag(it.country)+'<span class="cat">'+esc(CATS[it.category]||it.category)+'</span></div>'+
  '<h4>'+esc(tx(it,'title'))+'</h4><p>'+esc(tx(it,'summary'))+'</p><div class="meta"><a href="'+esc(link(it.url))+'" target="_blank" rel="noopener">'+esc(it.source)+'</a><span>'+esc(fmtDay(it.ts).replace(/^\S+\s/,""))+'</span>'+conf(it.confidence)+'</div></article>';
}
function essHTML(it,n){
  return '<article class="e"><span class="n">'+(n<10?"0":"")+n+'</span><div><h3><a href="'+esc(link(it.url))+'" target="_blank" rel="noopener">'+esc(tx(it,'title'))+'</a></h3>'+
   (it.summary?'<p>'+esc(tx(it,'summary'))+'</p>':'')+
   '<div class="meta">'+ctag(it.country)+'<span class="cat">'+esc(CATS[it.category]||it.category)+'</span><span>'+esc(it.source)+'</span>'+conf(it.confidence)+'<span>'+esc(ago(it.ts))+'</span></div></div></article>';
}
var ARW='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
function arrowA(href,label,ext,ico){return'<a class="arw" href="'+esc(href)+'"'+(ext?' target="_blank" rel="noopener"':'')+' aria-label="'+esc(label)+'">'+(ico||ARW)+'</a>'}
function figV(v){return String(v).replace(/(\d[\d\u00a0\u202f .,]*\d|\d)\s*(milliards?|millions?)\s+(?:de|d['’])\s*(dollars?|euros?)/gi,function(_,n,u,c){return n.trim()+' '+(/^milliard/i.test(u)?'Md':'M')+(/^dollar/i.test(c)?'$':'€')})}
function tHead(eb,ttl){return'<div class="thead"><span class="eb">'+esc(eb)+'</span><h2>'+esc(ttl)+'</h2></div>'}
function cta(go,label){return'<div class="tcta"><button class="pill" data-go="'+esc(go)+'">'+esc(label)+'</button></div>'}
function rUne(){
  var el=$("v-une"),byId={};
  S.feed.forEach(function(x){byId[x.id]=x});
  var u=S.status&&S.status.updated_at,en=isEn();
  var F=S.focus,st=((F&&F.stories)||[]).filter(function(s){
    /* un briefing de plus de 48 h n'est plus « du jour » : les places libres sont comblées par les articles les plus importants du fil */
    var t=Date.parse(s.ts);return !isFinite(t)||Date.now()-t<48*36e5;
  }).map(function(s){
    var arts=(s.ids||[]).map(function(id){return byId[id]}).filter(Boolean);
    return arts.length?{s:s,arts:arts}:null;
  }).filter(Boolean).slice(0,3);
  if(st.length<3){
    var used={};st.forEach(function(o){o.arts.forEach(function(a){used[a.id]=1})});
    var tk=function(x){return String(x||"").toLowerCase().split(/[^a-z0-9àâçéèêëîïôûùüÿœ]+/).filter(function(w){return w.length>3})},chosen=[];
    S.feed.filter(function(x){return!x.pending&&!used[x.id]&&Date.now()-Date.parse(x.ts)<72*36e5}).slice().sort(function(a,b){return (b.importance-a.importance)||b.ts.localeCompare(a.ts)}).forEach(function(it){
      if(st.length>=3)return;
      /* deux articles du même dossier ne comptent que pour une histoire (au moins 3 mots de titre communs) */
      var w=tk(it.title+" "+(it.title_fr||"")+" "+(it.title_en||""));
      if(chosen.some(function(c){return w.filter(function(z){return c.indexOf(z)>-1}).length>=3}))return;
      chosen.push(w);st.push({s:{head:tx(it,'title'),bullets:it.summary?[tx(it,'summary')]:[]},arts:[it]});
    });
  }
  var h='<section class="hero"><span class="hdate">'+esc(fmtDay(u||new Date().toISOString()))+'</span><h1>'+(en?'AI, today':'L’IA, aujourd’hui')+'</h1><p>'+(en?'What’s happening, what’s being said, and what the numbers show.':'Ce qu’il se passe, ce qu’il se dit, et ce que les chiffres montrent.')+'</p></section>';
  h+='<button type="button" class="tile rcard" data-go="retro">'+tHead('2026',en?'Everything that happened in 2026':'Tout ce qu’il s’est passé en 2026')+'<span class="rc-arw" aria-hidden="true">'+ARW+'</span></button>';
  var RS=S.resume,rtx=RS&&((en&&RS.text_en)||RS.text);
  if(rtx&&Date.now()-Date.parse(RS.generated_at)<30*36e5)h+='<section class="tile resume">'+tHead(en?'Summary':'Résumé du jour',en?'The essentials, in one paragraph':'L’essentiel, en un paragraphe')+'<p class="rtext">'+esc(rtx)+'</p><span class="rmeta">'+(en?'Written by AI from today’s stories · updated ':'Rédigé par IA à partir des actualités du jour · mis à jour ')+esc(ago(RS.generated_at))+'</span></section>';
  if(S.homeSummaryOnly){el.innerHTML=h+'<div class="empty" role="status">'+(en?"Loading today’s stories…":"Chargement des histoires du jour…")+'</div>';return}
  h+='<section class="tile">'+tHead(en?'Top stories':'La une',en?'The three stories of the day':'Les trois histoires du jour')+'<div class="tgrid3">'+st.map(function(x,i){
    var s=x.s,lead=x.arts[0],ok=en&&s.head_en&&s.bullets_en&&s.bullets_en.length===(s.bullets||[]).length;
    var head=stripAttribution(ok?s.head_en:s.head),bl=(ok?s.bullets_en:s.bullets)||[];
    return'<article class="tcard"'+'><span class="kick">'+esc(CLABEL[lead.country]||lead.country)+' · '+esc(CATS[lead.category]||lead.category)+'</span><h3>'+esc(head)+'</h3>'+(bl[0]?'<p>'+esc(bl[0])+'</p>':'')+
     '<div class="tfoot"><span>'+esc(x.arts.slice(0,3).map(function(a){return a.source}).join(", "))+' · '+esc(ago(s.ts||lead.ts))+'</span>'+arrowA(link(lead.url),en?'Read':'Lire l’histoire',true)+'</div></article>';
  }).join("")+(st.length?"":'<p class="small" role="status">'+(en?"No stories available yet.":"Aucune histoire disponible pour le moment.")+'</p>')+'</div>'+cta("actualites",en?'All news':'Toutes les actualités')+'</section>';
  var H=((S.voix&&S.voix.hot)||[]).slice(0,3);
  if(H.length)h+='<section class="tile dark">'+tHead('Insiders',en?'What they say':'Ce qu’ils disent')+'<div class="tgrid3">'+H.map(function(n){
    return'<figure class="tcard q"><blockquote>'+esc(ctt(!en&&n.title_fr?n.title_fr:n.title))+'</blockquote><figcaption class="tfoot"><span class="who"><b>'+esc(n.n)+'</b><span>'+esc(n.role)+' · '+esc(ago(n.ts))+'</span></span>'+arrowA(link(n.url),en?'Open':'Voir la déclaration',true)+'</figcaption></figure>';
  }).join("")+'</div>'+cta("acteurs/voix",en?'See statements':'Voir les déclarations')+'</section>';
  var fs=((S.figs&&S.figs.figures)||[]).slice(0,3);
  if(fs.length)h+='<section class="tile dark">'+tHead(en?'Key figures':'Chiffres du jour',en?'Three numbers to remember':'Trois chiffres à retenir')+'<div class="tnums">'+fs.map(function(f){
    var ok=en&&f.title_en&&f.value_en;
    return'<div class="tnum"><span class="v">'+esc(figV(ok?f.value_en:f.value))+'</span><span class="l">'+esc(ok?f.title_en:f.title)+'</span><span class="s">'+esc(figScope(f.ts))+' · '+esc(fmtD(f.ts))+'</span></div>';
  }).join("")+'</div>'+cta("marche",en?'See the market':'Voir le marché')+'</section>';
  h+=pHome(en);
  var L=((S.layers&&S.layers.layers)||[]).filter(function(l){return l.tension!=null}).slice().sort(function(a,b){return b.tension-a.tension}).slice(0,3);
  h+='<div class="duo">';
  h+='<section class="tile half hpinf">'+tHead('Infrastructure',en?'Where it’s tight':'Là où ça coince')+'<div class="hpl">'+L.map(function(l){
    return'<div class="layer"><button class="lhead" data-go="infrastructure/'+esc(l.id)+'" aria-label="'+esc(tx(l,'name'))+'"><span class="lmain"><span class="lname">'+esc(tx(l,'name'))+'</span><span class="lstat">'+esc(shortStat(l.key_stat,en))+'</span></span><span class="lm">'+layerBar(l)+'</span><span class="lgo">'+ARW+'</span></button></div>'}).join("")+'</div>'+
     '<div class="hfoot"><button class="tlink" data-go="infrastructure">'+(en?'Explore infrastructure':'Explorer l’infrastructure')+' ›</button><button class="arw lg" data-go="infrastructure" aria-label="Infrastructure">'+ARW+'</button></div></section>';
  h+='<section class="tile half">'+tHead(en?'Map':'Carte',en?'Where the compute is':'Où est la puissance de calcul')+'<div class="tglobe"><img src="img/globe-mini.svg" alt="" width="210" height="210"></div>'+
     '<div class="hfoot"><button class="tlink" data-go="carte">'+(en?'Explore the map':'Explorer la carte')+' ›</button><button class="arw lg" data-go="carte" aria-label="'+(en?'Map':'Carte')+'">'+ARW+'</button></div></section>';
  h+='</div>';
  h+=hpDuo(en);
  el.innerHTML=h;
}
/* Accueil : phrase courte (avant le premier « ; », sans source entre parenthèses) */
function shortStat(t,en){
  t=String(t||"");if(en&&window.I18N)t=I18N.tr(t);
  t=t.split(/\s*;\s*/)[0].trim();
  var m=t.match(/^(.*?)\s*\(([^()]*)\)$/);if(m&&/[A-Za-zÀ-ÿ]{3}/.test(m[2])&&m[1])t=m[1];
  return /[.!?…]$/.test(t)?t:t+".";
}
/* Accueil : un camembert et un composant tirés au hasard, une fois par chargement de la page */
var HP={};
function hpPick(arr,k){if(!arr.length)return null;if(HP[k]==null)HP[k]=Math.floor(Math.random()*arr.length);return arr[HP[k]%arr.length]}
function hpPie(en){
  var CH=((S.shares&&S.shares.charts)||[]).filter(function(x){return x.segments&&x.segments.length>1}),c=CH.filter(function(x){return x.id==="countries"})[0]||hpPick(CH,"pie");if(!c)return"";
  var segs=c.segments,leg=segs.slice(0,5).map(function(x,i){return'<li><i style="background:'+dcol(i,x.label)+'"></i><span>'+esc(x.label)+'</span><b>'+fmtPct(x.pct)+'</b></li>'}).join("");
  return'<section class="tile half hpm">'+tHead(en?'Market':'Marché',c.title)+'<p class="hpsub">'+esc(c.metric)+' · '+esc(c.period)+'</p><div class="hpbody">'+donut(segs)+'<ul class="leg">'+leg+'</ul></div>'+
   '<p class="hpsrc">'+esc(c.source)+'</p>'+
   '<div class="hfoot"><button class="tlink" data-go="marche">'+(en?'Explore the market':'Explorer le marché')+' ›</button><button class="arw lg" data-go="marche" aria-label="'+(en?'Market':'Marché')+'">'+ARW+'</button></div></section>';
}
function hpActors(en){
  var A=(S.acteurs&&S.acteurs.actors)||[];if(!A.length)return"";
  var EX={infra:["Nvidia","TSMC","ASML"],hyper:["Amazon","Microsoft","Alphabet"],labs:["Anthropic","OpenAI","DeepSeek"]};
  var rows=["infra","hyper","labs"].map(function(g){
    var L=A.filter(function(a){return aGroup(a)===g});if(!L.length)return"";
    var names=EX[g].filter(function(n){return L.some(function(a){return a.n===n})});if(!names.length)names=L.slice(0,3).map(function(a){return a.n});
    var n=L.length;
    return'<div class="layer"><button class="lhead" data-go="acteurs" data-ag="'+g+'" aria-label="'+esc(AGN[g][en?1:0])+'"><span class="lmain"><span class="lname">'+esc(AGN[g][en?1:0])+'</span><span class="lstat">'+esc(names.join(', '))+(n>names.length?'…':'')+'</span></span><span class="lgo">'+ARW+'</span></button></div>';
  }).join("");
  return'<section class="tile half hpinf hpact">'+tHead(en?'Players':'Acteurs',en?'Who’s who in AI':'Qui fait quoi dans l’IA')+'<div class="hpl">'+rows+'</div>'+
   '<div class="hfoot"><button class="tlink" data-go="acteurs" data-ag="infra">'+(en?'Explore the players':'Explorer les acteurs')+' ›</button><button class="arw lg" data-go="acteurs" data-ag="infra" aria-label="'+(en?'Players':'Acteurs')+'">'+ARW+'</button></div></section>';
}
function hpDuo(en){var a=hpPie(en),b=hpActors(en);return a||b?'<div class="duo">'+a+b+'</div>':""}
function voixHtml(){
  var H=(S.voix&&S.voix.hot)||[];
  if(!H.length)return"";
  return'<section class="vhot"><div class="sgroup">Voix <em>les déclarations les plus reprises des dernières 48 h</em></div>'+H.map(function(n){
    var meta=[n.outlets>1?n.outlets+' médias':'',n.kind==="video"?'Vidéo':n.source,ago(n.ts)].filter(Boolean).join(' · ');
    return'<div class="vh"><div class="vhn"><b>'+esc(n.n)+'</b><span class="small">'+esc(n.role)+'</span></div><a class="vht" href="'+esc(link(n.url))+'" target="_blank" rel="noopener">'+esc(ctt(!isEn()&&n.title_fr?n.title_fr:n.title))+'</a><div class="small">'+esc(meta)+'</div></div>';
  }).join("")+'<a class="vall small" href="#acteurs/voix">Toutes les voix →</a></section>';
}
/* Chiffres clés de la Une : même carte que les chiffres du Marché ; la portée (24 h, semaine, mois) se recalcule à l'affichage */
function figScope(ts){var a=Date.now()-Date.parse(ts);return a<=864e5?"Dernières 24 h":a<=7*864e5?"Cette semaine":"Ce mois-ci"}
function figCard(f,byId){
  var en=isEn()&&f.title_en&&f.value_en&&f.sub_en,arts=(f.ids||[]).map(function(id){return byId[id]}).filter(Boolean);
  var ls=(f.links&&f.links.length)?f.links:arts.map(function(a){return{t:a.source,u:a.url}});
  var hi=f.conf?f.conf==="haute":arts.some(function(a){return a.confidence==="haute"});
  var src=ls.map(function(l){return'<a href="'+esc(link(l.u))+'" target="_blank" rel="noopener">'+esc(l.t)+' ↗</a>'}).join("");
  return'<div class="share stat1"><h4>'+esc(en?f.title_en:f.title)+'</h4><div class="bigv">'+esc(figV(en?f.value_en:f.value))+'</div><div class="sm2">'+esc(en?f.sub_en:f.sub)+'</div>'+
   '<div class="sf">'+src+(ls.length?' '+conf(hi?"haute":"moyenne"):'')+'</div><div class="fr"><span class="small"><span>'+esc(figScope(f.ts))+'</span> · <span>'+esc(fmtD(f.ts))+'</span></span></div></div>';
}
function figsHtml(byId){
  var fs=(S.figs&&S.figs.figures)||[];
  if(!fs.length)return"";
  return'<section class="figs"><div class="sgroup">Chiffres clés <em>du jour et de la semaine, chacun daté et sourcé</em></div><div class="cards3">'+fs.map(function(f){return figCard(f,byId)}).join("")+'</div></section>';
}

/* Actualités regroupées : une histoire = un titre, un résumé, et la liste des articles qui la couvrent (les filtres restent appliqués article par article) */
function groupFeed(items){
  var st=(S.stories&&S.stories.stories)||[],by={},mem={},done={},out=[];
  st.forEach(function(s){(s.ids||[]).forEach(function(id){by[id]=s})});
  items.forEach(function(x){var s=by[x.id];if(s)(mem[s.id]=mem[s.id]||[]).push(x)});
  items.forEach(function(x){
    var s=by[x.id];
    if(!s||mem[s.id].length<2){out.push({it:x});return}
    if(done[s.id])return;done[s.id]=1;out.push({g:s,arts:mem[s.id]});
  });
  return out;
}
function groupHTML(g,arts,nl){
  var en=isEn(),k='g'+g.id,open=S.open[k]?' open':'',media={},imax=1,lead=arts[0];
  arts.forEach(function(a){media[a.source]=1;if((a.importance||1)>imax)imax=a.importance||1;if((a.importance||1)>(lead.importance||1))lead=a});
  var nm=Object.keys(media).length,head=stripAttribution(tx(g,'head')||tx(lead,'title')),sum=tx(g,'summary')||(lead.pending?"":tx(lead,'summary'))||"";
  var badge=arts.length+(en?' articles':' articles')+' · '+nm+(en?' outlets':' médias');
  var MENU='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>';
  var subs=arts.map(function(a){return'<div class="gsr"'+'><span class="time">'+esc(fmtTime(a.ts))+'</span>'+ctag(a.country)+
   '<a class="ttl" href="'+esc(link(a.url))+'" target="_blank" rel="noopener">'+esc(tx(a,'title'))+'</a><span class="rsrc">'+(nl?'':fLabMini(fLabOf(a)))+esc(a.source)+cdot(a.confidence)+'</span>'+
   '<a class="rtog" href="'+esc(link(a.url))+'" target="_blank" rel="noopener" aria-label="'+(en?'Read the article':'Lire l\'article')+'">'+ARW+'</a></div>'}).join("");
  return '<div class="row grp i'+imax+open+'"'+fSAttr(fLabGroup(arts))+'><span class="time">'+esc(fmtTime(arts[0].ts))+'</span>'+ctag(lead.country)+
   '<button class="ttl gt" data-toggle="'+esc(k)+'">'+esc(head)+'</button><span class="rsrc gb">'+esc(badge)+'</span>'+
   '<button class="rtog" data-toggle="'+esc(k)+'" aria-label="'+(en?'Show the articles':'Afficher les articles')+'">'+MENU+'</button>'+(nl?'':fLabLine(fLabGroup(arts)))+
   '<div class="sum">'+(sum?'<p>'+esc(sum)+'</p>':'')+'</div><div class="gsub">'+subs+'</div></div>';
}
/* catégories (public/categories.js) : S.catg = catégorie courante ; une catégorie à couches filtre les actualités par couche */
function curCat(){return CATEGORIES.filter(function(c){return c.id===S.catg})[0]||CATEGORIES[0]}
/* Modèles et Clouds : deux sous-secteurs, classés par mots-clés (titre et résumé) ; un article peut compter dans les deux */
var PF_SUBS=[{id:"labs",label:"Laboratoires IA",label_en:"AI labs",intro:"OpenAI, Anthropic, Google DeepMind, xAI, Mistral, DeepSeek : les modèles et ceux qui les construisent.",intro_en:"OpenAI, Anthropic, Google DeepMind, xAI, Mistral, DeepSeek: the models and who builds them."},
 {id:"hyper",label:"Hyperscalers",label_en:"Hyperscalers",intro:"Microsoft, Amazon, Google, Meta, Oracle, Alibaba : les clouds sur lesquels tourne l'IA.",intro_en:"Microsoft, Amazon, Google, Meta, Oracle, Alibaba: the clouds AI runs on."}];
var PF_RE={labs:/\b(openai|chatgpt|gpt-?\d[\w.]*|sora|anthropic|claude|deepmind|gemini|xai|grok|mistral|deepseek|moonshot|kimi|qwen|zhipu|glm|minimax|cohere|perplexity|llama|meta ai|superintelligence|thinking machines|stepfun|baichuan)\b/i,
 hyper:/\b(microsoft|azure|copilot|amazon|aws|bedrock|google cloud|alphabet|vertex|oracle|oci|meta|alibaba|aliyun|tencent|huawei cloud|baidu|bytedance|volcano engine|coreweave|hyperscalers?)\b/i};
function pfOk(x){if(!S.pf||!PF_RE[S.pf])return true;return PF_RE[S.pf].test([x.title,x.title_en,x.summary,x.summary_en].filter(Boolean).join(" "))}
function pfSub(){return PF_SUBS.filter(function(p){return p.id===S.pf})[0]||null}
function catOk(x){var c=curCat();if(c.id==="plateformes"&&S.pf)return pfOk(x);return!c.layers||c.layers.indexOf(x.layer)>=0}
function catOfTab(tab){var has=function(k){return k.tabs.some(function(t){return t.split("/")[0]===tab})};
  var own=CATEGORIES.filter(function(k){return k.id!=="ia"&&k.home===tab})[0];if(own)return own.id;
  var c=curCat();if(has(c))return c.id;
  var f=CATEGORIES.filter(has)[0];return f?f.id:"ia"}
/* Panneau latéral : Secteurs (filtre) / Données (vues) ; chaque entrée de Données pointe vers l'onglet qui existe pour le secteur choisi, grisée sinon */
var PN_DATA=[
 {fr:"Général",en:"Overview",hide:1,t:{ia:"une",plateformes:"plateformes",applications:"espace"}},
 {fr:"Actualités",en:"News",t:{ia:"actualites",infra:"actualites",plateformes:"actualites",applications:"domaines"}},
 {fr:"Chaîne de valeur",en:"Value chain",dom:1,t:{infra:"infrastructure",applications:"chaine-espace"}},
 {fr:"Recherche",en:"Research",t:{ia:"recherche",plateformes:"recherche",applications:"recherche"}},
 {fr:"Insiders",en:"Insiders",t:{ia:"acteurs/voix",plateformes:"acteurs/voix",applications:"insiders-espace"}},
 {fr:"Marché",en:"Market",dom:1,t:{ia:"marche",infra:"marche",applications:"marche-espace"}},
 {fr:"Acteurs",en:"Players",t:{ia:"acteurs",plateformes:"acteurs",applications:"acteurs-espace"}},
 {fr:"Carte",en:"Map",t:{infra:"carte"}}];
function pnCur(){return(location.hash||"#une").slice(1)||"une"}
function pnOn(t,cur){if(t==="acteurs/voix")return cur.indexOf("acteurs/voix")===0;if(t==="acteurs")return(cur==="acteurs"||cur.indexOf("acteurs/")===0)&&cur.indexOf("acteurs/voix")!==0;return cur===t||cur.indexOf(t+"/")===0}
function rCats(){
  var sec=$("pn-sec"),dat=$("pn-dat");if(!sec||!dat)return;
  var en=isEn(),cat=curCat(),cur=pnCur(),dom=(S.dom&&S.dom.domains)||[{id:"space",label:"Espace",label_en:"Space"}],appCat=CATEGORIES.filter(function(k){return k.id==="applications"})[0]||{};
  var h='<button class="pn-it'+(cat.id==="ia"?' on':'')+'" data-sect="ia">'+(en?'All':'Tout')+'</button>';
  CATEGORIES.filter(function(c){return c.id!=="ia"}).forEach(function(c){
    var on=c.id===cat.id,grp=c.id==="applications"||c.id==="plateformes",open=grp&&(on||S.appOpen===c.id);
    h+='<button class="pn-it'+(grp?' grp'+(open?' open':''):(on?' on':''))+'" data-sect="'+esc(c.id)+'"'+(on?' aria-current="true"':'')+(grp?' aria-expanded="'+(open?'true':'false')+'"':'')+'>'+esc(tx(c,"label"))+'</button>';
    if(open&&c.id==="plateformes"){PF_SUBS.forEach(function(p){h+='<button class="pn-it sub'+(on&&S.pf===p.id?' sel':'')+'" data-psub="'+p.id+'">'+esc(tx(p,"label"))+'</button>'})}
    if(open&&c.id==="applications"){
      dom.forEach(function(d){h+='<button class="pn-it sub'+(on&&(S.dm||dom[0].id)===d.id?' sel':'')+'" data-pdom="'+esc(d.id)+'">'+esc(tx(d,"label"))+'</button>'});
      (appCat.soon||[]).filter(function(x){return!dom.some(function(d){return d.label===x.label||d.label_en===x.label_en})}).forEach(function(d){h+='<button class="pn-it sub soon" type="button" disabled>'+esc(tx(d,"label"))+' <em>'+(en?'soon':'bientôt')+'</em></button>'})}});
  sec.innerHTML=h;
  var dh="",curLabel="",d0=null;
  var p0=cat.id==="plateformes"?pfSub():null;
  if(p0)dh+='<div class="pn-ttl">'+esc(tx(p0,"label"))+'</div>';
  if(cat.id==="applications"){d0=dom.filter(function(d){return d.id===(S.dm||dom[0].id)})[0]||dom[0];if(d0)dh+='<div class="pn-ttl">'+esc(tx(d0,"label"))+'</div>'}
  PN_DATA.forEach(function(it){
    var t=it.t[cat.id],lab=en?it.en:it.fr;
    if(!t)return;
    if(t==="chaine-espace"&&d0&&!dmHasChain(d0))return;
        var on=pnOn(t,cur);if(on)curLabel=it.hide?"":lab;
    dh+='<button class="pn-it'+(on?' on':'')+'" data-go="'+esc(t)+'"'+(on?' aria-current="page"':'')+'>'+lab+'</button>'});
  dat.innerHTML=dh;
  var L=[["pn-l1",en?"Sectors":"Secteurs"],["pn-l2",en?"Data":"Données"],["pn-l3",en?"Languages":"Langues"],["pn-l4",en?"Theme":"Thème"]];
  L.forEach(function(x){var n=$(x[0]);if(n)n.textContent=x[1]});
  var tsw=$("tsw");if(tsw)tsw.setAttribute("aria-label",en?"Theme: light or dark":"Thème : clair ou sombre");
  var cr=$("crumb");if(cr){
    var parts=[tx(cat,"label")];if(cat.id==="ia")parts=[en?"All":"Tout"];
    if(d0)parts.push(tx(d0,"label"));if(p0)parts.push(tx(p0,"label"));
    if(cur==="retro")curLabel=en?"2026 in review":"Rétrospective 2026";
    if(curLabel)parts.push(curLabel);
    cr.innerHTML=parts.map(function(p,i){return i===parts.length-1?'<b>'+esc(p)+'</b>':'<span>'+esc(p)+'</span>'}).join('<i aria-hidden="true">/</i>');
    cr.hidden=cur==="une"&&cat.id==="ia"}
}
function setTheme(t){
  S.theme=t==="dark"?"dark":"light";
  try{localStorage.setItem("theme",S.theme)}catch(e){}
  document.documentElement.setAttribute("data-theme",S.theme);
  var sw=$("tsw");if(sw)sw.setAttribute("aria-checked",S.theme==="dark"?"true":"false");
}
function rPlateformes(){
  var el=$("v-plateformes");if(!el)return;var c=CATEGORIES.filter(function(k){return k.id==="plateformes"})[0],now=Date.now();
  var ps=pfSub(),items=S.feed.filter(function(x){return ps?pfOk(x):c.layers.indexOf(x.layer)>=0});
  var h='<h2 class="sec">'+esc(tx(ps||c,"label"))+'</h2><p class="lede">'+esc(tx(ps||c,"intro"))+'</p>'+cta("acteurs",isEn()?'See the players':'Voir les acteurs')+cta("infrastructure",isEn()?'See the underlying infrastructure':'Voir l\'infrastructure sous-jacente');
  if(!items.length)h+='<div class="empty">Aucun article pour l\'instant.</div>';
  var dayCount={};items.forEach(function(x){var k=dayKey(x.ts);dayCount[k]=(dayCount[k]||0)+1});var day="";
  var rows=groupFeed(items),total=rows.length;rows=rows.slice(0,S.plimit||60);
  rows.forEach(function(r){var t=r.g?r.arts[0].ts:r.it.ts,k=dayKey(t);if(k!==day){day=k;h+='<div class="day">'+esc(fmtDay(t))+'</div>'}h+=r.g?groupHTML(r.g,r.arts,true):rowHTML(r.it,true)});
  if(total>rows.length)h+='<div style="text-align:center;padding:24px 0"><button class="btn" data-pmore="1">Voir plus d\'articles ('+(total-rows.length)+' restants)</button></div>';
  el.innerHTML=h;
}
function rFeed(){
  var el=$("v-actualites");el.classList.toggle("essmode",!!S.top);
  var cats=[["ALL","Toutes"]].concat(Object.keys(CATS).map(function(k){return[k,CATS[k]]}));
  var items=S.feed.filter(byCountry).filter(catOk).filter(function(x){return S.cat==="ALL"||x.category===S.cat}).filter(function(x){return!S.top||x.importance>=3});
  var dupF=voixDupFn(),nDup=0;items=items.filter(function(x){if(dupF(x)){nDup++;return false}return true});
  if(S.fm)items=items.filter(function(x){return fFlOk(fLabOf(x))});
  var nqv=S.fm?"":nz(S.nq).trim();
  if(nqv)items=items.filter(function(x){return nz([x.title,x.title_en,x.summary,x.summary_en,x.source].join(" ")).indexOf(nqv)>=0});
  var cn=COUNTRIES.filter(function(c){return c[0]===S.country})[0][1],cl=S.cat==="ALL"?"Toutes":CATS[S.cat];
  var panel="";
  if(S.fo==="pays")panel='<div class="fpanel">'+COUNTRIES.map(function(c){return'<button class="chip'+(S.country===c[0]?' on':'')+'" data-c="'+c[0]+'">'+c[1]+'</button>'}).join("")+'</div>';
  if(S.fo==="cat")panel='<div class="fpanel">'+cats.map(function(c){return'<button class="chip'+(S.cat===c[0]?' on':'')+'" data-cat="'+c[0]+'">'+c[1]+'</button>'}).join("")+'</div>';
  var cc=curCat(),h='<h2 class="sec">'+(isEn()?'News':'Actualités')+'</h2><p class="lede">'+(isEn()?'Collected news, from the most recent to the oldest.':'Les informations collectées, de la plus récente à la plus ancienne.')+'</p>'+
   '<div class="toolbar frow">'+(S.fm?fFlChips():'')+'<button class="chip fb'+(S.fo==="pays"?' open':'')+(S.country!=="ALL"?' set':'')+'" data-fo="pays">Pays : '+esc(cn)+' <span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button><button class="chip fb'+(S.fo==="cat"?' open':'')+(S.cat!=="ALL"?' set':'')+'" data-fo="cat">Catégorie : '+esc(cl)+' <span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button><span class="sp"></span>'+(S.fm?'':'<input id="nq" class="vsearch" type="search" placeholder="Rechercher" value="'+esc(S.nq)+'" aria-label="Rechercher une actualité">')+'<button class="chip'+(S.top?' on':'')+'" data-top="1">Essentiel seulement</button></div>'+panel;
  if(!items.length)h+='<div class="empty">Aucune actualité pour ces filtres.</div>';
  var dayCount={};items.forEach(function(x){var d=dayKey(x.ts);dayCount[d]=(dayCount[d]||0)+1});var day="";
  var rows=groupFeed(items),total=rows.length;rows=rows.slice(0,S.limit);
  rows.forEach(function(r){
    var t=r.g?r.arts[0].ts:r.it.ts,d=dayKey(t);
    if(d!==day){day=d;h+='<div class="day">'+esc(fmtDay(t))+'</div>'}
    h+=r.g?groupHTML(r.g,r.arts,true):rowHTML(r.it,true);
  });
  if(total>rows.length)h+='<div style="text-align:center;padding:24px 0"><button class="btn" data-more="1">Voir '+Math.min(120,total-rows.length)+' actualités de plus ('+(total-rows.length)+' restantes)</button></div>';
  el.innerHTML=h;
}

function rMarket(){
  var m=S.market,el=$("v-marche");
  var maxUS=250;
  var cu=m.capex_us.map(function(c){
    var lo=c.low/maxUS*100,hi=c.high/maxUS*100;
    var val=c.low===c.high?c.low:c.low+"–"+c.high;
    var fill=c.low===c.high?'<div class="fill" style="width:'+hi+'%"></div>':'<div class="fill" style="width:'+lo+'%"></div><div class="rng" style="left:'+lo+'%;width:'+(hi-lo)+'%"></div>';
    return'<tr><td>'+esc(c.name)+'</td><td><div class="cv">'+val+' Md$</div><div class="track">'+fill+'</div></td><td>'+esc(c.note)+' <a href="'+esc(link(c.url))+'" target="_blank" rel="noopener" class="small">'+esc(c.source)+'</a>, '+esc(c.as_of)+'</td></tr>';
  }).join("");
  var cc=m.capex_cn.map(function(c){return'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.value)+'</td><td>'+esc(c.note)+' <a href="'+esc(link(c.url))+'" target="_blank" rel="noopener" class="small">'+esc(c.source)+'</a></td></tr>'}).join("");
  var rev=m.revenue.slice();
  var maxR=Math.max.apply(null,m.revenue.map(function(r){return r.num}));
  var rv=rev.length?rev.map(function(r){return'<div class="bar"><div class="nm">'+esc(r.name)+'</div><div class="track"><div class="fill'+(r.country==="CN"?' cn':'')+'" style="width:'+Math.max(2,r.num/maxR*100)+'%"></div></div><div class="val">'+esc(r.value)+' Md$</div><div class="nt">'+esc(r.note)+' · <a href="'+esc(link(r.url))+'" target="_blank" rel="noopener">'+esc(r.source)+'</a>, '+esc(r.as_of)+' · '+conf(r.confidence)+'</div></div>'}).join(""):'<div class="empty">Aucune donnée de revenus pour ce pays.</div>';
  var cxUS=S.mkcx!=="cn";
  var det=mkSect("Qui dépense","Capex annoncé par les géants",'<div class="segw"><span class="seg2" role="tablist" aria-label="Pays"><button type="button" role="tab" aria-selected="'+cxUS+'" class="'+(cxUS?'on':'')+'" data-cx="us">États-Unis</button><button type="button" role="tab" aria-selected="'+!cxUS+'" class="'+(cxUS?'':'on')+'" data-cx="cn">Chine</button></span></div>'+
    (cxUS?'<div class="panel"><div class="sub">Guidance annuelle 2026, en milliards de dollars. Zone claire = fourchette.</div><table class="table cx"><colgroup><col style="width:24%"><col style="width:26%"><col></colgroup><thead><tr><th>Société</th><th>Guidance</th><th>Détail</th></tr></thead><tbody>'+cu+'</tbody></table></div>'
    :'<div class="panel"><div class="sub">Montants en yuans, comparables au capex américain à un facteur de 5 à 7 près.</div><table class="table cx"><colgroup><col style="width:24%"><col style="width:26%"><col></colgroup><thead><tr><th>Société</th><th>Montant</th><th>Détail</th></tr></thead><tbody>'+cc+'</tbody></table></div>'))+
   mkSect("Qui gagne","Revenus de l\'IA",'<div class="panel"><div class="sub">Run-rate annualisé, en milliards de dollars.</div>'+rv+'</div><div class="note"><b>À lire avant de comparer.</b> '+esc(m.caveat)+'</div>')+
   secPanel();
  var en=isEn(),cur=null;ETAGES.forEach(function(x){if(x[3]===S.mk)cur=x});
  if(cur){
    el.innerHTML='<a class="back" href="#marche">'+(en?'← Market':'← Marché')+'</a><h2 class="sec">'+esc(cur[1])+'</h2><p class="lede">'+esc(cur[2])+'</p>'+sommaire(cur[3])+etagePage(cur,cur[0]===4?det:"");
    return;
  }
  el.innerHTML='<h2 class="sec">Marché</h2><p class="lede">'+(en?'Who spends, who earns, who leads. Sourced figures: the date and source appear under each number.':'Qui dépense, qui gagne de l\'argent, qui compte. Chiffres sourcés ; la date et la source figurent sous chaque donnée.')+'</p>'+
   '<section class="tile">'+tHead(en?'Key figures':'Chiffres clés',en?'The market at a glance':'L’essentiel du marché')+'<div class="cards3">'+hubCards().map(statCard).join("")+'</div></section>'+
   ETAGES.map(mkTile).join("")+mkSuivi();
}


function dcol(i,label){return/^(autres?|other)/i.test(label||"")?"var(--cg)":"var(--c"+(Math.min(i,5)+1)+")"}
function fmtPct(v){return isEn()?String(v)+"%":String(v).replace(".",",")+" %"}
function donut(segs,mid){
  /* même anneau que la répartition haussier / baissier : fond gris, arcs arrondis séparés ; palette inchangée */
  var tot=segs.reduce(function(a,x){return a+x.pct},0),C=2*Math.PI*44,CAP=9,GAP=3,a=0,out='<circle class="rt" cx="50" cy="50" r="44"/>';
  segs.forEach(function(x,i){
    var len=x.pct/tot*C,ti='<title>'+esc(x.label)+' : '+fmtPct(x.pct)+'</title>',col=dcol(i,x.label);
    if(segs.length===1)out+='<circle cx="50" cy="50" r="44" style="stroke:'+col+'" transform="rotate(-90 50 50)">'+ti+'</circle>';
    else out+='<circle cx="50" cy="50" r="44" style="stroke:'+col+'" stroke-dasharray="'+Math.max(.01,len-CAP-GAP).toFixed(2)+' '+C.toFixed(2)+'" stroke-dashoffset="'+(-(a+(CAP+GAP)/2)).toFixed(2)+'" transform="rotate(-90 50 50)">'+ti+'</circle>';
    a+=len;
  });
  return'<div class="hpring fring donut" role="img" aria-label="Répartition"><svg viewBox="0 0 100 100" aria-hidden="true">'+out+'</svg>'+(mid!=null?'<span class="rn"><b>'+esc(String(mid).replace(".",","))+'</b><i>%</i></span>':'')+'</div>';
}
function shareFresh(c){
  var days=c.checked_at?Math.floor((Date.now()-new Date(c.checked_at).getTime())/86400000):null;
  var t='';
  if(c.check_error||(days!=null&&days>14))t+='<div class="sf small warn">'+(c.check_error?'Dernière relecture impossible : chiffre conservé, à vérifier.':'Non relu depuis '+days+' jours : à vérifier.')+'</div>';
  return t;
}
function shareCard(c){
  var leg=c.segments.map(function(x,i){return'<li><i style="background:'+dcol(i,x.label)+'"></i><span>'+esc(x.label)+'</span><b>'+fmtPct(x.pct)+'</b></li>'}).join("");
  return'<div class="share"><h4>'+esc(c.title)+'</h4><div class="sm">'+esc(c.metric)+' · '+esc(c.period)+'</div>'+
   '<div class="sbody">'+donut(c.segments)+'<ul class="leg">'+leg+'</ul></div>'+
   '<div class="sf"><a href="'+esc(link(c.url))+'" target="_blank" rel="noopener">'+esc(c.source)+' ↗</a> '+conf(c.confidence)+'</div>'+(c.links&&c.links.length?'<div class="srcs">'+srcLinks(c.links)+'</div>':'')+'<div class="fr">'+shareFresh(c)+'</div>'+
   '<details class="why"><summary>Limites</summary><div class="sc">'+esc(c.caveat)+'</div></details></div>';
}
/* Les 6 chiffres génériques de l'accueil du Marché : adoption, usage, argent, infrastructure. Les valeurs tirées des courbes suivent leur dernier point. */
function hubCards(){
  var en=isEn(),M=S.market||{},cvs=(S.series&&S.series.curves)||[],today=new Date().toISOString().slice(0,10);
  var cv=function(id){return cvs.filter(function(c){return c.id===id})[0]};
  var pts=function(c,i){var x=c&&c.series&&c.series[i||0];return x&&x.points?x.points.slice().sort(function(a,b){return ms(a.d)-ms(b.d)}):[]};
  var nb=function(x,d){return Number(x).toLocaleString(loc(),{maximumFractionDigits:d==null?1:d})};
  var big=function(v){return v>=1000?nb(v/1000)+(en?' bn':' Md'):nb(v,0)+' M'};
  var out=[];
  (M.hub||[]).forEach(function(h){
    var c,p,f,l,o=null;
    if(h.from==="tile"){var t=(M.tiles||[]).filter(function(x){return x.id===h.id})[0];if(t)o={title:t.label,value:t.value,sub:t.sub,url:t.u,source:t.src,confidence:t.confidence||"moyenne",as_of:t.as_of};}
    else if(h.from==="stat"){o=((S.ind&&S.ind.stats)||[]).filter(function(x){return x.id===h.id})[0]||null}
    else{
      c=cv(h.id);p=pts(c,h.series);if(!c||!p.length)return;
      l=p[p.length-1];f=p[0];
      if(h.id==="btos"){o={title:en?'US businesses using AI':'Entreprises américaines qui utilisent l’IA',value:nb(l.v)+' %',sub:en?'of all US businesses used AI in the last two weeks · '+nb(f.v)+' % on '+fmtD(f.d)+' ('+(l.v>=f.v?'+':'')+nb(l.v-f.v)+' points)':'de toutes les entreprises américaines ont utilisé l’IA ces deux dernières semaines · '+nb(f.v)+' % le '+fmtD(f.d)+' ('+(l.v>=f.v?'+':'−')+nb(Math.abs(l.v-f.v))+' points)',source:'Census Bureau (BTOS)',url:c.url,confidence:'haute',as_of:fmtD(l.d),caveat:c.caveat}}
      else if(h.id==="users"){o={title:en?'ChatGPT weekly users':'ChatGPT, utilisateurs actifs par semaine',value:big(l.v),sub:en?'weekly active users · '+big(f.v)+' on '+fmtD(f.d):'utilisateurs actifs par semaine · '+big(f.v)+' le '+fmtD(f.d)+(f.v>0&&l.v/f.v>=1.5?' (×'+nb(l.v/f.v)+')':''),source:l.src,url:l.url,confidence:'moyenne',as_of:fmtD(l.d),caveat:c.caveat}}
      else if(h.id==="dc_power"){var past=p.filter(function(x){return x.d<=today}),pa=past[past.length-1],fu=p.filter(function(x){return x.d>today}).pop();if(!pa)return;
        o={title:en?'Data centers’ electricity use':'Électricité consommée par les datacenters',value:nb(pa.v,0)+' TWh',sub:(en?'per year worldwide in ':'par an dans le monde en ')+pa.d.slice(0,4)+(fu?(en?' · '+nb(fu.v,0)+' TWh projected for '+fu.d.slice(0,4)+' (base scenario)':' · '+nb(fu.v,0)+' TWh projetés en '+fu.d.slice(0,4)+' (scénario de base)'):''),source:en?'IEA, relayed by the press':'IEA, relayé par la presse',url:pa.url,confidence:'moyenne',as_of:en?'IEA estimate, April 2026':'estimation de l’IEA, avril 2026',caveat:c.caveat}}
    }
    /* chiffres lus à la SEC (data/marche-live.json) : remplacent le texte saisi à la main, qui reste la valeur de repli */
    var lv=S.live;
    if(o&&lv&&h.id==="capex2026"&&lv.capex_real&&lv.capex_real.companies){var cr=lv.capex_real,ends=cr.companies.map(function(x){return x.end}).sort(),late=cr.companies.filter(function(x){return x.end!==ends[0]});
      o={title:en?'Capex of the 5 giants, last 12 months':'Capex des 5 géants, 12 derniers mois',value:nb(cr.value/1e9,0)+' Md$',sub:(en?'filed with the SEC: ':'déclaré à la SEC : ')+cr.companies.map(function(x){return x.name+' '+nb(x.value/1e9,0)}).join(' · ')+(o.value?(en?' · guided for 2026: ':' · prévu pour 2026 : ')+o.value+' ('+o.source+')':''),links:cr.companies.map(function(x){return{t:x.name,u:x.url}}),confidence:"haute",as_of:(en?'to ':'au ')+fmtD(ends[0])+(late.length?' ('+late.map(function(x){return x.name+' : '+fmtD(x.end)}).join(', ')+')':'')}}
    if(o&&lv&&h.id==="debt_2026"&&lv.debt&&lv.debt.companies){var db=lv.debt;
      o={title:o.title,value:'≈ '+nb(db.value/1e9,0)+' Md$',sub:(en?'New debt raised from ':'Dette nouvelle levée du ')+fmtD(db.start)+(en?' to ':' au ')+fmtD(db.end)+' · '+db.companies.map(function(x){return x.name+' '+nb(x.value/1e9)}).join(' · ')+(en?'. Microsoft and Oracle not counted.':'. Microsoft et Oracle ne sont pas comptés.'),links:db.companies.map(function(x){return{t:x.name,u:x.url}}),confidence:"haute",as_of:(en?'to ':'au ')+fmtD(db.end)+(en?' (10-Q filings)':' (10-Q déposés)'),caveat:o.caveat}}
    if(o)out.push(o);
  });
  return out;
}
var ETAGES=[
  [1,"Compute","Qui construit et possède la puissance de calcul ?","compute"],
  [2,"Modèles","Qui fabrique les meilleurs modèles, à quel écart, et à quel prix ?","modeles"],
  [3,"Adoption","Qui utilise l\'IA : grand public, entreprises, volume d\'usage ?","adoption"],
  [4,"Financement et revenus","Combien est investi, qui le finance, et quels revenus en sortent ?","financement"],
  [5,"Perspectives et risques","Ce qui est prévu, ce qui arrive et les risques.","perspectives"]
];
var MK_SHORT=["Compute","Modèles","Adoption","Financement","Perspectives"];
function mkCta(i){var en=isEn();return en?["See compute","See models","See adoption","See financing","See outlook and risks"][i]:["Voir le compute","Voir les modèles","Voir l’adoption","Voir le financement","Voir perspectives et risques"][i]}
function sommaire(cur){
  return'<div class="segw mkseg"><span class="seg2" role="tablist" aria-label="Sommaire du marché">'+ETAGES.map(function(e,i){return'<a role="tab" aria-selected="'+(e[3]===cur)+'" class="'+(e[3]===cur?'on':'')+'" href="#marche/'+e[3]+'">'+esc(MK_SHORT[i])+'</a>'}).join("")+'</span></div>';
}
function capexPie(){
  var d=S.sec;if(!d||!d.companies)return null;
  var cs=d.companies.filter(function(c){return c.capex&&c.capex.value>0});
  if(cs.length<3)return null;
  var tot=cs.reduce(function(a,c){return a+c.capex.value},0),end=cs.reduce(function(a,c){return c.capex.end>a?c.capex.end:a},"");
  var segs=cs.map(function(c){return{label:c.name,pct:Math.round(1000*c.capex.value/tot)/10}}).sort(function(a,b){return b.pct-a.pct});
  return{id:"capex_geants",etage:4,rank:2,title:"Qui dépense le plus en capex",metric:"Part du capex des cinq géants sur les douze derniers mois",period:"Périodes propres à chaque société, jusqu\'à fin "+fmtD(end),segments:segs,source:"SEC (10-K et 10-Q)",url:"https://www.sec.gov/edgar/search/",confidence:"haute",caveat:"Parts calculées entre ces cinq sociétés seulement : ce n\'est pas leur part du capex mondial. Capex déclaré (immobilisations corporelles) ; les exercices sont décalés (Oracle, Microsoft).",auto:true,checked_at:d.updated_at};
}
function piesFor(pred){
  var out={};
  ((S.shares&&S.shares.charts)||[]).forEach(function(c){if(pred(c))out[c.id]=c});
  ((S.series&&S.series.pies)||[]).forEach(function(c){if(pred(c)&&c.segments&&c.segments.length)out[c.id]=c});
  var k=capexPie();if(k&&pred(k))out[k.id]=k;
  return Object.keys(out).map(function(i){return out[i]}).sort(function(a,b){return(a.rank||9)-(b.rank||9)});
}
var DASH=["","6 3","2 3","8 3 2 3","1 2.5"];
function shortUnit(u){return/%/.test(u)?" %":/dollars/.test(u)?" Md$":/H100/.test(u)?" M H100e":/utilisateurs/.test(u)?" M":/FLOP/.test(u)?" FLOP":/TWh/.test(u)?" TWh":""}
function fmtUsd(v){return(v>=100?Math.round(v):v>=1?Math.round(v*100)/100:+v.toPrecision(2)).toLocaleString(loc(),{maximumFractionDigits:6})+" $"}
function fmtVal(c,v){
  if(c.fmt==="usd")return fmtUsd(v);
  if(c.scale==="log"){var e=Math.floor(Math.log10(v)),m=v/Math.pow(10,e);return String(Math.round(m*10)/10).replace(".",",")+"e"+e}
  var n=Math.abs(v)>=100?Math.round(v):Math.round(v*10)/10;
  return n.toLocaleString(loc())+shortUnit(c.unit)
}
function ms(d){return Date.parse(String(d).slice(0,10)+"T00:00:00Z")}
function fmtM(t){return new Date(t).toLocaleDateString(loc(),{month:"short",year:"2-digit",timeZone:"UTC"})}
function lineChart(c){
  var W=340,H=196,L=c.fmt==="usd"?58:40,R=10,T=10,B=24,ser=(c.series||[]).filter(function(x){return x.points&&x.points.length});
  if(!ser.length)return'<div class="empty small">Données en cours de collecte.</div>';
  var log=c.scale==="log",all=[];ser.forEach(function(x){x.points.forEach(function(p){all.push(p)})});
  var t0=Math.min.apply(null,all.map(function(p){return ms(p.d)})),t1=Math.max.apply(null,all.map(function(p){return ms(p.d)}));
  if(t1===t0)t1=t0+86400000*30;
  var vmax=Math.max.apply(null,all.map(function(p){return p.v})),vmin=log?Math.min.apply(null,all.map(function(p){return p.v})):0,y0,y1,ticks=[];
  if(log){y0=Math.floor(Math.log10(vmin));y1=Math.ceil(Math.log10(vmax));if(y1-y0<2)y1=y0+2;var st=Math.ceil((y1-y0)/4);for(var e=y0;e<=y1;e+=st)ticks.push(e)}
  else{var raw=vmax*1.05,mag=Math.pow(10,Math.floor(Math.log10(raw))),cand=[];[mag/10,mag].forEach(function(b){[1,2,2.5,5].forEach(function(k){cand.push(k*b)})});cand.push(mag*10);var stp=cand.filter(function(k){return raw/k<=5})[0]||mag*10;y1=Math.ceil(raw/stp)*stp;y0=0;for(var v=0;v<=y1+1e-9;v+=stp)ticks.push(v)}
  var X=function(t){return L+(t-t0)/(t1-t0)*(W-L-R)},Y=function(v){var q=log?(Math.log10(v)-y0)/(y1-y0):(v-y0)/(y1-y0);return T+(1-q)*(H-T-B)};
  var g='';
  ticks.forEach(function(k){var yy=Y(log?Math.pow(10,k):k).toFixed(1);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" class="gl"/><text x="'+(L-5)+'" y="'+(+yy+3)+'" text-anchor="end" class="ax">'+(log?(c.fmt==='usd'?fmtUsd(Math.pow(10,k)):'1e'+k):(k>=1000?k.toLocaleString("fr-FR"):String(k).replace(".",",")))+'</text>'});
  var xt=[],span=t1-t0,yrsSpan=span/(365.25*86400000),stepM=yrsSpan<=1.3?3:(yrsSpan<=3.3?6:(yrsSpan<=7?12:24));
  var mm0=new Date(t0).getUTCFullYear()*12+new Date(t0).getUTCMonth();
  for(var mm=Math.ceil((mm0+1)/stepM)*stepM;;mm+=stepM){var tt=Date.UTC(Math.floor(mm/12),mm%12,1);if(tt>t1)break;xt.push([tt,stepM>=12?String(Math.floor(mm/12)):fmtM(tt)])}
  xt.forEach(function(x){var xx=X(x[0]).toFixed(1);g+='<line x1="'+xx+'" x2="'+xx+'" y1="'+(H-B)+'" y2="'+(H-B+3)+'" class="gl2"/><text x="'+xx+'" y="'+(H-6)+'" text-anchor="middle" class="ax">'+esc(x[1])+'</text>'});
  var col=function(i){return"var(--c"+(Math.min(i,5)+1)+")"};
  ser.forEach(function(x,i){
    var pts=x.points.slice().sort(function(a,b){return ms(a.d)-ms(b.d)}),d="";
    pts.forEach(function(p,k){var px=X(ms(p.d)).toFixed(1),py=Y(p.v).toFixed(1);d+=(k?(x.step?'H'+px+'V'+py:'L'+px+' '+py):'M'+px+' '+py)});
    if(x.step&&pts.length){d+='H'+(W-R)}
    g+='<path d="'+d+'" fill="none" style="stroke:'+col(i)+'" stroke-width="1.7" stroke-linejoin="round"'+((x.dashed?"4 3":DASH[i])?' stroke-dasharray="'+(x.dashed?"4 3":DASH[i])+'"':'')+'/>';
    var dots=pts.length<=12;
    pts.forEach(function(p,k){if(dots||k===pts.length-1){g+='<circle cx="'+X(ms(p.d)).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="'+(k===pts.length-1?2.8:2)+'" style="fill:'+col(i)+'"><title>'+esc(x.name+(p.name?" — "+p.name:"")+" · "+fmtD(p.d)+" : "+fmtVal(c,p.v)+(p.src?" ("+p.src+")":""))+'</title></circle>'}});
  });
  var leg=ser.map(function(x,i){
    var last=x.points.slice().sort(function(a,b){return ms(a.d)-ms(b.d)}).pop(),ds=x.dashed?"4 3":DASH[i];
    return'<li><svg width="22" height="8" viewBox="0 0 22 8" aria-hidden="true"><path d="M0 4H22" style="stroke:'+col(i)+'" stroke-width="2"'+(ds?' stroke-dasharray="'+ds+'"':'')+' fill="none"/></svg><span>'+esc(x.name)+'</span><b>'+esc(fmtVal(c,last.v))+'</b>'+deltaChip(c,x)+'</li>'}).join("");
  return'<svg class="lc" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(c.title)+'">'+g+'</svg><ul class="leg lg">'+leg+'</ul>';
}
function deltaChip(c,x){
  var p=x.points.slice().sort(function(a,b){return ms(a.d)-ms(b.d)});
  if(p.length<2)return'<em class="dl"></em>';
  var a=p[p.length-2].v,b=p[p.length-1].v,t;
  if(!(a>0)||a===b)return'<em class="dl"></em>';
  if(c.fmt==="usd")t=String(Math.abs(Math.round((b/a-1)*100)))+" %";
  else if(c.scale==="log")t="×"+String(Math.round(b/a*10)/10).replace(".",",");
  else if(/%/.test(c.unit||""))t=String(Math.abs(Math.round((b-a)*10)/10)).replace(".",",")+" pt";
  else t=String(Math.abs(Math.round((b/a-1)*100)))+" %";
  if(t==="0 pt"||t==="0 %")return'<em class="dl"></em>';
  return'<em class="dl '+(b>a?"up":"dn")+'" title="Variation depuis le point précédent">'+(b>a?"▲ ":"▼ ")+t+'</em>';
}
function curveFresh(c){
  if(c.asof_note)return'<div class="sf small">'+esc(c.asof_note)+'</div>';
  var all=[];(c.series||[]).forEach(function(x){(x.points||[]).forEach(function(p){all.push(p.d)})});
  var last=all.sort().pop(),t='';
  if(c.auto){
    var days=c.checked_at?Math.floor((Date.now()-new Date(c.checked_at).getTime())/86400000):null;
    t=last?'<div class="sf small">Dernier point : '+esc(fmtD(last))+'</div>':'';
    if(c.check_error||(days!=null&&days>14))t+='<div class="sf small warn">'+(c.check_error?'Dernière relecture impossible : courbe conservée, à vérifier.':'Non relu depuis '+days+' jours : à vérifier.')+'</div>';
  }else{
    var age=last?Math.floor((Date.now()-ms(last))/86400000):null;
    t=last?'<div class="sf small">Dernier point : '+esc(fmtD(last))+'</div>':'';
    if(age!=null&&age>120)t+='<div class="sf small warn">Dernier point vieux de '+age+' jours : à actualiser.</div>';
  }
  return t;
}
function pointList(c){
  if(c.auto)return"";
  var rows=[];(c.series||[]).forEach(function(x){(x.points||[]).slice().sort(function(a,b){return ms(a.d)-ms(b.d)}).forEach(function(p){rows.push('<li><b>'+esc(x.name)+'</b> · '+esc(fmtD(p.d))+' : '+esc(fmtVal(c,p.v))+' · '+(p.url?'<a href="'+esc(link(p.url))+'" target="_blank" rel="noopener">'+esc(p.src||"source")+' ↗</a>':esc(p.src||""))+'</li>')})});
  return rows.length?'<ul class="pl">'+rows.join("")+'</ul>':"";
}
function curveCard(c){
  return'<div class="share curve"><h4>'+esc(c.title)+'</h4><div class="sm">'+esc(c.unit)+'</div><div class="lcw">'+lineChart(c)+'</div>'+
   '<div class="sf"><a href="'+esc(link(c.url))+'" target="_blank" rel="noopener">'+esc(c.source)+' ↗</a></div><div class="fr">'+curveFresh(c)+'</div>'+
   '<details class="why"><summary>Limites'+(c.auto?'':' et points sourcés')+'</summary><div class="sc">'+esc(c.caveat)+'</div>'+pointList(c)+'</details></div>';
}
function statCard(c){
  return'<div class="share stat1"><h4>'+esc(c.title)+'</h4><div class="bigv">'+esc(c.value)+'</div><div class="sm2">'+esc(c.sub)+'</div>'+
   (c.links&&c.links.length?'<div class="sf">'+srcLinks(c.links)+' '+conf(c.confidence)+'</div>':'<div class="sf"><a href="'+esc(link(c.url))+'" target="_blank" rel="noopener">'+esc(c.source)+' ↗</a> '+conf(c.confidence)+'</div>')+(c.as_of?'<div class="fr"><span class="small">'+esc(c.as_of)+'</span></div>':'')+
   (c.caveat?'<details class="why"><summary>Limites</summary><div class="sc">'+esc(c.caveat)+'</div></details>':'')+'</div>';
}
function nvidiaShare(){
  var p=((S.series&&S.series.pies)||[]).filter(function(x){return x.id==="designers"})[0];if(!p)return null;
  var seg=(p.segments||[]).filter(function(x){return x.label==="Nvidia"})[0];return seg?{pct:seg.pct,period:p.period}:null;
}
function riskCard(r){
  var v=r.value;
  if(r.id==="nvidia"){var n=nvidiaShare();if(!n)return"";v="≈ "+fmtPct(Math.round(n.pct))+" du compute vendu"}
  return'<div class="share stat1"><h4>'+esc(r.title)+'</h4><div class="bigv">'+esc(v)+'</div><div class="sm2">'+esc(r.sub)+'</div><div class="sf"><a href="'+esc(link(r.url))+'" target="_blank" rel="noopener">'+esc(r.source)+' ↗</a></div><div class="fr"><span class="small">'+esc(r.as_of)+'</span></div></div>';
}
function pctTxt(p){return isEn()?(p<1?"< 1%":Math.round(p).toLocaleString(loc())+"%"):(p<1?"< 1 %":Math.round(p).toLocaleString(loc())+" %")}
function timeline(cat,today){
  var t0=ms(today),t1=t0+183*86400000,span=t1-t0,rows=[],lanes=[],i;
  cat=cat.filter(function(c){return ms(c.date)<=t1}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0});
  var dots=cat.map(function(c,n){
    var x=Math.max(0,Math.min(100,(ms(c.date)-t0)/span*100)),l=0;
    while(lanes[l]!=null&&x-lanes[l]<3.4)l++;
    lanes[l]=x;
    return'<span class="tdot" style="left:'+x.toFixed(2)+'%;top:'+(l*20+2)+'px" title="'+esc(c.label+" : "+c.title)+'">'+(n+1)+'</span>';
  }).join("");
  var ticks="",d=new Date(t0);d=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1);
  for(;d<=t1;){var dd=new Date(d);if((d-t0)/span*100>=13)ticks+='<span class="tmon" style="left:'+((d-t0)/span*100).toFixed(2)+'%">'+esc(dd.toLocaleDateString(loc(),{month:"short",timeZone:"UTC"})+(dd.getUTCMonth()===0?" "+dd.getUTCFullYear():""))+'</span>';d=Date.UTC(dd.getUTCFullYear(),dd.getUTCMonth()+1,1)}
  var ax='<div class="tax" style="height:'+(lanes.length*20+34)+'px"><span class="tmon tnow" style="left:0">aujourd\'hui</span>'+ticks+'<div class="tline" style="top:'+(lanes.length*20+6)+'px"></div>'+dots+'</div>';
  var li=cat.map(function(c,n){
    var pr=(c.probs||[]).slice().sort(function(a,b){return b.p-a.p});
    var pb=pr.length?pr.map(function(q,k){return'<div class="tpr'+(k?' sec':'')+'"><span>'+esc(q.label)+'</span><b>'+pctTxt(q.p)+'</b><i><u style="width:'+Math.max(1,Math.round(q.p))+'%"></u></i></div>'}).join("")+(c.probs_at?'<span class="small mute">Pari Polymarket au '+esc(fmtD(c.probs_at))+'</span>':''):'<span class="small mute">Pas de probabilité publiée</span>';
    return'<li><span class="tn">'+(n+1)+'</span><div class="tdt">'+esc(c.label)+(c.date===today?' · aujourd\'hui':'')+'<span class="tk">'+esc(c.kind||"")+'</span></div><div class="tbd"><b>'+esc(c.title)+'</b><p>'+esc(c.detail)+'</p><span class="small mute">'+esc(c.status)+' · </span><span class="srcs inl">'+srcLinks(c.sources)+'</span></div><div class="tpb">'+pb+'</div></li>';
  }).join("");
  return'<div class="tl">'+ax+'<ol class="tlist">'+li+'</ol></div>';
}
function outlookHTML(){
  var o=S.outlook;if(!o)return mkSect("Perspectives","Indisponibles",'');
  var today=new Date().toISOString().slice(0,10),h='';
  var rk=(o.risks||[]).map(riskCard).join("");
  if(rk)h+=mkSect("Risques","Trois indicateurs de risque",(o.risks_note?'<p class="lede mkl0">'+esc(o.risks_note)+'</p>':'')+'<div class="cards3">'+rk+'</div>');
  var cat=(o.catalysts||[]).filter(function(c){return c.date>=new Date(Date.now()-2*86400000).toISOString().slice(0,10)});
  if(cat.length)h+=mkSect("Calendrier","Les six prochains mois",'<details class="details sec2" id="m-cal" open><summary><span>Événements datés</span><em>avec la probabilité de chacun</em></summary>'+timeline(cat,today)+'<p class="small mute" style="margin:8px 0 0">'+esc(o.catalysts_note)+'</p></details>');
  return h;
}
function etageData(n){
  var rk=function(a,b){return(a.rank||9)-(b.rank||9)};
  return{pies:piesFor(function(c){return c.etage===n}),cur:((S.series&&S.series.curves)||[]).filter(function(c){return c.etage===n}).sort(rk),st:((S.ind&&S.ind.stats)||[]).filter(function(c){return c.etage===n}).sort(rk)};
}
function mkHeads(n){
  var d=etageData(n),out=[],en=isEn();
  if(n===5&&S.outlook)(S.outlook.risks||[]).forEach(function(r){var v=String(r.value||""),rest="";if(r.id==="nvidia"){var q=nvidiaShare();if(!q)return;v="≈ "+fmtPct(Math.round(q.pct))}if(isEn()&&window.I18N&&r.id!=="nvidia")v=I18N.tr(v);var m=v.match(/^[≈><~\s]*\$?\d[\d\s.,]*\s?(?:%|Md\$|bn\$|tn\$|T\$|M\$|\$)?/);if(m&&m[0].length<v.length){rest=v.slice(m[0].length).trim();v=m[0].trim()}out.push({v:v,l:r.title,s:(rest?rest+" · ":"")+(r.as_of||"")})});
  d.pies.slice(0,3).forEach(function(c){var t=(c.segments||[]).filter(function(x){return!/^(autres?|other)/i.test(x.label||"")}).sort(function(a,b){return b.pct-a.pct})[0];if(t)out.push({v:pctTxt(t.pct),l:c.title,s:(en&&window.I18N?I18N.tr(t.label):t.label)+(en?' leads':' en tête')})});
  d.st.forEach(function(c){out.push({v:c.value,l:c.title,s:c.as_of||""})});
  d.cur.forEach(function(c){var x=(c.series||[])[0];if(!x||!x.points||!x.points.length)return;var p=x.points.slice().sort(function(a,b){return ms(a.d)-ms(b.d)}).pop();out.push({v:fmtVal(c,p.v),l:c.title,s:x.name+" · "+fmtD(p.d)})});
  return out.slice(0,3);
}
function mkTile(e,i){
  var hs=mkHeads(e[0]);
  return'<section class="tile">'+tHead(e[1],e[2].replace(/\.$/,""))+(hs.length?'<div class="tnums n'+hs.length+'">'+hs.map(function(h){return'<div class="tnum"><span class="v">'+esc(h.v)+'</span><span class="l">'+esc(h.l)+'</span><span class="s">'+esc(h.s)+'</span></div>'}).join("")+'</div>':'')+cta("marche/"+e[3],mkCta(i))+'</section>';
}
function mkSuivi(){
  var R=S.revue,en=isEn();
  var ap=((R&&R.applied)||[]).slice(0,5);
  var h='<section class="tile">'+tHead(en?'Tracking':'Suivi',en?'Automatic updates':'Mises à jour automatiques');
  h+='<p class="lede mkl0">'+(en?'Hand-entered figures are re-read every day against collected articles. A change is applied by itself only if the source is official or confirmed by two outlets, and the order of magnitude stays plausible; anything else waits for review.':'Les chiffres saisis sont relus chaque jour à partir des articles collectés. Un changement n’est appliqué seul que si la source est officielle ou confirmée par deux médias et que l’ordre de grandeur reste plausible ; le reste attend une validation.')+'</p>';
  h+='<p class="mkl1">'+(R&&R.last_run?(en?'Last automatic check: ':'Dernière relecture automatique : ')+esc(ago(R.last_run)):(en?'No automatic check recorded yet.':'Aucune relecture automatique enregistrée.'))+(S.market&&S.market.as_of?' · '+(en?'page last edited ':'page mise à jour le ')+esc(S.market.as_of):'')+(R&&R.pending?' · '+R.pending+(en?' proposal(s) awaiting review':' proposition(s) à valider'):'')+'</p>';
  h+=ap.length?'<ul class="mkl">'+ap.map(function(x){var c=(x.changes||[])[0]||{};return'<li><b>'+esc(String(x.label||"").replace(/^[^›]*›\s*/,""))+'</b><span>'+esc(String(c.old==null?"–":c.old))+' → '+esc(String(c.new))+'</span><a href="'+esc(link(x.url))+'" target="_blank" rel="noopener">'+esc(x.source)+' ↗</a><em>'+esc(ago(x.ts))+'</em></li>'}).join("")+'</ul>':'';
  return h+'</section>';
}
/* Page d'une catégorie du marché : un encadré par section (qui domine, puces, mémoire, chiffres, évolution…) */
var MK_THEMES={1:[
  {eb:"Qui possède",ttl:"Qui possède et accueille le compute IA",ids:["owners","countries"]},
  {eb:"Puces IA",ttl:"Qui conçoit et fabrique les puces IA",ids:["designers","foundry"]},
  {eb:"Mémoire",ttl:"Qui fournit la mémoire HBM",ids:["hbm"]}]};
function mkSect(eb,ttl,body,cls){return'<section class="etage'+(cls?' '+cls:'')+'">'+tHead(eb,ttl)+body+'</section>'}
/* composants de la chaîne de valeur liés à un étage du marché (chain.json › fmk) : seulement les liens déclarés, un par carte */
function mkLinked(et){
  var C=S.chain;if(!C||!C.fmk)return"";var en=isEn(),by={},order=[];
  Object.keys(C.fmk).forEach(function(fk){C.fmk[fk].forEach(function(x){if(x.e!==et)return;
    if(!by[x.id]){by[x.id]={t:x.t,parts:[]};order.push(x.id)}
    Object.keys(C.fmap||{}).forEach(function(k){if(C.fmap[k]===fk&&by[x.id].parts.indexOf(k)<0)by[x.id].parts.push(k)})})});
  var rows=order.map(function(id){var o=by[id],chips=o.parts.map(function(k){var p=C.parts&&C.parts[k];return p?'<button type="button" class="tlink" data-go="infrastructure" data-part="'+esc(k)+'">'+esc(p.n)+' ›</button>':""}).join(" ");
    return chips?'<div><b>'+esc(o.t)+'</b> · '+(en?'components:':'composants :')+' '+chips+'</div>':""}).filter(Boolean);
  return rows.length?'<div class="note mknote"><b>'+(en?'Linked to the value chain.':'Lié à la chaîne de valeur.')+'</b>'+rows.join("")+'</div>':"";
}
function etagePage(e,det){
  var d=etageData(e[0]),pies=d.pies,cur=d.cur,st=d.st,h='';
  h+=mkLinked(e[3]);
  if(e[0]===5&&S.outlook&&S.outlook.rule)h+='<div class="note mknote"><b>Règle.</b> '+esc(S.outlook.rule)+'</div>';
  var th=MK_THEMES[e[0]];
  if(th&&pies.length){
    var used={};
    th.forEach(function(t){var ps=pies.filter(function(c){return t.ids.indexOf(c.id)>=0});ps.forEach(function(c){used[c.id]=1});if(ps.length)h+=mkSect(t.eb,t.ttl,'<div class="cards3">'+ps.map(shareCard).join("")+'</div>')});
    var rest=pies.filter(function(c){return!used[c.id]});
    if(rest.length)h+=mkSect("Qui domine","Parts de marché",'<div class="cards3">'+rest.map(shareCard).join("")+'</div>');
  }else if(pies.length)h+=mkSect("Qui domine","Parts de marché, une mesure par camembert",'<div class="cards3">'+pies.map(shareCard).join("")+'</div>');
  if(st.length)h+=mkSect("Chiffres clés","Une mesure par carte, datée et sourcée",'<div class="cards3">'+st.map(statCard).join("")+'</div>');
  if(cur.length)h+=mkSect("Comment ça évolue","Courbes dans le temps",'<div class="cards3">'+cur.map(curveCard).join("")+'</div>');
  if(!pies.length&&!st.length&&!cur.length&&e[0]!==5)h+=mkSect(e[1],"Données en cours de collecte",'');
  if(e[0]===5)h+=outlookHTML();
  if(det)h+=det;
  return h;
}
function fmtD(iso){return new Date(String(iso).slice(0,10)+"T00:00:00Z").toLocaleDateString(loc(),{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})}
function mdUsd(v){return (v/1e9).toFixed(1).replace(".",",")+" Md$"}
function secCell(m){
  if(!m)return '<td><span class="small">indisponible</span></td>';
  var days=Math.floor((Date.now()-new Date(m.fetched_at).getTime())/86400000),stale=days>30;
  return '<td><div class="sv">'+mdUsd(m.value)+'</div><div class="small">'+(m.basis==="ttm"?'12 mois à fin '+esc(fmtD(m.end)):'dernier exercice clos le '+esc(fmtD(m.end))+' (12 mois comparables indisponibles)')+'</div>'+
   '<div class="small"><a href="'+esc(link(m.url))+'" target="_blank" rel="noopener">'+esc(m.form)+' déposé le '+esc(fmtD(m.filed))+' ↗</a></div>'+
   (stale?'<div class="small warn">Non relu depuis '+days+' jours : à vérifier</div>':'')+'</td>';
}
function secPanel(){
  var d=S.sec;if(!d||!d.companies||!d.companies.length)return"";
  var rows=d.companies.map(function(c){
    var ratio=c.capex&&c.revenue&&c.capex.end===c.revenue.end&&c.capex.basis===c.revenue.basis?Math.round(100*c.capex.value/c.revenue.value)+" %":"–";
    return '<tr><td>'+esc(c.name)+'</td>'+secCell(c.capex)+secCell(c.revenue)+'<td class="sv">'+ratio+'</td></tr>';
  }).join("");
  return mkSect("Réalisé","Ce que les géants ont déjà dépensé",'<div class="panel"><div class="sub">Capex et revenus des 12 derniers mois, lus automatiquement dans les dépôts officiels à la SEC (10-K et 10-Q). Aucun chiffre n\'est estimé : chacun porte sa période, sa date de dépôt et son lien.</div>'+
   '<table class="table sec"><thead><tr><th>Société</th><th>Capex</th><th>Revenus</th><th>Capex / revenus</th></tr></thead><tbody>'+rows+'</tbody></table>'+
   '<div class="note"><b>À lire avant de comparer.</b> Le capex est la sortie de trésorerie pour immobilisations corporelles telle que déclarée dans les données XBRL ; il n\'inclut pas toujours les contrats de location-financement, d\'où un écart possible avec les guidances ci-dessus. Les exercices sont décalés : Oracle (mai), Microsoft (juin) ; les périodes affichées sont donc propres à chaque société.</div></div>');
}
function meter(t){
  var cls=t>=8?"hi":(t>=6?"mid":"lo");
  var s='';for(var i=1;i<=10;i++)s+='<i class="'+(i<=t?'f':'')+'"></i>';
  return'<div class="meter '+cls+'">'+s+'</div>';
}
function layerTrend(l){
  var h=(l.history||[]).slice().sort(function(a,b){return a.d.localeCompare(b.d)});
  if(l.tension==null||h.length<2)return"";
  var last=h[h.length-1],prev=null,i;
  for(i=h.length-2;i>=0;i--){if((new Date(last.d)-new Date(h[i].d))>=6*86400000){prev=h[i];break}}
  if(!prev)return"";
  var dlt=l.tension-prev.t,cls=dlt>0?"up":(dlt<0?"down":"flat"),sym=dlt>0?"▲":(dlt<0?"▼":"→");
  return'<span class="trend '+cls+'" title="Tension le '+esc(fmtD(prev.d))+' : '+prev.t+'/10">'+sym+' '+(dlt>0?"+":"")+dlt+' depuis le '+esc(fmtD(prev.d))+'</span>';
}
function layerMeter(l){
  if(l.tension==null)return'<span class="mlabel"><span>Tension estimée</span><span class="tv emerging">'+esc(l.tension_label)+'</span></span>';
  return meter(l.tension)+'<span class="mlabel"><span>Tension estimée</span><span class="tv '+(l.tension>=8?"hi":(l.tension>=6?"mid":"lo"))+'">'+esc(l.tension_label)+' · '+l.tension+'/10</span></span>'+layerTrend(l);
}
function layerBar(l){
  if(l.tension==null)return'<span class="tbar"><i style="width:0"></i></span><span class="tlab">'+esc(l.tension_label)+'</span>';
  var c=l.tension>=8?"hi":(l.tension>=6?"mid":"lo");
  return'<span class="tbar"><i class="'+c+'" style="width:'+(l.tension*10)+'%"></i></span><span class="tlab">'+l.tension+'/10 · '+esc(l.tension_label)+'</span>';
}
function layerExtra(l){
  var h="";
  if(l.capacity)h+='<div class="lcap"><span class="kicker">Capacité</span> '+esc(l.capacity.value)+' <span class="small mute">('+esc(l.capacity.as_of)+', <a href="'+esc(link(l.capacity.url))+'" target="_blank" rel="noopener">'+esc(l.capacity.source)+'</a>)</span></div>';
  if(l.unlock)h+='<div class="lcap"><span class="kicker">Ce qui débloquerait</span> '+esc(l.unlock.text)+' <span class="small mute">(<a href="'+esc(link(l.unlock.url))+'" target="_blank" rel="noopener">'+esc(l.unlock.source)+'</a>)</span></div>';
  return h;
}
var chainFrame=null;
function chainSrc(){return"chain.html?lang="+S.lang+(S.chainSel?"&sel="+encodeURIComponent(S.chainSel):"")}
function chainSelect(p){S.chainSel=p;if(chainFrame){var ok=false;try{var w=chainFrame.contentWindow;if(w&&w.ChainFrame&&w.ChainFrame.select){w.ChainFrame.select(p);ok=true}}catch(e){}if(!ok)chainFrame.src=chainSrc()}}
function chainHost(){
  var h=$("chain-host");if(!h)return;
  if(!chainFrame){
    chainFrame=document.createElement("iframe");chainFrame.id="chain-frame";chainFrame.src=chainSrc();chainFrame.title="Schéma interactif d'un datacenter IA, du campus à la puce";chainFrame.setAttribute("scrolling","no");chainFrame.setAttribute("loading","lazy");chainFrame.style.height="900px";chainFrame.addEventListener("load",function(){frameFin(chainFrame)});
    h.appendChild(chainFrame);
  }
}
function chainLang(){
  if(!chainFrame)return;
  try{var w=chainFrame.contentWindow;if(w&&w.ChainFrame)w.ChainFrame.setLang(S.lang)}catch(e){}
}
/* Chaîne de valeur de l'Espace : même schéma que l'infrastructure (chain.html), données de data/chain-espace.json */
var spFrame=null;
function spSrc(sel){return"chain.html?d=espace&lang="+S.lang+(sel?"&sel="+encodeURIComponent(sel):"")}
function spHost(sel){
  var h=$("sp-host");if(!h)return;
  if(!spFrame){
    spFrame=document.createElement("iframe");spFrame.id="sp-frame";spFrame.src=spSrc(sel);spFrame.title="Chaîne de valeur de l'Espace : accès à l'orbite, connectivité, observation de la Terre, équipementiers, logistique orbitale, segment sol";spFrame.setAttribute("scrolling","no");spFrame.setAttribute("loading","lazy");spFrame.style.height="900px";spFrame.addEventListener("load",function(){frameFin(spFrame)});
    h.appendChild(spFrame);
  }
}
function spLevel(id){
  var f=spFrame;if(!f)return;
  try{var w=f.contentWindow;if(w&&w.ChainFrame&&w.ChainFrame.level){w.ChainFrame.level(id);return}}catch(e){}
}
function spSources(b){
  var seen={},out=[];(b.subs||[]).forEach(function(s){(s.figs||[]).forEach(function(f){if(f.u&&!seen[f.u]){seen[f.u]=1;out.push({t:f.src,u:f.u})}})});return out;
}
function rChaineEspace(sel){
  var el=$("v-chaine-espace"),C=S.chsp;if(!el||!C)return;
  var en=isEn();
  if(!$("sp-host")){
    el.innerHTML='<h2 class="sec">'+(en?'Value chain':'Chaîne de valeur')+'</h2>'+
     '<p class="lede">'+(en?'From launch to the ground segment: where the space sector holds up, and what AI changes. Every figure is dated and sourced.':'Du lancement au segment sol : où le secteur coince, et ce que l\'IA y change. Chaque chiffre est daté et sourcé.')+'</p>'+
     '<div id="sp-host"></div><section class="lyall"><div class="lyh"><span class="lyk">'+(en?'All stages':'Tous les étages')+'</span><h3 class="lyt">'+(en?'Where it holds up the most.':'Où ça coince.')+'</h3></div><div id="sp-list"></div></section>';
  }
  spHost(sel);
  $("sp-list").innerHTML='<div class="lstack">'+C.blocks.map(function(b){
    var open=S.open["sp"+b.id]?" open":"";
    return'<div class="layer'+open+'" id="sp-'+esc(b.id)+'"><button class="lhead" data-toggle="sp'+esc(b.id)+'" aria-label="Ouvrir '+esc(b.name)+'"><span class="lmain"><span class="lname">'+b.n+'. '+esc(b.name)+'</span><span class="lstat">'+esc(b.key)+'</span></span><span class="lgo">'+ARW+'</span></button>'+
     '<div class="lbody"><div class="leaders">'+b.lead.map(function(x){return'<span class="leader c-'+esc(x.c)+'">'+leaderHtml(x.n,true)+'</span>'}).join("")+'</div><p>'+esc(b.why)+'</p><p><b>'+(en?'Bottleneck':'Goulot')+'.</b> '+esc(b.goulot)+'</p>'+
     '<div class="lcap"><button class="pill" data-spgo="'+esc(b.id)+'">'+(en?'See this screen':'Voir l\'écran')+'</button></div><div class="srcs">'+srcLinks(spSources(b))+'</div></div></div>'}).join("")+'</div>';
}
function spLang(){if(!spFrame)return;try{var w=spFrame.contentWindow;if(w&&w.ChainFrame)w.ChainFrame.setLang(S.lang)}catch(e){}if(S.chsp&&S.tab==="chaine-espace")rChaineEspace(S.route&&S.route.parts[1])}
var carteFrame=null;
function carteHost(){
  var h=$("carte-host");if(!h)return;
  if(!carteFrame){
    carteFrame=document.createElement("iframe");carteFrame.id="carte-frame";carteFrame.src="carte.html?lang="+S.lang;carteFrame.title="Carte du monde des datacenters et des usines de puces";carteFrame.setAttribute("scrolling","no");carteFrame.setAttribute("loading","lazy");carteFrame.style.height="1200px";carteFrame.addEventListener("load",function(){frameFin(carteFrame)});
    h.appendChild(carteFrame);
  }
}
function carteLang(){
  if(!carteFrame)return;
  try{var w=carteFrame.contentWindow;if(w&&w.CarteFrame)w.CarteFrame.setLang(S.lang)}catch(e){}
}
window.addEventListener("message",function(e){
  if(e.origin!==location.origin||!e.data)return;
  if(typeof e.data.chainH==="number"){var h=Math.max(300,Math.min(4000,e.data.chainH));[chainFrame,spFrame].forEach(function(f){if(f&&f.contentWindow===e.source)f.style.height=h+"px"})}
  if(typeof e.data.goMarche==="string"&&/^[a-z]+$/.test(e.data.goMarche))go("marche/"+e.data.goMarche);
  if(typeof e.data.carteH==="number"&&carteFrame){var k=Math.max(300,Math.min(4000,e.data.carteH));carteFrame.style.height=k+"px"}
});
/* Liens entre Infrastructure, Acteurs et Insiders */
var ALIAS={google:"alphabet"};
function nz(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
function aMatchName(nm,esp){
  var A=((esp?S.aes:S.acteurs)&&(esp?S.aes:S.acteurs).actors)||[],ps=String(nm).split(/\(|\)/).map(function(x){return nz(x).trim()}).filter(Boolean);
  for(var i=0;i<ps.length;i++){var q=ALIAS[ps[i]]||ps[i];for(var j=0;j<A.length;j++)if(nz(A[j].n)===q||A[j].id===q)return A[j]}
  return null;
}
function leaderHtml(n,esp){
  return String(n).split(/,\s*/).map(function(part){var a=aMatchName(part,esp);return a?'<a href="#'+(esp?'acteurs-espace':'acteurs')+'/'+esc(a.id)+'" title="Fiche '+esc(a.n)+'">'+esc(part)+'</a>':esc(part)}).join(", ");
}
function layersOf(a){
  return((S.layers&&S.layers.layers)||[]).filter(function(l){return(l.leaders||[]).some(function(o){return String(o.n).split(/,\s*/).some(function(part){var m=aMatchName(part);return m&&m.id===a.id})})});
}
function tok(t){var o={};String(t||"").toLowerCase().replace(/[^a-z0-9\u00c0-\u024f ]+/g," ").split(/\s+/).forEach(function(w){if(w.length>2)o[w]=1});return o}
function voixDupFn(){
  var sig=[];((S.voix&&S.voix.people)||[]).forEach(function(p){(p.items||[]).forEach(function(n){sig.push(tok(n.title))})});
  return function(it){
    var a=tok(it.orig||it.title_en||it.title),na=Object.keys(a).length;if(na<4)return false;
    for(var i=0;i<sig.length;i++){var b=sig[i],nb=0,inter=0;for(var k in b){nb++;if(a[k])inter++}
      if(inter/(na+nb-inter)>=0.6)return true}
    return false;
  };
}
function rCarte(){
  var el=$("v-carte");if(!el)return;
  if(!$("carte-host"))el.innerHTML='<h2 class="sec">Carte</h2><p class="lede">Où se trouve la puissance de calcul de l\'IA, et où elle se construit.</p><div id="carte-host"></div>';
  carteHost();
}
function rInfra(){
  var L=S.layers.layers.slice();
  if(S.layerSort==="tension")L.sort(function(a,b){return(b.tension==null?-1:b.tension)-(a.tension==null?-1:a.tension)});else L.sort(function(a,b){return a.order-b.order});
  var el=$("v-infrastructure");
  if(!$("chain-host")){
    el.innerHTML='<h2 class="sec">Chaîne de valeur</h2><p class="lede">Du réseau électrique à la puce : où ça coince, et à quel point.</p><div id="chain-host"></div>'+
     '<section class="lyall"><div class="lyh"><span class="lyk">Toutes les couches</span><h3 class="lyt">Où ça coince le plus.</h3><div class="seg" id="ly-seg"></div></div><div id="infra-list"></div></section>';
  }
  chainHost();
  $("ly-seg").innerHTML='<button class="'+(S.layerSort==="tension"?'on':'')+'" data-ls="tension">Par tension</button><button class="'+(S.layerSort==="pile"?'on':'')+'" data-ls="pile">Ordre de la pile</button>';
  $("infra-list").innerHTML='<div class="lstack">'+
   L.map(function(l){
     var open=S.open["l"+l.id]?" open":"";
     return'<div class="layer'+open+'" id="ly-'+esc(l.id)+'"><button class="lhead" data-toggle="l'+esc(l.id)+'" aria-label="Ouvrir '+esc(l.name)+'"><span class="lmain"><span class="lname">'+esc(l.name)+'</span><span class="lstat">'+esc(l.key_stat)+'</span></span><span class="lm">'+layerBar(l)+'</span><span class="lgo">'+ARW+'</span></button>'+
      '<div class="lbody">'+layerTrend(l)+'<div class="leaders">'+l.leaders.map(function(x){return'<span class="leader c-'+esc(x.c)+'">'+leaderHtml(x.n)+'</span>'}).join("")+'</div><p>'+esc(l.note)+'</p>'+layerExtra(l)+'<div class="srcs">'+srcLinks(l.sources)+'</div></div></div>'
   }).join("")+'</div>';
}

function bar(lead){
  var w=Math.abs(lead)/2*50;
  if(lead===0)return'<div class="div"><div class="gl"></div></div>';
  return'<div class="div"><div class="gl"></div><div class="b '+(lead>0?'us':'cn')+'" style="width:'+w+'%"></div></div>';
}
function trendTxt(r){
  if(r.trend===0)return"→ écart stable";
  if(r.trend>0)return r.lead>=0?"↗ les États-Unis creusent l'écart":"↗ les États-Unis rattrapent";
  return r.lead<=0?"↘ la Chine creuse l'écart":"↘ la Chine rattrape";
}
function health(){
  var lr=S.status&&S.status.last_run;if(!lr||!lr.sources)return"";
  var ok=lr.sources.filter(function(x){return x.ok}),ko=lr.sources.filter(function(x){return!x.ok});
  var kinds={};lr.sources.forEach(function(x){var k=kinds[x.kind]||(kinds[x.kind]={ok:0,ko:0,n:0});x.ok?k.ok++:k.ko++;k.n+=x.n});
  var lab={rss:"Flux RSS",googlenews:"Google News",gdelt:"GDELT",newsdata:"NewsData.io",hn:"Hacker News",hf:"Hugging Face",arxiv:"arXiv",edgar:"SEC EDGAR",fedreg:"Federal Register"};
  return'<section class="tile">'+tHead('Collecte','Santé de la collecte')+'<p class="lede" style="margin:0">Dernier passage : '+esc(ago(lr.started_at))+', '+lr.duration_s+' s · '+ok.length+' sources sur '+lr.sources.length+' répondent · '+lr.added+' articles ajoutés'+(lr.model?' · classement par '+esc(lr.model):'')+'.</p>'+
   (lr.errors&&lr.errors.length?'<div class="note" style="margin:0 0 16px"><b>Alertes.</b> '+lr.errors.map(esc).join(' · ')+'</div>':'')+
   '<table class="table"><thead><tr><th>Type</th><th>Sources actives</th><th>Articles bruts</th></tr></thead><tbody>'+Object.keys(kinds).map(function(k){var x=kinds[k];return'<tr><td>'+esc(lab[k]||k)+'</td><td>'+x.ok+' / '+(x.ok+x.ko)+'</td><td>'+x.n+'</td></tr>'}).join("")+'</tbody></table>'+
   (lr.yield&&lr.yield.length?'<details style="margin-top:12px"><summary class="small" style="cursor:pointer">Rendement par source : articles gardés / écartés par l\'IA</summary><table class="table" style="margin-top:8px"><thead><tr><th>Source</th><th>Gardés</th><th>Écartés</th><th>Part gardée</th></tr></thead><tbody>'+lr.yield.map(function(y){var t=y.k+y.r;return'<tr><td>'+esc(y.name)+'</td><td>'+y.k+'</td><td>'+y.r+'</td><td>'+(t?Math.round(100*y.k/t)+' %':'–')+'</td></tr>'}).join("")+'</tbody></table></details>':'')+
   (lr.rejected_samples&&lr.rejected_samples.length?'<details style="margin-top:12px"><summary class="small" style="cursor:pointer">Exemples d\'articles écartés ('+lr.rejected_samples.length+' derniers)</summary><div class="small" style="padding:8px 0">'+lr.rejected_samples.map(function(x){return esc(x.ti)+' <span style="color:var(--mute)">— '+esc(x.s)+(x.r?' · '+esc(x.r):'')+'</span>'}).join('<br>')+'</div></details>':'')+
   (ko.length?'<details style="margin-top:12px"><summary class="small" style="cursor:pointer">Sources en échec ('+ko.length+')</summary><div class="small" style="padding:8px 0;columns:2">'+ko.map(function(x){return esc(x.name)+' — '+esc(x.err||"erreur")}).join('<br>')+'</div></details>':'')+'</section>';
}
function rMethod(){
  var seen={},list=[];
  function add(t,u){if(u&&!seen[u]){seen[u]=1;list.push([t,u])}}
  S.layers.layers.forEach(function(l){l.sources.forEach(function(s){add(s.t,s.u)})});
  S.feed.forEach(function(f){add(f.source,f.url)});
  list.sort(function(a,b){return a[0].localeCompare(b[0])});
  $("v-methode").innerHTML='<h2 class="sec">Méthode et sources</h2><p class="lede">Ce que ce site fait, ce qu\'il ne fait pas, et d\'où viennent les chiffres.</p>'+
   '<section class="tile">'+tHead('Fonctionnement','Comment le site travaille')+'<ol class="steps"><li><b>Collecte</b><span>Un flux léger vérifie les principales sources RSS toutes les cinq minutes. Un second passage complet, toutes les trois heures, collecte les sources complémentaires et enrichit les articles. Seuls les domaines d\'une liste de confiance sont retenus.</span></li><li><b>Classement</b><span>Chaque article reçoit un pays, un thème, une importance de 1 à 3, une couche de la pile et un résumé en français. Sans IA disponible, le titre d\'origine est publié tel quel.</span></li><li><b>Le briefing et les chiffres clés</b><span>Briefing : 3 actualités distinctes (jamais deux fois le même dossier), choisies par importance, fraîcheur, source primaire et nombre de médias qui couvrent le sujet. Chacune a un titre et 2 à 4 puces, qui apportent chacune un détail, un contexte ou une explication, jamais une reformulation du titre. Chiffres clés : 3 chiffres lus dans les articles collectés, dont au moins un des dernières 24 h s\'il y en a et au moins un de la semaine ; sans chiffre du jour, 3 chiffres de la semaine, puis du mois s\'il en manque. Une IA rédige à partir de ces seuls articles ; un texte dont un chiffre ne figure pas dans ses sources est écarté. Mise à jour chaque jour.</span></li><li><b>Publication</b><span>Les données sont enregistrées dans le dépôt GitHub puis affichées ici. À chaque ouverture, et via « Actualiser », le site affiche immédiatement les dernières données publiées ; il ne lance aucune collecte.</span></li></ol></section>'+
   '<section class="tile">'+tHead('Lire avec prudence','Ce qu\'il faut savoir')+'<ol class="steps"><li><b>Sources</b><span>Source primaire : document officiel (SEC, registre fédéral, communiqué, blog d\'une entreprise). Presse : média figurant sur une liste de confiance. Les newsletters, blogs personnels et sites de recopie sont écartés.</span></li><li><b>Estimations</b><span>Les tensions des couches sont des estimations éditoriales, pas des mesures.</span></li><li><b>Run-rates</b><span>Les revenus des laboratoires privés ne sont pas audités et ne sont pas calculés de la même façon.</span></li><li><b>Chiffres de la SEC</b><span>Capex et revenus des cinq géants américains sont relus automatiquement dans les dépôts officiels. Au-delà de 30 jours sans relecture, une alerte s\'affiche. Le reste de la page Marché reste saisi à la main.</span></li><li><b>Revue hebdomadaire</b><span>Chaque lundi, le robot relit les pages saisies à la main à la lumière des articles collectés et propose des mises à jour sourcées. Rien ne change sans validation du propriétaire du site.</span></li><li><b>Parts de marché</b><span>Le HBM (Counterpoint), les fonderies (TrendForce), les propriétaires du compute et les concepteurs de puces (Epoch AI) sont relus automatiquement à la source. Si la page ou le fichier change et que la lecture échoue, l\'ancien chiffre reste affiché avec sa date et une alerte apparaît. Les autres camemberts sont mis à jour à la main.</span></li><li><b>Évolution</b><span>Les courbes marquées « auto » (capex des géants à la SEC, compute vendu et records d\'entraînement chez Epoch AI, parts HBM chez Counterpoint, adoption en entreprise au Census Bureau) sont relues à chaque collecte, avec les mêmes garde-fous. Les courbes « semi-auto » (utilisateurs, trafic web, revenu annualisé) n\'ont pas de source lisible par un robot : la revue du lundi propose de nouveaux points avec leur source, et rien n\'est ajouté sans validation. Chaque point est daté et sourcé.</span></li></ol></section>'+
   health()+
   '<section class="tile">'+tHead('Sources','Sources citées ('+list.length+')')+'<div class="src-list">'+list.map(function(s){return'<a href="'+esc(link(s[1]))+'" target="_blank" rel="noopener">'+esc(s[0])+' ↗</a>'}).join("")+'</div></section>';
}

/* ---------- Acteurs : liste et fiche ---------- */
function aMd(v){var b=v/1e9;return b>=1?(Math.round(b*10)/10).toString().replace(".",",")+" Md$":Math.round(v/1e6).toLocaleString(loc())+" M$"}
function aMc(v,cur){var b=v/1e9;return(b>=1?(Math.round(b*10)/10).toLocaleString(loc()):Math.round(v/1e6).toLocaleString(loc()))+(b>=1?" Md ":" M ")+cur}
function aSigned(x){if(x==null)return"";var v=Math.abs(x)>=10?Math.round(x):Math.round(x*10)/10;return(v>0?"+":v<0?"−":"")+(isEn()?String(Math.abs(v))+"%":String(Math.abs(v)).replace(".",",")+" %")}
function aLink(u,t){return'<a href="'+esc(link(u))+'" target="_blank" rel="noopener">'+esc(t)+' ↗</a>'}
var AXC=false;
function aById(id){return(((AXC?S.aes:S.acteurs)&&(AXC?S.aes:S.acteurs).actors)||[]).filter(function(a){return a.id===id})[0]}
var AHYPER=["alphabet","amazon","microsoft","meta","alibaba","bytedance","spacex"];
var AGN={infra:["Infrastructure IA","AI infrastructure"],hyper:["Hyperscalers","Hyperscalers"],labs:["Laboratoires IA","Frontier labs"]};
function aGroup(a){return a.roles.some(function(r){return r.blockId==="modeles"})?"labs":AHYPER.indexOf(a.id)>=0?"hyper":"infra"}
var AFILT=[
  {k:"fond",fr:"Fonderies",en:"Foundries",blocks:["Fabrication","Assemblage"],tip:["Gravure, lithographie, assemblage avancé","Etching, lithography, advanced packaging"]},
  {k:"ener",fr:"Énergie",en:"Energy",blocks:["Énergie"],tip:["Turbines, réseau, nucléaire","Turbines, grid, nuclear"]},
  {k:"dc",fr:"Datacenters",en:"Data centers",blocks:["Datacenter"],tip:["Campus et capacité installée","Campuses and installed capacity"]},
  {k:"conn",fr:"Connectivité",en:"Connectivity",blocks:["Optique","Cuivre","Réseau"],tip:["Optique, lasers, silicium photonique, cuivre, commutateurs","Optics, lasers, silicon photonics, copper, switches"]},
  {k:"calc",fr:"Calcul",en:"Compute",blocks:["Calcul"],tip:["GPU et puces sur mesure (ASIC)","GPUs and custom chips (ASICs)"]},
  {k:"mem",fr:"Mémoire",en:"Memory",blocks:["Mémoire"],tip:["HBM, DRAM","HBM, DRAM"]}];
function aFilt(k){return AFILT.filter(function(f){return f.k===k})[0]}
function aInfra(a,k){var f=aFilt(k);return!f||a.roles.some(function(r){return f.blocks.indexOf(r.block)>=0})}
function aSubs(g){
  if(g==="infra")return AFILT.map(function(f){return f.k});
  var seen={},out=[];((S.acteurs&&S.acteurs.actors)||[]).filter(function(a){return aGroup(a)===g}).forEach(function(a){if(a.pays&&!seen[a.pays]){seen[a.pays]=1;out.push(a.pays)}});
  return out;
}
function aTally(a){return S.fm?fCoTally(a.id):null}
function aFlt(t){return t?'<span class="flt" title="'+(isEn()?'Rolling 7 days':'7 jours glissants')+'"><span class="u">'+fTri(1)+t.haussier+'</span><span class="d">'+fTri(0)+t.baissier+'</span></span>':''}
function aCard(a){
  var line=a.rank?a.rank.text:a.roles.map(function(r){return r.sub.replace(/\s*\(.*$/,"")}).filter(function(x,i,l){return l.indexOf(x)===i}).slice(0,2).join(" · ");
  var tl=aTally(a),as=tl?(tl.haussier>tl.baissier?' data-s="bull"':tl.baissier>tl.haussier?' data-s="bear"':' data-s="neu"'):'';
  return'<a class="acard"'+as+' href="#acteurs/'+esc(a.id)+'"><span class="an">'+esc(a.n)+aFlt(aTally(a))+'</span><span class="ap">'+esc(a.pays)+'</span><span class="ar">'+esc(line)+'</span></a>';
}
function aList(){
  var A=S.acteurs.actors,q=S.fm?"":S.aq.trim().toLowerCase();
  var list=A.filter(function(a){
    if(aGroup(a)!==(S.ag||"infra"))return false;
    if(S.ab!=="ALL"&&((S.ag||"infra")==="infra"?!aInfra(a,S.ab):a.pays!==S.ab))return false;
    return !q||(a.n+" "+a.pays+" "+a.roles.map(function(r){return r.sub}).join(" ")).toLowerCase().indexOf(q)>=0;
  });
  if(S.fm){
    var fl=S.fl||{},bearOnly=fl.bear&&!fl.bull,T={};
    list.forEach(function(a){T[a.id]=fCoTally(a.id)||{haussier:0,baissier:0,neutre:0,n:0}});
    if(fl.bull||fl.bear)list=list.filter(function(a){var t=T[a.id];return(fl.bull&&t.haussier>0)||(fl.bear&&t.baissier>0)});
    list=list.map(function(a,i){return[a,i]}).sort(function(x,y){var A=T[x[0].id],B=T[y[0].id];
      return(bearOnly?(B.baissier-A.baissier):(B.haussier-A.haussier))||(B.n-A.n)||(x[1]-y[1])}).map(function(x){return x[0]});
  }
  return list.length?list.map(aCard).join(""):'<p class="small">Aucun acteur ne correspond.</p>';
}
function aSortMarket(m){
  var self=m.items.filter(function(x){return x.self}),oth=m.items.filter(function(x){return !x.self&&!/^(autres?|reste)/i.test(x.n)}).sort(function(a,b){return b.v-a.v}),aut=m.items.filter(function(x){return !x.self&&/^(autres?|reste)/i.test(x.n)});
  return self.concat(oth,aut);
}
// plus de 4 acteurs nommés : les 3 premiers (+ l'acteur de la fiche s'il n'en fait pas partie) puis « Autres »
function aTop3(m){
  var isAut=function(x){return /^(autres?|reste)/i.test(x.n)};
  var named=m.items.filter(function(x){return !isAut(x)}).sort(function(a,b){return b.v-a.v});
  if(named.length<=4)return aSortMarket(m);
  var keep=named.slice(0,3),self=named.filter(function(x){return x.self})[0];
  if(self&&keep.indexOf(self)<0)keep.push(self);
  var rest=m.items.filter(function(x){return keep.indexOf(x)<0}),tot=0;
  rest.forEach(function(x){tot+=x.v});
  var out=keep.slice().sort(function(a,b){return (b.self?1:0)-(a.self?1:0)||b.v-a.v});
  out.push({n:isEn()?"Others":"Autres",v:Math.round(tot*10)/10});
  return out;
}
function aMarketCard(m){
  var its=aTop3(m),sum=0;
  m.items.forEach(function(x){sum+=x.v});sum=Math.round(sum*10)/10;
  var segs=its.map(function(x){return{label:x.n,pct:x.v}});
  var leg=segs.map(function(x,i){return'<li><i style="background:'+dcol(i,x.label)+'"></i><span>'+esc(x.label)+'</span><b>'+fmtPct(x.pct)+'</b></li>'}).join("");
  var rnd=!m.calc&&sum!==100&&Math.abs(sum-100)<=3?(isEn()?'Published shares add up to '+fmtPct(sum)+': rounding in the source.':'Les parts publiées totalisent '+fmtPct(sum)+' : arrondis de la source.'):'';
  return'<div class="share"><h4>'+esc(m.t)+'</h4><div class="sm">'+esc(m.as_of)+(m.calc?' · part calculée entre les acteurs listés':'')+'</div>'+
   (segs.length>1?'<div class="sbody">'+donut(segs,(its.filter(function(x){return x.self})[0]||{}).v)+'<ul class="leg">'+leg+'</ul></div>':'<div class="bigv" style="margin:14px 0 4px">'+fmtPct(segs[0].pct)+'</div><div class="sm2">'+esc(segs[0].label)+(isEn()?' (only published share, no full breakdown)':' (seule part publiée, pas de répartition complète)')+'</div>')+
   '<div class="sf">'+aLink(m.u,m.src)+'</div>'+(m.note||rnd?'<div class="fr"><span class="small">'+esc((m.note?m.note+' ':'')+rnd)+'</span></div>':'')+'</div>';
}
function aFinCards(a){
  var f=a.fin||{},h="",q=f.quarter,nocote=/^(non cotée|huawei : non cotée)/i.test(a.bourse||"")?"Société non cotée : aucun résultat publié régulièrement.":(/^cotée · (Corée|Taïwan|Allemagne|Hong Kong|Shanghai|Shenzhen)/i.test(a.bourse||"")?"Cotée hors des États-Unis : ses résultats ne sont pas déposés à la SEC, source en cours d'ajout.":"Pas de dépôt trimestriel exploitable auprès de la SEC pour cette société.");
  var none=function(t,why){return'<div class="share stat1"><h4>'+t+'</h4><div class="bigv mutev">Non disponible</div><div class="sm2">'+why+'</div></div>'};
  // 1. chiffre d'affaires du dernier trimestre
  if(q){
    var vs=[];if(q.qoq!=null)vs.push(aSigned(q.qoq)+" sur le trimestre précédent");if(q.yoy!=null)vs.push(aSigned(q.yoy)+" sur un an");
    h+='<div class="share stat1"><h4>Chiffre d\'affaires du trimestre</h4><div class="bigv">'+esc(aMd(q.value))+'</div><div class="sm2">'+esc(vs.join(" · ")||"Variation non disponible")+'</div>'+
     '<div class="sf">'+aLink(q.url,q.src)+(q.calc?' <span class="small">variations calculées</span>':'')+'</div><div class="fr"><span class="small">Trimestre clos le '+esc(fmtD(q.end))+'</span></div>'+
     (f.pending?'<div class="sm2" style="margin-top:6px">Des résultats plus récents sont publiés par communiqué ; ils seront ajoutés avec le dépôt SEC.</div>':'')+(f.sec_lag?'<div class="sm2" style="margin-top:6px">Investissement, carnet de commandes et cumul 12 mois : dernier dépôt SEC (trimestre clos le '+esc(fmtD(f.sec_lag.end))+'), mis à jour avec le prochain dépôt.</div>':'')+'</div>';
  }else if(f.foreign&&f.foreign.revenue){
    var fr=f.foreign.revenue;
    h+='<div class="share stat1"><h4>Chiffre d\'affaires de l\'exercice</h4><div class="bigv">'+esc(aMc(fr.value,f.foreign.cur))+'</div><div class="sm2">Dernier exercice annuel publié, en devise d\'origine (aucune conversion en dollars).</div>'+
     '<div class="sf">'+aLink(fr.url,"SEC ("+fr.form+")")+'</div><div class="fr"><span class="small">Exercice clos le '+esc(fmtD(fr.end))+'</span></div></div>';
  }else h+=none("Chiffre d'affaires du trimestre",nocote);
  // 2. investissement sur 12 mois
  if(f.capex){
    var st=(f.stakes||[]).map(function(x){return esc(x.label)+' : '+esc(aMd(x.value))+' <span class="small">('+(x.basis==="ttm"?"12 mois":"exercice clos le "+esc(fmtD(x.end)))+')</span>'}).join("<br>");
    h+='<div class="share stat1"><h4>Investissement sur 12 mois</h4><div class="bigv">'+esc(aMd(f.capex.value))+'</div><div class="sm2">Investissements en équipements (capex)'+(st?'<br><b>Participations et acquisitions</b><br>'+st:'')+'</div>'+
     '<div class="sf">'+aLink(f.capex.url,"SEC ("+f.capex.form+")")+'</div><div class="fr"><span class="small">'+(f.capex.basis==="ttm"?"12 mois":"Dernier exercice")+' clos le '+esc(fmtD(f.capex.end))+'</span></div></div>';
  }else if(f.foreign&&f.foreign.capex){
    var fc=f.foreign.capex;
    h+='<div class="share stat1"><h4>Investissement de l\'exercice</h4><div class="bigv">'+esc(aMc(fc.value,f.foreign.cur))+'</div><div class="sm2">Investissements en équipements (capex), en devise d\'origine.</div>'+
     '<div class="sf">'+aLink(fc.url,"SEC ("+fc.form+")")+'</div><div class="fr"><span class="small">Exercice clos le '+esc(fmtD(fc.end))+'</span></div></div>';
  }else h+=none("Investissement sur 12 mois",nocote);
  // 3. carnet de commandes
  var b=f.backlog;
  if(b&&b.kind==="rpo")h+='<div class="share stat1"><h4>Carnet de commandes</h4><div class="bigv">'+esc(aMd(b.value))+'</div><div class="sm2">Contrats signés restant à facturer (RPO), déclarés à la SEC. Les commandes non contractualisées n\'y figurent pas.</div>'+
   '<div class="sf">'+aLink(b.url,"SEC ("+b.form+")")+'</div><div class="fr"><span class="small">Au '+esc(fmtD(b.end))+'</span></div></div>';
  else if(b)h+='<div class="share stat1"><h4>Carnet de commandes</h4><div class="bigv">'+esc(b.text)+'</div><div class="sm2">'+esc(b.label)+'</div><div class="sf">'+aLink(b.url,b.src)+'</div><div class="fr"><span class="small">'+esc(b.as_of)+'</span></div></div>';
  else h+=none("Carnet de commandes","Aucun carnet publié dans une source collectée.");
  // 4. valorisation (capitalisation ou dernière levée), seulement si une source datée existe
  var va=a.valuation;
  h+=va?'<div class="share stat1"><h4>Valorisation</h4><div class="bigv">'+esc(va.v)+'</div><div class="sm2">'+esc(va.l)+'</div><div class="sf">'+aLink(va.u,va.src)+'</div><div class="fr"><span class="small">'+esc(va.as_of)+'</span></div></div>':none("Valorisation","Aucune valorisation sourcée collectée pour l'instant.");
  // 5. mesure propre au métier : premier chiffre sourcé de l'infrastructure (GW, carnet de turbines, parts…)
  var kp=(a.figs||[])[0];
  h+=kp?'<div class="share stat1"><h4>Mesure clé du métier</h4><div class="bigv">'+esc(kp.v)+'</div><div class="sm2">'+esc(kp.l)+'</div><div class="sf">'+aLink(kp.u,kp.src)+'</div><div class="fr"><span class="small">'+esc(kp.as_of)+'</span></div></div>':none("Mesure clé du métier","Aucun chiffre propre au métier sourcé pour l'instant.");
  return h;
}
function aBox(inner){return'<div class="cards3"><div class="share stat1 rwide">'+inner+'</div></div>'}
function aClients(a){
  if(!a.clients||!a.clients.length)return aBox('<div class="bigv mutev">Non disponible</div><div class="sm2">Aucune source fiable collectée pour l\'instant.</div>');
  var li=a.clients.map(function(c,i){return'<li><span class="cn">'+(a.clients_ranked?'<b>'+(i+1)+'</b> ':'')+esc(c.n)+'</span>'+(c.v?'<span class="cv">'+esc(c.v)+'</span>':'')+(c.note?'<span class="small cnote">'+esc(c.note)+'</span>':'')+'<span class="small csrc">'+aLink(c.u,c.src)+'</span></li>'}).join("");
  var list=aBox('<ul class="clist">'+li+'</ul>'+(a.clients_note?'<div class="sm2 cnote2">'+esc(a.clients_note)+'</div>':!a.clients_ranked?'<div class="sm2 cnote2">Ordre non publié par la société ou par la source.</div>':''));
  /* cercle de répartition : seulement si chaque client nommé a une part publiée sur la même base (ex. « 19 % du chiffre d'affaires 2025 ») */
  var en=isEn(),pc=/^\s*(\d+(?:[.,]\d+)?)\s*%\s*(.*)$/,ok=a.clients_ranked&&a.clients.length>=2,segs=[],base=null,sum=0;
  a.clients.forEach(function(c){var m=ok&&c.v&&pc.exec(c.v);if(!m){ok=false;return}var v=parseFloat(m[1].replace(",","."));if(base===null)base=m[2];else if(base!==m[2])ok=false;segs.push({label:c.n,pct:v});sum+=v});
  if(!ok||sum>=100)return list;
  var rest=Math.round((100-sum)*10)/10;
  segs.push({label:en?"Other customers":"Autres clients",pct:rest});
  var leg=segs.map(function(x,i){return'<li><i style="background:'+dcol(i,x.label)+'"></i><span>'+esc(x.label)+'</span><b>'+fmtPct(x.pct)+'</b></li>'}).join("");
  var c0=a.clients[0],card='<div class="cards3"><div class="share rwide"><h4>'+(en?'Customer split':'Répartition des clients')+'</h4><div class="sm">'+esc(base.replace(/^du /,"Part du ").replace(/^de /,"Part de "))+'</div>'+
   '<div class="sbody">'+donut(segs,segs[0].pct)+'<ul class="leg">'+leg+'</ul></div>'+
   '<div class="sf">'+aLink(c0.u,c0.src)+'</div><div class="fr"><span class="small">'+(en?'“Other customers” is the remainder to 100 %, calculated.':'« Autres clients » : solde à 100 %, calculé.')+'</span></div></div></div>';
  return card+list;
}
function aNews(a){
  if(!a.news||!a.news.length)return aBox('<div class="bigv mutev">Aucune</div><div class="sm2">Aucune actualité récente dans le fil.</div>');
  return aBox(a.news.map(function(n){return'<div class="anews"><span class="small">'+esc(new Date(n.ts).toLocaleDateString(loc(),{day:"numeric",month:"short"}))+'</span><a href="'+esc(link(n.url))+'" target="_blank" rel="noopener">'+esc(isEn()&&n.title_en?n.title_en:n.title)+'</a><span class="small">'+esc(n.source)+'</span></div>'}).join(""));
}
/* Concurrents : une section, un encadré par marché où l'acteur est positionné ; les noms en grand, avec leur place face à l'acteur quand une part de marché publiée le permet */
var RVAL={alphabet:["google"],"intel-foundry":["intel"],"sk-hynix":["sk hynix","sk hynix"],"huawei-ascend":["huawei"],microsoft:["microsoft"],amazon:["amazon","aws"],meta:["meta"],tsmc:["tsmc"],samsung:["samsung"]};
function rvNorm(t){return String(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")}
function rvFind(items,o,self){
  var nm=[rvNorm(o.n)].concat((RVAL[o.id]||[]).map(rvNorm));
  return(items||[]).filter(function(x){if(self)return x.self;if(x.self)return false;var n=rvNorm(x.n);return nm.some(function(k){return n===k||n.indexOf(k+" ")===0||n.indexOf(k+" (")===0})})[0]||null;
}
function rvScore(m,r){
  var w=function(t){return rvNorm(t).split(/[^a-z0-9]+/).filter(function(x){return x.length>=4}).map(function(x){return x.slice(0,5)})},mt=w(m.t),k=w(r.sub+" "+r.block);
  return k.filter(function(x){return mt.indexOf(x)>=0}).length;
}
function aRivals(a){
  if(!a.rivals||!a.rivals.length)return"";
  var en=isEn(),other=/^(autres?|others?)\b/i;
  /* un encadré par bloc (Fabrication, Mémoire…) : deux marchés d'un même bloc sont réunis */
  var blocks=[];
  a.rivals.forEach(function(r){var b=blocks.filter(function(x){return x.block===r.block})[0];if(!b){b={block:r.block,subs:[],ids:[]};blocks.push(b)}b.subs.push(r);r.ids.forEach(function(id){if(b.ids.indexOf(id)<0)b.ids.push(id)})});
  var cards=blocks.map(function(b){
    var rows=b.ids.map(function(id,k){
      var o=aById(id);if(!o)return null;
      var tags=[],top=-1;
      b.subs.forEach(function(r){
        if(r.ids.indexOf(id)<0)return;
        var best=null,bs=-1;
        (a.markets||[]).forEach(function(m){var me=rvFind(m.items,a,true),ot=rvFind(m.items,o,false);if(me&&ot){var sc=rvScore(m,r);if(sc>bs){bs=sc;best={v:ot.v,lead:m.items.every(function(x){return x===ot||other.test(x.n)||x.v<ot.v})}}}});
        if(!best)return;
        if(best.v>top)top=best.v;
        /* « n°1 » seulement quand c'est le concurrent qui est premier ; rien si l'acteur lui-même est premier */
        if(best.lead)tags.push((en?'No. 1 ':'n°1 ')+r.sub.split(" (")[0]);
      });
      return{o:o,v:top,k:k,tags:tags};
    }).filter(Boolean);
    rows.sort(function(x,y){return(y.v-x.v)||(x.k-y.k)});
    var body=rows.map(function(x){
      return'<a class="rvbox" href="#acteurs/'+esc(x.o.id)+'"><span class="rvn">'+esc(x.o.n)+'</span>'+(x.tags.length?'<span class="rvp">'+esc(x.tags.join(" · "))+'</span>':'')+'</a>';
    }).join("");
    return'<div class="share stat1 rvcard"><h4>'+esc(b.block)+'</h4>'+body+'</div>';
  }).join("");
  return'<section class="tile">'+tHead(en?'Competitors':'Concurrents',en?'Who it faces':'Qui il affronte')+'<div class="cards3 rvcols'+blocks.length+'">'+cards+'</div></section>';
}
/* fiche unique d'une société : profil (chiffres, parts de marché, clients) et, si elle est cotée, où penche l'actualité (évolution, articles libellés) */
function fCoBlocks(c){
  var en=isEn(),h='<section class="tile">'+tHead(en?'Last 30 days':'30 derniers jours',en?'Where the news leans':'Où penche l’actualité')+'<div class="hpbody fcring in">'+fRing(c.tone,true)+fLeg(c.tone)+'</div></section>';
  return h+fTrendTile(c)+fArtTile(c.labels||[],0,true);
}
function fCoOnly(c){
  var en=isEn();
  return'<a class="back" href="#finance/entreprises">'+(en?'← Companies':'← Entreprises')+'</a><h2 class="sec">'+esc(c.n)+'</h2><p class="lede">'+(en?'Last 30 days.':'30 derniers jours.')+'</p>'+fCoBlocks(c);
}
/* position affichée sous le nom : seulement si l'acteur est dans le top 3 (n° 1 à 3, 1er à 3e, seul fabricant) */
function top3(a){var t=a&&a.rank&&a.rank.text;return!!t&&/^(n°\s*[123]\b|[123](er|e|ème)\b|seul)/i.test(String(t).trim())}
/* Chiffre d'affaires dans le secteur de l'acteur (infrastructure IA, pas ses autres métiers) : dernier trimestre, annualisé, croissance sur un an */
function aRevenue(a,en){
  var sg=a.fin&&a.fin.segment,esp=a.sector==="espace"||AXC,sub=esp?(en?"Its revenue":"Son chiffre d'affaires"):(en?"Its revenue in AI infrastructure":"Ses revenus dans l'infrastructure IA");
  var h='<section class="tile">'+tHead(en?"Revenue":"Chiffre d'affaires",sg?(sg.whole||esp?(en?a.n+"'s revenue"+(sg.whole?": total revenue":""):"Les revenus de "+a.n+(sg.whole?" : chiffre d'affaires total":"")):(en?a.n+"'s revenue in AI infrastructure":"Les revenus de "+a.n+" dans l'infrastructure IA")):sub);
  var NP=en?'Not published':'Non publié',NPC=en?'Figure not published by the company.':'Chiffre non publié par la société.',ANN=en?'Annualized':'Annualisé',YOY=en?'Year-over-year growth':'Croissance sur un an';
  if(!sg)return h+'<p class="empty">'+(en?'Not available: no revenue source found for this company.':'Non disponible : aucune source de revenus trouvée pour cette société.')+'</p></section>';
  /* tout en dollars : les montants en devise locale sont convertis au taux du jour de clôture (collector/fx.mjs) */
  var fm=function(v,k){if(sg.fx&&k>0)return"≈ "+aMd(k);var t=(!sg.cur||sg.cur==="USD")?aMd(v):aMc(v,sg.cur);return(sg.approx?"≈ ":"")+t};
  var rt=function(r){return r.toLocaleString(loc(),{maximumFractionDigits:r>=100?0:r>=10?2:3})};
  var fxl=sg.fx?(en?'Converted to $ at the '+fmtD(sg.fx.date)+' rate: $1 = '+rt(sg.fx.rate)+' '+sg.fx.cur:'Converti en $ au taux du '+fmtD(sg.fx.date)+' : 1 $ = '+rt(sg.fx.rate)+' '+sg.fx.cur):'';
  var when=sg.end?(en?'Period ended ':'Période close le ')+fmtD(sg.end):(sg.filed?(en?'Published ':'Publié le ')+fmtD(sg.filed):''),
    mk=function(fx){return(sg.url?'<div class="sf">'+aLink(sg.url,sg.src||"Source")+'</div>':'')+((when||fx)?'<div class="fr"><span class="small">'+esc([when,fx].filter(Boolean).join(' · '))+'</span></div>':'')},
    src=mk(fxl),src0=mk("");
  var note='';
  if(sg.na)return h+'<div class="cards3"><div class="share stat1"><h4>'+(en?'Not applicable':'Sans objet')+'</h4><div class="bigv mutev">—</div><div class="sm2">'+esc(sg.na)+'</div>'+src+'</div></div></section>';
  if(!(sg.value>0)&&!sg.ann)return h+'<div class="cards3"><div class="share stat1"><h4>'+(en?'AI business revenue':'Revenus de l\'activité IA')+'</h4><div class="bigv mutev">'+NP+'</div><div class="sm2">'+esc(sg.nodata||NPC)+'</div>'+src+'</div>'+note+'</div></section>';
  var per=sg.per==="semestre"?(en?"half-year":"semestre"):(en?"quarter":"trimestre"),mult=sg.mult||4,perT=sg.perLabel||((en?'Latest ':'Dernier ')+per);
  var nd=function(t,why){return'<div class="share stat1"><h4>'+t+'</h4><div class="bigv mutev">'+NP+'</div><div class="sm2">'+esc(why)+'</div></div>'};
  var sm=sg.whole?(en?"Total revenue":"Chiffre d'affaires total"):sg.label;
  var c1=sg.value>0?'<div class="share stat1"><h4>'+esc(perT)+'</h4><div class="bigv">'+esc(fm(sg.value,sg.usd))+'</div><div class="sm2">'+esc(sm)+'</div>'+src+'</div>':nd(en?"Latest quarter":"Dernier trimestre",sg.nodata||NPC);
  var t=sg.t12,
    c2=t&&t.value>0?'<div class="share stat1"><h4>'+ANN+'</h4><div class="bigv">'+esc(fm(t.value,sg.fx?sg.t12Usd:0))+'</div><div class="sm2">'+esc(t.label?(en&&window.I18N?I18N.tr(t.label):t.label):(en?"Sum of the last four quarters":"Somme des quatre derniers trimestres"))+(t.end?(en?' (to ':' (jusqu\'au ')+esc(fmtD(t.end))+')':'')+'</div>'+(t.url?'<div class="sf">'+aLink(t.url,t.src||"Source")+'</div>':'')+(fxl?'<div class="fr"><span class="small">'+esc(fxl)+'</span></div>':'')+'</div>':
    sg.ann?'<div class="share stat1"><h4>'+ANN+'</h4><div class="bigv">'+esc(fm(sg.ann.value,sg.annUsd))+'</div><div class="sm2">'+esc(sg.ann.label)+'</div>'+src+'</div>':
    nd(ANN,sg.value>0?(en?"Sum of the last four quarters not published for this business.":"Somme des quatre derniers trimestres non publiée pour cette activité."):(sg.nodata||NPC));
  var c3=sg.yoy!=null?'<div class="share stat1"><h4>'+YOY+'</h4><div class="bigv '+(sg.yoy>=0?'posv':'negv')+'">'+esc(aSigned(sg.yoy))+'</div><div class="sm2">'+(en?'Compared with the same period last year':'Par rapport à la même période de l\'an dernier')+(sg.qoq!=null?' · '+esc(aSigned(sg.qoq))+(en?' vs the previous '+per:' sur le '+per+' précédent'):'')+'</div>'+src0+'</div>':
    nd(YOY,sg.value>0?(sg.qoq!=null?(en?"Year-over-year change not published; "+aSigned(sg.qoq)+" vs the previous "+per+".":"Variation sur un an non publiée ; "+aSigned(sg.qoq)+" sur le "+per+" précédent."):(en?"Change not published.":"Variation non publiée.")):(sg.nodata||(en?"Change not published.":"Variation non publiée.")));
  return h+'<div class="cards3">'+c1+c2+c3+note+'</div></section>';
}
function aBacklogTile(a,en){
  var b=a.fin&&a.fin.backlog,h='<section class="tile">'+tHead(en?'Backlog':'Carnet de commandes',en?'Orders still to be delivered':'Commandes restant à livrer');
  if(!b)return h+aBox('<div class="bigv mutev">'+(en?'Not available':'Non disponible')+'</div><div class="sm2">'+(en?'No backlog published in a collected source.':'Aucun carnet publié dans une source collectée.')+'</div>')+'</section>';
  if(b.kind==="rpo")return h+aBox('<div class="bigv">'+esc(aMd(b.value))+'</div><div class="sm2">'+(en?'Signed contracts still to be billed (RPO), reported to the SEC. Orders not yet contracted are not included.':'Contrats signés restant à facturer (RPO), déclarés à la SEC. Les commandes non contractualisées n\'y figurent pas.')+'</div><div class="sf">'+aLink(b.url,"SEC ("+b.form+")")+'</div><div class="fr"><span class="small">'+(en?'As of ':'Au ')+esc(fmtD(b.end))+'</span></div>')+'</section>';
  return h+aBox('<div class="bigv">'+esc(b.text||b.v)+'</div><div class="sm2">'+esc(b.label||"")+'</div><div class="sf">'+aLink(b.url||b.u,b.src)+'</div><div class="fr"><span class="small">'+esc(b.as_of||"")+'</span></div>')+'</section>';
}
function aEspNews(a){
  var ds=(S.dom&&S.dom.domains)||[],d=dmCur()||ds[0];if(!d||!S.feed||!a.terms)return[];
  var strict=a.terms.filter(function(t){return t===t.toUpperCase()&&t.length<=4}),loose=a.terms.filter(function(t){return strict.indexOf(t)<0});
  var q=function(l){return l.length?"(?:^|[^\\p{L}\\p{N}])(?:"+l.map(function(t){return t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}).join("|")+")(?![\\p{L}\\p{N}])":null};
  var ra=q(loose),rb=q(strict),A=ra&&new RegExp(ra,"iu"),B=rb&&new RegExp(rb,"u");
  return domItems(d).filter(function(x){var t=[x.orig,x.title_en,x.title].filter(Boolean).join(" ");return(A&&A.test(t))||(B&&B.test(t))}).slice(0,5).map(function(x){return{id:x.id,ts:x.ts,title:x.title,title_en:x.title_en||"",source:x.source,url:x.url}});
}
function coFiche(a,c,from){
  var en=isEn();
  var blocks=a.roles.map(function(r){return r.block}).filter(function(x,i,l){return l.indexOf(x)===i});
  var esp=from==="espace";
  var h=(from==="finance"?'<a class="back" href="#finance/entreprises">'+(en?'← Companies':'← Entreprises')+'</a>':esp?'<a class="back" href="#acteurs-espace">'+(en?'← All players':'← Tous les acteurs')+'</a>':'<a class="back" href="#acteurs">'+(en?'← All players':'← Tous les acteurs')+'</a>')+'<h2 class="sec">'+esc(a.n)+'</h2>'+
   '<p class="lede">'+esc(esp?(a.roles[0]?a.roles[0].block:(dmCur()?tx(dmCur(),"label"):"Espace")):AGN[aGroup(a)][en?1:0])+' · '+esc(a.pays)+(top3(a)?' · '+esc(a.rank.text)+(a.rank.u||a.rank.as_of?' <span class="small rdt">('+(a.rank.as_of?esc(a.rank.as_of)+' ':'')+(a.rank.u?'<a class="rlk" href="'+esc(link(a.rank.u))+'" target="_blank" rel="noopener" aria-label="'+esc(a.rank.src||'Source')+'">↗</a>':'')+')</span>':''):'')+'</p>'+
   '<div class="achips">'+blocks.map(function(b){return'<span class="chip">'+esc(b)+'</span>'}).join("")+'</div>'+
   ((en&&a.desc_en?a.desc_en:a.desc)?'<p class="adesc">'+esc(en&&a.desc_en?a.desc_en:a.desc)+'</p>':'');
  h+=aRevenue(a,en);
  h+=aBacklogTile(a,en);
  h+='<section class="tile">'+tHead('Position',en?'Against its competitors':'Face aux concurrents')+(a.markets&&a.markets.length?'<div class="cards3">'+a.markets.map(aMarketCard).join("")+'</div>':aBox('<div class="bigv mutev">Non disponible</div><div class="sm2">Aucune part de marché sourcée pour cet acteur.</div>'))+'</section>';
  h+=aRivals(a);
  h+='<section class="tile">'+tHead('Clients principaux',en?'Who buys from it':'Qui lui achète')+aClients(a)+'</section>';
  var an=a;
  if(esp)an=Object.assign({},a,{news:aEspNews(a)});
  if(c){
    h+=fCoBlocks(c);
    var seen={};(c.labels||[]).forEach(function(l){seen[l.url]=1});
    an=Object.assign({},a,{news:(a.news||[]).filter(function(n){return!seen[n.url]})});
  }
  if(!c||(an.news&&an.news.length))h+='<section class="tile">'+tHead('Actualités',c?(en?'Other recent news':'Autres nouvelles récentes'):(en?'Latest news':'Les dernières nouvelles'))+aNews(an)+'</section>';
  return h;
}
function aFiche(a){return coFiche(a,fById(a.id),"acteurs")}
function aTabs(on){
  return'<span class="atabs"><a class="chip'+(on==="co"?' on':'')+'" href="#acteurs">Entreprises</a><a class="chip'+(on==="vx"?' on':'')+'" href="#acteurs/voix">Insiders</a></span><span class="fsep"></span>';
}
var VCATS=[["ALL","Tous"],["dirigeants","Dirigeants"],["cadres","Cadres et conseil"],["chercheurs","Chercheurs"],["pouvoirs","Pouvoirs publics"],["investisseurs","Analystes et investisseurs"]];
function vItems(){
  var q=S.fm?"":nz(S.vq).trim(),out=[];
  ((S.voix&&S.voix.people)||[]).forEach(function(p){
    if(q&&nz(p.n).indexOf(q)<0)return;
    (p.items||[]).forEach(function(n){out.push({p:p,n:n})});
  });
  return out;
}
function vKey(u){var h=0;u=String(u||"");for(var i=0;i<u.length;i++)h=(h*31+u.charCodeAt(i))|0;return"v"+(h>>>0).toString(36)}
function vImp(n){return 1+(n.e?1:0)+((n.m||1)>=3?1:0)}
function vCl(){return VCATS.filter(function(c){return c[0]===(S.vc||"ALL")})[0][1]}
function vBtns(){
  var vo=S.vfo;
  return'<button class="chip fb'+(vo==="cat"?' open':'')+((S.vc||"ALL")!=="ALL"?' set':'')+'" data-vfo="cat">Catégorie : '+esc(vCl())+' <span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button>';
}
function vEss(){return'<button class="chip'+(S.ve?' on':'')+'" data-ve="1">Essentiel seulement</button>'}
function vPanel(){
  var vc=S.vc||"ALL";
  if(S.vfo==="vue")return'<div class="fpanel"><button class="chip'+(S.vv!=="pers"?' on':'')+'" data-vv="flux">Chronologique</button><button class="chip'+(S.vv==="pers"?' on':'')+'" data-vv="pers">Par personne</button></div>';
  if(S.vfo==="cat"){
    var base=vItems().filter(function(x){return!S.ve||x.n.e});
    return'<div class="fpanel">'+VCATS.map(function(c){var k=base.filter(function(x){return c[0]==="ALL"||x.p.cat===c[0]}).length;return'<button class="chip'+(vc===c[0]?' on':'')+'" data-vc="'+c[0]+'">'+c[1]+' ('+k+')</button>'}).join("")+'</div>';
  }
  return"";
}
/* titres tronqués à la source (« … : « Th ») : on retire le fragment citation incomplet */
function ctt(t){t=String(t||"");var m=t.match(/\s*[:–—-]\s*[«“‘"']\s*[^»”’"'.!?]{0,24}$/);return m&&m.index>20?t.slice(0,m.index):t}
function vList(){
  var ve=S.ve,vc=S.vc||"ALL",h="";
  var L=vItems().filter(function(x){return(!ve||x.n.e)&&(vc==="ALL"||x.p.cat===vc)&&(!S.fm||fFlOk(fLabOf(x.n)))});
  if(!L.length)return'<div class="empty">Aucune déclaration pour ces filtres.</div>';
  var ttl=function(n){return esc(ctt(!isEn()&&n.title_fr?n.title_fr:n.title))};
  if(S.vv==="pers"){
    var by={},order=[];
    L.forEach(function(x){if(!by[x.p.id]){by[x.p.id]=[];order.push(x.p)}by[x.p.id].push(x.n)});
    order.sort(function(a,b){var A=by[a.id][0].ts,B=by[b.id][0].ts;return B<A?-1:B>A?1:0});
    order.forEach(function(p){
      var co=p.actor&&aById(p.actor);
      h+='<div class="vperson" id="vp-'+esc(p.id)+'"><div class="ahead"><h3 class="vname">'+esc(p.n)+'</h3><span class="small">'+esc(p.role)+(co?' · <a href="#acteurs/'+esc(co.id)+'">Fiche '+esc(co.n)+'</a>':'')+'</span></div>';
      if(p.alerts&&p.alerts.length)h+='<div class="valert small">Changement de poste possible, signalé par la presse : <a href="'+esc(link(p.alerts[0].url))+'" target="_blank" rel="noopener">'+esc(p.alerts[0].title)+' ↗</a></div>';
      h+=by[p.id].map(function(n){
        return'<div class="anews"><span class="small">'+esc(new Date(n.ts).toLocaleDateString(loc(),{day:"numeric",month:"short"}))+'</span><a href="'+esc(link(n.url))+'" target="_blank" rel="noopener">'+ttl(n)+'</a><span class="small">'+(n.kind==="video"?"Vidéo · ":"")+esc(n.source)+'</span></div>';
      }).join("")+'</div>';
    });
    if(!ve&&!S.vq.trim()&&vc==="ALL"){
      var empty=((S.voix&&S.voix.people)||[]).filter(function(p){return!(p.items||[]).length});
      if(empty.length)h+='<p class="small vempty">Aucune déclaration sur les 30 derniers jours : '+empty.map(function(p){return esc(p.n)}).join(", ")+'.</p>';
    }
    return h;
  }
  L.sort(function(a,b){return b.n.ts<a.n.ts?-1:b.n.ts>a.n.ts?1:0});
  var dc={};L.forEach(function(x){var d=dayKey(x.n.ts);dc[d]=(dc[d]||0)+1});
  var total=L.length,day="";L=L.slice(0,S.vlimit);
  var catL={};VCATS.forEach(function(c){catL[c[0]]=c[1]});
  L.forEach(function(x){
    var n=x.n,d=dayKey(n.ts),k=vKey(n.url);
    if(d!==day){day=d;h+='<div class="day">'+esc(fmtDay(n.ts))+'</div>'}
    h+='<div class="vrow'+(S.open[k]?' open':'')+'"'+fSAttr(fLabOf(n))+'><span class="time">'+esc(fmtTime(n.ts))+'</span><span class="vwho"><a href="#acteurs/voix/'+esc(x.p.id)+'" data-vp="'+esc(x.p.id)+'">'+esc(x.p.n)+'</a><span class="small">'+esc(x.p.role)+'</span></span>'+
     '<a class="ttl" href="'+esc(link(n.url))+'" target="_blank" rel="noopener">'+ttl(n)+'</a><span class="rsrc">'+(n.kind==="video"?"Vidéo · ":"")+esc(n.source)+'</span>'+
     '<button class="rtog" data-toggle="'+esc(k)+'" aria-label="Afficher le détail">'+ARW+'</button>'+
     '<div class="sum"><div class="meta"><span class="cat">'+esc(catL[x.p.cat]||x.p.cat)+'</span>'+imp(vImp(n))+'<a href="'+esc(link(n.url))+'" target="_blank" rel="noopener">Lire sur '+esc(n.source)+' ↗</a></div></div></div>';
  });
  if(total>L.length)h+='<div style="text-align:center;padding:24px 0"><button class="btn" data-vmore="1">Voir '+Math.min(80,total-L.length)+' déclarations de plus ('+(total-L.length)+' restantes)</button></div>';
  return h;
}
function aVoix(){
  var P=(S.voix&&S.voix.people)||[];
  var h='<h2 class="sec">Insiders</h2><p class="lede">Ce que disent dirigeants, chercheurs, responsables publics et investisseurs de l\'IA.</p>';
  if(!P.length)return h+'<p class="small">Aucune déclaration collectée pour l\'instant.</p>';
  return h+'<div class="toolbar frow vtool">'+(S.fm?fFlChips():'')+'<span id="vbtns">'+vBtns()+'</span><span class="sp"></span>'+(S.fm?'':'<input id="vq" class="vsearch" type="search" placeholder="Rechercher" value="'+esc(S.vq)+'" aria-label="Rechercher une personne">')+'<span id="vess">'+vEss()+'</span></div><div id="vpanel">'+vPanel()+'</div><div id="vbody">'+vList()+'</div>';
}

function rActeurs(){
  var el=$("v-acteurs");if(!el||!S.acteurs)return;
  el.classList.toggle("essmode",S.actor==="voix"&&!!S.ve);
  if(S.actor==="voix"){el.innerHTML=aVoix();return}
  var a=S.actor&&aById(S.actor);
  if(a){el.innerHTML=aFiche(a);return}
  var en=isEn(),g=S.ag=S.ag||"infra",subs=aSubs(g),A=S.acteurs.actors.filter(function(a){return aGroup(a)===g});
  if(S.ab!=="ALL"&&subs.indexOf(S.ab)<0)S.ab="ALL";
  var seg='<div class="segw"><span class="seg2" role="tablist">'+["infra","hyper","labs"].map(function(k){return'<button type="button" role="tab" aria-selected="'+(k===g)+'" class="'+(k===g?'on':'')+'" data-ag="'+k+'">'+esc(AGN[k][en?1:0])+'</button>'}).join("")+'</span></div>';
  var chips=subs.length>1?'<span class="achs"><button class="chip'+(S.ab==="ALL"?' on':'')+'" data-ab="ALL">'+(en?'All':'Tous')+'</button>'+subs.map(function(b){var f=g==="infra"&&aFilt(b);return'<button class="chip'+(S.ab===b?' on':'')+'" data-ab="'+esc(b)+'"'+(f?' title="'+esc(f.tip[en?1:0])+'"':'')+'>'+(f?esc(f[en?'en':'fr']):'<span>'+esc(b)+'</span>')+'</button>'}).join("")+'</span>':'';
  el.innerHTML='<h2 class="sec">Acteurs</h2><p class="lede">Les entreprises de la chaîne de l\'IA : activité, chiffres, parts de marché et clients.</p>'+seg+
   '<div class="toolbar frow">'+(S.fm?fFlChips():'')+chips+'<span class="sp"></span>'+(S.fm?'':'<input id="aq" class="asearch" type="search" placeholder="Rechercher" value="'+esc(S.aq)+'" aria-label="Rechercher un acteur">')+'</div><div id="alist" class="agrid">'+aList()+'</div>';
}

/* Mode Finance : encadrés de tête (accueil, Actualités) */
function fPl(n,w,wp){return n+" "+(n>1?(wp||w+"s"):w)}
function fToneOf(x){var n=x.haussier+x.neutre+x.baissier,net=n?(x.haussier-x.baissier)/n:0;return{haussier:x.haussier,neutre:x.neutre,baissier:x.baissier,n:n,net:net,label:n<FIN_MIN?"peu d'articles":net>=.25?"haussière":net<=-.25?"baissière":"mitigée"}}
function fWk(kind){
  var W=S.fin&&S.fin.week,R=(W&&W.ranking)||[],id=kind==="bull"?W&&W.top:W&&W.bear;
  if(id===undefined&&W&&kind==="bear"){var c=R.filter(function(x){return x.bear>=1}).sort(function(a,b){return b.bear-a.bear||(a.bull-a.bear)-(b.bull-b.bear)||a.bull-b.bull})[0];id=c&&c.id}
  return id?R.filter(function(x){return x.id===id})[0]:null;
}
function fRing(t,big){
  var en=isEn(),C=2*Math.PI*44,tot=t.n,out='<circle class="rt" cx="50" cy="50" r="44"/>',CAP=9,GAP=3,
    segs=[["baissier",t.baissier],["neutre",t.neutre],["haussier",t.haussier]].filter(function(x){return x[1]>0}),a=0,nm={baissier:en?"bearish":"baissières",neutre:en?"neutral":"neutres",haussier:en?"bullish":"haussières"};
  if(tot)segs.forEach(function(x){
    var len=x[1]/tot*C,ti='<title>'+x[1]+' '+nm[x[0]]+'</title>';
    if(segs.length===1)out+='<circle cx="50" cy="50" r="44" style="stroke:'+FCOL[x[0]]+'" transform="rotate(-90 50 50)">'+ti+'</circle>';
    else out+='<circle cx="50" cy="50" r="44" style="stroke:'+FCOL[x[0]]+'" stroke-dasharray="'+Math.max(.01,len-CAP-GAP).toFixed(2)+' '+C.toFixed(2)+'" stroke-dashoffset="'+(-(a+(CAP+GAP)/2)).toFixed(2)+'" transform="rotate(-90 50 50)">'+ti+'</circle>';
    a+=len;
  });
  return'<div class="hpring fring'+(big?' big':'')+'" role="img" aria-label="'+(en?"Bearish, neutral and bullish split":"Répartition baissier, neutre, haussier")+'"><svg viewBox="0 0 100 100" aria-hidden="true">'+out+'</svg><span class="rn"><b>'+tot+'</b></span></div>';
}
function fLeg(t){var en=isEn();return'<ul class="leg">'+[["baissier",en?"Bearish":"Baissières"],["neutre",en?"Neutral":"Neutres"],["haussier",en?"Bullish":"Haussières"]].map(function(x){return'<li><i style="background:'+FCOL[x[0]]+'"></i><span>'+x[1]+'</span><b>'+t[x[0]]+'</b></li>'}).join("")+'</ul>'}
function fDonTile(key,t,withGo){
  var en=isEn(),nm=key==="macro"?"Macro":(en?"AI sector":"Secteur de l’IA");
  return'<section class="tile half hpf fdt hpm">'+tHead(en?"Last 30 days":"30 derniers jours",nm)+'<div class="hpbody fcring">'+fRing(t,true)+fLeg(t)+'</div>'+
   (withGo?'<div class="hfoot"><button class="tlink" data-go="finance/secteur">'+(en?"Macro and sector details":"Détail macro et secteur")+' ›</button><button class="arw lg" data-go="finance/secteur" aria-label="'+esc(nm)+'">'+ARW+'</button></div>':'')+'</section>';
}
function fGenDuo(withGo){
  var M=(S.fin&&S.fin.market)||{},z={haussier:0,neutre:0,baissier:0,n:0,net:0,label:"peu d'articles"};
  return'<div class="duo">'+fDonTile("secteur",M.secteur||z,withGo)+fDonTile("macro",M.macro||z,withGo)+'</div>';
}
function fTrend(up){return'<svg class="ftr '+(up?'up':'dn')+'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(up?'<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>':'<path d="M3 7l6 6 4-4 8 8M15 17h6v-6"/>')+'</svg>'}
function fCol(href,cap,capCls,t,name,trend){
  return'<div class="fdon">'+(cap?'<span class="fcap '+capCls+'"><i></i>'+cap+'</span>':'<span class="fcap"></span>')+'<a class="fdl" href="'+esc(href)+'">'+fRing(t)+'<b class="fnm">'+esc(name)+(trend||"")+'</b></a>'+fLeg(t)+'</div>';
}
/* accueil Finance : encadré Marché (secteur, macro, société la plus haussière), actualités, puis classements — tout sur 7 jours */
var FZ={haussier:0,neutre:0,baissier:0,n:0,net:0,label:"peu d'articles"};
/* 7 jours glissants, calculés dans la page à partir des libellés ; une histoire (stories.json) compte une seule fois */
function fSmap(){
  if(S._smapSrc!==S.stories){var m={};((S.stories&&S.stories.stories)||[]).forEach(function(st){(st.ids||[]).forEach(function(i){m[i]=st.id})});S._smap=m;S._smapSrc=S.stories}
  return S._smap;
}
/* ===== Mode Finance global : libellés Bullish / Bearish sur chaque page ===== */
function fTri(up){return'<svg class="tri '+(up?'up':'dn')+'" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2 13 12H1z"/></svg>'}
function fLabIdx(){
  if(S._fli&&S._fliSrc===S.fin)return S._fli;
  var m={},F=S.fin||{},st=function(x){return x==="haussier"?"bull":x==="baissier"?"bear":"neu"};
  (F.general||[]).forEach(function(l){m[l.id]={s:st(l.stance),sc:l.scope==="macro"?"macro":"secteur"}});
  (F.insiders||[]).forEach(function(l){if(!m[l.id])m[l.id]={s:st(l.stance),sc:"ins"}});
  (F.companies||[]).forEach(function(c){(c.labels||[]).forEach(function(l){m[l.id]={s:st(l.stance),sc:"co",nm:c.n,cid:c.id}})});
  S._fli=m;S._fliSrc=S.fin;return m;
}
function fLabOf(it){if(!S.fm||!S.fin||!it)return null;var m=fLabIdx();return m[it.id]||m[it.url]||null}
function fLabGroup(arts){
  if(!S.fm||!S.fin)return null;
  var h=0,b=0,n=0,first=null,sc={};
  arts.forEach(function(a){var l=fLabOf(a);if(!l)return;n++;if(!first||(l.sc==="co"&&first.sc!=="co"))first=l;if(l.s==="bull")h++;else if(l.s==="bear")b++});
  if(!n)return null;
  return{s:h>b&&h*2>=n?"bull":b>h&&b*2>=n?"bear":"neu",sc:first.sc,nm:first.nm,cid:first.cid};
}
function fScopeTxt(l){var en=isEn();return l.sc==="co"?l.nm:l.sc==="macro"?"Macro":l.sc==="secteur"?(en?"AI sector":"Secteur IA"):""}
function fLabPill(l){
  if(!l)return"";var en=isEn(),sc=fScopeTxt(l);
  return'<span class="flab '+l.s+'">'+(l.s==="bull"?fTri(1)+'Bullish':l.s==="bear"?fTri(0)+'Bearish':'<i class="fdash"></i>'+(en?'Neutral':'Neutre'))+'</span>'+(sc?'<span class="fsc">'+esc(sc)+'</span>':'');
}
function fSAttr(l){return l?' data-s="'+l.s+'"':''}
function fLabLine(l){return''}
function fLabMini(l){return l&&l.s!=="neu"?'<i class="fmini '+l.s+'" title="'+(l.s==="bull"?'Bullish':'Bearish')+'">'+fTri(l.s==="bull")+'</i>':''}
function fFlOk(l){var f=S.fl||{};if(!S.fm||(!f.bull&&!f.bear))return true;return!!l&&((f.bull&&l.s==="bull")||(f.bear&&l.s==="bear"))}
function fFlChips(){
  var f=S.fl||{},en=isEn();
  return['bull','bear'].map(function(k){return'<button class="chip fb fsd '+k+(f[k]?' on':'')+'" data-fl="'+k+'" aria-pressed="'+(f[k]?'true':'false')+'">'+fTri(k==="bull")+(k==="bull"?(en?'Bullish':'Haussier'):(en?'Bearish':'Baissier'))+'</button>'}).join("");
}
/* tally 7 jours glissants d'une société pour le mode Finance */
function fCoTally(id){var c=((S.fin&&S.fin.companies)||[]).filter(function(x){return x.id===id})[0];return c?fTally(c.labels):null}
function fWin(labels){var lim=Date.now()-7*864e5;return(labels||[]).filter(function(l){return Date.parse(l.ts)>=lim})}
function fGroup(labels){
  var m=fSmap(),g={},ord=[];
  labels.forEach(function(l){
    var k=m[l.id]||l.id,o=g[k];
    if(!o){o=g[k]={key:k,ts:l.ts,h:0,b:0,labels:[]};ord.push(o)}
    if(l.stance==="haussier")o.h++;else if(l.stance==="baissier")o.b++;
    if(l.ts>o.ts)o.ts=l.ts;o.labels.push(l);
  });
  ord.forEach(function(o){o.stance=o.h>o.b&&o.h*2>=o.labels.length?"haussier":o.b>o.h&&o.b*2>=o.labels.length?"baissier":"neutre"});
  return ord;
}
function fTally(labels){var G=fGroup(fWin(labels)),t={haussier:0,neutre:0,baissier:0,n:G.length};G.forEach(function(x){t[x.stance]++});return t}
function fRanking(){
  return((S.fin&&S.fin.companies)||[]).map(function(c){var t=fTally(c.labels);return{id:c.id,n:c.n,bull:t.haussier,bear:t.baissier,neu:t.neutre,total:t.n}}).filter(function(x){return x.total>0});
}
function fRk(x){return{haussier:x.bull,neutre:x.neu||0,baissier:x.bear,n:x.total}}
function fCoTop(bull){
  var R=fRanking().filter(function(x){return bull?x.bull>=1:x.bear>=1});
  R.sort(function(a,b){return bull?(b.bull-a.bull||(b.bull-b.bear)-(a.bull-a.bear)||b.total-a.total):(b.bear-a.bear||(a.bull-a.bear)-(b.bull-b.bear)||b.total-a.total)});
  return R[0]||null;
}
function fMk(nm,sub,t,href){
  return'<div class="fmk"><h3>'+(href?'<a href="'+esc(href)+'">'+esc(nm)+'</a>':esc(nm))+'</h3>'+(sub?'<p class="fsb">'+esc(sub)+'</p>':'')+'<div class="fmr">'+fRing(t,true)+'</div>'+fLeg(t)+'</div>';
}
function fMarketTile(){
  var en=isEn(),gen=(S.fin&&S.fin.general)||[],top=fCoTop(true),
    M={macro:fTally(gen.filter(function(l){return l.scope==="macro"})),secteur:fTally(gen.filter(function(l){return l.scope!=="macro"}))};
  return'<section class="tile fmarket">'+tHead(en?"Rolling 7 days":"7 jours glissants",en?"Market":"Marché")+
    '<div class="fmks">'+fMk(en?"AI sector":"Secteur de l’IA",en?"Sector news":"Actualités du secteur",M.secteur||FZ,"#finance/secteur")+fMk("Macro",en?"Macro news":"Actualités macro",M.macro||FZ,"#finance/secteur")+
    fMk(top?top.n:"—",en?"Most bullish news":"Le plus d’actualités haussières",top?fRk(top):FZ,top?"#finance/"+top.id:"")+'</div>'+
    cta("finance/secteur",en?"See macro and sector":"Voir macro et secteur")+'</section>';
}
function fBearTile(){
  var en=isEn(),x=fCoTop(false);
  return'<section class="tile half hpf fdt hpm frank">'+tHead(en?"Rolling 7 days":"7 jours glissants",en?"Most bearish news":"Le plus d’actualités baissières")+
    (x?'<div class="fmks one">'+fMk(x.n,"",fRk(x),"#finance/"+x.id)+'</div>'+cta("finance/"+x.id,(en?"See ":"Consulter ")+x.n):'<p class="small mute">'+(en?"No company stands out this week":"Aucune société ne ressort cette semaine")+'</p>')+'</section>';
}
function fRankTile(){
  var en=isEn(),R=fRanking().filter(function(x){return x.bull>x.bear});
  R.sort(function(a,b){return b.bull-a.bull||(b.bull-b.bear)-(a.bull-a.bear)||b.total-a.total});
  var pl=function(n,a,b){return n+' '+(en?a:(n>1?b[1]:b[0]))};
  var rows=R.slice(0,3).map(function(x){
    var txt=pl(x.bear,'bearish',['baissière','baissières'])+' · '+pl(x.bull,'bullish',['haussière','haussières']);
    return'<a class="frk" href="#finance/'+esc(x.id)+'"><svg class="tri up" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2 13 12H1z"/></svg><b>'+esc(x.n)+'</b><span>'+txt+'</span></a>'}).join("");
  return'<section class="tile half hpf fdt hpm frank">'+tHead(en?"Rolling 7 days":"7 jours glissants",en?"Ranking of the most bullish":"Classement des plus haussiers")+
    '<div class="frks">'+(rows||'<p class="small mute">'+(en?"No company stands out this week":"Aucune société ne ressort cette semaine")+'</p>')+'</div>'+cta("finance/entreprises",en?"See the ranking":"Consulter le classement")+'</section>';
}
/* principales actualités haussières / baissières sur 7 jours glissants : une histoire = une carte, une carte par société ou thème tant que possible */
function fTopNews(stance,n){
  var en=isEn(),F=S.fin,imp={},cand={};
  (S.feed||[]).forEach(function(x){imp[x.id]=x.importance||0});
  var take=function(labels,who){
    fGroup(fWin(labels).filter(function(l){return l.main!==false&&l.title})).forEach(function(g){
      if(g.stance!==stance)return;
      var L=g.labels.filter(function(l){return l.stance===stance}).sort(function(a,b){return (imp[b.id]||0)-(imp[a.id]||0)||b.ts.localeCompare(a.ts)}),lead=L[0]||g.labels[0],c=cand[g.key];
      if(c){if(c.who.indexOf(who)<0&&c.who.length<2)c.who.push(who);return}
      cand[g.key]={g:g,l:lead,who:[who],imp:Math.max.apply(null,g.labels.map(function(l){return imp[l.id]||0}))};
    });
  };
  ((F&&F.companies)||[]).forEach(function(c){take(c.labels||[],c.n)});
  var gen=(F&&F.general)||[];
  take(gen.filter(function(l){return l.scope==="macro"}),"Macro");take(gen.filter(function(l){return l.scope!=="macro"}),en?"AI sector":"Secteur");
  var all=Object.keys(cand).map(function(k){return cand[k]}),seenT={};
  all=all.filter(function(c){var k=(c.l.title||"").toLowerCase().replace(/\W+/g," ").trim();if(seenT[k])return false;seenT[k]=1;return true});
  all.sort(function(a,b){return b.imp-a.imp||b.g.ts.localeCompare(a.g.ts)});
  /* histoires proches non rapprochées par stories.json : au moins 4 mots longs en commun (titre + explication) */
  var wd=function(c){var o={};(c.l.title+" "+(c.l.why||"")).toLowerCase().replace(/[^a-zà-ÿ0-9]+/g," ").split(" ").forEach(function(w){if(w.length>=6)o[w]=1});return o};
  var merged=[];
  all.forEach(function(c){
    var w=wd(c),m=merged.filter(function(k){var n=0;for(var x in w)if(k.w[x])n++;return n>=4})[0];
    if(m){m.g={key:m.g.key,ts:m.g.ts>c.g.ts?m.g.ts:c.g.ts,labels:m.g.labels.concat(c.g.labels)};c.who.forEach(function(x){if(m.who.indexOf(x)<0&&m.who.length<2)m.who.push(x)});for(var x in w)m.w[x]=1}
    else{c.w=w;merged.push(c)}
  });
  all=merged;
  var out=[],used={};
  all.forEach(function(c){if(out.length<n&&!used[c.who[0]]){used[c.who[0]]=1;out.push(c)}});
  all.forEach(function(c){if(out.length<n&&out.indexOf(c)<0)out.push(c)});
  return out;
}
function fNewsTile(stance){
  var en=isEn(),bull=stance==="haussier",L=fTopNews(stance,3),cls=bull?"bull":"bear";
  return'<section class="tile fnews3">'+tHead(en?"Rolling 7 days":"7 jours glissants",bull?(en?"The three main bullish stories":"Les trois principales actualités haussières"):(en?"The three main bearish stories":"Les trois principales actualités baissières"))+
    (L.length?'<div class="tgrid3">'+L.map(function(x){var l=x.l,N=x.g.labels,med={};N.forEach(function(a){med[a.source]=1});var nm=Object.keys(med).length,
      meta=N.length>1?N.length+(en?' articles · ':' articles · ')+nm+(en?(nm>1?' outlets':' outlet'):' média'+(nm>1?'s':'')):(l.source||"");
      return'<article class="tcard fs '+cls+'"><span class="kick">'+esc(x.who.join(" · "))+'</span><h3>'+esc(N.length>1?stripAttribution(tx(l,"title")):tx(l,"title"))+'</h3>'+(l.why?'<p>'+esc(l.why)+'</p>':'')+
        '<div class="tfoot"><span>'+esc(meta)+' · '+esc(new Date(x.g.ts).toLocaleDateString(loc(),{day:"numeric",month:"short"}))+'</span>'+arrowA(link(l.url),en?"Read":"Lire l’article",true)+'</div></article>'}).join("")+'</div>':'<p class="empty">'+(en?"No labelled article this week.":"Aucun article libellé cette semaine.")+'</p>')+
    cta("finance/actualites/"+stance,bull?(en?"All bullish stories":"Toutes les actualités haussières"):(en?"All bearish stories":"Toutes les actualités baissières"))+'</section>';
}
function fHome(){
  var en=isEn(),F=S.fin;
  var h='<section class="hero fhero"><span class="hdate">'+esc(fmtDay(F.generated_at||new Date().toISOString()))+'</span><h1>Finance</h1><p>'+(en?'Which way the AI news leans, in general and company by company.':'De quel côté penche l’actualité de l’IA, en général et société par société.')+'</p></section>';
  h+=fMarketTile()+fNewsTile("haussier")+fNewsTile("baissier")+'<div class="duo">'+fBearTile()+fRankTile()+'</div>';
  return h+fNote()+'<p class="small fupd">'+(en?'Updated ':'Mis à jour ')+esc(ago(F.generated_at))+'.</p>';
}
function fSum(a,b){var o={haussier:0,neutre:0,baissier:0};[a,b].forEach(function(t){if(t){o.haussier+=t.haussier;o.neutre+=t.neutre;o.baissier+=t.baissier}});return o}
var FIN_MIN=3;
var FCOL={baissier:"var(--neg)",neutre:"#C7C7CC",haussier:"var(--pos)"};

/* Finance : libellé haussier / neutre / baissier par article, (sources citées, ni prévision ni conseil) */
var FST={haussier:["Haussier","Bullish"],neutre:["Neutre","Neutral"],baissier:["Baissier","Bearish"]};
var FTONE={"haussière":["Plutôt haussière","Leaning bullish","bull"],"baissière":["Plutôt baissière","Leaning bearish","bear"],"mitigée":["Mitigée","Mixed","mix"],"peu d'articles":["Peu d'articles","Few articles","none"]};
function fById(id){return((S.fin&&S.fin.companies)||[]).filter(function(c){return c.id===id})[0]}
function fToneChip(t){var m=FTONE[t.label]||FTONE["peu d'articles"];return'<span class="ftone '+m[2]+'">'+esc(m[isEn()?1:0])+'</span>'}
function fBar(t){
  if(!t.n||t.label==="peu d'articles")return'';var w=function(k){return(t[k]/t.n*100).toFixed(1)+'%'};
  return'<span class="fbar" aria-hidden="true"><i class="b" style="width:'+w("baissier")+'"></i><i class="n" style="width:'+w("neutre")+'"></i><i class="h" style="width:'+w("haussier")+'"></i></span>';
}
function fTbar(t){if(!t.n)return'<span class="tbar f3"></span>';var w=function(k){return(t[k]/t.n*100).toFixed(1)+'%'};return'<span class="tbar f3" aria-hidden="true"><i class="b" style="width:'+w("baissier")+'"></i><i class="n" style="width:'+w("neutre")+'"></i><i class="h" style="width:'+w("haussier")+'"></i></span>'}
function fCnt(t){var en=isEn(),f=function(n,a,b){return n+' '+(en?a:(n>1?b[1]:b[0]))};if(!t.n)return en?'No labelled article':'Aucune actualité libellée';return f(t.baissier,'bearish',['baissière','baissières'])+' · '+f(t.neutre,'neutral',['neutre','neutres'])+' · '+f(t.haussier,'bullish',['haussière','haussières'])}
function fLayer(id,name,t,sub,nolab){var m=FTONE[t.label]||FTONE["peu d'articles"];return'<div class="layer"><button class="lhead" data-go="finance/'+esc(id)+'" aria-label="'+esc(name)+'"><span class="lmain"><span class="lname">'+esc(name)+'</span><span class="lstat">'+esc((sub?sub+' · ':'')+fCnt(t))+'</span></span><span class="lm">'+fTbar(t)+(nolab?'':'<span class="tlab '+m[2]+'">'+esc(m[isEn()?1:0])+'</span>')+'</span><span class="lgo">'+ARW+'</span></button></div>'}
function fCounts(t){return'<span class="fcnt">'+esc(fCnt(t))+'</span>'}
/* filtre des articles libellés : Haussier / Baissier à gauche, Essentiels seulement à droite */
function fFilt(list){
  var f=S.ff||{},imp={};
  if(f.ess)(S.feed||[]).forEach(function(x){imp[x.id]=x.importance||0});
  return list.filter(function(l){
    if((f.bull||f.bear)&&!((f.bull&&l.stance==="haussier")||(f.bear&&l.stance==="baissier")))return false;
    if(f.ess&&!(imp[l.id]>=3))return false;
    return true;
  });
}
function fArtTile(list,max,nolab,nohead){
  var en=isEn(),f=S.ff||{},L=fFilt(list),
    chip=function(k,t){var tri=k==="bull"||k==="bear";return'<button class="chip fb'+(tri?' fsd':'')+(f[k]?' on':'')+'" data-ff="'+k+'" aria-pressed="'+(f[k]?'true':'false')+'">'+(tri?fTri(k==="bull"):'')+t+'</button>'};
  return'<section class="tile">'+(nohead?'':tHead(en?'News':'Actualités',en?'Labelled articles':'Articles libellés'))+
    '<div class="frow fffil">'+chip("bull",en?"Bullish":"Haussier")+chip("bear",en?"Bearish":"Baissier")+'<span class="sp"></span>'+chip("ess",en?"Key stories only":"Essentiel seulement")+'</div>'+
    (L.length?'<div class="rows'+(f.ess?' fess':'')+'">'+L.slice(0,max||40).map(function(l){return fArt(l,nolab)}).join("")+'</div>':'<div class="cards3"><div class="share stat1 rwide"><div class="sm2">'+(list.length?(en?'No article matches these filters.':'Aucun article ne correspond à ces filtres.'):(en?'No labelled article yet.':'Aucun article libellé pour l’instant.'))+'</div></div></div>')+'</section>';
}
/* article libellé : même ligne que partout (rowHTML), avec le contour vert / gris / rouge du libellé */
function fFeedIt(id){var m=S._fm;if(!m||S._fmSrc!==S.feed){m={};(S.feed||[]).forEach(function(x){m[x.id]=x});S._fm=m;S._fmSrc=S.feed}return m[id]||null}
function fRow(l,sm,nolab){
  var it=fFeedIt(l.id),o={};
  if(it){for(var k in it)o[k]=it[k];if(l.why){o.why=l.why;o.why_en=l.why_en}}
  else{o={id:l.id,ts:l.ts,country:"",title:l.title,title_en:l.title_en,url:l.url,source:l.source||"",confidence:"moyenne",importance:1,why:l.why,why_en:l.why_en,category:"",pending:false}}
  var h=rowHTML(o,!!nolab);
  if(l.who||!it)h=h.replace(/<span class="tag [^"]*">[^<]*<\/span>/,'<span class="tag">'+esc(l.who||"")+'</span>');
  if(sm)h=h.replace('<div class="row ','<div data-s="'+sm+'" class="row ');
  return h;
}
function fArt(l,nolab){return fRow(l,{haussier:"bull",baissier:"bear"}[l.stance]||"neu",nolab)}
function fShift(c){var T=c.trend;if(!T||T.length<2)return"";var a=T[T.length-1],b=T[T.length-2];if(a.n<2||b.n<2)return"";var d=(a.haussier-a.baissier)/a.n-(b.haussier-b.baissier)/b.n;return d>=.3?(isEn()?"▲ improving this week":"▲ en amélioration cette semaine"):d<=-.3?(isEn()?"▼ weakening this week":"▼ en dégradation cette semaine"):""}
function fTrendTile(c){
  var T=c.trend||[],mx=0;T.forEach(function(w){if(w.n>mx)mx=w.n});if(mx<2)return"";
  var en=isEn(),lab=en?["3 weeks ago","2 weeks ago","Last week","This week"]:["Il y a 3 sem.","Il y a 2 sem.","Sem. dernière","Cette semaine"],H=150;
  var cols=T.map(function(w,i){
    var seg=function(n,col){return n?'<i style="flex:'+n+' 0 0;background:'+col+'"></i>':""};
    return'<div class="fwk"><span class="fwn">'+w.n+'</span><div class="fwb" style="height:'+(w.n?Math.max(10,Math.round(w.n/mx*H)):3)+'px" role="img" aria-label="'+esc(lab[i]+' : '+fCnt(w))+'" title="'+esc(fCnt(w))+'">'+(w.n?seg(w.haussier,"var(--pos)")+seg(w.neutre,"#C7C7CC")+seg(w.baissier,"var(--neg)"):'')+'</div><span class="fwl">'+lab[i]+'</span></div>';
  }).join("");
  return'<section class="tile">'+tHead(en?'Trend':'Évolution',en?'Over four weeks':'Sur quatre semaines')+'<div class="ftrend">'+cols+'</div><p class="fkey"><span><i style="background:var(--pos)"></i>'+(en?'Bullish':'Haussières')+'</span><span><i style="background:#C7C7CC"></i>'+(en?'Neutral':'Neutres')+'</span><span><i style="background:var(--neg)"></i>'+(en?'Bearish':'Baissières')+'</span></p></section>';
}
function fNote(){return'<p class="fnote">'+(isEn()?'Labels are written by AI from the cited sources. They describe what the news and the filings could imply; they are not forecasts, price targets or investment advice.':'Libellés rédigés par IA à partir des sources citées. Ils décrivent ce que les actualités et les dépôts officiels pourraient impliquer ; ce ne sont ni des prévisions, ni des objectifs de cours, ni un conseil en investissement.')+'</p>'}

var RT={
 "us-politique":["Politique américaine : élections et Congrès","US politics: elections and Congress","Les élections de mi-mandat et la majorité au Congrès pèsent sur la régulation de l’IA, les budgets, l’énergie et les règles applicables aux data centers.","The midterm elections and the majority in Congress shape AI regulation, budgets, energy and the rules that apply to data centers."],
 "datacenters":["Data centers : énergie, permis, opposition locale","Data centers: power, permits, local opposition","Les data centers dépendent de l’électricité disponible, des permis et de l’acceptation locale. Un moratoire, une hausse des factures d’électricité ou une taxe peuvent retarder des projets entiers.","Data centers depend on available power, permits and local acceptance. A moratorium, higher power bills or a new tax can delay whole projects."],
 "taiwan":["Chine et Taïwan","China and Taiwan","TSMC produit à Taïwan une grande part des puces d’IA avancées et assure leur assemblage avancé (packaging). Des pressions militaires ou un blocus du détroit paralyseraient l’offre mondiale.","TSMC makes a large share of advanced AI chips in Taiwan and does their advanced packaging. Military pressure or a blockade of the strait would freeze global supply."],
 "export-chine":["Contrôles à l’export et droits de douane","Export controls and tariffs","Les restrictions américaines sur les puces et les équipements, et les représailles chinoises (terres rares, droits de douane), peuvent fermer des marchés ou renchérir la chaîne.","US limits on chips and equipment, and Chinese retaliation (rare earths, tariffs), can close markets or raise costs along the chain."],
 "financement":["Financement de l’IA et valorisations","AI financing and valuations","Les investissements géants dans l’IA sont en partie financés par la dette. Un retournement des marchés ou un crédit plus cher pourrait ralentir les chantiers et faire chuter les valeurs.","The huge AI investments are partly debt-funded. A market reversal or costlier credit could slow construction and hit share prices."],
 "taux":["Taux, inflation et dollar","Rates, inflation and the dollar","Des taux élevés renchérissent le financement des data centers et pèsent sur les valorisations des valeurs technologiques.","High rates make data-center financing costlier and weigh on tech valuations."]
};
function fRiskRow(x){return fRow(x,"")}
function fRisks(){
  var en=isEn(),F=S.fin,R=F.risks||[],M=F.macro||[],ev=M.filter(function(m){return m.text.indexOf("Risque :")!==0}),oth=M.filter(function(m){return m.text.indexOf("Risque :")===0});
  var h='<section class="tile frr">'+tHead('Macro',en?'Events and risks':'Rendez-vous et risques');
  if(ev.length)h+='<h4 class="fsub fev">'+(en?'Upcoming events':'Rendez-vous à venir')+'</h4><div class="tgrid3">'+ev.slice(0,3).map(function(m){
    var k=m.text.indexOf(" : "),kind=k>0?m.text.slice(0,k):"",rest=k>0?m.text.slice(k+3):m.text,d=rest.indexOf(" — "),ttl=d>0?rest.slice(0,d):rest,det=d>0?rest.slice(d+3):"";
    return'<article class="tcard"><span class="kick">'+esc(kind)+'</span><h3>'+esc(ttl)+'</h3>'+(det?'<p>'+esc(det)+'</p>':'')+'</article>'}).join("")+'</div>';
  R.forEach(function(r){var t=RT[r.k];if(!t)return;
    h+='<details class="details sec2 fdet"><summary><span>'+esc(en?t[1]:t[0])+'</span><em>'+r.n+(en?' articles, last 30 days':' articles, 30 derniers jours')+'</em></summary><p class="frw">'+esc(en?t[3]:t[2])+'</p>'+
      (r.items.length?'<div class="rows">'+r.items.map(fRiskRow).join("")+'</div>':'<p class="small mute">'+(en?'No article this month.':'Aucun article ce mois-ci.')+'</p>')+'</details>';
  });
  if(oth.length)h+='<div class="fbox"><h4 class="fsub">'+(en?'Other risks flagged':'Autres risques signalés')+'</h4><ul class="ffund">'+oth.map(function(m){return'<li>'+esc(m.text.replace(/^Risque : /,""))+'</li>'}).join("")+'</ul></div>';
  return h+'<p class="fsrc">'+(en?'Articles are picked by keywords from the collected news; the explanation of each risk is general background.':'Les articles sont repérés par mots-clés dans l’actualité collectée ; l’explication de chaque risque est un rappel général.')+'</p></section>';
}
/* toutes les actualités libellées (sociétés, secteur, macro), avec filtres */
function fAllNews(){
  var en=isEn(),F=S.fin,seen={},all=[];
  var add=function(l,who){if(!l.title||seen[l.id])return;seen[l.id]=1;var o={};for(var k in l)o[k]=l[k];o.who=who;all.push(o)};
  ((F&&F.companies)||[]).forEach(function(c){(c.labels||[]).forEach(function(l){add(l,c.n)})});
  ((F&&F.general)||[]).forEach(function(l){add(l,l.scope==="macro"?"Macro":(en?"AI sector":"Secteur de l’IA"))});
  all.sort(function(a,b){return b.ts.localeCompare(a.ts)});
  return'<a class="back" href="#finance">← Finance</a><h2 class="sec">'+(en?'Labelled news':'Actualités libellées')+'</h2><p class="lede">'+(en?'Every bullish, neutral or bearish story about listed companies, the AI sector and the macro backdrop, last 30 days.':'Toutes les actualités haussières, neutres ou baissières sur les sociétés cotées, le secteur de l’IA et la macro, 30 derniers jours.')+'</p>'+fArtTile(all,80,false,true)+fNote();
}
function fSector(){
  var en=isEn(),F=S.fin,gen=(F.general||[]).filter(function(l){return l.title});
  return'<a class="back" href="#finance">← Finance</a><h2 class="sec">'+(en?'Macro and AI sector':'Macro et secteur de l’IA')+'</h2><p class="lede">'+(en?'How the general news leans, last 30 days.':'De quel côté penche l’actualité générale, 30 derniers jours.')+'</p>'+fGenDuo(false)+fRisks()+fArtTile(gen,40)+fNote();
}
function rFinance(){
  var el=$("v-finance");if(!el)return;var en=isEn(),F=S.fin,cos=(F&&F.companies)||[];
  if(!cos.length){el.innerHTML='<h2 class="sec">Finance</h2><p class="empty">'+(en?'No data yet: the first scenarios appear after the next full collection.':'Pas encore de données : les premiers scénarios apparaissent après la prochaine collecte complète.')+'</p>';return}
  if(S.fco==="secteur"){el.innerHTML=fSector();return}
  if(S.fco==="actualites"){el.innerHTML=fAllNews();return}
  if(!S.fco){el.innerHTML=fHome();return}
  var c=S.fco!=="entreprises"&&fById(S.fco);
  if(c){var ac=aById(c.id);el.innerHTML=ac?coFiche(ac,c,"finance"):fCoOnly(c);return}
  var fk=function(c){return c.tone.label==="peu d'articles"?-9:c.tone.net};var sorted=cos.slice().sort(function(a,b){return fk(b)-fk(a)||b.tone.n-a.tone.n});
  var main=sorted.filter(function(c){return c.tone.label!=="peu d'articles"}),rest=sorted.filter(function(c){return c.tone.label==="peu d'articles"}),rowOf=function(c){return fLayer(c.id,c.n,c.tone,[CLABEL[c.c]||c.c||"",fShift(c)].filter(Boolean).join(" · "))};
  var h2='<a class="back" href="#finance">← Finance</a><h2 class="sec">'+(en?'Companies':'Entreprises')+'</h2><p class="lede">'+(en?'For each company in the AI chain: how the recent news leans.':'Pour chaque entreprise de la chaîne de l\'IA : de quel côté penche l\'actualité récente.')+'</p>'+
   '<section class="lyall fl"><div class="lyh"><span class="lyk">'+(en?'Companies':'Entreprises')+'</span><h3 class="lyt">'+(en?'Where the news leans':'Où penche l’actualité')+'</h3></div><div class="lstack">'+main.map(rowOf).join("")+'</div>'+(rest.length?'<details class="fmore"><summary>'+(en?'Not enough news yet':'Pas encore assez d’actualités')+' ('+rest.length+')</summary><div class="lstack">'+rest.map(rowOf).join("")+'</div></details>':'')+'<p class="small" style="text-align:center;margin-top:20px">'+(en?"Last 30 days.":"30 derniers jours.")+'</p></section>';
  if((F.macro||[]).length)h2+='<section class="tile">'+tHead(en?'Macro':'Macro',en?'Events and risks':'Rendez-vous et risques')+'<div class="fbox"><ul class="ffund">'+F.macro.slice(0,3).map(function(m){return'<li>'+esc(m.text)+'</li>'}).join("")+'</ul></div></section>';
  el.innerHTML=h2+fNote()+'<p class="small">'+(en?'Updated ':'Mis à jour ')+esc(ago(F.generated_at))+'.</p>';
}

/* Recherche : papiers, labos de modèles, recherche des hyperscalers, agences */
var RDOM={modeles:"LLMs et agents",robotique:"Robotique",biologie:"Biologie",sante:"Santé",espace:"Espace",energie:"Énergie et climat",materiaux:"Matériaux et chimie",calcul:"Puces et calcul",sciences:"Sciences",securite:"Sûreté et sécurité",autre:"Autres domaines"};
var RKIND={journal:"Revues",preprint:"Préprints",frontier:"Labos de modèles",hyper:"Hyperscalers",agence:"Agences"};
function rrowHTML(it){
  var sm=tx(it,"summary"),note=it.pending?'<i class="small">(titre d\'origine, non classé par l\'IA)</i>':(it.title_fr_missing&&!isEn()?'<i class="small">(titre d\'origine)</i>':"");
  return '<div class="row rr i'+(it.imp||1)+'"><span class="time">'+esc(fmtTime(it.ts))+'</span><span class="tag rd-'+esc(it.domain)+'">'+esc(RDOM[it.domain]||it.domain)+'</span>'+
   '<div class="rtxt"><a class="ttl" href="'+esc(link(it.url))+'" target="_blank" rel="noopener">'+esc(tx(it,"title"))+'</a>'+(sm?'<p class="rsm">'+esc(sm)+'</p>':'')+(note?'<p class="rsm">'+note+'</p>':'')+'</div>'+
   '<span class="rsrc">'+esc(it.source)+'</span>'+
   '<a class="rtog" href="'+esc(link(it.url))+'" target="_blank" rel="noopener" aria-label="Lire">'+ARW+'</a></div>';
}
function domItems(d){var re=new RegExp(d.pattern,"i"),src={},ids={};(d.sources||[]).forEach(function(n){src[n]=1});(d.ids||[]).forEach(function(i){ids[i]=1});return S.feed.filter(function(x){return ids[x.id]||src[x.source]||re.test([x.orig,x.title_en,x.title].filter(Boolean).join(" "))})}
function chainIds(d,sel){var ch=d.chain;if(!ch||!sel)return null;var out={};ch.stages.forEach(function(st){if(sel.t==="st"&&st.id===sel.v)st.ids.forEach(function(i){out[i]=1});st.subs.forEach(function(sb){sb.cos.forEach(function(c){if(sel.t==="co"&&c.co===sel.v)c.ids.forEach(function(i){out[i]=1})})})});return out}
function itemsOfRegion(items,r){var re=new RegExp(r.pattern,"i");return items.filter(function(x){return re.test([x.orig,x.title_en,x.title].filter(Boolean).join(" "))})}
var CHEV='<span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>';
/* étages de la chaîne d'un domaine, avec le nombre d'articles et les seules entreprises qui en ont */
function dStages(d,base){
  var have={};base.forEach(function(x){have[x.id]=1});
  return((d.chain&&d.chain.stages)||[]).map(function(st){
    var seen={},cos=[];
    st.subs.forEach(function(sb){sb.cos.forEach(function(c){if(seen[c.co])return;seen[c.co]=1;var n=c.ids.filter(function(i){return have[i]}).length;if(n)cos.push({c:c,n:n})})});
    cos.sort(function(a,b){return b.n-a.n});
    return{st:st,n:st.ids.filter(function(i){return have[i]}).length,cos:cos}})
}
function rDomaines(){
  var el=$("v-domaines");if(!el)return;
  var ds=(S.dom&&S.dom.domains)||[],en=isEn();
  if(!ds.length){el.innerHTML='<h2 class="sec">Domaines</h2><div class="empty">Aucun domaine pour l\'instant.</div>';return}
  var d=ds.filter(function(x){return x.id===S.dm})[0]||ds[0],base=domItems(d),regs=d.regions||[],stages=dStages(d,base);
  var stg=stages.filter(function(x){return x.st.id===S.dstg})[0]||null,coE=null,items=base;
  if(!stg){S.dsel=null;S.dstg=null}
  else{
    var ids={};stg.st.ids.forEach(function(i){ids[i]=1});
    if(S.dsel&&S.dsel.t==="co"){coE=stg.cos.filter(function(c){return c.c.co===S.dsel.v})[0]||null;if(coE){var m={};coE.c.ids.forEach(function(i){if(ids[i])m[i]=1});ids=m}else S.dsel={t:"st",v:stg.st.id}}
    items=base.filter(function(x){return ids[x.id]})}
  var reg=regs.filter(function(r){return r.id===S.dreg})[0];if(reg)items=itemsOfRegion(items,reg);
  var q=nz(S.dq||"").trim();if(q)items=items.filter(function(x){return nz([x.title,x.title_en,x.summary,x.summary_en,x.source].join(" ")).indexOf(q)>=0});
  var rl=reg?tx(reg,"label"):(en?'All':'Toutes'),sl=stg?(tx(stg.st,"label")+(coE?' · '+coE.c.n:'')):(en?'All':'Tous');
  var h='<h2 class="sec">'+(en?'News':'Actualités')+'</h2><p class="lede">'+esc(tx(d,"intro"))+'</p>';
  if(ds.length>1)h+='<div class="toolbar frow">'+ds.map(function(x){return'<button class="chip'+(x.id===d.id?' on':'')+'" data-dm="'+esc(x.id)+'">'+esc(tx(x,"label"))+'</button>'}).join("")+'</div>';
  h+='<div class="toolbar frow"><button class="chip fb'+(S.dfo==="reg"?' open':'')+(reg?' set':'')+'" data-dfo="reg">'+(en?'Region':'Région')+' : '+esc(rl)+' '+CHEV+'</button>'+
   '<button class="chip fb'+(S.dfo==="st"?' open':'')+(stg?' set':'')+'" data-dfo="st">'+(en?'Value-chain stage':'Étage de la chaîne')+' : '+esc(sl)+' '+CHEV+'</button><span class="sp"></span>'+
   '<input id="dq" class="vsearch" type="search" placeholder="'+(en?'Search':'Rechercher')+'" value="'+esc(S.dq||"")+'" aria-label="'+(en?'Search the news':'Rechercher une actualité')+'">'+
   ((reg||stg||q)?'<button class="chip" data-dreset="1">'+(en?'Reset':'Réinitialiser')+'</button>':'')+'</div>';
  if(S.dfo==="reg"){
    h+='<div class="fpanel"><button class="chip'+(reg?'':' on')+'" data-dreg="">'+(en?'All':'Toutes')+' <span>'+base.length+'</span></button>'+regs.map(function(r){var n=itemsOfRegion(base,r).length;return'<button class="chip'+(reg&&reg.id===r.id?' on':'')+(n?'':' nil')+'" data-dreg="'+esc(r.id)+'">'+esc(tx(r,"label"))+' <span>'+n+'</span></button>'}).join("")+'</div>'}
  if(S.dfo==="st"){
    h+='<div class="fpanel"><button class="chip'+(stg?'':' on')+'" data-dst="">'+(en?'All':'Tous')+' <span>'+base.length+'</span></button>'+stages.map(function(x){return'<button class="chip'+(stg&&stg.st.id===x.st.id&&!coE?' on':'')+(stg&&stg.st.id===x.st.id&&coE?' set':'')+(x.n?'':' nil')+'" data-dst="'+esc(x.st.id)+'"'+(x.n?'':' disabled')+'>'+esc(tx(x.st,"label"))+' <span>'+x.n+'</span></button>'}).join("")+'</div>';
    if(stg&&stg.cos.length)h+='<div class="fpanel fco"><span class="small">'+(en?'Companies':'Entreprises')+'</span>'+stg.cos.map(function(c){return'<button class="chip'+(coE&&coE.c.co===c.c.co?' on':'')+'" data-dco="'+esc(c.c.co)+'">'+esc(c.c.n)+' <span>'+c.n+'</span></button>'}).join("")+'</div>'}
  if(!items.length)h+='<div class="empty">'+((reg||stg||q)?(en?'No article for these filters.':'Aucun article pour ces filtres.'):'Aucun article pour l\'instant. Les sources généralistes de ce domaine ne sont retenues que si elles parlent d\'IA ; les entreprises suivies s\'ajoutent après la prochaine collecte.')+'</div>';
  var day="",rows=groupFeed(items),total=rows.length;rows=rows.slice(0,S.dlimit||60);
  rows.forEach(function(r){var t=r.g?r.arts[0].ts:r.it.ts,k=dayKey(t);if(k!==day){day=k;h+='<div class="day">'+esc(fmtDay(t))+'</div>'}h+=r.g?groupHTML(r.g,r.arts,true):rowHTML(r.it,true)});
  if(total>rows.length)h+='<div style="text-align:center;padding:24px 0"><button class="btn" data-dmore="1">Voir plus d\'articles ('+(total-rows.length)+' restants)</button></div>';
  el.innerHTML=h;
}
/* Général d'un domaine (Espace) : chiffres en direct, derniers articles, étages de la chaîne */
/* Espace > Marché : chiffres clés en direct, une carte par étage, revenus des sociétés cotées (tout vient de chain-espace.json et espace-live.json) */
var ME_ST={acces:"launch",connect:"constel",obs:"eo",equip:"manuf",logis:"logis",sol:"sol"};
function meFmt(n,d){return Number(n).toLocaleString("fr-FR",{maximumFractionDigits:d==null?1:d})}
function meUsd(v){return v>=1e9?meFmt(v/1e9,2)+" Md$":meFmt(v/1e6,1)+" M$"}
function meBars(t,unit,pts,max,pct){
  return pts.map(function(p){var w=max>0?Math.max(2,Math.round(p.v/max*100)):0;return'<div class="mbar'+(p.proj?' proj':'')+'"><span class="ml">'+esc(p.x)+'</span><span class="mt"><i style="width:'+w+'%"></i></span><span class="mv">'+esc(p.l||(meFmt(p.v)+(pct?' %':'')))+'</span></div>'}).join("")
}
function meChart(c,kind){
  var pts,pct=false,unit;
  if(kind==="pie"){pts=c.items.map(function(i){return{x:i.n,v:i.v}});var sum=pts.reduce(function(a,p){return a+p.v},0);pct=Math.abs(sum-100)<0.6;unit=c.m}
  else{pts=c.pts;unit=c.u}
  var max=pts.reduce(function(a,p){return Math.max(a,p.v)},0);
  return'<div class="mchart"><h5>'+esc(c.t)+'</h5><p class="small">'+esc(unit||"")+'</p>'+meBars(c.t,unit,pts,max,pct)+
   '<div class="sf"><a href="'+esc(link(c.u&&/^https?:/.test(c.u)?c.u:c.url))+'" target="_blank" rel="noopener">'+esc(c.src)+' ↗</a>'+(c.as_of?' <span class="small">'+esc(c.as_of)+'</span>':'')+'</div>'+
   (c.note?'<details class="why"><summary>'+(isEn()?'Limits':'Limites')+'</summary><div class="sc">'+esc(c.note)+'</div></details>':'')+'</div>'
}
function rMarcheEspace(){
  var el=$("v-marche-espace");if(!el)return;var en=isEn(),D=dmCur(),C=dmHasChain(D)?S.chsp:null,dl=D?tx(D,"label"):"";
  var L=S.esl,h='<h2 class="sec">'+(en?'Market':'Marché')+'</h2><p class="lede">'+(en?'Market figures · '+esc(dl)+': each dated and linked to its source.':'Les chiffres de marché · '+esc(dl)+' : chacun daté et relié à sa source.')+'</p>';
  /* 1. chiffres clés en direct */
  var cards="",y=L&&L.launches&&L.launches.years,y6=y&&y["2026"],y5=y&&y["2025"];
  if(y6&&y5){
    var asof=(en?'data as of ':'données au ')+new Date(y6.through).toLocaleDateString(en?"en-GB":"fr-FR",{day:"numeric",month:"long",year:"numeric"});
    cards+=statCard({title:en?'Orbital launches in 2026':'Lancements orbitaux en 2026',value:String(y6.total),sub:(en?'2025, full year: ':'2025, année complète : ')+y5.total,source:"Launch Library 2",url:L.launches.url,confidence:"haute",as_of:asof});
    cards+=statCard({title:en?'SpaceX share of 2026 launches':'Part de SpaceX dans les lancements 2026',value:meFmt(y6.SpaceX/y6.total*100,0)+" %",sub:y6.SpaceX+(en?' of ':' sur ')+y6.total+(en?' launches (computed)':' lancements (calculé)'),source:"Launch Library 2",url:L.launches.url,confidence:"haute",as_of:asof})}
  var cos=(L&&L.sec&&L.sec.companies)||[],ok=cos.filter(function(c){return c.revenue&&c.revenue.basis==="ttm"});
  if(ok.length){var tot=ok.reduce(function(a,c){return a+c.revenue.value},0),ends=ok.map(function(c){return c.revenue.end}).sort();
    cards+=statCard({title:en?'Revenue of the '+ok.length+' listed companies tracked':'Chiffre d\'affaires des '+ok.length+' sociétés cotées suivies',value:meUsd(tot),sub:en?'Sum of the last 12 months reported':'Somme des 12 derniers mois publiés',source:"SEC EDGAR (10-Q)",url:"https://www.sec.gov/edgar/search/",confidence:"haute",as_of:(en?'12 months ending ':'12 mois à fin ')+ends[ends.length-1].slice(0,7).split("-").reverse().join("/"),caveat:en?'Sum of a chosen list, not the size of the market. Some groups are diversified (consolidated revenue, not only this sector), and period ends differ by company.':'Somme d\'une liste choisie, pas la taille du marché. Certains groupes sont diversifiés (chiffre d\'affaires consolidé, pas seulement ce secteur) et les fins de période varient selon la société.'})}
  if(cards)h+='<h3 class="sec" style="margin-top:28px">'+(en?'Key figures, live':'Chiffres clés en direct')+'</h3><div class="shares">'+cards+'</div>';
  /* 2. une carte par étage (domaine avec chaîne éditoriale) */
  if(C)h+='<h3 class="sec" style="margin-top:28px">'+(en?'Market by value-chain stage':'Le marché étage par étage')+'</h3><div class="mstages">';
  if(C)C.blocks.forEach(function(b){
    var f=C.fm[ME_ST[b.id]]||{},ch="";
    if(f.pie)ch+=meChart(f.pie,"pie");if(f.rev&&f.rev.pts)ch+=meChart(f.rev,"rev");
    if(!ch)ch='<p class="small">'+(en?'No sourced market figure for this stage.':'Pas de chiffre de marché sourcé pour cet étage.')+'</p>';
    h+='<section class="tile mstage"><h4><b>'+b.n+'.</b> '+esc(b.name)+'</h4><p class="sm2">'+esc(b.key)+'</p>'+ch+'</section>'});
  if(C)h+='</div>';
  /* 3. revenus des sociétés cotées, par étage */
  if(cos.length){
    var by={};cos.forEach(function(c){by[c.name]=c});var fmN=(L&&L.fm)||{},rows="";
    if(!C)cos.filter(function(c){return c.revenue}).sort(function(a,b){return b.revenue.value-a.revenue.value}).forEach(function(c){var r=c.revenue;rows+='<tr><td>'+esc(c.name)+'</td><td class="num">'+meUsd(r.value)+'</td><td><a href="'+esc(link(r.url))+'" target="_blank" rel="noopener">'+esc(r.form)+' '+(en?'to ':'à fin ')+esc(r.end.slice(0,7).split("-").reverse().join("/"))+' ↗</a></td></tr>'});
    if(C)Object.keys(ME_ST).forEach(function(bid){var names=fmN[ME_ST[bid]]||[],blk=C.blocks.filter(function(b){return b.id===bid})[0];if(!names.length)return;
      rows+='<tr class="grp"><th colspan="3">'+blk.n+'. '+esc(blk.name)+'</th></tr>';
      names.forEach(function(n){var c=by[n],r=c&&c.revenue;rows+='<tr><td>'+esc(n)+'</td>'+(r?'<td class="num">'+meUsd(r.value)+'</td><td><a href="'+esc(link(r.url))+'" target="_blank" rel="noopener">'+esc(r.form)+' '+(en?'to ':'à fin ')+esc(r.end.slice(0,7).split("-").reverse().join("/"))+' ↗</a></td>':'<td class="num">—</td><td></td>')+'</tr>'})});
    h+='<h3 class="sec" style="margin-top:28px">'+(en?'Listed companies, revenue over 12 months':'Sociétés cotées : chiffre d\'affaires sur 12 mois')+'</h3><table class="table mtab"><thead><tr><th>'+(en?'Company':'Société')+'</th><th class="num">'+(en?'Revenue':'CA')+'</th><th>'+(en?'Filing':'Dépôt')+'</th></tr></thead><tbody>'+rows+'</tbody></table>'}
  if(C)h+='<div style="margin-top:28px">'+cta("chaine-espace",en?'See the value chain':'Voir la chaîne de valeur')+'</div>';
  if(!cards&&!cos.length)h+='<div class="empty">'+(en?'No market figure for this domain yet.':'Pas encore de chiffre de marché pour ce domaine.')+'</div>';
  el.innerHTML=h;
}
var AX_PAYS={US:["États-Unis","United States"],FR:["France","France"],CN:["Chine","China"],EU:["Europe","Europe"],LU:["Luxembourg","Luxembourg"],CA:["Canada","Canada"],FI:["Finlande","Finland"],JP:["Japon","Japan"],DE:["Allemagne","Germany"],AR:["Argentine","Argentina"]};
/* Rang parmi les lanceurs suivis, sur la dernière année assez avancée (au moins 100 lancements) : 1 à 3, sinon rien. Vérifié sur Launch Library 2 le 30/12/2026 : les trois suivants (Russie 18, CAS Space 9) sont loin derrière. */
function axRanks(){
  var y=S.esl&&S.esl.launches&&S.esl.launches.years,out={};if(!y)return out;
  var yr=Object.keys(y).sort().reverse().filter(function(k){return y[k].total>=100})[0];if(!yr)return out;
  var map={"SpaceX":"SpaceX","CASC (Chine)":"CASC","Rocket Lab":"Rocket Lab"},r=Object.keys(map).sort(function(a,b){return y[yr][b]-y[yr][a]});
  r.forEach(function(k,i){out[map[k]]={rank:i+1,year:yr}});return out}
function rActeursEspace(){
  var el=$("v-acteurs-espace");if(!el)return;
  var ds=(S.dom&&S.dom.domains)||[];if(!ds.length||!S.aes){el.innerHTML="";return}
  var d=ds.filter(function(x){return x.id===S.dm})[0]||ds[0],en=isEn(),rk=axRanks();
  var id=S.route&&S.route.parts[1],fa=id&&(S.aes.actors||[]).filter(function(x){return x.id===id})[0];
  if(fa){AXC=true;try{el.innerHTML=coFiche(fa,null,"espace")}finally{AXC=false}return}
  var h='<h2 class="sec">'+(en?'Players':'Acteurs')+'</h2><p class="lede">'+(en?'The companies that matter in this domain ('+esc(tx(d,"label"))+'): market leaders, innovators and challengers. Open a company for its revenue, backlog, customers and market position.':'Les entreprises qui comptent dans ce domaine ('+esc(tx(d,"label"))+') : dominantes, innovantes ou challengers. Ouvre une société pour son chiffre d\'affaires, son carnet de commandes, ses clients et sa position.')+'</p>';
  (d.groups||[]).filter(function(g){return g.cos&&g.cos.some(function(c){return c.ac})}).forEach(function(g){
    h+='<h3 class="sub2 axh">'+esc(String(tx(g,"name")).replace(/^(Espace|Space|Robotique|Robotics) · /,""))+'</h3><div class="axg">';
    g.cos.filter(function(c){return c.ac}).forEach(function(c){
      var p=AX_PAYS[c.c],r=rk[c.n],desc=en&&c.d_en?c.d_en:c.d;
      h+='<a class="axc" href="#acteurs-espace/'+esc(c.id)+'"><b class="axn">'+esc(c.n)+'</b><span class="axp">'+esc(p?p[en?1:0]:c.c)+'</span>'+(desc?'<p class="axd">'+esc(desc)+'</p>':'')+(r?'<span class="axr">'+(en?'No. '+r.rank+' in launches in '+r.year:'N°'+r.rank+' des lancements '+r.year)+'</span>':'')+'</a>'});
    h+='</div>'});
  el.innerHTML=h;
}
var IE_CATS=[["ALL","Tous","All"],["dirigeants","Dirigeants","Executives"],["pouvoirs","Pouvoirs publics","Public bodies"]];
function ieNum(n){return Number(n).toLocaleString(loc())}
function rInsidersEspace(){
  var el=$("v-insiders-espace");if(!el)return;
  var en=isEn(),dl=esc(tx(dmCur()||{},"label")),D=S.ies||{},P=((D.voix&&D.voix.people)||[]),dep=(D.depots||[]).filter(function(r){return!r.none}),vc=S.iec||"ALL",cut=Date.now()-30*864e5;
  var h='<h2 class="sec">Insiders</h2><p class="lede">'+(en?'What leaders of this domain ('+dl+') say in the press, and what insiders of its listed companies buy and sell, as filed with the SEC.':'Ce que disent les dirigeants de ce domaine ('+dl+') dans la presse, et ce que les initiés de ses sociétés cotées achètent et vendent, tel que déclaré à la SEC.')+'</p>';
  h+='<h3 class="sec" style="margin-top:28px">'+(en?'Statements':'Déclarations')+'</h3><div class="fpanel">'+IE_CATS.map(function(c){var n=P.filter(function(p){return c[0]==="ALL"||p.cat===c[0]}).reduce(function(a,p){return a+(p.items||[]).length},0);return'<button class="chip'+(vc===c[0]?' on':'')+'" data-iec="'+c[0]+'">'+(en?c[2]:c[1])+' ('+n+')</button>'}).join("")+'</div>';
  var L=[];P.forEach(function(p){if(vc!=="ALL"&&p.cat!==vc)return;(p.items||[]).forEach(function(n){if(new Date(n.ts).getTime()>=cut)L.push({p:p,n:n})})});
  L.sort(function(a,b){return b.n.ts<a.n.ts?-1:b.n.ts>a.n.ts?1:0});
  if(!L.length)h+='<div class="empty">'+(en?'No statement in the last 30 days.':'Aucune déclaration sur les 30 derniers jours.')+'</div>';
  var day="";L.slice(0,40).forEach(function(x){
    var n=x.n,d=dayKey(n.ts),ttl=esc(ctt(!en&&n.title_fr?n.title_fr:n.title));
    if(d!==day){day=d;h+='<div class="day">'+esc(fmtDay(n.ts))+'</div>'}
    h+='<div class="vrow ie"><span class="time">'+esc(fmtTime(n.ts))+'</span><span class="vwho"><b>'+esc(x.p.n)+'</b><span class="small">'+esc(x.p.role)+'</span></span><a class="ttl" href="'+esc(link(n.url))+'" target="_blank" rel="noopener">'+ttl+'</a><span class="rsrc">'+esc(n.source)+'</span></div>';
  });
  h+='<h3 class="sec" style="margin-top:36px">'+(en?'SEC filings (Form 4)':'Dépôts SEC (Form 4)')+'</h3><p class="small">'+(en?'Open-market purchases and sales by directors and officers of the listed companies tracked, last 90 days. Grants, tax withholdings and option exercises are left out. "Plan" = pre-scheduled sale (Rule 10b5-1).':'Achats et ventes sur le marché par les dirigeants et administrateurs des sociétés cotées suivies, 90 derniers jours. Attributions, retenues d\'impôt et exercices d\'options exclus. « Plan » = vente programmée à l\'avance (règle 10b5-1).')+'</p>';
  if(!dep.length)h+='<div class="empty">'+(en?'No filing yet.':'Aucun dépôt pour l\'instant.')+'</div>';
  var dd="";dep.slice(0,80).forEach(function(r){
    var buy=r.side==="achat",what=(buy?(en?'Bought ':'Achat de '):(en?'Sold ':'Vente de '))+ieNum(r.shares)+(en?' shares':' actions')+(r.price?(en?' at $':' à ')+r.price.toLocaleString(loc(),{minimumFractionDigits:2,maximumFractionDigits:2})+(en?'':' $'):'');
    h+='<div class="vrow ie dep"><span class="time">'+esc(new Date(r.ts+"T12:00:00").toLocaleDateString(loc(),{day:"numeric",month:"short"}))+'</span><span class="vwho"><b>'+esc(r.who)+'</b><span class="small">'+esc(r.role)+' · '+esc(r.company)+'</span></span><a class="ttl" href="'+esc(r.url)+'" target="_blank" rel="noopener">'+esc(what)+'</a><span class="rsrc dv '+(buy?'up':'dn')+'">'+(r.value?(en?'$'+ieNum(r.value):ieNum(r.value)+' $'):'')+(r.plan?' · '+(en?'plan':'plan'):'')+'</span></div>';
  });
  h+='<p class="small" style="margin-top:14px">'+(en?'Source: SEC EDGAR':'Source : SEC EDGAR')+(D.generated_at?' · '+(en?'updated ':'mis à jour le ')+new Date(D.generated_at).toLocaleDateString(loc(),{day:"numeric",month:"long"}):'')+'</p>';
  el.innerHTML=h;
}
function rEspace(){
  var el=$("v-espace");if(!el)return;
  var ds=(S.dom&&S.dom.domains)||[];if(!ds.length){el.innerHTML="";return}
  var d=ds.filter(function(x){return x.id===S.dm})[0]||ds[0],en=isEn(),base=domItems(d);
  var h='<h2 class="sec">'+esc(tx(d,"label"))+'</h2><p class="lede">'+esc(tx(d,"intro"))+'</p>';
  var L=S.esl&&S.esl.launches,y=L&&L.years;
  if(y&&y["2026"]&&y["2025"]){
    var y6=y["2026"],y5=y["2025"],asof=(en?'data as of ':'données au ')+new Date(y6.through).toLocaleDateString(en?"en-GB":"fr-FR",{day:"numeric",month:"long",year:"numeric"});
    var card=function(t,k){return statCard({title:t,value:String(y6[k]),sub:(en?'2025, full year: ':'2025, année complète : ')+y5[k],source:"Launch Library 2",url:L.url,confidence:"haute",as_of:asof})};
    h+='<h3 class="sec" style="margin-top:28px">'+(en?'Orbital launches in 2026':'Lancements orbitaux en 2026')+'</h3><div class="shares">'+card(en?'All launchers':'Tous lanceurs',"total")+card("SpaceX","SpaceX")+card(en?'CASC (China)':'CASC (Chine)',"CASC (Chine)")+card("Rocket Lab","Rocket Lab")+'</div>'}
  h+='<h3 class="sec" style="margin-top:28px">'+(en?'Latest news':'Dernières actualités')+'</h3>';
  if(!base.length)h+='<div class="empty">Aucun article pour l\'instant.</div>';
  var day="";base.slice(0,5).forEach(function(it){var k=dayKey(it.ts);if(k!==day){day=k;h+='<div class="day">'+esc(fmtDay(it.ts))+'</div>'}h+=rowHTML(it,true)});
  h+=cta("domaines",en?'See all the news':'Voir toutes les actualités');
  var stages=dStages(d,base);
  if(stages.length){h+='<h3 class="sec" style="margin-top:28px">'+(en?'News by value-chain stage':'Actualités par étage de la chaîne')+'</h3><div class="fpanel">'+stages.map(function(x){return'<button class="chip'+(x.n?'':' nil')+'" data-dst="'+esc(x.st.id)+'"'+(x.n?'':' disabled')+'>'+esc(tx(x.st,"label"))+' <span>'+x.n+'</span></button>'}).join("")+'</div>'+(dmHasChain(d)?cta("chaine-espace",en?'See the value chain':'Voir la chaîne de valeur'):'')}
  el.innerHTML=h;
}
function rResearch(){
  var el=$("v-recherche");if(!el)return;el.classList.toggle("essmode",!!S.rtop);
  var R=S.rech,all=(R&&R.items)||[];
  var doms=Object.keys(RDOM),kinds=Object.keys(RKIND);
  var items=all.filter(function(x){return S.rd==="ALL"||x.domain===S.rd}).filter(function(x){return S.rk==="ALL"||x.kind===S.rk}).filter(function(x){return!S.rtop||(x.imp||1)>=3}).filter(function(x){var q=nz(S.rq).trim();return!q||nz(tx(x,"title")+" "+tx(x,"summary")+" "+x.source+" "+(RDOM[x.domain]||"")).indexOf(q)>=0});
  var dl=S.rd==="ALL"?"Tous":RDOM[S.rd],kl=S.rk==="ALL"?"Toutes":RKIND[S.rk];
  var panel="";
  if(S.rfo==="dom")panel='<div class="fpanel"><button class="chip'+(S.rd==="ALL"?' on':'')+'" data-rd="ALL">Tous</button>'+doms.map(function(k){var n=all.filter(function(x){return x.domain===k}).length;return n?'<button class="chip'+(S.rd===k?' on':'')+'" data-rd="'+k+'">'+esc(RDOM[k])+' ('+n+')</button>':""}).join("")+'</div>';
  if(S.rfo==="kind")panel='<div class="fpanel"><button class="chip'+(S.rk==="ALL"?' on':'')+'" data-rk="ALL">Toutes</button>'+kinds.map(function(k){var n=all.filter(function(x){return x.kind===k}).length;return n?'<button class="chip'+(S.rk===k?' on':'')+'" data-rk="'+k+'">'+esc(RKIND[k])+' ('+n+')</button>':""}).join("")+'</div>';
  var h='<h2 class="sec">Recherche</h2><p class="lede">Les percées de l\'IA : revues, préprints, labos de modèles, hyperscalers et agences.</p>'+
   '<div class="toolbar frow"><button class="chip fb'+(S.rfo==="dom"?' open':'')+(S.rd!=="ALL"?' set':'')+'" data-rfo="dom">Domaine : '+esc(dl)+' <span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button><button class="chip fb'+(S.rfo==="kind"?' open':'')+(S.rk!=="ALL"?' set':'')+'" data-rfo="kind">Source : '+esc(kl)+' <span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></button><span class="sp"></span><input id="rq" class="vsearch" type="search" placeholder="Rechercher" value="'+esc(S.rq||"")+'" aria-label="Rechercher"><button class="chip'+(S.rtop?' on':'')+'" data-rtop="1">Essentiel seulement</button></div>'+panel;
  if(!R)h+='<div class="empty">Données en cours de collecte : le premier passage a lieu dans les prochaines heures.</div>';
  else if(!items.length)h+='<div class="empty">Aucune entrée pour ces filtres.</div>';
  var dayCount={};items.forEach(function(x){var d=dayKey(x.ts);dayCount[d]=(dayCount[d]||0)+1});
  var total=items.length,day="";items=items.slice(0,S.rlimit);
  items.forEach(function(it){var d=dayKey(it.ts);if(d!==day){day=d;h+='<div class="day">'+esc(fmtDay(it.ts))+'</div>'}h+=rrowHTML(it)});
  if(total>items.length)h+='<div style="text-align:center;padding:24px 0"><button class="btn" data-rmore="1">Voir '+Math.min(100,total-items.length)+' entrées de plus ('+(total-items.length)+' restantes)</button></div>';
  if(R&&R.sources){
    var bad=R.sources.filter(function(x){return x.err}).length;
    h+='<details class="rsrcs"><summary>Sources suivies ('+R.sources.length+(bad?' · '+bad+' sans réponse':'')+')</summary><ul>'+R.sources.map(function(x){return'<li><span class="rs-'+(x.err?'ko':'ok')+'">'+(x.err?'✗':'✓')+'</span> '+esc(x.name)+' <em>'+esc(RKIND[x.kind]||"")+'</em>'+(x.err?' <i class="small">('+esc(x.err)+')</i>':' <i class="small">'+x.n+'</i>')+(x.unverified&&x.err?' <i class="small">(flux à vérifier)</i>':'')+'</li>'}).join("")+'</ul></details>';
  }
  el.innerHTML=h;
}
/* Accueil : probabilités des prochains événements du calendrier (paris Polymarket), un anneau par événement */
function pRing(p){
  var r=52,c=2*Math.PI*r,v=Math.max(0,Math.min(100,p));
  return'<svg class="pring" viewBox="0 0 120 120" width="132" height="132" role="img" aria-label="'+esc(pctTxt(p))+'"><circle cx="60" cy="60" r="'+r+'" fill="none" stroke="#E5E5EA" stroke-width="12"/><circle cx="60" cy="60" r="'+r+'" fill="none" stroke="#0071E3" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(c*v/100).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" font-size="26" font-weight="600" fill="currentColor">'+esc(pctTxt(p))+'</text></svg>';
}
function pHome(en){
  var o=S.outlook,today=new Date().toISOString().slice(0,10),seen={};
  var cat=((o&&o.catalysts)||[]).filter(function(c){return c.date>=today&&(c.probs||[]).length&&c.probs[0]&&c.probs.some(function(q){return q.p<99.5})}).filter(function(c){var k=c.kind||"";if(seen[k])return false;seen[k]=1;return true}).slice(0,3);
  if(!cat.length)return"";
  return'<section class="tile">'+tHead(en?'Calendar':'Calendrier',en?'The odds to watch':'Les probabilités à suivre')+'<div class="tgrid3">'+cat.map(function(c){
    var pr=c.probs.slice().sort(function(a,b){return b.p-a.p}),top=pr[0],sec=pr[1];
    return'<article class="tcard tprob">'+pRing(top.p)+'<h3>'+esc(c.title)+'</h3><p>'+esc(top.label)+(sec?'<br><span class="small mute">'+esc(sec.label)+' : '+esc(pctTxt(sec.p))+'</span>':'')+'</p>'+(c.probs_at?'<span class="small mute">'+(en?'Polymarket bet on ':'Pari Polymarket au ')+esc(fmtD(c.probs_at))+'</span>':'')+'</article>';
  }).join("")+'</div>'+cta("marche/calendrier",en?'See the calendar':'Voir le calendrier')+'</section>';
}
/* Ne rendre que la vue affichée. Les cartes, recherches et iframes cachées
   n'ont pas à mobiliser le réseau ni le thread principal au démarrage. */
var routeSerial=0,viewRendered={};
function emptyView(tab,failed){
  var el=$("v-"+tab);if(!el)return;
  var label=failed?(isEn()?"Data unavailable. Reload or try again.":"Données indisponibles. Rechargez la page ou réessayez."):(isEn()?"Loading data…":"Chargement des données…");
  el.innerHTML=(tab==="une"?'<section class="hero"><span class="hdate">'+esc(fmtDay(new Date().toISOString()))+'</span><h1>'+(isEn()?'AI, today':'L’IA, aujourd’hui')+'</h1><p>'+(isEn()?'What’s happening, what’s being said, and what the numbers show.':'Ce qu’il se passe, ce qu’il se dit, et ce que les chiffres montrent.')+'</p></section>':'')+'<div class="empty" role="status">'+label+'</div>';
}
function renderAll(){
  var t=S.tab;
  fApply();rCats();
  // Les fonctions historiques de ces pages requièrent un fichier structurant valide.
  if((t==="marche"&&!S.market)||((t==="infrastructure"||t==="methode")&&!S.layers)||(t==="acteurs"&&!S.acteurs)||(["domaines","espace","acteurs-espace"].indexOf(t)>=0&&!S.dom)||(t==="chaine-espace"&&!S.chsp)||(t==="marche-espace"&&dmHasChain(dmCur())&&!S.chsp)){
    if(!viewRendered[t])emptyView(t,true);return;
  }
  switch(t){
    case "une":rUne();break;
    case "actualites":rFeed();break;
    case "recherche":rResearch();break;
    case "plateformes":rPlateformes();break;
    case "marche":rMarket();break;
    case "finance":rFinance();break;
    case "infrastructure":rInfra();break;
    case "domaines":rDomaines();break;
    case "espace":rEspace();break;
    case "marche-espace":rMarcheEspace();break;
    case "chaine-espace":rChaineEspace(S.route&&S.route.parts[1]);break;
    case "acteurs-espace":rActeursEspace();break;
    case "insiders-espace":rInsidersEspace();break;
    case "carte":rCarte();break;
    case "acteurs":rActeurs();break;
    case "methode":rMethod();break;
    case "retro":rRetro();break;
  }
  viewRendered[t]=true;
}
/* Rétrospective 2026 : page éditoriale (data/retro-2026.json), sommaire à gauche, actes, sources liées, notes hors texte */
function rRetro(){
  var el=$("v-retro"),R=S.retro,en=isEn();if(!el)return;
  if(!R||!R.acts||!R.acts.length){emptyView("retro",true);return}
  var T=function(o,k){return en&&o[k+"_en"]!=null?o[k+"_en"]:o[k]},num=function(a){return en?String(a.num).replace(/^Acte/,"Act"):a.num};
  var srcs=function(a){return(a||[]).map(function(x){return /^https?:\/\//.test(x.u||"")?'<a href="'+esc(x.u)+'" target="_blank" rel="noopener">'+esc(en&&x.t_en?x.t_en:x.t)+'</a>':'<span>'+esc(en&&x.t_en?x.t_en:x.t)+'</span>'}).join('<i aria-hidden="true">·</i>')};
  var toc='<nav class="rt-toc" aria-label="'+(en?'Contents':'Sommaire')+'"><span class="rt-tl">'+(en?'Contents':'Sommaire')+'</span><ol>'+R.acts.map(function(a){return'<li><a href="#rt-'+esc(a.id)+'" data-jump="rt-'+esc(a.id)+'"><i>'+esc(num(a))+'</i><span>'+esc(T(a,"title"))+'</span></a></li>'}).join('')+'<li><a href="#rt-notes" data-jump="rt-notes"><i>+</i><span>'+(en?'Notes and limits':'Notes et limites')+'</span></a></li></ol></nav>';
  var body=R.acts.map(function(a,i){
    var nx=R.acts[i+1];
    return'<article class="rt-act" id="rt-'+esc(a.id)+'"><header><span class="rt-num">'+esc(num(a))+'</span><h2>'+esc(T(a,"title"))+'</h2></header>'+
      a.paras.map(function(p){return'<div class="rt-p"><p>'+esc(en&&p.en?p.en:p.fr)+'</p>'+(p.src&&p.src.length?'<p class="rt-src"><b>'+(en?'Sources':'Sources')+'</b>'+srcs(p.src)+'</p>':'')+'</div>'}).join('')+
      (nx&&T(a,"bridge")?'<a class="rt-bridge" href="#rt-'+esc(nx.id)+'" data-jump="rt-'+esc(nx.id)+'"><span class="rt-bl">'+(en?'Next act':'Acte suivant')+' · '+esc(en?num(nx):nx.num)+'</span><span class="rt-bt">'+esc(T(a,"bridge"))+'</span></a>':'')+'</article>'}).join('');
  var notes='<details class="rt-notes" id="rt-notes"><summary>'+(en?'Notes and limits':'Notes et limites')+'</summary><ul>'+(R.notes||[]).map(function(n){return'<li>'+esc(en&&n.en?n.en:n.fr)+'</li>'}).join('')+'</ul></details>';
  el.innerHTML='<div class="rt"><header class="rt-head"><span class="rt-eb">'+esc(T(R,"eyebrow"))+'</span><h1>'+esc(T(R,"title"))+'</h1><p class="rt-lede">'+esc(T(R,"lede"))+'</p><span class="rt-asof">'+(en?'As of ':'Arrêtée au ')+esc(fmtDay(R.as_of+"T12:00:00Z"))+'</span></header><div class="rt-grid">'+toc+'<div class="rt-body">'+body+notes+'</div></div></div>';
}
function routeScroll(route){
  if(!route||route!==S.route||route.scrolled)return;
  route.scrolled=true;var t=route.tab,p=route.parts;
  if(t==="marche"&&p[1]==="calendrier"){var m=$("m-cal");if(m){m.open=true;m.scrollIntoView({block:"start"})}}
  if(t==="infrastructure"&&p[1]){var dl=$("infra-list");dl=dl&&dl.closest("details");if(dl)dl.open=true;var ly=$("ly-"+p[1]);if(ly)ly.scrollIntoView({block:"start"})}
  if(t==="acteurs"&&p[1]==="voix"&&p[2]&&p[2]!=="x"){var pe=$("vp-"+p[2]);if(pe)pe.scrollIntoView({block:"start"})}
}
function paintRoute(route,scroll){
  if(route!==S.route)return;
  freshness();renderAll();if(scroll&&viewRendered[route.tab])routeScroll(route);
  if(!$("sov").hidden&&!SEARCH_FILES.some(function(k){return DATA_STATE[k]&&DATA_STATE[k].pending}))sRun($("sq").value,true);
}
function ensurePage(route,force){
  if(!route)return Promise.resolve(false);
  var t=route.tab,keys=pageFiles(t),first=t==="une"?HOME_FIRST.concat(isEn()?["en"]:[]):keys;
  if(!force&&pageFresh(keys)){paintRoute(route,true);return Promise.resolve(true)}
  if(!viewRendered[t]){
    if(t==="carte"||pageReady(first))paintRoute(route,true);
    else emptyView(t,false);
  }else if(!force&&pageReady(first))paintRoute(route,true);
  var firstLoad;
  if(t==="une"&&!viewRendered[t]){
    // Le résumé, très léger, peut s'afficher pendant le téléchargement du fil complet.
    var summary=loadFiles(["status","resume"],force);
    var headlines=loadFiles(first.filter(function(k){return k!=="status"&&k!=="resume"}),force);
    summary.then(function(){
      if(route!==S.route||viewRendered[t]||!S.resume)return;
      S.homeSummaryOnly=true;try{paintRoute(route,false)}finally{S.homeSummaryOnly=false}
    }).catch(function(e){console.error(e)});
    firstLoad=Promise.all([summary,headlines]).then(function(a){return a.every(Boolean)});
  }else firstLoad=loadFiles(first,force);
  return firstLoad.then(function(ok){
    if(route!==S.route)return ok;
    paintRoute(route,true);
    if(t!=="une")return ok;
    // Laisser le navigateur afficher le premier écran avant d'amorcer les tuiles du bas.
    return new Promise(function(resolve){setTimeout(resolve,0)}).then(function(){
      if(route!==S.route)return ok;
      return loadFiles(HOME_MORE,force).then(function(more){if(route===S.route)paintRoute(route,false);return ok&&more});
    });
  }).catch(function(e){
    console.error(e);
    if(route===S.route&&!viewRendered[t])emptyView(t,true);
    return false;
  });
}
function show(tab){
  var parts=String(tab||"").split("/");tab=parts[0];if(tab==="usa-chine")tab="marche";
  if(tab==="applications")tab="espace";
  if(TABS.indexOf(tab)<0)tab="une";
  if(tab==="finance")S.fm=true;
  S.catg=catOfTab(tab);
  if(S.fm&&tab==="une"){tab="finance";parts=["finance"]}
  if(tab==="marche"){var mk=parts[1]||null;if(mk==="calendrier")mk="perspectives";S.mk=ETAGES.some(function(x){return x[3]===mk})?mk:null}
  if(tab==="finance"){S.fco=parts[1]||null;if(S.fco==="actualites")S.ff=parts[2]==="haussier"?{bull:1}:parts[2]==="baissier"?{bear:1}:(S.ff||{})}
  if(tab==="domaines")setDm(parts[1]||S.dm||null);
  if(tab==="chaine-espace"&&!dmHasChain(dmCur())){go("espace");return Promise.resolve(true)}
  if(tab==="acteurs"){
    S.actor=parts[1]||null;S.vsrc="decl";S.arv=false;
    if(parts[1]==="voix"&&!parts[2])S.vv="flux";
    if(parts[1]==="voix"&&parts[2]&&parts[2]!=="x"){S.vc="ALL";S.vv="pers";S.vq="";S.ve=false;S.vfo=null}
  }
  if(tab==="infrastructure"&&parts[1])S.open["l"+parts[1]]=true;
  if(tab!=="finance")S.fback=location.hash||"#une";
  S.tab=tab;S.route={tab:tab,parts:parts,id:++routeSerial};fApply();mSet(false);sClose();
  TABS.forEach(function(t){$("v-"+t).classList.toggle("on",t===tab)});
  var hlt=(tab==="finance"&&!parts[1])?"une":tab;
  [].forEach.call(document.querySelectorAll(".tab"),function(b){b.classList.toggle("on",b.getAttribute("data-tab")===hlt)});
  rCats();window.scrollTo(0,0);
  return ensurePage(S.route,false);
}
function mSet(o){var b=$("mbtn");if(b)b.setAttribute("aria-expanded",o?"true":"false");document.body.classList.toggle("pnopen",!!o)}
function go(tab){mSet(false);if(location.hash!=="#"+tab)location.hash=tab;else show(tab)}

function setLang(l){
  S.lang=l==="en"?"en":"fr";
  try{localStorage.setItem("lang",S.lang)}catch(e){}
  if(window.I18N)I18N.set(S.lang);chainLang();spLang();carteLang();
  [].forEach.call(document.querySelectorAll("[data-lang]"),function(b){b.classList.toggle("on",b.getAttribute("data-lang")===S.lang)});
  if(S.route)ensurePage(S.route,false)
}
document.addEventListener("click",function(e){
  var lg=e.target.closest("[data-lang]");if(lg){setLang(lg.getAttribute("data-lang"));return}
  var j=e.target.closest("[data-jump]");
  if(j){e.preventDefault();var id=j.getAttribute("data-jump"),el=$(id);if(el){if(el.tagName==="DETAILS")el.open=true;el.scrollIntoView({behavior:"smooth",block:"start"})}return}
  var iec=e.target.closest("[data-iec]");if(iec){S.iec=iec.getAttribute("data-iec");rInsidersEspace();return}
  var vcb=e.target.closest("[data-vc]");if(vcb){S.vc=vcb.getAttribute("data-vc");S.vlimit=80;S.vfo=null;vRefresh();return}
  var vfo=e.target.closest("[data-vfo]");if(vfo){var vf=vfo.getAttribute("data-vfo");S.vfo=S.vfo===vf?null:vf;vRefresh();return}
  var vvb=e.target.closest("[data-vv]");if(vvb){S.vv=vvb.getAttribute("data-vv");S.vfo=null;vRefresh();return}
  if(e.target.closest("[data-ve]")){S.ve=!S.ve;S.vlimit=80;vRefresh();return}
  if(e.target.closest("[data-vmore]")){S.vlimit+=80;vRefresh();return}
  var ag=e.target.closest("[data-ag]");if(ag&&!ag.hasAttribute("data-go")){S.ag=ag.getAttribute("data-ag");S.ab="ALL";rActeurs();return}
  var afo=e.target.closest("[data-afo]");if(afo){S.afo=!S.afo;rActeurs();return}
  var ab=e.target.closest("[data-ab]");if(ab){S.ab=ab.getAttribute("data-ab");S.afo=false;rActeurs();return}
  if(e.target.closest("[data-arv]")){S.arv=!S.arv;if(S.tab==="finance")rFinance();else rActeurs();return}
  var t=e.target.closest("[data-tab],[data-fo],[data-c],[data-cat],[data-top],[data-ls],[data-toggle],[data-spgo],[data-go],[data-more],[data-dmore],[data-dm],[data-sect],[data-pdom],[data-psub],[data-pmore],[data-dst],[data-dco],[data-dreg],[data-dfo],[data-dreset],[data-ff],[data-fl]");if(!t)return;if(t.getAttribute("data-tab")==="acteurs"){S.ag="infra";S.ab="ALL"}
  if(t.hasAttribute("data-tab"))return go(t.getAttribute("data-tab"));
  if(t.hasAttribute("data-go")){if(t.getAttribute("data-ag")){S.ag=t.getAttribute("data-ag");S.ab="ALL"}if(t.getAttribute("data-part"))chainSelect(t.getAttribute("data-part"));return go(t.getAttribute("data-go"))}
  if(t.hasAttribute("data-fl")){var flk=t.getAttribute("data-fl");S.fl=S.fl||{};S.fl[flk]=!S.fl[flk];S.limit=120;S.vlimit=80;S.xlimit=100;if(S.tab==="actualites")rFeed();else if(S.tab==="acteurs")rActeurs();else renderAll();return}
  if(t.hasAttribute("data-ff")){var ffk=t.getAttribute("data-ff");S.ff=S.ff||{};S.ff[ffk]=!S.ff[ffk];if(S.tab==="finance")rFinance();else rActeurs();return}
  if(t.hasAttribute("data-more")){S.limit+=120;rFeed();return}
  if(t.hasAttribute("data-psub")){S.pf=t.getAttribute("data-psub");S.catg="plateformes";S.appOpen=null;S.ag=S.pf;S.ab="ALL";S.rk=S.pf==="labs"?"frontier":"hyper";S.plimit=60;var ok=CATEGORIES.filter(function(k){return k.id==="plateformes"})[0].tabs.some(function(x){return x.split("/")[0]===S.tab});if(ok&&S.tab!=="acteurs"&&S.tab!=="recherche"&&S.tab!=="acteurs/voix"){renderAll();rCats();window.scrollTo(0,0)}else if(S.tab==="acteurs"||S.tab==="recherche"){renderAll();rCats()}else go("plateformes");return}
  if(t.hasAttribute("data-pdom")){setDm(t.getAttribute("data-pdom"));S.dreg=null;S.dsel=null;S.dstg=null;S.dq="";S.dlimit=60;S.catg="applications";if(location.hash==="#espace")show("espace");else go("espace");return}
  if(t.hasAttribute("data-sect")){var nc=t.getAttribute("data-sect");
    if(nc==="applications"){S.appOpen="applications";S.catg="applications";var ac=CATEGORIES.filter(function(k){return k.id==="applications"})[0];if(ac&&ac.tabs.some(function(x){return x.split("/")[0]===S.tab})){rCats();window.scrollTo(0,0)}else if(location.hash==="#espace")show("espace");else go("espace");return}
    if((nc==="applications"||nc==="plateformes")&&S.catg!==nc){S.appOpen=S.appOpen===nc?null:nc;rCats();return}
    if(nc==="applications")return;
    if(nc==="plateformes"){S.pf=null;S.appOpen=null;if(S.tab==="plateformes"){rPlateformes();rCats();window.scrollTo(0,0)}else go("plateformes");return}
    S.appOpen=null;S.catg=nc;var cn2=curCat(),bt=S.tab;
    var okT=function(x){return x.split("/")[0]===bt};
    if(nc==="ia"){if(bt==="une"||PN_DATA.some(function(it){return it.t.ia&&it.t.ia.split("/")[0]===bt})){rCats();if(bt==="actualites")rFeed();window.scrollTo(0,0)}else go("actualites");return}
    if(cn2.tabs.some(okT)){rCats();if(bt==="actualites")rFeed();window.scrollTo(0,0)}else go(cn2.home);return}
  if(t.hasAttribute("data-dst")){var sv=t.getAttribute("data-dst");if(!sv||(S.dsel&&S.dsel.t==="st"&&S.dsel.v===sv)){S.dsel=null;S.dstg=null}else{S.dsel={t:"st",v:sv};S.dstg=sv}S.dlimit=60;if(S.tab!=="domaines"){S.dfo="st";go("domaines");return}rDomaines();return}
  if(t.hasAttribute("data-dco")){var cv=t.getAttribute("data-dco");S.dsel=(S.dsel&&S.dsel.t==="co"&&S.dsel.v===cv)?(S.dstg?{t:"st",v:S.dstg}:null):{t:"co",v:cv};S.dlimit=60;rDomaines();return}
  if(t.hasAttribute("data-dfo")){var dv=t.getAttribute("data-dfo");S.dfo=S.dfo===dv?null:dv;rDomaines();return}
  if(t.hasAttribute("data-dreset")){S.dsel=null;S.dstg=null;S.dreg=null;S.dq="";S.dfo=null;S.dlimit=60;rDomaines();return}
  if(t.hasAttribute("data-dreg")){var rv=t.getAttribute("data-dreg");S.dreg=(!rv||S.dreg===rv)?null:rv;S.dfo=null;S.dlimit=60;rDomaines();return}
  if(t.hasAttribute("data-pmore")){S.plimit=(S.plimit||60)+60;rPlateformes();return}
  if(t.hasAttribute("data-dmore")){S.dlimit=(S.dlimit||60)+60;rDomaines();return}
  if(t.hasAttribute("data-dm")){setDm(t.getAttribute("data-dm"));S.dreg=null;S.dlimit=60;rDomaines();return}
  if(t.hasAttribute("data-fo")){var f=t.getAttribute("data-fo");S.fo=S.fo===f?null:f;rFeed();return}
  if(t.hasAttribute("data-c")){S.country=t.getAttribute("data-c");S.limit=120;S.fo=null;renderAll();return}
  if(t.hasAttribute("data-cat")){S.cat=t.getAttribute("data-cat");S.limit=120;S.fo=null;renderAll();return}
  if(t.hasAttribute("data-top")){S.top=!S.top;S.limit=120;renderAll();return}
  if(t.hasAttribute("data-ls")){S.layerSort=t.getAttribute("data-ls");renderAll();return}
  if(t.hasAttribute("data-spgo")){var sid=t.getAttribute("data-spgo");spLevel(sid);var sh=$("sp-host");if(sh&&sh.scrollIntoView)sh.scrollIntoView({block:"start",behavior:"smooth"});return}
  if(t.hasAttribute("data-toggle")){var k=t.getAttribute("data-toggle");S.open[k]=!S.open[k];t.parentNode.classList.toggle("open",!!S.open[k])}
});
document.addEventListener("click",function(e){
  var rd=e.target.closest("[data-rd]");if(rd){S.rd=rd.getAttribute("data-rd");S.rlimit=100;S.rfo=null;rResearch();return}
  var rk=e.target.closest("[data-rk]");if(rk){S.rk=rk.getAttribute("data-rk");S.rlimit=100;S.rfo=null;rResearch();return}
  var rf=e.target.closest("[data-rfo]");if(rf){var f2=rf.getAttribute("data-rfo");S.rfo=S.rfo===f2?null:f2;rResearch();return}
  if(e.target.closest("[data-rtop]")){S.rtop=!S.rtop;S.rlimit=100;rResearch();return}
  if(e.target.closest("[data-rmore]")){S.rlimit+=100;rResearch();return}
});
function vRefresh(){var b=$("vbody");if(b){$("v-acteurs").classList.toggle("essmode",!!S.ve);$("vess").innerHTML=vEss();$("vbtns").innerHTML=vBtns();$("vpanel").innerHTML=vPanel();b.innerHTML=vList()}else rActeurs()}
document.addEventListener("input",function(e){if(e.target&&e.target.id==="dq"){var dp=e.target.selectionStart;S.dq=e.target.value;S.dlimit=60;rDomaines();var dn=$("dq");if(dn){dn.focus();try{dn.setSelectionRange(dp,dp)}catch(x){}}return}if(e.target&&e.target.id==="nq"){var np=e.target.selectionStart;S.nq=e.target.value;S.limit=120;rFeed();var nn=$("nq");if(nn){nn.focus();try{nn.setSelectionRange(np,np)}catch(x){}}return}if(e.target&&e.target.id==="xq"){var xp=e.target.selectionStart;S.xq=e.target.value;S.xlimit=100;rActeurs();var xn=$("xq");if(xn){xn.focus();try{xn.setSelectionRange(xp,xp)}catch(x){}}return}if(e.target&&e.target.id==="rq"){var pos=e.target.selectionStart;S.rq=e.target.value;S.rlimit=100;rResearch();var n=$("rq");if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}return}if(e.target&&e.target.id==="vq"){S.vq=e.target.value;S.vlimit=80;vRefresh();return}if(e.target&&e.target.id==="aq"){S.aq=e.target.value;var l=$("alist");if(l)l.innerHTML=aList()}});

/* Recherche globale */
var SG=["Entreprises","Personnes","Déclarations","Actualités","Infrastructure","Recherche","Plateformes"],SCAP=[6,6,6,8,3,6,6];
function sIndex(){
  var K=[],A=(S.acteurs&&S.acteurs.actors)||[],P=(S.voix&&S.voix.people)||[],en=isEn();
  A.forEach(function(a){
    var subs=(a.roles||[]).map(function(r){return r.sub.replace(/\s*\(.*$/,"")}).filter(function(x,i,l){return l.indexOf(x)===i}).slice(0,2).join(" · ");
    K.push({g:0,t:a.n,s:(a.pays?a.pays+" · ":"")+subs,h:"#acteurs/"+a.id,k:nz(a.n),x:nz((a.roles||[]).map(function(r){return r.block+" "+r.sub}).join(" ")+" "+(a.desc||"")+" "+(a.pays||""))});
  });
  P.forEach(function(p){
    var h=p.items&&p.items.length?"#acteurs/voix/"+p.id:(p.actor&&aById(p.actor)?"#acteurs/"+p.actor:"#acteurs/voix");
    K.push({g:1,t:p.n,s:p.role,h:h,k:nz(p.n),x:nz(p.role+" "+p.co)});
    (p.items||[]).forEach(function(n){
      var t=ctt(!en&&n.title_fr?n.title_fr:n.title);
      K.push({g:2,t:t,s:p.n+" · "+n.source,u:n.url,ts:n.ts,k:"",x:nz(n.title+" "+(n.title_fr||"")+" "+p.n+" "+n.source)});
    });
  });
  var dupS=voixDupFn();
  S.feed.forEach(function(it){
    if(dupS(it))return;
    K.push({g:3,t:tx(it,"title"),s:it.source+" · "+ago(it.ts),u:it.url,ts:it.ts,k:"",x:nz((it.title||"")+" "+(it.orig||"")+" "+(it.title_en||"")+" "+(it.summary||"")+" "+(it.summary_en||"")+" "+it.source)});
  });
  ((S.layers&&S.layers.layers)||[]).forEach(function(l){
    K.push({g:4,t:l.name,s:l.key_stat||"",h:"#infrastructure/"+l.id,k:nz(l.name),x:nz(l.name+" "+(l.key_stat||"")+" "+(l.note||"")+" "+(l.leaders||[]).map(function(o){return o.n}).join(" "))});
  });
  ((S.rech&&S.rech.items)||[]).forEach(function(it){
    K.push({g:5,t:tx(it,"title"),s:it.source+" · "+ago(it.ts),u:it.url,ts:it.ts,k:"",x:nz((it.title||"")+" "+(it.orig||"")+" "+(it.title_en||"")+" "+(it.summary||"")+" "+(it.summary_en||"")+" "+it.source)});
  });
  return K;
}
var SGEN=["Companies","People","Statements","News","Infrastructure","Research","Platforms"],SF=-1;
function sgn(g){return isEn()?SGEN[g]:SG[g]}
function sHl(t,T){
  var raw=String(t==null?"":t),n=nz(raw),m=new Array(raw.length+1).join("0").split("").map(Number);
  T.forEach(function(w){if(!w)return;var i=n.indexOf(w);while(i>=0){for(var k=i;k<i+w.length&&k<m.length;k++)m[k]=1;i=n.indexOf(w,i+w.length)}});
  var o="",on=false,i2;
  for(i2=0;i2<raw.length;i2++){if(m[i2]&&!on){o+="<mark>";on=true}if(!m[i2]&&on){o+="</mark>";on=false}o+=esc(raw.charAt(i2))}
  return o+(on?"</mark>":"");
}
function sRun(q,keepF){
  var box=$("sres"),qq=nz(q).trim(),T=qq.split(/\s+/).filter(Boolean),en=isEn();
  if(!keepF)SF=-1;
  if(qq.length<2){box.innerHTML=sSug();return}
  if(SEARCH_FILES.some(function(k){return DATA_STATE[k]&&DATA_STATE[k].pending})){box.innerHTML='<p class="small sh" role="status">'+(en?"Loading search data…":"Chargement des données de recherche…")+'</p>';return}
  var partial=SEARCH_FILES.some(function(k){return DATA_STATE[k]&&DATA_STATE[k].failed})?(en?"Some search sources are unavailable.":"Certaines sources de recherche sont indisponibles."):"";
  var K=sIndex().filter(function(r){var hay=r.k+" "+r.x;return T.every(function(w){return hay.indexOf(w)>=0})});
  K.forEach(function(r){r.sc=r.k.indexOf(qq)===0?0:r.k.indexOf(qq)>=0?1:2});
  var cnt=SG.map(function(_,g){return K.filter(function(r){return r.g===g}).length}),total=K.length;
  if(!total){box.innerHTML='<p class="small sh">'+(en?'No results for “':'Aucun résultat pour « ')+esc(q.trim())+(en?'”':' »')+'</p>'+(partial?'<p class="small sh" role="status">'+partial+'</p>':"");return}
  if(SF>=0&&!cnt[SF])SF=-1;
  var chips='<div class="sflt" role="tablist"><button type="button" class="chip'+(SF<0?' on':'')+'" data-sf="-1">'+(en?'All':'Tout')+' <em>'+total+'</em></button>'+
    SG.map(function(_,g){return cnt[g]?'<button type="button" class="chip'+(SF===g?' on':'')+'" data-sf="'+g+'">'+esc(sgn(g))+' <em>'+cnt[g]+'</em></button>':''}).join("")+'</div>';
  var h=(partial?'<p class="small sh" role="status">'+partial+'</p>':"")+chips;
  SG.forEach(function(name,g){
    if(SF>=0&&SF!==g)return;
    var L=K.filter(function(r){return r.g===g});
    if(g===1||g===0)L.sort(function(a,b){return a.sc-b.sc});
    else if(g===2||g===3||g===5||g===6)L.sort(function(a,b){return b.ts<a.ts?-1:b.ts>a.ts?1:0});
    if(!L.length)return;
    var cap=SF===g?60:SCAP[g];
    h+='<div class="sg">'+esc(sgn(g))+'</div>'+L.slice(0,cap).map(function(r){
      var a=r.u?'<a class="sr" href="'+esc(link(r.u))+'" target="_blank" rel="noopener" data-sx="1">':'<a class="sr" href="'+esc(r.h)+'" data-sr="'+esc(r.h)+'">';
      return a+'<span class="st">'+sHl(r.t,T)+'</span><span class="ss small">'+esc(r.s)+'</span></a>';
    }).join("")+(L.length>cap?'<button type="button" class="sm2" data-sf="'+g+'">'+(en?'Show the '+(L.length-cap)+' others':'Voir les '+(L.length-cap)+' autres')+'</button>':'');
  });
  box.innerHTML=h;
  var f=box.querySelector(".sr");if(f)f.classList.add("kb");
}
function sSug(){
  var en=isEn(),Ls=((S.layers&&S.layers.layers)||[]).filter(function(l){return l.tension!=null}).slice().sort(function(a,b){return b.tension-a.tension}),top=Ls[0];
  var td=dayKey(new Date().toISOString()),ess=S.feed.filter(function(x){return x.importance>=3&&dayKey(x.ts)===td}).length;
  var c=[[en?'Today’s essentials':'Les essentiels du jour',ess+(en?' key stories':' histoires essentielles'),'#actualites','ess'],
    top?[tx(top,'name')+(en?': tension ':' : tension ')+top.tension+'/10',top.key_stat||'','#infrastructure/'+top.id]:null,
    [en?'Data center map':'Carte des datacenters',en?'Where compute is built':'Où se construit la puissance de calcul','#carte'],
    [en?'Next six months':'Calendrier des 6 prochains mois',en?'Dated events and their odds':'Événements datés et leur probabilité','#marche/calendrier']].filter(Boolean);
  var q=["Nvidia","HBM","Stargate","DeepSeek","TSMC"];
  return'<div class="ssug">'+c.map(function(x){return'<a class="scard" href="'+x[2]+'" data-sr="'+x[2]+'"'+(x[3]?' data-ess="1"':'')+'><span><b>'+esc(x[0])+'</b><i>'+esc(x[1])+'</i></span><em>'+ARW+'</em></a>'}).join("")+'</div><p class="sfreq">'+(en?'Popular searches: ':'Recherches fréquentes : ')+q.map(function(w){return'<button type="button" data-sq="'+w+'">'+w+'</button>'}).join(" · ")+'</p>';
}
function sOpen(){var o=$("sov");o.hidden=false;document.body.style.overflow="hidden";var i=$("sq");i.value="";sRun("");i.focus();loadFiles(SEARCH_FILES.concat(isEn()?["en"]:[]),false).then(function(){if(!o.hidden)sRun(i.value,true)})}
function sClose(){var o=$("sov");if(o.hidden)return;o.hidden=true;document.body.style.overflow=""}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-cx]");if(b){S.mkcx=b.getAttribute("data-cx");rMarket()}});
/* Encadré mono-lien : tout l'encadré est cliquable, pas seulement la flèche */
var MONO=".tcard,.fmk,.share,.scard,.acard,.frk,.lcard";
document.addEventListener("click",function(e){
  if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey)return;
  if(e.target.closest("a,button,input,select,textarea,summary,label"))return;
  var box=e.target.closest(MONO);if(!box)return;
  var ls=box.querySelectorAll("a[href]");if(ls.length!==1)return;
  var a=ls[0],h=a.getAttribute("href");if(!h)return;
  if(a.target==="_blank")window.open(h,"_blank","noopener");else if(h.charAt(0)==="#")location.hash=h;else location.href=h;
});
document.addEventListener("click",function(e){
  if(e.target.closest("#fbtn")){
    var fh=(location.hash||"#une").slice(1)||"une";S.fm=!S.fm;
    if(!S.fm&&S.tab==="finance"){go("une");return}
    var fy=window.scrollY;renderAll();show(fh);window.scrollTo(0,fy);return}
  if(e.target.closest("#mbtn")){var po=!document.body.classList.contains("pnopen");mSet(po);if(po)sClose();return}
  if(e.target.closest("[data-pnclose]")){mSet(false);return}
  if(e.target.closest("#tsw")){setTheme(S.theme==="dark"?"light":"dark");return}
  if(e.target.closest("#sbtn")){mSet(false);sOpen();return}
  if(e.target.closest("[data-sclose]")){sClose();return}
  var sf=e.target.closest("[data-sf]");if(sf){SF=+sf.getAttribute("data-sf");sRun($("sq").value,true);return}
  var sq=e.target.closest("[data-sq]");if(sq){var qi=$("sq");qi.value=sq.getAttribute("data-sq");sRun(qi.value);qi.focus();return}
  if(e.target.closest("[data-ess]")){S.top=true;S.limit=120;renderAll()}
  var r=e.target.closest("[data-sr]");
  if(r){e.preventDefault();var h=r.getAttribute("data-sr");sClose();if(location.hash===h)show(h.slice(1));else location.hash=h;return}
  if(e.target.closest("[data-sx]"))setTimeout(sClose,0);
});
document.addEventListener("input",function(e){if(e.target&&e.target.id==="sq")sRun(e.target.value)});
document.addEventListener("keydown",function(e){
  var tg=e.target&&e.target.tagName,typing=tg==="INPUT"||tg==="TEXTAREA"||(e.target&&e.target.isContentEditable);
  if(e.key==="Escape"){sClose();mSet(false);return}
  if((e.key==="/"&&!typing)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k")){e.preventDefault();sOpen();return}
  if((e.key==="ArrowDown"||e.key==="ArrowUp")&&e.target&&e.target.id==="sq"){var L=[].slice.call(document.querySelectorAll("#sres .sr")),c=L.findIndex(function(x){return x.classList.contains("kb")});if(!L.length)return;e.preventDefault();L.forEach(function(x){x.classList.remove("kb")});var n=(c+(e.key==="ArrowDown"?1:-1)+L.length)%L.length;L[n].classList.add("kb");L[n].scrollIntoView({block:"nearest"});return}
  if(e.key==="Enter"&&e.target&&e.target.id==="sq"){var f=document.querySelector("#sres .sr.kb")||document.querySelector("#sres .sr");if(f)f.click()}
});
window.addEventListener("hashchange",function(){show(location.hash.slice(1))});
setTheme(S.theme);
setLang(S.lang);
show(location.hash.slice(1));
})();
(function(){
  var tk=false;
  function spy(){
    tk=false;
    var nav=document.querySelector(".mnav");if(!nav||!nav.offsetParent)return;
    var cur=null;
    nav.querySelectorAll("[data-jump]").forEach(function(b){var el=document.getElementById(b.getAttribute("data-jump"));if(el&&el.getBoundingClientRect().top<=160)cur=b});
    if(!cur)cur=nav.querySelector("[data-jump]");
    nav.querySelectorAll("[data-jump]").forEach(function(b){b.classList.toggle("on",b===cur)});
  }
  window.addEventListener("scroll",function(){if(!tk){tk=true;requestAnimationFrame(spy)}},{passive:true});
})();
