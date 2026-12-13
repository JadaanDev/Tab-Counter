// All history mutations go through this queue so tab events cannot overwrite peaks.
const STORAGE_KEY = "tabCounterHistory";
const SETTINGS_KEY = "tabCounterSettings";
let queue = Promise.resolve();
let clearedHistory = null;

function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(error => console.error("Tab Counter:", error));
  return result;
}

async function updateBadge(count, settings = {}) {
  await chrome.action.setBadgeText({ text: count > 999 ? "999+" : String(count) });
  await chrome.action.setBadgeBackgroundColor({ color: settings.warningThreshold > 0 && count >= settings.warningThreshold ? "#b4234b" : "#5145c7" });
  await chrome.action.setTitle({ title: `Tab Counter — ${count} tab${count === 1 ? "" : "s"} open` });
}

async function refresh(startSession = false) {
  const count = (await chrome.tabs.query({})).length;
  const data = await chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY]);
  const history = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
  if (startSession || !history.length) {
    history.unshift({ sessionStart: Date.now(), peakCount: count, currentCount: count });
    history.splice(30);
  } else {
    history[0].currentCount = count;
    history[0].peakCount = Math.max(history[0].peakCount || 0, count);
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: history });
  await updateBadge(count, data[SETTINGS_KEY]);
}

chrome.runtime.onInstalled.addListener(details => {
  if (details.reason === "install") enqueue(() => refresh(true));
  else enqueue(() => refresh());
});
chrome.runtime.onStartup.addListener(() => { enqueue(() => refresh(true)); });
for (const event of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onAttached, chrome.tabs.onDetached]) {
  event.addListener(() => { enqueue(() => refresh()); });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!["clearHistory", "undoClear", "setThreshold"].includes(message?.type)) return;
  enqueue(async () => {
    const data = await chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY]);
    const history = data[STORAGE_KEY] || [];
    if (message.type === "clearHistory") {
      clearedHistory = history.slice(1);
      await chrome.storage.local.set({ [STORAGE_KEY]: history.slice(0, 1) });
      return { canUndo: clearedHistory.length > 0 };
    }
    if (message.type === "undoClear") {
      const restored = clearedHistory !== null;
      if (restored) {
        await chrome.storage.local.set({ [STORAGE_KEY]: [...history.slice(0, 1), ...clearedHistory].slice(0, 30) });
        clearedHistory = null;
      }
      return { restored };
    }
    const threshold = Number(message.threshold);
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 9999) throw new Error("Invalid threshold");
    await chrome.storage.local.set({ [SETTINGS_KEY]: { ...(data[SETTINGS_KEY] || {}), warningThreshold: threshold } });
    await updateBadge((await chrome.tabs.query({})).length, { warningThreshold: threshold });
    return {};
  }).then(sendResponse, error => sendResponse({ error: error.message }));
  return true;
});


