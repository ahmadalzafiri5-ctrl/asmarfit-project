// Legt eigene Produktseiten (Custom Product Pages) an und lädt ihre Bilder hoch. Reicht nichts ein.
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { asc } from "./asc.mjs";
const APP = "6837000916";
const BASE = "C:/Users/StartKlar/Downloads/asfit-shots/store/";
const PAGES = [
  { name: "Calories by photo", order: ["03-scan", "02-food-search", "05-nutrition", "04-today", "01-transformation", "06-training", "07-progress", "08-exercise"],
    promo: { "en-US": "Snap your meal and ASFIT counts calories and macros for you. Or scan a barcode. Millions of foods with photos.", "de-DE": "Fotografiere dein Essen und ASFIT zählt Kalorien und Makros für dich. Oder scanne den Barcode. Millionen Lebensmittel mit Fotos." } },
  { name: "Training and 3D muscles", order: ["06-training", "08-exercise", "07-progress", "01-transformation", "04-today", "02-food-search", "03-scan", "05-nutrition"],
    promo: { "en-US": "Train with a real plan, log sets in one tap and see every muscle grow in 3D. 164 exercises with animated demos.", "de-DE": "Trainiere mit echtem Plan, erfasse Sätze mit einem Tipp und sieh jeden Muskel in 3D wachsen. 164 Übungen mit Demos." } },
];
const existing = await asc("GET", `/v1/apps/${APP}/appCustomProductPages?limit=20`);
for (const pg of PAGES) {
  if ((existing.json.data || []).some((x) => x.attributes.name === pg.name)) { console.log("existiert schon:", pg.name); continue; }
  const inc = [{ type: "appCustomProductPageVersions", id: "${v1}", relationships: { appCustomProductPageLocalizations: { data: [{ type: "appCustomProductPageLocalizations", id: "${l1}" }, { type: "appCustomProductPageLocalizations", id: "${l2}" }] } } },
    { type: "appCustomProductPageLocalizations", id: "${l1}", attributes: { locale: "en-US", promotionalText: pg.promo["en-US"] } },
    { type: "appCustomProductPageLocalizations", id: "${l2}", attributes: { locale: "de-DE", promotionalText: pg.promo["de-DE"] } }];
  const r = await asc("POST", "/v1/appCustomProductPages", { data: { type: "appCustomProductPages", attributes: { name: pg.name }, relationships: { app: { data: { type: "apps", id: APP } }, appCustomProductPageVersions: { data: [{ type: "appCustomProductPageVersions", id: "${v1}" }] } } }, included: inc });
  if (!r.json.data) { console.log("Fehler", pg.name, r.status, JSON.stringify(r.json.errors).slice(0, 500)); continue; }
  console.log("Angelegt:", pg.name);
  const vers = await asc("GET", `/v1/appCustomProductPages/${r.json.data.id}/appCustomProductPageVersions`);
  const locs = await asc("GET", `/v1/appCustomProductPageVersions/${vers.json.data[0].id}/appCustomProductPageLocalizations`);
  for (const l of locs.json.data) {
    const dir = BASE + (l.attributes.locale === "de-DE" ? "final-de/" : "final/");
    const set = (await asc("POST", "/v1/appScreenshotSets", { data: { type: "appScreenshotSets", attributes: { screenshotDisplayType: "APP_IPHONE_67" }, relationships: { appCustomProductPageLocalization: { data: { type: "appCustomProductPageLocalizations", id: l.id } } } } })).json.data;
    for (const n of pg.order) {
      const f = n + ".png"; const buf = fs.readFileSync(path.join(dir, f));
      const s = (await asc("POST", "/v1/appScreenshots", { data: { type: "appScreenshots", attributes: { fileName: f, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } } } })).json.data;
      for (const op of s.attributes.uploadOperations) { const h = Object.fromEntries((op.requestHeaders || []).map((x) => [x.name, x.value])); const u = await fetch(op.url, { method: op.method, headers: h, body: buf.subarray(op.offset, op.offset + op.length) }); if (!u.ok) throw new Error("Upload " + u.status); }
      await asc("PATCH", `/v1/appScreenshots/${s.id}`, { data: { type: "appScreenshots", id: s.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash("md5").update(buf).digest("hex") } } });
    }
    console.log("  ", l.attributes.locale, pg.order.length, "Bilder");
  }
}
