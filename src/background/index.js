// All history mutations go through this queue so tab events cannot overwrite peaks.
const STORAGE_KEY = "tabCounterHistory";
const SETTINGS_KEY = "tabCounterSettings";
const UNDO_KEY = "tabCounterUndo";
const MAX_HISTORY = 30;
const ANALYTICS_PAGE = "src/pages/analytics/analytics.html";
const NEWTAB_PAGE = "src/pages/newtab/newtab.html";

let queue = Promise.resolve();

function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(error => console.error("Tab Counter:", error));
  return result;
}

async function updateBadge(count, settings = {}) {
  const text = count > 999 ? "999+" : String(count);
  const threshold = Number(settings.warningThreshold) || 0;
  const isWarning = threshold > 0 && count >= threshold;
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({
    color: isWarning ? "#b4234b" : "#5145c7"
  });
  await chrome.action.setTitle({
    title: `Tab Counter — ${count} tab${count === 1 ? "" : "s"} open${isWarning ? " (warning threshold reached)" : ""}`
  });
}

async function refresh(startSession = false) {
  const tabs = await chrome.tabs.query({});
  const count = tabs.length;
  const windowCount = new Set(tabs.map(t => t.windowId).filter(id => id !== undefined)).size;
  const now = Date.now();
  const data = await chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY]);
  const history = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];

  if (startSession || !history.length) {
    history.unshift({
      sessionStart: now,
      lastUpdated: now,
      peakCount: count,
      currentCount: count,
      windowCount: windowCount || 1
    });
    history.splice(MAX_HISTORY);
  } else {
    history[0].currentCount = count;
    history[0].lastUpdated = now;
    history[0].windowCount = windowCount || history[0].windowCount || 1;
    history[0].peakCount = Math.max(history[0].peakCount || 0, count);
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: history });
  await updateBadge(count, data[SETTINGS_KEY]);
}

chrome.runtime.onInstalled.addListener(details => {
  if (details.reason === "install") enqueue(() => refresh(true));
  else enqueue(() => refresh());
});

chrome.runtime.onStartup.addListener(() => {
  enqueue(() => refresh(true));
});

for (const event of [
  chrome.tabs.onCreated,
  chrome.tabs.onRemoved,
  chrome.tabs.onAttached,
  chrome.tabs.onDetached
]) {
  event.addListener(() => {
    enqueue(() => refresh());
  });
}

const SUPPORTED_MESSAGES = new Set([
  "clearHistory",
  "undoClear",
  "setThreshold",
  "setTheme",
  "setPopupSections",
  "openAnalytics",
  "openNewTab"
]);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!SUPPORTED_MESSAGES.has(message?.type)) return;

  enqueue(async () => {
    if (message.type === "openAnalytics") {
      await chrome.tabs.create({ url: chrome.runtime.getURL(ANALYTICS_PAGE) });
      return { opened: true };
    }

    if (message.type === "openNewTab") {
      await chrome.tabs.create({ url: chrome.runtime.getURL(NEWTAB_PAGE) });
      return { opened: true };
    }

    const data = await chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY, UNDO_KEY]);
    const history = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];

    if (message.type === "clearHistory") {
      const removed = history.slice(1);
      await chrome.storage.local.set({
        [STORAGE_KEY]: history.slice(0, 1),
        [UNDO_KEY]: removed
      });
      return { canUndo: removed.length > 0 };
    }

    if (message.type === "undoClear") {
      const backup = Array.isArray(data[UNDO_KEY]) ? data[UNDO_KEY] : null;
      const restored = backup !== null && backup.length > 0;
      if (restored) {
        await chrome.storage.local.set({
          [STORAGE_KEY]: [...history.slice(0, 1), ...backup].slice(0, MAX_HISTORY),
          [UNDO_KEY]: null
        });
      }
      return { restored };
    }

    if (message.type === "setThreshold") {
      const threshold = Number(message.threshold);
      if (!Number.isInteger(threshold) || threshold < 0 || threshold > 9999) {
        throw new Error("Invalid threshold");
      }
      const nextSettings = { ...(data[SETTINGS_KEY] || {}), warningThreshold: threshold };
      await chrome.storage.local.set({ [SETTINGS_KEY]: nextSettings });
      const count = (await chrome.tabs.query({})).length;
      await updateBadge(count, nextSettings);
      return { threshold };
    }

    if (message.type === "setTheme") {
      const theme = message.theme;
      if (!["system", "dark", "light"].includes(theme)) {
        throw new Error("Invalid theme");
      }
      const nextSettings = { ...(data[SETTINGS_KEY] || {}), theme };
      await chrome.storage.local.set({ [SETTINGS_KEY]: nextSettings });
      return { theme };
    }

    if (message.type === "setPopupSections") {
      const incoming = message.popupSections;
      if (!incoming || typeof incoming !== "object") {
        throw new Error("Invalid popup sections");
      }
      const popupSections = {
        trend: Boolean(incoming.trend),
        sessions: Boolean(incoming.sessions),
        threshold: Boolean(incoming.threshold)
      };
      const nextSettings = { ...(data[SETTINGS_KEY] || {}), popupSections };
      await chrome.storage.local.set({ [SETTINGS_KEY]: nextSettings });
      return { popupSections };
    }

    return {};
  }).then(sendResponse, error => sendResponse({ error: error.message }));

  return true;
});
