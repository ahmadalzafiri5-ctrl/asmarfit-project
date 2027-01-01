# ASFIT – Nächstes Update (Stand 02.01.2027, geplant für ca. 09.01.2027)

## Stand heute
- iOS 1.0.35 live. **iOS 1.0.36 (Build 72)** seit 31.12.2026 bei Apple eingereicht, wartet auf Prüfung.
- Android 1.0.40 live.
- TestFlight: Build 75/76 mit allen neuen Punkten unten.

## Was ins nächste Update kommt (iOS 1.0.37 + Android)
1. **Neue Abo-Seite** im Cal-AI-Stil: grosses Foto oben, Tarifkarten, runder „Continue“-Knopf, Terms · Privacy · Restore.
2. **Keine Gratis-Testphase mehr** (in App, bei Apple und Google schon entfernt).
3. **Sign in with Apple** direkt auf dem Startbildschirm (keine Tabs, E-Mail als Knopf, Hinweis „Last used“, AGB/Datenschutz unten). Google-Anmeldung in der App **bewusst weggelassen** (Entscheid 02.01.2027).
4. **Jahresabo in 12 Monatsraten** (CHF 3.50/Monat, 12 Monate Bindung, 172 Länder, nicht USA/Singapur) – bei Apple eingerichtet.
5. **Studentenrabatt** (Selbstangabe, CHF 31.90/Jahr, Produkt asfit_premium_yearly_student). Apple-Status MISSING_METADATA: braucht Review-Screenshot der Abo-Seite und muss mit 1.0.37 eingereicht werden. Risiko: Apple kann ihn ablehnen, dann Knopf entfernen.
6. **Absturzschutz Server** (schon live, kein App-Update nötig).
7. **App-Store-Optimierung** nach Freigabe von 1.0.36: `node frontend/tools/aso-after-approval.mjs 1.0.37` (Suchbegriffe EN/DE + Vorschauvideo), 2 eigene Produktseiten mit einreichen.
8. **Android**: neues Build mit Abo-Seite ohne Testphase hochladen (Google-Testphasen schon deaktiviert). Studentenplan und Monatsraten gibt es bei Google (noch) nicht.

## Vorgehen
1. Warten bis Apple 1.0.36 freigibt.
2. Build 76 testen (TestFlight), dann 1.0.37 anlegen, Build anhängen, Studentenabo + Review-Screenshot, Update-Text EN/DE, einreichen – **nur nach OK vom Inhaber**.
3. Android-Build auslösen und hochladen.

## Später / offen
- Google-Anmeldung in der App (braucht iOS-OAuth-Client in Google Cloud).
- Stripe-Webpreise noch 6.90/49.90 (neue Preis-IDs nötig).
- Apple Small Business Program prüfen.
- Featuring-Antrag, Reddit, Google Custom Store Listings: siehe MARKETING-PLAN.md.

---

**Stand 27.12.2026:** iOS 1.0.34 live; iOS 1.0.35 (Build 44: Barcode-Fix, Direkt-Kamera, Bewertung, Sicherheit) eingereicht. Android 1.0.36 (versionCode 1036) bei Google Play eingereicht.

# ASFIT – Offene Punkte (Stand 24.12.2026)

## Aktueller Stand
- **iOS 1.0.32** ist live im App Store: neue Store-Bilder, Muskel-Intro, blaue KI-Kugel, 55 Sprachen.
- **iOS 1.0.33** (Build 41, alle Korrekturen aus dem Komplett-Test) ist am 24.12.2026 bei Apple eingereicht und wartet auf die Prüfung.
- **Android 1.0.33** ist live.
- **3 Tage gratis** für Monats- und Jahresabo auf dem iPhone sind bei Apple aktiv.
- **Schon live, ohne Update:**
  - Die Sprach-KI beantwortet Fragen.
  - Die Sprach-KI sagt nicht mehr „So könntest du aussehen“.
  - Die Rechtstexte auf der Webseite nennen Abdelrahman Al-Zafiri, Steinackerstrasse 35, 8302 Kloten.

## Was in 1.0.33 drin ist (eingereicht, wartet auf Apple)
- **Anmeldung und Abo:**
  - Zuerst anmelden, dann zahlen.
  - Abo-Seite mit „3 Tage gratis testen“.
  - Link „Passwort vergessen?“.
- **Aussehen:**
  - Farbauswahl entfernt, überall ASFIT-Blau.
  - Auswahl-Chips im hellen Modus lesbar.
- **Funktionen:**
  - Fotovergleich im Fortschritt entfernt.
  - Rote Zahl am Profilbild öffnet „Heute noch offen“.
  - KI-Einrichtung ohne „So könntest du aussehen“, mit beschriftetem Knopf „Lieber manuell ausfüllen“.
- **Fehler aus dem Komplett-Test:**
  - Grenzen für Gewicht, Schritte und Gramm.
  - Bestätigung beim Löschen des Kontos.
  - Plan-Editor.
  - Kleine Bildschirme.
- **Rechtstexte in der App:** neuer Anbieter, AGB mit Abo und Gratis-Test, Datenschutz mit OpenAI.

## Offen – zuerst
1. ~~1.0.33 einreichen~~ erledigt am 24.12.2026. Jetzt auf Apple warten (1–2 Tage, über Weihnachten länger).
2. ~~Kunden-Fotos~~ erledigt 25.12.: Erlaubnis des Kunden für das Vorher-Nachher-Bild liegt vor (beim User aufbewahrt).
3. **Marco (Apple, Fall 103025655984):** Antwort mit der Privera-Rechnung schicken. Ohne sie erscheint die App nicht in den EU-Ländern.

## Offen – Entscheidung von dir nötig
4. ~~„Passwort vergessen“~~ erledigt 24.12.: 6-stelliger Code per E-Mail, neues Passwort, direkt angemeldet (Server live, App ab dem nächsten Update).
5. ~~3 Tage gratis auf Android~~ erledigt 24.12.: Angebote bei Google Play aktiv; Android 1.0.34 (versionCode 1034) am 24.12. bei Google Play (Production) eingereicht.
6. ~~Copyright~~ erledigt 25.12.: „© 2026 AS Development“ in iOS 1.0.34.
7. ~~App-Store-Bilder auf Deutsch~~ erledigt 25.12.: Sprache de-DE mit Texten und 7 Bildern in iOS 1.0.34 (App-UI bleibt Englisch, steht in der Beschreibung).
8. **Firmenname im App Store** („AS Development“ statt deines Namens): Das geht nur mit einer GmbH und einer D-U-N-S-Nummer.

## Offen – später
9. **KI-Schutz am Server:** KI-Anfragen sind auch ohne Abo möglich, begrenzt auf 60 pro Monat und Anschluss. Eine harte Sperre kommt mit einem späteren Update.
10. **Apple-Regel zum Konto vor dem Kauf:** Apple könnte nachfragen, warum man sich vor dem Kauf registrieren muss. Unsere Begründung: Das Konto hält Premium auf allen Geräten.
11. **Live Activity** (Sperrbildschirm und Dynamic Island) für ein späteres Update.
12. **Coach-Antworten auf Englisch** nennen manchmal deutsche Lebensmittel (Magerquark, Hüttenkäse).
13. **Xcode 27 / iOS-27-SDK** ist bis April 2027 Pflicht für neue Uploads.
14. **Rotes Icon in Benachrichtigungen:** App aus dem App Store aktualisieren und das iPhone neu starten.
