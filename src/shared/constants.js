export const STORAGE_KEY = "tabCounterHistory";
export const SETTINGS_KEY = "tabCounterSettings";
export const UNDO_KEY = "tabCounterUndo";
export const NEWTAB_PREFS_KEY = "tabCounterNewTabPrefs";
export const FAST_URLS_KEY = "tabCounterFastUrls";
export const NOTES_KEY = "tabCounterQuickNote";
export const SNIPPETS_KEY = "tabCounterSnippets";

export const PIN_COLORS = [
  "#6e56cf",
  "#0070f3",
  "#10b981",
  "#f48024",
  "#e11d48",
  "#0ea5e9",
  "#8b5cf6"
];

export const BG_PRESETS = [
  {
    id: "obsidian",
    name: "Obsidian Glow",
    css: "radial-gradient(circle at 12% 10%, #24214d 0%, #0f111a 55%, #0b0c12 100%)",
    contrast: "dark"
  },
  {
    id: "indigo",
    name: "Deep Indigo",
    css: "linear-gradient(135deg, #1b1d45 0%, #281f4d 50%, #111328 100%)",
    contrast: "dark"
  },
  {
    id: "ocean",
    name: "Ocean Slate",
    css: "linear-gradient(135deg, #0d2336 0%, #12364a 52%, #091521 100%)",
    contrast: "dark"
  },
  {
    id: "emerald",
    name: "Emerald Dusk",
    css: "linear-gradient(135deg, #0c2620 0%, #133b31 55%, #091714 100%)",
    contrast: "dark"
  },
  {
    id: "sunset",
    name: "Warm Sunset",
    css: "linear-gradient(135deg, #3a1829 0%, #4d2230 50%, #1a101b 100%)",
    contrast: "dark"
  },
  {
    id: "plum",
    name: "Plum Noir",
    css: "linear-gradient(135deg, #241332 0%, #341b45 55%, #120c1b 100%)",
    contrast: "dark"
  },
  {
    id: "paper",
    name: "Soft Paper",
    css: "linear-gradient(135deg, #f3f5fc 0%, #e9edf8 55%, #f7f4fb 100%)",
    contrast: "light"
  },
  {
    id: "mint",
    name: "Mist Mint",
    css: "linear-gradient(135deg, #eefaf6 0%, #e6f1fb 60%, #f4f7fc 100%)",
    contrast: "light"
  }
];

export const DEFAULT_POPUP_SECTIONS = {
  trend: false,
  sessions: false,
  threshold: false
};

export const DEFAULT_NEWTAB_PREFS = {
  bgId: "obsidian",
  lastDarkBgId: "obsidian",
  customColor: "",
  showGrid: true,
  fastOpenFullWidth: true,
  fastOpenView: "icon",
  fastOpenCustomCss: "",
  widgets: {
    stats: true,
    openTabs: true,
    fastOpen: true,
    mostUsed: true,
    bookmarks: true,
    notes: true
  }
};

export const FAST_OPEN_CSS_PRESETS = [
  {
    id: "default",
    name: "Default",
    css: ""
  },
  {
    id: "glass-dock",
    name: "Glass Dock",
    css: `#widgetFastOpen {
  --fo-icon-size: 60px;
  --fo-icon-img-size: 38px;
  --fo-icon-radius: 16px;
  --fo-tile-radius: 16px;
  --fo-tile-bg: rgba(255, 255, 255, 0.05);
  --fo-tile-bg-hover: rgba(159, 150, 255, 0.14);
}
#widgetFastOpen .fo-item:hover {
  transform: translateY(-4px) scale(1.03);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.25);
}`
  },
  {
    id: "minimal-float",
    name: "Minimal",
    css: `#widgetFastOpen {
  --fo-tile-bg: transparent;
  --fo-tile-border: transparent;
  --fo-icon-size: 56px;
  --fo-icon-img-size: 36px;
  --fo-icon-radius: 50%;
}
#widgetFastOpen .fo-item:hover {
  background: var(--surface-2);
}`
  }
];

export const WIDGET_LABELS = {
  stats: "Live Tab Counter Pills",
  openTabs: "Open Tabs Search",
  fastOpen: "Fast Open URLs",
  mostUsed: "Most Used & Quick Reach",
  bookmarks: "Smart Developer Bookmarks",
  notes: "Quick Notes & Snippets"
};

export const DEFAULT_FAST_URLS = [
  { id: "gh", label: "GitHub", url: "https://github.com", color: "#6e56cf" },
  { id: "mdn", label: "MDN Docs", url: "https://developer.mozilla.org", color: "#0070f3" },
  { id: "so", label: "Stack Overflow", url: "https://stackoverflow.com", color: "#f48024" },
  { id: "local", label: "Localhost", url: "http://localhost:3000", color: "#10b981" }
];

export const DEFAULT_SNIPPETS = [
  {
    id: "snip-1",
    title: "Git undo last commit (keep changes)",
    tag: "git",
    code: "git reset --soft HEAD~1"
  },
  {
    id: "snip-2",
    title: "Find process on port (Windows)",
    tag: "powershell",
    code: "Get-NetTCPConnection -LocalPort 3000 | Select-Object OwningProcess"
  }
];
