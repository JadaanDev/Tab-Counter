const STORAGE_KEY = "tabCounterHistory";
const SETTINGS_KEY = "tabCounterSettings";
const UNDO_KEY = "tabCounterUndo";
const FAST_URLS_KEY = "tabCounterFastUrls";

const PIN_COLORS = ["#6e56cf", "#0070f3", "#10b981", "#f48024", "#e11d48", "#0ea5e9", "#8b5cf6"];

let renderVersion = 0;
let feedbackTimer = null;
let currentActiveTab = null;
let currentFastUrls = [];
const $ = id => document.getElementById(id);

function formatDate(ts) {
  const date = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatShortDay(ts) {
  const date = new Date(ts);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  return date.toLocaleDateString(undefined, { weekday: "short" });
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(startTs, endTs) {
  if (!endTs || endTs <= startTs) return "";
  const mins = Math.round((endTs - startTs) / 60000);
  if (mins < 1) return "<1m";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function getEffectiveTheme(theme = "system") {
  if (theme === "light" || theme === "dark") return theme;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme = "system") {
  const effective = getEffectiveTheme(theme);
  document.documentElement.dataset.theme = effective;
  const btn = $("themeBtn");
  btn.textContent = effective === "dark" ? "☀ Light" : "☾ Dark";
  btn.title = effective === "dark" ? "Switch to Light mode" : "Switch to Dark mode";
}

function isPinnableUrl(url = "") {
  return /^https?:\/\//i.test(url);
}

function getDomain(url = "") {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || url;
  } catch {
    return url;
  }
}

function pickColorForDomain(domain) {
  let hash = 0;
  for (let i = 0; i < domain.length; i++) hash = (hash * 31 + domain.charCodeAt(i)) | 0;
  return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
}

function renderActiveTabPin(activeTab, fastUrls) {
  currentActiveTab = activeTab || null;
  currentFastUrls = Array.isArray(fastUrls) ? fastUrls : [];
  const icon = $("activeTabIcon");
  const titleEl = $("activeTabTitle");
  const domainEl = $("activeTabDomain");
  const pinBtn = $("pinFastUrlBtn");

  if (!activeTab || !isPinnableUrl(activeTab.url)) {
    icon.hidden = true;
    titleEl.textContent = activeTab?.title || "New Tab / Browser Page";
    domainEl.textContent = "Open a website to pin to Fast Open";
    pinBtn.disabled = true;
    pinBtn.classList.remove("is-saved");
    pinBtn.textContent = "★ Fast Open";
    return;
  }

  if (activeTab.favIconUrl) {
    icon.src = activeTab.favIconUrl;
    icon.hidden = false;
  } else {
    icon.hidden = true;
  }

  const domain = getDomain(activeTab.url);
  titleEl.textContent = activeTab.title || domain;
  domainEl.textContent = domain;

  const exists = currentFastUrls.some(item => item.url === activeTab.url);
  pinBtn.disabled = false;
  pinBtn.classList.toggle("is-saved", exists);
  pinBtn.textContent = exists ? "✓ In Fast Open" : "★ Fast Open";
  pinBtn.title = exists ? "Click to remove from Fast Open URLs" : "Add this tab to Fast Open URLs";
}

function showInlineFeedback(text, isError = false) {
  clearTimeout(feedbackTimer);
  const el = $("saveFeedback");
  el.textContent = text;
  el.classList.toggle("is-error", isError);
  feedbackTimer = setTimeout(() => {
    el.textContent = "";
    el.classList.remove("is-error");
  }, 2400);
}

function renderTrend(history) {
  const trend = $("trend");
  trend.replaceChildren();
  const days = new Map();

  for (const entry of history) {
    const key = new Date(entry.sessionStart).toDateString();
    if (!days.has(key)) {
      days.set(key, { timestamp: entry.sessionStart, peak: entry.peakCount || 0 });
    } else {
      days.get(key).peak = Math.max(days.get(key).peak, entry.peakCount || 0);
    }
  }

  const recent = [...days.values()].slice(0, 7).reverse();
  if (!recent.length) {
    const empty = document.createElement("div");
    empty.className = "trend-empty";
    empty.textContent = "No session data yet.";
    trend.append(empty);
    $("weekPeakHint").textContent = "";
    return;
  }

  const maxPeak = Math.max(...recent.map(d => d.peak), 1);
  $("weekPeakHint").textContent = `Peak: ${maxPeak}`;

  for (const day of recent) {
    const col = document.createElement("div");
    col.className = `trend-bar-col${day.peak === maxPeak ? " is-max" : ""}`;
    col.title = `${formatDate(day.timestamp)}: ${day.peak} tabs`;

    const val = document.createElement("span");
    val.className = "trend-bar-val";
    val.textContent = day.peak;

    const track = document.createElement("div");
    track.className = "trend-bar-track";

    const fill = document.createElement("div");
    fill.className = "trend-bar-fill";
    fill.style.height = `${Math.max(10, Math.round((day.peak / maxPeak) * 100))}%`;
    track.append(fill);

    const label = document.createElement("span");
    label.className = "trend-bar-day";
    label.textContent = formatShortDay(day.timestamp);

    col.append(val, track, label);
    trend.append(col);
  }
}

function updateThresholdUI(count, threshold) {
  const isWarning = threshold > 0 && count >= threshold;
  $("liveSection").classList.toggle("is-warning", isWarning);
  $("warningPill").hidden = !isWarning;

  const meter = $("thresholdMeter");
  if (threshold > 0) {
    meter.hidden = false;
    const pct = Math.min(100, Math.round((count / threshold) * 100));
    $("meterFill").style.width = `${pct}%`;
    $("meterLabel").textContent = `${count} / ${threshold} limit`;
  } else {
    meter.hidden = true;
  }

  for (const chip of document.querySelectorAll(".chip")) {
    chip.classList.toggle("active", Number(chip.dataset.preset) === threshold);
  }
}

async function render() {
  const version = ++renderVersion;
  try {
    const [tabs, windowTabs, activeTabs, data] = await Promise.all([
      chrome.tabs.query({}),
      chrome.tabs.query({ currentWindow: true }),
      chrome.tabs.query({ active: true, currentWindow: true }),
      chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY, UNDO_KEY, FAST_URLS_KEY])
    ]);
    if (version !== renderVersion) return;

    const count = tabs.length;
    const windowTotal = new Set(tabs.map(t => t.windowId)).size || 1;
    const history = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
    const settings = data[SETTINGS_KEY] || {};
    const threshold = Number(settings.warningThreshold) || 0;
    const undoAvailable = Array.isArray(data[UNDO_KEY]) && data[UNDO_KEY].length > 0;

    applyTheme(settings.theme || "system");
    renderActiveTabPin(activeTabs[0], data[FAST_URLS_KEY]);

    $("currentCount").textContent = count;
    $("tabWord").textContent = count === 1 ? "tab" : "tabs";
    $("windowCount").textContent = `This window: ${windowTabs.length} · ${windowTotal} window${windowTotal === 1 ? "" : "s"}`;

    const sessionPeak = history.length ? Math.max(count, history[0].peakCount || 0) : count;
    const allTimePeak = history.reduce((max, entry) => Math.max(max, entry.peakCount || 0), sessionPeak);
    $("sessionPeak").textContent = sessionPeak;
    $("allTimePeak").textContent = allTimePeak;

    updateThresholdUI(count, threshold);
    if (document.activeElement !== $("threshold")) {
      $("threshold").value = threshold;
    }

    renderTrend(history);

    const list = $("historyList");
    list.replaceChildren();
    if (!history.length) {
      const empty = document.createElement("div");
      empty.className = "history-empty";
      empty.textContent = "No sessions yet — start browsing!";
      list.append(empty);
    }

    history.forEach((entry, i) => {
      const row = document.createElement("div");
      row.className = `history-entry${i === 0 ? " current" : ""}`;
      if (i === 0) row.setAttribute("aria-current", "true");

      const date = document.createElement("div");
      date.className = "he-date";
      date.textContent = `${formatDate(entry.sessionStart)}${i === 0 ? " · Current" : ""}`;

      const duration = formatDuration(entry.sessionStart, entry.lastUpdated);
      const time = document.createElement("div");
      time.className = "he-time";
      time.textContent = `Started ${formatTime(entry.sessionStart)}${duration ? ` · ${duration}` : ""} · ${entry.currentCount} tabs`;

      const peak = document.createElement("div");
      peak.className = "he-peak-wrap";
      const number = document.createElement("div");
      number.className = "he-peak-num";
      number.textContent = entry.peakCount;
      const label = document.createElement("div");
      label.className = "he-peak-label";
      label.textContent = "PEAK";
      peak.append(number, label);

      row.append(date, time, peak);
      list.append(row);
    });

    $("clearBtn").disabled = history.length < 2;
    $("undoBtn").hidden = !undoAvailable;
  } catch (error) {
    $("status").textContent = `Could not load counts: ${error.message}`;
  }
}

