export function getEffectiveTheme(theme = "system") {
  if (theme === "light" || theme === "dark") return theme;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyThemeToggle(theme = "system", buttonEl) {
  const effective = getEffectiveTheme(theme);
  document.documentElement.dataset.theme = effective;
  if (buttonEl) {
    buttonEl.textContent = effective === "dark" ? "☀ Light" : "☾ Dark";
    buttonEl.title = effective === "dark" ? "Switch to Light mode" : "Switch to Dark mode";
  }
  return effective;
}

export function isLightHex(hex = "") {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}
