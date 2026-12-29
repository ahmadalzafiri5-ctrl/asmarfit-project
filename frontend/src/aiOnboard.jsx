// KI-Anmeldung: Statt Formular spricht eine KI mit dem Nutzer („Willkommen bei
// ASFIT — was möchtest du mit deinem Körper erreichen? …") und sammelt Ziel,
// Name, Geschlecht, Alter, Gewicht, Grösse und Zielgewicht. Antworten per
// Mikrofon (Spracherkennung des Geräts), Antwort-Chips oder Tastatur.
// Am Ende: „So könnte dein Körper aussehen" — Plan und Übungs-Demos ZENSIERT
// (geblurrt). Freigeschaltet wird erst mit dem Probeabo; danach öffnet die App.
import { useState, useEffect, useRef } from "react";
import { speak, stopSpeaking, unlockAudio, playClip, warmClips, audioReady } from "./voice.js";
import { gifFor } from "./gifList.js";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Device } from "@capacitor/device";
import { EXTRA_LANGS, LANG_ALIASES } from "./aiLangsExtra.js";

const C = {
  bg: "var(--c-bg)",
  surface: "var(--c-surface)",
  raised: "var(--c-raised)",
  border: "var(--c-border)",
  text: "var(--c-text)",
  dim: "var(--c-dim)",
  gold: "var(--c-gold)",
  goldSoft: "var(--c-goldSoft)",
  coral: "var(--c-coral)",
};

