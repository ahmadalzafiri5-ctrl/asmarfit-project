// Einfache Anmeldung im Stil grosser Fitness-Apps (wie Yazio): eine Frage pro Bildschirm,
// grosse Antwort-Karten, Drehrad für Zahlen, Fortschrittsbalken, Essensbilder und
// zum Schluss ein animierter "Dein Plan ist fertig"-Bildschirm. Ohne KI.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, TrendingDown, TrendingUp, Equal, Dumbbell, Check, Flame, Wheat, Beef, Droplet } from "lucide-react";

const TXT = {
  en: {
    welcomeTitle: "Your goal.\nYour plan.",
    welcomeSub: "Calories, training and progress, all in one app.",
    start: "Get started",
    legal: "By continuing you agree to the {terms} and the {privacy}.",
    terms: "Terms",
    privacy: "Privacy Policy",
    medical: "ASFIT does not replace medical advice.",
    goalTitle: "What's your main goal?",
    goalSub: "We'll build your plan around it.",
    gCut: "Lose weight",
    gCutSub: "Burn fat, feel lighter",
    gMaintain: "Stay in shape",
    gMaintainSub: "Keep your weight, eat better",
    gGain: "Gain weight",
    gGainSub: "Put on healthy weight",
    gBulk: "Build muscle",
    gBulkSub: "Get stronger and fitter",
    sexTitle: "Which sex should we use?",
    sexSub: "Needed for an accurate calorie goal.",
    female: "Female",
    male: "Male",
    diverse: "Prefer not to say",
    yearTitle: "When were you born?",
    yearSub: "Your age changes your daily energy needs.",
    tooYoung: "ASFIT is for people aged 16 and over.",
    heightTitle: "How tall are you?",
    weightTitle: "What do you weigh today?",
    weightSub: "Just a rough number is fine.",
    targetTitle: "What's your goal weight?",
    targetLose: "{d} kg to lose",
    targetGain: "{d} kg to gain",
    targetSame: "Keep your current weight",
    targetBadCut: "To lose weight, pick a goal below your current weight.",
    targetBadGain: "To gain weight, pick a goal above your current weight.",
    targetBadLow: "This goal is below a healthy weight for your height. Please pick at least {min} kg.",
    targetBadHigh: "This goal is above a healthy weight for your height. Please pick at most {max} kg.",
    nameTitle: "What should we call you?",
    nameSub: "Optional. Only shown in your app.",
    namePh: "Your first name",
    skip: "Skip",
    next: "Continue",
    calcTitle: "Creating your plan",
    calc1: "Calculating your calorie goal",
    calc2: "Balancing your macros",
    calc3: "Setting up your training",
    planTitle: "Your plan is ready",
    planSub: "Your daily calorie goal",
    perDay: "kcal per day",
    carbs: "Carbs",
    protein: "Protein",
    fat: "Fat",
    water: "Water",
    reach: "Reach {w} kg by {date}",
    finish: "Start my plan",
  },
  de: {
    welcomeTitle: "Dein Ziel.\nDein Plan.",
    welcomeSub: "Kalorien, Training und Fortschritt in einer App.",
    start: "Los geht's",
    legal: "Mit dem Fortfahren akzeptierst du die {terms} und die {privacy}.",
    terms: "Nutzungsbedingungen",
    privacy: "Datenschutzerklärung",
    medical: "ASFIT ersetzt keine ärztliche Beratung.",
    goalTitle: "Was ist dein Hauptziel?",
    goalSub: "Darauf bauen wir deinen Plan auf.",
    gCut: "Abnehmen",
    gCutSub: "Fett verlieren, leichter fühlen",
    gMaintain: "In Form bleiben",
    gMaintainSub: "Gewicht halten, besser essen",
    gGain: "Zunehmen",
    gGainSub: "Gesund an Gewicht gewinnen",
    gBulk: "Muskeln aufbauen",
    gBulkSub: "Stärker und fitter werden",
    sexTitle: "Welches Geschlecht sollen wir verwenden?",
    sexSub: "Nötig für ein genaues Kalorienziel.",
    female: "Weiblich",
    male: "Männlich",
    diverse: "Keine Angabe",
    yearTitle: "Wann bist du geboren?",
    yearSub: "Dein Alter verändert deinen Energiebedarf.",
    tooYoung: "ASFIT ist ab 16 Jahren.",
    heightTitle: "Wie gross bist du?",
    weightTitle: "Wie viel wiegst du heute?",
    weightSub: "Ein ungefährer Wert reicht.",
    targetTitle: "Was ist dein Wunschgewicht?",
    targetLose: "{d} kg abnehmen",
    targetGain: "{d} kg zunehmen",
    targetSame: "Aktuelles Gewicht halten",
    targetBadCut: "Zum Abnehmen wähle ein Ziel unter deinem aktuellen Gewicht.",
    targetBadGain: "Zum Zunehmen wähle ein Ziel über deinem aktuellen Gewicht.",
    targetBadLow: "Dieses Ziel liegt unter einem gesunden Gewicht für deine Grösse. Bitte wähle mindestens {min} kg.",
    targetBadHigh: "Dieses Ziel liegt über einem gesunden Gewicht für deine Grösse. Bitte wähle höchstens {max} kg.",
    nameTitle: "Wie dürfen wir dich nennen?",
    nameSub: "Freiwillig. Nur in deiner App sichtbar.",
    namePh: "Dein Vorname",
    skip: "Überspringen",
    next: "Weiter",
    calcTitle: "Dein Plan wird erstellt",
    calc1: "Kalorienziel wird berechnet",
    calc2: "Makros werden abgestimmt",
    calc3: "Training wird vorbereitet",
    planTitle: "Dein Plan ist fertig",
    planSub: "Dein tägliches Kalorienziel",
    perDay: "kcal pro Tag",
    carbs: "Kohlenhydrate",
    protein: "Protein",
    fat: "Fett",
    water: "Wasser",
    reach: "{w} kg bis {date}",
    finish: "Plan starten",
  },
};

