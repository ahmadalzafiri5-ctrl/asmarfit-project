// Google-Play-Store-Eintrag aktualisieren: Texte (EN/DE), Icon, Titelbild und Screenshots im neuen ASFIT-Look
import { API, jf } from "./_play.mjs";
import fs from "fs";
const DIR = "C:/Users/StartKlar/Downloads/asfit-shots/store/play";
const listing = JSON.parse(fs.readFileSync(DIR + "/listing.json", "utf8"));
const tokRes = await jf(API + "/edits", { method: "POST", body: "{}" });
const ed = tokRes.json.id;
if (!ed) { console.log("Edit fehlgeschlagen", JSON.stringify(tokRes.json).slice(0, 300)); process.exit(1); }
const UP = API.replace("/androidpublisher/v3/", "/upload/androidpublisher/v3/");
// Zugriffstoken für den Bild-Upload aus einer normalen Anfrage übernehmen geht nicht direkt → jf mit eigener URL nutzen
async function upload(lang, type, file) {
  const body = fs.readFileSync(file);
  const r = await jf(`${UP}/edits/${ed}/listings/${lang}/${type}?uploadType=media`, { method: "POST", body, headers: { "content-type": "image/png" } });
  if (r.status !== 200) throw new Error(type + " " + lang + " " + r.status + " " + JSON.stringify(r.json).slice(0, 200));
}
for (const [lang, v] of Object.entries(listing)) {
  const r = await jf(`${API}/edits/${ed}/listings/${lang}`, { method: "PUT", body: JSON.stringify({ language: lang, ...v }) });
  console.log("Text", lang, r.status, r.json.error ? JSON.stringify(r.json.error).slice(0, 200) : "");
  for (const t of ["icon", "featureGraphic", "phoneScreenshots"]) {
    const d = await jf(`${API}/edits/${ed}/listings/${lang}/${t}`, { method: "DELETE" });
    if (d.status !== 200 && d.status !== 204) console.log("Löschen", t, lang, d.status);
  }
  await upload(lang, "icon", DIR + "/icon-512.png");
  await upload(lang, "featureGraphic", `${DIR}/feature-${lang}.png`);
  const shots = fs.readdirSync(`${DIR}/${lang}`).filter((f) => f.endsWith(".png")).sort();
  for (const f of shots) await upload(lang, "phoneScreenshots", `${DIR}/${lang}/${f}`);
  console.log("Bilder", lang, "Icon + Titelbild +", shots.length, "Screenshots");
}
const c = await jf(`${API}/edits/${ed}:commit`, { method: "POST" });
console.log("Übernehmen:", c.status, c.json.error ? JSON.stringify(c.json.error).slice(0, 300) : "ok");
