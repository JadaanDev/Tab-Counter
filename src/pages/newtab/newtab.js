import {
  STORAGE_KEY,
  NEWTAB_PREFS_KEY,
  FAST_URLS_KEY,
  NOTES_KEY,
  SNIPPETS_KEY,
  DEFAULT_FAST_URLS
} from "../../shared/constants.js";
import { createOpenTabsFeature } from "./features/openTabs.js";
import { createFastOpenFeature } from "./features/fastOpen.js";
import { createMostUsedFeature } from "./features/mostUsed.js";
import { createBookmarksFeature } from "./features/bookmarks.js";
import { createNotesSnippetsFeature } from "./features/notesSnippets.js";
import { createCustomizeFeature } from "./features/customize.js";

const $ = id => document.getElementById(id);

let allTabs = [];
let fastUrls = [...DEFAULT_FAST_URLS];
let toastTimer = null;

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2200);
}

function updateClock() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  $("dateLabel").textContent = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
}

async function setFastUrls(nextList) {
  fastUrls = nextList;
  await chrome.storage.local.set({ [FAST_URLS_KEY]: fastUrls });
  fastOpen.render();
  openTabs.render();
}

const openTabs = createOpenTabsFeature({
  getTabs: () => allTabs,
  getFastUrls: () => fastUrls,
  setFastUrls,
  showToast
});

const customize = createCustomizeFeature({
  showToast,
  onPrefsChange: () => fastOpen?.render()
});

const fastOpen = createFastOpenFeature({
  getFastUrls: () => fastUrls,
  setFastUrls,
  getTabs: () => allTabs,
  getPrefs: () => customize.getPrefs(),
  updatePrefs: patch => customize.updatePrefs(patch),
  showToast
});

const mostUsed = createMostUsedFeature({ getTabs: () => allTabs });
const bookmarks = createBookmarksFeature();
const notesSnippets = createNotesSnippetsFeature({ showToast });

async function refreshTabsAndStats() {
  const [tabs, data] = await Promise.all([
    chrome.tabs.query({}),
    chrome.storage.local.get([STORAGE_KEY])
  ]);
  allTabs = tabs;
  const history = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
  const winCount = new Set(tabs.map(t => t.windowId)).size || 1;
  const peak = history.length ? Math.max(tabs.length, history[0].peakCount || 0) : tabs.length;

  $("wsOpenCount").textContent = tabs.length;
  $("wsWinCount").textContent = winCount;
  $("wsPeakCount").textContent = peak;

  openTabs.render();
  if (mostUsed.isActiveMode()) mostUsed.render();
}

document.addEventListener("keydown", event => {
  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA";
  if (
    (event.key === "/" && !typing) ||
    ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")
  ) {
    event.preventDefault();
    $("tabSearchInput").focus();
    $("tabSearchInput").select();
  }
  if (event.key === "Escape") {
    customize.toggleDrawer(false);
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[FAST_URLS_KEY]) {
    fastUrls = Array.isArray(changes[FAST_URLS_KEY].newValue) ? changes[FAST_URLS_KEY].newValue : [];
    fastOpen.render();
    openTabs.render();
  }
  if (changes[NEWTAB_PREFS_KEY]?.newValue) {
    customize.hydrate(changes[NEWTAB_PREFS_KEY].newValue);
  }
});

for (const event of [
  chrome.tabs.onCreated,
  chrome.tabs.onRemoved,
  chrome.tabs.onUpdated,
  chrome.tabs.onAttached,
  chrome.tabs.onDetached
]) {
  event.addListener(refreshTabsAndStats);
}

async function init() {
  updateClock();
  setInterval(updateClock, 30000);

  const data = await chrome.storage.local.get([
    NEWTAB_PREFS_KEY,
    FAST_URLS_KEY,
    NOTES_KEY,
    SNIPPETS_KEY
  ]);

  customize.hydrate(data[NEWTAB_PREFS_KEY]);
  fastUrls = Array.isArray(data[FAST_URLS_KEY]) ? data[FAST_URLS_KEY] : [...DEFAULT_FAST_URLS];
  fastOpen.render();
  notesSnippets.hydrate(data[NOTES_KEY], data[SNIPPETS_KEY]);

  await Promise.all([refreshTabsAndStats(), mostUsed.render(), bookmarks.load()]);
}

init();
