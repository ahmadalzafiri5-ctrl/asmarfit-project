// Beim Abo-Kauf auf Android bevorzugt das Plugin ein Angebot (z. B. 3 Tage gratis) vor dem reinen Basisplan.
// Google liefert nur Angebote, für die der Nutzer berechtigt ist; wer schon getestet hat, bekommt den Basisplan.
// Läuft nach jedem "npm install"/"npm ci" (postinstall) und ist mehrfach ausführbar.
const fs = require("fs");
const path = require("path");
const f = path.join(__dirname, "..", "node_modules", "@capgo", "native-purchases", "android", "src", "main", "java", "ee", "forgr", "nativepurchases", "NativePurchasesPlugin.java");
if (!fs.existsSync(f)) process.exit(0);
let s = fs.readFileSync(f, "utf8");
const MARK = "// ASFIT: Angebot (Gratis-Test) bevorzugen";
if (s.includes(MARK)) process.exit(0);
const from = `                                for (ProductDetails.SubscriptionOfferDetails offerDetails : productDetailsItem.getSubscriptionOfferDetails()) {
                                    NativePurchasesLog.d(TAG, "Checking offer: " + offerDetails.getBasePlanId());
                                    if (offerDetails.getBasePlanId().equals(planIdentifier)) {`;
const to = `                                ${MARK}
                                for (ProductDetails.SubscriptionOfferDetails offerDetails : productDetailsItem.getSubscriptionOfferDetails()) {
                                    if (offerDetails.getBasePlanId().equals(planIdentifier) && offerDetails.getOfferId() != null) {
                                        selectedOfferDetails = offerDetails;
                                        break;
                                    }
                                }
                                if (selectedOfferDetails == null) for (ProductDetails.SubscriptionOfferDetails offerDetails : productDetailsItem.getSubscriptionOfferDetails()) {
                                    NativePurchasesLog.d(TAG, "Checking offer: " + offerDetails.getBasePlanId());
                                    if (offerDetails.getBasePlanId().equals(planIdentifier)) {`;
if (!s.includes(from)) {
  console.warn("patch-native-purchases: Stelle nicht gefunden, Plugin-Version geändert?");
  process.exit(0);
}
fs.writeFileSync(f, s.replace(from, to));
console.log("patch-native-purchases: Gratis-Test-Angebot wird bevorzugt");