async function send(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (response?.error) throw new Error(response.error);
  return response;
}

async function saveThreshold(value) {
  const threshold = Number(value);
  await send({ type: "setThreshold", threshold });
  $("threshold").value = threshold;
  showInlineFeedback("Saved");
  await render();
}

$("newTabBtn").addEventListener("click", async () => {
  try {
    await chrome.tabs.create({});
    window.close();
  } catch (error) {
    $("status").textContent = `Could not create tab: ${error.message}`;
  }
});

$("openAnalyticsBtn").addEventListener("click", async () => {
  try {
    await send({ type: "openAnalytics" });
    window.close();
  } catch (error) {
    $("status").textContent = `Could not open analytics: ${error.message}`;
  }
});

$("pinFastUrlBtn").addEventListener("click", async () => {
  if (!currentActiveTab || !isPinnableUrl(currentActiveTab.url)) return;
  try {
    const exists = currentFastUrls.some(item => item.url === currentActiveTab.url);
    let nextUrls;
    if (exists) {
      nextUrls = currentFastUrls.filter(item => item.url !== currentActiveTab.url);
      $("status").textContent = "Removed from Fast Open URLs.";
    } else {
      const domain = getDomain(currentActiveTab.url);
      const rawTitle = (currentActiveTab.title || domain).trim();
      const label = rawTitle.length > 28 ? `${rawTitle.slice(0, 27)}…` : rawTitle;
      nextUrls = [
        ...currentFastUrls,
        {
          id: `url-${Date.now()}`,
          label,
          url: currentActiveTab.url,
          color: pickColorForDomain(domain)
        }
      ];
      $("status").textContent = `Added "${label}" to Fast Open URLs.`;
    }
    await chrome.storage.local.set({ [FAST_URLS_KEY]: nextUrls });
    renderActiveTabPin(currentActiveTab, nextUrls);
  } catch (error) {
    $("status").textContent = `Could not update Fast Open URLs: ${error.message}`;
  }
});