// Essensschale halb im Bild auf den Fragen-Bildschirmen (mehr Atmosphäre, wie bei Yazio)
const DECO = {
  goal: { src: "/ob/salmon.webp", s: 230, right: -70, bottom: 70, r: "-10deg" },
  sex: { src: "/ob/smoothie.webp", s: 220, right: -60, bottom: 80, r: "8deg" },
  name: { src: "/ob/poke.webp", s: 240, right: -80, bottom: 120, r: "-6deg" },
};
const STEPS = ["welcome", "goal", "sex", "year", "height", "weight", "target", "name", "calc", "plan"];
const QUESTION_STEPS = STEPS.slice(1, 8); // Fortschrittsbalken

const CSS = `
@keyframes obIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes obInBack { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }
@keyframes obFloat { 0%,100% { transform: translateY(0) rotate(var(--r, 0deg)); } 50% { transform: translateY(-10px) rotate(var(--r, 0deg)); } }
@keyframes obFly { from { opacity: 0; transform: translate(var(--fx, 0px), 40px) scale(0.7) rotate(var(--r, 0deg)); } to { opacity: 1; transform: rotate(var(--r, 0deg)); } }
@keyframes obSway { 0%,100% { transform: translate(0,0) rotate(var(--r, 0deg)); } 33% { transform: translate(5px,-12px) rotate(calc(var(--r, 0deg) + 4deg)); } 66% { transform: translate(-4px,-5px) rotate(calc(var(--r, 0deg) - 3deg)); } }
@keyframes obPop { 0% { transform: scale(0.6); opacity: 0; } 60% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } }
@keyframes obSpin { to { transform: rotate(360deg); } }
[data-ob2] .ob-in { animation: obIn 0.42s cubic-bezier(0.16, 1, 0.3, 1) both; }
[data-ob2] .ob-in-back { animation: obInBack 0.42s cubic-bezier(0.16, 1, 0.3, 1) both; }
[data-ob2] .ob-card { transition: transform 0.15s ease, background 0.2s ease, border-color 0.2s ease; }
[data-ob2] .ob-card:active { transform: scale(0.98); }
[data-ob2] .ob-cta { transition: transform 0.12s ease, opacity 0.2s ease; }
[data-ob2] .ob-cta:active { transform: scale(0.98); }
[data-ob2] .ob-wheel::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: reduce) {
  [data-ob2] .ob-in, [data-ob2] .ob-in-back, [data-ob2] .ob-float { animation: none !important; }
}
`;

const range = (a, b, step = 1) => {
  const out = [];
  for (let v = a; v <= b; v += step) out.push(v);
  return out;
};

// Drehrad wie bei iOS: Liste mit Einrasten, der Wert in der Mitte ist ausgewählt
function Wheel({ values, value, onChange, unit, testid }) {
  const ref = useRef(null);
  const H = 58;
  const timer = useRef(null);
  const idx = Math.max(0, values.indexOf(value));
  // Wert, den das Rad selbst gemeldet hat — ändert sich der Wert von aussen (Startvorschlag), springt das Rad mit
  const emitted = useRef(null);
  useEffect(() => {
    if (ref.current && value !== emitted.current) {
      ref.current.scrollTop = idx * H;
      emitted.current = value;
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / H)));
    if (values[i] !== value) {
      emitted.current = values[i];
      onChange(values[i]);
    }
    clearTimeout(timer.current);
  };
  return (
    <div style={{ position: "relative", height: H * 5, margin: "8px auto 0", width: "100%", maxWidth: 320 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: H * 2, height: H, borderRadius: 18, background: "var(--c-goldSoft)", pointerEvents: "none" }} />
      {unit && (
        <div style={{ position: "absolute", right: 22, top: H * 2, height: H, display: "flex", alignItems: "center", fontFamily: "var(--f-display)", fontSize: 17, fontWeight: 600, color: "var(--c-gold)", pointerEvents: "none" }}>
          {unit}
        </div>
      )}
      <div
        ref={ref}
        data-ob-wheel={testid}
        className="ob-wheel"
        onScroll={onScroll}
        style={{ position: "relative", height: "100%", overflowY: "auto", scrollSnapType: "y mandatory", scrollbarWidth: "none", WebkitMaskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)", maskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)" }}
      >
        <div style={{ height: H * 2 }} />
        {values.map((v, i) => {
          const d = Math.abs(i - idx);
          return (
            <div
              key={v}
              onClick={() => ref.current && ref.current.scrollTo({ top: i * H, behavior: "smooth" })}
              style={{ height: H, scrollSnapAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--f-display)", fontVariantNumeric: "tabular-nums", fontSize: d === 0 ? 34 : 24, fontWeight: d === 0 ? 800 : 600, color: d === 0 ? "var(--c-text)" : "var(--c-dim)", opacity: d === 0 ? 1 : d === 1 ? 0.6 : 0.3, transition: "font-size 0.12s, opacity 0.12s", cursor: "pointer" }}
            >
              {v}
            </div>
          );
        })}
        <div style={{ height: H * 2 }} />
      </div>
    </div>
  );
}

