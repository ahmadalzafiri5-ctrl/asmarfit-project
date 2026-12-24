import { useState, useEffect, useMemo, useRef, Children, cloneElement, createContext, useContext, memo } from "react";
import { Capacitor } from "@capacitor/core";
import { searchBasics } from "./basics.js";
import { CHAINS, CAT_KEYS, itemsOf, suggest, sumLines, smallestMeal, customItem, checkCatalog, catalogCounts } from "./fastfood.js";
import { gifFor } from "./gifList.js";
import { computeStreaks, dayHasFood } from "./streaks.js";
import { checkinDue, biasFor, applyDifficulty, deloadDue, deloadSuggestion, strengthWorkoutCount } from "./checkin.js";
import { varietyDue, varietyAlternatives } from "./variety.js";
import { renderShareCard, shareCardBlob } from "./shareCard.js";
import { CHALLENGE_GOAL, isoWeekKey, myChallengeProgress, challengeDone } from "./challenge.js";
import { visibleFor } from "./genderContent.js";
import { INTAKE_GROUPS, INTAKE_GROUPS_VISIBLE, searchIntake } from "./intakeCatalog.js";
import { weeklyReview, reviewDue } from "./weeklyReview.js";
import { PLAN_TEMPLATES, buildFromTemplate } from "./planTemplates.js";
import { suggestNext } from "./progression.js";
import { SEASONS, SEASON_KEYS, seasonFor, isSouthern } from "./seasons.js";
import { lightOf, lightShares, LIGHT_COLORS, LIGHT_KEYS } from "./foodLight.js";
import { QUICK_PRESETS, presetByKey, buildTimeline, totalSec, moveCount, presetMinutes, locate, activeMinutes } from "./quickWorkouts.js";
import { speak, stopSpeaking, beep, unlockAudio, holdScreen, playClip, preloadClips, warmClips } from "./voice.js";
import { installA11y } from "./a11y.js";
import { MUSCLE_IDS, RANK_GROUPS, viewFor } from "./anatomy.js";
import { rankPoints, tierFor, heatFor, TIERS } from "./muscleRank.js";
import { allCountries, searchCountries, countryName, flagOf, guessCountry, ffRegionFor, ffAvailableIn } from "./countries.js";
import LANG_FR from "./lang-fr.js";
import LANG_IT from "./lang-it.js";
import LANG_ES from "./lang-es.js";
import LANG_TR from "./lang-tr.js";
import LANG_PT from "./lang-pt.js";
import LANG_RU from "./lang-ru.js";
import LANG_PL from "./lang-pl.js";
import LANG_NL from "./lang-nl.js";
import LANG_AR from "./lang-ar.js";
import LANG_HI from "./lang-hi.js";
import LANG_ID from "./lang-id.js";
import LANG_JA from "./lang-ja.js";
import LANG_KO from "./lang-ko.js";
import LANG_ZH from "./lang-zh.js";
import { alarmCfg, fastAlarmPlan, fastAlarmsDue, markFired, icsForFast, FAST_NOTIF_END, FAST_NOTIF_SOON } from "./fastAlarm.js";
import { toCsv, foodRows, bodyRows, workoutRows, csvHeader } from "./exportCsv.js";
import { NOTIF_KINDS, normalizeNotif, legacyNotif, planNotifications, dueNow, intakeDueOffsets } from "./notifyPlan.js";
import { pushSync, pullSync, applySync } from "./sync.js";
import { ACCENTS, applyAccentOverride, saveAccent, savedAccent, AccentPicker, AvatarPicker, PublicProfileScreen, loadPub, savePub, soc, Avatar } from "./social.jsx";
import { OnboardModePick, AiOnboarding, prewarmRealtime } from "./aiOnboard.jsx";
import { Health } from "@capgo/capacitor-health";
import { BarcodeScanner, BarcodeFormat } from "@capacitor-mlkit/barcode-scanning";
// @zxing/* (the browser barcode fallback) is loaded lazily inside scanWeb()
// below — it's only needed on the barcode screen, and pulling it into the
// main bundle would add ~450kB gzip to every single page load.
import {
  Home,
  UtensilsCrossed,
  CheckCircle2,
  Dumbbell,
  TrendingUp,
  TrendingDown,
  NotebookPen,
  Plus,
  Minus,
  ScanLine,
  Search,
  ChevronLeft,
  Flame,
  Droplets,
  Camera,
  Smile,
  Award,
  Timer,
  Check,
  Settings as SettingsIcon,
  Bell,
  Barcode,
  Trash2,
  Link2,
  Star,
  RotateCcw,
  Equal,
  X,
  BookOpen,
  Frown,
  Meh,
  Laugh,
  Angry,
  MessageCircle,
  Send,
  GlassWater,
  Footprints,
  User,
  Target,
  Palette,
  Shield,
  HelpCircle,
  Info,
  Share2,
  Database,
  ChevronDown,
  FileText,
  Landmark,
  Pause,
  Play,
  Pencil,
  Pill,
  Users,
  Scale,
  Globe,
  Package,
  CalendarDays,
  Lock,
  Trophy,
  Lightbulb,
  Utensils,
  Zap,
  BarChart3,
  Coffee,
  Soup,
  Salad,
  Apple,
  HeartPulse,
} from "lucide-react";

/* ---------------------------------------------------------
   ASFIT. Interactive mobile app prototype
   Light theme, green-accented (Yazio-inspired). Tokens
   bg:#FFFFFF  surface:#F6F7F8  raised:#EEF1F3  border:#E1E4E8
   text:#161A1D  dim:#68707A  gold:#00BF8F  teal:#2F80ED  coral:#E2694F
   ("gold" keeps its old name to avoid renaming ~150 call sites, but it's
   now the primary green brand accent, not an actual gold/orange.)
--------------------------------------------------------- */

// Backend proxy (USDA FoodData Central search + Open Food Facts barcode lookup).
// See backend/README.md. URL comes from VITE_API_BASE_URL (see .env /
// .env.production) so the Android build points at the hosted backend instead
// of localhost, which a phone can't reach. Falls back to local dev default.
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";
// store build (VITE_HIDE_INTAKE=1): the intake diary is left out completely (no card, tile, settings row, reminder)
const HIDE_INTAKE = import.meta.env.VITE_HIDE_INTAKE === "1";
// Konto-Token für Server-Aufrufe ausserhalb der App-Komponente: die KI-Routen zählen das Monatskontingent pro Konto
function authHeadersGlobal() {
  try {
    const a = JSON.parse(localStorage.getItem("asfit.auth") || "null");
    return a && a.token ? { Authorization: "Bearer " + a.token } : {};
  } catch {
    return {};
  }
}
// Antwort des Servers "Monatskontingent aufgebraucht" (429 ai_quota): die App öffnet den Dialog mit dem KI-Paket.
// Liefert true, wenn es diese Antwort war (der Aufrufer bricht dann still ab).
async function aiQuotaStop(res) {
  if (!res || res.status !== 429) return false;
  let d = null;
  try {
    d = await res.clone().json();
  } catch {
    return false;
  }
  if (!d || d.error !== "ai_quota") return false;
  window.dispatchEvent(new CustomEvent("asfit-ai-quota", { detail: d }));
  return true;
}

// Colours are CSS variables so the whole app can switch theme at runtime
// (see THEMES / applyTheme below — the palette follows the gender chosen in onboarding).
const COLORS = {
  bg: "var(--c-bg)",
  surface: "var(--c-surface)",
  raised: "var(--c-raised)",
  border: "var(--c-border)",
  text: "var(--c-text)",
  dim: "var(--c-dim)",
  gold: "var(--c-gold)",
  goldSoft: "var(--c-goldSoft)",
  teal: "var(--c-teal)",
  coral: "var(--c-coral)",
  coralSoft: "var(--c-coralSoft)",
  // colour of the current section (tab) — see SECTION_COLORS / applySection
  section: "var(--c-section)",
  sectionSoft: "var(--c-sectionSoft)",
};

// who is using the app (the onboarding choice): decides the figures, the mascot and which exercises are shown first
const GenderCtx = createContext({ gender: "diverse", showAll: false, setShowAll: () => {} });
const useGender = () => useContext(GenderCtx);

const THEMES = {
  neutral: {
    light: { bg: "#FFFFFF", surface: "#F6F7F8", raised: "#EEF1F3", border: "#E1E4E8", text: "#161A1D", dim: "#656D76", gold: "#008563", goldSoft: "rgba(0,133,99,0.14)", teal: "#2F80ED", coral: "#E2694F", coralSoft: "rgba(226,105,79,0.14)", gifFilter: "hue-rotate(165deg)" },
    dark: { bg: "#111416", surface: "#1A1E21", raised: "#242A2E", border: "#2F363B", text: "#F1F4F5", dim: "#9AA5AC", gold: "#1FD1A2", goldSoft: "rgba(31,209,162,0.16)", teal: "#5B9DF5", coral: "#F0806A", coralSoft: "rgba(240,128,106,0.18)", gifFilter: "hue-rotate(165deg)" },
  },
  female: {
    light: { bg: "#FFFFFF", surface: "#FDF4F8", raised: "#FBE8F0", border: "#F3D6E2", text: "#2B1A24", dim: "#7A616E", gold: "#C54877", goldSoft: "rgba(197,72,119,0.13)", teal: "#9B6FE0", coral: "#F08A5D", coralSoft: "rgba(240,138,93,0.16)", gifFilter: "hue-rotate(338deg)" },
    dark: { bg: "#171015", surface: "#22171E", raised: "#2D1F27", border: "#3D2A35", text: "#FAEFF4", dim: "#B79CAA", gold: "#F26AA0", goldSoft: "rgba(242,106,160,0.17)", teal: "#B08AF0", coral: "#F59B70", coralSoft: "rgba(245,155,112,0.18)", gifFilter: "hue-rotate(338deg)" },
  },
  male: {
    light: { bg: "#FFFFFF", surface: "#F2F5FB", raised: "#E8EEF9", border: "#D6E0F0", text: "#0F1729", dim: "#5C6982", gold: "#2563EB", goldSoft: "rgba(37,99,235,0.12)", teal: "#0E9F9A", coral: "#F0782E", coralSoft: "rgba(240,120,46,0.14)", gifFilter: "hue-rotate(220deg)" },
    dark: { bg: "#0D1220", surface: "#151C2E", raised: "#1E2740", border: "#2A3550", text: "#EBF1FF", dim: "#94A1BE", gold: "#5B8DF6", goldSoft: "rgba(91,141,246,0.18)", teal: "#2CC4BE", coral: "#F58F4C", coralSoft: "rgba(245,143,76,0.18)", gifFilter: "hue-rotate(220deg)" },
  },
  diverse: {
    light: { bg: "#FFFFFF", surface: "#F8F6F1", raised: "#F0EBDF", border: "#E2DAC8", text: "#171512", dim: "#6C6659", gold: "#956C09", goldSoft: "rgba(149,108,9,0.14)", teal: "#2B2B2B", coral: "#A63D40", coralSoft: "rgba(166,61,64,0.16)", gifFilter: "hue-rotate(45deg)" },
    dark: { bg: "#0B0B0A", surface: "#161513", raised: "#201E1A", border: "#2E2B24", text: "#F5EFE0", dim: "#A79C87", gold: "#D4AF37", goldSoft: "rgba(212,175,55,0.18)", teal: "#B7AE9C", coral: "#E0726F", coralSoft: "rgba(224,114,111,0.18)", gifFilter: "hue-rotate(45deg)" },
  },
};

// Design-System v2: neutrale Grautöne nach iOS-Vorbild (systemBackground / secondarySystemBackground),
// damit nur der eine Akzent farbig ist. Gilt für alle Themen.
const NEUTRAL_DARK = { bg: "#0E1013", surface: "#24272B", raised: "#33363B", border: "#3A3E44", text: "#F4F6F8", dim: "#A3A8B0", teal: "#30D158", cardShadow: "none" };
const NEUTRAL_LIGHT = { bg: "#F3F4F8", surface: "#FFFFFF", raised: "#EEF0F5", border: "rgba(20,28,60,0.06)", text: "#16192B", dim: "#7A7F93", teal: "#22A06B", cardShadow: "0 2px 14px rgba(22,28,58,0.06)" };

// One colour per section (bottom tab) so you always see where you are.
// home = theme accent (null -> --c-gold); the others are fixed and chosen for
// >= 4.5:1 contrast on the light resp. dark backgrounds of THEMES.
const SECTION_COLORS = {
  home: null,
  nutrition: null,
  training: null,
  progress: null,
  notes: null,
};
let currentSection = "home";
let themeIsDark = true;
function applySection(tabKey = currentSection) {
  currentSection = tabKey;
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const c = SECTION_COLORS[tabKey];
  if (!c) {
    root.style.setProperty("--c-section", "var(--c-gold)");
    root.style.setProperty("--c-sectionSoft", "var(--c-goldSoft)");
    return;
  }
  root.style.setProperty("--c-section", themeIsDark ? c.dark : c.light);
  root.style.setProperty("--c-sectionSoft", themeIsDark ? c.darkSoft : c.lightSoft);
}

// Default appearance is dark (the app must never open white); a saved choice in
// localStorage (asfit.appearance: light / dark / system) always wins.
let themeMode = "dark";
try {
  themeMode = JSON.parse(localStorage.getItem("asfit.appearance") || "\"dark\"");
} catch {
  themeMode = "dark";
}

function applyTheme(gender, mode = themeMode) {
  themeMode = mode;
  const dark = mode === "dark" || (mode === "system" && typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const theme = { ...THEMES.neutral[dark ? /* nur noch ASFIT-Look, keine Geschlechts-Themen (Wunsch 23.12.) */ "dark" : "light"], ...(dark ? NEUTRAL_DARK : NEUTRAL_LIGHT) };
  const root = document.documentElement;
  Object.entries(theme).forEach(([k, v]) => root.style.setProperty("--c-" + k, v));
  // Wunsch-Akzentfarbe aus dem Onboarding: überschreibt nur den Akzent — der
  // Hintergrund (Start bleibt schwarz) kommt weiter aus dem Theme.
  applyAccentOverride(root);
  root.style.colorScheme = dark ? "dark" : "light";
  document.body && (document.body.style.background = theme.bg);
  themeIsDark = dark;
  applySection(currentSection);
}

// Apply the saved theme before the first paint to avoid a colour flash.
try {
  const savedTheme = JSON.parse(localStorage.getItem("asfit.colorTheme") || '"auto"');
  applyTheme(savedTheme === "auto" ? JSON.parse(localStorage.getItem("asfit.profile") || "null")?.gender : savedTheme);
} catch {
  applyTheme(null);
}


// Alle wählbaren App-Sprachen. Deutsch und Englisch sind vollständig (STR unten);
// die weiteren Sprachen liegen in eigenen Dateien und fallen bei fehlenden
// Schlüsseln automatisch auf Englisch zurück (siehe t-useMemo).
const EXTRA_LANGS = { fr: LANG_FR, it: LANG_IT, es: LANG_ES, tr: LANG_TR, pt: LANG_PT, ru: LANG_RU, pl: LANG_PL, nl: LANG_NL, ar: LANG_AR, hi: LANG_HI, id: LANG_ID, ja: LANG_JA, ko: LANG_KO, zh: LANG_ZH };
// Die App ist einsprachig Englisch (Entscheidung vom 21.11.2026); die Übersetzungs-
// Infrastruktur bleibt stehen, damit Sprachen später per Eintrag hier zurückkommen können.
const LANG_LIST = [{ code: "en", label: "English" }];
// Datums-/Zahlenformate folgen der App-Sprache (nicht nur de/en)
// Dezimaltrennzeichen nach App-Sprache (nicht nach Geräte-Region): Englisch 0.7, Deutsch 0,7
let CUR_LANG = "en";
const COMMA_LANGS = new Set(["de", "fr", "it", "es", "tr", "pt", "ru", "pl", "nl", "id"]);
const dec = (v) => (COMMA_LANGS.has(String(CUR_LANG).slice(0, 2)) ? String(v).replace(".", ",") : String(v));
const numFmt = (v) => Number(v || 0).toLocaleString(localeOf(CUR_LANG));
const localeOf = (lang) => ({ de: "de-DE", en: "en-GB", fr: "fr-FR", it: "it-IT", es: "es-ES", tr: "tr-TR", pt: "pt-BR", ru: "ru-RU", pl: "pl-PL", nl: "nl-NL", ar: "ar", hi: "hi-IN", id: "id-ID", ja: "ja-JP", ko: "ko-KR", zh: "zh-CN" }[String(lang || "en").slice(0, 2)] || "en-GB");
const detectLang = () => "en";

const STR = {
  en: {
    tabs: { home: "Home", nutrition: "Nutrition", training: "Training", progress: "Progress", notes: "Notes" },
    greetingPrefix: "Good morning",
    greetingDay: "Hello",
    greetingEvening: "Good evening",
    kcalLeft: "left today",
    lastWorkout: "Last workout",
    currentWeight: "Current weight",
    todaysNote: "Today's note",
    noWorkoutsYet: "No workouts yet",
    noNoteToday: "No note yet",
    firstWeightEntry: "First entry",
    weeksLabel: "weeks",
    notLoggedYet: "Not logged yet",
    avgSession: "avg. session",
    startWorkout: "Start training",
    workoutTitle: "Your workout",
    libraryCardSub: "Every exercise with the muscles it trains",
    startHeroTitle: "Start training",
    startHeroResume: "Resume training",
    startHeroFree: "You pick the exercises yourself",
    emptyWorkoutTitle: "Let's go",
    protein: "Protein",
    carbs: "Carbs",
    fat: "Fat",
    breakfast: "Breakfast",
    lunch: "Lunch",
    dinner: "Dinner",
    snacks: "Snacks",
    add: "Add",
    searchPlaceholder: "Search food",
    searchWaking: "The server is waking up. The first search can take up to a minute …",
    searchMore: "Looking for more results …",
    searchShowingFor: "Showing results for",
    barcodeManualPh: "Or type the number under the barcode",
    barcodeManualGo: "Look up",
    workoutNothingToSave: "Nothing logged yet. Finishing now just ends the workout without saving.",
    workoutLongTitle: "Is your workout still running?",
    workoutLongText: "Your workout has been running for",
    workoutLongEnd: "Finish workout",
    workoutLongKeep: "Still training",
    workoutLongBody: "Your workout is still running. Do not forget to finish it.",
    copyYesterday: "↺ Yesterday",
    copyToToday: "→ Today",
    copiedToast: "Added to today",
    recentTitle: "Recently used",
    restTitle: "Rest",
    wkSet: "Set",
    myPlans: "My plans",
    planActive: "Active",
    planDaysN: "{n} days",
    planDay1: "1 day",
    planDeleteAsk: "Delete this plan?",
    planEdit: "Edit",
    wkPrev: "Previous",
    wkFinish: "Finish",
    wkRemoveEx: "Remove exercise",
    wkSuggestShort: "Today",
    restOff: "Off",
    restSkip: "Skip",
    restDone: "Rest is over. Next set!",
    lastTime: "Last time",
    restStart: "Start rest",
    workoutPause: "Pause workout",
    workoutResume: "Resume",
    workoutPaused: "Workout paused",
    editAmount: "Change amount",
    saveAmount: "Save",
    quickAddTitle: "Add calories directly",
    quickAddName: "Name (optional)",
    quickAddDefault: "Quick entry",
    chartTitle: "Calories",
    chartAvg: "Average per tracked day",
    chartGoal: "Goal",
    fiber: "Fiber",
    sugar: "Sugar",
    salt: "Salt",
    superset: "Superset",
    e1rm: "Estimated 1RM",
    chartProtein: "Avg protein",
    backupShare: "Save to Files / iCloud",
    backupDone: "Backup saved",
    backupDueTitle: "Time for a backup",
    backupDueText: "Your data only lives on this device. Save a copy to Files or iCloud.",
    diaryToday: "Today",
    diaryYesterday: "Yesterday",
    diaryNothing: "Nothing logged on this day.",
    activePlan: "Active plan",
    newPlan: "New plan",
    pushPullLegs: "Push / Pull / Legs",
    day: "Day",
    newPR: "New PR",
    volume: "Volume",
    exercises: "Exercises",
    exerciseSingular: "Exercise",
    viewLibrary: "Exercise library",
    lastTime: "Last time",
    weightTrend: "Weight trend",
    strengthCurve: "Strength. Bench Press",
    photoCompare: "Photo comparison",
    ranges: ["4W", "3M", "1Y", "All"],
    filters: ["All", "Training", "Nutrition", "Mood"],
    journalEmpty: "Nothing logged for this filter yet.",
    est1RM: "Est. 1RM",
    today: "Today",
    // Onboarding
    obWelcomeTitle: "Welcome to ASFIT",
    obWelcomeSub: "Track it. Lift it. Own it.",
    obStart: "Get started",
    obLegalPre: "By tapping “{b}” you accept the",
    obLegalTerms: "Terms of Use",
    obLegalAnd: "and the",
    authConsentPre: "By creating an account you confirm that you are at least 16 and accept the",
    authConsentPost: ".",
    obLegalPrivacy: "Privacy Policy",
    obMedical: "ASFIT is not a substitute for medical advice. Talk to a doctor before starting a training or nutrition program, especially if you have health conditions.",
    obTooYoung: "ASFIT is for people aged 16 and over.",
    obGenderTitle: "What's your gender?",
    obGenderSub: "We need this to calculate your daily calorie target accurately.",
    obGenderFemale: "Female",
    obGenderMale: "Male",
    obGenderDiverse: "Diverse",
    obGoalTitle: "What's your goal?",
    obGoalSub: "This sets your starting calorie target. You can change it anytime.",
    obGoalCut: "Lose weight",
    obGoalCutSub: "Calorie deficit, keep strength",
    obGoalMaintain: "Maintain weight",
    obGoalMaintainSub: "Stay steady, build habits",
    obGoalGain: "Gain weight",
    obGoalGainSub: "Calorie surplus, build up gradually",
    obGoalBulk: "Build muscle",
    obGoalBulkSub: "Calorie surplus, focus on volume",
    obGoalOther: "Something else",
    obGoalOtherSub: "Not sure yet. We'll figure it out",
    obReasonTitle: "Why do you want to reach this goal?",
    obReasonConfidence: "For my confidence",
    obReasonHealth: "For my health",
    obReasonFitness: "For my fitness",
    obReasonEvent: "For a special occasion",
    obReasonBurn: "To burn more calories",
    obReasonOther: "For another reason",
    obSkip: "Skip",
    obMoreTitle: "What else would you like to achieve?",
    obMoreEating: "Improve my eating habits",
    obMoreCook: "Learn to cook healthy",
    obMoreImmune: "Strengthen my immune system",
    obMoreSleep: "Sleep better and have more energy",
    obMoreFeel: "Feel better in my body",
    obMoreOther: "Something else",
    obExperienceTitle: "Have you tried to reach a similar goal before?",
    obExperienceNotReached: "Yes, but I haven't reached my goal yet.",
    obExperienceFailed: "I tried, but without success.",
    obExperienceCouldntKeep: "Yes, but I couldn't keep the results.",
    obExperienceNever: "I've never tried this before.",
    obStatsTitle: "A few numbers",
    obStatsSub: "Used to calculate your daily targets.",
    obStatsRange: "Please check the values: weight and target 30–300 kg, height 100–250 cm.",
    obRestore: "Already used ASFIT? Restore backup",
    libDemoLoading: "Loading demo…",
    libDemoFailed: "Demo could not be loaded. Check your connection and reopen the exercise.",
    obNameLabel: "Your name",
    obNamePlaceholder: "",
    obWeight: "Current weight (kg)",
    obHeight: "Height (cm)",
    obTarget: "Target weight (kg)",
    obVisionTitle: "A quick reflection",
    obVisionSub: "Optional, but it helps to write it down.",
    obVision3Months: "How do you see yourself in 3 months?",
    obVision3MonthsPlaceholder: "",
    obVisionWhy: "Why is this important to you?",
    obVisionWhyPlaceholder: "",
    obConfirmTitle: "You're all set",
    obConfirmSub: "Your personal daily target:",
    obYourVision: "Your vision",
    obFinish: "Enter ASFIT",
    back: "Back",
    next: "Continue",
    // Workout flow
    setOf: "Set",
    reps: "Reps",
    weight: "Weight (kg)",
    completeSet: "Complete set",
    nextExercise: "Next exercise",
    finishWorkout: "Finish training",
    resting: "Resting",
    skipRest: "Skip rest",
    workoutDone: "Workout complete",
    duration: "Duration",
    newRecords: "New records",
    done: "Done",
    // Food flow
    foodSearchTitle: "Add food",
    scanBarcode: "Scan barcode",
    addedToast: "Added",
    barcodeTitle: "Scan barcode",
    barcodeHint: "Align the barcode inside the frame",
    foundProduct: "Product found",
    addItem: "Add",
    per100g: "per 100 g",
    amount: "Amount",
    freeWorkout: "Free workout",
    freeWorkoutSub: "Pick your exercises and enter your own weights.",
    yourExercises: "Your exercises",
    noExercisesYet: "No exercises logged yet. Start a workout.",
    bestLabel: "Best",
    addSet: "Add set",
    trainRepeatLast: "Repeat last workout",
    foodFrequent: "Frequently eaten",
    intakeSitesTitle: "Injection sites",
    intakeSitesSub: "Last 90 days · ★ = suggested next site",
    intakeCycleTitle: "Cycle planner",
    intakeCycleStart: "Start date",
    intakeCycleWeeks: "Length (weeks)",
    intakeCycleWeek: "Week {a} of {b}",
    intakeCycleEnds: "ends {d}",
    intakeCycleDone: "Cycle finished",
    bloodTitle: "Blood work",
    bloodName: "Marker (e.g. vitamin D)",
    bloodValue: "Value",
    bloodUnit: "Unit",
    bloodAdd: "Add entry",
    bloodEmpty: "No blood values yet. Log lab results here to see them over time.",
    premiumLockHint: "ASFIT Premium feature",
    premiumUnlock: "Unlock",
    proteinLeft: "{n} g protein left to hit your goal",
    premiumPopular: "Most popular choice",
    aiLimitTitle: "Weekly free limit reached",
    aiLimitBody: "You've used your free AI requests for this week ({a} of {b}). ASFIT Premium includes a monthly allowance (60 coach questions, 40 photo scans), with AI packs on top.",
    aiLimitCta: "Discover Premium",
    aiLimitLater: "Maybe later",
    aiQuotaTitle: "Monthly AI allowance used up",
    aiQuotaBody: "{k}: {a} of {b} included this month are used. Keep going with an AI pack for CHF {p}, or wait for next month.",
    aiQuotaCta: "Get the AI pack",
    aiQuotaCardTitle: "AI allowance this month",
    aiQuotaCardSub: "Included in Premium. Beyond that, an AI pack adds credits that stay valid for 60 days.",
    aiQuotaCredits: "+{n} credits",
    aiKindCoach: "Coach questions",
    aiKindPhoto: "Photo scans",
    aiKindRecipe: "AI recipes & imports",
    aiKindPlan: "Weekly plans",
    aiKindPotential: "Potential previews",
    aiPackBuy: "Buy AI pack · CHF {p}",
    aiPackIncludes: "One pack: {list}. Valid {d} days, used after the monthly allowance.",
    aiPackUnavailable: "Buying is not available in this version yet.",
    aiPackErr: "The purchase could not be completed. Please try again.",
    aiFreeLeft: "{n} free this week",
    weekSummaryTitle: "This week",
    exReplace: "Replace exercise",
    emptyWorkout: "Add your first exercise to begin.",
    discardWorkout: "Discard workout",
    workoutRunning: "Workout in progress",
    resumeWorkout: "Resume",
    addExerciseBtn: "Add exercise",
    saveWeight: "Save",
    weightInputPlaceholder: "Weight in kg",
    weightRangeHint: "Please enter a weight between 30 and 300 kg.",
    needMoreWeights: "Log your weight regularly to see the trend.",
    exerciseProgress: "Exercise progress",
    exerciseProgressHint: "Log this exercise in at least two workouts.",
    noProgressYet: "Finish a workout to see your progress here.",
    muscleGlutes: "Glutes",
    muscleCardio: "Cardio",
    muscleFull: "Full body",
    waterTitle: "Water",
    waterGoalLabel: "Goal",
    waterAddGlass: "+ 250 ml",
    waterUndo: "Undo",
    waterCustomPh: "Amount in ml",
    waterAddBtn: "Add",
    waterGoalPh: "Daily goal in ml",
    waterSave: "Save",
    searchRetry: "Tap to retry",
    assistantTitle: "ASFIT Coach",
    updateAvail: "New version available",
    updateNow: "Update",
    optOn: "On",
    lightTitle: "Food traffic light",
    lightSetting: "Food traffic light",
    lightHint: "By energy density per 100 g: green under 100 kcal, yellow up to 240, orange above. It says nothing about healthy or unhealthy.",
    light_green: "light",
    light_yellow: "medium",
    light_orange: "energy-dense",
    quickTitle: "Quick workouts",
    quick_seven: "7-minute circuit",
    quick_hiit: "HIIT intervals",
    quick_core: "Core express",
    quick_legs: "Legs & glutes",
    quickSub: "{n} moves · {m} min",
    quickNoGear: "No equipment",
    quickChair: "You need a chair",
    quickRounds: "{n} rounds",
    quickIntro: "Guided with a timer and sound signals: two high tones = next exercise, one low tone = rest. Warm up briefly first and stop if something hurts.",
    quickVoice: "Sound signals",
    quickStart: "Let's go",
    quickReady: "Get ready",
    quickMove: "Move {n} of {m}",
    quickRest: "Rest",
    quickNext: "Next: {name}",
    quickThen: "Then: {name}",
    quickPause: "Pause",
    quickResume: "Resume",
    quickSkip: "Skip",
    quickStop: "Stop",
    quickDone: "Done!",
    quickDonePartial: "Stopped early",
    quickStats: "{time} · about {kcal} kcal",
    quickLog: "Log workout",
    quickAgain: "Again",
    quickDiscard: "Discard",
    quickLogged: "Workout logged",
    quickSayReady: "Get ready. First: {name}",
    quickSayWork: "{name}. Go!",
    quickSayRest: "Rest. Next: {name}",
    quickSayHalf: "Halfway",
    quickSayDone: "Done. Well done!",
    fastAlarmTitle: "Alarm",
    fastAlarmEnd: "When the fast is over",
    fastAlarmSoon: "1 hour before",
    fastAlarmNative: "You get the notification even when the app is closed.",
    fastAlarmWeb: "In the browser and as a home-screen app it only rings while ASFIT is open. For an alarm with the app closed, save it to your calendar.",
    fastIcs: "Save alarm to calendar",
    fastNotifEndTitle: "Fast complete ✓",
    fastNotifEndBody: "{a}:{b} is done. You can eat now.",
    fastNotifSoonTitle: "Almost there",
    fastNotifSoonBody: "Your fast ({a}:{b}) ends in 1 hour.",
    fastBannerEnd: "Fast complete. You can eat now",
    fastBannerSoon: "Your fast ends in 1 hour",
    fastBannerOpen: "Open",
    fastBannerClose: "Close",
    countryRow: "Country & food database",
    countryNone2: "Not set",
    countryTitle: "Choose your database",
    countryHint: "Foods differ from region to region. Please choose the country you shop in to get the best search results.",
    countrySearch: "Search country",
    countrySuggested: "Suggested countries",
    countryAll: "All countries",
    countryNone: "No country found",
    countryDb: "Database: {c}",
    countryHeader: "Country & database",
    seasonLook: "Seasonal look",
    seasonAuto: "Automatic",
    seasonOff: "Off",
    seasonHint: "Follows the date by itself: Halloween, Christmas, New Year, Valentine's Day, Easter and the four seasons. Light animations, switched off when your phone is set to reduce motion.",
    season_halloween: "Happy Halloween",
    season_christmas: "Merry Christmas",
    season_newyear: "Happy New Year",
    season_winter: "Winter time",
    season_valentine: "Valentine's Day",
    season_spring: "Spring time",
    season_easter: "Happy Easter",
    season_summer: "Summer time",
    season_autumn: "Golden autumn",
    suggestToday: "Suggestion for today",
    suggest_up: "all sets done last time: add weight",
    suggest_reps: "same weight, one more rep",
    suggest_hold: "keep the weight, build up the reps",
    suggest_deload: "no progress for 3 sessions. A lighter week (~−10%) sets you up to come back stronger",
    checkinTitle: "Quick check: how did that workout feel?",
    checkinEasy: "Too easy",
    checkinRight: "Just right",
    checkinHard: "Too hard",
    checkinThanksEasy: "Got it. Your suggestions will start a step heavier from now on.",
    checkinThanksRight: "Perfect. We'll keep building from this level.",
    checkinThanksHard: "Good to know. We'll take a step of weight out. Clean reps beat heavy ones.",
    firstGainTitle: "First strength gain! 💪",
    firstGainMsg: "You already lifted more than last time. This is exactly how progress looks. Keep showing up.",
    shareAsImage: "Share as image",
    wrShareTracked: "Tracked days",
    varietyHint: "You've been doing this one for weeks. Fancy a change? Try:",
    suggestBody: "one more rep than your weakest set",
    suggestUse: "use",
    toolMealplan: "Meal plan",
    mealplanTitle: "Meal plan",
    mpIntro: "The AI creates a meal plan that fits your daily targets, with a ready shopping list.",
    mpYourTargets: "Your daily targets",
    mpDays: "How many days?",
    mpDaysN: "{n} days",
    mpDaysWord: "days",
    mpMeals: "Meals per day",
    mpMeals3: "3 meals",
    mpMeals4: "3 + snack",
    mpMeals5: "3 + 2 snacks",
    mpDiet: "Diet",
    mpDiet_none: "Everything",
    mpDiet_vegetarian: "Vegetarian",
    mpDiet_vegan: "Vegan",
    mpDiet_pescatarian: "Pescatarian",
    mpDislikes: "Foods you dislike or must avoid",
    mpDislikesPh: "e.g. mushrooms, nuts, lactose",
    mpGo: "Create plan",
    mpBusyShort: "Creating …",
    mpBusy: "Your plan is being created … this can take up to 2 minutes.",
    mpErr: "That did not work. Please try again.",
    mpLimit: "You have already created several plans today. Please try again tomorrow.",
    mpOff: "This feature is not set up on the server yet.",
    mpTarget: "Target {k} kcal",
    mpTabPlan: "Plan",
    mpTabShop: "Shopping list",
    mpAdd: "Add to diary",
    mpAdded: "Added",
    mpAddDay: "Add the whole day",
    mpIngredients: "Ingredients",
    mpRedo: "Create new",
    mpDayTotal: "Day total",
    mpShopShare: "Share list",
    mpShopCopied: "List copied",
    mpShopReset: "Reset",
    mpNote: "All values are estimates. The AI is no replacement for nutrition advice; with allergies or illness please ask a professional.",
    mpTruncated: "The plan was shortened because the answer was too long.",
    tplTitle: "Start from a template",
    tplOr: "Or build your own plan:",
    tplHint: "New here? Pick a ready-made plan →",
    csvTitle: "Your data as tables (CSV) for Excel",
    csvFood: "Food",
    csvBody: "Body",
    csvWorkouts: "Workouts",
    csvDone: "{n} rows exported",
    csvEmpty: "No data to export yet",
    exMetricWeight: "Weight",
    exMetricOrm: "Est. 1RM",
    exMetricVolume: "Volume",
    wrTitle: "Your weekly check-in",
    wrAvgKcal: "avg kcal",
    wrAvgProtein: "avg protein",
    wrWorkouts: "workouts",
    wrWeightWeek: "kg / week",
    wr_ok_cut: "You are on track: food and weight fit your goal. Keep going, change nothing.",
    wr_ok_gain: "You are on track: food and weight fit your goal. Keep going, change nothing.",
    wr_ok_keep: "Your weight is steady and your food fits your goal. Keep going.",
    wr_lower_cut: "Your weight is hardly moving ({w} kg per week). If you stay consistent, lower your daily target by {n} kcal and check again in a week.",
    wr_raise_cut: "You lose {w} kg per week, faster than recommended. Raise your target by {n} kcal to protect muscle and energy.",
    wr_raise_gain: "Your weight is hardly rising. Raise your daily target by {n} kcal.",
    wr_lower_gain: "You gain {w} kg per week, more than needed, probably more fat too. Lower your target by {n} kcal.",
    wr_raise_keep: "Your weight is falling by {w} kg per week although you want to hold it. Raise your target by {n} kcal.",
    wr_lower_keep: "Your weight is rising by {w} kg per week although you want to hold it. Lower your target by {n} kcal.",
    wr_adherence: "You ate {a} kcal a day on average, your target is {g}. Hit the target first, then the app can judge how your body responds.",
    wr_needData: "For the weekly check-in I need at least 4 logged days in the past week.",
    wr_needWeight: "Weigh yourself at least twice within two weeks (a week apart) and I can check your target.",
    wr_floor: "Your daily target is already low. Do not lower it further; talk to a professional if you are unsure.",
    wrApply: "Adjust target ({n} kcal)",
    wrKeep: "Keep it as it is",
    wrGotIt: "Got it",
    wrApplied: "Daily target adjusted",
    measuresTitle: "Body measurements",
    measure_waist: "Waist",
    measure_chest: "Chest",
    measure_hips: "Hips",
    measure_arm: "Upper arm",
    measure_thigh: "Thigh",
    measure_fat: "Body fat",
    measuresPh: "Value",
    measuresNeedMore: "Add at least two values and you will see the trend.",
    measuresSince: "since the first entry",
    toolFast: "Fasting",
    fastTitle: "Fasting",
    fastPlanText: "{a} h fasting, {b} h eating",
    fastStart: "Start fasting",
    fastStop: "End fast",
    fastAgo: "Started how long ago?",
    fastNow: "now",
    fastLeft: "left",
    fastReached: "Goal reached",
    fastEatNow: "you can eat now",
    fastSince: "Fasting for {t}",
    fastEndsAt: "goal at {t}",
    fastHistory: "Recent fasts",
    fastEmpty: "No fasts yet.",
    fastRate: "{a} of {b} reached in the last 7 days",
    fastNote: "Not suitable without medical advice during pregnancy, with an eating disorder, if underweight, or with diabetes medication.",
    fastHomeLeft: "{t} h left",
    fastHomeReached: "Goal reached, you can eat",
    potTitle: "Your potential",
    potSubNoImage: "Write what you want to achieve in {n} months. ASFIT works out honestly what is realistic: weight, body fat and what visibly changes if you stay consistent.",
    potPrivacyNoImage: "Your goal and basic numbers (weight, height, age) are sent to the AI service for this. You do not need a photo.",
    potSub: "Add a photo of yourself (full body, sportswear, good light works best). ASFIT shows you an example picture of how you could look in {n} months if you stay consistent.",
    potSettingsLabel: "My goal as a picture",
    potPhoto: "Take photo",
    potGallery: "Choose from gallery",
    potChange: "Change photo",
    potPhotoOk: "Photo ready",
    potMonths: "In how many months?",
    potMonth1: "1 month",
    potMonthsN: "{n} months",
    potGoalLabel: "What do you want to achieve?",
    potGoalPh: "e.g. lose 5 kg, broader shoulders, a flatter stomach",
    potConsent: "I am at least 18 years old. My photo is sent to an AI service only to create this picture and is not stored there (only a small copy stays on your phone).",
    potGo: "Show my potential",
    potBusyShort: "Creating …",
    potBusy: "Your picture is being created … this can take up to a minute.",
    potNeedPhoto: "Please choose a photo first.",
    potNeedGoal: "Write briefly what you want to achieve.",
    potNeedConsent: "Please confirm the note below.",
    potAdultOnly: "This feature is only available from age 18.",
    potErr: "That did not work. Please try again.",
    potLimit: "You have already created several pictures today. Please try again tomorrow.",
    potOff: "This feature is not set up on the server yet.",
    potResultTitle: "How you could look in {n} months",
    potBefore: "Today",
    potAfter: "In {n} months",
    potNoImage: "The example picture is not switched on on this server yet. Here is your forecast:",
    potImageFailed: "The example picture could not be created this time. Here is your forecast:",
    potWeight: "Weight",
    potFat: "Body fat",
    potFatUnit: "pts",
    potMuscle: "Muscle",
    potMuscle_none: "hardly any change",
    potMuscle_slight: "a bit more muscle",
    potMuscle_moderate: "noticeably more muscle",
    potAdjusted: "More realistic suggestion",
    potDisclaimer: "Example picture from an AI simulation, not a promise. What really happens depends on training, nutrition, sleep and genetics.",
    potHealth: "If your body image weighs on you, talk to someone you trust or to a professional.",
    potRedo: "Create again",
    potHomeTitle: "Your goal in {n} months",
    setGroupMine: "My ASFIT",
    setGroupFeatures: "Features",
    setHeightLabel: "Height",
    setWeightLabel: "Weight",
    setDayLabel: "day",
    secActivity: "Activity",
    secOverview: "Overview",
    secMore: "More",
    qaFood: "Food",
    qaTrain: "Workout",
    qaWeigh: "Weigh in",
    qaCoach: "Coach",
    waterCustomLink: "Custom amount",
    toolRecipes: "Recipes",
    toolImport: "Recipe from link",
    toolPantry: "Pantry",
    toolFastFood: "Eating out",
    toolMyMeals: "My meals",
    toolIntake: "Intake diary",
    toolCheat: "Cheat day",
    ofKcal: "of {n} kcal",
    kcalLeftN: "{n} left",
    kcalOverN: "{n} over",
    assistantEntry: "Ask the coach",
    assistantHello: "Hi! I'm your ASFIT coach. Ask me about training, nutrition or how to use the app.",
    assistantHelloData: "Hi {name}! I'm your ASFIT coach and I know your goal and your numbers, so my answers are personal. What do you want to know?",
    assistantDataTitle: "Use my data",
    assistantDataOn: "The coach knows your goal, weight, today's food and your training. These numbers are sent to the AI service together with your question, nothing else.",
    assistantDataOff: "The coach answers in general terms and does not see any of your data.",
    assistantChips: ["How do I reach my protein goal today?", "Is my training right for my goal?", "Why is my weight stalling?", "What should I eat before training?"],
    assistantChipsPlain: ["How do I build muscle?", "How many meals a day are best?", "How does the app work?"],
    assistantPlaceholder: "Type your question …",
    assistantThinking: "Thinking …",
    assistantError: "Sorry, something went wrong. Please try again.",
    assistantNotConfigured: "The assistant isn't set up yet (missing API key on the server).",
    obBirthTitle: "When is your birthday?",
    obBirthSub: "We need your age to calculate your daily calorie target accurately.",
    obDay: "Day",
    obMonth: "Month",
    obYear: "Year",
    months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
    obTargetDateTitle: "By when do you want to reach your goal?",
    obTargetDateSub: "We use the date to set a realistic daily calorie target.",
    obPerWeek: "per week",
    obAmbitious: "That's very ambitious. A longer time frame is easier to keep up.",
    obAiScanTitle: "Track accurately anywhere with our AI",
    obAiScanSub: "Take a quick photo to log restaurant or takeaway meals and stay on track, whether you cook or eat out.",
    obAiScan2Title: "Good choice! You're on the fast track.",
    obAiScan2Sub: "With AI you get nutrition info instantly, which makes it easier to stay on course and see results.",
    obStepsTitle: "How many steps a day?",
    obStepsSub: "A daily step goal, on top of your training. You can change this anytime in Settings.",
    obStepsSkip: "Skip for now",
    stepsTitle: "Steps",
    stepsBurned: "burned",
    stepsConnect: "Connect Health Connect",
    stepsUnavailable: "Health Connect isn't available on this device. Enter your steps manually.",
    stepsManualPlaceholder: "Steps today",
    stepsSave: "Save",
    stepsGoalEdit: "Set step goal",
    eatenLabel: "Eaten",
    burnedLabel: "Burned",
    goalLabel: "Goal",
    photoScanBtn: "Scan meal with AI photo",
    photoTitle: "AI photo scan",
    photoHint: "Take a photo of your meal. The AI estimates calories and macros.",
    photoTake: "Take photo",
    photoWaking: "The server is waking up. This can take up to a minute the first time …",
    photoEditHint: "Tap the amounts to adjust them",
    photoDishName: "Name",
    photoRemoveItem: "Remove",
    photoAnalyzing: "Analyzing your meal …",
    photoNoFood: "No food recognized. Try another photo.",
    photoEstimate: "AI estimate. Can be off, please check before logging.",
    photoAgain: "Try again",
    photoNotConfigured: "AI photo scan isn't set up yet (missing API key on the server).",
    minutesLabel: "Minutes",
    cardioHint: "Cardio: enter the duration",
    kcalBurnedLabel: "kcal burned",
    settingsTitle: "Settings",
    photoGallery: "Choose from gallery",
    recipeAskTitle: "Unsure about amounts? Ask the AI",
    recipeAskHello: "Ask me anything about this recipe. How much milk, substitutions, portion sizes …",
    exerciseBest: "Best",
    exerciseHistory: "Your entries",
    exerciseLogTitle: "Log an entry",
    exerciseSaved: "Saved",
    noHistory: "No entries yet",
    settingsPrivacy: "Privacy",
    settingsSupport: "Ask the AI coach",
    privacyTitle: "Privacy",
    privacySections: [{"h":"Your entries","p":"Profile, meals, workouts, weight, body measurements, notes, intake diary, photos and settings live on your device. If you sign in with an account, this data is also backed up to our server (linked to your account, transferred encrypted) so signing in on a new phone restores it; without an account nothing is uploaded. There is no advertising."},{"h":"Food search and barcode","p":"Search terms, barcodes and (if you pick one, or the app recognises it from your time zone and language) your country are passed through our server to USDA FoodData Central and Open Food Facts, so products from your country come first. The country also goes to the AI features (coach, recipes, weekly plan) so the suggestions fit your shopping."},{"h":"AI features","p":"Photo scan, coach, recipes, recipe import, weekly meal plan and potential preview go through our server to an AI service (Anthropic, USA). Only what you enter for it is sent: for the photo scan the downscaled photo, for the coach your question and (if the switch in settings is on) a summary of your data, for the meal plan your calorie targets, diet and dislikes, for the preview your goal, the time frame, body values and optionally your photo. If the operator has set up an image service (OpenAI or Google), your photo also goes there for the example picture. Our server stores none of it."},{"h":"Health data","p":"On request ASFIT reads steps, weight and workouts of the last days from Health Connect. The values stay on your device. You can revoke access in Health Connect at any time."},{"h":"Sharing","p":"When you share by link or code, the content is inside the link itself. It is not stored on our server; whoever has the link can read it."},{"h":"Server","p":"Our server briefly remembers your IP address to prevent abuse (requests per minute and per day). There are no trackers. The app loads the exercise photos from jsDelivr (a delivery network for open-source files); jsDelivr sees your IP address when it does."}],
    recordsTitle: "Records",
    recordsCardSub: "Your highest achievements. Take the challenge",
    historyTitle: "History",
    weekScheduleTitle: "Weekly schedule",
    weekScheduleSub: "For each weekday, pick what you train. Or rest.",
    weekRest: "Rest",
    trainHistAll: "Show all",
    setsLabel: "sets",
    setSingular: "set",
    streakCelebrateTitle: "days in a row!",
    streakMsg3: "Three days in a row. The start of a habit.",
    streakMsg7: "A full week! That's a real habit now.",
    streakMsg14: "Two weeks without a gap. Impressive.",
    streakMsg30: "30 days! You've made this part of your life.",
    streakMsg60: "60 days. Most people never get here.",
    streakMsg100: "100 days. Legendary.",
    streakBadges: "Milestones",
    streakLeft: "days to go",
    streakReached: "Reached",
    historyCardSub: "Calendar & streak. See what you tracked",
    streakDaysLabel: "day streak",
    streakBest: "Best streak",
    streakThisMonth: "This month",
    streakNone: "Log a meal today to start your streak",
    streakWeak: "Sprout is worn out – log something today and he gets strong again",
    streakLostTitle: "Streak paused. Let's go again",
    streakLostMsg: "{n} days in a row. That counts, and nobody takes it away. One missed day a week is covered automatically; this time it was a bit more. No big deal: log something today and you're back in.",
    streakFreezeInfo: "A rest day was bridged. Your streak keeps going.",
    streakLostCta: "Start again today",
    streakLostLater: "Later",
    streakKeep: "Log something today to keep your streak alive",
    legendTracked: "Tracked",
    legendMissed: "Missed",
    dayNothing: "Nothing tracked on this day.",
    dayNotYet: "This day hasn't happened yet.",
    dayWorkouts: "Workouts",
    dayWater: "Water",
    daySteps: "Steps",
    dayTotal: "Total",
    dayToday: "Today",
    daysUnit: "days",
    dayUnit1: "day",
    recordsAuto: "Your best lifts & sessions",
    recordsCustom: "My challenges",
    recordsAdd: "New challenge",
    recordName: "Name",
    recordValue: "Result",
    recordUnit: "Unit (kg, km, min …)",
    recordLower: "Lower is better (time)",
    recordHigher: "Higher is better",
    recordReward: "My reward (optional)",
    recordCreate: "Create challenge",
    recordNewValue: "New result",
    recordsEmpty: "No records yet. Train or create a challenge.",
    celebrateTitle: "New record!",
    celebrateSub: "You beat your best. Well done!",
    celebrateReward: "Your reward",
    celebrateClose: "Awesome!",
    exerciseMaxReps: "Most reps",
    exerciseChart: "Progress",
    cardioLongest: "Longest",
    motivationTitle: "Not this time. Keep going!",
    motivationClose: "I'll be back stronger",
    motivations: ["No new record today, but you showed up. That counts more than perfect.","Plateaus are normal. Sleep, food and patience are what break them.","Every best result had weaker days before it. Try again tomorrow!","Small tweak: one more rep, a bit less rest, or a better night's sleep. Progress has many forms."],
    recordRewardNow: "Reward for this record (optional)",
    recordBest: "Your best",
    recipesMine: "Mine",
    recipeCreateOwn: "Create own recipe",
    recipeCreateAi: "Create with AI",
    recipeAiPrompt: "What do you feel like?",
    recipeAiGo: "Generate recipe",
    recipeAiBusy: "Cooking up a recipe …",
    recipeFormName: "Recipe name",
    recipeIngredientsHint: "Ingredients. One per line",
    recipeSave: "Save recipe",
    recipeDelete: "Delete recipe",
    recipeCancel: "Cancel",
    recipeImageOwn: "Own photo",
    recipeImageRemove: "Remove image",
    myMealsButton: "My meals & snacks",
    myMealsTitle: "My meals",
    myMealsHint: "Save what you eat often. Then add it with one tap.",
    myMealName: "Name",
    myMealSave: "Save",
    myMealsEmpty: "Nothing saved yet.",
    saveMine: "Save to my meals",
    delete: "Delete",
    dateLabel: "Date",
    cheatTitle: "Cheat meal / cheat day",
    cheatNextNone: "Plan your next cheat meal or cheat day",
    cheatMeal: "Cheat meal",
    cheatDay: "Cheat day",
    cheatDate: "Date",
    cheatNote: "Note",
    cheatAdd: "Plan it",
    cheatToday: "Today",
    cheatTomorrow: "Tomorrow",
    cheatIn: "in",
    cheatDays: "days",
    cheatPast: "Past",
    cheatTip: "Enjoy it guilt-free. One cheat doesn't undo your progress.",
    cheatNext: "Next",
    myMealsPick: "Add to:",
    backupTitle: "Back up my data",
    backupExport: "Save as file",
    backupCopy: "Copy to clipboard",
    backupCopied: "Copied!",
    backupImport: "Restore from file",
    backupImported: "Data restored",
    backupBad: "This file is not a valid ASFIT backup.",
    backupCopyFailed: "Couldn't copy. Try \"Save as file\" instead.",
    setDisplay: "Display",
    setAppearance: "Brightness",
    setLight: "Light",
    setDark: "Dark",
    setSystem: "System",
    setColorTheme: "Colour scheme",
    setThemeAuto: "Automatic",
    setThemeNeutral: "Green",
    setThemeFemale: "Rose",
    setThemeMale: "Blue",
    setThemeDiverse: "Black & gold",
    setTextSize: "Text size",
    introSetting: "Start animation",
    introOn: "On",
    introOff: "Off",
    introHint: "Full version once a day, a quick one after that.",
    pantryTitle: "Pantry",
    pantryButton: "My pantry",
    pantryButtonSub: "Oats, pasta & co. always at hand",
    ffBack: "Back",
    ffSearchChain: "Search a chain or restaurant",
    ffType_mine: "Mine",
    ffType_burger: "Burgers",
    ffType_chicken: "Chicken",
    ffType_pizza: "Pizza",
    ffType_sandwich: "Sandwich",
    ffType_mexican: "Mexican",
    ffType_asian: "Asian",
    ffType_doner: "Doner",
    ffType_cafe: "Café & breakfast",
    ffType_world: "Restaurants (general)",
    ffGeneric: "typical dishes",
    ffNoChain: "No chain found. Add your own restaurant below.",
    ffOtherRestaurant: "Other restaurant",
    ffNewName: "Name of the restaurant",
    ffCreate: "Create",
    ffMissing: "Item missing? Add to the menu",
    ffMenuTitle: "Add items",
    ffWorldSearch: "Search worldwide",
    ffWorldHint: "Searches Open Food Facts and USDA: brands, products and many restaurant items from around the world. Values per 100 g.",
    ffWorldPlaceholder: "e.g. Big Mac, currywurst, pad thai",
    ffSearching: "Searching …",
    ffSearchError: "Search is not reachable right now. Try again in a moment or type the item in yourself.",
    ffNoResults: "Nothing found. Type the item in yourself below.",
    ffPortion: "portion",
    ffToMenu: "Add to menu",
    ffOwnItem: "Your own item",
    ffOwnName: "Item name",
    ffMyItems: "Your items",
    ffAdded: "Added",
    ffEmptyMine: "No items yet. Search worldwide or type them in yourself.",
    ffDeleteChain: "Delete restaurant",
    ffDeleteSure: "Tap again to delete",
    ffTitle: "Eating out",
    ffButton: "Eating out – protein first",
    ffButtonSub: "McDonald's, Subway, doner & co. matched to your calories",
    ffWhere: "Where are you going?",
    ffWhereSub: "Tap a place. ASFIT then finds the order with the most protein that fits your budget.",
    ffLast: "Last",
    ffItems: "items",
    ffOtherPlace: "Other place",
    ffHowMuch: "How much do you want to eat?",
    ffOver: "{n} kcal over your daily goal",
    ffFits: "Fits your daily goal",
    ffLeftToday: "Left today",
    ffLeftGoal: "What's left of your daily goal",
    ffProteinFirst: "Protein first",
    ffProteinFirstSub: "The highest-protein option comes first",
    ffCalc: "Work out my order",
    ffBackBudget: "Change budget",
    ffNothing: "Nothing sensible fits in {n} kcal here (the smallest meal is {m} kcal). Raise the budget.",
    ffBestProtein: "Most protein",
    ffBestRatio: "Protein per kcal",
    ffLowFat: "Lower fat",
    ffFitsIn: "Fits in {n} kcal",
    ffOf: "of",
    ffWater: "Water",
    ffFreeDrink: "drink, added automatically",
    ffAddItem: "Add an item",
    ffSum: "Total vs your budget",
    ffAfter: "Today after this",
    ffLogTo: "Log to",
    ffLog: "Log it",
    ffLogged: "Logged",
    ffOrderView: "Order view",
    ffOrderHint: "Show this at the counter or say it when you order.",
    ffCat_main: "Mains",
    ffCat_starter: "Starters",
    ffCat_salad: "Salads",
    ffCat_side: "Sides",
    ffCat_extra: "Extras",
    ffCat_dessert: "Desserts",
    ffCat_drink: "Drinks",
    ffDisclaimer: "Estimates for Europe (Oct 2026), not the chains' official figures. Portions and recipes may differ.",
    ffCountryNote: "Showing places available in {country}",
    ffWorldwide: "Show all",
    ffWorldwideOn: "Showing all countries",
    ffSrcShort_dataset: "nutrition table",
    ffSrcNote_dataset: "Values from the chain's published US nutrition table (data set 2018). The current menu and other countries can differ.",
    ffCatalogInfo: "Catalog: {c} chains · {i} items",
    ffCatalogFrom_live: "up to date from the server",
    ffCatalogFrom_cache: "saved on this phone",
    ffCatalogFrom_bundled: "built into the app (offline)",
    ffAddSearch: "Search items",
    ffShowAll: "Show all ({n} more)",
    pantryIntro: "Create folders, for example Breakfast or Carbs, and save what you always buy. Then you log it with one tap, without searching.",
    pantryAddTo: "Entries go into the selected meal.",
    pantryEmpty: "Nothing in this folder yet.",
    pantryAddFoods: "+ Add foods",
    pantryAddAll: "Add all",
    pantryNewFolder: "New folder",
    pantryFolderName: "Folder name",
    pantryCreate: "Create",
    pantryEdit: "Edit",
    pantryDone: "Done",
    pantryRename: "Rename",
    pantryDeleteFolder: "Delete folder",
    pantryDeleteSure: "Really delete?",
    pantrySaveBtn: "Save to folder",
    pantrySaveTo: "Save to pantry",
    pantrySaved: "Saved in {f}",
    pantryPickHint: "Search for a food you buy often. It goes into this folder with the amount you enter.",
    pantryPickBanner: "Saving to",
    pantryChooseFolder: "Which folder?",
    pantryManage: "Manage",
    pantryItemOne: "food",
    pantryItemMany: "foods",
    importTitle: "Recipe from link or text",
    importHint: "Paste a link (Instagram, TikTok, recipe site) or the copied caption text. The app reads the ingredients and gets the nutrition values per serving.",
    importPlaceholder: "https://… or paste text",
    importGo: "Get nutrition values",
    importBusy: "Reading the recipe …",
    importFound: "Found",
    importPortions: "servings in the recipe",
    importEstimated: "values estimated, please double-check",
    importFromSource: "values from the source",
    importUnreadable: "This page can't be read automatically, for example Instagram behind a login. Copy the caption of the post and paste the text here.",
    importNoRecipe: "I can't find a recipe in this content.",
    importTooMany: "Too many requests, please try again in a minute.",
    recipeLogNow: "Log it right away",
    shareTypeEx: "Exercise",
    libForYou: "For you",
    libAllEx: "All exercises",
    figFemale: "♀ Woman",
    figNeutral: "⚧ Neutral",
    figMale: "♂ Man",
    libVideoTitle: "Technique video",
    libVideoLoading: "Looking for a video …",
    libVideoOpenYt: "Open on YouTube",
    libVideoClose: "Close",
    libHowTo: "Step by step",
    libAnim: "How it works",
    aiReport: "Report this answer",
    aiReportWhy: "What is wrong with it?",
    aiReportWrong: "Wrong",
    aiReportHarmful: "Dangerous",
    aiReportInapp: "Inappropriate",
    aiReportOther: "Other",
    aiReportNote: "Optional: what exactly?",
    aiReportSend: "Send report",
    aiReportCancel: "Cancel",
    aiReportSent: "Reported. Thank you.",
    aiReportFail: "Could not send. Please try again.",
    aiReportPrivacy: "The report sends this answer and your note to the ASFIT server. No name, no account.",
    libAnimHint: "The demo shows the movement. The highlighted muscles do the work.",
    libBackToList: "Back to list",
    libRedMeans: "Highlighted = trains:",
    libStartEnd: "Start and end position alternate. Tap to pause the animation.",
    libSource: "Pictures and instructions: free-exercise-db (public domain).",
    libFavs: "Favorites",
    libSwitch: "Switch exercise",
    libSwitchHint: "Search another exercise…",
    libAddFav: "Add to favorites",
    libTargetMuscles: "Target muscles",
    libPrimary: "Primary muscles",
    libSecondary: "Secondary muscles",
    libFront: "Front",
    libBack: "Back",
    body3dLoading: "Loading 3D body …",
    body3dError: "The 3D body could not be shown on this device.",
    body3dHint: "Drag to turn · tap a muscle",
    rankTitle: "Muscle ranks",
    rankSub: "Weighted sets of the last 30 days: a set counts fully for the main muscle and half for helper muscles.",
    rankEmpty: "No sets in the last 30 days yet. Log a workout and your body colours by rank.",
    rank_none: "Unranked",
    rank_bronze: "Bronze",
    rank_silver: "Silver",
    rank_gold: "Gold",
    rank_platin: "Platinum",
    rank_emerald: "Emerald",
    rank_diamond: "Diamond",
    libYoutube: "Watch technique video",
    libBoard: "Leaderboard",
    shareTypePlan: "Training plan",
    shareTypeMeal: "Meal",
    sharePortions: "Servings",
    shareTypeDay: "Nutrition day",
    shareTypeRecipe: "Recipe",
    shareTypePantry: "Pantry folder",
    shareTypeDuel: "Week duel",
    shareTypeHist: "Training history",
    shareTypeChal: "Weekly challenge",
    chalTitle: "Weekly challenge",
    chalGoal: "Together this week: {tr} workouts + {d} tracked days",
    chalShare: "Share my challenge status",
    chalIntro: "Send your status and import your friend’s code. Then you both see where you stand.",
    chalStale: "Status from an earlier week",
    shareFrom: "{n} shares with you",
    sharePlanReplace: "This replaces your current training plan.",
    shareImport: "Import",
    shareDiscard: "Discard",
    shareImported: "Imported",
    shareCopied: "Link copied, now paste and send it",
    shareCodeHint: "If the link doesn't open: paste the code below into ASFIT (Settings, Friends & duel).",
    shareButton: "Share",
    shareDayLink: "Share day",
    sharePlanLink: "Share plan",
    shareRecipeBtn: "Share recipe",
    friendsTitle: "Friends & duel",
    friendsCardSub: "Share plans and compare the week with friends",
    friendsIntro: "Compare your week with a friend. No account needed, just a code.",
    friendsHowTitle: "How it works",
    friendsHow1: "Tap \"Send duel\" and send the code to your friend (e.g. WhatsApp).",
    friendsHow2: "Your friend pastes the code in their app. And sends their own code back.",
    friendsHow3: "Paste their code below. Done. You both see the duel.",
    friendsPendingTitle: "Duel sent",
    friendsPendingBody: "Waiting for your friend's reply code. Paste it below and your duel appears here.",
    friendsAccepted: "accepted your duel. You both see it now! 🎉",
    coachPlanSaved: "Plan saved. You can find it in the Training tab.",
    coachPlanShow: "Show plan in Training",
    phaseTargetShort: "target",
    syncConfirm: "This account already has data saved from another device. Load it onto this phone? (Cancel keeps this phone’s data and updates the account backup instead.)",
    friendsReplyTitle: "Send your stats back 🤝",
    friendsReplyHint: "Your friend sees the duel only once you share your stats back. One tap:",
    premiumTitle: "ASFIT Premium",
    premiumSub: "Unlock all AI features",
    premiumFeatTitle: "What you get",
    premiumFeat1: "AI photo scan (monthly allowance: 40 scans and 60 coach questions included, AI packs on top)",
    premiumFeat2: "Personal AI coach",
    premiumFeat3: "AI recipes & weekly meal plan",
    premiumFeat4: "Potential forecast",
    premiumFeat5: "Supplement & health log with reminders",
    premiumFeat6: "CSV export & advanced insights",
    premiumFeat7: "Cheat-day planner with calorie balancing",
    premiumFeat8: "Phase manager (cut/bulk) & Recovery Score",
    premiumFeat9: "Weekly Auto-Review with next-week recommendations",
    wrAutoTitle: "Weekly Auto-Review",
    warTitle: "Your plan for next week",
    warTrack: "Only {n}/7 days tracked. Log at least 6 days so the analysis stays accurate.",
    warTrain: "{n} workouts this week. Aim for 3 next week, short ones count too.",
    warTrainGood: "{n} workouts. Strong week, keep the rhythm.",
    warProtein: "Protein target hit on only {n}/7 days. Plan one protein source per meal.",
    warSteps: "Ø {n} steps. A 15-minute walk per day gets you past 8,000.",
    phaseTitle: "Phase manager",
    phaseWeeksLabel: "Duration (weeks)",
    phaseStart: "Start phase",
    phaseWeek: "Week {a} of {b}",
    phaseNow: "now",
    phasePlan: "plan",
    phaseHintGood: "On track. Keep going!",
    phaseHintFaster: "Faster than planned. Check that the pace is healthy (max. ~0.7 kg per week).",
    phaseHintSlower: "Progress is slower than planned: adjust ~150 kcal per day or add more steps.",
    phaseDone: "Phase complete 🎉 Start your next phase.",
    phaseEnd: "End phase",
    phaseNoWeight: "Log your weight regularly to see progress.",
    recTitle: "Recovery Score",
    recSleepQ: "How long did you sleep last night?",
    recNoData: "Tell me how you slept and I'll calculate your score for today.",
    recH: "h",
    recTrainHard: "Fully recovered. Today is a great day for a hard workout.",
    recTrainMod: "Train moderately: focus on technique and medium weights.",
    recRest: "Recovery first: take a rest day or do light movement.",
    cheatPlanTitle: "Cheat-day balancing",
    cheatExtra: "Extra calories on your cheat day",
    cheatComp: "Balance: −{a} kcal on each of the 3 days before and after",
    cheatTipsTitle: "How to balance it",
    cheatTip1: "Keep protein high ({p} g even on the cheat day)",
    cheatTip2: "About {s} extra steps burn roughly half of it",
    cheatTip3: "Train on your cheat day. The extra carbs fill your muscles' stores",
    cheatNoDay: "Plan a cheat day above to see your balancing plan.",
    premiumFree: "Tracking, exercises, friends & duel stay free forever.",
    premiumMonthly: "Monthly",
    premiumYearly: "Yearly",
    premiumPerMonth: "/ month",
    premiumPerYear: "/ year",
    premiumYearlyAs: "= CHF 4.15 / month",
    premiumSave: "Save 40%",
    premiumTrialNote: "CHF 49.90 / year. Cancel anytime. Full access right away.",
    premiumToday: "Instant full access to everything",
    trialCta: "Start 3-day free trial",
    trialHead: "3 days free",
    trialThen: "then {p}",
    trialRow1: "Today: full access, free for 3 days",
    trialRow2: "Cancel before day 3 and you pay nothing",
    trialRow3: "After 3 days your subscription starts automatically",
    trialLegal: "Free for 3 days, then {p} unless cancelled at least 24 hours before the trial ends. The free trial is for new subscribers only.",
    premiumFromDay4: "From day 4: {p}",
    premiumCancelAnytime: "Cancel anytime",
    billingPayHint: "Pay securely with Visa, Mastercard, Apple Pay or Google Pay",
    premiumStart: "Start subscription",
    premiumUnavailable: "Payment is not available right now. Please check your connection and try again.",
    premiumStartTrial: "Unlock Premium now",
    playErr: "The purchase was not completed. Please try again.",
    playPayHint: "Secure payment through Google Play. Cancel anytime in the Play Store.",
    applePayHint: "Secure payment through the App Store. Cancel anytime in your Apple subscriptions.",
    premiumAutoRenew: "Subscriptions renew automatically at the price shown unless cancelled at least 24 hours before the end of the current period. Payment is charged to your App Store or Google Play account (on the web: to your card). Manage or cancel anytime in your account settings.",
    premiumRestore: "Restore purchases",
    restoreDone: "Purchases restored. Premium is active.",
    restoreNone: "No active purchase found for this account.",
    restoreNeedsLogin: "Sign in first so we can link your purchase to your account.",
    premiumActive: "Your subscription",
    premiumTrialBadge: "Free trial",
    premiumRenews: "Renews on {d}",
    premiumEnds: "Cancelled. Active until {d}",
    premiumChangeTo: "Switch to {p}",
    premiumCancel: "Cancel subscription",
    premiumCancelNote: "You keep Premium until the end of the period you already paid.",
    premiumResume: "Undo cancellation",
    premiumStoreHint: "On your phone the subscription runs through Google Play or the App Store. You can change or cancel it there at any time.",
    premiumManageStore: "Manage in store",
    authTitle: "Sign in",
    authRegister: "Create account",
    authSub: "Your account keeps Premium across devices. Your fitness data stays on your phone.",
    authGoogle: "Continue with Google",
    authApple: "Continue with Apple",
    authOr: "or with email",
    authEmail: "Email",
    authPassword: "Password (at least 8 characters)",
    authName: "Your name",
    authLoginBtn: "Sign in",
    authRegisterBtn: "Create account",
    authSwitchToLogin: "Already have an account? Sign in",
    authSwitchToRegister: "New here? Create account",
    authForgot: "Forgot your password?",
    authForgotSub: "Enter the email of your ASFIT account. We'll send you a 6-digit code.",
    authForgotSend: "Send code",
    authResetTitle: "Set a new password",
    authResetSub: "If an account exists for {e}, we just sent it a 6-digit code. It is valid for 15 minutes.",
    authResetCode: "6-digit code",
    authResetNewPw: "New password (min. 8 characters)",
    authResetGo: "Save password and sign in",
    authResetAgain: "Send a new code",
    authResetBadCode: "This code is wrong or has expired.",
    authSkip: "Continue without account",
    authSlogan: "Your training. Your nutrition. One app.",
    authTrialBadge: "Your body. Your plan. ASFIT Premium.",
    authBack: "Back",
    authBusy: "One moment …",
    authErrTaken: "This email is already registered. Sign in instead.",
    authErrWrong: "Email or password is incorrect.",
    authErrWeak: "The password needs at least 8 characters.",
    authErrEmail: "Please enter a valid email address.",
    authErrServer: "Can't reach the server. Try again in a moment.",
    authErrMany: "Too many attempts. Please wait a little.",
    authAccount: "Account",
    authLoggedInAs: "Signed in as",
    authLogout: "Sign out",
    authDelete: "Delete account",
    authDeleteSure: "Really delete your account? Premium is lost with it.",
    authDeleteStoreHint: "Your account and synced data are deleted for good. A subscription from the App Store or Google Play keeps running until you cancel it in your store account.",
    authDeleteConfirm: "Delete for good",
    authNotSignedIn: "Not signed in",
    billingPay: "Continue to payment (Visa, Apple Pay, Google Pay)",
    billingManage: "Manage payment method & card",
    billingNeedLogin: "Sign in first. Premium is linked to your account.",
    friendsName: "Your name (how friends see you)",
    friendsNamePh: "e.g. Alex",
    friendsNameNeeded: "Enter your name first so your friend knows who is challenging them.",
    friendsShareMine: "Send duel",
    friendsShareHistory: "Share my training history",
    friendsFeeds: "Training of my friends",
    friendsPaste: "Paste a friend's link or code",
    friendsImport: "Import",
    friendsBadCode: "That is not a valid ASFIT link or code.",
    friendsNone: "No friends yet. Send your code and ask your friend for theirs.",
    friendsRematch: "Rematch: send a fresh code",
    friendsRemove: "Remove",
    friendsAsOf: "As of: {d}",
    duelYou: "You",
    duelYouLead: "You lead",
    duelTheyLead: "{n} leads",
    duelTie: "Tie",
    duelTrainings: "Workouts",
    duelVolume: "Training volume",
    duelMinutes: "Training time",
    duelTracked: "Tracked days",
    duelStreak: "Streak (days)",
    duelSteps: "Steps per day",
    duelProtein: "Protein goal days",
    duelWater: "Water goal days",
    nutriLinkPlaceholder: "Paste a link or text",
    nutriLinkHint: "Instagram, TikTok, a recipe site or the copied caption. The app gets the nutrition values.",
    importGoShort: "Get",
    importPaste: "Paste",
    foodLinkTitle: "Link detected: get the nutrition values from the recipe",
    foodLinkSub: "Works with recipe sites and TikTok. For Instagram, copy the caption of the post and paste the text.",
    intakeTitle: "Intake log",
    intakeCatalogTitle: "Choose a substance",
    intakeAmountHint: "The list only holds names. You type in the amount yourself; the app gives no recommendation and no dosing.",
    intakeSearch: "Search (name or brand)",
    intakeCustom: "Type in your own name",
    intakeNoMatch: "Nothing found. You can type in your own name above.",
    intakeHomeSubSome: "Pick a substance or log what you took",
    intakeHomeSubNone: "Pick a substance from the list and enter the amount",
    intakeDisclaimer: "A plain diary for your own entries. No recommendation and no medical advice. Talk about anything you take, and your blood work, with a doctor. The data stays on your phone only.",
    intakeIntro: "Add what you take and log when you took or injected it. The app shows what is due and suggests the next injection site.",
    intakeIntroSafe: "Add the supplements you take and log when you took them. The app shows what is due next.",
    intakeNew: "New substance",
    intakeChange: "Edit",
    intakeName: "Name",
    intakeRoute: "Type",
    intakeDose: "Dose",
    intakeSchedule: "Schedule",
    intakeEvery: "Every X days",
    intakeEveryPre: "Every",
    intakeEveryPost: "days",
    intakeEveryN: "every {n} days",
    intakeWeekdaysLabel: "Weekdays",
    intakeNeeded: "As needed",
    intakeSave: "Save",
    intakeCancel: "Cancel",
    intakeTakeNow: "Taken now",
    intakeSite: "Injection site",
    intakeSuggest: "suggested next site (rotating the sites)",
    intakeNote: "Note (optional)",
    intakeLogged: "Logged",
    intakeLast: "Last",
    intakeNever: "never",
    intakeDueToday: "due today",
    intakeTomorrow: "due tomorrow",
    intakeOverdue: "{n} d overdue",
    intakeInDays: "in {n} days",
    intakeHistory: "History",
    intakeAll: "All",
    intakeEmptyHistory: "No entries yet.",
    intakeCardTitle: "Intake due",
    intakeCardOn: "Remind me on the home screen",
    setSmall: "Small",
    setNormal: "Normal",
    setLarge: "Large",
    setDangerTitle: "Delete all data",
    setDangerText: "This removes every entry from this device. It cannot be undone. Save a backup first.",
    setDangerConfirm: "Really delete ALL data on this device?",
    setVersion: "ASFIT version 1.0",
    connTitle: "Connections",
    connSettings: "Connections & health apps",
    connIntro: "ASFIT reads only your steps, body weight and workouts of the last 14 days from your phone's health store (Health Connect or Apple Health) to show them on Home, in the calorie balance and in the weight history. Data from your watch and other apps flows in that way. ASFIT writes nothing and sends none of it anywhere; you can revoke the access at any time in the health app.",
    connStatusOn: "Connected",
    connStatusOff: "Not connected",
    connConnect: "Connect",
    connSync: "Sync now",
    connLast: "Last sync",
    connNever: "never",
    connData: "What ASFIT reads",
    connSteps: "Steps",
    connWeight: "Body weight",
    connWorkouts: "Workouts (last 14 days)",
    connWebOnly: "Connecting only works in the installed app on your phone. Not in the browser.",
    connOthersTitle: "Garmin, Fitbit, Samsung Health, Google Fit, Strava, Withings, Oura …",
    connOthersAndroid: "Turn on syncing with Health Connect inside these apps. ASFIT then reads their data from Health Connect. No extra login needed.",
    connOthersIos: "Turn on syncing with Apple Health inside these apps. ASFIT then reads their data from Apple Health. No extra login needed.",
    connOthersWeb: "Turn on syncing with Health Connect (Android) or Apple Health (iPhone) inside these apps. ASFIT then reads their data from there.",
    connIosNote: "iPhone: Apple Health is supported in the code, but the iPhone app itself still has to be built and published (needs a Mac).",
    connUnavailable: "Health Connect is not available on this device. Install or update it from the Play Store.",
    connImported: "from health app",
    connDenied: "Not allowed yet",
    libNoResults: "No exercises match. Try a different word or muscle group.",
    progressPhotosEmpty: "Add your first progress photo to see your transformation over time.",
    progressPhotosHint: "Add another photo later to compare before and after.",
    progressBefore: "Before",
    progressAfter: "After",
    progressDeletePhoto: "Delete this photo",
    progressDeleteConfirm: "Delete this progress photo? This can't be undone.",
    progressPickTwo: "Pick two photos",
    progressPickAfter: "Now pick the \"after\" photo",
    progressPickTwoSub: "Tap the photos below: the first one you tap is \"before\", the second is \"after\".",
    progressAddFirst: "Add your first photo",
    progressAddAnother: "Add another photo",
    progressPhotoError: "This photo couldn't be loaded. Try a different one.",
    photoEditTitle: "Adjust photo",
    photoEditHint: "Drag to move · slider to zoom",
    photoEditApply: "Apply",
    photoEditCancel: "Cancel",
    progressTapAgainDelete: "Tap again to delete",
    setGroupAccount: "Account",
    setGroupApp: "App",
    setGroupData: "Data & privacy",
    setGroupHelp: "Help & info",
    setGroupLegal: "Legal",
    setTermsRow: "Terms of use",
    setImprintRow: "Legal notice",
    setProfileRow: "Edit profile",
    setGoalsRow: "My goals",
    setDisplayRow: "Appearance & language",
    setKcalLow: "Very low goal: below 1200 kcal (women) or 1500 kcal (men) only with medical supervision.",
    setSearch: "Search settings…",
    setSearchHits: "Results",
    setSearchNone: "Nothing found",
    setFriendsCount: "{n} friends",
    setFriendsOne: "1 friend",
    setFriendsNone: "No friends yet",
    setDataSub: "Backup, export, delete",
    setDataRow: "Backup & delete data",
    setHelpRow: "Help & FAQ",
    setShareRow: "Recommend ASFIT",
    setAboutRow: "About ASFIT",
    setAvatarChange: "Change photo",
    setAvatarRemove: "Remove photo",
    setName: "Name",
    setGender: "Gender",
    setBirth: "Birthday",
    setHeight: "Height (cm)",
    setSavedMsg: "Saved",
    setGoalType: "Goal",
    setTargetWeight: "Target weight (kg)",
    setTargetDate: "Target date",
    setKcal: "Calorie goal",
    setKcalAuto: "Automatic",
    setKcalManual: "Manual",
    setKcalHint: "Calculated from your body data, goal and target date.",
    setKcalManualHint: "Your own daily calorie goal (kcal).",
    setMacros: "Macro split",
    setSplitBalanced: "Balanced 30/40/30",
    setSplitProtein: "High protein 40/30/30",
    setSplitLowcarb: "Low carb 35/25/40",
    setMacroOrder: "Protein / Carbs / Fat in %",
    setStepsGoalLabel: "Step goal",
    setWaterGoal: "Water goal (ml)",
    setWaterDefault: "Default for your weight:",
    remTime: "Time",
    remNoteWeb: "In the browser the app cannot send notifications while it is closed. Here it shows on the home screen what is still open. Notifications with the app closed work in the installed app (iPhone and Android).",
    remNoteNative: "The notifications also arrive while the app is closed. They are planned again whenever you open the app or log something, so a missed-workout message only comes if it is true.",
    remPermWarn: "Notifications are turned off for ASFIT on this phone, so the reminders cannot arrive. Allow them and the reminders will work.",
    remPermBtn: "Allow notifications",
    remExactWarn: "To make reminders arrive right on time, allow “Alarms & reminders” for ASFIT. Without it they may arrive a few minutes late.",
    remExactBtn: "Enable punctual reminders",
    remBreakfast: "Log breakfast",
    remLunch: "Log lunch",
    remDinner: "Log dinner",
    remWater: "Drink water",
    remWaterEvery: "Every {n} h",
    remWaterModeEvery: "Every few hours",
    remWaterModeTimes: "My own times",
    remWaterAdd: "Add a time",
    remWaterTimesHint: "You get a reminder at exactly these times.",
    remWaterFrom: "From",
    remWaterTo: "Until",
    remTrainSub: "On your training days",
    remMissed: "Missed workout",
    remMissedSub: "In the evening, if you have not trained on a training day",
    remStreak: "Streak at risk",
    remStreakSub: "If you have not logged anything today",
    remIntake: "Intake due",
    remIntakeSub: "For intake-log entries with a rhythm",
    remComeback: "We miss you",
    remComebackSub: "After 3 days without opening the app",
    remDays: "Training days",
    todayOpenTitle: "Still open today",
    todayOpenSettings: "Reminders",
    remFoodBody: "Time to log your meals 🍽️",
    remWeighBody: "Step on the scale and log your weight ⚖️",
    remTrainBody: "Time for your workout 💪",
    setAskAi: "Ask the AI coach",
    setFaqTitle: "Frequently asked questions",
    setFaq: [{"q":"How do I log food?","a":"Open the Nutrition tab and tap the search bar. Search for a food, scan a barcode or use the AI photo scan. Pick the amount and tap Add."},{"q":"How does the AI photo scan work?","a":"Take or choose a photo of your meal. The AI estimates ingredients, calories and macros. You can edit names and amounts before logging. It is an estimate and can be off."},{"q":"How are my calories calculated?","a":"From your age, height, weight and gender (Mifflin-St Jeor) times an activity factor, adjusted for your goal and target date. You can set your own goal under Settings → My goals."},{"q":"Where is my data stored?","a":"On your device. Use Settings → Backup & delete data to save a backup file, so nothing is lost if you reinstall the app."},{"q":"How do workouts work?","a":"Start a workout in the Training tab. It keeps running. Even if you close the app. Until you finish or discard it."},{"q":"What are records and challenges?","a":"Training → Records shows your best lifts automatically. You can also create your own challenge, like a 5 km run, and set a reward for beating it."},{"q":"Why is the first search or AI answer slow?","a":"The free server goes to sleep when unused and needs up to a minute to wake up. After that it is fast again."},{"q":"How do I connect a smartwatch or other health apps?","a":"Settings → Connections & health apps. Turn on syncing with Health Connect in your watch or fitness app, then connect ASFIT there."}],
    setAboutVersion: "Version",
    setAboutData: "Data sources",
    setAboutDataText: "Nutrition data: USDA FoodData Central and Open Food Facts (© Open Food Facts contributors, ODbL).",
    setAboutAi: "AI",
    setAboutAiText: "Assistant, photo scan and recipes are powered by Claude from Anthropic. Recipe images are AI illustrations.",
    setAboutDisclaimer: "Please note",
    setAboutDisclaimerText: "ASFIT does not give medical advice. Calorie and nutrient values are estimates. Talk to a doctor before big changes to your diet or training.",
    setShareText: "I track my training and nutrition with ASFIT:",
    setShareCopied: "Link copied",
    setDataIntro: "Your data lives on this device. Save a backup regularly.",
    recipesTitle: "Recipes",
    recipesButton: "Browse recipes",
    ingredients: "Ingredients",
    perServing: "per serving",
    logRecipe: "Log this",
    foodCatAll: "All",
    foodCatProtein: "Protein",
    foodCatCarb: "Carbs",
    foodCatLegume: "Legumes",
    foodCatFat: "Fats",
    foodCatVeg: "Veg",
    foodCatFruit: "Fruit",
    foodCatDairy: "Dairy",
    foodCatDrink: "Drinks",
    foodCatDish: "Dishes",
    noResults: "No food found. Try a different search.",
    searchLoading: "Searching …",
    searchTypeMore: "Type at least 2 characters.",
    serverError: "Can't reach the server. Check your internet connection and try again in a moment.",
    approxLabel: "Note",
    barcodeLoading: "Looking up product …",
    barcodeNotFound: "No product found for this barcode.",
    barcodeScanning: "Opening camera …",
    barcodeUnsupported: "This device has no camera for scanning.",
    barcodeModuleInstalling: "Preparing the scanner. Try again in a moment.",
    barcodeWebOnly: "Barcode scanning is only available in the installed ASFIT app (Android or iPhone).",
    barcodeWebPermissionDenied: "Camera access denied. Please allow camera access for this site in your browser settings.",
    barcodeWebUnsupported: "Your browser can't scan barcodes. Try updating it, or use the search instead.",
    cancelScan: "Cancel",
    scanAgain: "Scan again",
    scanNext: "Scan next product",
    // Exercise library
    libSearchPlaceholder: "Search exercises",
    muscleAll: "All",
    muscleChest: "Chest",
    muscleBack: "Back",
    muscleLegs: "Legs",
    muscleShoulders: "Shoulders",
    muscleArms: "Arms",
    muscleCore: "Core",
    addToDay: "Add",
    finishPicking: "Done",
    // Plan builder
    planBuilderTitle: "Build a plan",
    planNamePlaceholder: "Plan name",
    pbDaysQ: "Which days do you train?",
    pbSame: "Same workout every day",
    pbDiff: "Different workout each day",
    pbEveryDay: "Every training day",
    pbDayNamePh: "Name (e.g. Push, Legs)",
    pbNoEx: "No exercises yet. Add some.",
    pbPickDays: "Pick at least one day.",
    pbDefaultName: "My plan",
    pbOther: "Without a day",
    wkStart: "Start",
    wkReady: "Ready? Tap Start when you begin.",
    addDay: "Add day",
    dayNamePlaceholder: "Day name",
    addExerciseToDay: "Add exercise",
    tapToRemove: "Tap a tag to remove it",
    savePlan: "Save plan",
    planSaved: "Plan saved",
    noDaysYet: "Add your first training day above.",
    selectDayFirst: "Select a day, then add exercises to it.",
    // Notes
    newNote: "New note",
    notePlaceholder: "What happened today?",
    moodLabel: "Energy / mood",
    saveNote: "Save note",
    // Settings
    units: "Units",
    reminders: "Reminders",
    remFood: "Log food",
    remWeigh: "Weigh-in",
    remTrain: "Training",
    language: "Language",
    replayOnboarding: "Show onboarding again",
    signOut: "Sign out",
  },
  de: {
    tabs: { home: "Start", nutrition: "Ernährung", training: "Training", progress: "Fortschritt", notes: "Notizen" },
    greetingPrefix: "Guten Morgen",
    greetingDay: "Hallo",
    greetingEvening: "Guten Abend",
    kcalLeft: "übrig heute",
    lastWorkout: "Letztes Workout",
    currentWeight: "Aktuelles Gewicht",
    noWorkoutsYet: "Noch keine Workouts",
    noNoteToday: "Noch keine Notiz",
    firstWeightEntry: "Erster Eintrag",
    weeksLabel: "Wochen",
    notLoggedYet: "Noch nicht trainiert",
    avgSession: "Ø Sitzung",
    todaysNote: "Heutige Notiz",
    startWorkout: "Training starten",
    workoutTitle: "Dein Training",
    libraryCardSub: "Alle Übungen mit den Muskeln, die sie trainieren",
    startHeroTitle: "Training starten",
    startHeroResume: "Training fortsetzen",
    startHeroFree: "Du wählst die Übungen selbst",
    emptyWorkoutTitle: "Los geht's",
    protein: "Protein",
    carbs: "Kohlenhydrate",
    fat: "Fett",
    breakfast: "Frühstück",
    lunch: "Mittag",
    dinner: "Abend",
    snacks: "Snacks",
    add: "Hinzufügen",
    searchPlaceholder: "Lebensmittel suchen",
    searchWaking: "Der Server wacht auf. Die erste Suche kann bis zu einer Minute dauern …",
    searchMore: "Suche weitere Treffer …",
    searchShowingFor: "Ergebnisse für",
    barcodeManualPh: "Oder die Nummer unter dem Barcode eintippen",
    barcodeManualGo: "Suchen",
    workoutNothingToSave: "Noch nichts eingetragen. Beenden schließt das Workout ohne Speichern ab.",
    workoutLongTitle: "Läuft dein Workout noch?",
    workoutLongText: "Dein Workout läuft seit",
    workoutLongEnd: "Workout beenden",
    workoutLongKeep: "Ich trainiere noch",
    workoutLongBody: "Dein Workout läuft noch. Vergiss nicht, es zu beenden.",
    copyYesterday: "↺ Gestern",
    copyToToday: "→ Heute",
    copiedToast: "Zu heute hinzugefügt",
    recentTitle: "Zuletzt verwendet",
    restTitle: "Pause",
    wkSet: "Satz",
    myPlans: "Meine Pläne",
    planActive: "Aktiv",
    planDaysN: "{n} Tage",
    planDay1: "1 Tag",
    planDeleteAsk: "Diesen Plan löschen?",
    planEdit: "Bearbeiten",
    wkPrev: "Vorher",
    wkFinish: "Fertig",
    wkRemoveEx: "Übung entfernen",
    wkSuggestShort: "Heute",
    restOff: "Aus",
    restSkip: "Überspringen",
    restDone: "Pause vorbei. Nächster Satz!",
    lastTime: "Letztes Mal",
    restStart: "Pause starten",
    workoutPause: "Training pausieren",
    workoutResume: "Weiter",
    workoutPaused: "Workout pausiert",
    editAmount: "Menge ändern",
    saveAmount: "Speichern",
    quickAddTitle: "Kalorien direkt eintragen",
    quickAddName: "Name (optional)",
    quickAddDefault: "Schnell-Eintrag",
    chartTitle: "Kalorien",
    chartAvg: "Durchschnitt pro getracktem Tag",
    chartGoal: "Ziel",
    fiber: "Ballaststoffe",
    sugar: "Zucker",
    salt: "Salz",
    superset: "Superset",
    e1rm: "Geschätztes 1RM",
    chartProtein: "Ø Protein",
    backupShare: "In Dateien / iCloud sichern",
    backupDone: "Backup gespeichert",
    backupDueTitle: "Zeit für ein Backup",
    backupDueText: "Deine Daten liegen nur auf diesem Gerät. Sichere eine Kopie in Dateien oder iCloud.",
    diaryToday: "Heute",
    diaryYesterday: "Gestern",
    diaryNothing: "An diesem Tag wurde nichts eingetragen.",
    activePlan: "Aktiver Plan",
    newPlan: "Neuer Plan",
    pushPullLegs: "Push / Pull / Legs",
    day: "Tag",
    newPR: "Neuer Rekord",
    volume: "Volumen",
    exercises: "Übungen",
    exerciseSingular: "Übung",
    viewLibrary: "Übungsbibliothek",
    lastTime: "Letztes Mal",
    weightTrend: "Gewichtsverlauf",
    strengthCurve: "Kraft. Bankdrücken",
    photoCompare: "Fotovergleich",
    ranges: ["4W", "3M", "1J", "Alle"],
    filters: ["Alle", "Training", "Ernährung", "Stimmung"],
    journalEmpty: "Für diesen Filter noch nichts erfasst.",
    est1RM: "Gesch. 1RM",
    today: "Heute",
    // Onboarding
    obWelcomeTitle: "Willkommen bei ASFIT",
    obWelcomeSub: "Dein Training. Deine Zahlen. Dein Fortschritt.",
    obStart: "Los geht's",
    obLegalPre: "Mit „{b}“ akzeptierst du die",
    obLegalTerms: "Nutzungsbedingungen",
    obLegalAnd: "und die",
    authConsentPre: "Mit dem Erstellen des Kontos bestätigst du, dass du mindestens 16 bist, und akzeptierst die",
    authConsentPost: ".",
    obLegalPrivacy: "Datenschutzerklärung",
    obMedical: "ASFIT ersetzt keine ärztliche Beratung. Sprich vor Beginn eines Trainings- oder Ernährungsprogramms mit einem Arzt, besonders bei gesundheitlichen Einschränkungen.",
    obTooYoung: "ASFIT ist für Personen ab 16 Jahren.",
    obGenderTitle: "Was ist dein Geschlecht?",
    obGenderSub: "Wir benötigen dein Geschlecht, um dein tägliches Kalorienziel genau zu berechnen.",
    obGenderFemale: "Weiblich",
    obGenderMale: "Männlich",
    obGenderDiverse: "Divers",
    obGoalTitle: "Was ist dein Ziel?",
    obGoalSub: "Das legt dein Start-Kalorienziel fest. Du kannst es jederzeit ändern.",
    obGoalCut: "Abnehmen",
    obGoalCutSub: "Kaloriendefizit, Kraft erhalten",
    obGoalMaintain: "Gewicht halten",
    obGoalMaintainSub: "Gewicht stabil, Gewohnheiten aufbauen",
    obGoalGain: "Zunehmen",
    obGoalGainSub: "Kalorienüberschuss, langsam aufbauen",
    obGoalBulk: "Muskeln aufbauen",
    obGoalBulkSub: "Kalorienüberschuss, Fokus auf Volumen",
    obGoalOther: "Etwas anderes",
    obGoalOtherSub: "Noch nicht sicher. Finden wir gemeinsam heraus",
    obReasonTitle: "Warum möchtest du dieses Ziel erreichen?",
    obReasonConfidence: "Für mein Selbstbewusstsein",
    obReasonHealth: "Für meine Gesundheit",
    obReasonFitness: "Für meine Fitness",
    obReasonEvent: "Für einen speziellen Anlass",
    obReasonBurn: "Um mehr Kalorien zu verbrennen",
    obReasonOther: "Aus einem anderen Grund",
    obSkip: "Überspringen",
    obMoreTitle: "Was möchtest du darüber hinaus erreichen?",
    obMoreEating: "Mein Essverhalten verbessern",
    obMoreCook: "Lernen, gesund zu kochen",
    obMoreImmune: "Mein Immunsystem stärken",
    obMoreSleep: "Besser schlafen und mehr Energie haben",
    obMoreFeel: "Mich in meinem Körper wohlfühlen",
    obMoreOther: "Etwas anderes",
    obExperienceTitle: "Hast du das schon einmal versucht?",
    obExperienceNotReached: "Ja, aber ich habe mein Ziel noch nicht erreicht.",
    obExperienceFailed: "Ich habe es versucht, aber leider ohne Erfolg.",
    obExperienceCouldntKeep: "Ja, aber ich konnte das Ergebnis nicht halten.",
    obExperienceNever: "Ich habe es noch nie versucht.",
    obStatsTitle: "Ein paar Zahlen",
    obStatsSub: "Damit berechnen wir deine Tagesziele.",
    obStatsRange: "Bitte prüfe die Werte: Gewicht und Ziel 30–300 kg, Größe 100–250 cm.",
    obRestore: "Schon mal ASFIT genutzt? Backup wiederherstellen",
    libDemoLoading: "Demo wird geladen…",
    libDemoFailed: "Demo konnte nicht geladen werden. Prüfe deine Verbindung und öffne die Übung erneut.",
    obNameLabel: "Dein Name",
    obNamePlaceholder: "",
    obWeight: "Aktuelles Gewicht (kg)",
    obHeight: "Größe (cm)",
    obTarget: "Zielgewicht (kg)",
    obVisionTitle: "Eine kurze Reflexion",
    obVisionSub: "Optional, aber Aufschreiben hilft beim Dranbleiben.",
    obVision3Months: "Wie siehst du dich in 3 Monaten?",
    obVision3MonthsPlaceholder: "",
    obVisionWhy: "Warum ist dir das wichtig?",
    obVisionWhyPlaceholder: "",
    obConfirmTitle: "Alles bereit",
    obConfirmSub: "Dein persönliches Tagesziel:",
    obYourVision: "Deine Vision",
    obFinish: "ASFIT öffnen",
    back: "Zurück",
    next: "Weiter",
    // Workout flow
    setOf: "Satz",
    reps: "Wdh.",
    weight: "Gewicht (kg)",
    completeSet: "Satz abschließen",
    nextExercise: "Nächste Übung",
    finishWorkout: "Training beenden",
    resting: "Pause",
    skipRest: "Pause überspringen",
    workoutDone: "Workout abgeschlossen",
    duration: "Dauer",
    newRecords: "Neue Rekorde",
    done: "Fertig",
    // Food flow
    foodSearchTitle: "Essen hinzufügen",
    scanBarcode: "Barcode scannen",
    addedToast: "Hinzugefügt",
    barcodeTitle: "Barcode scannen",
    barcodeHint: "Barcode im Rahmen ausrichten",
    foundProduct: "Produkt gefunden",
    addItem: "Hinzufügen",
    per100g: "pro 100 g",
    amount: "Menge",
    freeWorkout: "Freies Workout",
    freeWorkoutSub: "Wähle deine Übungen und trage dein Gewicht selbst ein.",
    yourExercises: "Deine Übungen",
    noExercisesYet: "Noch keine Übungen. Starte ein Workout.",
    bestLabel: "Bestwert",
    addSet: "Satz hinzufügen",
    trainRepeatLast: "Letztes Training wiederholen",
    foodFrequent: "Häufig gegessen",
    intakeSitesTitle: "Injektionsstellen",
    intakeSitesSub: "Letzte 90 Tage · ★ = nächster Vorschlag",
    intakeCycleTitle: "Zyklus-Planer",
    intakeCycleStart: "Beginn",
    intakeCycleWeeks: "Dauer (Wochen)",
    intakeCycleWeek: "Woche {a} von {b}",
    intakeCycleEnds: "endet am {d}",
    intakeCycleDone: "Zyklus abgeschlossen",
    bloodTitle: "Blutwerte",
    bloodName: "Wert (z. B. Vitamin D)",
    bloodValue: "Wert",
    bloodUnit: "Einheit",
    bloodAdd: "Eintragen",
    bloodEmpty: "Noch keine Blutwerte. Trag Laborergebnisse ein, um sie im Verlauf zu sehen.",
    premiumLockHint: "ASFIT-Premium-Funktion",
    premiumUnlock: "Freischalten",
    proteinLeft: "Noch {n} g Protein bis zum Ziel",
    premiumPopular: "Beliebteste Wahl",
    aiLimitTitle: "Wochen-Limit erreicht",
    aiLimitBody: "Deine kostenlosen KI-Anfragen dieser Woche sind aufgebraucht ({a} von {b}). ASFIT Premium enthält ein Monatskontingent (60 Coach-Fragen, 40 Foto-Scans), dazu gibt es Zusatzpakete.",
    aiLimitCta: "Premium entdecken",
    aiLimitLater: "Später vielleicht",
    aiQuotaTitle: "Monats-Kontingent aufgebraucht",
    aiQuotaBody: "{k}: {a} von {b} inklusiven in diesem Monat sind genutzt. Weiter geht es mit einem KI-Paket für CHF {p}, oder nächsten Monat.",
    aiQuotaCta: "KI-Paket holen",
    aiQuotaCardTitle: "KI-Kontingent diesen Monat",
    aiQuotaCardSub: "Im Premium-Abo inklusive. Darüber hinaus bringt ein KI-Paket Guthaben, das 60 Tage gültig bleibt.",
    aiQuotaCredits: "+{n} Guthaben",
    aiKindCoach: "Coach-Fragen",
    aiKindPhoto: "Foto-Scans",
    aiKindRecipe: "KI-Rezepte & Importe",
    aiKindPlan: "Wochenpläne",
    aiKindPotential: "Potenzial-Vorschauen",
    aiPackBuy: "KI-Paket kaufen · CHF {p}",
    aiPackIncludes: "Ein Paket: {list}. {d} Tage gültig, wird nach dem Monatskontingent verbraucht.",
    aiPackUnavailable: "Der Kauf ist in dieser Version noch nicht möglich.",
    aiPackErr: "Der Kauf konnte nicht abgeschlossen werden. Bitte noch einmal versuchen.",
    aiFreeLeft: "{n} kostenlos diese Woche",
    weekSummaryTitle: "Diese Woche",
    exReplace: "Übung ersetzen",
    emptyWorkout: "Füge deine erste Übung hinzu.",
    discardWorkout: "Training verwerfen",
    workoutRunning: "Workout läuft",
    resumeWorkout: "Fortsetzen",
    addExerciseBtn: "Übung hinzufügen",
    saveWeight: "Speichern",
    weightInputPlaceholder: "Gewicht in kg",
    weightRangeHint: "Bitte gib ein Gewicht zwischen 30 und 300 kg ein.",
    needMoreWeights: "Trage regelmäßig dein Gewicht ein, um den Verlauf zu sehen.",
    exerciseProgress: "Übungs-Fortschritt",
    exerciseProgressHint: "Trage diese Übung in mindestens zwei Workouts ein.",
    noProgressYet: "Beende ein Workout, dann siehst du hier deinen Fortschritt.",
    muscleGlutes: "Gesäß",
    muscleCardio: "Cardio",
    muscleFull: "Ganzkörper",
    waterTitle: "Wasser",
    waterGoalLabel: "Ziel",
    waterAddGlass: "+ 250 ml",
    waterUndo: "Zurück",
    waterCustomPh: "Menge in ml",
    waterAddBtn: "Hinzufügen",
    waterGoalPh: "Tagesziel in ml",
    waterSave: "Speichern",
    searchRetry: "Tippen zum Wiederholen",
    assistantTitle: "ASFIT-Coach",
    updateAvail: "Neue Version verfügbar",
    updateNow: "Aktualisieren",
    optOn: "An",
    lightTitle: "Lebensmittel-Ampel",
    lightSetting: "Lebensmittel-Ampel",
    lightHint: "Nach Energiedichte pro 100 g: grün unter 100 kcal, gelb bis 240, orange darüber. Sagt nichts über gesund oder ungesund.",
    light_green: "leicht",
    light_yellow: "mittel",
    light_orange: "energiedicht",
    quickTitle: "Kurz-Workouts",
    quick_seven: "7-Minuten-Kreis",
    quick_hiit: "HIIT-Intervalle",
    quick_core: "Bauch-Express",
    quick_legs: "Beine & Po",
    quickSub: "{n} Übungen · {m} Min.",
    quickNoGear: "Ohne Geräte",
    quickChair: "Du brauchst einen Stuhl",
    quickRounds: "{n} Runden",
    quickIntro: "Geführt mit Zeitmesser und Signaltönen: zwei helle Töne = nächste Übung, ein tiefer Ton = Pause. Wärm dich kurz auf und hör auf, wenn etwas wehtut.",
    quickVoice: "Signaltöne",
    quickStart: "Los geht's",
    quickReady: "Mach dich bereit",
    quickMove: "Übung {n} von {m}",
    quickRest: "Pause",
    quickNext: "Als Nächstes: {name}",
    quickThen: "Danach: {name}",
    quickPause: "Anhalten",
    quickResume: "Weiter",
    quickSkip: "Überspringen",
    quickStop: "Beenden",
    quickDone: "Geschafft!",
    quickDonePartial: "Früher beendet",
    quickStats: "{time} · etwa {kcal} kcal",
    quickLog: "Eintragen",
    quickAgain: "Nochmal",
    quickDiscard: "Verwerfen",
    quickLogged: "Workout eingetragen",
    quickSayReady: "Mach dich bereit. Zuerst: {name}",
    quickSayWork: "{name}. Los!",
    quickSayRest: "Pause. Als Nächstes: {name}",
    quickSayHalf: "Halbzeit",
    quickSayDone: "Geschafft. Gut gemacht!",
    fastAlarmTitle: "Alarm",
    fastAlarmEnd: "Am Ende des Fastens",
    fastAlarmSoon: "1 Stunde vorher",
    fastAlarmNative: "Du bekommst die Mitteilung auch bei geschlossener App.",
    fastAlarmWeb: "Im Browser und als iPhone-App klingelt es nur, solange ASFIT offen ist. Für einen Alarm bei geschlossener App speicherst du ihn im Kalender.",
    fastIcs: "Alarm im Kalender speichern",
    fastNotifEndTitle: "Fasten geschafft ✓",
    fastNotifEndBody: "{a}:{b} sind um. Du kannst jetzt essen.",
    fastNotifSoonTitle: "Gleich geschafft",
    fastNotifSoonBody: "In 1 Stunde ist dein Fasten ({a}:{b}) vorbei.",
    fastBannerEnd: "Fasten geschafft. Du kannst jetzt essen",
    fastBannerSoon: "In 1 Stunde ist dein Fasten vorbei",
    fastBannerOpen: "Öffnen",
    fastBannerClose: "Schließen",
    countryRow: "Land & Lebensmittel-Datenbank",
    countryNone2: "Nicht gewählt",
    countryTitle: "Wähle deine Datenbank",
    countryHint: "Lebensmittel können sich von Region zu Region unterscheiden. Bitte wähle das Land aus, in dem du einkaufst, um die besten Suchergebnisse zu erhalten.",
    countrySearch: "Land suchen",
    countrySuggested: "Vorgeschlagene Länder",
    countryAll: "Alle Länder",
    countryNone: "Kein Land gefunden",
    countryDb: "Datenbank: {c}",
    countryHeader: "Land & Datenbank",
    seasonLook: "Jahreszeiten-Look",
    seasonAuto: "Automatisch",
    seasonOff: "Aus",
    seasonHint: "Passt sich dem Datum von selbst an: Halloween, Weihnachten, Neujahr, Valentinstag, Ostern und die vier Jahreszeiten. Leichte Animationen, bei \"Bewegung reduzieren\" im Handy ausgeschaltet.",
    season_halloween: "Happy Halloween",
    season_christmas: "Frohe Weihnachten",
    season_newyear: "Frohes neues Jahr",
    season_winter: "Winterzeit",
    season_valentine: "Valentinstag",
    season_spring: "Frühlingszeit",
    season_easter: "Frohe Ostern",
    season_summer: "Sommerzeit",
    season_autumn: "Goldener Herbst",
    suggestToday: "Vorschlag für heute",
    suggest_up: "letztes Mal alles geschafft: Gewicht erhöhen",
    suggest_reps: "gleiches Gewicht, eine Wiederholung mehr",
    suggest_hold: "Gewicht halten, Wiederholungen aufbauen",
    suggest_deload: "3 Sessions ohne Fortschritt. Eine leichtere Woche (~−10 %) und du kommst stärker zurück",
    checkinTitle: "Kurzer Check: Wie war dieses Workout?",
    checkinEasy: "Zu leicht",
    checkinRight: "Genau richtig",
    checkinHard: "Zu schwer",
    checkinThanksEasy: "Alles klar. Deine Vorschläge starten ab jetzt eine Stufe schwerer.",
    checkinThanksRight: "Perfekt. Wir bauen auf diesem Niveau weiter auf.",
    checkinThanksHard: "Gut zu wissen. Wir nehmen eine Gewichtsstufe raus. Sauber schlägt schwer.",
    firstGainTitle: "Erster Kraftzuwachs! 💪",
    firstGainMsg: "Du hast schon mehr bewegt als beim letzten Mal. Genau so sieht Fortschritt aus. Bleib dran.",
    shareAsImage: "Als Bild teilen",
    wrShareTracked: "Getrackte Tage",
    varietyHint: "Die machst du seit Wochen. Lust auf Abwechslung? Probier:",
    suggestBody: "eine Wiederholung mehr als dein schwächster Satz",
    suggestUse: "übernehmen",
    toolMealplan: "Wochenplan",
    mealplanTitle: "Wochenplan",
    mpIntro: "Die KI erstellt dir einen Essensplan, der zu deinen Tageszielen passt, mit fertiger Einkaufsliste.",
    mpYourTargets: "Deine Tagesziele",
    mpDays: "Wie viele Tage?",
    mpDaysN: "{n} Tage",
    mpDaysWord: "Tage",
    mpMeals: "Mahlzeiten pro Tag",
    mpMeals3: "3 Mahlzeiten",
    mpMeals4: "3 + Snack",
    mpMeals5: "3 + 2 Snacks",
    mpDiet: "Ernährungsweise",
    mpDiet_none: "Alles",
    mpDiet_vegetarian: "Vegetarisch",
    mpDiet_vegan: "Vegan",
    mpDiet_pescatarian: "Pescetarisch",
    mpDislikes: "Das mag ich nicht oder darf ich nicht essen",
    mpDislikesPh: "z. B. Pilze, Nüsse, Laktose",
    mpGo: "Plan erstellen",
    mpBusyShort: "Wird erstellt …",
    mpBusy: "Dein Plan wird erstellt … das kann bis zu 2 Minuten dauern.",
    mpErr: "Das hat nicht geklappt. Bitte versuch es nochmal.",
    mpLimit: "Du hast heute schon mehrere Pläne erstellt. Versuch es morgen wieder.",
    mpOff: "Diese Funktion ist auf dem Server noch nicht eingerichtet.",
    mpTarget: "Ziel {k} kcal",
    mpTabPlan: "Plan",
    mpTabShop: "Einkaufsliste",
    mpAdd: "Ins Tagebuch",
    mpAdded: "Eingetragen",
    mpAddDay: "Ganzen Tag eintragen",
    mpIngredients: "Zutaten",
    mpRedo: "Neu erstellen",
    mpDayTotal: "Tagessumme",
    mpShopShare: "Liste teilen",
    mpShopCopied: "Liste kopiert",
    mpShopReset: "Zurücksetzen",
    mpNote: "Alle Werte sind Schätzungen. Die KI ersetzt keine Ernährungsberatung; bei Allergien oder Krankheiten bitte eine Fachperson fragen.",
    mpTruncated: "Der Plan wurde gekürzt, weil die Antwort zu lang war.",
    tplTitle: "Mit einer Vorlage starten",
    tplOr: "Oder baue deinen Plan selbst:",
    tplHint: "Neu hier? Wähle einen fertigen Plan →",
    csvTitle: "Deine Daten als Tabelle (CSV) für Excel",
    csvFood: "Ernährung",
    csvBody: "Körper",
    csvWorkouts: "Training",
    csvDone: "{n} Zeilen exportiert",
    csvEmpty: "Noch keine Daten zum Exportieren",
    exMetricWeight: "Gewicht",
    exMetricOrm: "1RM (geschätzt)",
    exMetricVolume: "Volumen",
    wrTitle: "Dein Wochen-Check-in",
    wrAvgKcal: "Ø kcal",
    wrAvgProtein: "Ø Eiweiß",
    wrWorkouts: "Trainings",
    wrWeightWeek: "kg / Woche",
    wr_ok_cut: "Du liegst gut im Plan: Essen und Gewicht passen zu deinem Ziel. Weiter so, nichts ändern.",
    wr_ok_gain: "Du liegst gut im Plan: Essen und Gewicht passen zu deinem Ziel. Weiter so, nichts ändern.",
    wr_ok_keep: "Dein Gewicht ist stabil und dein Essen passt zum Ziel. Weiter so.",
    wr_lower_cut: "Dein Gewicht bewegt sich kaum ({w} kg pro Woche). Wenn du dranbleibst, senke dein Tagesziel um {n} kcal und schau in einer Woche wieder.",
    wr_raise_cut: "Du nimmst mit {w} kg pro Woche schneller ab als empfohlen. Erhöhe dein Ziel um {n} kcal, das schont Muskeln und Energie.",
    wr_raise_gain: "Dein Gewicht steigt kaum. Erhöhe dein Tagesziel um {n} kcal.",
    wr_lower_gain: "Du nimmst mit {w} kg pro Woche schneller zu als nötig, vermutlich auch mehr Fett. Senke dein Ziel um {n} kcal.",
    wr_raise_keep: "Dein Gewicht sinkt um {w} kg pro Woche, obwohl du es halten willst. Erhöhe dein Ziel um {n} kcal.",
    wr_lower_keep: "Dein Gewicht steigt um {w} kg pro Woche, obwohl du es halten willst. Senke dein Ziel um {n} kcal.",
    wr_adherence: "Du hast im Schnitt {a} kcal pro Tag gegessen, dein Ziel ist {g}. Triff erst das Ziel, dann kann die App beurteilen, wie dein Körper reagiert.",
    wr_needData: "Für den Wochen-Check-in brauche ich mindestens 4 getrackte Tage in der letzten Woche.",
    wr_needWeight: "Wiege dich mindestens zweimal innerhalb von zwei Wochen (eine Woche Abstand), dann kann ich dein Ziel prüfen.",
    wr_floor: "Dein Tagesziel ist schon niedrig. Senke es nicht weiter; sprich bei Unsicherheit mit einer Fachperson.",
    wrApply: "Ziel anpassen ({n} kcal)",
    wrKeep: "Passt so",
    wrGotIt: "Verstanden",
    wrApplied: "Tagesziel angepasst",
    measuresTitle: "Körpermaße",
    measure_waist: "Taille",
    measure_chest: "Brust",
    measure_hips: "Hüfte",
    measure_arm: "Oberarm",
    measure_thigh: "Oberschenkel",
    measure_fat: "Körperfett",
    measuresPh: "Wert",
    measuresNeedMore: "Trag mindestens zwei Werte ein, dann siehst du den Verlauf.",
    measuresSince: "seit dem ersten Eintrag",
    toolFast: "Fasten",
    fastTitle: "Fasten",
    fastPlanText: "{a} h fasten, {b} h essen",
    fastStart: "Fasten starten",
    fastStop: "Fasten beenden",
    fastAgo: "Wie lange ist der Start her?",
    fastNow: "jetzt",
    fastLeft: "noch",
    fastReached: "Ziel erreicht",
    fastEatNow: "du darfst essen",
    fastSince: "Du fastest seit {t}",
    fastEndsAt: "Ziel um {t} Uhr",
    fastHistory: "Letzte Fastenzeiten",
    fastEmpty: "Noch keine Fastenzeiten.",
    fastRate: "{a} von {b} in den letzten 7 Tagen erreicht",
    fastNote: "Nicht ohne ärztlichen Rat in der Schwangerschaft, bei Essstörung, Untergewicht oder mit Diabetes-Medikamenten.",
    fastHomeLeft: "noch {t} h",
    fastHomeReached: "Ziel erreicht, du darfst essen",
    potTitle: "Dein Potenzial",
    potSubNoImage: "Schreib, was du in {n} Monaten erreichen willst. ASFIT rechnet dir ehrlich aus, was dabei realistisch ist: Gewicht, Körperfett und was sich sichtbar verändert, wenn du dranbleibst.",
    potPrivacyNoImage: "Dafür gehen dein Ziel und deine Eckdaten (Gewicht, Größe, Alter) an den KI-Dienst. Ein Foto brauchst du nicht.",
    potSub: "Lade ein Foto von dir hoch (am besten ganzer Körper, Sportkleidung, gutes Licht). ASFIT zeigt dir ein Beispielbild, wie du in {n} Monaten aussehen könntest, wenn du dranbleibst.",
    potSettingsLabel: "Mein Ziel als Bild",
    potPhoto: "Foto aufnehmen",
    potGallery: "Aus Galerie wählen",
    potChange: "Foto ändern",
    potPhotoOk: "Foto bereit",
    potMonths: "In wie vielen Monaten?",
    potMonth1: "1 Monat",
    potMonthsN: "{n} Monate",
    potGoalLabel: "Was willst du erreichen?",
    potGoalPh: "z. B. 5 kg abnehmen, breitere Schultern, flacherer Bauch",
    potConsent: "Ich bin mindestens 18 Jahre alt. Mein Foto wird nur für dieses Bild an einen KI-Dienst gesendet und dort nicht gespeichert (nur eine kleine Kopie bleibt auf deinem Handy).",
    potGo: "Mein Potenzial zeigen",
    potBusyShort: "Wird erstellt …",
    potBusy: "Dein Bild wird erstellt … das kann bis zu einer Minute dauern.",
    potNeedPhoto: "Bitte wähle zuerst ein Foto.",
    potNeedGoal: "Schreib kurz, was du erreichen willst.",
    potNeedConsent: "Bitte bestätige den Hinweis unten.",
    potAdultOnly: "Diese Funktion gibt es erst ab 18 Jahren.",
    potErr: "Das hat nicht geklappt. Bitte versuch es nochmal.",
    potLimit: "Du hast heute schon mehrere Bilder erstellt. Versuch es morgen wieder.",
    potOff: "Diese Funktion ist auf dem Server noch nicht eingerichtet.",
    potResultTitle: "So könntest du in {n} Monaten aussehen",
    potBefore: "Heute",
    potAfter: "In {n} Monaten",
    potNoImage: "Das Beispielbild ist auf diesem Server noch nicht eingeschaltet. Hier ist deine Prognose:",
    potImageFailed: "Das Beispielbild konnte diesmal nicht erstellt werden. Hier ist deine Prognose:",
    potWeight: "Gewicht",
    potFat: "Körperfett",
    potFatUnit: "%-Punkte",
    potMuscle: "Muskeln",
    potMuscle_none: "kaum Veränderung",
    potMuscle_slight: "etwas mehr Muskeln",
    potMuscle_moderate: "spürbar mehr Muskeln",
    potAdjusted: "Realistischerer Vorschlag",
    potDisclaimer: "Beispielbild aus einer KI-Simulation, kein Versprechen. Was wirklich passiert, hängt von Training, Ernährung, Schlaf und Veranlagung ab.",
    potHealth: "Wenn dich dein Körperbild belastet, sprich mit einer Vertrauensperson oder einer Fachperson.",
    potRedo: "Neu erstellen",
    potHomeTitle: "Dein Ziel in {n} Monaten",
    setGroupMine: "Mein ASFIT",
    setGroupFeatures: "Funktionen",
    setHeightLabel: "Größe",
    setWeightLabel: "Gewicht",
    setDayLabel: "Tag",
    secActivity: "Aktivität",
    secOverview: "Überblick",
    secMore: "Mehr",
    qaFood: "Essen",
    qaTrain: "Training",
    qaWeigh: "Wiegen",
    qaCoach: "Coach",
    waterCustomLink: "Eigene Menge",
    toolRecipes: "Rezepte",
    toolImport: "Rezept aus Link",
    toolPantry: "Speisekammer",
    toolFastFood: "Unterwegs essen",
    toolMyMeals: "Meine Gerichte",
    toolIntake: "Einnahme-Tagebuch",
    toolCheat: "Cheat Day",
    ofKcal: "von {n} kcal",
    kcalLeftN: "{n} übrig",
    kcalOverN: "{n} drüber",
    assistantEntry: "Coach fragen",
    assistantHello: "Hallo! Ich bin dein ASFIT-Coach. Frag mich zu Training, Ernährung oder zur Bedienung der App.",
    assistantHelloData: "Hallo {name}! Ich bin dein ASFIT-Coach und kenne dein Ziel und deine Zahlen, deshalb sind meine Antworten persönlich. Was möchtest du wissen?",
    assistantDataTitle: "Meine Daten nutzen",
    assistantDataOn: "Der Coach kennt dein Ziel, Gewicht, das heutige Essen und dein Training. Diese Zahlen gehen zusammen mit deiner Frage an den KI-Dienst, sonst nichts.",
    assistantDataOff: "Der Coach antwortet allgemein und sieht keine deiner Daten.",
    assistantChips: ["Wie komme ich heute auf mein Eiweissziel?", "Passt mein Training zu meinem Ziel?", "Warum stagniert mein Gewicht?", "Was esse ich vor dem Training?"],
    assistantChipsPlain: ["Wie baue ich Muskeln auf?", "Wie viele Mahlzeiten pro Tag sind sinnvoll?", "Wie funktioniert die App?"],
    assistantPlaceholder: "Deine Frage …",
    assistantThinking: "Denke nach …",
    assistantError: "Da ist etwas schiefgelaufen. Bitte versuch es nochmal.",
    assistantNotConfigured: "Der Assistent ist noch nicht eingerichtet (API-Schlüssel auf dem Server fehlt).",
    obBirthTitle: "Wann ist dein Geburtstag?",
    obBirthSub: "Wir benötigen dein Alter, um dein tägliches Kalorienziel genau zu berechnen.",
    obDay: "Tag",
    obMonth: "Monat",
    obYear: "Jahr",
    months: ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"],
    obTargetDateTitle: "Bis wann möchtest du dein Ziel erreichen?",
    obTargetDateSub: "Mit dem Datum berechnen wir ein realistisches tägliches Kalorienziel.",
    obPerWeek: "pro Woche",
    obAmbitious: "Das ist sehr ehrgeizig. Mit mehr Zeit hältst du es leichter durch.",
    obAiScanTitle: "Überall genau tracken mit unserer KI",
    obAiScanSub: "Mach schnell ein Foto, um Gerichte im Restaurant oder vom Lieferdienst zu erfassen. Egal, ob du kochst oder unterwegs bist.",
    obAiScan2Title: "Gute Wahl! Du bist auf der Überholspur.",
    obAiScan2Sub: "Mit KI bekommst du sofort Nährwertinfos. So bleibst du leichter auf Kurs und siehst Ergebnisse.",
    obStepsTitle: "Wie viele Schritte am Tag?",
    obStepsSub: "Ein Tagesziel für Schritte, zusätzlich zum Training. Du kannst das jederzeit in den Einstellungen ändern.",
    obStepsSkip: "Später festlegen",
    stepsTitle: "Schritte",
    stepsBurned: "verbrannt",
    stepsConnect: "Mit Health Connect verbinden",
    stepsUnavailable: "Health Connect ist auf diesem Gerät nicht verfügbar. Trage deine Schritte manuell ein.",
    stepsManualPlaceholder: "Schritte heute",
    stepsSave: "Speichern",
    stepsGoalEdit: "Schritteziel festlegen",
    eatenLabel: "Gegessen",
    burnedLabel: "Verbrannt",
    goalLabel: "Ziel",
    photoScanBtn: "Essen per KI-Foto scannen",
    photoTitle: "KI-Foto-Scan",
    photoHint: "Mach ein Foto von deiner Mahlzeit. Die KI schätzt Kalorien und Makros.",
    photoTake: "Foto aufnehmen",
    photoWaking: "Der Server wacht gerade auf. Beim ersten Mal kann das bis zu einer Minute dauern …",
    photoEditHint: "Tippe auf die Mengen, um sie anzupassen",
    photoDishName: "Name",
    photoRemoveItem: "Entfernen",
    photoAnalyzing: "Mahlzeit wird analysiert …",
    photoNoFood: "Kein Essen erkannt. Versuch ein anderes Foto.",
    photoEstimate: "KI-Schätzung. Kann abweichen, bitte vor dem Loggen prüfen.",
    photoAgain: "Nochmal",
    photoNotConfigured: "Der KI-Foto-Scan ist noch nicht eingerichtet (API-Schlüssel auf dem Server fehlt).",
    minutesLabel: "Minuten",
    cardioHint: "Cardio: Dauer eintragen",
    kcalBurnedLabel: "kcal verbrannt",
    settingsTitle: "Einstellungen",
    photoGallery: "Aus Galerie wählen",
    recipeAskTitle: "Unsicher bei Mengen? Frag die KI",
    recipeAskHello: "Frag mich alles zu diesem Rezept. Wie viel Milch, Alternativen, Portionsgrößen …",
    exerciseBest: "Bestwert",
    exerciseHistory: "Deine Einträge",
    exerciseLogTitle: "Eintrag speichern",
    exerciseSaved: "Gespeichert",
    noHistory: "Noch keine Einträge",
    settingsPrivacy: "Datenschutz",
    settingsSupport: "KI-Coach fragen",
    privacyTitle: "Datenschutz",
    privacySections: [{"h":"Deine Eingaben","p":"Profil, Mahlzeiten, Workouts, Gewicht, Körpermaße, Notizen, Einnahme-Tagebuch, Fotos und Einstellungen liegen auf deinem Gerät. Meldest du dich mit einem Konto an, werden sie zusätzlich deinem Konto zugeordnet auf unserem Server gesichert (verschlüsselt übertragen), damit sie beim Anmelden auf einem neuen Handy wieder da sind; ohne Konto wird nichts hochgeladen. Es gibt keine Werbung."},{"h":"Lebensmittelsuche und Barcode","p":"Suchbegriffe, Barcodes und (wenn du eins wählst oder die App es aus Zeitzone und Sprache erkennt) dein Land werden über unseren Server an USDA FoodData Central und Open Food Facts weitergeleitet, damit Produkte aus deinem Land zuerst kommen. Das Land geht auch an die KI-Funktionen (Coach, Rezepte, Wochenplan), damit die Vorschläge zu deinem Einkauf passen."},{"h":"KI-Funktionen","p":"Foto-Scan, Coach, Rezepte, Rezept-Import, Wochenplan und Potenzial-Prognose laufen über unseren Server zu einem KI-Dienst (Anthropic, USA). Gesendet wird nur, was du dafür eingibst: beim Foto-Scan das verkleinerte Foto, beim Coach deine Frage und (wenn der Schalter in den Einstellungen an ist) eine Zusammenfassung deiner Daten, beim Wochenplan deine Kalorienziele, Ernährungsform und Abneigungen, bei der Prognose dein Ziel, der Zeitraum, Körperwerte und optional dein Foto. Hat der Betreiber einen Bilddienst eingerichtet (OpenAI oder Google), geht dein Foto für das Beispielbild auch dorthin. Unser Server speichert nichts davon."},{"h":"Gesundheitsdaten","p":"Auf Wunsch liest ASFIT Schritte, Gewicht und Workouts der letzten Tage aus Health Connect. Die Werte bleiben auf deinem Gerät. Du kannst den Zugriff jederzeit in Health Connect widerrufen."},{"h":"Teilen","p":"Beim Teilen per Link oder Code steckt der Inhalt im Link selbst. Er wird nicht auf unserem Server gespeichert; wer den Link hat, kann ihn lesen."},{"h":"Server","p":"Unser Server merkt sich kurz deine IP-Adresse, um Missbrauch zu verhindern (Anfragen pro Minute und Tag). Es gibt keine Tracker. Die Übungsfotos lädt die App von jsDelivr (ein Auslieferungsnetz für Open-Source-Dateien); dabei sieht jsDelivr deine IP-Adresse."}],
    recordsTitle: "Rekorde",
    recordsCardSub: "Deine höchsten Leistungen. Nimm die Herausforderung an",
    historyTitle: "Verlauf",
    weekScheduleTitle: "Wochenplan",
    weekScheduleSub: "Wähle für jeden Wochentag, was du trainierst. Oder Pause.",
    weekRest: "Pause",
    trainHistAll: "Alle anzeigen",
    setsLabel: "Sätze",
    setSingular: "Satz",
    streakCelebrateTitle: "Tage in Folge!",
    streakMsg3: "Drei Tage am Stück. Der Anfang einer Gewohnheit.",
    streakMsg7: "Eine ganze Woche! Das ist jetzt eine echte Gewohnheit.",
    streakMsg14: "Zwei Wochen ohne Lücke. Stark.",
    streakMsg30: "30 Tage! Das gehört jetzt zu deinem Leben.",
    streakMsg60: "60 Tage. Da kommen die meisten nie hin.",
    streakMsg100: "100 Tage. Legendär.",
    streakBadges: "Meilensteine",
    streakLeft: "Tage noch",
    streakReached: "Erreicht",
    historyCardSub: "Kalender & Serie. Sieh, was du getrackt hast",
    streakDaysLabel: "Tage in Folge",
    streakBest: "Beste Serie",
    streakThisMonth: "Diesen Monat",
    streakNone: "Trage heute eine Mahlzeit ein, um deine Serie zu starten",
    streakWeak: "Sprout ist erschöpft – trag heute etwas ein, dann wird er wieder stark",
    streakLostTitle: "Serie pausiert. Weiter geht's",
    streakLostMsg: "{n} Tage am Stück. Das zählt, und das nimmt dir niemand. Ein verpasster Tag pro Woche ist automatisch abgedeckt; diesmal war es etwas mehr. Halb so wild: Trag heute etwas ein und du bist wieder dabei.",
    streakFreezeInfo: "Ein Ruhetag wurde überbrückt. Deine Serie läuft weiter.",
    streakLostCta: "Heute neu starten",
    streakLostLater: "Später",
    streakKeep: "Trage heute etwas ein, damit deine Serie weiterläuft",
    legendTracked: "Getrackt",
    legendMissed: "Verpasst",
    dayNothing: "An diesem Tag wurde nichts getrackt.",
    dayNotYet: "Dieser Tag liegt noch in der Zukunft.",
    dayWorkouts: "Workouts",
    dayWater: "Wasser",
    daySteps: "Schritte",
    dayTotal: "Gesamt",
    dayToday: "Heute",
    daysUnit: "Tage",
    dayUnit1: "Tag",
    recordsAuto: "Deine Bestleistungen",
    recordsCustom: "Meine Herausforderungen",
    recordsAdd: "Neue Herausforderung",
    recordName: "Name",
    recordValue: "Ergebnis",
    recordUnit: "Einheit (kg, km, min …)",
    recordLower: "Weniger ist besser (Zeit)",
    recordHigher: "Mehr ist besser",
    recordReward: "Meine Belohnung (optional)",
    recordCreate: "Herausforderung anlegen",
    recordNewValue: "Neues Ergebnis",
    recordsEmpty: "Noch keine Rekorde. Trainiere oder lege eine Herausforderung an.",
    celebrateTitle: "Neuer Rekord!",
    celebrateSub: "Du hast deine Bestleistung geknackt. Stark!",
    celebrateReward: "Deine Belohnung",
    celebrateClose: "Mega!",
    exerciseMaxReps: "Meiste Wdh.",
    exerciseChart: "Fortschritt",
    cardioLongest: "Längste",
    motivationTitle: "Diesmal nicht. Bleib dran!",
    motivationClose: "Ich komme stärker zurück",
    motivations: ["Heute kein neuer Rekord, aber du warst da. Das zählt mehr als perfekt.","Plateaus gehören dazu. Schlaf, Essen und Geduld holen dich raus.","Jede Bestleistung hatte vorher schwächere Tage. Morgen neuer Versuch!","Kleiner Tipp: eine Wiederholung mehr, etwas kürzere Pause oder eine bessere Nacht. Fortschritt hat viele Formen."],
    recordRewardNow: "Belohnung für diesen Rekord (optional)",
    recordBest: "Dein Bestwert",
    recipesMine: "Meine",
    recipeCreateOwn: "Eigenes Rezept erstellen",
    recipeCreateAi: "Mit KI erstellen",
    recipeAiPrompt: "Worauf hast du Lust?",
    recipeAiGo: "Rezept erstellen",
    recipeAiBusy: "Rezept wird erstellt …",
    recipeFormName: "Rezeptname",
    recipeIngredientsHint: "Zutaten. Eine pro Zeile",
    recipeSave: "Rezept speichern",
    recipeDelete: "Rezept löschen",
    recipeCancel: "Abbrechen",
    recipeImageOwn: "Eigenes Foto",
    recipeImageRemove: "Bild entfernen",
    myMealsButton: "Meine Gerichte & Snacks",
    myMealsTitle: "Meine Gerichte",
    myMealsHint: "Speichere, was du oft isst. Dann fügst du es mit einem Tipp hinzu.",
    myMealName: "Name",
    myMealSave: "Speichern",
    myMealsEmpty: "Noch nichts gespeichert.",
    saveMine: "In Meine Gerichte speichern",
    delete: "Löschen",
    dateLabel: "Datum",
    cheatTitle: "Cheat Meal / Cheat Day",
    cheatNextNone: "Plane dein nächstes Cheat Meal oder deinen Cheat Day",
    cheatMeal: "Cheat Meal",
    cheatDay: "Cheat Day",
    cheatDate: "Datum",
    cheatNote: "Notiz",
    cheatAdd: "Eintragen",
    cheatToday: "Heute",
    cheatTomorrow: "Morgen",
    cheatIn: "in",
    cheatDays: "Tagen",
    cheatPast: "Vorbei",
    cheatTip: "Genieß es ohne schlechtes Gewissen. Ein Cheat macht deinen Fortschritt nicht kaputt.",
    cheatNext: "Nächster",
    myMealsPick: "Hinzufügen zu:",
    backupTitle: "Meine Daten sichern",
    backupExport: "Als Datei speichern",
    backupCopy: "In Zwischenablage kopieren",
    backupCopied: "Kopiert!",
    backupImport: "Aus Datei wiederherstellen",
    backupImported: "Daten wiederhergestellt",
    backupBad: "Diese Datei ist keine gültige ASFIT-Sicherung.",
    backupCopyFailed: "Kopieren fehlgeschlagen. Nutze stattdessen „Als Datei speichern“.",
    setDisplay: "Darstellung",
    setAppearance: "Helligkeit",
    setLight: "Hell",
    setDark: "Dunkel",
    setSystem: "System",
    setColorTheme: "Farbschema",
    setThemeAuto: "Automatisch",
    setThemeNeutral: "Grün",
    setThemeFemale: "Rosé",
    setThemeMale: "Blau",
    setThemeDiverse: "Schwarz-Gold",
    setTextSize: "Schriftgröße",
    introSetting: "Start-Animation",
    introOn: "An",
    introOff: "Aus",
    introHint: "Einmal täglich ganz, danach nur kurz.",
    pantryTitle: "Speisekammer",
    pantryButton: "Meine Speisekammer",
    pantryButtonSub: "Haferflocken, Nudeln & Co. immer griffbereit",
    ffBack: "Zurück",
    ffSearchChain: "Kette oder Restaurant suchen",
    ffType_mine: "Meine",
    ffType_burger: "Burger",
    ffType_chicken: "Hähnchen",
    ffType_pizza: "Pizza",
    ffType_sandwich: "Sandwich",
    ffType_mexican: "Mexikanisch",
    ffType_asian: "Asiatisch",
    ffType_doner: "Döner",
    ffType_cafe: "Café & Frühstück",
    ffType_world: "Restaurant allgemein",
    ffGeneric: "typische Gerichte",
    ffNoChain: "Keine Kette gefunden. Leg unten dein eigenes Restaurant an.",
    ffOtherRestaurant: "Anderes Restaurant",
    ffNewName: "Name des Restaurants",
    ffCreate: "Anlegen",
    ffMissing: "Artikel fehlt? Menü ergänzen",
    ffMenuTitle: "Artikel ergänzen",
    ffWorldSearch: "Weltweit suchen",
    ffWorldHint: "Sucht in Open Food Facts und USDA: Marken, Produkte und viele Restaurant-Artikel aus aller Welt. Werte pro 100 g.",
    ffWorldPlaceholder: "z. B. Big Mac, Currywurst, Pad Thai",
    ffSearching: "Suche …",
    ffSearchError: "Suche gerade nicht erreichbar. Versuch es gleich nochmal oder trag den Artikel selbst ein.",
    ffNoResults: "Nichts gefunden. Trag den Artikel unten selbst ein.",
    ffPortion: "Portion",
    ffToMenu: "Ins Menü",
    ffOwnItem: "Eigener Artikel",
    ffOwnName: "Name des Artikels",
    ffMyItems: "Deine Artikel",
    ffAdded: "Hinzugefügt",
    ffEmptyMine: "Noch keine Artikel. Such sie weltweit oder trag sie selbst ein.",
    ffDeleteChain: "Restaurant löschen",
    ffDeleteSure: "Nochmal tippen zum Löschen",
    ffTitle: "Unterwegs essen",
    ffButton: "Unterwegs essen – Eiweiß zuerst",
    ffButtonSub: "McDonald's, Subway, Döner & Co. passend zu deinen Kalorien",
    ffWhere: "Wohin fährst du?",
    ffWhereSub: "Tippe eine Kette oder ein Restaurant an. ASFIT sucht dir danach die Bestellung mit dem meisten Eiweiß, die in dein Budget passt. Fehlt etwas, such es weltweit oder trag es selbst ein.",
    ffLast: "Zuletzt",
    ffItems: "Artikel",
    ffOtherPlace: "Anderer Ort",
    ffHowMuch: "Wie viel darf's sein?",
    ffOver: "Liegt {n} kcal über deinem Tagesziel",
    ffFits: "Passt in dein Tagesziel",
    ffLeftToday: "Übrig heute",
    ffLeftGoal: "Dein Rest bis zum Tagesziel",
    ffProteinFirst: "Eiweiß zuerst",
    ffProteinFirstSub: "Die proteinreichste Variante liegt vorn",
    ffCalc: "Vorschlag rechnen",
    ffBackBudget: "Budget ändern",
    ffNothing: "Mit {n} kcal findet sich hier nichts Sinnvolles (die kleinste Mahlzeit hat {m} kcal). Erhöhe das Budget.",
    ffBestProtein: "Meiste Eiweiß",
    ffBestRatio: "Eiweiß pro kcal",
    ffLowFat: "Wenig Fett",
    ffFitsIn: "Das passt in {n} kcal",
    ffOf: "von",
    ffWater: "Wasser",
    ffFreeDrink: "Getränk, automatisch dazu",
    ffAddItem: "Artikel dazunehmen",
    ffSum: "Summe gegen dein Budget",
    ffAfter: "Heute danach",
    ffLogTo: "Eintragen in",
    ffLog: "Eintragen",
    ffLogged: "Eingetragen",
    ffOrderView: "Bestellansicht",
    ffOrderHint: "Zeig das an der Kasse oder sag es beim Bestellen.",
    ffCat_main: "Hauptgerichte",
    ffCat_starter: "Vorspeisen",
    ffCat_salad: "Salate",
    ffCat_side: "Beilagen",
    ffCat_extra: "Extras",
    ffCat_dessert: "Desserts",
    ffCat_drink: "Getränke",
    ffDisclaimer: "Richtwerte für Europa (Stand Okt. 2026), nicht die offiziellen Angaben der Ketten. Portionen und Rezepte können abweichen.",
    ffCountryNote: "Zeigt Ketten, die es in {country} gibt",
    ffWorldwide: "Alle zeigen",
    ffWorldwideOn: "Zeigt alle Länder",
    ffSrcShort_dataset: "Nährwerttabelle",
    ffSrcNote_dataset: "Werte aus der veröffentlichten US-Nährwerttabelle der Kette (Datensatz 2018). Das aktuelle Menü und andere Länder können abweichen.",
    ffCatalogInfo: "Katalog: {c} Ketten · {i} Artikel",
    ffCatalogFrom_live: "aktuell vom Server",
    ffCatalogFrom_cache: "auf diesem Handy gespeichert",
    ffCatalogFrom_bundled: "in der App eingebaut (offline)",
    ffAddSearch: "Artikel suchen",
    ffShowAll: "Alle zeigen ({n} weitere)",
    pantryIntro: "Lege Ordner an, zum Beispiel Frühstück oder Carbs, und speichere dort, was du immer kaufst. Dann trackst du es mit einem Tipp, ohne zu suchen.",
    pantryAddTo: "Einträge landen in der gewählten Mahlzeit.",
    pantryEmpty: "Noch nichts in diesem Ordner.",
    pantryAddFoods: "+ Lebensmittel hinzufügen",
    pantryAddAll: "Alle hinzufügen",
    pantryNewFolder: "Neuer Ordner",
    pantryFolderName: "Name des Ordners",
    pantryCreate: "Anlegen",
    pantryEdit: "Bearbeiten",
    pantryDone: "Fertig",
    pantryRename: "Umbenennen",
    pantryDeleteFolder: "Ordner löschen",
    pantryDeleteSure: "Wirklich löschen?",
    pantrySaveBtn: "In Ordner speichern",
    pantrySaveTo: "In Speisekammer speichern",
    pantrySaved: "Gespeichert in {f}",
    pantryPickHint: "Suche ein Lebensmittel, das du oft kaufst. Es landet in diesem Ordner, mit der Menge, die du eingibst.",
    pantryPickBanner: "Speichern in",
    pantryChooseFolder: "In welchen Ordner?",
    pantryManage: "Verwalten",
    pantryItemOne: "Lebensmittel",
    pantryItemMany: "Lebensmittel",
    importTitle: "Rezept aus Link oder Text",
    importHint: "Füge einen Link (Instagram, TikTok, Rezeptseite) oder den kopierten Beschreibungstext ein. Die App liest die Zutaten und holt die Nährwerte pro Portion.",
    importPlaceholder: "https://… oder Text einfügen",
    importGo: "Nährwerte holen",
    importBusy: "Rezept wird gelesen …",
    importFound: "Erkannt",
    importPortions: "Portionen im Rezept",
    importEstimated: "Werte geschätzt, bitte kurz prüfen",
    importFromSource: "Werte laut Quelle",
    importUnreadable: "Diese Seite lässt sich nicht automatisch lesen, zum Beispiel Instagram mit Login. Kopiere die Beschreibung des Beitrags und füge den Text hier ein.",
    importNoRecipe: "Ich finde in diesem Inhalt kein Rezept.",
    importTooMany: "Zu viele Anfragen, versuche es in einer Minute noch einmal.",
    recipeLogNow: "Direkt ins Tagebuch",
    shareTypeEx: "Übung",
    libForYou: "Für dich",
    libAllEx: "Alle Übungen",
    figFemale: "♀ Frau",
    figNeutral: "⚧ Neutral",
    figMale: "♂ Mann",
    libVideoTitle: "Technik-Video",
    libVideoLoading: "Suche ein Video …",
    libVideoOpenYt: "Auf YouTube öffnen",
    libVideoClose: "Schließen",
    libHowTo: "Schritt für Schritt",
    libAnim: "So geht's",
    aiReport: "Antwort melden",
    aiReportWhy: "Was stimmt nicht?",
    aiReportWrong: "Falsch",
    aiReportHarmful: "Gefährlich",
    aiReportInapp: "Unpassend",
    aiReportOther: "Sonstiges",
    aiReportNote: "Optional: Was genau?",
    aiReportSend: "Meldung senden",
    aiReportCancel: "Abbrechen",
    aiReportSent: "Gemeldet. Danke.",
    aiReportFail: "Konnte nicht senden. Bitte noch einmal versuchen.",
    aiReportPrivacy: "Die Meldung schickt diese Antwort und deine Notiz an den ASFIT-Server. Ohne Name, ohne Konto.",
    libAnimHint: "Die Demo zeigt die Bewegung. Die markierten Muskeln arbeiten.",
    libBackToList: "Zurück zur Liste",
    libRedMeans: "Markiert = trainiert:",
    libStartEnd: "Start und Ende im Wechsel. Tippen hält die Animation an.",
    libSource: "Bilder und englische Anleitung: free-exercise-db (gemeinfrei). Deutsche Schritte: ASFIT.",
    libFavs: "Favoriten",
    libSwitch: "Übung wechseln",
    libSwitchHint: "Andere Übung suchen …",
    libAddFav: "Zu Favoriten hinzufügen",
    libTargetMuscles: "Zielmuskeln",
    libPrimary: "Hauptmuskeln",
    libSecondary: "Nebenmuskeln",
    libFront: "Vorne",
    libBack: "Hinten",
    body3dLoading: "3D-Körper wird geladen …",
    body3dError: "Der 3D-Körper kann auf diesem Gerät nicht angezeigt werden.",
    body3dHint: "Ziehen zum Drehen · Muskel antippen",
    rankTitle: "Muskel-Rangliste",
    rankSub: "Gewichtete Sätze der letzten 30 Tage: Ein Satz zählt voll für den Hauptmuskel und halb für Hilfsmuskeln.",
    rankEmpty: "Noch keine Sätze in den letzten 30 Tagen. Logge ein Training, dann färbt sich dein Körper nach Rang.",
    rank_none: "Unbewertet",
    rank_bronze: "Bronze",
    rank_silver: "Silber",
    rank_gold: "Gold",
    rank_platin: "Platin",
    rank_emerald: "Smaragd",
    rank_diamond: "Diamant",
    libYoutube: "Technik-Video ansehen",
    libBoard: "Rangliste",
    shareTypePlan: "Trainingsplan",
    shareTypeMeal: "Mahlzeit",
    sharePortions: "Portionen",
    shareTypeDay: "Ernährungstag",
    shareTypeRecipe: "Rezept",
    shareTypePantry: "Speisekammer-Ordner",
    shareTypeDuel: "Wochen-Duell",
    shareTypeHist: "Trainingsverlauf",
    shareTypeChal: "Wochen-Challenge",
    chalTitle: "Wochen-Challenge",
    chalGoal: "Gemeinsam diese Woche: {tr} Workouts + {d} getrackte Tage",
    chalShare: "Meinen Challenge-Stand teilen",
    chalIntro: "Schick deinen Stand und importiere den Code deines Freundes. Dann seht ihr beide, wo ihr steht.",
    chalStale: "Stand aus einer früheren Woche",
    shareFrom: "{n} teilt mit dir",
    sharePlanReplace: "Ersetzt deinen aktuellen Trainingsplan.",
    shareImport: "Importieren",
    shareDiscard: "Verwerfen",
    shareImported: "Importiert",
    shareCopied: "Link kopiert, jetzt einfügen und senden",
    shareCodeHint: "Falls der Link nicht öffnet: den Code unten in ASFIT einfügen (Einstellungen, Freunde & Duell).",
    shareButton: "Teilen",
    shareDayLink: "Tag teilen",
    sharePlanLink: "Plan teilen",
    shareRecipeBtn: "Rezept teilen",
    friendsTitle: "Freunde & Duell",
    friendsCardSub: "Teile Pläne und vergleiche die Woche mit Freunden",
    friendsIntro: "Vergleiche deine Woche mit einem Freund. Ohne Konto, nur mit einem Code.",
    friendsHowTitle: "So funktioniert's",
    friendsHow1: "Tippe auf „Duell senden“ und schick den Code deinem Freund (z. B. per WhatsApp).",
    friendsHow2: "Dein Freund fügt den Code in seiner App ein. Und schickt dir seinen Code zurück.",
    friendsHow3: "Füge seinen Code unten ein. Fertig. Ihr seht beide das Duell.",
    friendsPendingTitle: "Duell gesendet",
    friendsPendingBody: "Warte auf den Antwort-Code deines Freundes. Füge ihn unten ein, dann erscheint euer Duell hier.",
    friendsAccepted: "hat dein Duell angenommen. Ihr seht es jetzt beide! 🎉",
    coachPlanSaved: "Plan gespeichert. Du findest ihn im Training-Tab.",
    coachPlanShow: "Plan im Training ansehen",
    phaseTargetShort: "Ziel",
    syncConfirm: "Für dieses Konto gibt es schon gesicherte Daten von einem anderen Gerät. Auf dieses Handy laden? (Abbrechen behält die Daten dieses Handys und aktualisiert stattdessen die Konto-Sicherung.)",
    friendsReplyTitle: "Schick deinen Stand zurück 🤝",
    friendsReplyHint: "Dein Freund sieht das Duell erst, wenn du deinen Stand zurückschickst. Ein Tipp genügt:",
    premiumTitle: "ASFIT Premium",
    premiumSub: "Alle KI-Funktionen freischalten",
    premiumFeatTitle: "Das bekommst du",
    premiumFeat1: "KI-Foto-Scan (Monatskontingent: 40 Scans und 60 Coach-Fragen inklusive, Zusatzpakete möglich)",
    premiumFeat2: "Persönlicher KI-Coach",
    premiumFeat3: "KI-Rezepte & Wochenplan",
    premiumFeat4: "Potenzial-Prognose",
    premiumFeat5: "Supplement- & Gesundheits-Tagebuch mit Erinnerungen",
    premiumFeat6: "CSV-Export & erweiterte Auswertungen",
    premiumFeat7: "Cheat-Day-Planer mit Kalorien-Ausgleich",
    premiumFeat8: "Phasen-Manager (Cut/Bulk) & Recovery Score",
    premiumFeat9: "Weekly Auto-Review mit Empfehlungen für die nächste Woche",
    wrAutoTitle: "Weekly Auto-Review",
    warTitle: "Dein Plan für nächste Woche",
    warTrack: "Nur {n}/7 Tage getrackt. Trage mindestens 6 Tage ein, damit die Analyse stimmt.",
    warTrain: "{n} Trainings diese Woche. Nimm dir 3 vor, auch kurze zählen.",
    warTrainGood: "{n} Trainings. Starke Woche, halte den Rhythmus.",
    warProtein: "Proteinziel nur an {n}/7 Tagen erreicht. Plane eine Proteinquelle pro Mahlzeit.",
    warSteps: "Ø {n} Schritte. Ein 15-Minuten-Spaziergang pro Tag bringt dich über 8'000.",
    phaseTitle: "Phasen-Manager",
    phaseWeeksLabel: "Dauer (Wochen)",
    phaseStart: "Phase starten",
    phaseWeek: "Woche {a} von {b}",
    phaseNow: "aktuell",
    phasePlan: "Plan",
    phaseHintGood: "Auf Kurs. Weiter so!",
    phaseHintFaster: "Schneller als geplant. Prüfe, ob das Tempo gesund ist (max. ~0,7 kg pro Woche).",
    phaseHintSlower: "Fortschritt langsamer als geplant: passe ~150 kcal pro Tag an oder erhöhe deine Schritte.",
    phaseDone: "Phase abgeschlossen 🎉 Starte deine nächste Phase.",
    phaseEnd: "Phase beenden",
    phaseNoWeight: "Trage dein Gewicht regelmässig ein, um den Fortschritt zu sehen.",
    recTitle: "Recovery Score",
    recSleepQ: "Wie lange hast du letzte Nacht geschlafen?",
    recNoData: "Sag mir, wie du geschlafen hast, dann berechne ich deinen Wert für heute.",
    recH: "Std.",
    recTrainHard: "Voll erholt. Heute ist ein starker Trainingstag.",
    recTrainMod: "Moderat trainieren: Technik und mittlere Gewichte.",
    recRest: "Erholung zuerst: Ruhetag oder lockere Bewegung.",
    cheatPlanTitle: "Cheat-Day ausgleichen",
    cheatExtra: "Extra-Kalorien am Cheat-Day",
    cheatComp: "Ausgleich: je −{a} kcal an den 3 Tagen davor und danach",
    cheatTipsTitle: "So gleichst du aus",
    cheatTip1: "Protein hoch halten ({p} g auch am Cheat-Day)",
    cheatTip2: "Rund {s} Extra-Schritte verbrennen etwa die Hälfte",
    cheatTip3: "Trainiere am Cheat-Day. Die Extra-Kohlenhydrate füllen deine Speicher",
    cheatNoDay: "Plane oben einen Cheat-Day, um deinen Ausgleichsplan zu sehen.",
    premiumFree: "Tracking, Übungen, Freunde & Duell bleiben für immer kostenlos.",
    premiumMonthly: "Monatlich",
    premiumYearly: "Jährlich",
    premiumPerMonth: "/ Monat",
    premiumPerYear: "/ Jahr",
    premiumYearlyAs: "= CHF 4.15 / Monat",
    premiumSave: "40 % sparen",
    premiumTrialNote: "CHF 49.90 / Jahr. Jederzeit kündbar. Voller Zugriff ab sofort.",
    premiumToday: "Sofort voller Zugriff auf alles",
    trialCta: "3 Tage gratis testen",
    trialHead: "3 Tage gratis",
    trialThen: "danach {p}",
    trialRow1: "Heute: voller Zugriff, 3 Tage gratis",
    trialRow2: "Vor Tag 3 kündigen und du zahlst nichts",
    trialRow3: "Nach 3 Tagen startet dein Abo automatisch",
    trialLegal: "3 Tage gratis, danach {p}, sofern nicht mindestens 24 Stunden vor Ende der Testphase gekündigt wird. Die Testphase gilt nur für neue Abonnenten.",
    premiumFromDay4: "Ab dem 4. Tag: {p}",
    premiumCancelAnytime: "Jederzeit kündbar",
    billingPayHint: "Sicher bezahlen mit Visa, Mastercard, Apple Pay oder Google Pay",
    premiumStart: "Abo starten",
    premiumUnavailable: "Bezahlen ist gerade nicht möglich. Bitte prüfe deine Verbindung und versuche es erneut.",
    premiumStartTrial: "Jetzt Premium freischalten",
    playErr: "Der Kauf wurde nicht abgeschlossen. Bitte versuch es noch einmal.",
    playPayHint: "Sichere Zahlung über Google Play. Kündigen jederzeit im Play Store.",
    applePayHint: "Sichere Zahlung über den App Store. Kündigen jederzeit in deinen Apple-Abos.",
    premiumAutoRenew: "Abos verlängern sich automatisch zum angezeigten Preis, sofern sie nicht mindestens 24 Stunden vor Ende der laufenden Periode gekündigt werden. Die Zahlung erfolgt über dein App-Store- oder Google-Play-Konto (im Web: über deine Karte). Verwalten oder kündigen jederzeit in den Kontoeinstellungen.",
    premiumRestore: "Käufe wiederherstellen",
    restoreDone: "Käufe wiederhergestellt. Premium ist aktiv.",
    restoreNone: "Für dieses Konto wurde kein aktiver Kauf gefunden.",
    restoreNeedsLogin: "Melde dich zuerst an, damit wir deinen Kauf mit deinem Konto verknüpfen können.",
    premiumActive: "Dein Abo",
    premiumTrialBadge: "Kostenlose Testphase",
    premiumRenews: "Verlängert sich am {d}",
    premiumEnds: "Gekündigt. Läuft noch bis {d}",
    premiumChangeTo: "Wechseln zu {p}",
    premiumCancel: "Abo kündigen",
    premiumCancelNote: "Premium bleibt bis zum Ende des bereits bezahlten Zeitraums aktiv.",
    premiumResume: "Kündigung zurücknehmen",
    premiumStoreHint: "Auf dem Handy läuft das Abo über Google Play bzw. den App Store. Dort kannst du es jederzeit ändern oder kündigen.",
    premiumManageStore: "Im Store verwalten",
    authTitle: "Anmelden",
    authRegister: "Konto erstellen",
    authSub: "Dein Konto sichert Premium über alle Geräte. Deine Fitness-Daten bleiben auf dem Handy.",
    authGoogle: "Weiter mit Google",
    authApple: "Weiter mit Apple",
    authOr: "oder mit E-Mail",
    authEmail: "E-Mail",
    authPassword: "Passwort (mind. 8 Zeichen)",
    authName: "Dein Name",
    authLoginBtn: "Anmelden",
    authRegisterBtn: "Konto erstellen",
    authSwitchToLogin: "Schon ein Konto? Anmelden",
    authSwitchToRegister: "Neu hier? Konto erstellen",
    authForgot: "Passwort vergessen?",
    authForgotSub: "Gib die E-Mail deines ASFIT-Kontos ein. Wir schicken dir einen 6-stelligen Code.",
    authForgotSend: "Code senden",
    authResetTitle: "Neues Passwort festlegen",
    authResetSub: "Falls es ein Konto für {e} gibt, haben wir dorthin gerade einen 6-stelligen Code geschickt. Er gilt 15 Minuten.",
    authResetCode: "6-stelliger Code",
    authResetNewPw: "Neues Passwort (mind. 8 Zeichen)",
    authResetGo: "Passwort speichern und anmelden",
    authResetAgain: "Neuen Code senden",
    authResetBadCode: "Dieser Code ist falsch oder abgelaufen.",
    authSkip: "Ohne Konto fortfahren",
    authSlogan: "Dein Training. Deine Ernährung. Eine App.",
    authTrialBadge: "Dein Körper. Dein Plan. ASFIT Premium.",
    authBack: "Zurück",
    authBusy: "Einen Moment …",
    authErrTaken: "Diese E-Mail ist schon registriert. Melde dich an.",
    authErrWrong: "E-Mail oder Passwort stimmt nicht.",
    authErrWeak: "Das Passwort braucht mindestens 8 Zeichen.",
    authErrEmail: "Bitte eine gültige E-Mail-Adresse eingeben.",
    authErrServer: "Server nicht erreichbar. Versuch es gleich nochmal.",
    authErrMany: "Zu viele Versuche. Warte kurz.",
    authAccount: "Konto",
    authLoggedInAs: "Angemeldet als",
    authLogout: "Abmelden",
    authDelete: "Konto löschen",
    authDeleteSure: "Konto wirklich löschen? Premium geht damit verloren.",
    authDeleteStoreHint: "Dein Konto und die synchronisierten Daten werden endgültig gelöscht. Ein Abo aus dem App Store oder Google Play läuft weiter, bis du es in deinem Store-Konto kündigst.",
    authDeleteConfirm: "Endgültig löschen",
    authNotSignedIn: "Nicht angemeldet",
    billingPay: "Weiter zur Zahlung (Visa, Apple Pay, Google Pay)",
    billingManage: "Zahlungsmittel & Karte verwalten",
    billingNeedLogin: "Melde dich zuerst an. Premium hängt an deinem Konto.",
    friendsName: "Dein Name (so sehen dich Freunde)",
    friendsNamePh: "z. B. Alex",
    friendsNameNeeded: "Gib zuerst deinen Namen ein, damit dein Freund weiss, wer ihn herausfordert.",
    friendsShareMine: "Duell senden",
    friendsShareHistory: "Meinen Trainingsverlauf teilen",
    friendsFeeds: "Training meiner Freunde",
    friendsPaste: "Link oder Code von einem Freund einfügen",
    friendsImport: "Importieren",
    friendsBadCode: "Das ist kein gültiger ASFIT-Link oder -Code.",
    friendsNone: "Noch keine Freunde. Schick deinen Code und lass dir den deines Freundes schicken.",
    friendsRematch: "Revanche: neuen Code senden",
    friendsRemove: "Entfernen",
    friendsAsOf: "Stand: {d}",
    duelYou: "Du",
    duelYouLead: "Du führst",
    duelTheyLead: "{n} führt",
    duelTie: "Gleichstand",
    duelTrainings: "Trainings",
    duelVolume: "Trainingsvolumen",
    duelMinutes: "Trainingszeit",
    duelTracked: "Getrackte Tage",
    duelStreak: "Serie (Tage)",
    duelSteps: "Schritte pro Tag",
    duelProtein: "Protein-Ziel-Tage",
    duelWater: "Wasser-Ziel-Tage",
    nutriLinkPlaceholder: "Link oder Text einfügen",
    nutriLinkHint: "Instagram, TikTok, Rezeptseite oder die kopierte Beschreibung. Die App holt die Nährwerte.",
    importGoShort: "Holen",
    importPaste: "Einfügen",
    foodLinkTitle: "Link erkannt: Nährwerte aus dem Rezept holen",
    foodLinkSub: "Funktioniert mit Rezeptseiten und TikTok. Bei Instagram kopierst du die Beschreibung des Beitrags und fügst den Text ein.",
    intakeTitle: "Einnahme-Tagebuch",
    intakeCatalogTitle: "Stoff auswählen",
    intakeAmountHint: "Die Liste enthält nur Namen. Die Menge trägst du selbst ein; die App gibt keine Empfehlung und keine Dosierung vor.",
    intakeSearch: "Suchen (Name oder Handelsname)",
    intakeCustom: "Eigenen Namen eingeben",
    intakeNoMatch: "Nichts gefunden. Du kannst oben einen eigenen Namen eingeben.",
    intakeHomeSubSome: "Stoff auswählen oder eintragen, was du genommen hast",
    intakeHomeSubNone: "Stoff aus der Liste wählen und Menge eintragen",
    intakeDisclaimer: "Reines Tagebuch für deine eigenen Einträge. Keine Empfehlung und keine medizinische Beratung. Sprich Einnahmen und Blutwerte mit einer Ärztin oder einem Arzt ab. Die Daten bleiben nur auf deinem Handy.",
    intakeIntro: "Lege an, was du nimmst, und trage ein, wann du es genommen oder gespritzt hast. Die App zeigt dir, was fällig ist, und schlägt die nächste Injektionsstelle vor.",
    intakeIntroSafe: "Lege die Nahrungsergänzungen an, die du nimmst, und trage ein, wann du sie genommen hast. Die App zeigt dir, was als Nächstes fällig ist.",
    intakeNew: "Neue Substanz",
    intakeChange: "Ändern",
    intakeName: "Name",
    intakeRoute: "Art",
    intakeDose: "Dosis",
    intakeSchedule: "Rhythmus",
    intakeEvery: "Alle X Tage",
    intakeEveryPre: "Alle",
    intakeEveryPost: "Tage",
    intakeEveryN: "alle {n} Tage",
    intakeWeekdaysLabel: "Wochentage",
    intakeNeeded: "Nach Bedarf",
    intakeSave: "Speichern",
    intakeCancel: "Abbrechen",
    intakeTakeNow: "Jetzt eingenommen",
    intakeSite: "Injektionsstelle",
    intakeSuggest: "Vorschlag für die nächste Stelle (Wechsel der Stellen)",
    intakeNote: "Notiz (optional)",
    intakeLogged: "Eingetragen",
    intakeLast: "Zuletzt",
    intakeNever: "noch nie",
    intakeDueToday: "heute fällig",
    intakeTomorrow: "morgen fällig",
    intakeOverdue: "seit {n} Tg. überfällig",
    intakeInDays: "in {n} Tagen",
    intakeHistory: "Verlauf",
    intakeAll: "Alle",
    intakeEmptyHistory: "Noch keine Einträge.",
    intakeCardTitle: "Einnahme fällig",
    intakeCardOn: "Auf der Startseite erinnern",
    setSmall: "Klein",
    setNormal: "Normal",
    setLarge: "Groß",
    setDangerTitle: "Alle Daten löschen",
    setDangerText: "Entfernt alle Einträge von diesem Gerät. Das kann nicht rückgängig gemacht werden. Sichere vorher ein Backup.",
    setDangerConfirm: "Wirklich ALLE Daten auf diesem Gerät löschen?",
    setVersion: "ASFIT Version 1.0",
    connTitle: "Verbindungen",
    connSettings: "Verbindungen & Gesundheits-Apps",
    connIntro: "ASFIT liest aus dem Gesundheitsspeicher deines Handys (Health Connect oder Apple Health) nur Schritte, Körpergewicht und Trainings der letzten 14 Tage, um sie auf der Startseite, in der Kalorienbilanz und im Gewichtsverlauf zu zeigen. So kommen auch Daten von deiner Uhr und anderen Apps rein. ASFIT schreibt nichts und schickt nichts davon weiter; den Zugriff kannst du jederzeit in der Gesundheits-App entziehen.",
    connStatusOn: "Verbunden",
    connStatusOff: "Nicht verbunden",
    connConnect: "Verbinden",
    connSync: "Jetzt synchronisieren",
    connLast: "Zuletzt synchronisiert",
    connNever: "noch nie",
    connData: "Was ASFIT liest",
    connSteps: "Schritte",
    connWeight: "Körpergewicht",
    connWorkouts: "Workouts (letzte 14 Tage)",
    connWebOnly: "Verbinden funktioniert nur in der installierten App auf dem Handy. Nicht im Browser.",
    connOthersTitle: "Garmin, Fitbit, Samsung Health, Google Fit, Strava, Withings, Oura …",
    connOthersAndroid: "Schalte in diesen Apps die Synchronisierung mit Health Connect ein. ASFIT liest ihre Daten dann aus Health Connect. Ohne extra Login.",
    connOthersIos: "Schalte in diesen Apps die Synchronisierung mit Apple Health ein. ASFIT liest ihre Daten dann aus Apple Health. Ohne extra Login.",
    connOthersWeb: "Schalte in diesen Apps die Synchronisierung mit Health Connect (Android) oder Apple Health (iPhone) ein. ASFIT liest die Daten dann von dort.",
    connIosNote: "iPhone: Apple Health ist im Code vorbereitet, aber die iPhone-App selbst muss noch gebaut und veröffentlicht werden (dafür braucht man einen Mac).",
    connUnavailable: "Health Connect ist auf diesem Gerät nicht verfügbar. Installiere oder aktualisiere es im Play Store.",
    connImported: "aus Gesundheits-App",
    connDenied: "Noch nicht erlaubt",
    libNoResults: "Keine Übungen gefunden. Probiere ein anderes Wort oder eine andere Muskelgruppe.",
    progressPhotosEmpty: "Füge dein erstes Fortschrittsfoto hinzu, um deine Veränderung über die Zeit zu sehen.",
    progressPhotosHint: "Füge später ein weiteres Foto hinzu, um Vorher und Nachher zu vergleichen.",
    progressBefore: "Vorher",
    progressAfter: "Nachher",
    progressDeletePhoto: "Dieses Foto löschen",
    progressDeleteConfirm: "Dieses Fortschrittsfoto löschen? Das kann nicht rückgängig gemacht werden.",
    progressPickTwo: "Wähle zwei Fotos",
    progressPickAfter: "Wähle jetzt das „Nachher“-Foto",
    progressPickTwoSub: "Tippe unten die Fotos an: das erste ist „Vorher“, das zweite „Nachher“.",
    progressAddFirst: "Erstes Foto hinzufügen",
    progressAddAnother: "Weiteres Foto hinzufügen",
    progressPhotoError: "Dieses Foto konnte nicht geladen werden. Probiere ein anderes.",
    photoEditTitle: "Foto anpassen",
    photoEditHint: "Ziehen zum Verschieben · Regler zum Zoomen",
    photoEditApply: "Übernehmen",
    photoEditCancel: "Abbrechen",
    progressTapAgainDelete: "Nochmal tippen zum Löschen",
    setGroupAccount: "Konto",
    setGroupApp: "App",
    setGroupData: "Daten & Datenschutz",
    setGroupHelp: "Hilfe & Info",
    setGroupLegal: "Rechtliches",
    setTermsRow: "Nutzungsbedingungen",
    setImprintRow: "Impressum",
    setProfileRow: "Profil bearbeiten",
    setGoalsRow: "Meine Ziele",
    setDisplayRow: "Darstellung & Sprache",
    setKcalLow: "Sehr niedriges Ziel: unter 1200 kcal (Frauen) bzw. 1500 kcal (Männer) nur mit ärztlicher Begleitung.",
    setSearch: "Einstellungen suchen …",
    setSearchHits: "Treffer",
    setSearchNone: "Nichts gefunden",
    setFriendsCount: "{n} Freunde",
    setFriendsOne: "1 Freund",
    setFriendsNone: "Noch keine Freunde",
    setDataSub: "Sicherung, Export, Löschen",
    setDataRow: "Daten sichern & löschen",
    setHelpRow: "Hilfe & FAQ",
    setShareRow: "ASFIT weiterempfehlen",
    setAboutRow: "Über ASFIT",
    setAvatarChange: "Foto ändern",
    setAvatarRemove: "Foto entfernen",
    setName: "Name",
    setGender: "Geschlecht",
    setBirth: "Geburtstag",
    setHeight: "Größe (cm)",
    setSavedMsg: "Gespeichert",
    setGoalType: "Ziel",
    setTargetWeight: "Zielgewicht (kg)",
    setTargetDate: "Zieldatum",
    setKcal: "Kalorienziel",
    setKcalAuto: "Automatisch",
    setKcalManual: "Manuell",
    setKcalHint: "Berechnet aus deinen Körperdaten, deinem Ziel und dem Zieldatum.",
    setKcalManualHint: "Dein eigenes Tagesziel (kcal).",
    setMacros: "Makro-Verteilung",
    setSplitBalanced: "Ausgewogen 30/40/30",
    setSplitProtein: "Eiweißreich 40/30/30",
    setSplitLowcarb: "Low Carb 35/25/40",
    setMacroOrder: "Eiweiß / Kohlenhydrate / Fett in %",
    setStepsGoalLabel: "Schritteziel",
    setWaterGoal: "Wasserziel (ml)",
    setWaterDefault: "Standard für dein Gewicht:",
    remTime: "Uhrzeit",
    remNoteWeb: "Im Browser kann die App bei geschlossener App keine Nachrichten schicken. Hier zeigt sie dir auf der Startseite, was noch offen ist. Nachrichten bei geschlossener App gibt es in der installierten App (iPhone und Android).",
    remNoteNative: "Die Nachrichten kommen auch bei geschlossener App. Sie werden jedes Mal neu geplant, wenn du die App öffnest oder etwas einträgst, damit \"Training verpasst\" nur kommt, wenn es stimmt.",
    remPermWarn: "Benachrichtigungen sind für ASFIT auf diesem Handy ausgeschaltet – die Erinnerungen können so nicht ankommen. Erlaube sie, dann funktionieren die Erinnerungen.",
    remPermBtn: "Benachrichtigungen erlauben",
    remExactWarn: "Damit Erinnerungen auf die Minute pünktlich kommen, erlaube „Wecker und Erinnerungen“ für ASFIT. Ohne diese Erlaubnis können sie ein paar Minuten später eintreffen.",
    remExactBtn: "Pünktliche Erinnerungen aktivieren",
    remBreakfast: "Frühstück eintragen",
    remLunch: "Mittagessen eintragen",
    remDinner: "Abendessen eintragen",
    remWater: "Wasser trinken",
    remWaterEvery: "Alle {n} Std.",
    remWaterModeEvery: "Alle paar Stunden",
    remWaterModeTimes: "Meine Uhrzeiten",
    remWaterAdd: "Uhrzeit hinzufügen",
    remWaterTimesHint: "Du wirst genau zu diesen Uhrzeiten erinnert.",
    remWaterFrom: "Von",
    remWaterTo: "Bis",
    remTrainSub: "An deinen Trainingstagen",
    remMissed: "Training verpasst",
    remMissedSub: "Abends, wenn du an einem Trainingstag noch nicht trainiert hast",
    remStreak: "Serie in Gefahr",
    remStreakSub: "Wenn du heute noch nichts eingetragen hast",
    remIntake: "Einnahme fällig",
    remIntakeSub: "Für Einträge im Einnahme-Tagebuch mit Rhythmus",
    remComeback: "Wir vermissen dich",
    remComebackSub: "Nach 3 Tagen ohne Öffnen der App",
    remDays: "Trainingstage",
    todayOpenTitle: "Heute noch offen",
    todayOpenSettings: "Erinnerungen",
    remFoodBody: "Zeit, dein Essen einzutragen 🍽️",
    remWeighBody: "Wiege dich und trage dein Gewicht ein ⚖️",
    remTrainBody: "Zeit fürs Training 💪",
    setAskAi: "KI-Coach fragen",
    setFaqTitle: "Häufige Fragen",
    setFaq: [{"q":"Wie logge ich Essen?","a":"Öffne den Tab Ernährung und tippe auf die Suchleiste. Suche ein Lebensmittel, scanne einen Barcode oder nutze den KI-Foto-Scan. Menge wählen und auf Hinzufügen tippen."},{"q":"Wie funktioniert der KI-Foto-Scan?","a":"Mach ein Foto deiner Mahlzeit oder wähle eins aus. Die KI schätzt Zutaten, Kalorien und Makros. Namen und Mengen kannst du vor dem Loggen ändern. Es ist eine Schätzung und kann abweichen."},{"q":"Wie werden meine Kalorien berechnet?","a":"Aus Alter, Größe, Gewicht und Geschlecht (Mifflin-St Jeor) mal einem Aktivitätsfaktor, angepasst an dein Ziel und Zieldatum. Ein eigenes Ziel legst du unter Einstellungen → Meine Ziele fest."},{"q":"Wo werden meine Daten gespeichert?","a":"Auf deinem Gerät. Unter Einstellungen → Daten sichern & löschen speicherst du eine Sicherungsdatei, damit nichts verloren geht, wenn du die App neu installierst."},{"q":"Wie funktionieren Workouts?","a":"Starte ein Workout im Tab Training. Es läuft weiter. Auch wenn du die App schließt. Bis du es beendest oder verwirfst."},{"q":"Was sind Rekorde und Herausforderungen?","a":"Unter Training → Rekorde siehst du deine Bestleistungen automatisch. Du kannst auch eigene Herausforderungen anlegen, wie einen 5-km-Lauf, und eine Belohnung festlegen."},{"q":"Warum dauert die erste Suche oder KI-Antwort lange?","a":"Der kostenlose Server schläft, wenn ihn niemand nutzt, und braucht bis zu einer Minute zum Aufwachen. Danach ist er wieder schnell."},{"q":"Wie verbinde ich meine Smartwatch oder andere Gesundheits-Apps?","a":"Einstellungen → Verbindungen & Gesundheits-Apps. Schalte in deiner Uhr- oder Fitness-App die Synchronisierung mit Health Connect ein und verbinde dann ASFIT dort."}],
    setAboutVersion: "Version",
    setAboutData: "Datenquellen",
    setAboutDataText: "Nährwerte: USDA FoodData Central und Open Food Facts (© Open-Food-Facts-Mitwirkende, ODbL).",
    setAboutAi: "KI",
    setAboutAiText: "Assistent, Foto-Scan und Rezepte laufen mit Claude von Anthropic. Rezeptbilder sind KI-Illustrationen.",
    setAboutDisclaimer: "Hinweis",
    setAboutDisclaimerText: "ASFIT gibt keine medizinische Beratung. Kalorien- und Nährwertangaben sind Schätzwerte. Sprich vor größeren Änderungen bei Ernährung oder Training mit einer Ärztin oder einem Arzt.",
    setShareText: "Ich tracke mein Training und meine Ernährung mit ASFIT:",
    setShareCopied: "Link kopiert",
    setDataIntro: "Deine Daten liegen auf diesem Gerät. Sichere sie regelmäßig.",
    recipesTitle: "Rezepte",
    recipesButton: "Rezepte durchstöbern",
    ingredients: "Zutaten",
    perServing: "pro Portion",
    logRecipe: "Loggen",
    foodCatAll: "Alle",
    foodCatProtein: "Protein",
    foodCatCarb: "Kohlenhydrate",
    foodCatLegume: "Hülsenfrüchte",
    foodCatFat: "Fette",
    foodCatVeg: "Gemüse",
    foodCatFruit: "Obst",
    foodCatDairy: "Milchprodukte",
    foodCatDrink: "Getränke",
    foodCatDish: "Gerichte",
    noResults: "Kein Lebensmittel gefunden. Andere Suche versuchen.",
    searchLoading: "Suche läuft …",
    searchTypeMore: "Mindestens 2 Zeichen eingeben.",
    serverError: "Server nicht erreichbar. Prüfe deine Internetverbindung und versuch es gleich nochmal.",
    approxLabel: "Hinweis",
    barcodeLoading: "Produkt wird gesucht …",
    barcodeNotFound: "Kein Produkt zu diesem Barcode gefunden.",
    barcodeScanning: "Kamera wird geöffnet …",
    barcodeUnsupported: "Dieses Gerät hat keine Kamera zum Scannen.",
    barcodeModuleInstalling: "Scanner wird vorbereitet. Gleich nochmal versuchen.",
    barcodeWebOnly: "Barcode-Scan gibt es nur in der installierten ASFIT-App (Android oder iPhone).",
    barcodeWebPermissionDenied: "Kein Kamerazugriff. Erlaube der Seite den Kamerazugriff in deinen Browser-Einstellungen.",
    barcodeWebUnsupported: "Dein Browser kann keine Barcodes scannen. Aktualisiere ihn oder nutze stattdessen die Suche.",
    cancelScan: "Abbrechen",
    scanAgain: "Erneut scannen",
    scanNext: "Nächstes Produkt scannen",
    // Exercise library
    libSearchPlaceholder: "Übungen suchen",
    muscleAll: "Alle",
    muscleChest: "Brust",
    muscleBack: "Rücken",
    muscleLegs: "Beine",
    muscleShoulders: "Schultern",
    muscleArms: "Arme",
    muscleCore: "Rumpf",
    addToDay: "Hinzufügen",
    finishPicking: "Fertig",
    // Plan builder
    planBuilderTitle: "Plan erstellen",
    planNamePlaceholder: "Planname",
    pbDaysQ: "An welchen Tagen trainierst du?",
    pbSame: "Jeden Tag dasselbe Training",
    pbDiff: "Jeden Tag ein anderes Training",
    pbEveryDay: "Alle Trainingstage",
    pbDayNamePh: "Name (z. B. Push, Beine)",
    pbNoEx: "Noch keine Übungen – füge welche hinzu.",
    pbPickDays: "Wähle mindestens einen Tag.",
    pbDefaultName: "Mein Plan",
    pbOther: "Ohne Tag",
    wkStart: "Start",
    wkReady: "Bereit? Tippe auf Start, wenn du loslegst.",
    addDay: "Tag hinzufügen",
    dayNamePlaceholder: "Tagname",
    addExerciseToDay: "Übung hinzufügen",
    tapToRemove: "Tag antippen, um ihn zu entfernen",
    savePlan: "Plan speichern",
    planSaved: "Plan gespeichert",
    noDaysYet: "Füge oben deinen ersten Trainingstag hinzu.",
    selectDayFirst: "Wähle einen Tag aus und füge ihm dann Übungen hinzu.",
    // Notes
    newNote: "Neue Notiz",
    notePlaceholder: "Was ist heute passiert?",
    moodLabel: "Energie / Stimmung",
    saveNote: "Notiz speichern",
    // Settings
    units: "Einheiten",
    reminders: "Erinnerungen",
    remFood: "Essen loggen",
    remWeigh: "Wiegen",
    remTrain: "Training",
    language: "Sprache",
    replayOnboarding: "Onboarding erneut anzeigen",
    signOut: "Abmelden",
  },
};


/* Full exercise library, filterable by muscle group */
const EXERCISE_LIBRARY = [
  { key: "bench", name: "Bench Press", nameDe: "Bankdrücken", muscle: "chest", cue: "Shoulder blades pulled together", cueDe: "Schulterblätter zusammenziehen" },
  { key: "incline_db", name: "Incline DB Press", nameDe: "Schrägbankdrücken (KH)", muscle: "chest", cue: "30° bench, elbows at 45°", cueDe: "30° Bank, Ellbogen bei 45°" },
  { key: "cable_fly", name: "Cable Fly", nameDe: "Kabelzug-Fliegende", muscle: "chest", cue: "Slight elbow bend throughout", cueDe: "Ellbogen leicht gebeugt halten" },
  { key: "pushup", name: "Push-Up", nameDe: "Liegestütz", muscle: "chest", cue: "Body in one straight line", cueDe: "Körper bildet eine gerade Linie" },
  { key: "dips", name: "Dips", nameDe: "Dips", muscle: "chest", cue: "Lean forward for more chest", cueDe: "Nach vorne lehnen für mehr Brust" },
  { key: "deadlift", name: "Deadlift", nameDe: "Kreuzheben", muscle: "back", cue: "Bar stays close to the shins", cueDe: "Stange nah am Schienbein führen" },
  { key: "row", name: "Barbell Row", nameDe: "Langhantelrudern", muscle: "back", cue: "Pull to the lower ribs", cueDe: "Zur unteren Rippe ziehen" },
  { key: "latpull", name: "Lat Pulldown", nameDe: "Latzug", muscle: "back", cue: "Drive elbows down and back", cueDe: "Ellbogen nach unten-hinten ziehen" },
  { key: "pullup", name: "Pull-Up", nameDe: "Klimmzug", muscle: "back", cue: "Full hang at the bottom", cueDe: "Unten voll ausstrecken" },
  { key: "seatedrow", name: "Seated Cable Row", nameDe: "Rudern am Kabelzug", muscle: "back", cue: "Chest up, don't lean back too far", cueDe: "Brust raus, nicht zu weit zurücklehnen" },
  { key: "tbarrow", name: "T-Bar Row", nameDe: "T-Hantel-Rudern", muscle: "back", cue: "Squeeze shoulder blades at the top", cueDe: "Oben Schulterblätter zusammenziehen" },
  { key: "squat", name: "Squat", nameDe: "Kniebeuge", muscle: "legs", cue: "Knees track over the toes", cueDe: "Knie über die Zehenspitzen" },
  { key: "legpress", name: "Leg Press", nameDe: "Beinpresse", muscle: "legs", cue: "Don't lock the knees out", cueDe: "Knie nicht komplett durchdrücken" },
  { key: "rdl", name: "Romanian Deadlift", nameDe: "Rumänisches Kreuzheben", muscle: "legs", cue: "Hinge at the hips, soft knees", cueDe: "Hüfte nach hinten schieben, Knie leicht gebeugt" },
  { key: "legcurl", name: "Leg Curl", nameDe: "Beinbeuger", muscle: "legs", cue: "Controlled tempo, no swinging", cueDe: "Kontrolliertes Tempo, kein Schwung" },
  { key: "legext", name: "Leg Extension", nameDe: "Beinstrecker", muscle: "legs", cue: "Pause briefly at the top", cueDe: "Oben kurz halten" },
  { key: "lunge", name: "Walking Lunge", nameDe: "Ausfallschritt gehend", muscle: "legs", cue: "Front knee stays behind the toes", cueDe: "Vorderes Knie hinter den Zehen" },
  { key: "calfraise", name: "Calf Raise", nameDe: "Wadenheben", muscle: "legs", cue: "Full stretch at the bottom", cueDe: "Unten voll dehnen" },
  { key: "ohp", name: "Overhead Press", nameDe: "Schulterdrücken", muscle: "shoulders", cue: "Brace the core, press straight up", cueDe: "Rumpf anspannen, gerade nach oben drücken" },
  { key: "latraise", name: "Lateral Raise", nameDe: "Seitheben", muscle: "shoulders", cue: "Lead with the elbows", cueDe: "Mit den Ellbogen führen" },
  { key: "facepull", name: "Face Pull", nameDe: "Face Pull", muscle: "shoulders", cue: "Pull toward the forehead", cueDe: "Zur Stirn ziehen" },
  { key: "reardelt", name: "Rear Delt Fly", nameDe: "Reverse Butterfly", muscle: "shoulders", cue: "Slight bend, squeeze the back", cueDe: "Leicht gebeugt, Rücken anspannen" },
  { key: "curl", name: "Bicep Curl", nameDe: "Bizepscurl", muscle: "arms", cue: "Elbows stay pinned to the sides", cueDe: "Ellbogen am Körper fixiert" },
  { key: "hammer", name: "Hammer Curl", nameDe: "Hammercurl", muscle: "arms", cue: "Neutral grip throughout", cueDe: "Griff bleibt neutral" },
  { key: "pushdown", name: "Tricep Pushdown", nameDe: "Trizepsdrücken am Kabel", muscle: "arms", cue: "Elbows fixed at the sides", cueDe: "Ellbogen fixiert am Körper" },
  { key: "skullcrusher", name: "Skull Crusher", nameDe: "French Press", muscle: "arms", cue: "Upper arms stay vertical", cueDe: "Oberarme bleiben senkrecht" },
  { key: "preacher", name: "Preacher Curl", nameDe: "Scott-Curl", muscle: "arms", cue: "Don't fully lock out the elbow", cueDe: "Ellbogen nicht ganz durchstrecken" },
  { key: "plank", name: "Plank", nameDe: "Unterarmstütz", muscle: "core", cue: "Hips level, don't sag", cueDe: "Hüfte gerade, nicht durchhängen" },
  { key: "hanginglegraise", name: "Hanging Leg Raise", nameDe: "Hängendes Beinheben", muscle: "core", cue: "Curl the pelvis, avoid swinging", cueDe: "Becken einrollen, nicht schwingen" },
  { key: "cablecrunch", name: "Cable Crunch", nameDe: "Kabel-Crunch", muscle: "core", cue: "Round the spine, not the hips", cueDe: "Wirbelsäule runden, nicht die Hüfte" },
  { key: "russiantwist", name: "Russian Twist", nameDe: "Russian Twist", muscle: "core", cue: "Rotate from the ribs", cueDe: "Aus den Rippen heraus drehen" },
];

/* Extended exercise catalogue (own wording). Grouped by muscle group; the
   library screen filters on `muscle`. */
const EX = (key, name, nameDe, muscle, cue, cueDe) => ({ key, name, nameDe, muscle, cue, cueDe });
EXERCISE_LIBRARY.push(
  // Chest
  EX("decline_bench", "Decline Bench Press", "Negativbankdrücken", "chest", "Lower to the lower chest, control the bar", "Zur unteren Brust senken, Stange kontrollieren"),
  EX("incline_bench", "Incline Barbell Press", "Schrägbankdrücken (LH)", "chest", "Bar to the upper chest, elbows at 45°", "Stange zur oberen Brust, Ellbogen bei 45°"),
  EX("dumbbell_bench", "Dumbbell Bench Press", "Kurzhantel-Bankdrücken", "chest", "Deep stretch, press up and slightly in", "Tief dehnen, nach oben und leicht zusammen drücken"),
  EX("machine_chest_press", "Machine Chest Press", "Brustpresse (Maschine)", "chest", "Shoulder blades pinned to the pad", "Schulterblätter am Polster fixieren"),
  EX("pec_deck", "Pec Deck", "Butterfly (Maschine)", "chest", "Squeeze the chest at the front", "Vorne die Brust zusammenziehen"),
  EX("db_fly", "Dumbbell Fly", "Kurzhantel-Fliegende", "chest", "Slight elbow bend, wide arc", "Ellbogen leicht gebeugt, weiter Bogen"),
  EX("low_cable_fly", "Low-to-High Cable Fly", "Kabelzug von unten nach oben", "chest", "Sweep up to the chin, squeeze", "Bis zum Kinn hochführen, zusammendrücken"),
  EX("high_cable_fly", "High-to-Low Cable Fly", "Kabelzug von oben nach unten", "chest", "Pull down to the hips", "Zu den Hüften nach unten ziehen"),
  EX("svend_press", "Svend Press", "Svend Press", "chest", "Squeeze plates together while pressing", "Scheiben beim Drücken zusammenpressen"),
  EX("floor_press", "Floor Press", "Floor Press", "chest", "Elbows touch the floor, pause", "Ellbogen berühren den Boden, kurz halten"),
  EX("diamond_pushup", "Diamond Push-Up", "Diamant-Liegestütz", "chest", "Hands close, elbows tight", "Hände eng, Ellbogen nah am Körper"),
  EX("incline_pushup", "Incline Push-Up", "Erhöhter Liegestütz", "chest", "Hands on a bench, body straight", "Hände auf einer Bank, Körper gerade"),
  EX("decline_pushup", "Decline Push-Up", "Fußerhöhter Liegestütz", "chest", "Feet up, keep the core tight", "Füße erhöht, Rumpf anspannen"),
  EX("machine_dip", "Assisted Dip Machine", "Dip-Maschine (assistiert)", "chest", "Lean forward slightly", "Leicht nach vorne lehnen"),
  // Back
  EX("pendlay_row", "Pendlay Row", "Pendlay-Rudern", "back", "Bar from the floor each rep, flat back", "Stange jede Wiederholung vom Boden, gerader Rücken"),
  EX("db_row", "One-Arm Dumbbell Row", "Einarmiges Kurzhantelrudern", "back", "Pull the elbow toward the hip", "Ellbogen zur Hüfte ziehen"),
  EX("chest_supported_row", "Chest-Supported Row", "Brustgestütztes Rudern", "back", "No swinging, squeeze the shoulder blades", "Kein Schwung, Schulterblätter zusammenziehen"),
  EX("wide_cable_row", "Wide-Grip Cable Row", "Rudern breit am Kabel", "back", "Pull to the upper abs", "Zum oberen Bauch ziehen"),
  EX("machine_row", "Machine Row", "Rudermaschine", "back", "Chest on the pad, pull elbows back", "Brust am Polster, Ellbogen nach hinten"),
  EX("inverted_row", "Inverted Row", "Rudern liegend am Barren", "back", "Body straight, chest to the bar", "Körper gerade, Brust zur Stange"),
  EX("chinup", "Chin-Up", "Klimmzug im Untergriff", "back", "Chin over the bar, no kipping", "Kinn über die Stange, kein Schwung"),
  EX("wide_pullup", "Wide-Grip Pull-Up", "Breiter Klimmzug", "back", "Pull elbows down toward the ribs", "Ellbogen zu den Rippen ziehen"),
  EX("neutral_pulldown", "Neutral-Grip Pulldown", "Latzug mit neutralem Griff", "back", "Lean back slightly, pull to the chest", "Leicht zurücklehnen, zur Brust ziehen"),
  EX("close_pulldown", "Close-Grip Pulldown", "Enger Latzug", "back", "Elbows close to the body", "Ellbogen nah am Körper"),
  EX("straight_arm_pulldown", "Straight-Arm Pulldown", "Gestreckter Armzug am Kabel", "back", "Arms straight, drive with the lats", "Arme gestreckt, mit dem Latissimus ziehen"),
  EX("rack_pull", "Rack Pull", "Rack Pull", "back", "Lift from knee height, lock out hips", "Ab Kniehöhe ziehen, Hüfte strecken"),
  EX("sumo_deadlift", "Sumo Deadlift", "Sumo-Kreuzheben", "back", "Wide stance, knees out", "Breiter Stand, Knie nach außen"),
  EX("trapbar_deadlift", "Trap Bar Deadlift", "Kreuzheben mit Trap-Bar", "back", "Neutral grip, push the floor away", "Neutraler Griff, den Boden wegdrücken"),
  EX("good_morning", "Good Morning", "Good Morning", "back", "Hinge at the hips, soft knees", "Aus der Hüfte beugen, Knie leicht gebeugt"),
  EX("back_extension", "Back Extension", "Rückenstrecker", "back", "Rise to a straight line, don't overarch", "Bis zur Geraden aufrichten, nicht überstrecken"),
  EX("barbell_shrug", "Barbell Shrug", "Schulterzucken (LH)", "back", "Shrug straight up, hold briefly", "Gerade nach oben ziehen, kurz halten"),
  EX("db_shrug", "Dumbbell Shrug", "Schulterzucken (KH)", "back", "No rolling, straight up and down", "Nicht kreisen, gerade hoch und runter"),
  EX("meadows_row", "Meadows Row", "Meadows Row", "back", "Landmine setup, pull to the hip", "Landmine-Aufbau, zur Hüfte ziehen"),
  EX("db_pullover", "Dumbbell Pullover", "Kurzhantel-Pullover", "back", "Stretch overhead, ribs down", "Über Kopf dehnen, Rippen unten"),
  EX("hyperextension", "45° Hyperextension", "45°-Hyperextension", "back", "Hinge at the hips, squeeze the glutes", "Aus der Hüfte, Gesäß anspannen"),
  // Shoulders
  EX("db_shoulder_press", "Dumbbell Shoulder Press", "Schulterdrücken (KH)", "shoulders", "Press straight up, don't flare ribs", "Gerade nach oben, Rippen unten lassen"),
  EX("arnold_press", "Arnold Press", "Arnold Press", "shoulders", "Rotate palms as you press", "Handflächen beim Drücken drehen"),
  EX("machine_shoulder_press", "Machine Shoulder Press", "Schulterpresse (Maschine)", "shoulders", "Back against the pad", "Rücken am Polster"),
  EX("push_press", "Push Press", "Push Press", "shoulders", "Dip with the legs, drive the bar up", "Mit den Beinen eintauchen, Stange hochdrücken"),
  EX("cable_lateral", "Cable Lateral Raise", "Seitheben am Kabel", "shoulders", "Constant tension, lead with the elbow", "Dauerhafte Spannung, mit dem Ellbogen führen"),
  EX("front_raise", "Front Raise", "Frontheben", "shoulders", "Raise to eye level, no swinging", "Bis Augenhöhe, ohne Schwung"),
  EX("upright_row", "Upright Row", "Aufrechtes Rudern", "shoulders", "Elbows high, bar close to the body", "Ellbogen hoch, Stange nah am Körper"),
  EX("rear_delt_cable", "Rear Delt Cable Fly", "Reverse Fly am Kabel", "shoulders", "Arms wide, squeeze the rear delts", "Arme weit, hintere Schulter anspannen"),
  EX("reverse_pecdeck", "Reverse Pec Deck", "Reverse Butterfly (Maschine)", "shoulders", "Chest on the pad, pull wide", "Brust am Polster, weit nach hinten ziehen"),
  EX("pike_pushup", "Pike Push-Up", "Pike-Liegestütz", "shoulders", "Hips high, head between the arms", "Hüfte hoch, Kopf zwischen den Armen"),
  EX("handstand_pushup", "Handstand Push-Up", "Handstand-Liegestütz", "shoulders", "Tight core, full range if possible", "Rumpf fest, möglichst voller Weg"),
  EX("landmine_press", "Landmine Press", "Landmine Press", "shoulders", "Press up and forward, stay tall", "Nach oben und vorne drücken, aufrecht bleiben"),
  EX("y_raise", "Y Raise", "Y-Heben", "shoulders", "Thumbs up, lift into a Y shape", "Daumen hoch, in Y-Form anheben"),
  EX("band_pullapart", "Band Pull-Apart", "Band Pull-Apart", "shoulders", "Pull the band to the chest, arms straight", "Band zur Brust ziehen, Arme gestreckt"),
  EX("db_external_rotation", "External Rotation", "Außenrotation", "shoulders", "Elbow at the side, slow and light", "Ellbogen an der Seite, langsam und leicht"),
  // Arms
  EX("ez_curl", "EZ-Bar Curl", "SZ-Curl", "arms", "Elbows pinned, full squeeze", "Ellbogen fixiert, oben anspannen"),
  EX("incline_curl", "Incline Dumbbell Curl", "Schrägbank-Curl", "arms", "Deep stretch at the bottom", "Unten tief dehnen"),
  EX("concentration_curl", "Concentration Curl", "Konzentrationscurl", "arms", "Elbow against the inner thigh", "Ellbogen am Oberschenkel"),
  EX("cable_curl", "Cable Curl", "Kabelcurl", "arms", "Constant tension, slow negative", "Dauerspannung, langsam ablassen"),
  EX("spider_curl", "Spider Curl", "Spider Curl", "arms", "Chest on an incline bench, arms hanging", "Brust auf Schrägbank, Arme hängen"),
  EX("reverse_curl", "Reverse Curl", "Reverse Curl", "arms", "Overhand grip for forearms", "Obergriff für die Unterarme"),
  EX("zottman_curl", "Zottman Curl", "Zottman-Curl", "arms", "Curl up, rotate, lower slowly", "Hoch curlen, drehen, langsam ablassen"),
  EX("wrist_curl", "Wrist Curl", "Handgelenkcurl", "arms", "Forearms on knees, small controlled range", "Unterarme auf den Knien, kleine kontrollierte Bewegung"),
  EX("overhead_ext", "Overhead Triceps Extension", "Trizepsstrecken über Kopf", "arms", "Elbows close, stretch behind the head", "Ellbogen eng, hinter dem Kopf dehnen"),
  EX("rope_pushdown", "Rope Pushdown", "Trizepsdrücken mit Seil", "arms", "Spread the rope at the bottom", "Seil unten auseinanderziehen"),
  EX("tricep_kickback", "Triceps Kickback", "Trizeps-Kickback", "arms", "Upper arm parallel to the floor", "Oberarm parallel zum Boden"),
  EX("bench_dip", "Bench Dip", "Dips an der Bank", "arms", "Elbows back, shoulders down", "Ellbogen nach hinten, Schultern unten"),
  EX("close_grip_bench", "Close-Grip Bench Press", "Enges Bankdrücken", "arms", "Hands shoulder-width, elbows tucked", "Hände schulterbreit, Ellbogen eng"),
  EX("jm_press", "JM Press", "JM Press", "arms", "Between a press and a skull crusher", "Zwischen Bankdrücken und French Press"),
  EX("farmers_walk", "Farmer's Walk", "Farmer's Walk", "arms", "Heavy weights, tall posture, walk", "Schwere Gewichte, aufrecht gehen"),
  // Legs
  EX("front_squat", "Front Squat", "Frontkniebeuge", "legs", "Elbows high, upright torso", "Ellbogen hoch, aufrechter Oberkörper"),
  EX("goblet_squat", "Goblet Squat", "Goblet-Kniebeuge", "legs", "Weight at the chest, sit between the knees", "Gewicht an der Brust, zwischen die Knie setzen"),
  EX("bulgarian_split", "Bulgarian Split Squat", "Bulgarische Kniebeuge", "legs", "Rear foot on a bench, drop straight down", "Hinterer Fuß auf der Bank, gerade absenken"),
  EX("hack_squat", "Hack Squat", "Hackenschmidt-Kniebeuge", "legs", "Feet forward, deep and controlled", "Füße vorne, tief und kontrolliert"),
  EX("smith_squat", "Smith Machine Squat", "Kniebeuge an der Multipresse", "legs", "Feet slightly forward, brace the core", "Füße leicht vor, Rumpf anspannen"),
  EX("reverse_lunge", "Reverse Lunge", "Ausfallschritt rückwärts", "legs", "Step back, front heel stays down", "Schritt zurück, vordere Ferse am Boden"),
  EX("step_up", "Step-Up", "Step-Up", "legs", "Drive through the front heel", "Über die vordere Ferse hochdrücken"),
  EX("db_rdl", "Dumbbell Romanian Deadlift", "Rumänisches Kreuzheben (KH)", "legs", "Dumbbells slide along the legs", "Hanteln entlang der Beine führen"),
  EX("stiff_leg_dl", "Stiff-Leg Deadlift", "Gestrecktes Kreuzheben", "legs", "Nearly straight legs, feel the hamstrings", "Fast gestreckte Beine, Beinbeuger spüren"),
  EX("seated_legcurl", "Seated Leg Curl", "Sitzender Beinbeuger", "legs", "Pull the heels down and back", "Fersen nach unten und hinten ziehen"),
  EX("lying_legcurl", "Lying Leg Curl", "Liegender Beinbeuger", "legs", "Hips down, slow negative", "Hüfte unten, langsam ablassen"),
  EX("nordic_curl", "Nordic Hamstring Curl", "Nordic Curl", "legs", "Lower as slowly as possible", "So langsam wie möglich absenken"),
  EX("seated_calf", "Seated Calf Raise", "Wadenheben sitzend", "legs", "Full stretch, pause at the top", "Voll dehnen, oben kurz halten"),
  EX("legpress_calf", "Calf Press on Leg Press", "Wadenheben an der Beinpresse", "legs", "Only the ankles move", "Nur die Sprunggelenke bewegen"),
  EX("adductor", "Adductor Machine", "Adduktoren-Maschine", "legs", "Controlled squeeze, no bouncing", "Kontrolliert zusammenpressen, nicht wippen"),
  EX("abductor", "Abductor Machine", "Abduktoren-Maschine", "legs", "Push out, slow return", "Nach außen drücken, langsam zurück"),
  EX("wall_sit", "Wall Sit", "Wandsitzen", "legs", "Thighs parallel, hold", "Oberschenkel parallel, halten"),
  EX("pistol_squat", "Pistol Squat", "Pistol Squat", "legs", "One leg, hold a counterweight if needed", "Ein Bein, bei Bedarf Gegengewicht halten"),
  EX("jump_squat", "Jump Squat", "Sprungkniebeuge", "legs", "Explode up, land softly", "Explosiv hoch, weich landen"),
  EX("box_jump", "Box Jump", "Kastensprung", "legs", "Land softly, step down", "Weich landen, herunterschreiten"),
  EX("sissy_squat", "Sissy Squat", "Sissy Squat", "legs", "Knees forward, lean back", "Knie nach vorne, Oberkörper zurück"),
  EX("side_lunge", "Side Lunge", "Seitlicher Ausfallschritt", "legs", "Sit back into one hip", "In eine Hüfte zurücksetzen"),
  // Glutes
  EX("hip_thrust", "Hip Thrust", "Hip Thrust", "glutes", "Chin tucked, squeeze at the top", "Kinn angezogen, oben Gesäß anspannen"),
  EX("glute_bridge", "Glute Bridge", "Glute Bridge", "glutes", "Heels close, drive the hips up", "Fersen nah, Hüfte hochdrücken"),
  EX("single_leg_thrust", "Single-Leg Hip Thrust", "Einbeiniger Hip Thrust", "glutes", "Keep the hips level", "Hüfte waagerecht halten"),
  EX("cable_kickback", "Cable Glute Kickback", "Kabel-Kickback (Gesäß)", "glutes", "Kick back, don't arch the lower back", "Nach hinten treten, nicht ins Hohlkreuz"),
  EX("donkey_kick", "Donkey Kick", "Donkey Kick", "glutes", "Knee at 90°, push the heel up", "Knie 90°, Ferse nach oben drücken"),
  EX("fire_hydrant", "Fire Hydrant", "Fire Hydrant", "glutes", "Lift the knee out to the side", "Knie seitlich anheben"),
  EX("clamshell", "Clamshell", "Clamshell", "glutes", "Feet together, open the top knee", "Füße zusammen, oberes Knie öffnen"),
  EX("frog_pump", "Frog Pump", "Frog Pump", "glutes", "Soles together, quick pumping reps", "Fußsohlen zusammen, schnelle Wiederholungen"),
  EX("curtsy_lunge", "Curtsy Lunge", "Curtsy Lunge", "glutes", "Step behind and across", "Schritt hinter und über Kreuz"),
  EX("kb_swing", "Kettlebell Swing", "Kettlebell Swing", "glutes", "Hip snap, arms are just hooks", "Hüftschwung, Arme führen nur mit"),
  EX("good_morning_glute", "Banded Walk", "Seitschritte mit Band", "glutes", "Stay low, keep tension on the band", "Tief bleiben, Band gespannt halten"),
  // Core
  EX("hanging_knee_raise", "Hanging Knee Raise", "Knieheben hängend", "core", "Pull the knees up and round the lower back slightly", "Knie hochziehen, unteren Rücken leicht runden"),
  EX("crunch", "Crunch", "Crunch", "core", "Curl the ribs to the pelvis", "Rippen zum Becken rollen"),
  EX("bicycle_crunch", "Bicycle Crunch", "Fahrrad-Crunch", "core", "Slow rotation, elbow to opposite knee", "Langsam drehen, Ellbogen zum Gegenknie"),
  EX("lying_leg_raise", "Lying Leg Raise", "Beinheben liegend", "core", "Lower back stays on the floor", "Unterer Rücken bleibt am Boden"),
  EX("side_plank", "Side Plank", "Seitstütz", "core", "Body in one line, hips up", "Körper in einer Linie, Hüfte oben"),
  EX("ab_wheel", "Ab Wheel Rollout", "Ab-Wheel", "core", "Roll out only as far as you can control", "Nur so weit rollen, wie du kontrollierst"),
  EX("mountain_climber", "Mountain Climber", "Bergsteiger", "core", "Hips low, fast knees", "Hüfte tief, schnelle Knie"),
  EX("dead_bug", "Dead Bug", "Dead Bug", "core", "Back flat, opposite arm and leg", "Rücken flach, Gegenarm und -bein"),
  EX("bird_dog", "Bird Dog", "Bird Dog", "core", "Extend long, no hip rotation", "Lang strecken, Hüfte nicht drehen"),
  EX("pallof_press", "Pallof Press", "Pallof Press", "core", "Resist the rotation", "Der Drehung widerstehen"),
  EX("woodchop", "Cable Woodchop", "Holzhacker am Kabel", "core", "Rotate from the torso, arms straight", "Aus dem Rumpf drehen, Arme gestreckt"),
  EX("v_up", "V-Up", "V-Sit-Up", "core", "Reach hands to toes at the top", "Oben Hände zu den Zehen"),
  EX("situp", "Sit-Up", "Sit-Up", "core", "Controlled up and down", "Kontrolliert hoch und runter"),
  EX("decline_situp", "Decline Sit-Up", "Sit-Up auf der Schrägbank", "core", "Cross arms, don't yank the neck", "Arme kreuzen, nicht am Nacken ziehen"),
  EX("hollow_hold", "Hollow Body Hold", "Hollow Hold", "core", "Low back pressed down, legs low", "Unteren Rücken andrücken, Beine tief"),
  EX("flutter_kicks", "Flutter Kicks", "Flatterkicks", "core", "Small fast kicks, core tight", "Kleine schnelle Kicks, Rumpf fest"),
  EX("toes_to_bar", "Toes to Bar", "Toes to Bar", "core", "Control the swing, lift with the abs", "Schwung kontrollieren, mit dem Bauch heben"),
  EX("l_sit", "L-Sit", "L-Sit", "core", "Push the shoulders down, legs straight", "Schultern runterdrücken, Beine gestreckt"),
  EX("suitcase_carry", "Suitcase Carry", "Suitcase Carry", "core", "One weight, don't lean", "Ein Gewicht, nicht zur Seite lehnen"),
  EX("cable_crunch_kneel", "Kneeling Cable Crunch", "Kniender Kabel-Crunch", "core", "Round the spine, hips still", "Wirbelsäule runden, Hüfte ruhig"),
  // Cardio
  EX("running", "Running", "Laufen", "cardio", "Relaxed shoulders, steady breathing", "Schultern locker, gleichmäßig atmen"),
  EX("treadmill", "Treadmill", "Laufband", "cardio", "Don't hold the rails, land under the hips", "Nicht festhalten, unter der Hüfte landen"),
  EX("cycling", "Cycling", "Radfahren", "cardio", "Smooth pedal stroke", "Runder Tritt"),
  EX("rowing_machine", "Rowing Machine", "Rudergerät", "cardio", "Legs, then back, then arms", "Erst Beine, dann Rücken, dann Arme"),
  EX("elliptical", "Elliptical", "Crosstrainer", "cardio", "Stand tall, push and pull", "Aufrecht stehen, drücken und ziehen"),
  EX("stair_climber", "Stair Climber", "Stepper", "cardio", "Full steps, light hands", "Volle Schritte, Hände locker"),
  EX("jump_rope", "Jump Rope", "Seilspringen", "cardio", "Small jumps, wrists do the work", "Kleine Sprünge, Handgelenke drehen"),
  EX("swimming", "Swimming", "Schwimmen", "cardio", "Long strokes, rhythmic breathing", "Lange Züge, rhythmisch atmen"),
  EX("walking", "Walking", "Gehen", "cardio", "Brisk pace, tall posture", "Zügiges Tempo, aufrechte Haltung"),
  EX("hiking", "Hiking", "Wandern", "cardio", "Steady pace, use the whole foot", "Gleichmäßiges Tempo, ganzen Fuß abrollen"),
  EX("hiit", "HIIT", "HIIT", "cardio", "Short all-out intervals with rest", "Kurze volle Intervalle mit Pause"),
  EX("burpees", "Burpees", "Burpees", "cardio", "Chest to floor, explosive jump", "Brust zum Boden, explosiver Sprung"),
  EX("jumping_jacks", "Jumping Jacks", "Hampelmann", "cardio", "Soft landings, steady rhythm", "Weich landen, gleichmäßiger Rhythmus"),
  EX("battle_ropes", "Battle Ropes", "Battle Ropes", "cardio", "Hips back, fast alternating waves", "Hüfte zurück, schnelle Wechselwellen"),
  EX("sled_push", "Sled Push", "Schlittenschieben", "cardio", "Low body, drive with the legs", "Tiefer Körper, mit den Beinen drücken"),
  EX("boxing", "Boxing / Shadowboxing", "Boxen / Schattenboxen", "cardio", "Rotate the hips, guard up", "Hüfte drehen, Deckung oben"),
  EX("assault_bike", "Assault Bike", "Assault Bike", "cardio", "Push and pull with arms and legs", "Mit Armen und Beinen drücken und ziehen"),
  // Full body
  EX("power_clean", "Power Clean", "Umsetzen (Power Clean)", "full", "Explosive hip extension, catch high", "Explosive Hüftstreckung, hoch fangen"),
  EX("snatch", "Barbell Snatch", "Reißen", "full", "Wide grip, pull under the bar", "Breiter Griff, unter die Stange ziehen"),
  EX("clean_jerk", "Clean & Jerk", "Stoßen", "full", "Clean to the shoulders, then jerk overhead", "Umsetzen zur Schulter, dann überkopf stoßen"),
  EX("thruster", "Thruster", "Thruster", "full", "Squat straight into a press", "Kniebeuge direkt in Überkopfdrücken"),
  EX("turkish_getup", "Turkish Get-Up", "Türkischer Aufstieg", "full", "Eyes on the weight, move in steps", "Blick auf das Gewicht, in Schritten bewegen"),
  EX("clean_press", "Clean and Press", "Umsetzen und Drücken", "full", "Clean, reset, press overhead", "Umsetzen, sammeln, überkopf drücken"),
  EX("medball_slam", "Medicine Ball Slam", "Medizinball-Slam", "full", "Full extension, slam with intent", "Voll strecken, mit Kraft schmettern"),
  EX("man_maker", "Man Maker", "Man Maker", "full", "Push-up, row each side, then stand and press", "Liegestütz, Rudern je Seite, aufstehen und drücken"),
  EX("bear_crawl", "Bear Crawl", "Bärengang", "full", "Knees just off the floor, opposite limbs", "Knie knapp über dem Boden, Gegenglieder"),
  EX("kb_clean", "Kettlebell Clean", "Kettlebell Clean", "full", "Keep the bell close, soft catch", "Kettlebell nah halten, weich fangen")
);
EXERCISE_LIBRARY.sort((a, b) => ["chest", "back", "shoulders", "arms", "legs", "glutes", "core", "cardio", "full"].indexOf(a.muscle) - ["chest", "back", "shoulders", "arms", "legs", "glutes", "core", "cardio", "full"].indexOf(b.muscle));

/* Curated recipes — browsable and loggable as a meal in one tap. Category
   reuses the same keys as the meal sections (breakfast/lunch/dinner/snacks)
   so it shares translations with the rest of the app. */
const RECIPES = [
  {
    key: "scrambled_eggs",
    name: "Scrambled eggs",
    nameDe: "Rührei",
    category: "breakfast",
    kcal: 280,
    protein: 20,
    carbs: 3,
    fat: 21,
    ingredients: ["3 eggs", "1 tbsp butter", "Salt, pepper"],
    ingredientsDe: ["3 Eier", "1 EL Butter", "Salz, Pfeffer"],
  },
  {
    key: "overnight_oats",
    name: "Overnight oats",
    nameDe: "Overnight Oats",
    category: "breakfast",
    kcal: 420,
    protein: 24,
    carbs: 55,
    fat: 11,
    ingredients: ["60g oats", "200ml milk", "1 scoop whey protein", "1 banana"],
    ingredientsDe: ["60g Haferflocken", "200ml Milch", "1 Scoop Whey-Protein", "1 Banane"],
  },
  {
    key: "yogurt_berries",
    name: "Greek yogurt with berries",
    nameDe: "Griechischer Joghurt mit Beeren",
    category: "breakfast",
    kcal: 260,
    protein: 22,
    carbs: 24,
    fat: 8,
    ingredients: ["250g Greek yogurt", "100g mixed berries", "1 tbsp honey"],
    ingredientsDe: ["250g griechischer Joghurt", "100g Beerenmischung", "1 EL Honig"],
  },
  {
    key: "chicken_rice_broccoli",
    name: "Chicken, rice & broccoli",
    nameDe: "Hähnchen mit Reis und Brokkoli",
    category: "lunch",
    kcal: 560,
    protein: 48,
    carbs: 62,
    fat: 12,
    ingredients: ["200g chicken breast", "150g rice (cooked)", "200g broccoli", "1 tbsp olive oil"],
    ingredientsDe: ["200g Hähnchenbrust", "150g Reis (gekocht)", "200g Brokkoli", "1 EL Olivenöl"],
  },
  {
    key: "lentil_soup",
    name: "Lentil soup",
    nameDe: "Linsensuppe",
    category: "lunch",
    kcal: 340,
    protein: 18,
    carbs: 50,
    fat: 7,
    ingredients: ["150g red lentils", "1 onion", "1 carrot", "vegetable broth"],
    ingredientsDe: ["150g rote Linsen", "1 Zwiebel", "1 Karotte", "Gemüsebrühe"],
  },
  {
    key: "tuna_salad",
    name: "Tuna salad",
    nameDe: "Thunfischsalat",
    category: "lunch",
    kcal: 380,
    protein: 34,
    carbs: 10,
    fat: 22,
    ingredients: ["1 can tuna", "Mixed salad greens", "1/2 avocado", "Olive oil & lemon"],
    ingredientsDe: ["1 Dose Thunfisch", "Gemischter Blattsalat", "1/2 Avocado", "Olivenöl & Zitrone"],
  },
  {
    key: "salmon_sweet_potato",
    name: "Salmon with sweet potato",
    nameDe: "Lachs mit Süßkartoffel",
    category: "dinner",
    kcal: 520,
    protein: 38,
    carbs: 45,
    fat: 20,
    ingredients: ["180g salmon fillet", "250g sweet potato", "Steamed greens"],
    ingredientsDe: ["180g Lachsfilet", "250g Süßkartoffel", "Gedämpftes Gemüse"],
  },
  {
    key: "tofu_stirfry",
    name: "Veggie stir-fry with tofu",
    nameDe: "Gemüsepfanne mit Tofu",
    category: "dinner",
    kcal: 410,
    protein: 26,
    carbs: 35,
    fat: 18,
    ingredients: ["200g tofu", "Mixed vegetables", "1 tbsp soy sauce", "1 tbsp sesame oil"],
    ingredientsDe: ["200g Tofu", "Gemischtes Gemüse", "1 EL Sojasauce", "1 EL Sesamöl"],
  },
  {
    key: "wholewheat_pasta",
    name: "Whole wheat pasta with tomato sauce",
    nameDe: "Vollkornpasta mit Tomatensauce",
    category: "dinner",
    kcal: 480,
    protein: 18,
    carbs: 78,
    fat: 10,
    ingredients: ["100g whole wheat pasta", "Tomato sauce", "Parmesan", "Basil"],
    ingredientsDe: ["100g Vollkornpasta", "Tomatensauce", "Parmesan", "Basilikum"],
  },
  {
    key: "protein_shake",
    name: "Protein shake",
    nameDe: "Protein-Shake",
    category: "snacks",
    kcal: 180,
    protein: 28,
    carbs: 8,
    fat: 3,
    ingredients: ["1 scoop whey protein", "250ml milk or water", "Ice"],
    ingredientsDe: ["1 Scoop Whey-Protein", "250ml Milch oder Wasser", "Eis"],
  },
  {
    key: "cottage_pineapple",
    name: "Cottage cheese with pineapple",
    nameDe: "Hüttenkäse mit Ananas",
    category: "snacks",
    kcal: 200,
    protein: 22,
    carbs: 18,
    fat: 4,
    ingredients: ["200g cottage cheese", "100g pineapple"],
    ingredientsDe: ["200g Hüttenkäse", "100g Ananas"],
  },
  {
    key: "trail_mix",
    name: "Trail mix",
    nameDe: "Nussmix",
    category: "snacks",
    kcal: 220,
    protein: 7,
    carbs: 14,
    fat: 16,
    ingredients: ["15g almonds", "15g cashews", "10g raisins"],
    ingredientsDe: ["15g Mandeln", "15g Cashews", "10g Rosinen"],
  },
];

function scale(per100, grams) {
  const f = grams / 100;
  const opt = (v, d) => (v == null ? undefined : Math.round(v * f * d) / d);
  return {
    kcal: Math.round(per100.kcal * f),
    protein: Math.round(per100.protein * f * 10) / 10,
    carbs: Math.round(per100.carbs * f * 10) / 10,
    fat: Math.round(per100.fat * f * 10) / 10,
    // not every source reports these — undefined means "unknown", not zero
    fiber: opt(per100.fiber, 10),
    sugar: opt(per100.sugar, 10),
    salt: opt(per100.salt, 100),
  };
}

// "Ballaststoffe 2.6 g · Zucker 12 g · Salz 0.1 g" for whatever is known.
function MicroLine({ t, v, mb = 16 }) {
  const parts = v ? [["fiber", v.fiber], ["sugar", v.sugar], ["salt", v.salt]].filter(([, x]) => x != null) : [];
  if (!parts.length) return null;
  return <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: mb, lineHeight: 1.5 }}>{parts.map(([k, x]) => t[k] + " " + x + " g").join(" · ")}</div>;
}

// Simple standard macro split (30% protein / 40% carbs / 30% fat) derived
// from the user's own kcal goal — not fake, just a deterministic default
// until the app offers a way to fine-tune macro targets individually.
const MACRO_SPLITS = { balanced: [0.3, 0.4, 0.3], protein: [0.4, 0.3, 0.3], lowcarb: [0.35, 0.25, 0.4] };
function computeMacroTargets(kcalGoal, split = "balanced") {
  const [p, c, f] = MACRO_SPLITS[split] || MACRO_SPLITS.balanced;
  return {
    protein: Math.round((kcalGoal * p) / 4),
    carbs: Math.round((kcalGoal * c) / 4),
    fat: Math.round((kcalGoal * f) / 9),
  };
}

function sumMeals(meals, field) {
  return Object.values(meals).reduce((total, items) => total + items.reduce((s, it) => s + (it[field] || 0), 0), 0);
}

function ageFromBirth({ d, m, y }) {
  const now = new Date();
  let age = now.getFullYear() - Number(y);
  if (now.getMonth() + 1 < Number(m) || (now.getMonth() + 1 === Number(m) && now.getDate() < Number(d))) age -= 1;
  return Math.max(10, Math.min(100, age));
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Mifflin-St Jeor BMR x light-activity factor; the goal date turns the
// weight difference into a daily deficit/surplus (7700 kcal per kg).
function computeKcalGoal({ gender, age, height, weight, target, goal, targetDate }) {
  const w = weight || 70;
  const bmr = 10 * w + 6.25 * (height || 170) - 5 * (age || 30) + (gender === "female" ? -161 : 5);
  const tdee = bmr * 1.3;
  const days = targetDate ? Math.max(14, Math.ceil((new Date(targetDate).getTime() - Date.now()) / 86400000)) : 84;
  const diff = target && weight ? target - weight : 0;
  let adj = 0;
  if (goal === "cut") adj = -clamp(diff < 0 ? (Math.abs(diff) * 7700) / days : 400, 250, Math.max(250, Math.min(1000, tdee * 0.25)));
  else if (goal === "gain" || goal === "bulk") adj = clamp(diff > 0 ? (diff * 7700) / days : 350, 200, 700);
  const floor = gender === "female" ? 1200 : 1500;
  return Math.round(Math.max(floor, tdee + adj) / 10) * 10;
}

// Rough MET values for the burn estimate (kcal = MET x kg x hours).
const MET_STRENGTH = 5;
const CARDIO_MET = { running: 9.8, treadmill: 9, cycling: 7.5, rowing_machine: 7, elliptical: 5, stair_climber: 8.8, jump_rope: 11, swimming: 6, walking: 3.5, hiking: 6, hiit: 8, burpees: 8, jumping_jacks: 7.5, battle_ropes: 9, sled_push: 8, boxing: 7.8, assault_bike: 9 };
const burnKcal = (met, weightKg, minutes) => Math.round((met * (weightKg || 70) * minutes) / 60);
const stepsKcal = (steps, weightKg) => Math.round(steps * 0.00057 * (weightKg || 70));

function formatDuration(totalSeconds) {
  if (totalSeconds == null) return "–:--";
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function GaugeRing({ pct, size = 150, stroke = 10, color = COLORS.gold, track = COLORS.raised, children }) {
  const r = (size - stroke) / 2 - 4;
  const cx = size / 2, cy = size / 2;
  const sweep = 270, start = 135;
  const p = Math.max(0, Math.min(100, pct || 0)) / 100;
  const pt = (deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  const arc = (a0, a1) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
  const endDeg = start + sweep * p;
  const [dx, dy] = pt(endDeg);
  return (
    <div data-gauge style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size}>
        <path d={arc(start, start + sweep)} stroke={track} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        {p > 0.005 && <path d={arc(start, Math.max(endDeg, start + 0.5))} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" />}
        <circle cx={dx} cy={dy} r={stroke * 0.62} fill={color} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{children}</div>
    </div>
  );
}

function Ring({ pct, size = 168, stroke = 14, color = COLORS.gold, track = COLORS.raised, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [dash, setDash] = useState(c);
  useEffect(() => {
    const tm = setTimeout(() => setDash(c - (Math.min(100, pct) / 100) * c), 150);
    return () => clearTimeout(tm);
  }, [c, pct]);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={dash}
          style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.4,0,.2,1)" }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{children}</div>
    </div>
  );
}

function MacroBar({ label, value, target, color }) {
  const pct = Math.min(100, (value / target) * 100);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: COLORS.dim, fontFamily: "var(--f-text)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        <span style={{ fontSize: 13, color: COLORS.text, fontFamily: "var(--f-display)", fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0 }}>
          {Math.round(value)}
          <span style={{ color: COLORS.dim, fontWeight: 400 }}> / {target}g</span>
        </span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: COLORS.raised, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 3, transition: "width .6s ease" }} />
      </div>
    </div>
  );
}

function Card({ children, style, onClick }) {
  return (
    <div onClick={onClick} style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 22, padding: 16, borderWidth: 2, boxShadow: "var(--c-cardShadow)", ...style }}>
      {children}
    </div>
  );
}

function Switch({ checked, onChange }) {
  return (
    <div
      onClick={() => onChange(!checked)}
      style={{
        width: 44,
        height: 26,
        borderRadius: 999,
        background: checked ? COLORS.gold : COLORS.raised,
        border: `1px solid ${COLORS.border}`,
        position: "relative",
        cursor: "pointer",
        transition: "background .2s ease",
        flexShrink: 0,
      }}
    >
      <div style={{ position: "absolute", top: 2, left: checked ? 20 : 2, width: 20, height: 20, borderRadius: "50%", background: checked ? COLORS.bg : COLORS.dim, transition: "left .2s ease" }} />
    </div>
  );
}

function Stepper({ value, onChange, step = 1, suffix = "" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div
        onClick={() => onChange(Math.max(0, value - step))}
        style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
      >
        <Minus size={14} color={COLORS.text} />
      </div>
      <span style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text, minWidth: 52, textAlign: "center" }}>
        {value}
        {suffix}
      </span>
      <div
        onClick={() => onChange(value + step)}
        style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
      >
        <Plus size={14} color={COLORS.text} />
      </div>
    </div>
  );
}

function TextField({ value, onChange, placeholder, type = "text" }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      type={type === "number" ? "text" : type}
      inputMode={type === "number" ? "decimal" : undefined}
      style={{ width: "100%", background: COLORS.raised, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "12px 14px", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14, outline: "none" }}
    />
  );
}

function TopBar({ title, lang, setLang, onBack, onSettings, accent = null, onProfile = null, alertCount = 0, profileName = "", onAlerts = null }) {
  // Profil oben rechts (Bild oder Tier-Charakter); ein rotes Ausrufezeichen
  // zeigt offene Erinnerungen von heute an.
  const pub = onProfile ? loadPub() : null;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 20px 8px", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        {onBack && (
          <div onClick={onBack} style={{ cursor: "pointer", flexShrink: 0, padding: 11, margin: -11, display: "flex" }}>
            <ChevronLeft size={22} color={COLORS.text} />
          </div>
        )}
        <h1 style={{ fontFamily: "var(--f-display)", fontSize: onBack ? 21 : 34, fontWeight: 900, letterSpacing: onBack ? -0.2 : -0.4, color: COLORS.text, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</h1>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {onSettings && (
          <div onClick={onSettings} aria-label="Settings" style={{ width: 34, height: 34, borderRadius: 999, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <SettingsIcon size={17} color={COLORS.text} strokeWidth={1.8} />
          </div>
        )}
        {onProfile && (
          <div data-topbar-profile onClick={onProfile} style={{ position: "relative", cursor: "pointer", flexShrink: 0 }}>
            <Avatar avatar={pub && pub.avatar} name={(pub && pub.username) || profileName} size={34} />
            {alertCount > 0 && (
              <span data-topbar-alert title={String(alertCount)} onClick={onAlerts ? (e) => { e.stopPropagation(); onAlerts(); } : undefined} style={{ padding: 0, cursor: "pointer", position: "absolute", top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 9, background: "#E5484D", border: `2px solid ${COLORS.bg}`, color: "#fff", fontFamily: "var(--f-display)", fontSize: 10.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 2px", lineHeight: 1 }}>
                {alertCount > 9 ? "9+" : alertCount}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Gramm-Eingabe: ganze Gramm; "12,5" oder "12.5" wird 12 (nicht 125)
function gramsIn(v) {
  const whole = String(v || "").replace(",", ".").split(".")[0].replace(/\D/g, "");
  return whole ? Number(whole) : 0;
}

function Chip({ label, active, onClick }) {
  return (
    <div onClick={onClick} style={{ padding: "7px 14px", borderRadius: 999, fontFamily: "var(--f-text)", fontSize: 13.5, fontWeight: 700, cursor: "pointer", background: active ? "color-mix(in srgb, var(--c-gold) 22%, var(--c-surface))" : COLORS.surface, color: COLORS.text, border: "2px solid " + (active ? COLORS.gold : COLORS.border), whiteSpace: "nowrap" }}>
      {label}
    </div>
  );
}

// caption above a group of cards (Start screen), with an optional action on the right
function SectionLabel({ children, action, onAction }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "22px 2px 10px" }}>
      <span style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 900, letterSpacing: -0.2, color: COLORS.text }}>{children}</span>
      {action && (
        <span onClick={onAction} style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
          {action}
        </span>
      )}
    </div>
  );
}

function QuickAction({ icon: Icon, label, onClick }) {
  return (
    <div data-quick={label} onClick={onClick} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "13px 4px 11px", borderRadius: 16, background: COLORS.surface, border: "1px solid " + COLORS.border, cursor: "pointer" }}>
      <div style={{ width: 38, height: 38, borderRadius: 12, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon size={19} color={COLORS.gold} />
      </div>
      <span style={{ fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 600, color: COLORS.text, whiteSpace: "nowrap" }}>{label}</span>
    </div>
  );
}

/* ---------------- Onboarding ---------------- */

function AiScanIllustration({ t, kcal, carbs, fat, protein }) {
  const bubble = (label, value, unit, pos) => (
    <div style={{ position: "absolute", ...pos, background: COLORS.bg, border: `2px solid ${COLORS.gold}`, borderRadius: 14, padding: "6px 12px", textAlign: "center", boxShadow: "0 4px 14px rgba(0,0,0,0.08)" }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>
        {value}
        {unit}
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 10.5, color: COLORS.dim }}>{label}</div>
    </div>
  );
  return (
    <div style={{ position: "relative", width: 260, height: 210, margin: "0 auto 22px" }}>
      <div style={{ position: "absolute", left: 60, top: 40, width: 140, height: 140, borderRadius: "50%", background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <UtensilsCrossed size={52} color={COLORS.gold} />
      </div>
      {bubble("kcal", kcal, "", { left: 92, top: 0 })}
      {bubble(t.carbs, carbs, " g", { right: 0, top: 62 })}
      {bubble(t.fat, fat, " g", { left: 0, top: 96 })}
      {bubble(t.protein, protein, " g", { right: 14, bottom: 0 })}
    </div>
  );
}

// ----- Konto: Anmelden / Registrieren (Google, Apple, E-Mail) -----
// Erscheint beim ersten Start nach der Sprachwahl. Das Konto hält Premium über
// Geräte hinweg; die Fitness-Daten bleiben lokal. "Ohne Konto fortfahren" bleibt
// möglich (auch Pflicht fürs Apple-Review).
const AUTH_ERR = { email_taken: "authErrTaken", wrong_login: "authErrWrong", weak_password: "authErrWeak", bad_email: "authErrEmail", too_many: "authErrMany" };

function AuthScreen({ t, compact = false, onDone, onSkip = null }) {
  // Einstieg wie bei grossen Fitness-Apps: erst ein Welcome-Screen (Logo, Slogan,
  // "Konto erstellen" / "Anmelden", Trial-Hinweis), dann das jeweilige Formular.
  const [mode, setMode] = useState(compact ? "register" : "welcome");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [authLegal, setAuthLegal] = useState(null); // AGB/Datenschutz beim Konto-Erstellen
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [cfg, setCfg] = useState({ enabled: true, google: false, apple: false, googleClientId: null });
  const googleDiv = useRef(null);

  useEffect(() => {
    let alive = true;
    fetch(API_BASE + "/api/auth/config")
      .then((r) => r.json())
      // In der installierten App keine Google-Web-Anmeldung: Google sperrt sie in App-Ansichten
      // ("disallowed_useragent"), und Apple verlangt sonst zusätzlich "Sign in with Apple" (Richtlinie 4.8).
      // Dort bleibt die Anmeldung per E-Mail; auf der Webseite bleibt Google.
      .then((c) => alive && setCfg(IS_NATIVE_APP ? { ...c, google: false, apple: false } : c))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const finish = async (res) => {
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.token) {
      onDone({ token: data.token, user: data.user });
      return;
    }
    setErr((AUTH_ERR[data.error] && t[AUTH_ERR[data.error]]) || t.authErrServer);
  };

  // "Weiter mit Google" (Web): Google Identity Services liefert ein ID-Token, das
  // der Server prüft. Der Knopf erscheint erst, wenn GOOGLE_CLIENT_ID gesetzt ist.
  useEffect(() => {
    if (!cfg.google || !cfg.googleClientId || !googleDiv.current) return;
    const init = () => {
      try {
        window.google.accounts.id.initialize({
          client_id: cfg.googleClientId,
          callback: async (resp) => {
            setBusy(true);
            setErr(null);
            try {
              await finish(await fetch(API_BASE + "/api/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: resp.credential, lang: JSON.parse(localStorage.getItem("asfit.lang") || '"de"') }) }));
            } catch {
              setErr(t.authErrServer);
            }
            setBusy(false);
          },
        });
        window.google.accounts.id.renderButton(googleDiv.current, { theme: "outline", size: "large", shape: "pill", width: 300, text: "continue_with" });
      } catch {
        /* GIS nicht verfügbar (offline) */
      }
    };
    if (window.google && window.google.accounts) init();
    else {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = init;
      document.head.appendChild(s);
    }
  }, [cfg.google, cfg.googleClientId]);

  const submit = async () => {
    setErr(null);
    if (!/^\S+@\S+\.\S{2,}$/.test(email.trim())) return setErr(t.authErrEmail);
    if (mode === "register" && password.length < 8) return setErr(t.authErrWeak);
    setBusy(true);
    try {
      await finish(
        await fetch(API_BASE + "/api/auth/" + (mode === "register" ? "register" : "login"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password, name: name.trim(), lang: JSON.parse(localStorage.getItem("asfit.lang") || '"de"') }),
        })
      );
    } catch {
      setErr(t.authErrServer);
    }
    setBusy(false);
  };

  const input = { ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10, fontFamily: "var(--f-text)" };

  // Passwort vergessen: 1) Code per E-Mail anfordern, 2) Code + neues Passwort eingeben (meldet direkt an)
  const sendCode = async () => {
    setErr(null);
    if (!/^\S+@\S+\.\S{2,}$/.test(email.trim())) return setErr(t.authErrEmail);
    setBusy(true);
    try {
      const r = await fetch(API_BASE + "/api/auth/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), lang: JSON.parse(localStorage.getItem("asfit.lang") || '"de"') }) });
      if (r.ok) { setMode("reset"); setCode(""); setPassword(""); }
      else { const d = await r.json().catch(() => ({})); setErr(d.error === "too_many" ? t.authErrMany : t.authErrServer); }
    } catch {
      setErr(t.authErrServer);
    }
    setBusy(false);
  };
  const doReset = async () => {
    setErr(null);
    if (code.replace(/\D/g, "").length !== 6) return setErr(t.authResetBadCode);
    if (password.length < 8) return setErr(t.authErrWeak);
    setBusy(true);
    try {
      const r = await fetch(API_BASE + "/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), code, password }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.token) onDone({ token: d.token, user: d.user });
      else setErr(d.error === "bad_code" ? t.authResetBadCode : d.error === "weak_password" ? t.authErrWeak : d.error === "too_many" ? t.authErrMany : t.authErrServer);
    } catch {
      setErr(t.authErrServer);
    }
    setBusy(false);
  };
  if (mode === "forgot" || mode === "reset") {
    const btn = { width: "100%", background: COLORS.gold, color: "#fff", border: "none", borderRadius: 14, padding: "14px 16px", fontFamily: "var(--f-display)", fontWeight: 800, fontSize: 15, cursor: "pointer", opacity: busy ? 0.6 : 1 };
    return (
      <div data-auth-reset={mode} style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 24px 32px", justifyContent: "center" }}>
        <h2 style={{ fontFamily: "var(--f-display)", fontSize: 24, fontWeight: 800, color: COLORS.text, margin: "0 0 8px" }}>{mode === "forgot" ? t.authForgot : t.authResetTitle}</h2>
        <p style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "0 0 18px", lineHeight: 1.5 }}>{mode === "forgot" ? t.authForgotSub : t.authResetSub.replace("{e}", email.trim())}</p>
        {mode === "forgot" ? (
          <input data-auth-reset-email type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.authEmail} style={input} />
        ) : (
          <>
            <input data-auth-reset-code type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder={t.authResetCode} style={{ ...input, letterSpacing: 6, textAlign: "center", fontWeight: 700 }} />
            <input data-auth-reset-pw type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t.authResetNewPw} style={input} />
          </>
        )}
        {err && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, margin: "0 0 10px" }}>{err}</div>}
        <button data-auth-reset-go disabled={busy} onClick={mode === "forgot" ? sendCode : doReset} style={btn}>
          {busy ? t.authBusy : mode === "forgot" ? t.authForgotSend : t.authResetGo}
        </button>
        {mode === "reset" && (
          <div onClick={sendCode} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.gold, textAlign: "center", marginTop: 14, cursor: "pointer" }}>{t.authResetAgain}</div>
        )}
        <div onClick={() => { setMode("login"); setErr(null); }} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, textAlign: "center", marginTop: 18, cursor: "pointer" }}>
          ← {t.authBack}
        </div>
      </div>
    );
  }

  // Welcome: Logo + Slogan, "Konto erstellen" / "Anmelden", prominenter Trial-Hinweis
  if (mode === "welcome") {
    return (
      <div data-auth-welcome style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 24px 32px", justifyContent: "center" }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <img src="/icon-192.png" alt="ASFIT" style={{ width: 92, height: 92, borderRadius: 26, display: "block", margin: "0 auto 20px", boxShadow: "0 12px 32px rgba(0,0,0,0.35)" }} />
          <h1 style={{ fontFamily: "var(--f-display)", fontSize: 30, fontWeight: 800, color: COLORS.text, margin: 0, letterSpacing: 1 }}>ASFIT</h1>
          <p style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.dim, margin: "10px 0 0", lineHeight: 1.5 }}>{t.authSlogan}</p>
        </div>
        <div data-auth-trial style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 999, padding: "10px 16px", margin: "0 auto 24px", maxWidth: 320 }}>
          <Star size={14} color={COLORS.gold} />
          <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.gold }}>{t.authTrialBadge}</span>
        </div>
        <button
          data-auth-go-register
          onClick={() => setMode("register")}
          style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 16, padding: "16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15.5, cursor: "pointer" }}
        >
          {t.authRegister}
        </button>
        <button
          data-auth-go-login
          onClick={() => setMode("login")}
          style={{ width: "100%", background: "transparent", color: COLORS.text, border: "1.5px solid " + COLORS.border, borderRadius: 16, padding: "15px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer", marginTop: 12 }}
        >
          {t.authTitle}
        </button>
        {cfg.enabled === false && onSkip && (
          <div data-auth-skip onClick={onSkip} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, textAlign: "center", marginTop: 20, cursor: "pointer" }}>
            {t.authSkip}
          </div>
        )}
      </div>
    );
  }

  return (
    <div data-auth style={{ display: "flex", flexDirection: "column", height: compact ? "auto" : "100%", padding: compact ? "0 20px 28px" : "0 24px 28px", justifyContent: compact ? "flex-start" : "center" }}>
      {!compact && (
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <img src="/icon-192.png" alt="ASFIT" style={{ width: 72, height: 72, borderRadius: 20, display: "block", margin: "0 auto 18px" }} />
          <h2 style={{ fontFamily: "var(--f-display)", fontSize: 21, fontWeight: 700, color: COLORS.text, margin: 0 }}>{mode === "register" ? t.authRegister : t.authTitle}</h2>
          <p style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "8px 0 0", lineHeight: 1.5 }}>{t.authSub}</p>
        </div>
      )}

      {cfg.google && <div ref={googleDiv} data-auth-google style={{ display: "flex", justifyContent: "center", marginBottom: 10 }} />}
      {/* Apple-Login wird mit dem iPhone-Build aktiviert (braucht das Apple-Developer-Konto) */}
      {(cfg.google || cfg.apple) && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "6px 0 12px" }}>
          <div style={{ flex: 1, height: 1, background: COLORS.border }} />
          <span style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{t.authOr}</span>
          <div style={{ flex: 1, height: 1, background: COLORS.border }} />
        </div>
      )}

      {mode === "register" && <input data-auth-name value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder={t.authName} autoComplete="name" style={input} />}
      <input data-auth-email type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.authEmail} autoComplete="email" inputMode="email" style={input} />
      <input data-auth-password type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t.authPassword} autoComplete={mode === "register" ? "new-password" : "current-password"} style={input} />
      {err && <div data-auth-error style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, marginBottom: 10 }}>{err}</div>}
      <button
        data-auth-submit
        onClick={submit}
        disabled={busy}
        style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "15px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer", opacity: busy ? 0.6 : 1 }}
      >
        {busy ? t.authBusy : mode === "register" ? t.authRegisterBtn : t.authLoginBtn}
      </button>
      {mode === "register" && (
        <p data-auth-consent style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, lineHeight: 1.55, textAlign: "center", margin: "12px 0 0" }}>
          {t.authConsentPre}{" "}
          <span data-auth-terms onClick={() => setAuthLegal("terms")} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>{t.obLegalTerms}</span> {t.obLegalAnd}{" "}
          <span data-auth-privacy onClick={() => setAuthLegal("privacy")} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>{t.obLegalPrivacy}</span>{t.authConsentPost}
        </p>
      )}
      {authLegal && (
        <div data-auth-legal-view={authLegal} style={{ position: "fixed", inset: 0, zIndex: 1300, background: COLORS.bg, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: "1px solid " + COLORS.border }}>
            <div data-auth-legal-close onClick={() => setAuthLegal(null)} style={{ cursor: "pointer", display: "flex" }}>
              <X size={20} color={COLORS.text} />
            </div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{authLegal === "terms" ? t.setTermsRow : t.settingsPrivacy}</div>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <LegalPageScreen src={authLegal === "terms" ? "/terms.html#en" : "/privacypolicy.html#en"} />
          </div>
        </div>
      )}
      <div
        data-auth-switch
        onClick={() => {
          setMode(mode === "register" ? "login" : "register");
          setErr(null);
        }}
        style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, textAlign: "center", marginTop: 14, cursor: "pointer" }}
      >
        {mode === "register" ? t.authSwitchToLogin : t.authSwitchToRegister}
      </div>
      {mode === "login" && (
        <div data-auth-forgot onClick={() => { setMode("forgot"); setErr(null); }} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, textAlign: "center", marginTop: 12, textDecoration: "underline", cursor: "pointer" }}>
          {t.authForgot}
        </div>
      )}
      {!compact && (
        <div data-auth-back onClick={() => { setMode("welcome"); setErr(null); }} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, textAlign: "center", marginTop: 18, cursor: "pointer" }}>
          ← {t.authBack}
        </div>
      )}
    </div>
  );
}

function Onboarding({ t, lang, setLang, onFinish, country = null, onPickCountry = () => {}, authDone = true, onAuthed = () => {}, onAuthSkip = () => {} }) {
  // Shown once, before anything else — a returning-to-onboarding user (via
  // "replay onboarding" in Settings) has already picked a language, so this
  // doesn't need its own persisted flag; it just gates step 0.
  // Sprache + Land werden automatisch erkannt (detectLang / guessCountry) —
  // der frühere Auswahl-Screen entfällt; ändern geht jederzeit in den Einstellungen.
  const [langChosen] = useState(true);
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState(null);
  const [goal, setGoal] = useState(null);
  const [reason, setReason] = useState(null);
  const [moreGoals, setMoreGoals] = useState([]);
  const [experience, setExperience] = useState(null);
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [target, setTarget] = useState("");
  const [birth, setBirth] = useState({ d: "1", m: "1", y: "2000" });
  const [legal, setLegal] = useState(null); // "terms" | "privacy": page opened from the welcome step
  const [targetDate, setTargetDate] = useState(() => new Date(Date.now() + 84 * 86400000).toISOString().slice(0, 10));
  const [vision3Months, setVision3Months] = useState("");
  const [visionWhy, setVisionWhy] = useState("");
  const [stepsGoal, setStepsGoal] = useState(10000);
  // Wunschfarbe + Profil (Nutzername, Profilbild)
  const [accent, setAccent] = useState(savedAccent() || "asfit"); // Standard: ASFIT-Rot (Farbe des App-Icons)
  const [obMode, setObMode] = useState("ai"); // KI-Gespräch startet direkt; "manuell" bleibt als Link im Gespräch
  const [pubAvatar, setPubAvatar] = useState(() => loadPub().avatar);
  const [pubUsername, setPubUsername] = useState(() => loadPub().username);
  const toggleMoreGoal = (key) => {
    setMoreGoals((g) => (g.includes(key) ? g.filter((x) => x !== key) : [...g, key]));
  };

  const kcalGoal = useMemo(
    () => computeKcalGoal({ gender, age: ageFromBirth(birth), height: Number(height), weight: Number(weight), target: Number(target), goal, targetDate }),
    [gender, birth, height, weight, target, goal, targetDate]
  );
  const daysToGoal = Math.max(1, Math.ceil((new Date(targetDate).getTime() - Date.now()) / 86400000));
  const kgPerWeek = Math.abs(Number(target) - Number(weight)) / (daysToGoal / 7);
  const showsRate = ["cut", "gain", "bulk"].includes(goal) && Number(target) !== Number(weight);

  // Gekürztes Onboarding: nur noch 5 Screens (Willkommen, Geschlecht, Ziel, Zahlen, Fertig).
  // Die Schritt-Nummern bleiben die alten Kennungen; FLOW bestimmt die Reihenfolge.
  const FLOW = [0, 1, 3, 7, 13]; // Farbauswahl (2) entfernt, Wunsch 23.12. // Profil-Schritt (14) entfernt — Wunsch 21.11.
  const flowIdx = FLOW.indexOf(step);
  const LAST_STEP = 13;
  // "Überspringen": sinnvolle Standardwerte setzen und weiter — niemand bleibt hängen
  const skipStep = () => {
    if (step === 1 && !gender) {
      setGender("diverse");
      applyTheme("diverse");
    }
    if (step === 3 && !goal) setGoal("maintain");
    if (step === 7) {
      // Auch beim Überspringen nur sinnvolle Werte übernehmen (30–300 kg, 100–250 cm)
      const num = (v) => Number(String(v || "").replace(",", "."));
      const okW = (v) => num(v) >= 30 && num(v) <= 300;
      const w = okW(weight) ? String(weight) : "80";
      if (!okW(weight)) setWeight(w);
      if (!(num(height) >= 100 && num(height) <= 250)) setHeight("175");
      if (!okW(target)) setTarget(w);
      if (tooYoung) setBirth((b) => ({ ...b, y: String(new Date().getFullYear() - 25) }));
    }
    setStep(FLOW[flowIdx + 1]);
  };
  // Plausible Bereiche statt nur ">0": 500 kg oder 999 cm würden sonst absurde Tagesziele erzeugen.
  const inRange = (v, lo, hi) => Number(v) >= lo && Number(v) <= hi;
  const statsValid = inRange(weight, 30, 300) && inRange(height, 100, 250) && inRange(target, 30, 300);
  const statsOutOfRange = [weight, height, target].some((v) => v !== "" && Number(v) > 0) && !statsValid && [weight, height, target].every((v) => v !== "");
  const tooYoung = ageFromBirth(birth) < 16; // the terms say 16+, so the app does not go on with a younger birthday
  const canContinue = !((step === 1 && !gender) || (step === 3 && !goal) || (step === 7 && (!statsValid || tooYoung)));

  // Language picker comes before everything else, including "Welcome" — a
  // brand-new visitor hasn't chosen DE/EN yet, so both language names are
  // shown together rather than relying on translated copy for this screen.
  if (!langChosen) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 24px 28px", justifyContent: "center" }}>
        <div style={{ textAlign: "center", marginBottom: 30 }}>
          <img src="/icon-192.png" alt="ASFIT" style={{ width: 84, height: 84, borderRadius: 24, display: "block", margin: "0 auto 26px" }} />
          <h2 style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: COLORS.text, margin: 0 }}>Where do you live?</h2>
          <p style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "8px 0 0" }}>Food suggestions and restaurants adapt to your country.</p>
        </div>
        {/* Land gleich beim Start wählbar (für Lebensmittel-Datenbank & Vorschläge); vorbelegt mit dem erkannten Land */}
        <div style={{ marginTop: 16 }}>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6, textAlign: "center" }}>Country</div>
          <select
            data-ob-country
            value={country || ""}
            onChange={(e) => onPickCountry(e.target.value || null)}
            style={{ width: "100%", boxSizing: "border-box", padding: "14px 12px", borderRadius: 14, border: `1.5px solid ${COLORS.border}`, background: COLORS.surface, color: COLORS.text, fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, textAlign: "center", textAlignLast: "center", appearance: "none", cursor: "pointer" }}
          >
            {allCountries(lang).map((c) => (
              <option key={c.code} value={c.code}>
                {flagOf(c.code)} {c.name}
              </option>
            ))}
          </select>
        </div>
        <div
          data-ob-lang-continue
          onClick={() => setLangChosen(true)}
          style={{ marginTop: 22, padding: 16, borderRadius: 16, cursor: "pointer", textAlign: "center", background: COLORS.gold, color: COLORS.bg, fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700 }}
        >
          Continue
        </div>
      </div>
    );
  }

  // Neue Reihenfolge: Nach der Sprachwahl startet SOFORT das KI-Gespräch —
  // ohne Konto. Bezahlt wird nach dem zensierten Plan; das Konto kommt erst
  // NACH der Zahlung (sichert den gekauften Zugang).
  if (obMode === null) {
    return <OnboardModePick lang={lang} onPick={setObMode} />;
  }
  if (obMode === "ai") {
    return (
      // KI-Gespräch immer auf hellem, neutralem Grund (wie ein Sprachassistent), egal welches App-Design aktiv ist
      <div data-ai-neutral style={{ "--c-bg": "#F3F4F6", "--c-surface": "#FFFFFF", "--c-raised": "#ECEEF1", "--c-border": "rgba(17,24,39,0.08)", "--c-text": "#16181D", "--c-dim": "#6B7280", background: "#F3F4F6", color: "#16181D", height: "100%" }}>
      <AiOnboarding
        lang={lang}
        onManual={() => setObMode("manual")}
        onDone={(d) => {
          // Gesammelte Antworten in den normalen Abschluss geben: gleiche Berechnung,
          // gleicher Weg wie beim Formular — danach steht die Paywall (zensiert → Abo → App).
          const birthY = { d: "1", m: "1", y: String(new Date().getFullYear() - (Number(d.age) || 25)) };
          const kcal = computeKcalGoal({ gender: d.gender, age: Number(d.age) || 25, height: Number(d.height), weight: Number(d.weight), target: Number(d.target), goal: d.goal, targetDate });
          if (accent) saveAccent(accent);
          savePub({ ...loadPub(), username: (d.name || "").toLowerCase(), avatar: pubAvatar });
          onFinish({
            name: d.name || "",
            gender: d.gender || "diverse",
            weight: Number(d.weight) || 80,
            height: Number(d.height) || 175,
            target: Number(d.target) || Number(d.weight) || 80,
            goal: d.goal || "maintain",
            birth: birthY,
            age: Number(d.age) || 25,
            targetDate,
            reason: null,
            moreGoals: [],
            experience: null,
            kcalGoal: kcal,
            macroTargets: computeMacroTargets(kcal),
            vision3Months: "",
            visionWhy: "",
            stepsGoal,
          });
        }}
      />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: "0 24px 28px" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "16px 0 0" }}>
        {/* Sprachwechsel auch mitten im Onboarding: kleines Auswahl-Menü statt DE/EN-Pille */}
        <select
          data-ob-lang-switch
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          style={{ display: LANG_LIST.length > 1 ? undefined : "none", background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 999, padding: "6px 12px", fontSize: 11.5, fontWeight: 600, fontFamily: "var(--f-display)", color: COLORS.text, appearance: "none", cursor: "pointer" }}
        >
          {LANG_LIST.map((l) => (
            <option key={l.code} value={l.code}>
              {l.code.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {step > 0 && (
        <div style={{ display: "flex", gap: 6, margin: "22px 0 4px" }}>
          {FLOW.slice(1).map((s, i) => (
            <div key={s} style={{ height: 3, borderRadius: 2, flex: 1, background: i < flowIdx ? COLORS.gold : COLORS.border }} />
          ))}
        </div>
      )}

      {/* Mittig, aber scrollbar, wenn der Inhalt höher ist (kleine iPhones): Abstandhalter statt justifyContent center */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflowY: "auto", paddingBottom: 8 }}>
        <div style={{ flex: "1 0 0" }} />
        {step === 0 && (
          <div style={{ textAlign: "center" }}>
            <img src="/icon-192.png" alt="ASFIT" style={{ width: 84, height: 84, borderRadius: 24, display: "block", margin: "0 auto 26px" }} />
            <h2 style={{ fontFamily: "var(--f-display)", fontSize: 26, fontWeight: 700, color: COLORS.text, margin: "0 0 10px" }}>{t.obWelcomeTitle}</h2>
            <p style={{ fontFamily: "var(--f-text)", fontSize: 14.5, color: COLORS.dim, margin: 0 }}>{t.obWelcomeSub}</p>
            <p data-ob-legal style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, margin: "26px 0 0", lineHeight: 1.55 }}>
              {t.obLegalPre.replace("{b}", t.obStart)}{" "}
              <span data-ob-terms onClick={() => setLegal("terms")} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>{t.obLegalTerms}</span> {t.obLegalAnd}{" "}
              <span data-ob-privacy onClick={() => setLegal("privacy")} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>{t.obLegalPrivacy}</span>.
            </p>
            <p data-ob-medical style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, margin: "10px 0 0", lineHeight: 1.55 }}>{t.obMedical}</p>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text, margin: "0 0 6px" }}>{t.obGenderTitle}</h2>
            <p style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "0 0 22px" }}>{t.obGenderSub}</p>
            {[
              { key: "female", title: t.obGenderFemale },
              { key: "male", title: t.obGenderMale },
              { key: "diverse", title: t.obGenderDiverse },
            ].map(({ key, title }) => (
              <div key={key} onClick={() => { setGender(key); applyTheme(key); }} style={{ padding: 18, borderRadius: 16, marginBottom: 12, cursor: "pointer", textAlign: "center", background: gender === key ? COLORS.goldSoft : COLORS.surface, border: `1.5px solid ${gender === key ? COLORS.gold : COLORS.border}` }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 600, color: COLORS.text }}>{title}</div>
              </div>
            ))}
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text, margin: "0 0 6px" }}>{soc(lang).pickColor}</h2>
            <p style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "0 0 22px", lineHeight: 1.5 }}>{soc(lang).pickColorSub}</p>
            <AccentPicker
              lang={lang}
              value={accent}
              onPick={(id) => {
                setAccent(id);
                saveAccent(id);
                applyTheme(gender || "diverse");
              }}
            />
          </div>
        )}

        {/* Profil-Schritt (14) entfernt — „Dein Profil" gibt es nicht mehr (Wunsch 21.11.) */}

        {step === 3 && (
          <div>
            <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text, margin: "0 0 6px" }}>{t.obGoalTitle}</h2>
            <p style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "0 0 22px" }}>{t.obGoalSub}</p>
            {[
              { key: "cut", icon: TrendingDown, title: t.obGoalCut, sub: t.obGoalCutSub },
              { key: "maintain", icon: Equal, title: t.obGoalMaintain, sub: t.obGoalMaintainSub },
              { key: "gain", icon: TrendingUp, title: t.obGoalGain, sub: t.obGoalGainSub },
              { key: "bulk", icon: Dumbbell, title: t.obGoalBulk, sub: t.obGoalBulkSub },
              { key: "other", icon: Smile, title: t.obGoalOther, sub: t.obGoalOtherSub },
            ].map(({ key, icon: Icon, title, sub }) => (
              <div key={key} onClick={() => setGoal(key)} style={{ display: "flex", alignItems: "center", gap: 14, padding: 15, borderRadius: 16, marginBottom: 12, cursor: "pointer", background: goal === key ? COLORS.goldSoft : COLORS.surface, border: `1.5px solid ${goal === key ? COLORS.gold : COLORS.border}` }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon size={19} color={goal === key ? COLORS.gold : COLORS.dim} />
                </div>
                <div>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 600, color: COLORS.text }}>{title}</div>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{sub}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 7 && (
          <div>
            <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text, margin: "0 0 6px" }}>{t.obStatsTitle}</h2>
            <p style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "0 0 22px" }}>{t.obStatsSub}</p>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6 }}>{t.obNameLabel}</div>
              <TextField value={name} onChange={setName} placeholder={t.obNamePlaceholder} />
            </div>
            {[
              { label: t.obWeight, val: weight, set: setWeight },
              { label: t.obHeight, val: height, set: setHeight },
              { label: t.obTarget, val: target, set: setTarget },
            ].map((f, i) => (
              <div key={i} style={{ marginBottom: 14 }}>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6 }}>{f.label}</div>
                <TextField value={f.val} onChange={f.set} type="number" />
              </div>
            ))}
            {/* Geburtsjahr reicht für die Kalorienrechnung — der volle Geburtstag ist nicht nötig */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6 }}>{t.obYear}</div>
              <select data-ob-year value={birth.y} onChange={(e) => setBirth((bth) => ({ ...bth, y: e.target.value }))} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", padding: "12px 10px" }}>
                {Array.from({ length: 90 }, (_, i) => new Date().getFullYear() - 10 - i).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {tooYoung && <div data-ob-too-young style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.coral, margin: "0 0 10px", lineHeight: 1.5 }}>{t.obTooYoung}</div>}
            {statsOutOfRange && (
              <div data-ob-stats-range style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, marginTop: 2 }}>{t.obStatsRange}</div>
            )}
          </div>
        )}

        {step === 13 && (
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: COLORS.goldSoft, margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Check size={28} color={COLORS.gold} />
            </div>
            <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text, margin: "0 0 8px" }}>{t.obConfirmTitle}</h2>
            <p style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "0 0 16px" }}>{t.obConfirmSub}</p>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 42, fontWeight: 700, color: COLORS.gold }}>
              {kcalGoal}
              <span style={{ fontSize: 15, color: COLORS.dim, fontWeight: 500 }}> kcal</span>
            </div>
          </div>
        )}
        <div style={{ flex: "1 0 0" }} />
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        {step > 0 && (
          <button onClick={() => setStep(FLOW[flowIdx - 1])} style={{ flex: "0 0 auto", background: "transparent", border: `1px solid ${COLORS.border}`, color: COLORS.dim, borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
            {t.back}
          </button>
        )}
        <button
          disabled={!canContinue}
          onClick={() => {
            if (step === LAST_STEP) {
              // Wunschfarbe + öffentliches Profil sichern (bleiben auch ohne Server erhalten)
              if (accent) saveAccent(accent);
              savePub({ ...loadPub(), username: pubUsername.trim(), avatar: pubAvatar });
            }
            return step === LAST_STEP
              ? onFinish({
                  name: name.trim() || pubUsername.trim(),
                  avatarUrl: pubAvatar && pubAvatar.type === "photo" ? pubAvatar.data : undefined,
                  gender,
                  weight: Number(weight),
                  height: Number(height),
                  target: Number(target),
                  goal,
                  birth,
                  age: ageFromBirth(birth),
                  targetDate,
                  reason,
                  moreGoals,
                  experience,
                  kcalGoal,
                  macroTargets: computeMacroTargets(kcalGoal),
                  vision3Months: vision3Months.trim(),
                  visionWhy: visionWhy.trim(),
                  stepsGoal,
                })
              : setStep(FLOW[flowIdx + 1]);
          }}
          style={{
            flex: 1,
            background: canContinue ? COLORS.gold : COLORS.raised,
            color: canContinue ? COLORS.bg : COLORS.dim,
            border: "none",
            borderRadius: 14,
            padding: "14px 18px",
            fontFamily: "var(--f-display)",
            fontWeight: 700,
            fontSize: 14.5,
            cursor: canContinue ? "pointer" : "default",
          }}
        >
          {step === 0 ? t.obStart : step === LAST_STEP ? t.obFinish : t.next}
        </button>
      </div>
      {/* "Später einrichten": jeder Zwischenschritt ist überspringbar (Standardwerte) */}
      {[1, 2, 3, 7, 14].includes(step) && (
        <div data-ob-skip onClick={skipStep} style={{ textAlign: "center", marginTop: 14, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>
          {t.obStepsSkip}
        </div>
      )}
      {legal && (
        <div data-ob-legal-view={legal} style={{ position: "fixed", inset: 0, zIndex: 1200, background: COLORS.bg, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: "1px solid " + COLORS.border }}>
            <div data-ob-legal-close onClick={() => setLegal(null)} style={{ cursor: "pointer", display: "flex" }}>
              <X size={20} color={COLORS.text} />
            </div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{legal === "terms" ? t.setTermsRow : t.settingsPrivacy}</div>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <LegalPageScreen src={legal === "terms" ? "/terms.html#en" : "/privacypolicy.html#en"} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Main tab screens ---------------- */

function WaterCard({ t, waterMl, goalMl, lastMl, onAdd, onUndo, onSaveGoal }) {
  const pct = Math.min(100, (waterMl / goalMl) * 100);
  const [custom, setCustom] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const customVal = parseInt(custom, 10);
  const customOk = customVal > 0 && customVal <= 5000;
  const chip = { flex: 1, background: COLORS.raised, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "9px 4px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" };
  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconBubble icon={GlassWater} color="#06B6D4" size={36} />
          <span style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 600, color: COLORS.text }}>{t.waterTitle}</span>
        </div>
        <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text, whiteSpace: "nowrap" }}>
          {(waterMl / 1000).toFixed(2).replace(/\.?0+$/, "")}
          <span onClick={() => { setGoalInput(String(goalMl)); setEditingGoal(!editingGoal); }} style={{ color: COLORS.teal, fontWeight: 600, cursor: "pointer", textDecoration: "underline dotted" }}> / {(goalMl / 1000).toFixed(2).replace(/\.?0+$/, "")} L</span>
        </span>
      </div>
      {editingGoal && (
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input type="number" inputMode="numeric" value={goalInput} onChange={(e) => setGoalInput(e.target.value)} placeholder={t.waterGoalPh} style={{ ...numInputStyle, flex: 1 }} />
          <button
            onClick={() => {
              const v = parseInt(goalInput, 10);
              if (v >= 500 && v <= 10000) { onSaveGoal(v); setEditingGoal(false); }
            }}
            style={{ background: COLORS.teal, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
          >
            {t.waterSave}
          </button>
        </div>
      )}
      <div style={{ height: 10, borderRadius: 5, background: COLORS.raised, overflow: "hidden", marginBottom: 12 }}>
        <div style={{ height: "100%", width: `${pct}%`, background: COLORS.teal, borderRadius: 5, transition: "width .5s ease" }} />
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        {[200, 250, 330, 500].map((ml) => (
          <button key={ml} onClick={() => onAdd(ml)} style={chip}>+ {ml}</button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span data-water-custom onClick={() => setShowCustom((v) => !v)} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: 600, color: COLORS.teal, cursor: "pointer" }}>
          + {t.waterCustomLink}
        </span>
        {waterMl > 0 && (
          <span onClick={onUndo} style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, cursor: "pointer", textDecoration: "underline" }}>
            {t.waterUndo}{lastMl ? " (−" + lastMl + " ml)" : ""}
          </span>
        )}
      </div>
      {showCustom && (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input
            type="number"
            inputMode="numeric"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && customOk) { onAdd(customVal); setCustom(""); } }}
            placeholder={t.waterCustomPh}
            style={{ ...numInputStyle, flex: 1, minWidth: 0 }}
          />
          <button
            onClick={() => { if (customOk) { onAdd(customVal); setCustom(""); } }}
            disabled={!customOk}
            style={{ background: customOk ? COLORS.teal : COLORS.raised, color: customOk ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: customOk ? "pointer" : "default", whiteSpace: "nowrap" }}
          >
            {t.waterAddBtn}
          </button>
        </div>
      )}
    </Card>
  );
}

// ---------------- Weekly check-in ----------------
// Weekly Auto-Review (Premium): konkrete Empfehlungen für die nächste Woche aus den Zahlen der letzten 7 Tage
function weeklyRecs(t, review) {
  const recs = [];
  if (review.tracked < 6) recs.push(t.warTrack.replace("{n}", review.tracked));
  if (review.workouts < 3) recs.push(t.warTrain.replace("{n}", review.workouts));
  else recs.push(t.warTrainGood.replace("{n}", review.workouts));
  if (review.tracked >= 4 && review.proteinDays < 5) recs.push(t.warProtein.replace("{n}", review.proteinDays));
  if (review.avgSteps > 0 && review.avgSteps < 8000) recs.push(t.warSteps.replace("{n}", numFmt(review.avgSteps)));
  return recs.slice(0, 3);
}

function WeeklyReviewCard({ t, review, mode = "home", onApply, onDone, premium = false, onUpsell = () => {} }) {
  const s = review.suggestion;
  const w = review.slopePerWeek;
  const f1 = (v) => dec(Math.round(v * 10) / 10);
  const sign = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + f1(Math.abs(n));
  const raw = t["wr_" + s.type + "_" + s.group] || t["wr_" + s.type] || "";
  const text = raw.replace("{n}", Math.abs(s.delta || 0)).replace("{w}", w === null ? "" : f1(Math.abs(w))).replace("{a}", review.avgKcal).replace("{g}", review.kcalGoal);
  const stat = (v, l) => (
    <div style={{ flex: 1, minWidth: 0, background: COLORS.raised, borderRadius: 12, padding: "9px 4px", textAlign: "center" }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, whiteSpace: "nowrap" }}>{v}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 10.5, color: COLORS.dim, marginTop: 1 }}>{l}</div>
    </div>
  );
  const shareImage = async () => {
    // Share-Karte ohne Gewichtsdaten: nur Konsequenz-Werte, die man gern zeigt
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--c-gold").trim() || "#E4A64C";
    const blob = await renderShareCard(
      "week",
      {
        title: t.wrTitle,
        date: new Date().toLocaleDateString(isDE(t) ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric" }),
        lines: [
          { label: t.wrShareTracked, value: review.tracked + "/7" },
          { label: t.wrWorkouts, value: review.workouts + "×" },
          { label: t.wrAvgKcal, value: review.avgKcal },
          { label: t.wrAvgProtein, value: review.avgProtein + " g" },
        ],
      },
      accent
    );
    if (blob) await shareCardBlob(blob, "ASFIT · " + t.wrTitle, "asfit-woche.png");
  };
  return (
    <div data-weekly-review>
      <Card style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>{t.wrTitle}</div>
          {s.type !== "needData" && (
            <span data-wr-share onClick={shareImage} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
              <Share2 size={13} /> {t.shareAsImage}
            </span>
          )}
        </div>
        {s.type !== "needData" && (
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            {stat(review.avgKcal, t.wrAvgKcal)}
            {stat(review.avgProtein + " g", t.wrAvgProtein)}
            {stat(review.workouts + "×", t.wrWorkouts)}
            {stat(w === null ? "–" : (w > 0 ? "+" : w < 0 ? "−" : "") + f1(Math.abs(w)), t.wrWeightWeek)}
          </div>
        )}
        <div data-wr-text style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text, lineHeight: 1.5 }}>{text}</div>
        {/* Weekly Auto-Review (Premium): persönliche Empfehlungen für die nächste Woche */}
        {s.type !== "needData" &&
          (premium ? (
            (() => {
              const recs = weeklyRecs(t, review);
              if (!recs.length) return null;
              return (
                <div data-wr-auto style={{ marginTop: 12, background: COLORS.raised, borderRadius: 12, padding: "11px 12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 7 }}>
                    <Star size={12} color={COLORS.gold} />
                    <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.warTitle}</span>
                  </div>
                  {recs.map((r, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: i < recs.length - 1 ? 6 : 0 }}>
                      <span style={{ color: COLORS.gold, fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 12.5 }}>•</span>
                      <span style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.text, lineHeight: 1.45 }}>{r}</span>
                    </div>
                  ))}
                </div>
              );
            })()
          ) : (
            <div style={{ marginTop: 12 }}>
              <PremiumLock t={t} label={t.wrAutoTitle} onUpsell={onUpsell} />
            </div>
          ))}
        {s.delta !== 0 && onApply && (
          <button data-wr-apply onClick={() => onApply(s.delta)} style={{ width: "100%", marginTop: 12, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
            {t.wrApply.replace("{n}", sign(s.delta))}
          </button>
        )}
        {mode === "home" && onDone && (
          <div data-wr-done onClick={onDone} style={{ marginTop: 12, textAlign: "center", fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>
            {s.delta !== 0 ? t.wrKeep : t.wrGotIt}
          </div>
        )}
      </Card>
    </div>
  );
}

// ---------------- Body measurements ----------------
const MEASURE_KINDS = [
  { k: "waist", unit: "cm" },
  { k: "chest", unit: "cm" },
  { k: "hips", unit: "cm" },
  { k: "arm", unit: "cm" },
  { k: "thigh", unit: "cm" },
  { k: "fat", unit: "%" },
];
function MeasuresCard({ t, lang, measures, onAdd, onDelete, rangeDays }) {
  const [k, setK] = useState("waist");
  const [val, setVal] = useState("");
  const kind = MEASURE_KINDS.find((m) => m.k === k);
  const all = measures.filter((m) => m.key === k).sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const shown = all.filter((m) => rangeDays === Infinity || Date.now() - new Date(m.dateISO).getTime() <= rangeDays * 86400000);
  const latest = all.length ? all[all.length - 1] : null;
  const first = all.length > 1 ? all[0] : null;
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(localeOf(lang), { day: "numeric", month: "short", year: "numeric" });
  const fmt = (v) => dec(Math.round(v * 10) / 10);
  const save = () => {
    const v = parseFloat(val.replace(",", "."));
    if (v > 0 && v < (k === "fat" ? 75 : 300)) {
      onAdd(k, v);
      setVal("");
    }
  };
  const delta = latest && first ? Math.round((latest.value - first.value) * 10) / 10 : null;
  return (
    <div data-measures>
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
          <span style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 600, color: COLORS.text }}>{t.measuresTitle}</span>
          {latest && (
            <span style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.coral }}>
              {fmt(latest.value)} <span style={{ fontSize: 12, color: COLORS.dim, fontWeight: 400 }}>{kind.unit}</span>
            </span>
          )}
        </div>
        <div data-measure-kinds style={{ display: "flex", gap: 8, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}>
          {MEASURE_KINDS.map((m) => (
            <Chip key={m.k} label={t["measure_" + m.k]} active={k === m.k} onClick={() => setK(m.k)} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input data-measure-input type="text" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") save(); }} placeholder={t.measuresPh + " (" + kind.unit + ")"} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
          <button data-measure-save onClick={save} style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
            {t.saveWeight}
          </button>
        </div>
        {shown.length >= 2 ? (
          <LineChart points={shown.map((m) => m.value)} color={COLORS.coral} unit={kind.unit} />
        ) : (
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>{t.measuresNeedMore}</div>
        )}
        {delta !== null && (
          <div data-measure-delta style={{ marginTop: 10, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: delta === 0 ? COLORS.dim : COLORS.teal }}>
            {delta > 0 ? "+" : delta < 0 ? "−" : ""}{fmt(Math.abs(delta))} {kind.unit} {t.measuresSince}
          </div>
        )}
        {all.length > 0 && (
          <div style={{ marginTop: 12, maxHeight: 170, overflowY: "auto", borderTop: "1px solid " + COLORS.border }}>
            {[...all].reverse().map((m, i) => (
              <div key={m.dateISO + i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 2px", borderBottom: "1px solid " + COLORS.border }}>
                <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{fmtDate(m.dateISO)}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{fmt(m.value)} {kind.unit}</span>
                  <div onClick={() => onDelete(m.dateISO, m.key)} style={{ cursor: "pointer", padding: 4 }}>
                    <X size={14} color={COLORS.dim} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// ---------------- Fasting timer ----------------
const FAST_PLANS = [14, 16, 18, 20];
const FAST_INIT = { plan: 16, active: null, history: [] };
const fastHm = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
};
const fastClock = (ms, lang) => new Date(ms).toLocaleTimeString(localeOf(lang), { hour: "2-digit", minute: "2-digit" });

function FastingScreen({ t, lang }) {
  const [fast, setFast] = usePersisted("fast", FAST_INIT);
  const [now, setNow] = useState(Date.now());
  const [ago, setAgo] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);
  const a = fast.active;
  const hours = a ? a.hours : fast.plan;
  const targetMs = hours * 3600000;
  const elapsed = a ? Math.max(0, now - a.start) : 0;
  const reached = !!a && elapsed >= targetMs;
  const alarm = alarmCfg(fast);
  const setAlarm = (patch) => {
    unlockAudio();
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission();
    } catch {
      /* no web notifications here */
    }
    setFast((f) => ({ ...f, alarm: { ...alarmCfg(f), ...patch } }));
  };
  // Installed app: the alarm is a local notification, so it also comes with the app closed (planned again whenever fast or switches change)
  const endKey = a ? a.start + "-" + a.hours : "";
  useEffect(() => {
    if (!IS_NATIVE_APP) return;
    (async () => {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        await LocalNotifications.cancel({ notifications: [{ id: FAST_NOTIF_END }, { id: FAST_NOTIF_SOON }] });
        const plan = fastAlarmPlan(a, alarm, Date.now());
        if (!plan.length) return;
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== "granted") return;
        await LocalNotifications.schedule({
          notifications: plan.map((p) => ({
            id: p.id,
            title: p.kind === "end" ? t.fastNotifEndTitle : t.fastNotifSoonTitle,
            body: (p.kind === "end" ? t.fastNotifEndBody : t.fastNotifSoonBody).replace("{a}", a.hours).replace("{b}", 24 - a.hours),
            schedule: { at: new Date(p.at), allowWhileIdle: true },
          })),
        });
      } catch {
        /* notifications are optional */
      }
    })();
  }, [endKey, alarm.end, alarm.soon, lang]);
  // web / iPhone home-screen app: a calendar entry with an alarm is the way to be told with the app closed
  const saveIcs = () => {
    try {
      const txt = icsForFast(a, alarm, { title: t.fastNotifEndTitle, body: t.fastNotifEndBody.replace("{a}", a.hours).replace("{b}", 24 - a.hours), soon: t.fastNotifSoonTitle });
      const url = URL.createObjectURL(new Blob([txt], { type: "text/calendar;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "asfit-fasting.ics";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      /* no download possible */
    }
  };
  const start = () => {
    unlockAudio();
    const t0 = Date.now(); // one moment for both, so "started 2 h ago" shows 2 h 00 min right away
    setFast((f) => ({ ...f, active: { start: t0 - ago * 3600000, hours: f.plan } }));
    setNow(t0);
  };
  const stop = () => setFast((f) => (f.active ? { ...f, active: null, history: [{ start: f.active.start, end: Date.now(), hours: f.active.hours }, ...f.history].slice(0, 60) } : f));
  const week = fast.history.filter((h) => Date.now() - h.end <= 7 * 86400000);
  const wk = week.filter((h) => h.end - h.start >= h.hours * 3600000 - 60000).length;
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, lineHeight: 1.5 };
  const dur = (ms) => Math.floor(ms / 3600000) + " h " + String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0") + " min";
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div data-fast-plans style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 20 }}>
        {FAST_PLANS.map((h) => (
          <Chip key={h} label={h + ":" + (24 - h)} active={hours === h} onClick={() => !a && setFast((f) => ({ ...f, plan: h }))} />
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
        <Ring pct={a ? (elapsed / targetMs) * 100 : 0} size={210} stroke={14} color={reached ? COLORS.teal : COLORS.gold}>
          <div style={{ textAlign: "center" }}>
            {a ? (
              <>
                <div data-fast-main style={{ fontFamily: "var(--f-display)", fontSize: reached ? 20 : 34, fontWeight: 700, color: COLORS.text, lineHeight: 1.1 }}>{reached ? "✓ " + t.fastReached : fastHm(targetMs - elapsed)}</div>
                <div style={{ ...small, marginTop: 6 }}>{reached ? t.fastEatNow : t.fastLeft}</div>
              </>
            ) : (
              <>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 34, fontWeight: 700, color: COLORS.text, lineHeight: 1.1 }}>{hours}:{24 - hours}</div>
                <div style={{ ...small, marginTop: 6 }}>{n2(t.fastPlanText, hours, 24 - hours)}</div>
              </>
            )}
          </div>
        </Ring>
      </div>
      {a ? (
        <>
          <div data-fast-info style={{ textAlign: "center", ...small, marginBottom: 16 }}>
            {t.fastSince.replace("{t}", dur(elapsed))} · {t.fastEndsAt.replace("{t}", fastClock(a.start + targetMs, lang))}
          </div>
          <button data-fast-stop onClick={stop} style={{ width: "100%", background: reached ? COLORS.gold : COLORS.raised, color: reached ? COLORS.bg : COLORS.text, border: "1px solid " + (reached ? COLORS.gold : COLORS.border), borderRadius: 14, padding: "14px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
            {t.fastStop}
          </button>
        </>
      ) : (
        <>
          <div style={{ ...small, textAlign: "center", marginBottom: 8 }}>{t.fastAgo}</div>
          <div data-fast-ago style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 16 }}>
            {[0, 1, 2, 4].map((h) => (
              <Chip key={h} label={h === 0 ? t.fastNow : h + " h"} active={ago === h} onClick={() => setAgo(h)} />
            ))}
          </div>
          <button data-fast-start onClick={start} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
            {t.fastStart}
          </button>
        </>
      )}

      <div data-fast-alarm style={{ marginTop: 18 }}>
        <Card>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 12 }}>{t.fastAlarmTitle}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
            <span style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{t.fastAlarmEnd}</span>
            <div data-fast-alarm-end style={{ display: "flex", gap: 6 }}>
              <Chip label={t.optOn} active={alarm.end} onClick={() => setAlarm({ end: true })} />
              <Chip label={t.seasonOff} active={!alarm.end} onClick={() => setAlarm({ end: false })} />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
            <span style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{t.fastAlarmSoon}</span>
            <div data-fast-alarm-soon style={{ display: "flex", gap: 6 }}>
              <Chip label={t.optOn} active={alarm.soon} onClick={() => setAlarm({ soon: true })} />
              <Chip label={t.seasonOff} active={!alarm.soon} onClick={() => setAlarm({ soon: false })} />
            </div>
          </div>
          <div style={{ ...small, fontSize: 11.5 }}>{IS_NATIVE_APP ? t.fastAlarmNative : t.fastAlarmWeb}</div>
          {!IS_NATIVE_APP && a && (alarm.end || alarm.soon) && (
            <div data-fast-ics onClick={saveIcs} style={{ marginTop: 10, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
              {t.fastIcs}
            </div>
          )}
        </Card>
      </div>

      <SectionLabel>{t.fastHistory}</SectionLabel>
      {fast.history.length === 0 ? (
        <div style={small}>{t.fastEmpty}</div>
      ) : (
        <>
          <div data-fast-rate style={{ ...small, marginBottom: 8 }}>{t.fastRate.replace("{a}", wk).replace("{b}", week.length)}</div>
          <Card style={{ padding: 4 }}>
            {fast.history.slice(0, 7).map((h, i, arr) => {
              const ok = h.end - h.start >= h.hours * 3600000 - 60000;
              return (
                <div key={h.start} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 12px", borderBottom: i < arr.length - 1 ? "1px solid " + COLORS.border : "none" }}>
                  <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{new Date(h.start).toLocaleDateString(localeOf(lang), { weekday: "short", day: "numeric", month: "short" })}</span>
                  <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: ok ? COLORS.teal : COLORS.text }}>{dur(h.end - h.start)} {ok ? "✓" : ""}</span>
                </div>
              );
            })}
          </Card>
        </>
      )}
      {/* Ärztlicher Hinweis auf Wunsch des Betreibers entfernt (21.11.) — die allgemeinen
          Gesundheitshinweise stehen weiterhin in Nutzungsbedingungen und Onboarding */}
    </div>
  );
}
const n2 = (s, a, b) => String(s).replace("{a}", a).replace("{b}", b);

// small card on the start screen while a fast is running
function FastHomeCard({ t, onOpen }) {
  const [fast] = usePersisted("fast", FAST_INIT);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const a = fast.active;
  if (!a) return null;
  const targetMs = a.hours * 3600000;
  const elapsed = Math.max(0, now - a.start);
  const reached = elapsed >= targetMs;
  return (
    <div data-fast-card>
      <Card onClick={onOpen} style={{ marginBottom: 12, cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Timer size={22} color={COLORS.text} strokeWidth={1.8} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.fastTitle} · {a.hours}:{24 - a.hours}</div>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: reached ? COLORS.teal : COLORS.dim, marginTop: 2 }}>{reached ? t.fastHomeReached : t.fastHomeLeft.replace("{t}", fastHm(targetMs - elapsed))}</div>
          </div>
          <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
        </div>
        <div style={{ height: 6, borderRadius: 3, background: COLORS.raised, overflow: "hidden", marginTop: 10 }}>
          <div style={{ height: "100%", width: Math.min(100, (elapsed / targetMs) * 100) + "%", background: reached ? COLORS.teal : COLORS.gold, borderRadius: 3 }} />
        </div>
      </Card>
    </div>
  );
}

// rings while the app is open: banner, beeps, vibration and (if allowed) a system notification when the fast is over
function FastWatcher({ t, lang, offset = 0, onOpen }) {
  const [due, setDue] = useState(null);
  useEffect(() => {
    const check = () => {
      try {
        const fast = JSON.parse(localStorage.getItem("asfit.fast") || "null");
        if (!fast || !fast.active) {
          setDue((d) => (d ? null : d));
          return;
        }
        const fired = JSON.parse(localStorage.getItem("asfitcache.fastFired") || "null");
        const rung = fastAlarmsDue(fast.active, alarmCfg(fast), fired, Date.now());
        if (!rung.length) return;
        localStorage.setItem("asfitcache.fastFired", JSON.stringify(markFired(fast.active, fired, rung)));
        const kind = rung.includes("end") ? "end" : "soon";
        setDue(kind);
        beep(880, 250);
        setTimeout(() => beep(1175, 400), 350);
        try {
          if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
        } catch {
          /* no vibration */
        }
        try {
          if (document.hidden && typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification(kind === "end" ? t.fastNotifEndTitle : t.fastNotifSoonTitle, { body: (kind === "end" ? t.fastNotifEndBody : t.fastNotifSoonBody).replace("{a}", fast.active.hours).replace("{b}", 24 - fast.active.hours) });
          }
        } catch {
          /* no system notification */
        }
      } catch {
        /* storage unavailable */
      }
    };
    check();
    const id = setInterval(check, 15000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [lang]);
  if (!due) return null;
  return (
    <div data-fast-banner={due} style={{ position: "fixed", top: "calc(env(safe-area-inset-top) + " + (8 + offset) + "px)", left: 12, right: 12, maxWidth: 366, margin: "0 auto", background: due === "end" ? COLORS.teal : COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "9px 10px 9px 14px", display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)", zIndex: 1190 }}>
      <span style={{ flex: 1 }}>{due === "end" ? t.fastBannerEnd : t.fastBannerSoon}</span>
      <span data-fast-banner-open onClick={() => { setDue(null); onOpen(); }} style={{ cursor: "pointer", background: COLORS.bg, color: COLORS.text, borderRadius: 8, padding: "6px 12px", fontSize: 12 }}>
        {t.fastBannerOpen}
      </span>
      <span data-fast-banner-close aria-label={t.fastBannerClose} onClick={() => setDue(null)} style={{ cursor: "pointer", padding: "4px 6px", fontSize: 15 }}>
        ✕
      </span>
    </div>
  );
}

// ---------------- Meal plan with shopping list (AI) ----------------
const MP_DIETS = ["none", "vegetarian", "vegan", "pescatarian"];

function MealPlanScreen({ t, lang, targets, onAddToMeal }) {
  const { code: cc } = useCountry();
  const [plan, setPlan] = usePersisted("mealplan", null);
  const [form, setForm] = useState({ days: 5, meals: 4, diet: "none", dislikes: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [view, setView] = useState("plan");
  const [dayIdx, setDayIdx] = useState(0);
  const [open, setOpen] = useState(null);
  const [added, setAdded] = useState({});
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, lineHeight: 1.5 };
  const locale = localeOf(lang);
  const slotLabel = { breakfast: t.breakfast, lunch: t.lunch, dinner: t.dinner, snacks: t.snacks };

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 170000);
    try {
      const res = await fetch(API_BASE + "/api/mealplan", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeadersGlobal() },
        body: JSON.stringify({ lang, days: form.days, meals: form.meals, diet: form.diet, dislikes: form.dislikes, kcal: targets.kcal, protein: targets.protein, carbs: targets.carbs, fat: targets.fat, country: cc || undefined }),
        signal: ctl.signal,
      });
      if (res.status === 429) return (await aiQuotaStop(res)) ? setMsg(null) : setMsg(t.mpLimit);
      if (res.status === 503) return setMsg(t.mpOff);
      if (!res.ok) return setMsg(t.mpErr);
      const d = await res.json();
      setPlan({ createdAt: Date.now(), days: d.days, shopping: d.shopping || [], targets: d.targets, diet: d.diet, truncated: !!d.truncated, checked: {} });
      setDayIdx(0);
      setView("plan");
      setOpen(null);
      setAdded({});
    } catch {
      setMsg(t.mpErr);
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  };

  const foodOf = (m) => ({ name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat });
  const addMeal = (di, mi, m) => {
    onAddToMeal(m.slot, foodOf(m));
    setAdded((a) => ({ ...a, [di + "-" + mi]: true }));
  };

  if (!plan || !plan.days) {
    const chipRow = (label, items, cur, set) => (
      <>
        <div style={{ ...small, margin: "16px 0 6px" }}>{label}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {items.map(([v, l]) => (
            <Chip key={v} label={l} active={cur === v} onClick={() => set(v)} />
          ))}
        </div>
      </>
    );
    return (
      <div data-mealplan-form style={{ padding: "0 20px 28px" }}>
        <div style={{ ...small, marginBottom: 6 }}>{t.mpIntro}</div>
        <Card style={{ marginTop: 12, padding: "12px 14px" }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, marginBottom: 6 }}>{t.mpYourTargets}</div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{targets.kcal} kcal</div>
          <div style={small}>{t.protein} {targets.protein} g · {t.carbs} {targets.carbs} g · {t.fat} {targets.fat} g</div>
        </Card>
        {chipRow(t.mpDays, [3, 5, 7].map((n) => [n, t.mpDaysN.replace("{n}", n)]), form.days, (v) => setForm((f) => ({ ...f, days: v })))}
        {chipRow(t.mpMeals, [[3, t.mpMeals3], [4, t.mpMeals4], [5, t.mpMeals5]], form.meals, (v) => setForm((f) => ({ ...f, meals: v })))}
        {chipRow(t.mpDiet, MP_DIETS.map((d) => [d, t["mpDiet_" + d]]), form.diet, (v) => setForm((f) => ({ ...f, diet: v })))}
        <div style={{ ...small, margin: "16px 0 6px" }}>{t.mpDislikes}</div>
        <input data-mp-dislikes value={form.dislikes} onChange={(e) => setForm((f) => ({ ...f, dislikes: e.target.value.slice(0, 200) }))} placeholder={t.mpDislikesPh} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
        <button data-mp-go onClick={create} disabled={busy} style={{ width: "100%", marginTop: 22, background: busy ? COLORS.raised : COLORS.gold, color: busy ? COLORS.dim : COLORS.bg, border: "none", borderRadius: 14, padding: "14px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: busy ? "default" : "pointer" }}>
          {busy ? t.mpBusyShort : t.mpGo}
        </button>
        {busy && <div data-mp-busy style={{ ...small, marginTop: 10, textAlign: "center" }}>{t.mpBusy}</div>}
        {msg && <div data-mp-msg style={{ marginTop: 12, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.coral, lineHeight: 1.45 }}>{msg}</div>}
        <div style={{ ...small, fontSize: 11.5, marginTop: 20 }}>{t.mpNote}</div>
      </div>
    );
  }

  const day = plan.days[Math.min(dayIdx, plan.days.length - 1)];
  const tg = plan.targets || targets;
  const checked = plan.checked || {};
  const totalItems = plan.shopping.reduce((n, g) => n + g.items.length, 0);
  const doneItems = Object.values(checked).filter(Boolean).length;
  const toggle = (k) => setPlan((p) => ({ ...p, checked: { ...(p.checked || {}), [k]: !(p.checked || {})[k] } }));
  const shareList = async () => {
    const text = plan.shopping.map((g) => g.group + "\n" + g.items.map((i) => (checked[g.group + "|" + i] ? "☑ " : "☐ ") + i).join("\n")).join("\n\n");
    try {
      if (!(await shareTextNative({ title: t.mpTabShop, text }))) {
        await navigator.clipboard.writeText(text);
        setMsg(t.mpShopCopied);
        setTimeout(() => setMsg(null), 1800);
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div data-mealplan style={{ padding: "0 20px 28px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ ...small }}>{t.mpTarget.replace("{k}", tg.kcal)} · {plan.days.length} {t.mpDaysWord}</div>
        <span data-mp-redo onClick={() => { setPlan(null); setMsg(null); }} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>↻ {t.mpRedo}</span>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <Chip label={t.mpTabPlan} active={view === "plan"} onClick={() => setView("plan")} />
        <Chip label={t.mpTabShop + " (" + doneItems + "/" + totalItems + ")"} active={view === "shop"} onClick={() => setView("shop")} />
      </div>

      {view === "plan" ? (
        <>
          <div data-mp-days style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 12, paddingBottom: 2 }}>
            {plan.days.map((d, i) => (
              <Chip key={i} label={new Date(plan.createdAt + i * 86400000).toLocaleDateString(locale, { weekday: "short", day: "numeric" })} active={dayIdx === i} onClick={() => { setDayIdx(i); setOpen(null); }} />
            ))}
          </div>
          <div data-mp-total style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: COLORS.raised, borderRadius: 14, padding: "11px 14px", marginBottom: 12 }}>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.mpDayTotal}</span>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text }}>{day.total.kcal} kcal · {day.total.protein} g {t.protein}</span>
          </div>
          <div style={{ marginBottom: 10 }}><ReportAi key={plan.createdAt} t={t} lang={lang} kind="mealplan" content={plan.days.map((d) => d.meals.map((m) => m.name).join(", ")).join("\n")} /></div>
          {day.meals.map((m, mi) => {
            const k = dayIdx + "-" + mi;
            return (
              <Card key={k} style={{ marginBottom: 10, padding: "12px 14px" }}>
                <div data-mp-meal onClick={() => setOpen(open === k ? null : k)} style={{ cursor: "pointer" }}>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>{slotLabel[m.slot]}</div>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginTop: 3 }}>{m.name}</div>
                  <div style={{ ...small, marginTop: 3 }}>{m.kcal} kcal · {m.protein} g {t.protein} · {m.carbs} g {t.carbs} · {m.fat} g {t.fat}</div>
                </div>
                {open === k && (
                  <div data-mp-ingredients style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid " + COLORS.border }}>
                    <div style={{ ...small, fontWeight: 600, marginBottom: 4 }}>{t.mpIngredients}</div>
                    {m.ingredients.map((x) => (
                      <div key={x} style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text, padding: "2px 0" }}>• {x}</div>
                    ))}
                  </div>
                )}
                <div data-mp-add onClick={() => !added[k] && addMeal(dayIdx, mi, m)} style={{ marginTop: 10, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: added[k] ? COLORS.teal : COLORS.gold, cursor: added[k] ? "default" : "pointer" }}>
                  {added[k] ? "✓ " + t.mpAdded : "＋ " + t.mpAdd}
                </div>
              </Card>
            );
          })}
          <button data-mp-addday onClick={() => day.meals.forEach((m, mi) => { if (!added[dayIdx + "-" + mi]) addMeal(dayIdx, mi, m); })} style={{ width: "100%", background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer", marginTop: 4 }}>
            {t.mpAddDay}
          </button>
        </>
      ) : (
        <>
          {plan.shopping.map((g) => (
            <div key={g.group} style={{ marginBottom: 14 }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, margin: "0 2px 6px" }}>{g.group}</div>
              <Card style={{ padding: 4 }}>
                {g.items.map((it, i) => {
                  const k = g.group + "|" + it;
                  return (
                    <div key={k} data-mp-item onClick={() => toggle(k)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 12px", borderBottom: i < g.items.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}>
                      <span style={{ width: 20, height: 20, borderRadius: 6, border: "1.5px solid " + (checked[k] ? COLORS.gold : COLORS.border), background: checked[k] ? COLORS.gold : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{checked[k] && <Check size={13} color={COLORS.bg} />}</span>
                      <span style={{ fontFamily: "var(--f-text)", fontSize: 14, color: checked[k] ? COLORS.dim : COLORS.text, textDecoration: checked[k] ? "line-through" : "none" }}>{it}</span>
                    </div>
                  );
                })}
              </Card>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button data-mp-share onClick={shareList} style={{ flex: 1, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{t.mpShopShare}</button>
            <button data-mp-reset onClick={() => setPlan((p) => ({ ...p, checked: {} }))} style={{ background: COLORS.raised, color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>{t.mpShopReset}</button>
          </div>
          {msg && <div style={{ ...small, marginTop: 10, color: COLORS.gold }}>{msg}</div>}
        </>
      )}
      {plan.truncated && <div style={{ ...small, marginTop: 14 }}>{t.mpTruncated}</div>}
      <div style={{ ...small, fontSize: 11.5, marginTop: 18 }}>{t.mpNote}</div>
    </div>
  );
}

function BackupReminder({ t, onOpen }) {
  return (
    <Card onClick={onOpen} style={{ marginBottom: 12, cursor: "pointer", border: "1px solid " + COLORS.gold, background: COLORS.goldSoft }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.backupDueTitle}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 3, lineHeight: 1.45 }}>{t.backupDueText}</div>
    </Card>
  );
}

// "Still open today": what the reminders would nag about, shown on the home screen (also where background notifications are not possible)
function TodayOpen({ t, lang, cfg, info, hideIntake, onGo, onSettings }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const items = dueNow({ now, cfg, lang, today: info }).filter((x) => !(hideIntake && x.key.startsWith("intake-"))).slice(0, 4);
  if (items.length === 0) return null;
  return (
    <div data-today-open>
      <Card style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.todayOpenTitle}</div>
          <span onClick={onSettings} style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.todayOpenSettings}</span>
        </div>
        {items.map((x) => (
          <div key={x.key} data-today-item={x.key} onClick={() => onGo(x.go)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", cursor: "pointer", borderTop: "1px solid " + COLORS.border }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: x.key === "missed" || x.key === "streak" ? COLORS.coral : COLORS.gold, flexShrink: 0 }} />
            <span style={{ flex: 1, fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text, lineHeight: 1.4 }}>{x.text}</span>
            <ChevronLeft size={15} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
          </div>
        ))}
      </Card>
    </div>
  );
}

function HomeScreen({ trainingActive = false, planLabel = "", t, profile, meals, weightLog, workoutHistory, notes, waterMl, onAddWater, onUndoWater, lastWaterMl, onSaveWaterGoal, onOpenAssistant, onQuick = () => {}, onOpenGoals = () => {}, weeklyCard = null, onReviewDone = () => {}, onReviewApply = () => {}, onOpenFasting = () => {}, steps, healthKcal = 0, stepsSource, stepsGoal, onSaveStepsGoal, onConnectSteps, onSaveSteps, history, streak, onOpenHistory, backupDue, onOpenBackup, intakeDue = [], onOpenIntake, intakeShow = false, intakeCount = 0, lang = "de", todayCfg, todayInfo, onTodayGo, onTodaySettings, premium = false, onUpsell = () => {} }) {
  const kcalGoal = profile.kcalGoal;
  const kcalEaten = sumMeals(meals, "kcal");
  const todayStr = new Date().toDateString();
  const todaysWorkouts = workoutHistory.filter((wo) => new Date(wo.dateISO).toDateString() === todayStr);
  const workoutKcalToday = todaysWorkouts.reduce((sum, wo) => sum + (wo.burnedKcal || 0), 0);
  // Liegt der echte Aktivitäts-Verbrauch aus Apple/Google Health vor, zählt er statt der
  // Schritt-Schätzung. Aus Health importierte Trainings stecken darin schon drin — nur
  // in der App erfasste Workouts kommen obendrauf (keine Doppelzählung).
  const manualWorkoutKcal = todaysWorkouts.filter((wo) => !wo.imported).reduce((sum, wo) => sum + (wo.burnedKcal || 0), 0);
  const kcalBurned = healthKcal > 0 ? Math.round(healthKcal) + manualWorkoutKcal : workoutKcalToday + stepsKcal(steps, profile.weight);
  const proteinEaten = sumMeals(meals, "protein");
  const carbsEaten = sumMeals(meals, "carbs");
  const fatEaten = sumMeals(meals, "fat");

  const lastWorkout = workoutHistory.length ? workoutHistory[workoutHistory.length - 1] : null;

  const latestWeight = weightLog.length ? weightLog[weightLog.length - 1] : null;
  const firstWeight = weightLog.length ? weightLog[0] : null;
  const weeksBetween =
    firstWeight && latestWeight ? Math.round((new Date(latestWeight.dateISO) - new Date(firstWeight.dateISO)) / (7 * 24 * 3600 * 1000)) : 0;
  const weightDelta = firstWeight && latestWeight ? latestWeight.kg - firstWeight.kg : 0;

  const latestNote = notes.length ? notes[0] : null;

  const [potential] = usePersisted("potential", null);
  const { key: sKey } = useSeason();
  const locale = localeOf(lang);
  const hour = new Date().getHours();
  const dateLabel = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const intakeRow = intakeDue.length === 0 && intakeShow && (
    <div data-intake-home>
      <Card onClick={onOpenIntake} style={{ marginBottom: 12, cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Pill size={22} color={COLORS.text} strokeWidth={1.8} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.intakeTitle}</div>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 2 }}>{intakeCount > 0 ? t.intakeHomeSubSome : t.intakeHomeSubNone}</div>
          </div>
          <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
        </div>
      </Card>
    </div>
  );

  return (
    <div style={{ padding: "2px 20px 28px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
        {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" style={{ width: 42, height: 42, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} /> : null}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: COLORS.text, lineHeight: 1.2 }}>
            {hour < 11 ? t.greetingPrefix : hour < 17 ? t.greetingDay : t.greetingEvening}{profile.name ? ", " + profile.name : ""}
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 3, textTransform: "capitalize" }}>
            {dateLabel}
            {sKey && <span data-season-chip style={{ textTransform: "none" }}> · {t["season_" + sKey]}</span>}
          </div>
        </div>
      </div>

      <Card data-home-summary style={{ marginBottom: 14, padding: "20px 16px 18px" }}>
        {(() => {
          const narrow = typeof window !== "undefined" && window.innerWidth < 360;
          const side = (val, label) => (
            <div style={{ textAlign: "center", minWidth: 64 }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, fontVariantNumeric: "tabular-nums" }}>{val}</div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, marginTop: 2 }}>{label}</div>
            </div>
          );
          const macro = (label, v, target, color) => (
            <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text }}>{label}</div>
              <div style={{ height: 6, borderRadius: 99, background: COLORS.raised, margin: "7px 6px 6px", overflow: "hidden" }}>
                <div style={{ width: Math.min(target ? (v / target) * 100 : 0, 100) + "%", height: "100%", borderRadius: 99, background: color }} />
              </div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12, fontWeight: 600, color: COLORS.dim, fontVariantNumeric: "tabular-nums" }}>{Math.round(v)} / {target} g</div>
            </div>
          );
          return (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                {side(kcalEaten, t.eatenLabel)}
                <GaugeRing pct={kcalGoal ? (kcalEaten / (kcalGoal + kcalBurned)) * 100 : 0} size={narrow ? 124 : 152} stroke={narrow ? 8 : 9}>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: narrow ? 26 : 30, fontWeight: 800, color: COLORS.text, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{Math.max(kcalGoal + kcalBurned - kcalEaten, 0)}</div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 12, fontWeight: 600, color: COLORS.dim, marginTop: 5 }}>kcal {t.kcalLeft}</div>
                  </div>
                </GaugeRing>
                {side(kcalBurned, t.burnedLabel)}
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 18 }}>
                {macro(t.carbs, carbsEaten, profile.macroTargets.carbs, COLORS.gold)}
                {macro(t.protein, proteinEaten, profile.macroTargets.protein, COLORS.gold)}
                {macro(t.fat, fatEaten, profile.macroTargets.fat, COLORS.gold)}
              </div>
            </>
          );
        })()}
        {/* Protein prominent: der eine Makro-Wert, der fuers Ziel am meisten zaehlt */}
        {profile.macroTargets.protein > 0 && proteinEaten < profile.macroTargets.protein && (
          <div data-protein-left style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "color-mix(in srgb, var(--c-teal) 12%, transparent)", border: "1px solid " + COLORS.teal, borderRadius: 12, padding: "9px 12px", fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.teal }}>
            {t.proteinLeft.replace("{n}", Math.round(profile.macroTargets.protein - proteinEaten))}
          </div>
        )}
      </Card>

      {/* Mini-Wochenbilanz: Trainingsfrequenz + Gewichtsveraenderung der letzten 7 Tage */}
      {(() => {
        const weekAgo = Date.now() - 7 * 86400000;
        const weekWorkouts = workoutHistory.filter((w) => new Date(w.dateISO).getTime() >= weekAgo).length;
        const ww = weightLog.filter((w) => new Date(w.dateISO).getTime() >= weekAgo);
        const weekDelta = ww.length >= 2 ? Math.round((ww[ww.length - 1].kg - ww[0].kg) * 10) / 10 : null;
        if (!weekWorkouts && weekDelta === null) return null;
        return (
          <Card data-week-summary style={{ marginBottom: 12, padding: "12px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, }}>{t.weekSummaryTitle}</span>
              <span style={{ flex: 1 }} />
              <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text }}>{weekWorkouts}× {t.duelTrainings}</span>
              {weekDelta !== null && (
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.teal }}>
                  {weekDelta > 0 ? "+" : ""}{dec(weekDelta)} kg
                </span>
              )}
            </div>
          </Card>
        );
      })()}

      <RecoveryCard t={t} premium={premium} onUpsell={onUpsell} workoutHistory={workoutHistory} weightLog={weightLog} />
      {backupDue && <BackupReminder t={t} onOpen={onOpenBackup} />}
      {/* „Heute noch offen" ist bewusst weg — offene Erinnerungen zeigt nur noch das rote ! auf dem Profil oben rechts */}
      <FastHomeCard t={t} onOpen={onOpenFasting} />
      {weeklyCard && <WeeklyReviewCard t={t} review={weeklyCard} mode="home" onApply={onReviewApply} onDone={onReviewDone} premium={premium} onUpsell={onUpsell} />}
      {intakeDue.length > 0 && (
        <Card onClick={onOpenIntake} style={{ marginBottom: 12, cursor: "pointer", border: "1px solid " + COLORS.gold, background: COLORS.goldSoft }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.intakeCardTitle}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 3, lineHeight: 1.45 }}>
            {intakeDue.map((x) => x.name + (x.diff < 0 ? " (" + t.intakeOverdue.replace("{n}", -x.diff) + ")" : "")).join(" · ")}
          </div>
        </Card>
      )}

      <div data-start-hero onClick={() => onQuick("startworkout")} style={{ display: "flex", alignItems: "center", gap: 14, background: COLORS.gold, color: COLORS.bg, borderRadius: 18, padding: "16px 18px", marginBottom: 12, cursor: "pointer" }}>
        <Dumbbell size={26} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 16.5, fontWeight: 700 }}>{trainingActive ? t.startHeroResume : t.startHeroTitle}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, opacity: 0.8, marginTop: 2 }}>{planLabel || t.startHeroFree}</div>
        </div>
        <Play size={22} />
      </div>
      <div data-quick-actions style={{ display: "flex", gap: 10, marginBottom: 4 }}>
        <QuickAction icon={UtensilsCrossed} label={t.qaFood} onClick={() => onQuick("food")} />
        <QuickAction icon={Scale} label={t.qaWeigh} onClick={() => onQuick("weigh")} />
        <QuickAction icon={MessageCircle} label={t.qaCoach} onClick={() => onQuick("coach")} />
      </div>

      <SectionLabel>{t.secActivity}</SectionLabel>
      <StepsCard t={t} steps={steps} source={stepsSource} weightKg={profile.weight} goal={stepsGoal} onSaveGoal={onSaveStepsGoal} onConnect={onConnectSteps} onSaveManual={onSaveSteps} />
      <WaterCard t={t} waterMl={waterMl} goalMl={profile.waterGoalMl || Math.round(((profile.weight || 70) * 35) / 250) * 250} lastMl={lastWaterMl} onAdd={onAddWater} onUndo={onUndoWater} onSaveGoal={onSaveWaterGoal} />
      <StreakCard t={t} streak={streak} history={history} onOpen={onOpenHistory} />

      <SectionLabel>{t.secOverview}</SectionLabel>
      {potential && potential.summary && (
        <div data-potential-card>
          <Card onClick={onOpenGoals} style={{ marginBottom: 12, cursor: "pointer" }}>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              {(potential.after || potential.before) && <img src={potential.after || potential.before} alt="" style={{ width: 64, height: 86, objectFit: "cover", borderRadius: 12, flexShrink: 0 }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>{t.potHomeTitle.replace("{n}", potential.months)}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text, marginTop: 4, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{potential.goalText}</div>
                {potential.projected && potential.projected.weightKg != null && <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.teal, marginTop: 4 }}>{profile.weight} → {potential.projected.weightKg} kg</div>}
              </div>
              <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
            </div>
          </Card>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <Card>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim }}>{t.lastWorkout}</div>
          {lastWorkout ? (
            <>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 600, color: COLORS.text, marginTop: 2 }}>{formatDuration(lastWorkout.durationSec)}</div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{lastWorkout.volumeKg > 0 ? `${Math.round(lastWorkout.volumeKg)} kg` : `${lastWorkout.burnedKcal || 0} kcal`}</div>
            </>
          ) : (
            <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, marginTop: 2 }}>{t.noWorkoutsYet}</div>
          )}
        </Card>
        <Card>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim }}>{t.currentWeight}</div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 600, color: COLORS.text, marginTop: 2 }}>{latestWeight ? `${latestWeight.kg} kg` : "–"}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.teal, marginTop: 2 }}>
            {weightLog.length > 1
              ? `${weightDelta > 0 ? "+" : ""}${weightDelta.toFixed(1)} kg${weeksBetween > 0 ? ` / ${weeksBetween} ${t.weeksLabel}` : ""}`
              : t.firstWeightEntry}
          </div>
        </Card>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 6 }}>{t.todaysNote}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: latestNote ? COLORS.text : COLORS.dim }}>{latestNote ? latestNote.text : t.noNoteToday}</div>
      </Card>

      {intakeRow && (
        <>
          <SectionLabel>{t.secMore}</SectionLabel>
          {intakeRow}
        </>
      )}
    </div>
  );
}

function NutritionScreen({ t, lang, meals, macroTargets, myMeals, cheats, history, onOpenFoodSearch, onOpenRecipes, onOpenMyMeals, onOpenCheats, onSaveMyMeal, onDeleteItem, onCopyItems, onEditItem, pantry = [], onOpenPantry, onImportText, onShare, onOpenFastFood, onOpenIntake, onOpenFasting = () => {}, onOpenMealPlan = () => {}, kcalGoal = 0 }) {
  const [linkText, setLinkText] = useState("");
  const [showLink, setShowLink] = useState(false);
  const todayMs = new Date(new Date().toLocaleDateString("sv") + "T00:00").getTime();
  const nextCheat = [...cheats].map((c) => ({ ...c, diff: Math.round((new Date(c.date + "T00:00").getTime() - todayMs) / 86400000) })).filter((c) => c.diff >= 0).sort((a, b) => a.diff - b.diff)[0];
  const mealDefs = [
    { key: "breakfast", label: t.breakfast },
    { key: "lunch", label: t.lunch },
    { key: "dinner", label: t.dinner },
    { key: "snacks", label: t.snacks },
  ];

  // Yazio-style day flip: browse any earlier day's diary right here, read-only,
  // without leaving the Nutrition tab. Resets to today whenever this screen
  // remounts (e.g. switching tabs and back) — that's the expected behaviour.
  const [viewDate, setViewDate] = useState(() => todayStamp());
  const dateInputRef = useRef(null);
  const today = todayStamp();
  const isToday = viewDate === today;
  const viewMeals = isToday ? meals : history?.[viewDate]?.meals || { breakfast: [], lunch: [], dinner: [], snacks: [] };
  const hasAnyItem = Object.values(viewMeals).some((a) => a.length > 0);
  const yesterdayMeals = history?.[dateKey(new Date(Date.now() - 86400000))]?.meals;
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(null); // { slot, idx, grams }
  const copy = (slot, items) => {
    onCopyItems(slot, items);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const shiftDay = (delta) => {
    const d = new Date(viewDate + "T12:00:00");
    d.setDate(d.getDate() + delta);
    const next = dateKey(d);
    if (next <= today) setViewDate(next);
  };
  const dateLabel = (() => {
    if (isToday) return t.diaryToday;
    const y = dateKey(new Date(Date.now() - 86400000));
    if (viewDate === y) return t.diaryYesterday;
    const locale = localeOf(lang);
    return new Date(viewDate + "T12:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  })();

  const tools = [
    { k: "recipes", icon: BookOpen, label: t.toolRecipes, onClick: onOpenRecipes },
    // Supplements direkt vorn in der Ernährung — klar benannt, in jeder Sprache verständlich
    ...(HIDE_INTAKE ? [] : [{ k: "intake", icon: Pill, label: "Supplements", onClick: onOpenIntake, attr: "data-intake-nutrition" }]),
    { k: "link", icon: Link2, label: t.toolImport, onClick: () => setShowLink((v) => !v), active: showLink },
    { k: "pantry", icon: Package, label: t.toolPantry, onClick: onOpenPantry },
    { k: "fastfood", icon: Utensils, label: t.toolFastFood, onClick: onOpenFastFood, attr: "data-fastfood" },
    { k: "fast", icon: Timer, label: t.toolFast, onClick: onOpenFasting },
    { k: "mealplan", icon: CalendarDays, label: t.toolMealplan, onClick: onOpenMealPlan },
    { k: "mine", icon: Star, label: t.toolMyMeals, onClick: onOpenMyMeals },
    { k: "cheat", icon: Flame, label: t.toolCheat, sub: nextCheat ? (nextCheat.diff === 0 ? t.cheatToday : nextCheat.diff === 1 ? t.cheatTomorrow : t.cheatIn + " " + nextCheat.diff + " " + t.cheatDays) : null, onClick: onOpenCheats },
  ];

  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div onClick={() => shiftDay(-1)} style={{ width: 34, height: 34, borderRadius: 10, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
          <ChevronLeft size={17} color={COLORS.text} />
        </div>
        <div onClick={() => dateInputRef.current?.showPicker ? dateInputRef.current.showPicker() : dateInputRef.current?.click()} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", position: "relative" }}>
          <span style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text, textTransform: "capitalize" }}>{dateLabel}</span>
          {!isToday && <span style={{ width: 6, height: 6, borderRadius: "50%", background: COLORS.gold, display: "inline-block" }} />}
          <input
            ref={dateInputRef}
            type="date"
            value={viewDate}
            max={today}
            onChange={(e) => e.target.value && setViewDate(e.target.value)}
            style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", border: "none" }}
          />
        </div>
        <div onClick={() => !isToday && shiftDay(1)} style={{ width: 34, height: 34, borderRadius: 10, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", cursor: isToday ? "default" : "pointer", opacity: isToday ? 0.3 : 1, flexShrink: 0 }}>
          <ChevronLeft size={17} color={COLORS.text} style={{ transform: "rotate(180deg)" }} />
        </div>
      </div>

      {copied && <div style={{ textAlign: "center", marginBottom: 12, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold }}>✓ {t.copiedToast}</div>}
      <Card data-nutri-summary style={{ marginBottom: 14, padding: "20px 16px 16px" }}>
        {(() => {
          const eaten = Math.round(sumMeals(viewMeals, "kcal"));
          const over = kcalGoal > 0 && eaten > kcalGoal;
          const side = (val, label) => (
            <div style={{ textAlign: "center", minWidth: 64 }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, fontVariantNumeric: "tabular-nums" }}>{val}</div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, marginTop: 2 }}>{label}</div>
            </div>
          );
          const macro = (label, v, target, color) => (
            <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text }}>{label}</div>
              <div style={{ height: 6, borderRadius: 99, background: COLORS.raised, margin: "7px 6px 6px", overflow: "hidden" }}>
                <div style={{ width: Math.min(target ? (v / target) * 100 : 0, 100) + "%", height: "100%", borderRadius: 99, background: color }} />
              </div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12, fontWeight: 600, color: COLORS.dim, fontVariantNumeric: "tabular-nums" }}>{Math.round(v)} / {target} g</div>
            </div>
          );
          return (
            <div data-kcal-head style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                {side(eaten, t.eatenLabel)}
                <GaugeRing pct={kcalGoal ? (eaten / kcalGoal) * 100 : 0} size={148} stroke={9}>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 28, fontWeight: 800, color: over ? COLORS.coral : COLORS.text, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{kcalGoal > 0 ? Math.abs(kcalGoal - eaten) : eaten}</div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 12, fontWeight: 600, color: COLORS.dim, marginTop: 5 }}>{kcalGoal > 0 ? (over ? t.kcalOverN.replace("{n}", "").trim() || "kcal" : "kcal " + t.kcalLeft) : "kcal"}</div>
                  </div>
                </GaugeRing>
                {side(kcalGoal, t.goalLabel)}
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 18 }}>
                {macro(t.carbs, sumMeals(viewMeals, "carbs"), macroTargets.carbs, COLORS.gold)}
                {macro(t.protein, sumMeals(viewMeals, "protein"), macroTargets.protein, COLORS.teal)}
                {macro(t.fat, sumMeals(viewMeals, "fat"), macroTargets.fat, "#F5A524")}
              </div>
            </div>
          );
        })()}
        <LightBar t={t} items={Object.values(viewMeals).flat()} />
        {(() => {
          const fiber = sumMeals(viewMeals, "fiber");
          const sugar = sumMeals(viewMeals, "sugar");
          const salt = sumMeals(viewMeals, "salt");
          if (!(fiber > 0 || sugar > 0 || salt > 0)) return null;
          const r1 = (v) => Math.round(v * 10) / 10;
          return (
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 12, paddingTop: 12, borderTop: "1px solid " + COLORS.border, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
              <span>{t.fiber} <b style={{ color: COLORS.text }}>{r1(fiber)} g</b></span>
              <span>{t.sugar} <b style={{ color: COLORS.text }}>{r1(sugar)} g</b></span>
              <span>{t.salt} <b style={{ color: salt > 6 ? COLORS.coral : COLORS.text }}>{r1(salt)} g</b></span>
            </div>
          );
        })()}
      </Card>

      {isToday && (
        <>
          <div onClick={() => onOpenFoodSearch("snacks")} style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "12px 14px", marginBottom: 14, cursor: "pointer" }}>
            <Search size={16} color={COLORS.dim} />
            <span style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, flex: 1 }}>{t.searchPlaceholder}</span>
            <ScanLine size={17} color={COLORS.gold} />
          </div>

          <div data-tools style={{ display: "flex", gap: 10, overflowX: "auto", margin: "0 -20px 14px", padding: "0 20px 4px" }}>
            {tools.map((x) => (
              <div key={x.k} {...(x.attr ? { [x.attr]: true } : {})} data-tool={x.k} onClick={x.onClick} style={{ flex: "0 0 auto", width: 96, minHeight: 92, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between", gap: 6, padding: "11px 11px 10px", borderRadius: 16, background: x.active ? COLORS.goldSoft : COLORS.surface, border: "1px solid " + (x.active ? COLORS.gold : COLORS.border), cursor: "pointer" }}>
                <div style={{ width: 38, height: 38, borderRadius: "50%", background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center" }}><x.icon size={20} color={COLORS.gold} /></div>
                <div>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.text, lineHeight: 1.2 }}>{x.label}</div>
                  {x.sub && <div style={{ fontFamily: "var(--f-text)", fontSize: 10.5, color: COLORS.dim, marginTop: 2, lineHeight: 1.25 }}>{x.sub}</div>}
                </div>
              </div>
            ))}
          </div>

          {showLink && (
            <div data-link-import style={{ background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 14px", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Link2 size={16} color={COLORS.gold} />
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text }}>{t.importTitle}</span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && linkText.trim()) onImportText(linkText.trim()); }}
                  placeholder={t.nutriLinkPlaceholder}
                  style={{ ...numInputStyle, flex: 1, minWidth: 0 }}
                />
                {!linkText.trim() && navigator.clipboard && navigator.clipboard.readText ? (
                  <button onClick={() => navigator.clipboard.readText().then((x) => setLinkText(String(x || "").slice(0, 8000))).catch(() => {})} style={{ background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 10, padding: "0 12px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12.5, cursor: "pointer", whiteSpace: "nowrap" }}>
                    {t.importPaste}
                  </button>
                ) : (
                  <button disabled={!linkText.trim()} onClick={() => onImportText(linkText.trim())} style={{ background: linkText.trim() ? COLORS.gold : COLORS.raised, color: linkText.trim() ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 10, padding: "0 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>
                    {t.importGoShort}
                  </button>
                )}
              </div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 8, lineHeight: 1.4 }}>{t.nutriLinkHint}</div>
            </div>
          )}
        </>
      )}

      {hasAnyItem && (
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, marginBottom: 10 }}>
          <span
            data-share-day-image
            onClick={async () => {
              // Bild-Karte des Tages: nur Gegessenes (kcal + Makros), keine Ziele, kein Gewicht
              const all = Object.values(viewMeals).flat();
              const sum = (k) => Math.round(all.reduce((s, it) => s + (it[k] || 0), 0));
              const accent = getComputedStyle(document.documentElement).getPropertyValue("--c-gold").trim() || "#E4A64C";
              const blob = await renderShareCard(
                "day",
                {
                  title: t.shareTypeDay,
                  date: new Date().toLocaleDateString(localeOf(lang), { weekday: "long", day: "numeric", month: "long" }),
                  kcal: sum("kcal"),
                  kcalLabel: "kcal",
                  macros: [
                    { label: t.protein, value: sum("protein") + " g" },
                    { label: t.carbs, value: sum("carbs") + " g" },
                    { label: t.fat, value: sum("fat") + " g" },
                  ],
                },
                accent
              );
              if (blob) await shareCardBlob(blob, "ASFIT · " + t.shareTypeDay, "asfit-tag.png");
            }}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}
          >
            <Share2 size={14} /> {t.shareAsImage}
          </span>
          <span onClick={() => onShare({ t: "day", m: Object.fromEntries(Object.entries(viewMeals).map(([k, arr]) => [k, arr.map(shFoodOut)])) }, t.shareTypeDay)} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
            <Share2 size={14} /> {t.shareDayLink}
          </span>
        </div>
      )}

      {!isToday && !hasAnyItem ? (
        <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 24, marginBottom: 20 }}>{t.diaryNothing}</div>
      ) : (
        mealDefs.map((m) => {
          const items = viewMeals[m.key];
          const kcal = items.reduce((s, it) => s + it.kcal, 0);
          if (!isToday && items.length === 0) return null;
          return (
            <div key={m.key} data-meal={m.key} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "baseline", marginBottom: 4, minHeight: 0 }}>
                <span style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
                  {(() => {
                    // today: offer yesterday's same meal while this one is still empty;
                    // a past day: offer to copy this meal into today
                    const src = isToday ? yesterdayMeals?.[m.key] : items;
                    const canCopy = src && src.length > 0 && (isToday ? items.length === 0 : true);
                    return canCopy ? (
                      <span onClick={() => copy(m.key, src)} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer", marginRight: kcal > 0 ? 10 : 0 }}>
                        {isToday ? t.copyYesterday : t.copyToToday}
                      </span>
                    ) : null;
                  })()}
                  {items.length > 0 && (
                    <span onClick={() => onShare({ t: "meal", title: m.label, slot: m.key, f: items.map(shFoodOut) }, m.label)} title={t.shareButton} style={{ marginLeft: 10, cursor: "pointer", color: COLORS.gold, display: "inline-flex", verticalAlign: "middle" }}>
                      <Share2 size={14} />
                    </span>
                  )}
                </span>
              </div>
              <Card style={{ padding: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 10px 10px 10px", borderBottom: items.length ? `1px solid ${COLORS.border}` : "none" }}>
                  {(() => {
                    const mi = { breakfast: [Coffee, "#F5A524"], lunch: [Soup, "#22A06B"], dinner: [Salad, "#2585FF"], snacks: [Apple, "#E8463E"] }[m.key] || [Utensils, COLORS.gold];
                    const Ic = mi[0];
                    return <div style={{ width: 44, height: 44, borderRadius: "50%", background: `color-mix(in srgb, ${mi[1]} 14%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Ic size={22} color={mi[1]} /></div>;
                  })()}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{m.label}</div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                      {kcalGoal > 0 ? kcal + " / " + Math.round((kcalGoal * ({ breakfast: 0.25, lunch: 0.35, dinner: 0.3, snacks: 0.1 }[m.key] || 0.25)) / 10) * 10 + " kcal" : kcal + " kcal"}
                    </div>
                  </div>
                  {isToday && (
                    <div data-meal-add onClick={() => onOpenFoodSearch(m.key)} aria-label={t.add} style={{ width: 42, height: 42, borderRadius: "50%", background: COLORS.text, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
                      <Plus size={22} color={COLORS.bg} strokeWidth={2.8} />
                    </div>
                  )}
                </div>
                {items.map((it, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 12px", borderBottom: i < items.length - 1 ? `1px solid ${COLORS.border}` : "none", fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>
                    <span onClick={isToday && it.grams ? () => setEditing({ slot: m.key, idx: i, grams: it.grams }) : undefined} style={{ cursor: isToday && it.grams ? "pointer" : "default", minWidth: 0 }}>
                      <LightDot item={it} />
                      {it.name}
                      {it.grams ? <span style={{ color: COLORS.dim }}> · {it.grams}{it.unit || "g"}</span> : null}
                    </span>
                    <span style={{ color: COLORS.dim, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center" }}>
                      {it.kcal} kcal
                      {isToday && (
                        <>
                          {it.grams ? (
                            <span onClick={() => setEditing({ slot: m.key, idx: i, grams: it.grams })} title={t.editAmount} style={{ marginLeft: 10, cursor: "pointer", color: COLORS.dim, display: "inline-flex" }}>
                              <Pencil size={13} />
                            </span>
                          ) : null}
                          <span onClick={() => onSaveMyMeal(it)} title={t.saveMine} style={{ marginLeft: 10, cursor: "pointer", color: COLORS.gold, fontSize: 16 }}>
                            {myMeals.some((x) => x.name === it.name) ? "★" : "☆"}
                          </span>
                          <span onClick={() => onDeleteItem(m.key, i)} title={t.delete} style={{ marginLeft: 8, cursor: "pointer", color: COLORS.dim, display: "inline-flex" }}>
                            <X size={14} />
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </Card>
            </div>
          );
        })
      )}
      {editing && (
        <div onClick={() => setEditing(null)} style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.bg, borderRadius: 22, padding: "22px 20px", width: "100%", maxWidth: 330 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, marginBottom: 14 }}>{t.editAmount}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <div onClick={() => setEditing((e) => ({ ...e, grams: Math.max(5, Math.round(e.grams) - 10) }))} style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <Minus size={14} color={COLORS.text} />
              </div>
              <input type="text" inputMode="decimal" value={editing.grams || ""} onChange={(e) => setEditing((x) => ({ ...x, grams: Math.min(5000, gramsIn(e.target.value)) }))} style={{ ...numInputStyle, width: 100, textAlign: "center", fontWeight: 700 }} />
              <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{viewMeals[editing.slot][editing.idx]?.unit || "g"}</span>
              <div onClick={() => setEditing((e) => ({ ...e, grams: Math.min(5000, Math.round(e.grams) + 10) }))} style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <Plus size={14} color={COLORS.text} />
              </div>
            </div>
            <button
              disabled={!(editing.grams > 0)}
              onClick={() => { onEditItem(editing.slot, editing.idx, editing.grams); setEditing(null); }}
              style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer", opacity: editing.grams > 0 ? 1 : 0.5 }}
            >
              {t.saveAmount}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Food traffic light ----------------
const AmpelCtx = createContext(true);
const useAmpel = () => useContext(AmpelCtx);

// small coloured dot in front of a food (search result or logged item); nothing when the amount is unknown or the light is off
function LightDot({ item, size = 9 }) {
  const on = useAmpel();
  const l = on ? lightOf(item) : null;
  if (!l) return null;
  return <span data-light={l} style={{ display: "inline-block", width: size, height: size, borderRadius: "50%", background: LIGHT_COLORS[l], marginRight: 7, flexShrink: 0, verticalAlign: "middle" }} />;
}

function LightNote({ item, t }) {
  const on = useAmpel();
  const l = on ? lightOf(item) : null;
  if (!l) return null;
  return (
    <span data-light-note={l}>
      {" · "}
      <span style={{ color: LIGHT_COLORS[l] }}>●</span> {t["light_" + l]}
    </span>
  );
}

// how the day's energy splits over green / yellow / orange foods
function LightBar({ t, items }) {
  const on = useAmpel();
  if (!on) return null;
  const s = lightShares(items);
  const known = s.green + s.yellow + s.orange;
  if (known <= 0) return null;
  const pct = (v) => Math.round((v / known) * 100);
  return (
    <div data-light-bar style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid " + COLORS.border }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 7 }}>
        <span>{t.lightTitle}</span>
        <span>
          {LIGHT_KEYS.filter((k) => s[k] > 0).map((k) => (
            <span key={k} data-light-pct={k} style={{ marginLeft: 9 }}>
              <span style={{ color: LIGHT_COLORS[k] }}>●</span> {pct(s[k])}%
            </span>
          ))}
        </span>
      </div>
      <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", background: COLORS.raised }}>
        {LIGHT_KEYS.filter((k) => s[k] > 0).map((k) => (
          <div key={k} data-light-seg={k} style={{ width: (s[k] / known) * 100 + "%", background: LIGHT_COLORS[k] }} />
        ))}
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 11, color: COLORS.dim, marginTop: 7, lineHeight: 1.4 }}>{t.lightHint}</div>
    </div>
  );
}

// ---------------- Quick workouts: guided circuits with timer, voice and beeps ----------------
function QuickWorkoutCards({ t, onOpen }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 10 }}>{t.quickTitle}</div>
      <div data-quick-cards style={{ display: "flex", gap: 10, overflowX: "auto", margin: "0 -20px", padding: "0 20px 4px" }}>
        {QUICK_PRESETS.map((p) => (
          <div key={p.key} data-quick-card={p.key} onClick={() => onOpen(p.key)} style={{ flex: "0 0 auto", width: 150, boxSizing: "border-box", padding: "12px 12px 11px", borderRadius: 16, background: COLORS.surface, border: "1px solid " + COLORS.border, cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
            <QuickIcon k={p.key} size={22} />
            <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text, lineHeight: 1.2 }}>{t["quick_" + p.key]}</div>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, lineHeight: 1.3 }}>{t.quickSub.replace("{n}", moveCount(p)).replace("{m}", presetMinutes(p))}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// start and end picture of a move that flip back and forth (tap to pause); a missing picture hands over to the figure
function QuickPhoto({ media, item, name, cue, onFail, muscles = null }) {
  const [paused, setPaused] = useState(false);
  const url = (n) => media.base + item.id + "/" + n + ".jpg";
  return (
    <div data-quick-photo>
      <div onClick={() => setPaused((p) => !p)} style={{ position: "relative", borderRadius: 12, overflow: "hidden", background: "#fff", cursor: "pointer" }}>
        <style>{"@keyframes quickFlip { 0%, 42% { opacity: 0; } 50%, 92% { opacity: 1; } 100% { opacity: 0; } }"}</style>
        <img src={url(0)} alt={name} onError={onFail} style={{ display: "block", width: "100%" }} />
        <img src={url(1)} alt="" onError={onFail} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", opacity: 0, animation: "quickFlip 2.6s ease-in-out infinite", animationPlayState: paused ? "paused" : "running" }} />
        <PhotoBody muscles={muscles} />
      </div>
      {cue && (
        <div style={{ marginTop: 8, fontFamily: "var(--f-text)", fontSize: 12.5, lineHeight: 1.45, color: COLORS.dim }}>
          <Lightbulb size={14} color={COLORS.gold} style={{ verticalAlign: -2, marginRight: 2 }} /> {cue}
        </div>
      )}
    </div>
  );
}

function QuickWorkoutScreen({ t, lang, presetKey, weightKg, onLog, onClose }) {
  const preset = presetByKey(presetKey) || QUICK_PRESETS[0];
  const tl = useMemo(() => buildTimeline(preset), [preset]);
  const [phase, setPhase] = useState("intro"); // intro | run | done
  const [voiceOn, setVoiceOn] = usePersisted("quickVoice", true);
  // Schon im Vorschau-Screen alle Übungs-Demos vorladen (kein Hängen beim Übungswechsel).
  useEffect(() => {
    if (phase !== "intro") return;
    prefetchGifs([...new Set(tl.map((x) => gifSrc(x.key)))]);
  }, [phase, voiceOn, lang, presetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [startedAt, setStartedAt] = useState(0);
  const [pausedAt, setPausedAt] = useState(null);
  const [pausedMs, setPausedMs] = useState(0);
  const [skipSec, setSkipSec] = useState(0);
  const [, setTick] = useState(0);
  const [result, setResult] = useState(null);
  const [media, setMedia] = useState(null); // real photos of the moves (start / end position), same source as the exercise library
  const [badImg, setBadImg] = useState({});
  useEffect(() => {
    let alive = true;
    loadExerciseMedia().then((m) => {
      if (alive) setMedia(m);
    });
    return () => {
      alive = false;
    };
  }, []);
  const mem = useRef({ idx: -1, beeped: {}, half: {} });
  const wake = useRef(null);
  const nameOfKey = (k) => {
    const ex = EXERCISE_LIBRARY.find((e) => e.key === k);
    return ex ? (lang === "de" ? ex.nameDe : ex.name) : k;
  };
  const elapsedNow = () => ((pausedAt || Date.now()) - startedAt - pausedMs) / 1000 + skipSec;

  const releaseWake = () => {
    try {
      if (wake.current && wake.current.release) wake.current.release();
    } catch {
      /* ignore */
    }
    wake.current = null;
  };
  useEffect(
    () => () => {
      stopSpeaking();
      releaseWake();
    },
    []
  );
  useEffect(() => {
    if (phase !== "run") return undefined;
    const id = setInterval(() => setTick((n) => n + 1), 200);
    return () => clearInterval(id);
  }, [phase]);

  const finish = (seconds, partial) => {
    const kcal = burnKcal(preset.met, weightKg || 70, activeMinutes(seconds));
    releaseWake();
    // Keine Sprachansage mehr (Wunsch 24.11.): am Ende nur eine kurze Ton-Folge
    if (voiceOn && !partial) {
      beep(880, 160);
      setTimeout(() => beep(1175, 160), 200);
      setTimeout(() => beep(1568, 420), 400);
    } else stopSpeaking();
    setResult({ seconds: Math.round(seconds), kcal, partial });
    setPhase("done");
  };

  // announcements: on every new step, a beep for the last three seconds, "halfway" for the long moves
  useEffect(() => {
    if (phase !== "run" || pausedAt) return;
    const loc = locate(tl, elapsedNow());
    if (loc.done) {
      finish(totalSec(tl), false);
      return;
    }
    const seg = loc.seg;
    const m = mem.current;
    if (m.idx !== loc.i) {
      m.idx = loc.i;
      // Nur Töne, keine Stimme: neue Übung = zwei helle Töne, Pause = ein tiefer langer Ton
      if (voiceOn) {
        if (seg.kind === "work") {
          beep(1175, 180);
          setTimeout(() => beep(1568, 320), 230);
        } else if (seg.kind === "rest") beep(523, 450);
      }
      // die Demos der nächsten Übungen parallel vorladen — der Wechsel ruckelt nie
      prefetchGifs([tl[loc.i + 1], tl[loc.i + 2]].filter(Boolean).map((x) => gifSrc(x.key)));
    }
    const sec = Math.ceil(loc.left);
    if (voiceOn && sec >= 1 && sec <= 3 && !m.beeped[loc.i + ":" + sec]) {
      m.beeped[loc.i + ":" + sec] = true;
      beep(660, 100);
    }
  });

  const start = () => {
    unlockAudio();
    // alle Clips des Workouts fertig dekodieren — jede Ansage startet sofort und menschlich
    mem.current = { idx: -1, beeped: {}, half: {} };
    setPausedAt(null);
    setPausedMs(0);
    setSkipSec(0);
    setStartedAt(Date.now());
    setPhase("run");
    holdScreen().then((l) => {
      wake.current = l;
    });
  };
  const togglePause = () => {
    if (pausedAt) {
      setPausedMs((p) => p + Date.now() - pausedAt);
      setPausedAt(null);
    } else {
      stopSpeaking();
      setPausedAt(Date.now());
    }
  };
  const skip = () => setSkipSec((s) => s + locate(tl, elapsedNow()).left + 0.05);
  const stop = () => {
    const el = elapsedNow();
    if (activeMinutes(el) >= 1) finish(el, true);
    else {
      stopSpeaking();
      releaseWake();
      setPhase("intro");
    }
  };

  const fmt = (s) => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
  const card = { marginBottom: 14 };

  if (phase === "intro") {
    return (
      <div data-quick-intro style={{ padding: "0 20px 24px" }}>
        <div style={{ marginBottom: 8 }}><QuickIcon k={preset.key} size={30} /></div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text }}>{t["quick_" + preset.key]}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, margin: "4px 0 14px", lineHeight: 1.45 }}>
          {t.quickSub.replace("{n}", moveCount(preset)).replace("{m}", presetMinutes(preset))} · {preset.work} s / {preset.rest} s · {preset.chair ? t.quickChair : t.quickNoGear}
          {preset.rounds > 1 ? " · " + t.quickRounds.replace("{n}", preset.rounds) : ""}
        </div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 14, lineHeight: 1.45 }}>{t.quickIntro}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
          <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text }}>{t.quickVoice}</span>
          <div data-quick-voice style={{ display: "flex", gap: 8 }}>
            <Chip label={t.optOn} active={!!voiceOn} onClick={() => setVoiceOn(true)} />
            <Chip label={t.seasonOff} active={!voiceOn} onClick={() => setVoiceOn(false)} />
          </div>
        </div>
        <button data-quick-start onClick={start} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "15px 0", marginBottom: 18, fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
          {t.quickStart}
        </button>
        <Card style={{ padding: 4, ...card }}>
          {preset.exercises.map((k, i) => (
            <div key={k} data-quick-ex={k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderBottom: i < preset.exercises.length - 1 ? "1px solid " + COLORS.border : "none", fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: COLORS.goldSoft, color: COLORS.gold, fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</span>
              {nameOfKey(k)}
            </div>
          ))}
        </Card>
      </div>
    );
  }

  if (phase === "done" && result) {
    return (
      <div data-quick-done style={{ padding: "30px 20px 24px", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}><div style={{ width: 84, height: 84, borderRadius: "50%", background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>{result.partial ? <Check size={42} color={COLORS.gold} /> : <Award size={42} color={COLORS.gold} />}</div></div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 24, fontWeight: 700, color: COLORS.text, margin: "12px 0 6px" }}>{result.partial ? t.quickDonePartial : t.quickDone}</div>
        <div data-quick-stats style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.dim, marginBottom: 24 }}>{t.quickStats.replace("{time}", fmt(result.seconds)).replace("{kcal}", result.kcal)}</div>
        <button data-quick-log onClick={() => onLog({ presetKey: preset.key, seconds: result.seconds, kcal: result.kcal })} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 0", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer", marginBottom: 10 }}>
          {t.quickLog}
        </button>
        <div style={{ display: "flex", gap: 10 }}>
          <button data-quick-again onClick={() => { setResult(null); setPhase("intro"); }} style={{ flex: 1, background: COLORS.raised, color: COLORS.text, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 0", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>{t.quickAgain}</button>
          <button data-quick-discard onClick={onClose} style={{ flex: 1, background: COLORS.raised, color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 0", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>{t.quickDiscard}</button>
        </div>
      </div>
    );
  }

  // running
  const el = Math.max(0, elapsedNow());
  const loc = locate(tl, el);
  const seg = loc.seg;
  const sec = Math.max(0, Math.ceil(loc.left));
  const frac = Math.max(0, Math.min(1, loc.left / seg.sec));
  const R = 78;
  const C = 2 * Math.PI * R;
  const color = seg.kind === "work" ? COLORS.gold : seg.kind === "rest" ? COLORS.teal : COLORS.coral;
  const exObj = EXERCISE_LIBRARY.find((e) => e.key === seg.key);
  const gif = gifSrc(seg.key);
  const mus = exObj ? exerciseMuscles(exObj) : { primary: [] };
  const nextWork = tl.slice(loc.i + 1).find((x) => x.kind === "work");
  const photoOf = (k) => (media && media.items && media.items[k] && !badImg[k] ? media.items[k] : null);
  const photoItem = photoOf(seg.key);
  // every exercise shows the animated demo GIF; the photo is only the fallback for a move without one
  const tab = gif ? "gif" : photoItem ? "photo" : null;
  const nextPhoto = nextWork && nextWork.key !== seg.key ? photoOf(nextWork.key) : null; // loaded in the background so the next move shows at once
  const label = seg.kind === "ready" ? t.quickReady : seg.kind === "rest" ? t.quickRest : t.quickMove.replace("{n}", seg.n).replace("{m}", seg.of);
  const title = seg.kind === "rest" ? t.quickNext.replace("{name}", nameOfKey(seg.key)) : nameOfKey(seg.key);
  return (
    <div data-quick-run data-quick-kind={seg.kind} style={{ padding: "0 20px 24px" }}>
      <div style={{ height: 5, borderRadius: 3, background: COLORS.raised, overflow: "hidden", marginBottom: 14 }}>
        <div data-quick-progress style={{ height: "100%", width: Math.min(100, (el / totalSec(tl)) * 100) + "%", background: COLORS.gold, borderRadius: 3 }} />
      </div>
      <div style={{ textAlign: "center" }}>
        {/* Phase gross und in Grossbuchstaben: REST / Übung x von y — auf Distanz lesbar (Wunsch 24.11.) */}
        <div data-quick-label style={{ fontFamily: "var(--f-display)", fontSize: seg.kind === "rest" ? 40 : 26, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color, lineHeight: 1.1 }}>{label}</div>
        <div style={{ position: "relative", width: 176, height: 176, margin: "10px auto 8px" }}>
          <svg width="176" height="176" viewBox="0 0 176 176">
            <circle cx="88" cy="88" r={R} stroke={COLORS.raised} strokeWidth="10" fill="none" />
            <circle cx="88" cy="88" r={R} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 88 88)" />
          </svg>
          <div data-quick-sec style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--f-display)", fontSize: 56, fontWeight: 700, color: COLORS.text }}>{sec}</div>
        </div>
        <div data-quick-name style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: COLORS.text, minHeight: 26 }}>{title}</div>
        {seg.kind === "work" && nextWork && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 3 }}>{t.quickThen.replace("{name}", nameOfKey(nextWork.key))}</div>}
        {pausedAt && <div data-quick-paused style={{ fontFamily: "var(--f-display)", fontSize: 13, color: COLORS.coral, marginTop: 4 }}>{t.quickPause}</div>}
      </div>
      {(gif || photoItem) && (
        <Card style={{ margin: "14px 0", padding: 10 }}>
          {tab === "photo" && photoItem ? (
            <QuickPhoto key={seg.key} muscles={mus} media={media} item={photoItem} name={nameOfKey(seg.key)} cue={exObj ? (lang === "de" ? exObj.cueDe : exObj.cue) : ""} onFail={() => setBadImg((b) => ({ ...b, [seg.key]: true }))} />
          ) : gif ? (
            <ExerciseGif key={seg.key} src={gif} t={t} title={nameOfKey(seg.key)} corner={<PhotoBody muscles={mus} pos="tl" />} />
          ) : null}
        </Card>
      )}
      {nextPhoto && tab === "photo" && (
        <div aria-hidden="true" style={{ display: "none" }}>
          <img src={media.base + nextPhoto.id + "/0.jpg"} alt="" />
          <img src={media.base + nextPhoto.id + "/1.jpg"} alt="" />
        </div>
      )}
      <div style={{ display: "flex", gap: 10 }}>
        <button data-quick-pause onClick={togglePause} style={{ flex: 2, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "13px 0", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>{pausedAt ? t.quickResume : t.quickPause}</button>
        <button data-quick-skip onClick={skip} style={{ flex: 1, background: COLORS.raised, color: COLORS.text, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "13px 0", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>{t.quickSkip}</button>
        <button data-quick-stop onClick={stop} style={{ flex: 1, background: COLORS.raised, color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "13px 0", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>{t.quickStop}</button>
      </div>
    </div>
  );
}

// Dauerhafter Demo-Cache für die native App: einmal geladene WebPs landen in der Cache API
// (überlebt App-Neustarts, unabhängig von Server-Cache-Headern). Einmal laden = ab dann sofort da.
const gifObjectUrls = new Map(); // url -> blob: URL für die laufende Sitzung
async function cachedGifSrc(url) {
  if (!IS_NATIVE_APP || !url || !url.startsWith("http")) return url;
  if (gifObjectUrls.has(url)) return gifObjectUrls.get(url);
  try {
    const cache = await caches.open("asfit-gifs-v1");
    let res = await cache.match(url);
    if (!res) {
      res = await fetch(url);
      if (!res.ok) return url;
      await cache.put(url, res.clone());
    }
    const obj = URL.createObjectURL(await res.blob());
    gifObjectUrls.set(url, obj);
    return obj;
  } catch {
    return url; // Cache API nicht verfügbar: normal über das Netz laden
  }
}
// Nächste Demos im Hintergrund vorladen (z. B. beim Blättern in der Bibliothek,
// und alle Übungen eines Kurz-Workouts beim Start): native App → Cache API,
// Web → Browser-HTTP-Cache über ein unsichtbares Image. So hängt beim
// Übungswechsel nichts mehr — die Demo ist schon da.
function prefetchGifs(urls) {
  urls.filter(Boolean).forEach((u) => {
    if (IS_NATIVE_APP) cachedGifSrc(u);
    else {
      const img = new Image();
      img.decoding = "async";
      img.src = u;
    }
  });
}

// small square on the Training tab (library, records, friends)
// animated exercise demo: the gold-tinted GIF on a light tile, with the little muscle body in the corner
function ExerciseGif({ src, title, corner, t }) {
  // In der nativen App kommen die Demos vom Server (nicht gebündelt) — darum ein
  // sichtbarer Ladezustand und ein freundlicher Fehlertext statt leerer Fläche.
  const [state, setState] = useState("loading"); // loading | ready | error
  const [resolvedSrc, setResolvedSrc] = useState(IS_NATIVE_APP ? null : src);
  const imgRef = useRef(null);
  // Nativ: erst aus dem dauerhaften Cache auflösen (oder laden und ablegen)
  useEffect(() => {
    let alive = true;
    setState("loading");
    if (!IS_NATIVE_APP) { setResolvedSrc(src); return; }
    setResolvedSrc(null);
    cachedGifSrc(src).then((u) => { if (alive) setResolvedSrc(u); });
    return () => { alive = false; };
  }, [src]);
  // Bei gecachten Bildern kann "load" vor dem React-Handler feuern - dann steht complete schon.
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setState("ready");
  }, [resolvedSrc]);
  return (
    <div
      data-exercise-gif
      data-gif-state={state}
      // Weisse Kachel hinter der Demo — auch im Dunkelmodus, damit die Figur immer gleich aussieht
      style={{ position: "relative", borderRadius: 14, overflow: "hidden", background: "#FFFFFF" }}
    >
      {state !== "error" && resolvedSrc && (
        <img
          ref={imgRef}
          src={resolvedSrc}
          alt={title}
          draggable={false}
          onLoad={() => setState("ready")}
          onError={() => setState("error")}
          style={{ display: "block", width: "100%", maxWidth: 320, margin: "0 auto", aspectRatio: "1 / 1", objectFit: "contain", filter: "var(--c-gifFilter, none)", opacity: state === "ready" ? 1 : 0 }}
        />
      )}
      {state === "loading" && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--f-text)", fontSize: 12.5, color: "#9aa0a6" }}>
          {t ? t.libDemoLoading : "…"}
        </div>
      )}
      {state === "error" && (
        <div style={{ aspectRatio: "1 / 1", maxWidth: 320, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, textAlign: "center", fontFamily: "var(--f-text)", fontSize: 12.5, color: "#9aa0a6" }}>
          {t ? t.libDemoFailed : ""}
        </div>
      )}
      {state !== "error" && corner}
    </div>
  );
}

const QUICK_ICONS = { seven: Zap, hiit: Flame, core: Target, legs: Footprints };
function IconBubble({ icon: I, color = "var(--c-gold)", size = 40 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: `color-mix(in srgb, ${color} 14%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <I size={Math.round(size * 0.5)} color={color} />
    </div>
  );
}

const QUICK_COLORS = ["#F5A524", "#E8463E", "#2585FF", "#22A06B", "#8B5CF6", "#06B6D4"];
function QuickIcon({ k, size }) {
  const I = QUICK_ICONS[k] || Timer;
  const i = Math.max(0, QUICK_PRESETS.findIndex((p) => p.key === k));
  return <IconBubble icon={I} color={QUICK_COLORS[i % QUICK_COLORS.length]} size={Math.round(size * 1.8)} />;
}

function TrainTile({ icon: Icon, label, onClick, color }) {
  return (
    <Card onClick={onClick} style={{ cursor: "pointer", padding: "14px 8px 12px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
      <IconBubble icon={Icon} color={color} size={44} />
      <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.text, lineHeight: 1.2, overflowWrap: "anywhere" }}>{label}</div>
    </Card>
  );
}

// Sätze für einen neuen Start: die Werte vom letzten Mal als graue Platzhalter (pw/pr),
// ohne Verlauf drei leere Sätze — dann reicht ein Haken pro Satz.
function templateSets(workoutHistory, key) {
  for (let i = workoutHistory.length - 1; i >= 0; i--) {
    const ss = (workoutHistory[i].sets || []).filter((x) => x.exerciseKey === key);
    if (ss.length) return ss.slice(0, 6).map((x) => ({ weight: "", reps: "", pw: x.weight > 0 ? String(x.weight) : "", pr: String(x.reps) }));
  }
  return [{ weight: "", reps: "" }, { weight: "", reps: "" }, { weight: "", reps: "" }];
}

function TrainingScreen({ t, lang, planName, planDays = [], personalBests, workoutHistory, onStartWorkout, onOpenPlanBuilder, onOpenLibrary, onOpenRecords, activeWorkout, onSharePlan, onOpenFriends, onOpenQuick = () => {}, onOpenHistory = () => {}, savedPlans = [], onSelectPlan = () => {}, onDeletePlan = () => {}, onEditPlan = () => {} }) {
  const [openHist, setOpenHist] = useState(null); // aufgeklapptes Training im Verlauf
  const timed = workoutHistory.filter((w) => w.durationSec > 0);
  const avgSessionSec = timed.length ? Math.round(timed.reduce((s, w) => s + w.durationSec, 0) / timed.length) : null;
  const totalVolume = Math.round(workoutHistory.reduce((s, w) => s + w.volumeKg, 0));
  const trained = Object.keys(personalBests)
    .map((key) => ({ ex: EXERCISE_LIBRARY.find((e) => e.key === key), best: personalBests[key] }))
    .filter((x) => x.ex);
  // Standard: der Plan-Tag des heutigen Wochentags, sonst der erste
  const [selectedDayId, setSelectedDayId] = useState(() => (planDays.find((d) => wdsOf(d).includes(new Date().getDay())) || planDays[0])?.id ?? null);
  const hasPlanDays = planName && planDays.length > 0;
  const selectedDay = hasPlanDays ? planDays.find((d) => d.id === selectedDayId) || planDays[0] : null;
  const startFromCard = () => {
    if (!activeWorkout && selectedDay) {
      onStartWorkout(
        selectedDay.exercises.map((ex) => (ex.muscle === "cardio" ? { key: ex.key, cardio: true, minutes: "" } : { key: ex.key, sets: templateSets(workoutHistory, ex.key) }))
      );
    } else {
      onStartWorkout();
    }
  };
  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div data-train-hero>
        <Card style={{ marginBottom: 14, background: COLORS.raised, padding: "18px 16px" }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.text }}>{planName || t.freeWorkout}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, marginTop: 4, lineHeight: 1.4 }}>
            {selectedDay ? selectedDay.name + " · " + selectedDay.exercises.length + " " + exWord(t, selectedDay.exercises.length) : t.freeWorkoutSub}
          </div>
          {hasPlanDays && planDays.length > 1 && (
            <div style={{ display: "flex", gap: 8, marginTop: 14, overflowX: "auto", paddingBottom: 2 }}>
              {planDays.map((d) => (
                <Chip
                  key={d.id}
                  label={(wdsOf(d).length ? wdsOf(d).sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b)).map((w) => wdShort(w, lang)).join("/") + (wdsOf(d).some((w) => wdLong(w, lang) === d.name) ? "" : " · ") : "") + (wdsOf(d).some((w) => wdLong(w, lang) === d.name) ? "" : d.name) + (wdsOf(d).includes(new Date().getDay()) ? " ●" : "")}
                  active={(selectedDay && selectedDay.id) === d.id}
                  onClick={() => setSelectedDayId(d.id)}
                />
              ))}
            </div>
          )}
          <button data-train-start onClick={startFromCard} style={{ width: "100%", marginTop: 16, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "15px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15.5, cursor: "pointer" }}>
            {activeWorkout ? t.resumeWorkout : t.startWorkout}
          </button>
          {/* Schnellster Einstieg: letztes Training 1:1 übernehmen, Sätze vorbefüllt */}
          {!activeWorkout && workoutHistory.length > 0 && (
            <button
              data-train-repeat
              onClick={() => {
                const lw = workoutHistory[workoutHistory.length - 1];
                const out = [];
                const seen = new Set();
                (lw.sets || []).forEach((s) => {
                  if (seen.has(s.exerciseKey)) return;
                  seen.add(s.exerciseKey);
                  out.push({ key: s.exerciseKey, sets: lw.sets.filter((x) => x.exerciseKey === s.exerciseKey).slice(0, 6).map((x) => ({ weight: "", reps: "", pw: x.weight > 0 ? String(x.weight) : "", pr: String(x.reps) })) });
                });
                (lw.cardio || []).forEach((c) => out.push({ key: c.exerciseKey, cardio: true, minutes: "" }));
                if (out.length) onStartWorkout(out);
              }}
              style={{ width: "100%", marginTop: 10, background: COLORS.surface, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            >
              <RotateCcw size={15} /> {t.trainRepeatLast}
            </button>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
            {!hasPlanDays ? (
              <span data-tpl-hint onClick={onOpenPlanBuilder} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
                {t.tplHint}
              </span>
            ) : (
              <span onClick={onSharePlan} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
                <Share2 size={14} /> {t.sharePlanLink}
              </span>
            )}
            {hasPlanDays && (
              <span onClick={onOpenPlanBuilder} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
                + {t.newPlan}
              </span>
            )}
          </div>
        </Card>
      </div>

      {savedPlans.length > 0 && (
        <div data-my-plans style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.myPlans}</span>
            <span onClick={onOpenPlanBuilder} style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>+ {t.newPlan}</span>
          </div>
          <Card style={{ padding: 4 }}>
            {savedPlans.map((p, i) => {
              const active = p.name === planName;
              const dn = (p.days || []).length;
              return (
                <div key={p.name + i} data-plan-row={active ? "active" : "idle"} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 12px", borderBottom: i < savedPlans.length - 1 ? "1px solid " + COLORS.border : "none" }}>
                  <div onClick={() => !active && onSelectPlan(p)} style={{ flex: 1, minWidth: 0, cursor: active ? "default" : "pointer" }}>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
                      {dn === 1 ? t.planDay1 : t.planDaysN.replace("{n}", dn)} · {(p.days || []).map((d) => d.name).join(", ").slice(0, 60)}
                    </div>
                  </div>
                  {active ? (
                    <>
                      <span style={{ padding: "4px 10px", borderRadius: 999, background: COLORS.goldSoft, color: COLORS.gold, fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 700 }}>{t.planActive}</span>
                      <span onClick={onEditPlan} aria-label={t.planEdit} style={{ cursor: "pointer", display: "flex", padding: 4 }}><Pencil size={15} color={COLORS.dim} /></span>
                    </>
                  ) : (
                    <span onClick={() => { if (window.confirm(t.planDeleteAsk)) onDeletePlan(p.name); }} aria-label="Delete" style={{ cursor: "pointer", display: "flex", padding: 4 }}><X size={16} color={COLORS.dim} /></span>
                  )}
                </div>
              );
            })}
          </Card>
        </div>
      )}

      <QuickWorkoutCards t={t} onOpen={onOpenQuick} />

      <div data-train-library><Card onClick={onOpenLibrary} style={{ cursor: "pointer", marginBottom: 12, display: "flex", alignItems: "center", gap: 14, padding: "14px 16px" }}>
        <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#0b0c0e", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <BodyIcon primary={["chest", "biceps", "quads"]} width={16} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text }}>{t.viewLibrary}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{t.libraryCardSub}</div>
        </div>
        <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
      </Card></div>
      <div data-train-tiles style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
        <TrainTile icon={Trophy} color="#F5A524" label={t.recordsTitle} onClick={onOpenRecords} />
        <TrainTile icon={Users} color="#8B5CF6" label={t.friendsTitle} onClick={onOpenFriends} />
      </div>

      {/* Abgeschlossene Trainings direkt im Training-Tab sichtbar — Wunsch 21.11. */}
      {workoutHistory.length > 0 && (
        <div data-train-history>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.historyTitle}</span>
            <span onClick={onOpenHistory} style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.trainHistAll}</span>
          </div>
          <Card style={{ padding: 4, marginBottom: 18 }}>
            {workoutHistory.slice(-6).reverse().map((w, i, arr) => (
              <div key={w.dateISO + i} data-hist-row onClick={() => setOpenHist(openHist === w.dateISO ? null : w.dateISO)} style={{ cursor: "pointer", padding: "12px 12px", borderBottom: i < arr.length - 1 ? `1px solid ${COLORS.border}` : "none" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <IconBubble icon={w.imported ? HeartPulse : Dumbbell} color={w.imported ? "#E8463E" : "#2585FF"} size={40} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text }}>
                    {new Date(w.dateISO).toLocaleDateString(localeOf(lang), { weekday: "short", day: "numeric", month: "short" })}
                    {w.imported ? " · " + (w.source || "Health") : ""}
                  </div>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
                    {[w.durationSec > 0 ? Math.round(w.durationSec / 60) + " min" : null, w.volumeKg > 0 ? Math.round(w.volumeKg) + " kg" : null, w.burnedKcal > 0 ? Math.round(w.burnedKcal) + " kcal" : null, (w.sets || []).length ? (w.sets || []).length + " " + ((w.sets || []).length === 1 && t.setSingular ? t.setSingular : t.setsLabel) : null].filter(Boolean).join(" · ") || "—"}
                  </div>
                </div>
                <ChevronLeft size={16} color={COLORS.dim} style={{ transform: openHist === w.dateISO ? "rotate(90deg)" : "rotate(-90deg)", flexShrink: 0, transition: "transform .2s" }} />
              </div>
              {openHist === w.dateISO && (
                <div data-hist-detail style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid " + COLORS.border }}>
                  {[...new Set((w.sets || []).map((x) => x.exerciseKey))].map((key) => {
                    const ex = EXERCISE_LIBRARY.find((e) => e.key === key);
                    const sets = (w.sets || []).filter((x) => x.exerciseKey === key);
                    return (
                      <div key={key} style={{ marginBottom: 8 }}>
                        <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text }}>{ex ? (lang === "de" ? ex.nameDe : ex.name) : key}</div>
                        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 2 }}>{sets.map((x) => (x.weight > 0 ? dec(x.weight) + " × " : "") + x.reps).join(" · ")}</div>
                      </div>
                    );
                  })}
                  {(w.cardio || []).map((c, ci) => {
                    const ex = EXERCISE_LIBRARY.find((e) => e.key === c.exerciseKey);
                    return (
                      <div key={"c" + ci} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6 }}>
                        <b style={{ color: COLORS.text }}>{ex ? (lang === "de" ? ex.nameDe : ex.name) : c.exerciseKey}</b> · {c.minutes} min
                      </div>
                    );
                  })}
                  {!(w.sets || []).length && !(w.cardio || []).length && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>—</div>}
                </div>
              )}
              </div>
            ))}
          </Card>
        </div>
      )}

      {trained.length > 0 && (
        <>
          <div style={{ marginBottom: 10 }}>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.yourExercises}</span>
          </div>
          <Card style={{ padding: 4, marginBottom: 18 }}>
            {trained.map(({ ex, best }, i) => (
              <div key={ex.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "13px 12px", borderBottom: i < trained.length - 1 ? `1px solid ${COLORS.border}` : "none" }}>
                <span style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text, fontWeight: 500 }}>{lang === "de" ? ex.nameDe : ex.name}</span>
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13, color: COLORS.gold, fontWeight: 700 }}>
                  {t.bestLabel}: {best} kg
                </span>
              </div>
            ))}
          </Card>
        </>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Card>
          <IconBubble icon={Timer} color="#22A06B" size={38} />
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, marginTop: 10 }}>{formatDuration(avgSessionSec)}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{t.avgSession}</div>
        </Card>
        <Card>
          <IconBubble icon={Flame} color="#F5A524" size={38} />
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, marginTop: 10 }}>{totalVolume} kg</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{t.volume}</div>
        </Card>
      </div>
    </div>
  );
}

function LineChart({ points, color, height = 140, unit = "" }) {
  const w = 300;
  const padX = 24;
  const padTop = 26;
  const padBottom = 26;
  const n = points.length;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => [n === 1 ? w / 2 : padX + (i / (n - 1)) * (w - 2 * padX), padTop + (1 - (p - min) / range) * (height - padTop - padBottom)]);
  const path = coords.map(([x, y], i) => (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const areaPath = path + " L" + coords[n - 1][0] + "," + height + " L" + coords[0][0] + "," + height + " Z";
  const gradId = "fade-" + color.replace(/[^a-z0-9]/gi, "");
  const maxIdx = points.lastIndexOf(max);
  const minIdx = points.indexOf(min);
  const fmtV = (v) => dec(Math.round(v * 10) / 10) + (unit ? " " + unit : "");
  const anchorFor = (x) => (x < 40 ? "start" : x > w - 40 ? "end" : "middle");
  const marker = (idx, c, above) => (
    <g key={idx + "-" + c}>
      <circle cx={coords[idx][0]} cy={coords[idx][1]} r={5.5} fill={COLORS.bg} stroke={c} strokeWidth={2.5} />
      <text x={coords[idx][0]} y={coords[idx][1] + (above ? -11 : 19)} textAnchor={anchorFor(coords[idx][0])} fontSize="11" fontWeight="700" fontFamily="var(--f-display)" fill={c}>
        {(above ? "▲ " : "▼ ") + fmtV(points[idx])}
      </text>
    </g>
  );
  // The far left (oldest) and far right (newest) point don't automatically
  // get a label unless they happen to be the min/max — label them too, in a
  // plain neutral style, so both edges of the chart always show a value.
  const edgeLabel = (idx) => {
    const [x, y] = coords[idx];
    const above = y > 40;
    return (
      <g key={"edge-" + idx}>
        <circle cx={x} cy={y} r={3.5} fill={COLORS.bg} stroke={COLORS.dim} strokeWidth={2} />
        <text x={x} y={y + (above ? -10 : 17)} textAnchor={anchorFor(x)} fontSize="10.5" fontWeight="600" fontFamily="var(--f-text)" fill={COLORS.dim}>
          {fmtV(points[idx])}
        </text>
      </g>
    );
  };
  const firstIdx = 0;
  const lastIdx = n - 1;
  return (
    <svg viewBox={"0 0 " + w + " " + height} width="100%" style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {n > 1 && <path d={areaPath} fill={"url(#" + gradId + ")"} />}
      {n > 1 && <path d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />}
      {n > 1 && firstIdx !== minIdx && firstIdx !== maxIdx && edgeLabel(firstIdx)}
      {n > 1 && lastIdx !== minIdx && lastIdx !== maxIdx && edgeLabel(lastIdx)}
      {max !== min && marker(minIdx, COLORS.coral, false)}
      {marker(maxIdx, COLORS.gold, true)}
    </svg>
  );
}

// Zuschneide-Editor fürs Fortschrittsfoto: Bild im 3:4-Rahmen verschieben (ziehen)
// und zoomen (Regler), gespeichert wird genau der sichtbare Ausschnitt.
function PhotoCropModal({ t, src, onCancel, onSave }) {
  const FW = 240, FH = 320; // Rahmen in px (3:4, wie Vergleichsansicht und Thumbnails)
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [img, setImg] = useState(null);
  const drag = useRef(null);
  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);
  const base = img ? Math.max(FW / img.naturalWidth, FH / img.naturalHeight) : 1; // "cover"
  const scale = base * zoom;
  const clampPos = (p, z) => {
    if (!img) return p;
    const s = base * z;
    const maxX = Math.max(0, (img.naturalWidth * s - FW) / 2);
    const maxY = Math.max(0, (img.naturalHeight * s - FH) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, p.x)), y: Math.min(maxY, Math.max(-maxY, p.y)) };
  };
  const onDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setPos(clampPos({ x: drag.current.ox + (e.clientX - drag.current.sx), y: drag.current.oy + (e.clientY - drag.current.sy) }, zoom));
  };
  const onUp = () => {
    drag.current = null;
  };
  const apply = () => {
    if (!img) return;
    const OUT_W = 600, OUT_H = 800;
    const sw = FW / scale, sh = FH / scale;
    const sx = img.naturalWidth / 2 - pos.x / scale - sw / 2;
    const sy = img.naturalHeight / 2 - pos.y / scale - sh / 2;
    const cv = document.createElement("canvas");
    cv.width = OUT_W;
    cv.height = OUT_H;
    cv.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, OUT_W, OUT_H);
    onSave(cv.toDataURL("image/jpeg", 0.85));
  };
  return (
    <div data-photo-crop style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(0,0,0,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 20, padding: 18, width: "100%", maxWidth: 320 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, marginBottom: 4, textAlign: "center" }}>{t.photoEditTitle}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginBottom: 12, textAlign: "center" }}>{t.photoEditHint}</div>
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ position: "relative", width: FW, height: FH, margin: "0 auto", borderRadius: 14, overflow: "hidden", background: COLORS.raised, cursor: "grab", touchAction: "none" }}
        >
          {img && (
            <img
              src={src}
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: img.naturalWidth * scale,
                height: img.naturalHeight * scale,
                maxWidth: "none",
                transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
                userSelect: "none",
                pointerEvents: "none",
              }}
            />
          )}
        </div>
        <input
          data-photo-crop-zoom
          type="range"
          min={100}
          max={300}
          value={zoom * 100}
          onChange={(e) => {
            const z = Number(e.target.value) / 100;
            setZoom(z);
            setPos((p) => clampPos(p, z));
          }}
          style={{ width: "100%", marginTop: 14, accentColor: COLORS.gold }}
        />
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button data-photo-crop-cancel onClick={onCancel} style={{ flex: 1, background: COLORS.raised, border: `1px solid ${COLORS.border}`, color: COLORS.text, borderRadius: 12, padding: "12px 10px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            {t.photoEditCancel}
          </button>
          <button data-photo-crop-apply onClick={apply} style={{ flex: 1, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 10px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            {t.photoEditApply}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProgressScreen({ t, lang, weightLog, workoutHistory, onAddWeight, onDeleteWeight, photos, onAddPhoto, onDeletePhoto, measures = [], onAddMeasure = () => {}, onDeleteMeasure = () => {}, weekly = null, onApplyWeekly = () => {}, premium = false, onUpsell = () => {}, phase = null, onSavePhase = () => {} }) {
  const [range, setRange] = useState(3);
  const [slider, setSlider] = useState(50);
  // Vergleich nur über ausdrückliche Auswahl: 1. Tipp = Vorher, 2. Tipp = Nachher (Wunsch 21.11.)
  const [sel, setSel] = useState([]);
  const [photoDate, setPhotoDate] = useState(() => dateKey(new Date())); // Aufnahmedatum fürs nächste Foto
  const swipeXRef = useRef(null); // Start-X fürs Wischen im Vergleichsbild
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const sorted = [...photos].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const validSel = sel.filter((id) => sorted.some((p) => p.id === id));
  const before = validSel.length ? sorted.find((p) => p.id === validSel[0]) : null;
  const after = validSel.length > 1 ? sorted.find((p) => p.id === validSel[1]) : null;
  // Tipp auf ein Foto: erst Vorher, dann Nachher; nochmal tippen wählt ab; drittes Foto startet neu
  const compareRef = useRef(null);
  const toggleSel = (id) =>
    setSel((s) => {
      if (s.includes(id)) return s.filter((x) => x !== id);
      const next = s.length >= 2 ? [id] : [...s, id];
      if (next.length === 2) {
        // Immer das ältere Foto als "Vorher": die Reihenfolge stimmt damit von selbst
        const dateOf = (pid) => Date.parse((sorted.find((p) => p.id === pid) || {}).dateISO || 0);
        next.sort((a, b) => dateOf(a) - dateOf(b));
        // Der fertige Vergleich springt sofort ins Bild — klare Bestätigung der Auswahl
        setTimeout(() => compareRef.current && compareRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
      }
      return next;
    });
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(localeOf(lang), { day: "numeric", month: "short", year: "numeric" });

  const [photoError, setPhotoError] = useState(null);
  const [cropSrc, setCropSrc] = useState(null);
  const pickPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);
    try {
      // Erst in den Zuschneide-Editor (Grösse/Ausschnitt anpassen), gespeichert wird dort.
      setCropSrc(await downscaleImage(file, 1280));
    } catch {
      setPhotoError(t.progressPhotoError);
    }
  };
  const saveCropped = (dataUrl) => {
    // Aufnahmedatum frei wählbar — so lassen sich auch ältere Fotos korrekt einsortieren
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(photoDate) ? new Date(photoDate + "T12:00").toISOString() : new Date().toISOString();
    onAddPhoto({ id: Date.now(), dateISO: iso, dataUrl });
    // A photo you just added should always show up as "after" — otherwise
    // an earlier tap on an older thumbnail keeps overriding new uploads.
    setCompareId(null);
    setCropSrc(null);
  };
  const [weightInput, setWeightInput] = useState("");
  const [weightErr, setWeightErr] = useState(false);
  const [exKey, setExKey] = useState(null);
  const [exMetric, setExMetric] = useState("weight");

  const rangeDays = [28, 90, 365, Infinity][range];
  const shownWeights = weightLog.filter((w) => rangeDays === Infinity || Date.now() - new Date(w.dateISO).getTime() <= rangeDays * 86400000);
  const latest = weightLog.length ? weightLog[weightLog.length - 1].kg : null;

  const trainedKeys = [...new Set(workoutHistory.flatMap((w) => (w.sets || []).map((s) => s.exerciseKey)))];
  const activeKey = exKey && trainedKeys.includes(exKey) ? exKey : trainedKeys[0];
  // per workout: heaviest weight, estimated one-rep max (Epley) or total volume of the chosen exercise
  const exPoints = workoutHistory
    .map((w) => {
      const ss = (w.sets || []).filter((s) => s.exerciseKey === activeKey);
      if (!ss.length) return null;
      if (exMetric === "orm") return Math.max(...ss.map((s) => (s.reps > 1 ? s.weight * (1 + s.reps / 30) : s.weight)));
      if (exMetric === "volume") return ss.reduce((a, s) => a + s.weight * s.reps, 0);
      return Math.max(...ss.map((s) => s.weight));
    })
    .filter((v) => v !== null)
    .map((v) => Math.round(v * 10) / 10);
  const exBest = exPoints.length ? Math.max(...exPoints) : null;

  const saveWeight = () => {
    const kg = parseFloat(weightInput.replace(",", "."));
    // Nur realistische Werte (30–300 kg), sonst Hinweis statt stillem Ignorieren
    if (kg >= 30 && kg <= 300) {
      onAddWeight(Math.round(kg * 10) / 10);
      setWeightInput("");
      setWeightErr(false);
    } else setWeightErr(true);
  };

  return (
    <div style={{ padding: "0 20px 24px" }}>
      {weekly && <WeeklyReviewCard t={t} review={weekly} mode="progress" onApply={onApplyWeekly} premium={premium} onUpsell={onUpsell} />}
      <PhaseCard t={t} premium={premium} onUpsell={onUpsell} phase={phase} onSave={onSavePhase} weightLog={weightLog} />
      <MuscleRankCard t={t} workoutHistory={workoutHistory} />
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        {t.ranges.map((r, i) => (
          <Chip key={r} label={r} active={range === i} onClick={() => setRange(i)} />
        ))}
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}><IconBubble icon={Scale} color="#2585FF" size={34} />{t.weightTrend}</span>
          {latest !== null && (
            <span style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.teal }}>
              {latest} <span style={{ fontSize: 12, color: COLORS.dim, fontWeight: 400 }}>kg</span>
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input type="text" inputMode="decimal" value={weightInput} onChange={(e) => { setWeightInput(e.target.value); setWeightErr(false); }} placeholder={t.weightInputPlaceholder} style={{ ...numInputStyle, flex: 1 }} />
          <button onClick={saveWeight} style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
            {t.saveWeight}
          </button>
        </div>
        {weightErr && <div data-weight-err style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, margin: "-4px 0 10px" }}>{t.weightRangeHint}</div>}
        {shownWeights.length >= 2 ? (
          <LineChart points={shownWeights.map((w) => w.kg)} color={COLORS.teal} unit="kg" />
        ) : (
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>{t.needMoreWeights}</div>
        )}

        {shownWeights.length > 0 && (
          <div style={{ marginTop: 14, maxHeight: 220, overflowY: "auto", borderTop: `1px solid ${COLORS.border}` }}>
            {[...shownWeights].reverse().map((w, i) => (
              <div key={w.dateISO + "-" + i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 2px", borderBottom: `1px solid ${COLORS.border}` }}>
                <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>
                  {fmtDate(w.dateISO)}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{w.kg} kg</span>
                  <div onClick={() => onDeleteWeight(w.dateISO)} style={{ cursor: "pointer", padding: 4 }}>
                    <X size={14} color={COLORS.dim} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <MeasuresCard t={t} lang={lang} measures={measures} onAdd={onAddMeasure} onDelete={onDeleteMeasure} rangeDays={rangeDays} />

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}><IconBubble icon={TrendingUp} color="#22A06B" size={34} />{t.exerciseProgress}</span>
          {exBest !== null && (
            <span style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.gold }}>
              {exBest} <span style={{ fontSize: 12, color: COLORS.dim, fontWeight: 400 }}>kg</span>
            </span>
          )}
        </div>
        {trainedKeys.length === 0 ? (
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>{t.noProgressYet}</div>
        ) : (
          <>
            <div data-ex-metrics style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              {[["weight", t.exMetricWeight], ["orm", t.exMetricOrm], ["volume", t.exMetricVolume]].map(([m, label]) => (
                <Chip key={m} label={label} active={exMetric === m} onClick={() => setExMetric(m)} />
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12, overflowX: "auto", paddingBottom: 2 }}>
              {trainedKeys.map((k) => {
                const ex = EXERCISE_LIBRARY.find((e) => e.key === k);
                return ex ? <Chip key={k} label={lang === "de" ? ex.nameDe : ex.name} active={k === activeKey} onClick={() => setExKey(k)} /> : null;
              })}
            </div>
            {exPoints.length >= 2 ? (
              <LineChart points={exPoints} color={COLORS.gold} unit="kg" />
            ) : (
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>{t.exerciseProgressHint}</div>
            )}
          </>
        )}
      </Card>

      {/* Fotovergleich entfernt (Wunsch 23.12.2026) */}
    </div>
  );
}

const MOODS = {
  1: { icon: Angry, color: "#E2694F" },
  2: { icon: Frown, color: "#F0954A" },
  3: { icon: Meh, color: "#E0B12F" },
  4: { icon: Smile, color: "#63C46A" },
  5: { icon: Laugh, color: "#1FB57A" },
};

function MoodFace({ mood, size = 20 }) {
  const m = MOODS[mood] || MOODS[3];
  const Icon = m.icon;
  return <Icon size={size} color={m.color} />;
}

// Icons are looked up from the note type at render time. They used to be saved inside
// the note, but a component can't be stored as JSON — after a reload the note came back
// with a broken icon and opening the Notes tab crashed the whole app to a blank screen.
const NOTE_ICONS = { 1: Dumbbell, 2: UtensilsCrossed, 3: Smile };

function NotesScreen({ t, lang, notes, filter, setFilter, onAddNote }) {
  const shown = filter === 0 ? notes : notes.filter((e) => e.type === filter);
  const noteDate = (e) => {
    if (!e.dateISO) return e.date;
    const d = new Date(e.dateISO);
    const k = dateKey(d);
    if (k === dateKey(new Date())) return t.diaryToday;
    if (k === dateKey(new Date(Date.now() - 86400000))) return t.diaryYesterday;
    return d.toLocaleDateString(localeOf(lang), { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div onClick={onAddNote} style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "12px 14px", marginBottom: 16, cursor: "pointer" }}>
        <Plus size={16} color={COLORS.gold} />
        <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.gold }}>{t.newNote}</span>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        {t.filters.map((f, i) => (
          <Chip key={f} label={f} active={filter === i} onClick={() => setFilter(i)} />
        ))}
      </div>

      {shown.length === 0 ? (
        <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13.5, marginTop: 40 }}>{t.journalEmpty}</div>
      ) : (
        shown.map((e) => (
          <Card key={e.id} style={{ marginBottom: 12, display: "flex", gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 11, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {(() => {
                const Icon = NOTE_ICONS[e.type] || NotebookPen;
                return <Icon size={16} color={COLORS.gold} />;
              })()}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.text }}>{noteDate(e)}</span>
                <MoodFace mood={e.mood} size={20} />
              </div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, lineHeight: 1.5 }}>{e.text}</div>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

/* ---------------- Note composer ---------------- */

function NoteComposer({ t, onSave }) {
  const [category, setCategory] = useState(null);
  const [text, setText] = useState("");
  const [mood, setMood] = useState(3);

  const categories = [
    { type: 1, label: t.filters[1], icon: Dumbbell },
    { type: 2, label: t.filters[2], icon: UtensilsCrossed },
    { type: 3, label: t.filters[3], icon: Smile },
  ];

  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        {categories.map((c) => (
          <div
            key={c.type}
            onClick={() => setCategory(c.type)}
            style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "14px 8px", borderRadius: 14, cursor: "pointer", background: category === c.type ? COLORS.goldSoft : COLORS.surface, border: `1.5px solid ${category === c.type ? COLORS.gold : COLORS.border}` }}
          >
            <c.icon size={18} color={category === c.type ? COLORS.gold : COLORS.dim} />
            <span style={{ fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 600, color: category === c.type ? COLORS.gold : COLORS.dim }}>{c.label}</span>
          </div>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.notePlaceholder}
        rows={5}
        style={{ width: "100%", background: COLORS.raised, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 14, color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14, outline: "none", resize: "none", marginBottom: 20 }}
      />

      <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 10 }}>{t.moodLabel}</div>
      <div style={{ display: "flex", gap: 10, marginBottom: 26 }}>
        {[1, 2, 3, 4, 5].map((m) => (
          <div
            key={m}
            onClick={() => setMood(m)}
            style={{ width: 48, height: 48, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: m === mood ? COLORS.goldSoft : COLORS.surface, border: `2px solid ${m === mood ? MOODS[m].color : COLORS.border}`, opacity: m === mood ? 1 : 0.6 }}
          >
            <MoodFace mood={m} size={26} />
          </div>
        ))}
      </div>

      <button
        disabled={!text.trim()}
        onClick={() =>
          onSave({
            type: category || 3,
            text: text.trim(),
            mood,
          })
        }
        style={{ width: "100%", background: !text.trim() ? COLORS.raised : COLORS.gold, color: !text.trim() ? COLORS.dim : COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: !category || !text.trim() ? "default" : "pointer" }}
      >
        {t.saveNote}
      </button>
    </div>
  );
}

/* ---------------- Workout flow ---------------- */

const numInputStyle = {
  width: "100%",
  background: COLORS.raised,
  border: `1px solid ${COLORS.border}`,
  borderRadius: 10,
  padding: "10px 12px",
  color: COLORS.text,
  fontFamily: "var(--f-text)",
  fontSize: 14,
  outline: "none",
};

// Training time without paused periods: while paused the clock stands still.
const workoutElapsedMs = (aw, now) => Math.max(0, (aw.pausedAt || now) - aw.startedAt - (aw.pausedMs || 0));

// Visible on every screen while a workout runs, so the timer can't be forgotten.
function WorkoutBanner({ t, aw, onOpen }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div onClick={onOpen} style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 20px 10px", padding: "10px 14px", borderRadius: 14, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, cursor: "pointer" }}>
      <Timer size={16} color={COLORS.gold} />
      <span style={{ flex: 1, fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text }}>
        {aw.pausedAt ? t.workoutPaused : t.workoutRunning} · <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatDuration(Math.round(workoutElapsedMs(aw, now) / 1000))}</span>
      </span>
      <span style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: COLORS.gold }}>{t.resumeWorkout}</span>
    </div>
  );
}

// "Did you forget to stop it?" — asks once a workout has been running 2 h, whenever the
// app is open or comes back to the foreground; "still training" snoozes it for an hour.
function WorkoutLongPrompt({ t, aw, onEnd }) {
  const [open, setOpen] = useState(false);
  const snoozeUntil = useRef(0);
  const awRef = useRef(aw);
  awRef.current = aw;
  useEffect(() => {
    const check = () => {
      const a = awRef.current;
      if (!a.pausedAt && workoutElapsedMs(a, Date.now()) > 2 * 3600_000 && Date.now() > snoozeUntil.current) setOpen(true);
    };
    check();
    const id = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  if (!open) return null;
  const mins = Math.round(workoutElapsedMs(aw, Date.now()) / 60000);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: COLORS.bg, borderRadius: 24, padding: "26px 22px", width: "100%", maxWidth: 340, textAlign: "center" }}>
        <Timer size={34} color={COLORS.gold} />
        <div style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 800, color: COLORS.text, margin: "10px 0 6px" }}>{t.workoutLongTitle}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.dim, lineHeight: 1.5 }}>
          {t.workoutLongText} {Math.floor(mins / 60)}:{String(mins % 60).padStart(2, "0")} h.
        </div>
        <button onClick={() => { setOpen(false); onEnd(); }} style={{ width: "100%", marginTop: 18, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "13px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
          {t.workoutLongEnd}
        </button>
        <div onClick={() => { snoozeUntil.current = Date.now() + 3600_000; setOpen(false); }} style={{ marginTop: 14, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>
          {t.workoutLongKeep}
        </div>
      </div>
    </div>
  );
}

// Epley estimate of the one-rep max from a set (only meaningful up to ~12 reps).
const estimate1RM = (w, r) => (w > 0 && r > 0 && r <= 12 ? Math.round((r === 1 ? w : w * (1 + r / 30)) * 2) / 2 : 0);

function WorkoutSession({ t, lang, startedAt, pausedAt = null, pausedMs = 0, notStarted = false, onTogglePause, entries, onChangeEntries, onFinish, onDiscard, workoutHistory = [], difficultyBias = null }) {
  const gx = useGender();
  const [picking, setPicking] = useState(false);
  const [replaceIdx, setReplaceIdx] = useState(null); // welcher Eintrag gerade ersetzt wird (Picker im Ersetzen-Modus)
  const [pickGroup, setPickGroup] = useState("all");
  const [query, setQuery] = useState("");
  const nameOf = (ex) => (lang === "de" ? ex.nameDe : ex.name);

  // Elapsed time is computed from a persisted wall-clock start, not a
  // running counter — so it keeps counting correctly even after the app
  // was backgrounded (music, another app) or fully closed and reopened.
  // This tick just re-renders once a second while the screen is visible.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const elapsedSec = Math.round(workoutElapsedMs({ startedAt, pausedAt, pausedMs }, now) / 1000);

  // Rest timer between sets: ticking a set as done starts it. Counts down from a wall-clock
  // end time (so it stays right if the phone sleeps) and beeps/vibrates when it is over.
  const [restDefault, setRestDefault] = usePersisted("restDefault", 90);
  const [restEnd, setRestEnd] = useState(null);
  const [restDoneUntil, setRestDoneUntil] = useState(0);
  const audioRef = useRef(null);
  const unlockAudio = () => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioRef.current = audioRef.current || new AC();
      audioRef.current.resume();
    } catch {
      /* no audio available */
    }
  };
  useEffect(() => {
    if (!restEnd || now < restEnd) return;
    setRestEnd(null);
    setRestDoneUntil(Date.now() + 8000);
    try {
      if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
      const ctx = audioRef.current;
      if (ctx) {
        [0, 0.28].forEach((d) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = 880;
          g.gain.value = 0.2;
          o.connect(g);
          g.connect(ctx.destination);
          o.start(ctx.currentTime + d);
          o.stop(ctx.currentTime + d + 0.2);
        });
      }
    } catch {
      /* sound is a nicety */
    }
  }, [now, restEnd]);
  const startRest = (sec) => {
    if (sec > 0) setRestEnd(Date.now() + sec * 1000);
  };
  const restLeft = restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;

  // What you lifted the last time you trained this exercise.
  const lastSets = (key) => {
    for (let i = workoutHistory.length - 1; i >= 0; i--) {
      const ss = (workoutHistory[i].sets || []).filter((x) => x.exerciseKey === key);
      if (ss.length) return ss;
    }
    return null;
  };

  // Übung hinzufügen ODER (wenn replaceIdx gesetzt) eine bestehende ersetzen.
  // Kraftübungen starten direkt mit den Sätzen vom letzten Mal — ein Haken pro
  // Satz genügt dann zum Loggen (wie bei Strong/Hevy), nichts mehr abtippen.
  const prefilledSets = (key) => {
    const last = lastSets(key);
    // Werte vom letzten Mal stehen grau als Platzhalter im Feld (pw/pr) — der Haken übernimmt sie
    return last ? last.slice(0, 6).map((s) => ({ weight: "", reps: "", pw: s.weight > 0 ? String(s.weight) : "", pr: String(s.reps) })) : [{ weight: "", reps: "" }, { weight: "", reps: "" }, { weight: "", reps: "" }];
  };
  const addExercise = (key) => {
    const isCardio = (EXERCISE_LIBRARY.find((x) => x.key === key) || {}).muscle === "cardio";
    const fresh = isCardio ? { key, cardio: true, minutes: "" } : { key, sets: prefilledSets(key) };
    if (replaceIdx != null) onChangeEntries(entries.map((en, i) => (i === replaceIdx ? fresh : en)));
    else onChangeEntries([...entries, fresh]);
    setReplaceIdx(null);
    setPicking(false);
    setQuery("");
  };
  // Plausibilitätsgrenzen: "80" + getippte "82,5" ergab sonst 8082,5 kg als neuen Rekord
  const SET_MAX = { weight: 1000, reps: 500 };
  const updateSet = (ei, si, field, value) => {
    const num = parseFloat(String(value).replace(",", "."));
    if (SET_MAX[field] && Number.isFinite(num) && (num > SET_MAX[field] || num < 0)) return;
    if (field === "weight" && /[.,]\d{3,}/.test(String(value))) return; // max. 2 Nachkommastellen
    if (field === "reps" && /[.,]/.test(String(value))) return; // Wiederholungen nur ganze Zahlen
    onChangeEntries(entries.map((en, i) => (i !== ei ? en : { ...en, sets: en.sets.map((s, j) => (j !== si ? s : { ...s, [field]: value })) })));
  };
  const addSet = (ei) =>
    onChangeEntries(
      entries.map((en, i) => {
        if (i !== ei) return en;
        const prev = en.sets[en.sets.length - 1];
        const last = lastSets(en.key);
        // next set copies the previous one; the very first set starts from last time's numbers
        const fresh = prev
          ? { weight: "", reps: "", pw: prev.weight || prev.pw || "", pr: prev.reps || prev.pr || "" }
          : last
            ? { weight: "", reps: "", pw: last[0].weight > 0 ? String(last[0].weight) : "", pr: String(last[0].reps) }
            : { weight: "", reps: "" };
        return { ...en, sets: [...en.sets, fresh] };
      })
    );
  // one tap puts the suggested weight and reps in as the next set
  // Vorschlag übernehmen: in den ersten noch offenen Satz eintragen (sonst neuer Satz)
  const useSuggestion = (ei, sug) =>
    onChangeEntries(
      entries.map((en, i) => {
        if (i !== ei) return en;
        const val = { weight: sug.weight > 0 ? String(sug.weight) : "", reps: String(sug.reps) };
        const open = en.sets.findIndex((x) => !x.done);
        if (open < 0) return { ...en, sets: [...en.sets, val] };
        return { ...en, sets: en.sets.map((x, j) => (j === open ? { ...x, ...val } : x)) };
      })
    );
  const toggleDone = (ei, si) => {
    unlockAudio();
    const cur = entries[ei].sets[si];
    const was = cur.done;
    // Leere Felder beim Abhaken mit den grauen Vorher-Werten füllen (ein Tipp pro Satz)
    onChangeEntries(
      entries.map((en, i) =>
        i !== ei ? en : { ...en, sets: en.sets.map((x, j) => (j !== si ? x : { ...x, done: !was, weight: !was && x.weight === "" ? x.pw || "" : x.weight, reps: !was && x.reps === "" ? x.pr || "" : x.reps })) }
      )
    );
    // exercises linked as a superset only rest after the last exercise of the group
    if (!was) {
      if (!entries[ei + 1]?.ss) startRest(restDefault);
    } else setRestEnd(null);
  };
  const toggleSuperset = (ei) => onChangeEntries(entries.map((en, i) => (i !== ei ? en : { ...en, ss: !en.ss })));
  const removeSet = (ei, si) =>
    onChangeEntries(entries.map((en, i) => (i !== ei ? en : { ...en, sets: en.sets.filter((_, j) => j !== si) })).filter((en) => en.cardio || en.sets.length > 0));
  const updateMinutes = (ei, value) => onChangeEntries(entries.map((en, i) => (i !== ei ? en : { ...en, minutes: value })));
  const removeEntry = (ei) => onChangeEntries(entries.filter((_, i) => i !== ei));
  const [menuFor, setMenuFor] = useState(null); // welche Übung ihr "⋯"-Menü offen hat
  const restCycle = () => {
    unlockAudio();
    const opts = [0, 60, 90, 120, 180];
    const next = opts[(opts.indexOf(restDefault) + 1) % opts.length];
    setRestDefault(next);
    if (!next) setRestEnd(null);
  };
  // Abwechslungs-Vorschlag angenommen: Übung in diesem Workout gegen die Alternative tauschen
  const swapExercise = (ei, altKey) => onChangeEntries(entries.map((en, i) => (i !== ei ? en : { ...en, key: altKey, sets: [] })));

  const setLog = [];
  const cardioLog = [];
  entries.forEach((en) => {
    if (en.cardio) {
      const mins = parseFloat(String(en.minutes).replace(",", "."));
      if (mins > 0) cardioLog.push({ exerciseKey: en.key, minutes: mins });
    }
  });
  entries.forEach((en) =>
    (en.sets || []).forEach((s) => {
      const w = parseFloat(String(s.weight).replace(",", "."));
      const r = parseInt(s.reps, 10);
      if (r > 0) setLog.push({ exerciseKey: en.key, weight: w > 0 ? w : 0, reps: r });
    })
  );
  const canFinish = setLog.length > 0 || cardioLog.length > 0;

  const finish = () =>
    onFinish({
      durationSec: elapsedSec,
      volumeKg: setLog.reduce((s, l) => s + l.weight * l.reps, 0),
      setLog,
      cardio: cardioLog,
    });

  if (picking) {
    const q = query.trim().toLowerCase();
    const groups = [["all", t.muscleAll], ["chest", t.muscleChest], ["back", t.muscleBack], ["legs", t.muscleLegs], ["shoulders", t.muscleShoulders], ["arms", t.muscleArms], ["core", t.muscleCore], ["glutes", t.muscleGlutes], ["cardio", t.muscleCardio]];
    const list = EXERCISE_LIBRARY.filter((ex) => (gx.gender === "diverse" || gx.showAll || visibleFor(ex.key, gx.gender)) && (pickGroup === "all" || ex.muscle === pickGroup) && (!q || ex.name.toLowerCase().includes(q) || ex.nameDe.toLowerCase().includes(q)));
    return (
      <div data-pick style={{ padding: "0 20px 24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "11px 14px", marginBottom: 12 }}>
          <Search size={16} color={COLORS.dim} />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.libSearchPlaceholder} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 13.5 }} />
        </div>
        <div data-pick-filter style={{ display: "flex", gap: 8, marginBottom: 12, overflowX: "auto", paddingBottom: 2, alignItems: "center" }}>
          {groups.map(([k, label]) =>
            FILTER_MUSCLES[k] ? <BodyTile key={k} label={label} active={pickGroup === k} onClick={() => setPickGroup(k)} ids={FILTER_MUSCLES[k]} /> : <Chip key={k} label={label} active={pickGroup === k} onClick={() => setPickGroup(k)} />
          )}
        </div>
        <Card style={{ padding: 4, maxHeight: 520, overflowY: "auto", marginBottom: 14 }}>
          {list.length === 0 && <div style={{ padding: 14, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.libNoResults}</div>}
          {list.map((ex, i) => (
            <div key={ex.key} onClick={() => addExercise(ex.key)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", cursor: "pointer", borderBottom: i < list.length - 1 ? `1px solid ${COLORS.border}` : "none" }}>
              <BodyThumb ex={ex} />
              <span style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{nameOf(ex)}</span>
            </div>
          ))}
        </Card>
        <button
          onClick={() => {
            setPicking(false);
            setReplaceIdx(null);
          }}
          style={{ width: "100%", background: "transparent", border: `1px solid ${COLORS.border}`, color: COLORS.dim, borderRadius: 14, padding: "13px 18px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
        >
          {t.back}
        </button>
      </div>
    );
  }

  // nothing in the workout yet: one clear next step instead of timers and rest buttons
  if (entries.length === 0) {
    return (
      <div data-workout-empty style={{ padding: "0 20px 24px" }}>
        <Card style={{ textAlign: "center", padding: "30px 18px 24px" }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.text }}>{t.emptyWorkoutTitle}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "6px 0 20px" }}>{t.emptyWorkout}</div>
          <button data-pick-first onClick={() => setPicking(true)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "15px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
            <Plus size={18} />
            <span>{t.addExerciseBtn}</span>
          </button>
        </Card>
        <div onClick={onDiscard} style={{ textAlign: "center", marginTop: 18, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>
          {t.discardWorkout}
        </div>
      </div>
    );
  }

  const head = { fontFamily: "var(--f-display)", fontSize: 10.5, fontWeight: 700, color: COLORS.dim, letterSpacing: 0.6, textTransform: "uppercase" };
  const cellInput = (done) => ({ ...numInputStyle, width: "100%", boxSizing: "border-box", textAlign: "center", padding: "9px 4px", fontSize: 15, fontWeight: 600, background: done ? "transparent" : COLORS.raised, border: "1px solid " + (done ? "transparent" : COLORS.border) });
  const GRID = "34px 1fr 64px 56px 38px";
  return (
    <div data-workout-v2 style={{ padding: "0 16px 24px" }}>
      {/* Kopf: Trainingszeit + Pause links, Fertig rechts — wie bei den grossen Trainings-Apps */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10 }}>
          <span data-workout-clock style={{ fontFamily: "var(--f-display)", fontSize: 26, fontWeight: 800, color: pausedAt ? COLORS.dim : COLORS.text, fontVariantNumeric: "tabular-nums" }}>{formatDuration(elapsedSec)}</span>
          {notStarted ? (
            <button data-workout-start onClick={() => { unlockAudio(); onTogglePause(); }} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: COLORS.teal, color: "#fff", border: "none", borderRadius: 12, padding: "9px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              <Play size={14} color="#fff" /> {t.wkStart}
            </button>
          ) : (
          <div onClick={onTogglePause} title={pausedAt ? t.workoutResume : t.workoutPause} aria-label={pausedAt ? t.workoutResume : t.workoutPause} style={{ width: 34, height: 34, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: pausedAt ? COLORS.gold : COLORS.raised, border: "1px solid " + (pausedAt ? COLORS.gold : COLORS.border) }}>
            {pausedAt ? <Play size={15} color={COLORS.bg} /> : <Pause size={15} color={COLORS.dim} />}
          </div>
          )}
        </div>
        <button data-workout-finish onClick={canFinish ? finish : onDiscard} style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "10px 20px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
          {t.wkFinish}
        </button>
      </div>

      {notStarted && <div data-workout-ready style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "-6px 0 14px" }}>{t.wkReady}</div>}
      {/* Pause zwischen den Sätzen: eine schmale Leiste, startet beim Abhaken von selbst */}
      {restEnd ? (
        <div data-rest-bar style={{ position: "relative", overflow: "hidden", display: "flex", alignItems: "center", gap: 12, background: COLORS.raised, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "9px 14px", marginBottom: 14 }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: Math.min(100, (restLeft / Math.max(1, restDefault)) * 100) + "%", background: COLORS.goldSoft, transition: "width 1s linear" }} />
          <Timer size={16} color={COLORS.gold} style={{ position: "relative" }} />
          <span style={{ position: "relative", flex: 1, fontFamily: "var(--f-display)", fontSize: 17, fontWeight: 800, color: COLORS.text, fontVariantNumeric: "tabular-nums" }}>
            {t.restTitle} {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}
          </span>
          <span onClick={() => setRestEnd((e) => e + 30000)} style={{ position: "relative", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.gold, cursor: "pointer" }}>+30 s</span>
          <span onClick={() => setRestEnd(null)} style={{ position: "relative", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>{t.restSkip}</span>
        </div>
      ) : restDoneUntil > now ? (
        <div style={{ textAlign: "center", background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 12, padding: "9px 14px", marginBottom: 14, fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.gold }}>{t.restDone}</div>
      ) : null}

      {entries.map((en, ei) => {
        const ex = EXERCISE_LIBRARY.find((e) => e.key === en.key);
        const prev = !en.cardio ? lastSets(en.key) : null;
        const sug = !en.cardio
          ? deloadDue(workoutHistory, en.key)
            ? deloadSuggestion(workoutHistory, en.key)
            : applyDifficulty(suggestNext(prev, ex && ex.muscle), difficultyBias, ex && ex.muscle)
          : null;
        const linked = en.ss || entries[ei + 1]?.ss;
        return (
          <div key={ei} data-ex-card style={{ marginBottom: 18, paddingLeft: linked ? 10 : 0, borderLeft: linked ? "3px solid " + COLORS.gold : "none" }}>
            {/* Übungskopf: Bild + Name, rechts das "⋯"-Menü */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              {ex && <BodyThumb ex={ex} small />}
              <span style={{ flex: 1, minWidth: 0, fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.gold }}>{ex ? nameOf(ex) : en.key}</span>
              <div data-ex-menu onClick={() => setMenuFor(menuFor === ei ? null : ei)} aria-label="More" style={{ width: 34, height: 30, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: menuFor === ei ? COLORS.raised : "transparent", color: COLORS.dim, fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 800, letterSpacing: 1 }}>
                ⋯
              </div>
            </div>
            {menuFor === ei && (
              <div data-ex-menu-open style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                <span onClick={() => { setMenuFor(null); setReplaceIdx(ei); setPicking(true); }} style={{ padding: "7px 12px", borderRadius: 999, cursor: "pointer", background: COLORS.raised, border: "1px solid " + COLORS.border, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.text }}>⇄ {t.exReplace}</span>
                {ei > 0 && !en.cardio && !entries[ei - 1].cardio && (
                  <span onClick={() => { setMenuFor(null); toggleSuperset(ei); }} style={{ padding: "7px 12px", borderRadius: 999, cursor: "pointer", background: en.ss ? COLORS.gold : COLORS.raised, border: "1px solid " + (en.ss ? COLORS.gold : COLORS.border), fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: en.ss ? COLORS.bg : COLORS.text }}>{t.superset}</span>
                )}
                <span onClick={() => { setMenuFor(null); removeEntry(ei); }} style={{ padding: "7px 12px", borderRadius: 999, cursor: "pointer", background: COLORS.raised, border: "1px solid " + COLORS.border, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.coral }}>{t.wkRemoveEx}</span>
              </div>
            )}

            {/* Vorschlag: eine dezente Zeile statt eines Kastens */}
            {sug && (
              <div data-suggest onClick={() => useSuggestion(ei, sug)} style={{ display: "flex", alignItems: "center", gap: 6, margin: "0 0 8px", cursor: "pointer", fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
                <Lightbulb size={13} color={COLORS.gold} />
                <span>{t.wkSuggestShort}: <b style={{ color: COLORS.text }}>{sug.weight > 0 ? dec(sug.weight) + " kg × " : ""}{sug.reps}</b></span>
                <span style={{ color: COLORS.gold, fontWeight: 700 }}>· {t.suggestUse}</span>
              </div>
            )}
            {!en.cardio && (en.sets || []).length === 0 && varietyDue(workoutHistory, en.key) && (() => {
              const alts = varietyAlternatives(EXERCISE_LIBRARY, en.key, entries.map((e) => e.key));
              if (!alts.length) return null;
              return (
                <div data-variety style={{ margin: "0 0 8px", fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>
                  {t.varietyHint}{" "}
                  {alts.map((a, i) => (
                    <span key={a.key}>
                      {i > 0 && " · "}
                      <span data-variety-alt={a.key} onClick={() => swapExercise(ei, a.key)} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>
                        {lang === "de" ? a.nameDe : a.name}
                      </span>
                    </span>
                  ))}
                </div>
              );
            })()}

            {en.cardio ? (
              <input type="text" inputMode="decimal" min="0" value={en.minutes} onChange={(e) => updateMinutes(ei, e.target.value)} placeholder={t.minutesLabel} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
            ) : (
              <>
                {/* Tabelle: SATZ · VORHER · KG · WDH · ✓ */}
                <div style={{ display: "grid", gridTemplateColumns: GRID, gap: 6, alignItems: "center", padding: "0 4px 6px" }}>
                  <span style={head}>{t.wkSet}</span>
                  <span style={head}>{t.wkPrev}</span>
                  <span style={{ ...head, textAlign: "center" }}>kg</span>
                  <span style={{ ...head, textAlign: "center" }}>{t.reps}</span>
                  <span style={{ ...head, textAlign: "center" }}>✓</span>
                </div>
                {(en.sets || []).map((s, si) => {
                  const p = prev && prev[si];
                  return (
                    <div key={si} data-set-row={s.done ? "done" : "open"} style={{ display: "grid", gridTemplateColumns: GRID, gap: 6, alignItems: "center", padding: "4px 4px", marginBottom: 4, borderRadius: 10, background: s.done ? "rgba(44,196,190,0.16)" : "transparent" }}>
                      {/* Satznummer antippen entfernt den Satz (wie bei Strong/Hevy über die Nummer) */}
                      <span onClick={() => removeSet(ei, si)} title="×" style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, textAlign: "center", cursor: "pointer" }}>{si + 1}</span>
                      <span style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {p ? (p.weight > 0 ? dec(p.weight) + " × " : "") + p.reps : "—"}
                      </span>
                      <input type="text" inputMode="decimal" value={s.weight} placeholder={s.pw || "0"} onFocus={(e) => e.target.select()} onChange={(e) => updateSet(ei, si, "weight", e.target.value)} style={cellInput(s.done)} />
                      <input type="number" inputMode="numeric" min="0" value={s.reps} placeholder={s.pr || "0"} onFocus={(e) => e.target.select()} onChange={(e) => updateSet(ei, si, "reps", e.target.value)} style={cellInput(s.done)} />
                      <div data-set-check onClick={() => toggleDone(ei, si)} style={{ width: 34, height: 32, justifySelf: "center", borderRadius: 9, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", background: s.done ? COLORS.teal : COLORS.raised, border: "1px solid " + (s.done ? COLORS.teal : COLORS.border) }}>
                        <Check size={17} color={s.done ? "#fff" : COLORS.dim} />
                      </div>
                    </div>
                  );
                })}
                <div data-add-set onClick={() => addSet(ei)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4, padding: "9px 0", borderRadius: 10, background: COLORS.raised, cursor: "pointer", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>
                  <Plus size={14} /> {t.addSet}
                </div>
              </>
            )}
          </div>
        );
      })}

      {/* Pausenzeit: ein Knopf, der durch die Zeiten schaltet (statt fünf Knöpfe) */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
        <span data-rest-cycle onClick={restCycle} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 999, cursor: "pointer", background: COLORS.raised, border: "1px solid " + COLORS.border, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim }}>
          <Timer size={13} /> {t.restTitle}: {restDefault ? restDefault + " s" : t.restOff}
        </span>
      </div>

      <div data-add-exercise onClick={() => setPicking(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 14, padding: "14px 14px", marginBottom: 14, cursor: "pointer" }}>
        <Plus size={17} color={COLORS.gold} />
        <span style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.gold }}>{t.addExerciseBtn}</span>
      </div>
      {!canFinish && <div style={{ textAlign: "center", marginBottom: 8, fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, lineHeight: 1.45 }}>{t.workoutNothingToSave}</div>}
      <div onClick={onDiscard} style={{ textAlign: "center", marginTop: 6, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.coral, cursor: "pointer" }}>
        {t.discardWorkout}
      </div>
    </div>
  );
}

const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

function Confetti() {
  const pieces = useMemo(() => {
    const colors = ["#F5C242", "#E2694F", "#2E9E5B", "#3B82F6", "#A855F7", "#F472B6"];
    return Array.from({ length: 60 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 1.2,
      dur: 2.6 + Math.random() * 2.2,
      size: 6 + Math.random() * 7,
      rot: Math.random() * 360,
      color: colors[i % colors.length],
      round: i % 3 === 0,
    }));
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 1001 }}>
      <style>{"@keyframes asfitConfetti { 0% { transform: translateY(-8vh) rotate(0deg); opacity: 1; } 100% { transform: translateY(108vh) rotate(720deg); opacity: 0.9; } }"}</style>
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{ position: "absolute", top: 0, left: p.left + "%", width: p.size, height: p.round ? p.size : p.size * 1.6, background: p.color, borderRadius: p.round ? "50%" : 2, transform: "rotate(" + p.rot + "deg)", animation: "asfitConfetti " + p.dur + "s " + p.delay + "s ease-in forwards", opacity: 0 }}
        />
      ))}
    </div>
  );
}

// The streak mascot "Sprout": strong on a long streak, friendly while it runs,
// worn out (pale, leaves hanging, dumbbell on the floor) once the streak is lost.
// ---------------- Seasonal look ----------------
const SeasonCtx = createContext({ key: null });
const useSeason = () => useContext(SeasonCtx);

// Dezente Jahreszeiten-Deko statt Emoji-Partikeln über der Bedienung: ein weicher Farbschleier
// oben, eine feine Akzentlinie und zwei grosse, stark weichgezeichnete Farbflächen, die kaum
// merklich treiben — dazu wenige winzige Farbpunkte für Charakter (Schnee im Winter usw.).
// Wechselt automatisch mit dem Datum (seasonFor) und steht still bei "Bewegung reduzieren".
function SeasonLayer({ season }) {
  const def = SEASONS[season];
  const dots = useMemo(() => {
    if (!def) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const dur = 16 + ((i * 7) % 12);
      return { left: (i * 29 + 9) % 94, size: 3 + (i % 3), dur, delay: -((i * 5.3) % dur), dx: ((i * 13) % 44) - 22 };
    });
  }, [season]);
  if (!def) return null;
  const dotAnim = def.motion === "rise" ? "asfitSeasonDotRise" : "asfitSeasonDotFall";
  return (
    <div data-season-layer={season} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 40 }}>
      <style>{`
        @keyframes asfitSeasonDriftA { 0% { transform: translate3d(-6%,-4%,0) scale(1) } 100% { transform: translate3d(7%,5%,0) scale(1.12) } }
        @keyframes asfitSeasonDriftB { 0% { transform: translate3d(5%,3%,0) scale(1.08) } 100% { transform: translate3d(-6%,-5%,0) scale(.96) } }
        @keyframes asfitSeasonGlow { 0% { opacity: .45 } 100% { opacity: .9 } }
        @keyframes asfitSeasonDotFall { 0% { transform: translate3d(0,-6vh,0); opacity: 0 } 12% { opacity: .4 } 88% { opacity: .4 } 100% { transform: translate3d(var(--dx),106vh,0); opacity: 0 } }
        @keyframes asfitSeasonDotRise { 0% { transform: translate3d(0,106vh,0); opacity: 0 } 12% { opacity: .4 } 88% { opacity: .4 } 100% { transform: translate3d(var(--dx),-6vh,0); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { .asfit-season-drift { animation: none !important } .asfit-season-dot { display: none !important } }
      `}</style>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 240, background: "radial-gradient(ellipse at 50% -14%, " + def.tint + "40, transparent 70%)" }} />
      <div className="asfit-season-drift" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: "linear-gradient(90deg, transparent, " + def.tint + "B3, transparent)", animation: "asfitSeasonGlow 6s ease-in-out infinite alternate" }} />
      <div className="asfit-season-drift" style={{ position: "absolute", top: "-12%", right: "-18%", width: "68vw", height: "68vw", maxWidth: 460, maxHeight: 460, borderRadius: "50%", background: "radial-gradient(circle, " + def.tint + "2E, transparent 68%)", filter: "blur(22px)", animation: "asfitSeasonDriftA 26s ease-in-out infinite alternate", willChange: "transform" }} />
      <div className="asfit-season-drift" style={{ position: "absolute", bottom: "-16%", left: "-20%", width: "74vw", height: "74vw", maxWidth: 520, maxHeight: 520, borderRadius: "50%", background: "radial-gradient(circle, " + def.tint + "21, transparent 70%)", filter: "blur(26px)", animation: "asfitSeasonDriftB 32s ease-in-out infinite alternate", willChange: "transform" }} />
      {dots.map((p, i) => (
        <span key={i} className="asfit-season-dot" style={{ position: "absolute", top: 0, left: p.left + "%", width: p.size, height: p.size, borderRadius: "50%", background: def.tint, opacity: 0, filter: "blur(.5px)", animation: dotAnim + " " + p.dur + "s linear " + p.delay + "s infinite", "--dx": p.dx + "px", willChange: "transform" }} />
      ))}
    </div>
  );
}

// what Sprout wears in each season (drawn on top of the leaves / face)
function seasonAccessory(season, body) {
  switch (season) {
    case "halloween":
      return (
        <g data-season-acc="halloween">
          <path d="M44 62 L75 6 L106 62 Z" fill="#4B2570" />
          <ellipse cx="75" cy="62" rx="40" ry="8" fill="#3A1C58" />
          <rect x="58" y="46" width="34" height="7" fill="#FF7A1A" />
        </g>
      );
    case "christmas":
      return (
        <g data-season-acc="christmas">
          <path d="M42 64 Q56 14 102 26 Q98 42 108 64 Z" fill="#D93A3A" />
          <ellipse cx="75" cy="64" rx="38" ry="8" fill="#FFFFFF" />
          <circle cx="103" cy="25" r="8" fill="#FFFFFF" />
        </g>
      );
    case "newyear":
      return (
        <g data-season-acc="newyear">
          <path d="M52 62 L75 8 L98 62 Z" fill="#F2C14E" />
          <path d="M60 46 L90 46 M56 56 L94 56" stroke="#E0457F" strokeWidth="5" />
          <circle cx="75" cy="8" r="6" fill="#E0457F" />
        </g>
      );
    case "winter":
      return (
        <g data-season-acc="winter">
          <path d="M36 78 Q75 96 114 78" stroke="#3C7DD9" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path d="M104 84 L112 112" stroke="#3C7DD9" strokeWidth="11" strokeLinecap="round" />
          <path d="M42 80 Q75 92 108 80" stroke="#FFFFFF" strokeWidth="2.4" fill="none" strokeDasharray="5 6" />
        </g>
      );
    case "valentine":
      return (
        <g data-season-acc="valentine">
          <path d="M75 30 C 58 6, 32 22, 75 52 C 118 22, 92 6, 75 30 Z" fill="#FF3D6E" />
        </g>
      );
    case "spring":
      return (
        <g data-season-acc="spring" transform="translate(40 38)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-8" rx="5" ry="8" fill="#FF9EC4" transform={"rotate(" + a + ")"} />
          ))}
          <circle r="5" fill="#FFD84A" />
        </g>
      );
    case "easter":
      return (
        <g data-season-acc="easter">
          <ellipse cx="56" cy="26" rx="9" ry="26" fill={body} transform="rotate(-12 56 26)" />
          <ellipse cx="56" cy="28" rx="4.5" ry="19" fill="#FFB7C9" transform="rotate(-12 56 28)" />
          <ellipse cx="94" cy="26" rx="9" ry="26" fill={body} transform="rotate(12 94 26)" />
          <ellipse cx="94" cy="28" rx="4.5" ry="19" fill="#FFB7C9" transform="rotate(12 94 28)" />
        </g>
      );
    case "summer":
      return (
        <g data-season-acc="summer">
          <rect x="46" y="78" width="28" height="18" rx="7" fill="#1F1F24" />
          <rect x="76" y="78" width="28" height="18" rx="7" fill="#1F1F24" />
          <path d="M74 85 L76 85" stroke="#1F1F24" strokeWidth="4" />
          <path d="M46 84 L38 80 M104 84 L112 80" stroke="#1F1F24" strokeWidth="3" strokeLinecap="round" />
          <path d="M52 83 L58 83" stroke="#FFFFFF" strokeWidth="2" opacity="0.5" />
        </g>
      );
    case "autumn":
      return (
        <g data-season-acc="autumn">
          <text x="75" y="42" fontSize="34" textAnchor="middle">🍁</text>
        </g>
      );
    default:
      return null;
  }
}

function Sprout({ mood = "ok", size = 64, who = "none", season = null }) {
  const weak = mood === "weak";
  const strong = mood === "strong";
  const body = weak ? "#A9B3C4" : "#2585FF";
  const dark = weak ? "#7E8798" : "#1A5FC0";
  const belly = weak ? "#DDD1D0" : "#F7B9A8";
  const leaf = weak ? "#A39D5C" : "#35B26B";
  const ink = "#2A1416";
  const arm = { fill: "none", stroke: body, strokeWidth: 13, strokeLinecap: "round" };
  const motion = weak ? "sproutSag 3.4s ease-in-out infinite" : strong ? "sproutBounce 1.2s ease-in-out infinite" : "sproutSway 3.2s ease-in-out infinite";
  const bell = (cx, cy, w, rot = 0) => (
    <g transform={`rotate(${rot} ${cx} ${cy})`}>
      <rect x={cx - w / 2} y={cy - 2.5} width={w} height="5" fill="#4A4A4F" />
      <rect x={cx - w / 2 - 5} y={cy - 9} width="6" height="18" rx="2" fill="#2E2E33" />
      <rect x={cx + w / 2 - 1} y={cy - 9} width="6" height="18" rx="2" fill="#2E2E33" />
    </g>
  );
  return (
    <svg viewBox="0 0 150 150" width={size} height={size} aria-hidden="true" data-who={who} style={{ display: "block", overflow: "visible" }}>
      <style>{`
        @keyframes sproutBounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes sproutSway { 0%,100% { transform: rotate(-1.5deg); } 50% { transform: rotate(1.5deg); } }
        @keyframes sproutSag { 0%,100% { transform: scale(1, 0.98); } 50% { transform: scale(1, 0.93); } }
        @keyframes sproutDrop { 0% { transform: translateY(0); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(18px); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .sprout-anim, .sprout-drop { animation: none !important; } }
      `}</style>
      <ellipse cx="75" cy="142" rx={weak ? 32 : 36} ry="6" fill="rgba(0,0,0,0.18)" />
      <g className="sprout-anim" style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: motion }}>
        <ellipse cx="58" cy="136" rx="13" ry="6" fill={dark} />
        <ellipse cx="92" cy="136" rx="13" ry="6" fill={dark} />
        {strong ? (
          <>
            <path d="M36 100 Q10 96 16 66" style={arm} />
            <path d="M114 100 Q140 96 132 66" style={arm} />
          </>
        ) : weak ? (
          <>
            <path d="M36 104 Q30 122 36 134" style={arm} />
            <path d="M114 104 Q120 122 114 134" style={arm} />
          </>
        ) : (
          <>
            <path d="M36 102 Q26 116 30 128" style={arm} />
            <path d="M114 102 Q124 116 120 126" style={arm} />
          </>
        )}
        <ellipse cx="75" cy={weak ? 98 : 96} rx="44" ry={weak ? 40 : 42} fill={body} />
        <ellipse cx="75" cy="108" rx="28" ry="24" fill={belly} />
        {who === "male" && (
          <>
            <path d="M34 76 Q75 60 116 76" stroke="#FFFFFF" strokeWidth="8" fill="none" strokeLinecap="round" />
            <path d="M34 76 Q75 60 116 76" stroke="#2A63D8" strokeWidth="2.4" fill="none" strokeDasharray="4 6" />
            <path d="M116 76 L130 68 M116 76 L129 86" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
        <path d="M75 60 L75 46" stroke={leaf} strokeWidth="5" strokeLinecap="round" fill="none" />
        <g transform={weak ? "rotate(-30 75 48)" : undefined}>
          <path d="M75 48 C 58 24, 32 22, 22 32 C 30 52, 58 58, 75 48 Z" fill={leaf} />
        </g>
        <g transform={weak ? "rotate(30 75 48)" : undefined}>
          <path d="M75 48 C 92 24, 118 22, 128 32 C 120 52, 92 58, 75 48 Z" fill={leaf} />
        </g>
        {who === "female" && (
          <g transform="translate(0 6)">
            <path d="M75 52 C 60 40, 52 56, 64 59 C 69 60, 74 56, 75 52 Z" fill="#FF6FA3" />
            <path d="M75 52 C 90 40, 98 56, 86 59 C 81 60, 76 56, 75 52 Z" fill="#FF6FA3" />
            <circle cx="75" cy="54" r="3.6" fill="#E0457F" />
          </g>
        )}
        <ellipse cx="60" cy="88" rx="9" ry="10" fill="#fff" />
        <ellipse cx="90" cy="88" rx="9" ry="10" fill="#fff" />
        <circle cx="61" cy={weak ? 92 : 90} r="4.6" fill={ink} />
        <circle cx="89" cy={weak ? 92 : 90} r="4.6" fill={ink} />
        {who === "female" && <path d="M51 83 L45 79 M53 78 L48 72 M99 83 L105 79 M97 78 L102 72" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />}
        {!weak && <circle cx="62.6" cy="87.6" r="1.6" fill="#fff" />}
        {!weak && <circle cx="90.6" cy="87.6" r="1.6" fill="#fff" />}
        {weak && (
          <>
            <path d="M51 88 A9 10 0 0 1 69 88 Z" fill={body} />
            <path d="M81 88 A9 10 0 0 1 99 88 Z" fill={body} />
            <path d="M51 88 L69 88 M81 88 L99 88" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M48 80 L68 72 M102 80 L82 72" stroke={ink} strokeWidth="4" strokeLinecap="round" />
            <path d="M62 119 Q75 107 88 119" stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />
            <path className="sprout-drop" d="M110 66 C 114 74, 118 78, 110 86 C 102 78, 106 74, 110 66 Z" fill="#7CC8F0" style={{ animation: "sproutDrop 2.4s ease-in infinite" }} />
          </>
        )}
        {strong && (
          <>
            <path d="M47 75 L68 81 M103 75 L82 81" stroke={ink} strokeWidth="4" strokeLinecap="round" />
            <path d="M58 108 Q75 130 92 108 Z" fill={ink} />
            <ellipse cx="75" cy="117" rx="7" ry="3.4" fill="#F27A8A" />
          </>
        )}
        {mood === "ok" && <path d="M62 108 Q75 121 88 108" stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />}
        {!weak && (
          <>
            <ellipse cx="46" cy="104" rx="7" ry="4.5" fill="#FF8A8A" opacity="0.45" />
            <ellipse cx="104" cy="104" rx="7" ry="4.5" fill="#FF8A8A" opacity="0.45" />
          </>
        )}
        {strong && (
          <>
            {bell(132, 58, 24)}
            <circle cx="16" cy="64" r="7.5" fill={body} />
            <circle cx="132" cy="64" r="7.5" fill={body} />
          </>
        )}
        {mood === "ok" && bell(122, 128, 20)}
        {weak && bell(128, 138, 18, 10)}
        {season && seasonAccessory(season, body)}
      </g>
    </svg>
  );
}

// the streak mascot follows the onboarding choice; "diverse" gets both
function SproutMascot({ mood, size }) {
  const { gender } = useGender();
  const { key: season } = useSeason();
  if (gender === "diverse") {
    return (
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
        <div style={{ marginRight: -size * 0.1 }}>
          <Sprout mood={mood} size={size * 0.86} who="female" season={season} />
        </div>
        <Sprout mood={mood} size={size * 0.86} who="male" season={season} />
      </div>
    );
  }
  return <Sprout mood={mood} size={size} who={gender === "female" ? "female" : "male"} season={season} />;
}

function Celebration({ t, data, onClose }) {
  if (!data) return null;
  if (data.kind === "lost") {
    return (
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.bg, borderRadius: 24, padding: "24px 24px 22px", width: "100%", maxWidth: 340, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
            <SproutMascot mood="weak" size={140} />
          </div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, margin: "4px 0 8px" }}>{t.streakLostTitle}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.dim, lineHeight: 1.5 }}>{t.streakLostMsg.replace("{n}", data.days)}</div>
          <button
            onClick={() => {
              onClose();
              if (data.onStart) data.onStart();
            }}
            style={{ width: "100%", marginTop: 18, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}
          >
            {t.streakLostCta}
          </button>
          <button onClick={onClose} style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.dim, border: "none", padding: "10px 18px", fontFamily: "var(--f-text)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
            {t.streakLostLater}
          </button>
        </div>
      </div>
    );
  }
  if (data.kind === "streak") {
    return (
      <>
        <Confetti />
        <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.bg, borderRadius: 24, padding: "28px 24px", width: "100%", maxWidth: 340, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><Flame size={52} color={COLORS.gold} /></div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 44, fontWeight: 800, color: COLORS.gold, lineHeight: 1 }}>{data.days}</div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, margin: "6px 0 10px" }}>{t.streakCelebrateTitle}</div>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.dim, lineHeight: 1.5 }}>{t["streakMsg" + data.days]}</div>
            <button onClick={onClose} style={{ width: "100%", marginTop: 20, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
              {t.celebrateClose}
            </button>
          </div>
        </div>
      </>
    );
  }
  if (data.kind === "motivation") {
    return (
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.bg, borderRadius: 24, padding: "28px 24px", width: "100%", maxWidth: 340, textAlign: "center" }}>
          <div style={{ width: 84, height: 84, borderRadius: "50%", background: "rgba(226,105,79,0.14)", margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Frown size={46} color={COLORS.coral} />
          </div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text, marginBottom: 8 }}>{t.motivationTitle}</div>
          {data.lines.map((l, i) => (
            <div key={i} style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.dim, marginBottom: 4 }}>{l}</div>
          ))}
          <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text, lineHeight: 1.5, marginTop: 10 }}>{data.message}</div>
          <button onClick={onClose} style={{ width: "100%", marginTop: 20, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
            {t.motivationClose}
          </button>
        </div>
      </div>
    );
  }
  return (
    <>
    <Confetti />
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.bg, borderRadius: 24, padding: "28px 24px", width: "100%", maxWidth: 340, textAlign: "center" }}>
        {/* Rekord-Feier bewusst mit Emoji — ausdrücklicher Wunsch des Betreibers (21.11.) */}
        <div style={{ fontSize: 58, lineHeight: 1, marginBottom: 12 }}>🏆</div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 800, color: COLORS.text, marginBottom: 6 }}>{t.celebrateTitle} 🎉</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, marginBottom: 14 }}>{t.celebrateSub}</div>
        {data.lines.map((l, i) => (
          <div key={i} style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.gold, marginBottom: 4 }}>{l}</div>
        ))}
        {data.reward ? (
          <div style={{ marginTop: 14, padding: "12px 14px", borderRadius: 14, background: COLORS.surface, border: "1px solid " + COLORS.border }}>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{t.celebrateReward}</div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, marginTop: 2 }}>{data.reward}</div>
          </div>
        ) : null}
        <button onClick={onClose} style={{ width: "100%", marginTop: 20, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
          {t.celebrateClose}
        </button>
      </div>
    </div>
    </>
  );
}

function RecordsScreen({ t, lang, personalBests, cardioBests, workoutHistory, customRecords, onCreate, onUpdate, onFixBest, onEditCustom, onDeleteCustom }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", unit: "km", value: "", lower: false, reward: "" });
  const [inputs, setInputs] = useState({});
  // Rekorde anpassen: Taste am Eintrag öffnet ein Korrektur-Feld (Tippfehler geraderücken oder löschen)
  const [editKey, setEditKey] = useState(null); // "s:<key>" | "c:<key>" | "r:<id>"
  const [editVal, setEditVal] = useState("");
  const [editName, setEditName] = useState("");
  const [editReward, setEditReward] = useState("");
  const nameOf = (key) => {
    const ex = EXERCISE_LIBRARY.find((e) => e.key === key);
    return ex ? (lang === "de" ? ex.nameDe : ex.name) : key;
  };
  const repsAt = (key, weight) => {
    const all = workoutHistory.flatMap((w) => (w.sets || []).filter((x) => x.exerciseKey === key && x.weight === weight).map((x) => x.reps));
    return all.length ? Math.max(...all) : null;
  };
  const strength = Object.keys(personalBests).map((k) => ({ key: k, best: personalBests[k] }));
  const cardio = Object.keys(cardioBests).map((k) => ({ key: k, best: cardioBests[k] }));
  const fmtNum = (v) => dec(Math.round(v * 100) / 100);
  const rowStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid " + COLORS.border };

  const create = () => {
    const v = parseFloat(String(form.value).replace(",", "."));
    if (!form.name.trim() || !(v > 0)) return;
    onCreate({ name: form.name.trim(), unit: form.unit.trim(), value: v, lower: form.lower, reward: form.reward.trim() });
    setForm({ name: "", unit: "km", value: "", lower: false, reward: "" });
    setAdding(false);
  };

  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 10 }}>{t.recordsAuto}</div>
      <Card style={{ marginBottom: 18 }}>
        {strength.length === 0 && cardio.length === 0 ? (
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.recordsEmpty}</div>
        ) : (
          <>
            {strength.map((r) => (
              <div key={r.key}>
                <div style={rowStyle}>
                  <span style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{nameOf(r.key)}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.gold, textAlign: "right" }}>
                      {fmtNum(r.best)} kg{repsAt(r.key, r.best) ? " × " + repsAt(r.key, r.best) : ""}
                    </span>
                    <span data-fix-best={r.key} onClick={() => { setEditKey(editKey === "s:" + r.key ? null : "s:" + r.key); setEditVal(String(r.best)); }} style={{ cursor: "pointer", display: "flex" }}><Pencil size={13} color={COLORS.dim} /></span>
                  </span>
                </div>
                {editKey === "s:" + r.key && (
                  <div style={{ display: "flex", gap: 8, padding: "8px 0" }}>
                    <input type="text" inputMode="decimal" value={editVal} onChange={(e) => setEditVal(e.target.value)} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
                    <button onClick={() => { const v = parseFloat(String(editVal).replace(",", ".")); if (v >= 0) { onFixBest(r.key, v, "strength"); setEditKey(null); } }} style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{t.stepsSave}</button>
                    <button onClick={() => { onFixBest(r.key, 0, "strength"); setEditKey(null); }} style={{ background: COLORS.raised, color: COLORS.coral, border: "1px solid " + COLORS.border, borderRadius: 10, padding: "0 10px", cursor: "pointer", display: "flex", alignItems: "center" }}><Trash2 size={14} /></button>
                  </div>
                )}
              </div>
            ))}
            {cardio.map((r) => (
              <div key={r.key}>
                <div style={rowStyle}>
                  <span style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{nameOf(r.key)} · {t.cardioLongest}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.gold }}>{fmtNum(r.best)} min</span>
                    <span data-fix-cardio={r.key} onClick={() => { setEditKey(editKey === "c:" + r.key ? null : "c:" + r.key); setEditVal(String(r.best)); }} style={{ cursor: "pointer", display: "flex" }}><Pencil size={13} color={COLORS.dim} /></span>
                  </span>
                </div>
                {editKey === "c:" + r.key && (
                  <div style={{ display: "flex", gap: 8, padding: "8px 0" }}>
                    <input type="text" inputMode="decimal" value={editVal} onChange={(e) => setEditVal(e.target.value)} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
                    <button onClick={() => { const v = parseFloat(String(editVal).replace(",", ".")); if (v >= 0) { onFixBest(r.key, v, "cardio"); setEditKey(null); } }} style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{t.stepsSave}</button>
                    <button onClick={() => { onFixBest(r.key, 0, "cardio"); setEditKey(null); }} style={{ background: COLORS.raised, color: COLORS.coral, border: "1px solid " + COLORS.border, borderRadius: 10, padding: "0 10px", cursor: "pointer", display: "flex", alignItems: "center" }}><Trash2 size={14} /></button>
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </Card>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.recordsCustom}</span>
        <span onClick={() => setAdding(!adding)} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>+ {t.recordsAdd}</span>
      </div>

      {adding && (
        <Card style={{ marginBottom: 12 }}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t.recordName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8 }} />
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input type="text" inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder={t.recordValue} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
            <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder={t.recordUnit} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <Chip label={t.recordHigher} active={!form.lower} onClick={() => setForm({ ...form, lower: false })} />
            <Chip label={t.recordLower} active={form.lower} onClick={() => setForm({ ...form, lower: true })} />
          </div>
          <input value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} placeholder={t.recordReward} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
          <button onClick={create} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
            {t.recordCreate}
          </button>
        </Card>
      )}

      {customRecords.map((r) => {
        const pts = r.history.map((h) => h.value);
        return (
          <Card key={r.id} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{r.name}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.gold }}>{fmtNum(r.best)} {r.unit}</span>
                <span data-edit-record={r.id} onClick={() => { const open = editKey === "r:" + r.id; setEditKey(open ? null : "r:" + r.id); setEditName(r.name); setEditVal(String(r.best)); setEditReward(r.reward || ""); }} style={{ cursor: "pointer", display: "flex" }}><Pencil size={14} color={COLORS.dim} /></span>
              </span>
            </div>
            {editKey === "r:" + r.id && (
              <div style={{ padding: "6px 0 10px" }}>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder={t.recordName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8 }} />
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input type="text" inputMode="decimal" value={editVal} onChange={(e) => setEditVal(e.target.value)} placeholder={t.recordValue} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
                  <input value={editReward} onChange={(e) => setEditReward(e.target.value)} placeholder={t.recordReward} style={{ ...numInputStyle, flex: 1.4, minWidth: 0 }} />
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => { const v = parseFloat(String(editVal).replace(",", ".")); onEditCustom(r.id, { name: editName.trim() || r.name, best: v > 0 ? v : r.best, reward: editReward.trim() }); setEditKey(null); }} style={{ flex: 1, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "10px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{t.stepsSave}</button>
                  <button onClick={() => { onDeleteCustom(r.id); setEditKey(null); }} style={{ background: COLORS.raised, color: COLORS.coral, border: "1px solid " + COLORS.border, borderRadius: 10, padding: "0 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{t.delete}</button>
                </div>
              </div>
            )}
            {r.reward ? <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 8 }}>{r.reward}</div> : null}
            {pts.length >= 2 && <LineChart points={pts} color={COLORS.gold} unit={r.unit} height={120} />}
            <input value={inputs["rw" + r.id] || ""} onChange={(e) => setInputs({ ...inputs, ["rw" + r.id]: e.target.value })} placeholder={t.recordRewardNow} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginTop: 10 }} />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input type="text" inputMode="decimal" value={inputs[r.id] || ""} onChange={(e) => setInputs({ ...inputs, [r.id]: e.target.value })} placeholder={t.recordNewValue + " (" + r.unit + ")"} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
              <button
                onClick={() => {
                  const v = parseFloat(String(inputs[r.id] || "").replace(",", "."));
                  if (v > 0) {
                    onUpdate(r.id, v, (inputs["rw" + r.id] || "").trim());
                    setInputs({ ...inputs, [r.id]: "", ["rw" + r.id]: "" });
                  }
                }}
                style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
              >
                {t.stepsSave}
              </button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function WorkoutSummary({ t, lang, summary, onDone, onDifficulty = () => {} }) {
  const prExercises = (summary?.newBests || []).map(({ exerciseKey, weight, minutes }) => {
    const ex = EXERCISE_LIBRARY.find((e) => e.key === exerciseKey);
    return { key: exerciseKey, name: ex ? (lang === "de" ? ex.nameDe : ex.name) : exerciseKey, value: minutes ? minutes + " min" : weight + "kg" };
  });
  // Schwierigkeits-Check-in nach dem 1. und 2. Workout: Antwort verschiebt die Vorschläge.
  const [checkinAnswer, setCheckinAnswer] = useState(null);
  const answer = (a) => {
    setCheckinAnswer(a);
    onDifficulty(a);
  };
  return (
    <div style={{ padding: "10px 20px 24px", textAlign: "center" }}>
      <div style={{ width: 72, height: 72, borderRadius: "50%", background: COLORS.goldSoft, margin: "10px auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {prExercises.length > 0 ? <Laugh size={38} color={COLORS.gold} /> : <Award size={30} color={COLORS.gold} />}
      </div>
      <h2 style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, color: COLORS.text, margin: "0 0 24px" }}>{t.workoutDone}</h2>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18, textAlign: "left" }}>
        <Card>
          <Timer size={17} color={COLORS.teal} />
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: COLORS.text, marginTop: 8 }}>{formatDuration(summary?.durationSec)}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{t.duration}</div>
        </Card>
        <Card>
          <Flame size={17} color="#FF9F0A" />
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: COLORS.text, marginTop: 8 }}>{Math.round(summary?.volumeKg || 0)} kg</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{t.volume}</div>
        </Card>
      </div>

      {summary?.burnedKcal > 0 && <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.dim, marginBottom: 18 }}>≈ {summary.burnedKcal} {t.kcalBurnedLabel}</div>}

      {summary?.motivation && (
        <Card style={{ textAlign: "left", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Frown size={28} color={COLORS.coral} style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text, marginBottom: 3 }}>{t.motivationTitle}</div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.45 }}>{summary.motivation}</div>
            </div>
          </div>
        </Card>
      )}

      {prExercises.length > 0 && (
        <Card style={{ textAlign: "left", marginBottom: 20, border: "1px solid " + COLORS.gold, background: COLORS.goldSoft }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.gold, marginBottom: 10 }}>🏆 {t.newRecords}</div>
          {prExercises.map((ex) => (
            <div key={ex.key} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0" }}>
              <span style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{ex.name}</span>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.gold }}>{ex.value} 💪</span>
            </div>
          ))}
        </Card>
      )}

      {summary?.firstGain && (
        <Card style={{ textAlign: "left", marginBottom: 20, border: "1px solid " + COLORS.gold }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.gold, marginBottom: 3 }}>{t.firstGainTitle}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.45 }}>{t.firstGainMsg}</div>
        </Card>
      )}

      {summary?.checkin && (
        <Card data-checkin style={{ textAlign: "left", marginBottom: 20 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>{t.checkinTitle}</div>
          {!checkinAnswer ? (
            <div style={{ display: "flex", gap: 8 }}>
              {[
                { key: "easy", label: t.checkinEasy },
                { key: "right", label: t.checkinRight },
                { key: "hard", label: t.checkinHard },
              ].map((o) => (
                <button key={o.key} data-checkin-answer={o.key} onClick={() => answer(o.key)} style={{ flex: 1, background: COLORS.raised, border: "1px solid " + COLORS.border, color: COLORS.text, borderRadius: 10, padding: "10px 4px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
                  {o.label}
                </button>
              ))}
            </div>
          ) : (
            <div data-checkin-thanks style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.45 }}>
              {checkinAnswer === "easy" ? t.checkinThanksEasy : checkinAnswer === "hard" ? t.checkinThanksHard : t.checkinThanksRight}
            </div>
          )}
        </Card>
      )}

      <button
        data-share-image
        onClick={async () => {
          // Share-Karte ohne sensible Details (kein Körpergewicht): Dauer, Volumen, Rekorde
          const accent = getComputedStyle(document.documentElement).getPropertyValue("--c-gold").trim() || "#E4A64C";
          const blob = await renderShareCard(
            "workout",
            {
              title: t.workoutDone,
              date: new Date().toLocaleDateString(localeOf(lang), { weekday: "long", day: "numeric", month: "long" }),
              duration: formatDuration(summary?.durationSec),
              durationLabel: t.duration,
              volume: Math.round(summary?.volumeKg || 0) + " kg",
              volumeLabel: t.volume,
              kcal: summary?.burnedKcal > 0 ? "≈ " + summary.burnedKcal : null,
              kcalLabel: t.kcalBurnedLabel,
              records: prExercises.map((e) => ({ name: e.name, value: e.value })),
              recordsLabel: t.newRecords,
            },
            accent
          );
          if (blob) await shareCardBlob(blob, "ASFIT · " + t.workoutDone, "asfit-workout.png");
        }}
        style={{ width: "100%", background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "13px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer", marginBottom: 10 }}
      >
        {t.shareAsImage}
      </button>
      <button onClick={onDone} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "15px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
        {t.done}
      </button>
    </div>
  );
}

/* ---------------- Food flow ---------------- */

// ---------------- Country (food database) ----------------
const CountryCtx = createContext({ code: null, name: "" });
const useCountry = () => useContext(CountryCtx);

// "Choose your database": the country the user shops in; search, fast food and the AI suggestions follow it
function CountryScreen({ t, lang, current, detected, onPick }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => searchCountries(q, lang), [q, lang]);
  const suggested = [...new Set([current, detected].filter(Boolean))];
  const row = (code, last) => (
    <div key={code} data-country-row={code} data-country-selected={code === current ? "1" : undefined} onClick={() => onPick(code)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px", borderBottom: last ? "none" : "1px solid " + COLORS.border, cursor: "pointer" }}>
      <span style={{ fontSize: 22, lineHeight: 1 }}>{flagOf(code)}</span>
      <span style={{ flex: 1, fontFamily: "var(--f-text)", fontSize: 15, color: COLORS.text }}>{countryName(code, lang)}</span>
      {code === current && <Check size={18} color={COLORS.gold} />}
    </div>
  );
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "11px 14px", marginBottom: 18 }}>
        <Search size={16} color={COLORS.dim} />
        <input data-country-search value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.countrySearch} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14 }} />
      </div>
      {!q.trim() && (
        <>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: COLORS.text, marginBottom: 6 }}>{t.countryTitle}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.5, marginBottom: 6 }}>{t.countryHint}</div>
          {suggested.length > 0 && (
            <div data-country-suggested>
              <SectionLabel>{t.countrySuggested}</SectionLabel>
              <Card style={{ padding: 4 }}>{suggested.map((c, i) => row(c, i === suggested.length - 1))}</Card>
            </div>
          )}
        </>
      )}
      <SectionLabel>{t.countryAll}</SectionLabel>
      <Card style={{ padding: 4 }}>
        {list.length === 0 ? <div data-country-none style={{ padding: 14, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.countryNone}</div> : list.map((c, i) => row(c.code, i === list.length - 1))}
      </Card>
    </div>
  );
}

function FoodSearchScreen({ t, lang, onAdd, onOpenBarcode, onOpenPhoto, myMeals = [], onOpenMyMeals, recentFoods = [], pantry = [], pantryFolder = null, onPantrySave, onPantryDone, onOpenPantry, onImportLink, onOpenCountry = () => {} }) {
  const { code: cc, name: ccName } = useCountry();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [pick, setPick] = useState(false); // folder chooser under the amount card
  const [shelf, setShelf] = useState(null); // pantry folder opened inline
  const [pantryToast, setPantryToast] = useState(null);
  useEffect(() => setPick(false), [selected]);
  const flashPantry = (msg) => {
    setPantryToast(msg);
    setTimeout(() => setPantryToast(null), 1600);
  };
  const [grams, setGrams] = useState(100);
  const [toast, setToast] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const [quickName, setQuickName] = useState("");
  const [quickKcal, setQuickKcal] = useState("");

  // Live text search against the backend proxy (USDA FoodData Central).
  // The category chips are hidden for now: the API has no category field,
  // so this is a plain text search — see backend/README.md.
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("tooShort"); // tooShort | loading | ok | error
  const [corrected, setCorrected] = useState(null);
  const [slow, setSlow] = useState(false);
  // Common foods are answered instantly from the bundled list (typo-tolerant), so the
  // screen is never empty while the server is still waking up / searching.
  const local = useMemo(() => (query.trim().length >= 2 ? searchBasics(query.trim(), lang) : []), [query, lang]);
  useEffect(() => {
    if (status !== "loading") {
      setSlow(false);
      return undefined;
    }
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, [status]);

  const isLink = /^https?:\/\/\S+$/i.test(query.trim());
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || /^https?:\/\//i.test(q)) {
      setResults([]);
      setCorrected(null);
      setStatus("tooShort");
      return;
    }
    setStatus("loading");
    const controller = new AbortController();
    const debounce = setTimeout(() => {
      fetch(`${API_BASE}/api/food/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}${cc ? "&cc=" + cc : ""}`, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          setResults(Array.isArray(data.results) ? data.results : []);
          setCorrected(data.corrected || null);
          setStatus("ok");
        })
        .catch((err) => {
          if (err.name === "AbortError") return;
          setResults([]);
          setStatus("error");
        });
    }, 250);
    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [query, lang, retryTick, cc]);

  const listToShow = status === "ok" ? results : local;
  const unit = selected?.unit === "ml" ? "ml" : "g";
  const scaled = selected ? scale(selected.per100, grams) : null;

  const confirmAdd = () => {
    onAdd({ name: selected.name, kcal: scaled.kcal, protein: scaled.protein, carbs: scaled.carbs, fat: scaled.fat, fiber: scaled.fiber, sugar: scaled.sugar, salt: scaled.salt, grams, unit });
    setToast(selected.name);
    setSelected(null);
    setTimeout(() => setToast(null), 1400);
  };

  return (
    <div style={{ padding: "0 20px 24px", position: "relative" }}>
      {!selected ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "11px 14px", marginBottom: 12 }}>
            <Search size={16} color={COLORS.dim} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.searchPlaceholder} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 13.5 }} />
          </div>
          {cc && !pantryFolder && (
            <div style={{ marginBottom: 12 }}>
              <span data-country-chip onClick={onOpenCountry} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, background: COLORS.raised, border: "1px solid " + COLORS.border, cursor: "pointer", fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
                <span style={{ fontSize: 15, lineHeight: 1 }}>{flagOf(cc)}</span>
                {t.countryDb.replace("{c}", ccName)}
                <ChevronDown size={13} />
              </span>
            </div>
          )}

          {pantryFolder && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 14, padding: "11px 14px", marginBottom: 12 }}>
              <span style={{ fontSize: 22 }}>{pantryFolder.emoji}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{t.pantryPickBanner}</div>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{pantryFolder.name}</div>
              </div>
              <span onClick={onPantryDone} style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.gold, cursor: "pointer" }}>{t.pantryDone}</span>
            </div>
          )}

          {!pantryFolder && (
            <>
              <div onClick={onOpenPhoto} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", background: COLORS.goldSoft, border: `1px solid ${COLORS.gold}`, borderRadius: 14, padding: "12px 14px", marginBottom: 12, cursor: "pointer" }}>
                <Camera size={16} color={COLORS.gold} />
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>{t.photoScanBtn}</span>
              </div>

              <div onClick={onOpenBarcode} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", background: COLORS.raised, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: "12px 14px", marginBottom: 16, cursor: "pointer" }}>
                <Barcode size={16} color={COLORS.gold} />
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>{t.scanBarcode}</span>
              </div>
            </>
          )}

          {isLink && !pantryFolder ? (
            <div onClick={() => onImportLink(query.trim())} style={{ display: "flex", alignItems: "center", gap: 12, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 14, padding: "14px 16px", cursor: "pointer" }}>
              <Link2 size={20} color={COLORS.gold} style={{ flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.foodLinkTitle}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 3, lineHeight: 1.4 }}>{t.foodLinkSub}</div>
              </div>
              <ChevronLeft size={16} color={COLORS.gold} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
            </div>
          ) : status === "tooShort" && pantryFolder ? (
            <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 16, lineHeight: 1.5 }}>{t.pantryPickHint}</div>
          ) : status === "tooShort" ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.pantryTitle}</span>
                <span onClick={onOpenPantry} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{pantry.length ? t.pantryManage : "+ " + t.pantryNewFolder}</span>
              </div>
              {pantry.length === 0 ? (
                <div onClick={onOpenPantry} style={{ background: COLORS.surface, border: "1px dashed " + COLORS.border, borderRadius: 14, padding: "12px 14px", marginBottom: 16, cursor: "pointer", fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, lineHeight: 1.45 }}>{t.pantryButtonSub}</div>
              ) : (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                    {pantry.map((f) => (
                      <Chip key={f.id} label={f.emoji + " " + f.name} active={shelf === f.id} onClick={() => setShelf(shelf === f.id ? null : f.id)} />
                    ))}
                  </div>
                  {pantry.filter((f) => f.id === shelf).map((f) => (
                    <Card key={f.id} style={{ padding: 4, marginTop: 8 }}>
                      {f.items.length === 0 ? (
                        <div style={{ padding: 12, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.pantryEmpty}</div>
                      ) : (
                        f.items.map((it, i) => {
                          const food = pantryFood(it, it.grams);
                          return (
                            <div
                              key={it.id}
                              onClick={() => {
                                onAdd(food);
                                setToast(it.name);
                                setTimeout(() => setToast(null), 1400);
                              }}
                              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 12px", borderBottom: i < f.items.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{it.name}</div>
                                <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>{it.grams}{food.unit} · {food.kcal} kcal</div>
                              </div>
                              <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                <Plus size={15} color={COLORS.gold} />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </Card>
                  ))}
                </div>
              )}
              {/* Eigene Mahlzeiten ganz oben: 1 Tipp = geloggt */}
              {myMeals.length > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                    <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.myMealsTitle}</span>
                    <span onClick={onOpenMyMeals} style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.pantryManage} →</span>
                  </div>
                  <Card data-mymeals-top style={{ padding: 4, marginBottom: 16 }}>
                    {myMeals.slice(0, 5).map((m, i, arr) => (
                      <div
                        key={m.id}
                        onClick={() => {
                          onAdd({ name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat });
                          setToast(m.name);
                          setTimeout(() => setToast(null), 1400);
                        }}
                        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 12px", borderBottom: i < arr.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{m.name}</div>
                          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>{m.kcal} kcal · P {m.protein} g</div>
                        </div>
                        <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <Plus size={15} color={COLORS.gold} />
                        </div>
                      </div>
                    ))}
                  </Card>
                </>
              )}
              {recentFoods.length > 0 && (
                <>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 8 }}>{t.foodFrequent}</div>
                  <Card style={{ padding: 4, marginBottom: 16 }}>
                    {[...recentFoods].sort((a, b) => (b.uses || 1) - (a.uses || 1)).slice(0, 6).map((f, i, arr) => (
                      <div
                        key={f.name + i}
                        onClick={() => {
                          onAdd({ ...f });
                          setToast(f.name);
                          setTimeout(() => setToast(null), 1400);
                        }}
                        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 12px", borderBottom: i < arr.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{f.name}</div>
                          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
                            {f.grams ? f.grams + (f.unit || "g") + " · " : ""}{f.kcal} kcal
                          </div>
                        </div>
                        <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <Plus size={15} color={COLORS.gold} />
                        </div>
                      </div>
                    ))}
                  </Card>
                </>
              )}
              <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 8 }}>{t.quickAddTitle}</div>
              <Card style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <input value={quickName} onChange={(e) => setQuickName(e.target.value)} placeholder={t.quickAddName} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
                  <input type="number" inputMode="numeric" value={quickKcal} onChange={(e) => setQuickKcal(e.target.value)} placeholder="kcal" style={{ ...numInputStyle, width: 84 }} />
                  <button
                    disabled={!(Number(quickKcal) > 0)}
                    onClick={() => {
                      const name = quickName.trim() || t.quickAddDefault;
                      onAdd({ name, kcal: Math.round(Number(quickKcal)), protein: 0, carbs: 0, fat: 0 });
                      setToast(name);
                      setQuickName("");
                      setQuickKcal("");
                      setTimeout(() => setToast(null), 1400);
                    }}
                    style={{ background: Number(quickKcal) > 0 ? COLORS.gold : COLORS.raised, color: Number(quickKcal) > 0 ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 10, padding: "0 14px", cursor: "pointer", display: "flex", alignItems: "center" }}
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </Card>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>★ {t.myMealsTitle}</span>
                <span onClick={onOpenMyMeals} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>+ {t.myMealSave}</span>
              </div>
              {myMeals.length === 0 ? (
                <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 12 }}>{t.myMealsEmpty}</div>
              ) : (
                <Card style={{ padding: 4, maxHeight: 300, overflowY: "auto" }}>
                  {myMeals.map((m, i) => (
                    <div
                      key={m.id}
                      onClick={() => {
                        onAdd({ name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat });
                        setToast(m.name);
                        setTimeout(() => setToast(null), 1400);
                      }}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderBottom: i < myMeals.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}
                    >
                      <div>
                        <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{m.name}</div>
                        <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>{m.kcal} kcal</div>
                      </div>
                      <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Plus size={15} color={COLORS.gold} />
                      </div>
                    </div>
                  ))}
                </Card>
              )}
            </>
          ) : listToShow.length === 0 ? (
            status === "loading" ? (
              <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 24, lineHeight: 1.5 }}>{slow ? t.searchWaking : t.searchLoading}</div>
            ) : status === "error" ? (
              <div onClick={() => setRetryTick((n) => n + 1)} style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 24, cursor: "pointer" }}>{t.serverError}<div style={{ color: COLORS.gold, fontWeight: 600, marginTop: 6 }}>{t.searchRetry}</div></div>
            ) : (
              <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 24 }}>{t.noResults}</div>
            )
          ) : (
            <>
            {status === "ok" && corrected && (
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "0 2px 8px" }}>
                {t.searchShowingFor} <span style={{ color: COLORS.gold, fontWeight: 600 }}>{corrected}</span>
              </div>
            )}
            <Card style={{ padding: 4, maxHeight: 380, overflowY: "auto" }}>
              {listToShow.map((f, i) => (
                <div
                  key={(f.fdcId ?? f.barcode ?? "") + "-" + i}
                  onClick={() => {
                    setSelected(f);
                    setGrams(100);
                  }}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderBottom: i < listToShow.length - 1 ? `1px solid ${COLORS.border}` : "none", cursor: "pointer" }}
                >
                  <div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}><LightDot item={f} />{f.name}</div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
                      {f.per100.kcal} kcal {f.unit === "ml" ? "/ 100 ml" : t.per100g} · P {f.per100.protein} · C {f.per100.carbs} · F {f.per100.fat}
                      {f.brand ? " · " + String(f.brand).split(",")[0].slice(0, 24) : ""}
                    </div>
                  </div>
                  <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Plus size={15} color={COLORS.gold} />
                  </div>
                </div>
              ))}
            </Card>
            {status === "loading" && <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 12.5, marginTop: 10 }}>{slow ? t.searchWaking : t.searchMore}</div>}
            {status === "error" && (
              <div onClick={() => setRetryTick((n) => n + 1)} style={{ textAlign: "center", color: COLORS.gold, fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: 600, marginTop: 10, cursor: "pointer" }}>{t.serverError} · {t.searchRetry}</div>
            )}
            </>
          )}
        </>
      ) : (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 17, fontWeight: 700, color: COLORS.text }}>{selected.name}</div>
            <div onClick={() => setSelected(null)} style={{ cursor: "pointer" }}>
              <X size={18} color={COLORS.dim} />
            </div>
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: selected.note ? 8 : 20 }}>
            {selected.per100.kcal} kcal {unit === "ml" ? "/ 100 ml" : t.per100g}{selected.brand ? " · " + String(selected.brand).split(",")[0] : ""}<LightNote item={selected} t={t} />
          </div>
          {selected.note && (
            <div style={{ fontFamily: "var(--f-text)", fontSize: 11, color: COLORS.dim, marginBottom: 20, lineHeight: 1.45 }}>
              {t.approxLabel}: {selected.note}
            </div>
          )}

          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 8 }}>{t.amount}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <div onClick={() => setGrams((g) => Math.max(5, Math.round(g) - 10))} style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <Minus size={14} color={COLORS.text} />
            </div>
            <input type="text" inputMode="decimal" value={grams || ""} onChange={(e) => setGrams(Math.min(5000, gramsIn(e.target.value)))} style={{ ...numInputStyle, width: 90, textAlign: "center", fontWeight: 700 }} />
            <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{unit}</span>
            <div onClick={() => setGrams((g) => Math.min(5000, Math.round(g) + 10))} style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <Plus size={14} color={COLORS.text} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
            {[50, 100, 150, 200, 250].map((g) => (
              <div key={g} onClick={() => setGrams(g)} style={{ flex: 1, textAlign: "center", padding: "7px 0", borderRadius: 10, fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, cursor: "pointer", background: grams === g ? COLORS.goldSoft : COLORS.raised, color: grams === g ? COLORS.gold : COLORS.dim, border: `1px solid ${grams === g ? COLORS.gold : COLORS.border}` }}>{g}</div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 22 }}>
            {[
              { label: "kcal", val: scaled.kcal, color: COLORS.text },
              { label: t.protein, val: `${scaled.protein}g`, color: COLORS.teal },
              { label: t.carbs, val: `${scaled.carbs}g`, color: COLORS.gold },
              { label: t.fat, val: `${scaled.fat}g`, color: COLORS.coral },
            ].map((s, i) => (
              <div key={i} style={{ background: COLORS.raised, borderRadius: 12, padding: "10px 4px", textAlign: "center" }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: s.color }}>{s.val}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 10, color: COLORS.dim, marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          <MicroLine t={t} v={scaled} mb={18} />

          {pantryFolder ? (
            <button
              onClick={() => {
                onPantrySave(pantryFolder.id, { name: selected.name, per100: selected.per100, unit, grams }, null);
                flashPantry(selected.name + " → " + pantryFolder.emoji + " " + pantryFolder.name);
                setSelected(null);
                setQuery("");
              }}
              disabled={!(grams > 0)}
              style={{ width: "100%", opacity: grams > 0 ? 1 : 0.5, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
            >
              {t.pantrySaveBtn}
            </button>
          ) : (
            <>
              <button onClick={confirmAdd} disabled={!(grams > 0)} style={{ width: "100%", opacity: grams > 0 ? 1 : 0.5, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
                {t.addItem}
              </button>
              <button onClick={() => setPick((p) => !p)} disabled={!(grams > 0)} style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 18px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
                {t.pantrySaveTo}
              </button>
              {pick && (
                <PantryPicker
                  t={t}
                  lang={lang}
                  pantry={pantry}
                  onSave={(id, newName) => {
                    const folderName = id ? (pantry.find((f) => f.id === id) || {}).name : newName;
                    onPantrySave(id, { name: selected.name, per100: selected.per100, unit, grams }, newName);
                    setPick(false);
                    flashPantry(t.pantrySaved.replace("{f}", folderName || ""));
                  }}
                />
              )}
            </>
          )}
        </Card>
      )}

      {pantryToast && (
        <div style={{ position: "absolute", left: 20, right: 20, bottom: 14, background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)" }}>
          <Check size={15} /> {pantryToast}
        </div>
      )}

      {toast && (
        <div style={{ position: "absolute", left: 20, right: 20, bottom: 14, background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)" }}>
          <Check size={15} /> {toast}. {t.addedToast}
        </div>
      )}
    </div>
  );
}

// Real camera scanning only runs on the native Android app (Capacitor) — the
// PC browser has no access to Google's ML Kit scanner module, so it shows a
// hint instead of a scan button rather than faking a result.
const IS_NATIVE_APP = Capacitor.isNativePlatform();
// Die Übungs-Demos (~71 MB WebP) werden NICHT in die App gebündelt: in der nativen App
// kommen sie vom Server und landen im WebView-Cache; im Web liegen sie wie bisher unter /gifs.
const GIF_BASE = IS_NATIVE_APP ? "https://asmarfit-project.onrender.com" : "";
const gifSrc = (key) => {
  const p = gifFor(key);
  return p ? GIF_BASE + p : null;
};
// Teilen: im installierten App-WebView gibt es navigator.share nicht — dort öffnet Capacitor das
// native Share-Sheet. Rückgabe true = geteilt oder bewusst abgebrochen, false = der Aufrufer
// braucht seinen Fallback (Zwischenablage / Download).
async function shareTextNative({ title, text, url }) {
  if (IS_NATIVE_APP) {
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, url, dialogTitle: title });
      return true;
    } catch (e) {
      return String((e && e.message) || e).toLowerCase().includes("cancel");
    }
  }
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return true;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return true;
  }
  return false;
}
// Stabile Geräte-Kennung für die Einmal-Gratis-Testphase: in der App die Android-/iOS-Kennung,
// im Browser eine zufällige, lokal gespeicherte ID. Der Server merkt sich das Gerät, sobald eine
// Testphase startet — ein neues Konto auf demselben Gerät bekommt dann keinen zweiten Gratis-Test.
async function deviceIdForBilling() {
  try {
    if (IS_NATIVE_APP) {
      const { Device } = await import("@capacitor/device");
      const info = await Device.getId();
      if (info && info.identifier) return String(info.identifier).slice(0, 80);
    }
  } catch {
    /* unten der Web-Weg */
  }
  try {
    let id = localStorage.getItem("asfit.deviceId");
    if (!id) {
      id = "web-" + crypto.randomUUID();
      localStorage.setItem("asfit.deviceId", id);
    }
    return id;
  } catch {
    return "";
  }
}
// Eine Datei (Blob) über das native Share-Sheet teilen: dafür kurz in den App-Cache schreiben.
async function shareBlobNative(blob, filename, title) {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const b64 = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(",")[1]);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
  const w = await Filesystem.writeFile({ path: "share/" + filename, data: b64, directory: Directory.Cache, recursive: true });
  const { Share } = await import("@capacitor/share");
  await Share.share({ title, files: [w.uri] });
}
const lsJson = (k) => {
  try {
    return JSON.parse(localStorage.getItem("asfit." + k));
  } catch {
    return null;
  }
};
const HEALTH_STORE_NAME = Capacitor.getPlatform() === "ios" ? "Apple Health" : "Health Connect";

function usePersisted(key, init) {
  const [v, setV] = useState(() => {
    try {
      const raw = localStorage.getItem("asfit." + key);
      if (raw !== null) return JSON.parse(raw);
    } catch {
      /* storage unavailable */
    }
    return init;
  });
  useEffect(() => {
    try {
      localStorage.setItem("asfit." + key, JSON.stringify(v));
    } catch {
      /* storage unavailable */
    }
  }, [key, v]);
  return [v, setV];
}

const todayStamp = () => new Date().toLocaleDateString("sv");

function archiveDay(daily, day, key, value) {
  daily[day] = { ...(daily[day] || {}), [key]: value };
  return daily;
}

// Daily values (meals, water, steps) reset when the date changes.
function usePersistedDaily(key, init) {
  const dayRef = useRef(todayStamp());
  const [v, setV] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("asfit." + key));
      if (raw && raw.d === todayStamp()) return raw.v;
      if (raw && raw.d) {
        // Archive the previous day so history is never lost.
        const daily = JSON.parse(localStorage.getItem("asfit.daily") || "{}");
        localStorage.setItem("asfit.daily", JSON.stringify(archiveDay(daily, raw.d, key, raw.v)));
      }
    } catch {
      /* storage unavailable */
    }
    return init;
  });
  const latest = useRef({ v, init });
  latest.current = { v, init };

  useEffect(() => {
    try {
      localStorage.setItem("asfit." + key, JSON.stringify({ d: dayRef.current, v }));
    } catch {
      /* storage unavailable */
    }
  }, [key, v]);

  // The check above only runs once, at mount — if the app is left open across
  // local midnight, a late-night entry would otherwise keep being written under
  // the day that was already current when the component mounted, forever (it
  // never gets archived, and today's totals stay inflated with yesterday's
  // data). Poll for the rollover instead, including on tab/app foreground.
  useEffect(() => {
    const check = () => {
      const now = todayStamp();
      if (now === dayRef.current) return;
      try {
        const daily = JSON.parse(localStorage.getItem("asfit.daily") || "{}");
        localStorage.setItem("asfit.daily", JSON.stringify(archiveDay(daily, dayRef.current, key, latest.current.v)));
      } catch {
        /* storage unavailable */
      }
      dayRef.current = now;
      setV(latest.current.init);
    };
    const id = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [key]);

  return [v, setV];
}

// ---------- History: calendar + streak ----------
const HIST_GREEN = "#2E9E5B";
const HIST_RED = "#D64545";

const dateKey = (d) => d.toLocaleDateString("sv");

// Archived days (asfit.daily) plus the live values for today.
function buildHistory(meals, waterMl, steps) {
  let daily = {};
  try {
    daily = JSON.parse(localStorage.getItem("asfit.daily") || "{}") || {};
  } catch {
    daily = {};
  }
  return { ...daily, [todayStamp()]: { ...(daily[todayStamp()] || {}), meals, water: waterMl, steps } };
}

// Serien-Logik (inkl. Streak-Freeze: ein Fehltag pro Woche bricht die Serie nicht) in streaks.js

function StreakCard({ t, streak, history, onOpen }) {
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = dateKey(d);
    const tracked = dayHasFood(history[k]);
    const missed = !tracked && i > 0 && streak.first && k >= streak.first;
    week.push({ k, tracked, missed, isToday: i === 0 });
  }
  const mood = streak.current >= 7 ? "strong" : streak.current > 0 || !streak.first ? "ok" : "weak";
  return (
    <Card onClick={onOpen} style={{ marginBottom: 12, cursor: "pointer" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <IconBubble icon={streak.current > 0 ? Flame : CalendarDays} color={streak.current > 0 ? "#F5A524" : "#2585FF"} size={48} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>
            {streak.current > 0 ? streak.current + " " + t.streakDaysLabel : t.historyTitle}
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>
            {streak.current === 0 ? (streak.first ? t.streakWeak : t.streakNone) : !streak.trackedToday ? t.streakKeep : streak.frozenUsed ? t.streakFreezeInfo : t.historyCardSub}
          </div>
        </div>
        <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
        {week.map((d) => (
          <div key={d.k} style={{ flex: 1, height: 26, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", background: d.tracked ? HIST_GREEN : d.missed ? HIST_RED : COLORS.raised, border: d.isToday ? "2px solid " + COLORS.gold : "none", boxSizing: "border-box" }}>
            {d.tracked ? <Check size={13} color="#fff" /> : d.missed ? <X size={13} color="#fff" /> : null}
          </div>
        ))}
      </div>
    </Card>
  );
}

function HistoryScreen({ t, lang, history, streak, workoutHistory, kcalGoal }) {
  const now = new Date();
  const todayKey = dateKey(now);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selected, setSelected] = useState(todayKey);
  const [chartRange, setChartRange] = useState(14);
  const locale = localeOf(lang);

  const view = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const lead = (view.getDay() + 6) % 7; // Monday first
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(view.getFullYear(), view.getMonth(), d, 12));
  const weekdayNames = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "short" }).slice(0, 2));

  const monthTracked = cells.filter((c) => c && dayHasFood(history[dateKey(c)])).length;
  const stat = (label, value, color) => (
    <div style={{ flex: 1, background: COLORS.raised, borderRadius: 14, padding: "12px 6px", textAlign: "center" }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 700, color: color || COLORS.text }}>{value}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 11, color: COLORS.dim, marginTop: 2 }}>{label}</div>
    </div>
  );

  // last 14 days of calories (bars) against the goal
  const chartDays = Array.from({ length: chartRange }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (chartRange - 1 - i));
    const k = dateKey(d);
    const day = history[k];
    return { k, d, kcal: dayHasFood(day) ? Math.round(sumMeals(day.meals, "kcal")) : 0, protein: dayHasFood(day) ? sumMeals(day.meals, "protein") : 0 };
  });
  const trackedChart = chartDays.filter((c) => c.kcal > 0);
  const chartAvg = trackedChart.length ? Math.round(trackedChart.reduce((a, c) => a + c.kcal, 0) / trackedChart.length) : 0;
  const chartAvgProtein = trackedChart.length ? Math.round(trackedChart.reduce((a, c) => a + c.protein, 0) / trackedChart.length) : 0;
  const chartMax = Math.max(kcalGoal || 0, ...chartDays.map((c) => c.kcal), 1) * 1.1;

  const selDay = history[selected];
  const selDate = new Date(selected + "T12:00:00");
  const isFuture = selected > todayKey;
  const slots = ["breakfast", "lunch", "dinner", "snacks"];
  const totalKcal = selDay && selDay.meals ? sumMeals(selDay.meals, "kcal") : 0;
  const dayWorkouts = workoutHistory.filter((w) => dateKey(new Date(w.dateISO)) === selected);

  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {stat(t.streakDaysLabel, String(streak.current))}
        {stat(t.streakBest, streak.best)}
        {stat(t.streakThisMonth, monthTracked + " " + (monthTracked === 1 ? t.dayUnit1 : t.daysUnit), HIST_GREEN)}
      </div>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <div onClick={() => setMonthOffset((m) => m - 1)} style={{ width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <ChevronLeft size={18} color={COLORS.text} />
          </div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, textTransform: "capitalize" }}>
            {view.toLocaleDateString(locale, { month: "long", year: "numeric" })}
          </div>
          <div onClick={() => setMonthOffset((m) => Math.min(0, m + 1))} style={{ width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: monthOffset < 0 ? "pointer" : "default", opacity: monthOffset < 0 ? 1 : 0.25 }}>
            <ChevronLeft size={18} color={COLORS.text} style={{ transform: "rotate(180deg)" }} />
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 6 }}>
          {weekdayNames.map((w, i) => (
            <div key={i} style={{ textAlign: "center", fontFamily: "var(--f-text)", fontSize: 11, color: COLORS.dim }}>{w}</div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
          {cells.map((c, i) => {
            if (!c) return <div key={"e" + i} />;
            const k = dateKey(c);
            const tracked = dayHasFood(history[k]);
            const past = k < todayKey;
            const missed = !tracked && past && streak.first && k >= streak.first;
            const isSel = k === selected;
            return (
              <div
                key={k}
                onClick={() => setSelected(k)}
                style={{ aspectRatio: "1 / 1", borderRadius: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", background: tracked ? HIST_GREEN : missed ? HIST_RED : COLORS.raised, color: tracked || missed ? "#fff" : COLORS.dim, border: isSel ? "2px solid " + COLORS.gold : k === todayKey ? "2px solid " + COLORS.border : "2px solid transparent", boxSizing: "border-box", opacity: k > todayKey ? 0.45 : 1 }}
              >
                <span style={{ fontFamily: "var(--f-text)", fontSize: 10.5, lineHeight: 1 }}>{c.getDate()}</span>
                {tracked ? <Check size={13} color="#fff" style={{ marginTop: 2 }} /> : missed ? <X size={13} color="#fff" style={{ marginTop: 2 }} /> : <span style={{ height: 15 }} />}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 12, justifyContent: "center" }}>
          {[[HIST_GREEN, t.legendTracked], [HIST_RED, t.legendMissed]].map(([c, l]) => (
            <div key={l} style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: c, display: "inline-block" }} />
              {l}
            </div>
          ))}
        </div>
      </Card>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim }}>{t.chartTitle}</span>
          <div style={{ display: "flex", gap: 6 }}>
            {[14, 30, 90].map((n) => (
              <span key={n} onClick={() => setChartRange(n)} style={{ padding: "4px 10px", borderRadius: 999, cursor: "pointer", fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 700, background: chartRange === n ? COLORS.goldSoft : COLORS.raised, color: chartRange === n ? COLORS.gold : COLORS.dim, border: "1px solid " + (chartRange === n ? COLORS.gold : COLORS.border) }}>
                {n} {lang === "de" ? "T" : "d"}
              </span>
            ))}
          </div>
        </div>
        <div style={{ position: "relative", display: "flex", alignItems: "flex-end", gap: chartRange > 30 ? 1 : chartRange > 14 ? 2 : 4, height: 96 }}>
          {kcalGoal ? <div style={{ position: "absolute", left: 0, right: 0, bottom: (kcalGoal / chartMax) * 96, borderTop: "1.5px dashed " + COLORS.dim, opacity: 0.6 }} /> : null}
          {chartDays.map((c) => (
            <div key={c.k} onClick={() => setSelected(c.k)} style={{ flex: 1, height: Math.max(3, (c.kcal / chartMax) * 96), borderRadius: 4, cursor: "pointer", background: c.kcal === 0 ? COLORS.raised : kcalGoal && c.kcal > kcalGoal * 1.1 ? COLORS.coral : HIST_GREEN, outline: c.k === selected ? "2px solid " + COLORS.gold : "none" }} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontFamily: "var(--f-text)", fontSize: 10.5, color: COLORS.dim }}>
          <span>{chartDays[0].d.getDate()}.{chartDays[0].d.getMonth() + 1}.</span>
          <span>{chartDays[chartDays.length - 1].d.getDate()}.{chartDays[chartDays.length - 1].d.getMonth() + 1}.</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
          <span>{t.chartAvg}: <b style={{ color: COLORS.text }}>{chartAvg ? chartAvg.toLocaleString(locale) + " kcal" : "–"}</b></span>
          {kcalGoal ? <span>{t.chartGoal}: {kcalGoal.toLocaleString(locale)}</span> : null}
        </div>
        <div style={{ marginTop: 6, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
          {t.chartProtein}: <b style={{ color: COLORS.text }}>{chartAvgProtein ? chartAvgProtein + " g" : "–"}</b>
        </div>
      </Card>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 10 }}>{t.streakBadges}</div>
        <div style={{ display: "flex", gap: 6 }}>
          {STREAK_MILESTONES.map((m) => {
            const got = streak.best >= m;
            return (
              <div key={m} style={{ flex: 1, textAlign: "center", padding: "8px 0", borderRadius: 12, background: got ? COLORS.goldSoft : COLORS.raised, border: "1px solid " + (got ? COLORS.gold : COLORS.border), opacity: got ? 1 : 0.6 }}>
                <div style={{ display: "flex", justifyContent: "center" }}>{got ? <Flame size={17} color={COLORS.gold} /> : <Lock size={15} color={COLORS.dim} />}</div>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: got ? COLORS.gold : COLORS.dim }}>{m}</div>
              </div>
            );
          })}
        </div>
        {(() => {
          const next = STREAK_MILESTONES.find((m) => m > streak.current);
          return next ? (
            <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 10, textAlign: "center" }}>
              {next - streak.current} {t.streakLeft} → {next}
            </div>
          ) : null;
        })()}
      </Card>

      <Card>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>
          {selected === todayKey ? t.dayToday + " · " : ""}
          {selDate.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
        </div>
        {isFuture ? (
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.dayNotYet}</div>
        ) : !dayHasFood(selDay) && dayWorkouts.length === 0 ? (
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.dayNothing}</div>
        ) : (
          <>
            {slots.map((slot) => {
              const items = (selDay && selDay.meals && selDay.meals[slot]) || [];
              if (!items.length) return null;
              return (
                <div key={slot} style={{ marginBottom: 10 }}>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, marginBottom: 4 }}>{t[slot]}</div>
                  {items.map((it, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text }}>
                      <span style={{ minWidth: 0 }}>
                        {it.name}
                        {it.grams ? <span style={{ color: COLORS.dim }}> · {it.grams}{it.unit || "g"}</span> : null}
                      </span>
                      <span style={{ color: COLORS.dim, whiteSpace: "nowrap" }}>{Math.round(it.kcal || 0)} kcal</span>
                    </div>
                  ))}
                </div>
              );
            })}
            {dayHasFood(selDay) && (
              <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid " + COLORS.border, paddingTop: 10, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text }}>
                <span>{t.dayTotal}</span>
                <span>
                  {Math.round(totalKcal)}{kcalGoal ? " / " + kcalGoal : ""} kcal · P {Math.round(sumMeals(selDay.meals, "protein"))} · C {Math.round(sumMeals(selDay.meals, "carbs"))} · F {Math.round(sumMeals(selDay.meals, "fat"))}
                </span>
              </div>
            )}
            {dayWorkouts.length > 0 && (
              <div style={{ marginTop: 10, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text }}>
                <span style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold }}>{t.dayWorkouts}: </span>
                {dayWorkouts.map((w) => Math.round((w.durationSec || 0) / 60) + " min").join(", ")}
              </div>
            )}
          </>
        )}
        {!isFuture && selDay && (selDay.water > 0 || selDay.steps > 0) && (
          <div style={{ display: "flex", gap: 16, marginTop: 10, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>
            {selDay.water > 0 && <span>{t.dayWater}: {selDay.water} ml</span>}
            {selDay.steps > 0 && <span>{t.daySteps}: {Number(selDay.steps).toLocaleString(locale)}</span>}
          </div>
        )}
      </Card>
    </div>
  );
}

function BarcodeScanScreen({ t, lang, onAdd, onDone, pantry = [], onPantrySave }) {
  const [found, setFound] = useState(null);
  const [pickP, setPickP] = useState(false);
  const [savedMsg, setSavedMsg] = useState(null);
  // idle | scanning | loading | notFound | error | unsupported | moduleInstalling | webPermissionDenied | webUnsupported
  const [status, setStatus] = useState("idle");
  const [grams, setGrams] = useState(100);
  const [manualCode, setManualCode] = useState("");
  const manualCodeOk = /^\d{6,14}$/.test(manualCode);
  const scaled = found ? scale(found.per100, grams) : null;
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const streamRef = useRef(null);
  const aliveRef = useRef(true);
  const runRef = useRef(0); // bumped on every start and on leaving, so a late camera answer can tell it is stale
  const pausedRef = useRef(false); // the camera keeps running, but reads are ignored while a result is shown
  const [camOn, setCamOn] = useState(false);

  const stopWebScan = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCamOn(false);
  };

  // After a miss the camera stays on: ignore reads for a moment so the message can be read, then listen again.
  const resumeSoon = () => setTimeout(() => { pausedRef.current = false; }, 1500);
  const resumeScan = () => {
    pausedRef.current = false;
    setFound(null);
    setStatus("scanning");
  };

  const lookupBarcode = (code) => {
    pausedRef.current = true;
    setStatus("loading");
    fetch(`${API_BASE}/api/food/barcode/${code}`)
      .then((res) => {
        if (res.status === 404) return { notFound: true };
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.notFound || !data.result) {
          setStatus("notFound");
          resumeSoon();
          return;
        }
        setFound(data.result);
        setGrams(100);
        setStatus("ok");
      })
      .catch(() => {
        setStatus("error");
        resumeSoon();
      });
  };

  // Opens Google ML Kit's ready-made full-screen scanner (no custom camera
  // preview needed, and per the plugin docs this convenience method needs no
  // camera permission prompt on Android — Play Services handles it).
  const scanReal = async () => {
    setStatus("scanning");
    try {
      const { supported } = await BarcodeScanner.isSupported();
      if (!supported) {
        setStatus("unsupported");
        return;
      }
      const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
      if (!available) {
        // Kicks off a background download of the on-device scanner model;
        // finishes async, so just ask the user to try again shortly.
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        setStatus("moduleInstalling");
        return;
      }
      const { barcodes } = await BarcodeScanner.scan({
        formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE, BarcodeFormat.Code128],
      });
      const code = barcodes[0]?.rawValue;
      if (!code) {
        // User backed out of the camera view without scanning anything.
        setStatus("idle");
        return;
      }
      lookupBarcode(code);
    } catch (err) {
      setStatus("error");
    }
  };

  // Browsers (iPhone Safari, desktop Chrome, …) have no ML Kit, so this uses
  // a plain JS decoder against the live camera feed via getUserMedia instead.
  // Less robust than the native scanner, but works anywhere with a camera.
  const scanWeb = async () => {
    if (controlsRef.current) {
      resumeScan();
      return;
    }
    const run = ++runRef.current;
    const live = () => aliveRef.current && run === runRef.current;
    setStatus("scanning");
    pausedRef.current = false;
    try {
      // Open the camera first so the picture is there at once; the decoder loads while it warms up.
      const libP = Promise.all([import("@zxing/browser"), import("@zxing/library")]);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (!live()) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play().catch(() => {});
      setCamOn(true);
      const [{ BrowserMultiFormatReader }, { BarcodeFormat: ZBarcodeFormat, DecodeHintType, NotFoundException }] = await libP;
      if (!live()) {
        stopWebScan();
        return;
      }
      const hints = new Map();
      // Food barcodes are EAN/UPC only; fewer formats + TRY_HARDER = faster, more reliable reads.
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [ZBarcodeFormat.EAN_13, ZBarcodeFormat.EAN_8, ZBarcodeFormat.UPC_A, ZBarcodeFormat.UPC_E]);
      hints.set(DecodeHintType.TRY_HARDER, true);
      // Default is a ~640px camera image tried every 500 ms — too blurry/slow for thin
      // bars. Ask for HD and try ~12x per second.
      const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 80, delayBetweenScanSuccess: 400 });
      const controls = await reader.decodeFromStream(stream, video, (result, err) => {
        if (result) {
          if (pausedRef.current) return;
          lookupBarcode(result.getText());
        } else if (err && !(err instanceof NotFoundException)) {
          stopWebScan();
          setStatus("error");
        }
      });
      if (!live()) {
        controls.stop();
        stopWebScan();
        return;
      }
      controlsRef.current = controls;
      try {
        const track = stream.getVideoTracks()[0];
        await track?.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
      } catch {
        /* autofocus control isn't available on every phone */
      }
    } catch (err) {
      if (!live()) return;
      stopWebScan();
      setStatus(err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") ? "webPermissionDenied" : "webUnsupported");
    }
  };

  // ML Kit (scanReal) gibt es nur auf Android — auf dem iPhone scheiterte der Aufruf sofort
  // ("Server"-Fehler statt Kamera). iOS nutzt deshalb den Kamera-Scanner im Web-Modus.
  const useMlKit = IS_NATIVE_APP && Capacitor.getPlatform() === "android";

  // The camera opens as soon as the screen does — no extra tap.
  useEffect(() => {
    aliveRef.current = true;
    if (useMlKit) scanReal();
    else scanWeb();
    return () => {
      aliveRef.current = false;
      runRef.current++;
      stopWebScan();
    };
  }, []);

  const errorText = {
    error: t.serverError,
    notFound: t.barcodeNotFound,
    unsupported: t.barcodeUnsupported,
    moduleInstalling: t.barcodeModuleInstalling,
    webPermissionDenied: t.barcodeWebPermissionDenied,
    webUnsupported: t.barcodeWebUnsupported,
  }[status];

  return (
    <div style={{ padding: "10px 20px 24px" }}>
      <p style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, marginTop: 0, marginBottom: 16 }}>{t.barcodeHint}</p>
      <div style={{ position: "relative", height: 220, borderRadius: 18, background: "linear-gradient(160deg,#1c1d20,#0e0f11)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18, overflow: "hidden" }}>
        {!useMlKit && (
          <video ref={videoRef} muted playsInline style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: camOn ? "block" : "none" }} />
        )}
        {!camOn ? <Barcode size={48} strokeWidth={1.2} color={COLORS.dim} /> : null}
        {[
          { top: 14, left: 14, rotate: 0 },
          { top: 14, right: 14, rotate: 90 },
          { bottom: 14, left: 14, rotate: -90 },
          { bottom: 14, right: 14, rotate: 180 },
        ].map((pos, i) => (
          <div key={i} style={{ position: "absolute", width: 22, height: 22, borderTop: `3px solid ${COLORS.gold}`, borderLeft: `3px solid ${COLORS.gold}`, transform: `rotate(${pos.rotate}deg)`, ...pos }} />
        ))}
      </div>

      {status === "loading" ? (
        <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 8 }}>{t.barcodeLoading}</div>
      ) : found ? (
        <Card>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 6 }}>{t.foundProduct}</div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>{found.name}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 16 }}>{found.per100.kcal} kcal {t.per100g}</div>

          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 8 }}>{t.amount}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <div onClick={() => setGrams((g) => Math.max(5, Math.round(g) - 10))} style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <Minus size={14} color={COLORS.text} />
            </div>
            <input type="text" inputMode="decimal" value={grams || ""} onChange={(e) => setGrams(Math.min(5000, gramsIn(e.target.value)))} style={{ ...numInputStyle, width: 90, textAlign: "center", fontWeight: 700 }} />
            <span style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>g</span>
            <div onClick={() => setGrams((g) => Math.min(5000, Math.round(g) + 10))} style={{ width: 34, height: 34, borderRadius: 9, background: COLORS.raised, border: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <Plus size={14} color={COLORS.text} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>
            {[50, 100, 150, 200, 250].map((g) => (
              <div key={g} onClick={() => setGrams(g)} style={{ flex: 1, textAlign: "center", padding: "7px 0", borderRadius: 10, fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, cursor: "pointer", background: grams === g ? COLORS.goldSoft : COLORS.raised, color: grams === g ? COLORS.gold : COLORS.dim, border: `1px solid ${grams === g ? COLORS.gold : COLORS.border}` }}>{g}</div>
            ))}
          </div>

          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text, marginBottom: 16 }}>{scaled.kcal} kcal · P {scaled.protein} · C {scaled.carbs} · F {scaled.fat}</div>
          <MicroLine t={t} v={scaled} />

          <button
            disabled={!(grams > 0)}
            onClick={() => {
              onAdd({ name: found.name, kcal: scaled.kcal, protein: scaled.protein, carbs: scaled.carbs, fat: scaled.fat, fiber: scaled.fiber, sugar: scaled.sugar, salt: scaled.salt, grams });
              onDone();
            }}
            style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "13px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
          >
            {t.addItem}
          </button>
          {savedMsg ? (
            <div style={{ marginTop: 10, textAlign: "center", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>✓ {savedMsg}</div>
          ) : (
            <button onClick={() => setPickP((p) => !p)} disabled={!(grams > 0)} style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 18px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
              {t.pantrySaveTo}
            </button>
          )}
          {pickP && !savedMsg && (
            <PantryPicker
              t={t}
              lang={lang}
              pantry={pantry}
              onSave={(id, newName) => {
                const folderName = id ? (pantry.find((f) => f.id === id) || {}).name : newName;
                onPantrySave(id, { name: found.name, per100: found.per100, unit: found.unit === "ml" ? "ml" : "g", grams }, newName);
                setPickP(false);
                setSavedMsg(t.pantrySaved.replace("{f}", folderName || ""));
              }}
            />
          )}
          {camOn && (
            <button onClick={() => { setSavedMsg(null); setPickP(false); resumeScan(); }} style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.dim, border: "none", padding: "10px 18px", fontFamily: "var(--f-text)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
              {t.scanNext}
            </button>
          )}
        </Card>
      ) : (
        <>
          {status === "scanning" && !camOn && (
            <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginBottom: 14 }}>{t.barcodeScanning}</div>
          )}
          {errorText && (
            <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginBottom: 14 }}>
              {errorText}
            </div>
          )}
          {!camOn && status !== "scanning" && (
            <button onClick={useMlKit ? scanReal : scanWeb} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              {status === "idle" ? t.scanBarcode : t.scanAgain}
            </button>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <input
              type="number"
              inputMode="numeric"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.replace(/\D/g, "").slice(0, 14))}
              onKeyDown={(e) => { if (e.key === "Enter" && manualCodeOk) lookupBarcode(manualCode); }}
              placeholder={t.barcodeManualPh}
              style={{ ...numInputStyle, flex: 1, minWidth: 0 }}
            />
            <button
              disabled={!manualCodeOk}
              onClick={() => lookupBarcode(manualCode)}
              style={{ background: manualCodeOk ? COLORS.raised : COLORS.surface, color: manualCodeOk ? COLORS.gold : COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}
            >
              {t.barcodeManualGo}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Assistant (support / questions) ---------------- */

// The chat shows plain text, so strip the markdown the model sometimes adds
// (**bold**, *italic*, # headings, `code`, "* " bullets) instead of showing asterisks.
function plainChat(text) {
  return String(text || "")
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/(^|\s)\*(\S[^*\n]*?)\*(?=\s|[.,!?;:]|$)/g, "$1$2")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[*-]\s+/gm, "• ")
    .replace(/`([^`]+)`/g, "$1");
}

// "report this answer": every AI answer can be flagged (a store rule for AI content); the report goes to the ASFIT server log
function ReportAi({ t, lang, kind, content }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("wrong");
  const [note, setNote] = useState("");
  const [state, setState] = useState("idle"); // idle | busy | sent | fail
  const reasons = [["wrong", t.aiReportWrong], ["harmful", t.aiReportHarmful], ["inappropriate", t.aiReportInapp], ["other", t.aiReportOther]];
  const send = async () => {
    setState("busy");
    try {
      const res = await fetch(API_BASE + "/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, reason, note: note.trim(), content: String(content || "").slice(0, 4000), lang }) });
      setState(res.ok ? "sent" : "fail");
    } catch {
      setState("fail");
    }
  };
  const tiny = { fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim };
  if (state === "sent") return <div data-ai-report-sent style={{ ...tiny, marginTop: 4 }}>✓ {t.aiReportSent}</div>;
  if (!open) {
    return (
      <span data-ai-report onClick={() => setOpen(true)} style={{ ...tiny, display: "inline-block", marginTop: 4, cursor: "pointer", textDecoration: "underline" }}>
        {t.aiReport}
      </span>
    );
  }
  return (
    <div data-ai-report-form style={{ marginTop: 6, padding: "10px 12px", borderRadius: 12, background: COLORS.raised, border: "1px solid " + COLORS.border, maxWidth: "92%" }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.text, marginBottom: 6 }}>{t.aiReportWhy}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        {reasons.map(([k, l]) => (
          <Chip key={k} label={l} active={reason === k} onClick={() => setReason(k)} />
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} placeholder={t.aiReportNote} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8 }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button data-ai-report-send onClick={send} disabled={state === "busy"} style={{ flex: 1, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "9px 0", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
          {state === "busy" ? "…" : t.aiReportSend}
        </button>
        <button data-ai-report-cancel onClick={() => setOpen(false)} style={{ flex: 1, background: "transparent", color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 10, padding: "9px 0", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
          {t.aiReportCancel}
        </button>
      </div>
      {state === "fail" && <div data-ai-report-fail style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.coral, marginTop: 6 }}>{t.aiReportFail}</div>}
      <div style={{ ...tiny, fontSize: 11, marginTop: 6, lineHeight: 1.4 }}>{t.aiReportPrivacy}</div>
    </div>
  );
}

// [ASFIT-PLAN]{json}[/ASFIT-PLAN] am Ende einer Coach-Antwort: Plan herauslösen und
// speichern; im Chat erscheint statt des Blocks eine Bestätigungszeile.
const ASSIST_PLAN_RE = /\[ASFIT-PLAN\]([\s\S]*?)\[\/ASFIT-PLAN\]/;
function applyAssistantPlan(text, onSavePlan, okLine) {
  const m = String(text || "").match(ASSIST_PLAN_RE);
  if (!m) return { text, saved: false };
  const clean = String(text).replace(ASSIST_PLAN_RE, "").trim();
  if (!onSavePlan) return { text: clean, saved: false };
  let plan = null;
  try {
    plan = JSON.parse(m[1]);
  } catch {}
  const saved = Boolean(plan && onSavePlan(plan));
  return { text: clean + (saved ? "\n\n✅ " + okLine : ""), saved };
}

function AssistantChat({ t, lang, context, hello, minHeight = 620, data = null, chips = [], onSavePlan = null, onShowPlan = null }) {
  const { code: cc } = useCountry();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false); // answer takes long: the free server is probably waking up
  const [planJustSaved, setPlanJustSaved] = useState(false); // zeigt den "Plan ansehen"-Knopf
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    if (messages.length > 0 || busy) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  // Der Gratis-Server schläft nach Inaktivität ein (Kaltstart 30-60 s). Beim Öffnen des
  // Coaches wird er geweckt, damit er steht, bis die Frage fertig getippt ist.
  useEffect(() => {
    fetch(API_BASE + "/health").catch(() => {});
  }, []);

  const send = async (override) => {
    const text = (typeof override === "string" ? override : input).trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setError(null);
    setBusy(true);
    const slowTimer = setTimeout(() => setSlow(true), 8000);
    try {
      const ask = () =>
        fetch(API_BASE + "/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeadersGlobal() },
          body: JSON.stringify({ messages: next, lang, context, data: data || undefined, country: cc || undefined, stream: true }),
        });
      let res = await ask().catch(() => null);
      // a dropped connection or a gateway error usually means the server was still starting: wait and ask once more
      if (!res || res.status === 502 || res.status === 504) {
        setSlow(true);
        await new Promise((r) => setTimeout(r, 6000));
        res = await ask().catch(() => null);
      }
      if (!res) {
        setError(t.serverError);
      } else if (res.status === 429 && (await aiQuotaStop(res))) {
        // Monatskontingent voll: der Dialog der App erklärt es; die Frage bleibt im Feld
        setMessages(messages);
        setInput(text);
      } else if (res.status === 503) {
        setError(t.assistantNotConfigured);
      } else if (!res.ok) {
        setError(t.assistantError);
      } else if ((res.headers.get("content-type") || "").includes("text/plain") && res.body) {
        // Streaming: die Antwort erscheint Wort für Wort, sobald der erste Chunk da ist.
        clearTimeout(slowTimer);
        setSlow(false);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += dec.decode(value, { stream: true });
          // der Maschinen-Block [ASFIT-PLAN]… soll beim Tippen nie aufblitzen
          const partial = acc.replace(/\[ASFIT-PLAN\][\s\S]*$/, "").trimEnd();
          setMessages([...next, { role: "assistant", content: partial }]);
        }
        const done1 = applyAssistantPlan(acc.trim(), onSavePlan, t.coachPlanSaved);
        if (done1.saved) setPlanJustSaved(true);
        setMessages([...next, { role: "assistant", content: done1.text || "…" }]);
      } else {
        // Älterer Server ohne Streaming: komplette JSON-Antwort wie bisher.
        const data = await res.json();
        const done2 = applyAssistantPlan(data.reply, onSavePlan, t.coachPlanSaved);
        if (done2.saved) setPlanJustSaved(true);
        setMessages([...next, { role: "assistant", content: done2.text }]);
      }
    } catch {
      setError(t.serverError);
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setBusy(false);
    }
  };

  const bubble = (m, i) => (
    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 10 }}>
      <div
        style={{
          maxWidth: "86%",
          padding: "10px 14px",
          borderRadius: 16,
          fontFamily: "var(--f-text)",
          fontSize: 13.5,
          lineHeight: 1.5,
          whiteSpace: "pre-wrap",
          background: m.role === "user" ? COLORS.gold : COLORS.surface,
          color: m.role === "user" ? COLORS.bg : COLORS.text,
          border: m.role === "user" ? "none" : "1px solid " + COLORS.border,
        }}
      >
        {m.role === "assistant" ? plainChat(m.content) : m.content}
      </div>
      {m.role === "assistant" && i !== "hello" && <ReportAi t={t} lang={lang} kind="coach" content={m.content} />}
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight }}>
      <div style={{ flex: 1 }}>
        {bubble({ role: "assistant", content: hello }, "hello")}
        {messages.length === 0 && chips.length > 0 && (
          <div data-ai-chips style={{ display: "flex", flexDirection: "column", gap: 8, margin: "4px 0 14px" }}>
            {chips.map((c) => (
              <div key={c} data-ai-chip onClick={() => send(c)} style={{ alignSelf: "flex-start", maxWidth: "92%", padding: "9px 14px", borderRadius: 14, border: "1px solid " + COLORS.gold, background: COLORS.goldSoft, color: COLORS.gold, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, lineHeight: 1.35, cursor: "pointer" }}>
                {c}
              </div>
            ))}
          </div>
        )}
        {messages.map(bubble)}
        {busy && <div data-ai-busy={slow ? "waking" : "thinking"} style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 10 }}>{slow ? t.searchWaking : t.assistantThinking}</div>}
        {error && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, marginBottom: 10 }}>{error}</div>}
        {/* Vom Coach gespeicherter Plan: ein Tipp führt direkt ins Training */}
        {planJustSaved && onShowPlan && (
          <button data-show-coach-plan onClick={onShowPlan} style={{ display: "block", margin: "0 0 10px", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
            {t.coachPlanShow}
          </button>
        )}
        <div ref={endRef} />
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, position: "sticky", bottom: 0, background: COLORS.bg, paddingTop: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={t.assistantPlaceholder}
          style={{ ...numInputStyle, flex: 1, borderRadius: 14, padding: "12px 14px" }}
        />
        <button onClick={() => send()} disabled={busy || !input.trim()} style={{ width: 46, borderRadius: 14, border: "none", background: busy || !input.trim() ? COLORS.raised : COLORS.gold, cursor: busy || !input.trim() ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Send size={18} color={busy || !input.trim() ? COLORS.dim : COLORS.bg} />
        </button>
      </div>
    </div>
  );
}

function AssistantScreen({ t, lang, data, aiOn, setAiOn, name, premium = false, onUpsell = () => {}, onSavePlan = null, onShowPlan = null }) {
  // Der persönliche Modus (Coach kennt deine Daten) ist Premium; der allgemeine Coach bleibt gratis
  const personal = premium && aiOn;
  return (
    <div style={{ padding: "0 20px 16px" }}>
      <div data-ai-data style={{ display: "flex", alignItems: "center", gap: 12, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "11px 14px", marginBottom: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>
            {t.assistantDataTitle}
            {!premium && <span style={{ marginLeft: 6, fontFamily: "var(--f-display)", fontSize: 10, fontWeight: 700, color: COLORS.gold, background: COLORS.goldSoft, borderRadius: 999, padding: "2px 7px" }}>PREMIUM</span>}
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2, lineHeight: 1.45 }}>{personal ? t.assistantDataOn : t.assistantDataOff}</div>
        </div>
        <Switch checked={personal} onChange={(v) => (premium ? setAiOn(v) : onUpsell())} />
      </div>
      <AssistantChat t={t} lang={lang} hello={(personal ? t.assistantHelloData : t.assistantHello).split(name ? "{name}" : " {name}").join(name || "").replace("{name}", "")} data={personal ? data : null} chips={personal ? t.assistantChips : t.assistantChipsPlain} onSavePlan={onSavePlan} onShowPlan={onShowPlan} />
    </div>
  );
}

function PrivacyScreen({ t }) {
  return (
    <div style={{ padding: "0 20px 24px" }}>
      {t.privacySections.map((sec) => (
        <Card key={sec.h} style={{ marginBottom: 12 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 600, color: COLORS.text, marginBottom: 6 }}>{sec.h}</div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, lineHeight: 1.55 }}>{sec.p}</div>
        </Card>
      ))}
    </div>
  );
}

// Impressum/Nutzungsbedingungen are full legal HTML pages (frontend/public/*.html) —
// shown inside the app's own overlay chrome via iframe, so the back button always
// works. Opening them with window.open() instead used to strand iOS users: an
// installed home-screen PWA has no browser tabs or address bar to get back with.
function LegalPageScreen({ src }) {
  return <iframe src={src} title={src} style={{ width: "100%", height: "100%", border: "none", display: "block", background: COLORS.bg }} />;
}

/* ---------------- AI photo scan ---------------- */

// Shrinks the photo before upload so the request stays small and fast.
function downscaleImage(file, max = 1024) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const f = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * f);
      c.height = Math.round(img.height * f);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = url;
  });
}

// ---------------- "Potential preview": photo + goal -> forecast and an example picture ----------------

function downscaleDataUrl(dataUrl, max = 768, quality = 0.8) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const f = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * f);
      c.height = Math.round(img.height * f);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

// today / in N months, draggable
function BeforeAfter({ before, after, labelBefore, labelAfter }) {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
  };
  const img = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };
  const pill = { position: "absolute", top: 10, padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,0.55)", color: "#fff", fontFamily: "var(--f-display)", fontSize: 11, fontWeight: 600 };
  return (
    <div
      ref={ref}
      data-before-after
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") move(e); }}
      style={{ position: "relative", width: "100%", aspectRatio: "3 / 4", borderRadius: 16, overflow: "hidden", background: COLORS.raised, touchAction: "pan-y", cursor: "ew-resize", userSelect: "none" }}
    >
      <img src={after} alt="" draggable={false} style={img} />
      <img src={before} alt="" draggable={false} style={{ ...img, clipPath: "inset(0 " + (100 - pos) + "% 0 0)" }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: pos + "%", width: 2, background: "#fff", transform: "translateX(-1px)", boxShadow: "0 0 6px rgba(0,0,0,0.5)" }}>
        <div style={{ position: "absolute", top: "50%", left: "50%", width: 32, height: 32, borderRadius: "50%", background: "#fff", transform: "translate(-50%, -50%)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.4)" }}>
          <span style={{ fontSize: 13, color: "#222", letterSpacing: -1 }}>◀▶</span>
        </div>
      </div>
      <span style={{ ...pill, left: 10 }}>{labelBefore}</span>
      <span style={{ ...pill, right: 10 }}>{labelAfter}</span>
    </div>
  );
}

// without a picture: the way from today's weight to the expected weight
function WeightPath({ start, end, monthsText, labelNow, labelThen }) {
  if (start == null || end == null) return null;
  const delta = Math.round((end - start) * 10) / 10;
  return (
    <div data-weight-path style={{ background: COLORS.raised, borderRadius: 16, padding: "16px 14px 14px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{labelNow}</div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 24, fontWeight: 700, color: COLORS.text }}>{start} <span style={{ fontSize: 13, color: COLORS.dim }}>kg</span></div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{labelThen}</div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 24, fontWeight: 700, color: COLORS.gold }}>{end} <span style={{ fontSize: 13, color: COLORS.dim }}>kg</span></div>
        </div>
      </div>
      <div style={{ position: "relative", height: 8, borderRadius: 4, background: "linear-gradient(90deg, " + COLORS.teal + ", " + COLORS.gold + ")", margin: "16px 6px 10px" }}>
        <span style={{ position: "absolute", left: -6, top: -4, width: 16, height: 16, borderRadius: "50%", background: COLORS.bg, border: "3px solid " + COLORS.teal }} />
        <span style={{ position: "absolute", right: -6, top: -4, width: 16, height: 16, borderRadius: "50%", background: COLORS.bg, border: "3px solid " + COLORS.gold }} />
      </div>
      <div style={{ textAlign: "center", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>{delta > 0 ? "+" : ""}{delta} kg · {monthsText}</div>
    </div>
  );
}

// profile = { gender, age, height, weight, target, goal }; the goal text comes from the screen (onboarding) or its own field (settings)
function PotentialPreview({ t, lang, goalText = "", profile, ownGoalField = false }) {
  const [saved, setSaved] = usePersisted("potential", null);
  const imageOn = !!useServerFeatures().potentialImage; // without an image service on the server there is no photo step at all
  const [photo, setPhoto] = useState(null);
  const [consent, setConsent] = useState(false);
  const [months, setMonths] = useState(3);
  const [localGoal, setLocalGoal] = useState(goalText);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const camRef = useRef(null);
  const galRef = useRef(null);
  const goal = (ownGoalField ? localGoal : goalText).trim();
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, lineHeight: 1.5 };
  const n = (s, k) => String(s).replace("{n}", k);

  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      setPhoto(await downscaleImage(f, 1024));
      setMsg(null);
    } catch {
      setMsg(t.potErr);
    }
  };

  const run = async () => {
    if (busy) return;
    if (imageOn && !photo) return setMsg(t.potNeedPhoto);
    if (goal.length < 3) return setMsg(t.potNeedGoal);
    if (imageOn && !consent) return setMsg(t.potNeedConsent);
    setBusy(true);
    setMsg(null);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 150000);
    try {
      const res = await fetch(API_BASE + "/api/potential", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeadersGlobal() },
        body: JSON.stringify({
          image: imageOn ? photo : undefined,
          adult: true,
          goalText: goal,
          months,
          lang,
          profile: { gender: profile.gender, age: profile.age, heightCm: profile.height, weightKg: profile.weight, targetKg: profile.target, goal: profile.goal },
        }),
        signal: ctl.signal,
      });
      if (res.status === 429) return (await aiQuotaStop(res)) ? setMsg(null) : setMsg(t.potLimit);
      if (res.status === 503) return setMsg(t.potOff);
      if (!res.ok) return setMsg(t.potErr);
      const d = await res.json();
      if (d.usable === false) return setMsg(d.problem || t.potErr);
      const before = imageOn && photo ? await downscaleDataUrl(photo, 720, 0.78) : null;
      const after = d.image ? await downscaleDataUrl(d.image, 720, 0.82) : null;
      setSaved({ goalText: goal, months: d.months || months, at: Date.now(), summary: d.summary, changes: d.changes || [], projected: d.projected || {}, realistic: d.realistic !== false, adjustedGoal: d.adjustedGoal || null, imageAvailable: !!d.imageAvailable, imageError: d.imageError || null, startWeight: profile.weight || null, before, after });
      setPhoto(null);
      setConsent(false);
    } catch {
      setMsg(t.potErr);
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  };

  const card = { background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 18, padding: 16, marginBottom: 18, textAlign: "left" };

  if (saved && saved.summary) {
    const pj = saved.projected || {};
    const fat = pj.bodyFatChangePct;
    return (
      <div data-potential-result style={card}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 15.5, fontWeight: 700, color: COLORS.text, marginBottom: 12 }}>{n(t.potResultTitle, saved.months)}</div>
        {saved.after ? (
          <BeforeAfter before={saved.before} after={saved.after} labelBefore={t.potBefore} labelAfter={n(t.potAfter, saved.months)} />
        ) : saved.before ? (
          <>
            <img src={saved.before} alt="" style={{ width: "100%", aspectRatio: "3 / 4", objectFit: "cover", borderRadius: 16, marginBottom: 10 }} />
            <div data-potential-noimage style={{ ...small, marginBottom: 6 }}>{saved.imageError ? t.potImageFailed : t.potNoImage}</div>
          </>
        ) : (
          <WeightPath start={saved.startWeight} end={pj.weightKg} monthsText={saved.months === 1 ? t.potMonth1 : n(t.potMonthsN, saved.months)} labelNow={t.potBefore} labelThen={n(t.potAfter, saved.months)} />
        )}
        <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text, lineHeight: 1.55, margin: "14px 0 10px" }}>{saved.summary}</div>
        <div style={{ marginBottom: 10 }}><ReportAi t={t} lang={lang} kind="potential" content={saved.summary + "\n" + (saved.changes || []).join("\n")} /></div>
        {saved.changes && saved.changes.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            {saved.changes.map((c) => (
              <div key={c} style={{ display: "flex", gap: 8, fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text, marginBottom: 5 }}>
                <span style={{ color: COLORS.gold }}>✓</span>
                <span>{c}</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          {pj.weightKg != null && (
            <div style={{ flex: 1, background: COLORS.raised, borderRadius: 12, padding: "9px 10px" }}>
              <div style={{ ...small, fontSize: 11 }}>{t.potWeight}</div>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{saved.startWeight ? saved.startWeight + " → " : ""}{pj.weightKg} kg</div>
            </div>
          )}
          {fat != null && (
            <div style={{ flex: 1, background: COLORS.raised, borderRadius: 12, padding: "9px 10px" }}>
              <div style={{ ...small, fontSize: 11 }}>{t.potFat}</div>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{fat > 0 ? "+" : ""}{fat} {t.potFatUnit}</div>
            </div>
          )}
          {pj.muscle && (
            <div style={{ flex: 1, background: COLORS.raised, borderRadius: 12, padding: "9px 10px" }}>
              <div style={{ ...small, fontSize: 11 }}>{t.potMuscle}</div>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: COLORS.text, lineHeight: 1.25 }}>{t["potMuscle_" + pj.muscle]}</div>
            </div>
          )}
        </div>
        {!saved.realistic && saved.adjustedGoal && (
          <div style={{ background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 12, padding: "10px 12px", marginBottom: 12 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.gold, marginBottom: 3 }}>{t.potAdjusted}</div>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text, lineHeight: 1.45 }}>{saved.adjustedGoal}</div>
          </div>
        )}
        <div style={{ ...small, fontSize: 11.5 }}>{t.potDisclaimer}</div>
        <div style={{ ...small, fontSize: 11.5, marginTop: 4 }}>{t.potHealth}</div>
        <div data-potential-redo onClick={() => setSaved(null)} style={{ marginTop: 12, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>↻ {t.potRedo}</div>
      </div>
    );
  }

  return (
    <div data-potential style={card}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 15.5, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>{t.potTitle}</div>
      <div style={{ ...small, marginBottom: 14 }}>{n(imageOn ? t.potSub : t.potSubNoImage, months)}</div>

      {ownGoalField && (
        <>
          <div style={{ ...small, marginBottom: 6 }}>{t.potGoalLabel}</div>
          <textarea data-potential-goal value={localGoal} onChange={(e) => setLocalGoal(e.target.value)} placeholder={t.potGoalPh} rows={2} style={{ width: "100%", background: COLORS.raised, border: "1px solid " + COLORS.border, borderRadius: 12, padding: 12, color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14, outline: "none", resize: "none", marginBottom: 14 }} />
        </>
      )}

      {imageOn && <input ref={camRef} data-potential-cam type="file" accept="image/*" capture="user" onChange={pick} style={{ display: "none" }} />}
      {imageOn && <input ref={galRef} data-potential-gallery type="file" accept="image/*" onChange={pick} style={{ display: "none" }} />}
      {!imageOn ? null : photo ? (
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 14 }}>
          <img data-potential-thumb src={photo} alt="" style={{ width: 72, height: 96, objectFit: "cover", borderRadius: 12 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>✓ {t.potPhotoOk}</div>
            <div onClick={() => galRef.current && galRef.current.click()} style={{ marginTop: 6, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.potChange}</div>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <button data-potential-take onClick={() => camRef.current && camRef.current.click()} style={{ flex: 1, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 8px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>📷 {t.potPhoto}</button>
          <button data-potential-pick onClick={() => galRef.current && galRef.current.click()} style={{ flex: 1, background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 8px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{t.potGallery}</button>
        </div>
      )}

      <div style={{ ...small, marginBottom: 6 }}>{t.potMonths}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        {[1, 3, 6, 12].map((m) => (
          <Chip key={m} label={m === 1 ? t.potMonth1 : n(t.potMonthsN, m)} active={months === m} onClick={() => setMonths(m)} />
        ))}
      </div>

      {imageOn ? (
        <label data-potential-consent style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer", marginBottom: 14 }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3, accentColor: COLORS.gold, flexShrink: 0 }} />
          <span style={{ ...small, fontSize: 12 }}>{t.potConsent}</span>
        </label>
      ) : (
        <div data-potential-privacy style={{ ...small, fontSize: 12, marginBottom: 14 }}>{t.potPrivacyNoImage}</div>
      )}

      <button data-potential-go onClick={run} disabled={busy} style={{ width: "100%", background: busy ? COLORS.raised : COLORS.gold, color: busy ? COLORS.dim : COLORS.bg, border: "none", borderRadius: 14, padding: "13px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: busy ? "default" : "pointer" }}>
        {busy ? t.potBusyShort : t.potGo}
      </button>
      {busy && <div data-potential-busy style={{ ...small, marginTop: 10, textAlign: "center" }}>{t.potBusy}</div>}
      {msg && <div data-potential-msg style={{ marginTop: 10, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.coral, lineHeight: 1.45 }}>{msg}</div>}
    </div>
  );
}

function PhotoScanScreen({ t, lang, onAdd, onDone }) {
  const [status, setStatus] = useState("idle"); // idle | analyzing | result | noFood | notConfigured | error
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const [slow, setSlow] = useState(false);
  const [dishName, setDishName] = useState("");
  const [items, setItems] = useState([]);
  const fileRef = useRef(null);
  const galleryRef = useRef(null);

  // The free Render server sleeps when idle and needs up to ~50s to wake up,
  // during which requests fail — so retry instead of showing an error right
  // away, and tell the user why it is taking a while.
  const postPhoto = async (dataUrl) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(API_BASE + "/api/food/photo", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeadersGlobal() },
          body: JSON.stringify({ image: dataUrl, lang }),
        });
        if (res.ok) return { data: await res.json() };
        if (res.status === 429 && (await aiQuotaStop(res))) return { quota: true };
        const body = await res.json().catch(() => ({}));
        if (res.status === 503 && body.error === "not_configured") return { notConfigured: true };
        if (res.status < 500) throw new Error("http " + res.status);
      } catch (err) {
        if (attempt === 2) throw err;
      }
      await new Promise((r) => setTimeout(r, 8000));
    }
    throw new Error("failed");
  };

  const onPick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setStatus("analyzing");
    setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), 7000);
    try {
      const dataUrl = await downscaleImage(file, 800);
      setPreview(dataUrl);
      const out = await postPhoto(dataUrl);
      if (out.quota) return setStatus("idle"); // Dialog mit dem KI-Paket ist offen
      if (out.notConfigured) return setStatus("notConfigured");
      const data = out.data;
      if (!data.isFood) return setStatus("noFood");
      setResult(data);
      setDishName(data.name || data.items[0]?.name || "");
      setItems(data.items.map((it) => ({ name: it.name, unit: it.unit === "ml" ? "ml" : "g", gramsStr: String(it.grams), grams: it.grams, kcal: it.kcal, protein: it.protein, carbs: it.carbs, fat: it.fat, base: { grams: it.grams, kcal: it.kcal, protein: it.protein, carbs: it.carbs, fat: it.fat } })));
      setStatus("result");
    } catch {
      setStatus("error");
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
    }
  };

  // Editing an amount scales that item's calories and macros proportionally.
  const setItemGrams = (i, str) =>
    setItems((list) =>
      list.map((it, j) => {
        if (j !== i) return it;
        const g = parseFloat(String(str).replace(",", "."));
        if (!(g >= 0)) return { ...it, gramsStr: str };
        const ratio = it.base.grams > 0 ? g / it.base.grams : 1;
        const sc = (v) => Math.round(v * ratio * 10) / 10;
        return { ...it, gramsStr: str, grams: g, kcal: Math.round(it.base.kcal * ratio), protein: sc(it.base.protein), carbs: sc(it.base.carbs), fat: sc(it.base.fat) };
      })
    );
  const setItemName = (i, name) => setItems((list) => list.map((it, j) => (j === i ? { ...it, name } : it)));
  const removeItem = (i) => setItems((list) => list.filter((_, j) => j !== i));

  const btn = { width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" };
  const msg = { textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginBottom: 14 };
  const round1 = (v) => Math.round(v * 10) / 10;
  const total = items.reduce(
    (a, it) => ({ grams: a.grams + it.grams, kcal: a.kcal + it.kcal, protein: round1(a.protein + it.protein), carbs: round1(a.carbs + it.carbs), fat: round1(a.fat + it.fat) }),
    { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  return (
    <div style={{ padding: "0 20px 24px" }}>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPick} style={{ display: "none" }} />
      <input ref={galleryRef} type="file" accept="image/*" onChange={onPick} style={{ display: "none" }} />

      {preview && status !== "idle" && <img src={preview} alt="" style={{ width: "100%", height: 200, objectFit: "cover", borderRadius: 16, marginBottom: 16 }} />}

      {status === "idle" && (
        <>
          <p style={{ ...msg, marginTop: 0, marginBottom: 20 }}>{t.photoHint}</p>
          <button onClick={() => fileRef.current && fileRef.current.click()} style={btn}>
            {t.photoTake}
          </button>
          <div onClick={() => galleryRef.current && galleryRef.current.click()} style={{ textAlign: "center", marginTop: 14, fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.photoGallery}</div>
        </>
      )}

      {status === "analyzing" && (
        <div style={{ ...msg, marginTop: 8 }}>
          {t.photoAnalyzing}
          {slow && <div style={{ marginTop: 8, fontSize: 12 }}>{t.photoWaking}</div>}
        </div>
      )}

      {(status === "noFood" || status === "notConfigured" || status === "error") && (
        <>
          <div style={msg}>{status === "noFood" ? t.photoNoFood : status === "notConfigured" ? t.photoNotConfigured : t.serverError}</div>
          <button onClick={() => fileRef.current && fileRef.current.click()} style={btn}>
            {t.photoAgain}
          </button>
          <div onClick={() => galleryRef.current && galleryRef.current.click()} style={{ textAlign: "center", marginTop: 14, fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.photoGallery}</div>
        </>
      )}

      {status === "result" && result && (
        <Card>
          <input value={dishName} onChange={(e) => setDishName(e.target.value)} placeholder={t.photoDishName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, marginBottom: 14 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 16 }}>
            {[
              { label: "kcal", val: total.kcal, color: COLORS.text },
              { label: t.protein, val: total.protein + "g", color: COLORS.teal },
              { label: t.carbs, val: total.carbs + "g", color: COLORS.gold },
              { label: t.fat, val: total.fat + "g", color: COLORS.coral },
            ].map((x, i) => (
              <div key={i} style={{ background: COLORS.raised, borderRadius: 12, padding: "10px 4px", textAlign: "center" }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: x.color }}>{x.val}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 10, color: COLORS.dim, marginTop: 2 }}>{x.label}</div>
              </div>
            ))}
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 8 }}>{t.photoEditHint}</div>
          {items.map((it, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 92px 22px", gap: 8, alignItems: "center", padding: "5px 0" }}>
              <div style={{ minWidth: 0 }}>
                <input value={it.name} onChange={(e) => setItemName(i, e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", padding: "8px 10px", fontSize: 13 }} />
                <div style={{ fontFamily: "var(--f-text)", fontSize: 11, color: COLORS.dim, marginTop: 3 }}>
                  {it.kcal} kcal · {it.protein}P · {it.carbs}C · {it.fat}F
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input type="text" inputMode="decimal" min="0" value={it.gramsStr} onChange={(e) => setItemGrams(i, e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", padding: "8px 6px", textAlign: "right" }} />
                <span style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, minWidth: 14 }}>{it.unit}</span>
              </div>
              <div onClick={() => removeItem(i)} title={t.photoRemoveItem} style={{ cursor: "pointer", display: "flex", justifyContent: "center" }}>
                <X size={16} color={COLORS.dim} />
              </div>
            </div>
          ))}
          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, margin: "12px 0 16px" }}>{t.photoEstimate}</div>
          <button
            disabled={items.length === 0}
            onClick={() => {
              onAdd({ name: dishName.trim() || items[0].name, kcal: total.kcal, protein: total.protein, carbs: total.carbs, fat: total.fat, grams: Math.round(total.grams), unit: items.every((x) => x.unit === "ml") ? "ml" : "g" });
              onDone();
            }}
            style={{ ...btn, opacity: items.length === 0 ? 0.5 : 1 }}
          >
            {t.addItem}
          </button>
          <div onClick={() => setStatus("idle")} style={{ textAlign: "center", marginTop: 12, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>
            {t.photoAgain}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ---------------- Steps card ---------------- */

function StepsCard({ t, steps, source, weightKg, goal, onSaveGoal, onConnect, onSaveManual }) {
  const [input, setInput] = useState("");
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const pct = Math.min(100, (steps / goal) * 100);
  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconBubble icon={Footprints} color="#22A06B" size={36} />
          <span style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 600, color: COLORS.text }}>{t.stepsTitle}</span>
        </div>
        <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text, whiteSpace: "nowrap" }}>
          {numFmt(steps)}
          <span onClick={() => { setGoalInput(String(goal)); setEditingGoal(!editingGoal); }} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer", textDecoration: "underline dotted" }}> / {numFmt(goal)}</span>
        </span>
      </div>
      {editingGoal && (
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input type="number" inputMode="numeric" value={goalInput} onChange={(e) => setGoalInput(e.target.value)} placeholder={t.stepsGoalEdit} style={{ ...numInputStyle, flex: 1 }} />
          <button
            onClick={() => {
              const v = parseInt(goalInput, 10);
              if (v >= 500 && v <= 100000) { onSaveGoal(v); setEditingGoal(false); }
            }}
            style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
          >
            {t.stepsSave}
          </button>
        </div>
      )}
      <div style={{ height: 10, borderRadius: 5, background: COLORS.raised, overflow: "hidden", marginBottom: 8 }}>
        <div style={{ height: "100%", width: pct + "%", background: COLORS.gold, borderRadius: 5, transition: "width .5s ease" }} />
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: source === "health" ? 0 : 10 }}>
        ≈ {stepsKcal(steps, weightKg)} kcal {t.stepsBurned}
      </div>
      {source === "connect" && (
        <button onClick={onConnect} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "10px 12px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
          {t.stepsConnect}
        </button>
      )}
      {(source === "manual" || source === "unavailable") && (
        <>
          {source === "unavailable" && <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 8 }}>{t.stepsUnavailable}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <input type="number" inputMode="numeric" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.stepsManualPlaceholder} style={{ ...numInputStyle, flex: 1 }} />
            <button
              onClick={() => {
                const v = parseInt(input, 10);
                if (v >= 0) {
                  onSaveManual(Math.min(v, 100000)); // mehr als 100 000 Schritte am Tag sind unrealistisch
                  setInput("");
                }
              }}
              style={{ background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
            >
              {t.stepsSave}
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------------- Eating out: fast food with protein first ---------------- */

const FF_MIN = 200;
const FF_MAX = 1500;
const FF_RING = { cx: 110, cy: 110, r: 86, start: 135, sweep: 270 };
const ffPolar = (deg) => {
  const a = (deg * Math.PI) / 180;
  return [FF_RING.cx + FF_RING.r * Math.cos(a), FF_RING.cy + FF_RING.r * Math.sin(a)];
};
const ffArc = (from, to) => {
  const [x1, y1] = ffPolar(from);
  const [x2, y2] = ffPolar(to);
  return "M " + x1.toFixed(2) + " " + y1.toFixed(2) + " A " + FF_RING.r + " " + FF_RING.r + " 0 " + (to - from > 180 ? 1 : 0) + " 1 " + x2.toFixed(2) + " " + y2.toFixed(2);
};
const ffR1 = (v) => Math.round(v * 10) / 10;

// Add what is missing: search the world-wide food database or type in your own item (saved for this place)
function FastFoodMenu({ t, lang, chain, items, onAdd, onDelete, onDeleteChain, onBack }) {
  const { code: cc } = useCountry();
  const [q, setQ] = useState("");
  const [res, setRes] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | ok | error
  const [sel, setSel] = useState(null);
  const [grams, setGrams] = useState(100);
  const [cat, setCat] = useState("main");
  const [own, setOwn] = useState({ name: "", kcal: "", p: "", c: "", f: "" });
  const [toast, setToast] = useState(null);
  const [sure, setSure] = useState(false);
  const num = (v) => parseFloat(String(v).replace(",", "."));
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const cats = ["main", "starter", "salad", "side", "dessert", "drink"];
  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(null), 1500);
  };
  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) {
      setRes([]);
      setStatus("idle");
      return undefined;
    }
    setStatus("loading");
    const ctl = new AbortController();
    const id = setTimeout(() => {
      fetch(API_BASE + "/api/food/search?q=" + encodeURIComponent(s) + "&lang=" + encodeURIComponent(lang) + (cc ? "&cc=" + cc : ""), { signal: ctl.signal })
        .then((r) => {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then((d) => {
          setRes((Array.isArray(d.results) ? d.results : []).slice(0, 12));
          setStatus("ok");
        })
        .catch((e) => {
          if (e.name !== "AbortError") {
            setRes([]);
            setStatus("error");
          }
        });
    }, 350);
    return () => {
      clearTimeout(id);
      ctl.abort();
    };
  }, [q, lang, cc]);
  const scaled = sel ? scale(sel.per100, grams) : null;
  const addFound = () => {
    if (!sel || !(grams > 0)) return;
    onAdd({ id: "u" + Date.now().toString(36), name: (sel.name + (sel.brand ? " (" + sel.brand + ")" : "")).slice(0, 70), cat, kcal: scaled.kcal, p: scaled.protein, c: scaled.carbs, f: scaled.fat });
    setSel(null);
    flash(t.ffAdded);
  };
  const ownOk = own.name.trim().length > 0 && num(own.kcal) > 0;
  const addOwn = () => {
    if (!ownOk) return;
    onAdd({ id: "u" + Date.now().toString(36), name: own.name.trim().slice(0, 70), cat, kcal: num(own.kcal), p: num(own.p) || 0, c: num(own.c) || 0, f: num(own.f) || 0 });
    setOwn({ name: "", kcal: "", p: "", c: "", f: "" });
    flash(t.ffAdded);
  };
  const catChips = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
      {cats.map((k) => (
        <Chip key={k} label={t["ffCat_" + k]} active={cat === k} onClick={() => setCat(k)} />
      ))}
    </div>
  );
  const field = (key, ph, w) => <input data-own={key} type={key === "name" ? "text" : "number"} inputMode={key === "name" ? "text" : "decimal"} value={own[key]} onChange={(e) => setOwn({ ...own, [key]: e.target.value })} placeholder={ph} style={{ ...numInputStyle, width: w || "100%", boxSizing: "border-box", minWidth: 0 }} />;
  return (
    <div data-ffmenu style={{ padding: "0 20px 28px", position: "relative" }}>
      <div onClick={onBack} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer", marginBottom: 12 }}>
        <ChevronLeft size={14} /> {t.ffBack}
      </div>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 20, fontWeight: 800, color: COLORS.text }}>{t.ffMenuTitle}</div>
      <div style={{ ...small, marginBottom: 14 }}>{chain.emoji} {chain.name}</div>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>{t.ffWorldSearch}</div>
        <div style={{ ...small, fontSize: 11.5, lineHeight: 1.45, marginBottom: 10 }}>{t.ffWorldHint}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.raised, borderRadius: 12, padding: "10px 12px", marginBottom: 10 }}>
          <Search size={15} color={COLORS.dim} />
          <input data-world value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }} placeholder={t.ffWorldPlaceholder} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14 }} />
        </div>
        {status === "loading" && <div style={small}>{t.ffSearching}</div>}
        {status === "error" && <div style={{ ...small, color: COLORS.coral }}>{t.ffSearchError}</div>}
        {status === "ok" && res.length === 0 && <div style={small}>{t.ffNoResults}</div>}
        {!sel && res.map((r, i) => (
          <div key={i} data-world-item onClick={() => { setSel(r); setGrams(r.servingGrams > 0 ? Math.round(r.servingGrams) : 100); }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 4px", borderTop: "1px solid " + COLORS.border, cursor: "pointer" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{r.name}</div>
              {r.brand && <div style={{ ...small, fontSize: 11 }}>{r.brand}</div>}
            </div>
            <div style={{ ...small, fontSize: 11.5, whiteSpace: "nowrap" }}>{Math.round(r.per100.kcal)} kcal / 100 {r.unit === "ml" ? "ml" : "g"}</div>
          </div>
        ))}
        {sel && (
          <div data-world-sel style={{ marginTop: 6, padding: 12, background: COLORS.raised, borderRadius: 12 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text, marginBottom: 8 }}>{sel.name}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <input data-grams type="text" inputMode="decimal" value={grams} onChange={(e) => setGrams(Math.min(3000, gramsIn(e.target.value)))} style={{ ...numInputStyle, width: 100, textAlign: "center" }} />
              <span style={small}>{sel.unit === "ml" ? "ml" : "g"} · {t.ffPortion}</span>
            </div>
            <div style={{ ...small, marginBottom: 10 }}>{scaled.kcal} kcal · {t.protein} {scaled.protein} g · {t.carbs} {scaled.carbs} g · {t.fat} {scaled.fat} g</div>
            {catChips}
            <div style={{ display: "flex", gap: 8 }}>
              <button data-world-add onClick={addFound} style={{ flex: 1, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>{t.ffToMenu}</button>
              <button onClick={() => setSel(null)} style={{ background: "transparent", color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>{t.intakeCancel}</button>
            </div>
          </div>
        )}
      </Card>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>{t.ffOwnItem}</div>
        <div style={{ marginBottom: 8 }}>{field("name", t.ffOwnName)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
          {field("kcal", "kcal")}
          {field("p", t.protein + " (g)")}
          {field("c", (lang === "de" ? "KH" : "Carbs") + " (g)")}
          {field("f", t.fat + " (g)")}
        </div>
        {catChips}
        <button data-own-save disabled={!ownOk} onClick={addOwn} style={{ width: "100%", background: ownOk ? COLORS.gold : COLORS.raised, color: ownOk ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "12px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>{t.intakeSave}</button>
      </Card>

      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, margin: "6px 0 8px" }}>{t.ffMyItems} ({items.length})</div>
      {items.length === 0 ? (
        <div style={{ ...small, lineHeight: 1.5, marginBottom: 14 }}>{t.ffEmptyMine}</div>
      ) : (
        <Card style={{ padding: 4, marginBottom: 14 }}>
          {items.map((x, i) => (
            <div key={x.id} data-mine-item style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderBottom: i < items.length - 1 ? "1px solid " + COLORS.border : "none" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{x.name}</div>
                <div style={{ ...small, fontSize: 11.5 }}>{t["ffCat_" + x.cat]} · {Math.round(x.kcal)} kcal · {t.protein} {Math.round(x.p * 10) / 10} g</div>
              </div>
              <div onClick={() => onDelete(x.id)} aria-label={t.delete} style={{ cursor: "pointer", padding: 6 }}>
                <Trash2 size={15} color={COLORS.dim} />
              </div>
            </div>
          ))}
        </Card>
      )}
      {chain.mine && (
        <div data-delete-chain onClick={() => { if (sure) onDeleteChain(); else { setSure(true); setTimeout(() => setSure(false), 3000); } }} style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center", fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: sure ? 700 : 400, color: COLORS.coral, cursor: "pointer", padding: 8 }}>
          <Trash2 size={13} /> {sure ? t.ffDeleteSure : t.ffDeleteChain}
        </div>
      )}
      {toast && (
        <div style={{ position: "fixed", left: 20, right: 20, bottom: 96, maxWidth: 350, margin: "0 auto", background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, zIndex: 50 }}>
          <Check size={15} /> {toast}
        </div>
      )}
    </div>
  );
}

// The menus live on the server (the list grows there without an app update); the copy bundled in the app is the offline
// fallback. The last server answer is kept in the browser, outside the asfit.* keys (not part of backups, rebuilt any time).
const FF_CACHE_KEY = "asfitcache.ffCatalog";
function useFastFoodCatalog() {
  const [cat, setCat] = useState(() => {
    try {
      const c = JSON.parse(localStorage.getItem(FF_CACHE_KEY) || "null");
      const chains = c && checkCatalog(c.chains);
      if (chains) return { chains, version: c.version, from: "cache" };
    } catch {}
    return { chains: CHAINS, version: null, from: "bundled" };
  });
  useEffect(() => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    fetch(API_BASE + "/api/fastfood/catalog" + (cat.version ? "?v=" + encodeURIComponent(cat.version) : ""), { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || !j.version) return;
        if (j.unchanged) {
          setCat((c) => (c.from === "cache" ? { ...c, from: "live" } : c));
          return;
        }
        const chains = checkCatalog(j.chains);
        if (!chains) return;
        try {
          localStorage.setItem(FF_CACHE_KEY, JSON.stringify({ version: j.version, chains: j.chains }));
        } catch {}
        setCat({ chains, version: j.version, from: "live" });
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, []);
  return cat;
}

function FastFoodScreen({ t, lang, data, setData, goalKcal, eatenKcal, eatenProtein, proteinTarget, onLog }) {
  const last = data.last;
  const catalog = useFastFoodCatalog();
  const { code: ccFF } = useCountry();
  const homeRegion = ffRegionFor(ccFF); // chains of the user's own region come first
  const allChains = useMemo(() => [...(data.mine || []), ...catalog.chains], [data.mine, catalog.chains]);
  const [chainId, setChainId] = useState(null);
  const [step, setStep] = useState("chain"); // chain -> budget -> result (menu = add items, reachable from budget and result)
  const [cq, setCq] = useState("");
  const [ctype, setCtype] = useState("all");
  const [ffWorldwide, setFfWorldwide] = useState(false); // false = only chains that exist in the user's country
  const [addQ, setAddQ] = useState("");
  const [addAll, setAddAll] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [menuFrom, setMenuFrom] = useState("budget");
  const leftKcal = Math.max(0, Math.round(goalKcal - eatenKcal));
  const [budget, setBudget] = useState(Math.min(FF_MAX, Math.max(300, Math.round(leftKcal / 10) * 10)));
  const [proteinFirst, setProteinFirst] = useState(true);
  const [variantIdx, setVariantIdx] = useState(0);
  const [edited, setEdited] = useState(null); // lines the user changed, null = as suggested
  const [adding, setAdding] = useState(false);
  const [orderView, setOrderView] = useState(false);
  const [slot, setSlot] = useState(mealKeyForNow());
  const [done, setDone] = useState(false);
  const svgRef = useRef(null);
  const chain = allChains.find((c) => c.id === chainId) || null;
  const extra = useMemo(() => (chainId ? ((data.custom || {})[chainId] || []).map(customItem) : []), [data.custom, chainId]);
  const nm = (it) => (lang === "de" ? it.de : it.en);
  const variants = useMemo(() => (chain && step === "result" ? suggest(chain, budget, proteinFirst, extra) : []), [chain, step, budget, proteinFirst, extra]);
  const base = variants[Math.min(variantIdx, Math.max(0, variants.length - 1))] || null;
  const lines = edited || (base ? base.lines : []);
  const tot = sumLines(lines);
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const slots = [
    { key: "breakfast", label: t.breakfast },
    { key: "lunch", label: t.lunch },
    { key: "dinner", label: t.dinner },
    { key: "snacks", label: t.snacks },
  ];

  const pickChain = (c) => {
    setChainId(c.id);
    setData((d) => ({ ...d, last: c.id }));
    setStep("budget");
  };
  const calc = () => {
    setVariantIdx(0);
    setEdited(null);
    setAdding(false);
    setOrderView(false);
    setDone(false);
    setStep("result");
  };
  const fromPointer = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const deg = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
    let rel = (deg - FF_RING.start + 720) % 360;
    if (rel > FF_RING.sweep) rel = rel - FF_RING.sweep < (360 - FF_RING.sweep) / 2 ? FF_RING.sweep : 0;
    setBudget(Math.min(FF_MAX, Math.max(FF_MIN, Math.round((FF_MIN + (rel / FF_RING.sweep) * (FF_MAX - FF_MIN)) / 10) * 10)));
  };
  const nudge = (d) => setBudget((b) => Math.min(FF_MAX, Math.max(FF_MIN, b + d)));
  const frac = (budget - FF_MIN) / (FF_MAX - FF_MIN);
  const [kx, ky] = ffPolar(FF_RING.start + FF_RING.sweep * frac);

  const changeQty = (id, d) => {
    const cur = (edited || base.lines).map((l) => ({ it: l.it, qty: l.qty }));
    const next = cur.map((l) => (l.it.id === id ? { ...l, qty: Math.min(9, l.qty + d) } : l)).filter((l) => l.qty > 0);
    setEdited(next);
  };
  const addItem = (it) => {
    const cur = (edited || base.lines).map((l) => ({ it: l.it, qty: l.qty }));
    setEdited(cur.some((l) => l.it.id === it.id) ? cur.map((l) => (l.it.id === it.id ? { ...l, qty: Math.min(9, l.qty + 1) } : l)) : [...cur, { it, qty: 1 }]);
  };
  const log = () => {
    if (!lines.length || done) return;
    onLog(
      slot,
      lines.map((l) => ({
        name: chain.name + " · " + (l.qty > 1 ? l.qty + "× " : "") + nm(l.it),
        kcal: Math.round(l.it.kcal * l.qty),
        protein: ffR1(l.it.p * l.qty),
        carbs: ffR1(l.it.c * l.qty),
        fat: ffR1(l.it.f * l.qty),
      }))
    );
    setDone(true);
  };

  const backLink = (label, to) => (
    <div onClick={() => setStep(to)} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer", marginBottom: 12 }}>
      <ChevronLeft size={14} /> {label}
    </div>
  );
  const dots = (n) => (
    <div style={{ display: "flex", gap: 5, justifyContent: "center", marginBottom: 14 }}>
      {["chain", "budget", "result"].map((s, i) => (
        <span key={s} style={{ width: i === n ? 22 : 7, height: 7, borderRadius: 4, background: i === n ? COLORS.gold : COLORS.border }} />
      ))}
    </div>
  );

  if (step === "chain") {
    const q = cq.trim().toLowerCase();
    const types = ["all", ...(data.mine && data.mine.length ? ["mine"] : []), ...Array.from(new Set(catalog.chains.map((c) => c.type)))];
    const shown = allChains
      .filter((c) => (ctype === "all" || (ctype === "mine" ? c.mine : c.type === ctype)) && (ffWorldwide || ffAvailableIn(c, ccFF)) && (!q || c.name.toLowerCase().includes(q)))
      .sort((a, b) => (b.id === last ? 1 : 0) - (a.id === last ? 1 : 0) || ((a.mine || (a.region || "world") === homeRegion) ? 0 : 1) - ((b.mine || (b.region || "world") === homeRegion) ? 0 : 1));
    const create = () => {
      const name = newName.trim().slice(0, 40);
      if (!name) return;
      const id = "m" + Date.now().toString(36);
      const c = { id, name, emoji: "🍽️", color: "#8A8A8A", type: "mine", mine: true, items: [] };
      setData((d) => ({ ...d, mine: [...(d.mine || []), c], last: id }));
      setChainId(id);
      setNewName("");
      setCreating(false);
      setMenuFrom("budget");
      setStep("menu");
    };
    return (
      <div style={{ padding: "0 20px 28px" }}>
        {dots(0)}
        <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 800, color: COLORS.text, marginBottom: 4 }}>{t.ffWhere}</div>
        <div style={{ ...small, lineHeight: 1.5, marginBottom: 14 }}>{t.ffWhereSub}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "11px 14px", marginBottom: 10 }}>
          <Search size={16} color={COLORS.dim} />
          <input data-chain-search value={cq} onChange={(e) => setCq(e.target.value)} placeholder={t.ffSearchChain} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14 }} />
        </div>
        {ccFF && (
          <div data-chain-country style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{ ...small, fontSize: 12 }}>
              {flagOf(ccFF)} {t.ffCountryNote.replace("{country}", countryName(ccFF, lang))}
            </span>
            <span data-ff-worldwide onClick={() => setFfWorldwide((v) => !v)} style={{ marginLeft: "auto", fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 600, color: ffWorldwide ? COLORS.gold : COLORS.dim, cursor: "pointer", whiteSpace: "nowrap" }}>
              {ffWorldwide ? "🌍 " + t.ffWorldwideOn : t.ffWorldwide}
            </span>
          </div>
        )}
        <div data-chain-types style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14, paddingBottom: 2 }}>
          {types.map((k) => (
            <Chip key={k} label={k === "all" ? t.intakeAll : t["ffType_" + k]} active={ctype === k} onClick={() => setCtype(k)} />
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {shown.map((c) => (
            <div key={c.id} data-chain={c.id} onClick={() => pickChain(c)} style={{ position: "relative", borderRadius: 18, padding: "16px 14px 14px", cursor: "pointer", minHeight: 118, background: "linear-gradient(145deg, " + c.color + "38, " + c.color + "10)", border: "1px solid " + c.color + "66", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              {last === c.id && <span style={{ position: "absolute", top: 10, right: 10, background: COLORS.text, color: COLORS.bg, borderRadius: 999, padding: "2px 8px", fontFamily: "var(--f-display)", fontSize: 9.5, fontWeight: 700 }}>{t.ffLast}</span>}
              <span style={{ fontSize: 30 }}>{c.emoji}</span>
              <div>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 800, color: COLORS.text, lineHeight: 1.15 }}>{c.name}</div>
                <div style={{ ...small, fontSize: 11.5, marginTop: 3 }}>{c.items.length + ((data.custom || {})[c.id] || []).length} {t.ffItems}{c.generic ? " · " + t.ffGeneric : c.src === "dataset" ? " · " + t.ffSrcShort_dataset : ""}</div>
              </div>
            </div>
          ))}
          {!q && (ctype === "all" || ctype === "mine") && (
            <div data-new-place onClick={() => setCreating(true)} style={{ borderRadius: 18, padding: "16px 14px 14px", cursor: "pointer", minHeight: 118, border: "1.5px dashed " + COLORS.gold, display: "flex", flexDirection: "column", justifyContent: "space-between", background: COLORS.goldSoft }}>
              <Plus size={28} color={COLORS.dim} strokeWidth={1.8} />
              <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 800, color: COLORS.gold, lineHeight: 1.2 }}>{t.ffOtherRestaurant}</div>
            </div>
          )}
        </div>
        {shown.length === 0 && <div style={{ ...small, textAlign: "center", marginTop: 14 }}>{t.ffNoChain}</div>}
        {creating && (
          <div data-new-place-form style={{ marginTop: 14, padding: 14, background: COLORS.surface, border: "1px solid " + COLORS.gold, borderRadius: 14 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 8 }}>{t.ffOtherRestaurant}</div>
            <input data-new-name value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") create(); }} placeholder={t.ffNewName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button data-new-create disabled={!newName.trim()} onClick={create} style={{ flex: 1, background: newName.trim() ? COLORS.gold : COLORS.raised, color: newName.trim() ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>{t.ffCreate}</button>
              <button onClick={() => { setCreating(false); setNewName(""); }} style={{ background: "transparent", color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>{t.intakeCancel}</button>
            </div>
          </div>
        )}
        <div style={{ ...small, fontSize: 11.5, lineHeight: 1.5, marginTop: 18 }}>{t.ffDisclaimer}</div>
        <div data-catalog-info style={{ ...small, fontSize: 11, lineHeight: 1.5, marginTop: 8 }}>
          {t.ffCatalogInfo.replace("{c}", catalogCounts(catalog.chains).chains).replace("{i}", catalogCounts(catalog.chains).items)} · {t["ffCatalogFrom_" + catalog.from]}
        </div>
      </div>
    );
  }

  if (step === "menu") {
    const mineItems = (data.custom || {})[chain.id] || [];
    return (
      <FastFoodMenu
        t={t}
        lang={lang}
        chain={chain}
        items={mineItems}
        onAdd={(item) => setData((d) => ({ ...d, custom: { ...(d.custom || {}), [chain.id]: [...((d.custom || {})[chain.id] || []), item] } }))}
        onDelete={(id) => setData((d) => ({ ...d, custom: { ...(d.custom || {}), [chain.id]: ((d.custom || {})[chain.id] || []).filter((x) => x.id !== id) } }))}
        onDeleteChain={() => {
          setData((d) => ({ ...d, mine: (d.mine || []).filter((c) => c.id !== chain.id), custom: Object.fromEntries(Object.entries(d.custom || {}).filter(([k]) => k !== chain.id)), last: d.last === chain.id ? null : d.last }));
          setChainId(null);
          setStep("chain");
        }}
        onBack={() => {
          setEdited(null);
          setVariantIdx(0);
          setStep(menuFrom === "result" ? "result" : "budget");
        }}
      />
    );
  }

  if (step === "budget") {
    const over = budget - leftKcal;
    return (
      <div style={{ padding: "0 20px 28px" }}>
        {dots(1)}
        {backLink(t.ffOtherPlace, "chain")}
        <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 800, color: COLORS.text }}>{t.ffHowMuch}</div>
        <div style={{ ...small, marginBottom: 6 }}>{chain.emoji} {chain.name}</div>
        {chain.src === "dataset" && <div data-src-note style={{ ...small, fontSize: 11.5, lineHeight: 1.45, marginBottom: 6 }}>{t.ffSrcNote_dataset}</div>}

        <div style={{ position: "relative", width: 240, height: 240, margin: "0 auto" }}>
          <svg
            ref={svgRef}
            viewBox="0 0 220 220"
            width="240"
            height="240"
            role="slider"
            tabIndex={0}
            aria-label={t.ffHowMuch}
            aria-valuemin={FF_MIN}
            aria-valuemax={FF_MAX}
            aria-valuenow={budget}
            onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowUp") nudge(10); else if (e.key === "ArrowLeft" || e.key === "ArrowDown") nudge(-10); }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
            onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") fromPointer(e); }}
            style={{ touchAction: "none", cursor: "pointer", outline: "none" }}
          >
            <path d={ffArc(FF_RING.start, FF_RING.start + FF_RING.sweep)} fill="none" stroke="var(--c-raised)" strokeWidth="16" strokeLinecap="round" />
            {frac > 0 && <path d={ffArc(FF_RING.start, FF_RING.start + FF_RING.sweep * frac)} fill="none" stroke="var(--c-gold)" strokeWidth="16" strokeLinecap="round" />}
            <circle cx={kx} cy={ky} r="11" fill="var(--c-bg)" stroke="var(--c-gold)" strokeWidth="4" />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <div data-budget style={{ fontFamily: "var(--f-display)", fontSize: 50, fontWeight: 800, color: COLORS.text, lineHeight: 1 }}>{budget}</div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.gold, letterSpacing: 1, marginTop: 4 }}>KCAL</div>
          </div>
          <div onClick={() => nudge(-50)} aria-label="-50" style={{ position: "absolute", left: 14, bottom: 8, width: 38, height: 38, borderRadius: "50%", background: COLORS.raised, border: "1px solid " + COLORS.border, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <Minus size={16} color={COLORS.text} />
          </div>
          <div onClick={() => nudge(50)} aria-label="+50" style={{ position: "absolute", right: 14, bottom: 8, width: 38, height: 38, borderRadius: "50%", background: COLORS.raised, border: "1px solid " + COLORS.border, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <Plus size={16} color={COLORS.text} />
          </div>
        </div>

        <div style={{ textAlign: "center", fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: 600, color: over > 0 ? COLORS.coral : COLORS.gold, margin: "2px 0 14px" }}>
          {over > 0 ? t.ffOver.replace("{n}", over) : t.ffFits}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 14 }}>
          {[300, 500, 800, 1000].map((v) => (
            <Chip key={v} label={v + " kcal"} active={budget === v} onClick={() => setBudget(v)} />
          ))}
        </div>

        <div onClick={() => leftKcal >= FF_MIN && setBudget(Math.min(FF_MAX, Math.round(leftKcal / 10) * 10))} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 14px", marginBottom: 10, cursor: leftKcal >= FF_MIN ? "pointer" : "default" }}>
          <div>
            <div style={{ ...small, fontSize: 11 }}>{t.ffLeftToday}</div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text, marginTop: 2 }}>{t.ffLeftGoal}</div>
          </div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 800, color: COLORS.text }}>{leftKcal} kcal</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 14px", marginBottom: 18 }}>
          <div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text }}>{t.ffProteinFirst}</div>
            <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{t.ffProteinFirstSub}</div>
          </div>
          <Switch checked={proteinFirst} onChange={setProteinFirst} />
        </div>

        <div data-missing-budget onClick={() => { setMenuFrom("budget"); setStep("menu"); }} style={{ textAlign: "center", fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer", marginBottom: 14 }}>＋ {t.ffMissing}</div>
        <button data-calc onClick={calc} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "15px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
          {t.ffCalc}
        </button>
      </div>
    );
  }

  // result
  if (!base) {
    if (itemsOf(chain, extra).length === 0) {
      return (
        <div style={{ padding: "0 20px 28px" }}>
          {dots(2)}
          {backLink(t.ffBackBudget, "budget")}
          <div data-empty-menu style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 14, lineHeight: 1.6, marginTop: 30 }}>{t.ffEmptyMine}</div>
          <button onClick={() => { setMenuFrom("budget"); setStep("menu"); }} style={{ width: "100%", marginTop: 16, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>{t.ffMissing}</button>
        </div>
      );
    }
    const small0 = smallestMeal(chain);
    return (
      <div style={{ padding: "0 20px 28px" }}>
        {dots(2)}
        {backLink(t.ffBackBudget, "budget")}
        <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 14, lineHeight: 1.6, marginTop: 30 }}>
          {t.ffNothing.replace("{n}", budget).replace("{m}", small0)}
        </div>
      </div>
    );
  }
  const pShare = tot.kcal > 0 ? Math.round(((tot.p * 4) / tot.kcal) * 100) : 0;
  const cShare = tot.kcal > 0 ? Math.round(((tot.c * 4) / tot.kcal) * 100) : 0;
  const fShare = tot.kcal > 0 ? Math.round(((tot.f * 9) / tot.kcal) * 100) : 0;
  const overBudget = tot.kcal > budget;
  const bar = (label, text, pct, color) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 7 }}>
      <span style={{ width: 96, fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 700, color }}>{label}</span>
      <div style={{ flex: 1, height: 7, borderRadius: 4, background: COLORS.raised, overflow: "hidden" }}>
        <div style={{ width: Math.min(100, pct) + "%", height: "100%", borderRadius: 4, background: color }} />
      </div>
      <span style={{ width: 86, textAlign: "right", fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, whiteSpace: "nowrap" }}>{text}</span>
    </div>
  );
  const afterK = Math.round(eatenKcal + tot.kcal);
  const afterP = Math.round(eatenProtein + tot.p);
  const groups = CAT_KEYS.map((k) => ({ k, items: itemsOf(chain, extra).filter((i) => i.cat === k) })).filter((g) => g.items.length);

  return (
    <div style={{ padding: "0 20px 28px" }}>
      {dots(2)}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div onClick={() => setStep("budget")} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
          <ChevronLeft size={14} /> {chain.name} · {budget} kcal
        </div>
        <div onClick={() => setOrderView((v) => !v)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 11px", borderRadius: 999, background: orderView ? COLORS.gold : COLORS.raised, color: orderView ? COLORS.bg : COLORS.dim, fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 600, cursor: "pointer" }}>
          {t.ffOrderView}
        </div>
      </div>

      {variants.length > 1 && (
        <div style={{ display: "flex", alignItems: "stretch", gap: 8, marginBottom: 10 }}>
          {variants.map((v, i) => (
            <div key={v.key} data-variant={i} onClick={() => { setVariantIdx(i); setEdited(null); setDone(false); }} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "7px 4px", borderRadius: 10, fontFamily: "var(--f-display)", fontSize: 11, fontWeight: 600, lineHeight: 1.25, cursor: "pointer", background: i === variantIdx ? COLORS.gold : COLORS.surface, color: i === variantIdx ? COLORS.bg : COLORS.dim, border: "1px solid " + (i === variantIdx ? COLORS.gold : COLORS.border) }}>
              {i + 1}/{variants.length} · {t[v.label]}
            </div>
          ))}
        </div>
      )}

      <Card style={{ padding: "16px 16px 12px", marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, letterSpacing: 0.8, color: COLORS.coral }}>{t[base.label]}</div>
        <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{t.ffFitsIn.replace("{n}", budget)}</div>
        <div style={{ textAlign: "center", margin: "10px 0 4px" }}>
          <span data-protein style={{ fontFamily: "var(--f-display)", fontSize: 52, fontWeight: 800, color: COLORS.coral, lineHeight: 1 }}>{Math.round(tot.p)}</span>
          <span style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 800, color: COLORS.coral }}> g</span>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 10.5, fontWeight: 700, letterSpacing: 1, color: COLORS.dim }}>{t.protein.toUpperCase()}</div>
          <div data-kcal style={{ ...small, marginTop: 4, color: overBudget ? COLORS.coral : COLORS.dim }}>{Math.round(tot.kcal)} {t.ffOf} {budget} kcal</div>
        </div>

        {orderView ? (
          <div style={{ marginTop: 10, borderTop: "1px solid " + COLORS.border, paddingTop: 10 }}>
            <div style={{ ...small, fontSize: 11.5, marginBottom: 8 }}>{t.ffOrderHint}</div>
            {lines.map((l) => (
              <div key={l.it.id} style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 700, color: COLORS.text, padding: "7px 0", borderBottom: "1px solid " + COLORS.border }}>
                {l.qty}× {nm(l.it)}
              </div>
            ))}
            <div style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 700, color: COLORS.text, padding: "7px 0" }}>1× {t.ffWater}</div>
          </div>
        ) : (
          <div style={{ marginTop: 8 }}>
            {lines.map((l) => (
              <div key={l.it.id} data-line={l.it.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: "1px solid " + COLORS.border }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <span onClick={() => changeQty(l.it.id, -1)} aria-label={t.delete} style={{ width: 24, height: 24, borderRadius: 7, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                    {l.qty === 1 ? <X size={12} color={COLORS.dim} /> : <Minus size={12} color={COLORS.text} />}
                  </span>
                  <span style={{ minWidth: 20, textAlign: "center", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text }}>{l.qty}×</span>
                  <span onClick={() => changeQty(l.it.id, 1)} aria-label="+" style={{ width: 24, height: 24, borderRadius: 7, background: COLORS.raised, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                    <Plus size={12} color={COLORS.text} />
                  </span>
                </div>
                <div style={{ flex: 1, minWidth: 0, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>{nm(l.it)}</div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: COLORS.text }}>{Math.round(l.it.kcal * l.qty)} kcal</div>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 11, fontWeight: 600, color: COLORS.coral }}>{ffR1(l.it.p * l.qty)} g {t.protein}</div>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 0", borderTop: "1px solid " + COLORS.border }}>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>{t.ffWater}</span>
              <span style={{ ...small, fontSize: 11.5 }}>{t.ffFreeDrink}</span>
            </div>
            <div onClick={() => setAdding((a) => !a)} data-add style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 0 4px", borderTop: "1px solid " + COLORS.border, color: COLORS.gold, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
              <Plus size={14} /> {t.ffAddItem}
            </div>
            <div data-missing onClick={() => { setMenuFrom("result"); setStep("menu"); }} style={{ textAlign: "center", padding: "6px 0 2px", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>＋ {t.ffMissing}</div>
            {adding && (
              <div style={{ marginTop: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: COLORS.raised, borderRadius: 10, padding: "8px 10px", marginBottom: 6 }}>
                  <Search size={14} color={COLORS.dim} />
                  <input data-add-search value={addQ} onChange={(e) => setAddQ(e.target.value)} placeholder={t.ffAddSearch} style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 13 }} />
                </div>
                {groups.map((g0) => {
                  const aq = addQ.trim().toLowerCase();
                  const found = aq ? g0.items.filter((it) => nm(it).toLowerCase().includes(aq)) : g0.items;
                  const hits = [...found.filter((it) => it.mine), ...found.filter((it) => !it.mine)]; // own items first
                  const g = { ...g0, items: aq || addAll ? hits : hits.slice(0, 6), more: !aq && !addAll ? Math.max(0, hits.length - 6) : 0 };
                  return g.items.length === 0 ? null : (
                  <div key={g.k} style={{ marginBottom: 8 }}>
                    <div style={{ ...small, fontSize: 13, fontWeight: 600, margin: "6px 0 4px" }}>{t["ffCat_" + g.k]}</div>
                    {g.items.map((it) => (
                      <div key={it.id} onClick={() => addItem(it)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: COLORS.raised, marginBottom: 5, cursor: "pointer" }}>
                        <span style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.text }}>{nm(it)}</span>
                        <span style={{ ...small, fontSize: 11.5, whiteSpace: "nowrap" }}>{it.kcal} kcal · {ffR1(it.p)} g P</span>
                      </div>
                    ))}
                    {g.more > 0 && <div data-add-more onClick={() => setAddAll(true)} style={{ textAlign: "center", padding: "4px 0", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.ffShowAll.replace("{n}", g.more)}</div>}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Card>

      <Card style={{ padding: "14px 16px 10px", marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, letterSpacing: 0.8, color: COLORS.dim, marginBottom: 10 }}>{t.ffSum}</div>
        {bar("kcal", Math.round(tot.kcal) + " / " + budget, (tot.kcal / budget) * 100, overBudget ? COLORS.coral : COLORS.gold)}
        {bar(t.protein, Math.round(tot.p) + " g · " + pShare + " %", pShare, COLORS.teal)}
        {bar(t.carbs, Math.round(tot.c) + " g · " + cShare + " %", cShare, COLORS.gold)}
        {bar(t.fat, Math.round(tot.f) + " g · " + fShare + " %", fShare, COLORS.coral)}
        <div style={{ ...small, fontSize: 11.5, marginTop: 8, paddingTop: 8, borderTop: "1px solid " + COLORS.border }}>
          {t.ffAfter}: {afterK}{goalKcal ? " " + t.ffOf + " " + goalKcal : ""} kcal · {afterP}{proteinTarget ? " " + t.ffOf + " " + proteinTarget : ""} g {t.protein}
        </div>
      </Card>

      <div style={{ display: "flex", alignItems: "center", gap: 8, overflowX: "auto", marginBottom: 10 }}>
        <span style={{ ...small, fontSize: 11.5, whiteSpace: "nowrap" }}>{t.ffLogTo}</span>
        {slots.map((sl) => (
          <Chip key={sl.key} label={sl.label} active={slot === sl.key} onClick={() => setSlot(sl.key)} />
        ))}
      </div>
      <button data-log disabled={!lines.length} onClick={log} style={{ width: "100%", background: done ? COLORS.raised : COLORS.gold, color: done ? COLORS.gold : COLORS.bg, border: "none", borderRadius: 14, padding: "15px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer", opacity: lines.length ? 1 : 0.5 }}>
        {done ? "✓ " + t.ffLogged : t.ffLog + " · " + Math.round(tot.kcal) + " kcal"}
      </button>
      <div style={{ ...small, fontSize: 11, lineHeight: 1.5, marginTop: 14 }}>{t.ffDisclaimer}</div>
    </div>
  );
}

/* ---------------- Recipes ---------------- */

// ---------- Pantry ("Speisekammer"): folders with the foods you buy again and again ----------
const PANTRY_EMOJIS = ["🥣", "🍝", "🥩", "🥦", "🍎", "🥛", "🍫", "🥜", "🧀", "🍞", "🥚", "🧂"];
const PANTRY_SUGGEST = { de: ["Frühstück", "Carbs", "Protein", "Snacks", "Gemüse"], en: ["Breakfast", "Carbs", "Protein", "Snacks", "Veggies"] };
const newPantryId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pantryEmojiFor = (name) => {
  const n = String(name || "").toLowerCase();
  if (/früh|break/.test(n)) return "🥣";
  if (/carb|nudel|reis|pasta|brot|bread/.test(n)) return "🍝";
  if (/gemüse|veg|salat|obst|fruit|frucht|beere/.test(n)) return "🥦";
  if (/prot|fleisch|meat|fisch|fish|\bei(er)?\b|\beggs?\b/.test(n)) return "🥩";
  if (/snack|süß|sweet|riegel|\bbar\b/.test(n)) return "🍫";
  if (/milch|joghurt|dairy|käse|cheese|quark/.test(n)) return "🥛";
  return "🥫";
};
const mealKeyForNow = () => {
  const h = new Date().getHours();
  return h < 10 ? "breakfast" : h < 15 ? "lunch" : h < 17 ? "snacks" : "dinner";
};
const pantryStep = (g) => (g < 30 ? 5 : 10);
// a pantry item at a given amount, in the shape the diary expects
const pantryFood = (it, grams) => ({ name: it.name, ...scale(it.per100, grams), grams, unit: it.unit === "ml" ? "ml" : "g" });

// Small chooser used after picking a food (search / barcode): which folder should it go to?
function PantryPicker({ t, lang, pantry, onSave }) {
  const [name, setName] = useState("");
  const ok = name.trim().length > 0;
  return (
    <div style={{ marginTop: 10, padding: 12, background: COLORS.raised, borderRadius: 12 }}>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 8 }}>{t.pantryChooseFolder}</div>
      {pantry.length > 0 ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {pantry.map((f) => (
            <Chip key={f.id} label={f.emoji + " " + f.name} onClick={() => onSave(f.id, null)} />
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {(PANTRY_SUGGEST[lang] || PANTRY_SUGGEST.en).map((s) => (
            <Chip key={s} label={pantryEmojiFor(s) + " " + s} onClick={() => onSave(null, s)} />
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && ok) onSave(null, name.trim()); }} placeholder={t.pantryNewFolder} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
        <button disabled={!ok} onClick={() => onSave(null, name.trim())} aria-label={t.pantryCreate} style={{ background: ok ? COLORS.gold : COLORS.surface, color: ok ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 10, padding: "0 14px", cursor: "pointer", display: "flex", alignItems: "center" }}>
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

function PantryScreen({ t, lang, pantry, initialSlot, openId, onAddTo, onCreateFolder, onRenameFolder, onDeleteFolder, onDeleteItem, onAddFoods, onShare }) {
  const [slot, setSlot] = useState(initialSlot);
  const [open, setOpen] = useState(openId || (pantry[0] ? pantry[0].id : null));
  const [amounts, setAmounts] = useState({});
  const [toast, setToast] = useState(null);
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(null);
  const [renaming, setRenaming] = useState(null); // { id, name }
  const [sure, setSure] = useState(null); // folder id waiting for the second tap
  const slots = [
    { key: "breakfast", label: t.breakfast },
    { key: "lunch", label: t.lunch },
    { key: "dinner", label: t.dinner },
    { key: "snacks", label: t.snacks },
  ];
  const amountOf = (it) => (amounts[it.id] != null ? amounts[it.id] : it.grams);
  const setAmount = (it, g) => setAmounts((a) => ({ ...a, [it.id]: Math.max(0, Math.min(5000, Math.round(g))) }));
  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1500);
  };
  const addItem = (f, it) => {
    const g = amountOf(it);
    if (!(g > 0)) return false;
    onAddTo(slot, pantryFood(it, g), f.id, it.id, g);
    return true;
  };
  const addAll = (f) => {
    const n = f.items.filter((it) => addItem(f, it)).length;
    if (n) flash(f.emoji + " " + f.name + " (" + n + ")");
  };
  const create = (nm) => {
    const clean = String(nm).trim();
    if (!clean) return;
    const id = newPantryId();
    onCreateFolder(id, clean, emoji || pantryEmojiFor(clean));
    setOpen(id);
    setName("");
    setEmoji(null);
  };
  const suggestions = (PANTRY_SUGGEST[lang] || PANTRY_SUGGEST.en).filter((s) => !pantry.some((f) => f.name.toLowerCase() === s.toLowerCase()));
  const kcalOf = (f) => f.items.reduce((s, it) => s + pantryFood(it, amountOf(it)).kcal, 0);
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const box = { width: 32, height: 32, borderRadius: 9, background: COLORS.raised, border: "1px solid " + COLORS.border, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 };

  return (
    <div style={{ padding: "0 20px 28px", position: "relative" }}>
      <div style={{ ...small, marginBottom: 12, lineHeight: 1.5 }}>{t.pantryIntro}</div>

      <div style={{ display: "flex", gap: 8, marginBottom: 6, overflowX: "auto" }}>
        {slots.map((sl) => (
          <Chip key={sl.key} label={sl.label} active={slot === sl.key} onClick={() => setSlot(sl.key)} />
        ))}
      </div>
      <div style={{ ...small, fontSize: 11.5, marginBottom: 14 }}>{t.pantryAddTo}</div>

      {pantry.length > 0 && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
          <span onClick={() => { setEdit((e) => !e); setSure(null); setRenaming(null); }} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
            {edit ? t.pantryDone : t.pantryEdit}
          </span>
        </div>
      )}

      {pantry.map((f) => {
        const isOpen = open === f.id;
        return (
          <Card key={f.id} style={{ padding: 0, marginBottom: 12, overflow: "hidden" }}>
            <div onClick={() => setOpen(isOpen ? null : f.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", cursor: "pointer" }}>
              <span style={{ fontSize: 26, lineHeight: 1 }}>{f.emoji}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                {renaming && renaming.id === f.id ? (
                  <input
                    autoFocus
                    value={renaming.name}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenaming({ id: f.id, name: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") { if (renaming.name.trim()) onRenameFolder(f.id, renaming.name.trim()); setRenaming(null); } }}
                    onBlur={() => { if (renaming && renaming.name.trim()) onRenameFolder(f.id, renaming.name.trim()); setRenaming(null); }}
                    style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }}
                  />
                ) : (
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{f.name}</div>
                )}
                <div style={{ ...small, fontSize: 12, marginTop: 2 }}>
                  {f.items.length} {f.items.length === 1 ? t.pantryItemOne : t.pantryItemMany}
                  {f.items.length > 0 ? " · " + kcalOf(f) + " kcal" : ""}
                </div>
              </div>
              <ChevronDown size={18} color={COLORS.dim} style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }} />
            </div>

            {isOpen && (
              <div style={{ borderTop: "1px solid " + COLORS.border, padding: "6px 12px 14px" }}>
                {f.items.length === 0 ? (
                  <div style={{ ...small, padding: "12px 4px" }}>{t.pantryEmpty}</div>
                ) : (
                  f.items.map((it, i) => {
                    const g = amountOf(it);
                    const unit = it.unit === "ml" ? "ml" : "g";
                    return (
                      <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 4px", borderBottom: i < f.items.length - 1 ? "1px solid " + COLORS.border : "none" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</div>
                          <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{pantryFood(it, g).kcal} kcal</div>
                        </div>
                        {edit ? (
                          <div onClick={() => onDeleteItem(f.id, it.id)} style={{ ...box, background: "transparent", border: "none" }} aria-label={t.delete || "Delete"}>
                            <Trash2 size={17} color={COLORS.coral} />
                          </div>
                        ) : (
                          <>
                            <div onClick={() => setAmount(it, g - pantryStep(g))} style={box}>
                              <Minus size={13} color={COLORS.text} />
                            </div>
                            <input type="text" inputMode="decimal" value={g || ""} onChange={(e) => setAmount(it, gramsIn(e.target.value))} style={{ ...numInputStyle, width: 58, textAlign: "center", fontWeight: 700, padding: "7px 4px" }} />
                            <span style={{ ...small, width: 14 }}>{unit}</span>
                            <div onClick={() => setAmount(it, g + pantryStep(g))} style={box}>
                              <Plus size={13} color={COLORS.text} />
                            </div>
                            <div onClick={() => { if (addItem(f, it)) flash(it.name); }} aria-label={t.addItem} style={{ ...box, width: 36, height: 36, background: COLORS.gold, border: "none", opacity: g > 0 ? 1 : 0.4 }}>
                              <Check size={17} color={COLORS.bg} />
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}

                {!edit && f.items.length > 1 && (
                  <button onClick={() => addAll(f)} style={{ width: "100%", marginTop: 12, background: COLORS.goldSoft, color: COLORS.gold, border: "1px solid " + COLORS.gold, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
                    {t.pantryAddAll} · {kcalOf(f)} kcal
                  </button>
                )}

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 14 }}>
                  <span onClick={() => onAddFoods(f.id)} style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.pantryAddFoods}</span>
                  {!edit && f.items.length > 0 && (
                    <span onClick={() => onShare({ t: "pantry", f: { name: f.name, emoji: f.emoji, items: f.items.map((it) => ({ n: it.name, p: it.per100, u: it.unit, g: it.grams })) } }, t.shareTypePantry)} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, cursor: "pointer" }}>
                      <Share2 size={13} /> {t.shareButton}
                    </span>
                  )}
                  {edit && (
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <span onClick={() => setRenaming({ id: f.id, name: f.name })} style={{ display: "flex", alignItems: "center", gap: 4, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, cursor: "pointer" }}>
                        <Pencil size={13} /> {t.pantryRename}
                      </span>
                      <span
                        onClick={() => {
                          if (sure === f.id) {
                            onDeleteFolder(f.id);
                            setSure(null);
                          } else {
                            setSure(f.id);
                            setTimeout(() => setSure((s) => (s === f.id ? null : s)), 3000);
                          }
                        }}
                        style={{ display: "flex", alignItems: "center", gap: 4, fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: sure === f.id ? 700 : 400, color: COLORS.coral, cursor: "pointer" }}
                      >
                        <Trash2 size={13} /> {sure === f.id ? t.pantryDeleteSure : t.pantryDeleteFolder}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        );
      })}

      <Card style={{ marginTop: pantry.length ? 4 : 0 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>{t.pantryNewFolder}</div>
        {suggestions.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            {suggestions.map((s) => (
              <Chip key={s} label={pantryEmojiFor(s) + " " + s} onClick={() => create(s)} />
            ))}
          </div>
        )}
        <div style={{ display: "flex", gap: 6, overflowX: "auto", marginBottom: 10 }}>
          {PANTRY_EMOJIS.map((e) => (
            <div key={e} onClick={() => setEmoji(emoji === e ? null : e)} style={{ width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, cursor: "pointer", flexShrink: 0, background: (emoji || pantryEmojiFor(name)) === e ? COLORS.goldSoft : COLORS.raised, border: "1px solid " + ((emoji || pantryEmojiFor(name)) === e ? COLORS.gold : COLORS.border) }}>{e}</div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") create(name); }} placeholder={t.pantryFolderName} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
          <button disabled={!name.trim()} onClick={() => create(name)} style={{ background: name.trim() ? COLORS.gold : COLORS.raised, color: name.trim() ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 10, padding: "0 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            {t.pantryCreate}
          </button>
        </div>
      </Card>

      {toast && (
        <div style={{ position: "fixed", left: 20, right: 20, bottom: 90, maxWidth: 350, margin: "0 auto", background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)", zIndex: 50 }}>
          <Check size={15} /> {toast}. {t.addedToast}
        </div>
      )}
    </div>
  );
}

function MyMealsScreen({ t, myMeals, onSave, onDelete, onAddTo, initialSlot = "snacks" }) {
  const [slot, setSlot] = useState(initialSlot);
  const [toast, setToast] = useState(null);
  const slots = [
    { key: "breakfast", label: t.breakfast },
    { key: "lunch", label: t.lunch },
    { key: "dinner", label: t.dinner },
    { key: "snacks", label: t.snacks },
  ];
  const [f, setF] = useState({ name: "", kcal: "", protein: "", carbs: "", fat: "" });
  const num = (v) => Math.max(0, Math.round(parseFloat(String(v).replace(",", ".")) || 0));
  const save = () => {
    if (!f.name.trim() || !(num(f.kcal) > 0)) return;
    onSave({ name: f.name.trim(), kcal: num(f.kcal), protein: num(f.protein), carbs: num(f.carbs), fat: num(f.fat) });
    setF({ name: "", kcal: "", protein: "", carbs: "", fat: "" });
  };
  const field = (k, label) => (
    <input type="text" inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={label} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
  );
  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, marginBottom: 12 }}>{t.myMealsHint}</div>
      <Card style={{ marginBottom: 16 }}>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t.myMealName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8 }} />
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          {field("kcal", "kcal")}
          {field("protein", t.protein + " g")}
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          {field("carbs", t.carbs + " g")}
          {field("fat", t.fat + " g")}
        </div>
        <button onClick={save} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
          {t.myMealSave}
        </button>
      </Card>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 8 }}>{t.myMealsPick}</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, overflowX: "auto" }}>
        {slots.map((sl) => (
          <Chip key={sl.key} label={sl.label} active={slot === sl.key} onClick={() => setSlot(sl.key)} />
        ))}
      </div>
      <Card style={{ padding: 4 }}>
        {myMeals.length === 0 ? (
          <div style={{ padding: 12, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.myMealsEmpty}</div>
        ) : (
          myMeals.map((m, i) => (
            <div
              key={m.id}
              onClick={() => {
                onAddTo(slot, { name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat });
                setToast(m.name);
                setTimeout(() => setToast(null), 1400);
              }}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderBottom: i < myMeals.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}
            >
              <div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{m.name}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
                  {m.kcal} kcal · {m.protein}g P · {m.carbs}g C · {m.fat}g F
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Plus size={15} color={COLORS.gold} />
                </div>
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(m.id);
                  }}
                  style={{ cursor: "pointer", padding: 6 }}
                >
                  <Trash2 size={16} color={COLORS.dim} />
                </div>
              </div>
            </div>
          ))
        )}
      </Card>
      {toast && (
        <div style={{ position: "fixed", left: 20, right: 20, bottom: 90, background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)", zIndex: 50 }}>
          <Check size={15} /> {toast}. {t.addedToast}
        </div>
      )}
    </div>
  );
}

function CheatScreen({ t, cheats, onAdd, onDelete, onUpdate = () => {}, premium = false, onUpsell = () => {}, weightKg = 0, proteinTarget = 0 }) {
  const [type, setType] = useState("meal");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const todayMs = new Date(new Date().toLocaleDateString("sv") + "T00:00").getTime();
  const rows = cheats
    .map((c) => ({ ...c, diff: Math.round((new Date(c.date + "T00:00").getTime() - todayMs) / 86400000) }))
    .sort((a, b) => (a.diff >= 0 && b.diff >= 0 ? a.diff - b.diff : b.diff - a.diff));
  const upcoming = rows.filter((r) => r.diff >= 0);
  const past = rows.filter((r) => r.diff < 0).slice(0, 5);
  const label = (r) => (r.diff === 0 ? t.cheatToday : r.diff === 1 ? t.cheatTomorrow : t.cheatIn + " " + r.diff + " " + t.cheatDays);
  const add = () => {
    if (!date) return;
    onAdd({ id: Date.now(), type, date, note: note.trim() });
    setDate("");
    setNote("");
  };
  const row = (r, dim) => (
    <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderBottom: "1px solid " + COLORS.border, opacity: dim ? 0.55 : 1 }}>
      <div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>
          {r.type === "day" ? t.cheatDay : t.cheatMeal}
          {r.note ? <span style={{ color: COLORS.dim }}> · {r.note}</span> : null}
        </div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
          {new Date(r.date + "T00:00").toLocaleDateString()} · {dim ? t.cheatPast : label(r)}
        </div>
      </div>
      <div onClick={() => onDelete(r.id)} style={{ cursor: "pointer", padding: 6 }}>
        <Trash2 size={16} color={COLORS.dim} />
      </div>
    </div>
  );
  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, marginBottom: 12 }}>{t.cheatTip}</div>
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <Chip label={t.cheatMeal} active={type === "meal"} onClick={() => setType("meal")} />
          <Chip label={t.cheatDay} active={type === "day"} onClick={() => setType("day")} />
        </div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6 }}>{t.dateLabel}</div>
        <input
          type="date"
          value={date}
          min={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setDate(e.target.value)}
          style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 14, colorScheme: "dark" }}
        />
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 6 }}>{t.cheatNote}</div>
        <input value={note} onChange={(e) => setNote(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 14 }} />
        <button onClick={add} disabled={!date} style={{ width: "100%", opacity: date ? 1 : 0.5, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: date ? "pointer" : "default" }}>
          {t.cheatAdd}
        </button>
      </Card>
      {(upcoming.length > 0 || past.length > 0) && (
        <Card style={{ padding: 0 }}>
          {upcoming.map((r) => row(r, false))}
          {past.map((r) => row(r, true))}
        </Card>
      )}

      {/* Premium: intelligenter Kalorien-Ausgleich für den nächsten geplanten Cheat-Day */}
      {!premium ? (
        <div style={{ marginTop: 16 }}>
          <PremiumLock t={t} label={t.cheatPlanTitle} onUpsell={onUpsell} />
        </div>
      ) : (
        (() => {
          const nextDay = upcoming.find((r) => r.type === "day");
          if (!nextDay)
            return <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 16, lineHeight: 1.45 }}>{t.cheatNoDay}</div>;
          const extra = nextDay.extra || 800;
          const comp = Math.round(extra / 6 / 10) * 10; // auf 6 Tage rund um den Cheat verteilt
          const compSteps = weightKg > 0 ? Math.round(extra / 2 / (0.00057 * weightKg) / 500) * 500 : 10000;
          return (
            <Card data-cheat-plan style={{ marginTop: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <Star size={15} color={COLORS.gold} />
                <span style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text }}>{t.cheatPlanTitle}</span>
              </div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 10 }}>
                {new Date(nextDay.date + "T00:00").toLocaleDateString()}
              </div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 7 }}>{t.cheatExtra}</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                {[500, 800, 1200].map((v) => (
                  <Chip key={v} label={"+" + v} active={extra === v} onClick={() => onUpdate(nextDay.id, { extra: v })} />
                ))}
              </div>
              <div style={{ background: COLORS.goldSoft, borderRadius: 12, padding: "10px 12px", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text, marginBottom: 12 }}>
                {t.cheatComp.replace("{a}", comp)}
              </div>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 7 }}>{t.cheatTipsTitle}</div>
              {[t.cheatTip1.replace("{p}", proteinTarget > 0 ? Math.round(proteinTarget) : 150), t.cheatTip2.replace("{s}", numFmt(compSteps)), t.cheatTip3].map((tip, i) => (
                <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: i < 2 ? 6 : 0 }}>
                  <span style={{ color: COLORS.gold, fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 12.5 }}>•</span>
                  <span style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.text, lineHeight: 1.45 }}>{tip}</span>
                </div>
              ))}
            </Card>
          );
        })()
      )}
    </div>
  );
}

function RecipesScreen({ t, lang, onAdd, onDone, customRecipes = [], onSaveRecipe, onDeleteRecipe, initialImport = null, onShare, onAiGate = () => true }) {
  const { code: cc } = useCountry();
  const [cat, setCat] = useState("all");
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState(null);
  const [mode, setMode] = useState(initialImport ? "form" : "list"); // list | form
  // recipe from a link or pasted text (Instagram / TikTok caption, recipe website)
  const [impText, setImpText] = useState(initialImport || "");
  const [impBusy, setImpBusy] = useState(false);
  const [impError, setImpError] = useState(null);
  const [impInfo, setImpInfo] = useState(null);
  const emptyForm = { name: "", category: "lunch", kcal: "", protein: "", carbs: "", fat: "", ingredients: "", image: "" };
  const ownPhotoRef = useRef(null);
  const [form, setForm] = useState(emptyForm);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState(null);

  const categories = [
    { key: "all", label: t.foodCatAll },
    { key: "mine", label: t.recipesMine },
    { key: "breakfast", label: t.breakfast },
    { key: "lunch", label: t.lunch },
    { key: "dinner", label: t.dinner },
    { key: "snacks", label: t.snacks },
  ];

  const allRecipes = [...customRecipes, ...RECIPES];
  const results = allRecipes.filter((r) => cat === "all" || (cat === "mine" ? r.custom : r.category === cat));

  const confirmAdd = () => {
    const name = lang === "de" ? selected.nameDe : selected.name;
    onAdd({ name, kcal: selected.kcal, protein: selected.protein, carbs: selected.carbs, fat: selected.fat });
    setToast(name);
    setSelected(null);
    setTimeout(() => setToast(null), 1400);
  };

  const num = (v) => Math.max(0, Math.round(parseFloat(String(v).replace(",", ".")) || 0));

  const [aiLast, setAiLast] = useState(null); // the last AI recipe, so it can be reported
  const [aiChoices, setAiChoices] = useState([]); // mehrere KI-Vorschläge zur Auswahl
  const [aiChoiceIdx, setAiChoiceIdx] = useState(0);
  const applyAiChoice = (r, idx) => {
    setAiChoiceIdx(idx);
    setForm({ name: r.name, category: r.category, kcal: String(r.kcal), protein: String(r.protein), carbs: String(r.carbs), fat: String(r.fat), ingredients: r.ingredients.join("\n"), image: "" });
    setAiLast(r.name + "\n" + r.ingredients.join("\n") + "\n" + r.kcal + " kcal");
  };
  const generate = async () => {
    const wish = aiPrompt.trim();
    if (!wish || aiBusy) return;
    if (!onAiGate()) return; // Gratis-Kontingent verbraucht -> Upsell-Dialog statt Anfrage
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await fetch(API_BASE + "/api/recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeadersGlobal() },
        body: JSON.stringify({ prompt: wish, lang, country: cc || undefined }),
      });
      if (res.status === 429 && (await aiQuotaStop(res))) setAiError(null);
      else if (res.status === 503) setAiError(t.assistantNotConfigured);
      else if (!res.ok) setAiError(t.assistantError);
      else {
        const r = await res.json();
        const list = Array.isArray(r.recipes) && r.recipes.length ? r.recipes : [r];
        setAiChoices(list);
        applyAiChoice(list[0], 0);
      }
    } catch {
      setAiError(t.serverError);
    } finally {
      setAiBusy(false);
    }
  };

  const importRecipe = async (override) => {
    const input = String(override != null ? override : impText).trim();
    if (!input || impBusy) return;
    setImpBusy(true);
    setImpError(null);
    setImpInfo(null);
    try {
      const res = await fetch(API_BASE + "/api/recipe-import", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeadersGlobal() },
        body: JSON.stringify({ input, lang }),
      });
      if (res.status === 503) setImpError(t.assistantNotConfigured);
      else if (res.status === 429 && (await aiQuotaStop(res))) setImpError(null);
      else if (res.status === 429) setImpError(t.importTooMany);
      else if (res.status === 422) {
        const j = await res.json().catch(() => ({}));
        setImpError(j.error === "unreadable" ? t.importUnreadable : t.importNoRecipe);
      } else if (!res.ok) setImpError(t.assistantError);
      else {
        const r = await res.json();
        setForm({ name: r.name, category: r.category, kcal: String(r.kcal), protein: String(r.protein), carbs: String(r.carbs), fat: String(r.fat), ingredients: r.ingredients.join("\n"), image: "" });
        setImpInfo({ servings: r.servings, estimated: r.estimated });
      }
    } catch {
      setImpError(t.serverError);
    } finally {
      setImpBusy(false);
    }
  };
  useEffect(() => {
    if (initialImport) importRecipe(initialImport);
  }, []);

  const saveForm = () => {
    const ingredients = form.ingredients.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!form.name.trim() || ingredients.length === 0) return;
    onSaveRecipe({
      key: "c" + Date.now(),
      name: form.name.trim(),
      nameDe: form.name.trim(),
      category: form.category,
      kcal: num(form.kcal),
      protein: num(form.protein),
      carbs: num(form.carbs),
      fat: num(form.fat),
      ingredients,
      ingredientsDe: ingredients,
      image: form.image || "",
      custom: true,
    });
    setForm(emptyForm);
    setAiPrompt("");
    setMode("list");
    setCat("mine");
  };

  const smallInput = (k, label) => (
    <input type="text" inputMode="decimal" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={label} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
  );

  return (
    <div style={{ padding: "0 20px 24px", position: "relative" }}>
      {mode === "form" && !selected ? (
        <>
          <Card style={{ marginBottom: 14 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 4 }}>{t.importTitle}</div>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 8, lineHeight: 1.45 }}>{t.importHint}</div>
            <textarea value={impText} onChange={(e) => setImpText(e.target.value)} placeholder={t.importPlaceholder} rows={3} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: 10, fontFamily: "var(--f-text)" }} />
            <button onClick={() => importRecipe()} disabled={impBusy || !impText.trim()} style={{ width: "100%", background: impBusy || !impText.trim() ? COLORS.raised : COLORS.gold, color: impBusy || !impText.trim() ? COLORS.dim : COLORS.bg, border: "none", borderRadius: 12, padding: "11px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: impBusy ? "default" : "pointer" }}>
              {impBusy ? t.importBusy : t.importGo}
            </button>
            {impError && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, marginTop: 8, lineHeight: 1.45 }}>{impError}</div>}
            {impInfo && (
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 8, lineHeight: 1.45 }}>
                ✓ {t.importFound}: {form.name} · {impInfo.servings} {t.importPortions} · {impInfo.estimated ? t.importEstimated : t.importFromSource}
              </div>
            )}
            {impInfo && <ReportAi key={form.name} t={t} lang={lang} kind="recipe" content={form.name + "\n" + form.ingredients + "\n" + form.kcal + " kcal"} />}
          </Card>

          <Card style={{ marginBottom: 14 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 8 }}>{t.recipeCreateAi}</div>
            <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder={t.recipeAiPrompt} rows={2} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: 10, fontFamily: "var(--f-text)" }} />
            <button onClick={generate} disabled={aiBusy || !aiPrompt.trim()} style={{ width: "100%", background: aiBusy || !aiPrompt.trim() ? COLORS.raised : COLORS.gold, color: aiBusy || !aiPrompt.trim() ? COLORS.dim : COLORS.bg, border: "none", borderRadius: 12, padding: "11px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: aiBusy ? "default" : "pointer" }}>
              {aiBusy ? t.recipeAiBusy : t.recipeAiGo}
            </button>
            {aiError && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, marginTop: 8 }}>{aiError}</div>}
            {/* Mehrere Vorschläge: antippen füllt das Formular mit dem jeweiligen Rezept */}
            {aiChoices.length > 1 && (
              <div data-ai-choices style={{ display: "flex", gap: 8, marginTop: 10, overflowX: "auto", paddingBottom: 2 }}>
                {aiChoices.map((c, i) => (
                  <div key={i} onClick={() => applyAiChoice(c, i)} style={{ flexShrink: 0, maxWidth: 170, padding: "9px 12px", borderRadius: 12, cursor: "pointer", background: aiChoiceIdx === i ? COLORS.goldSoft : COLORS.raised, border: `1.5px solid ${aiChoiceIdx === i ? COLORS.gold : COLORS.border}` }}>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</div>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 10.5, color: COLORS.dim, marginTop: 2 }}>{c.kcal} kcal · P {c.protein} g</div>
                  </div>
                ))}
              </div>
            )}
            {aiLast && <ReportAi key={aiLast} t={t} lang={lang} kind="recipe" content={aiLast} />}
          </Card>

          <Card>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t.recipeFormName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8 }} />
            <div style={{ display: "flex", gap: 8, marginBottom: 8, overflowX: "auto" }}>
              {categories.filter((c) => c.key !== "all" && c.key !== "mine").map((c) => (
                <Chip key={c.key} label={c.label} active={form.category === c.key} onClick={() => setForm({ ...form, category: c.key })} />
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              {smallInput("kcal", "kcal")}
              {smallInput("protein", t.protein + " g")}
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              {smallInput("carbs", t.carbs + " g")}
              {smallInput("fat", t.fat + " g")}
            </div>
            <input ref={ownPhotoRef} type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => {
              const f = e.target.files && e.target.files[0];
              e.target.value = "";
              if (f) setForm({ ...form, image: await downscaleImage(f, 640) });
            }} />
            {form.image && (
              <div style={{ marginBottom: 10 }}>
                <img src={form.image} alt="" style={{ width: "100%", height: 180, objectFit: "cover", objectPosition: "center top", borderRadius: 12, display: "block", background: COLORS.raised }} />
              </div>
            )}
            <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
              <Chip label={t.recipeImageOwn} active={false} onClick={() => ownPhotoRef.current && ownPhotoRef.current.click()} />
              {form.image && <Chip label={t.recipeImageRemove} active={false} onClick={() => setForm({ ...form, image: "" })} />}
            </div>
            <textarea value={form.ingredients} onChange={(e) => setForm({ ...form, ingredients: e.target.value })} placeholder={t.recipeIngredientsHint} rows={5} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: 10, fontFamily: "var(--f-text)" }} />
            <button onClick={saveForm} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              {t.recipeSave}
            </button>
            {num(form.kcal) > 0 && (
              <button
                onClick={() => {
                  const nm = form.name.trim() || t.quickAddDefault;
                  onAdd({ name: nm, kcal: num(form.kcal), protein: num(form.protein), carbs: num(form.carbs), fat: num(form.fat) });
                  setToast(nm);
                  setTimeout(() => setToast(null), 1400);
                }}
                style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 16px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}
              >
                {t.recipeLogNow}
              </button>
            )}
            <div onClick={() => setMode("list")} style={{ textAlign: "center", marginTop: 12, fontFamily: "var(--f-display)", fontSize: 13, color: COLORS.dim, cursor: "pointer" }}>{t.recipeCancel}</div>
          </Card>
        </>
      ) : !selected ? (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <button onClick={() => setMode("form")} style={{ flex: 1, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, color: COLORS.gold, borderRadius: 12, padding: "10px 8px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
              {t.recipeCreateAi}
            </button>
            <button onClick={() => setMode("form")} style={{ flex: 1, background: COLORS.raised, border: "1px solid " + COLORS.border, color: COLORS.gold, borderRadius: 12, padding: "10px 8px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
              + {t.recipeCreateOwn}
            </button>
          </div>
          <button onClick={() => setMode("form")} style={{ width: "100%", marginBottom: 14, background: COLORS.surface, border: "1px solid " + COLORS.border, color: COLORS.text, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
            {t.importTitle}
          </button>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, overflowX: "auto", paddingBottom: 2 }}>
            {categories.map((c) => (
              <Chip key={c.key} label={c.label} active={cat === c.key} onClick={() => setCat(c.key)} />
            ))}
          </div>
          <Card style={{ padding: 4, maxHeight: 480, overflowY: "auto" }}>
            {results.length === 0 && <div style={{ padding: 12, fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.noResults}</div>}
            {results.map((r, i) => (
              <div
                key={r.key}
                onClick={() => setSelected(r)}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderBottom: i < results.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}
              >
                {r.image && <img src={r.image} alt="" loading="lazy" style={{ width: 46, height: 46, borderRadius: 10, objectFit: "cover", objectPosition: "left top", marginRight: 12, flexShrink: 0, background: COLORS.raised }} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{r.custom ? "★ " : ""}{lang === "de" ? r.nameDe : r.name}</div>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>
                    {r.kcal} kcal {t.perServing}
                  </div>
                </div>
                <div style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Plus size={15} color={COLORS.gold} />
                </div>
              </div>
            ))}
          </Card>
        </>
      ) : (
        <>
        <Card>
          {selected.image && (
            <div style={{ marginBottom: 14 }}>
              <img src={selected.image} alt="" style={{ width: "100%", height: 200, objectFit: "cover", objectPosition: "center top", borderRadius: 14, display: "block", background: COLORS.raised }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 17, fontWeight: 700, color: COLORS.text }}>{lang === "de" ? selected.nameDe : selected.name}</div>
            <div onClick={() => setSelected(null)} style={{ cursor: "pointer" }}>
              <X size={18} color={COLORS.dim} />
            </div>
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginBottom: 20 }}>
            {selected.kcal} kcal {t.perServing}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 22 }}>
            {[
              { label: "kcal", val: selected.kcal, color: COLORS.text },
              { label: t.protein, val: selected.protein + "g", color: COLORS.teal },
              { label: t.carbs, val: selected.carbs + "g", color: COLORS.gold },
              { label: t.fat, val: selected.fat + "g", color: COLORS.coral },
            ].map((s, i) => (
              <div key={i} style={{ background: COLORS.raised, borderRadius: 12, padding: "10px 4px", textAlign: "center" }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: s.color }}>{s.val}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 10, color: COLORS.dim, marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 10 }}>{t.ingredients}</div>
          <div style={{ marginBottom: 22 }}>
            {(lang === "de" ? selected.ingredientsDe : selected.ingredients).map((ing, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>
                <div style={{ width: 5, height: 5, borderRadius: "50%", background: COLORS.gold, flexShrink: 0 }} />
                {ing}
              </div>
            ))}
          </div>

          <button onClick={confirmAdd} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
            {t.logRecipe}
          </button>
          <button
            onClick={() => {
              const ing = (lang === "de" ? selected.ingredientsDe : selected.ingredients) || [];
              onShare({ t: "recipe", r: { name: lang === "de" ? selected.nameDe : selected.name, category: selected.category, kcal: selected.kcal, protein: selected.protein, carbs: selected.carbs, fat: selected.fat, i: ing } }, t.shareTypeRecipe);
            }}
            style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 18px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}
          >
            {t.shareRecipeBtn}
          </button>
          {selected.custom && (
            <div
              onClick={() => {
                onDeleteRecipe(selected.key);
                setSelected(null);
              }}
              style={{ textAlign: "center", marginTop: 14, fontFamily: "var(--f-display)", fontSize: 13, color: COLORS.coral, cursor: "pointer" }}
            >
              {t.recipeDelete}
            </div>
          )}
        </Card>
        <Card style={{ marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <MessageCircle size={16} color={COLORS.gold} />
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text }}>{t.recipeAskTitle}</span>
          </div>
          <AssistantChat
            key={selected.key}
            t={t}
            lang={lang}
            minHeight={180}
            hello={t.recipeAskHello}
            context={"Recipe: " + selected.name + ". Ingredients: " + selected.ingredients.join(", ") + ". Per serving: " + selected.kcal + " kcal, " + selected.protein + " g protein, " + selected.carbs + " g carbs, " + selected.fat + " g fat."}
          />
        </Card>
        </>
      )}

      {toast && (
        <div style={{ position: "absolute", left: 20, right: 20, bottom: 14, background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)" }}>
          <Check size={15} /> {toast}. {t.addedToast}
        </div>
      )}
    </div>
  );
}

/* ---------------- Exercise library */
// ---------- Exercise demo: start / end pictures that flip back and forth, plus the steps ----------
// Pictures and English instructions come from the public-domain "free-exercise-db"
// (https://github.com/yuhonas/free-exercise-db, Unlicense); the German steps are our own.
let exerciseMediaPromise = null;
function loadExerciseMedia() {
  if (!exerciseMediaPromise) exerciseMediaPromise = fetch("/exercise-media.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return exerciseMediaPromise;
}
const EQUIP_LABELS = {
  "body only": { de: "Körpergewicht", en: "Bodyweight" },
  barbell: { de: "Langhantel", en: "Barbell" },
  dumbbell: { de: "Kurzhantel", en: "Dumbbell" },
  cable: { de: "Kabelzug", en: "Cable" },
  machine: { de: "Maschine", en: "Machine" },
  kettlebells: { de: "Kettlebell", en: "Kettlebell" },
  bands: { de: "Band", en: "Bands" },
  "e-z curl bar": { de: "SZ-Stange", en: "EZ bar" },
  "medicine ball": { de: "Medizinball", en: "Medicine ball" },
  "exercise ball": { de: "Gymnastikball", en: "Exercise ball" },
  other: { de: "Sonstiges", en: "Other" },
};
const LEVEL_LABELS = { beginner: { de: "Anfänger", en: "Beginner" }, intermediate: { de: "Fortgeschritten", en: "Intermediate" }, expert: { de: "Profi", en: "Expert" } };

// ---------- Technique video: found by the server (YouTube Data API) and played in the app; without a key it opens the YouTube search ----------
// does the server have a video key? (checked once per session; without it the video button stays hidden)
// what the server offers (video lookup, potential preview, example pictures); asked once per app start
let featuresPromise = null;
function useServerFeatures() {
  const [f, setF] = useState({});
  useEffect(() => {
    let alive = true;
    if (!featuresPromise) {
      featuresPromise = fetch(API_BASE + "/api/features")
        .then((r) => (r.ok ? r.json() : {}))
        .then((j) => j || {})
        .catch(() => {
          featuresPromise = null;
          return {};
        });
    }
    featuresPromise.then((v) => alive && setF(v));
    return () => {
      alive = false;
    };
  }, []);
  return f;
}
function useVideoEnabled() {
  return !!useServerFeatures().video;
}

// ---------- New version: every build writes version.json; the web app / home-screen app asks if a newer build is live ----------
// (the Android app holds its own copy of the pages, so it skips this check)
function useNewVersion() {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (IS_NATIVE_APP || typeof __BUILD_ID__ === "undefined") return undefined;
    let alive = true;
    let last = 0;
    const check = async () => {
      const now = Date.now();
      if (now - last < 5 * 60 * 1000) return;
      last = now;
      try {
        const r = await fetch(import.meta.env.BASE_URL + "version.json?t=" + now, { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json();
        if (alive && j && typeof j.build === "string" && j.build !== __BUILD_ID__) setStale(true);
      } catch {
        /* offline, or the answer was not the version file */
      }
    };
    check();
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(check, 15 * 60 * 1000);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, []);
  return stale;
}

function UpdateBanner({ t }) {
  return (
    <div data-update-banner style={{ position: "fixed", top: "calc(env(safe-area-inset-top) + 8px)", left: 12, right: 12, maxWidth: 366, margin: "0 auto", background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "9px 10px 9px 14px", display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)", zIndex: 1200 }}>
      <span style={{ flex: 1 }}>{t.updateAvail}</span>
      <span data-update-now onClick={() => window.location.reload()} style={{ cursor: "pointer", background: COLORS.bg, color: COLORS.gold, borderRadius: 8, padding: "6px 12px", fontSize: 12 }}>
        {t.updateNow}
      </span>
    </div>
  );
}

function ExerciseVideoRow({ t, lang, exKey, name, onShare }) {
  const videoOn = useVideoEnabled();
  const [v, setV] = useState(null); // { id, title, channel }
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setV(null);
    setBusy(false);
  }, [exKey]);
  const search = () => window.open("https://www.youtube.com/results?search_query=" + encodeURIComponent(name + (lang === "de" ? " Technik" : " form")), "_blank", "noopener");
  const play = async () => {
    if (busy) return;
    const ck = exKey + ":" + lang;
    try {
      const hit = (JSON.parse(localStorage.getItem("asfit.exVideo") || "{}") || {})[ck];
      if (hit && /^[\w-]{11}$/.test(hit.id || "")) {
        setV(hit);
        return;
      }
    } catch {
      /* no cache */
    }
    setBusy(true);
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch(API_BASE + "/api/exercise-video?q=" + encodeURIComponent(name) + "&lang=" + lang, { signal: ctl.signal });
      clearTimeout(timer);
      if (r.ok) {
        const j = await r.json();
        if (j && /^[\w-]{11}$/.test(j.id || "")) {
          try {
            const all = JSON.parse(localStorage.getItem("asfit.exVideo") || "{}") || {};
            all[ck] = { id: j.id, title: String(j.title || "").slice(0, 120), channel: String(j.channel || "").slice(0, 60) };
            localStorage.setItem("asfit.exVideo", JSON.stringify(all));
          } catch {
            /* cache is optional */
          }
          setV(j);
          setBusy(false);
          return;
        }
      }
    } catch {
      /* offline, quota or no key on the server: fall through to the search */
    }
    setBusy(false);
    search();
  };
  const btn = { flex: 1, background: COLORS.raised, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 10px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13, cursor: "pointer" };
  return (
    <>
      {v && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 10 }}>▶ {t.libVideoTitle}</div>
          <div style={{ position: "relative", paddingTop: "56.25%", borderRadius: 12, overflow: "hidden", background: "#000" }}>
            <iframe
              data-video
              src={"https://www.youtube-nocookie.com/embed/" + v.id + "?rel=0&modestbranding=1&playsinline=1"}
              title={v.title || name}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
            />
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, margin: "8px 0 6px", lineHeight: 1.4 }}>{v.title}{v.channel ? " · " + v.channel : ""}</div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span onClick={() => window.open("https://www.youtube.com/watch?v=" + v.id, "_blank", "noopener")} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.libVideoOpenYt}</span>
            <span onClick={() => setV(null)} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, cursor: "pointer" }}>{t.libVideoClose}</span>
          </div>
        </Card>
      )}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {(videoOn || v) && (
          <button data-video-btn onClick={play} style={{ ...btn, color: COLORS.text, opacity: busy ? 0.7 : 1 }}>
            {busy ? t.libVideoLoading : "▶ " + t.libYoutube}
          </button>
        )}
        <button onClick={onShare} style={{ ...btn, color: COLORS.gold }}>
          {t.shareButton}
        </button>
      </div>
    </>
  );
}

function ExerciseDemo({ t, lang, media, item, bare = false, muscles = null }) {
  const [paused, setPaused] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const l = lang === "de" ? "de" : "en";
  const steps = (lang === "de" ? item.de : item.en) || [];
  const url = (n) => media.base + item.id + "/" + n + ".jpg";
  const chips = [EQUIP_LABELS[item.eq] && EQUIP_LABELS[item.eq][l], LEVEL_LABELS[item.lv] && LEVEL_LABELS[item.lv][l]].filter(Boolean);
  const small = { fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim };
  const inner = (
    <>
      {imgOk && (
        <>
          <div onClick={() => setPaused((p) => !p)} style={{ position: "relative", borderRadius: 12, overflow: "hidden", background: "#fff", cursor: "pointer" }}>
            <style>{"@keyframes demoFlip { 0%, 42% { opacity: 0; } 50%, 92% { opacity: 1; } 100% { opacity: 0; } }"}</style>
            <img src={url(0)} alt="" loading="lazy" onError={() => setImgOk(false)} style={{ display: "block", width: "100%" }} />
            <img src={url(1)} alt="" loading="lazy" onError={() => setImgOk(false)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", opacity: 0, animation: "demoFlip 2.6s ease-in-out infinite", animationPlayState: paused ? "paused" : "running" }} />
            <PhotoBody muscles={muscles} />
          </div>
          <div style={{ ...small, fontSize: 11.5, margin: "6px 0 10px" }}>{t.libStartEnd}</div>
        </>
      )}
      {chips.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {chips.map((c) => (
            <span key={c} style={{ background: COLORS.raised, border: "1px solid " + COLORS.border, borderRadius: 999, padding: "4px 10px", fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.text }}>{c}</span>
          ))}
        </div>
      )}
      <div>
        {steps.map((s, i) => (
          <div key={i} style={{ display: "flex", gap: 10, padding: "5px 0", fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text, lineHeight: 1.45 }}>
            <span style={{ width: 20, height: 20, borderRadius: "50%", background: COLORS.goldSoft, color: COLORS.gold, fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>{i + 1}</span>
            <span>{s}</span>
          </div>
        ))}
      </div>
      <div style={{ ...small, fontSize: 11, marginTop: 10 }}>{t.libSource}</div>
    </>
  );
  return bare ? (
    <div data-demo-photo>{inner}</div>
  ) : (
    <Card style={{ marginBottom: 14 }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 10 }}>{t.libHowTo}</div>
      {inner}
    </Card>
  );
}

// ---------- Target muscles: which muscles an exercise trains (front / back body map) ----------
const MUSCLE_NAMES = {
  chest: { de: "Brust", en: "Chest" },
  shoulders: { de: "Schultern", en: "Shoulders" },
  biceps: { de: "Bizeps", en: "Biceps" },
  triceps: { de: "Trizeps", en: "Triceps" },
  forearms: { de: "Unterarme", en: "Forearms" },
  abs: { de: "Bauch", en: "Abs" },
  obliques: { de: "Seitlicher Bauch", en: "Obliques" },
  quads: { de: "Oberschenkel vorne", en: "Quadriceps" },
  adductors: { de: "Innenschenkel", en: "Adductors" },
  hamstrings: { de: "Beinbeuger", en: "Hamstrings" },
  glutes: { de: "Gesäß", en: "Glutes" },
  calves: { de: "Waden", en: "Calves" },
  traps: { de: "Trapez", en: "Traps" },
  lats: { de: "Latissimus", en: "Lats" },
  lower_back: { de: "Unterer Rücken", en: "Lower back" },
};

// default muscles per library group, [primary, secondary]
const MUSCLE_GROUP_DEFAULT = {
  chest: ["chest", "shoulders,triceps"],
  back: ["lats", "biceps,traps,forearms"],
  legs: ["quads", "glutes,hamstrings,calves"],
  shoulders: ["shoulders", "triceps,traps"],
  arms: ["biceps", "forearms"],
  core: ["abs", "obliques"],
  glutes: ["glutes", "hamstrings,quads"],
  cardio: ["quads,calves", "hamstrings,glutes,abs"],
  full: ["quads,glutes,lower_back", "shoulders,traps,hamstrings,abs,lats,triceps"],
};

// exercises whose muscles differ from their group default: key -> [primary, secondary]
const MUSCLE_OVERRIDES = {
  // chest
  dips: ["chest,triceps", "shoulders"], machine_dip: ["chest,triceps", "shoulders"], diamond_pushup: ["triceps,chest", "shoulders"],
  cable_fly: ["chest", "shoulders"], pec_deck: ["chest", "shoulders"], db_fly: ["chest", "shoulders"], low_cable_fly: ["chest", "shoulders"], high_cable_fly: ["chest", "shoulders"],
  svend_press: ["chest", "shoulders,triceps"],
  // back
  deadlift: ["lower_back,glutes,hamstrings", "traps,lats,forearms,quads"], rack_pull: ["lower_back,glutes,hamstrings", "traps,lats,forearms"], sumo_deadlift: ["glutes,hamstrings,quads", "lower_back,traps,adductors,forearms"], trapbar_deadlift: ["quads,glutes,hamstrings", "lower_back,traps,forearms"],
  good_morning: ["hamstrings,lower_back", "glutes"], back_extension: ["lower_back", "glutes,hamstrings"], hyperextension: ["lower_back", "glutes,hamstrings"],
  barbell_shrug: ["traps", "forearms,shoulders"], db_shrug: ["traps", "forearms,shoulders"], db_pullover: ["lats", "triceps,chest"], straight_arm_pulldown: ["lats", "triceps"],
  row: ["lats,traps", "biceps,shoulders,forearms"], pendlay_row: ["lats,traps", "biceps,lower_back"], db_row: ["lats,traps", "biceps,forearms"], chest_supported_row: ["lats,traps", "biceps,shoulders"], wide_cable_row: ["traps,lats", "biceps,shoulders"], machine_row: ["lats,traps", "biceps,shoulders"], seatedrow: ["lats,traps", "biceps,shoulders"], tbarrow: ["lats,traps", "biceps,lower_back"], meadows_row: ["lats,traps", "biceps,forearms"], inverted_row: ["lats,traps", "biceps,abs"],
  chinup: ["lats,biceps", "forearms,traps"],
  // legs
  rdl: ["hamstrings,glutes", "lower_back,forearms"], db_rdl: ["hamstrings,glutes", "lower_back,forearms"], stiff_leg_dl: ["hamstrings,glutes", "lower_back,forearms"],
  legcurl: ["hamstrings", "calves"], seated_legcurl: ["hamstrings", "calves"], lying_legcurl: ["hamstrings", "calves"], nordic_curl: ["hamstrings", "glutes,calves"],
  legext: ["quads", ""], sissy_squat: ["quads", "abs"],
  calfraise: ["calves", ""], seated_calf: ["calves", ""], legpress_calf: ["calves", ""],
  adductor: ["adductors", ""], abductor: ["glutes", ""],
  lunge: ["quads,glutes", "hamstrings,adductors,calves"], reverse_lunge: ["quads,glutes", "hamstrings,adductors"], step_up: ["quads,glutes", "hamstrings,calves"], bulgarian_split: ["quads,glutes", "hamstrings,adductors"], side_lunge: ["quads,glutes,adductors", "hamstrings"], pistol_squat: ["quads,glutes", "hamstrings,calves,abs"],
  wall_sit: ["quads", "glutes,calves"], jump_squat: ["quads,glutes", "calves,hamstrings"], box_jump: ["quads,glutes", "calves,hamstrings"],
  squat: ["quads,glutes", "hamstrings,lower_back,abs"], front_squat: ["quads", "glutes,abs,lower_back"], goblet_squat: ["quads,glutes", "abs,adductors"], hack_squat: ["quads", "glutes,hamstrings"], smith_squat: ["quads,glutes", "hamstrings"], legpress: ["quads,glutes", "hamstrings,calves"],
  // shoulders
  facepull: ["shoulders", "traps,lats"], reardelt: ["shoulders", "traps,lats"], rear_delt_cable: ["shoulders", "traps"], reverse_pecdeck: ["shoulders", "traps"], y_raise: ["shoulders", "traps"], band_pullapart: ["shoulders", "traps"], db_external_rotation: ["shoulders", ""],
  upright_row: ["shoulders,traps", "biceps"], pike_pushup: ["shoulders", "triceps,chest"], handstand_pushup: ["shoulders", "triceps,traps"],
  // arms
  pushdown: ["triceps", ""], rope_pushdown: ["triceps", ""], skullcrusher: ["triceps", ""], overhead_ext: ["triceps", ""], tricep_kickback: ["triceps", ""],
  bench_dip: ["triceps", "chest,shoulders"], close_grip_bench: ["triceps", "chest,shoulders"], jm_press: ["triceps", "chest,shoulders"],
  wrist_curl: ["forearms", ""], reverse_curl: ["forearms,biceps", ""], farmers_walk: ["forearms,traps", "abs,glutes"],
  // core
  russiantwist: ["obliques", "abs"], woodchop: ["obliques", "abs,shoulders"], side_plank: ["obliques", "abs,shoulders"], pallof_press: ["obliques", "abs,shoulders"], bicycle_crunch: ["abs,obliques", ""], suitcase_carry: ["obliques", "forearms,traps,abs"],
  hanginglegraise: ["abs", "forearms,obliques"], hanging_knee_raise: ["abs", "forearms,obliques"], toes_to_bar: ["abs", "forearms,lats"], lying_leg_raise: ["abs", "obliques"], v_up: ["abs", "obliques"], flutter_kicks: ["abs", "quads"], l_sit: ["abs", "triceps,quads"],
  bird_dog: ["abs,lower_back", "glutes,shoulders"], dead_bug: ["abs", "obliques"], mountain_climber: ["abs", "quads,shoulders"], plank: ["abs", "shoulders,glutes"], hollow_hold: ["abs", "quads"], ab_wheel: ["abs", "shoulders,lats"],
  // glutes
  clamshell: ["glutes", ""], fire_hydrant: ["glutes", ""], donkey_kick: ["glutes", "hamstrings"], cable_kickback: ["glutes", "hamstrings"], good_morning_glute: ["glutes", "obliques"],
  kb_swing: ["glutes,hamstrings", "lower_back,shoulders,abs"], curtsy_lunge: ["glutes,quads", "adductors,hamstrings"],
  // full body
  turkish_getup: ["shoulders,abs", "glutes,quads,triceps"], medball_slam: ["abs,shoulders", "lats,triceps"], bear_crawl: ["shoulders,abs", "quads,triceps"],
  power_clean: ["quads,glutes,traps", "shoulders,hamstrings,lower_back"], snatch: ["quads,glutes,traps,shoulders", "hamstrings,lower_back,triceps"], clean_jerk: ["quads,glutes,shoulders", "traps,hamstrings,triceps"], thruster: ["quads,shoulders", "glutes,triceps,abs"], clean_press: ["quads,shoulders", "glutes,traps,triceps"], man_maker: ["shoulders,quads", "chest,lats,abs,triceps"], kb_clean: ["glutes,hamstrings,traps", "shoulders,forearms,quads"],
  // cardio
  rowing_machine: ["lats,quads", "hamstrings,biceps,lower_back"], swimming: ["lats,shoulders", "triceps,abs,quads"], battle_ropes: ["shoulders", "abs,biceps,forearms"], sled_push: ["quads,glutes", "calves,shoulders"], boxing: ["shoulders", "abs,triceps,obliques,calves"],
  jump_rope: ["calves,quads", "shoulders,abs"], burpees: ["quads,chest,shoulders", "triceps,abs,glutes"], jumping_jacks: ["calves,quads", "shoulders,abs"], hiit: ["quads,calves", "glutes,abs,shoulders"],
};

function exerciseMuscles(ex) {
  const split = (s) => (s ? s.split(",") : []);
  const [p, s] = MUSCLE_OVERRIDES[ex.key] || MUSCLE_GROUP_DEFAULT[ex.muscle] || ["", ""];
  const primary = split(p);
  return { primary, secondary: split(s).filter((m) => !primary.includes(m)) };
}

// ---------- Anatomy: the 3D muscle body (anatomy3d.js, loaded on demand) and small still pictures of it ----------
const isDE = (t) => t === STR.de;
// Store-Kauf mit einem automatischen zweiten Versuch: Apples Kaufsystem meldet in der Sandbox
// (App-Prüfung, TestFlight) gelegentlich vorübergehend "Unable to Complete Request" o. ä.
// Vorher werden die Produkte geladen, damit StoreKit sie sicher kennt. Abbruch durch den Nutzer
// wird nie wiederholt.
const storeBuy = async (NativePurchases, opts) => {
  try {
    await NativePurchases.getProducts({ productIdentifiers: [opts.productIdentifier], productType: opts.productType });
  } catch {
    /* Vorladen ist nur eine Hilfe */
  }
  try {
    return await NativePurchases.purchaseProduct(opts);
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/cancel/i.test(msg) || !/unable to complete|cannot connect|network|timed? ?out|unknown|try again|not available|temporar/i.test(msg)) throw e;
    await new Promise((res) => setTimeout(res, 1500));
    return await NativePurchases.purchaseProduct(opts);
  }
};
// "5 exercises" mitten im Satz klein (Deutsch bleibt gross), "1 exercise" im Singular
const exWord = (t, n) => (n === 1 ? (isDE(t) ? t.exerciseSingular : t.exerciseSingular.toLowerCase()) : isDE(t) ? t.exercises : t.exercises.toLowerCase());
const statesFor = (primary = [], secondary = []) => {
  const s = {};
  secondary.forEach((m) => (s[m] = 2));
  primary.forEach((m) => (s[m] = 1));
  return s;
};

// the turnable body: main muscles red, helpers blue, or a heat colour per muscle (rank map); tap shows a muscle's name
function AnatomyChart({ t, primary = [], secondary = [], heat = null, label = "", height = 360 }) {
  const host = useRef(null);
  const viewer = useRef(null);
  const [status, setStatus] = useState("loading");
  const [picked, setPicked] = useState(null);
  const key = primary.join(",") + "|" + secondary.join(",");
  const heatKey = heat ? JSON.stringify(heat) : "";
  const apply = () => {
    const v = viewer.current;
    if (!v) return;
    if (heat) {
      const h = {};
      Object.keys(heat).forEach((id) => (h[id] = heat[id] === TIERS[0].color ? null : heat[id]));
      v.setHeat(h);
    } else {
      const s = statesFor(primary, secondary);
      if (picked) s[picked] = 3;
      v.setStates(s);
    }
  };
  useEffect(() => {
    let dead = false;
    import("./anatomy3d.js")
      .then(async (m) => {
        const geo = await m.loadBody();
        if (dead || !host.current) return;
        viewer.current = m.createAnatomy3D(host.current, geo, { az: 0.35, onPick: (name) => setPicked(name) });
        apply();
        setStatus("ready");
      })
      .catch(() => !dead && setStatus("error"));
    return () => {
      dead = true;
      if (viewer.current) viewer.current.dispose();
      viewer.current = null;
    };
  }, []);
  useEffect(apply, [key, heatKey, picked]);
  const btn = { background: "#1d2126", color: "#E6EAED", border: "1px solid #2a2f36", borderRadius: 999, padding: "6px 14px", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, cursor: "pointer" };
  const name = picked && MUSCLE_NAMES[picked] ? MUSCLE_NAMES[picked][isDE(t) ? "de" : "en"] : null;
  return (
    <div data-anatomy-chart data-anatomy-3d={status} style={{ position: "relative" }}>
      <div ref={host} role="img" aria-label={label} style={{ width: "100%", height, borderRadius: 12, overflow: "hidden", background: "radial-gradient(ellipse at 50% 40%, #2b2f35, #0b0c0e 75%)" }} />
      {status !== "ready" && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height, display: "grid", placeItems: "center", padding: 16, textAlign: "center", fontFamily: "var(--f-text)", fontSize: 12.5, color: "#A9B1B7" }}>
          {status === "loading" ? t.body3dLoading : t.body3dError}
        </div>
      )}
      {name && (
        <span data-anatomy-picked style={{ position: "absolute", left: 10, top: 10, background: "#F59E0B", color: "#0b0c0e", borderRadius: 999, padding: "4px 12px", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700 }}>
          {name}
        </span>
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <button type="button" data-anatomy-view="front" style={btn} onClick={() => viewer.current && viewer.current.setView(0, 0.08, true)}>{t.libFront}</button>
        <button type="button" data-anatomy-view="back" style={btn} onClick={() => viewer.current && viewer.current.setView(Math.PI, 0.08, true)}>{t.libBack}</button>
      </div>
      <div style={{ textAlign: "center", fontFamily: "var(--f-text)", fontSize: 11, color: "#7d858d", margin: "6px 0 2px" }}>{t.body3dHint}</div>
    </div>
  );
}

// small body icon: a still picture of the 3D body from the side that shows the lit muscles (library list, filter bar, photo corner)
function BodyIcon({ primary = [], secondary = [], width = 30, label = "" }) {
  const [src, setSrc] = useState(null);
  const key = primary.join(",") + "|" + secondary.join(",");
  useEffect(() => {
    let dead = false;
    import("./anatomy3d.js")
      .then((m) => m.bodyThumb({ states: statesFor(primary, secondary), view: viewFor(primary, secondary) }))
      .then((url) => !dead && setSrc(url))
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, [key]);
  return (
    <div data-body-icon aria-hidden={label ? undefined : "true"} style={{ width, aspectRatio: "1 / 2", flexShrink: 0 }}>
      {src && <img src={src} alt={label} draggable={false} style={{ display: "block", width: "100%", height: "100%" }} />}
    </div>
  );
}

// the body in the corner of an exercise photo: shows at a glance where the move works
function PhotoBody({ muscles, pos = "br" }) {
  if (!muscles || !muscles.primary || muscles.primary.length === 0) return null;
  return (
    <div data-photo-body style={{ position: "absolute", ...(pos === "tl" ? { left: 8, top: 8 } : { right: 8, bottom: 8 }), width: 46, padding: "5px 5px 4px", borderRadius: 10, background: "rgba(11,12,14,0.86)", pointerEvents: "none" }}>
      <BodyIcon primary={muscles.primary} secondary={muscles.secondary} width={36} />
    </div>
  );
}

// muscle groups of the library filter, as the muscles that light up on the little body
const FILTER_MUSCLES = {
  chest: ["chest"],
  back: ["lats", "traps", "lower_back"],
  legs: ["quads", "hamstrings", "adductors", "calves"],
  shoulders: ["shoulders"],
  arms: ["biceps", "triceps", "forearms"],
  core: ["abs", "obliques"],
  glutes: ["glutes"],
  full: MUSCLE_IDS,
};

function BodyTile({ label, active, onClick, ids }) {
  return (
    <div data-body-tile={active ? "on" : "off"} onClick={onClick} style={{ flexShrink: 0, width: 64, padding: "6px 4px 5px", borderRadius: 12, textAlign: "center", cursor: "pointer", background: "#0b0c0e", border: "1.5px solid " + (active ? COLORS.gold : "#262a30") }}>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <BodyIcon primary={ids} width={22} />
      </div>
      <div style={{ marginTop: 4, fontFamily: "var(--f-display)", fontSize: 10.5, fontWeight: 600, color: active ? COLORS.gold : "#A9B1B7", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
    </div>
  );
}

// ---------- Muscle ranks (like a muscle tracker): how much each body group was trained in the last 30 days ----------
function MuscleRankCard({ t, workoutHistory }) {
  const pts = useMemo(
    () =>
      rankPoints(workoutHistory, (k) => {
        const ex = EXERCISE_LIBRARY.find((e) => e.key === k);
        return ex ? exerciseMuscles(ex) : null;
      }),
    [workoutHistory]
  );
  const heat = useMemo(() => heatFor(pts), [pts]);
  const total = RANK_GROUPS.reduce((a, g) => a + (pts[g.key] || 0), 0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 80);
    return () => clearTimeout(id);
  }, []);
  const groupLabel = { chest: t.muscleChest, back: t.muscleBack, shoulders: t.muscleShoulders, arms: t.muscleArms, core: t.muscleCore, legs: t.muscleLegs, glutes: t.muscleGlutes };
  const dim = "#A9B1B7";
  return (
    <div data-rank-card style={{ background: "#0b0c0e", borderRadius: 18, padding: "14px 14px 6px", marginBottom: 18 }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: "#F1F4F5" }}>{t.rankTitle}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, lineHeight: 1.4, color: dim, margin: "3px 0 10px" }}>{t.rankSub}</div>
      <AnatomyChart t={t} heat={heat} label={t.rankTitle} />
      <div style={{ height: 8 }} />
      {total === 0 && <div data-rank-empty style={{ fontFamily: "var(--f-text)", fontSize: 12.5, lineHeight: 1.45, color: dim, marginBottom: 10 }}>{t.rankEmpty}</div>}
      {RANK_GROUPS.map((g) => {
        const p = pts[g.key] || 0;
        const r = tierFor(p);
        const shown = Math.round(p * 2) / 2;
        return (
          <div key={g.key} data-rank-row={g.key} data-rank-tier={r.tier.key} style={{ padding: "8px 0", borderTop: "1px solid #1d2126" }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: "#F1F4F5" }}>{groupLabel[g.key]}</span>
              <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: r.tier.color }}>
                {t["rank_" + r.tier.key]} · {r.next ? shown + "/" + r.next.min : shown}
              </span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: "#1d2126", marginTop: 6, overflow: "hidden" }}>
              <div data-rank-bar style={{ height: "100%", width: ready ? Math.round(r.frac * 100) + "%" : "0%", background: r.tier.color, borderRadius: 3, transition: "width 900ms cubic-bezier(.2,.7,.2,1)" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// small body next to an exercise in the list — memoisiert: die SVG-Körper sind das
// Teuerste am Bibliotheks-Rendern, und sie ändern sich pro Übung nie
const BodyThumb = memo(function BodyThumb({ ex, small = false }) {
  const m = exerciseMuscles(ex);
  return (
    <div data-ex-thumb style={{ width: small ? 26 : 34, height: small ? 42 : 54, borderRadius: 8, background: "#0b0c0e", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <BodyIcon primary={m.primary} secondary={m.secondary} width={small ? 16 : 20} />
    </div>
  );
}, (a, b) => a.ex.key === b.ex.key && a.small === b.small);

function ExerciseLibrary({ t, lang, mode, onAdd, onFinishPicking, personalBests = {}, workoutHistory = [], onQuickLog, favs = [], onToggleFav, rivals = [], meLabel = "", onShareEx }) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("all");
  const [selected, setSelected] = useState(null);
  const [wInput, setWInput] = useState("");
  const [rInput, setRInput] = useState("");
  const [saved, setSaved] = useState(false);
  const [swQ, setSwQ] = useState(""); // search field of the "switch exercise" bar in the detail
  const [media, setMedia] = useState(null); // pictures + steps for the "how to do it" card
  const gx = useGender();
  const gender = gx.gender;
  useEffect(() => {
    let alive = true;
    loadExerciseMedia().then((m) => {
      if (alive) setMedia(m);
    });
    return () => {
      alive = false;
    };
  }, []);

  const muscles = [
    { key: "all", label: t.muscleAll },
    { key: "fav", label: "★ " + t.libFavs },
    { key: "chest", label: t.muscleChest },
    { key: "back", label: t.muscleBack },
    { key: "legs", label: t.muscleLegs },
    { key: "shoulders", label: t.muscleShoulders },
    { key: "arms", label: t.muscleArms },
    { key: "core", label: t.muscleCore },
    { key: "glutes", label: t.muscleGlutes },
    { key: "cardio", label: t.muscleCardio },
    { key: "full", label: t.muscleFull },
  ];

  const nameOf = (ex) => (lang === "de" ? ex.nameDe : ex.name);
  const cueOf = (ex) => (lang === "de" ? ex.cueDe : ex.cue);
  // Search matches either language and tolerates simple English plurals, so
  // "biceps curls" still finds "Bicep Curl" even while the UI is in German.
  const matchesQuery = (ex) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const targets = [ex.name.toLowerCase(), ex.nameDe.toLowerCase()];
    if (targets.some((tgt) => tgt.includes(q))) return true;
    return q.split(/\s+/).filter(Boolean).every((tok) => {
      const alt = tok.length > 3 && tok.endsWith("s") ? tok.slice(0, -1) : tok;
      return targets.some((tgt) => tgt.includes(tok) || tgt.includes(alt));
    });
  };
  const results = EXERCISE_LIBRARY.filter((ex) => (muscle === "all" || (muscle === "fav" ? favs.includes(ex.key) : ex.muscle === muscle)) && (gender === "diverse" || gx.showAll || muscle === "fav" || visibleFor(ex.key, gender)) && matchesQuery(ex));
  // Schnelles Öffnen: erst ein Fenster von Einträgen rendern, der Rest kommt nach,
  // sobald der Fühler am Listenende sichtbar wird (statt ~200 Zeilen auf einmal).
  const [visibleCount, setVisibleCount] = useState(40);
  useEffect(() => setVisibleCount(40), [query, muscle, gx.showAll]);
  const moreRef = useRef(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el || visibleCount >= results.length) return undefined;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setVisibleCount((c) => c + 60), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [visibleCount, results.length]);
  const shown = results.slice(0, visibleCount);

  if (selected && mode !== "pick") {
    const isCardio = selected.muscle === "cardio";
    const history = workoutHistory
      .map((w) => {
        if (isCardio) {
          const c = (w.cardio || []).filter((x) => x.exerciseKey === selected.key);
          return c.length ? { dateISO: w.dateISO, text: c.map((x) => x.minutes + " min").join(", ") } : null;
        }
        const ss = (w.sets || []).filter((x) => x.exerciseKey === selected.key);
        return ss.length ? { dateISO: w.dateISO, text: ss.map((x) => x.weight + " kg × " + x.reps).join(", ") } : null;
      })
      .filter(Boolean)
      .reverse()
      .slice(0, 6);
    const best = personalBests[selected.key];
    const chartPoints = workoutHistory
      .map((w) => {
        if (isCardio) {
          const c = (w.cardio || []).filter((x) => x.exerciseKey === selected.key).map((x) => x.minutes);
          return c.length ? c.reduce((a, b) => a + b, 0) : null;
        }
        const ws = (w.sets || []).filter((x) => x.exerciseKey === selected.key).map((x) => x.weight);
        return ws.length ? Math.max(...ws) : null;
      })
      .filter((v) => v !== null);
    const allReps = workoutHistory.flatMap((w) => (w.sets || []).filter((x) => x.exerciseKey === selected.key).map((x) => x.reps));
    const maxReps = allReps.length ? Math.max(...allReps) : null;
    const save = () => {
      if (isCardio) {
        const mins = parseFloat(String(wInput).replace(",", "."));
        if (!(mins > 0) || mins > 1440) return;
        onQuickLog({ setLog: [], cardio: [{ exerciseKey: selected.key, minutes: mins }] });
      } else {
        const w = parseFloat(String(wInput).replace(",", "."));
        const r = parseInt(rInput, 10);
        if (!(r > 0) || r > 500 || w > 1000) return;
        onQuickLog({ setLog: [{ exerciseKey: selected.key, weight: w > 0 ? w : 0, reps: r }], cardio: [] });
      }
      setWInput("");
      setRInput("");
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    };
    return (
      <div style={{ padding: "0 20px 24px" }}>
        <div data-lib-back onClick={() => setSelected(null)} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer", marginBottom: 12 }}>
          <ChevronLeft size={14} /> {t.libBackToList}
        </div>
        <Card style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.text }}>{nameOf(selected)}</div>
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.gold, marginTop: 3 }}>{muscles.find((m) => m.key === selected.muscle)?.label}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span onClick={() => onToggleFav(selected.key)} aria-label={t.libFavs} style={{ cursor: "pointer", fontSize: 22, lineHeight: 1, color: favs.includes(selected.key) ? COLORS.gold : COLORS.dim }}>
                {favs.includes(selected.key) ? "★" : "☆"}
              </span>
              <div onClick={() => setSelected(null)} style={{ cursor: "pointer" }}>
                <X size={18} color={COLORS.dim} />
              </div>
            </div>
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.dim, margin: "12px 0" }}>{cueOf(selected)}</div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {best ? <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.gold }}>{t.exerciseBest}: {best} kg</div> : null}
            {maxReps ? <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.teal }}>{t.exerciseMaxReps}: {maxReps}</div> : null}
          </div>
        </Card>

        {(() => {
          // switch to another exercise right here instead of going back to the list each time:
          // arrows walk through the current filter/search result, the field finds any exercise
          const pool = results.some((e) => e.key === selected.key) ? results : EXERCISE_LIBRARY.filter((e) => e.muscle === selected.muscle);
          const idx = pool.findIndex((e) => e.key === selected.key);
          const prev = idx > 0 ? pool[idx - 1] : null;
          const next = idx >= 0 && idx < pool.length - 1 ? pool[idx + 1] : null;
          // die Demos der Nachbar-Übungen schon im Hintergrund laden, damit das Blättern sofort geht
          prefetchGifs([next, prev, idx >= 0 ? pool[idx + 2] : null].map((e) => (e ? gifSrc(e.key) : null)));
          const q = swQ.trim().toLowerCase();
          const hits = q ? EXERCISE_LIBRARY.filter((e) => e.key !== selected.key && (e.name.toLowerCase().includes(q) || e.nameDe.toLowerCase().includes(q))).slice(0, 6) : [];
          const go = (ex) => {
            if (!ex) return;
            setSelected(ex);
            setSwQ("");
            setWInput("");
            setRInput("");
            try {
              window.scrollTo({ top: 0, behavior: "smooth" });
            } catch {
              /* old browsers */
            }
          };
          const arrow = (ex, dir) => (
            <div data-lib-prev={dir === "prev" ? (ex ? ex.key : "") : undefined} data-lib-next={dir === "next" ? (ex ? ex.key : "") : undefined} onClick={() => go(ex)} style={{ flex: 1, display: "flex", alignItems: "center", gap: 6, justifyContent: dir === "prev" ? "flex-start" : "flex-end", cursor: ex ? "pointer" : "default", opacity: ex ? 1 : 0.35, minWidth: 0 }}>
              {dir === "prev" && <ChevronLeft size={16} color={COLORS.gold} style={{ flexShrink: 0 }} />}
              <span style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ex ? nameOf(ex) : "–"}</span>
              {dir === "next" && <ChevronLeft size={16} color={COLORS.gold} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />}
            </div>
          );
          return (
            <div data-lib-switch>
              <Card style={{ marginBottom: 14, padding: "12px 14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {arrow(prev, "prev")}
                  <div data-lib-pos style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, flexShrink: 0 }}>{idx >= 0 ? idx + 1 + " / " + pool.length : ""}</div>
                  {arrow(next, "next")}
                </div>
                <div style={{ position: "relative", marginTop: 10 }}>
                  <Search size={15} color={COLORS.dim} style={{ position: "absolute", left: 12, top: 13 }} />
                  <input data-lib-switch-input value={swQ} onChange={(e) => setSwQ(e.target.value)} placeholder={t.libSwitchHint} aria-label={t.libSwitch} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", paddingLeft: 36, fontFamily: "var(--f-text)", fontSize: 13.5 }} />
                </div>
                {hits.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    {hits.map((ex) => (
                      <div key={ex.key} data-lib-switch-item={ex.key} onClick={() => go(ex)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 4px", borderTop: "1px solid " + COLORS.border, cursor: "pointer" }}>
                        <BodyThumb ex={ex} small />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text }}>{nameOf(ex)}</div>
                          <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{muscles.find((m) => m.key === ex.muscle)?.label}</div>
                        </div>
                        <ChevronLeft size={14} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
                      </div>
                    ))}
                  </div>
                )}
                {q && hits.length === 0 && <div data-lib-switch-none style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 8 }}>{t.libNoResults}</div>}
              </Card>
            </div>
          );
        })()}

        {(() => {
          const mus = exerciseMuscles(selected);
          const names = (ids) => ids.map((id) => MUSCLE_NAMES[id][lang === "de" ? "de" : "en"]).join(", ");
          const board = [{ name: meLabel || t.duelYou, kg: personalBests[selected.key] || 0, me: true }, ...rivals.map((r) => ({ name: r.name, kg: (r.bests && r.bests[selected.key]) || 0 }))].filter((r) => r.kg > 0).sort((a, b) => b.kg - a.kg);
          const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
          return (
            <>
              {(() => {
                const gif = gifSrc(selected.key);
                const item = media && media.items && media.items[selected.key];
                // the animated demo GIF only; the photo is the fallback for an exercise without one
                const tab = gif ? "gif" : item ? "photo" : null;
                const tipLine = (
                  <div data-tip style={{ marginTop: 8, fontFamily: "var(--f-text)", fontSize: 12.5, lineHeight: 1.45, color: COLORS.dim }}>
                    <div><Lightbulb size={14} color={COLORS.gold} style={{ verticalAlign: -2, marginRight: 2 }} /> {cueOf(selected)}</div>
                    <div><span style={{ color: COLORS.gold, fontWeight: 700 }}>●</span> {t.libRedMeans} {names(mus.primary)}</div>
                  </div>
                );
                return (
                  <Card style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text }}>{t.libAnim}</div>
                    </div>
                    {tab === "photo" && item ? (
                      <>
                        <ExerciseDemo bare t={t} lang={lang} media={media} item={item} muscles={mus} />
                        {tipLine}
                      </>
                    ) : gif ? (
                      <>
                        <ExerciseGif key={selected.key} src={gif} t={t} title={nameOf(selected)} corner={<PhotoBody muscles={mus} pos="tl" />} />
                        {tipLine}
                        <div style={{ ...small, fontSize: 11.5, marginTop: 6 }}>{t.libAnimHint}</div>
                      </>
                    ) : null}
                  </Card>
                );
              })()}
              {(mus.primary.length > 0 || mus.secondary.length > 0) && (
                <Card style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 8 }}>{t.libTargetMuscles}</div>
                  <div data-anatomy-panel style={{ background: "#0b0c0e", borderRadius: 16, padding: "12px 10px 8px", marginBottom: 12 }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
                      <span data-anatomy-pill style={{ background: COLORS.gold, color: COLORS.bg, borderRadius: 8, padding: "5px 14px", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600 }}>
                        {(muscles.find((m) => m.key === selected.muscle) || {}).label}
                      </span>
                    </div>
                    <AnatomyChart t={t} primary={mus.primary} secondary={mus.secondary} label={t.libTargetMuscles + ": " + names(mus.primary)} />
                  </div>
                  {mus.primary.length > 0 && (
                    <div style={{ ...small, color: COLORS.text, marginBottom: 6 }}>
                      <span style={{ color: "#E3262E" }}>●</span> <b style={{ fontWeight: 600 }}>{t.libPrimary}:</b> <span style={{ color: COLORS.dim }}>{names(mus.primary)}</span>
                    </div>
                  )}
                  {mus.secondary.length > 0 && (
                    <div style={{ ...small, color: COLORS.text }}>
                      <span style={{ color: "#4A8DF6" }}>●</span> <b style={{ fontWeight: 600 }}>{t.libSecondary}:</b> <span style={{ color: COLORS.dim }}>{names(mus.secondary)}</span>
                    </div>
                  )}
                </Card>
              )}
              <ExerciseVideoRow t={t} lang={lang} exKey={selected.key} name={nameOf(selected)} onShare={() => onShareEx(selected.key, nameOf(selected))} />
              {board.some((r) => !r.me) && (
                <Card style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 10 }}>{t.libBoard}</div>
                  {board.map((r, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderTop: i ? "1px solid " + COLORS.border : "none" }}>
                      <span style={{ width: 22, fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: i === 0 ? COLORS.gold : COLORS.dim }}>{i + 1}</span>
                      <span style={{ flex: 1, fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text, fontWeight: r.me ? 700 : 400 }}>{r.name}</span>
                      <span style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: r.me ? COLORS.gold : COLORS.text }}>{r.kg} kg</span>
                    </div>
                  ))}
                </Card>
              )}
            </>
          );
        })()}

        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 12 }}>{t.exerciseLogTitle}</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input type="text" inputMode="decimal" min="0" value={wInput} onChange={(e) => setWInput(e.target.value)} placeholder={isCardio ? t.minutesLabel : "kg"} style={{ ...numInputStyle, flex: 1 }} />
            {!isCardio && <input type="number" inputMode="numeric" min="0" value={rInput} onChange={(e) => setRInput(e.target.value)} placeholder={t.reps} style={{ ...numInputStyle, flex: 1 }} />}
          </div>
          <button onClick={save} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
            {saved ? t.exerciseSaved : t.stepsSave}
          </button>
        </Card>

        {chartPoints.length >= 2 && (
          <Card style={{ marginBottom: 14 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 6 }}>{t.exerciseChart}</div>
            <LineChart points={chartPoints} color={COLORS.gold} unit={isCardio ? "min" : "kg"} />
          </Card>
        )}
        <Card>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 10 }}>{t.exerciseHistory}</div>
          {history.length === 0 ? (
            <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim }}>{t.noHistory}</div>
          ) : (
            history.map((h, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "6px 0", fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text }}>
                <span style={{ color: COLORS.dim, whiteSpace: "nowrap" }}>{new Date(h.dateISO).toLocaleDateString(localeOf(lang))}</span>
                <span style={{ textAlign: "right" }}>{h.text}</span>
              </div>
            ))
          )}
        </Card>
      </div>
    );
  }

  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "11px 14px", marginBottom: 14 }}>
        <Search size={16} color={COLORS.dim} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.libSearchPlaceholder} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 13.5 }} />
      </div>

      {gender !== "diverse" && (
        <div data-foryou style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <Chip label={t.libForYou} active={!gx.showAll} onClick={() => gx.setShowAll(false)} />
          <Chip label={t.libAllEx} active={gx.showAll} onClick={() => gx.setShowAll(true)} />
        </div>
      )}
      <div data-muscle-filter style={{ display: "flex", gap: 8, marginBottom: 16, overflowX: "auto", paddingBottom: 2, alignItems: "center" }}>
        {muscles.map((m) => (
          FILTER_MUSCLES[m.key] ? <BodyTile key={m.key} label={m.label} active={muscle === m.key} onClick={() => setMuscle(m.key)} ids={FILTER_MUSCLES[m.key]} /> : <Chip key={m.key} label={m.label} active={muscle === m.key} onClick={() => setMuscle(m.key)} />
        ))}
      </div>

      {results.length === 0 ? (
        <div style={{ textAlign: "center", color: COLORS.dim, fontFamily: "var(--f-text)", fontSize: 13, marginTop: 24, padding: "0 12px" }}>{t.libNoResults}</div>
      ) : (
      <Card style={{ padding: 4, marginBottom: mode === "pick" ? 16 : 0 }}>
        {shown.map((ex, i) => (
          <div
            key={ex.key}
            onClick={mode === "pick" ? undefined : () => setSelected(ex)}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderBottom: i < shown.length - 1 ? "1px solid " + COLORS.border : "none", cursor: mode === "pick" ? "default" : "pointer" }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <BodyThumb ex={ex} />
              <div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{nameOf(ex)}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim, marginTop: 2 }}>{cueOf(ex)}</div>
              </div>
            </div>
            {mode === "pick" ? (
              <div onClick={() => onAdd(ex)} style={{ width: 30, height: 30, borderRadius: 9, background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, cursor: "pointer" }}>
                <Plus size={15} color={COLORS.gold} />
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                <span onClick={(e) => { e.stopPropagation(); onToggleFav(ex.key); }} aria-label={t.libFavs} style={{ cursor: "pointer", fontSize: 18, lineHeight: 1, color: favs.includes(ex.key) ? COLORS.gold : COLORS.dim }}>
                  {favs.includes(ex.key) ? "★" : "☆"}
                </span>
                <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)" }} />
              </div>
            )}
          </div>
        ))}
        {visibleCount < results.length && <div ref={moreRef} style={{ height: 8 }} />}
      </Card>
      )}

      {mode === "pick" && results.length > 0 && (
        <button onClick={onFinishPicking} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
          {t.finishPicking}
        </button>
      )}
    </div>
  );
}

/* ---------------- Plan builder ---------------- */

// Wochentage Mo..So (JS-getDay-Nummern) + lokalisierte Kurznamen für die Plan-Tage
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const wdShort = (wd, lang) => new Date(2026, 10, 1 + wd).toLocaleDateString(localeOf(lang), { weekday: "short" }).replace(/\.$/, "");
const wdLong = (wd, lang) => new Date(2026, 10, 1 + wd).toLocaleDateString(localeOf(lang), { weekday: "long" });
// Ein Plan-Tag kann auf mehreren Wochentagen liegen (z. B. Push Mo+Do); alte Pläne hatten nur d.wd
const wdsOf = (d) => (Array.isArray(d.wds) ? d.wds : d.wd != null ? [d.wd] : []);

function PlanBuilder({ t, lang, name, setName, days, setDays, selectedDay, setSelectedDay, onOpenLibraryForDay, onSave }) {
  const [saved, setSaved] = useState(false);
  const selWds = WEEKDAY_ORDER.filter((wd) => days.some((d) => wdsOf(d).includes(wd)));
  // "Gleich": ein Trainingstag liegt auf mehreren Wochentagen. Sonst eigenes Training pro Tag.
  const [same, setSame] = useState(() => days.length === 1 && wdsOf(days[0]).length > 1);
  const newId = () => Date.now() + Math.floor(Math.random() * 1000);

  const toggleWd = (wd) => {
    const on = selWds.includes(wd);
    if (same) {
      const base = days[0] || { id: newId(), name: "", exercises: [] };
      const w = on ? wdsOf(base).filter((x) => x !== wd) : [...wdsOf(base), wd];
      setDays([{ ...base, wd: undefined, wds: w }, ...days.slice(1)]);
      return;
    }
    if (on) {
      setDays(days.flatMap((d) => {
        if (!wdsOf(d).includes(wd)) return [d];
        const rest = wdsOf(d).filter((x) => x !== wd);
        return rest.length ? [{ ...d, wd: undefined, wds: rest }] : [];
      }));
    } else {
      const id = newId();
      setDays([...days, { id, name: "", exercises: [], wds: [wd] }]);
    }
  };

  const setMode = (toSame) => {
    if (toSame === same) return;
    setSame(toSame);
    if (!days.length) return;
    if (toSame) {
      const base = days.find((d) => d.exercises.length) || days[0];
      setDays([{ ...base, wd: undefined, wds: selWds }]);
    } else {
      // Aufteilen: jeder Wochentag bekommt eine eigene Kopie, danach einzeln anpassbar
      const out = [];
      days.forEach((d) => {
        const w = wdsOf(d);
        if (!w.length) out.push(d);
        w.forEach((wd, i) => out.push({ ...d, id: i === 0 ? d.id : newId(), wd: undefined, wds: [wd], exercises: [...d.exercises] }));
      });
      setDays(out);
    }
  };

  const patchDay = (id, p) => setDays(days.map((d) => (d.id === id ? { ...d, ...p } : d)));
  const removeExercise = (dayId, idx) => setDays(days.map((d) => (d.id === dayId ? { ...d, exercises: d.exercises.filter((_, i) => i !== idx) } : d)));
  const firstWd = (d) => { const w = wdsOf(d); return w.length ? Math.min(...w.map((x) => WEEKDAY_ORDER.indexOf(x))) : 99; };
  const cards = [...days].sort((a, b) => firstWd(a) - firstWd(b));
  const canSave = selWds.length > 0 && days.some((d) => wdsOf(d).length && d.exercises.length > 0);
  const label = { fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text, marginBottom: 10 };

  return (
    <div data-plan-builder style={{ padding: "0 20px 24px" }}>
      {days.length === 0 && (
        <div data-plan-templates style={{ marginBottom: 20 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, marginBottom: 8 }}>{t.tplTitle}</div>
          {PLAN_TEMPLATES.map((p) => {
            const L = p[lang === "de" ? "de" : "en"];
            return (
              <div
                key={p.id}
                data-template={p.id}
                onClick={() => {
                  const b = buildFromTemplate(p, lang, EXERCISE_LIBRARY);
                  const SPREAD = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };
                  const spread = SPREAD[b.days.length] || [];
                  setName(b.name);
                  setSame(false);
                  setDays(b.days.map((d, i) => (spread[i] != null ? { ...d, wd: undefined, wds: [spread[i]] } : d)));
                  setSelectedDay(null);
                }}
                style={{ background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "12px 14px", marginBottom: 8, cursor: "pointer" }}
              >
                <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{L.name}</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 2 }}>{L.sub}</div>
              </div>
            );
          })}
          <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "14px 0 4px" }}>{t.tplOr}</div>
        </div>
      )}
      {days.length > 0 && (
        <div data-plan-back onClick={() => { setDays([]); setName(""); setSelectedDay(null); setSame(false); }} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer", marginBottom: 12 }}>
          ← {t.tplTitle}
        </div>
      )}

      {/* 1. Name */}
      <div style={{ marginBottom: 18 }}>
        <TextField value={name} onChange={setName} placeholder={t.planNamePlaceholder} />
      </div>

      {/* 2. Trainingstage */}
      <div style={label}>{t.pbDaysQ}</div>
      <div data-pb-days style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 14 }}>
        {WEEKDAY_ORDER.map((wd) => {
          const on = selWds.includes(wd);
          return (
            <div key={wd} data-pb-wd={wd} onClick={() => toggleWd(wd)} style={{ textAlign: "center", padding: "11px 0", borderRadius: 12, cursor: "pointer", fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: on ? COLORS.bg : COLORS.text, background: on ? COLORS.gold : COLORS.raised, border: "1px solid " + (on ? COLORS.gold : COLORS.border) }}>
              {wdShort(wd, lang).slice(0, 2)}
            </div>
          );
        })}
      </div>

      {/* 3. Gleich oder pro Tag anders */}
      {selWds.length > 1 && (
        <div data-pb-mode style={{ display: "flex", background: COLORS.raised, borderRadius: 12, padding: 3, marginBottom: 16 }}>
          {[[false, t.pbDiff], [true, t.pbSame]].map(([v, l]) => (
            <div key={String(v)} data-pb-mode-opt={v ? "same" : "diff"} onClick={() => setMode(v)} style={{ flex: 1, textAlign: "center", padding: "9px 6px", borderRadius: 10, cursor: "pointer", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: same === v ? COLORS.bg : COLORS.dim, background: same === v ? COLORS.gold : "transparent" }}>
              {l}
            </div>
          ))}
        </div>
      )}

      {/* 4. Pro Trainingstag: Name + Übungen */}
      {selWds.length === 0 && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 16 }}>{t.pbPickDays}</div>}
      {cards.map((d) => {
        const w = wdsOf(d);
        const head = !w.length ? t.pbOther : same && w.length > 1 ? t.pbEveryDay + " · " + w.sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b)).map((x) => wdShort(x, lang)).join(", ") : w.map((x) => wdLong(x, lang)).join(", ");
        return (
          <div key={d.id} data-pb-day={d.id}><Card style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ flex: 1, fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 800, color: COLORS.gold }}>{head}</span>
              {!w.length && <Trash2 size={15} color={COLORS.dim} onClick={() => setDays(days.filter((x) => x.id !== d.id))} style={{ cursor: "pointer" }} />}
            </div>
            <input data-pb-dayname value={d.name} onChange={(e) => patchDay(d.id, { name: e.target.value.slice(0, 40) })} placeholder={t.pbDayNamePh} style={{ width: "100%", boxSizing: "border-box", background: COLORS.raised, border: "1px solid " + COLORS.border, borderRadius: 10, padding: "9px 12px", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 13.5, marginBottom: 10, outline: "none" }} />
            {d.exercises.length === 0 ? (
              <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 8 }}>{t.pbNoEx}</div>
            ) : (
              d.exercises.map((ex, i) => (
                <div key={i} data-pb-ex style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 2px", borderTop: i ? "1px solid " + COLORS.border : "none" }}>
                  <span style={{ width: 18, fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.dim }}>{i + 1}</span>
                  <span style={{ flex: 1, fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{lang === "de" ? ex.nameDe : ex.name}</span>
                  <X size={15} color={COLORS.dim} onClick={() => removeExercise(d.id, i)} style={{ cursor: "pointer", flexShrink: 0 }} />
                </div>
              ))
            )}
            <div data-pb-add onClick={() => { setSelectedDay(d.id); onOpenLibraryForDay(d.id); }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 8, padding: "9px 0", borderRadius: 10, background: COLORS.raised, cursor: "pointer", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold }}>
              <Plus size={14} /> {t.addExerciseToDay}
            </div>
          </Card></div>
        );
      })}

      <button
        data-pb-save
        disabled={!canSave}
        onClick={() => {
          // Leere Tagesnamen mit dem Wochentag füllen, leerer Planname mit "Mein Plan"
          const filled = days.filter((d) => wdsOf(d).length || d.exercises.length).map((d) => (d.name.trim() ? d : { ...d, name: wdsOf(d).length === 1 ? wdLong(wdsOf(d)[0], lang) : name.trim() || t.pbDefaultName }));
          setDays(filled);
          const nm = name.trim() || t.pbDefaultName;
          if (!name.trim()) setName(nm);
          setTimeout(() => onSave(nm, filled), 0);
          setSaved(true);
          setTimeout(() => setSaved(false), 1200);
        }}
        style={{ width: "100%", marginTop: 6, background: !canSave ? COLORS.raised : COLORS.gold, color: !canSave ? COLORS.dim : COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: !canSave ? "default" : "pointer" }}
      >
        {saved ? t.planSaved : t.savePlan}
      </button>
    </div>
  );
}

/* ---------------- Settings ---------------- */

function BackupCard({ t, lang = "de", premium = false, onUpsell = () => {} }) {
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);
  const collect = () => {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("asfit.")) data[k] = localStorage.getItem(k);
    }
    return JSON.stringify({ app: "asfit", version: 1, exportedAt: new Date().toISOString(), data });
  };
  const flash = (m) => {
    setMsg(m);
    setTimeout(() => setMsg(null), 2500);
  };
  const markBackup = () => localStorage.setItem("asfit.lastBackup", String(Date.now()));
  // iPhone: the share sheet offers "Save to Files" / iCloud Drive — the practical cloud copy.
  const shareFile = async () => {
    const name = "asfit-backup-" + new Date().toLocaleDateString("sv") + ".json";
    try {
      if (IS_NATIVE_APP) {
        await shareBlobNative(new Blob([collect()], { type: "application/json" }), name, "ASFIT Backup");
        markBackup();
        flash(t.backupDone);
        return;
      }
      const file = new File([collect()], name, { type: "application/json" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "ASFIT Backup" });
        markBackup();
        flash(t.backupDone);
      } else {
        exportFile();
      }
    } catch (err) {
      const m = String((err && err.message) || err).toLowerCase();
      if (err && err.name !== "AbortError" && !m.includes("cancel")) exportFile();
    }
  };
  const exportFile = () => {
    markBackup();
    const blob = new Blob([collect()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asfit-backup-" + new Date().toLocaleDateString("sv") + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(collect());
      markBackup();
      flash(t.backupCopied);
    } catch {
      flash(t.backupCopyFailed);
    }
  };
  // tables for Excel / Numbers / Sheets
  const csv = (kind) => {
    const rd = (k, d) => {
      try {
        const v = JSON.parse(localStorage.getItem("asfit." + k));
        return v === null || v === undefined ? d : v;
      } catch {
        return d;
      }
    };
    let rows;
    if (kind === "food") {
      const tm = rd("meals", null);
      rows = foodRows(rd("daily", {}), tm && tm.d, tm && tm.v, lang);
    } else if (kind === "body") rows = bodyRows(rd("weightLog", []), rd("measures", []), lang);
    else
      rows = workoutRows(rd("workoutHistory", []), (k) => {
        const e = EXERCISE_LIBRARY.find((x) => x.key === k);
        return e ? (lang === "de" ? e.nameDe : e.name) : k;
      });
    const blob = new Blob([toCsv(csvHeader(kind, lang), rows, lang)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asfit-" + kind + "-" + new Date().toLocaleDateString("sv") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash(rows.length ? t.csvDone.replace("{n}", rows.length) : t.csvEmpty);
  };
  const onImport = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.app !== "asfit" || typeof parsed.data !== "object") throw new Error("bad");
      Object.entries(parsed.data).forEach(([k, v]) => {
        if (k.startsWith("asfit.") && typeof v === "string") localStorage.setItem(k, v);
      });
      flash(t.backupImported);
      setTimeout(() => window.location.reload(), 700);
    } catch {
      flash(t.backupBad);
    }
  };
  const btn = { flex: 1, background: COLORS.raised, border: "1px solid " + COLORS.border, color: COLORS.gold, borderRadius: 10, padding: "10px 6px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 12, cursor: "pointer" };
  return (
    <div style={{ padding: "13px 4px", borderTop: "1px solid " + COLORS.border }}>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text, marginBottom: 10 }}>{t.backupTitle}</div>
      <button onClick={shareFile} style={{ ...btn, width: "100%", flex: "none", marginBottom: 8, background: COLORS.gold, color: COLORS.bg, border: "none" }}>{t.backupShare}</button>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <button onClick={exportFile} style={btn}>{t.backupExport}</button>
        <button onClick={copy} style={btn}>{t.backupCopy}</button>
      </div>
      <button onClick={() => fileRef.current && fileRef.current.click()} style={{ ...btn, width: "100%", flex: "none" }}>{t.backupImport}</button>
      <input ref={fileRef} type="file" accept="application/json,.json" onChange={onImport} style={{ display: "none" }} />
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "14px 0 8px" }}>{t.csvTitle}</div>
      {/* CSV-Export ist Premium; das normale Backup (JSON) bleibt für alle kostenlos */}
      {premium ? (
        <div style={{ display: "flex", gap: 8 }}>
          <button data-csv="food" onClick={() => csv("food")} style={btn}>{t.csvFood}</button>
          <button data-csv="body" onClick={() => csv("body")} style={btn}>{t.csvBody}</button>
          <button data-csv="workouts" onClick={() => csv("workouts")} style={btn}>{t.csvWorkouts}</button>
        </div>
      ) : (
        <PremiumLock t={t} label={t.csvTitle} onUpsell={onUpsell} />
      )}
      {msg && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.gold, marginTop: 8 }}>{msg}</div>}
    </div>
  );
}

function ConnectionsScreen({ t, info, native, onConnect }) {
  const isIos = Capacitor.getPlatform() === "ios";
  const rows = [
    { key: "steps", label: t.connSteps },
    { key: "weight", label: t.connWeight },
    { key: "workouts", label: t.connWorkouts },
  ];
  return (
    <div style={{ padding: "0 20px 24px" }}>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, marginBottom: 14, lineHeight: 1.5 }}>{t.connIntro}</div>
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, minWidth: 0 }}>{native ? HEALTH_STORE_NAME : "Health Connect / Apple Health"}</div>
          <span style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, color: info.connected ? COLORS.gold : COLORS.dim }}>{info.connected ? "● " + t.connStatusOn : "○ " + t.connStatusOff}</span>
        </div>
        {!native && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginBottom: 12 }}>{t.connWebOnly}</div>}
        {native && info.unavailable && <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.coral, marginBottom: 12 }}>{t.connUnavailable}</div>}
        {native && info.lastError && !info.connected && (
          /* Der echte Fehlertext des Systems — macht "verbinden geht nicht" diagnostizierbar */
          <div data-health-error style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.coral, marginBottom: 12, wordBreak: "break-word" }}>{info.lastError}</div>
        )}
        <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.dim, marginBottom: 6 }}>{t.connData}</div>
        {rows.map((r) => {
          const on = info.granted.includes(r.key);
          return (
            <div key={r.key} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>
              <span>{r.label}</span>
              <span style={{ color: on ? COLORS.gold : COLORS.dim }}>{on ? "✓" : t.connDenied}</span>
            </div>
          );
        })}
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, margin: "10px 0 12px" }}>
          {t.connLast}: {info.lastSync ? new Date(info.lastSync).toLocaleString() : t.connNever}
        </div>
        <button
          onClick={onConnect}
          disabled={!native}
          style={{ width: "100%", background: native ? COLORS.gold : COLORS.raised, color: native ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: native ? "pointer" : "default" }}
        >
          {info.connected ? t.connSync : t.connConnect}
        </button>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: COLORS.text, marginBottom: 6 }}>{t.connOthersTitle}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.5 }}>{!native ? t.connOthersWeb : isIos ? t.connOthersIos : t.connOthersAndroid}</div>
      </Card>
      {/* Hinweis entfernt: die iPhone-App existiert inzwischen (TestFlight seit 20.11.26) */}
    </div>
  );
}

function SettingsGroup({ title, children }) {
  const kids = Children.toArray(children);
  return (
    <div style={{ marginBottom: 22 }}>
      {title && <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, margin: "0 6px 8px" }}>{title}</div>}
      <Card style={{ padding: 0, overflow: "hidden" }}>{kids.map((k, i) => cloneElement(k, { first: i === 0 }))}</Card>
    </div>
  );
}

// ---------- Sharing: plans, meals, days, recipes, pantry folders and the week duel ----------
// No account and no server: whatever is shared becomes a link / code that the other person imports in
// the app. Everything that comes in is treated as untrusted and cleaned in sanitizeShare().
const SHARE_BASE = "https://asmarfit-project.onrender.com/";

async function encodeShare(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  let bytes = raw;
  let prefix = "j";
  if (typeof CompressionStream !== "undefined") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const w = cs.writable.getWriter();
      w.write(raw);
      w.close();
      const out = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      if (out.length < raw.length) {
        bytes = out;
        prefix = "z";
      }
    } catch {
      /* uncompressed is fine */
    }
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return prefix + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function decodeShare(code) {
  const c = String(code || "").trim();
  const prefix = c[0];
  const body = c.slice(1);
  if ((prefix !== "j" && prefix !== "z") || !/^[A-Za-z0-9_-]{8,60000}$/.test(body)) throw new Error("bad");
  const bin = atob(body.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (body.length % 4)) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  let raw = bytes;
  if (prefix === "z") {
    if (typeof DecompressionStream === "undefined") throw new Error("bad");
    const ds = new DecompressionStream("deflate-raw");
    const w = ds.writable.getWriter();
    w.write(bytes).catch(() => {});
    w.close().catch(() => {});
    const reader = ds.readable.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 300000) throw new Error("too_big"); // guards against zip-bomb style codes
      chunks.push(value);
    }
    raw = new Uint8Array(size);
    let off = 0;
    for (const ch of chunks) {
      raw.set(ch, off);
      off += ch.length;
    }
  }
  const obj = JSON.parse(new TextDecoder().decode(raw));
  if (!obj || obj.v !== 1 || typeof obj.t !== "string") throw new Error("bad");
  return obj;
}

// finds the code in a pasted link or message (…#s=CODE, or a bare code)
function extractShareCode(text) {
  const s = String(text || "");
  const m = s.match(/#s=([A-Za-z0-9_-]+)/);
  if (m) return m[1];
  const bare = s.trim().match(/^([jz][A-Za-z0-9_-]{12,})$/);
  if (bare) return bare[1];
  const last = s.trim().split(/\s+/).pop() || "";
  return /^[jz][A-Za-z0-9_-]{20,}$/.test(last) ? last : null;
}

const shStr = (v, n) => String(v == null ? "" : v).slice(0, n);
const shNum = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
const shFoodIn = (x) => ({ name: shStr(x && x.n, 80) || "?", kcal: Math.round(shNum(x && x.k, 20000)), protein: Math.round(shNum(x && x.p, 2000) * 10) / 10, carbs: Math.round(shNum(x && x.c, 5000) * 10) / 10, fat: Math.round(shNum(x && x.f, 2000) * 10) / 10, ...(x && x.g > 0 ? { grams: shNum(x.g, 5000), unit: x.u === "ml" ? "ml" : "g" } : {}) });
const shFoodOut = (f) => ({ n: shStr(f.name, 80), k: Math.round(f.kcal || 0), p: f.protein || 0, c: f.carbs || 0, f: f.fat || 0, g: f.grams || 0, u: f.unit === "ml" ? "ml" : "g" });

// Cleans anything that arrives from outside into the shapes the app uses; null = not usable.
function sanitizeShare(o) {
  if (!o || o.v !== 1) return null;
  const from = shStr(o.n, 30);
  const foods = (arr) => (Array.isArray(arr) ? arr : []).slice(0, 60).map(shFoodIn);
  switch (o.t) {
    case "plan": {
      const days = (Array.isArray(o.d) ? o.d : [])
        .slice(0, 14)
        .map((d, i) => ({ id: "d" + i + Date.now().toString(36), name: shStr(d && d.n, 30) || "Day " + (i + 1), exercises: (Array.isArray(d && d.e) ? d.e : []).slice(0, 30).map((k) => EXERCISE_LIBRARY.find((e) => e.key === k)).filter(Boolean) }))
        .filter((d) => d.exercises.length);
      return days.length ? { t: "plan", from, name: shStr(o.p, 40) || "Plan", days } : null;
    }
    case "meal": {
      const items = foods(o.f);
      return items.length ? { t: "meal", from, title: shStr(o.title, 40), slot: ["breakfast", "lunch", "dinner", "snacks"].includes(o.slot) ? o.slot : null, items } : null;
    }
    case "day": {
      const slots = {};
      let n = 0;
      for (const k of ["breakfast", "lunch", "dinner", "snacks"]) {
        slots[k] = foods(o.m && o.m[k]);
        n += slots[k].length;
      }
      return n ? { t: "day", from, slots } : null;
    }
    case "recipe": {
      const r = o.r || {};
      const ingredients = (Array.isArray(r.i) ? r.i : []).slice(0, 40).map((x) => shStr(x, 120)).filter(Boolean);
      if (!r.name || !ingredients.length) return null;
      return { t: "recipe", from, r: { name: shStr(r.name, 80), category: ["breakfast", "lunch", "dinner", "snacks"].includes(r.category) ? r.category : "lunch", kcal: Math.round(shNum(r.kcal, 20000)), protein: Math.round(shNum(r.protein, 2000)), carbs: Math.round(shNum(r.carbs, 5000)), fat: Math.round(shNum(r.fat, 2000)), ingredients } };
    }
    case "chal": {
      const p = o.p || {};
      const wk = shStr(o.wk, 10);
      if (!/^\d{4}-W\d{2}$/.test(wk)) return null;
      return { t: "chal", from, id: shStr(o.id, 24) || shStr(o.n, 30), ts: Number(o.ts) || Date.now(), wk, p: { tr: Math.round(shNum(p.tr, 99)), days: Math.round(shNum(p.days, 7)) } };
    }
    case "pantry": {
      const f = o.f || {};
      const items = (Array.isArray(f.items) ? f.items : []).slice(0, 60).map((i) => ({ name: shStr(i && i.n, 80), per100: { kcal: shNum(i && i.p && i.p.kcal, 2000), protein: shNum(i && i.p && i.p.protein, 200), carbs: shNum(i && i.p && i.p.carbs, 200), fat: shNum(i && i.p && i.p.fat, 200) }, unit: i && i.u === "ml" ? "ml" : "g", grams: Math.max(1, shNum(i && i.g, 5000)) })).filter((i) => i.name);
      return items.length ? { t: "pantry", from, folder: { name: shStr(f.name, 40) || "Pantry", emoji: PANTRY_EMOJIS.includes(f.emoji) ? f.emoji : "🥫", items } } : null;
    }
    case "ex": {
      const e = EXERCISE_LIBRARY.find((x) => x.key === o.k);
      return e ? { t: "ex", from, key: e.key } : null;
    }
    case "hist": {
      // the last workouts of a friend: date, minutes, volume and the sets as [key, kg, reps]
      const key = (k) => (/^[A-Za-z0-9_]{1,40}$/.test(String(k)) ? String(k) : null);
      const workouts = (Array.isArray(o.w) ? o.w : [])
        .slice(0, 10)
        .map((w) => {
          const d = new Date(w && w.d);
          if (!w || isNaN(d.getTime())) return null;
          const sets = (Array.isArray(w.s) ? w.s : [])
            .slice(0, 40)
            .map((x) => (Array.isArray(x) && key(x[0]) ? { exerciseKey: key(x[0]), weight: Math.round(shNum(x[1], 2000) * 10) / 10, reps: Math.round(shNum(x[2], 999)) } : null))
            .filter(Boolean);
          const cardio = (Array.isArray(w.c) ? w.c : [])
            .slice(0, 10)
            .map((x) => (Array.isArray(x) && key(x[0]) && Number(x[1]) > 0 ? { exerciseKey: key(x[0]), minutes: Math.round(shNum(x[1], 1440)) } : null))
            .filter(Boolean);
          return { dateISO: d.toISOString(), minutes: Math.round(shNum(w.m, 1440)), volumeKg: Math.round(shNum(w.v, 1000000)), sets, cardio };
        })
        .filter(Boolean);
      return workouts.length ? { t: "hist", from, id: shStr(o.id, 24) || from, ts: Number(o.ts) || Date.now(), plan: shStr(o.p, 40), workouts } : null;
    }
    case "duel": {
      const s = o.s || {};
      const bests = {};
      Object.entries(o.b && typeof o.b === "object" ? o.b : {}).slice(0, 80).forEach(([k, v]) => {
        if (/^[A-Za-z0-9_]{1,40}$/.test(k) && Number(v) > 0) bests[k] = Math.min(2000, Number(v));
      });
      return {
        t: "duel",
        from,
        id: shStr(o.id, 24) || shStr(o.n, 30),
        ts: Number(o.ts) || Date.now(),
        stats: {
          tr: Math.round(shNum(s.tr, 100)),
          vol: Math.round(shNum(s.vol, 1000000)),
          min: Math.round(shNum(s.min, 20000)),
          str: Math.round(shNum(s.str, 5000)),
          days: Math.round(shNum(s.days, 7)),
          steps: Math.round(shNum(s.steps, 200000)),
          // Ernährungs-Kategorien nur übernehmen, wenn der Code sie mitbringt (ältere App-Versionen kennen sie nicht)
          ...(s.pd !== undefined ? { pd: Math.round(shNum(s.pd, 7)), wd: Math.round(shNum(s.wd, 7)) } : {}),
        },
        bests,
        // Mini-Profilbild des Freundes (optional, streng geprüft: nur kleines JPEG-Data-URL)
        avatar: typeof o.a === "string" && o.a.length <= 12000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(o.a) ? o.a : null,
      };
    }
    default:
      return null;
  }
}

const sumKcal = (items) => items.reduce((s, i) => s + (i.kcal || 0), 0);

// Asks what to do with something somebody shared.
function ShareImportModal({ t, lang, item, onImport, onClose }) {
  const [slot, setSlot] = useState(item.slot || mealKeyForNow());
  // Rezept-Import: Portionen direkt beim Import anpassen (skaliert Nährwerte + Mengen)
  const [portions, setPortions] = useState(1);
  const needsSlot = item.t === "meal" || item.t === "day";
  const slots = [
    { key: "breakfast", label: t.breakfast },
    { key: "lunch", label: t.lunch },
    { key: "dinner", label: t.dinner },
    { key: "snacks", label: t.snacks },
  ];
  const typeLabel = { plan: t.shareTypePlan, meal: t.shareTypeMeal, day: t.shareTypeDay, recipe: t.shareTypeRecipe, pantry: t.shareTypePantry, duel: t.shareTypeDuel, ex: t.shareTypeEx, hist: t.shareTypeHist, chal: t.shareTypeChal }[item.t];
  let lines = [];
  if (item.t === "plan") lines = [item.name, ...item.days.map((d) => d.name + " · " + d.exercises.length + " " + exWord(t, d.exercises.length))];
  else if (item.t === "meal") lines = [item.title || t.shareTypeMeal, item.items.length + " " + t.pantryItemMany + " · " + sumKcal(item.items) + " kcal"];
  else if (item.t === "day") {
    const all = Object.values(item.slots).flat();
    lines = [all.length + " " + t.pantryItemMany + " · " + sumKcal(all) + " kcal"];
  } else if (item.t === "recipe") lines = [item.r.name, item.r.kcal + " kcal " + t.perServing];
  else if (item.t === "pantry") lines = [item.folder.emoji + " " + item.folder.name, item.folder.items.length + " " + t.pantryItemMany];
  else if (item.t === "duel") lines = [item.from || "?", item.stats.tr + "× " + t.duelTrainings + " · " + item.stats.vol + " kg"];
  else if (item.t === "chal") lines = [item.from || "?", item.p.tr + "× " + t.duelTrainings + " · " + item.p.days + " " + t.duelTracked + " (" + item.wk + ")"];
  else if (item.t === "hist") lines = [(item.from || "?") + (item.plan ? " · " + item.plan : ""), item.workouts.length + "× " + t.duelTrainings + " · " + item.workouts.reduce((a, w) => a + w.volumeKg, 0) + " kg"];
  else if (item.t === "ex") {
    const e = EXERCISE_LIBRARY.find((x) => x.key === item.key);
    lines = e ? [lang === "de" ? e.nameDe : e.name, lang === "de" ? e.cueDe : e.cue] : [];
  }
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(22,26,29,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.bg, borderRadius: 24, padding: "24px 22px", width: "100%", maxWidth: 340 }}>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim }}>{t.shareFrom.replace("{n}", item.from || "?")}</div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 800, color: COLORS.text, margin: "4px 0 10px" }}>{typeLabel}</div>
        {lines.map((l, i) => (
          <div key={i} style={{ fontFamily: i === 0 ? "var(--f-display)" : "var(--f-text)", fontSize: i === 0 ? 14 : 13, fontWeight: i === 0 ? 600 : 400, color: i === 0 ? COLORS.text : COLORS.dim, marginBottom: 3 }}>{l}</div>
        ))}
        {item.t === "plan" && <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.coral, marginTop: 8 }}>{t.sharePlanReplace}</div>}
        {needsSlot && (
          <>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "14px 0 8px" }}>{t.myMealsPick}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {slots.map((sl) => (
                <Chip key={sl.key} label={sl.label} active={slot === sl.key} onClick={() => setSlot(sl.key)} />
              ))}
            </div>
          </>
        )}
        {item.t === "recipe" && (
          <>
            <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "14px 0 8px" }}>{t.sharePortions}</div>
            <div data-portions style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[0.5, 1, 1.5, 2, 3].map((p) => (
                <Chip key={p} label={dec(p) + "×"} active={portions === p} onClick={() => setPortions(p)} />
              ))}
            </div>
          </>
        )}
        <button onClick={() => onImport(item, slot, portions)} style={{ width: "100%", marginTop: 18, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}>
          {item.t === "ex" ? t.libAddFav : t.shareImport}
        </button>
        <button onClick={onClose} style={{ width: "100%", marginTop: 8, background: "transparent", color: COLORS.dim, border: "none", padding: "10px 18px", fontFamily: "var(--f-text)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
          {t.shareDiscard}
        </button>
      </div>
    </div>
  );
}

const DUEL_CATS = [
  { k: "tr", label: "duelTrainings", unit: "" },
  { k: "vol", label: "duelVolume", unit: "kg" },
  { k: "min", label: "duelMinutes", unit: "min" },
  { k: "days", label: "duelTracked", unit: "/7" },
  { k: "str", label: "duelStreak", unit: "" },
  { k: "steps", label: "duelSteps", unit: "" },
  // Ernährungs-Duell: Konsequenz-Werte, optional (nur wenn beide Seiten sie haben)
  { k: "pd", label: "duelProtein", unit: "/7", opt: true },
  { k: "wd", label: "duelWater", unit: "/7", opt: true },
];

// optionale Kategorien zählen nur, wenn beide Stände sie kennen (faire Duelle mit älteren App-Versionen)
const duelCatActive = (c, mine, theirs) => !c.opt || (mine[c.k] !== undefined && theirs[c.k] !== undefined);

function duelScore(mine, theirs) {
  let me = 0;
  let them = 0;
  DUEL_CATS.forEach((c) => {
    if (!duelCatActive(c, mine, theirs)) return;
    const a = mine[c.k] || 0;
    const b = theirs[c.k] || 0;
    if (a > b) me += 1;
    else if (b > a) them += 1;
    else {
      me += 0.5;
      them += 0.5;
    }
  });
  return { me, them };
}

// Runder Avatar mit Initiale als Ersatz, für die "Du vs Freund"-Darstellung
function AvatarCircle({ url, name, size = 40, ring = COLORS.border }) {
  if (url) return <img src={url} alt="" style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0, border: `2px solid ${ring}` }} />;
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", flexShrink: 0, background: COLORS.raised, border: `2px solid ${ring}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--f-display)", fontSize: size * 0.42, fontWeight: 700, color: COLORS.dim }}>
      {(String(name || "?").trim()[0] || "?").toUpperCase()}
    </div>
  );
}

function FriendsScreen({ t, lang, myName, setMyName, myAvatar = null, myStats, rivals, duelSent = null, needsReply = false, onDismissPending = () => {}, onShareMine, onShareHistory, onImportText, onRemove, feeds = [], onRemoveFeed, myHistoryCount = 0, challenge = null, myChal = { tr: 0, days: 0 }, onShareChallenge = () => {}, onRemoveChallenge = () => {} }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState(null);
  const ageText = (ts) => {
    const d = Math.floor((Date.now() - ts) / 86400000);
    return d <= 0 ? t.diaryToday : d === 1 ? t.diaryYesterday : lang === "de" ? "vor " + d + " Tagen" : d + " days ago";
  };
  const doImport = async () => {
    const res = await onImportText(text);
    if (res && res.ok) {
      setText("");
      setMsg(null);
    } else setMsg(t.friendsBadCode);
  };
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  // ohne Namen sieht der Freund nur "?" — darum vor dem Teilen nach dem Namen fragen
  const [nameMissing, setNameMissing] = useState(false);
  const needName = () => {
    if (String(myName || "").trim()) return false;
    setNameMissing(true);
    const el = document.querySelector("[data-my-name]");
    if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus(); }
    return true;
  };
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ ...small, lineHeight: 1.5, marginBottom: 14 }}>{t.friendsIntro}</div>

      <Card style={{ marginBottom: 14 }}>
        {/* Du-Zeile mit Profilbild, damit man sich selbst sieht wie der Freund einen sieht */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <AvatarCircle url={myAvatar} name={myName || t.duelYou} size={52} ring={COLORS.gold} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...small, fontSize: 11.5, marginBottom: 4 }}>{t.friendsName}</div>
            <input data-my-name value={myName} placeholder={t.friendsNamePh || ""} onChange={(e) => { setMyName(e.target.value.slice(0, 30)); setNameMissing(false); }} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", border: nameMissing ? "1.5px solid " + COLORS.coral : numInputStyle.border }} />
            {nameMissing && <div style={{ ...small, fontSize: 11.5, color: COLORS.coral, marginTop: 4 }}>{t.friendsNameNeeded}</div>}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 12 }}>
          {[
            [myStats.tr, t.duelTrainings],
            [myStats.vol, "kg"],
            [myStats.days + "/7", t.duelTracked],
          ].map(([v, l], i) => (
            <div key={i} style={{ background: COLORS.raised, borderRadius: 12, padding: "9px 4px", textAlign: "center" }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{v}</div>
              <div style={{ ...small, fontSize: 10.5, marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>
        <button onClick={() => (needName() ? null : onShareMine())} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
          {t.friendsShareMine}
        </button>
        <button data-share-history onClick={() => (needName() ? null : onShareHistory())} disabled={!myHistoryCount} style={{ width: "100%", marginTop: 8, background: COLORS.raised, color: myHistoryCount ? COLORS.gold : COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: myHistoryCount ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
          <Share2 size={14} /> {t.friendsShareHistory}{myHistoryCount ? " (" + Math.min(10, myHistoryCount) + ")" : ""}
        </button>
      </Card>

      {/* Kurz erklärt in 3 Schritten — nur solange noch kein Duell läuft, damit jeder draus kommt */}
      {rivals.length === 0 && (
        <Card data-friends-how style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>{t.friendsHowTitle}</div>
          {[t.friendsHow1, t.friendsHow2, t.friendsHow3].map((s, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: i < 2 ? 10 : 0 }}>
              <div style={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, background: COLORS.goldSoft, color: COLORS.gold, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700 }}>{i + 1}</div>
              <div style={{ ...small, lineHeight: 1.45, paddingTop: 2 }}>{s}</div>
            </div>
          ))}
        </Card>
      )}

      {/* Angefragte Seite: Stand zurückschicken, damit BEIDE das Duell sehen */}
      {needsReply && (
        <Card data-duel-reply style={{ marginBottom: 14, border: `1.5px solid ${COLORS.gold}` }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>{t.friendsReplyTitle}</div>
          <div style={{ ...small, lineHeight: 1.45, marginBottom: 10 }}>{t.friendsReplyHint}</div>
          <button onClick={() => (needName() ? null : onShareMine())} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
            {t.friendsShareMine}
          </button>
        </Card>
      )}

      {/* Mein gesendetes Duell: erscheint sofort bei mir, nicht erst beim Freund */}
      {duelSent && (
        <Card data-duel-pending style={{ marginBottom: 14, border: `1.5px dashed ${COLORS.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <AvatarCircle url={myAvatar} name={myName || t.duelYou} size={38} ring={COLORS.gold} />
            <span style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.dim }}>vs</span>
            <AvatarCircle url={null} name="?" size={38} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>⏳ {t.friendsPendingTitle}</div>
              <div style={{ ...small, fontSize: 11.5 }}>{t.friendsAsOf.replace("{d}", ageText(duelSent.ts))}</div>
            </div>
          </div>
          <div style={{ ...small, lineHeight: 1.45 }}>{t.friendsPendingBody}</div>
          <div onClick={onDismissPending} style={{ ...small, fontSize: 11.5, marginTop: 8, cursor: "pointer", textAlign: "right" }}>{t.friendsRemove}</div>
        </Card>
      )}

      <Card data-challenge style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.chalTitle}</div>
        <div style={{ ...small, marginTop: 2, marginBottom: 12 }}>{t.chalGoal.replace("{tr}", CHALLENGE_GOAL.tr).replace("{d}", CHALLENGE_GOAL.days)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
          {[
            { name: t.duelYou, p: myChal, stale: false, done: challengeDone(myChal) },
            challenge
              ? { name: challenge.friendName, p: challenge.theirP, stale: challenge.wk !== isoWeekKey(), done: challengeDone(challenge.theirP) }
              : null,
          ].map((side, i) =>
            side ? (
              <div key={i} style={{ background: COLORS.raised, borderRadius: 12, padding: "10px 12px", opacity: side.stale ? 0.6 : 1 }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>
                  {side.done ? "✓ " : ""}{side.name}
                </div>
                <div style={{ ...small, fontSize: 12 }}>
                  {Math.min(side.p.tr, CHALLENGE_GOAL.tr)}/{CHALLENGE_GOAL.tr} {t.duelTrainings}
                </div>
                <div style={{ ...small, fontSize: 12 }}>
                  {Math.min(side.p.days, CHALLENGE_GOAL.days)}/{CHALLENGE_GOAL.days} {t.duelTracked}
                </div>
                {side.stale && <div style={{ ...small, fontSize: 10.5, marginTop: 4, color: COLORS.coral }}>{t.chalStale}</div>}
              </div>
            ) : (
              <div key={i} style={{ background: COLORS.raised, borderRadius: 12, padding: "10px 12px", ...small, fontSize: 12, lineHeight: 1.4 }}>{t.chalIntro}</div>
            )
          )}
        </div>
        <button data-share-challenge onClick={() => (needName() ? null : onShareChallenge())} style={{ width: "100%", background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
          <Share2 size={14} /> {t.chalShare}
        </button>
        {challenge && (
          <div onClick={onRemoveChallenge} style={{ ...small, fontSize: 11.5, marginTop: 8, cursor: "pointer", textAlign: "center" }}>{t.friendsRemove}</div>
        )}
      </Card>

      <Card style={{ marginBottom: 18 }}>
        <textarea value={text} onChange={(e) => { setText(e.target.value); setMsg(null); }} placeholder={t.friendsPaste} rows={2} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: 10, fontFamily: "var(--f-text)" }} />
        <button onClick={doImport} disabled={!text.trim()} style={{ width: "100%", background: text.trim() ? COLORS.raised : COLORS.surface, color: text.trim() ? COLORS.gold : COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
          {t.friendsImport}
        </button>
        {msg && <div style={{ ...small, color: COLORS.coral, marginTop: 8 }}>{msg}</div>}
      </Card>

      {feeds.length > 0 && (
        <div data-friend-feeds style={{ marginBottom: 18 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, margin: "0 6px 8px" }}>{t.friendsFeeds}</div>
          {feeds
            .slice()
            .sort((a, b) => (b.ts || 0) - (a.ts || 0))
            .map((f) => {
              // Rezept-/Mahlzeit-Einträge im Feed: eine schlichte chronologische Zeile
              if (f.kind === "recipe" || f.kind === "meal") {
                return (
                  <div key={f.id} data-friend-feed={f.id}>
                    <Card style={{ marginBottom: 12 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>
                            {f.label}
                          </div>
                          <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{(f.kind === "recipe" ? t.shareTypeRecipe : t.shareTypeMeal) + " · " + t.shareFrom.replace("{n}", f.name)}</div>
                        </div>
                        <div style={{ ...small, fontSize: 11.5, flexShrink: 0 }}>{ageText(f.ts)}</div>
                      </div>
                      <div onClick={() => onRemoveFeed(f.id)} style={{ ...small, fontSize: 11.5, marginTop: 8, cursor: "pointer", textAlign: "right" }}>{t.friendsRemove}</div>
                    </Card>
                  </div>
                );
              }
              const exName = (k) => {
                const e = EXERCISE_LIBRARY.find((x) => x.key === k);
                return e ? (lang === "de" ? e.nameDe : e.name) : k;
              };
              const fmtDate = (iso) => new Date(iso).toLocaleDateString(lang === "de" ? "de-CH" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
              const list = f.workouts.slice().sort((a, b) => new Date(b.dateISO) - new Date(a.dateISO)).slice(0, 10);
              return (
                <div key={f.id} data-friend-feed={f.id}>
                <Card style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{f.name}</div>
                    <div style={{ ...small, fontSize: 11.5 }}>{t.friendsAsOf.replace("{d}", ageText(f.ts))}</div>
                  </div>
                  <div style={{ ...small, marginTop: 2, marginBottom: 10 }}>
                    {f.workouts.length}× {t.duelTrainings} · {f.workouts.reduce((a, w) => a + w.volumeKg, 0)} kg{f.plan ? " · " + f.plan : ""}
                  </div>
                  {list.map((w, i) => {
                    const groups = [];
                    w.sets.forEach((x) => {
                      const g = groups.find((y) => y.key === x.exerciseKey);
                      if (g) g.sets.push(x);
                      else groups.push({ key: x.exerciseKey, sets: [x] });
                    });
                    return (
                      <div key={i} data-feed-workout style={{ padding: "8px 0", borderTop: "1px solid " + COLORS.border }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                          <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>{fmtDate(w.dateISO)}</span>
                          <span style={{ ...small, fontSize: 12 }}>
                            {w.minutes ? w.minutes + " min · " : ""}
                            {w.volumeKg} kg
                          </span>
                        </div>
                        <div style={{ ...small, fontSize: 12, lineHeight: 1.5, marginTop: 2 }}>
                          {groups.slice(0, 6).map((g) => exName(g.key) + " " + g.sets.length + "×" + Math.max(...g.sets.map((x) => x.reps)) + (g.sets.some((x) => x.weight > 0) ? " @ " + Math.max(...g.sets.map((x) => x.weight)) + " kg" : "")).join(" · ")}
                          {groups.length > 6 ? " · +" + (groups.length - 6) : ""}
                          {w.cardio.length ? (groups.length ? " · " : "") + w.cardio.map((c) => exName(c.exerciseKey) + " " + c.minutes + " min").join(" · ") : ""}
                        </div>
                      </div>
                    );
                  })}
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
                    <span data-feed-remove onClick={() => onRemoveFeed && onRemoveFeed(f.id)} style={{ ...small, cursor: "pointer" }}>{t.friendsRemove}</span>
                  </div>
                </Card>
                </div>
              );
            })}
        </div>
      )}

      {rivals.length === 0 ? (
        <div style={{ ...small, textAlign: "center", lineHeight: 1.5, padding: "0 12px" }}>{t.friendsNone}</div>
      ) : (
        rivals.map((r) => {
          const sc = duelScore(myStats, r.stats);
          const leading = sc.me > sc.them ? t.duelYouLead : sc.them > sc.me ? t.duelTheyLead.replace("{n}", r.name) : t.duelTie;
          return (
            <Card key={r.id} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  <AvatarCircle url={myAvatar} name={myName || t.duelYou} size={36} ring={COLORS.gold} />
                  <span style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.dim, flexShrink: 0 }}>vs</span>
                  <AvatarCircle url={r.avatar || null} name={r.name} size={36} ring={COLORS.coral} />
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {r.name}
                  </div>
                </div>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 800, color: sc.me >= sc.them ? COLORS.gold : COLORS.coral, flexShrink: 0 }}>
                  {sc.me} : {sc.them}
                </div>
              </div>
              <div style={{ ...small, marginBottom: 12 }}>
                                {leading} · {t.friendsAsOf.replace("{d}", ageText(r.ts))}
              </div>
              {DUEL_CATS.map((c) => {
                if (!duelCatActive(c, myStats, r.stats)) return null;
                const a = myStats[c.k] || 0;
                const b = r.stats[c.k] || 0;
                const max = Math.max(a, b, 1);
                const unit = c.unit ? " " + c.unit : "";
                return (
                  <div key={c.k} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", ...small, fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: a > b ? COLORS.gold : COLORS.dim, fontWeight: a > b ? 700 : 400 }}>
                        {a}
                        {unit}
                      </span>
                      <span>{t[c.label]}</span>
                      <span style={{ color: b > a ? COLORS.coral : COLORS.dim, fontWeight: b > a ? 700 : 400 }}>
                        {b}
                        {unit}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 4, height: 7 }}>
                      <div style={{ flex: 1, display: "flex", justifyContent: "flex-end", background: COLORS.raised, borderRadius: 4, overflow: "hidden" }}>
                        <div style={{ width: (a / max) * 100 + "%", background: COLORS.gold }} />
                      </div>
                      <div style={{ flex: 1, display: "flex", background: COLORS.raised, borderRadius: 4, overflow: "hidden" }}>
                        <div style={{ width: (b / max) * 100 + "%", background: COLORS.coral }} />
                      </div>
                    </div>
                  </div>
                );
              })}
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
                <span onClick={onShareMine} style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.friendsRematch}</span>
                <span onClick={() => onRemove(r.id)} style={{ ...small, cursor: "pointer" }}>{t.friendsRemove}</span>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}

// ---------- Intake log ("Einnahme-Tagebuch"): what was taken / injected when, with site rotation ----------
// A plain diary of the user's own entries: no recommendations and no dosing advice.
// Store-Builds (VITE_INTAKE_SAFE=1): keine Spritzen-Einträge und keine Injektionsstellen — nur ein Tagebuch
// für frei verkäufliche Mittel (App-Store-Richtlinie 1.4.3 / Google-Play-Richtlinie zu Drogen)
const INTAKE_SAFE = import.meta.env.VITE_INTAKE_SAFE === "1";
const INTAKE_ROUTES = [
  ...(INTAKE_SAFE ? [] : [{ k: "inject", de: "Spritze", en: "Injection" }]),
  { k: "oral", de: "Tabletten / Kapseln", en: "Tablets / capsules" },
  { k: "powder", de: "Pulver / Getränk", en: "Powder / drink" },
  { k: "gel", de: "Gel / Creme", en: "Gel / cream" },
  { k: "other", de: "Sonstiges", en: "Other" },
];
const INTAKE_UNITS = ["mg", "g", "ml", "IE", "mcg", "Stk"];
// ordered so the suggested next site alternates left / right and moves around the body
const INTAKE_SITES = [
  { k: "gl", de: "Gesäß links", en: "Glute left" },
  { k: "gr", de: "Gesäß rechts", en: "Glute right" },
  { k: "ol", de: "Oberschenkel links", en: "Thigh left" },
  { k: "or", de: "Oberschenkel rechts", en: "Thigh right" },
  { k: "sl", de: "Schulter links", en: "Shoulder left" },
  { k: "sr", de: "Schulter rechts", en: "Shoulder right" },
  { k: "bl", de: "Bauch links", en: "Belly left" },
  { k: "br", de: "Bauch rechts", en: "Belly right" },
];
const INTAKE_WEEKDAYS = { de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const dayStartMs = (ms) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const addDaysMs = (ms, n) => {
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return dayStartMs(d.getTime());
};
const toLocalInput = (ms) => {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
};

// When the next intake of a substance is due: { diff } in days from today (negative = overdue), or null for "as needed".
function intakeNext(sub, log) {
  const s = sub.sched || { type: "needed" };
  if (s.type === "needed") return null;
  const mine = log.filter((e) => e.subId === sub.id);
  const last = mine.length ? Math.max(...mine.map((e) => e.ts)) : null;
  const today = dayStartMs(Date.now());
  let due;
  if (s.type === "interval") {
    due = last == null ? today : addDaysMs(last, Math.max(1, s.days || 1));
  } else {
    const wd = s.weekdays && s.weekdays.length ? s.weekdays : [1];
    due = last == null ? today : addDaysMs(last, 1);
    for (let i = 0; i < 8 && !wd.includes(new Date(due).getDay()); i++) due = addDaysMs(due, 1);
  }
  return { diff: Math.round((due - today) / 86400000) };
}

// the injection site that follows the one used last (cycles through INTAKE_SITES)
function nextSite(sub, log) {
  const withSite = log.filter((e) => e.subId === sub.id && e.site).sort((a, b) => b.ts - a.ts);
  if (!withSite.length) return INTAKE_SITES[0].k;
  const i = INTAKE_SITES.findIndex((x) => x.k === withSite[0].site);
  return INTAKE_SITES[(i + 1) % INTAKE_SITES.length].k;
}

// pick a substance from the list (the amount is typed in afterwards) or enter a name by hand
function IntakeCatalog({ t, lang, onPick, onCustom, onClose }) {
  const [q, setQ] = useState("");
  const [g, setG] = useState("all");
  const list = searchIntake(q, g);
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const lbl = (a) => a[lang === "de" ? "de" : "en"];
  const routeLabel = (k) => (INTAKE_ROUTES.find((r) => r.k === k) || {})[lang === "de" ? "de" : "en"] || "";
  return (
    <div data-catalog style={{ position: "fixed", inset: 0, zIndex: 1500, background: COLORS.bg, overflowY: "auto", padding: "16px 20px 28px" }}>
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 700, color: COLORS.text }}>{t.intakeCatalogTitle}</div>
          <span data-catalog-close onClick={onClose} style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.gold, cursor: "pointer", padding: "4px 8px" }}>✕ {t.intakeCancel}</span>
        </div>
        <div style={{ ...small, fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{t.intakeAmountHint}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 14, padding: "11px 14px", marginBottom: 12 }}>
          <Search size={16} color={COLORS.dim} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.intakeSearch} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontFamily: "var(--f-text)", fontSize: 14 }} />
        </div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 12, paddingBottom: 2 }}>
          <Chip label={t.intakeAll} active={g === "all"} onClick={() => setG("all")} />
          {INTAKE_GROUPS_VISIBLE.map((x) => (
            <Chip key={x.k} label={lbl(x)} active={g === x.k} onClick={() => setG(x.k)} />
          ))}
        </div>
        <div data-catalog-custom onClick={onCustom} style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.goldSoft, border: "1px solid " + COLORS.gold, borderRadius: 12, padding: "12px 14px", marginBottom: 12, cursor: "pointer" }}>
          <Pencil size={15} color={COLORS.gold} />
          <span style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.gold }}>{t.intakeCustom}</span>
        </div>
        {list.length === 0 ? (
          <div style={{ ...small, textAlign: "center", padding: "18px 12px", lineHeight: 1.5 }}>{t.intakeNoMatch}</div>
        ) : (
          <Card style={{ padding: 4 }}>
            {list.map((x, i) => (
              <div key={x.n} data-catalog-item onClick={() => onPick(x)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px", borderBottom: i < list.length - 1 ? "1px solid " + COLORS.border : "none", cursor: "pointer" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: COLORS.text }}>{x.n}</div>
                  <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{routeLabel(x.r)} · {lbl(INTAKE_GROUPS.find((y) => y.k === x.g))}</div>
                </div>
                <Plus size={16} color={COLORS.gold} style={{ flexShrink: 0 }} />
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}

// Kleiner wiederverwendbarer Hinweis für gesperrte Premium-Funktionen
function PremiumLock({ t, label, onUpsell }) {
  return (
    <div data-premium-lock onClick={onUpsell} style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.goldSoft, border: "1px dashed " + COLORS.gold, borderRadius: 12, padding: "10px 12px", cursor: "pointer" }}>
      <Star size={15} color={COLORS.gold} style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.text }}>{label}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{t.premiumLockHint}</div>
      </div>
      <span style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.gold, whiteSpace: "nowrap" }}>{t.premiumUnlock} →</span>
    </div>
  );
}

// ----- Phasen-Manager (Premium): Cut/Bulk/Erhaltung mit Ziel, Dauer und Plan-Abgleich -----
function PhaseCard({ t, premium = false, onUpsell = () => {}, phase, onSave, weightLog = [] }) {
  const [type, setType] = useState("cut");
  const [weeks, setWeeks] = useState("8");
  const [target, setTarget] = useState("");
  const latest = weightLog.length ? weightLog[weightLog.length - 1].kg : null;
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  if (!premium)
    return (
      <div style={{ marginBottom: 16 }}>
        <PremiumLock t={t} label={t.phaseTitle} onUpsell={onUpsell} />
      </div>
    );
  const labels = { cut: t.obGoalCut, bulk: t.obGoalBulk, maint: t.obGoalMaintain };
  if (!phase) {
    const targetNum = parseFloat(String(target).replace(",", ".")); // "77,5" vom iOS-Ziffernblock nicht als NaN speichern
    const valid = Number(weeks) >= 2 && Number(weeks) <= 52 && (type === "maint" || targetNum > 30) && latest != null;
    return (
      <Card data-phase-setup style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <IconBubble icon={Target} color="#E8463E" size={34} />
          <span style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{t.phaseTitle}</span>
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          {["cut", "bulk", "maint"].map((k) => (
            <Chip key={k} label={labels[k]} active={type === k} onClick={() => setType(k)} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ ...small, marginBottom: 5 }}>{t.phaseWeeksLabel}</div>
            <input data-phase-weeks type="number" inputMode="numeric" value={weeks} onChange={(e) => setWeeks(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
          </div>
          {type !== "maint" && (
            <div style={{ flex: 1 }}>
              <div style={{ ...small, marginBottom: 5 }}>{t.setTargetWeight}</div>
              <input data-phase-target type="text" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
            </div>
          )}
        </div>
        {latest == null && <div style={{ ...small, marginTop: 8 }}>{t.phaseNoWeight}</div>}
        <button
          data-phase-start
          disabled={!valid}
          onClick={() => onSave({ type, start: Date.now(), weeks: Number(weeks), startKg: latest, targetKg: type === "maint" ? latest : Math.round(targetNum * 10) / 10 })}
          style={{ width: "100%", marginTop: 12, opacity: valid ? 1 : 0.5, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: valid ? "pointer" : "default" }}
        >
          {t.phaseStart}
        </button>
      </Card>
    );
  }
  const totalDays = phase.weeks * 7;
  const elapsedD = Math.max(0, (Date.now() - phase.start) / 86400000);
  const prog = Math.min(1, elapsedD / totalDays);
  const week = Math.min(phase.weeks, Math.floor(elapsedD / 7) + 1);
  const phaseTarget = Number(phase.targetKg) || phase.startKg; // heilt früher kaputt gespeicherte Phasen (NaN)
  const planKg = Math.round((phase.startKg + (phaseTarget - phase.startKg) * prog) * 10) / 10;
  const delta = latest != null ? Math.round((latest - planKg) * 10) / 10 : null;
  // Richtung stimmt? (Cut: unter Plan ist ok, Bulk: über Plan ist ok, Erhaltung: ±1 kg)
  const dirGood = delta != null && (phase.type === "cut" ? delta <= 0 : phase.type === "bulk" ? delta >= 0 : Math.abs(delta) <= 1);
  const hint =
    delta == null ? t.phaseNoWeight : prog >= 1 ? t.phaseDone : Math.abs(delta) <= 0.4 || (phase.type !== "maint" && dirGood && Math.abs(delta) <= 1.5) ? t.phaseHintGood : dirGood ? t.phaseHintFaster : t.phaseHintSlower;
  return (
    <Card data-phase style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Star size={15} color={COLORS.gold} />
        <span style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text }}>{t.phaseTitle}</span>
        <span style={{ flex: 1 }} />
        <span style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.gold, background: COLORS.goldSoft, padding: "3px 10px", borderRadius: 999 }}>{labels[phase.type]}</span>
      </div>
      <div style={{ ...small, margin: "10px 0 6px" }}>{t.phaseWeek.replace("{a}", week).replace("{b}", phase.weeks)}</div>
      <div style={{ height: 6, borderRadius: 3, background: COLORS.raised, overflow: "hidden" }}>
        <div style={{ width: Math.round(prog * 100) + "%", height: "100%", background: COLORS.gold }} />
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 10 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.text }}>
          {latest != null ? latest + " kg" : "–"} <span style={{ ...small, fontWeight: 400 }}>{t.phaseNow}</span>
        </div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.teal }}>
          {planKg} kg <span style={{ ...small, fontWeight: 400 }}>{t.phasePlan}</span>
        </div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 700, color: COLORS.gold }}>
          {phaseTarget} kg <span style={{ ...small, fontWeight: 400 }}>{t.phaseTargetShort}</span>
        </div>
      </div>
      <div style={{ ...small, marginTop: 8, lineHeight: 1.45 }}>{hint}</div>
      <div data-phase-end onClick={() => onSave(null)} style={{ ...small, color: COLORS.coral, marginTop: 10, cursor: "pointer", fontWeight: 600 }}>
        {t.phaseEnd}
      </div>
    </Card>
  );
}

// ----- Recovery Score (Premium): Tagesform aus Schlaf, Trainingslast und Gewichtstrend -----
function RecoveryCard({ t, premium = false, onUpsell = () => {}, workoutHistory = [], weightLog = [] }) {
  const [rec, setRec] = usePersisted("recovery", {});
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  if (!premium)
    return (
      <div style={{ marginBottom: 12 }}>
        <PremiumLock t={t} label={t.recTitle} onUpsell={onUpsell} />
      </div>
    );
  const day = todayStamp();
  const sleep = rec.day === day ? rec.sleep : null;
  const now = Date.now();
  const last = workoutHistory.length ? workoutHistory[workoutHistory.length - 1] : null;
  const daysSince = last ? Math.floor((now - new Date(last.dateISO).getTime()) / 86400000) : 7;
  const recent = workoutHistory.filter((w) => now - new Date(w.dateISO).getTime() <= 28 * 86400000);
  const avgVol = recent.length ? recent.reduce((s, w) => s + (w.volumeKg || 0), 0) / recent.length : 0;
  const lastVol = last ? last.volumeKg || 0 : 0;
  let score = 60;
  if (sleep != null) score += Math.max(-20, Math.min(20, (sleep - 7) * 8));
  if (daysSince <= 1) score -= avgVol > 0 && lastVol > avgVol * 1.3 ? 18 : 10; // gestern/heute hart trainiert
  else if (daysSince >= 3) score += 8; // gut erholt
  const ww = weightLog.filter((w) => now - new Date(w.dateISO).getTime() <= 4 * 86400000);
  if (ww.length >= 2 && ww[0].kg > 0 && (ww[0].kg - ww[ww.length - 1].kg) / ww[0].kg > 0.008) score -= 10; // schneller Gewichtsverlust
  score = Math.max(5, Math.min(100, Math.round(score / 5) * 5));
  const noData = sleep == null && !workoutHistory.length; // neue Nutzer: keinen Wert erfinden
  const color = noData ? COLORS.dim : score >= 70 ? COLORS.teal : score >= 40 ? COLORS.gold : COLORS.coral;
  const hint = noData ? t.recNoData : score >= 70 ? t.recTrainHard : score >= 40 ? t.recTrainMod : t.recRest;
  return (
    <Card data-recovery style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Ring pct={noData ? 0 : score} size={64} stroke={7} color={color}>
          <span style={{ fontFamily: "var(--f-display)", fontSize: 17, fontWeight: 800, color: noData ? COLORS.dim : COLORS.text }}>{noData ? "–" : score}</span>
        </Ring>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.recTitle}</span>
            <Star size={13} color={COLORS.gold} />
          </div>
          <div style={{ ...small, marginTop: 3, lineHeight: 1.4 }}>{hint}</div>
        </div>
      </div>
      {sleep == null && (
        <div style={{ marginTop: 12 }}>
          <div style={{ ...small, marginBottom: 7 }}>{t.recSleepQ}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[5, 6, 7, 8, 9].map((h) => (
              <Chip key={h} label={h + " " + t.recH} active={false} onClick={() => setRec({ day, sleep: h })} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function IntakeScreen({ t, lang, data, setData, premium = false, onUpsell = () => {} }) {
  const subs = data.subs || [];
  const log = data.log || [];
  const [logging, setLogging] = useState(null); // substance id while the "taken now" form is open
  const [lf, setLf] = useState({ dose: "", site: null, when: "", note: "" });
  const [editing, setEditing] = useState(null); // "new" | substance id
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [fromList, setFromList] = useState(false);
  const emptySub = { name: "", route: INTAKE_SAFE ? "oral" : "inject", dose: "", unit: "mg", schedType: "interval", days: 7, weekdays: [1], cycleStart: "", cycleWeeks: "" };
  const [sf, setSf] = useState(emptySub);
  const [edit, setEdit] = useState(false);
  const [sure, setSure] = useState(null);
  const [filter, setFilter] = useState("all");
  const [toast, setToast] = useState(null);
  // Blutwerte (Premium): eigene Laborwerte als einfache Verlaufsliste
  const [bf, setBf] = useState({ name: "", value: "", unit: "nmol/l", date: new Date().toLocaleDateString("sv") });
  const blood = data.blood || [];
  const locale = localeOf(lang);
  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(null), 1500);
  };
  const lbl = (arr, k) => {
    const x = arr.find((a) => a.k === k);
    return x ? x[lang === "de" ? "de" : "en"] : "";
  };
  const wdNames = INTAKE_WEEKDAYS[lang] || INTAKE_WEEKDAYS.en;
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const num = (v) => parseFloat(String(v).replace(",", "."));

  const schedText = (s) => {
    const sc = s.sched || { type: "needed" };
    if (sc.type === "interval") return t.intakeEveryN.replace("{n}", sc.days);
    if (sc.type === "weekdays") return (sc.weekdays || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => wdNames[d]).join(", ");
    return t.intakeNeeded;
  };
  const statusOf = (s) => {
    const n = intakeNext(s, log);
    if (!n) return { text: t.intakeNeeded, tone: "dim" };
    if (n.diff < 0) return { text: t.intakeOverdue.replace("{n}", -n.diff), tone: "coral" };
    if (n.diff === 0) return { text: t.intakeDueToday, tone: "gold" };
    if (n.diff === 1) return { text: t.intakeTomorrow, tone: "dim" };
    return { text: t.intakeInDays.replace("{n}", n.diff), tone: "dim" };
  };
  const fmtWhen = (ms) => new Date(ms).toLocaleString(locale, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const lastOf = (s) => {
    const mine = log.filter((e) => e.subId === s.id).sort((a, b) => b.ts - a.ts);
    return mine[0] || null;
  };

  const openLog = (s) => {
    setLogging(s.id);
    setLf({ dose: String(s.dose || ""), site: s.route === "inject" ? nextSite(s, log) : null, when: toLocalInput(Date.now()), note: "" });
  };
  const saveLog = (s) => {
    const dose = num(lf.dose);
    if (!(dose > 0)) return;
    const ts = lf.when ? new Date(lf.when).getTime() : Date.now();
    const entry = { id: newPantryId(), subId: s.id, ts: isFinite(ts) ? ts : Date.now(), dose, unit: s.unit, site: s.route === "inject" ? lf.site : null, note: lf.note.trim().slice(0, 200) };
    setData((d) => ({ ...d, log: [...(d.log || []), entry], subs: d.subs.map((x) => (x.id === s.id ? { ...x, dose } : x)) }));
    setLogging(null);
    flash(t.intakeLogged);
  };

  const startNew = () => setCatalogOpen(true);
  const startCustom = () => {
    setCatalogOpen(false);
    setFromList(false);
    setSf(emptySub);
    setEditing("new");
  };
  const pickFromList = (x) => {
    setCatalogOpen(false);
    setFromList(true);
    setSf({ ...emptySub, name: x.n, route: x.r, unit: x.u, schedType: "needed" });
    setEditing("new");
  };
  const startEdit = (s) => {
    const sc = s.sched || { type: "needed" };
    setFromList(false);
    setSf({ name: s.name, route: s.route, dose: String(s.dose || ""), unit: s.unit, schedType: sc.type, days: sc.days || 7, weekdays: sc.weekdays || [1], cycleStart: (s.cycle && s.cycle.start) || "", cycleWeeks: s.cycle ? String(s.cycle.weeks) : "" });
    setEditing(s.id);
  };
  const saveSub = () => {
    const name = sf.name.trim();
    const dose = num(sf.dose);
    if (!name || !(dose > 0)) return;
    const sched = sf.schedType === "interval" ? { type: "interval", days: Math.max(1, Math.min(60, Math.round(Number(sf.days) || 1))) } : sf.schedType === "weekdays" ? { type: "weekdays", weekdays: sf.weekdays.length ? sf.weekdays : [1] } : { type: "needed" };
    // Zyklus (Premium): nur ändern, wenn Premium aktiv ist — sonst bleibt der alte Wert stehen
    const oldCycle = editing !== "new" ? (subs.find((x) => x.id === editing) || {}).cycle || null : null;
    const cycle = premium ? (sf.cycleStart && Number(sf.cycleWeeks) > 0 ? { start: sf.cycleStart, weeks: Math.min(52, Math.round(Number(sf.cycleWeeks))) } : null) : oldCycle;
    const base = { name: name.slice(0, 40), route: sf.route, dose, unit: sf.unit, sched, cycle };
    setData((d) => ({ ...d, subs: editing === "new" ? [...d.subs, { id: newPantryId(), ...base }] : d.subs.map((x) => (x.id === editing ? { ...x, ...base } : x)) }));
    setEditing(null);
  };
  const deleteSub = (id) => setData((d) => ({ ...d, subs: d.subs.filter((x) => x.id !== id), log: d.log.filter((e) => e.subId !== id) }));
  const deleteEntry = (id) => setData((d) => ({ ...d, log: d.log.filter((e) => e.id !== id) }));

  const entries = log.filter((e) => filter === "all" || e.subId === filter).sort((a, b) => b.ts - a.ts).slice(0, 60);
  const subName = (id) => (subs.find((s) => s.id === id) || {}).name || "?";
  const toneStyle = (tone) => (tone === "coral" ? { background: COLORS.coralSoft, color: COLORS.coral } : tone === "gold" ? { background: COLORS.goldSoft, color: COLORS.gold } : { background: COLORS.raised, color: COLORS.dim });

  return (
    <div style={{ padding: "0 20px 28px", position: "relative" }}>
      {catalogOpen && <IntakeCatalog t={t} lang={lang} onPick={pickFromList} onCustom={startCustom} onClose={() => setCatalogOpen(false)} />}
      <div style={{ ...small, fontSize: 12, lineHeight: 1.5, marginBottom: 14 }}>{t.intakeDisclaimer}</div>

      {subs.length === 0 && editing === null && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ ...small, lineHeight: 1.5, marginBottom: 12 }}>{INTAKE_SAFE ? t.intakeIntroSafe : t.intakeIntro}</div>
          <button onClick={startNew} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
            + {t.intakeNew}
          </button>
        </Card>
      )}

      {subs.length > 0 && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
          <span onClick={() => { setEdit((e) => !e); setSure(null); }} style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>
            {edit ? t.pantryDone : t.pantryEdit}
          </span>
        </div>
      )}

      {subs.map((s) => {
        const st = statusOf(s);
        const last = lastOf(s);
        return (
          <Card key={s.id} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{s.name}</div>
                <div style={{ ...small, marginTop: 3 }}>
                  {lbl(INTAKE_ROUTES, s.route)} · {s.dose} {s.unit} · {schedText(s)}
                </div>
              </div>
              <span style={{ ...toneStyle(st.tone), fontFamily: "var(--f-display)", fontSize: 11.5, fontWeight: 700, borderRadius: 10, padding: "5px 9px", whiteSpace: "nowrap", flexShrink: 0 }}>{st.text}</span>
            </div>
            <div style={{ ...small, fontSize: 12, marginTop: 8 }}>
              {t.intakeLast}: {last ? fmtWhen(last.ts) + " · " + last.dose + " " + last.unit + (last.site ? " · " + lbl(INTAKE_SITES, last.site) : "") : t.intakeNever}
            </div>
            {/* Zyklus-Fortschritt: Woche x von y mit Balken und Enddatum */}
            {s.cycle && (() => {
              const startMs = new Date(s.cycle.start).getTime();
              if (!isFinite(startMs)) return null;
              const week = Math.floor((Date.now() - startMs) / (7 * 86400000)) + 1;
              const endMs = startMs + s.cycle.weeks * 7 * 86400000;
              const done = week > s.cycle.weeks;
              const pct = Math.max(0, Math.min(100, ((Date.now() - startMs) / (endMs - startMs)) * 100));
              return (
                <div data-cycle-progress style={{ marginTop: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", ...small, fontSize: 11.5, marginBottom: 4 }}>
                    <span style={{ color: done ? COLORS.gold : COLORS.text, fontWeight: 600 }}>
                      {done ? t.intakeCycleDone : t.intakeCycleWeek.replace("{a}", Math.max(1, week)).replace("{b}", s.cycle.weeks)}
                    </span>
                    <span>{t.intakeCycleEnds.replace("{d}", new Date(endMs).toLocaleDateString(locale, { day: "numeric", month: "short" }))}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 4, background: COLORS.raised, overflow: "hidden" }}>
                    <div style={{ width: pct + "%", height: "100%", background: COLORS.gold }} />
                  </div>
                </div>
              );
            })()}

            {logging === s.id ? (
              <div style={{ marginTop: 12, padding: 12, background: COLORS.raised, borderRadius: 12 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
                  <input type="text" inputMode="decimal" value={lf.dose} onChange={(e) => setLf({ ...lf, dose: e.target.value })} placeholder={t.intakeDose} style={{ ...numInputStyle, width: 110 }} />
                  <span style={small}>{s.unit}</span>
                </div>
                <input type="datetime-local" value={lf.when} onChange={(e) => setLf({ ...lf, when: e.target.value })} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
                {s.route === "inject" && (
                  <>
                    <div style={{ ...small, marginBottom: 6 }}>{t.intakeSite}</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                      {INTAKE_SITES.map((x) => (
                        <Chip key={x.k} label={(x.k === nextSite(s, log) ? "★ " : "") + x[lang === "de" ? "de" : "en"]} active={lf.site === x.k} onClick={() => setLf({ ...lf, site: lf.site === x.k ? null : x.k })} />
                      ))}
                    </div>
                    <div style={{ ...small, fontSize: 11.5, marginBottom: 10 }}>★ {t.intakeSuggest}</div>
                  </>
                )}
                <input value={lf.note} onChange={(e) => setLf({ ...lf, note: e.target.value })} placeholder={t.intakeNote} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => saveLog(s)} disabled={!(num(lf.dose) > 0)} style={{ flex: 1, background: num(lf.dose) > 0 ? COLORS.gold : COLORS.surface, color: num(lf.dose) > 0 ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "12px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
                    {t.intakeSave}
                  </button>
                  <button onClick={() => setLogging(null)} style={{ background: "transparent", color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
                    {t.intakeCancel}
                  </button>
                </div>
              </div>
            ) : (
              !edit && (
                <button onClick={() => openLog(s)} style={{ width: "100%", marginTop: 12, background: COLORS.goldSoft, color: COLORS.gold, border: "1px solid " + COLORS.gold, borderRadius: 12, padding: "12px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
                  ✓ {t.intakeTakeNow}
                </button>
              )
            )}

            {edit && (
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 18, marginTop: 12 }}>
                <span onClick={() => startEdit(s)} style={{ display: "flex", alignItems: "center", gap: 4, ...small, cursor: "pointer" }}>
                  <Pencil size={13} /> {t.intakeChange}
                </span>
                <span
                  onClick={() => {
                    if (sure === s.id) {
                      deleteSub(s.id);
                      setSure(null);
                    } else {
                      setSure(s.id);
                      setTimeout(() => setSure((x) => (x === s.id ? null : x)), 3000);
                    }
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 4, fontFamily: "var(--f-text)", fontSize: 12.5, fontWeight: sure === s.id ? 700 : 400, color: COLORS.coral, cursor: "pointer" }}
                >
                  <Trash2 size={13} /> {sure === s.id ? t.pantryDeleteSure : t.delete}
                </span>
              </div>
            )}
          </Card>
        );
      })}

      {/* Visuelle Historie der Injektionsstellen: Nutzung der letzten 90 Tage, ★ = Vorschlag */}
      {subs.some((s) => s.route === "inject") && log.some((e) => e.site) && (() => {
        const injectSub = subs.find((s) => s.route === "inject");
        const suggested = injectSub ? nextSite(injectSub, log) : null;
        const since = Date.now() - 90 * 86400000;
        return (
          <Card data-intake-sites style={{ marginBottom: 14 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.intakeSitesTitle}</div>
            <div style={{ ...small, fontSize: 11.5, margin: "2px 0 12px" }}>{t.intakeSitesSub}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {INTAKE_SITES.map((x) => {
                const mine = log.filter((e) => e.site === x.k && e.ts >= since);
                const lastTs = mine.length ? Math.max(...mine.map((e) => e.ts)) : null;
                const isSug = suggested === x.k;
                return (
                  <div key={x.k} style={{ borderRadius: 12, padding: "9px 11px", background: isSug ? COLORS.goldSoft : COLORS.raised, border: "1px solid " + (isSug ? COLORS.gold : COLORS.border) }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <span style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.text }}>
                        {isSug ? "★ " : ""}{x[lang === "de" ? "de" : "en"]}
                      </span>
                      <span style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 700, color: mine.length ? COLORS.gold : COLORS.dim }}>{mine.length}×</span>
                    </div>
                    <div style={{ ...small, fontSize: 10.5, marginTop: 2 }}>
                      {lastTs ? new Date(lastTs).toLocaleDateString(locale, { day: "numeric", month: "short" }) : "—"}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })()}

      {editing !== null ? (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>{editing === "new" ? t.intakeNew : t.intakeChange}</div>
          {fromList && <div data-amount-hint style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, lineHeight: 1.5, marginBottom: 10 }}>{t.intakeAmountHint}</div>}
          <input value={sf.name} onChange={(e) => setSf({ ...sf, name: e.target.value })} placeholder={t.intakeName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
          <div style={{ ...small, marginBottom: 6 }}>{t.intakeRoute}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            {INTAKE_ROUTES.map((r) => (
              <Chip key={r.k} label={r[lang === "de" ? "de" : "en"]} active={sf.route === r.k} onClick={() => setSf({ ...sf, route: r.k })} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <input type="text" inputMode="decimal" value={sf.dose} onChange={(e) => setSf({ ...sf, dose: e.target.value })} placeholder={t.intakeDose} style={{ ...numInputStyle, width: 110 }} />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {INTAKE_UNITS.map((u) => (
                <Chip key={u} label={u} active={sf.unit === u} onClick={() => setSf({ ...sf, unit: u })} />
              ))}
            </div>
          </div>
          <div style={{ ...small, margin: "10px 0 6px" }}>{t.intakeSchedule}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <Chip label={t.intakeEvery} active={sf.schedType === "interval"} onClick={() => setSf({ ...sf, schedType: "interval" })} />
            <Chip label={t.intakeWeekdaysLabel} active={sf.schedType === "weekdays"} onClick={() => setSf({ ...sf, schedType: "weekdays" })} />
            <Chip label={t.intakeNeeded} active={sf.schedType === "needed"} onClick={() => setSf({ ...sf, schedType: "needed" })} />
          </div>
          {sf.schedType === "interval" && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span style={small}>{t.intakeEveryPre}</span>
              <input type="number" inputMode="numeric" value={sf.days} onChange={(e) => setSf({ ...sf, days: e.target.value })} style={{ ...numInputStyle, width: 70, textAlign: "center" }} />
              <span style={small}>{t.intakeEveryPost}</span>
            </div>
          )}
          {sf.schedType === "weekdays" && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <Chip key={d} label={wdNames[d]} active={sf.weekdays.includes(d)} onClick={() => setSf({ ...sf, weekdays: sf.weekdays.includes(d) ? sf.weekdays.filter((x) => x !== d) : [...sf.weekdays, d] })} />
              ))}
            </div>
          )}
          {/* Zyklus-Planer (Premium): Beginn + Dauer, der Fortschritt erscheint auf der Karte */}
          <div style={{ ...small, margin: "10px 0 6px" }}>{t.intakeCycleTitle}</div>
          {premium ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
              <input data-cycle-start type="date" value={sf.cycleStart} onChange={(e) => setSf({ ...sf, cycleStart: e.target.value })} style={{ ...numInputStyle, width: 150 }} />
              <input data-cycle-weeks type="number" inputMode="numeric" min="1" max="52" value={sf.cycleWeeks} onChange={(e) => setSf({ ...sf, cycleWeeks: e.target.value })} placeholder={t.intakeCycleWeeks} style={{ ...numInputStyle, width: 140 }} />
            </div>
          ) : (
            <div style={{ marginBottom: 12 }}>
              <PremiumLock t={t} label={t.intakeCycleTitle} onUpsell={onUpsell} />
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={saveSub} disabled={!sf.name.trim() || !(num(sf.dose) > 0)} style={{ flex: 1, background: sf.name.trim() && num(sf.dose) > 0 ? COLORS.gold : COLORS.raised, color: sf.name.trim() && num(sf.dose) > 0 ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "12px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              {t.intakeSave}
            </button>
            <button onClick={() => setEditing(null)} style={{ background: "transparent", color: COLORS.dim, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
              {t.intakeCancel}
            </button>
          </div>
        </Card>
      ) : (
        subs.length > 0 && (
          <button onClick={startNew} style={{ width: "100%", marginBottom: 18, background: COLORS.surface, border: "1px dashed " + COLORS.border, color: COLORS.gold, borderRadius: 12, padding: "12px 14px", fontFamily: "var(--f-display)", fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
            + {t.intakeNew}
          </button>
        )
      )}

      {subs.length > 0 && (
        <>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, margin: "6px 0 10px" }}>{t.intakeHistory}</div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 10 }}>
            <Chip label={t.intakeAll} active={filter === "all"} onClick={() => setFilter("all")} />
            {subs.map((s) => (
              <Chip key={s.id} label={s.name} active={filter === s.id} onClick={() => setFilter(s.id)} />
            ))}
          </div>
          <Card style={{ padding: 4 }}>
            {entries.length === 0 ? (
              <div style={{ ...small, padding: 12 }}>{t.intakeEmptyHistory}</div>
            ) : (
              entries.map((e, i) => (
                <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 12px", borderBottom: i < entries.length - 1 ? "1px solid " + COLORS.border : "none" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>
                      {subName(e.subId)} · {e.dose} {e.unit}
                    </div>
                    <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>
                      {fmtWhen(e.ts)}
                      {e.site ? " · " + lbl(INTAKE_SITES, e.site) : ""}
                      {e.note ? " · " + e.note : ""}
                    </div>
                  </div>
                  <div onClick={() => deleteEntry(e.id)} aria-label={t.delete} style={{ cursor: "pointer", padding: 6 }}>
                    <Trash2 size={15} color={COLORS.dim} />
                  </div>
                </div>
              ))
            )}
          </Card>

          {/* Blutwerte (Premium): Marker, Wert, Einheit, Datum — chronologisch je Marker */}
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, margin: "20px 0 10px" }}>{t.bloodTitle}</div>
          {!premium ? (
            <PremiumLock t={t} label={t.bloodTitle} onUpsell={onUpsell} />
          ) : (
            <>
              <Card style={{ marginBottom: 10 }}>
                <input data-blood-name value={bf.name} onChange={(e) => setBf({ ...bf, name: e.target.value.slice(0, 40) })} placeholder={t.bloodName} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8 }} />
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input data-blood-value type="text" inputMode="decimal" value={bf.value} onChange={(e) => setBf({ ...bf, value: e.target.value })} placeholder={t.bloodValue} style={{ ...numInputStyle, flex: 1, minWidth: 0 }} />
                  <input data-blood-unit value={bf.unit} onChange={(e) => setBf({ ...bf, unit: e.target.value.slice(0, 12) })} placeholder={t.bloodUnit} style={{ ...numInputStyle, width: 90 }} />
                  <input data-blood-date type="date" value={bf.date} onChange={(e) => setBf({ ...bf, date: e.target.value })} style={{ ...numInputStyle, width: 140 }} />
                </div>
                <button
                  data-blood-add
                  disabled={!bf.name.trim() || !(num(bf.value) > 0)}
                  onClick={() => {
                    const entry = { id: newPantryId(), dateISO: bf.date || new Date().toLocaleDateString("sv"), name: bf.name.trim(), value: num(bf.value), unit: bf.unit.trim() };
                    setData((d) => ({ ...d, blood: [...(d.blood || []), entry] }));
                    setBf({ ...bf, name: "", value: "" });
                    flash(t.intakeLogged);
                  }}
                  style={{ width: "100%", background: bf.name.trim() && num(bf.value) > 0 ? COLORS.gold : COLORS.raised, color: bf.name.trim() && num(bf.value) > 0 ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
                >
                  + {t.bloodAdd}
                </button>
              </Card>
              <Card style={{ padding: 4 }}>
                {blood.length === 0 ? (
                  <div style={{ ...small, padding: 12, lineHeight: 1.5 }}>{t.bloodEmpty}</div>
                ) : (
                  [...blood].sort((a, b) => b.dateISO.localeCompare(a.dateISO)).slice(0, 40).map((b, i, arr) => (
                    <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderBottom: i < arr.length - 1 ? "1px solid " + COLORS.border : "none" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>
                          {b.name} · <b>{b.value}</b> {b.unit}
                        </div>
                        <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{new Date(b.dateISO).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}</div>
                      </div>
                      <div onClick={() => setData((d) => ({ ...d, blood: (d.blood || []).filter((x) => x.id !== b.id) }))} aria-label={t.delete} style={{ cursor: "pointer", padding: 6 }}>
                        <Trash2 size={15} color={COLORS.dim} />
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 18 }}>
            <span style={{ ...small, flex: 1 }}>{t.intakeCardOn}</span>
            <div style={{ display: "flex", gap: 8 }}>
              <Chip label={t.introOn} active={data.card !== false} onClick={() => setData((d) => ({ ...d, card: true }))} />
              <Chip label={t.introOff} active={data.card === false} onClick={() => setData((d) => ({ ...d, card: false }))} />
            </div>
          </div>
        </>
      )}

      {toast && (
        <div style={{ position: "fixed", left: 20, right: 20, bottom: 90, maxWidth: 350, margin: "0 auto", background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)", zIndex: 50 }}>
          <Check size={15} /> {toast}
        </div>
      )}
    </div>
  );
}

function SettingsRow({ icon: Icon, tint = "gold", label, sub, onClick, right, first }) {
  const bg = tint === "coral" ? COLORS.coralSoft : tint === "dim" ? COLORS.raised : tint === "teal" ? "color-mix(in srgb, " + COLORS.teal + " 18%, transparent)" : COLORS.goldSoft;
  const fg = tint === "coral" ? COLORS.coral : tint === "dim" ? COLORS.dim : tint === "teal" ? COLORS.teal : COLORS.gold;
  return (
    <div onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", cursor: onClick ? "pointer" : "default", borderTop: first ? "none" : "1px solid " + COLORS.border }}>
      <div style={{ width: 34, height: 34, borderRadius: 10, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={17} color={fg} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 14.5, color: COLORS.text }}>{label}</div>
        {sub && <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 2 }}>{sub}</div>}
      </div>
      {right}
      {onClick && !right && <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />}
    </div>
  );
}

function SettingsLabel({ children }) {
  return <div style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.dim, margin: "16px 0 8px" }}>{children}</div>;
}

// ----- ASFIT Premium: 6.90/Mt. oder 49.90/Jahr (3 Tage gratis), aendern + kuendigen -----
// Der Kauf-Status liegt lokal (asfit.premium); die echte Abbuchung kommt spaeter ueber
// Google Play Billing / StoreKit — bis dahin schaltet der Button direkt frei.
const PREMIUM_PLANS = {
  monthly: { chf: "6.90", days: 30 },
  yearly: { chf: "49.90", days: 365 },
};

// Monatskontingent der KI-Funktionen (im Abo inklusive) mit Guthaben aus gekauften Paketen und dem Paket-Angebot
function AiQuotaCard({ t, usage, onBuy, canBuy, buying = false, err = null, focus = false }) {
  const kinds = [["coach", t.aiKindCoach], ["photo", t.aiKindPhoto], ["recipe", t.aiKindRecipe], ["plan", t.aiKindPlan], ["potential", t.aiKindPotential]];
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const pack = (usage && usage.pack) || { chf: "2.90", credits: { coach: 100, photo: 50, recipe: 10, plan: 2, potential: 1 } };
  const inc = kinds.map(([k, l]) => "+" + (pack.credits[k] || 0) + " " + l).join(" · ");
  // Das Paket wird erst angeboten, wenn mindestens ein Monats-Limit (inkl. Guthaben) aufgebraucht
  // ist — vorher wäre der Kauf-Knopf nur Lärm. "focus" (Dialog "Kontingent aufgebraucht") zeigt ihn immer.
  const limitHit = focus || Boolean(usage && kinds.some(([k]) => (usage.quota[k] || 0) > 0 && (usage.used[k] || 0) >= (usage.quota[k] || 0) && (usage.credits[k] || 0) <= 0));
  return (
    <div data-ai-usage>
    <Card style={{ marginBottom: 14, border: focus ? "1px solid " + COLORS.gold : undefined }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text }}>{t.aiQuotaCardTitle}</div>
      <div style={{ ...small, marginTop: 2, marginBottom: 12, lineHeight: 1.45 }}>{t.aiQuotaCardSub}</div>
      {kinds.map(([k, label]) => {
        const used = usage ? usage.used[k] || 0 : 0;
        const limit = usage ? usage.quota[k] || 0 : 0;
        const credits = usage ? usage.credits[k] || 0 : 0;
        const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
        return (
          <div key={k} data-ai-usage-row={k} style={{ marginBottom: 9 }}>
            <div style={{ display: "flex", justifyContent: "space-between", ...small, fontSize: 12, marginBottom: 3 }}>
              <span style={{ color: COLORS.text }}>{label}</span>
              <span>
                {usage ? used + " / " + limit : "–"}
                {credits > 0 ? " · " + t.aiQuotaCredits.replace("{n}", credits) : ""}
              </span>
            </div>
            <div style={{ height: 6, background: COLORS.raised, borderRadius: 3, overflow: "hidden" }}>
              <div style={{ width: pct + "%", height: "100%", background: pct >= 100 ? COLORS.coral : COLORS.gold }} />
            </div>
          </div>
        );
      })}
      {limitHit && (
        <>
          <button
            data-ai-pack-buy
            onClick={onBuy}
            disabled={buying || !canBuy}
            style={{ width: "100%", marginTop: 8, background: canBuy ? COLORS.gold : COLORS.raised, color: canBuy ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 12, padding: "13px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: canBuy ? "pointer" : "default" }}
          >
            {buying ? "…" : t.aiPackBuy.replace("{p}", pack.chf)}
          </button>
          <div style={{ ...small, fontSize: 11.5, marginTop: 8, lineHeight: 1.45 }}>{t.aiPackIncludes.replace("{list}", inc).replace("{d}", pack.days || 60)}</div>
          {!canBuy && <div style={{ ...small, fontSize: 11.5, marginTop: 6, color: COLORS.coral }}>{t.aiPackUnavailable}</div>}
          {err && <div data-ai-pack-err style={{ ...small, fontSize: 12, marginTop: 6, color: COLORS.coral }}>{err}</div>}
        </>
      )}
    </Card>
    </div>
  );
}

function PremiumScreen({ t, lang, premium, onChange, billing = false, authed = false, isPlay = false, onPlayPurchase = async () => null, onRestore = async () => null, onCheckout = () => {}, onPortal = () => {}, onGoLogin = () => {}, aiUsage = null, onBuyPack = async () => null, packCanBuy = false, packFocus = false }) {
  const [legal, setLegal] = useState(null); // "terms" | "privacy" — Pflichtlinks am Bezahl-Bildschirm (App-Store-Richtlinie 3.1.2)
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState(null);
  const restore = async () => {
    if (restoring) return;
    setRestoring(true);
    setRestoreMsg(null);
    setRestoreMsg(await onRestore());
    setRestoring(false);
  };
  const [packBuying, setPackBuying] = useState(false);
  const [packErr, setPackErr] = useState(null);
  const buyPack = async () => {
    if (packBuying) return;
    setPackBuying(true);
    setPackErr(null);
    const err = await onBuyPack();
    setPackErr(err);
    setPackBuying(false);
  };
  const [sel, setSel] = useState("yearly");
  const [buying, setBuying] = useState(false);
  const [buyErr, setBuyErr] = useState(null);
  // Android-App: Kauf läuft über Google Play Billing; der Server prüft den Kauf bei Google
  const buyPlay = async () => {
    if (buying) return;
    setBuying(true);
    setBuyErr(null);
    const err = await onPlayPurchase(sel);
    setBuyErr(err);
    setBuying(false);
  };
  const fmtD = (ts) => new Date(ts).toLocaleDateString(lang === "de" ? "de-CH" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  const planLabel = (p) => (p === "yearly" ? t.premiumYearly : t.premiumMonthly);
  const start = (plan) => {
    const trial = false; // kein Probeabo mehr: das Abo gilt ab Tag 1 für die volle Laufzeit
    const now = Date.now();
    onChange({ plan, since: now, renews: now + PREMIUM_PLANS[plan].days * 86400000, cancelled: false, trial });
  };
  const features = (
    <Card style={{ marginBottom: 14 }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>{t.premiumFeatTitle}</div>
      {/* Store-Builds (VITE_INTAKE_SAFE): den Zyklus-/Blutwert-Punkt nicht bewerben (App-Store-Richtlinie 1.4.3) */}
      {[t.premiumFeat1, t.premiumFeat2, t.premiumFeat3, t.premiumFeat4, t.premiumFeat7, t.premiumFeat8, t.premiumFeat9, ...(import.meta.env.VITE_INTAKE_SAFE === "1" ? [] : [t.premiumFeat5]), t.premiumFeat6].map((f, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: i < 8 ? 9 : 0 }}>
          <Check size={15} color={COLORS.gold} style={{ flexShrink: 0 }} />
          <span style={{ fontFamily: "var(--f-text)", fontSize: 13.5, color: COLORS.text }}>{f}</span>
        </div>
      ))}
    </Card>
  );

  if (premium) {
    const other = premium.plan === "yearly" ? "monthly" : "yearly";
    return (
      <div style={{ padding: "0 20px 28px" }}>
        <Card data-premium-active style={{ marginBottom: 14, background: "linear-gradient(160deg, " + COLORS.goldSoft + ", " + COLORS.surface + " 70%)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <Star size={18} color={COLORS.gold} />
            <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{t.premiumActive}</div>
            {premium.trial && !premium.cancelled && (
              <span style={{ fontFamily: "var(--f-display)", fontSize: 10.5, fontWeight: 700, color: COLORS.gold, background: COLORS.goldSoft, padding: "3px 9px", borderRadius: 999 }}>{t.premiumTrialBadge}</span>
            )}
          </div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text }}>
            {planLabel(premium.plan)} · CHF {PREMIUM_PLANS[premium.plan].chf} {premium.plan === "yearly" ? t.premiumPerYear : t.premiumPerMonth}
          </div>
          <div style={{ ...small, marginTop: 4, color: premium.cancelled ? COLORS.coral : COLORS.dim }}>
            {(premium.cancelled ? t.premiumEnds : t.premiumRenews).replace("{d}", fmtD(premium.renews))}
          </div>
        </Card>

        <AiQuotaCard t={t} usage={aiUsage} onBuy={buyPack} canBuy={packCanBuy} buying={packBuying} err={packErr} focus={packFocus} />

        {features}

        {isPlay ? null : billing ? (
          <Card style={{ marginBottom: 14 }}>
            {/* Stripe-Abo: Karte speichern/ändern, Abo wechseln oder kündigen — alles im Kundenportal */}
            <button data-premium-portal onClick={onPortal} style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "13px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              {t.billingManage}
            </button>
            <div style={{ ...small, fontSize: 11.5, marginTop: 8, textAlign: "center" }}>{t.premiumCancelNote}</div>
          </Card>
        ) : (
        <Card style={{ marginBottom: 14 }}>
          {/* Abo aendern: Wechsel auf den jeweils anderen Plan */}
          <button
            data-premium-change
            onClick={() => onChange({ plan: other, since: Date.now(), renews: Date.now() + PREMIUM_PLANS[other].days * 86400000, cancelled: false, trial: false })}
            style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "13px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
          >
            {t.premiumChangeTo.replace("{p}", planLabel(other) + " (CHF " + PREMIUM_PLANS[other].chf + (other === "yearly" ? t.premiumPerYear : t.premiumPerMonth) + ")")}
          </button>
          {premium.cancelled ? (
            <button data-premium-resume onClick={() => onChange({ ...premium, cancelled: false })} style={{ width: "100%", marginTop: 10, background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
              {t.premiumResume}
            </button>
          ) : (
            <>
              <button data-premium-cancel onClick={() => onChange({ ...premium, cancelled: true })} style={{ width: "100%", marginTop: 10, background: COLORS.raised, color: COLORS.coral, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
                {t.premiumCancel}
              </button>
              <div style={{ ...small, fontSize: 11.5, marginTop: 8, textAlign: "center" }}>{t.premiumCancelNote}</div>
            </>
          )}
        </Card>
        )}

        {IS_NATIVE_APP && (
          <Card>
            <div style={{ ...small, lineHeight: 1.5, marginBottom: 10 }}>{t.premiumStoreHint}</div>
            <button
              data-premium-store
              onClick={async () => {
                // In der nativen App öffnet window.open nichts — die Abo-Verwaltung des Stores
                // muss über das Billing-Plugin geöffnet werden (Play Store / App Store).
                try {
                  const { NativePurchases } = await import("@capgo/native-purchases");
                  await NativePurchases.manageSubscriptions();
                } catch {
                  window.open(Capacitor.getPlatform() === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions", "_blank");
                }
              }}
              style={{ width: "100%", background: COLORS.raised, color: COLORS.gold, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
            >
              {t.premiumManageStore}
            </button>
          </Card>
        )}
      </div>
    );
  }

  const trial = ["ios", "android"].includes(Capacitor.getPlatform()); // 3 Tage gratis bei Apple und Google Play
  const selPrice = "CHF " + PREMIUM_PLANS[sel].chf + " " + (sel === "yearly" ? t.premiumPerYear : t.premiumPerMonth);
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ textAlign: "center", margin: "6px 0 18px" }}>
        <div style={{ width: 54, height: 54, borderRadius: 18, background: COLORS.goldSoft, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Star size={26} color={COLORS.gold} />
        </div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 700, color: COLORS.text, marginTop: 10 }}>{t.premiumTitle}</div>
        <div style={{ ...small, marginTop: 3 }}>{t.premiumSub}</div>
      </div>

      {features}

      {/* Die zwei Plaene: Jahr (vorausgewaehlt, mit Testphase) und Monat */}
      {[
        { key: "yearly", price: PREMIUM_PLANS.yearly.chf, per: t.premiumPerYear, sub: t.premiumYearlyAs + " · " + t.premiumPopular, badge: t.premiumSave },
        { key: "monthly", price: PREMIUM_PLANS.monthly.chf, per: t.premiumPerMonth, sub: null, badge: null },
      ].map((p) => (
        <div
          key={p.key}
          data-premium-plan={p.key}
          onClick={() => setSel(p.key)}
          // Das Jahresabo ist die Hauptwahl und tritt optisch deutlich hervor
          style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, padding: p.key === "yearly" ? "19px 16px" : "13px 16px", borderRadius: 16, marginBottom: 10, cursor: "pointer", background: p.key === "yearly" ? COLORS.goldSoft : COLORS.surface, border: `2px solid ${sel === p.key ? COLORS.gold : COLORS.border}`, boxShadow: p.key === "yearly" && sel === "yearly" ? "0 6px 18px rgba(0,0,0,0.12)" : "none" }}
        >
          <div style={{ width: 19, height: 19, borderRadius: "50%", flexShrink: 0, border: `2px solid ${sel === p.key ? COLORS.gold : COLORS.border}`, background: sel === p.key ? COLORS.gold : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {sel === p.key && <Check size={12} color={COLORS.bg} strokeWidth={3} />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 14.5, fontWeight: 700, color: COLORS.text }}>{p.key === "yearly" ? t.premiumYearly : t.premiumMonthly}</div>
            {trial && <div style={{ fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 700, color: COLORS.gold, marginTop: 2 }}>{t.trialHead}</div>}
            {p.sub && <div style={{ ...small, fontSize: 11.5, marginTop: 2 }}>{p.sub}</div>}
          </div>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 800, color: COLORS.text, whiteSpace: "nowrap" }}>
            CHF {p.price}
            <span style={{ fontSize: 11, fontWeight: 600, color: COLORS.dim }}> {p.per}</span>
          </div>
          {p.badge && (
            <span style={{ position: "absolute", top: -9, right: 12, fontFamily: "var(--f-display)", fontSize: 10, fontWeight: 700, color: COLORS.bg, background: COLORS.gold, padding: "3px 9px", borderRadius: 999 }}>{p.badge}</span>
          )}
        </div>
      ))}

      {/* Vertrauens-Zeile: sofortiger Vollzugriff, jederzeit kündbar — kein Kleingedrucktes */}
      <div data-premium-trialbox style={{ background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 16, padding: "14px 16px", marginTop: 4 }}>
        {(trial
          ? [
              { icon: "✓", text: t.trialRow1, strong: true },
              { icon: "✓", text: t.trialRow2 },
              { icon: "✓", text: t.trialRow3 },
            ]
          : [
              { icon: "✓", text: t.premiumToday, strong: true },
              { icon: "✓", text: t.premiumCancelAnytime },
            ]
        ).map((r, i, arr) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: i < arr.length - 1 ? 8 : 0 }}>
            <span style={{ fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 700, color: COLORS.gold, width: 16, textAlign: "center" }}>{r.icon}</span>
            <span style={{ fontFamily: r.strong ? "var(--f-display)" : "var(--f-text)", fontSize: r.strong ? 14 : 12.5, fontWeight: r.strong ? 700 : 400, color: r.strong ? COLORS.text : COLORS.dim }}>{r.text}</span>
          </div>
        ))}
      </div>

      <button
        data-premium-start
        disabled={buying}
        onClick={() => (isPlay ? buyPlay() : billing ? onCheckout(sel) : import.meta.env.DEV ? start(sel) : setBuyErr(t.premiumUnavailable))}
        style={{ width: "100%", marginTop: 12, background: COLORS.gold, color: "#fff", border: "none", borderRadius: 16, padding: "17px 16px", fontFamily: "var(--f-display)", fontWeight: 800, fontSize: 15.5, letterSpacing: 0.3, cursor: "pointer", opacity: buying ? 0.6 : 1, boxShadow: "0 12px 30px rgba(0,0,0,0.35)" }}
      >
        {buying ? t.authBusy : trial ? t.trialCta : t.premiumStartTrial}
      </button>
      {trial && <div data-premium-trialthen style={{ ...small, fontSize: 12.5, marginTop: 8, textAlign: "center", fontWeight: 600 }}>{t.trialHead + ", " + t.trialThen.replace("{p}", selPrice)}</div>}
      {buyErr && <div data-premium-buyerr style={{ ...small, fontSize: 12, marginTop: 8, textAlign: "center", color: COLORS.coral }}>{buyErr}</div>}
      {/* Konto kommt NACH der Zahlung — hier ist keine Anmeldung mehr nötig */}
      {isPlay ? <div style={{ ...small, fontSize: 11.5, marginTop: 8, textAlign: "center" }}>{Capacitor.getPlatform() === "ios" ? t.applePayHint : t.playPayHint}</div> : billing && <div style={{ ...small, fontSize: 11.5, marginTop: 8, textAlign: "center" }}>{t.billingPayHint}</div>}
      {/* Pflichtangaben für Store-Abos: Verlängerung, Käufe wiederherstellen, AGB + Datenschutz */}
      <div data-premium-autorenew style={{ ...small, fontSize: 10.5, marginTop: 10, textAlign: "center", lineHeight: 1.5 }}>{trial ? t.trialLegal.replace("{p}", selPrice) + " " : ""}{t.premiumAutoRenew}</div>
      <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "6px 14px", marginTop: 10, ...small, fontSize: 11.5 }}>
        {isPlay && (
          <span data-premium-restore onClick={restore} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>
            {restoring ? t.authBusy : t.premiumRestore}
          </span>
        )}
        {!authed && (
          <span data-premium-login onClick={onGoLogin} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>
            {t.authSwitchToLogin}
          </span>
        )}
        <span data-premium-terms onClick={() => setLegal("terms")} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>{t.setTermsRow}</span>
        <span data-premium-privacy onClick={() => setLegal("privacy")} style={{ color: COLORS.gold, fontWeight: 600, cursor: "pointer" }}>{t.settingsPrivacy}</span>
      </div>
      {restoreMsg && <div data-premium-restoremsg style={{ ...small, fontSize: 12, marginTop: 8, textAlign: "center" }}>{restoreMsg}</div>}
      {legal && (
        <div data-premium-legal={legal} style={{ position: "fixed", inset: 0, zIndex: 1200, background: COLORS.bg, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: "1px solid " + COLORS.border }}>
            <div onClick={() => setLegal(null)} style={{ cursor: "pointer", display: "flex" }}>
              <X size={20} color={COLORS.text} />
            </div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{legal === "terms" ? t.setTermsRow : t.settingsPrivacy}</div>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <LegalPageScreen src={legal === "terms" ? "/terms.html#en" : "/privacypolicy.html#en"} />
          </div>
        </div>
      )}
    </div>
  );
}

// Konto-Seite in den Einstellungen: angemeldet -> E-Mail, Abmelden, Konto löschen;
// nicht angemeldet -> dasselbe Formular wie beim Start.
function AccountScreen({ t, auth, onAuthed, onLogout, onDelete }) {
  const [confirm, setConfirm] = useState(false);
  const small = { fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim };
  if (!auth) return <AuthScreen t={t} compact onDone={onAuthed} />;
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <Card style={{ marginBottom: 14 }}>
        <div style={{ ...small, marginBottom: 4 }}>{t.authLoggedInAs}</div>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, wordBreak: "break-all" }}>{auth.user ? auth.user.email : ""}</div>
        {auth.user && auth.user.name ? <div style={{ ...small, marginTop: 4 }}>{auth.user.name}</div> : null}
      </Card>
      <button data-account-logout onClick={onLogout} style={{ width: "100%", background: COLORS.raised, color: COLORS.text, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "13px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
        {t.authLogout}
      </button>
      {!confirm ? (
        <div data-account-delete onClick={() => setConfirm(true)} style={{ ...small, color: COLORS.coral, textAlign: "center", marginTop: 16, cursor: "pointer", padding: 8 }}>
          {t.authDelete}
        </div>
      ) : (
        // Klare Bestätigung mit Abbrechen und Hinweis aufs Store-Abo (Fund aus dem Komplett-Test 23.12.2026)
        <Card style={{ marginTop: 16 }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text, marginBottom: 6 }}>{t.authDeleteSure}</div>
          <div style={{ ...small, lineHeight: 1.5, marginBottom: 14 }}>{t.authDeleteStoreHint}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setConfirm(false)} style={{ flex: 1, background: COLORS.raised, color: COLORS.text, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "12px 10px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              {t.recipeCancel}
            </button>
            <button data-account-delete-confirm onClick={onDelete} style={{ flex: 1, background: COLORS.coral, color: "#fff", border: "none", borderRadius: 12, padding: "12px 10px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              {t.authDeleteConfirm}
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}

function useAppVersionLabel(t) {
  // echte Store-Version (z. B. 1.0.30) statt fest "1.0"
  const [ver, setVer] = useState("");
  useEffect(() => {
    if (!IS_NATIVE_APP) return;
    let alive = true;
    import("@capacitor/app").then(({ App }) => App.getInfo()).then((i) => { if (alive && i && i.version) setVer(i.version); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return ver ? t.setVersion.replace(/1\.0$/, ver) : t.setVersion;
}

function SettingsScreen({ t, profile, reminders, onNav, onShare, shareMsg, lang = "de", setLang, appearance = "dark", setAppearance, friendsCount = 0, premium = null, account = null }) {
  const versionLabel = useAppVersionLabel(t);
  const { code: ccSet, name: ccSetName } = useCountry();
  const remOn = NOTIF_KINDS.filter((k) => reminders[k] && reminders[k].on).length;
  const [q, setQ] = useState("");
  const stat = (value, label) => (
    <div style={{ flex: 1, background: COLORS.bg, borderRadius: 12, padding: "9px 6px", textAlign: "center", border: "1px solid " + COLORS.border }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 15, fontWeight: 700, color: COLORS.text }}>{value}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 10.5, color: COLORS.dim, marginTop: 1 }}>{label}</div>
    </div>
  );
  const lookLabel = { light: t.setLight, dark: t.setDark, system: t.setSystem }[appearance] || t.setDark;
  // every row in one list: that is what the search field filters
  const groups = [
    {
      title: t.setGroupMine,
      rows: [
        { icon: User, label: t.authAccount, sub: account && account.user ? account.user.email : t.authNotSignedIn, key: "account" },
        { icon: Star, label: t.premiumTitle, sub: premium ? (premium.plan === "yearly" ? t.premiumYearly : t.premiumMonthly) + " · CHF " + PREMIUM_PLANS[premium.plan].chf : t.premiumSub, key: "premium" },
        { icon: Target, label: t.setGoalsRow, sub: profile.kcalGoal + " kcal", key: "settingsGoals" },
        { icon: Bell, label: t.reminders, sub: remOn + " / " + NOTIF_KINDS.length, key: "settingsReminders" },
        { icon: Palette, label: t.setDisplayRow, sub: lookLabel + " · " + (lang === "de" ? "Deutsch" : "English"), key: "settingsDisplay" },
      ],
    },
    {
      title: t.setGroupFeatures,
      rows: [
        { tint: "teal", icon: Link2, label: t.connSettings, key: "connections" },
        { tint: "teal", icon: Globe, label: t.countryRow, sub: ccSet ? flagOf(ccSet) + " " + ccSetName : t.countryNone2, key: "country" },
        { tint: "teal", icon: Users, label: t.friendsTitle, sub: friendsCount === 1 ? t.setFriendsOne : friendsCount ? t.setFriendsCount.replace("{n}", friendsCount) : t.setFriendsNone, key: "friends" },
        ...(!HIDE_INTAKE ? [{ tint: "teal", icon: Pill, label: t.intakeTitle, key: "intake" }] : []),
      ],
    },
    { title: t.setGroupData, rows: [{ tint: "coral", icon: Database, label: t.setDataRow, sub: t.setDataSub, key: "settingsData" }] },
    {
      title: t.setGroupHelp,
      rows: [
        { icon: MessageCircle, label: t.settingsSupport, key: "assistant" },
        { icon: HelpCircle, label: t.setHelpRow, key: "settingsHelp" },
        { icon: Share2, label: t.setShareRow, sub: shareMsg, onClick: onShare },
        { icon: Info, label: t.setAboutRow, sub: versionLabel, key: "settingsAbout" },
      ],
    },
    {
      title: t.setGroupLegal,
      rows: [
        { tint: "dim", icon: Shield, label: t.settingsPrivacy, key: "privacy" },
        { tint: "dim", icon: FileText, label: t.setTermsRow, key: "terms" },
        { tint: "dim", icon: Landmark, label: t.setImprintRow, key: "impressum" },
      ],
    },
  ];
  const needle = q.trim().toLowerCase();
  const shown = needle ? [{ title: t.setSearchHits, rows: groups.flatMap((g) => g.rows.filter((r) => (r.label + " " + (r.sub || "") + " " + g.title).toLowerCase().includes(needle))) }] : groups;
  const seg = (items, value, onPick, name) => (
    <div data-settings-seg={name} style={{ display: "flex", background: COLORS.raised, borderRadius: 12, padding: 3, flex: 1 }}>
      {items.map((it) => (
        <div key={it.v} data-seg-value={it.v} onClick={() => onPick && onPick(it.v)} style={{ flex: 1, textAlign: "center", padding: "7px 4px", borderRadius: 10, cursor: "pointer", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: value === it.v ? COLORS.bg : COLORS.dim, background: value === it.v ? COLORS.gold : "transparent", whiteSpace: "nowrap" }}>
          {it.l}
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <Card onClick={() => onNav("settingsProfile")} style={{ marginBottom: 24, cursor: "pointer", padding: "18px 16px 16px", background: "linear-gradient(160deg, " + COLORS.goldSoft + ", " + COLORS.surface + " 70%)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" style={{ width: 60, height: 60, borderRadius: "50%", objectFit: "cover", flexShrink: 0, border: "2px solid " + COLORS.gold }} />
          ) : (
            <Avatar avatar={(loadPub() || {}).avatar} name={profile.name} size={60} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 700, color: COLORS.text }}>{profile.name}</div>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, marginTop: 3 }}>{t.setProfileRow}</div>
          </div>
          <ChevronLeft size={16} color={COLORS.dim} style={{ transform: "rotate(180deg)", flexShrink: 0 }} />
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          {stat(profile.weight ? profile.weight + " kg" : "–", t.setWeightLabel)}
          {stat(profile.height ? profile.height + " cm" : "–", t.setHeightLabel)}
          {stat(profile.kcalGoal, "kcal / " + t.setDayLabel)}
        </div>
      </Card>

      <div style={{ position: "relative", marginBottom: 12 }}>
        <Search size={15} color={COLORS.dim} style={{ position: "absolute", left: 12, top: 13 }} />
        <input data-settings-search value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.setSearch} aria-label={t.setSearch} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", paddingLeft: 36, fontFamily: "var(--f-text)", fontSize: 13.5 }} />
        {q && (
          <div onClick={() => setQ("")} style={{ position: "absolute", right: 10, top: 10, cursor: "pointer" }}>
            <X size={16} color={COLORS.dim} />
          </div>
        )}
      </div>
      {!needle && (
        <div data-settings-quick style={{ display: "flex", gap: 8, marginBottom: 22 }}>
          {seg([{ v: "light", l: t.setLight }, { v: "dark", l: t.setDark }, { v: "system", l: t.setSystem }], appearance, setAppearance, "look")}
          <select
            data-settings-lang
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label={t.language}
            style={{ display: LANG_LIST.length > 1 ? undefined : "none", flex: 1, background: COLORS.raised, border: "none", borderRadius: 12, padding: "7px 10px", fontFamily: "var(--f-display)", fontSize: 12, fontWeight: 600, color: COLORS.text, textAlign: "center", textAlignLast: "center", appearance: "none", cursor: "pointer" }}
          >
            {LANG_LIST.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {shown.map((g) =>
        g.rows.length ? (
          <SettingsGroup key={g.title} title={g.title}>
            {g.rows.map((r) => (
              <SettingsRow key={r.label} tint={r.tint} icon={r.icon} label={r.label} sub={r.sub} onClick={r.onClick || (() => onNav(r.key))} />
            ))}
          </SettingsGroup>
        ) : (
          <div key="none" data-settings-none style={{ textAlign: "center", fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, padding: "18px 0" }}>{t.setSearchNone}</div>
        )
      )}

      <div style={{ textAlign: "center", fontFamily: "var(--f-text)", fontSize: 11.5, color: COLORS.dim }}>{versionLabel}</div>
    </div>
  );
}

function ProfileSettings({ t, profile, onSave }) {
  const [name, setName] = useState(profile.name || "");
  const [gender, setGender] = useState(profile.gender || "male");
  const [birth, setBirth] = useState(profile.birth || { d: "1", m: "1", y: "2000" });
  const [height, setHeight] = useState(String(profile.height || ""));
  const [saved, setSaved] = useState(false);
  const avatarRef = useRef(null);
  const canSave = name.trim() && Number(height) > 100 && Number(height) < 250;
  const save = () => {
    if (!canSave) return;
    onSave({ name: name.trim(), gender, birth, height: Number(height) });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };
  const pickAvatar = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    onSave({ avatarUrl: await downscaleImage(file, 320) });
  };
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 8 }}>
        <div onClick={() => avatarRef.current?.click()} style={{ position: "relative", width: 88, height: 88, cursor: "pointer" }}>
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" style={{ width: 88, height: 88, borderRadius: "50%", objectFit: "cover", display: "block" }} />
          ) : (
            <div style={{ width: 88, height: 88, borderRadius: "50%", background: COLORS.goldSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <User size={36} color={COLORS.gold} />
            </div>
          )}
          <div style={{ position: "absolute", right: -2, bottom: -2, width: 30, height: 30, borderRadius: "50%", background: COLORS.gold, border: `2px solid ${COLORS.bg}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Camera size={14} color={COLORS.bg} />
          </div>
        </div>
        <input ref={avatarRef} type="file" accept="image/*" style={{ display: "none" }} onChange={pickAvatar} />
        <span onClick={() => avatarRef.current?.click()} style={{ marginTop: 10, fontFamily: "var(--f-display)", fontSize: 12.5, fontWeight: 600, color: COLORS.gold, cursor: "pointer" }}>{t.setAvatarChange}</span>
        {profile.avatarUrl && (
          <span onClick={() => onSave({ avatarUrl: null })} style={{ marginTop: 6, fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, cursor: "pointer" }}>{t.setAvatarRemove}</span>
        )}
      </div>
      <SettingsLabel>{t.setName}</SettingsLabel>
      <TextField value={name} onChange={setName} placeholder={t.setName} />
      <SettingsLabel>{t.setGender}</SettingsLabel>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Chip label={t.obGenderFemale} active={gender === "female"} onClick={() => setGender("female")} />
        <Chip label={t.obGenderMale} active={gender === "male"} onClick={() => setGender("male")} />
        <Chip label={t.obGenderDiverse} active={gender === "diverse"} onClick={() => setGender("diverse")} />
      </div>
      <SettingsLabel>{t.setBirth}</SettingsLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.7fr 1.2fr", gap: 10 }}>
        {[
          { key: "d", options: Array.from({ length: 31 }, (_, i) => ({ v: i + 1, l: i + 1 })) },
          { key: "m", options: t.months.map((l, i) => ({ v: i + 1, l })) },
          { key: "y", options: Array.from({ length: 90 }, (_, i) => new Date().getFullYear() - 10 - i).map((v) => ({ v, l: v })) },
        ].map((f) => (
          <select key={f.key} value={birth[f.key]} onChange={(e) => setBirth((b) => ({ ...b, [f.key]: e.target.value }))} style={{ ...numInputStyle, padding: "12px 8px" }}>
            {f.options.map((o) => (
              <option key={o.v} value={o.v}>{o.l}</option>
            ))}
          </select>
        ))}
      </div>
      <SettingsLabel>{t.setHeight}</SettingsLabel>
      <input type="number" inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
      <button onClick={save} disabled={!canSave} style={{ width: "100%", marginTop: 22, background: canSave ? COLORS.gold : COLORS.raised, color: canSave ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: canSave ? "pointer" : "default" }}>
        {saved ? t.setSavedMsg : t.stepsSave}
      </button>
    </div>
  );
}

function GoalsSettings({ t, lang, profile, stepsGoal, onSave, premium = false, onUpsell = () => {} }) {
  const [goal, setGoal] = useState(profile.goal || "maintain");
  const [target, setTarget] = useState(String(profile.target || profile.weight || ""));
  const [targetDate, setTargetDate] = useState(profile.targetDate || new Date(Date.now() + 84 * 86400000).toISOString().slice(0, 10));
  const [manual, setManual] = useState(!!profile.kcalManual);
  const [kcalInput, setKcalInput] = useState(String(profile.kcalGoal || 2000));
  const [split, setSplit] = useState(profile.macroSplit || "balanced");
  const [steps, setSteps] = useState(String(stepsGoal));
  const defaultWater = Math.round(((profile.weight || 70) * 35) / 250) * 250;
  const [water, setWater] = useState(String(profile.waterGoalMl || defaultWater));
  const [saved, setSaved] = useState(false);
  const auto = computeKcalGoal({ gender: profile.gender, age: profile.age || ageFromBirth(profile.birth || { d: 1, m: 1, y: 2000 }), height: profile.height, weight: profile.weight, target: Number(target), goal, targetDate });
  const kcal = manual ? Math.round(Number(kcalInput)) : auto;
  const valid = kcal >= 800 && kcal <= 6000 && Number(steps) >= 500 && Number(water) >= 500;
  const macros = computeMacroTargets(kcal || 0, split);
  const save = () => {
    if (!valid) return;
    onSave(
      { goal, target: Number(target), targetDate, kcalManual: manual, kcalGoal: kcal, macroSplit: split, macroTargets: computeMacroTargets(kcal, split), waterGoalMl: Number(water) === defaultWater ? null : Number(water) },
      Math.round(Number(steps))
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };
  const goals = [
    { key: "cut", label: t.obGoalCut },
    { key: "maintain", label: t.obGoalMaintain },
    { key: "gain", label: t.obGoalGain },
    { key: "bulk", label: t.obGoalBulk },
  ];
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <SettingsLabel>{t.potSettingsLabel}</SettingsLabel>
      {premium ? (
        <PotentialPreview t={t} lang={lang} goalText={profile.vision3Months || ""} ownGoalField profile={{ gender: profile.gender, age: profile.age || ageFromBirth(profile.birth || { d: 1, m: 1, y: 2000 }), height: profile.height, weight: profile.weight, target: Number(target), goal }} />
      ) : (
        <div style={{ marginBottom: 4 }}>
          <PremiumLock t={t} label={t.premiumFeat4} onUpsell={onUpsell} />
        </div>
      )}
      <SettingsLabel>{t.setGoalType}</SettingsLabel>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {goals.map((g) => (
          <Chip key={g.key} label={g.label} active={goal === g.key} onClick={() => setGoal(g.key)} />
        ))}
      </div>
      <SettingsLabel>{t.setTargetWeight}</SettingsLabel>
      <input type="text" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
      <SettingsLabel>{t.setTargetDate}</SettingsLabel>
      <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box", colorScheme: "dark" }} />

      <SettingsLabel>{t.setKcal}</SettingsLabel>
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <Chip label={t.setKcalAuto} active={!manual} onClick={() => setManual(false)} />
        <Chip label={t.setKcalManual} active={manual} onClick={() => setManual(true)} />
      </div>
      {manual ? (
        <>
          <input type="number" inputMode="numeric" value={kcalInput} onChange={(e) => setKcalInput(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
          {kcal > 0 && kcal < (profile.gender === "female" ? 1200 : 1500) && <div data-kcal-low style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.coral, marginTop: 6, lineHeight: 1.45 }}>{t.setKcalLow}</div>}
        </>
      ) : (
        <div style={{ fontFamily: "var(--f-display)", fontSize: 24, fontWeight: 700, color: COLORS.text }}>{auto} <span style={{ fontSize: 13, color: COLORS.dim, fontWeight: 500 }}>kcal</span></div>
      )}
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 6 }}>{manual ? t.setKcalManualHint : t.setKcalHint}</div>

      <SettingsLabel>{t.setMacros}</SettingsLabel>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Chip label={t.setSplitBalanced} active={split === "balanced"} onClick={() => setSplit("balanced")} />
        <Chip label={t.setSplitProtein} active={split === "protein"} onClick={() => setSplit("protein")} />
        <Chip label={t.setSplitLowcarb} active={split === "lowcarb"} onClick={() => setSplit("lowcarb")} />
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 8 }}>
        {t.protein} {macros.protein} g · {t.carbs} {macros.carbs} g · {t.fat} {macros.fat} g
      </div>

      <SettingsLabel>{t.setStepsGoalLabel}</SettingsLabel>
      <input type="number" inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
      <SettingsLabel>{t.setWaterGoal}</SettingsLabel>
      <input type="number" inputMode="numeric" value={water} onChange={(e) => setWater(e.target.value)} style={{ ...numInputStyle, width: "100%", boxSizing: "border-box" }} />
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 6 }}>{t.setWaterDefault} {defaultWater} ml</div>

      <button onClick={save} disabled={!valid} style={{ width: "100%", marginTop: 24, background: valid ? COLORS.gold : COLORS.raised, color: valid ? COLORS.bg : COLORS.dim, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: valid ? "pointer" : "default" }}>
        {saved ? t.setSavedMsg : t.stepsSave}
      </button>
    </div>
  );
}

function DisplaySettings({ t, lang, setLang, display }) {
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <SettingsLabel>{t.setAppearance}</SettingsLabel>
      <div style={{ display: "flex", gap: 8 }}>
        <Chip label={t.setLight} active={display.appearance === "light"} onClick={() => display.setAppearance("light")} />
        <Chip label={t.setDark} active={display.appearance === "dark"} onClick={() => display.setAppearance("dark")} />
        <Chip label={t.setSystem} active={display.appearance === "system"} onClick={() => display.setAppearance("system")} />
      </div>
      <SettingsLabel>{t.seasonLook}</SettingsLabel>
      <div data-season-chips style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Chip label={t.seasonAuto} active={display.season === "auto"} onClick={() => display.setSeason("auto")} />
        <Chip label={t.seasonOff} active={display.season === "off"} onClick={() => display.setSeason("off")} />
        {SEASON_KEYS.map((k) => (
          <Chip key={k} label={t["season_" + k]} active={display.season === k} onClick={() => display.setSeason(k)} />
        ))}
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 8, lineHeight: 1.5 }}>{t.seasonHint}</div>
      <SettingsLabel>{t.lightSetting}</SettingsLabel>
      <div data-light-chips style={{ display: "flex", gap: 8 }}>
        <Chip label={t.optOn} active={!!display.ampel} onClick={() => display.setAmpel(true)} />
        <Chip label={t.seasonOff} active={!display.ampel} onClick={() => display.setAmpel(false)} />
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 8, lineHeight: 1.5 }}>{t.lightHint}</div>
      <SettingsLabel>{t.setTextSize}</SettingsLabel>
      <div style={{ display: "flex", gap: 8 }}>
        <Chip label={t.setSmall} active={display.textSize === "s"} onClick={() => display.setTextSize("s")} />
        <Chip label={t.setNormal} active={display.textSize === "m"} onClick={() => display.setTextSize("m")} />
        <Chip label={t.setLarge} active={display.textSize === "l"} onClick={() => display.setTextSize("l")} />
      </div>
      <SettingsLabel>{t.introSetting}</SettingsLabel>
      <div style={{ display: "flex", gap: 8 }}>
        <Chip label={t.introOn} active={display.intro} onClick={() => display.setIntro(true)} />
        <Chip label={t.introOff} active={!display.intro} onClick={() => display.setIntro(false)} />
      </div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: COLORS.dim, marginTop: 8 }}>{t.introHint}</div>
      {/* Nur eine Sprache aktiv: keine Sprachwahl anzeigen */}
      {LANG_LIST.length > 1 && <SettingsLabel>{t.language}</SettingsLabel>}
      <div style={{ display: LANG_LIST.length > 1 ? "flex" : "none", gap: 8, flexWrap: "wrap" }}>
        {LANG_LIST.map((l) => (
          <Chip key={l.code} label={l.label} active={lang === l.code} onClick={() => setLang(l.code)} />
        ))}
      </div>
    </div>
  );
}

// Opening animation in the style of the "paint splash" app openers: the logo
// slides in, an accent-coloured splat bursts out behind it while the sprout
// and the dumbbell of the logo move apart, then the colour floods the screen
// and the app appears. Tap to skip; it ends by itself after ~3 s and can be
// switched off in the settings.
// circles of the gooey splat (SVG units, viewBox 100 x 120) and the spray drops around it
const INTRO_SPLAT = [
  [50, 60, 26],
  [36, 47, 17],
  [64, 49, 18],
  [34, 76, 17],
  [66, 74, 18],
  [50, 35, 14],
  [50, 86, 14],
  [27, 62, 13],
  [73, 62, 13],
];
const INTRO_DROPS = [
  [13, 38, 3],
  [89, 84, 3.5],
  [19, 94, 2.4],
  [87, 28, 2.8],
];
// small badges for what the app can do; they pop up around the splat one after another
const INTRO_CHIPS = [UtensilsCrossed, Barcode, Camera, BookOpen, Droplets, Footprints, Timer, Dumbbell, Flame, TrendingUp];
const INTRO_MS = 2300;
// quick version for every further launch on the same day: same show, played faster, without the badges
const INTRO_MS_SHORT = 950;
const INTRO_SHORT_RATE = 2.2;
// the logo glyph (same shapes as public/logo.svg) with a dark edge so it reads on every colour
const LOGO_EDGE = { stroke: "#0D0D0D", strokeWidth: 9, strokeLinejoin: "round", paintOrder: "stroke" };

function IntroLogo() {
  return (
    <img src="/icon-512.png" alt="ASFIT" style={{ display: "block", width: "calc(var(--s) * 0.5)", height: "calc(var(--s) * 0.5)", borderRadius: "22%", boxShadow: "0 10px 28px rgba(0,0,0,0.22)", animation: "introBell 0.75s cubic-bezier(0.25, 1.3, 0.4, 1) 0.6s both" }} />
  );
}

// Figur aus dem App-Icon, die die Muskeln anspannt. Wird Zeile für Zeile gezeichnet: Der Kopf bleibt
// unverändert, ab dem Hals wird jede Zeile stufenlos etwas breiter bis zur vollen Breite an Brust und Armen.
// So gibt es keine Bruchkante zwischen Kopf und Körper.
function FlexFigure() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const img = new Image();
    img.src = "/intro-figure.png";
    let raf = 0;
    let t0 = 0;
    const smooth = (a, b, x) => {
      const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    // Bewegung wie bei einem echten Menschen: einatmen, mit Schwung in die Pose, zitternd halten, ausatmen.
    // Jede Bildzeile wird verschoben und gedehnt; alle Werte ändern sich stetig, deshalb reisst nichts.
    const backOut = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); // mit leichtem Überschwingen
    const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
    const draw = (now) => {
      if (!t0) t0 = now;
      const W = canvas.clientWidth;
      const dpr = Math.min(4, Math.max(2, (window.devicePixelRatio || 1) * 1.5)); // scharf auch auf 3x-Displays
      const px = Math.round(W * dpr);
      if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, px, px);
      const t = reduce ? 1.3 : (now - t0) / 1000;
      const inhale = ease(seg(t, 0.15, 0.55));
      const crunch = backOut(seg(t, 0.55, 0.95));
      const release = ease(seg(t, 1.75, 2.15));
      const pose = crunch * (1 - release * 0.75);
      const breath = 1 - pose; // Atmung zählt nur, solange nicht angespannt
      // Breite von Brust und Armen, Schulterhub, Kopf, Stauchung des Rumpfs
      const widen = -0.03 + inhale * 0.04 * breath + pose * 0.15;
      const shoulderUp = -(inhale * 0.008 * breath + pose * 0.02);
      const headDy = -inhale * 0.008 * breath + pose * 0.012;
      const squash = pose * 0.05;
      // Zittern: mehrere Frequenzen, Stärke schwankt wie bei echter Muskelspannung
      const hold = seg(t, 0.95, 1.05) * (1 - seg(t, 1.6, 1.8));
      const sec = now / 1000;
      const tremor = reduce ? 0 : hold * (Math.sin(sec * 47) * 0.6 + Math.sin(sec * 71 + 1.3) * 0.4) * (0.6 + 0.4 * Math.sin(sec * 5.3));
      const jx = tremor * 0.005 * px;
      const jw = tremor * 0.006;
      const sw = img.naturalWidth;
      const sh = img.naturalHeight;
      const rows = Math.max(256, Math.round(px / 1.5)); // feine Zeilen, damit die Verformung glatt bleibt
      // Zielposition einer Quellzeile y (0..1): Kopf starr, Hals überblendet, Rumpf hebt sich und wird gestaucht
      const mapY = (y) => {
        const body = smooth(0.3, 0.45, y);
        const below = Math.max(0, y - 0.45);
        return y + headDy * (1 - body) + shoulderUp * body - squash * below;
      };
      for (let i = 0; i < rows; i++) {
        const y0 = i / rows;
        const y1 = (i + 1) / rows;
        const wgt = smooth(0.33, 0.52, (y0 + y1) / 2);
        const scale = 1 + (widen + jw) * wgt;
        const dw = px * scale;
        const dx = (px - dw) / 2 + jx * wgt;
        const syi = Math.floor(y0 * sh);
        const shi = Math.max(1, Math.floor(y1 * sh) - syi);
        const d0 = mapY(y0) * px;
        const d1 = mapY(y1) * px;
        ctx.drawImage(img, 0, syi, sw, shi, dx, Math.floor(d0), dw, Math.ceil(d1 - Math.floor(d0)) + 0.5);
      }
      if (!reduce && t < 2.4) raf = requestAnimationFrame(draw);
    };
    const start = () => { raf = requestAnimationFrame(draw); };
    if (img.complete) start(); else img.onload = start;
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} data-intro-figure style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />;
}

// full = the whole show (very first start and first open of each day), otherwise the quick version
function StartIntro({ onDone, accent, full }) {
  const [phase, setPhase] = useState("play"); // play → exit (colour floods the screen) or skip (quick fade)
  const doneRef = useRef(false);
  const timers = useRef([]);
  const rootRef = useRef(null);
  const k = full ? 1 : 1 / INTRO_SHORT_RATE; // time scale of the exit transitions
  const leave = (mode) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setPhase(mode);
    timers.current.push(setTimeout(onDone, mode === "exit" ? 950 * k : 320));
  };
  useEffect(() => {
    if (!full && document.getAnimations) {
      document.getAnimations().forEach((a) => {
        const el = a.effect && a.effect.target;
        if (el && rootRef.current && rootRef.current.contains(el)) a.playbackRate = INTRO_SHORT_RATE;
      });
    }
    timers.current.push(setTimeout(() => leave("exit"), full ? INTRO_MS : INTRO_MS_SHORT));
    return () => timers.current.forEach(clearTimeout);
  }, []);
  const exit = phase === "exit";
  const skip = phase === "skip";
  // Die Figur aus dem App-Icon spannt die Muskeln an (FlexFigure verformt sie stufenlos, der Kopf bleibt ruhig).
  // Der Oberkörper wird breiter und zittert kurz, dazu Leuchten und Kraftlinien an den Schultern.
  const LINES = [
    [-58, 44, -150], [-62, 58, -175], [-55, 72, 160],
    [58, 44, -30], [62, 58, -5], [55, 72, 20],
  ];
  return (
    <div
      ref={rootRef}
      onClick={() => leave("skip")}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "#2585FF",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        opacity: exit || skip ? 0 : 1,
        transition: exit ? `opacity ${0.35 * k}s ease ${0.25 * k}s` : skip ? "opacity 0.3s ease" : "none",
        "--s": "min(78vw, 44vh, 420px)",
      }}
    >
      <style>{`
        @keyframes flexIn { 0% { transform: translateY(14px) scale(0.92); opacity: 0; } 100% { transform: translateY(0) scale(1); opacity: 1; } }
        @keyframes flexBody {
          0%, 22% { transform: scale(0.94, 1.01); }
          42% { transform: scale(1.12, 0.96); }
          48% { transform: scale(1.11, 0.962) translateX(-0.8%); }
          54% { transform: scale(1.125, 0.958) translateX(0.8%); }
          60% { transform: scale(1.11, 0.962) translateX(-0.7%); }
          66% { transform: scale(1.125, 0.958) translateX(0.7%); }
          74%, 86% { transform: scale(1.12, 0.96); }
          100% { transform: scale(1.03, 0.99); }
        }
        @keyframes flexHead { 0%, 22% { transform: translateY(0); } 42%, 86% { transform: translateY(1.2%); } 100% { transform: translateY(0.4%); } }
        @keyframes flexGlow {
          0%, 30% { filter: drop-shadow(0 0 0 rgba(255,255,255,0)); }
          55%, 82% { filter: drop-shadow(0 0 calc(var(--s) * 0.035) rgba(255,255,255,0.85)); }
          100% { filter: drop-shadow(0 0 calc(var(--s) * 0.015) rgba(255,255,255,0.4)); }
        }
        @keyframes flexLine { 0%, 40% { transform: rotate(var(--a)) translateX(0) scaleX(0.2); opacity: 0; } 55% { opacity: 1; } 85% { transform: rotate(var(--a)) translateX(calc(var(--s) * 0.09)) scaleX(1); opacity: 0; } 100% { opacity: 0; } }
        @keyframes flexRing { 0%, 38% { transform: scale(0.6); opacity: 0; } 50% { opacity: 0.55; } 100% { transform: scale(1.5); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { [data-flex] { animation: none !important; } }
      `}</style>
      <div style={{ position: "relative", width: "var(--s)", height: "var(--s)", transition: `transform ${0.45 * k}s cubic-bezier(0.55, 0, 0.9, 0.5)`, transform: exit ? "scale(1.25)" : "scale(1)" }}>
        <div data-flex style={{ position: "absolute", inset: "-10%", borderRadius: "50%", border: "3px solid rgba(255,255,255,0.7)", animation: "flexRing 1.8s ease-out 0.25s both" }} />
        <div data-flex style={{ position: "absolute", inset: 0, animation: "flexIn 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) both" }}>
          <div data-flex style={{ position: "absolute", inset: 0, animation: "flexGlow 1.9s ease-out 0.2s both" }}>
            <FlexFigure />
          </div>
          {LINES.map(([x, y, a], i) => (
            <div key={i} style={{ position: "absolute", left: `${50 + x * 0.72}%`, top: `${y}%`, width: 0, height: 0 }}>
              <div data-flex style={{ "--a": `${a}deg`, position: "absolute", width: "calc(var(--s) * 0.1)", height: 4, marginTop: -2, borderRadius: 2, background: "#fff", transformOrigin: "0 50%", animation: `flexLine 1.9s ease-out ${0.2 + (i % 3) * 0.05}s both` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Professioneller Start: tiefschwarzer Screen, Logo + Wortmarke blenden ruhig
// ein, eine feine Akzentlinie läuft durch — kein Spektakel, ein Markenauftritt.
// Erscheint nur beim allerersten Start (asfit.introEver), danach nie wieder.
// Kinoreifes, typografisches Intro: Die Wortmarke baut sich Buchstabe für
// Buchstabe auf (aus der Unschärfe, mit Versatz), ein schmaler Lichtstrahl in
// der Markenfarbe zieht einmal darüber, eine Haarlinie setzt den Schlusspunkt.
// Zurückhaltung statt Spektakel — nichts blinkt, nichts wirkt generiert.
function StartIntroPro({ onDone, accent }) {
  const [exit, setExit] = useState(false);
  useEffect(() => {
    const end = setTimeout(() => setExit(true), 2300);
    return () => clearTimeout(end);
  }, []);
  useEffect(() => {
    if (!exit) return undefined;
    const id = setTimeout(onDone, 500);
    return () => clearTimeout(id);
  }, [exit, onDone]);
  return (
    <div data-intro-pro onClick={() => setExit(true)} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "#040404", display: "flex", alignItems: "center", justifyContent: "center", opacity: exit ? 0 : 1, transition: "opacity 0.5s ease", cursor: "pointer", overflow: "hidden" }}>
      <style>{`
        @keyframes inLetter { 0% { opacity: 0; transform: translateY(18px); filter: blur(10px); } 100% { opacity: 1; transform: translateY(0); filter: blur(0); } }
        @keyframes inSweep { 0% { left: -12%; opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { left: 108%; opacity: 0; } }
        @keyframes inRule { 0% { transform: scaleX(0); } 100% { transform: scaleX(1); } }
        @keyframes inCaption { 0% { opacity: 0; } 100% { opacity: 1; } }
      `}</style>
      <div style={{ position: "relative", textAlign: "center", padding: "0 24px" }}>
        <div style={{ position: "relative", display: "inline-block", overflow: "hidden", padding: "6px 10px" }}>
          <div style={{ fontFamily: "var(--f-display)", fontSize: 46, fontWeight: 800, letterSpacing: 10, color: "#F4F4F5", lineHeight: 1 }}>
            {"ASFIT".split("").map((ch, i) => (
              <span key={i} style={{ display: "inline-block", animation: `inLetter 0.65s cubic-bezier(0.2, 0.75, 0.25, 1) ${0.15 + i * 0.09}s both` }}>{ch}</span>
            ))}
          </div>
          {/* schmaler Lichtstrahl, der einmal über die Wortmarke zieht */}
          <div style={{ position: "absolute", top: 0, bottom: 0, width: 46, left: "-12%", background: `linear-gradient(100deg, transparent, ${accent}33 35%, #FFFFFF2E 50%, ${accent}33 65%, transparent)`, animation: "inSweep 0.9s cubic-bezier(0.6, 0, 0.3, 1) 0.85s both", pointerEvents: "none" }} />
        </div>
        <div style={{ width: 46, height: 2, background: accent, margin: "18px auto 0", transformOrigin: "center", animation: "inRule 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) 1.35s both" }} />
        <div style={{ fontFamily: "var(--f-text)", fontSize: 10.5, fontWeight: 600, letterSpacing: 4, color: "rgba(255,255,255,0.4)", marginTop: 16, animation: "inCaption 0.7s ease 1.6s both" }}>SWISS MADE FITNESS</div>
      </div>
    </div>
  );
}

function RemindersSettings({ t, lang, notif, setNotif, native }) {
  const wd = INTAKE_WEEKDAYS[lang] || INTAKE_WEEKDAYS.en;
  // Android 13+/iOS: notifications only arrive when the system permission is granted. Ask right when a
  // reminder is switched on and, if the system blocks the dialog (denied earlier), show a hint with a
  // button into the system settings — otherwise the switch looks on but nothing ever fires.
  const [notifPerm, setNotifPerm] = useState("granted");
  // Android 14+: exakte Alarme ("Wecker und Erinnerungen") sind ab Werk aus — ohne sie kommen
  // Erinnerungen bis zu ~15 Minuten verspätet. Karte mit Direktlink in die System-Einstellung.
  const [exactPerm, setExactPerm] = useState("granted");
  useEffect(() => {
    if (!native) return undefined;
    const check = async () => {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        const p = await LocalNotifications.checkPermissions();
        setNotifPerm(p.display);
        if (Capacitor.getPlatform() === "android") {
          const ex = await LocalNotifications.checkExactNotificationSetting();
          setExactPerm(ex.exact_alarm || "granted");
        }
      } catch {}
    };
    check();
    // Back from the system settings: re-check so the warning disappears right away.
    const onVis = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [native]);
  const askNotifPerm = async () => {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const p = await LocalNotifications.requestPermissions();
      setNotifPerm(p.display);
    } catch {}
  };
  const openNotifSettings = async () => {
    try {
      const { NativeSettings, AndroidSettings, IOSSettings } = await import("capacitor-native-settings");
      await NativeSettings.open({ optionAndroid: AndroidSettings.AppNotification, optionIOS: IOSSettings.App });
    } catch {}
  };
  // Öffnet die Android-Seite "Wecker und Erinnerungen" dieser App; der visibilitychange-Check
  // oben blendet die Karte aus, sobald die Berechtigung erteilt wurde.
  const openExactSettings = async () => {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const ex = await LocalNotifications.changeExactNotificationSetting();
      if (ex && ex.exact_alarm) setExactPerm(ex.exact_alarm);
    } catch {}
  };
  const set = (k, patch) => {
    setNotif({ ...notif, [k]: { ...notif[k], ...patch } });
    if (native && patch.on) askNotifPerm();
  };
  const rows = [
    { k: "breakfast", label: t.remBreakfast, icon: UtensilsCrossed, kind: "time" },
    { k: "lunch", label: t.remLunch, icon: UtensilsCrossed, kind: "time" },
    { k: "dinner", label: t.remDinner, icon: UtensilsCrossed, kind: "time" },
    { k: "water", label: t.remWater, icon: Droplets, kind: "water" },
    { k: "weigh", label: t.remWeigh, icon: TrendingUp, kind: "time" },
    { k: "train", label: t.remTrain, sub: t.remTrainSub, icon: Dumbbell, kind: "time" },
    { k: "missed", label: t.remMissed, sub: t.remMissedSub, icon: Dumbbell, kind: "time" },
    { k: "streak", label: t.remStreak, sub: t.remStreakSub, icon: Flame, kind: "time" },
    ...(HIDE_INTAKE ? [] : [{ k: "intake", label: t.remIntake, sub: t.remIntakeSub, icon: Pill, kind: "time" }]),
    { k: "comeback", label: t.remComeback, sub: t.remComebackSub, icon: Bell, kind: "none" },
  ];
  const small = { fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim };
  const timeBox = (value, onChange) => <input type="time" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} style={{ ...numInputStyle, width: 120 }} />;
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ ...small, margin: "0 2px 14px", lineHeight: 1.5 }}>{native ? t.remNoteNative : t.remNoteWeb}</div>
      {native && notifPerm !== "granted" && NOTIF_KINDS.some((k) => notif[k] && notif[k].on) && (
        <Card data-notif-perm style={{ padding: "13px 14px", marginBottom: 14, border: "1px solid " + COLORS.gold }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <Bell size={16} color={COLORS.gold} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text, lineHeight: 1.5 }}>{t.remPermWarn}</div>
          </div>
          <button
            data-notif-perm-btn
            onClick={() => (notifPerm === "prompt" ? askNotifPerm() : openNotifSettings())}
            style={{ width: "100%", marginTop: 12, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
          >
            {t.remPermBtn}
          </button>
        </Card>
      )}
      {native && notifPerm === "granted" && exactPerm !== "granted" && NOTIF_KINDS.some((k) => notif[k] && notif[k].on) && (
        <Card data-exact-perm style={{ padding: "13px 14px", marginBottom: 14, border: "1px solid " + COLORS.border }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <Bell size={16} color={COLORS.dim} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.text, lineHeight: 1.5 }}>{t.remExactWarn}</div>
          </div>
          <button
            data-exact-perm-btn
            onClick={openExactSettings}
            style={{ width: "100%", marginTop: 12, background: COLORS.raised, color: COLORS.text, border: "1px solid " + COLORS.border, borderRadius: 12, padding: "11px 14px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
          >
            {t.remExactBtn}
          </button>
        </Card>
      )}
      <Card style={{ padding: 0, overflow: "hidden", marginBottom: 14 }}>
        {rows.map((r, i) => (
          <div key={r.k} data-rem={r.k} style={{ padding: "13px 14px", borderTop: i === 0 ? "none" : "1px solid " + COLORS.border }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <r.icon size={16} color={COLORS.dim} style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 14.5, color: COLORS.text }}>{r.label}</div>
                  {r.sub && <div style={{ ...small, fontSize: 12, marginTop: 2, lineHeight: 1.4 }}>{r.sub}</div>}
                </div>
              </div>
              <Switch checked={!!notif[r.k].on} onChange={(v) => set(r.k, { on: v })} />
            </div>
            {notif[r.k].on && r.kind === "time" && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
                <span style={small}>{t.remTime}</span>
                {timeBox(notif[r.k].time, (v) => set(r.k, { time: v }))}
              </div>
            )}
            {notif[r.k].on && r.kind === "water" && (
              <div data-water style={{ marginTop: 12 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                  <Chip label={t.remWaterModeEvery} active={notif.water.mode !== "times"} onClick={() => set("water", { mode: "interval" })} />
                  <Chip label={t.remWaterModeTimes} active={notif.water.mode === "times"} onClick={() => set("water", { mode: "times" })} />
                </div>
                {notif.water.mode === "times" ? (
                  <div>
                    <div style={{ ...small, fontSize: 12, lineHeight: 1.45, marginBottom: 8 }}>{t.remWaterTimesHint}</div>
                    {(notif.water.times || []).map((tm, i) => (
                      <div key={i} data-water-time style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        {timeBox(tm, (v) => set("water", { times: notif.water.times.map((x, j) => (j === i ? v : x)) }))}
                        <div data-water-del onClick={() => set("water", { times: notif.water.times.filter((_, j) => j !== i) })} aria-label={t.delete} style={{ cursor: "pointer", padding: 8 }}>
                          <Trash2 size={16} color={COLORS.dim} />
                        </div>
                      </div>
                    ))}
                    {(notif.water.times || []).length < 12 && (
                      <div
                        data-water-add
                        onClick={() => {
                          const cur = notif.water.times || [];
                          const last = cur.length ? cur[cur.length - 1] : "08:00";
                          const h = Math.min(22, (parseInt(last.slice(0, 2), 10) || 8) + 2);
                          set("water", { times: [...cur, String(h).padStart(2, "0") + last.slice(2)] });
                        }}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.gold, cursor: "pointer", padding: "4px 0" }}
                      >
                        <Plus size={14} /> {t.remWaterAdd}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                      {[1, 2, 3, 4].map((n) => (
                        <Chip key={n} label={t.remWaterEvery.replace("{n}", n)} active={notif.water.every === n} onClick={() => set("water", { every: n })} />
                      ))}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <span style={small}>{t.remWaterFrom}</span>
                      {timeBox(notif.water.from, (v) => set("water", { from: v }))}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={small}>{t.remWaterTo}</span>
                      {timeBox(notif.water.to, (v) => set("water", { to: v }))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </Card>
      {(notif.train.on || notif.missed.on) && (
        <div data-rem-days>
          <Card style={{ marginBottom: 14 }}>
            <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text, marginBottom: 10 }}>{t.remDays}</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <Chip key={d} label={wd[d]} active={notif.days.includes(d)} onClick={() => setNotif({ ...notif, days: notif.days.includes(d) ? notif.days.filter((x) => x !== d) : [...notif.days, d] })} />
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function DataSettings({ t, lang, onReplayOnboarding, premium = false, onUpsell = () => {} }) {
  const [confirmingDanger, setConfirmingDanger] = useState(false);
  useEffect(() => {
    if (!confirmingDanger) return undefined;
    const id = setTimeout(() => setConfirmingDanger(false), 4000);
    return () => clearTimeout(id);
  }, [confirmingDanger]);
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, margin: "0 2px 14px", lineHeight: 1.5 }}>{t.setDataIntro}</div>
      <Card style={{ marginBottom: 18 }}>
        <BackupCard t={t} lang={lang} premium={premium} onUpsell={onUpsell} />
      </Card>
      <SettingsGroup>
        <SettingsRow icon={RotateCcw} tint="dim" label={t.replayOnboarding} onClick={onReplayOnboarding} />
      </SettingsGroup>
      <Card style={{ border: "1px solid " + COLORS.coral }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 14, color: COLORS.coral, fontWeight: 700 }}>{t.setDangerTitle}</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, margin: "4px 0 12px", lineHeight: 1.45 }}>{t.setDangerText}</div>
        <button
          onClick={() => {
            if (!confirmingDanger) {
              setConfirmingDanger(true);
              return;
            }
            setConfirmingDanger(false);
            Object.keys(localStorage).filter((k) => k.startsWith("asfit.")).forEach((k) => localStorage.removeItem(k));
            window.location.reload();
          }}
          style={{ width: "100%", background: confirmingDanger ? COLORS.coral : COLORS.coralSoft, color: confirmingDanger ? "#fff" : COLORS.coral, border: "1px solid " + COLORS.coral, borderRadius: 10, padding: "11px 12px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
        >
          {confirmingDanger ? t.setDangerConfirm : t.setDangerTitle}
        </button>
      </Card>
    </div>
  );
}

function HelpSettings({ t, onOpenAssistant }) {
  const [open, setOpen] = useState(null);
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <button onClick={onOpenAssistant} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 18px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14, cursor: "pointer", marginBottom: 20 }}>
        <MessageCircle size={17} /> {t.setAskAi}
      </button>
      <SettingsLabel>{t.setFaqTitle}</SettingsLabel>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {t.setFaq.map((f, i) => (
          <div key={i} style={{ borderTop: i === 0 ? "none" : "1px solid " + COLORS.border }}>
            <div onClick={() => setOpen(open === i ? null : i)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "13px 14px", cursor: "pointer" }}>
              <span style={{ fontFamily: "var(--f-text)", fontSize: 14, fontWeight: 500, color: COLORS.text }}>{f.q}</span>
              <ChevronDown size={16} color={COLORS.dim} style={{ flexShrink: 0, transform: open === i ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
            </div>
            {open === i && <div style={{ padding: "0 14px 14px", fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.55 }}>{f.a}</div>}
          </div>
        ))}
      </Card>
    </div>
  );
}

function AboutSettings({ t }) {
  const aboutVer = (useAppVersionLabel(t).match(/(\d+(?:\.\d+)+)\s*$/) || [, "1.0"])[1];
  const block = (title, text) => (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ fontFamily: "var(--f-display)", fontSize: 13.5, fontWeight: 600, color: COLORS.text, marginBottom: 6 }}>{title}</div>
      <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, lineHeight: 1.55 }}>{text}</div>
    </Card>
  );
  return (
    <div style={{ padding: "0 20px 28px" }}>
      <div style={{ textAlign: "center", padding: "10px 0 22px" }}>
        <img src="/icon-192.png" alt="ASFIT" style={{ width: 76, height: 76, borderRadius: 22, display: "block", margin: "0 auto 12px" }} />
        <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 800, color: COLORS.text }}>ASFIT</div>
        <div style={{ fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, marginTop: 4 }}>{t.setAboutVersion} {aboutVer}</div>
      </div>
      {block(t.setAboutData, t.setAboutDataText)}
      {block(t.setAboutAi, t.setAboutAiText)}
      {block(t.setAboutDisclaimer, t.setAboutDisclaimerText)}
    </div>
  );
}

/* ---------------- App shell ---------------- */

// Real device clock for the mock status bar (was a fixed "9:41" placeholder).
function StatusBarClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return <span>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>;
}

function useIsPhone() {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.innerWidth < 520);
  useEffect(() => {
    const on = () => setPhone(window.innerWidth < 520);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return phone;
}

export default function AsmarFitApp() {
  const isPhone = useIsPhone();
  const [onboarded, setOnboarded] = usePersisted("onboarded", false);
  const [tab, setTab] = useState("home");
  // section colour follows the active tab (CSS variable --c-section)
  useEffect(() => {
    applySection(tab);
  }, [tab]);
  const [storedLang, setLang] = usePersisted("lang", detectLang());
  // Nur noch Englisch: eine frueher gespeicherte andere Sprache wird ignoriert
  const lang = LANG_LIST.some((l) => l.code === storedLang) ? storedLang : "en";
  CUR_LANG = lang;
  // Arabisch liest von rechts nach links — das Layout (Flexbox) spiegelt der
  // Browser über dir="rtl" von selbst.
  useEffect(() => {
    try {
      document.documentElement.dir = String(lang).slice(0, 2) === "ar" ? "rtl" : "ltr";
    } catch {}
  }, [lang]);
  const [overlay, setOverlay] = useState(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [libraryReturnTo, setLibraryReturnTo] = useState("main");
  const [activeMealKey, setActiveMealKey] = useState("snacks");
  const [planName, setPlanName] = usePersisted("planName", null);
  // The actual days/exercises of the saved plan — previously the plan
  // builder only kept the name and threw this away, so "Workout starten"
  // always opened a blank free workout no matter what plan was built.
  const [planDays, setPlanDays] = usePersisted("planDays", []);
  // Alle eigenen Pläne bleiben gespeichert — ein neuer Plan überschreibt nicht mehr den alten.
  const [savedPlans, setSavedPlans] = usePersisted("savedPlans", []);
  useEffect(() => {
    if (!planName || !Array.isArray(planDays) || !planDays.length) return;
    setSavedPlans((list) => {
      const arr = Array.isArray(list) ? list : [];
      const i = arr.findIndex((p) => p.name === planName);
      const entry = { name: planName, days: planDays };
      if (i >= 0) return JSON.stringify(arr[i]) === JSON.stringify(entry) ? arr : arr.map((p, j) => (j === i ? entry : p));
      return [entry, ...arr].slice(0, 20);
    });
  }, [planName, planDays]); // eslint-disable-line react-hooks/exhaustive-deps
  const [units, setUnits] = usePersisted("units", "kg");
  const [notifRaw, setNotif] = usePersisted("notif", legacyNotif(lsJson("reminders"), lsJson("reminderTimes")));
  const notif = useMemo(() => normalizeNotif(notifRaw), [notifRaw]);
  const [shareMsg, setShareMsg] = useState(null);

  const [pbName, setPbName] = usePersisted("pbName", "");
  const [pbDays, setPbDays] = usePersisted("pbDays", []);
  const [pbSelectedDay, setPbSelectedDay] = useState(null);

  const [notesFilter, setNotesFilter] = useState(0);
  const [notes, setNotes] = usePersisted("notes", []);

  const [meals, setMeals] = usePersistedDaily("meals", { breakfast: [], lunch: [], dinner: [], snacks: [] });

  // Real user data, populated once onboarding finishes — no seeded demo
  // values, so every screen starts from an honest empty state.
  const [storedProfile, setProfile] = usePersisted("profile", {
    name: "",
    weight: null,
    height: null,
    target: null,
    goal: null,
    kcalGoal: 2200,
    macroTargets: computeMacroTargets(2200),
    vision3Months: "",
    visionWhy: "",
  });
  // Ältere Profile, Backups oder ein übersprungenes Onboarding können ohne Kalorien-/Makroziele
  // gespeichert sein — dann stürzte die Startseite ab. Fehlende Werte hier immer ergänzen.
  const profile = useMemo(() => {
    const p = storedProfile && typeof storedProfile === "object" ? storedProfile : {};
    const kcalGoal = Number(p.kcalGoal) > 0 ? Number(p.kcalGoal) : 2200;
    const mt = p.macroTargets;
    const macrosOk = mt && Number.isFinite(Number(mt.protein)) && Number.isFinite(Number(mt.carbs)) && Number.isFinite(Number(mt.fat));
    if (kcalGoal === p.kcalGoal && macrosOk) return p;
    return { ...p, kcalGoal, macroTargets: macrosOk ? mt : computeMacroTargets(kcalGoal, p.macroSplit || "balanced") };
  }, [storedProfile]);
  const [appearance, setAppearance] = usePersisted("appearance", "dark");
  const [colorTheme, setColorTheme] = usePersisted("colorTheme", "auto");
  const [textSize, setTextSize] = usePersisted("textSize", "m");
  // Opening animation: once per app launch, never for people who asked the OS to reduce motion.
  const [introOn, setIntroOn] = usePersisted("intro", true);
  const [introDone, setIntroDone] = useState(() => {
    try {
      // Das Intro kommt genau EINMAL (allererster Start) — danach nie wieder.
      if (/[?&]intro=1/.test(window.location.search)) return false; // zum Vorführen: ?intro=1 spielt es erneut
      if (localStorage.getItem("asfit.introEver")) return true;
      if (sessionStorage.getItem("asfit.introShown")) return true;
    } catch {
      /* storage unavailable */
    }
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  });
  // whole show on the very first start and the first open of each day, quick version after that
  const [introFull] = useState(() => {
    try {
      return localStorage.getItem("asfit.introDay") !== todayStamp();
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("asfit.introDay", todayStamp());
    } catch {
      /* storage unavailable */
    }
  }, []);
  useEffect(() => {
    if (!onboarded && introOn && !introDone) prewarmRealtime();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finishIntro = () => {
    try {
      localStorage.setItem("asfit.introEver", "1");
      sessionStorage.setItem("asfit.introShown", "1");
    } catch {
      /* storage unavailable */
    }
    setIntroDone(true);
  };
  useEffect(() => {
    const resolve = () => applyTheme(colorTheme === "auto" ? profile.gender : colorTheme, appearance);
    resolve();
    if (appearance !== "system" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", resolve);
    return () => mq.removeEventListener("change", resolve);
  }, [profile.gender, colorTheme, appearance]);
  useEffect(() => {
    document.documentElement.style.zoom = { s: "0.92", m: "1", l: "1.12" }[textSize] || "1";
  }, [textSize]);
  const [weightLog, setWeightLog] = usePersisted("weightLog", []);
  const weightLogRef = useRef([]);
  weightLogRef.current = weightLog;
  const [workoutHistory, setWorkoutHistory] = usePersisted("workoutHistory", []);
  const historyRef = useRef([]);
  historyRef.current = workoutHistory;
  const [personalBests, setPersonalBests] = usePersisted("personalBests", {});
  const [lastWorkoutSummary, setLastWorkoutSummary] = useState(null);
  // Antwort des Schwierigkeits-Check-ins (nach 1./2. Workout): "harder" | "easier" | null
  const [difficultyBias, setDifficultyBias] = usePersisted("difficultyBias", null);
  // Wochen-Challenge mit einem Freund: letzter importierter Stand des Freundes
  const [challenge, setChallenge] = usePersisted("challenge", null);
  const [cardioBests, setCardioBests] = usePersisted("cardioBests", {});
  // A workout in progress is persisted immediately (start time + entries so
  // far), so it keeps counting real elapsed time and survives the app being
  // backgrounded or fully closed — only "Workout beenden" or discarding it
  // clears this, not leaving the screen.
  const [activeWorkout, setActiveWorkout] = usePersisted("activeWorkout", null);
  const startOrResumeWorkout = (presetEntries) => {
    setActiveWorkout((w) => { if (w) return w; const n0 = Date.now(); return { startedAt: n0, pausedAt: n0, notStarted: true, entries: presetEntries || [] }; });
    setOverlay("workout");
  };
  const [customRecords, setCustomRecords] = usePersisted("customRecords", []);
  const [progressPhotos, setProgressPhotos] = usePersisted("progressPhotos", []);
  const [myMeals, setMyMeals] = usePersisted("myMeals", []);
  const [recentFoods, setRecentFoods] = usePersisted("recentFoods", []);
  const [pantry, setPantry] = usePersisted("pantry", []);
  const [pantryTarget, setPantryTarget] = useState(null); // folder id while foods are being picked for it
  const [pantryOpenId, setPantryOpenId] = useState(null);
  const [pantryReturn, setPantryReturn] = useState(null); // where "back" goes from the pantry screen
  const [fastfood, setFastfood] = usePersisted("fastfood", { last: null, custom: {}, mine: [] }); // eating-out planner: last chain
  const [showAllEx, setShowAllEx] = usePersisted("exAll", false); // library: false = only what fits the onboarding choice
  const [recipeImport, setRecipeImport] = useState(null); // a pasted link that opens the recipe import straight away
  const [intake, setIntake] = usePersisted("intake", { subs: [], log: [], card: true });
  const [intakeReturn, setIntakeReturn] = useState("settings"); // where "back" goes from the intake log
  const [rivals, setRivals] = usePersisted("rivals", []);
  // Nach "Duell senden": Platzhalter in meiner Liste, bis der Antwort-Code des Freundes kommt
  const [duelSent, setDuelSent] = usePersisted("duelSent", null);
  // Angefragte Seite: solange true, erinnert eine Karte daran, den eigenen Stand zurückzuschicken
  const [duelNeedsReply, setDuelNeedsReply] = usePersisted("duelNeedsReply", false);
  // ASFIT Premium (6.90/Mt. oder 49.90/Jahr): Status lokal; Abbuchung spaeter via Store-Billing
  const [premium, setPremium] = usePersisted("premium", null);
  // Android-App: Premium zählt nur, wenn es vom Server bestätigt wurde (echter Google-Play-Kauf).
  // Das räumt den Gratis-Unlock alter Testversionen weg und verhindert, dass ein manipuliertes
  // Backup Premium einschleust — der Kauf-Knopf erscheint dann wieder.
  useEffect(() => {
    if (!IS_NATIVE_APP || Capacitor.getPlatform() !== "android") return;
    setPremium((p) => (p && p.src !== "server" ? null : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Premium aktiv? (lokal gekauft oder vom Server bestätigt, Laufzeit nicht abgelaufen)
  const premiumActive = Boolean(premium && premium.renews > Date.now());
  // KI-Funktionen (Foto-Scan, KI-Rezepte, Wochenplan, Coach, Prognose) sind
  // Premium-exklusiv: aiGate() öffnet ohne aktives Abo immer den Upsell-Dialog.
  const AI_LIMITS = {};
  const [aiQuota, setAiQuota] = usePersisted("aiQuota", {});
  const [aiLimitHit, setAiLimitHit] = useState(null);
  // Stand des Monatskontingents vom Server (für den Premium-Bildschirm) und der Paket-Kauf
  const [aiUsage, setAiUsage] = useState(null);
  const [billingPack, setBillingPack] = useState(false); // Stripe-Preis für das KI-Paket vorhanden?
  const [packFocus, setPackFocus] = useState(false);
  useEffect(() => {
    const h = (e) => {
      const d = e.detail || {};
      setAiLimitHit({ kind: d.kind, used: d.used, limit: d.limit, quota: true, credits: d.credits, pack: d.pack });
    };
    window.addEventListener("asfit-ai-quota", h);
    return () => window.removeEventListener("asfit-ai-quota", h);
  }, []);
  const aiUsed = (kind) => (aiQuota.wk === isoWeekKey() ? aiQuota[kind] || 0 : 0);
  const aiLeft = (kind) => Math.max(0, (AI_LIMITS[kind] || 0) - aiUsed(kind));
  const aiGate = (kind) => {
    if (premiumActive) return true;
    if (!(kind in AI_LIMITS)) {
      // Premium-exklusive Funktion (z. B. Wochenplan)
      setAiLimitHit({ kind, used: 0, limit: 0 });
      return false;
    }
    if (aiUsed(kind) >= AI_LIMITS[kind]) {
      setAiLimitHit({ kind, used: aiUsed(kind), limit: AI_LIMITS[kind] });
      return false;
    }
    setAiQuota((q) => (q.wk === isoWeekKey() ? { ...q, [kind]: (q[kind] || 0) + 1 } : { wk: isoWeekKey(), [kind]: 1 }));
    return true;
  };
  // Konto (E-Mail/Google/Apple): {token, user}. Ein Konto ist Pflicht — "authFallback"
  // greift nur, wenn der Server gar kein Konto-System anbietet (Self-Hosting/offline).
  const [auth, setAuth] = usePersisted("auth", null);
  // Konto-Sync: Änderungen regelmäßig und beim Verlassen der App zum Konto sichern
  // (unverändert = kein Netzverkehr; der Abgleich läuft über eine Prüfsumme)
  useEffect(() => {
    const token = auth && auth.token;
    if (!token || !onboarded) return undefined;
    const h = { Authorization: "Bearer " + token };
    const push = () => pushSync(API_BASE, h);
    const t1 = setTimeout(push, 8000);
    const iv = setInterval(push, 90_000);
    const onHide = () => {
      if (document.visibilityState === "hidden") push();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(t1);
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [auth && auth.token, onboarded]);
  const [authSkipped, setAuthSkipped] = usePersisted("authFallback", false);
  const [billingOn, setBillingOn] = useState(false); // Stripe auf dem Server eingerichtet?
  const authHeaders = () => (auth && auth.token ? { Authorization: "Bearer " + auth.token } : {});
  // Beim Start: Konto prüfen und Premium-Status vom Server übernehmen
  useEffect(() => {
    if (!auth || !auth.token) return;
    fetch(API_BASE + "/api/auth/me", { headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        setAuth((a) => (a ? { ...a, user: d.user } : a));
        if (d.user.premium) setPremium({ plan: d.user.premium.plan, since: Date.now(), renews: d.user.premium.renews, cancelled: d.user.premium.cancelled, trial: false, src: "server" });
        else setPremium((p) => (p && p.src === "server" ? null : p));
        // App: Store-Abo erneut prüfen (Verlängerung nach der Testphase, Kündigung),
        // damit der Premium-Status in Konto und App aktuell bleibt.
        if (IS_NATIVE_APP && ["android", "ios"].includes(Capacitor.getPlatform())) {
          fetch(API_BASE + (Capacitor.getPlatform() === "ios" ? "/api/billing/apple/refresh" : "/api/billing/play/refresh"), { method: "POST", headers: authHeaders() })
            .then((r) => (r.ok ? r.json() : null))
            .then((p) => {
              if (p && p.premium) {
                setPremium({ plan: p.premium.plan, since: Date.now(), renews: p.premium.renews, cancelled: Boolean(p.premium.cancelled), trial: Boolean(p.premium.trial), src: "server" });
                return;
              }
              if (p && p.premium === null) setPremium((q) => (q && q.src === "server" ? null : q));
              // Kein Abo laut Server: lokale Google-Play-Käufe nachmelden. Fängt Käufe auf, deren
              // Server-Bestätigung fehlschlug (z. B. Netzfehler) — sonst erstattet Google nach 3 Tagen.
              recoverPlayPurchases();
            })
            .catch(() => {});
        }
      })
      .catch((status) => {
        if (status === 401) setAuth(null); // Token abgelaufen/Konto weg
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    fetch(API_BASE + "/api/billing/config")
      .then((r) => r.json())
      .then((d) => {
        setBillingOn(Boolean(d.enabled) && !IS_NATIVE_APP);
        setBillingPack(Boolean(d.aiPack) && !IS_NATIVE_APP);
      })
      .catch(() => {});
  }, []);
  const loadAiUsage = () =>
    fetch(API_BASE + "/api/ai/usage", { headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setAiUsage(d))
      .catch(() => {});
  // KI-Paket kaufen: Android über Google Play (Server prüft bei Google), Web über Stripe, sonst Test-Route des Servers
  const buyAiPack = async () => {
    const storePlatform = IS_NATIVE_APP ? Capacitor.getPlatform() : "";
    try {
      if (storePlatform === "android" || storePlatform === "ios") {
        const isIosStore = storePlatform === "ios";
        const { NativePurchases, PURCHASE_TYPE } = await import("@capgo/native-purchases");
        const pid = (aiUsage && aiUsage.pack && aiUsage.pack.id) || "asfit_ai_pack";
        const tx = await storeBuy(NativePurchases, { productIdentifier: pid, productType: PURCHASE_TYPE.INAPP, quantity: 1 });
        const token = (tx && (isIosStore ? tx.transactionId : tx.purchaseToken || tx.transactionId)) || "";
        if (!token) return t.aiPackErr;
        const r = await fetch(API_BASE + (isIosStore ? "/api/billing/apple/verify-pack" : "/api/billing/play/verify-pack"), {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(isIosStore ? { transactionId: token } : { token, productId: pid }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.credits) return t.aiPackErr;
        setAiUsage(d);
        return null;
      }
      if (billingPack) {
        await openCheckout("ai_pack");
        return null;
      }
      // kein Zahlungsweg eingerichtet: nur die Test-Route des Servers (AI_PACK_DEV=1), sonst Hinweis
      const r = await fetch(API_BASE + "/api/ai/pack/dev", { method: "POST", headers: authHeaders() });
      if (!r.ok) return t.aiPackUnavailable;
      setAiUsage(await r.json());
      return null;
    } catch (e) {
      const raw = String((e && e.message) || e);
      // Googles Originaltext mit anzeigen — "Fehler" allein lässt sich nicht diagnostizieren
      return raw.toLowerCase().includes("cancel") ? null : t.aiPackErr + ". " + raw.slice(0, 160);
    }
  };
  useEffect(() => {
    if (overlay === "premium" && premiumActive) loadAiUsage();
    if (overlay !== "premium") setPackFocus(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay]);
  const openCheckout = async (plan) => {
    try {
      // Ohne Konto: Gast-Checkout (zahlen zuerst, Konto danach); mit Konto: normaler Checkout
      const guest = !auth || !auth.token;
      const r = await fetch(API_BASE + (guest ? "/api/billing/checkout-guest" : "/api/billing/checkout"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(guest ? {} : authHeaders()) },
        body: JSON.stringify({ plan, device: await deviceIdForBilling() }),
      });
      const d = await r.json();
      if (d.url) window.location.href = d.url;
    } catch {
      /* Server nicht erreichbar */
    }
  };
  // Bereits bezahlte Google-Play-Käufe beim Server nachmelden (Abo + KI-Pakete). Läuft beim Start
  // und nach Kauffehlern: Der Server prüft jeden Token bei Google, bestätigt ihn (acknowledge) und
  // schaltet frei — so bleibt kein Kauf unbestätigt liegen.
  const recoverPlayPurchases = async (headers = null) => {
    const h = headers || authHeaders();
    const isIosStore = Capacitor.getPlatform() === "ios";
    let found = false;
    try {
      const { NativePurchases, PURCHASE_TYPE } = await import("@capgo/native-purchases");
      const subs = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS }).catch(() => null);
      for (const tx of (subs && subs.purchases) || []) {
        const token = tx && (isIosStore ? tx.transactionId : tx.purchaseToken);
        if (!token) continue;
        const r = await fetch(API_BASE + (isIosStore ? "/api/billing/apple/verify" : "/api/billing/play/verify"), {
          method: "POST",
          headers: { "Content-Type": "application/json", ...h },
          body: JSON.stringify(isIosStore ? { transactionId: token } : { token }),
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.premium) {
          setPremium({ plan: d.premium.plan, since: Date.now(), renews: d.premium.renews, cancelled: Boolean(d.premium.cancelled), trial: Boolean(d.premium.trial), src: "server" });
          found = true;
          break;
        }
      }
      const packs = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP }).catch(() => null);
      for (const tx of (packs && packs.purchases) || []) {
        const token = tx && (isIosStore ? tx.transactionId : tx.purchaseToken);
        if (!token) continue;
        await fetch(API_BASE + (isIosStore ? "/api/billing/apple/verify-pack" : "/api/billing/play/verify-pack"), {
          method: "POST",
          headers: { "Content-Type": "application/json", ...h },
          body: JSON.stringify(isIosStore ? { transactionId: token } : { token: token, productId: tx.productId || tx.productIdentifier || undefined }),
        }).catch(() => {});
      }
    } catch {}
    return found;
  };
  // Knopf "Käufe wiederherstellen" am Bezahl-Bildschirm (Apple-Pflicht): Store-Käufe erneut beim Server prüfen
  const restorePurchases = async () => {
    if (!auth || !auth.token) {
      setOverlay("account");
      return t.restoreNeedsLogin;
    }
    return (await recoverPlayPurchases()) ? t.restoreDone : t.restoreNone;
  };
  // Nach JEDER Anmeldung: Premium aus der Server-Antwort sofort übernehmen (nicht erst beim
  // nächsten App-Start) und auf Android den Play-Status mit dem neuen Konto abgleichen.
  // Wer ein Konto mit gekauftem Abo hat, sieht Premium damit direkt nach dem Login — nie doppelt kaufen.
  // Konto-Sync nach dem Anmelden: Serverstand holen. Frisches Gerät → Daten übernehmen
  // und neu laden; haben beide Seiten Daten, entscheidet der Nutzer einmalig.
  const syncAfterLogin = async (token) => {
    const h = { Authorization: "Bearer " + token };
    try {
      const got = await pullSync(API_BASE, h);
      if (got.state === "ok") {
        const localOnboarded = localStorage.getItem("asfit.onboarded") === "true";
        if (!localOnboarded) {
          if (applySync(got.data)) return window.location.reload();
        } else if (window.confirm(t.syncConfirm)) {
          if (applySync(got.data)) return window.location.reload();
        } else {
          pushSync(API_BASE, h); // dieses Gerät gewinnt → Konto-Sicherung aktualisieren
        }
      } else if (got.state === "empty") {
        pushSync(API_BASE, h); // erstes Gerät dieses Kontos: Stand hochladen
      }
    } catch {}
  };

  const applyLogin = (a) => {
    setAuth(a);
    if (a && a.token && !pendingCs) syncAfterLogin(a.token);
    const p = a && a.user && a.user.premium;
    if (p) setPremium({ plan: p.plan, since: Date.now(), renews: p.renews, cancelled: Boolean(p.cancelled), trial: false, src: "server" });
    else setPremium((q) => (q && q.src === "server" ? null : q));
    // Gast-Kauf einlösen: Nach der Registrierung das bereits bezahlte Abo ins Konto holen
    if (pendingCs && a && a.token) {
      claimPending(a.token, pendingCs);
      return;
    }
    // Neue Reihenfolge (zahlen -> Konto): Wer sich beim Bezahlen anmeldet und noch
    // kein Abo hat, landet direkt wieder auf der Paywall, um den Kauf abzuschliessen.
    if (!p && onboarded) setOverlay("premium");
    if (IS_NATIVE_APP && ["android", "ios"].includes(Capacitor.getPlatform()) && a && a.token) {
      const h = { Authorization: "Bearer " + a.token };
      fetch(API_BASE + (Capacitor.getPlatform() === "ios" ? "/api/billing/apple/refresh" : "/api/billing/play/refresh"), { method: "POST", headers: h })
        .then((r) => (r.ok ? r.json() : null))
        .then((x) => {
          if (x && x.premium) setPremium({ plan: x.premium.plan, since: Date.now(), renews: x.premium.renews, cancelled: Boolean(x.premium.cancelled), trial: Boolean(x.premium.trial), src: "server" });
          else if (!p) recoverPlayPurchases(h);
        })
        .catch(() => {});
    }
  };
  // Android-App: Abo über Google Play Billing kaufen. Der Server prüft den Kauf-Token direkt bei
  // Google und schaltet Premium im Konto frei — erst dann gilt das Abo in der App.
  // Rückgabe: null = ok oder vom Nutzer abgebrochen, sonst ein Fehlertext für die Anzeige.
  const openPlayPurchase = async (plan) => {
    const isIosStore = Capacitor.getPlatform() === "ios";
    try {
      const { NativePurchases, PURCHASE_TYPE } = await import("@capgo/native-purchases");
      // Apple hat je Laufzeit ein eigenes Produkt; Google ein Produkt mit zwei Basis-Plänen
      const tx = isIosStore
        ? await storeBuy(NativePurchases, { productIdentifier: plan === "yearly" ? "asfit_premium_yearly" : "asfit_premium_monthly", productType: PURCHASE_TYPE.SUBS, quantity: 1 })
        : await storeBuy(NativePurchases, { productIdentifier: "asfit_premium", planIdentifier: plan, productType: PURCHASE_TYPE.SUBS, quantity: 1 });
      const token = (tx && (isIosStore ? tx.transactionId : tx.purchaseToken || tx.transactionId)) || "";
      if (!token) return t.playErr;
      // Kauf VOR dem Konto (neue Reihenfolge): Der Kauf ist durch — jetzt das
      // Konto anlegen; der Login verknüpft den Kauf automatisch (recoverPlayPurchases).
      if (!auth || !auth.token) {
        setPremium({ plan, since: Date.now(), renews: Date.now() + PREMIUM_PLANS[plan].days * 86400000, cancelled: false, trial: false, src: "play-pending" });
        return null;
      }
      const r = await fetch(API_BASE + (isIosStore ? "/api/billing/apple/verify" : "/api/billing/play/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(isIosStore ? { transactionId: token } : { token }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.premium) return t.playErr;
      setPremium({ plan: d.premium.plan, since: Date.now(), renews: d.premium.renews, cancelled: Boolean(d.premium.cancelled), trial: Boolean(d.premium.trial), src: "server" });
      return null;
    } catch (e) {
      const raw = String((e && e.message) || e);
      return raw.toLowerCase().includes("cancel") ? null : t.playErr + ". " + raw.slice(0, 160);
    }
  };
  const openPortal = async () => {
    try {
      const r = await fetch(API_BASE + "/api/billing/portal", { method: "POST", headers: authHeaders() });
      const d = await r.json();
      if (d.url) window.location.href = d.url;
    } catch {
      /* Server nicht erreichbar */
    }
  };
  const [friendFeeds, setFriendFeeds] = usePersisted("friendFeeds", []); // training history friends shared with me
  const [favEx, setFavEx] = usePersisted("favEx", []);
  const [myName, setMyName] = usePersisted("myName", "");
  const [myId] = usePersisted("myId", newPantryId() + newPantryId());
  const [incomingShare, setIncomingShare] = useState(null); // something a friend shared, waiting for "import"
  const [shareToast, setShareToast] = useState(null);
  const [friendsReturn, setFriendsReturn] = useState(null);
  const intakeDue = HIDE_INTAKE || intake.card === false ? [] : (intake.subs || []).map((s) => ({ name: s.name, n: intakeNext(s, intake.log || []) })).filter((x) => x.n && x.n.diff <= 0).map((x) => ({ name: x.name, diff: x.n.diff }));
  const [firstSeen] = usePersisted("firstSeen", Date.now());
  // nudge for a backup once a week — the data only lives on this device
  const backupDue = onboarded && Date.now() - (Number(localStorage.getItem("asfit.lastBackup")) || firstSeen) > 7 * 86400000;
  const [customRecipes, setCustomRecipes] = usePersisted("customRecipes", []);
  const [cheats, setCheats] = usePersisted("cheats", []);
  // Phasen-Manager (Premium): aktuelle Cut/Bulk/Erhaltungs-Phase
  const [phase, setPhase] = usePersisted("phase", null);
  const [celebrate, setCelebrate] = useState(null);
  const [waterMl, setWaterMl] = usePersistedDaily("water", 0);
  const [waterLog, setWaterLog] = usePersistedDaily("waterLog", []);
  const [steps, setSteps] = usePersistedDaily("steps", 0);
  // Echter Aktivitaets-Kalorienverbrauch (heute) aus Apple Health / Health Connect
  const [healthKcal, setHealthKcal] = usePersistedDaily("healthKcal", 0);
  const [stepsGoal, setStepsGoal] = usePersisted("stepsGoal", 10000);
  const historyMap = useMemo(() => buildHistory(meals, waterMl, steps), [meals, waterMl, steps]);
  const streak = useMemo(() => computeStreaks(historyMap), [historyMap]);
  // what the assistant may know about the user (sent with each question, only while "aiData" is on)
  const [measures, setMeasures] = usePersisted("measures", []);
  const [reviewState, setReviewState] = usePersisted("weeklyReview", { lastISO: null });
  const [seasonMode, setSeasonMode] = usePersisted("season", "auto"); // "auto" | "off" | a season key (to try them out)
  const dayStamp = todayStamp();
  const seasonKey = useMemo(() => {
    if (seasonMode === "off") return null;
    if (SEASONS[seasonMode]) return seasonMode;
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      /* no timezone info */
    }
    return seasonFor(new Date(), isSouthern(tz));
  }, [seasonMode, dayStamp]);
  const seasonCtx = useMemo(() => ({ key: seasonKey }), [seasonKey]);
  const newVersion = useNewVersion();
  const [quickKey, setQuickKey] = useState(null);
  const [ampelOn, setAmpelOn] = usePersisted("ampel", true);
  const [countryPref, setCountryPref] = usePersisted("country", null); // the country the user shops in (null = guessed from the phone)
  const [countryReturn, setCountryReturn] = useState("settings");
  const detectedCountry = useMemo(() => {
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      /* no time zone info */
    }
    return guessCountry({ timeZone: tz, languages: navigator.languages || [navigator.language] });
  }, []);
  const country = countryPref || detectedCountry;
  const countryCtx = useMemo(() => ({ code: country, name: country ? countryName(country, lang) : "" }), [country, lang]);
  const [aiOn, setAiOn] = usePersisted("aiData", true);
  const aiData = useMemo(() => {
    const day = (x) => String(x).slice(0, 10);
    return {
      name: profile.name,
      gender: profile.gender,
      age: profile.age,
      heightCm: profile.height,
      weightKg: profile.weight,
      targetKg: profile.target,
      goal: profile.goal,
      kcalGoal: profile.kcalGoal,
      macroTargetsG: profile.macroTargets,
      today: { kcal: Math.round(sumMeals(meals, "kcal")), proteinG: Math.round(sumMeals(meals, "protein")), carbsG: Math.round(sumMeals(meals, "carbs")), fatG: Math.round(sumMeals(meals, "fat")), waterMl, steps },
      weightLog: weightLog.slice(-8).map((w) => ({ date: day(w.dateISO), kg: w.kg })),
      lastWorkouts: workoutHistory.slice(-5).map((wo) => ({ date: day(wo.dateISO), minutes: Math.round((wo.durationSec || 0) / 60), volumeKg: Math.round(wo.volumeKg || 0), sets: (wo.sets || []).slice(0, 10).map((x) => x.exerciseKey + " " + x.weight + "kg x" + x.reps) })),
      plan: planName ? { name: planName, days: planDays.map((d) => d.name + ": " + d.exercises.map((e) => e.key).join(", ")) } : null,
      personalBests: personalBests,
      loggingStreakDays: streak.current,
    };
  }, [profile, meals, waterMl, steps, weightLog, workoutHistory, planName, planDays, personalBests, streak]);
  const weekly = useMemo(() => weeklyReview({ history: historyMap, weightLog, workoutHistory, profile }), [historyMap, weightLog, workoutHistory, profile]);
  const [streakCelebrated, setStreakCelebrated] = usePersisted("streakCelebrated", 0);
  // Confetti once per milestone. If the streak broke, the marker drops so the next run celebrates again.
  useEffect(() => {
    const reached = STREAK_MILESTONES.filter((m) => m <= streak.current).pop() || 0;
    if (reached > streakCelebrated) {
      setStreakCelebrated(reached);
      setCelebrate({ kind: "streak", days: reached });
    } else if (reached < streakCelebrated) {
      setStreakCelebrated(reached);
    }
  }, [streak.current]);
  // A streak of at least two days that drops to zero: Sprout gets worn out, once.
  const [streakPeak, setStreakPeak] = usePersisted("streakPeak", 0);
  useEffect(() => {
    if (!onboarded) return;
    if (streak.current > streakPeak) {
      setStreakPeak(streak.current);
    } else if (streak.current === 0 && streakPeak >= 2) {
      setCelebrate({
        kind: "lost",
        days: streakPeak,
        onStart: () => {
          setOverlay(null);
          setTab("nutrition");
        },
      });
      setStreakPeak(0);
    }
  }, [streak.current, onboarded]);
  // connect = native, not authorised yet | health = auto from Health Connect
  // manual = typed in (web) | unavailable = native but no Health Connect
  const [stepsSource, setStepsSource] = useState(IS_NATIVE_APP ? "connect" : "manual");

  const [healthInfo, setHealthInfo] = usePersisted("healthInfo", { connected: false, lastSync: null, granted: [], unavailable: false });
  const lastExtrasRef = useRef(0);
  // refreshSteps below is captured once by a setInterval effect (deps: [onboarded]),
  // so it keeps closing over whatever `healthInfo` was at that render — reading
  // through a ref instead keeps its fallback value current on every tick.
  const healthInfoRef = useRef(healthInfo);
  useEffect(() => {
    healthInfoRef.current = healthInfo;
  }, [healthInfo]);

  // Pulls weight and workouts from the health store (steps are handled in refreshSteps).
  const syncExtras = async (granted) => {
    const now = new Date();
    if (granted.includes("weight")) {
      const from = new Date(now.getTime() - 30 * 86400000);
      const res = await Health.readSamples({ dataType: "weight", startDate: from.toISOString(), endDate: now.toISOString(), limit: 50, ascending: true });
      const log = weightLogRef.current;
      const lastMs = log.length ? Date.parse(log[log.length - 1].dateISO) : 0;
      const fresh = (res.samples || []).filter((x) => Date.parse(x.startDate) > lastMs + 1000 && x.value > 0);
      if (fresh.length) {
        const entries = fresh.map((x) => ({ dateISO: new Date(x.startDate).toISOString(), kg: Math.round(x.value * 10) / 10, imported: true }));
        setWeightLog((l) => [...l, ...entries]);
        setProfile((p) => ({ ...p, weight: entries[entries.length - 1].kg }));
      }
    }
    if (granted.includes("workouts")) {
      const from = new Date(now.getTime() - 14 * 86400000);
      const res = await Health.queryWorkouts({ startDate: from.toISOString(), endDate: now.toISOString(), limit: 50, ascending: true });
      const known = new Set(historyRef.current.map((w) => w.platformId).filter(Boolean));
      const fresh = (res.workouts || []).filter((w) => w.platformId && !known.has(w.platformId));
      if (fresh.length) {
        const entries = fresh.map((w) => ({
          id: Date.parse(w.startDate) || Date.now(),
          dateISO: new Date(w.startDate).toISOString(),
          durationSec: Math.round(w.duration || 0),
          volumeKg: 0,
          sets: [],
          cardio: [],
          burnedKcal: Math.round(w.totalEnergyBurned || 0),
          imported: true,
          platformId: w.platformId,
          source: w.sourceName || "",
          workoutType: w.workoutType,
        }));
        setWorkoutHistory((h) => [...h, ...entries.filter((e) => !h.some((x) => x.platformId === e.platformId))]);
      }
    }
  };

  const refreshSteps = async (askPermission) => {
    if (!IS_NATIVE_APP) return;
    try {
      const avail = await Health.isAvailable();
      if (!avail.available) {
        setHealthInfo((h) => ({ ...h, unavailable: true }));
        return setStepsSource("unavailable");
      }
      const wanted = ["steps", "weight", "workouts", "calories"];
      const status = askPermission ? await Health.requestAuthorization({ read: wanted }) : await Health.checkAuthorization({ read: wanted });
      let granted = status.readAuthorized || [];
      // iOS/HealthKit verrät Lese-Rechte grundsätzlich nicht zuverlässig: Nach der
      // Freigabe-Anfrage (oder wenn der Dialog schon einmal gezeigt wurde) wird
      // schlicht gelesen — verweigerte Werte kommen dann einfach leer zurück.
      const iosHealth = Capacitor.getPlatform() === "ios";
      if (iosHealth && (askPermission || healthInfoRef.current.connected)) granted = wanted;
      if (!granted.includes("steps")) {
        setHealthInfo((h) => ({ ...h, connected: false, granted, unavailable: false }));
        return setStepsSource("connect");
      }
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const res = await Health.queryAggregated({ dataType: "steps", startDate: start.toISOString(), endDate: new Date().toISOString(), bucket: "day", aggregation: "sum" });
      setSteps(Math.round(res.samples.reduce((sum, x) => sum + (x.value || 0), 0)));
      setStepsSource("health");
      // Aktivitaets-Kalorien (heute): echter Verbrauch von Uhr/Handy statt der Schritt-Schaetzung
      if (granted.includes("calories")) {
        try {
          const cal = await Health.queryAggregated({ dataType: "calories", startDate: start.toISOString(), endDate: new Date().toISOString(), bucket: "day", aggregation: "sum" });
          setHealthKcal(Math.round(cal.samples.reduce((sum, x) => sum + (x.value || 0), 0)));
        } catch {
          /* Kalorien sind optional — Schritte laufen weiter */
        }
      }
      let lastSync = healthInfoRef.current.lastSync;
      if (askPermission || Date.now() - lastExtrasRef.current > 10 * 60000) {
        try {
          await syncExtras(granted);
        } catch {
          /* weight/workouts are optional — steps keep working */
        }
        lastExtrasRef.current = Date.now();
        lastSync = new Date().toISOString();
      }
      setHealthInfo({ connected: true, lastSync, granted, unavailable: false });
    } catch (e) {
      // Der echte Fehlertext wird gespeichert und im Verbinden-Bildschirm angezeigt —
      // sonst ist "geht nicht" auf dem iPhone nicht diagnostizierbar.
      setHealthInfo((h) => ({ ...h, lastError: String((e && e.message) || e).slice(0, 200) }));
      setStepsSource("unavailable");
    }
  };

  useEffect(() => {
    if (!onboarded || !IS_NATIVE_APP) return;
    refreshSteps(false);
    const id = setInterval(() => refreshSteps(false), 60000);
    return () => clearInterval(id);
  }, [onboarded]);

  // Übersetzung der aktiven Sprache; alles, was dort (noch) fehlt, kommt auf Englisch
  const t = useMemo(() => (lang === "en" ? STR.en : { ...STR.en, ...(STR[lang] || EXTRA_LANGS[lang] || {}) }), [lang]);

  // accessibility: tappable elements become buttons (keyboard, screen reader), icon buttons get names; the page language follows the app language
  const a11y = useRef(null);
  useEffect(() => {
    a11y.current = installA11y(lang);
    return () => a11y.current && a11y.current.stop();
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "de" ? "de" : "en";
    if (a11y.current) a11y.current.relabel(lang);
  }, [lang]);

  // One scroll container serves every tab and overlay, so a screen used to open at
  // whatever scroll position the previous one had (e.g. Nutrition landing half-way down
  // after scrolling Home). Every screen change starts at the top.
  const scrollRef = useRef(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [tab, overlay]);

  // The free server sleeps when idle and needs ~30 s to wake. Poke it as soon as the
  // app opens (and whenever it returns to the foreground after a while), so it is
  // already awake by the time someone searches, scans or asks the assistant.
  useEffect(() => {
    let last = 0;
    const wake = () => {
      if (Date.now() - last < 4 * 60_000) return;
      last = Date.now();
      fetch(API_BASE + "/health").catch(() => {});
    };
    wake();
    const onVis = () => document.visibilityState === "visible" && wake();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const finishOnboarding = (data) => {
    // Name ist im kurzen Onboarding optional: Konto-Name oder neutraler Gruß als Ersatz
    if (!data.name) data.name = (auth && auth.user && auth.user.name) || "Champion";
    setProfile(data);
    setWeightLog([{ dateISO: new Date().toISOString(), kg: data.weight }]);
    if (data.stepsGoal) setStepsGoal(data.stepsGoal);
    setOnboarded(true);
    // Nach Registrierung + Onboarding einmal die Premium-Paywall zeigen (3 Tage gratis)
    if (!premiumActive) setOverlay("premium");
  };

  const quickLogExercise = ({ setLog, cardio }) => finishWorkout({ durationSec: 0, volumeKg: setLog.reduce((sum, l) => sum + l.weight * l.reps, 0), setLog, cardio }, false);

  const addWeight = (kg) => {
    // pro Tag ein Wert: erneutes Wiegen am selben Tag ersetzt den alten Eintrag (wie bei den Körpermassen)
    const day = new Date().toLocaleDateString("sv");
    setWeightLog((l) => [...l.filter((w) => new Date(w.dateISO).toLocaleDateString("sv") !== day), { dateISO: new Date().toISOString(), kg }]);
    setProfile((p) => ({ ...p, weight: kg }));
  };
  const addMeasure = (key, value) => {
    const day = new Date().toLocaleDateString("sv");
    setMeasures((l) => [...l.filter((m) => !(m.key === key && new Date(m.dateISO).toLocaleDateString("sv") === day)), { dateISO: new Date().toISOString(), key, value }]);
  };
  const deleteMeasure = (dateISO, key) => setMeasures((l) => l.filter((m) => !(m.dateISO === dateISO && m.key === key)));
  // weekly check-in: take over the suggested change of the daily target (kept within a safe range)
  const applyWeekly = (delta) => {
    setProfile((p) => {
      const kcal = Math.max(1200, Math.min(6000, Math.round(((p.kcalGoal || 2000) + delta) / 10) * 10));
      return { ...p, kcalManual: true, kcalGoal: kcal, macroTargets: computeMacroTargets(kcal, p.macroSplit || "balanced") };
    });
    setReviewState({ lastISO: todayStamp() });
    flashShare(t.wrApplied);
  };
  const reviewDone = () => setReviewState({ lastISO: todayStamp() });

  const finishWorkout = (summary, showSummary = true) => {
    const newBests = [];
    const updatedBests = { ...personalBests };
    for (const s of summary.setLog) {
      const prevBest = updatedBests[s.exerciseKey] || 0;
      if (s.weight > prevBest) {
        updatedBests[s.exerciseKey] = s.weight;
        const existing = newBests.find((b) => b.exerciseKey === s.exerciseKey);
        if (existing) existing.weight = s.weight;
        else newBests.push({ exerciseKey: s.exerciseKey, weight: s.weight });
      }
    }
    setPersonalBests(updatedBests);
    const hadPrior = summary.setLog.some((x) => (personalBests[x.exerciseKey] || 0) > 0) || (summary.cardio || []).some((c) => (cardioBests[c.exerciseKey] || 0) > 0);
    const updatedCardio = { ...cardioBests };
    for (const c of summary.cardio || []) {
      if (c.minutes > (updatedCardio[c.exerciseKey] || 0)) {
        updatedCardio[c.exerciseKey] = c.minutes;
        const ex = newBests.find((b) => b.exerciseKey === c.exerciseKey);
        if (ex) ex.minutes = c.minutes;
        else newBests.push({ exerciseKey: c.exerciseKey, minutes: c.minutes });
      }
    }
    setCardioBests(updatedCardio);
    const stagnated = hadPrior && newBests.length === 0;
    const w = profile.weight || 70;
    const strengthMinutes = summary.setLog.length * 2.5; // ~2.5 min per set incl. rest
    const cardioKcal = (summary.cardio || []).reduce((sum, c) => sum + burnKcal(CARDIO_MET[c.exerciseKey] || 6, w, c.minutes), 0);
    const burnedKcal = burnKcal(MET_STRENGTH, w, strengthMinutes) + cardioKcal;
    setWorkoutHistory((h) => [...h, { id: Date.now(), dateISO: new Date().toISOString(), durationSec: summary.durationSec, volumeKg: summary.volumeKg, sets: summary.setLog, cardio: summary.cardio || [], burnedKcal }]);
    if (showSummary) {
      setLastWorkoutSummary({
        durationSec: summary.durationSec,
        volumeKg: summary.volumeKg,
        newBests,
        burnedKcal,
        motivation: stagnated ? t.motivations[Math.floor(Math.random() * t.motivations.length)] : null,
        // Schwierigkeits-Check-in nach dem 1. und 2. Kraft-Workout
        checkin: checkinDue(workoutHistory, summary.setLog),
        // Erster Kraftzuwachs: im 2. Kraft-Workout zum ersten Mal gesteigert
        firstGain: strengthWorkoutCount(workoutHistory) === 1 && hadPrior && newBests.length > 0,
      });
      setOverlay("workoutSummary");
    } else if (stagnated) {
      setCelebrate({ kind: "motivation", lines: [], message: t.motivations[Math.floor(Math.random() * t.motivations.length)] });
    } else if (newBests.length) {
      setCelebrate({
        lines: newBests.map((b) => {
          const ex = EXERCISE_LIBRARY.find((e) => e.key === b.exerciseKey);
          const nm = ex ? (lang === "de" ? ex.nameDe : ex.name) : b.exerciseKey;
          return nm + ": " + (b.minutes ? b.minutes + " min" : b.weight + " kg");
        }),
      });
    }
  };

  // a finished guided short workout goes into the training log like any other session
  const logQuickWorkout = ({ presetKey, seconds, kcal }) => {
    const minutes = Math.max(1, Math.round(seconds / 60));
    setWorkoutHistory((h) => [...h, { id: Date.now(), dateISO: new Date().toISOString(), durationSec: seconds, volumeKg: 0, sets: [], cardio: [{ exerciseKey: "hiit", minutes }], burnedKcal: kcal, quick: presetKey }]);
    setOverlay(null);
    flashShare(t.quickLogged);
  };

  // Der Coach liefert Uebungsnamen als Text — hier die passendste Bibliotheks-Uebung finden
  const coachFindExercise = (n) => {
    const q = String(n || "").toLowerCase().trim();
    if (!q) return null;
    let best = null, bestScore = 0;
    for (const e of EXERCISE_LIBRARY) {
      const a = e.name.toLowerCase(), b = e.nameDe.toLowerCase();
      let sc = 0;
      if (a === q || b === q) sc = 100;
      else if (a.includes(q) || q.includes(a) || b.includes(q) || q.includes(b)) sc = 50;
      else {
        const hit = q.split(/s+/).filter(Boolean).filter((tk) => a.includes(tk) || b.includes(tk)).length;
        if (hit) sc = hit * 12;
      }
      if (sc > bestScore) { bestScore = sc; best = e; }
    }
    return bestScore >= 24 ? best : null;
  };
  // Vom Coach erstellten Plan direkt uebernehmen (ersetzt den aktuellen Plan)
  const saveCoachPlan = (plan) => {
    try {
      const base = Date.now();
      const days = (Array.isArray(plan.days) ? plan.days : []).slice(0, 7).map((d, i) => ({
        id: base + i,
        name: String((d && d.name) || "Tag " + (i + 1)).slice(0, 40),
        exercises: ((d && d.exercises) || []).map((x) => coachFindExercise(x && x.name)).filter(Boolean).map((e) => ({ ...e })),
      })).filter((d) => d.exercises.length);
      if (!days.length) return false;
      setPlanName(String(plan.name || "Coach-Plan").slice(0, 60));
      setPlanDays(days);
      return true;
    } catch {
      return false;
    }
  };

  const createCustomRecord = ({ name, unit, value, lower, reward }) => {
    setCustomRecords((r) => [...r, { id: Date.now(), name, unit, lower, reward, best: value, history: [{ value, dateISO: new Date().toISOString() }] }]);
  };

  // Rekorde anpassen: Tippfehler korrigieren (neuer Wert) oder Eintrag entfernen (0)
  const fixBest = (key, value, kind) => {
    const apply = (b) => { const n = { ...b }; if (value > 0) n[key] = value; else delete n[key]; return n; };
    if (kind === "cardio") setCardioBests(apply);
    else setPersonalBests(apply);
  };
  const editCustomRecord = (id, patch) => setCustomRecords((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const deleteCustomRecord = (id) => setCustomRecords((all) => all.filter((r) => r.id !== id));

  const pickMotivation = () => t.motivations[Math.floor(Math.random() * t.motivations.length)];

  const updateCustomRecord = (id, value, reward) => {
    const rec = customRecords.find((r) => r.id === id);
    if (!rec) return;
    const better = rec.lower ? value < rec.best : value > rec.best;
    const newReward = reward || rec.reward || "";
    setCustomRecords((all) => all.map((r) => (r.id === id ? { ...r, best: better ? value : r.best, reward: better ? newReward : r.reward, history: [...r.history, { value, dateISO: new Date().toISOString() }] } : r)));
    if (better) setCelebrate({ lines: [rec.name + ": " + value + " " + rec.unit], reward: newReward });
    else setCelebrate({ kind: "motivation", lines: [rec.name + ": " + value + " " + rec.unit, t.recordBest + ": " + rec.best + " " + rec.unit], message: pickMotivation() });
  };

  const addMyMeal = (m) => setMyMeals((l) => (l.some((x) => x.name === m.name) ? l : [...l, { id: Date.now() + Math.random(), name: m.name, kcal: m.kcal, protein: m.protein || 0, carbs: m.carbs || 0, fat: m.fat || 0 }]));
  const saveRecipe = (r) => setCustomRecipes((l) => [r, ...l]);
  const deleteRecipe = (key) => setCustomRecipes((l) => l.filter((r) => r.key !== key));

  const addFoodTo = (key, food) => {
    setMeals((m) => ({ ...m, [key]: [...m[key], food] }));
    // remember the exact portion for one-tap re-logging ("recently used")
    // "Häufig gegessen": zusätzlich zur Aktualität zählt ein uses-Zähler je Lebensmittel
    setRecentFoods((l) => {
      const prev = l.find((x) => x.name === food.name);
      return [{ ...food, uses: ((prev && prev.uses) || 0) + 1 }, ...l.filter((x) => x.name !== food.name)].slice(0, 20);
    });
  };
  const addFoodItem = (food) => addFoodTo(activeMealKey, food);

  // ----- pantry ("Speisekammer"): folders of the foods you buy again and again -----
  // Saves a food (per-100 values + usual amount) into a folder; folderId null = create the folder first.
  const pantrySaveItem = (folderId, item, newName) => {
    const id = folderId || newPantryId();
    setPantry((list) => {
      const base = list.some((f) => f.id === id) ? list : [...list, { id, name: newName || "Speisekammer", emoji: pantryEmojiFor(newName), items: [] }];
      return base.map((f) => {
        if (f.id !== id) return f;
        const known = f.items.some((i) => i.name === item.name);
        return { ...f, items: known ? f.items.map((i) => (i.name === item.name ? { ...i, per100: item.per100, unit: item.unit, grams: item.grams } : i)) : [...f.items, { id: newPantryId(), uses: 0, ...item }] };
      });
    });
    return id;
  };
  // Adds a pantry food to the diary and remembers the amount that was used as the new default.
  const pantryAddToMeal = (key, food, folderId, itemId, grams) => {
    addFoodTo(key, food);
    setPantry((list) => list.map((f) => (f.id !== folderId ? f : { ...f, items: f.items.map((i) => (i.id !== itemId ? i : { ...i, grams, uses: (i.uses || 0) + 1 })) })));
  };
  const openPantry = (from) => {
    setPantryReturn(from || null);
    setOverlay("pantry");
  };

  // ----- sharing and friends: plans, meals, recipes, pantry folders and the week duel -----
  const flashShare = (m) => {
    setShareToast(m);
    setTimeout(() => setShareToast(null), 2200);
  };
  const sharerName = () => (myName || profile.name || "").trim().slice(0, 30);
  // the last 7 days in numbers, for the duel
  const myDuelStats = () => {
    const now = Date.now();
    const weekAgo = now - 7 * 86400000;
    const ws = workoutHistory.filter((w) => new Date(w.dateISO).getTime() >= weekAgo);
    const keys = Array.from({ length: 7 }, (_, i) => dateKey(new Date(now - i * 86400000)));
    const steps = keys.reduce((s, k) => s + ((historyMap[k] && historyMap[k].steps) || 0), 0);
    // Ernährungs-Duell: verglichen wird Konsequenz (Ziel-Tage), nie "wer isst weniger"
    const proteinTarget = Number(profile.macroTargets && profile.macroTargets.protein) || 0;
    const waterGoalMl = profile.waterGoalMl || Math.round(((profile.weight || 70) * 35) / 250) * 250;
    return {
      tr: ws.length,
      vol: Math.round(ws.reduce((s, w) => s + (w.volumeKg || 0), 0)),
      min: Math.round(ws.reduce((s, w) => s + (w.durationSec || 0), 0) / 60),
      str: streak.current,
      days: keys.filter((k) => dayHasFood(historyMap[k])).length,
      steps: Math.round(steps / 7),
      pd: proteinTarget ? keys.filter((k) => historyMap[k] && historyMap[k].meals && sumMeals(historyMap[k].meals, "protein") >= proteinTarget * 0.9).length : 0,
      wd: keys.filter((k) => ((historyMap[k] && historyMap[k].water) || 0) >= waterGoalMl).length,
    };
  };
  const doShare = async (obj, title) => {
    const code = await encodeShare({ v: 1, n: sharerName(), ...obj });
    const link = SHARE_BASE + "#s=" + code;
    const text = (sharerName() ? sharerName() + ": " : "") + title + "\n" + link + "\n\n" + t.shareCodeHint + "\n" + code;
    if (await shareTextNative({ title: "ASFIT", text })) return;
    try {
      await navigator.clipboard.writeText(text);
      flashShare(t.shareCopied);
    } catch {
      flashShare(link.slice(0, 60) + "…");
    }
  };
  // Mini-Profilbild (64px JPEG) für den Duell-Code, damit beide Seiten das Gesicht sehen;
  // bewusst winzig, damit Link/Code teilbar bleiben.
  const tinyAvatar = () =>
    new Promise((resolve) => {
      if (!profile.avatarUrl) return resolve(undefined);
      const img = new Image();
      img.onload = () => {
        try {
          const cv = document.createElement("canvas");
          cv.width = cv.height = 64;
          const s = Math.max(64 / img.naturalWidth, 64 / img.naturalHeight);
          cv.getContext("2d").drawImage(img, (64 - img.naturalWidth * s) / 2, (64 - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
          const d = cv.toDataURL("image/jpeg", 0.7);
          resolve(d.length <= 9000 ? d : undefined);
        } catch {
          resolve(undefined);
        }
      };
      img.onerror = () => resolve(undefined);
      img.src = profile.avatarUrl;
    });
  const shareMyDuel = async () => {
    // Das Duell taucht sofort auch bei mir auf ("gesendet, warte auf Antwort"),
    // nicht erst beim Freund.
    setDuelSent({ ts: Date.now() });
    setDuelNeedsReply(false); // eigener Stand geht raus — Erinnerung erledigt
    doShare({ t: "duel", id: myId, ts: Date.now(), s: myDuelStats(), b: personalBests, a: await tinyAvatar() }, t.shareTypeDuel);
  };
  // Wochen-Challenge: eigener Stand (laufende Kalenderwoche) als Code
  const shareMyChallenge = () => doShare({ t: "chal", id: myId, ts: Date.now(), wk: isoWeekKey(), p: myChallengeProgress(workoutHistory, historyMap) }, t.shareTypeChal);
  // my last 10 workouts as a compact list (the friend sees them under "Training of my friends")
  const shareMyHistory = () =>
    doShare(
      {
        t: "hist",
        id: myId,
        ts: Date.now(),
        p: planName || "",
        w: workoutHistory.slice(-10).map((wo) => ({ d: wo.dateISO, m: Math.round((wo.durationSec || 0) / 60), v: Math.round(wo.volumeKg || 0), s: (wo.sets || []).slice(0, 40).map((x) => [x.exerciseKey, x.weight, x.reps]), c: (wo.cardio || []).slice(0, 10).map((x) => [x.exerciseKey, x.minutes]) })),
      },
      t.shareTypeHist
    );
  const importShareText = async (text) => {
    const code = extractShareCode(text);
    if (!code) return { ok: false };
    try {
      const item = sanitizeShare(await decodeShare(code));
      if (!item) return { ok: false };
      setIncomingShare(item);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  };
  // Skaliert die führende Mengenzahl einer Zutaten-Zeile ("200 g Quark" -> "300 g Quark");
  // Zeilen ohne führende Zahl bleiben unverändert.
  const scaleIngredient = (s, f) =>
    f === 1 ? s : String(s).replace(/^(\d+(?:[.,]\d+)?)/, (m) => {
      const v = parseFloat(m.replace(",", ".")) * f;
      const r = Math.round(v * 10) / 10;
      return dec(Number.isInteger(r) ? r : r.toFixed(1));
    });
  const applyShare = (item, slot, portions = 1) => {
    if (item.t === "plan") {
      setPlanName(item.name);
      setPlanDays(item.days);
    } else if (item.t === "meal") {
      item.items.forEach((f) => addFoodTo(slot, f));
      // Freunde-Feed: geteilte Mahlzeit chronologisch festhalten
      if (item.from) setFriendFeeds((l) => [...l, { id: "m" + Date.now(), kind: "meal", name: item.from, ts: Date.now(), label: item.title || t.shareTypeMeal }].slice(-20));
    } else if (item.t === "day") {
      Object.entries(item.slots).forEach(([k, arr]) => arr.forEach((f) => addFoodTo(k, f)));
    } else if (item.t === "recipe") {
      const r = item.r;
      const f = Number(portions) > 0 ? Number(portions) : 1;
      const ing = r.ingredients.map((s) => scaleIngredient(s, f));
      saveRecipe({ key: "c" + Date.now(), name: r.name, nameDe: r.name, category: r.category, kcal: Math.round(r.kcal * f), protein: Math.round(r.protein * f), carbs: Math.round(r.carbs * f), fat: Math.round(r.fat * f), ingredients: ing, ingredientsDe: ing, image: "", custom: true });
      if (item.from) setFriendFeeds((l) => [...l, { id: "r" + Date.now(), kind: "recipe", name: item.from, ts: Date.now(), label: r.name }].slice(-20));
    } else if (item.t === "pantry") {
      setPantry((l) => [...l, { id: newPantryId(), name: item.folder.name, emoji: item.folder.emoji, items: item.folder.items.map((i) => ({ id: newPantryId(), uses: 0, ...i })) }]);
    } else if (item.t === "ex") {
      setFavEx((l) => (l.includes(item.key) ? l : [...l, item.key]));
    } else if (item.t === "hist") {
      setFriendFeeds((l) => [...l.filter((f) => f.id !== item.id), { id: item.id, name: item.from || "?", ts: item.ts, plan: item.plan, workouts: item.workouts }].slice(-20));
      setFriendsReturn(null);
      setOverlay("friends");
    } else if (item.t === "duel") {
      setRivals((l) => [...l.filter((r) => r.id !== item.id), { id: item.id, name: item.from || "?", ts: item.ts, stats: item.stats, bests: item.bests, avatar: item.avatar || null }].slice(-20));
      if (duelSent) {
        // Mein gesendetes Duell wurde beantwortet: Bestätigung feiern
        setDuelSent(null);
        flashShare("🎉 " + (item.from || "?") + " " + t.friendsAccepted);
      } else {
        // Ich bin die angefragte Seite: erinnern, den eigenen Stand zurückzuschicken,
        // damit BEIDE das Duell sehen (ohne Server geht das nur über den Rückweg).
        setDuelNeedsReply(true);
      }
      setFriendsReturn(null);
      setOverlay("friends");
    } else if (item.t === "chal") {
      // Wochen-Challenge: Stand des Freundes übernehmen (ersetzt den alten Stand)
      setChallenge({ friendId: item.id, friendName: item.from || "?", wk: item.wk, theirP: item.p, theirTs: item.ts });
      setFriendsReturn(null);
      setOverlay("friends");
    }
    setIncomingShare(null);
    flashShare(t.shareImported);
  };
  // a link with #s=CODE (opened in the browser / Android app) is picked up right at the start
  useEffect(() => {
    const read = async () => {
      const m = window.location.hash.match(/^#s=([A-Za-z0-9_-]+)/);
      if (!m) return;
      // Noch kein Profil? Code parken, damit er Onboarding (und Reloads dabei) überlebt
      // und der Import-Dialog direkt nach dem Onboarding erscheint.
      try {
        if (localStorage.getItem("asfit.onboarded") !== "true") localStorage.setItem("asfit.pendingShareCode", m[1]);
      } catch { /* Speicher blockiert */ }
      try {
        const item = sanitizeShare(await decodeShare(m[1]));
        if (item) setIncomingShare(item);
      } catch {
        /* not a valid code */
      }
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    };
    read();
    window.addEventListener("hashchange", read);
    // in the Android/iOS app the link arrives through the App plugin: at a cold start as the launch URL,
    // while running as "appUrlOpen"; both are turned into the same #s=CODE and handled by read()
    let sub = null;
    let alive = true;
    if (IS_NATIVE_APP) {
      import("@capacitor/app")
        .then(async ({ App }) => {
          const fromUrl = (url) => {
            const m = String(url || "").match(/#s=([A-Za-z0-9_-]+)/);
            if (m) window.location.hash = "#s=" + m[1];
          };
          try {
            const l = await App.getLaunchUrl();
            if (l && l.url) fromUrl(l.url);
          } catch {
            /* no launch url */
          }
          try {
            const h = await App.addListener("appUrlOpen", (e) => fromUrl(e && e.url));
            if (alive) sub = h;
            else h.remove();
          } catch {
            /* plugin missing in this build */
          }
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
      window.removeEventListener("hashchange", read);
      if (sub) sub.remove();
    };
  }, []);

  // Ein vor dem Onboarding geparkter Share-Code wird eingelöst, sobald das Profil steht —
  // so geht ein geteilter Link für Erstnutzer nicht verloren (auch nicht über Reloads).
  useEffect(() => {
    if (!onboarded) return;
    let code = null;
    try {
      code = localStorage.getItem("asfit.pendingShareCode");
      if (code) localStorage.removeItem("asfit.pendingShareCode");
    } catch { /* Speicher blockiert */ }
    if (!code) return;
    decodeShare(code)
      .then((raw) => {
        const item = sanitizeShare(raw);
        if (item) setIncomingShare(item);
      })
      .catch(() => { /* ungültiger Code */ });
  }, [onboarded]);

  // Copy a meal (from yesterday, or from any past day being viewed) into today's meal.
  const copyItems = (slot, items) => setMeals((m) => ({ ...m, [slot]: [...m[slot], ...items.map((it) => ({ ...it }))] }));

  // Change the portion of an already logged food — calories and macros scale with it.
  const editFoodItem = (mealKey, index, grams) =>
    setMeals((m) => ({
      ...m,
      [mealKey]: m[mealKey].map((it, i) => {
        if (i !== index || !it.grams || !(grams > 0)) return it;
        const r = grams / it.grams;
        const f1 = (v) => Math.round((v || 0) * r * 10) / 10;
        return {
          ...it,
          grams: Math.round(grams * 10) / 10,
          kcal: Math.round((it.kcal || 0) * r),
          protein: f1(it.protein),
          carbs: f1(it.carbs),
          fat: f1(it.fat),
          ...(it.fiber != null ? { fiber: f1(it.fiber) } : {}),
          ...(it.sugar != null ? { sugar: f1(it.sugar) } : {}),
          ...(it.salt != null ? { salt: Math.round(it.salt * r * 100) / 100 } : {}),
        };
      }),
    }));

  const deleteFoodItem = (mealKey, index) => {
    setMeals((m) => ({ ...m, [mealKey]: m[mealKey].filter((_, i) => i !== index) }));
  };

  const addExerciseToPbDay = (ex) => {
    setPbDays((days) => days.map((d) => (d.id === pbSelectedDay ? { ...d, exercises: [...d.exercises, ex] } : d)));
  };

  const addNoteEntry = (entry) => {
    // dateISO (not a pre-translated "Today" string) so the label stays right on later days
    // and in either language; "date" is kept for notes saved before this change.
    setNotes((n) => [{ id: Date.now(), date: t.today, dateISO: new Date().toISOString(), ...entry }, ...n]);
    setOverlay(null);
  };

  const nav = [
    { key: "home", icon: Home, label: t.tabs.home },
    { key: "nutrition", icon: UtensilsCrossed, label: t.tabs.nutrition },
    { key: "training", icon: Dumbbell, label: t.tabs.training },
    { key: "progress", icon: TrendingUp, label: t.tabs.progress },
    { key: "notes", icon: NotebookPen, label: t.tabs.notes },
  ];

  const saveProfileBasics = (v) =>
    setProfile((p) => {
      // v may be a partial update (e.g. just a new avatar) without a birth date —
      // fall back to the profile's existing one instead of crashing on destructure.
      const next = { ...p, ...v, age: ageFromBirth(v.birth || p.birth) };
      if (!p.kcalManual) {
        next.kcalGoal = computeKcalGoal({ gender: next.gender, age: next.age, height: next.height, weight: next.weight, target: next.target, goal: next.goal, targetDate: next.targetDate });
        next.macroTargets = computeMacroTargets(next.kcalGoal, next.macroSplit);
      }
      return next;
    });
  const saveGoals = (v, steps) => {
    setProfile((p) => ({ ...p, ...v }));
    setStepsGoal(steps);
  };
  const shareApp = async () => {
    const url = "https://asmarfit-project.onrender.com";
    try {
      if (await shareTextNative({ title: "ASFIT", text: t.setShareText, url })) return;
      await navigator.clipboard.writeText(t.setShareText + " " + url);
      setShareMsg(t.setShareCopied);
      setTimeout(() => setShareMsg(null), 2500);
    } catch {
      /* share sheet dismissed */
    }
  };

  // What the reminders need to know about today (also feeds the "still open" card on Home).
  const todayInfo = useMemo(() => {
    const key = dateKey(new Date());
    const sameDay = (iso) => {
      try {
        return dateKey(new Date(iso)) === key;
      } catch {
        return false;
      }
    };
    const cnt = (k) => ((meals || {})[k] ? meals[k].length : 0);
    return {
      meals: { breakfast: cnt("breakfast"), lunch: cnt("lunch"), dinner: cnt("dinner"), snacks: cnt("snacks") },
      waterMl,
      waterGoalMl: profile.waterGoalMl || Math.round(((profile.weight || 70) * 35) / 250) * 250,
      workoutToday: workoutHistory.some((w) => sameDay(w.dateISO)),
      weighedToday: weightLog.some((w) => sameDay(w.dateISO)),
      foodToday: cnt("breakfast") + cnt("lunch") + cnt("dinner") + cnt("snacks") > 0,
      streak: streak.current,
      intake: (intake.subs || []).map((s) => ({ name: s.name, offsets: intakeDueOffsets(s, intake.log || [], Date.now(), 5) })).filter((s) => s.offsets.length),
      // Geplante Cheat-Tage der nächsten Tage → morgens kommt eine Mitteilung
      cheats: (() => {
        const t0 = new Date();
        t0.setHours(0, 0, 0, 0);
        return (cheats || [])
          .map((c) => ({ offset: Math.round((new Date(c.date + "T00:00").getTime() - t0.getTime()) / 86400000) }))
          .filter((c) => c.offset >= 0 && c.offset < 5);
      })(),
    };
  }, [meals, waterMl, profile.waterGoalMl, profile.weight, workoutHistory, weightLog, streak.current, intake, cheats, todayStamp()]);

  // Harte Paywall: Die App öffnet erst, wenn über "3 Tage gratis testen" das
  // Probeabo gestartet wurde — ohne aktives Abo bleibt der Premium-Screen stehen.
  // Gast-Kauf (zahlen vor Konto): Die Rückkehr-URL trägt die Checkout-Session —
  // merken, Konto-Screen zeigen, nach der Registrierung das Abo ins Konto holen.
  const [pendingCs, setPendingCs] = usePersisted("pendingCs", null);
  useEffect(() => {
    try {
      const m = window.location.hash.match(/billing=success&cs=(cs_[A-Za-z0-9_]+)/);
      if (m) {
        setPendingCs(m[1]);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const paywallForced = useRef(false);
  // Harte Paywall: ohne aktives Abo ist NUR der Abo-Bildschirm erreichbar (plus Anmeldung, damit
  // bestehende Abonnenten auf einem neuen Gerät ihr Abo zurückholen können). Zahnrad und Profilbild
  // oben führten sonst in die Einstellungen und damit an alle Funktionen.
  const paywallLocked = onboarded && !premiumActive && !pendingCs;
  useEffect(() => {
    if (paywallLocked && overlay !== "premium" && overlay !== "account") {
      paywallForced.current = true;
      setOverlay("premium");
    }
  }, [paywallLocked, overlay]); // eslint-disable-line react-hooks/exhaustive-deps
  // Direkt nach dem Kauf soll die Anmeldung kommen — auch wenn früher einmal "Später" gewählt wurde.
  const wasPremium = useRef(premiumActive);
  useEffect(() => {
    if (premiumActive && !wasPremium.current && !auth) setAuthSkipped(false);
    wasPremium.current = premiumActive;
  }, [premiumActive]); // eslint-disable-line react-hooks/exhaustive-deps
  // Sobald das Abo aktiv ist (Kauf bestätigt), öffnet die App von selbst — kein
  // Zurück-Tippen nötig. Gilt nur für die erzwungene Paywall, nicht für den
  // Premium-Screen aus den Einstellungen.
  useEffect(() => {
    if (premiumActive && paywallForced.current && overlay === "premium") {
      paywallForced.current = false;
      setOverlay(null);
    }
  }, [premiumActive, overlay]);
  // Fehlermeldung, wenn jemand ohne Abo auf einen Tab tippt (verschwindet von selbst)
  const [paywallLock, setPaywallLock] = useState(null);
  useEffect(() => {
    if (!paywallLock) return undefined;
    const id = setTimeout(() => setPaywallLock(null), 2600);
    return () => clearTimeout(id);
  }, [paywallLock]);
  // Rückkehr vom Stripe-Checkout (#billing=success): Der Webhook braucht manchmal
  // ein paar Sekunden — so lange beim Server nachfragen, bis das Abo da ist.
  const claimPending = async (token, cs) => {
    try {
      const r = await fetch(API_BASE + "/api/billing/claim", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ sessionId: cs }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.premium) {
        setPremium({ plan: d.premium.plan, since: Date.now(), renews: d.premium.renews, cancelled: Boolean(d.premium.cancelled), trial: false, src: "server" });
        setPendingCs(null);
        setOverlay(null);
        return true;
      }
      if (r.status === 400 || r.status === 409) setPendingCs(null); // nicht (mehr) einlösbar
    } catch {}
    return false;
  };
  const [billingWait, setBillingWait] = useState(() => {
    try {
      return window.location.hash.indexOf("billing=success") !== -1 && window.location.hash.indexOf("&cs=") === -1;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!billingWait || !auth || !auth.token) return undefined;
    let tries = 0;
    const id = setInterval(async () => {
      tries++;
      try {
        const r = await fetch(API_BASE + "/api/auth/me", { headers: authHeaders() });
        const d = r.ok ? await r.json() : null;
        if (d && d.user && d.user.premium) {
          setPremium({ plan: d.user.premium.plan, since: Date.now(), renews: d.user.premium.renews, cancelled: Boolean(d.user.premium.cancelled), trial: false, src: "server" });
          setBillingWait(false);
          try {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
          } catch {}
        }
      } catch {}
      if (tries >= 20) setBillingWait(false); // nach ~40 s aufgeben; der normale Start-Check übernimmt
    }, 2000);
    return () => clearInterval(id);
  }, [billingWait, Boolean(auth)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Offene Erinnerungen von heute — fürs rote Ausrufezeichen auf dem Profil oben rechts
  const openReminders = useMemo(() => {
    try {
      return dueNow({ now: Date.now(), cfg: notif, lang, today: todayInfo }).filter((x) => !(HIDE_INTAKE && x.key.startsWith("intake-"))).length;
    } catch {
      return 0;
    }
  }, [notif, lang, todayInfo]);

  // Installed app: schedule the next days of reminders as local notifications. They are planned again whenever something
  // changes (a meal, a workout, water ...) and whenever the app comes back to the front, so "missed workout" only fires if it is true.
  const [notifTick, setNotifTick] = useState(0);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") setNotifTick((x) => x + 1);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  const notifSig = JSON.stringify([notif, lang, todayInfo.meals, Math.floor(todayInfo.waterMl / 250), todayInfo.workoutToday, todayInfo.weighedToday, todayInfo.foodToday, todayInfo.streak, todayInfo.intake, todayInfo.cheats, todayStamp(), notifTick]);
  useEffect(() => {
    if (!IS_NATIVE_APP || !onboarded) return undefined;
    const timer = setTimeout(async () => {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        const pending = await LocalNotifications.getPending();
        const old = (pending.notifications || []).filter((n) => n.id >= 100 || n.id <= 3).map((n) => ({ id: n.id }));
        if (old.length) await LocalNotifications.cancel({ notifications: old });
        if (!NOTIF_KINDS.some((k) => notif[k] && notif[k].on)) return;
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== "granted") return;
        const plan = planNotifications({ now: Date.now(), cfg: notif, lang, today: todayInfo });
        if (plan.length) await LocalNotifications.schedule({ notifications: plan.map((n) => ({ id: n.id, title: n.title, body: n.body, schedule: { at: n.at, allowWhileIdle: true } })) });
      } catch {
        /* notifications are optional */
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [notifSig, onboarded]);
  const goToday = (go) => {
    if (go === "nutrition") setTab("nutrition");
    else if (go === "training") setTab("training");
    else if (go === "weigh") setTab("progress");
    else if (go === "intake" && !HIDE_INTAKE) {
      setIntakeReturn(null);
      setOverlay("intake");
    }
  };

  // Installed app: also nudge via notification once a workout has been running 2 h.
  const workoutStartedAt = activeWorkout?.startedAt;
  useEffect(() => {
    if (!IS_NATIVE_APP) return;
    (async () => {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        await LocalNotifications.cancel({ notifications: [{ id: 4 }] });
        if (!workoutStartedAt) return;
        const at = new Date(Math.max(workoutStartedAt + 2 * 3600_000, Date.now() + 60_000));
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== "granted") return;
        await LocalNotifications.schedule({ notifications: [{ id: 4, title: "ASFIT", body: t.workoutLongBody, schedule: { at, allowWhileIdle: true } }] });
      } catch {
        /* notifications are optional */
      }
    })();
  }, [workoutStartedAt, lang]);

  let content, topTitle, showBack, onSettingsBtn;

  if (overlay === "workout") {
    content = (
      <WorkoutSession
        t={t}
        lang={lang}
        difficultyBias={difficultyBias}
        startedAt={activeWorkout?.startedAt || Date.now()}
        pausedAt={activeWorkout?.pausedAt || null}
        notStarted={Boolean(activeWorkout?.notStarted)}
        pausedMs={activeWorkout?.pausedMs || 0}
        onTogglePause={() =>
          setActiveWorkout((w) => {
            if (!w) return w;
            const n = Date.now();
            return w.pausedAt ? { ...w, pausedMs: (w.pausedMs || 0) + (n - w.pausedAt), pausedAt: null, notStarted: false } : { ...w, pausedAt: n };
          })
        }
        entries={activeWorkout?.entries || []}
        workoutHistory={workoutHistory}
        onChangeEntries={(entries) => setActiveWorkout((w) => ({ ...(w || { startedAt: Date.now() }), entries }))}
        onFinish={(summary) => {
          finishWorkout(summary);
          setActiveWorkout(null);
        }}
        onDiscard={() => {
          setActiveWorkout(null);
          setOverlay(null);
        }}
      />
    );
    topTitle = t.workoutTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "workoutSummary") {
    content = <WorkoutSummary t={t} lang={lang} summary={lastWorkoutSummary} onDone={() => setOverlay(null)} onDifficulty={(a) => setDifficultyBias(biasFor(a))} />;
    topTitle = t.workoutDone;
    showBack = () => setOverlay(null);
  } else if (overlay === "foodSearch") {
    const targetFolder = pantryTarget ? pantry.find((f) => f.id === pantryTarget) || null : null;
    content = (
      <FoodSearchScreen
        t={t}
        lang={lang}
        recentFoods={recentFoods}
        onAdd={addFoodItem}
        onOpenBarcode={() => setOverlay("barcode")}
        onOpenPhoto={() => aiGate("photo") && setOverlay("photo")}
        onOpenCountry={() => {
          setCountryReturn("foodSearch");
          setOverlay("country");
        }}
        myMeals={myMeals}
        onOpenMyMeals={() => setOverlay("myMeals")}
        pantry={pantry}
        pantryFolder={targetFolder}
        onPantrySave={pantrySaveItem}
        onPantryDone={() => {
          setPantryOpenId(pantryTarget);
          setPantryTarget(null);
          setOverlay("pantry");
        }}
        onOpenPantry={() => openPantry("foodSearch")}
        onImportLink={(url) => {
          setRecipeImport(url);
          setOverlay("recipes");
        }}
      />
    );
    topTitle = targetFolder ? t.pantryTitle : t.foodSearchTitle;
    showBack = targetFolder
      ? () => {
          setPantryOpenId(pantryTarget);
          setPantryTarget(null);
          setOverlay("pantry");
        }
      : () => setOverlay(null);
  } else if (overlay === "friends") {
    content = <FriendsScreen t={t} lang={lang} myName={myName || profile.name || ""} setMyName={setMyName} myAvatar={profile.avatarUrl || null} myStats={myDuelStats()} rivals={rivals} duelSent={duelSent} needsReply={duelNeedsReply} onDismissPending={() => setDuelSent(null)} onShareMine={shareMyDuel} onShareHistory={shareMyHistory} myHistoryCount={workoutHistory.length} feeds={friendFeeds} onRemoveFeed={(id) => setFriendFeeds((l) => l.filter((f) => f.id !== id))} onImportText={importShareText} onRemove={(id) => setRivals((l) => l.filter((r) => r.id !== id))} challenge={challenge} myChal={myChallengeProgress(workoutHistory, historyMap)} onShareChallenge={shareMyChallenge} onRemoveChallenge={() => setChallenge(null)} />;
    topTitle = t.friendsTitle;
    showBack = () => setOverlay(friendsReturn);
  } else if (overlay === "fastfood") {
    content = (
      <FastFoodScreen
        t={t}
        lang={lang}
        data={fastfood}
        setData={setFastfood}
        goalKcal={profile.kcalGoal || 0}
        eatenKcal={sumMeals(meals, "kcal")}
        eatenProtein={sumMeals(meals, "protein")}
        proteinTarget={profile.macroTargets ? profile.macroTargets.protein : 0}
        onLog={(slot, foods) => foods.forEach((f) => addFoodTo(slot, f))}
      />
    );
    topTitle = t.ffTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "intake") {
    content = <IntakeScreen t={t} lang={lang} data={intake} setData={setIntake} premium={premiumActive} onUpsell={() => setOverlay("premium")} />;
    topTitle = t.intakeTitle;
    showBack = () => setOverlay(intakeReturn);
  } else if (overlay === "pantry") {
    content = (
      <PantryScreen
        key={pantryOpenId || "pantry"}
        t={t}
        lang={lang}
        pantry={pantry}
        initialSlot={pantryReturn ? activeMealKey : mealKeyForNow()}
        openId={pantryOpenId}
        onAddTo={pantryAddToMeal}
        onCreateFolder={(id, name, emoji) => setPantry((l) => [...l, { id, name, emoji, items: [] }])}
        onRenameFolder={(id, name) => setPantry((l) => l.map((f) => (f.id === id ? { ...f, name } : f)))}
        onDeleteFolder={(id) => setPantry((l) => l.filter((f) => f.id !== id))}
        onDeleteItem={(fid, iid) => setPantry((l) => l.map((f) => (f.id === fid ? { ...f, items: f.items.filter((i) => i.id !== iid) } : f)))}
        onAddFoods={(fid) => {
          setPantryTarget(fid);
          setOverlay("foodSearch");
        }}
        onShare={doShare}
      />
    );
    topTitle = t.pantryTitle;
    showBack = () => {
      setPantryOpenId(null);
      setOverlay(pantryReturn);
    };
  } else if (overlay === "barcode") {
    content = <BarcodeScanScreen t={t} lang={lang} pantry={pantry} onPantrySave={pantrySaveItem} onAdd={addFoodItem} onDone={() => setOverlay(null)} />;
    topTitle = t.barcodeTitle;
    showBack = () => setOverlay("foodSearch");
  } else if (overlay === "photo") {
    content = <PhotoScanScreen t={t} lang={lang} onAdd={addFoodItem} onDone={() => setOverlay(null)} />;
    topTitle = t.photoTitle;
    showBack = () => setOverlay("foodSearch");
  } else if (overlay === "recipes") {
    content = <RecipesScreen key={recipeImport || "recipes"} t={t} lang={lang} onAdd={addFoodItem} onDone={() => setOverlay(null)} customRecipes={customRecipes} onSaveRecipe={saveRecipe} onDeleteRecipe={deleteRecipe} initialImport={recipeImport} onShare={doShare} onAiGate={() => aiGate("recipe")} />;
    topTitle = t.recipesTitle;
    showBack = () => {
      setRecipeImport(null);
      setOverlay(null);
    };
  } else if (overlay === "connections") {
    content = <ConnectionsScreen t={t} info={healthInfo} native={IS_NATIVE_APP} onConnect={() => refreshSteps(true)} />;
    topTitle = t.connTitle;
    showBack = () => setOverlay("settings");
  } else if (overlay === "myMeals") {
    content = <MyMealsScreen t={t} myMeals={myMeals} initialSlot={activeMealKey} onAddTo={(k, food) => setMeals((m) => ({ ...m, [k]: [...m[k], food] }))} onSave={addMyMeal} onDelete={(id) => setMyMeals((l) => l.filter((x) => x.id !== id))} />;
    topTitle = t.myMealsTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "cheats") {
    content = (
      <CheatScreen
        t={t}
        cheats={cheats}
        onAdd={(c) => setCheats((l) => [...l, c])}
        onDelete={(id) => setCheats((l) => l.filter((x) => x.id !== id))}
        onUpdate={(id, patch) => setCheats((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)))}
        premium={premiumActive}
        onUpsell={() => setOverlay("premium")}
        weightKg={profile.weight}
        proteinTarget={(profile.macroTargets && profile.macroTargets.protein) || 0}
      />
    );
    topTitle = t.cheatTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "history") {
    content = <HistoryScreen t={t} lang={lang} history={historyMap} streak={streak} workoutHistory={workoutHistory} kcalGoal={profile.kcalGoal} />;
    topTitle = t.historyTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "records") {
    content = <RecordsScreen t={t} lang={lang} personalBests={personalBests} cardioBests={cardioBests} workoutHistory={workoutHistory} customRecords={customRecords} onCreate={createCustomRecord} onUpdate={updateCustomRecord} onFixBest={fixBest} onEditCustom={editCustomRecord} onDeleteCustom={deleteCustomRecord} />;
    topTitle = t.recordsTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "privacy") {
    content = <LegalPageScreen src="/privacypolicy.html#en" />; // vollständige Datenschutzerklärung statt Kurzfassung
    topTitle = t.privacyTitle;
    showBack = () => setOverlay("settings");
  } else if (overlay === "terms") {
    content = <LegalPageScreen src="/terms.html#en" />;
    topTitle = t.setTermsRow;
    showBack = () => setOverlay("settings");
  } else if (overlay === "impressum") {
    content = <LegalPageScreen src="/impressum.html#en" />;
    topTitle = t.setImprintRow;
    showBack = () => setOverlay("settings");
  } else if (overlay === "mealplan") {
    content = <MealPlanScreen t={t} lang={lang} targets={{ kcal: profile.kcalGoal, protein: profile.macroTargets.protein, carbs: profile.macroTargets.carbs, fat: profile.macroTargets.fat }} onAddToMeal={(slot, food) => setMeals((m) => ({ ...m, [slot]: [...m[slot], food] }))} />;
    topTitle = t.mealplanTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "quickWorkout") {
    content = <QuickWorkoutScreen key={quickKey} t={t} lang={lang} presetKey={quickKey} weightKg={profile.weight} onLog={logQuickWorkout} onClose={() => setOverlay(null)} />;
    topTitle = t.quickTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "country") {
    content = (
      <CountryScreen
        t={t}
        lang={lang}
        current={country}
        detected={detectedCountry}
        onPick={(cc) => {
          setCountryPref(cc);
          setOverlay(countryReturn);
        }}
      />
    );
    topTitle = t.countryHeader;
    showBack = () => setOverlay(countryReturn);
  } else if (overlay === "fasting") {
    content = <FastingScreen t={t} lang={lang} />;
    topTitle = t.fastTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "assistant") {
    content = <AssistantScreen t={t} lang={lang} data={aiData} aiOn={aiOn} setAiOn={setAiOn} name={profile.name} onSavePlan={saveCoachPlan} onShowPlan={() => { setOverlay(null); setTab("training"); }} premium={premiumActive} onUpsell={() => setAiLimitHit({ kind: "coach", used: 0, limit: 0 })} />;
    topTitle = t.assistantTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "planBuilder") {
    content = (
      <PlanBuilder
        t={t}
        lang={lang}
        name={pbName}
        setName={setPbName}
        days={pbDays}
        setDays={setPbDays}
        selectedDay={pbSelectedDay}
        setSelectedDay={setPbSelectedDay}
        onOpenLibraryForDay={(dayId) => {
          setPbSelectedDay(dayId);
          setLibraryReturnTo("planBuilder");
          setOverlay("exerciseLibrary");
        }}
        onSave={(name, filledDays) => {
          const pbDaysOut = filledDays || pbDays;
          setPlanName(name);
          setPlanDays(pbDaysOut);
          // Gewählte Wochentage des Plans in die Trainings-Erinnerungen übernehmen
          const wds = [...new Set(pbDaysOut.flatMap((d) => wdsOf(d)))];
          if (wds.length) setNotif((n) => ({ ...n, days: wds }));
          setTimeout(() => {
            setOverlay(null);
            setPbName("");
            setPbDays([]);
            setPbSelectedDay(null);
          }, 900);
        }}
      />
    );
    topTitle = t.planBuilderTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "exerciseLibrary") {
    const isPicking = libraryReturnTo === "planBuilder";
    content = (
      <ExerciseLibrary
        t={t}
        lang={lang}
        mode={isPicking ? "pick" : "browse"}
        onAdd={addExerciseToPbDay}
        personalBests={personalBests}
        workoutHistory={workoutHistory}
        onQuickLog={quickLogExercise}
        onFinishPicking={() => setOverlay("planBuilder")}
        favs={favEx}
        onToggleFav={(k) => setFavEx((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]))}
        rivals={rivals}
        meLabel={myName || profile.name || ""}
        onShareEx={(k, n) => doShare({ t: "ex", k }, t.shareTypeEx + ": " + n)}
      />
    );
    topTitle = t.viewLibrary;
    showBack = () => setOverlay(isPicking ? "planBuilder" : null);
  } else if (overlay === "noteComposer") {
    content = <NoteComposer t={t} onSave={addNoteEntry} />;
    topTitle = t.newNote;
    showBack = () => setOverlay(null);
  } else if (overlay === "settings") {
    content = (
      <SettingsScreen
        t={t}
        profile={profile}
        reminders={notif}
        lang={lang}
        setLang={setLang}
        appearance={appearance}
        setAppearance={setAppearance}
        friendsCount={rivals.length + friendFeeds.length}
        premium={premium}
        account={auth}
        onNav={(k) => {
          if (k === "intake") setIntakeReturn("settings");
          if (k === "friends") setFriendsReturn("settings");
          if (k === "country") setCountryReturn("settings");
          setOverlay(k);
        }}
        onShare={shareApp}
        shareMsg={shareMsg}
      />
    );
    topTitle = t.settingsTitle;
    showBack = () => setOverlay(null);
  } else if (overlay === "premium") {
    content = <PremiumScreen t={t} lang={lang} premium={premium} onChange={setPremium} billing={billingOn} authed={Boolean(auth)} isPlay={IS_NATIVE_APP && ["android", "ios"].includes(Capacitor.getPlatform())} onPlayPurchase={openPlayPurchase} onRestore={restorePurchases} onCheckout={openCheckout} onPortal={openPortal} onGoLogin={() => setOverlay("account")} aiUsage={aiUsage} onBuyPack={buyAiPack} packCanBuy={(IS_NATIVE_APP && ["android", "ios"].includes(Capacitor.getPlatform())) || billingPack || !billingOn} packFocus={packFocus} />;
    topTitle = t.premiumTitle;
    // Ohne aktives Abo gibt es kein Zurück — erst das Probeabo starten, dann öffnet die App
    showBack = premiumActive ? () => setOverlay("settings") : null;
  } else if (overlay === "account") {
    content = (
      <AccountScreen
        t={t}
        auth={auth}
        onAuthed={applyLogin}
        onLogout={() => {
          setAuth(null);
          setPremium((p) => (p && p.src === "server" ? null : p));
        }}
        onDelete={async () => {
          try {
            await fetch(API_BASE + "/api/auth/account", { method: "DELETE", headers: authHeaders() });
          } catch {
            /* offline: Konto bleibt serverseitig, lokal wird abgemeldet */
          }
          setAuth(null);
          setAuthSkipped(false);
          setPremium((p) => (p && p.src === "server" ? null : p));
          setOverlay("settings");
        }}
      />
    );
    topTitle = t.authAccount;
    showBack = () => setOverlay(paywallLocked ? "premium" : "settings");
  } else if (overlay === "settingsProfile") {
    content = <ProfileSettings t={t} profile={profile} onSave={saveProfileBasics} />;
    topTitle = t.setProfileRow;
    showBack = () => setOverlay("settings");
  } else if (overlay === "settingsGoals") {
    content = <GoalsSettings t={t} lang={lang} profile={profile} stepsGoal={stepsGoal} onSave={saveGoals} premium={premiumActive} onUpsell={() => setOverlay("premium")} />;
    topTitle = t.setGoalsRow;
    showBack = () => setOverlay("settings");

  } else if (overlay === "settingsDisplay") {
    content = <DisplaySettings t={t} lang={lang} setLang={setLang} display={{ appearance, setAppearance, colorTheme, setColorTheme, textSize, setTextSize, intro: introOn, setIntro: setIntroOn, season: seasonMode, setSeason: setSeasonMode, ampel: ampelOn, setAmpel: setAmpelOn }} />;
    topTitle = t.setDisplayRow;
    showBack = () => setOverlay("settings");
  } else if (overlay === "settingsReminders") {
    content = <RemindersSettings t={t} lang={lang} notif={notif} setNotif={setNotif} native={IS_NATIVE_APP} />;
    topTitle = t.reminders;
    showBack = () => setOverlay("settings");
  } else if (overlay === "settingsData") {
    content = <DataSettings t={t} lang={lang} onReplayOnboarding={() => { setOverlay(null); setOnboarded(false); }} premium={premiumActive} onUpsell={() => setOverlay("premium")} />;
    topTitle = t.setDataRow;
    showBack = () => setOverlay("settings");
  } else if (overlay === "settingsHelp") {
    content = <HelpSettings t={t} onOpenAssistant={() => setOverlay("assistant")} />;
    topTitle = t.setHelpRow;
    showBack = () => setOverlay("settings");
  } else if (overlay === "settingsAbout") {
    content = <AboutSettings t={t} />;
    topTitle = t.setAboutRow;
    showBack = () => setOverlay("settings");
  } else {
    const screens = {
      home: (
        <HomeScreen
          t={t}
          profile={profile}
          meals={meals}
          weightLog={weightLog}
          workoutHistory={workoutHistory}
          premium={premiumActive}
          onUpsell={() => setOverlay("premium")}
          notes={notes}
          waterMl={waterMl}
          onAddWater={(ml) => {
            const v = Math.round(Number(ml));
            if (!(v > 0 && v <= 5000)) return;
            setWaterMl((w) => w + v);
            setWaterLog((l) => [...l.slice(-49), v]);
          }}
          onUndoWater={() => {
            const last = waterLog.length ? waterLog[waterLog.length - 1] : 250;
            setWaterMl((w) => Math.max(0, w - last));
            setWaterLog((l) => l.slice(0, -1));
          }}
          lastWaterMl={waterLog.length ? waterLog[waterLog.length - 1] : 250}
          onSaveWaterGoal={(ml) => setProfile((p) => ({ ...p, waterGoalMl: ml }))}
          onOpenAssistant={() => aiGate("coach") && setOverlay("assistant")}
          onOpenGoals={() => setOverlay("settingsGoals")}
          weeklyCard={weekly.suggestion.type !== "needData" && reviewDue(reviewState.lastISO) ? weekly : null}
          onReviewDone={reviewDone}
          onReviewApply={applyWeekly}
          onOpenFasting={() => setOverlay("fasting")}
          trainingActive={!!activeWorkout}
          planLabel={planName}
          onQuick={(k) => {
            if (k === "food") {
              setActiveMealKey(mealKeyForNow());
              setOverlay("foodSearch");
            } else if (k === "startworkout") {
              // one plan day (or no plan): start right away; several days: the Training tab asks which one
              if (activeWorkout || !planName || planDays.length === 0) startOrResumeWorkout();
              else if (planDays.length === 1) startOrResumeWorkout(planDays[0].exercises.map((ex) => (ex.muscle === "cardio" ? { key: ex.key, cardio: true, minutes: "" } : { key: ex.key, sets: [] })));
              else setTab("training");
            } else if (k === "train") setTab("training");
            else if (k === "weigh") setTab("progress");
            else if (aiGate("coach")) setOverlay("assistant");
          }}
          steps={steps}
          healthKcal={healthKcal}
          stepsSource={stepsSource}
          onConnectSteps={() => refreshSteps(true)}
          onSaveSteps={(v) => setSteps(v)}
          stepsGoal={stepsGoal}
          onSaveStepsGoal={setStepsGoal}
          history={historyMap}
          streak={streak}
          onOpenHistory={() => setOverlay("history")}
          backupDue={backupDue}
          onOpenBackup={() => setOverlay("settingsData")}
          intakeDue={intakeDue}
          intakeShow={!HIDE_INTAKE && intake.card !== false}
          intakeCount={(intake.subs || []).length}
          lang={lang}
          todayCfg={notif}
          todayInfo={todayInfo}
          onTodayGo={goToday}
          onTodaySettings={() => setOverlay("settingsReminders")}
          onOpenIntake={() => {
            setIntakeReturn(null);
            setOverlay("intake");
          }}
        />
      ),
      nutrition: (
        <NutritionScreen
          t={t}
          lang={lang}
          meals={meals}
          history={historyMap}
          macroTargets={profile.macroTargets}
          kcalGoal={profile.kcalGoal}
          onOpenFoodSearch={(key) => {
            setActiveMealKey(key);
            setOverlay("foodSearch");
          }}
          onOpenRecipes={() => {
            setActiveMealKey("snacks");
            setOverlay("recipes");
          }}
          myMeals={myMeals}
          pantry={pantry}
          onOpenPantry={() => openPantry(null)}
          onOpenFastFood={() => setOverlay("fastfood")}
          onOpenFasting={() => setOverlay("fasting")}
          onOpenMealPlan={() => (premiumActive ? setOverlay("mealplan") : aiGate("mealplan"))}
          onOpenIntake={() => {
            setIntakeReturn(null);
            setOverlay("intake");
          }}
          onImportText={(txt) => {
            setRecipeImport(txt);
            setOverlay("recipes");
          }}
          onShare={doShare}
          cheats={cheats}
          onOpenMyMeals={() => setOverlay("myMeals")}
          onOpenCheats={() => setOverlay("cheats")}
          onSaveMyMeal={addMyMeal}
          onDeleteItem={deleteFoodItem}
          onEditItem={editFoodItem}
          onCopyItems={copyItems}
        />
      ),
      training: (
        <TrainingScreen
          t={t}
          lang={lang}
          planName={planName}
          planDays={planDays}
          personalBests={personalBests}
          workoutHistory={workoutHistory}
          onStartWorkout={startOrResumeWorkout}
          onOpenPlanBuilder={() => {
            setPbName("");
            setPbDays([]);
            setPbSelectedDay(null);
            setOverlay("planBuilder");
          }}
          savedPlans={savedPlans}
          onSelectPlan={(p) => {
            setPlanName(p.name);
            setPlanDays(p.days || []);
          }}
          onDeletePlan={(name) => setSavedPlans((list) => (Array.isArray(list) ? list : []).filter((p) => p.name !== name))}
          onEditPlan={() => {
            setPbName(planName || "");
            setPbDays(planDays || []);
            setPbSelectedDay(planDays && planDays[0] ? planDays[0].id : null);
            setOverlay("planBuilder");
          }}
          onOpenQuick={(k) => {
            setQuickKey(k);
            setOverlay("quickWorkout");
          }}
          onOpenRecords={() => setOverlay("records")}
          onOpenHistory={() => setOverlay("history")}
          onOpenLibrary={() => {
            setLibraryReturnTo("main");
            setOverlay("exerciseLibrary");
          }}
          activeWorkout={activeWorkout}
          onSharePlan={() => doShare({ t: "plan", p: planName, d: planDays.map((d) => ({ n: d.name, e: d.exercises.map((e) => e.key) })) }, t.shareTypePlan + (planName ? ": " + planName : ""))}
          onOpenFriends={() => {
            setFriendsReturn(null);
            setOverlay("friends");
          }}
        />
      ),
      progress: (
        <ProgressScreen
          t={t}
          lang={lang}
          weightLog={weightLog}
          workoutHistory={workoutHistory}
          onAddWeight={addWeight}
          measures={measures}
          onAddMeasure={addMeasure}
          onDeleteMeasure={deleteMeasure}
          weekly={weekly}
          onApplyWeekly={applyWeekly}
          onDeleteWeight={(dateISO) =>
            setWeightLog((l) => {
              // Filtering by dateISO would remove every entry sharing that exact
              // timestamp (e.g. two health-sync samples that landed on the same
              // second) instead of just the one the user tapped — drop only the
              // first match.
              const idx = l.findIndex((w) => w.dateISO === dateISO);
              return idx === -1 ? l : [...l.slice(0, idx), ...l.slice(idx + 1)];
            })
          }
          photos={progressPhotos}
          onAddPhoto={(p) => setProgressPhotos((ph) => [...ph, p])}
          onDeletePhoto={(id) => setProgressPhotos((ph) => ph.filter((p) => p.id !== id))}
          premium={premiumActive}
          onUpsell={() => setOverlay("premium")}
          phase={phase}
          onSavePhase={setPhase}
        />
      ),
      notes: <NotesScreen t={t} lang={lang} notes={notes} filter={notesFilter} setFilter={setNotesFilter} onAddNote={() => setOverlay("noteComposer")} />,
    };
    content = screens[tab];
    topTitle = t.tabs[tab];
    showBack = null;
  }

  const genderCtx = useMemo(() => ({ gender: profile.gender === "female" || profile.gender === "male" ? profile.gender : "diverse", showAll: showAllEx, setShowAll: setShowAllEx }), [profile.gender, showAllEx]);
  return (
    <GenderCtx.Provider value={genderCtx}>
    <SeasonCtx.Provider value={seasonCtx}>
    <AmpelCtx.Provider value={ampelOn}>
    <CountryCtx.Provider value={countryCtx}>
    <div style={{ display: "flex", justifyContent: "center", padding: isPhone ? 0 : "24px 12px", minHeight: "100%" }}>
      <style>{`
        * { box-sizing: border-box; }
        [data-a11y-auto]:focus-visible { outline: 2px solid ${COLORS.gold}; outline-offset: 2px; }
        input[type="range"] { -webkit-appearance: none; height: 4px; border-radius: 2px; background: ${COLORS.raised}; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: ${COLORS.gold}; cursor: pointer; }
      `}</style>
      <div style={isPhone ? { position: "relative", width: "100%", height: "100dvh", display: "flex", flexDirection: "column", background: COLORS.bg, overflow: "hidden", fontFamily: "var(--f-text)", paddingTop: "env(safe-area-inset-top)" } : { position: "relative", width: 390, maxWidth: "100%", background: COLORS.bg, borderRadius: 40, border: "10px solid #0A0A0B", overflow: "hidden", boxShadow: "0 30px 60px rgba(0,0,0,0.45)", fontFamily: "var(--f-text)" }}>
        {!isPhone && (
          <div style={{ display: "flex", justifyContent: "space-between", padding: "14px 26px 0", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, color: COLORS.text }}>
            <StatusBarClock />
            <Droplets size={13} color={COLORS.dim} />
          </div>
        )}

        {!onboarded ? (
          <div style={isPhone ? { flex: 1, minHeight: 0 } : { height: 720 }}>
            {/* Während des Intros nur die KI-Verbindung vorbereiten; das Gespräch (Mikrofon, Begrüssung) startet erst danach */}
            {introOn && !introDone ? null : (
            <Onboarding
              t={t}
              lang={lang}
              setLang={setLang}
              onFinish={finishOnboarding}
              country={country}
              onPickCountry={(cc) => setCountryPref(cc)}
              authDone={Boolean(auth) || authSkipped}
              onAuthed={applyLogin}
              onAuthSkip={() => setAuthSkipped(true)}
            />
            )}
          </div>
        ) : !auth && !((premiumActive || pendingCs) && authSkipped) ? (
          // Konto VOR der Zahlung (Wunsch 23.12.): Nach dem Onboarding zuerst anmelden
          // oder registrieren, erst danach erscheint das Abo. So hängt der Kauf sofort am
          // Konto und gilt auch auf Android und im Web. Wer schon bezahlt und früher
          // „Später“ gewählt hat, wird nicht ausgesperrt.
          <div style={isPhone ? { flex: 1, minHeight: 0 } : { height: 720 }}>
            <AuthScreen t={t} onDone={applyLogin} />
          </div>
        ) : (
          <>
            <TopBar
              title={topTitle}
              lang={lang}
              setLang={setLang}
              onBack={showBack}
              onSettings={!showBack && !paywallLocked ? () => setOverlay("settings") : null}
              accent={!overlay ? COLORS.section : null}
              onProfile={!showBack && !paywallLocked ? () => setOverlay("settings") : null}
              alertCount={openReminders}
              profileName={profile.name}
              onAlerts={() => setAlertsOpen(true)}
            />
            {/* Rote Zahl am Profilbild: zeigt, was heute noch offen ist (Wunsch 23.12.2026) */}
            {alertsOpen && (
              <div data-alerts-sheet onClick={() => setAlertsOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "calc(env(safe-area-inset-top) + 64px)" }}>
                <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, padding: "0 14px" }}>
                  <TodayOpen t={t} lang={lang} cfg={notif} info={todayInfo} hideIntake={HIDE_INTAKE} onGo={(g) => { setAlertsOpen(false); goToday(g); }} onSettings={() => { setAlertsOpen(false); setOverlay("settings"); }} />
                </div>
              </div>
            )}
            {/* Upsell-Dialog: Wochen-Limit erreicht oder Premium-exklusive Funktion angetippt */}
            {aiLimitHit && (
              <div data-ai-limit style={{ position: "fixed", inset: 0, zIndex: 500, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
                <div style={{ background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: 20, padding: 22, width: "100%", maxWidth: 330, textAlign: "center" }}>
                  <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><Lock size={26} color={COLORS.gold} /></div>
                  <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: COLORS.text }}>{aiLimitHit.quota ? t.aiQuotaTitle : aiLimitHit.limit > 0 ? t.aiLimitTitle : t.premiumLockHint}</div>
                  <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: COLORS.dim, margin: "8px 0 16px", lineHeight: 1.5 }}>
                    {aiLimitHit.quota
                      ? t.aiQuotaBody.replace("{a}", aiLimitHit.used).replace("{b}", aiLimitHit.limit).replace("{k}", t["aiKind" + { coach: "Coach", photo: "Photo", recipe: "Recipe", plan: "Plan", potential: "Potential" }[aiLimitHit.kind]] || "").replace("{p}", (aiLimitHit.pack && aiLimitHit.pack.chf) || "2.90")
                      : aiLimitHit.limit > 0
                        ? t.aiLimitBody.replace("{a}", aiLimitHit.used).replace("{b}", aiLimitHit.limit)
                        : t.premiumSub}
                  </div>
                  <button
                    data-ai-limit-cta
                    onClick={() => {
                      const q = Boolean(aiLimitHit.quota);
                      setAiLimitHit(null);
                      setPackFocus(q);
                      setOverlay("premium");
                    }}
                    style={{ width: "100%", background: COLORS.gold, color: COLORS.bg, border: "none", borderRadius: 14, padding: "14px 16px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" }}
                  >
                    {aiLimitHit.quota ? t.aiQuotaCta : t.aiLimitCta}
                  </button>
                  <div data-ai-limit-later onClick={() => setAiLimitHit(null)} style={{ marginTop: 12, fontFamily: "var(--f-text)", fontSize: 12.5, color: COLORS.dim, cursor: "pointer" }}>
                    {t.aiLimitLater}
                  </div>
                </div>
              </div>
            )}
            {activeWorkout && overlay !== "workout" && <WorkoutBanner t={t} aw={activeWorkout} onOpen={() => startOrResumeWorkout()} />}
            {activeWorkout && <WorkoutLongPrompt t={t} aw={activeWorkout} onEnd={() => startOrResumeWorkout()} />}
            <div ref={scrollRef} style={isPhone ? { flex: 1, minHeight: 0, overflowY: "auto" } : { height: 700, overflowY: "auto" }}>{content}</div>
            {paywallLock && (
              <div data-paywall-lock style={{ position: "absolute", left: 16, right: 16, bottom: "calc(78px + env(safe-area-inset-bottom))", zIndex: 600, background: "#E5484D", color: "#fff", borderRadius: 14, padding: "12px 16px", fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, textAlign: "center", boxShadow: "0 10px 28px rgba(0,0,0,0.45)" }}>
                {({ de: "Schliesse zuerst dein ASFIT-Premium-Abo ab.", fr: "Active d'abord ton abonnement ASFIT Premium.", it: "Attiva prima il tuo abbonamento ASFIT Premium.", es: "Activa primero tu suscripción ASFIT Premium.", tr: "Önce ASFIT Premium aboneliğini başlat." }[lang] || "Activate your ASFIT Premium subscription first.")}
              </div>
            )}
            <div data-tabbar style={{ display: "flex", justifyContent: "space-around", alignItems: "center", margin: isPhone ? "0 12px calc(6px + env(safe-area-inset-bottom))" : "0 12px 14px", padding: "6px", borderRadius: 34, border: "1.5px solid color-mix(in srgb, var(--c-gold) 30%, transparent)", background: "color-mix(in srgb, var(--c-gold) 10%, color-mix(in srgb, var(--c-surface) 88%, transparent))", backdropFilter: "saturate(180%) blur(20px)", WebkitBackdropFilter: "saturate(180%) blur(20px)" }}>
              {nav.map(({ key, icon: Icon, label }) => {
                const active = tab === key && !overlay;
                return (
                  <div
                    key={key}
                    onClick={() => {
                      // Harte Paywall: ohne aktives (Probe-)Abo führt KEIN Tab in die App —
                      // stattdessen Fehlermeldung und zurück auf den Premium-Screen.
                      if (!premiumActive && onboarded) {
                        setPaywallLock(Date.now());
                        paywallForced.current = true;
                        setOverlay("premium");
                        return;
                      }
                      setOverlay(null);
                      setTab(key);
                    }}
                    data-tab={key}
                    data-active={active ? "true" : "false"}
                    style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", padding: "7px 2px 6px", borderRadius: 28, background: active ? "rgba(255,255,255,0.08)" : "transparent", position: "relative" }}
                  >
                    <Icon size={23} color={active ? COLORS.gold : COLORS.text} />
                    <span style={{ fontFamily: "var(--f-text)", fontSize: 11, fontWeight: 700, color: active ? COLORS.gold : COLORS.text }}>{label}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
        <Celebration t={t} data={celebrate} onClose={() => setCelebrate(null)} />
        {onboarded && newVersion && <UpdateBanner t={t} />}
        {onboarded && <FastWatcher t={t} lang={lang} offset={newVersion ? 52 : 0} onOpen={() => setOverlay("fasting")} />}
        {onboarded && incomingShare && <ShareImportModal t={t} lang={lang} item={incomingShare} onImport={applyShare} onClose={() => setIncomingShare(null)} />}
        {shareToast && (
          <div style={{ position: "fixed", left: 20, right: 20, bottom: 96, maxWidth: 350, margin: "0 auto", background: COLORS.gold, color: COLORS.bg, borderRadius: 12, padding: "11px 16px", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--f-display)", fontSize: 13, fontWeight: 600, boxShadow: "0 10px 24px rgba(0,0,0,0.3)", zIndex: 1100 }}>
            <Check size={15} /> {shareToast}
          </div>
        )}
        {introOn && !introDone && <StartIntro full onDone={finishIntro} accent={ACCENTS[0].c} />}
      </div>
    </div>
    </CountryCtx.Provider>
    </AmpelCtx.Provider>
    </SeasonCtx.Provider>
    </GenderCtx.Provider>
  );
}