// Texte des Gesprächs (de/en voll; andere Sprachen fallen auf Englisch zurück)
const AI = {
  de: {
    pickTitle: "Wie möchtest du starten?",
    pickAi: "Mit der KI sprechen",
    pickAiSub: "Die KI fragt dich alles. Du antwortest einfach",
    pickManual: "Manuell ausfüllen",
    pickManualSub: "Klassisch mit Formular",
    welcome: "Was möchtest du mit deinem Körper erreichen?",
    qName: "Stark! Und wie heisst du?",
    qGender: "Bist du männlich, weiblich oder divers?",
    qAge: "Wie alt bist du?",
    qWeight: "Wie viel wiegst du gerade, in Kilogramm?",
    qHeight: "Wie gross bist du, in Zentimetern?",
    qTarget: "Und was ist dein Zielgewicht in Kilogramm?",
    final: () => "Interessant! So könnte dein Körper aussehen.",
    chipsGoal: [["cut", "Abnehmen"], ["bulk", "Muskeln aufbauen"], ["maintain", "Gewicht halten"]],
    chipsGender: [["male", "Männlich"], ["female", "Weiblich"], ["diverse", "Divers"]],
    mic: "Antwort sprechen",
    micListen: "Ich höre zu …",
    typePh: "… oder hier tippen",
    send: "Senden",
    numErr: "Sag mir bitte eine Zahl. Zum Beispiel „80“.",
    rangeErr: "Das scheint nicht zu stimmen. Bitte eine Zahl zwischen {a} und {b}.",
    tooYoung: "ASFIT ist erst ab 16 Jahren. Danke für dein Interesse!",
    previewTitle: "Dein persönlicher Plan ist bereit",
    previewSub: "So könnte dein Körper aussehen. Plan, Tagesziele und Übungs-Demos warten auf dich.",
    lockKcal: "Dein Kalorien-Tagesziel",
    lockPlan: "Dein 12-Wochen-Plan",
    lockDemos: "Deine Übungs-Demos",
    lockedHint: "Gesperrt. Schalte alles mit ASFIT Premium frei",
    medical: "ASFIT ersetzt keine ärztliche Beratung. Sprich vor einem Trainings- oder Ernährungsprogramm mit einer Ärztin oder einem Arzt, besonders bei gesundheitlichen Beschwerden.",
    cta: "Jetzt freischalten. ASFIT Premium",
    skip: "Lieber manuell ausfüllen",
  },
  en: {
    pickTitle: "How do you want to start?",
    pickAi: "Talk to the AI",
    pickAiSub: "The AI asks you everything. Just answer",
    pickManual: "Fill in manually",
    pickManualSub: "Classic form",
    welcome: "What do you want to achieve with your body?",
    qName: "Great! What's your name?",
    qGender: "Are you male, female or diverse?",
    qAge: "How old are you?",
    qWeight: "How much do you weigh right now, in kilograms?",
    qHeight: "How tall are you, in centimeters?",
    qTarget: "And what's your target weight in kilograms?",
    final: () => "Interesting! This is how your body could look.",
    chipsGoal: [["cut", "Lose weight"], ["bulk", "Build muscle"], ["maintain", "Maintain"]],
    chipsGender: [["male", "Male"], ["female", "Female"], ["diverse", "Diverse"]],
    mic: "Speak your answer",
    micListen: "Listening …",
    typePh: "… or type here",
    send: "Send",
    numErr: "Please tell me a number. For example “80”.",
    rangeErr: "That doesn't look right. Please give a number between {a} and {b}.",
    tooYoung: "ASFIT is only for people aged 16 and over. Thanks for your interest!",
    previewTitle: "Your personal plan is ready",
    previewSub: "This is how your body could look. Plan, daily targets and exercise demos are waiting.",
    lockKcal: "Your daily calorie target",
    lockPlan: "Your 12-week plan",
    lockDemos: "Your exercise demos",
    lockedHint: "Locked. Unlock everything with ASFIT Premium",
    medical: "ASFIT is not a substitute for medical advice. Talk to a doctor before starting a training or nutrition program, especially if you have health conditions.",
    cta: "Unlock now. ASFIT Premium",
    skip: "Fill in manually instead",
  },
  fr: {
    welcome: "Que veux-tu accomplir avec ton corps ?",
    qName: "Super ! Et comment tu t'appelles ?",
    qGender: "Tu es un homme, une femme ou divers ?",
    qAge: "Quel âge as-tu ?",
    qWeight: "Combien pèses-tu en ce moment, en kilogrammes ?",
    qHeight: "Combien mesures-tu, en centimètres ?",
    qTarget: "Et quel est ton poids cible en kilogrammes ?",
    final: () => "Intéressant ! Voilà à quoi ton corps pourrait ressembler.",
    chipsGoal: [["cut", "Perdre du poids"], ["bulk", "Prendre du muscle"], ["maintain", "Maintenir"]],
    chipsGender: [["male", "Homme"], ["female", "Femme"], ["diverse", "Divers"]],
    mic: "Répondre à voix haute",
    micListen: "Je t'écoute …",
    typePh: "… ou tape ici",
    send: "Envoyer",
    numErr: "Dis-moi un nombre, s'il te plaît. Par exemple « 80 ».",
    previewTitle: "Ton plan personnel est prêt",
    previewSub: "Voilà à quoi ton corps pourrait ressembler. Plan, objectifs quotidiens et démos d'exercices t'attendent.",
    lockKcal: "Ton objectif calorique quotidien",
    lockPlan: "Ton plan de 12 semaines",
    lockDemos: "Tes démos d'exercices",
    lockedHint: "Censuré. Débloque tout avec ASFIT Premium",
    cta: "Débloquer maintenant. ASFIT Premium",
    skip: "Remplir manuellement",
  },
  it: {
    welcome: "Cosa vuoi ottenere con il tuo corpo?",
    qName: "Ottimo! E come ti chiami?",
    qGender: "Sei maschio, femmina o diverso?",
    qAge: "Quanti anni hai?",
    qWeight: "Quanto pesi adesso, in chilogrammi?",
    qHeight: "Quanto sei alto, in centimetri?",
    qTarget: "E qual è il tuo peso obiettivo in chilogrammi?",
    final: () => "Interessante! Ecco come potrebbe apparire il tuo corpo.",
    chipsGoal: [["cut", "Dimagrire"], ["bulk", "Mettere muscoli"], ["maintain", "Mantenere"]],
    chipsGender: [["male", "Maschio"], ["female", "Femmina"], ["diverse", "Diverso"]],
    mic: "Rispondi a voce",
    micListen: "Ti ascolto …",
    typePh: "… o scrivi qui",
    send: "Invia",
    numErr: "Dimmi un numero, per favore. Ad esempio «80».",
    previewTitle: "Il tuo piano personale è pronto",
    previewSub: "Ecco come potrebbe apparire il tuo corpo. Piano, obiettivi giornalieri e demo degli esercizi ti aspettano.",
    lockKcal: "Il tuo obiettivo calorico giornaliero",
    lockPlan: "Il tuo piano di 12 settimane",
    lockDemos: "Le tue demo degli esercizi",
    lockedHint: "Censurato. Sblocca tutto con ASFIT Premium",
    cta: "Sblocca ora. ASFIT Premium",
    skip: "Compila manualmente",
  },
  es: {
    welcome: "¿Qué quieres lograr con tu cuerpo?",
    qName: "¡Genial! ¿Y cómo te llamas?",
    qGender: "¿Eres hombre, mujer o diverso?",
    qAge: "¿Cuántos años tienes?",
    qWeight: "¿Cuánto pesas ahora mismo, en kilogramos?",
    qHeight: "¿Cuánto mides, en centímetros?",
    qTarget: "¿Y cuál es tu peso objetivo en kilogramos?",
    final: () => "¡Interesante! Así podría verse tu cuerpo.",
    chipsGoal: [["cut", "Bajar de peso"], ["bulk", "Ganar músculo"], ["maintain", "Mantener"]],
    chipsGender: [["male", "Hombre"], ["female", "Mujer"], ["diverse", "Diverso"]],
    mic: "Responder hablando",
    micListen: "Te escucho …",
    typePh: "… o escribe aquí",
    send: "Enviar",
    numErr: "Dime un número, por favor. Por ejemplo «80».",
    previewTitle: "Tu plan personal está listo",
    previewSub: "Así podría verse tu cuerpo. Plan, objetivos diarios y demos de ejercicios te esperan.",
    lockKcal: "Tu objetivo diario de calorías",
    lockPlan: "Tu plan de 12 semanas",
    lockDemos: "Tus demos de ejercicios",
    lockedHint: "Censurado. Desbloquea todo con ASFIT Premium",
    cta: "Desbloquear ahora. ASFIT Premium",
    skip: "Rellenar manualmente",
  },
  tr: {
    welcome: "Vücudunla neyi başarmak istiyorsun?",
    qName: "Harika! Peki adın ne?",
    qGender: "Erkek misin, kadın mısın yoksa diğer mi?",
    qAge: "Kaç yaşındasın?",
    qWeight: "Şu anda kaç kilosun, kilogram olarak?",
    qHeight: "Boyun kaç, santimetre olarak?",
    qTarget: "Peki hedef kilon kaç kilogram?",
    final: () => "İlginç! Vücudun böyle görünebilir.",
    chipsGoal: [["cut", "Kilo vermek"], ["bulk", "Kas yapmak"], ["maintain", "Korumak"]],
    chipsGender: [["male", "Erkek"], ["female", "Kadın"], ["diverse", "Diğer"]],
    mic: "Sesli cevap ver",
    micListen: "Dinliyorum …",
    typePh: "… veya buraya yaz",
    send: "Gönder",
    numErr: "Lütfen bana bir sayı söyle. Örneğin «80».",
    previewTitle: "Kişisel planın hazır",
    previewSub: "Vücudun böyle görünebilir. Plan, günlük hedefler ve egzersiz demoları seni bekliyor.",
    lockKcal: "Günlük kalori hedefin",
    lockPlan: "12 haftalık planın",
    lockDemos: "Egzersiz demoların",
    lockedHint: "Sansürlü. ASFIT Premium ile her şeyin kilidini aç",
    cta: "Şimdi aç. ASFIT Premium",
    skip: "Manuel doldur",
  },
  pt: {
    welcome: "O que você quer alcançar com o seu corpo?",
    qName: "Ótimo! E qual é o seu nome?",
    qGender: "Você é homem, mulher ou outro?",
    qAge: "Quantos anos você tem?",
    qWeight: "Quanto você pesa agora, em quilogramas?",
    qHeight: "Quanto você mede, em centímetros?",
    qTarget: "E qual é o seu peso desejado em quilogramas?",
    final: () => "Interessante! É assim que seu corpo poderia ficar.",
    chipsGoal: [["cut", "Perder peso"], ["bulk", "Ganhar músculo"], ["maintain", "Manter"]],
    chipsGender: [["male", "Homem"], ["female", "Mulher"], ["diverse", "Outro"]],
    mic: "Responder por voz",
    micListen: "Estou ouvindo você …",
    typePh: "… ou digite aqui",
    send: "Enviar",
    numErr: "Me diga um número, por favor. Por exemplo “80”.",
    previewTitle: "Seu plano pessoal está pronto",
    previewSub: "É assim que seu corpo poderia ficar. Plano, metas diárias e demonstrações de exercícios esperam por você.",
    lockKcal: "Sua meta diária de calorias",
    lockPlan: "Seu plano de 12 semanas",
    lockDemos: "Suas demonstrações de exercícios",
    lockedHint: "Censurado. Desbloqueie tudo com o ASFIT Premium",
    cta: "Desbloquear agora. ASFIT Premium",
    skip: "Preencher manualmente",
  },
  ru: {
    welcome: "Чего ты хочешь добиться со своим телом?",
    qName: "Отлично! А как тебя зовут?",
    qGender: "Ты мужчина, женщина или другое?",
    qAge: "Сколько тебе лет?",
    qWeight: "Сколько ты сейчас весишь, в килограммах?",
    qHeight: "Какой у тебя рост, в сантиметрах?",
    qTarget: "А какой у тебя целевой вес в килограммах?",
    final: () => "Интересно! Вот как могло бы выглядеть твоё тело.",
    chipsGoal: [["cut", "Похудеть"], ["bulk", "Набрать мышцы"], ["maintain", "Удержать вес"]],
    chipsGender: [["male", "Мужчина"], ["female", "Женщина"], ["diverse", "Другое"]],
    mic: "Ответить голосом",
    micListen: "Слушаю тебя …",
    typePh: "… или напиши здесь",
    send: "Отправить",
    numErr: "Назови мне число, пожалуйста. Например «80».",
    previewTitle: "Твой личный план готов",
    previewSub: "Вот как могло бы выглядеть твоё тело. Тебя ждут план, дневные цели и демо упражнений.",
    lockKcal: "Твоя дневная норма калорий",
    lockPlan: "Твой план на 12 недель",
    lockDemos: "Твои демо упражнений",
    lockedHint: "Скрыто. Разблокируй всё с ASFIT Premium",
    cta: "Разблокировать сейчас. ASFIT Premium",
    skip: "Заполнить вручную",
  },
  pl: {
    welcome: "Co chcesz osiągnąć ze swoim ciałem?",
    qName: "Super! A jak masz na imię?",
    qGender: "Jesteś mężczyzną, kobietą czy osobą inną?",
    qAge: "Ile masz lat?",
    qWeight: "Ile teraz ważysz, w kilogramach?",
    qHeight: "Ile masz wzrostu, w centymetrach?",
    qTarget: "A jaka jest Twoja waga docelowa w kilogramach?",
    final: () => "Ciekawe! Tak mogłoby wyglądać Twoje ciało.",
    chipsGoal: [["cut", "Schudnąć"], ["bulk", "Zbudować mięśnie"], ["maintain", "Utrzymać"]],
    chipsGender: [["male", "Mężczyzna"], ["female", "Kobieta"], ["diverse", "Inna"]],
    mic: "Odpowiedz głosem",
    micListen: "Słucham Cię …",
    typePh: "… albo wpisz tutaj",
    send: "Wyślij",
    numErr: "Podaj mi liczbę, proszę. Na przykład „80”.",
    previewTitle: "Twój osobisty plan jest gotowy",
    previewSub: "Tak mogłoby wyglądać Twoje ciało. Plan, dzienne cele i demonstracje ćwiczeń czekają na Ciebie.",
    lockKcal: "Twój dzienny cel kaloryczny",
    lockPlan: "Twój plan na 12 tygodni",
    lockDemos: "Twoje demonstracje ćwiczeń",
    lockedHint: "Ukryte. Odblokuj wszystko z ASFIT Premium",
    cta: "Odblokuj teraz. ASFIT Premium",
    skip: "Wypełnij ręcznie",
  },
  nl: {
    welcome: "Wat wil je met je lichaam bereiken?",
    qName: "Super! En hoe heet je?",
    qGender: "Ben je een man, een vrouw of anders?",
    qAge: "Hoe oud ben je?",
    qWeight: "Hoeveel weeg je op dit moment, in kilogram?",
    qHeight: "Hoe lang ben je, in centimeters?",
    qTarget: "En wat is je streefgewicht in kilogram?",
    final: () => "Interessant! Zo zou je lichaam eruit kunnen zien.",
    chipsGoal: [["cut", "Afvallen"], ["bulk", "Spieren opbouwen"], ["maintain", "Behouden"]],
    chipsGender: [["male", "Man"], ["female", "Vrouw"], ["diverse", "Anders"]],
    mic: "Hardop antwoorden",
    micListen: "Ik luister …",
    typePh: "… of typ hier",
    send: "Versturen",
    numErr: "Zeg me een getal, alsjeblieft. Bijvoorbeeld „80\".",
    previewTitle: "Je persoonlijke plan is klaar",
    previewSub: "Zo zou je lichaam eruit kunnen zien. Plan, dagelijkse doelen en oefeningdemo's staan voor je klaar.",
    lockKcal: "Je dagelijkse caloriedoel",
    lockPlan: "Je plan van 12 weken",
    lockDemos: "Je oefeningdemo's",
    lockedHint: "Vergrendeld. Ontgrendel alles met ASFIT Premium",
    cta: "Nu ontgrendelen. ASFIT Premium",
    skip: "Handmatig invullen",
  },
  ar: {
    welcome: "ماذا تريد أن تحقق مع جسمك؟",
    qName: "رائع! وما اسمك؟",
    qGender: "هل أنت ذكر أم أنثى أم آخر؟",
    qAge: "كم عمرك؟",
    qWeight: "كم وزنك حاليًا بالكيلوغرام؟",
    qHeight: "كم طولك بالسنتيمتر؟",
    qTarget: "وما وزنك المستهدف بالكيلوغرام؟",
    final: () => "مثير للاهتمام! هكذا قد يبدو جسمك.",
    chipsGoal: [["cut", "خسارة الوزن"], ["bulk", "بناء العضلات"], ["maintain", "الحفاظ على الوزن"]],
    chipsGender: [["male", "ذكر"], ["female", "أنثى"], ["diverse", "آخر"]],
    mic: "أجب بصوتك",
    micListen: "أنا أستمع إليك …",
    typePh: "… أو اكتب هنا",
    send: "إرسال",
    numErr: "قل لي رقمًا من فضلك. مثلًا «80».",
    previewTitle: "خطتك الشخصية جاهزة",
    previewSub: "هكذا قد يبدو جسمك. الخطة والأهداف اليومية وعروض التمارين بانتظارك.",
    lockKcal: "هدف سعراتك اليومي",
    lockPlan: "خطتك لـ 12 أسبوعًا",
    lockDemos: "عروض تمارينك التوضيحية",
    lockedHint: "محجوب. افتح كل شيء مع ASFIT Premium",
    cta: "افتح الآن. ASFIT Premium",
    skip: "التعبئة يدويًا",
  },
  hi: {
    welcome: "तुम अपने शरीर के साथ क्या पाना चाहते हो?",
    qName: "बढ़िया! और तुम्हारा नाम क्या है?",
    qGender: "तुम पुरुष हो, महिला या अन्य?",
    qAge: "तुम्हारी उम्र कितनी है?",
    qWeight: "अभी तुम्हारा वज़न कितना है, किलोग्राम में?",
    qHeight: "तुम्हारी लंबाई कितनी है, सेंटीमीटर में?",
    qTarget: "और तुम्हारा लक्ष्य वज़न किलोग्राम में क्या है?",
    final: () => "दिलचस्प! तुम्हारा शरीर ऐसा दिख सकता है।",
    chipsGoal: [["cut", "वज़न घटाना"], ["bulk", "मसल बनाना"], ["maintain", "बनाए रखना"]],
    chipsGender: [["male", "पुरुष"], ["female", "महिला"], ["diverse", "अन्य"]],
    mic: "बोलकर जवाब दो",
    micListen: "मैं सुन रहा हूँ …",
    typePh: "… या यहाँ टाइप करो",
    send: "भेजो",
    numErr: "मुझे एक नंबर बताओ, प्लीज़. जैसे «80»।",
    previewTitle: "तुम्हारा निजी प्लान तैयार है",
    previewSub: "तुम्हारा शरीर ऐसा दिख सकता है. प्लान, दैनिक लक्ष्य और एक्सरसाइज़ डेमो तुम्हारा इंतज़ार कर रहे हैं।",
    lockKcal: "तुम्हारा दैनिक कैलोरी लक्ष्य",
    lockPlan: "तुम्हारा 12 हफ़्तों का प्लान",
    lockDemos: "तुम्हारे एक्सरसाइज़ डेमो",
    lockedHint: "छिपा हुआ. ASFIT Premium से सब अनलॉक करो",
    cta: "अभी अनलॉक करो. ASFIT Premium",
    skip: "ख़ुद भरो",
  },
  id: {
    welcome: "Apa yang ingin kamu capai dengan tubuhmu?",
    qName: "Mantap! Siapa namamu?",
    qGender: "Kamu laki-laki, perempuan atau lainnya?",
    qAge: "Berapa usiamu?",
    qWeight: "Berapa berat badanmu sekarang, dalam kilogram?",
    qHeight: "Berapa tinggi badanmu, dalam sentimeter?",
    qTarget: "Dan berapa berat badan targetmu dalam kilogram?",
    final: () => "Menarik! Seperti inilah tubuhmu bisa terlihat.",
    chipsGoal: [["cut", "Turun berat badan"], ["bulk", "Bangun otot"], ["maintain", "Jaga berat"]],
    chipsGender: [["male", "Laki-laki"], ["female", "Perempuan"], ["diverse", "Lainnya"]],
    mic: "Jawab dengan suara",
    micListen: "Aku mendengarkan …",
    typePh: "… atau ketik di sini",
    send: "Kirim",
    numErr: "Sebutkan sebuah angka, ya. Misalnya \"80\".",
    previewTitle: "Rencana pribadimu sudah siap",
    previewSub: "Seperti inilah tubuhmu bisa terlihat. Rencana, target harian dan demo latihan menantimu.",
    lockKcal: "Target kalori harianmu",
    lockPlan: "Program 12 minggumu",
    lockDemos: "Demo latihanmu",
    lockedHint: "Disensor. Buka semuanya dengan ASFIT Premium",
    cta: "Buka sekarang. ASFIT Premium",
    skip: "Isi manual",
  },
  ja: {
    welcome: "体でどんなことを達成したい?",
    qName: "いいね!名前は何て呼べばいい?",
    qGender: "性別は男性、女性、それともその他?",
    qAge: "何歳?",
    qWeight: "今の体重は何キロ?",
    qHeight: "身長は何センチ?",
    qTarget: "じゃあ、目標体重は何キロ?",
    final: () => "いいね!あなたの体はこんなふうになれるかも。",
    chipsGoal: [["cut", "減量する"], ["bulk", "筋肉をつける"], ["maintain", "キープする"]],
    chipsGender: [["male", "男性"], ["female", "女性"], ["diverse", "その他"]],
    mic: "声で答える",
    micListen: "聞いてるよ…",
    typePh: "…またはここに入力",
    send: "送信",
    numErr: "数字で教えてね. 例えば「80」。",
    previewTitle: "あなた専用プランが完成",
    previewSub: "あなたの体はこんなふうになれるかも. プラン、1日の目標、エクササイズのデモが待ってるよ。",
    lockKcal: "あなたの1日のカロリー目標",
    lockPlan: "あなたの12週間プラン",
    lockDemos: "あなたのエクササイズデモ",
    lockedHint: "モザイク中. ASFIT Premium ですべてアンロック",
    cta: "今すぐアンロック. ASFIT Premium",
    skip: "手動で入力",
  },
  ko: {
    welcome: "몸으로 무엇을 이루고 싶나요?",
    qName: "좋아요! 이름이 뭐예요?",
    qGender: "남성, 여성, 아니면 기타인가요?",
    qAge: "나이가 어떻게 되나요?",
    qWeight: "지금 체중이 몇 킬로그램인가요?",
    qHeight: "키가 몇 센티미터인가요?",
    qTarget: "그럼 목표 체중은 몇 킬로그램인가요?",
    final: () => "흥미롭네요! 당신의 몸은 이렇게 될 수 있어요.",
    chipsGoal: [["cut", "체중 감량"], ["bulk", "근육 키우기"], ["maintain", "체중 유지"]],
    chipsGender: [["male", "남성"], ["female", "여성"], ["diverse", "기타"]],
    mic: "말로 대답하기",
    micListen: "듣고 있어요 …",
    typePh: "… 또는 여기에 입력",
    send: "보내기",
    numErr: "숫자로 말해 주세요. 예를 들어 「80」처럼요.",
    previewTitle: "나만의 플랜이 준비됐어요",
    previewSub: "당신의 몸은 이렇게 될 수 있어요. 플랜, 하루 목표, 운동 데모가 기다리고 있어요.",
    lockKcal: "나의 하루 칼로리 목표",
    lockPlan: "나의 12주 플랜",
    lockDemos: "나의 운동 데모",
    lockedHint: "가려져 있어요. ASFIT Premium으로 모두 잠금 해제",
    cta: "지금 잠금 해제. ASFIT Premium",
    skip: "직접 입력하기",
  },
  zh: {
    welcome: "你想让自己的身体达成什么目标？",
    qName: "很好！你叫什么名字？",
    qGender: "你是男性、女性，还是多元性别？",
    qAge: "你多大了？",
    qWeight: "你现在体重多少公斤？",
    qHeight: "你身高多少厘米？",
    qTarget: "那你的目标体重是多少公斤？",
    final: () => "有意思！你的身体可以变成这样。",
    chipsGoal: [["cut", "减重"], ["bulk", "增肌"], ["maintain", "保持体重"]],
    chipsGender: [["male", "男"], ["female", "女"], ["diverse", "多元"]],
    mic: "语音回答",
    micListen: "我在听……",
    typePh: "……或在这里输入",
    send: "发送",
    numErr: "请告诉我一个数字——比如“80”。",
    previewTitle: "你的个人计划已就绪",
    previewSub: "你的身体可以变成这样——计划、每日目标和动作演示都在等你。",
    lockKcal: "你的每日卡路里目标",
    lockPlan: "你的 12 周计划",
    lockDemos: "你的动作演示",
    lockedHint: "已遮挡——用 ASFIT Premium 解锁全部",
    cta: "立即解锁——ASFIT Premium",
    skip: "改为手动填写",
  },
};
export const aiT = (lang) => ({ ...AI.en, ...(AI[String(lang || "de").slice(0, 2)] || {}) });

