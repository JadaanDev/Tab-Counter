const STORAGE_KEY = "tabCounterHistory";
const SETTINGS_KEY = "tabCounterSettings";
let renderVersion = 0;
const $ = id => document.getElementById(id);

function formatDate(ts) {
  const date = new Date(ts), now = new Date(), yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
function formatTime(ts) { return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }); }

async function render() {
  const version = ++renderVersion;
  try {
    const [tabs, windowTabs, data] = await Promise.all([
      chrome.tabs.query({}), chrome.tabs.query({ currentWindow: true }), chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY])
    ]);
    if (version !== renderVersion) return;
    const count = tabs.length, history = data[STORAGE_KEY] || [];
    $("currentCount").textContent = count;
    $("tabWord").textContent = count === 1 ? "tab" : "tabs";
    $("windowCount").textContent = `Current window: ${windowTabs.length}`;
    $("sessionPeak").textContent = history.length ? Math.max(count, history[0].peakCount) : count;
    if (document.activeElement !== $("threshold")) $("threshold").value = data[SETTINGS_KEY]?.warningThreshold || 0;
    const list = $("historyList");
    list.replaceChildren();
    if (!history.length) {
      const empty = document.createElement("div"); empty.className = "history-empty"; empty.textContent = "No sessions yet — start browsing!"; list.append(empty);
    }
    history.forEach((entry, i) => {
      const row = document.createElement("div"); row.className = `history-entry${i === 0 ? " current" : ""}`;
      const date = document.createElement("div"); date.className = "he-date"; date.textContent = `${formatDate(entry.sessionStart)}${i === 0 ? " · CURRENT" : ""}`;
      const time = document.createElement("div"); time.className = "he-time"; time.textContent = `Started ${formatTime(entry.sessionStart)} · ${entry.currentCount} tabs last seen`;
      const peak = document.createElement("div"); peak.className = "he-peak-wrap";
      const number = document.createElement("div"); number.className = "he-peak-num"; number.textContent = entry.peakCount;
      const label = document.createElement("div"); label.className = "he-peak-label"; label.textContent = "PEAK";
      peak.append(number, label); row.append(date, time, peak); list.append(row);
    });
    const days = new Map();
    for (const entry of history) {
      const key = new Date(entry.sessionStart).toDateString();
      if (!days.has(key)) days.set(key, { timestamp: entry.sessionStart, peak: entry.peakCount });
      else days.get(key).peak = Math.max(days.get(key).peak, entry.peakCount);
    }
    const trend = $("trend"); trend.replaceChildren();
    if (!days.size) trend.textContent = "No session data yet.";
    for (const day of [...days.values()].slice(0, 7)) {
      const item = document.createElement("div"); item.className = "trend-item";
      const label = document.createElement("span"); label.textContent = formatDate(day.timestamp);
      const value = document.createElement("strong"); value.textContent = day.peak;
      item.append(label, value); trend.append(item);
    }
    $("clearBtn").disabled = history.length < 2;
  } catch (error) { $("status").textContent = `Could not load counts: ${error.message}`; }
}
async function send(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (response?.error) throw new Error(response.error);
  return response;
}
$("clearBtn").addEventListener("click", async () => {
  try { const result = await send({ type: "clearHistory" }); $("undoBtn").hidden = !result.canUndo; $("status").textContent = "Past sessions cleared."; await render(); }
  catch (error) { $("status").textContent = `Could not clear history: ${error.message}`; }
});
$("undoBtn").addEventListener("click", async () => {
  try { const result = await send({ type: "undoClear" }); $("undoBtn").hidden = true; $("status").textContent = result.restored ? "Past sessions restored." : "Undo expired; past sessions could not be restored."; await render(); }
  catch (error) { $("status").textContent = `Could not restore history: ${error.message}`; }
});
$("settingsForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!$("threshold").reportValidity()) return;
  try { await send({ type: "setThreshold", threshold: Number($("threshold").value) }); $("status").textContent = "Warning setting saved."; }
  catch (error) { $("status").textContent = `Could not save setting: ${error.message}`; }
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && (changes[STORAGE_KEY] || changes[SETTINGS_KEY])) render(); });
for (const event of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onAttached, chrome.tabs.onDetached]) event.addListener(render);
render();

