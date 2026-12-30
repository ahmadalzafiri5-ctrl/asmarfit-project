// Bekannte Protein- und Sportnahrungsmarken. Wird eine davon gesucht, schaltet die Suche die
// Tippfehler-Korrektur ab ("Grenade" ist kein Granatapfel) und zeigt nur Produkte dieser Marke.
// Jede Marke: Anzeigename + Schreibweisen, wie sie in Suchanfragen und Datenbanken vorkommen.
export const PROTEIN_BRANDS = [
  ["ESN", "esn"], ["Myprotein", "myprotein", "my protein"], ["Optimum Nutrition", "optimum nutrition", "on gold standard"],
  ["More Nutrition", "more nutrition", "morenutrition"], ["Barebells", "barebells"], ["Quest", "quest bar", "quest protein", "quest nutrition"],
  ["Grenade", "grenade"], ["Foodspring", "foodspring"], ["Olimp", "olimp"], ["Weider", "weider"], ["Body Attack", "body attack"],
  ["Rocka Nutrition", "rocka", "rocka nutrition"], ["Prozis", "prozis"], ["Bulk", "bulk powders", "bulk protein", "bulk"],
  ["Ehrmann", "ehrmann"], ["Oh Yeah!", "oh yeah"], ["Premier Protein", "premier protein"], ["Dymatize", "dymatize"],
  ["Scitec", "scitec"], ["Bodylab", "bodylab"], ["Layenberger", "layenberger"], ["PowerBar", "powerbar", "power bar"],
  ["Nutri-Plus", "nutri plus", "nutriplus"], ["MuscleTech", "muscletech", "muscle tech"], ["BSN", "bsn"], ["Pure Protein", "pure protein"],
  ["Fulfil", "fulfil"], ["Misfits", "misfits"], ["nupo", "nupo"], ["Applied Nutrition", "applied nutrition"], ["GYMQUEEN", "gymqueen", "gym queen"],
  ["Peeroton", "peeroton"], ["Sponser", "sponser"], ["Alpro", "alpro protein"], ["Milbona", "milbona protein"], ["Zec+", "zec"],
  ["Gainomax", "gainomax"], ["Nocco", "nocco"], ["yfood", "yfood"], ["Clif Builders", "clif builders", "builders bar"], ["ONE", "one bar", "one protein"],
  ["Built", "built bar"], ["FitCrunch", "fitcrunch", "fit crunch"], ["RXBAR", "rxbar", "rx bar"], ["KIND", "kind protein"], ["Isostar", "isostar"],
  ["Multipower", "multipower"], ["Inkospor", "inkospor"], ["KoRo", "koro protein"], ["Nature's Best", "isopure", "natures best"], ["Ghost", "ghost protein", "ghost whey"],
  ["Ryse", "ryse"], ["BPI", "bpi sports"], ["Cellucor", "cellucor"], ["MusclePharm", "musclepharm", "muscle pharm"], ["Rule 1", "rule 1", "rule1"],
  ["JYM", "jym"], ["Kevin Levrone", "levrone"], ["BioTechUSA", "biotech usa", "biotechusa"], ["Amix", "amix"], ["Trec", "trec nutrition"],
  ["Gold Nutrition", "gold nutrition"], ["Nutrend", "nutrend"], ["XXL Nutrition", "xxl nutrition"], ["The Protein Works", "protein works"],
  ["PEScience", "pescience"], ["Alani Nu", "alani nu"], ["Oatsome", "oatsome"], ["Huel", "huel"], ["Smilk", "smilk"], ["Pro!", "pro protein"],
  ["Lindahls", "lindahls"], ["Arla Protein", "arla protein"], ["Emmi Energy", "emmi protein"], ["Oh!", "oh protein"], ["Lifeplus", "lifeplus"],
  ["Iron Maxx", "ironmaxx", "iron maxx"], ["Big Zone", "big zone"], ["Sinob", "sinob"], ["Nutrisport", "nutrisport"], ["Vit4ever", "vit4ever"],
  ["Mammut Nutrition", "mammut nutrition"], ["Peak", "peak performance"], ["Profuel", "profuel"], ["Nick's", "nicks protein"],
];

const fold = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+]+/g, " ").trim();
const compact = (s) => fold(s).replace(/ /g, "");

/** Findet eine Proteinmarke in der Suchanfrage (ganze Wörter). */
export function findProteinBrand(query) {
  const q = " " + fold(query) + " ";
  for (const [name, ...aliases] of PROTEIN_BRANDS) {
    for (const a of aliases) if (q.includes(" " + fold(a) + " ")) return { name, alias: fold(a), keys: [...new Set([fold(name), ...aliases.map(fold)].map(compact))] };
  }
  return null;
}

/** Gehört ein Produkt zu dieser Marke? (Name oder Marke enthält einen Markenschlüssel) */
export function isOfBrand(product, brand) {
  const hay = compact((product.brand || "") + " " + (product.name || ""));
  return brand.keys.some((k) => k.length >= 3 ? hay.includes(k) : (" " + fold((product.brand || "") + " " + product.name) + " ").includes(" " + k + " "));
}