$("themeBtn").addEventListener("click", async () => {
  const effective = getEffectiveTheme(document.documentElement.dataset.theme);
  const next = effective === "dark" ? "light" : "dark";
  try {
    await send({ type: "setTheme", theme: next });
    applyTheme(next);
  } catch (error) {
    $("status").textContent = `Could not switch theme: ${error.message}`;
  }
});

$("clearBtn").addEventListener("click", async () => {
  try {
    const result = await send({ type: "clearHistory" });
    $("undoBtn").hidden = !result.canUndo;
    $("status").textContent = "Past sessions cleared.";
    await render();
  } catch (error) {
    $("status").textContent = `Could not clear history: ${error.message}`;
  }
});

$("undoBtn").addEventListener("click", async () => {
  try {
    const result = await send({ type: "undoClear" });
    $("undoBtn").hidden = true;
    $("status").textContent = result.restored
      ? "Past sessions restored."
      : "No cleared sessions available to restore.";
    await render();
  } catch (error) {
    $("status").textContent = `Could not restore history: ${error.message}`;
  }
});

$("settingsForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!$("threshold").reportValidity()) return;
  try {
    await saveThreshold($("threshold").value);
  } catch (error) {
    showInlineFeedback(error.message, true);
  }
});

for (const chip of document.querySelectorAll(".chip")) {
  chip.addEventListener("click", async () => {
    try {
      await saveThreshold(chip.dataset.preset);
    } catch (error) {
      showInlineFeedback(error.message, true);
    }
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes[STORAGE_KEY] || changes[SETTINGS_KEY] || changes[UNDO_KEY] || changes[FAST_URLS_KEY])) {
    render();
  }
});

for (const event of [
  chrome.tabs.onCreated,
  chrome.tabs.onRemoved,
  chrome.tabs.onAttached,
  chrome.tabs.onDetached
]) {
  event.addListener(render);
}

render();
