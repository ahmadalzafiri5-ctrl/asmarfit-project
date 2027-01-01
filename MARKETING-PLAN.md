# ASFIT Marketing-Plan (1.1.2027)

Umsetzung der Tipps aus den 6 Videos (App-Store-Gestaltung, KI-Kosten, Onboarding, ASO, Server, Nutzergewinnung).

## Erledigt
- Werbetext (Promotional Text) im App Store neu, EN/DE, live.
- App-Vorschauvideo 886x1920, 28.8 s, echte App-Aufnahme: `Downloads/asfit-shots/preview/ASFIT-App-Preview-886x1920.mp4`
- Zwei eigene Produktseiten (Custom Product Pages) in App Store Connect angelegt, je 8 Bilder EN/DE:
  - "Calories by photo" (Foto-Scan zuerst)
  - "Training and 3D muscles" (Training zuerst)
- Vergleichsseite: https://asmarfit-project.onrender.com/alternative.html
- Schutz gegen KI-Kosten und Server-Überlast war schon vorhanden (KI-Kontingent, Login-/Mail-Sperren, Cache, Indizes, Zeitgrenzen).

## Nach Apples Freigabe von 1.0.36 (Claude macht das)
1. `node frontend/tools/aso-after-approval.mjs 1.0.37` legt die nächste Version an, trägt die besseren Suchbegriffe ein und lädt das Vorschauvideo hoch.
   - EN: counter,tracker,macro,diet,barcode,scanner,food,weight,loss,fasting,protein,meal,gym,workout,keto
   - DE: zähler,tracker,makros,diät,abnehmen,barcode,scanner,essen,tagebuch,workout,protein,fasten,rezepte
2. Die zwei Produktseiten zusammen mit 1.0.37 zur Prüfung einreichen.

## Machst du selbst
### Featuring-Antrag bei Apple (gratis)
App Store Connect → ASFIT → Featuring → Nominations → neue Nomination → "App Enhancements".
Text zum Einfügen:

> ASFIT is a Swiss-made fitness and nutrition app that brings calorie tracking and gym training together in one place. Users snap a photo of their meal or scan a barcode, and ASFIT logs calories and macros. The food search covers millions of products, each with a photo. For training, ASFIT offers a weekly plan, one-tap set logging, personal records and 164 exercises with animated 3D demos that show which muscles work. Version 1.0.36 adds a redesigned onboarding, photos for every food result, the 3D exercise library and robust offline handling. ASFIT is built by a small independent team in Kloten, Switzerland.

Am besten 2–3 Wochen vor einem grösseren Update einreichen.

### Google Play: eigene Store-Einträge
Play Console → ASFIT → Wachstum → Store-Präsenz → Benutzerdefinierte Store-Einträge. Dieselben zwei Themen wie bei Apple ("Calories by photo", "Training and 3D muscles"). Die Bilder liegen in `Downloads/asfit-shots/store/play/`. (Google bietet dafür keine Schnittstelle, darum von Hand.)

### Reddit (ehrlich als Entwickler)
Regeln: In jedem Beitrag offen sagen, dass du ASFIT entwickelst. Zuerst die Frage wirklich beantworten, den Link nur am Ende. Die Regeln jedes Subreddits lesen (viele verbieten Eigenwerbung). Nicht in Serie posten.

Passende Subreddits: r/loseit, r/caloriecount, r/fitness (nur in erlaubten Threads), r/gymtips, r/Switzerland, r/askswitzerland.

Vorlage 1 – "Wie zähle ich Kalorien ohne alles einzutippen?"
> What helped me most: photograph the meal and correct the portion afterwards instead of typing every ingredient, and scan barcodes for anything packaged. After two weeks you know your usual meals and it takes a minute a day. Full disclosure: I build an app that does exactly this (ASFIT), happy to hear what you'd want from it: <Link>

Vorlage 2 – "Gibt es eine App für Kalorien UND Training?"
> I had the same problem with two separate apps, so I ended up building one that does both (disclosure: I'm the developer of ASFIT). Calories by photo or barcode, and a workout log with sets, records and 3D exercise demos. If you try it, I'd really like honest feedback: <Link>

Vorlage 3 – Schweizer Subreddits
> Für Schweizer Produkte (Migros, Coop) funktioniert bei mir der Barcode-Scan am zuverlässigsten, weil viele Produkte in Open Food Facts erfasst sind. Offenlegung: Ich entwickle selbst eine Tracking-App aus Kloten (ASFIT). Feedback aus der Schweiz hilft mir sehr: <Link>

### Werbung auf Suchbegriffe
Google Ads / Apple Search Ads auf "calorie counter", "Kalorienzähler", "Fitness App Schweiz". Fremde Markennamen in der Anzeige selbst vermeiden (Markenrecht). Kleines Tagesbudget (z. B. CHF 5–10) und nach 2 Wochen auswerten.
