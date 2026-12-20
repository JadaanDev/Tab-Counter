import {
  STORAGE_KEY,
  SETTINGS_KEY,
  UNDO_KEY,
  FAST_URLS_KEY,
  DEFAULT_POPUP_SECTIONS
} from "../../shared/constants.js";
import {
  formatDate,
  formatShortDay,
  formatTime,
  formatDuration,
  getDomain,
  isPinnableUrl,
  pickColorForDomain,
  truncateLabel
} from "../../shared/format.js";
import {
  applyThemeToggle,
  saveSettingsPatch,
  saveThemeSetting
} from "../../shared/theme.js";

let renderVersion = 0;
let feedbackTimer = null;
let currentActiveTab = null;
let currentFastUrls = [];
let currentPopupSections = { ...DEFAULT_POPUP_SECTIONS };
const $ = id => document.getElementById(id);

function syncThemeButtons(theme) {
  const effective = applyThemeToggle(theme);
  for (const btn of document.querySelectorAll("[data-theme-choice]")) {
    const active = btn.dataset.themeChoice === effective;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
}

function applyPopupSections(sections) {
  currentPopupSections = { ...DEFAULT_POPUP_SECTIONS, ...(sections || {}) };
  $("trendSection").hidden = !currentPopupSections.trend;
  $("historySectionWrap").hidden = !currentPopupSections.sessions;
  $("settingsForm").hidden = !currentPopupSections.threshold;
  $("sessionFooterActions").hidden = !currentPopupSections.sessions;

  $("toggleTrend").checked = currentPopupSections.trend;
  $("toggleSessions").checked = currentPopupSections.sessions;
  $("toggleThreshold").checked = currentPopupSections.threshold;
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

function renderHistory(history) {
  const list = $("historyList");
  list.replaceChildren();
  if (!history.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "No sessions yet — start browsing!";
    list.append(empty);
    return;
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

    syncThemeButtons(settings.theme || "dark");
    applyPopupSections(settings.popupSections);
    renderActiveTabPin(activeTabs[0], data[FAST_URLS_KEY]);

    $("currentCount").textContent = count;
    $("tabWord").textContent = count === 1 ? "tab" : "tabs";
    $("windowCount").textContent = `This window: ${windowTabs.length} · ${windowTotal} window${windowTotal === 1 ? "" : "s"}`;

    const sessionPeak = history.length ? Math.max(count, history[0].peakCount || 0) : count;
    const allTimePeak = history.reduce((max, entry) => Math.max(max, entry.peakCount || 0), sessionPeak);
    $("sessionPeak").textContent = sessionPeak;
    $("allTimePeak").textContent = allTimePeak;

    updateThresholdUI(count, threshold);
    if (document.activeElement !== $("threshold")) $("threshold").value = threshold;

    renderTrend(history);
    renderHistory(history);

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
    await chrome.tabs.create({ url: chrome.runtime.getURL("src/pages/analytics/analytics.html") });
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
      const label = truncateLabel(currentActiveTab.title || domain);
      nextUrls = [
        ...currentFastUrls,
        {
          id: `url-${Date.now()}`,
          label,
          url: currentActiveTab.url,
          color: pickColorForDomain(domain),
          favIconUrl: currentActiveTab.favIconUrl || ""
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

$("popupPrefsBtn").addEventListener("click", () => {
  const panel = $("popupPrefsPanel");
  const willOpen = panel.hidden;
  panel.hidden = !willOpen;
  $("popupPrefsBtn").setAttribute("aria-expanded", String(willOpen));
  $("popupPrefsBtn").classList.toggle("is-active", willOpen);
});

async function handlePopupSectionChange() {
  const next = {
    trend: $("toggleTrend").checked,
    sessions: $("toggleSessions").checked,
    threshold: $("toggleThreshold").checked
  };
  applyPopupSections(next);
  try {
    await saveSettingsPatch({ popupSections: next });
  } catch (error) {
    $("status").textContent = `Could not save popup sections: ${error.message}`;
  }
}

for (const id of ["toggleTrend", "toggleSessions", "toggleThreshold"]) {
  $(id).addEventListener("change", handlePopupSectionChange);
}

for (const btn of document.querySelectorAll("[data-theme-choice]")) {
  btn.addEventListener("click", async () => {
    const next = btn.dataset.themeChoice;
    try {
      const saved = await saveThemeSetting(next);
      syncThemeButtons(saved);
    } catch (error) {
      $("status").textContent = `Could not switch theme: ${error.message}`;
    }
  });
}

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
  if (
    area === "local" &&
    (changes[STORAGE_KEY] || changes[SETTINGS_KEY] || changes[UNDO_KEY] || changes[FAST_URLS_KEY])
  ) {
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
