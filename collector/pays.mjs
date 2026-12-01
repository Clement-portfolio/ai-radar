// What's Going On? — pays des actualités : codes, libellés et règles de secours (sans IA).
// Les règles servent (1) au classement de secours quand l'IA est indisponible, (2) à corriger un « OTHER » de l'IA quand le texte
// désigne sans ambiguïté le Japon, la Corée du Sud, Taïwan ou l'Inde. Aucune dépendance.

export const COUNTRIES = ["US", "CN", "EU", "GULF", "JP", "KR", "TW", "IN", "OTHER"];
export const COUNTRY_LABELS = { US: "États-Unis", CN: "Chine", EU: "Europe", GULF: "Golfe", JP: "Japon", KR: "Corée du Sud", TW: "Taïwan", IN: "Inde", OTHER: "Autres", UK: "Royaume-Uni" };

const L = "(?<![\\p{L}\\p{N}])", R = "(?![\\p{L}\\p{N}])";
const rx = (words) => new RegExp(L + "(?:" + words.join("|") + ")" + R, "giu");
// Entreprises et lieux propres à chaque pays (mots entiers, accents et majuscules indifférents).
export const KEYWORDS = {
  TW: rx(["Taïwan", "Taiwan", "taïwanais(?:e|es)?", "Taiwanese", "Taipei", "TSMC", "Foxconn", "Hon Hai", "MediaTek", "Wistron", "Wiwynn", "Inventec", "Pegatron", "ASE Technology", "ASE Group", "UMC", "Nanya", "Winbond", "Delta Electronics", "Realtek", "Alchip", "GUC", "Hsinchu"]),
  KR: rx(["Corée du Sud", "Corée", "Korea", "South Korea", "Korean", "coréen(?:ne|nes|s)?", "Séoul", "Seoul", "Samsung", "SK ?hynix", "Hynix", "Naver", "Kakao", "LG AI", "LG Electronics", "LG Energy", "LG Display", "LG CNS", "Upstage", "Rebellions", "FuriosaAI", "Furiosa", "Hanwha", "Hyundai", "KIMM", "KAIST", "Yonhap"]),
  JP: rx(["Japon", "Japan", "japonais(?:e|es)?", "Japanese", "Tokyo", "Rapidus", "SoftBank", "Sakana", "Preferred Networks", "Toyota", "Sony", "Fujitsu", "NEC", "NTT", "Kioxia", "Tokyo Electron", "Renesas", "Hitachi", "Rakuten", "Mitsubishi", "Mitsui", "Fujifilm", "Advantest", "Lasertec", "Ibiden", "Shin-Etsu", "Sumitomo"]),
  IN: rx(["Inde", "India", "indien(?:ne|nes|s)?", "Indian", "New Delhi", "Delhi", "Mumbai", "Bengaluru", "Bangalore", "Reliance Industries", "Reliance Jio", "Reliance Intelligence", "Jio", "Tata", "Infosys", "Wipro", "HCLTech", "Sarvam", "Krutrim", "Adani", "Zoho", "Yotta", "Hyderabad", "Modi"]),
};
const DOMAINS = {
  TW: /(?:^|\.)tw$|taipeitimes|focustaiwan|digitimes|taiwannews|cna\.com\.tw/,
  KR: /(?:^|\.)kr$|koreaherald|koreatimes|yonhap|chosun|koreajoongang|joongang|etnews|zdnet\.co\.kr|thelec/,
  JP: /(?:^|\.)jp$|nikkei|japantimes|nhk\.or|asahi|mainichi|yomiuri/,
  IN: /(?:^|\.)in$|thehindu|livemint|economictimes|ndtv|moneycontrol|business-standard|inc42|hindustantimes|indiatimes/,
};

/** Pays le plus cité dans le texte parmi TW, KR, JP, IN (mots propres à chacun), sinon null. Égalité : null (on ne devine pas). */
export function paysFromText(text) {
  const t = String(text || ""), score = {};
  for (const [c, re] of Object.entries(KEYWORDS)) { const m = t.match(re); if (m) score[c] = new Set(m.map((x) => x.toLowerCase())).size; }
  const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return null;
  if (ranked[1] && ranked[1][1] === ranked[0][1]) return null;
  return ranked[0][0];
}

/** Secours sans IA, pour un média d'Asie : texte d'abord (l'acteur dont on parle), puis le domaine du média. null si rien. */
export function paysRule(text, domain) {
  const d = String(domain || "").toLowerCase();
  const byText = paysFromText(text);
  if (byText) return byText;
  for (const [c, re] of Object.entries(DOMAINS)) if (re.test(d)) return c;
  if (/(?:^|\.)sg$|straitstimes|channelnewsasia/.test(d)) return "OTHER";
  return null;
}

/** Correction d'un « OTHER » de l'IA : si le texte désigne un des quatre pays, on le précise ; tout autre code est conservé tel quel. */
export function refineCountry(country, text) {
  return country === "OTHER" ? paysFromText(text) || "OTHER" : country;
}
