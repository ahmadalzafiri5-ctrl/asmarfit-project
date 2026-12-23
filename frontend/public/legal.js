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
    var mode = JSON.parse(localStorage.getItem("asfit.appearance") || '"system"');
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
    var h = location.hash === "#en" ? "#en" : "#de";
    var as = document.querySelectorAll("a[href=\"#de\"], a[href=\"#en\"]");
    for (var i = 0; i < as.length; i++) as[i].classList.toggle("accent", as[i].getAttribute("href") === h);
  }
  window.addEventListener("hashchange", mark);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark); else mark();
})();
