import {
  BG_PRESETS,
  DEFAULT_NEWTAB_PREFS,
  NEWTAB_PREFS_KEY,
  WIDGET_LABELS
} from "../../../shared/constants.js";
import { isLightHex } from "../../../shared/theme.js";

const $ = id => document.getElementById(id);

const WIDGET_MAP = {
  stats: "widgetStats",
  openTabs: "widgetOpenTabs",
  fastOpen: "widgetFastOpen",
  mostUsed: "widgetMostUsed",
  bookmarks: "widgetBookmarks",
  notes: "widgetNotes"
};

export function createCustomizeFeature({ showToast }) {
  let prefs = structuredClone(DEFAULT_NEWTAB_PREFS);

  function apply() {
    const root = document.documentElement;
    let contrast = "dark";
    if (prefs.customColor) {
      root.style.setProperty("--bg-css", prefs.customColor);
      contrast = isLightHex(prefs.customColor) ? "light" : "dark";
      root.dataset.contrast = contrast;
      $("customBgColor").value = prefs.customColor;
    } else {
      const preset = BG_PRESETS.find(p => p.id === prefs.bgId) || BG_PRESETS[0];
      root.style.setProperty("--bg-css", preset.css);
      contrast = preset.contrast;
      root.dataset.contrast = contrast;
    }

    const themeBtn = $("wsThemeBtn");
    if (themeBtn) {
      themeBtn.textContent = contrast === "dark" ? "☀ Light" : "☾ Dark";
      themeBtn.title = contrast === "dark" ? "Switch to Light background" : "Switch to Dark background";
    }

    document.body.classList.toggle("has-grid", Boolean(prefs.showGrid));
    $("gridToggle").checked = Boolean(prefs.showGrid);

    for (const [key, elementId] of Object.entries(WIDGET_MAP)) {
      $(elementId).hidden = !prefs.widgets[key];
    }

    for (const swatch of document.querySelectorAll(".bg-swatch")) {
      swatch.classList.toggle("active", !prefs.customColor && swatch.dataset.bg === prefs.bgId);
    }
  }

  async function save() {
    await chrome.storage.local.set({ [NEWTAB_PREFS_KEY]: prefs });
    apply();
  }

  function buildControls() {
    const presetBox = $("bgPresets");
    presetBox.replaceChildren();
    for (const preset of BG_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bg-swatch";
      btn.dataset.bg = preset.id;
      btn.title = preset.name;
      btn.style.background = preset.css;
      btn.addEventListener("click", () => {
        prefs.bgId = preset.id;
        if (preset.contrast === "dark") prefs.lastDarkBgId = preset.id;
        prefs.customColor = "";
        save();
      });
      presetBox.append(btn);
    }

    const toggles = $("widgetToggles");
    toggles.replaceChildren();
    for (const [key, labelText] of Object.entries(WIDGET_LABELS)) {
      const row = document.createElement("label");
      row.className = "toggle-row";
      const span = document.createElement("span");
      span.textContent = labelText;
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = Boolean(prefs.widgets[key]);
      input.addEventListener("change", () => {
        prefs.widgets[key] = input.checked;
        save();
      });
      row.append(span, input);
      toggles.append(row);
    }
  }

  function toggleDrawer(open) {
    $("customizeDrawer").hidden = !open;
    $("drawerBackdrop").hidden = !open;
  }

  function hydrate(storedPrefs) {
    if (storedPrefs) {
      prefs = {
        ...DEFAULT_NEWTAB_PREFS,
        ...storedPrefs,
        widgets: { ...DEFAULT_NEWTAB_PREFS.widgets, ...(storedPrefs.widgets || {}) }
      };
    }
    buildControls();
    apply();
  }

  $("wsThemeBtn").addEventListener("click", () => {
    const isDark = document.documentElement.dataset.contrast !== "light";
    prefs.customColor = "";
    if (isDark) {
      const currentPreset = BG_PRESETS.find(p => p.id === prefs.bgId);
      if (currentPreset && currentPreset.contrast === "dark") prefs.lastDarkBgId = currentPreset.id;
      prefs.bgId = "paper";
    } else {
      prefs.bgId = prefs.lastDarkBgId || "obsidian";
    }
    save();
  });

  $("customizeBtn").addEventListener("click", () => toggleDrawer(true));
  $("closeDrawerBtn").addEventListener("click", () => toggleDrawer(false));
  $("drawerBackdrop").addEventListener("click", () => toggleDrawer(false));

  $("applyCustomBgBtn").addEventListener("click", () => {
    prefs.customColor = $("customBgColor").value;
    save();
    showToast("Custom background applied.");
  });

  $("gridToggle").addEventListener("change", () => {
    prefs.showGrid = $("gridToggle").checked;
    save();
  });

  return { hydrate, toggleDrawer };
}