// Glänzende 3D-Kugel mit weissem Symbol (Verlauf, Lichtkante, weicher Schatten)
function GlossSymbol({ sym, c1, c2 }) {
  const id = "gs" + sym.charCodeAt(0);
  const path = {
    "♀": <><circle cx="28" cy="23" r="8.5" /><path d="M28 31.5v12M22.5 38h11" /></>,
    "♂": <><circle cx="25" cy="31" r="8.5" /><path d="M31 25l8-8M32 17h7v7" /></>,
    "⚥": <><circle cx="27" cy="27" r="7.5" /><path d="M32.5 21.5l6-6M33.5 15.5h5v5M27 34.5v9M22.5 39.5h9" /></>,
  }[sym];
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" style={{ display: "block", filter: `drop-shadow(0 6px 10px ${c2}55)` }}>
      <defs>
        <radialGradient id={id + "b"} cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </radialGradient>
        <linearGradient id={id + "g"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="26" fill={`url(#${id}b)`} />
      <ellipse cx="28" cy="16" rx="17" ry="10" fill={`url(#${id}g)`} />
      <g fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,0.25))" }}>{path}</g>
    </svg>
  );
}

// Gleiche 3D-Kugel wie beim Geschlecht, mit einem Symbol aus der Icon-Bibliothek
function GlossOrb({ icon: Icon, c1, c2 }) {
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "block", width: 56, height: 56, borderRadius: "50%", background: `radial-gradient(circle at 35% 28%, ${c1} 0%, ${c2} 100%)`, boxShadow: `0 6px 12px ${c2}55` }}>
      <span style={{ position: "absolute", left: 11, top: 6, width: 34, height: 20, borderRadius: "50%", background: "linear-gradient(to bottom, rgba(255,255,255,0.75), rgba(255,255,255,0))" }} />
      <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,0.25))" }}>
        <Icon size={26} color="#fff" strokeWidth={2.8} />
      </span>
    </span>
  );
}

