// Übernimmt das in der App gewählte Farb-Theme (Gender + Hell/Dunkel) auf die
// Rechtsseiten. Gleiche Origin wie die App -> gleiche localStorage-Keys.
// Palette = Kopie aus App.jsx (THEMES); gifFilter wird hier nicht gebraucht.
(function () {
  // Seit 23.12.2026 nur noch ASFIT-Blau (keine Geschlechter-Farben mehr), passend zur App
  var THEMES = {
    light: { bg: "#F5F6F8", surface: "#FFFFFF", raised: "#EEF1F4", border: "#E3E6EB", text: "#14171C", dim: "#5F6773", gold: "#1F6FE0", goldSoft: "rgba(37,133,255,0.12)", coral: "#D9534F" },
    dark: { bg: "#0E1013", surface: "#181B20", raised: "#22262C", border: "#2A2F36", text: "#F2F4F7", dim: "#9AA3AE", gold: "#3D95FF", goldSoft: "rgba(61,149,255,0.16)", coral: "#F0806A" },
  };
  try {
    // ?theme=light|dark aus der App (z.B. im hellen Onboarding) hat Vorrang vor der gespeicherten Wahl
    var qTheme = (location.search.match(/[?&]theme=(light|dark)/) || [])[1];
    var mode = qTheme || JSON.parse(localStorage.getItem("asfit.appearance") || '"dark"');
    var dark = mode === "dark" || (mode === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    var t = THEMES[dark ? "dark" : "light"];
    var r = document.documentElement;
    Object.keys(t).forEach(function (k) { r.style.setProperty("--c-" + k, t[k]); });
    r.style.colorScheme = dark ? "dark" : "light";
  } catch (e) { /* ohne gespeichertes Theme bleiben die CSS-Defaults aktiv */ }
})();
// Sprach-Knopf oben: den aktiven (Deutsch/English) hervorheben, je nach #de / #en
(function () {
  function mark() {
    var h = location.hash === "#en" || location.hash === "#de" ? location.hash : /^de/i.test(navigator.language || "") ? "#de" : "#en"; // ohne Angabe: Browsersprache
    var as = document.querySelectorAll("a[href=\"#de\"], a[href=\"#en\"]");
    for (var i = 0; i < as.length; i++) as[i].classList.toggle("accent", as[i].getAttribute("href") === h);
    // Nur die gewählte Sprache zeigen (kein deutscher Text über der englischen Fassung) und oben beginnen
    var de = document.getElementById("de"), en = document.getElementById("en");
    if (de && en) {
      // Grosser Titel oben nur in der gewählten Sprache
      var heroH = document.querySelector(".hero h1"), cardH = (h === "#en" ? en : de).querySelector("h1");
      if (heroH && cardH) heroH.textContent = cardH.textContent;
      de.style.display = h === "#en" ? "none" : "";
      en.style.display = h === "#en" ? "" : "none";
      window.scrollTo(0, 0);
      [60, 300, 800].forEach(function (ms) { setTimeout(function () { window.scrollTo(0, 0); }, ms); }); // der Browser springt sonst nachträglich zum Anker
    }
  }
  window.addEventListener("hashchange", mark);
  window.addEventListener("load", mark);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark); else mark();
})();

// In der App laufen die Rechtstexte in einem iframe mit eigenem Zurück-Knopf:
// Der Link "← ASFIT" würde dort die ganze App neu laden, also ausblenden.
try {
  if (window.self !== window.top) {
    const hideTop = () => document.querySelectorAll('a[target="_top"]').forEach((a) => { a.style.display = "none"; });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hideTop); else hideTop();
  }
} catch (e) { /* fremder Rahmen: nichts tun */ }
