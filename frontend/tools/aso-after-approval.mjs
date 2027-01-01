// Nach der Freigabe von 1.0.36: nächste App-Store-Version anlegen (falls nötig), bessere Suchbegriffe
// eintragen und das App-Vorschauvideo (886x1920) für EN und DE hochladen. Reicht NICHTS ein.
// Aufruf: node aso-after-approval.mjs <neue-version z.B. 1.0.37>
import fs from "fs";
import crypto from "crypto";
import { asc } from "./asc.mjs";
const APP = "6837000916";
const VERSION = process.argv[2];
const PREVIEW = "C:/Users/StartKlar/Downloads/asfit-shots/preview/ASFIT-App-Preview-v2-886x1920.mp4";
// Keine Wörter, die schon in Name/Untertitel stehen (Apple wertet die ohnehin aus)
const KEYWORDS = {
  "en-US": "counter,tracker,macro,diet,barcode,scanner,food,weight,loss,fasting,protein,meal,gym,workout,keto",
  "de-DE": "zähler,tracker,makros,diät,abnehmen,barcode,scanner,essen,tagebuch,workout,protein,fasten,rezepte",
};
const vs = await asc("GET", `/v1/apps/${APP}/appStoreVersions?limit=5&fields[appStoreVersions]=versionString,appStoreState`);
let v = vs.json.data.find((x) => ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED"].includes(x.attributes.appStoreState));
if (!v) {
  if (!VERSION) throw new Error("Keine offene Version. Versionsnummer angeben, z. B. 1.0.37");
  const c = await asc("POST", "/v1/appStoreVersions", { data: { type: "appStoreVersions", attributes: { platform: "IOS", versionString: VERSION }, relationships: { app: { data: { type: "apps", id: APP } } } } });
  if (!c.json.data) throw new Error(JSON.stringify(c.json.errors));
  v = c.json.data;
}
console.log("Version", v.attributes.versionString, v.attributes.appStoreState);
const locs = await asc("GET", `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
const buf = fs.readFileSync(PREVIEW);
for (const l of locs.json.data) {
  const kw = KEYWORDS[l.attributes.locale];
  if (kw) { const r = await asc("PATCH", `/v1/appStoreVersionLocalizations/${l.id}`, { data: { type: "appStoreVersionLocalizations", id: l.id, attributes: { keywords: kw } } }); console.log(l.attributes.locale, "Suchbegriffe", r.status); }
  const sets = await asc("GET", `/v1/appStoreVersionLocalizations/${l.id}/appPreviewSets`);
  let set = (sets.json.data || []).find((s) => s.attributes.previewType === "IPHONE_67");
  if (set) { const old = await asc("GET", `/v1/appPreviewSets/${set.id}/appPreviews`); for (const o of old.json.data || []) await asc("DELETE", `/v1/appPreviews/${o.id}`); }
  else set = (await asc("POST", "/v1/appPreviewSets", { data: { type: "appPreviewSets", attributes: { previewType: "IPHONE_67" }, relationships: { appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: l.id } } } } })).json.data;
  const res = (await asc("POST", "/v1/appPreviews", { data: { type: "appPreviews", attributes: { fileName: "asfit-preview.mp4", fileSize: buf.length, mimeType: "video/mp4", previewFrameTimeCode: "00:00:01:00" }, relationships: { appPreviewSet: { data: { type: "appPreviewSets", id: set.id } } } } })).json.data;
  for (const op of res.attributes.uploadOperations) {
    const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
    const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error("Upload-Teil " + r.status);
  }
  const md5 = crypto.createHash("md5").update(buf).digest("hex");
  const f = await asc("PATCH", `/v1/appPreviews/${res.id}`, { data: { type: "appPreviews", id: res.id, attributes: { uploaded: true, sourceFileChecksum: md5 } } });
  console.log(l.attributes.locale, "Vorschauvideo", f.status);
}
