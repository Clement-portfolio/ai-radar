/* Schéma interactif « Du campus à la puce » : chargé en iframe par l'onglet Infrastructure.
   Données : data/chain.json (pièces, fiches marché) + data/layers.json (tension par couche) + data/en.json (traduction). */
(function(){
var qs=new URLSearchParams(location.search),LANG=qs.get("lang")==="en"?"en":"fr";
function get(u){return fetch(u,{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(u+" "+r.status);return r.json()})}
function fail(e){var s=document.getElementById("sc");if(s)s.innerHTML='<p class="hint" style="padding:24px">Le schéma n\'a pas pu être chargé. Rechargez la page.</p>';try{console.error(e)}catch(x){}}
var DOM=qs.get("d")==="espace"?"espace":"";
var LIVE=null;
var DSTG=null,FEEDI={},DSTAGE={acces:"acces",connect:"connect",obs:"eo",equip:"primes",logis:"orbital",sol:"sol"};
Promise.all([get(DOM?"data/chain-"+DOM+".json":"data/chain.json"),DOM?Promise.resolve({layers:[]}):get("data/layers.json"),get("data/en.json").catch(function(){return {}}),get("data/watch.json").catch(function(){return null}),DOM?Promise.resolve(null):get("data/tension-history.json").catch(function(){return null}),DOM?Promise.resolve(null):get("data/tension.json").catch(function(){return null}),DOM?get("data/domaines.json").catch(function(){return null}):Promise.resolve(null),DOM?get("data/feed.json").catch(function(){return null}):Promise.resolve(null),DOM?get("data/espace-live.json").catch(function(){return null}):Promise.resolve(null)]).then(function(r){
  LIVE=r[8]||null;
  if(DOM&&r[6]&&r[7]){var dd=(r[6].domains||[]).filter(function(x){return x.id==="space"})[0];DSTG=dd&&dd.chain&&dd.chain.stages||null;(r[7].items||r[7]).forEach(function(x){FEEDI[x.id]=x})}
  THIST=r[4]&&r[4].parts||{};TENS=r[5]&&r[5].keys||{};
  var ten={};(r[1].layers||[]).forEach(function(l){ten[l.id]={t:l.tension,lab:l.tension_label,key:l.key_stat,note:l.note,leaders:l.leaders,src:l.sources}});
  run(r[0],ten,r[3]);
  if(window.I18N){I18N.extra(Object.assign({},NEWEN,r[2]));I18N.set(LANG)}
  report();
}).catch(fail);
var THIST={},TENS={};
var NEWEN={"Première mesure":"First reading","vs":"vs","stable":"unchanged","Évolution de la tension depuis la mesure précédente":"Change in tightness since the previous reading","Énergie":"Energy","Datacenters":"Data centers","Modèles":"Models","Fonderies":"Foundries","Salle":"Hall","Module":"Module","Tension":"Tightness","Critique":"Critical","Élevé":"High","Modéré":"Moderate","Faible":"Low",
"Le courant qui alimente les datacenters : turbines à gaz sur site, transformateurs et, plus tard, petits réacteurs.":"The power that feeds the data centers: on-site gas turbines, transformers and, later, small reactors.",
"Le bâtiment, son refroidissement et la fibre qui en sort. Double-cliquez le bâtiment pour entrer dans la salle.":"The building, its cooling and the fibre leaving it. Double-click the building to enter the hall.",
"Entraînés et servis dans les datacenters, les grands modèles de langage (LLM) tirent la demande de calcul de toute la chaîne.":"Trained and served in data centers, large language models (LLMs) drive the demand for compute across the whole chain.","Calcul en orbite":"Computing in orbit","Émergent · à ses débuts":"Emerging · early stage","Un satellite d'essai (nov. 2025), une première autorisation (25 nov. 2026) : rien n'est encore en service.":"One test satellite (Nov. 2025), a first authorization (Nov. 25, 2026): nothing is in service yet.","Pas encore mesurable":"Not measurable yet","Émergent":"Emerging","Soleil presque continu, énergie gratuite à la source":"Near-continuous sun, free energy at the source","Lancement : le principal frein de coût":"Launch: the main cost barrier","Orbite":"Orbit",
"ASML construit les machines de lithographie ; TSMC et les autres fonderies gravent les puces avec elles.":"ASML builds the lithography machines; TSMC and the other foundries etch the chips with them.",
"Les racks de calcul, les liaisons et la boucle d'eau d'une salle.":"The compute racks, links and water loop of a hall.",
"Un module de calcul : puce, mémoire, assemblage et liaisons.":"A compute module: chip, memory, packaging and links.",
"ASML · fabrique les machines":"ASML · builds the machines","Vers le datacenter":"To the data center","Calcul fourni par les datacenters":"Compute supplied by data centers","TSMC et les autres · gravent les puces":"TSMC and the others · etch the chips",
"Autres fonderies":"Other foundries","fabrique les machines EUV":"builds the EUV machines","grave les puces IA":"etches the AI chips",
"Entrer : Salle ▸":"Enter: Hall ▸","Zoomer : Salle ▸":"Zoom: Hall ▸","Zoomer : Module ▸":"Zoom: Module ▸","Passer à :":"Go to:"};
function report(){if(qs.get("mini"))return;try{parent.postMessage({chainH:Math.ceil(document.querySelector(".wrap").getBoundingClientRect().height)},location.origin)}catch(e){}}
/* demi-écran : la fenêtre du site fait moins des deux tiers de l'écran → disposition en deux colonnes (classe .half) */
function setHalf(){var pw=innerWidth;try{pw=parent.innerWidth||pw}catch(e){}document.documentElement.classList.toggle("half",pw<=(screen.availWidth||pw)*.66)}
setHalf();window.addEventListener("resize",setHalf);try{parent.addEventListener("resize",setHalf)}catch(e){}
window.ChainFrame={setLang:function(l){LANG=l==="en"?"en":"fr";if(window.I18N)I18N.set(LANG);if(window.ChainFrame.refresh)window.ChainFrame.refresh();setTimeout(report,50)}};
if(window.ResizeObserver)new ResizeObserver(report).observe(document.documentElement);
window.addEventListener("load",report);
function run(CH,LY,WT){
var PARTS=CH.parts,U=CH.u,BMK=CH.bmk,DET=CH.det,FM=CH.fm,FMAP=CH.fmap,FMVIA=CH.fmvia,RULE=CH.rule,MKT={};
Object.keys(CH.mkt).forEach(function(k){var m=CH.mkt[k],o={};if(m.s)o.s=U[m.s];if(m.d)o.d=U[m.d];MKT[k]=o});

var BY={};CH.blocks.forEach(function(b){BY[b.id]=b});
var FAM={en:["Énergie","#0071E3"],cool:["Refroidissement","#4C9BFF"],st:["Structure (bâtiment, boîtier, carte)","#C9C9CF"],calc:["Calcul","#48484A"],mem:["Mémoire","#0071E3"],li:["Liaisons (électrique, cuivre, fibre, commutateurs)","#1D1D1F"],use:["Modèles (LLM)","#0058B0"]};
var GRP={en:"en",cool:"cool",bld:"st",asm:"st",brd:"st",calc:"calc",mem:"mem",el:"li",cu:"li",op:"li",net:"li",use:"use",use2:"use"};
var PF={smr:"en",gas:"en",trf:"en",bld:"bld",cool:"cool",fibc:"op",models:"use2",osat:"calc",oen:"en",olas:"op",olnc:"bld",rack:"calc",bus:"en",loop:"cool",sw:"net",fib:"op",cu:"cu",cold:"cool",dies:"calc",fab:"calc",hbm:"mem",wires:"el",ip:"asm",cpo:"op",sub:"asm",pcb:"brd",power:"en",aec:"cu",mod:"op",las:"op",sw2:"net",euv:"calc",tsmc:"calc",fnd:"calc"};
var FC={en:"#0071E3",cool:"#4C9BFF",bld:"#C9C9CF",calc:"#48484A",mem:"#0071E3",asm:"#B4B4BB",brd:"#A9A9B0",cu:"#0071E3",op:"#4C9BFF",el:"#1D1D1F",net:"#0071E3",use:"#0071E3",use2:"#0058B0"};
var ZOOM={bld:"hall",rack:"pkg"};
function cap(s){s=String(s==null?"":s);return s.charAt(0).toUpperCase()+s.slice(1)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function Z(b,k,extra){return"calc("+b+"px + "+k+" * var(--gap)"+(extra?" + "+extra:"")+")"}
var BUILDING=false,RECBY={},CURLV=0;
function box(o){
 if(BUILDING){o.lv=CURLV;(RECBY[o.p]=RECBY[o.p]||[]).push(o)}
 var d=typeof o.d==="number"?o.d+"px":o.d;
 return'<div class="bx '+(o.f?"f-"+o.f+" ":"")+(o.c||"")+'" data-part="'+o.p+'" data-fam="'+(o.f||"")+'" style="--w:'+o.w+'px;--h:'+o.h+'px;--d:'+d+';width:'+o.w+'px;height:'+o.h+'px;transform:translate3d('+o.x+'px,'+o.y+'px,'+(o.z||Z(o.b||0,o.k||0))+')"><i class="t"></i><i class="fr"></i><i class="bk"></i><i class="lf"></i><i class="rt"></i></div>';
}
function flat(o){if(BUILDING){o.flat=true;o.lv=CURLV;(RECBY[o.p]=RECBY[o.p]||[]).push(o)}return'<div class="fl '+(o.c||"")+'" data-part="'+o.p+'" data-fam="'+(o.f||"")+'" style="width:'+o.w+'px;height:'+o.h+'px;transform:translate3d('+o.x+'px,'+o.y+'px,'+(o.z||Z(o.b||0,o.k||0))+')"></div>'}
/* ---------- levels ---------- */
function G(c,p){return box({c:c||"ground",p:p||"ground",x:-2400,y:-2400,w:4800,h:4800,d:1,b:-1})}
function dc(x,y,w,h,d,c){return box({c:"deco "+(c||""),p:"deco",x:x,y:y,w:w,h:h,d:d,b:1})}
function buildEnergie(){
 var h=G();
 h+=box({f:"en",c:"ghost",p:"smr",x:-340,y:-210,w:80,h:80,d:80,b:1});h+=box({f:"en",c:"ghost",p:"smr",x:-240,y:-210,w:80,h:80,d:80,b:1});
 h+=box({f:"en",p:"gas",x:-340,y:-72,w:150,h:42,d:34,b:1});h+=box({f:"en",p:"gas",x:-340,y:-18,w:150,h:42,d:34,b:1});
 h+=box({f:"en",p:"gas",x:-176,y:-62,w:12,h:12,d:62,b:1});h+=box({f:"en",p:"gas",x:-176,y:-8,w:12,h:12,d:62,b:1});
 [-340,-280,-220].forEach(function(x){h+=box({f:"en",p:"trf",x:x,y:96,w:42,h:42,d:34,b:1})});
 h+=dc(100,-100,230,170,50,"roof");
 h+=flat({c:"c-en dash",p:"smr",x:-160,y:-173,w:360,h:6,b:1.5});h+=flat({c:"c-en dash",p:"smr",x:200,y:-173,w:6,h:73,b:1.5});
 h+=flat({c:"c-en",p:"gas",x:-160,y:-48,w:260,h:6,b:1.5});
 h+=flat({c:"c-en",p:"trf",x:-176,y:114,w:382,h:6,b:1.5});h+=flat({c:"c-en",p:"trf",x:200,y:70,w:6,h:50,b:1.5});
 return h;
}
var ENERGIE_L=[["smr",[-250,-170,81,0],0],["gas",[-265,-40,35,0],0],["trf",[-280,117,35,0],0]];
var ENERGIE_C=[["Vers le datacenter",[215,96,1]]];
function buildDC(){
 var h=G(),i;
 h+=box({f:"bld",c:"roof glass",p:"bld",x:-180,y:-120,w:360,h:220,d:60,b:1});
 [-96,-52,-8,36].forEach(function(y){for(i=0;i<8;i++)h+=box({f:"calc",p:"bld",x:-150+i*40,y:y,w:20,h:34,d:46,b:2})});
 for(i=0;i<5;i++)h+=box({f:"cool",c:"fan",p:"cool",x:-170+i*70,y:138,w:56,h:46,d:26,b:1});
 for(i=0;i<5;i++)h+=flat({c:"c-cool",p:"cool",x:-145+i*70,y:110,w:6,h:28,b:1.5});
 h+=flat({c:"c-op",p:"fibc",x:180,y:-14,w:190,h:6,b:1.5});
 h+=box({f:"op",p:"fibc",x:370,y:-34,w:34,h:34,d:34,b:1});
 return h;
}
var DC_L=[["bld",[0,-10,61,0],1],["cool",[0,160,27,0],0],["fibc",[386,-17,35,0],1]];
function buildModeles(){
 /* plusieurs petits pavés, chacun un grand modèle de langage, tous branchés sur le datacenter */
 var h=G(),R=[-120,-15,90],X=[-115,-35,45],D=[[22,40,30],[36,24,46],[28,34,20]];
 h+=dc(-390,-70,150,110,34,"roof");
 h+=flat({c:"c-op",p:"models",x:-240,y:-18,w:96,h:6,b:1.5});
 h+=flat({c:"c-op",p:"models",x:-153,y:R[0]-3,w:6,h:R[2]-R[0]+6,b:1.5});
 R.forEach(function(y,i){
  h+=flat({c:"c-op",p:"models",x:-150,y:y-3,w:215,h:6,b:1.5});
  X.forEach(function(x,j){h+=box({f:"use2",p:"models",x:x,y:y-13,w:26,h:26,d:D[i][j],b:1})})});
 return h;
}
var MOD_L=[["models",[58,-15,25,0],1]];
var MOD_C=[["Calcul fourni par les datacenters",[-315,60,1]]];
function sat(x,y,sc,ghost,pa){
 var h="",k=ghost?"ghost":"",d=function(v){return Math.round(v*sc)};
 h+=box({f:"asm",c:k,p:"osat",x:x-d(70),y:y-d(45),w:d(140),h:d(90),d:d(46),b:80});
 if(!ghost)[-30,4,38].forEach(function(o){h+=box({f:"calc",p:"osat",x:x-d(52)+d(o)+30,y:y-d(22),w:d(26),h:d(44),d:d(16),b:80+d(46)})});
 h+=box({f:"en",c:"solar "+k,p:"oen",x:x-d(330),y:y-d(55),w:d(250),h:d(110),d:3,b:100});
 h+=box({f:"en",c:"solar "+k,p:"oen",x:x+d(80),y:y-d(55),w:d(250),h:d(110),d:3,b:100});
 if(!ghost){h+=box({f:"cool",c:"cold",p:"oen",x:x-d(62),y:y-d(36),w:d(124),h:4,d:70,b:80+d(46)});h+=box({f:"cool",c:"cold",p:"oen",x:x-d(62),y:y+d(32),w:d(124),h:4,d:70,b:80+d(46)})}
 else h+=box({f:"cool",c:"cold ghost",p:"oen",x:x-d(62),y:y-d(6),w:d(124),h:3,d:26,b:80+d(46)});
 return h;
}
function buildOrbite(){
 var h=G("ground space");
 h+=sat(0,0,1,false);
 h+=sat(0,-360,.42,true);h+=sat(0,360,.42,true);
 /* liaisons laser : traits discontinus (une lumière qui saute d'un satellite à l'autre), pas un câble */
 for(var yy=46;yy<346;yy+=34){h+=box({f:"op",c:"fib",p:"olas",x:-2,y:yy,w:4,h:20,d:4,b:100,k:0});h+=box({f:"op",c:"fib",p:"olas",x:-2,y:-yy-20,w:4,h:20,d:4,b:100,k:0})}
 h+=box({f:"bld",p:"olnc",x:-590,y:170,w:44,h:44,d:230,b:1});
 h+=box({f:"bld",p:"olnc",x:-600,y:160,w:64,h:64,d:10,b:1});
 return h;
}
var ORB_L=[["olnc",[-568,192,235,0],0],["osat",[0,0,142,0],0],["oen",[250,0,103,0],1],["olas",[0,-200,102,0],1]];
var ORB_C=[];
function buildFound(){
 var h=G();
 function pl(x,y,w,hh){return box({c:"plate",p:"deco",x:x,y:y,w:w,h:hh,d:4,b:0})}
 h+=pl(-440,-160,350,330);h+=pl(-50,-160,490,330);
 h+=box({f:"calc",p:"euv",x:-410,y:-120,w:160,h:110,d:74,b:4});
 h+=box({f:"asm",p:"euv",x:-240,y:-112,w:56,h:104,d:30,b:4});
 h+=box({f:"op",p:"euv",x:-400,y:-108,w:46,h:46,d:40,b:78});
 h+=box({f:"calc",p:"euv",x:-340,y:-96,w:34,h:34,d:90,b:78});
 [-420,-318,-216].forEach(function(x){h+=box({f:"calc",p:"euv",x:x,y:30,w:92,h:70,d:50,b:4})});
 h+=box({f:"bld",c:"roof",p:"tsmc",x:-20,y:-130,w:270,h:130,d:60,b:4});
 h+=box({f:"bld",p:"tsmc",x:262,y:-130,w:80,h:130,d:42,b:4});
 for(var i=0;i<4;i++)h+=box({f:"bld",c:"roof",p:"fnd",x:-20+i*88,y:34,w:76,h:100,d:34,b:4});
 h+=flat({c:"c-op",p:"euv",x:-92,y:-65,w:72,h:6,b:4.5});h+=flat({c:"c-op",p:"euv",x:-92,y:84,w:72,h:6,b:4.5});
 return h;
}
var FND_L=[["euv",[-330,-65,80,0],0],["tsmc",[115,-65,64,0],1],["fnd",[150,84,35,0],1]];
var FND_C=[["Équipementiers",[-265,190,1]],["Fonderies",[195,190,1]]];
function buildHall(){
 var h="";
 h+=G("floor","floor");
 var rows=[-150,-60,30,120],X0=-250;
 rows.forEach(function(y,ri){for(var i=0;i<8;i++){
  h+=box({f:"calc",c:(ri===1&&i===3)?"tgt":"",p:"rack",x:X0+i*42,y:y,w:34,h:52,d:80,b:2});
  if(ri===0)h+=flat({c:"c-cu",p:"cu",x:X0+i*42+9,y:y+24,w:16,h:4,b:82.5});
 }
 h+=flat({c:"c-en",p:"bus",x:X0,y:y+18,w:336,h:6,b:90});
 h+=flat({c:"c-op",p:"fib",x:X0,y:y+30,w:420,h:4,b:94});
 h+=box({f:"net",p:"sw",x:170,y:y+12,w:70,h:28,d:50,b:2});});
 [-82,8,98].forEach(function(y){h+=flat({c:"c-cool",p:"loop",x:-330,y:y,w:650,h:6,b:2.5});h+=box({f:"cool",p:"loop",x:-352,y:y-12,w:22,h:30,d:40,b:0})});
 return h;
}
var HALL_L=[["rack",[-80,-34,82,0]],["bus",[-200,-132,90,0]],["loop",[-100,-79,3,0]],["sw",[205,-124,52,0]],["fib",[130,-116,94,0]],["cu",[-240,-124,83,0]]];
function buildPkg(){
 var h=G("floor","floor");
 h+=box({f:"brd",p:"pcb",x:-250,y:-210,w:640,h:420,d:8,b:0,k:0});
 [[-236,-120,34,66],[-236,-33,34,66],[-236,54,34,66]].forEach(function(v){h+=box({f:"en",p:"pcb",x:v[0],y:v[1],w:v[2],h:v[3],d:14,b:8,k:0})});
 h+=flat({c:"ball",p:"sub",x:-170,y:-140,w:340,h:280,b:8.4,k:.5});
 h+=flat({c:"wl",p:"pcb",x:170,y:-101,w:84,h:8,b:8.3,k:0});
 h+=flat({c:"wl",p:"pcb",x:170,y:93,w:74,h:8,b:8.3,k:0});
 h+=box({f:"asm",c:"sub",p:"sub",x:-170,y:-140,w:340,h:280,d:10,b:8,k:1});
 h+=box({f:"asm",c:"ip",p:"ip",x:-140,y:-105,w:280,h:210,d:6,b:18,k:2});
 [[-166,-84],[-166,16],[146,-84],[146,16]].forEach(function(v){h+=box({f:"op",p:"cpo",x:v[0],y:v[1],w:20,h:68,d:12,b:18,k:2})});
 h+=flat({c:"w",p:"wires",x:-102,y:-99,w:22,h:198,b:24.3,k:2});
 h+=flat({c:"w",p:"wires",x:80,y:-99,w:22,h:198,b:24.3,k:2});
 var rows=[-99,-49,1,51];
 [-130,102].forEach(function(x0){rows.forEach(function(y0){
  h+=box({f:"mem",c:"mem-base",p:"hbm",x:x0,y:y0,w:28,h:44,d:4,b:24,k:3});
  for(var i=0;i<4;i++)(function(i){h+=box({f:"mem",p:"hbm",x:x0,y:y0,w:28,h:44,d:3,z:"calc(28px + "+(i*3)+"px + 3 * var(--gap) + "+(i+1)+" * var(--sg))",zf:function(G,S){return 28+i*3+3*G+(i+1)*S}})})(i);
  [6,19].forEach(function(dx){h+=box({f:"el",c:"tsv",p:"hbm",x:x0+dx,y:y0+20,w:2,h:3,d:"calc(15px + 4 * var(--sg))",z:"calc(28px + 3 * var(--gap))",zf:function(G,S){return 28+3*G},dn:function(S){return 15+4*S}})});
 })});
 h+=box({f:"calc",p:"dies",x:-80,y:-75,w:76,h:150,d:9,b:24,k:3});
 h+=box({f:"calc",p:"dies",x:4,y:-75,w:76,h:150,d:9,b:24,k:3});
 h+=box({f:"cool",c:"cold",p:"cold",x:-135,y:-115,w:270,h:230,d:14,b:42,k:4});
 h+=box({f:"cu",p:"aec",x:250,y:-118,w:40,h:36,d:16,b:8,k:1});
 h+=box({f:"cu",p:"aec",x:290,y:-106,w:210,h:12,d:8,b:8,k:1});
 h+=box({f:"op",p:"mod",x:240,y:70,w:90,h:60,d:24,b:8,k:1});
 h+=box({f:"op",p:"las",x:262,y:90,w:20,h:20,d:6,b:32,k:2,c:"las"});
 h+=box({f:"op",c:"fib",p:"mod",x:330,y:95,w:170,h:3,d:3,b:14,k:1});
 h+=box({f:"op",c:"fib",p:"mod",x:330,y:104,w:170,h:3,d:3,b:14,k:1});
 h+=box({f:"op",c:"fib",p:"cpo",x:166,y:-52,w:330,h:3,d:3,b:20,k:2});
 h+=box({f:"op",c:"fib",p:"cpo",x:166,y:50,w:330,h:3,d:3,b:20,k:2});
 h+=box({f:"op",c:"fib",p:"cpo",x:-300,y:-52,w:134,h:3,d:3,b:20,k:2});
 h+=box({f:"op",c:"fib",p:"cpo",x:-300,y:50,w:134,h:3,d:3,b:20,k:2});
 return h;
}
var PKG_L=[["cold",[0,0,52,4]],["dies",[-42,-30,33,3]],["hbm",[116,-70,34,3]],["wires",[-92,40,24,2]],["ip",[0,100,24,2]],["cpo",[156,-50,30,2]],["sub",[0,-170,18,1]],["pcb",[-160,160,8,0]],["aec",[290,-100,24,1]],["mod",[285,100,32,1]],["las",[272,100,38,2]]];
var LV=[
 {id:"fonderies",name:"Fonderies",site:"fonderies",ww:900,cx:0,cy:0,zc:30,rx:56,rz:-24,build:buildFound,L:FND_L,caps:FND_C,lvZoom:""},
 {id:"energie",name:"Énergie",site:"energie",ww:680,cx:-5,cy:0,zc:30,rx:56,rz:-28,build:buildEnergie,L:ENERGIE_L,caps:ENERGIE_C,lvZoom:""},
 {id:"datacenter",name:"Datacenters",site:"datacenter",ww:780,cx:20,cy:20,zc:30,rx:56,rz:-28,build:buildDC,L:DC_L,zi:4,lvZoom:"Zoomer : Salle ▸"},
 {id:"modeles",name:"Modèles",site:"modeles",ww:900,cx:-45,cy:0,zc:30,rx:56,rz:-28,build:buildModeles,L:MOD_L,caps:MOD_C,lvZoom:""},
 {id:"hall",name:"Salle",site:"datacenter",parent:2,zi:5,ww:610,cx:-10,cy:10,zc:50,rx:56,rz:-26,build:buildHall,L:HALL_L,lvZoom:"Zoomer : Module ▸"},
 {id:"pkg",name:"Module",site:"datacenter",parent:4,ww:820,cx:125,cy:70,zc:null,rx:58,rz:-35,build:buildPkg,L:PKG_L,lvZoom:""},
 {id:"orbite",name:"Calcul en orbite",site:"datacenter",orb:1,ww:980,cx:-95,cy:0,zc:30,rx:56,rz:-28,build:buildOrbite,L:ORB_L,caps:ORB_C,lvZoom:""}
];
var SITES=[
 {id:"fonderies",n:"Fonderies",ly:"fonderie",b:"ASML construit les machines de lithographie ; TSMC et les autres fonderies gravent les puces avec elles.",ic:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'},
 {id:"energie",n:"Énergie",ly:"energie",b:"Le courant qui alimente les datacenters : turbines à gaz sur site, transformateurs et, plus tard, petits réacteurs.",ic:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'},
 {id:"datacenter",n:"Datacenters",rl:"Campus",ly:"datacenters",b:"Le bâtiment, son refroidissement et la fibre qui en sort. Double-cliquez le bâtiment pour entrer dans la salle.",ic:'<rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/><path d="M6 7h.01M6 17h.01"/>'},
 {id:"modeles",n:"Modèles",ly:"modeles",b:"Entraînés et servis dans les datacenters, les grands modèles de langage (LLM) tirent la demande de calcul de toute la chaîne.",ic:'<path d="M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z"/><path d="M19 15l.7 2.1 2.1.7-2.1.7L19 20.6l-.7-2.1-2.1-.7 2.1-.7z"/>'}
];
if(DOM&&window.CHAIN_SPACE){var X=window.CHAIN_SPACE({box:box,flat:flat,G:G,dc:dc,Z:Z});LV=X.LV;SITES=X.SITES;PF=X.PF;FC=X.FC;FAM=X.FAM;GRP=X.GRP;ZOOM=X.ZOOM||{}}
function siteOf(i){for(var k=0;k<SITES.length;k++)if(SITES[k].id===LV[i].site)return k;return 0}
function LVN(i){var v=LV[i];return v.parent!=null?SITES[siteOf(i)].n+" › "+v.name:v.name}
function siteName(k){var S=SITES[k];return(k===siteOf(cur)&&LV[cur].orb)?LV[cur].name:S.n}
function nearest(lv){var same=lv.filter(function(i){return LV[i].site===LV[cur].site});return same.length?same[0]:lv[0]}
var cur=0,sel={part:null,block:null},gap=0,sg=0,moved=0;
var sc=document.getElementById("sc"),ly=document.getElementById("ly"),sh=document.getElementById("shd"),dk=document.getElementById("dock"),bz=document.getElementById("bz"),rl=document.getElementById("rl"),exw=document.getElementById("bx");
function tp(part){var ti=tensInfo(part);return ti&&ti.t!=null?'<i class="lt '+cls(ti.t)+'" title="Tension '+ti.t+'/10">'+ti.t+'</i>':""}
function init(){
 BUILDING=true;
 LV.forEach(function(v,i){CURLV=i;v.rx0=v.rx;v.rz0=v.rz;
  var el=document.createElement("div");el.className="lvl";
  var caps=(v.caps||[]);
  el.innerHTML='<div class="world"><div class="stack">'+v.build()+v.L.map(function(l,j){var a=l[1];return'<i class="an" data-i="'+j+'" style="transform:translate3d('+a[0]+'px,'+a[1]+'px,'+Z(a[2],a[3])+')"></i>'}).join("")+caps.map(function(c,j){var a=c[1];return'<i class="an cp" data-c="'+j+'" style="transform:translate3d('+a[0]+'px,'+a[1]+'px,'+Z(a[2],0)+')"></i>'}).join("")+'</div></div><div class="ov"><svg></svg>'+v.L.map(function(l,j){var p=PARTS[l[0]];return'<button class="lb" style="--lc:'+FC[PF[l[0]]]+'" data-part="'+l[0]+'" data-i="'+j+'">'+esc(p.n)+tp(l[0])+'<small>'+esc(cap(p.c))+'</small></button>'}).join("")+caps.map(function(c,j){return'<div class="zc" data-c="'+j+'">'+esc(c[0])+'</div>'}).join("")+'</div>';
  sc.appendChild(el);v.el=el;v.wd=el.querySelector(".world");v.st=el.querySelector(".stack");v.ov=el.querySelector(".ov");v.sv=el.querySelector("svg");
 });
 BUILDING=false;
 buildIndex();
 fitAll();
 go(0,true);
}
function head(){
 var v=LV[cur],S=SITES[siteOf(cur)],deep=v.parent!=null,sid=v.site,ids=[],oi=-1;
 LV.forEach(function(u,j){if(u.site===sid){if(u.orb)oi=j;else ids.push(j)}});
 var bt=function(j,n){return'<button type="button" class="btn'+(j===cur?" on":"")+'" data-lv="'+j+'">'+esc(n===0?(S.rl||S.n):LV[j].name)+'</button>'};
 if(oi>=0)rl.innerHTML='<span class="seg" role="group" aria-label="Campus ou orbite"><button type="button" data-lv="'+ids[0]+'" class="btn'+(v.orb?"":" on")+'">Campus</button><button type="button" data-lv="'+oi+'" class="btn'+(v.orb?" on":"")+'">Orbite</button></span>'+(v.orb?"":ids.slice(1).map(function(j){return bt(j,1)}).join(""));
 else rl.innerHTML=ids.length>1?ids.map(bt).join(""):"";
 sh.innerHTML='<h2>'+esc(v.orb?v.name:(deep?v.name:S.n))+'</h2>';
}
function dockBuild(){
 var v=LV[cur],seen={},ps=[];v.L.forEach(function(l){if(!seen[l[0]]&&PARTS[l[0]]){seen[l[0]]=1;ps.push(l[0])}});
 dk.innerHTML=ps.map(function(p){return'<button type="button" data-dp="'+p+'"><span>'+esc(cap(PARTS[p].n))+'</span></button>'}).join("");
 dk.classList.toggle("hide",ps.length>7&&sc.clientWidth>=900);
 dk.querySelectorAll("button").forEach(function(e){e.classList.toggle("on",e.getAttribute("data-dp")===sel.part)})}
function go(i,quiet){
 cur=i;var past={},k;for(k=LV[i].parent;k!=null;k=LV[k].parent)past[k]=1;
 sc.classList.toggle("orbd",!!LV[i].orb||!!LV[i].dark);
 LV.forEach(function(v,j){v.el.className="lvl "+(v.parent!=null?"deep":"site")+(j===i?" on":(past[j]?" past":""))});
 bz.classList.toggle("hide",LV[i].zi==null);bz.textContent=LV[i].lvZoom;
 exw.classList.toggle("hide",LV[i].id!=="pkg");
 sel={part:null,block:null};
 head();chips();mark();view();
}
function chips(){
 ly.innerHTML=SITES.map(function(S,k){return'<button class="chip" data-site="'+k+'" title="'+esc(S.b)+'">'+esc(siteName(k))+'</button>'}).join("");
 ly.querySelectorAll(".chip").forEach(function(e){e.classList.toggle("sel",+e.getAttribute("data-site")===siteOf(cur))});
 dockBuild();
}
function view(){
 var v=LV[cur],W=sc.clientWidth;
 LV.forEach(function(u){
  var S=u.fk!=null?u.fk:Math.min(u.parent!=null?1.1:1.35,Math.max(.4,(W-(W<900?20:400))/u.ww));
  u.wd.style.setProperty("--rx",u.rx+"deg");u.wd.style.setProperty("--rz",u.rz+"deg");u.wd.style.setProperty("--s",S);u.wd.style.setProperty("--ox",(u.ox||0)+"px");u.wd.style.setProperty("--oy",(u.oy||0)+"px");
  u.st.style.setProperty("--gap",gap+"px");u.st.style.setProperty("--sg",sg+"px");
  var zc=u.zc==null?-(2*gap+20):-u.zc;
  u.st.style.transform="translate3d("+(-u.cx)+"px,"+(-u.cy)+"px,"+zc+"px)";
 });
 anim();
}
function fitLv(u){
 var W=sc.clientWidth,H=sc.clientHeight,r=sc.getBoundingClientRect(),m=W<900,side=m?14:195,top=u.parent!=null?104:84,bot=H-(m?66:108),els=u.st.querySelectorAll(".bx:not(.ground):not(.floor),.fl");
 function bb(){var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;els.forEach(function(e){var q=e.getBoundingClientRect();if(!q.width&&!q.height)return;x0=Math.min(x0,q.left);y0=Math.min(y0,q.top);x1=Math.max(x1,q.right);y1=Math.max(y1,q.bottom)});return{w:x1-x0,h:y1-y0,cx:(x0+x1)/2,cy:(y0+y1)/2}}
 function put(){u.wd.style.setProperty("--s",u.fk);u.wd.style.setProperty("--ox",u.ox+"px");u.wd.style.setProperty("--oy",u.oy+"px")}
 u.rx=u.rx0;u.rz=u.rz0;u.ox=0;u.oy=0;if(u.fk==null)u.fk=.8;
 u.wd.style.setProperty("--rx",u.rx+"deg");u.wd.style.setProperty("--rz",u.rz+"deg");
 u.st.style.setProperty("--gap",gap+"px");u.st.style.setProperty("--sg",sg+"px");u.st.style.transform="translate3d("+(-u.cx)+"px,"+(-u.cy)+"px,"+(u.zc==null?-(2*gap+20):-u.zc)+"px)";
 var tx=r.left+W/2,ty=r.top+(top+bot)/2;
 for(var it=0;it<3;it++){put();var b=bb();if(!(b.w>0&&b.h>0))break;
  if(it<2){var f=Math.min((W-2*side)/b.w,(bot-top)/b.h);u.fk=Math.max(.25,Math.min(2,u.fk*Math.max(.5,Math.min(1.8,f))*.97))}
  u.ox+=tx-b.cx;u.oy+=ty-b.cy}
 put();
}
function fitAll(){sc.classList.add("nt");LV.forEach(function(u){u.fk=null;fitLv(u)});void sc.offsetWidth;sc.classList.remove("nt");view()}
var raf=0,until=0;
function anim(){until=performance.now()+950;if(!raf)raf=requestAnimationFrame(tick)}
function tick(){place();if(performance.now()<until)raf=requestAnimationFrame(tick);else raf=0}
function centre(v,part,r){
 var es=v.st.querySelectorAll('.bx[data-part="'+part+'"]:not(.deco)');if(!es.length)es=v.st.querySelectorAll('.fl[data-part="'+part+'"]');var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,R=[];
 es.forEach(function(e){var q=e.getBoundingClientRect();if(!q.width&&!q.height)return;R.push(q);x0=Math.min(x0,q.left);y0=Math.min(y0,q.top);x1=Math.max(x1,q.right);y1=Math.max(y1,q.bottom)});
 if(!R.length)return null;
 var cx=(x0+x1)/2,cy=(y0+y1)/2,best=null,bd=1e9;
 R.forEach(function(q){if(cx>=q.left&&cx<=q.right&&cy>=q.top&&cy<=q.bottom)best={x:cx,y:cy}});
 if(best)return{x:best.x-r.left,y:best.y-r.top};
 R.forEach(function(q){var qx=(q.left+q.right)/2,qy=(q.top+q.bottom)/2,d=(qx-cx)*(qx-cx)+(qy-cy)*(qy-cy);if(d<bd){bd=d;best={x:qx,y:qy}}});
 return{x:best.x-r.left,y:best.y-r.top}}
function place(){
 var v=LV[cur];if(sc.clientWidth<900)return;
 var r=sc.getBoundingClientRect(),W=r.width,H=r.height,P=[];
 v.L.forEach(function(l,i){var a=v.st.querySelector('.an[data-i="'+i+'"]').getBoundingClientRect(),ax=a.left+a.width/2-r.left,ay=a.top+a.height/2-r.top,c=centre(v,l[0],r);P.push({i:i,ax:ax,ay:ay,ex:c?c.x:ax,ey:c?c.y:ay,sd:l[2]})});
 var auto=P.some(function(o){return o.sd==null}),g0,g1,lines="";
 if(auto){P.sort(function(a,b){return a.ax-b.ax});var half=Math.ceil(P.length/2);g0=P.slice(0,half);g1=P.slice(half)}else{g0=P.filter(function(o){return!o.sd});g1=P.filter(function(o){return o.sd})}
 [[g0,0,0],[g1,W-198,1]].forEach(function(g){var arr=g[0].sort(function(a,b){return a.ey-b.ey}),prev=g[2]?72:(v.parent!=null?110:158);
  arr.forEach(function(o){var y=Math.max(o.ey-18,prev+44);y=Math.min(y,H-120);prev=y;var el=v.ov.querySelector('.lb[data-i="'+o.i+'"]');el.style.left=g[1]+"px";el.style.top=y+"px";el.classList.toggle("rt",!!g[2]);
   var lx=g[2]?g[1]:g[1]+198;lines+='<line x1="'+lx+'" y1="'+(y+18)+'" x2="'+o.ex+'" y2="'+o.ey+'"/><circle cx="'+o.ex+'" cy="'+o.ey+'" r="2.5"/>'});});
 v.sv.innerHTML=lines;
 (v.caps||[]).forEach(function(c,j){var a=v.st.querySelector('.an.cp[data-c="'+j+'"]').getBoundingClientRect(),el=v.ov.querySelector('.zc[data-c="'+j+'"]');el.style.left=(a.left+a.width/2-r.left)+"px";el.style.top=(a.top+a.height/2-r.top)+"px"});
}
function fig(f){return'<div class="fig"><div class="v">'+esc(f.v)+'</div><div>'+esc(f.l)+'<div class="m">'+esc(f.as_of)+' · <a href="'+esc(f.u)+'" target="_blank" rel="noopener">'+esc(f.src)+' ↗</a></div></div></div>'}
function cls(t){return t==null?"":(t>=8?"hi":(t>=6?"mid":"lo"))}
var hovP=null;
var famCur=null;
function refreshCol(){
 LV.forEach(function(v){
  v.st.querySelectorAll("[data-part]").forEach(function(e){var p=e.getAttribute("data-part");if(p==="ground"||p==="floor")return;
   var on=(sel.block&&inSel(p))||(hovP&&p===hovP)||(famCur&&GRP[e.getAttribute("data-fam")]===famCur);
   e.classList.toggle("col",!!on)});
  v.ov.querySelectorAll(".lb").forEach(function(e){var p=e.getAttribute("data-part");
   e.classList.toggle("fc",(hovP&&p===hovP)||(famCur&&PF[p]&&GRP[PF[p]]===famCur))});
 });
}
function inSel(p){return sel.part?p===sel.part:(PARTS[p]&&PARTS[p].b===sel.block)}
function mark(){
 LV.forEach(function(v){
  v.st.querySelectorAll("[data-part]").forEach(function(e){var pp=e.getAttribute("data-part");if(pp==="ground"||pp==="floor")return;var on=sel.block&&inSel(pp);e.classList.toggle("sel",!!on&&e.classList.contains("bx"));e.classList.toggle("dim",!!sel.block&&!on)});
  v.ov.querySelectorAll(".lb").forEach(function(e){var on=sel.block&&inSel(e.getAttribute("data-part"));e.classList.toggle("sel",!!on);e.classList.toggle("dim",!!sel.block&&!on)});
 });
 dk.querySelectorAll("button").forEach(function(e){e.classList.toggle("on",e.getAttribute("data-dp")===sel.part)});
 refreshCol();duo();
}
function pick(part,block){sel={part:part,block:block};mark()}
function pickLayer(id){
 var lv=[];LV.forEach(function(v,i){if(v.L.some(function(l){return PARTS[l[0]]&&PARTS[l[0]].b===id}))lv.push(i)});
 if(lv.length&&lv.indexOf(cur)<0)go(nearest(lv));
 pick(null,id);
}
/* ---------- recherche dans l'architecture ---------- */
var SX=[],SR=[],SI=-1;
function norm(t){return String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
function buildIndex(){
 SX=[];
 CH.blocks.forEach(function(b){var subs=(b.subs||[]).map(function(x){return x.name}).join(" ");SX.push({k:"b",id:b.id,name:b.name,sub:"Couche · "+b.short,t:norm(b.name+" "+b.short+" "+subs),nt:norm(b.name),ex:[]})});
 Object.keys(PARTS).forEach(function(p){
  var P=PARTS[p],b=BY[P.b],ex=[],key=FMAP[p],f=key&&FM[key];
  if(f){ex.push(f.name);if(f.pie)f.pie.items.forEach(function(i){ex.push(i.n)})}
  var m=MKT[p];if(m&&m.s)m.s.items.forEach(function(i){ex.push(i.n)});
  var lvs=[];LV.forEach(function(v,i){if(v.L.some(function(l){return l[0]===p}))lvs.push(i)});
  if(!lvs.length||!b)return;
  SX.push({k:"p",id:p,name:P.n,sub:"Couche "+b.name+" · "+LVN(lvs[0]),t:norm(P.n+" "+P.c+" "+P.r+" "+ex.join(" ")),nt:norm(P.n+" "+P.c),ex:ex,lv:lvs})});
}
function doSearch(q){
 var qn=norm(q).trim(),tk=qn.split(/\s+/).filter(Boolean),res=document.getElementById("res");
 if(!tk.length){SR=[];res.classList.add("hide");res.innerHTML="";return}
 SR=SX.filter(function(e){return tk.every(function(t){return e.t.indexOf(t)>=0})}).map(function(e){
  var sc=(e.nt.indexOf(qn)===0?4:(e.nt.indexOf(qn)>=0?3:(tk.every(function(t){return e.nt.indexOf(t)>=0})?2:0)))+(e.k==="b"?.5:0)+(e.k==="p"&&FMAP[e.id]===e.id?1.5:0);return{e:e,sc:sc}}).sort(function(a,b){return b.sc-a.sc}).slice(0,8).map(function(x){return x.e});
 SI=SR.length?0:-1;
 res.innerHTML=SR.length?SR.map(function(e,i){
  var via="";if(e.k==="p"&&e.sc!==undefined){}var hit=e.ex.filter(function(x){return tk.every(function(t){return norm(x).indexOf(t)>=0})})[0];
  if(e.k==="p"&&hit&&norm(e.name).indexOf(tk[0])<0)via=" · cité dans la fiche marché : "+hit;
  return'<button data-sx="'+i+'" class="'+(i===SI?"on":"")+'"><b>'+esc(e.name)+'</b><small>'+esc(e.sub+via)+'</small></button>'}).join(""):'<div class="none2">Aucun résultat dans l\'architecture.</div>';
 res.classList.remove("hide");
}
function chooseSearch(e){
 document.getElementById("res").classList.add("hide");
 if(e.k==="b"){pickLayer(e.id);return}
 if(e.lv.indexOf(cur)<0)go(nearest(e.lv));
 pick(e.id,PARTS[e.id].b);
}
(function(){
 var q=document.getElementById("q"),res=document.getElementById("res");
 q.addEventListener("input",function(){doSearch(q.value)});
 q.addEventListener("focus",function(){if(q.value)doSearch(q.value)});
 q.addEventListener("keydown",function(ev){
  if(ev.key==="Escape"){res.classList.add("hide");q.blur();return}
  if(!SR.length)return;
  if(ev.key==="ArrowDown"||ev.key==="ArrowUp"){ev.preventDefault();SI=(SI+(ev.key==="ArrowDown"?1:-1)+SR.length)%SR.length;res.querySelectorAll("button").forEach(function(b,i){b.classList.toggle("on",i===SI)});return}
  if(ev.key==="Enter"){ev.preventDefault();chooseSearch(SR[Math.max(SI,0)])}
 });
 res.addEventListener("click",function(ev){var b=ev.target.closest("[data-sx]");if(b)chooseSearch(SR[+b.getAttribute("data-sx")])});
 document.addEventListener("click",function(ev){if(!ev.target.closest(".srch"))res.classList.add("hide")});
})();
function pickPart(p){
 var lv=[];LV.forEach(function(v,i){if(v.L.some(function(l){return l[0]===p}))lv.push(i)});
 if(lv.length&&lv.indexOf(cur)<0)go(nearest(lv));
 pick(p,PARTS[p].b);
 var fc=document.getElementById("fc");if(fc&&fc.scrollIntoView&&fc.getBoundingClientRect().top<0)fc.scrollIntoView({block:"start"});
}
document.addEventListener("click",function(e){
 var pp0=e.target.closest("[data-pp]");if(pp0){pickPart(pp0.getAttribute("data-pp"));return}
 var c=e.target.closest("[data-block]");if(c){pickLayer(c.getAttribute("data-block"));return}
 var dp=e.target.closest("[data-dp]");if(dp){var pp=dp.getAttribute("data-dp");pick(pp,PARTS[pp].b);return}
 var z=e.target.closest("[data-lv]");if(z){go(+z.getAttribute("data-lv"));return}
 var dsb=e.target.closest("[data-site]");if(dsb){var sid=SITES[+dsb.getAttribute("data-site")].id;for(var q=0;q<LV.length;q++)if(LV[q].id===sid){go(q);break}return}
 if(moved>4)return;
 var lb=e.target.closest(".lb[data-part]");if(lb){var p=lb.getAttribute("data-part");pick(p,PARTS[p].b);return}
 var t=e.target.closest(".bx[data-part],.fl[data-part]");
 if(!t&&e.target===sc){var hs=document.elementsFromPoint(e.clientX,e.clientY);for(var k=0;k<hs.length&&!t;k++)t=hs[k].closest&&hs[k].closest(".bx[data-part],.fl[data-part]")}
 if(t){var p2=t.getAttribute("data-part");if(p2==="ground"||p2==="floor"){pick(null,null);return}if(!PARTS[p2])return;
  pick(p2,PARTS[p2].b)}
});
sc.addEventListener("dblclick",function(e){if(moved>4)return;var t=e.target.closest(".bx[data-part],.fl[data-part]");if(!t)return;var p=t.getAttribute("data-part");var zi=LV[cur].zi;if(zi!=null&&ZOOM[p]===LV[zi].id)go(zi)});
bz.addEventListener("click",function(){var zi=LV[cur].zi;if(zi!=null)go(zi)});
sc.addEventListener("mouseover",function(e){var t=e.target.closest(".bx[data-part],.fl[data-part],.lb[data-part]");var p=t?t.getAttribute("data-part"):null;if(p==="ground"||p==="floor")p=null;if(p!==hovP){hovP=p;refreshCol()}});
sc.addEventListener("mouseleave",function(){hovP=null;refreshCol()});
var bx=document.getElementById("bx"),expl=false;
function setGap(v){gap=v*.9;sg=v*.13;view();expl=v>40;bx.textContent=expl?"Assembler":"Éclater"}
bx.addEventListener("click",function(e){e.stopPropagation();setGap(expl?0:70)});
var dr=null;
sc.addEventListener("pointerdown",function(e){if(e.target.closest(".lb,.acts,.dock,.crumb,.rail"))return;var v=LV[cur];dr={x:e.clientX,y:e.clientY,rx:v.rx,rz:v.rz,id:e.pointerId,cap:0};moved=0});
sc.addEventListener("pointermove",function(e){if(!dr)return;var v=LV[cur];moved=Math.abs(e.clientX-dr.x)+Math.abs(e.clientY-dr.y);if(moved>4&&!dr.cap){dr.cap=1;try{sc.setPointerCapture(dr.id)}catch(_){}}v.rz=dr.rz+(e.clientX-dr.x)*.3;v.rx=Math.max(30,Math.min(72,dr.rx-(e.clientY-dr.y)*.3));view()});
sc.addEventListener("pointerup",function(){dr=null;setTimeout(function(){moved=0},0)});
window.addEventListener("resize",function(){chips();fitAll()});
/* ---------- marché : parts + demande (chiffres datés et sourcés) ---------- */
var HBMFILTER=function(o){return o.x>=-130&&o.x<=-102&&o.y>=-99&&o.y<=-55};
function fmt(v){return String(v).replace(".",",")}
function mini(part){
 var R=(RECBY[part]||[]).filter(function(o){if(o.flat&&(o.w>140||o.h>140))return false;return part==="hbm"?HBMFILTER(o):true});
 if(!R.length)return"";
 var G=part==="hbm"?0:30,S=part==="hbm"?14:6,L=[],mnz=1e9,mxz=-1e9;
 function zOf(o){return o.zf?o.zf(G,S):(o.b||0)+(o.k||0)*G}
 function dOf(o){return o.flat?.6:(o.dn?o.dn(S):(typeof o.d==="number"?o.d:10))}
 var sx0=1e9,sx1=-1e9,sy0=1e9,sy1=-1e9;
 R.forEach(function(o){sx0=Math.min(sx0,o.x);sx1=Math.max(sx1,o.x+o.w);sy0=Math.min(sy0,o.y);sy1=Math.max(sy1,o.y+o.h)});
 /* environnement direct : ce qui touche la pièce sur le même schéma, découpé dans une fenêtre autour d'elle et grisé */
 var m=Math.max(40,Math.max(sx1-sx0,sy1-sy0)*.4),wx0=sx0-m,wx1=sx1+m,wy0=sy0-m,wy1=sy1+m,lv=R[0].lv,inR=new Set(R),E=[];
 Object.keys(RECBY).forEach(function(k){if(k==="ground"||k==="floor")return;RECBY[k].forEach(function(o){
  if(o.lv!==lv||inR.has(o))return;
  var a=Math.max(o.x,wx0),b=Math.min(o.x+o.w,wx1),c=Math.max(o.y,wy0),d=Math.min(o.y+o.h,wy1);
  if(b-a<1||d-c<1)return;
  E.push(Object.assign({},o,{x:a,y:c,w:b-a,h:d-c,f:"",c:"env"+(/\b(fib|tsv|thin)\b/.test(o.c||"")?" "+(o.c.match(/\b(fib|tsv|thin)\b/)[1]):"")}))})});
 E=E.slice(0,160);
 var cx=(wx0+wx1)/2,cy=(wy0+wy1)/2;
 var all=R.map(function(o){return{o:o,env:0}}).concat(E.map(function(o){return{o:o,env:1}}));
 all.forEach(function(e){e.z=zOf(e.o);e.d=dOf(e.o);mnz=Math.min(mnz,e.z);mxz=Math.max(mxz,e.z+e.d)});
 var cz=(mnz+mxz)/2,ext=Math.max(wx1-wx0,wy1-wy0,(mxz-mnz)*1.2,1),sc=Math.min(7,Math.max(.5,330/ext));
 var wasB=BUILDING;BUILDING=false;
 /* l'environnement est dessiné d'abord, la pièce en couleur par-dessus */
 var h=all.sort(function(a,b){return a.env-b.env?b.env-a.env:0}).map(function(e){var o=e.o,c=Object.assign({},o,{x:o.x-cx,y:o.y-cy,z:(e.z-cz)+"px",d:e.d});delete c.zf;return o.flat?flat(c):box(c)}).join("");
 BUILDING=wasB;
 return'<div class="mw" data-sc="'+sc+'" style="transform:rotateX(58deg) scale('+sc+')"><div class="spin">'+h+'</div></div>';
}
/* ---------- fiche marché unifiée : camembert | chiffre d'affaires | tension (chiffres datés et sourcés) ---------- */
function tens(f){var g=f.gap?f.gap.hi:0,t=g>=30?9:(g>=20?8:(g>=10?6:3));if(f.lead&&f.lead>=36)t=Math.max(t,9);return t}
function tlab(t){return t>=8?"Critique":(t>=6?"Élevé":(t>=4?"Modéré":"Faible"))}
/* note calculée (data/tension.json, collector/tension.mjs) : faits datés, sous-notes, poids de fraîcheur, confiance */
var CONF={"élevée":"high","moyenne":"medium","faible":"low"};
function tensCalc(o,f){
 var en=LANG==="en",ev=o.facts.map(function(x){return{v:x.v,l:en?x.l_en:x.l,as_of:en?x.as_of_en:x.as_of,src:x.src,u:x.u}});
 var base=f&&f.ten?f.ten.why:(f&&f.why?f.why+(f.leadTxt?" Délai : "+f.leadTxt+".":""):"");
 var basis=tx("Note calculée : moyenne de "+o.n_used+" fait"+(o.n_used>1?"s":"")+" daté"+(o.n_used>1?"s":"")+" pondérée par la fraîcheur"+(o.latest?" · plus récent : "+dshort(o.latest):"")+(o.n_stale?" · "+o.n_stale+" fait"+(o.n_stale>1?"s":"")+" exclu"+(o.n_stale>1?"s":"")+" (trop ancien"+(o.n_stale>1?"s":"")+")":"")+(o.divergence?" · faits divergents":"")+".",
  "Computed score: average of "+o.n_used+" dated fact"+(o.n_used>1?"s":"")+" weighted by freshness"+(o.latest?" · latest: "+dshort(o.latest):"")+(o.n_stale?" · "+o.n_stale+" fact"+(o.n_stale>1?"s":"")+" excluded (too old)":"")+(o.divergence?" · facts diverge":"")+".");
 return{t:o.t,why:sp(base),ev:ev,basis:basis,rule:RULE,conf:o.conf,stale:o.stale,raw:o.raw,easing:o.easing||0}}
function tensInfo(part){
 var P=PARTS[part],key=FMAP[part],f=key&&FM[key],b=BY[P.b],l=b.layer&&LY[b.layer];
 if(key&&TENS[key]&&TENS[key].t!=null)return tensCalc(TENS[key],f);
if(f&&f.ten)return{t:f.ten.t,why:sp(f.ten.why),ev:f.evid||[],basis:f.ten.basis,rule:RULE,lab:f.ten.lab};
 if(f&&(f.gap||f.lead)){var ev=(f.evid||[]);return{t:tens(f),why:sp(f.why)+(f.leadTxt?" <span>Délai :</span> "+sp(f.leadTxt)+".":""),ev:ev,basis:"Déduite des écarts et délais documentés",rule:RULE}}
 if(l&&l.t!=null)return{t:l.t,why:((l.key?sp(l.key.replace(/\.$/,""))+".":"")+(l.note?" "+sp(l.note):"")).trim(),ev:[],links:(l.src||[]).slice(0,3),basis:"Niveau de la couche",rule:""};
 return null}
/* niveau de tension de chaque composant (lu par le relevé quotidien de data/tension-history.json) */
window.chainTension=function(){var o={};Object.keys(PARTS).forEach(function(k){var ti=tensInfo(k);if(ti&&ti.t!=null)o[k]=ti.t});return o};
var SH=function(c,i){return/^(autres?|other)/i.test(c||"")?"var(--cg)":"var(--c"+(Math.min(i,5)+1)+")"};
function fmtPct(v){return String(v).replace(".",",")+" %"}
function nice(v){var p=Math.pow(10,Math.floor(Math.log10(v))),a=[1,1.5,2,2.5,3,4,5,6,8,10];for(var i=0;i<a.length;i++)if(a[i]*p>=v)return a[i]*p;return 10*p}
function fv(v){return fmt(v>=10?Math.round(v*10)/10:Math.round(v*100)/100)}
function donut2(items){
 /* même anneau que partout ailleurs : piste grise, arcs arrondis séparés par un petit vide */
 var tot=items.reduce(function(a,x){return a+x.v},0),C=2*Math.PI*44,CAP=9,GAP=3,a=0,out='<circle class="rt" cx="50" cy="50" r="44"/>';
 items.forEach(function(x,i){
  var len=x.v/tot*C,col=SH(x.n,i),ti='<title>'+esc(x.n)+' : '+fmtPct(fmt(Math.round(x.v/tot*1000)/10))+'</title>';
  if(items.length===1)out+='<circle cx="50" cy="50" r="44" style="stroke:'+col+'" transform="rotate(-90 50 50)">'+ti+'</circle>';
  else out+='<circle cx="50" cy="50" r="44" style="stroke:'+col+'" stroke-dasharray="'+Math.max(.01,len-CAP-GAP).toFixed(2)+' '+C.toFixed(2)+'" stroke-dashoffset="'+(-(a+(CAP+GAP)/2)).toFixed(2)+'" transform="rotate(-90 50 50)">'+ti+'</circle>';
  a+=len});
 return'<svg class="donut" viewBox="0 0 100 100" role="img" aria-label="Répartition">'+out+'</svg>'}
/* camembert issu d'une ancienne série de parts (%) : on complète à 100 % quand le total est inférieur */
function sPie(s){
 if(!s||!s.items||!s.items.length||s.su!=="%")return null;
 var tot=s.items.reduce(function(a,i){return a+i.v},0);if(tot>100.5)return null;
 var items=s.items.map(function(i){return{n:i.n,v:i.v,ap:i.ap,min:i.min}});
 if(tot<99.5)items.push({n:"Autres (calculé)",v:Math.round((100-tot)*10)/10});
 return{t:s.t,m:"Part du marché",items:items,as_of:s.as_of,src:s.src,u:s.u,note:s.note||""}}
function mcol(h,sm,body,sf,cls){return'<div class="mc'+(cls?' '+cls:'')+'"><h4>'+h+'</h4><div class="sm">'+sm+'</div><div class="mb">'+body+'</div><div class="sf">'+sf+'</div></div>'}
function noViz(){return mcol("","",'<div class="none">Aucune visualisation disponible</div>',"")}
function piePanel(p){
 if(!p||!p.items||!p.items.length)return noViz();
 var tot=p.items.reduce(function(a,i){return a+i.v},0);
 var leg=p.items.map(function(it,i){var pc=Math.round(it.v/tot*1000)/10;return'<li><i style="background:'+SH(it.n,i)+'"></i><span>'+esc(it.n)+'</span><b>'+(it.min?'> ':(it.ap?'≈ ':''))+fmtPct(fmt(pc))+'</b></li>'}).join("");
 return mcol(esc(p.t),esc(p.m),'<div class="pie">'+donut2(p.items)+'<ul class="pleg">'+leg+'</ul></div>','<a href="'+esc(p.u)+'" target="_blank" rel="noopener">'+esc(p.src)+' ↗</a> · '+esc(p.as_of))}
function lineChart(d){
 var W=340,H=206,pl=36,pr=36,pt=34,pb=34,n=d.pts.length,mx=0;d.pts.forEach(function(p){mx=Math.max(mx,p.v)});mx*=1.12;
 function X(i){return n===1?W/2:pl+(W-pl-pr)*i/(n-1)}function Y(v){return pt+(H-pt-pb)*(1-v/mx)}
 var C='var(--c1)',g='<line x1="'+pl+'" y1="'+(H-pb)+'" x2="'+(W-pr)+'" y2="'+(H-pb)+'" class="gl2"/><line x1="'+pl+'" y1="'+pt+'" x2="'+(W-pr)+'" y2="'+pt+'" class="gl"/>';
 if(d.bars){var bw=Math.min(84,(W-pl-pr)/n*.5);d.pts.forEach(function(p,i){var x=n===1?W/2:pl+(W-pl-pr)*(i+.5)/n,y=Y(p.v);g+='<rect x="'+(x-bw/2).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+(H-pb-y).toFixed(1)+'" rx="4" style="fill:'+(i||d.same?C:'var(--cg)')+'"/><text class="vl" x="'+x.toFixed(1)+'" y="'+(y-8).toFixed(1)+'" text-anchor="middle">'+esc(p.l||fmt(p.v))+'</text><text class="ax" x="'+x.toFixed(1)+'" y="'+(H-pb+19)+'" text-anchor="middle">'+esc(p.x)+'</text>'});return'<svg class="lc ln" viewBox="0 0 '+W+' '+H+'">'+g+'</svg>'}
 if(d.ref){var ry=Y(d.ref.v).toFixed(1);g+='<line x1="'+pl+'" y1="'+ry+'" x2="'+(W-pr)+'" y2="'+ry+'" class="rf"/><text class="ax rl" x="'+pl+'" y="'+(ry-6)+'" text-anchor="start">'+esc(d.ref.l)+'</text>'}
 for(var i=0;i<n-1;i++){var a=d.pts[i],b=d.pts[i+1],dash=(b.proj||b.calc||a.calc)?' stroke-dasharray="5 4"':'';g+='<line x1="'+X(i)+'" y1="'+Y(a.v)+'" x2="'+X(i+1)+'" y2="'+Y(b.v)+'" style="stroke:'+C+'" stroke-width="2"'+dash+'/>'}
 d.pts.forEach(function(p,i){var hollow=p.calc||p.proj,an=i===0&&n>2?"start":(i===n-1&&n>2?"end":"middle");g+='<circle cx="'+X(i)+'" cy="'+Y(p.v)+'" r="4.2" style="fill:'+(hollow?'#fff':C)+';stroke:'+C+'" stroke-width="2"/><text class="vl" x="'+X(i)+'" y="'+(Y(p.v)-11)+'" text-anchor="middle">'+(p.min&&!p.l?'> ':'')+esc(p.l||fmt(p.v))+'</text><text class="ax" x="'+X(i)+'" y="'+(H-pb+19)+'" text-anchor="'+an+'">'+esc(p.x)+'</text>'});
 return'<svg class="lc ln" viewBox="0 0 '+W+' '+H+'">'+g+'</svg>'}
function revChart(c){
 /* même gabarit que les courbes de la page Marché : 340 × 196, grille légère, 5 repères, points seulement si peu nombreux */
 var W=340,H=196,L=40,R=10,T=10,B=24,n=c.x.length,mx=0;
 c.ser.forEach(function(s){s.v.forEach(function(v){if(v!=null&&v>mx)mx=v})});mx=nice(mx*1.04);
 function X(i){return L+(W-L-R)*i/(n-1)}function Y(v){return T+(H-T-B)*(1-v/mx)}
 var g='';
 var NT=2;[5,4,3,2].some(function(q){var r=mx/q*10;if(Math.abs(r-Math.round(r))<1e-6){NT=q;return true}});
 for(var kk=0;kk<=NT;kk++){var k=kk/NT;var yy=Y(mx*k).toFixed(1);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" class="gl"/><text x="'+(L-5)+'" y="'+(+yy+3)+'" text-anchor="end" class="ax">'+fv(mx*k)+'</text>'}
 var every=n>6?2:1;
 c.x.forEach(function(x,i){if((n-1-i)%every)return;var xx=X(i).toFixed(1);g+='<line x1="'+xx+'" x2="'+xx+'" y1="'+(H-B)+'" y2="'+(H-B+3)+'" class="gl2"/><text x="'+xx+'" y="'+(H-6)+'" text-anchor="'+(i===n-1?'end':(i===0?'start':'middle'))+'" class="ax">'+esc(x)+'</text>'});
 c.ser.forEach(function(s,i){
  var col=SH(s.n,i),d="",pen=false;s.v.forEach(function(v,k){if(v==null){pen=false;return}d+=(pen?'L':'M')+X(k).toFixed(1)+' '+Y(v).toFixed(1);pen=true});
  g+='<path d="'+d+'" fill="none" style="stroke:'+col+'" stroke-width="1.7" stroke-linejoin="round"'+(s.dash?' stroke-dasharray="6 3"':'')+'/>';
  var li=s.v.length-1;while(li>0&&s.v[li]==null)li--;s.v.forEach(function(v,k){if(v==null)return;var hol=(s.hol||[]).indexOf(k)>=0,last=k===li;if(n>12&&!last)return;g+='<circle cx="'+X(k).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="'+(last?2.8:2)+'" style="'+(hol?'fill:#fff;stroke:'+col+';stroke-width:1.4':'fill:'+col)+'"><title>'+esc(s.n+" · "+c.x[k]+" : "+fv(v)+(s.eur?" Md€":" Md$")+(hol?" (calculé)":""))+'</title></circle>'})});
 var leg=c.ser.map(function(s,i){
  var ix=s.v.length-1;while(ix>0&&s.v[ix]==null)ix--;var a=s.v[ix],b=s.v[ix-4],hl=s.hol||[],gr=(b>0&&!(s.interp&&(hl.indexOf(ix)>=0||hl.indexOf(ix-4)>=0)))?Math.round((a/b-1)*100):null;
  return'<li><svg width="22" height="8" viewBox="0 0 22 8" aria-hidden="true"><path d="M0 4H22" style="stroke:'+SH(s.n,i)+'" stroke-width="2"'+(s.dash?' stroke-dasharray="6 4"':'')+' fill="none"/></svg><span>'+esc(s.n)+'</span><b>'+fv(a)+(s.eur?' Md€':' Md$')+'</b>'+(gr==null?'<em class="dl"></em>':'<em class="dl '+(gr>=0?'up':'dn')+'" title="Variation sur un an">'+(gr>=0?'▲ ':'▼ ')+Math.abs(gr)+' %</em>')+'</li>'}).join("");
 return'<svg class="lc" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Chiffre d\'affaires par trimestre">'+g+'</svg><ul class="cleg">'+leg+'</ul>'}
function qIdx(l){var m=/^T([1-4]) (\d\d)$/.exec(l||"");return m?(2000+ +m[2])*4+(+m[1]-1):null}
function qLab(i){return"T"+(i%4+1)+" "+String(Math.floor(i/4)).slice(2)}
function dueQ(lag){var n=Date.now(),y0=new Date().getUTCFullYear(),b=null;for(var y=y0-1;y<=y0;y++)for(var q=1;q<=4;q++)if(Date.UTC(y,q*3,0)+lag*864e5<=n){var i=y*4+q-1;if(b==null||i>b)b=i}return b}
function staleTag(ch){var l=qIdx(ch.x[ch.x.length-1]),d=dueQ(ch.lag||50);return(l!=null&&d!=null&&l<d)?' · <span class="stl"><span>À actualiser</span> : '+qLab(d)+'</span>':''}
function chartPanel(ch,rv){
 if(ch)return mcol(esc(ch.t),esc(ch.u),revChart(ch),'<span>'+esc(ch.as_of)+'</span>'+staleTag(ch));
 if(rv&&rv.pts&&rv.pts.length)return mcol(esc(rv.t),esc(rv.u),lineChart(rv),'<a href="'+esc(rv.url)+'" target="_blank" rel="noopener">'+esc(rv.src)+' ↗</a> · '+esc(rv.as_of));
 return noViz()}
function ringHtml(t,c){
 var R=42,C=2*Math.PI*R;
 return'<svg class="ring '+c+'" viewBox="0 0 120 120" role="img" aria-label="Tension '+t+' sur 10"><circle cx="60" cy="60" r="'+R+'" class="bg"/><circle cx="60" cy="60" r="'+R+'" class="fg" stroke-dasharray="'+(C*t/10).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 60 60)"/><text x="60" y="64" text-anchor="middle" class="rn">'+t+'</text><text x="60" y="82" text-anchor="middle" class="rd">/10</text></svg>'}
function dshort(d){var t=new Date(d+"T12:00:00Z");return isNaN(t)?d:t.toLocaleDateString(LANG==="en"?"en-GB":"fr-FR",{day:"numeric",month:"short",timeZone:"UTC"})}
/* progression de la tension : écart entre les deux dernières mesures datées (data/tension-history.json), sur la même ligne que la légende de la courbe */
function tensDelta(part,t,c){
 var h=(THIST[part]||[]).slice().sort(function(a,b){return a[0]<b[0]?-1:1}),last=h[h.length-1],prev=h[h.length-2],txt,cl="",tip="Évolution de la tension depuis la mesure précédente";
 if(!last)return"";
 if(!prev)txt='<em class="dl" title="'+tip+'">Première mesure · '+dshort(last[0])+'</em>';
 else{var d=last[1]-prev[1];cl=d>0?" dn":(d<0?" up":"");/* plus de tension = mauvais signal : rouge */
  txt='<em class="dl'+cl+'" title="'+tip+'">'+(d>0?"▲ +"+d:(d<0?"▼ −"+Math.abs(d):"= stable"))+' · vs '+dshort(prev[0])+'</em>'}
 return'<ul class="cleg tdl"><li><i style="background:var(--tc)"></i><span>Tension</span><b>'+last[1]+'/10</b>'+txt+'</li></ul>'}
function confHtml(ti){
 if(!ti.conf)return"";
 var lab=LANG==="en"?"Confidence: "+CONF[ti.conf]:"Confiance "+ti.conf,k=ti.conf==="élevée"?"hi":(ti.conf==="moyenne"?"mid":"lo");
 return'<span class="tconf '+k+'" title="'+esc(tx("Niveau de fiabilité de la note : nombre de faits datés, sources indépendantes, fraîcheur, cohérence entre les faits","Reliability of the score: number of dated facts, independent sources, freshness, consistency between facts"))+'">'+esc(lab)+'</span>'+(ti.easing?'<span class="tconf ease" title="'+esc(tx("Au moins un fait daté et sourcé détend la contrainte (réutilisation réussie, autorisation accordée), sans que le prix ait encore baissé en proportion","At least one dated, sourced fact eases the constraint (successful reuse, authorization granted), without the price having fallen accordingly"))+'">▼ '+esc(tx("Se détend","Easing"))+'</span>':"")+(ti.stale?'<span class="tconf lo">'+esc(tx("À actualiser","Needs updating"))+'</span>':"")}
function tensPanel(ti,part){
 if(!ti)return noViz();
 if(ti.t==null)return mcol("Tension",ti.lab?"Pas mesurable aujourd'hui":"Pas encore mesurable",'<div class="tr0"><div class="tl"><b class="tv em">'+esc(ti.lab||"Émergent")+'</b></div></div>','<span class="why1">'+ti.why+'</span>',"tcol");
 var c=cls(ti.t);
 return mcol("Tension","Niveau de 0 à 10",'<div class="tr0">'+ringHtml(ti.t,c)+'<div class="tl"><b class="tv">'+tlab(ti.t)+'</b>'+confHtml(ti)+'</div></div>'+tensDelta(part,ti.t,c),'<span class="why1">'+ti.why+'</span>',"tcol "+c)}
function notesHtml(f,pie,ch,rv,ti){
 var h="";
 if(pie){h+='<div class="nb"><div class="st">Camembert</div>'+(pie.note?'<p>'+esc(pie.note)+'</p>':'')+'<div class="src">'+esc(pie.as_of)+' · <a href="'+esc(pie.u)+'" target="_blank" rel="noopener">'+esc(pie.src)+' ↗</a></div></div>'}
 else if(f&&f.pieNote)h+='<div class="nb"><div class="st">Camembert</div><p>'+esc(f.pieNote)+'</p></div>';
 if(ch){
  var pl=(ch.proj||[]).concat(ch.oth||[]).map(function(x){return'<li><b>'+esc(x.v)+'</b> · '+esc(x.l)+' · '+esc(x.as_of)+' · <a href="'+esc(x.u)+'" target="_blank" rel="noopener">'+esc(x.src)+' ↗</a></li>'}).join("");
  h+='<div class="nb"><div class="st">Chiffre d\'affaires</div><p>'+esc(ch.note||"")+'</p><div class="src">'+esc(ch.as_of)+' · '+ch.srcs.map(function(x){return'<a href="'+esc(x[1])+'" target="_blank" rel="noopener">'+esc(x[0])+' ↗</a>'}).join(" · ")+'</div>'+(pl?'<ul class="pl">'+pl+'</ul>':'')+'</div>'}
 else if(rv&&rv.pts&&rv.pts.length&&rv.note)h+='<div class="nb"><div class="st">Chiffre d\'affaires</div><p>'+esc(rv.note)+'</p></div>';
 if(ti){h+='<div class="nb"><div class="st">Tension</div><p>'+ti.why+'</p>'+evRows(ti.ev||[])+(ti.links||[]).map(function(x){return'<div class="src"><a href="'+esc(x.u)+'" target="_blank" rel="noopener">'+esc(x.t)+' ↗</a></div>'}).join("")+'<div class="src">'+esc(ti.basis)+'</div>'+(ti.rule?'<div class="rule">'+esc(ti.rule)+'</div>':'')+'</div>'}
 return h?'<details class="why"><summary>Sources, méthode et limites</summary>'+h+'</details>':""}
function evRows(a){return a.map(function(f){return'<div class="ev"><div class="v">'+esc(f.v)+'</div><div>'+esc(f.l)+'<div class="src">'+esc(f.as_of)+' · <a href="'+esc(f.u)+'" target="_blank" rel="noopener">'+esc(f.src)+' ↗</a></div></div></div>'}).join("")}
/* ---------- actualités du composant (watchlist, hors trading) : data/watch.json ; même forme que le fil Actualités ---------- */
var NSHOW=6,nwOpen={};
var CLABEL={US:"États-Unis",CN:"Chine",EU:"Europe",GULF:"Golfe",JP:"Japon",KR:"Corée du Sud",TW:"Taïwan",IN:"Inde",OTHER:"Autres",UK:"Royaume-Uni"};
var CATS={modeles:"Modèles",puces:"Puces",energie:"Énergie",capex:"Finance",politique:"Politique",regul:"Régulation",adoption:"Adoption",recherche:"Recherche"};
var CONFL={haute:"Source primaire",moyenne:"Presse",faible:"Non vérifié"};
function tx(fr,en){return LANG==="en"?en:fr}
function sp(x){return x?'<span>'+esc(x)+'</span>':''}
function dStage(){var b=sel.block||(sel.part&&PARTS[sel.part]&&PARTS[sel.part].b);var id=DSTAGE[b];return(DSTG||[]).filter(function(st){return st.id===id})[0]||null}
function dItem(x){return{id:x.id,ts:x.ts,title:x.title_fr||x.title,title_en:x.title_en||x.orig,summary:x.summary,summary_en:x.summary_en,country:x.country,url:x.url,source:x.source,conf:x.confidence,cat:x.category,lay:x.layer,imp:x.importance||1}}
function nwParts(){return sel.part?[sel.part]:(sel.block?Object.keys(PARTS).filter(function(p){return PARTS[p].b===sel.block}):[])}
function nwGroups(){
 if(!WT||!WT.groups)return[];var ps=nwParts();
 return Object.keys(WT.groups).filter(function(g){return WT.groups[g].parts.some(function(p){return ps.indexOf(p)>=0})})}
function nwFollowed(gs){
 var seen={},key=[],em=[];
 gs.forEach(function(g){WT.groups[g].cos.forEach(function(c){if(seen[c.n])return;seen[c.n]=1;(c.k==="k"?key:em).push(c.n)})});
 return{key:key,em:em}}
function nwLink(u){u=u||"";if(/^https:\/\/news\.google\.com\/(rss\/)?(articles|read)\//.test(u))return"/go?u="+encodeURIComponent(u);return /^https?:\/\//.test(u)?u:"#"}
function nwLoc(){return LANG==="en"?"en-GB":"fr-FR"}
function nwDay(ts){return new Date(ts).toLocaleDateString(nwLoc(),{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
function nwDayKey(ts){return new Date(ts).toLocaleDateString("sv-SE")}
function nwTime(ts){return new Date(ts).toLocaleTimeString(nwLoc(),{hour:"2-digit",minute:"2-digit"})}
function nwImp(n){return'<span class="imp" title="Importance '+n+'/3">'+[1,2,3].map(function(i){return'<i class="'+(i<=n?'f':'')+'"></i>'}).join("")+'</span>'}
function nwRow(x){
 var c=x.conf||"moyenne",pick=function(k){return LANG==="en"?(x[k+"_en"]||x[k]):x[k]},o=nwOpen[x.id]?" open":"",im=x.imp||1;
 return'<div class="row i'+im+o+'" data-nid="'+esc(x.id)+'"><span class="time">'+esc(nwTime(x.ts))+'</span><span class="tag">'+esc(CLABEL[x.country]||x.country||"")+'</span>'+
  '<a class="ttl" href="'+esc(nwLink(x.url))+'" target="_blank" rel="noopener">'+esc(pick("title"))+'</a>'+
  '<span class="rsrc">'+esc(x.source)+'<i class="cd '+esc(c)+'" title="'+esc(CONFL[c]||c)+'"></i></span>'+
  '<button class="rtog" type="button" data-nt="'+esc(x.id)+'" aria-label="Afficher le résumé"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></button>'+
  '<div class="sum"><p>'+(x.summary?esc(pick("summary")):'Résumé indisponible : ouvrez l\'article.')+'</p><div class="meta">'+(x.cat?'<span class="cat">'+esc(CATS[x.cat]||x.cat)+'</span>':'')+(x.lay?'<span>'+esc(x.lay)+'</span>':'')+nwImp(im)+'<span class="conf '+esc(c)+'"><i></i>'+esc(CONFL[c]||c)+'</span><a href="'+esc(nwLink(x.url))+'" target="_blank" rel="noopener">Lire sur '+esc(x.source)+' ↗</a></div></div></div>'}
function nwItems(){
 if(DOM){var st=dStage();if(!st)return[];return st.ids.map(function(i){return FEEDI[i]}).filter(Boolean).map(dItem).sort(function(a,b){return b.ts.localeCompare(a.ts)})}
 if(!WT||!WT.items)return[];var gs=nwGroups();if(!gs.length)return[];
 return WT.items.filter(function(x){return x.g.some(function(g){return gs.indexOf(g)>=0})}).sort(function(a,b){return b.ts.localeCompare(a.ts)})}
var nwLimit=NSHOW;
function newsHtml(){
 var gs=DOM?[]:nwGroups(),its=nwItems(),F=gs.length?nwFollowed(gs):{key:[],em:[]};
 if(DOM){var dst=dStage();if(dst){var sn={};dst.subs.forEach(function(sb){sb.cos.forEach(function(c){if(!sn[c.n]){sn[c.n]=1;F.key.push(c.n)}})})}}
 var shown=its.slice(0,nwLimit),cnt={};its.forEach(function(x){var d=nwDayKey(x.ts);cnt[d]=(cnt[d]||0)+1});
 var h="",day="";
 shown.forEach(function(x){var d=nwDayKey(x.ts);if(d!==day){day=d;h+='<div class="day">'+esc(nwDay(x.ts))+' <span>'+cnt[d]+' '+(cnt[d]>1?"articles":"article")+'</span></div>'}h+=nwRow(x)});
 if(its.length>shown.length){var r=its.length-shown.length;h+='<div class="nmw"><button class="btn nmore" type="button">'+tx("Voir "+Math.min(120,r)+" articles de plus ("+r+" restants)","Show "+Math.min(120,r)+" more articles ("+r+" remaining)")+'</button></div>'}
 if(!its.length)h='<div class="none2">'+(DOM?tx("Aucun article récent ne mentionne les entreprises suivies pour cet étage.","No recent article mentions the companies tracked for this stage."):tx("Aucune actualité récente sur les entreprises suivies pour ce composant.","No recent news on the companies tracked for this component."))+'</div>';
 var chips=function(a,c){return a.map(function(n){return'<span class="nco '+c+'">'+esc(n)+'</span>'}).join("")};
 var nm=DOM?"":gs.map(function(g){return WT.groups[g].name}).join(" · "),nm0=(PARTS[sel.part||BMK[sel.block]]||{}).n||nm;
 if(DOM){var bb=sel.block||(sel.part&&PARTS[sel.part]&&PARTS[sel.part].b);var bo=(CH.blocks||[]).filter(function(x){return x.id===bb})[0];if(bo)nm0=bo.name}
 return'<summary>'+(DOM?tx("Actualités de l'étage","Stage news"):tx("Actualités du composant","Component news"))+' <em>'+esc(nm0)+' · '+its.length+' '+(its.length>1?"articles":"article")+'</em></summary><div class="nwb">'+h+
  '<details class="wlst"><summary>'+tx("Entreprises suivies","Companies tracked")+' ('+(F.key.length+F.em.length)+')</summary><div class="wlb"><div class="wlr"><b>'+tx("Acteurs clés","Key players")+'</b>'+chips(F.key,"k")+'</div>'+
  (F.em.length?'<div class="wlr"><b>'+tx("Émergents","Emerging")+'</b>'+chips(F.em,"e")+'</div>':'')+'</div></details></div>'}
function paintNews(){var el=document.getElementById("nw");if(el){el.innerHTML=newsHtml();report()}}
document.addEventListener("click",function(e){
 var t=e.target.closest&&e.target.closest("#nw [data-nt]");
 if(t){var id=t.getAttribute("data-nt");nwOpen[id]=!nwOpen[id];t.closest(".row").classList.toggle("open",!!nwOpen[id]);report();return}
 if(e.target.closest&&e.target.closest("#nw .nmore")){nwLimit+=120;paintNews()}});
document.addEventListener("toggle",function(){report()},true);
window.ChainFrame.refresh=function(){duo()};
var HINT0='<p class="hint fnote">Schéma simplifié : nombre de racks, de piles HBM, de turbines et de liaisons illustratif, pas celui d\'un site ou d\'un produit précis. Les modèles tournent dans les datacenters ; ils sont dessinés à part pour montrer qui profite du calcul.</p>';
var HINT=CH.hint?'<p class="hint fnote">'+esc(CH.hint)+'</p>':HINT0;
function iaPanel(part){
 var a=CH.ia&&CH.ia[part];
 if(!a)return noViz();
 var sf=a.u?'<a href="'+esc(a.u)+'" target="_blank" rel="noopener">'+esc(a.src)+' ↗</a> · '+esc(a.as_of):'<span>Description générale, sans chiffre daté ni source unique</span>';
 return mcol("Rôle de l'IA","Ce qu'elle change ici",'<div class="iat"><p>'+esc(a.t)+'</p>'+(a.k?'<div class="iak"><b>'+esc(a.k[0])+'</b><span>'+esc(a.k[1])+'</span></div>':'')+'</div>',sf,"iacol")}
function stagePanel(bid){
 var b=(CH.blocks||[]).filter(function(x){return x.id===bid})[0];if(!b)return noViz();
 return mcol("Où ça coince","Étage : "+esc(b.name),'<div class="iat"><p>'+esc(b.goulot)+'</p><div class="iak"><b>'+tx("Repère","Landmark")+'</b><span>'+esc(b.key)+'</span></div></div>','<span>'+tx("Sources : liste « Où ça coince » sous le schéma","Sources: see the stage list below the diagram")+'</span>',"iacol")}
/* ---------- chiffres en direct de l'étage (data/espace-live.json) : lancements (Launch Library 2) et CA sur 12 mois déclaré à la SEC ---------- */
function lvDate(d){var t=new Date(d+"T12:00:00Z");return isNaN(t)?d:t.toLocaleDateString(LANG==="en"?"en-GB":"fr-FR",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})}
function lvMoney(v){var m=v/1e6;return m>=1000?(m/1000).toLocaleString(LANG==="en"?"en-GB":"fr-FR",{maximumFractionDigits:1})+" Md$":Math.round(m).toLocaleString(LANG==="en"?"en-GB":"fr-FR")+" M$"}
function liveHtml(key){
 if(!DOM||!LIVE||!key)return"";
 var h="",L=LIVE.launches;
 if(key==="launch"&&L&&L.years){
  var ys=Object.keys(L.years).sort().reverse(),names=["total"].concat(Object.keys(L.years[ys[0]]).filter(function(k){return k!=="total"&&k!=="through"}));
  h+='<p>'+ys.map(function(y){var r=L.years[y];return'<b>'+esc(y)+'</b> ('+tx("au ","to ")+esc(lvDate(r.through))+') : '+names.map(function(k){return(k==="total"?tx("total ","total "):esc(k)+" ")+'<b>'+r[k]+'</b>'}).join(" · ")}).join('<br>')+'</p>'+
   '<div class="src">'+tx("Tentatives de lancement orbital, réussies ou non","Orbital launch attempts, successful or not")+' · '+esc(lvDate((L.fetched_at||"").slice(0,10)))+' · <a href="'+esc(L.url)+'" target="_blank" rel="noopener">'+esc(L.source)+' ↗</a></div>'}
 var names2=(LIVE.fm&&LIVE.fm[key])||[],rows=[];
 names2.forEach(function(n){var c=((LIVE.sec||{}).companies||[]).filter(function(x){return x.name===n})[0],v=c&&c.revenue;if(v&&v.value>0)rows.push('<a href="'+esc(v.url)+'" target="_blank" rel="noopener">'+esc(n)+' '+lvMoney(v.value)+' ↗</a> <span>'+tx("au ","to ")+esc(lvDate(v.end))+'</span>')});
 if(rows.length)h+=(h?'<div style="margin-top:8px"></div>':'')+'<p>'+tx("Chiffre d'affaires sur 12 mois, déclaré à la SEC par les sociétés cotées de l'étage :","Trailing 12-month revenue filed with the SEC by the stage's listed companies:")+'</p><div class="src">'+rows.join("<br>")+'</div>';
 return h?'<div class="nb"><div class="st">'+tx("En direct","Live")+'</div>'+h+'</div>':""}
/* ---------- renvoi vers la page Marché : seulement quand une carte Marché porte vraiment sur cette fiche (chain.json › fmk) ---------- */
var ETN={compute:"Compute",modeles:"Modèles",adoption:"Adoption",financement:"Financement et revenus",perspectives:"Perspectives et risques"};
function marcheHtml(key){
 if(DOM||!key||!CH.fmk||!CH.fmk[key])return"";
 return'<div class="nb"><div class="st">'+tx("Voir aussi sur la page Marché","See also on the Market page")+'</div>'+CH.fmk[key].map(function(x){return'<p><a href="#" data-mk="'+esc(x.e)+'">'+esc(x.t)+' ↗</a> <span class="src">· '+esc(ETN[x.e]||x.e)+'</span></p>'}).join("")+'</div>'}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-mk]");if(a){e.preventDefault();try{parent.postMessage({goMarche:a.getAttribute("data-mk")},location.origin)}catch(x){}}});
function mkHtml(part){
 var P=PARTS[part],key=FMAP[part],f=key&&FM[key],m=MKT[part]||{},nm=f?f.name:P.n;
 var pie=f?f.pie:sPie(m.s),ch=f?(f.chart||null):null,rv=f?(f.rev||null):(m.d||null),ti=tensInfo(part);
 return'<div class="fmh"><span class="kicker">Fiche marché</span>'+(FMVIA[part]?'<span class="via">'+esc(FMVIA[part])+'</span>':'')+'</div>'+
  '<div class="g3">'+(DOM&&!pie?stagePanel(P.b):piePanel(pie))+chartPanel(ch,rv)+(CH.ia?iaPanel(part):tensPanel(ti,part))+'</div>'+HINT+
  liveHtml(key)+marcheHtml(key)+notesHtml(f,pie,ch,rv,ti)+'</section>'+((DOM?DSTG:WT)?'<section class="tile nwt"><details class="nwd" id="nw"'+(nwDetOpen?' open':'')+'>'+newsHtml()+'</details></section>':'')}
var nwDetOpen=false,lastPart=null;

function duo(){
 var F=document.getElementById("fc");
 var part=sel.part||(sel.block?BMK[sel.block]:null);
 if(!part||!PARTS[part]){
  F.innerHTML='<section class="tile"><div class="fe"><span class="kicker">Fiche composant</span><p>Cliquez un composant sur le schéma : son zoom, sa fiche technique, son marché et ses actualités s\'affichent ici.</p></div>'+HINT+'</section>';report();return}
 var old=document.getElementById("nw");
 if(part!==lastPart){nwDetOpen=false;nwLimit=NSHOW;nwOpen={}}else if(old)nwDetOpen=old.open;
 lastPart=part;
 var P=PARTS[part],b=BY[P.b],fam=PF[part],dt=DET[part]||[],mh=mini(part);
 var dp=(CH.dep&&CH.dep[part])||{n:[],f:[]};
 function depBlk(t,a,none){return'<div class="blk"><div class="st">'+t+'</div>'+(a.length?'<ul class="dl">'+a.map(function(x){var q=x[2]?null:PARTS[x[0]];return'<li>'+(q?'<button class="chip" data-pp="'+x[0]+'">'+esc(q.n)+(q.b!==P.b?'<b>'+esc(BY[q.b].name)+'</b>':'')+'</button>':'<span class="dx">'+esc(x[0])+'</span>')+'<span class="dw">'+esc(x[1])+'</span></li>'}).join("")+'</ul>':'<span class="src">'+none+'</span>')+'</div>'}
 var det=dt.length?'<div class="det">'+dt.map(function(r){return'<div><i style="background:#0071E3"></i><p><b>'+esc(r[1])+'</b> <span>'+esc(r[2])+'</span></p></div>'}).join("")+'</div>':(mh?'<div class="det"><div><i style="background:#0071E3"></i><p><span>'+esc(P.r)+'</span></p></div></div>':'');
 var left='<div class="fzl"><span class="kicker">Zoom sur le composant</span>'+(mh?'<div class="mini">'+mh+'</div><p class="mlg"><i class="mk1" style="background:#0071E3"></i>Coloré : le composant <i class="mk2"></i>Gris : son environnement direct</p>':'<p class="big">'+esc(P.r)+'</p>')+det+'</div>';
 var right='<div class="fzr"><span class="kicker">Fiche technique</span><div class="ft">'+
  '<div class="blk"><div class="st">Ce que c\'est</div><p>'+esc(P.r)+'</p></div>'+
  '<div class="blk"><div class="st">'+esc(CH.lab||"À quoi ça sert dans l'infrastructure")+'</div><p>'+esc(b.why)+'</p></div>'+
  depBlk(tx("Dépend de","Depends on"),dp.n,tx("Rien en amont dans ce schéma.","Nothing upstream in this diagram."))+
  depBlk(tx("Alimente","Feeds"),dp.f,tx("Dernier maillon du schéma.","Last link in the diagram."))+'</div></div>';
 F.innerHTML='<section class="tile"><div class="fhd"><span class="eb">Composant sélectionné</span><h3>'+esc(P.n)+'</h3><p class="fl2">'+esc(cap(P.c))+' · '+esc(b.name)+'</p></div><div class="fz">'+left+right+'</div>'+mkHtml(part);
 var nw=document.getElementById("nw");if(nw)nw.setAttribute("data-part",part);
 centerMini(F.querySelector(".mini"));report();
}
function centerMini(box){
 if(!box)return;var mw=box.querySelector(".mw"),sp=box.querySelector(".spin");if(!mw||!sp)return;
 if(box._mr){cancelAnimationFrame(box._mr);box._mr=0}
 var S=parseFloat(mw.getAttribute("data-sc"))||1,els=sp.querySelectorAll(".bx i,.fl"),STEP=10,N=360/STEP;
 sp.style.animation="none";
 function bbAt(a){sp.style.transform="rotateZ("+a+"deg)";var u=null;for(var i=0;i<els.length;i++){var r=els[i].getBoundingClientRect();if(!r.width&&!r.height)continue;if(!u)u={l:r.left,t:r.top,r:r.right,b:r.bottom};else{u.l=Math.min(u.l,r.left);u.t=Math.min(u.t,r.top);u.r=Math.max(u.r,r.right);u.b=Math.max(u.b,r.bottom)}}return u}
 function all(){var u=null;for(var k=0;k<N;k++){var q=bbAt(k*STEP);if(!q)return null;if(!u)u=q;else{u.l=Math.min(u.l,q.l);u.t=Math.min(u.t,q.t);u.r=Math.max(u.r,q.r);u.b=Math.max(u.b,q.b)}}return u}
 var bb=box.getBoundingClientRect();
 mw.style.transform="rotateX(58deg) scale("+S+")";
 var u=all();if(!u){sp.style.transform="";sp.style.animation="";return}
 var k=Math.min(bb.width*.74/(u.r-u.l),bb.height*.8/(u.b-u.t));S=Math.max(.3,Math.min(S*k,S*6,14));
 mw.style.transform="rotateX(58deg) scale("+S+")";
 /* rotation simple autour d'un axe fixe : le cadrage est calculé une fois sur toutes les orientations, la maquette ne glisse plus pendant qu'elle tourne */
 var uu=all()||u,T0={x:bb.left+bb.width/2-(uu.l+uu.r)/2,y:bb.top+bb.height/2-(uu.t+uu.b)/2};
 var a0=-35,last=performance.now(),paused=false;
 box.onmouseenter=function(){paused=true};box.onmouseleave=function(){paused=false};
 function frame(now){
  if(!box.isConnected){box._mr=0;return}
  if(!paused)a0=(a0+Math.max(0,Math.min(100,now-last))*360/22000)%360;last=now;
  sp.style.transform="rotateZ("+a0.toFixed(2)+"deg)";
  mw.style.transform="translate("+T0.x.toFixed(1)+"px,"+T0.y.toFixed(1)+"px) rotateX(58deg) scale("+S+")";
  box._mr=requestAnimationFrame(frame)}
 frame(performance.now());
}
window.addEventListener("resize",function(){var m=document.querySelector("#fc .mini");if(m)centerMini(m)});

window.ChainFrame.level=function(id){for(var q=0;q<LV.length;q++)if(LV[q].id===id){go(q);return}};
window.ChainFrame.select=function(p){if(!PARTS[p])return;var lv=[];LV.forEach(function(v,i){if(v.L.some(function(l){return l[0]===p}))lv.push(i)});if(lv.length&&lv.indexOf(cur)<0)go(nearest(lv));pick(p,null)};
init();setGap(0);
if(qs.get("sel"))window.ChainFrame.select(qs.get("sel"));
/* mode « zoom seul » (accueil) : n'affiche que la maquette d'un composant tiré au hasard et renvoie ses données à la page */
if(qs.get("mini")){(function(){
 var q=qs.get("mini"),ok=Object.keys(PARTS).filter(function(k){return mini(k)&&tensInfo(k)&&tensInfo(k).t!=null});
 var p=ok.indexOf(q)>=0?q:ok[Math.floor(Math.random()*ok.length)];if(!p)return;
 var P=PARTS[p],b=BY[P.b],ti=tensInfo(p),box=document.createElement("div");
 document.documentElement.classList.add("mmode");box.className="mini";box.innerHTML=mini(p);document.body.appendChild(box);
 setTimeout(function(){centerMini(box)},60);window.addEventListener("resize",function(){centerMini(box)});
 try{parent.postMessage({miniPart:{part:p,n:P.n,r:P.r,why:b.why,block:b.id,bname:b.name,layer:b.layer,t:ti.t,lab:tlab(ti.t)}},location.origin)}catch(e){}
})()}
}
})();
