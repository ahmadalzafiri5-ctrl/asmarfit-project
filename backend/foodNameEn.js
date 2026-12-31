// Übersetzt deutsche/französische/italienische Produktnamen aus Open Food Facts Wort für Wort ins Englische,
// wenn die App auf Englisch läuft. Marken und unbekannte Wörter bleiben unverändert.
const PHRASES = [
  [/jus d['’]orange/gi, "orange juice"], [/jus de pomme/gi, "apple juice"], [/jus de raisin/gi, "grape juice"],
  [/jus de (\p{L}+)/giu, (m, f) => (W[f.toLowerCase()] || f) + " juice"], [/süessmost/gi, "Sweet cider"],
  [/pommes? de terre/gi, "potatoes"], [/pain au chocolat/gi, "pain au chocolat"], [/crème fraîche/gi, "crème fraîche"],
  [/huile d['’]olive/gi, "olive oil"], [/non gazéifiée?/gi, "still"], [/schlaf schön/gi, "sleep well"], [/fromage blanc/gi, "fromage blanc"], [/lait d['’]avoine/gi, "oat milk"],
];
const W = {
  // Deutsch
  apfel: "apple", äpfel: "apples", birne: "pear", banane: "banana", orange: "orange", zitrone: "lemon", erdbeere: "strawberry", erdbeeren: "strawberries",
  himbeere: "raspberry", himbeeren: "raspberries", heidelbeere: "blueberry", heidelbeeren: "blueberries", kirsche: "cherry", kirschen: "cherries",
  traube: "grape", trauben: "grapes", pfirsich: "peach", aprikose: "apricot", ananas: "pineapple", kokos: "coconut", nuss: "nut", nüsse: "nuts",
  haselnuss: "hazelnut", haselnüsse: "hazelnuts", mandel: "almond", mandeln: "almonds", erdnuss: "peanut", erdnüsse: "peanuts", walnuss: "walnut",
  saft: "juice", milch: "milk", vollmilch: "whole milk", sahne: "cream", rahm: "cream", butter: "butter", käse: "cheese", joghurt: "yogurt", jogurt: "yogurt",
  quark: "quark", ei: "egg", eier: "eggs", brot: "bread", brötchen: "roll", vollkorn: "wholegrain", vollkornbrot: "wholegrain bread", toast: "toast",
  keks: "biscuit", kekse: "biscuits", kuchen: "cake", torte: "cake", schokolade: "chocolate", schoko: "chocolate", zucker: "sugar", honig: "honey",
  reis: "rice", nudeln: "noodles", teigwaren: "pasta", kartoffel: "potato", kartoffeln: "potatoes", kartoffelchips: "potato chips", mehl: "flour",
  hähnchen: "chicken", hühnchen: "chicken", huhn: "chicken", poulet: "chicken", hähnchenbrust: "chicken breast", pouletbrust: "chicken breast",
  rind: "beef", rindfleisch: "beef", schwein: "pork", schweinefleisch: "pork", fleisch: "meat", wurst: "sausage", schinken: "ham", speck: "bacon",
  fisch: "fish", lachs: "salmon", thunfisch: "tuna", garnelen: "prawns", gemüse: "vegetables", salat: "salad", tomate: "tomato", tomaten: "tomatoes",
  gurke: "cucumber", karotte: "carrot", karotten: "carrots", rüebli: "carrot", rübli: "carrot", möhre: "carrot", zwiebel: "onion", zwiebeln: "onions", knoblauch: "garlic",
  paprika: "pepper", pilze: "mushrooms", spinat: "spinach", brokkoli: "broccoli", erbsen: "peas", bohnen: "beans", linsen: "lentils", mais: "corn",
  hafer: "oat", haferflocken: "oat flakes", müsli: "muesli", getreide: "cereal", suppe: "soup", soße: "sauce", sauce: "sauce", öl: "oil",
  wasser: "water", mineralwasser: "mineral water", tee: "tea", kaffee: "coffee", bier: "beer", wein: "wine", eis: "ice cream", riegel: "bar",
  getränk: "drink", eiweiß: "protein", eiweiss: "protein", fettarm: "low fat", zuckerfrei: "sugar free", ohne: "without", mit: "with", und: "and",
  natur: "plain", waffel: "waffle", waffeln: "waffles", reiswaffeln: "rice cakes", dinkel: "spelt", gebäck: "pastry", plätzli: "cutlets", schnitzel: "schnitzel",
  stängli: "sticks", stangen: "sticks", bärlauch: "wild garlic", kräuter: "herbs", würstli: "sausages", würstchen: "sausages", wurst: "sausage", schlaf: "sleep", schön: "well",
  blüte: "blossom", lavendel: "lavender", lavendelblüte: "lavender blossom", baldrian: "valerian", hackfleisch: "minced meat", geschnetzeltes: "sliced meat", rahmsauce: "cream sauce",
  zopf: "plait bread", gipfeli: "croissant", knäckebrot: "crispbread", leinsamen: "linseed", sonnenblumenkerne: "sunflower seeds", kürbiskerne: "pumpkin seeds", haferdrink: "oat drink",
  mandeldrink: "almond drink", sojadrink: "soy drink", frischkäse: "cream cheese", hüttenkäse: "cottage cheese", schlagrahm: "whipped cream", vollrahm: "double cream", griess: "semolina",
  apfelmus: "apple sauce", konfitüre: "jam", marmelade: "jam", senf: "mustard", essig: "vinegar", pfeffer: "pepper", salz: "salt", scharf: "spicy", süss: "sweet", süß: "sweet", sauer: "sour",
  geräucherter: "smoked", gekocht: "cooked", roh: "raw", gemischt: "mixed", klein: "small", gross: "large", groß: "large", dunkel: "dark", hell: "light", weiss: "white", weiß: "white", geräuchert: "smoked", gebraten: "fried", gegrillt: "grilled", frisch: "fresh", vegan: "vegan", bio: "organic",
  // Französisch
  pomme: "apple", poire: "pear", grenade: "pomegranate", citron: "lemon", raisin: "grape", mangue: "mango", pêche: "peach", abricot: "apricot", cerise: "cherry", myrtille: "blueberry", carotte: "carrot", orange_fr: "orange", fraise: "strawberry", fraises: "strawberries", framboise: "raspberry", jus: "juice", lait: "milk", fromage: "cheese",
  beurre: "butter", œuf: "egg", oeuf: "egg", œufs: "eggs", oeufs: "eggs", pain: "bread", biscuit: "biscuit", gâteau: "cake", chocolat: "chocolate",
  sucre: "sugar", riz: "rice", pâtes: "pasta", poulet_fr: "chicken", bœuf: "beef", boeuf: "beef", porc: "pork", jambon: "ham", poisson: "fish",
  saumon: "salmon", thon: "tuna", légumes: "vegetables", salade: "salad", tomates: "tomatoes", soupe: "soup", huile: "oil", eau: "water", thé: "tea",
  avec: "with", sans: "without", et: "and", dilué: "diluted", gazéifié: "sparkling", gazeuse: "sparkling", plate_fr: "still", terre: "earth", farine: "flour", noix: "nuts", amande: "almond", amandes: "almonds", miel: "honey", confiture: "jam", crème: "cream", yaourt: "yogurt", céréales: "cereal", poivre: "pepper", sel: "salt", nature: "plain",
  // Italienisch
  mela: "apple", formaggio: "cheese", pane: "bread", pollo: "chicken", manzo: "beef", pesce: "fish", tonno: "tuna", riso: "rice",
  pomodoro: "tomato", pomodori: "tomatoes", con: "with", senza: "without",
};
// Wörter, die auf Englisch gleich bleiben dürfen, aber typisch sind – erkennt "nicht englisch"
const OVERLAP = new Set(["orange", "toast", "butter", "sauce", "vegan", "pain", "mango", "con", "paprika", "biscuit", "schnitzel", "nature", "light", "hell", "large", "salt"]);
const FOREIGN_HINT = { test: (name) => /[äöüßéèêàâçœ]/i.test(name) || (name.match(/[\p{L}]+/gu) || []).some((w) => { const k = w.toLowerCase(); return !OVERLAP.has(k) && (W[k] || splitCompound(k)); }) };

function splitCompound(k) {
  if (k.length < 7) return null;
  for (let i = 3; i <= k.length - 3; i++) {
    const a = k.slice(0, i), b = k.slice(i);
    const ta = W[a] || (a.endsWith("s") && W[a.slice(0, -1)]);
    if (ta && W[b] && !OVERLAP.has(b)) return ta + " " + W[b];
  }
  return null;
}
function capWord(src, out) {
  if (src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()) return out.charAt(0).toUpperCase() + out.slice(1);
  return out;
}

export function toEnglishFoodName(name) {
  if (!name || !FOREIGN_HINT.test(name)) return name;
  let s = name;
  // Feste Ausdrücke zuerst ersetzen und vor der Wort-Übersetzung schützen
  const keep = [];
  for (const [re, rep] of PHRASES) s = s.replace(re, (m, ...g) => { keep.push(capWord(m, typeof rep === "function" ? rep(m, ...g) : rep)); return "\u0001" + (keep.length - 1) + "\u0002"; });
  // Bindestrich-Wörter einzeln übersetzen ("Apfel-Mango-Saft" -> "Apple Mango Juice")
  s = s.replace(/[\p{L}’']+/gu, (word) => {
    const k = word.toLowerCase();
    const t = W[k] || splitCompound(k);
    return t ? capWord(word, t) : word;
  });
  s = s.replace(/(\p{L})-(\p{L})/gu, "$1 $2").replace(/\s+/g, " ").trim();
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[Number(i)]);
  return s;
}
