import { SETTINGS_KEY } from "./constants.js";

export function getEffectiveTheme(theme = "dark") {
  return theme === "light" ? "light" : "dark";
}

export function applyThemeToggle(theme = "dark", buttonEl) {
  const effective = getEffectiveTheme(theme);
  document.documentElement.dataset.theme = effective;
  if (buttonEl) {
    buttonEl.textContent = effective === "dark" ? "☀ Light" : "☾ Dark";
    buttonEl.title = effective === "dark" ? "Switch to Light mode" : "Switch to Dark mode";
  }
  return effective;
}

export async function saveSettingsPatch(patch) {
  const data = await chrome.storage.local.get([SETTINGS_KEY]);
  const next = { ...(data[SETTINGS_KEY] || {}), ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

export async function saveThemeSetting(theme) {
  const safeTheme = getEffectiveTheme(theme);
  await saveSettingsPatch({ theme: safeTheme });
  return safeTheme;
}

export function isLightHex(hex = "") {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}