// ---------------------------------------------------------------------------
// Der ASFIT-Orb: Echtzeit-Canvas-Animation in Flaggschiff-Qualität.
// Eine wogende, kreisförmige Stimmwelle aus Licht, umkreist von glühenden
// Partikeln, mit atmendem Kern — 60 fps, additives Leuchten, nie derselbe
// Moment zweimal. Zustände: idle (ruhiges Atmen), speak (rhythmisches
// Sprechen), listen (energisch, hellwach).
export function AsfitOrb({ state = "idle", size = 190, onClick }) {
  const ref = useRef(null);
  const stRef = useRef(state);
  stRef.current = state;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    // Hohe Auflösung: bis zu 4-fach, damit die Kugel auch auf 3x-Displays gestochen scharf ist
    const dpr = Math.min(4, Math.max(2, (window.devicePixelRatio || 1) * 1.5));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    // feines Rauschen gegen sichtbare Farbstufen in den Verläufen (einmal erzeugt)
    const noise = document.createElement("canvas");
    noise.width = 128;
    noise.height = 128;
    const nctx = noise.getContext("2d");
    const nd = nctx.createImageData(128, 128);
    for (let i = 0; i < nd.data.length; i += 4) {
      const v = Math.random() * 255;
      nd.data[i] = v;
      nd.data[i + 1] = v;
      nd.data[i + 2] = v;
      nd.data[i + 3] = 255;
    }
    nctx.putImageData(nd, 0, 0);
    const noisePat = ctx.createPattern(noise, "repeat");
    if (noisePat && noisePat.setTransform && window.DOMMatrix) noisePat.setTransform(new DOMMatrix().scale(1 / dpr));
    const cx = size / 2;
    const cy = size / 2;
    const R = size * 0.32; // Platz lassen, damit der weiche Rand nicht am Bildrand abgeschnitten wird
    // Weiche Farbwolken in der Kugel (wie ein Sprachassistent): jede kreist langsam auf eigener Bahn
    const BLOBS = [
      { c: "255,255,255", r: 0.62, a: 0.0, sp: 0.35, orbit: 0.42, alpha: 0.85 },
      { c: "150,205,255", r: 0.75, a: 2.1, sp: -0.27, orbit: 0.38, alpha: 0.9 },
      { c: "37,133,255", r: 0.9, a: 4.0, sp: 0.21, orbit: 0.33, alpha: 0.95 },
      { c: "20,92,230", r: 0.7, a: 1.2, sp: -0.4, orbit: 0.45, alpha: 0.8 },
      { c: "120,190,255", r: 0.55, a: 3.3, sp: 0.5, orbit: 0.5, alpha: 0.75 },
    ];
    let raf = 0;
    let t = 0;
    let energy = 0; // weiche Überblendung zwischen den Zuständen
    let pulse = 1;
    const draw = () => {
      const st = stRef.current;
      const target = st === "listen" ? 1 : st === "speak" ? 0.7 : 0.25;
      energy += (target - energy) * 0.05;
      t += 0.016 * (0.6 + energy * 1.4);
      ctx.clearRect(0, 0, size, size);

      // Grösse folgt der „Stimme": beim Sprechen pulsiert die Kugel, beim Zuhören atmet sie
      const voice = st === "speak" ? Math.abs(Math.sin(t * 5.2) * Math.sin(t * 2.3) + 0.4 * Math.sin(t * 9.1)) : 0;
      const breathe = Math.sin(t * (st === "listen" ? 3.2 : 1.4)) * (0.015 + energy * 0.025);
      const pulseTarget = 1 + breathe + voice * 0.09;
      pulse += (pulseTarget - pulse) * 0.25;
      const r = R * pulse;

      // Kein harter Rand: die Kugel wird grösser gezeichnet und am Ende weich ausgeblendet,
      // so läuft sie stufenlos in den Hintergrund aus.
      const E = r * 1.45;
      ctx.save();

      // Grundfarbe: Blau, oben heller
      const base = ctx.createLinearGradient(cx, cy - E, cx, cy + E);
      base.addColorStop(0, "#BFE0FF");
      base.addColorStop(0.45, "#3D95FF");
      base.addColorStop(1, "#1452C8");
      ctx.fillStyle = base;
      ctx.fillRect(cx - E, cy - E, E * 2, E * 2);

      // wandernde Wolken
      for (const b of BLOBS) {
        const ang = b.a + t * b.sp;
        const orb = r * b.orbit * (1 + energy * 0.25);
        const bx = cx + Math.cos(ang) * orb;
        const by = cy + Math.sin(ang * 1.3) * orb * 0.8;
        const br = r * b.r * (1 + Math.sin(t * 1.7 + b.a) * 0.08);
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        g.addColorStop(0, `rgba(${b.c},${b.alpha})`);
        g.addColorStop(1, `rgba(${b.c},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glanzlicht oben links und weicher Schatten unten für Tiefe
      const hi = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45, 0, cx - r * 0.35, cy - r * 0.45, r * 0.7);
      hi.addColorStop(0, "rgba(255,255,255,0.55)");
      hi.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hi;
      ctx.fillRect(cx - E, cy - E, E * 2, E * 2);
      // Dithering: hauchdünnes Rauschen glättet die Verläufe
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = 0.022;
      ctx.fillStyle = noisePat;
      ctx.fillRect(cx - E, cy - E, E * 2, E * 2);
      ctx.globalAlpha = 1;
      // weiche Ausblendung nach aussen
      ctx.globalCompositeOperation = "destination-in";
      const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, E);
      fade.addColorStop(0, "rgba(0,0,0,1)");
      fade.addColorStop(0.55, "rgba(0,0,0,1)");
      fade.addColorStop(0.72, "rgba(0,0,0,0.75)");
      fade.addColorStop(0.86, "rgba(0,0,0,0.28)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = "source-over";
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);
  return <canvas ref={ref} data-ai-orb onClick={onClick} style={{ width: size, height: size, cursor: "pointer", display: "block" }} />;
}

const SR = () => (typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null;
const srLang = (l) => ({ de: "de-DE", en: "en-GB", fr: "fr-FR", it: "it-IT", es: "es-ES", tr: "tr-TR", pt: "pt-BR", ru: "ru-RU", pl: "pl-PL", nl: "nl-NL", ar: "ar-SA", hi: "hi-IN", id: "id-ID", ja: "ja-JP", ko: "ko-KR", zh: "zh-CN" }[String(l).slice(0, 2)] || "en-GB");
// Sinnvolle Bereiche für Zahlen-Antworten (gleiche Grenzen wie im manuellen Formular; ASFIT ab 16)
export const OB_RANGES = { age: [16, 100], weight: [30, 300], height: [100, 250], target: [30, 300] };
const inRange = (field, n) => { const r = OB_RANGES[field]; return !r || (Number.isFinite(n) && n >= r[0] && n <= r[1]); };

// Auf kleinen iPhones (z. B. SE) kleinerer Orb, damit Frage, Tippfeld und Angaben-Karte nicht überlappen
const isShort = () => typeof window !== "undefined" && window.innerHeight < 700;
const orbSize = () => (isShort() ? 120 : 210);

const firstNumber = (s) => {
  const m = String(s).replace(",", ".").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
};

// Nennt jemand im Ersatz-Onboarding mehrere Angaben in einem Satz, werden die noch leeren Felder
// gleich mit ausgefüllt — die App fragt dann nur noch, was wirklich fehlt.
const fillExtras = (text, d, skip) => {
  const x = " " + String(text).toLowerCase().replace(/(\d),(\d)/g, "$1.$2") + " ";
  const empty = (k) => k !== skip && (d[k] == null || d[k] === "");
  if (empty("goal")) {
    if (/abneh|verlier|lose|weniger|schlank/.test(x)) d.goal = "cut";
    else if (/muskel|muscle|aufbau|build|masse/.test(x)) d.goal = "bulk";
    else if (/halten|maintain|bleib/.test(x)) d.goal = "maintain";
  }
  if (empty("gender")) {
    if (/\b(male|man|mann|männlich)\b/.test(x) && !/female|weiblich/.test(x)) d.gender = "male";
    else if (/\b(female|woman|frau|weiblich)\b/.test(x)) d.gender = "female";
  }
  if (empty("name")) {
    const m = String(text).match(/(?:my name is|i am|i'm|ich heisse|ich heiße|mein name ist|ich bin)\s+([A-Za-zÀ-ÿ]{2,20})/i);
    if (m && !/^(male|female|\d)/i.test(m[1]) && !/^(männlich|weiblich|ein|eine)$/i.test(m[1])) d.name = m[1].charAt(0).toUpperCase() + m[1].slice(1);
  }
  if (empty("age")) {
    const m = x.match(/(\d{1,2})\s*(?:years|year|yrs|y\/o|jahre|jahr|j\.)/);
    if (m) d.age = Number(m[1]);
  }
  if (empty("height")) {
    const m = x.match(/(\d{3}(?:\.\d)?)\s*cm/) || x.match(/\b(1\.\d{2})\s*m\b/);
    if (m) d.height = Number(m[1]) < 3 ? Math.round(Number(m[1]) * 100) : Math.round(Number(m[1]));
  }
  // Kilo-Angaben: eine nach "target/ziel/auf/to" ist das Zielgewicht, die andere das aktuelle Gewicht
  const kgs = [...x.matchAll(/(\d{2,3}(?:\.\d)?)\s*(?:kg|kilo)/g)].map((m) => ({ v: Number(m[1]), at: m.index }));
  for (const k of kgs) {
    const before = x.slice(Math.max(0, k.at - 25), k.at);
    const isTarget = /target|ziel|goal|auf |down to|reach|erreichen|möchte|want/.test(before);
    if (isTarget && empty("target")) d.target = k.v;
    else if (!isTarget && empty("weight")) d.weight = k.v;
  }
  return d;
};

// Auswahl-Screen: KI-Gespräch oder manuelles Formular
export function OnboardModePick({ lang, onPick }) {
  const t = aiT(lang);
  const card = (emoji, title, sub, mode, highlight) => (
    <div
      data-ob-mode={mode}
      onClick={() => onPick(mode)}
      style={{ padding: "22px 18px", borderRadius: 18, marginBottom: 14, cursor: "pointer", textAlign: "center", background: highlight ? C.goldSoft : C.surface, border: `2px solid ${highlight ? C.gold : C.border}` }}
    >
      <div style={{ fontSize: 34, marginBottom: 8 }}>{emoji}</div>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 16.5, fontWeight: 700, color: C.text }}>{title}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: C.dim, marginTop: 5, lineHeight: 1.45 }}>{sub}</div>
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 24px 28px", justifyContent: "center" }}>
      <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: C.text, textAlign: "center", margin: "0 0 24px" }}>{t.pickTitle}</h2>
      {card("🎙️", t.pickAi, t.pickAiSub, "ai", true)}
      {card("✍️", t.pickManual, t.pickManualSub, "manual", false)}
    </div>
  );
}

// Das KI-Gespräch: Vollbild-Spracherlebnis OHNE Chat. Zuerst wird das echte
// Live-Gespräch versucht (OpenAI-Echtzeitmodell per WebRTC — hört zu, versteht,
// antwortet frei wie ChatGPT). Scheitert Verbindung oder Mikrofon, übernimmt
// nahtlos das bewährte Clip-Onboarding.
// Das Gespräch läuft in der Sprache des iPhones (bzw. Geräts) des Nutzers, nicht in der App-Sprache.
// Nicht unterstützte Sprachen fallen auf Englisch zurück; per Sprache wechseln geht weiterhin.
export function AiOnboarding({ onDone, onManual }) {
  const [mode, setMode] = useState("live"); // live | clips
  const [lang, setLang] = useState(null);
  useEffect(() => {
    let on = true;
    getDeviceLang().then((l) => on && setLang(l));
    return () => {
      on = false;
    };
  }, []);
  if (!lang) return null;
  if (mode === "clips") return <AiVoiceOnboarding lang={lang} onDone={onDone} onManual={onManual} />;
  return <LiveVoiceOnboarding lang={lang} onDone={onDone} onManual={onManual} onFallback={() => setMode("clips")} />;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";

// iPhone: Sprachmodus von Apple (Echo-Unterdrückung, Lautsprecher). Ältere App-Versionen haben das
// Plugin nicht; dann bleibt das Unterbrechen aus, damit die KI sich nicht selbst ins Wort fällt.
const AsfitAudio = registerPlugin("AsfitAudio");
const isIOSNative = () => {
  try {
    if (import.meta.env.DEV && typeof window !== "undefined" && window.__forceIOSPath) return true; // nur zum Testen im Browser
    return Capacitor.getPlatform() === "ios";
  } catch {
    return false;
  }
};
const hasVoiceMode = () => isIOSNative() && Capacitor.isPluginAvailable("AsfitAudio");
const rtCaps = () => ["set_language", ...(!isIOSNative() || hasVoiceMode() ? ["barge_in"] : [])];
const rtLang = (lang) => {
  const s2 = String(lang || "de").slice(0, 2);
  return FIELD_LABELS[s2] ? s2 : "en";
};
const fetchTicket = (l2) =>
  fetch(API_BASE + "/api/ai/realtime-session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ lang: l2, caps: rtCaps() }),
  })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
// Sprache des Geräts: auf dem Handy direkt vom System (die WebView meldet sonst oft nur die
// Sprache, in die die App übersetzt ist), im Browser aus den Browser-Einstellungen.
// "de-CH" -> "de", "fil" -> "tl", "no" -> "nb" usw.
const normLang = (code) => {
  const base = String(code || "en").toLowerCase().split(/[-_]/)[0];
  return LANG_ALIASES[base] || base;
};
const browserLang = () => {
  try {
    return normLang((navigator.languages && navigator.languages[0]) || navigator.language || "en");
  } catch {
    return "en";
  }
};
let deviceLangP = null;
export function getDeviceLang() {
  if (!deviceLangP) {
    deviceLangP = (async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          const r = await Device.getLanguageCode();
          if (r && r.value) return normLang(r.value);
        }
      } catch {}
      return browserLang();
    })();
  }
  return deviceLangP;
}
// Ticket schon während des Intros holen, damit die KI ohne Pause zu sprechen beginnt
let rtPrewarm = null;
// Fertige Begrüssung (Ton in der KI-Stimme) — auf dem iPhone sofort nach "Erlauben" abgespielt,
// während sich die Live-Verbindung im Hintergrund aufbaut.
let greetP = null;
let curGreetEl = null;
function prewarmGreeting(l2) {
  if (greetP && greetP.l2 === l2) return;
  const p = fetch(API_BASE + "/api/ai/greeting", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang: l2 }) })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (!j || !j.audio || !j.text) return null;
      const bin = atob(j.audio);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return { text: String(j.text).slice(0, 300), url: URL.createObjectURL(new Blob([u8], { type: "audio/mpeg" })) };
    })
    .catch(() => null);
  const entry = { l2, p, v: null };
  greetP = entry;
  p.then((v) => (entry.v = v));
}
let voiceDiagCount = 0;
function voiceDiag(msg) {
  if (voiceDiagCount++ >= 4) return;
  try {
    fetch(API_BASE + "/api/client-error", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ where: "voice", msg: String(msg).slice(0, 280), platform: Capacitor.getPlatform(), version: "voice5" }),
    }).catch(() => {});
  } catch {}
}
// Komplette Verbindung zur KI (Ticket + WebRTC + Datenkanal) schon beim App-Start aufbauen.
// Das dauert einige Sekunden — so ist sie fertig, wenn der Gesprächs-Bildschirm erscheint, und die KI
// kann innerhalb von etwa einer Sekunde sprechen. Die Mikrofon-Spur wird später eingesetzt (replaceTrack).
let rtConn = null;
async function buildConn(l2, ticketP, mic) {
  const ticket = await ticketP;
  if (!ticket || !ticket.client_secret) return null;
  const pc = new RTCPeerConnection();
  const conn = { pc, ticket, open: false, queue: [], stream: null, onOpen: null, onMessage: null, onTrack: null, onClose: null };
  pc.ontrack = (e) => {
    conn.stream = e.streams[0];
    if (conn.onTrack) conn.onTrack(e.streams[0]);
  };
  if (mic) {
    mic.getTracks().forEach((t) => pc.addTrack(t, mic));
    conn.withMic = true;
  } else conn.tr = pc.addTransceiver("audio", { direction: "sendrecv" });
  const dc = pc.createDataChannel("oai-events");
  conn.dc = dc;
  dc.onopen = () => {
    conn.open = true;
    if (conn.onOpen) conn.onOpen();
  };
  dc.onmessage = (m) => (conn.onMessage ? conn.onMessage(m) : conn.queue.push(m));
  dc.onclose = () => conn.onClose && conn.onClose();
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  const aRes = await fetch("https://api.openai.com/v1/realtime/calls?model=" + encodeURIComponent(ticket.model), {
    method: "POST",
    headers: { authorization: "Bearer " + ticket.client_secret, "content-type": "application/sdp" },
    body: offer.sdp,
  });
  if (!aRes.ok) {
    try { pc.close(); } catch {}
    return null;
  }
  await pc.setRemoteDescription({ type: "answer", sdp: await aRes.text() });
  return conn;
}
// Läuft das Vorbereiten noch (Gerätesprache wird gelesen), wartet der Gesprächs-Bildschirm darauf,
// statt eine zweite Verbindung zu starten.
let rtPrewarmRun = null;
export function prewarmRealtime() {
  rtPrewarmRun = prewarmRealtimeInner().catch(() => {});
  return rtPrewarmRun;
}
async function prewarmRealtimeInner() {
  const l2 = rtLang(await getDeviceLang());
  if (rtPrewarm && rtPrewarm.l2 === l2 && Date.now() - rtPrewarm.at < 7 * 60 * 1000) return;
  rtPrewarm = { l2, at: Date.now(), p: fetchTicket(l2) };
  if (isIOSNative()) prewarmGreeting(l2);
  if (typeof RTCPeerConnection === "undefined" || isIOSNative()) return;
  // Nicht übernommene Vorab-Verbindungen nach 8 Minuten schliessen (z. B. wenn jemand das Formular wählt)
  const entry = { l2, at: Date.now(), p: buildConn(l2, rtPrewarm.p).catch(() => null) };
  rtConn = entry;
  setTimeout(() => {
    if (rtConn === entry) {
      rtConn = null;
      entry.p.then((c) => c && c.pc.close()).catch(() => {});
    }
  }, 8 * 60 * 1000);
}
const takeConn = async (l2) => {
  if (rtPrewarmRun) await rtPrewarmRun;
  const w = rtConn;
  rtConn = null;
  if (w && w.l2 === l2 && Date.now() - w.at < 8 * 60 * 1000) {
    rtPrewarm = null; // das Ticket steckt schon in dieser Verbindung
    return w.p.then((c) => (c && c.pc.connectionState !== "closed" && c.pc.connectionState !== "failed" ? c : buildConn(l2, takeTicket(l2)).catch(() => null)));
  }
  if (w) w.p.then((c) => c && c.pc.close()).catch(() => {});
  return buildConn(l2, takeTicket(l2)).catch(() => null);
};
const takeTicket = (l2) => {
  const w = rtPrewarm;
  rtPrewarm = null;
  if (w && w.l2 === l2 && Date.now() - w.at < 8 * 60 * 1000) return w.p.then((t) => t || fetchTicket(l2));
  return fetchTicket(l2);
};

// Live-Gespräch mit OpenAIs Echtzeit-Modell: Audio in beide Richtungen per WebRTC,
// die KI stellt die Fragen frei, versteht die Antworten selbst und füllt die
// Felder über Werkzeug-Aufrufe (set_field/finish). Der API-Schlüssel bleibt auf
// dem Server — die App holt sich nur ein kurzlebiges Ticket.
function LiveVoiceOnboarding({ lang, onDone, onManual, onFallback }) {
  const s2 = String(lang || "de").slice(0, 2);
  const l2 = FIELD_LABELS[s2] ? s2 : "en";
  const FL = FIELD_LABELS[l2];
  const [state, setState] = useState("speak");
  const [liveCap, setLiveCap] = useState(""); // Untertitel: was die KI gerade sagt
  const [data, setData] = useState({});
  const [step, setStep] = useState("talk"); // talk | preview
  const [needsTap, setNeedsTap] = useState(false);
  const connRef = useRef(null);
  const dataRef = useRef({});
  const doneRef = useRef(false);
  const fellRef = useRef(false);

  const cleanup = () => {
    if (curGreetEl) {
      try {
        curGreetEl.pause();
      } catch {}
      curGreetEl = null;
    }
    const c = connRef.current;
    connRef.current = null;
    if (!c) return;
    try {
      if (c.dc) c.dc.close();
    } catch {}
    try {
      if (c.pc) c.pc.close();
    } catch {}
    try {
      if (c.mic) c.mic.getTracks().forEach((t) => t.stop());
    } catch {}
    try {
      if (c.audioEl) c.audioEl.srcObject = null;
    } catch {}
    if (hasVoiceMode()) AsfitAudio.stopVoiceChat().catch(() => {});
  };
  const fallback = () => {
    if (fellRef.current || doneRef.current) return;
    fellRef.current = true;
    cleanup();
    onFallback();
  };

  const replyAfterDoneRef = useRef(false);
  const applyField = (field, value) => {
    let bad = null;
    const d = { ...dataRef.current };
    const v = String(value == null ? "" : value).trim();
    if (field === "goal") {
      if (["cut", "bulk", "maintain"].includes(v)) d.goal = v;
    } else if (field === "gender") {
      if (["male", "female", "diverse"].includes(v)) d.gender = v;
    } else if (field === "name") {
      const n = v.split(/\s+/)[0] || "";
      if (n) d.name = n.charAt(0).toUpperCase() + n.slice(1);
    } else {
      const n = parseFloat(v.replace(",", "."));
      if (Number.isFinite(n)) {
        const val = field === "height" ? (n < 3 ? Math.round(n * 100) : Math.round(n)) : field === "weight" || field === "target" ? Math.round(n * 10) / 10 : Math.round(n);
        if (inRange(field, val)) d[field] = val;
        else bad = { field, value: val, allowed: OB_RANGES[field] };
      } else bad = { field, value: v, allowed: OB_RANGES[field] || null };
    }
    dataRef.current = d;
    setData(d);
    return bad;
  };

  const previewTimerRef = useRef(null);
  const goPreview = () => {
    clearTimeout(previewTimerRef.current);
    cleanup();
    setStep("preview");
  };
  const finishTalk = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    // Die Vorschau kommt erst, wenn der Schlusssatz FERTIG gesprochen ist
    // (output_audio_buffer.stopped) — dieser Timer ist nur das Sicherheitsnetz.
    previewTimerRef.current = setTimeout(goPreview, 9000);
  };

  const connect = async () => {
    try {
      // Ticket und Mikrofon-Freigabe GLEICHZEITIG: die Browser-Anfrage erscheint
      // sofort beim Öffnen, und während der Nutzer „Erlauben" drückt, ist das
      // Ticket längst geholt — die KI spricht direkt danach los.
      // (Echo-Entfernung ist entscheidend: ohne sie hört die KI ihre eigene
      // Stimme aus dem Lautsprecher und fühlt sich ständig unterbrochen.)
      // SCHNELLSTART: Die Verbindung zur KI wird schon beim App-Start vorbereitet. Die Mikrofon-Anfrage
      // erscheint sofort. Gesprochen und abgespielt wird aber erst NACH "Erlauben": Auf dem iPhone stellt
      // die Mikrofon-Freigabe die Tonsitzung um — ein vorher gestarteter Ton bleibt sonst stumm.
      const t0 = Date.now();
      const diag = { pre: 0, rebuilt: 0 };
      const micP = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      micP.catch(() => {});
      const iosPath = isIOSNative();
      const connP = iosPath ? Promise.resolve(null) : takeConn(l2);
      let mic;
      try {
        mic = await micP;
      } catch (e) {
        voiceDiag("mic-denied " + ((e && e.name) || ""));
        connP.then((c) => c && c.pc.close()).catch(() => {});
        if (!fellRef.current) fallback();
        return;
      }
      diag.mic = Date.now() - t0;
      const waitOpen = (c, ms) =>
        new Promise((res) => {
          if (!c) return res(false);
          if (c.open) return res(true);
          const prev = c.onOpen;
          const tm = setTimeout(() => res(false), ms);
          c.onOpen = () => {
            clearTimeout(tm);
            if (prev) prev();
            res(true);
          };
        });
      if (iosPath && hasVoiceMode()) {
        try {
          await AsfitAudio.startVoiceChat();
        } catch {}
        // Die Umstellung kann die laufende Aufnahme stumm schalten: Mikrofon in der fertigen
        // Tonsitzung neu starten (Freigabe besteht schon, keine zweite Abfrage).
        try {
          const mic2 = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          mic.getTracks().forEach((t) => t.stop());
          mic = mic2;
          diag.recap = 1;
        } catch (e) {
          diag.recap = (e && e.name) || "err";
        }
      }
      let greetText = null;
      let greetDone = false;
      const g = iosPath && greetP && greetP.l2 === l2 ? greetP.v : null;
      if (g) {
        greetText = g.text;
        const el = new Audio(g.url);
        el.volume = 1;
        curGreetEl = el;
        // Während die Begrüssung läuft, sendet das Mikrofon Stille (die KI soll sich nicht selbst hören)
        mic.getAudioTracks().forEach((t) => (t.enabled = false));
        const greetEnd = () => {
          if (greetDone) return;
          greetDone = true;
          const m = (connRef.current && connRef.current.mic) || mic;
          m.getAudioTracks().forEach((t) => (t.enabled = true));
          if (!fellRef.current && !doneRef.current) setState("listen");
        };
        el.onended = greetEnd;
        el.onerror = greetEnd;
        setTimeout(greetEnd, 12000);
        setState("speak");
        const pp = el.play();
        if (pp && pp.then)
          pp.then(() => (diag.clip = Date.now() - t0)).catch((e) => {
            diag.clipErr = (e && e.name) || "err";
            greetText = null;
            greetEnd();
          });
      }
      let conn = iosPath ? await buildConn(l2, takeTicket(l2), mic).catch(() => null) : await connP;
      diag.pre = conn && conn.open ? 1 : 0;
      // Vorbereitete Verbindung nicht bereit (z. B. Netzwechsel)? Dann frisch aufbauen.
      if (!(await waitOpen(conn, 3000))) {
        if (conn) try { conn.pc.close(); } catch {}
        diag.rebuilt = 1;
        conn = await buildConn(l2, fetchTicket(l2), iosPath ? mic : undefined).catch(() => null);
        if (!(await waitOpen(conn, 9000))) {
          voiceDiag("no-connection " + JSON.stringify(diag) + " ice " + (conn ? conn.pc.iceConnectionState : "-"));
          mic.getTracks().forEach((t) => t.stop());
          if (conn) try { conn.pc.close(); } catch {}
          if (!fellRef.current) fallback();
          return;
        }
      }
      if (fellRef.current) {
        mic.getTracks().forEach((t) => t.stop());
        try { conn.pc.close(); } catch {}
        return;
      }
      diag.open = Date.now() - t0;
      const { pc, dc, tr } = conn;
      const { instructionsTemplate } = conn.ticket;
      connRef.current = { pc, dc, mic, audioEl: null };
      if (!conn.withMic) {
        try {
          await tr.sender.replaceTrack(mic.getAudioTracks()[0]);
        } catch (e) {
          diag.replace = (e && e.name) || "err";
        }
      }
      // Sprachmodus (iPhone: oben schon vor dem Verbindungsaufbau eingeschaltet)
      if (hasVoiceMode() && !iosPath) {
        try {
          await AsfitAudio.startVoiceChat();
        } catch {}
      }
      const audioEl = new Audio();
      audioEl.autoplay = true;
      connRef.current.audioEl = audioEl;
      const loudSpeaker = () => {};
      const playStream = (stream) => {
        audioEl.srcObject = stream;
        audioEl.volume = 1;
        const p = audioEl.play();
        // Sollte die Wiedergabe gesperrt sein, wartet der Orb auf einen Tipp
        if (p && p.catch) p.catch((e) => { diag.play = (e && e.name) || "blocked"; setNeedsTap(true); });
      };
      conn.onTrack = playStream;
      if (conn.stream) playStream(conn.stream);
      let heard = false;
      setTimeout(() => {
        if (!heard && !fellRef.current && !doneRef.current) voiceDiag("no-audio " + JSON.stringify(diag) + " ice " + pc.iceConnectionState + " paused " + audioEl.paused);
      }, 10000);
      const markHeard = () => {
        if (heard) return;
        heard = true;
        diag.audio = Date.now() - t0;
        voiceDiag("ok " + JSON.stringify(diag));
      };
      if (greetText) {
        try {
          dc.send(JSON.stringify({ type: "conversation.item.create", item: { type: "message", role: "system", content: [{ type: "input_text", text: "You have ALREADY greeted the user and asked your first question, saying exactly: \"" + greetText.replace(/"/g, "'") + "\". Do NOT greet again and do not repeat that question. Wait for the user's answer and continue the conversation from there." }] } }));
        } catch {}
        markHeard();
      } else {
        setState("speak");
        try {
          dc.send(JSON.stringify({ type: "response.create" }));
        } catch {}
      }
      let speechCount = 0;
      const sender = pc.getSenders().find((x) => x.track && x.track.kind === "audio") || (tr && tr.sender);
      const recoverMic = async (why) => {
        if (fellRef.current || doneRef.current || !connRef.current || !sender) return;
        diag.recover = (diag.recover || 0) + 1;
        diag.why = why;
        if (diag.recover > 3) return;
        try {
          const m = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          const old = connRef.current.mic;
          connRef.current.mic = m;
          await sender.replaceTrack(m.getAudioTracks()[0]);
          if (old) old.getTracks().forEach((t) => t.stop());
          watchTrack(m.getAudioTracks()[0]);
        } catch (e) {
          diag.recoverErr = (e && e.name) || "err";
        }
      };
      const watchTrack = (trk) => {
        if (!trk) return;
        trk.onmute = () => setTimeout(() => { if (trk.muted && trk.readyState === "live") recoverMic("mute"); }, 700);
        trk.onended = () => recoverMic("ended");
        if (trk.muted) setTimeout(() => { if (trk.muted) recoverMic("muted-start"); }, 700);
      };
      watchTrack(mic.getAudioTracks()[0]);
      setTimeout(async () => {
        if (fellRef.current || doneRef.current || !connRef.current) return;
        const trk = connRef.current.mic && connRef.current.mic.getAudioTracks()[0];
        const info = { speech: speechCount, muted: trk ? trk.muted : "-", state: trk ? trk.readyState : "-" };
        try {
          const st = await pc.getStats();
          st.forEach((r) => {
            if (r.type === "outbound-rtp" && r.kind === "audio") info.sent = r.bytesSent;
            if (r.type === "media-source" && r.kind === "audio") info.level = Math.round((r.audioLevel || 0) * 1000) / 1000;
          });
        } catch {}
        voiceDiag("mic " + JSON.stringify(info) + " " + JSON.stringify(diag));
      }, 25000);
      conn.onClose = () => {
        if (!doneRef.current) fallback();
      };
      conn.onMessage = (m) => {
        let ev;
        try {
          ev = JSON.parse(m.data);
        } catch {
          return;
        }
        const t = ev.type || "";
        if (t === "response.created") setLiveCap("");
        if ((t === "response.output_audio_transcript.delta" || t === "response.audio_transcript.delta") && ev.delta) setLiveCap((c) => (c + ev.delta).slice(-260));
        if ((t === "response.output_audio_transcript.done" || t === "response.audio_transcript.done") && ev.transcript) setLiveCap(String(ev.transcript).slice(-260));
        if (import.meta.env.DEV) (window.__rtLog = window.__rtLog || []).push(t + (ev.item && ev.item.type === "function_call" && t === "response.output_item.done" ? " " + ev.item.name + " " + ev.item.arguments : "") + (ev.error ? " ERR " + JSON.stringify(ev.error) : "") + (t === "response.done" ? " " + (ev.response && ev.response.status) : "") + (t === "response.output_audio_transcript.done" ? " SAY: " + ev.transcript : ""));
        // OpenAI meldet einen Fehler (z. B. Guthaben leer) oder bricht die Antwort ab: nicht stumm bleiben,
        // sondern sofort auf das Clip-Onboarding wechseln
        const errCode = (ev.error && (ev.error.code || ev.error.type)) || (ev.response && ev.response.status_details && ev.response.status_details.error && (ev.response.status_details.error.code || ev.response.status_details.error.type)) || "";
        const fatal = /quota|credit|billing|api_key|session_expired|authentication|server_error|rate_limit/i.test(String(errCode));
        if (!doneRef.current && ((t === "error" && fatal) || (t === "response.done" && ev.response && ev.response.status === "failed"))) {
          fallback();
          return;
        }
        // Antwort mit Werkzeug-Aufrufen ist fertig: jetzt EINMAL weitersprechen lassen
        if (t === "response.done" && replyAfterDoneRef.current && !doneRef.current) {
          replyAfterDoneRef.current = false;
          try {
            dc.send(JSON.stringify({ type: "response.create" }));
          } catch {}
        }
        if (t === "output_audio_buffer.started") { setState("speak"); loudSpeaker(); markHeard(); }
        else if (t === "output_audio_buffer.stopped" || t === "output_audio_buffer.cleared") {
          if (doneRef.current) setTimeout(goPreview, 400);
          else setState("listen");
        } else if (t === "input_audio_buffer.speech_started") {
          speechCount++;
          if (!doneRef.current) setState("listen");
        } else if (t === "response.output_item.done" && ev.item && ev.item.type === "function_call") {
          let args = {};
          try {
            args = JSON.parse(ev.item.arguments || "{}");
          } catch {}
          if (ev.item.name === "set_field") {
            const bad = applyField(args.field, args.value);
            const out = !bad
              ? { ok: true }
              : bad.field === "age" && Number(bad.value) > 0 && Number(bad.value) < 16
              ? { ok: false, error: "too_young", note: "ASFIT is only for people aged 16 and over. Tell the user kindly, and do not continue the setup." }
              : { ok: false, error: "out_of_range", allowed: bad.allowed, note: "This value is not plausible. Kindly ask the user again for this value." };
            try {
              dc.send(JSON.stringify({ type: "conversation.item.create", item: { type: "function_call_output", call_id: ev.item.call_id, output: JSON.stringify(out) } }));
            } catch {}
            // Nennt der Nutzer mehrere Angaben in einem Satz, kommen mehrere Aufrufe in EINER Antwort —
            // weitergesprochen wird erst, wenn diese Antwort fertig ist (sonst lehnt OpenAI ab / Werte gehen verloren)
            replyAfterDoneRef.current = true;
          } else if (ev.item.name === "set_language") {
            // Sprachwechsel auf Wunsch: Anweisungen in der neuen Sprache neu setzen, dann weitersprechen
            const newLang = String(args.language || "").replace(/[^A-Za-zÀ-ɏ -]/g, "").slice(0, 30) || "English";
            try {
              if (instructionsTemplate) dc.send(JSON.stringify({ type: "session.update", session: { type: "realtime", instructions: instructionsTemplate.split("{{LANG}}").join(newLang) } }));
              dc.send(JSON.stringify({ type: "conversation.item.create", item: { type: "function_call_output", call_id: ev.item.call_id, output: JSON.stringify({ ok: true, language: newLang, note: "From now on speak only " + newLang + ". Briefly confirm in " + newLang + " and continue where you left off." }) } }));
              replyAfterDoneRef.current = true;
            } catch {}
          } else if (ev.item.name === "finish") {
            try {
              dc.send(JSON.stringify({ type: "conversation.item.create", item: { type: "function_call_output", call_id: ev.item.call_id, output: JSON.stringify({ ok: true }) } }));
            } catch {}
            finishTalk();
          }
        }
      };
      conn.queue.splice(0).forEach((m) => conn.onMessage(m));
      pc.onconnectionstatechange = () => {
        if ((pc.connectionState === "failed" || pc.connectionState === "disconnected") && !doneRef.current) fallback();
      };
    } catch {
      fallback();
    }
  };

  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current) return undefined;
    didInit.current = true;
    unlockAudio();
    // Sofort starten: Die Mikrofon-Anfrage des Browsers erscheint direkt beim
    // Laden. Eine aktive Mikrofon-Freigabe erlaubt auch die Tonwiedergabe —
    // der Start-Tipp auf den Orb bleibt nur als seltener Notnagel.
    connect();
    return () => cleanup();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const startByTap = () => {
    unlockAudio();
    const c = connRef.current;
    if (c && c.audioEl) {
      const p = c.audioEl.play();
      if (p && p.then) p.then(() => setNeedsTap(false)).catch(() => {});
    } else setNeedsTap(false);
  };

  if (step === "preview") {
    return <CensoredPreview lang={lang} data={dataRef.current} onUnlock={() => onDone(dataRef.current)} />;
  }

  const ORDER = ["goal", "name", "gender", "age", "weight", "height", "target"];
  const rows = ORDER.map((k) => {
    let v = data[k];
    if (k === "goal" && v) v = GOAL_WORDS[l2][v];
    if (k === "gender" && v) v = GENDER_WORDS[l2][v];
    if ((k === "weight" || k === "target") && v) v = v + " kg";
    if (k === "height" && v) v = v + " cm";
    return { k, label: FL[k], value: v };
  });

  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%", padding: "0 22px 22px", overflow: "hidden" }}>
      {/* zensierte Angaben im Hintergrund */}
      <div aria-hidden="true" style={{ position: "absolute", left: 22, right: 22, bottom: 20, zIndex: 0 }}>
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 18, padding: isShort() ? "8px 14px" : "14px 16px", opacity: 0.85 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: C.dim, marginBottom: 8 }}>
            <span>{DATA_TITLE[l2]}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
          </div>
          {rows.map((r) => (
            <div key={r.k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: isShort() ? "1px 0" : "5px 0", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontFamily: "var(--f-text)", fontSize: 12, color: C.dim }}>{r.label}</span>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: r.value ? C.gold : C.dim, filter: r.value ? "blur(5px)" : "none", userSelect: "none" }}>
                {r.value || "—"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Kopf: Stift-Symbol als Ausweg zum Formular */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", padding: "16px 0 0", zIndex: 1 }}>
        <div data-ai-manual onClick={onManual} style={{ height: 34, padding: "0 12px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.surface, display: "flex", alignItems: "center", gap: 7, cursor: "pointer", color: C.dim, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700 }}>
          {/* Sichtbar beschriftet, damit man ohne Mikrofon den Weg zum Formular findet */}
          <span>{aiT(lang).skip || "Fill in manually"}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </div>
      </div>

      {/* Mitte: nur der Orb — das Gespräch führt die Stimme */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 1, paddingBottom: isShort() ? 200 : 250 }}>
        <AsfitOrb state={state} size={orbSize()} onClick={() => needsTap && startByTap()} />
        {liveCap && (
          <div data-ai-caption style={{ marginTop: 18, maxWidth: 320, textAlign: "center", fontFamily: "var(--f-display)", fontSize: 15.5, fontWeight: 600, color: C.text, lineHeight: 1.4 }}>
            {liveCap}
          </div>
        )}
      </div>
    </div>
  );
}

const FIELD_LABELS = {
  de: { goal: "Ziel", name: "Name", gender: "Geschlecht", age: "Alter", weight: "Gewicht", height: "Grösse", target: "Zielgewicht" },
  en: { goal: "Goal", name: "Name", gender: "Gender", age: "Age", weight: "Weight", height: "Height", target: "Target weight" },
  fr: { goal: "Objectif", name: "Nom", gender: "Genre", age: "Âge", weight: "Poids", height: "Taille", target: "Poids cible" },
  it: { goal: "Obiettivo", name: "Nome", gender: "Genere", age: "Età", weight: "Peso", height: "Altezza", target: "Peso obiettivo" },
  es: { goal: "Objetivo", name: "Nombre", gender: "Género", age: "Edad", weight: "Peso", height: "Altura", target: "Peso objetivo" },
  tr: { goal: "Hedef", name: "Ad", gender: "Cinsiyet", age: "Yaş", weight: "Kilo", height: "Boy", target: "Hedef kilo" },
  pt: { goal: "Objetivo", name: "Nome", gender: "Gênero", age: "Idade", weight: "Peso", height: "Altura", target: "Peso desejado" },
  ru: { goal: "Цель", name: "Имя", gender: "Пол", age: "Возраст", weight: "Вес", height: "Рост", target: "Целевой вес" },
  pl: { goal: "Cel", name: "Imię", gender: "Płeć", age: "Wiek", weight: "Waga", height: "Wzrost", target: "Waga docelowa" },
  nl: { goal: "Doel", name: "Naam", gender: "Geslacht", age: "Leeftijd", weight: "Gewicht", height: "Lengte", target: "Streefgewicht" },
  ar: { goal: "الهدف", name: "الاسم", gender: "الجنس", age: "العمر", weight: "الوزن", height: "الطول", target: "الوزن المستهدف" },
  hi: { goal: "लक्ष्य", name: "नाम", gender: "लिंग", age: "उम्र", weight: "वज़न", height: "लंबाई", target: "लक्ष्य वज़न" },
  id: { goal: "Tujuan", name: "Nama", gender: "Jenis kelamin", age: "Usia", weight: "Berat", height: "Tinggi", target: "Berat target" },
  ja: { goal: "目標", name: "名前", gender: "性別", age: "年齢", weight: "体重", height: "身長", target: "目標体重" },
  ko: { goal: "목표", name: "이름", gender: "성별", age: "나이", weight: "체중", height: "키", target: "목표 체중" },
  zh: { goal: "目标", name: "名字", gender: "性别", age: "年龄", weight: "体重", height: "身高", target: "目标体重" },
};
const DATA_TITLE = { de: "Deine Angaben", en: "Your details", fr: "Tes données", it: "I tuoi dati", es: "Tus datos", tr: "Bilgilerin", pt: "Seus dados", ru: "Твои данные", pl: "Twoje dane", nl: "Jouw gegevens", ar: "بياناتك", hi: "तुम्हारी जानकारी", id: "Data kamu", ja: "あなたのデータ", ko: "나의 정보", zh: "你的资料" };
const GOAL_WORDS = {
  de: { cut: "Abnehmen", bulk: "Muskeln aufbauen", maintain: "Gewicht halten" },
  en: { cut: "Lose weight", bulk: "Build muscle", maintain: "Maintain" },
  fr: { cut: "Perdre du poids", bulk: "Prendre du muscle", maintain: "Maintenir" },
  it: { cut: "Dimagrire", bulk: "Mettere muscoli", maintain: "Mantenere" },
  es: { cut: "Bajar de peso", bulk: "Ganar músculo", maintain: "Mantener" },
  tr: { cut: "Kilo vermek", bulk: "Kas yapmak", maintain: "Korumak" },
  pt: { cut: "Perder peso", bulk: "Ganhar músculo", maintain: "Manter" },
  ru: { cut: "Похудеть", bulk: "Набрать мышцы", maintain: "Удержать вес" },
  pl: { cut: "Schudnąć", bulk: "Zbudować mięśnie", maintain: "Utrzymać" },
  nl: { cut: "Afvallen", bulk: "Spieren opbouwen", maintain: "Behouden" },
  ar: { cut: "خسارة الوزن", bulk: "بناء العضلات", maintain: "الحفاظ على الوزن" },
  hi: { cut: "वज़न घटाना", bulk: "मसल बनाना", maintain: "बनाए रखना" },
  id: { cut: "Turun berat badan", bulk: "Bangun otot", maintain: "Jaga berat" },
  ja: { cut: "減量する", bulk: "筋肉をつける", maintain: "キープする" },
  ko: { cut: "체중 감량", bulk: "근육 키우기", maintain: "체중 유지" },
  zh: { cut: "减重", bulk: "增肌", maintain: "保持体重" },
};
const GENDER_WORDS = {
  de: { male: "Männlich", female: "Weiblich", diverse: "Divers" },
  en: { male: "Male", female: "Female", diverse: "Diverse" },
  fr: { male: "Homme", female: "Femme", diverse: "Divers" },
  it: { male: "Maschio", female: "Femmina", diverse: "Diverso" },
  es: { male: "Hombre", female: "Mujer", diverse: "Diverso" },
  tr: { male: "Erkek", female: "Kadın", diverse: "Diğer" },
  pt: { male: "Homem", female: "Mulher", diverse: "Outro" },
  ru: { male: "Мужчина", female: "Женщина", diverse: "Другое" },
  pl: { male: "Mężczyzna", female: "Kobieta", diverse: "Inna" },
  nl: { male: "Man", female: "Vrouw", diverse: "Anders" },
  ar: { male: "ذكر", female: "أنثى", diverse: "آخر" },
  hi: { male: "पुरुष", female: "महिला", diverse: "अन्य" },
  id: { male: "Laki-laki", female: "Perempuan", diverse: "Lainnya" },
  ja: { male: "男性", female: "女性", diverse: "その他" },
  ko: { male: "남성", female: "여성", diverse: "기타" },
  zh: { male: "男", female: "女", diverse: "多元" },
};

for (const [code, L] of Object.entries(EXTRA_LANGS)) {
  FIELD_LABELS[code] = L.f;
  DATA_TITLE[code] = L.d;
  GOAL_WORDS[code] = L.g;
  GENDER_WORDS[code] = L.s;
  AI[code] = L.t;
}

function AiVoiceOnboarding({ lang, onDone, onManual }) {
  const t = aiT(lang);
  const s2 = String(lang || "de").slice(0, 2);
  const l2 = FIELD_LABELS[s2] ? s2 : "en";
  const FL = FIELD_LABELS[l2];
  const [step, setStep] = useState("goal");
  const [question, setQuestion] = useState("");
  const [state, setState] = useState("speak"); // speak | listen | idle
  const [data, setData] = useState({});
  const [fails, setFails] = useState(0);
  const [typed, setTyped] = useState("");
  const [caption, setCaption] = useState("");
  const recRef = useRef(null);
  const stepRef = useRef("goal");
  const dataRef = useRef({});
  const failsRef = useRef(0);

  const ORDER = ["goal", "name", "gender", "age", "weight", "height", "target"];
  const qOf = (s) => ({ goal: t.welcome, name: t.qName, gender: t.qGender, age: t.qAge, weight: t.qWeight, height: t.qHeight, target: t.qTarget }[s]);

  const listen = () => {
    const Rec = SR();
    if (!Rec) {
      setState("idle");
      setFails(9); // kein Mikrofon: Eingabe-Fallback zeigen
      return;
    }
    try {
      if (recRef.current) recRef.current.abort();
      const r = new Rec();
      recRef.current = r;
      r.lang = srLang(lang);
      // Zwischenergebnisse: Eindeutige Antworten werden SOFORT übernommen,
      // ohne auf die Sprechpause zu warten — fühlt sich an wie ein Gespräch.
      r.interimResults = true;
      r.continuous = true; // nicht nach der ersten Pause aufgeben — zuhören wie ein Gesprächspartner
      r.maxAlternatives = 1;
      let got = false;
      let settled = false;
      let numTimer = null;
      const fail = () => {
        if (settled) return;
        settled = true;
        clearTimeout(numTimer);
        try {
          r.abort();
        } catch {}
        failsRef.current += 1;
        setFails(failsRef.current);
        // Wie ein echtes Gespräch: das Mikrofon öffnet sich von selbst wieder —
        // erst nach vielen stillen Versuchen wartet der Orb auf einen Tipp.
        const s = stepRef.current;
        if (failsRef.current < 6 && s !== "final" && s !== "preview") {
          setTimeout(() => {
            if (stepRef.current === s) listen();
          }, 300);
        } else {
          setState("idle");
        }
      };
      const accept = (text) => {
        if (settled) return;
        got = true;
        settled = true;
        clearTimeout(guard);
        clearTimeout(numTimer);
        try {
          r.abort();
        } catch {}
        handleAnswer(text);
      };
      // Zeitwächter: Wenn in 8 s weder Sprache noch Fehler kommt (z. B. Mikrofon
      // blockiert oder Freigabe hängt), gilt der Versuch als gescheitert.
      const guard = setTimeout(fail, 8000);
      r.onresult = (e) => {
        if (settled) return;
        let text = "";
        let anyFinal = false;
        for (let i = 0; i < e.results.length; i++) {
          text += e.results[i][0].transcript + " ";
          if (e.results[i].isFinal) anyFinal = true;
        }
        text = text.trim();
        const s = stepRef.current;
        if (anyFinal) return accept(text);
        // Sofort-Übernahme aus dem Zwischenergebnis:
        if ((s === "goal" && parseGoal(text)) || (s === "gender" && parseGender(text))) return accept(text);
        // Zahlen: kurz warten, ob noch mehr kommt ("achtzig" statt "acht"), dann übernehmen
        if (s !== "goal" && s !== "gender" && s !== "name" && firstNumber(text) !== null) {
          clearTimeout(numTimer);
          numTimer = setTimeout(() => accept(text), 600);
        }
      };
      r.onerror = () => {
        clearTimeout(guard);
        fail();
      };
      r.onend = () => {
        clearTimeout(guard);
        if (!got) fail();
      };
      setState("listen");
      r.start();
    } catch {
      setState("idle");
      setFails((f) => f + 1);
    }
  };

  // Spricht eine Zeile — NUR mit dem Studio-Clip (ob_<id>). Die Roboter-Gerätestimme
  // kommt nie zum Einsatz: klappt der Clip nicht, kurzer zweiter Versuch, danach
  // erscheint die Frage als Text und das Mikrofon öffnet trotzdem.
  const sayLine = (id, text, after) => {
    setState("speak");
    setCaption("");
    playClip(l2, id, after).then((played) => {
      if (played) return;
      setTimeout(() => {
        playClip(l2, id, after).then((again) => {
          if (again) return;
          setCaption(text);
          if (after) after();
        });
      }, 350);
    });
  };

  const ask = (s) => {
    stepRef.current = s;
    setStep(s);
    const q = qOf(s);
    setQuestion(q);
    sayLine("ob_" + s, q, () => listen());
  };

  // Autoplay-Sperre des Browsers: Ohne vorherige Berührung darf kein Ton spielen.
  // Dann wartet der Orb pulsierend auf den ersten Tipp und startet damit. In der
  // installierten App (Capacitor) ist Ton sofort erlaubt — dort startet es von selbst.
  const [needsTap, setNeedsTap] = useState(false);
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current) return undefined;
    didInit.current = true;
    unlockAudio();
    // alle Gesprächs-Clips sofort vorladen — jede Ansage startet ohne Verzögerung
    warmClips(l2, ["ob_goal", "ob_name", "ob_gender", "ob_age", "ob_weight", "ob_height", "ob_target", "ob_final", "ob_numerr"]);
    setTimeout(() => {
      if (audioReady()) ask("goal");
      else {
        setNeedsTap(true);
        setState("idle");
      }
    }, 60);
    return () => {
      stopSpeaking();
      try {
        if (recRef.current) recRef.current.abort();
      } catch {}
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const startByTap = () => {
    unlockAudio();
    setNeedsTap(false);
    ask("goal");
  };

  const parseGoal = (s) => {
    const x = String(s).toLowerCase();
    if (/abneh|verlier|lose|weniger|schlank/.test(x)) return "cut";
    if (/muskel|muscle|aufbau|build|masse/.test(x)) return "bulk";
    if (/halten|maintain|bleib/.test(x)) return "maintain";
    return null;
  };
  const parseGender = (s) => {
    const x = String(s).toLowerCase();
    if (/männ|male|mann|erkek|homme|hombre|uomo/.test(x) && !/weib|female|fem/.test(x)) return "male";
    if (/weib|frau|female|femme|mujer|donna|kadın/.test(x)) return "female";
    if (/divers|diverse|non/.test(x)) return "diverse";
    return null;
  };

  const handleAnswer = (raw) => {
    const text = String(raw || "").trim();
    const s = stepRef.current;
    if (!text) return;
    setTyped("");
    const d = { ...dataRef.current };
    const retry = (q, id) => {
      setQuestion(q);
      sayLine(id || "ob_" + s, q, () => listen());
    };
    if (s === "goal") {
      const g = parseGoal(text);
      if (!g) return retry(qOf("goal"));
      d.goal = g;
    } else if (s === "name") {
      let n = text.replace(/^(ich heisse|ich heiße|mein name ist|my name is|i am|i'm)\s*/i, "").split(/\s+/)[0] || "";
      d.name = n.charAt(0).toUpperCase() + n.slice(1);
    } else if (s === "gender") {
      const g = parseGender(text);
      if (!g) return retry(qOf("gender"));
      d.gender = g;
    } else {
      const n = firstNumber(text);
      if (n === null) return retry(t.numErr, "ob_numerr");
      const val = s === "height" ? (n < 3 ? Math.round(n * 100) : Math.round(n)) : s === "age" ? Math.round(n) : Math.round(n * 10) / 10;
      if (s === "age" && val > 0 && val < 16) return retry(t.tooYoung, "ob_tooyoung");
      if (!inRange(s, val)) return retry(t.rangeErr.replace("{a}", OB_RANGES[s][0]).replace("{b}", OB_RANGES[s][1]) + " " + qOf(s), "ob_rangeerr");
      d[s] = val;
    }
    fillExtras(text, d, s);
    dataRef.current = d;
    setData(d);
    failsRef.current = 0;
    setFails(0);
    const nx = ORDER.find((k) => d[k] == null || d[k] === "");
    if (!nx) {
      stepRef.current = "final";
      setStep("final");
      // Kein "So könntest du aussehen" mehr (Wunsch 23.12.2026): neutraler Abschluss ohne vorab gesprochenen Clip
      const fin = t.previewTitle;
      setQuestion(fin);
      sayLine("ob_ready", fin, () => setStep("preview"));
      return;
    }
    ask(nx);
  };

  if (step === "preview") {
    return <CensoredPreview lang={lang} data={data} onUnlock={() => onDone(data)} />;
  }

  // Hintergrund: die gesammelten Angaben — zensiert
  const rows = ORDER.map((k) => {
    let v = data[k];
    if (k === "goal" && v) v = GOAL_WORDS[l2][v];
    if (k === "gender" && v) v = GENDER_WORDS[l2][v];
    if ((k === "weight" || k === "target") && v) v = v + " kg";
    if (k === "height" && v) v = v + " cm";
    return { k, label: FL[k], value: v };
  });

  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%", padding: "0 22px 22px", overflow: "hidden" }}>
      <style>{`
        @keyframes aiPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.045); } }
        @keyframes aiListen { 0%,100% { transform: scale(1); } 50% { transform: scale(1.09); } }
        @keyframes aiFade { 0% { opacity: 0; transform: translateY(8px); } 100% { opacity: 1; transform: translateY(0); } }
        @keyframes aiSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes aiSpinBack { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
        @keyframes aiBar { 0%,100% { transform: scaleY(0.35); } 50% { transform: scaleY(1); } }
        @keyframes aiAurora { 0%,100% { transform: translate(-12%, -6%) scale(1); opacity: 0.5; } 33% { transform: translate(10%, 8%) scale(1.18); opacity: 0.8; } 66% { transform: translate(-4%, 14%) scale(0.92); opacity: 0.6; } }
        @keyframes aiAurora2 { 0%,100% { transform: translate(10%, 12%) scale(1.1); opacity: 0.45; } 50% { transform: translate(-10%, -10%) scale(0.95); opacity: 0.75; } }
        @keyframes aiFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes aiSparkle { 0% { transform: translateY(10px) scale(0.4); opacity: 0; } 25% { opacity: 1; } 100% { transform: translateY(-46px) scale(1); opacity: 0; } }
        @keyframes aiBreath { 0%,100% { opacity: 0.45; transform: scale(1); } 50% { opacity: 0.9; transform: scale(1.08); } }
      `}</style>

      {/* zensierte Angaben im Hintergrund */}
      <div aria-hidden="true" style={{ position: "absolute", left: 22, right: 22, bottom: 20, zIndex: 0 }}>
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 18, padding: isShort() ? "8px 14px" : "14px 16px", opacity: 0.85 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: C.dim, marginBottom: 8 }}>
            <span>{DATA_TITLE[l2]}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
          </div>
          {rows.map((r) => (
            <div key={r.k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: isShort() ? "1px 0" : "5px 0", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontFamily: "var(--f-text)", fontSize: 12, color: C.dim }}>{r.label}</span>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: r.value ? C.gold : C.dim, filter: r.value ? "blur(5px)" : "none", userSelect: "none" }}>
                {r.value || "—"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Kopf: nur ein dezentes Stift-Symbol als Ausweg zum Formular — sonst kein Text */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", padding: "16px 0 0", zIndex: 1 }}>
        <div data-ai-manual onClick={onManual} title={t.skip} style={{ height: 34, padding: "0 12px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.surface, display: "flex", alignItems: "center", gap: 7, cursor: "pointer", color: C.dim, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700 }}>
          <span>{t.skip}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </div>
      </div>

      {/* Mitte: nur der Orb — die Stimme führt, kein Text */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 1, paddingBottom: isShort() ? 200 : 250 }}>
        <AsfitOrb state={state} size={orbSize()} onClick={() => (needsTap ? startByTap() : state !== "speak" && listen())} />
        {/* Frage immer auch als Text — wer den Ton aus hat, weiss trotzdem, was gefragt ist */}
        {(caption || question) && (
          <div style={{ marginTop: 18, maxWidth: 320, textAlign: "center", fontFamily: "var(--f-display)", fontSize: 15.5, fontWeight: 600, color: C.text, animation: "aiFade .4s ease" }}>
            {caption || question}
          </div>
        )}
        {/* Fallback erst, wenn das Mikrofon mehrfach nicht klappt (oder es keins gibt) */}
        {fails >= 2 && state !== "speak" && (
          <div style={{ display: "flex", gap: 8, marginTop: 20, width: "100%", maxWidth: 320 }}>
            <input
              data-ai-type
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAnswer(typed)}
              placeholder={t.typePh}
              style={{ flex: 1, boxSizing: "border-box", padding: "11px 13px", borderRadius: 12, border: `1.5px solid ${C.border}`, background: C.surface, color: C.text, fontFamily: "var(--f-text)", fontSize: 14 }}
            />
            <button data-ai-send onClick={() => handleAnswer(typed)} style={{ background: C.raised, color: C.text, border: `1px solid ${C.border}`, borderRadius: 12, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
              {t.send}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Alte Chat-Variante (nicht mehr im Einsatz; bleibt als Referenz)
function AiChatOnboarding({ lang, onDone, onManual }) {
  const t = aiT(lang);
  // Schritte: goal -> name -> gender -> age -> weight -> height -> target -> preview
  const [step, setStep] = useState("goal");
  const [msgs, setMsgs] = useState([]); // {who:"ai"|"me", text}
  const [data, setData] = useState({});
  const [listening, setListening] = useState(false);
  const [typed, setTyped] = useState("");
  const recRef = useRef(null);
  const scrollRef = useRef(null);

  const say = (text) => {
    setMsgs((m) => [...m, { who: "ai", text }]);
    try {
      speak(text, String(lang).slice(0, 2) === "de" ? "de" : "en");
    } catch {}
  };
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current) return undefined; // StrictMode im Dev mountet doppelt — nur einmal begrüssen
    didInit.current = true;
    unlockAudio();
    say(t.welcome);
    return () => stopSpeaking();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [msgs, step]);

  const QUESTION = { name: t.qName, gender: t.qGender, age: t.qAge, weight: t.qWeight, height: t.qHeight, target: t.qTarget };
  const ORDER = ["goal", "name", "gender", "age", "weight", "height", "target"];
  const next = (cur, d) => {
    const nx = ORDER.find((k) => d[k] == null || d[k] === "");
    if (!nx) {
      setStep("preview");
      say(t.previewTitle);
      return;
    }
    setStep(nx);
    say(QUESTION[nx]);
  };

  const parseGoal = (s) => {
    const x = String(s).toLowerCase();
    if (/abneh|verlier|lose|weniger|schlank/.test(x)) return "cut";
    if (/muskel|muscle|aufbau|build|masse/.test(x)) return "bulk";
    if (/halten|maintain|bleib/.test(x)) return "maintain";
    return null;
  };
  const parseGender = (s) => {
    const x = String(s).toLowerCase();
    if (/männ|male|mann|erkek|homme|hombre|uomo/.test(x) && !/weib|female|fem/.test(x)) return "male";
    if (/weib|frau|female|femme|mujer|donna|kadın/.test(x)) return "female";
    if (/divers|diverse|non/.test(x)) return "diverse";
    return null;
  };

  const answer = (raw) => {
    const text = String(raw || "").trim();
    if (!text) return;
    setMsgs((m) => [...m, { who: "me", text }]);
    setTyped("");
    const d = { ...data };
    if (step === "goal") {
      const g = parseGoal(text);
      if (!g) return say(t.welcome);
      d.goal = g;
    } else if (step === "name") {
      d.name = text.replace(/^(ich heisse|ich heiße|mein name ist|my name is|i am|i'm)\s*/i, "").split(/\s+/)[0];
      d.name = d.name.charAt(0).toUpperCase() + d.name.slice(1);
    } else if (step === "gender") {
      const g = parseGender(text);
      if (!g) return say(t.qGender);
      d.gender = g;
    } else {
      const n = firstNumber(text);
      if (n === null) return say(t.numErr);
      if (step === "age") d.age = n;
      if (step === "weight") d.weight = n;
      if (step === "height") d.height = n < 3 ? Math.round(n * 100) : n; // "1,80" -> 180
      if (step === "target") d.target = n;
    }
    fillExtras(text, d, step);
    setData(d);
    next(step, d);
  };

  const listen = () => {
    const Rec = SR();
    if (!Rec) return; // kein Mikrofon-Support: tippen bleibt immer möglich
    try {
      if (recRef.current) recRef.current.abort();
      const r = new Rec();
      recRef.current = r;
      r.lang = srLang(lang);
      r.interimResults = false;
      r.maxAlternatives = 1;
      r.onresult = (e) => {
        setListening(false);
        answer(e.results[0][0].transcript);
      };
      r.onerror = () => setListening(false);
      r.onend = () => setListening(false);
      setListening(true);
      r.start();
    } catch {
      setListening(false);
    }
  };

  const chips = step === "goal" ? t.chipsGoal : step === "gender" ? t.chipsGender : null;

  if (step === "preview") {
    return <CensoredPreview lang={lang} data={data} onUnlock={() => onDone(data)} />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 20px 20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 0 12px" }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", background: C.goldSoft, border: `2px solid ${C.gold}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19 }}>🤖</div>
        <div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: C.text }}>ASFIT Coach</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 11, color: C.gold }}>● online</div>
        </div>
        <div style={{ flex: 1 }} />
        <div data-ai-manual onClick={onManual} style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: C.dim, cursor: "pointer" }}>{t.skip}</div>
      </div>
      <div ref={scrollRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: 8 }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.who === "ai" ? "flex-start" : "flex-end", marginBottom: 10 }}>
            <div style={{ maxWidth: "82%", padding: "11px 14px", borderRadius: m.who === "ai" ? "16px 16px 16px 5px" : "16px 16px 5px 16px", background: m.who === "ai" ? C.surface : C.gold, color: m.who === "ai" ? C.text : C.bg, border: m.who === "ai" ? `1px solid ${C.border}` : "none", fontFamily: "var(--f-text)", fontSize: 14, lineHeight: 1.5 }}>
              {m.text}
            </div>
          </div>
        ))}
      </div>
      {chips && (
        <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
          {chips.map(([, label]) => (
            <div key={label} data-ai-chip={label} onClick={() => answer(label)} style={{ padding: "9px 14px", borderRadius: 999, background: C.goldSoft, border: `1.5px solid ${C.gold}`, color: C.text, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              {label}
            </div>
          ))}
        </div>
      )}
      {SR() && (
        <button data-ai-mic onClick={listen} style={{ width: "100%", background: listening ? C.coral : C.gold, color: C.bg, border: "none", borderRadius: 16, padding: "15px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer", marginBottom: 8 }}>
          {listening ? t.micListen : t.mic}
        </button>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <input
          data-ai-type
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && answer(typed)}
          placeholder={t.typePh}
          style={{ flex: 1, boxSizing: "border-box", padding: "12px 14px", borderRadius: 13, border: `1.5px solid ${C.border}`, background: C.surface, color: C.text, fontFamily: "var(--f-text)", fontSize: 14 }}
        />
        <button data-ai-send onClick={() => answer(typed)} style={{ background: C.raised, color: C.text, border: `1px solid ${C.border}`, borderRadius: 13, padding: "0 18px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
          {t.send}
        </button>
      </div>
    </div>
  );
}

// „So könnte dein Körper aussehen" — alles geblurrt, bis das Probeabo läuft
const LockGlyph = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#F4F4F5" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.6))" }}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </svg>
);

// Dieselbe Rechnung wie computeKcalGoal in App.jsx (Mifflin-St Jeor x 1.3, Ziel in 12 Wochen),
// damit die Vorschau genau die Zahl zeigt, die danach im Profil steht.
const previewKcal = (d) => {
  const w = Number(d.weight) || 70;
  const bmr = 10 * w + 6.25 * (Number(d.height) || 170) - 5 * (Number(d.age) || 30) + (d.gender === "female" ? -161 : 5);
  const diff = d.target && d.weight ? Number(d.target) - w : 0;
  const cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let adj = 0;
  if (d.goal === "cut") adj = -cl(diff < 0 ? (Math.abs(diff) * 7700) / 84 : 400, 250, Math.max(250, Math.min(1000, bmr * 1.3 * 0.25)));
  else if (d.goal === "bulk") adj = cl(diff > 0 ? (diff * 7700) / 84 : 350, 200, 700);
  return Math.round(Math.max(d.gender === "female" ? 1200 : 1500, bmr * 1.3 + adj) / 10) * 10;
};

function CensoredPreview({ lang, data, onUnlock }) {
  const t = aiT(lang);
  // Die Vorschau "Dein Plan ist bereit" kurz zeigen, dann direkt zum Abo — ohne Extra-Tippen
  const unlockRef = useRef(onUnlock);
  unlockRef.current = onUnlock;
  useEffect(() => {
    const id = setTimeout(() => unlockRef.current && unlockRef.current(), 6000);
    return () => clearTimeout(id);
  }, []);
  const demoKeys = ["pushup", "squat", "plank"].filter((k) => gifFor(k));
  const lockBadge = (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2 }}>
      <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(10,10,11,0.72)", border: "1px solid rgba(255,255,255,0.14)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <LockGlyph size={18} />
      </div>
    </div>
  );
  const blurBox = { position: "relative", overflow: "hidden", borderRadius: 14 };
  const blurred = { filter: "blur(10px)", userSelect: "none", pointerEvents: "none" };
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 22px 22px", overflowY: "auto" }}>
      <div style={{ textAlign: "center", padding: "26px 0 6px" }}>
        <div style={{ width: 44, height: 2, background: C.gold, margin: "0 auto 18px" }} />
        <h2 style={{ fontFamily: "var(--f-display)", fontSize: 21, fontWeight: 800, color: C.text, margin: "0 0 8px" }}>{t.previewTitle}</h2>
        <p style={{ fontFamily: "var(--f-text)", fontSize: 13, color: C.dim, margin: 0, lineHeight: 1.5 }}>{String(t.previewSub || "").replace(/^[^.!?。！？।۔]*[.!?。！？।۔]\s*/, "")}</p>
      </div>

      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14, margin: "16px 0 10px" }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: C.dim, marginBottom: 8 }}>{t.lockKcal}</div>
        <div style={blurBox}>
          {lockBadge}
          <div style={{ ...blurred, fontFamily: "var(--f-display)", fontSize: 40, fontWeight: 800, color: C.gold, textAlign: "center", padding: "6px 0" }}>{previewKcal(data || {})} kcal</div>
        </div>
      </div>

      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14, marginBottom: 10 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: C.dim, marginBottom: 8 }}>{t.lockPlan}</div>
        <div style={blurBox}>
          {lockBadge}
          <div style={blurred}>
            {(String(lang).slice(0, 2) === "de"
              ? ["Montag. Push: Brust, Schultern, Trizeps", "Mittwoch. Pull: Rücken, Bizeps", "Freitag. Beine & Core", "Täglich. Protein-Ziel & Schritte"]
              : ["Monday. Push: chest, shoulders, triceps", "Wednesday. Pull: back, biceps", "Friday. Legs & core", "Daily. Protein target & steps"]
            ).map((l) => (
              <div key={l} style={{ fontFamily: "var(--f-text)", fontSize: 13, color: C.text, padding: "7px 0", borderBottom: `1px solid ${C.border}` }}>{l}</div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14, marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: C.dim, marginBottom: 8 }}>{t.lockDemos}</div>
        <div style={{ display: "flex", gap: 10 }}>
          {demoKeys.map((k) => (
            <div key={k} style={{ ...blurBox, flex: 1, aspectRatio: "1", background: C.raised }}>
              {lockBadge}
              <img src={gifFor(k)} alt="" style={{ ...blurred, width: "100%", height: "100%", objectFit: "contain" }} />
            </div>
          ))}
        </div>
      </div>

      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: C.dim, textAlign: "center", marginBottom: 12 }}>{t.lockedHint}</div>
      <button data-ai-unlock onClick={onUnlock} style={{ width: "100%", background: C.gold, color: C.bg, border: "none", borderRadius: 16, padding: "16px", fontFamily: "var(--f-display)", fontWeight: 800, fontSize: 15.5, cursor: "pointer" }}>
        {t.cta}
      </button>
      <div data-ai-medical style={{ fontFamily: "var(--f-text)", fontSize: 11, color: C.dim, textAlign: "center", lineHeight: 1.5, marginTop: 12 }}>{t.medical}</div>
    </div>
  );
}
