/* Catégories du site : une vue macro « IA » et trois piles (Infrastructure → Plateformes IA → Applications).
   Chaque article du fil porte une couche (layer) ; la catégorie filtre les actualités par couche. Une couche absente de toute catégorie
   (Financement, Régulation, Recherche, Autre) reste visible dans la vue macro seulement. Pour ajouter un domaine : créer son dossier collector/domaines/<slug>/ (voir AGENTS.md)
   (il apparaît dans Applications) ; pour ajouter une catégorie : l'ajouter ici (test-categories.mjs vérifie la cohérence). */
var CATEGORIES=[
 {id:"ia",label:"IA",label_en:"AI",home:"une",layers:null,
  intro:"Vue d'ensemble : tout ce qui touche à l'IA, de la puce à l'application.",intro_en:"Overview: everything that touches AI, from chip to application.",
  tabs:["une","actualites","recherche","acteurs/voix","marche","acteurs"]},
 {id:"infra",label:"Infrastructure IA",label_en:"AI infrastructure",home:"infrastructure",layers:["Puces","Mémoire HBM","Fonderie","Datacenters","Énergie"],
  intro:"Puces, mémoire, fonderie, datacenters, énergie : ce qui limite la capacité de calcul.",intro_en:"Chips, memory, foundry, data centers, energy: what limits compute capacity.",
  tabs:["infrastructure","actualites","marche","carte"]},
 {id:"plateformes",label:"Modèles et Clouds",label_en:"Models and clouds",home:"plateformes",layers:["Modèles"],
  intro:"Les modèles et services cloud sur lesquels les applications s'appuient.",intro_en:"The models and cloud services applications are built on.",
  tabs:["plateformes","actualites","acteurs/voix","acteurs","recherche"]},
 {id:"applications",label:"Applications de l'IA",label_en:"AI applications",home:"espace",layers:["Applications"],
  intro:"Là où l'IA produit un résultat : espace aujourd'hui, d'autres domaines ensuite.",intro_en:"Where AI delivers results: space today, other fields next.",
  tabs:["espace","marche-espace","domaines","chaine-espace","acteurs-espace","insiders-espace","actualites","recherche"],
  /* domaines annoncés, grisés dans la barre de navigation tant que leur collecte n'existe pas : à déplacer dans un dossier collector/domaines/<slug>/ une fois construits */
  soon:[{id:"biologie",label:"Biologie",label_en:"Biology"},{id:"robotique",label:"Robotique",label_en:"Robotics"}]}
];
if(typeof module!=="undefined")module.exports=CATEGORIES;
