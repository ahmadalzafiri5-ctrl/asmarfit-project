import "@fontsource/nunito/latin-900.css";
import "@fontsource/nunito/latin-500.css";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-800.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { installNetGuard, OfflineBanner } from "./netGuard.jsx";
installNetGuard();
import App from "./App.jsx";
// fonts come with the app (no request to Google, and they work offline in the Android app)
import "@fontsource/sora/latin-500.css";
import "@fontsource/sora/latin-600.css";
import "@fontsource/sora/latin-700.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";

// iPhones mit deutscher/Schweizer Region tippen "78,5" — Kommazahlen-Felder bekommen immer einen Punkt,
// damit Number()/parseFloat() in der App die Zahl verstehen. Der native Setter umgeht Reacts Wert-Tracker,
// so dass React die Änderung trotzdem als onChange mit dem Punkt-Wert meldet.
const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
window.addEventListener(
  "input",
  (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || el.inputMode !== "decimal" || !el.value.includes(",")) return;
    const pos = el.selectionStart;
    nativeValueSetter.call(el, el.value.replace(/,/g, "."));
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      /* nicht jedes Feld kennt eine Auswahl */
    }
  },
  true
);

// Auffangschirm: Ein unerwarteter Fehler zeigt sonst nur einen weissen Bildschirm.
// Die Daten liegen im Gerätespeicher und bleiben erhalten; "Reload" startet die App neu.
class CrashGuard extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    try {
      console.error("ASFIT crash:", error);
    } catch {
      /* nichts */
    }
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const de = String((navigator.language || "en")).toLowerCase().startsWith("de") && localStorage.getItem("asfit.lang") === '"de"';
    return (
      <div style={{ minHeight: "100vh", background: "#0D1220", color: "#F2F5FA", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 28, textAlign: "center", fontFamily: "var(--f-text)" }}>
        <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 700, marginBottom: 10 }}>{de ? "Da ist etwas schiefgelaufen" : "Something went wrong"}</div>
        <div style={{ fontSize: 14.5, color: "#8A96B2", lineHeight: 1.5, maxWidth: 320, marginBottom: 22 }}>
          {de ? "Deine Daten sind sicher gespeichert. Lade die App neu, um weiterzumachen." : "Your data is safely stored. Reload the app to continue."}
        </div>
        <button onClick={() => window.location.reload()} style={{ background: "#E8463E", color: "#fff", border: "none", borderRadius: 14, padding: "14px 28px", fontFamily: "var(--f-display)", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
          {de ? "Neu laden" : "Reload"}
        </button>
      </div>
    );
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <CrashGuard>
      <OfflineBanner />
      <App />
    </CrashGuard>
  </React.StrictMode>
);
