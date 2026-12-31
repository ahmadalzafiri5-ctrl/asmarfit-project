// Schutz bei schlechtem Netz (Hotel-WLAN, 3G, Wechsel WLAN -> Mobilfunk):
// 1) Jede Anfrage an unseren Server hat eine Zeitgrenze. Statt endlos zu laden, kommt nach
//    30 s (KI: 120 s) ein normaler Netzwerkfehler, den die Bildschirme schon als Fehler anzeigen.
// 2) Schickt ein Hotel- oder Flughafen-WLAN statt unserer Antwort eine Anmeldeseite (HTML),
//    wird daraus eine saubere Fehlerantwort (502 JSON) statt eines JSON-Lesefehlers.
// 3) OfflineBanner zeigt oben einen Hinweis, solange das Handy kein Netz hat.
import React from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";
const SLOW = /\/api\/(ai|assistant|recipe|potential|mealplan|food\/photo|report)/i;

export function installNetGuard() {
  if (typeof window === "undefined" || !window.fetch || window.fetch.__asfitGuard) return;
  const orig = window.fetch.bind(window);
  const guarded = async (input, init = {}) => {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    if (!url.startsWith(API_BASE)) return orig(input, init);
    const ms = SLOW.test(url) ? 120000 : 30000;
    const ctl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctl.abort(new TypeError("Network request timed out")); }, ms); // Grund = Netzwerkfehler, auch wenn erst res.json() abbricht
    const outer = init && init.signal;
    if (outer) {
      if (outer.aborted) ctl.abort();
      else outer.addEventListener("abort", () => ctl.abort(), { once: true });
    }
    try {
      const res = await orig(input, { ...init, signal: ctl.signal });
      const type = res.headers.get("content-type") || "";
      if (type.includes("text/html")) {
        clearTimeout(timer);
        return new Response(JSON.stringify({ error: "bad_network" }), { status: 502, headers: { "Content-Type": "application/json" } });
      }
      // Die Zeitgrenze läuft weiter, bis die ganze Antwort gelesen ist: hängt der Inhalt nach den
      // ersten Daten (langsames Netz), bricht res.json() ab statt endlos zu warten. Danach ist der Abbruch wirkungslos.
      return res;
    } catch (e) {
      clearTimeout(timer);
      // Eigene Zeitgrenze: wie ein Netzwerkfehler melden. Ein Abbruch durch den Aufrufer bleibt ein AbortError.
      if (timedOut && !(outer && outer.aborted)) throw new TypeError("Network request timed out");
      throw e;
    }
  };
  guarded.__asfitGuard = true;
  window.fetch = guarded;
}

export function OfflineBanner() {
  const [offline, setOffline] = React.useState(typeof navigator !== "undefined" && navigator.onLine === false);
  React.useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  if (!offline) return null;
  return (
    <div
      data-offline-banner
      role="status"
      style={{
        position: "fixed", zIndex: 9999, left: "50%", transform: "translateX(-50%)",
        top: "calc(env(safe-area-inset-top, 0px) + 8px)", maxWidth: "calc(100% - 24px)",
        background: "#16181D", color: "#fff", borderRadius: 999, padding: "8px 16px",
        fontFamily: "var(--f-text, system-ui)", fontSize: 12.5, fontWeight: 600, textAlign: "center",
        boxShadow: "0 6px 20px rgba(20,30,50,0.25)", pointerEvents: "none",
      }}
    >
      No internet connection. Your entries are saved on this phone.
    </div>
  );
}
