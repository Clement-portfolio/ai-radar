// Retire du titre d'une pile d'articles toute mention de source (« selon Bloomberg », « (Reuters) »…).
// Une pile regroupe plusieurs médias : son titre ne doit en citer aucun.
// Même code côté client (public/app.js, bloc ATTRIB) ; test-attrib.mjs vérifie qu'ils restent identiques.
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
export { stripAttribution };
