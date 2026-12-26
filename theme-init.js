// Applies the saved theme, or the dark default, before the first paint so a new viewer never sees a light flash.
// Kept as an external same-origin file (no inline script) so a strict Content-Security-Policy stays possible.
// Mirrors src/hooks/useTheme.ts; it reads one non-personal localStorage key and makes no network request.
(function () {
  var pref = "dark";
  try {
    var saved = localStorage.getItem("ioe-theme-preference");
    if (saved === "light" || saved === "dark" || saved === "system") pref = saved;
  } catch {
    /* storage blocked: keep the default */
  }
  var dark = pref === "dark" || (pref === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
})();