// Gemeinsamer Bildbereich für Start- und Konto-Bildschirm: Essen und Training,
// fliegen herein und schweben, dazu Lichtflecken und das Logo ohne Hintergrund.
export function WelcomeHero({ bleed = true }) {
  // Essen und Training gemischt, fliegen von den Seiten herein und schweben dann
  const bowls = [
    { src: "/ob/poke.webp", s: 140, x: "-12%", y: "0%", r: "-8deg", d: 0, fx: "-120px" },
    { src: "/ob/dumbbells.webp", s: 150, x: "60%", y: "6%", r: "-14deg", d: 0.12, fx: "120px" },
    { src: "/ob/apple.webp", s: 70, x: "38%", y: "2%", r: "10deg", d: 0.24, fx: "0px" },
    { src: "/ob/kettlebell.webp", s: 100, x: "-8%", y: "44%", r: "6deg", d: 0.36, fx: "-120px" },
    { src: "/ob/salmon.webp", s: 122, x: "72%", y: "40%", r: "10deg", d: 0.48, fx: "120px" },
    { src: "/ob/shake.webp", s: 86, x: "12%", y: "72%", r: "-6deg", d: 0.6, fx: "-120px" },
    { src: "/ob/chicken.webp", s: 128, x: "60%", y: "72%", r: "-6deg", d: 0.72, fx: "120px" },
  ];
  return (
    <>
      <style>{`@keyframes obFly { from { opacity: 0; transform: translate(var(--fx, 0px), 40px) scale(0.7) rotate(var(--r, 0deg)); } to { opacity: 1; transform: rotate(var(--r, 0deg)); } } @keyframes obSway { 0%,100% { transform: translate(0,0) rotate(var(--r, 0deg)); } 33% { transform: translate(5px,-12px) rotate(calc(var(--r, 0deg) + 4deg)); } 66% { transform: translate(-4px,-5px) rotate(calc(var(--r, 0deg) - 3deg)); } } @keyframes obPop { 0% { transform: scale(0.6); opacity: 0; } 60% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } } @media (prefers-reduced-motion: reduce) { [data-hero] img, [data-hero] [data-glow] { animation: none !important; } }`}</style>
      <div data-hero style={{ display: "contents" }}>
        <div style={{ position: "relative", flex: "1 1 auto", minHeight: 280, margin: bleed ? "0 -24px" : 0, overflow: "hidden", WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 10%, #000 84%, transparent 100%)", maskImage: "linear-gradient(to bottom, transparent 0, #000 10%, #000 84%, transparent 100%)" }}>
          {/* Atmosphäre: weiche Lichtflecken in ASFIT-Blau, ziehen langsam */}
          <style>{`@keyframes obDrift { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(14px,-18px) scale(1.12); } } @keyframes obHalo { 0%,100% { opacity: 0.55; transform: translate(-50%,-50%) scale(0.92); } 50% { opacity: 0.9; transform: translate(-50%,-50%) scale(1.08); } } @media (prefers-reduced-motion: reduce) { [data-glow] { animation: none !important; } }`}</style>
          {[
            { c: "rgba(59,130,246,0.30)", w: 320, l: "-30%", t: "-12%", d: 0 },
            { c: "rgba(56,189,248,0.24)", w: 280, l: "55%", t: "18%", d: 2 },
            { c: "rgba(99,102,241,0.16)", w: 300, l: "-10%", t: "62%", d: 4 },
            { c: "rgba(34,197,94,0.12)", w: 240, l: "62%", t: "70%", d: 6 },
          ].map((g, i) => (
            <div key={"g" + i} data-glow aria-hidden="true" style={{ position: "absolute", left: g.l, top: g.t, width: g.w, height: g.w, borderRadius: "50%", background: `radial-gradient(circle, ${g.c} 0%, transparent 70%)`, filter: "blur(8px)", animation: `obDrift 14s ease-in-out ${g.d}s infinite`, pointerEvents: "none" }} />
          ))}
          <div data-glow aria-hidden="true" style={{ position: "absolute", left: "50%", top: "44%", width: 260, height: 260, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(147,197,253,0.35) 45%, transparent 72%)", animation: "obHalo 5s ease-in-out infinite", pointerEvents: "none" }} />
          {bowls.map((b, i) => (
            <img
              key={i}
              src={b.src}
              alt=""
              className="ob-float"
              style={{ position: "absolute", left: b.x, top: b.y, width: b.s, height: "auto", "--r": b.r, "--fx": b.fx, transform: `rotate(${b.r})`, animation: `obFly 0.9s cubic-bezier(0.16,1,0.3,1) ${b.d}s both, obSway ${6 + (b.d * 10) % 3}s ease-in-out ${0.9 + b.d}s infinite`, filter: "drop-shadow(0 14px 22px rgba(15,23,42,0.18))" }}
            />
          ))}
          <div style={{ position: "absolute", left: "50%", top: "44%", transform: "translate(-50%,-50%)" }}>
            <div role="img" aria-label="ASFIT" style={{ width: 150, height: 150, background: "var(--c-gold)", WebkitMaskImage: "url(/intro-figure.png)", maskImage: "url(/intro-figure.png)", WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center", filter: "drop-shadow(0 10px 18px rgba(37,99,235,0.28))", animation: "obPop 0.7s cubic-bezier(0.16,1,0.3,1) both" }} />
          </div>
        </div>
      </div>
    </>
  );
}

function ChoiceCard({ active, onClick, icon: Icon, glyph, img, tint, title, sub, testid }) {
  return (
    <div
      data-ob-choice={testid}
      className="ob-card"
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 20, marginBottom: 12, cursor: "pointer", background: active ? "var(--c-goldSoft)" : "var(--c-surface)", border: `2px solid ${active ? "var(--c-gold)" : "transparent"}`, boxShadow: active ? "none" : "0 1px 2px rgba(15,23,42,0.05)" }}
    >
      {img ? (
        // Echtes, freigestelltes Foto statt Symbol
        <div style={{ width: 56, height: 56, borderRadius: 18, background: tint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "visible" }}>
          <img src={img} alt="" style={{ width: 64, height: 64, objectFit: "contain", filter: "drop-shadow(0 4px 6px rgba(15,23,42,0.22))", transform: active ? "scale(1.12) rotate(-4deg)" : "none", transition: "transform 0.35s cubic-bezier(0.34,1.56,0.64,1)" }} />
        </div>
      ) : (
      <div style={{ width: 56, height: 56, borderRadius: 18, background: tint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#fff", fontSize: 24, fontWeight: 700 }}>
        {Icon ? <Icon size={22} color="#fff" strokeWidth={2.4} /> : glyph}
      </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 16, fontWeight: 700, color: "var(--c-text)" }}>{title}</div>
        {sub && <div style={{ fontFamily: "var(--f-text)", fontSize: 13, color: "var(--c-dim)", marginTop: 2 }}>{sub}</div>}
      </div>
      <div style={{ width: 24, height: 24, borderRadius: "50%", border: `2px solid ${active ? "var(--c-gold)" : "var(--c-border)"}`, background: active ? "var(--c-gold)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        {active && <Check size={14} color="#fff" strokeWidth={3} />}
      </div>
    </div>
  );
}

function CountUp({ to, ms = 1100 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setV(to);
      return undefined;
    }
    const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{v}</>;
}

export function SimpleOnboarding({ lang, onFinish, onLegal, computeKcalGoal, computeMacroTargets }) {
  const T = TXT[String(lang || "en").slice(0, 2)] || TXT.en;
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [goal, setGoal] = useState(null);
  const [sex, setSex] = useState(null);
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear - 28);
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(78);
  const [target, setTarget] = useState(null);
  const [name, setName] = useState("");
  const [calcStage, setCalcStage] = useState(0);
  const id = STEPS[step];
  const tgt = target == null ? weight : target;
  // Gesunder Zielbereich: BMI 17,5 bis 35 für die angegebene Grösse
  const hM = height / 100;
  const tgtMin = Math.round(17.5 * hM * hM);
  const tgtMax = Math.round(35 * hM * hM);
  // Abnehmen: nicht unter die Untergrenze; Zunehmen: nicht über die Obergrenze (Zwischenziele beim Abnehmen bleiben erlaubt)
  const outOfRange = (goal === "cut" && tgt < tgtMin) || ((goal === "gain" || goal === "bulk") && tgt > tgtMax);
  // Zieldatum aus einem gesunden Tempo: 0,5 kg/Woche abnehmen, 0,25 kg/Woche zunehmen (mindestens 4 Wochen)
  const targetDate = useMemo(() => {
    const diff = Math.abs(tgt - weight);
    const weeks = diff > 0 ? Math.max(4, Math.ceil(diff / (goal === "cut" ? 0.5 : 0.25))) : 12;
    return new Date(Date.now() + weeks * 7 * 86400000).toISOString().slice(0, 10);
  }, [tgt, weight, goal]);
  const age = thisYear - year;
  const tooYoung = age < 16;
  const badTarget = (goal === "cut" && tgt >= weight) || ((goal === "gain" || goal === "bulk") && tgt < weight) || outOfRange;

  const go = (n) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
  };
  const next = () => go(Math.min(STEPS.length - 1, step + 1));
  const back = () => go(Math.max(0, step - 1));
  // Auswahl-Fragen gehen nach dem Tippen von selbst weiter (wie bei Yazio)
  const pickLock = useRef(false);
  const pick = (setter, v) => {
    setter(v);
    if (pickLock.current) return;
    pickLock.current = true;
    setTimeout(() => {
      pickLock.current = false;
      setDir(1);
      setStep((s) => Math.min(STEPS.length - 1, s + 1));
    }, 260);
  };

  // Startwerte je nach Antwort, damit das Drehrad gleich nah am Ziel steht
  useEffect(() => {
    if (id === "height" && sex) setHeight((h) => (h === 175 ? (sex === "female" ? 165 : sex === "male" ? 180 : 172) : h));
    if (id === "weight" && sex) setWeight((w) => (w === 78 ? (sex === "female" ? 65 : sex === "male" ? 82 : 75) : w));
    if (id === "target" && target == null) setTarget(goal === "cut" ? weight - 5 : goal === "gain" || goal === "bulk" ? weight + 4 : weight);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Plan wird erstellt": drei Häkchen nacheinander, dann der fertige Plan
  useEffect(() => {
    if (id !== "calc") return undefined;
    setCalcStage(0);
    const ts = [600, 1250, 1900].map((ms, i) => setTimeout(() => setCalcStage(i + 1), ms));
    const done = setTimeout(() => go(STEPS.indexOf("plan")), 2500);
    return () => {
      ts.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const kcal = useMemo(
    () => computeKcalGoal({ gender: sex || "diverse", age, height, weight, target: tgt, goal: goal || "maintain", targetDate }),
    [sex, age, height, weight, tgt, goal, targetDate, computeKcalGoal]
  );
  const macros = useMemo(() => computeMacroTargets(kcal), [kcal, computeMacroTargets]);

  const finish = () =>
    onFinish({
      name: name.trim(),
      gender: sex || "diverse",
      weight,
      height,
      target: tgt,
      goal: goal || "maintain",
      birth: { d: "1", m: "1", y: String(year) },
      age,
      targetDate,
      reason: null,
      moreGoals: [],
      experience: null,
      kcalGoal: kcal,
      macroTargets: macros,
      vision3Months: "",
      visionWhy: "",
      stepsGoal: 10000,
    });

  const qIdx = QUESTION_STEPS.indexOf(id);
  const showTop = qIdx >= 0;
  const canNext = !(id === "year" && tooYoung) && !(id === "target" && badTarget);
  const footerCta = ["year", "height", "weight", "target", "name"].includes(id);

  const Title = ({ children, sub }) => (
    <div style={{ marginBottom: 22 }}>
      <h2 style={{ fontFamily: "var(--f-display)", fontSize: 27, lineHeight: 1.15, fontWeight: 800, letterSpacing: "-0.02em", color: "var(--c-text)", margin: 0 }}>{children}</h2>
      {sub && <p style={{ fontFamily: "var(--f-text)", fontSize: 15, color: "var(--c-dim)", margin: "8px 0 0", lineHeight: 1.45 }}>{sub}</p>}
    </div>
  );

  const legalLine = () => {
    const parts = T.legal.split(/(\{terms\}|\{privacy\})/);
    return parts.map((p, i) =>
      p === "{terms}" ? (
        <span key={i} data-ob-terms onClick={() => onLegal("terms")} style={{ color: "var(--c-gold)", fontWeight: 600, cursor: "pointer" }}>{T.terms}</span>
      ) : p === "{privacy}" ? (
        <span key={i} data-ob-privacy onClick={() => onLegal("privacy")} style={{ color: "var(--c-gold)", fontWeight: 600, cursor: "pointer" }}>{T.privacy}</span>
      ) : (
        <span key={i}>{p}</span>
      )
    );
  };

  const fmtDate = (iso) => {
    try {
      return new Date(iso).toLocaleDateString(lang === "de" ? "de-CH" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
    } catch {
      return iso;
    }
  };

  let body = null;
  if (id === "welcome") {
    body = (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <WelcomeHero />
        <div className="ob-in" style={{ padding: "0 4px" }}>
          <h1 style={{ fontFamily: "var(--f-display)", fontSize: 38, lineHeight: 1.05, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--c-text)", margin: 0, whiteSpace: "pre-line" }}>{T.welcomeTitle}</h1>
          <p style={{ fontFamily: "var(--f-text)", fontSize: 16, color: "var(--c-dim)", margin: "12px 0 0", lineHeight: 1.45 }}>{T.welcomeSub}</p>
        </div>
      </div>
    );
  } else if (id === "goal") {
    body = (
      <>
        <Title sub={T.goalSub}>{T.goalTitle}</Title>
        <ChoiceCard testid="cut" active={goal === "cut"} onClick={() => pick(setGoal, "cut")} glyph={<GlossOrb icon={TrendingDown} c1="#FFB088" c2="#F4511E" />} tint="transparent" title={T.gCut} sub={T.gCutSub} />
        <ChoiceCard testid="maintain" active={goal === "maintain"} onClick={() => pick(setGoal, "maintain")} glyph={<GlossOrb icon={Equal} c1="#6EE7B7" c2="#059669" />} tint="transparent" title={T.gMaintain} sub={T.gMaintainSub} />
        <ChoiceCard testid="gain" active={goal === "gain"} onClick={() => pick(setGoal, "gain")} glyph={<GlossOrb icon={TrendingUp} c1="#FDE68A" c2="#F59E0B" />} tint="transparent" title={T.gGain} sub={T.gGainSub} />
        <ChoiceCard testid="bulk" active={goal === "bulk"} onClick={() => pick(setGoal, "bulk")} glyph={<GlossOrb icon={Dumbbell} c1="#7DB8FF" c2="#2563EB" />} tint="transparent" title={T.gBulk} sub={T.gBulkSub} />
      </>
    );
  } else if (id === "sex") {
    body = (
      <>
        <Title sub={T.sexSub}>{T.sexTitle}</Title>
        <ChoiceCard testid="female" active={sex === "female"} onClick={() => pick(setSex, "female")} glyph={<GlossSymbol sym="♀" c1="#F9A8D4" c2="#E11D74" />} tint="transparent" title={T.female} />
        <ChoiceCard testid="male" active={sex === "male"} onClick={() => pick(setSex, "male")} glyph={<GlossSymbol sym="♂" c1="#7DB8FF" c2="#2563EB" />} tint="transparent" title={T.male} />
        <ChoiceCard testid="diverse" active={sex === "diverse"} onClick={() => pick(setSex, "diverse")} glyph={<GlossSymbol sym="⚥" c1="#C4CCD8" c2="#64748B" />} tint="transparent" title={T.diverse} />
      </>
    );
  } else if (id === "year") {
    body = (
      <>
        <Title sub={T.yearSub}>{T.yearTitle}</Title>
        <Wheel testid="year" values={range(thisYear - 90, thisYear - 10)} value={year} onChange={setYear} />
        {tooYoung && <div data-ob-too-young style={{ textAlign: "center", fontFamily: "var(--f-text)", fontSize: 14, color: "var(--c-coral)", marginTop: 14 }}>{T.tooYoung}</div>}
      </>
    );
  } else if (id === "height") {
    body = (
      <>
        <Title>{T.heightTitle}</Title>
        <Wheel testid="height" values={range(120, 230)} value={height} onChange={setHeight} unit="cm" />
      </>
    );
  } else if (id === "weight") {
    body = (
      <>
        <Title sub={T.weightSub}>{T.weightTitle}</Title>
        <Wheel testid="weight" values={range(35, 250)} value={weight} onChange={setWeight} unit="kg" />
      </>
    );
  } else if (id === "target") {
    const d = Math.abs(tgt - weight);
    const label = tgt < weight ? T.targetLose.replace("{d}", d) : tgt > weight ? T.targetGain.replace("{d}", d) : T.targetSame;
    body = (
      <>
        <Title>{T.targetTitle}</Title>
        <Wheel testid="target" values={range(35, 250)} value={tgt} onChange={setTarget} unit="kg" />
        <div style={{ textAlign: "center", marginTop: 16 }}>
          {badTarget ? (
            <div data-ob-target-bad style={{ fontFamily: "var(--f-text)", fontSize: 14, color: "var(--c-coral)", lineHeight: 1.45 }}>{outOfRange ? (goal === "cut" ? T.targetBadLow.replace("{min}", tgtMin) : T.targetBadHigh.replace("{max}", tgtMax)) : goal === "cut" ? T.targetBadCut : T.targetBadGain}</div>
          ) : (
            <span style={{ display: "inline-block", padding: "8px 14px", borderRadius: 999, background: "var(--c-goldSoft)", color: "var(--c-gold)", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14 }}>{label}</span>
          )}
        </div>
      </>
    );
  } else if (id === "name") {
    body = (
      <>
        <Title sub={T.nameSub}>{T.nameTitle}</Title>
        <input
          data-ob-name
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 30))}
          placeholder={T.namePh}
          autoComplete="given-name"
          style={{ width: "100%", boxSizing: "border-box", padding: "18px 18px", borderRadius: 18, border: "2px solid var(--c-border)", background: "var(--c-surface)", color: "var(--c-text)", fontFamily: "var(--f-display)", fontSize: 18, fontWeight: 600, outline: "none" }}
        />
      </>
    );
  } else if (id === "calc") {
    const items = [T.calc1, T.calc2, T.calc3];
    body = (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center" }}>
        <div style={{ position: "relative", width: 120, height: 120, marginBottom: 30 }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "8px solid var(--c-goldSoft)" }} />
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "8px solid transparent", borderTopColor: "var(--c-gold)", animation: "obSpin 0.9s linear infinite" }} />
          <img src="/icon-192.png" alt="" style={{ position: "absolute", inset: 26, width: 68, height: 68, borderRadius: 20 }} />
        </div>
        <h2 style={{ fontFamily: "var(--f-display)", fontSize: 24, fontWeight: 800, color: "var(--c-text)", margin: "0 0 22px" }}>{T.calcTitle}</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
          {items.map((it, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--f-text)", fontSize: 15, color: calcStage > i ? "var(--c-text)" : "var(--c-dim)", transition: "color 0.3s" }}>
              <div style={{ width: 22, height: 22, borderRadius: "50%", background: calcStage > i ? "var(--c-gold)" : "var(--c-raised)", display: "flex", alignItems: "center", justifyContent: "center", transition: "background 0.3s" }}>
                {calcStage > i && <Check size={13} color="#fff" strokeWidth={3} style={{ animation: "obPop 0.35s both" }} />}
              </div>
              {it}
            </div>
          ))}
        </div>
      </div>
    );
  } else if (id === "plan") {
    const m = [
      { k: T.carbs, v: macros.carbs, c: "#F59E0B", icon: Wheat },
      { k: T.protein, v: macros.protein, c: "#EF4444", icon: Beef },
      { k: T.fat, v: macros.fat, c: "#8B5CF6", icon: Droplet },
    ];
    const showReach = (goal === "cut" || goal === "gain" || goal === "bulk") && tgt !== weight && !badTarget;
    body = (
      <div style={{ textAlign: "center" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--c-gold)", margin: "4px auto 18px", display: "flex", alignItems: "center", justifyContent: "center", animation: "obPop 0.6s cubic-bezier(0.16,1,0.3,1) both", boxShadow: "0 12px 30px rgba(37,99,235,0.35)" }}>
          <Check size={32} color="#fff" strokeWidth={3} />
        </div>
        <h2 style={{ fontFamily: "var(--f-display)", fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", color: "var(--c-text)", margin: 0, overflowWrap: "anywhere", wordBreak: "break-word" }}>
          {T.planTitle}
          {name.trim() ? `, ${name.trim()}` : ""}
        </h2>
        <div style={{ margin: "22px 0 0", padding: "22px 18px", borderRadius: 24, background: "var(--c-surface)", boxShadow: "0 1px 2px rgba(15,23,42,0.05)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "var(--f-text)", fontSize: 14, color: "var(--c-dim)" }}>
            <Flame size={16} color="#F4511E" /> {T.planSub}
          </div>
          <div data-ob-kcal style={{ fontFamily: "var(--f-display)", fontVariantNumeric: "tabular-nums", fontSize: 56, fontWeight: 800, letterSpacing: "-0.03em", color: "var(--c-text)", lineHeight: 1.1, marginTop: 6 }}>
            <CountUp to={kcal} />
          </div>
          <div style={{ fontFamily: "var(--f-text)", fontSize: 14, color: "var(--c-dim)" }}>{T.perDay}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 20 }}>
            {m.map(({ k, v, c, icon: Icon }) => (
              <div key={k} style={{ padding: "12px 6px", borderRadius: 16, background: "var(--c-raised)" }}>
                <Icon size={18} color={c} />
                <div style={{ fontFamily: "var(--f-display)", fontWeight: 800, fontSize: 18, color: "var(--c-text)", marginTop: 4 }}>{v} g</div>
                <div style={{ fontFamily: "var(--f-text)", fontSize: 12, color: "var(--c-dim)", marginTop: 1 }}>{k}</div>
              </div>
            ))}
          </div>
        </div>
        {showReach && (
          <div style={{ marginTop: 14, display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 999, background: "var(--c-goldSoft)", color: "var(--c-gold)", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 14 }}>
            {T.reach.replace("{w}", tgt).replace("{date}", fmtDate(targetDate))}
          </div>
        )}
      </div>
    );
  }

  const ctaLabel = id === "welcome" ? T.start : id === "plan" ? T.finish : T.next;
  const showCta = id === "welcome" || footerCta || id === "plan";

  return (
    <div data-ob2 data-ob-step={id} style={{ "--c-bg": "#F5F7FA", "--c-surface": "#FFFFFF", "--c-raised": "#EDF0F4", "--c-border": "#DFE3E9", "--c-text": "#12161C", "--c-dim": "#67707C", "--c-goldSoft": "color-mix(in srgb, var(--c-gold) 13%, #FFFFFF)", colorScheme: "light", position: "relative", display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", background: "radial-gradient(120% 60% at 50% -10%, var(--c-goldSoft), transparent 60%), var(--c-bg)" }}>
      <style>{CSS}</style>
      {DECO[id] && (
        <img
          key={"deco-" + id}
          src={DECO[id].src}
          alt=""
          aria-hidden="true"
          className="ob-float"
          style={{ position: "absolute", right: DECO[id].right, bottom: DECO[id].bottom, width: DECO[id].s, height: DECO[id].s, objectFit: "contain", pointerEvents: "none", "--r": DECO[id].r, transform: `rotate(${DECO[id].r})`, animation: "obFloat 7s ease-in-out infinite, obIn 0.6s cubic-bezier(0.16,1,0.3,1) both", filter: "drop-shadow(0 14px 22px rgba(15,23,42,0.16))" }}
        />
      )}
      <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 12, padding: "14px 20px 0", minHeight: 44, visibility: showTop ? "visible" : "hidden" }}>
        <div data-ob-back onClick={back} style={{ width: 36, height: 36, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "var(--c-surface)", flexShrink: 0 }}>
          <ChevronLeft size={20} color="var(--c-text)" />
        </div>
        <div style={{ flex: 1, height: 8, borderRadius: 999, background: "var(--c-raised)", overflow: "hidden" }}>
          <div data-ob-progress style={{ height: "100%", width: `${((qIdx + 1) / QUESTION_STEPS.length) * 100}%`, borderRadius: 999, background: "var(--c-gold)", transition: "width 0.45s cubic-bezier(0.16,1,0.3,1)" }} />
        </div>
      </div>
      <div key={id} className={dir > 0 ? "ob-in" : "ob-in-back"} style={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", padding: id === "welcome" ? "0 24px" : "26px 24px 8px", display: "flex", flexDirection: "column" }}>
        <div style={{ flex: id === "welcome" || id === "calc" ? 1 : "0 0 auto", display: "flex", flexDirection: "column" }}>{body}</div>
      </div>
      {showCta && (
        <div style={{ position: "relative", zIndex: 2, padding: "12px 24px 26px" }}>
          {id === "welcome" && (
            <p data-ob-legal style={{ fontFamily: "var(--f-text)", fontSize: 12, color: "var(--c-dim)", margin: "0 0 14px", lineHeight: 1.5 }}>
              {legalLine()} {T.medical}
            </p>
          )}
          <button
            data-ob-cta={id}
            className="ob-cta"
            disabled={!canNext}
            onClick={() => (id === "plan" ? finish() : next())}
            style={{ width: "100%", border: "none", borderRadius: 999, padding: "17px 20px", background: canNext ? "var(--c-gold)" : "var(--c-raised)", color: canNext ? "#fff" : "var(--c-dim)", fontFamily: "var(--f-display)", fontSize: 17, fontWeight: 800, cursor: canNext ? "pointer" : "default", boxShadow: canNext ? "0 10px 24px rgba(37,99,235,0.28)" : "none" }}
          >
            {ctaLabel}
          </button>
          {id === "name" && (
            <div data-ob-skip onClick={() => { setName(""); next(); }} style={{ textAlign: "center", marginTop: 14, fontFamily: "var(--f-display)", fontSize: 14, fontWeight: 600, color: "var(--c-dim)", cursor: "pointer" }}>
              {T.skip}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
