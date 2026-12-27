/* Chaîne de valeur de l'Espace : même moteur que « Du campus à la puce » (chain.js), autres scènes.
   chain.js l'appelle avec ses outils de dessin (box, flat, G, dc, Z) quand la page est ouverte avec ?d=espace.
   Les données (pièces, fiches, chiffres sourcés) sont dans data/chain-espace.json. */
window.CHAIN_SPACE=function(H){
var box=H.box,G=H.G;
function R(v){return Math.round(v)}
/* satellite générique : corps, deux ailes solaires, antenne ; s = échelle */
function sat(p,x,y,z,s,o){
 o=o||{};var g=o.ghost?"ghost":"",h="";
 h+=box({f:"asm",c:g,p:p,x:R(x-14*s),y:R(y-10*s),w:R(28*s),h:R(20*s),d:R(22*s),b:z});
 if(!o.nopanel){
  h+=box({f:"en",c:"solar "+g,p:p,x:R(x-14*s-64*s),y:R(y-18*s),w:R(60*s),h:R(36*s),d:2,b:z+R(9*s)});
  h+=box({f:"en",c:"solar "+g,p:p,x:R(x+14*s+4*s),y:R(y-18*s),w:R(60*s),h:R(36*s),d:2,b:z+R(9*s)});
 }
 if(!o.ghost)h+=box({f:"op",p:p,x:R(x-4*s),y:R(y-4*s),w:R(8*s),h:R(8*s),d:R(8*s),b:z+R(22*s)});
 return h;
}
function dish(p,x,y,s,f){
 return box({f:"asm",p:p,x:R(x-5*s),y:R(y-5*s),w:R(10*s),h:R(10*s),d:R(34*s),b:1})+
        box({f:f||"op",p:p,x:R(x-24*s),y:R(y-24*s),w:R(48*s),h:R(48*s),d:R(5*s),b:R(34*s)});
}
function earth(x,y,w,h){return box({c:"earth",p:"ground",x:x,y:y,w:w,h:h,d:18,b:0})}
/* ---------- 1 · Accès à l'orbite ---------- */
function buildAcces(){
 var h=G("ground");
 /* dalle et tour du pas de tir */
 h+=box({f:"bld",p:"pad",x:-140,y:-140,w:280,h:280,d:10,b:0});
 h+=box({f:"bld",p:"pad",x:96,y:-15,w:30,h:30,d:330,b:10});
 h+=box({f:"bld",p:"pad",x:34,y:-5,w:64,h:10,d:10,b:250});
 h+=box({f:"bld",p:"pad",x:-104,y:-104,w:16,h:16,d:90,b:10});
 /* fusée : moteurs, booster, étage supérieur, coiffe */
 [-15,0,15].forEach(function(o){h+=box({f:"cool",p:"eng",x:o-6,y:-6,w:12,h:12,d:26,b:10})});
 h+=box({f:"asm",p:"boost",x:-23,y:-23,w:46,h:46,d:230,b:36});
 h+=box({f:"calc",p:"boost",x:-23,y:-23,w:46,h:46,d:6,b:266});
 h+=box({f:"asm",p:"up",x:-20,y:-20,w:40,h:40,d:120,b:272});
 h+=box({f:"calc",p:"fair",x:-20,y:-20,w:40,h:40,d:62,b:392});
 h+=box({f:"calc",p:"fair",x:-20,y:-20,w:40,h:40,d:4.6,b:454.0});
 h+=box({f:"calc",p:"fair",x:-20,y:-20,w:40,h:40,d:4.6,b:458.0});
 h+=box({f:"calc",p:"fair",x:-19,y:-19,w:39,h:39,d:4.6,b:462.0});
 h+=box({f:"calc",p:"fair",x:-19,y:-19,w:38,h:38,d:4.6,b:466.0});
 h+=box({f:"calc",p:"fair",x:-18,y:-18,w:37,h:37,d:4.6,b:470.0});
 h+=box({f:"calc",p:"fair",x:-18,y:-18,w:36,h:36,d:4.6,b:474.0});
 h+=box({f:"calc",p:"fair",x:-17,y:-17,w:35,h:35,d:4.6,b:478.0});
 h+=box({f:"calc",p:"fair",x:-17,y:-17,w:34,h:34,d:4.6,b:482.0});
 h+=box({f:"calc",p:"fair",x:-16,y:-16,w:32,h:32,d:4.6,b:486.0});
 h+=box({f:"calc",p:"fair",x:-15,y:-15,w:30,h:30,d:4.6,b:490.0});
 h+=box({f:"calc",p:"fair",x:-14,y:-14,w:28,h:28,d:4.6,b:494.0});
 h+=box({f:"calc",p:"fair",x:-13,y:-13,w:26,h:26,d:4.6,b:498.0});
 h+=box({f:"calc",p:"fair",x:-11,y:-11,w:23,h:23,d:4.6,b:502.0});
 h+=box({f:"calc",p:"fair",x:-10,y:-10,w:20,h:20,d:4.6,b:506.0});
 h+=box({f:"calc",p:"fair",x:-7,y:-7,w:15,h:15,d:4.6,b:510.0});
 h+=box({f:"calc",p:"fair",x:-4,y:-4,w:9,h:9,d:4.6,b:514.0});
 h+=box({f:"calc",p:"fair",x:-3,y:-3,w:6,h:6,d:8,b:502});
 /* zone d'atterrissage et booster posé */
 h+=box({f:"bld",p:"land",x:240,y:-120,w:220,h:220,d:8,b:0});
 h+=box({f:"asm",p:"land",x:336,y:-18,w:36,h:36,d:190,b:8});
 [[-26,-26],[18,-26],[-26,18],[18,18]].forEach(function(o){h+=box({f:"calc",p:"land",x:354+o[0],y:o[1],w:8,h:8,d:30,b:8})});
 /* petit lanceur */
 h+=box({f:"bld",p:"small",x:-440,y:-70,w:120,h:120,d:8,b:0});
 h+=box({f:"asm",p:"small",x:-392,y:-14,w:24,h:24,d:120,b:8});
 h+=box({f:"calc",p:"small",x:-392,y:-14,w:24,h:24,d:4.2,b:128.0});
 h+=box({f:"calc",p:"small",x:-391,y:-13,w:23,h:23,d:4.2,b:131.6});
 h+=box({f:"calc",p:"small",x:-391,y:-13,w:23,h:23,d:4.2,b:135.2});
 h+=box({f:"calc",p:"small",x:-391,y:-13,w:22,h:22,d:4.2,b:138.8});
 h+=box({f:"calc",p:"small",x:-390,y:-12,w:20,h:20,d:4.2,b:142.4});
 h+=box({f:"calc",p:"small",x:-389,y:-11,w:19,h:19,d:4.2,b:146.0});
 h+=box({f:"calc",p:"small",x:-388,y:-10,w:17,h:17,d:4.2,b:149.6});
 h+=box({f:"calc",p:"small",x:-387,y:-9,w:15,h:15,d:4.2,b:153.2});
 h+=box({f:"calc",p:"small",x:-385,y:-7,w:11,h:11,d:4.2,b:156.8});
 h+=box({f:"calc",p:"small",x:-383,y:-5,w:7,h:7,d:4.2,b:160.4});
 return h;
}
var ACC_L=[["small",[-380,-2,70,0],0],["pad",[110,0,150,0],0],["eng",[0,0,22,0],0],["boost",[0,23,150,0],1],["up",[0,20,330,0],1],["fair",[0,0,430,0],1],["land",[354,20,100,0],1]];
/* ---------- 2 · Connectivité ---------- */
function buildConnect(){
 var h=G("ground space");
 h+=earth(-440,-250,880,520);
 [-175,0,175].forEach(function(y){h+=sat("sat1",-150,y,230,1.6,{})});
 for(var yy=30;yy<150;yy+=30){h+=box({f:"op",c:"fib",p:"isl",x:-152,y:yy,w:4,h:16,d:4,b:244});h+=box({f:"op",c:"fib",p:"isl",x:-152,y:-yy-16,w:4,h:16,d:4,b:244})}
 /* faisceau vers le terminal du client */
 h+=box({f:"op",c:"ghost",p:"ground",x:-176,y:36,w:52,h:44,d:210,b:20});
 /* station passerelle */
 h+=dish("gw",-340,-110,1.9,"op");
 h+=box({f:"bld",p:"gw",x:-390,y:-70,w:60,h:40,d:22,b:18});
 /* terminaux chez les clients */
 [[-190,44],[-120,96],[-230,110]].forEach(function(o){h+=box({f:"bld",p:"ut",x:o[0],y:o[1],w:42,h:32,d:24,b:18});h+=box({f:"op",p:"ut",x:o[0]+12,y:o[1]+9,w:18,h:18,d:7,b:42})});
 /* satellite direct-vers-mobile : grande antenne plane */
 h+=box({f:"asm",p:"d2d",x:170,y:-150,w:60,h:40,d:40,b:280});
 h+=box({f:"calc",p:"d2d",x:96,y:-215,w:210,h:150,d:3,b:324});
 h+=box({f:"en",c:"solar",p:"d2d",x:56,y:-142,w:106,h:24,d:2,b:290});
 h+=box({f:"en",c:"solar",p:"d2d",x:238,y:-142,w:106,h:24,d:2,b:290});
 h+=box({f:"op",c:"ghost",p:"ground",x:176,y:-140,w:48,h:44,d:260,b:20});
 h+=box({f:"use2",p:"d2d",x:192,y:-122,w:14,h:24,d:5,b:20});
 /* satellite géostationnaire, beaucoup plus haut */
 h+=sat("geo",250,140,480,1.8,{});
 h+=box({f:"calc",p:"geo",x:230,y:120,w:40,h:40,d:18,b:536});
 return h;
}
var CON_L=[["sat1",[-150,-175,260,0],0],["isl",[-152,100,252,0],0],["gw",[-340,-110,50,0],0],["ut",[-120,96,40,0],0],["d2d",[200,-150,320,0],1],["geo",[250,140,520,0],1]];
/* ---------- 3 · Observation de la Terre ---------- */
function buildObs(){
 var h=G("ground space");
 h+=earth(-440,-260,880,520);
 /* satellite optique : long tube */
 h+=sat("eo",-250,-110,290,1.7,{});
 h+=box({f:"calc",p:"eo",x:-272,y:-92,w:44,h:110,d:40,b:300});
 h+=box({f:"op",c:"ghost",p:"ground",x:-292,y:-130,w:92,h:42,d:270,b:20});
 /* satellite radar : grande antenne plane */
 h+=box({f:"asm",p:"sar",x:12,y:14,w:56,h:40,d:40,b:300});
 h+=box({f:"calc",p:"sar",x:-80,y:58,w:240,h:40,d:3,b:322});
 h+=box({f:"en",c:"solar",p:"sar",x:-90,y:20,w:96,h:24,d:2,b:310});
 h+=box({f:"en",c:"solar",p:"sar",x:74,y:20,w:96,h:24,d:2,b:310});
 h+=box({f:"op",c:"ghost",p:"ground",x:-60,y:66,w:200,h:90,d:290,b:20});
 /* satellite de détection radio : trois antennes */
 h+=sat("rf",270,-110,260,1.7,{});
 [-26,0,26].forEach(function(o){h+=box({f:"calc",p:"rf",x:262+o,y:-88,w:12,h:12,d:42,b:288})});
 /* chaîne d'analyse au sol */
 h+=box({f:"bld",p:"ai",x:-120,y:140,w:230,h:110,d:36,b:18});
 [-100,-50,0,50].forEach(function(o){h+=box({f:"use2",p:"ai",x:o,y:150,w:36,h:8,d:24,b:54})});
 h+=box({f:"use2",p:"ai",x:-90,y:190,w:150,h:36,d:6,b:54});
 h+=dish("ai",190,190,1.2,"op");
 return h;
}
var OBS_L=[["eo",[-250,-110,330,0],0],["sar",[40,34,330,0],0],["rf",[270,-110,300,0],1],["ai",[0,200,70,0],1]];
/* ---------- 4 · Équipementiers ---------- */
function buildEquip(){
 var h=G("ground");
 h+=box({f:"bld",p:"ci",x:-360,y:-250,w:720,h:500,d:6,b:0});
 h+=box({f:"bld",p:"ci",x:-360,y:-250,w:720,h:10,d:70,b:6});
 h+=box({f:"bld",p:"ci",x:-360,y:-250,w:10,h:500,d:70,b:6});
 /* portique */
 [-320,300].forEach(function(x){h+=box({f:"asm",p:"ci",x:x,y:-200,w:14,h:14,d:170,b:6})});
 h+=box({f:"asm",p:"ci",x:-322,y:-203,w:660,h:10,d:12,b:172});
 /* satellite en intégration : plateforme + charge utile */
 h+=box({f:"asm",p:"plat",x:-60,y:-50,w:120,h:100,d:90,b:20});
 h+=box({f:"calc",p:"pay",x:-46,y:-36,w:92,h:72,d:40,b:110});
 h+=box({f:"op",p:"pay",x:-14,y:-14,w:28,h:28,d:10,b:150});
 /* ailes solaires déployées sur leurs supports, batteries */
 [-290,130].forEach(function(x){h+=box({f:"en",c:"solar",p:"sol",x:x,y:-70,w:160,h:140,d:3,b:80});h+=box({f:"asm",p:"sol",x:x+76,y:-6,w:8,h:12,d:70,b:10})});
 [0,1,2].forEach(function(i){h+=box({f:"en",p:"sol",x:-50+i*36,y:100,w:30,h:36,d:32,b:12})});
 /* propulsion électrique : réservoir et propulseurs */
 h+=box({f:"cool",p:"prop",x:140,y:130,w:44,h:44,d:44,b:12});
 [0,1,2,3].forEach(function(i){h+=box({f:"cool",p:"prop",x:200+i*30,y:140,w:16,h:16,d:36,b:12})});
 return h;
}
var EQU_L=[["ci",[-340,-230,40,0],0],["plat",[-60,50,60,0],0],["sol",[-210,0,86,0],0],["pay",[0,0,140,0],1],["prop",[210,148,30,0],1]];
/* ---------- 5 · Logistique orbitale ---------- */
function buildLogis(){
 var h=G("ground space");
 h+=earth(-480,-250,280,500);
 h+=box({c:"moon",p:"ground",x:150,y:-230,w:350,h:420,d:16,b:0});
 /* station privée : module central, croix, ailes */
 h+=box({f:"asm",p:"stn",x:-130,y:-150,w:260,h:40,d:40,b:250});
 h+=box({f:"asm",p:"stn",x:-20,y:-250,w:40,h:240,d:40,b:250});
 h+=box({f:"calc",p:"stn",x:-150,y:-156,w:44,h:52,d:52,b:244});
 h+=box({f:"calc",p:"stn",x:106,y:-156,w:44,h:52,d:52,b:244});
 h+=box({f:"en",c:"solar",p:"stn",x:-130,y:-340,w:110,h:70,d:2,b:262});
 h+=box({f:"en",c:"solar",p:"stn",x:20,y:-340,w:110,h:70,d:2,b:262});
 /* véhicule de service accroché à un satellite client */
 h+=sat("srv",-110,90,230,1.5,{});
 h+=box({f:"calc",p:"srv",x:-70,y:118,w:56,h:44,d:38,b:230});
 h+=box({f:"calc",p:"srv",x:-16,y:132,w:96,h:9,d:9,b:246});
 h+=box({f:"cool",p:"srv",x:-130,y:128,w:22,h:22,d:18,b:236});
 /* remorqueur orbital */
 h+=box({f:"cool",p:"tug",x:70,y:60,w:66,h:40,d:40,b:210});
 h+=box({f:"calc",p:"tug",x:136,y:72,w:44,h:12,d:12,b:224});
 h+=box({f:"en",c:"solar",p:"tug",x:64,y:20,w:78,h:20,d:2,b:224});
 /* dépôt de carburant */
 h+=box({f:"cool",p:"dep",x:-310,y:70,w:80,h:80,d:96,b:200});
 h+=box({f:"asm",p:"dep",x:-294,y:86,w:48,h:48,d:12,b:296});
 /* atterrisseur lunaire sur la Lune */
 h+=box({f:"asm",p:"lun",x:250,y:-60,w:90,h:90,d:60,b:30});
 h+=box({f:"cool",p:"lun",x:272,y:-38,w:46,h:46,d:36,b:90});
 [[-8,-8],[84,-8],[-8,84],[84,84]].forEach(function(o){h+=box({f:"calc",p:"lun",x:250+o[0],y:-60+o[1],w:10,h:10,d:30,b:16})});
 return h;
}
var LOG_L=[["stn",[0,-130,290,0],0],["dep",[-270,110,260,0],0],["srv",[-80,140,260,0],0],["tug",[100,80,240,0],1],["lun",[295,-15,90,0],1]];
/* ---------- 6 · Segment sol et logiciel ---------- */
function buildSol(){
 var h=G("ground");
 h+=box({f:"bld",p:"ctl",x:-100,y:-110,w:210,h:130,d:6,b:0});
 /* antennes */
 h+=dish("ant",-320,-120,1.6,"op");h+=dish("ant",-320,0,1.6,"op");h+=dish("ant",-250,-60,1.2,"op");
 /* centre de contrôle */
 h+=box({f:"bld",p:"ctl",x:-80,y:-90,w:170,h:90,d:46,b:6});
 [-60,-20,20,60].forEach(function(o){h+=box({f:"calc",p:"ctl",x:o-8,y:-2,w:28,h:4,d:20,b:20})});
 /* cloud spatial : baies de calcul */
 h+=box({f:"bld",p:"cld",x:190,y:-110,w:190,h:150,d:6,b:0});
 for(var i=0;i<4;i++)for(var j=0;j<3;j++)h+=box({f:"calc",p:"cld",x:206+i*42,y:-96+j*44,w:30,h:30,d:46,b:6});
 /* plateforme de fusion de données et IA */
 h+=box({f:"bld",p:"fus",x:-90,y:130,w:190,h:110,d:6,b:0});
 h+=box({f:"use2",p:"fus",x:-70,y:146,w:150,h:30,d:26,b:6});
 h+=box({f:"use2",p:"fus",x:-50,y:190,w:110,h:30,d:40,b:6});
 /* liaisons fibre */
 h+=box({f:"op",c:"fib",p:"cld",x:110,y:-50,w:80,h:5,d:5,b:6});
 h+=box({f:"op",c:"fib",p:"fus",x:0,y:20,w:5,h:110,d:5,b:6});
 h+=box({f:"op",c:"fib",p:"ant",x:-240,y:-50,w:160,h:5,d:5,b:6});
 return h;
}
var SOL_L=[["ant",[-320,-60,60,0],0],["ctl",[0,-45,40,0],0],["fus",[0,190,50,0],0],["cld",[285,-35,60,0],1]];
function icon(s){return s}
var LV=[
 {id:"acces",name:"Accès à l'orbite",site:"acces",ww:1000,cx:-30,cy:0,zc:30,rx:56,rz:-28,build:buildAcces,L:ACC_L,lvZoom:""},
 {id:"connect",name:"Connectivité",site:"connect",ww:1000,cx:0,cy:0,zc:30,rx:56,rz:-28,build:buildConnect,L:CON_L,lvZoom:"",dark:1},
 {id:"obs",name:"Observation de la Terre",site:"obs",ww:1000,cx:0,cy:20,zc:30,rx:56,rz:-28,build:buildObs,L:OBS_L,lvZoom:"",dark:1},
 {id:"equip",name:"Équipementiers",site:"equip",ww:900,cx:-20,cy:0,zc:30,rx:56,rz:-28,build:buildEquip,L:EQU_L,lvZoom:""},
 {id:"logis",name:"Logistique orbitale",site:"logis",ww:1000,cx:0,cy:0,zc:30,rx:56,rz:-28,build:buildLogis,L:LOG_L,lvZoom:"",dark:1},
 {id:"sol",name:"Segment sol",site:"sol",ww:900,cx:0,cy:0,zc:30,rx:56,rz:-28,build:buildSol,L:SOL_L,lvZoom:""}
];
var SITES=[
 {id:"acces",n:"Accès à l'orbite",ly:"",b:"Les fusées et leur site de lancement : le goulot de toute la chaîne.",ic:'<path d="M12 2c3 3 4 7 4 11l-4 3-4-3c0-4 1-8 4-11z"/><path d="M8 15l-3 4h4M16 15l3 4h-4"/>'},
 {id:"connect",n:"Connectivité",ly:"",b:"Constellations en orbite basse, stations passerelles, terminaux, satellites géostationnaires.",ic:'<circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/>'},
 {id:"obs",n:"Observation de la Terre",ly:"",b:"Satellites d'imagerie optique, radar et radio, et l'analyse des images.",ic:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'},
 {id:"equip",n:"Équipementiers",ly:"",b:"Ceux qui construisent les satellites : plateformes, charges utiles, énergie, propulsion.",ic:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>'},
 {id:"logis",n:"Logistique orbitale",ly:"",b:"Stations privées, véhicules de service, remorqueurs, atterrisseurs lunaires.",ic:'<path d="M3 12h18M12 3v18"/><rect x="9" y="9" width="6" height="6" rx="1"/>'},
 {id:"sol",n:"Segment sol",ly:"",b:"Antennes, centres de contrôle, cloud spatial, plateformes de données et d'IA.",ic:'<path d="M5 20h14M8 20l4-9M12 11a5 5 0 0 0-6-4M12 11a5 5 0 0 1 6-4"/>'}
];
var PF={boost:"asm",eng:"cool",up:"asm",fair:"calc",pad:"bld",land:"bld",small:"asm",
 sat1:"asm",isl:"op",gw:"op",ut:"op",d2d:"calc",geo:"asm",
 eo:"calc",sar:"calc",rf:"calc",ai:"use2",
 plat:"asm",pay:"calc",sol:"en",prop:"cool",ci:"bld",
 stn:"asm",srv:"calc",tug:"cool",dep:"cool",lun:"asm",
 ant:"op",ctl:"bld",cld:"calc",fus:"use2"};
var FC={en:"#EBA73A",cool:"#2C5F9E",bld:"#8A7D68",asm:"#8C7B62",calc:"#34476B",op:"#8C73D6",use2:"#2E7239"};
var FAM={en:["Énergie","#EBA73A"],cool:["Propulsion et carburant","#2C5F9E"],st:["Structures et sites","#B5AA96"],calc:["Charges utiles et calcul","#34476B"],li:["Liaisons radio et laser","#8C73D6"],use:["Données et IA","#2E7239"]};
var GRP={en:"en",cool:"cool",bld:"st",asm:"st",calc:"calc",op:"li",use2:"use"};
return{LV:LV,SITES:SITES,PF:PF,FC:FC,FAM:FAM,GRP:GRP,ZOOM:{}};
};
