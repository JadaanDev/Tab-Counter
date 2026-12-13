const STORAGE_KEY = "tabCounterHistory";
const SETTINGS_KEY = "tabCounterSettings";
const UNDO_KEY = "tabCounterUndo";

const $ = id => document.getElementById(id);
let latestSnapshot = { history: [], tabs: [] };

function formatDate(ts) {
  const date = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatShortDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(startTs, endTs) {
  if (!endTs || endTs <= startTs) return "—";
  const mins = Math.round((endTs - startTs) / 60000);
  if (mins < 1) return "<1m";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function getDomain(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "chrome:" || parsed.protocol === "chrome-extension:") {
      return `${parsed.protocol}//${parsed.hostname || "internal"}`;
    }
    return parsed.hostname.replace(/^www\./, "") || parsed.protocol;
  } catch {
    return "Other";
  }
}

function showStatus(msg) {
  const bar = $("statusBar");
  bar.textContent = msg;
  bar.hidden = !msg;
  if (msg) {
    setTimeout(() => {
      if (bar.textContent === msg) bar.hidden = true;
    }, 3200);
  }
}

function getEffectiveTheme(theme = "system") {
  if (theme === "light" || theme === "dark") return theme;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme = "system") {
  const effective = getEffectiveTheme(theme);
  document.documentElement.dataset.theme = effective;
  $("themeBtn").textContent = effective === "dark" ? "☀ Light" : "☾ Dark";
  $("themeBtn").title = effective === "dark" ? "Switch to Light mode" : "Switch to Dark mode";
}

function renderDailyChart(history) {
  const el = $("dailyChart");
  el.replaceChildren();
  const days = new Map();

  for (const entry of history) {
    const key = new Date(entry.sessionStart).toDateString();
    if (!days.has(key)) {
      days.set(key, { ts: entry.sessionStart, peak: entry.peakCount || 0 });
    } else {
      days.get(key).peak = Math.max(days.get(key).peak, entry.peakCount || 0);
    }
  }

  const recent = [...days.values()].slice(0, 14).reverse();
  if (!recent.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No session history yet.";
    el.append(empty);
    return;
  }

  const maxPeak = Math.max(...recent.map(d => d.peak), 1);
  $("trendMeta").textContent = `Max in period: ${maxPeak} tabs`;

  for (const day of recent) {
    const col = document.createElement("div");
    col.className = `day-col${day.peak === maxPeak ? " is-max" : ""}`;
    col.title = `${formatDate(day.ts)}: ${day.peak} tabs peak`;

    const val = document.createElement("span");
    val.className = "day-val";
    val.textContent = day.peak;

    const track = document.createElement("div");
    track.className = "day-track";

    const fill = document.createElement("div");
    fill.className = "day-fill";
    fill.style.height = `${Math.max(6, Math.round((day.peak / maxPeak) * 100))}%`;
    track.append(fill);

    const label = document.createElement("span");
    label.className = "day-label";
    label.textContent = formatShortDate(day.ts);

    col.append(val, track, label);
    el.append(col);
  }
}

function renderDomains(tabs) {
  const list = $("domainsList");
  list.replaceChildren();
  const counts = new Map();

  for (const tab of tabs) {
    const domain = getDomain(tab.url || "");
    counts.set(domain, (counts.get(domain) || 0) + 1);
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  $("kpiUniqueDomains").textContent = `${sorted.length} active domain${sorted.length === 1 ? "" : "s"}`;
  const top = sorted.slice(0, 8);
  $("domainMeta").textContent = `${sorted.length} total`;

  if (!top.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No open tabs found.";
    list.append(empty);
    return;
  }

  const totalTabs = tabs.length || 1;
  for (const [domain, count] of top) {
    const row = document.createElement("div");
    row.className = "bar-row";

    const topRow = document.createElement("div");
    topRow.className = "bar-row-top";

    const name = document.createElement("span");
    name.className = "bar-domain";
    name.textContent = domain;

    const meta = document.createElement("span");
    meta.className = "bar-count";
    meta.textContent = `${count} (${Math.round((count / totalTabs) * 100)}%)`;

    const track = document.createElement("div");
    track.className = "bar-track";

    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${Math.max(4, Math.round((count / top[0][1]) * 100))}%`;

    topRow.append(name, meta);
    track.append(fill);
    row.append(topRow, track);
    list.append(row);
  }
}

function renderWindows(tabs) {
  const list = $("windowsList");
  list.replaceChildren();
  const byWindow = new Map();

  for (const tab of tabs) {
    if (!byWindow.has(tab.windowId)) byWindow.set(tab.windowId, []);
    byWindow.get(tab.windowId).push(tab);
  }

  const entries = [...byWindow.entries()].sort((a, b) => b[1].length - a[1].length);
  $("windowMeta").textContent = `${entries.length} window${entries.length === 1 ? "" : "s"}`;

  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No open windows.";
    list.append(empty);
    return;
  }

  entries.forEach(([windowId, winTabs], index) => {
    const activeTab = winTabs.find(t => t.active) || winTabs[0];
    const pinnedCount = winTabs.filter(t => t.pinned).length;

    const card = document.createElement("div");
    card.className = "window-card";

    const info = document.createElement("div");
    info.className = "window-info";

    const title = document.createElement("div");
    title.className = "window-title";
    title.textContent = `Window ${index + 1} · ${winTabs.length} tab${winTabs.length === 1 ? "" : "s"}${pinnedCount ? ` (${pinnedCount} pinned)` : ""}`;

    const active = document.createElement("div");
    active.className = "window-active";
    active.textContent = activeTab?.title || activeTab?.url || "Active tab";

    info.append(title, active);

    const focusBtn = document.createElement("button");
    focusBtn.className = "btn";
    focusBtn.type = "button";
    focusBtn.textContent = "Focus";
    focusBtn.addEventListener("click", async () => {
      await chrome.windows.update(windowId, { focused: true });
    });

    card.append(info, focusBtn);
    list.append(card);
  });
}

function renderHistoryTable(history) {
  const body = $("historyBody");
  body.replaceChildren();

  if (!history.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "empty-state";
    td.textContent = "No sessions recorded yet.";
    tr.append(td);
    body.append(tr);
    return;
  }

  const maxPeak = Math.max(...history.map(h => h.peakCount || 0), 1);

  history.forEach((entry, i) => {
    const tr = document.createElement("tr");
    if (i === 0) tr.className = "is-current";

    const cells = [
      `${formatDate(entry.sessionStart)}${i === 0 ? " (Current)" : ""}`,
      formatTime(entry.sessionStart),
      formatDuration(entry.sessionStart, entry.lastUpdated),
      entry.windowCount || 1,
      entry.currentCount ?? 0,
      entry.peakCount ?? 0
    ];

    for (const val of cells) {
      const td = document.createElement("td");
      td.textContent = String(val);
      tr.append(td);
    }

    const barTd = document.createElement("td");
    barTd.className = "col-bar";
    const track = document.createElement("div");
    track.className = "mini-bar-track";
    const fill = document.createElement("div");
    fill.className = "mini-bar-fill";
    fill.style.width = `${Math.max(4, Math.round(((entry.peakCount || 0) / maxPeak) * 100))}%`;
    track.append(fill);
    barTd.append(track);
    tr.append(barTd);

    body.append(tr);
  });
}

async function render() {
  const [tabs, data] = await Promise.all([
    chrome.tabs.query({}),
    chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY, UNDO_KEY])
  ]);

  const history = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
  const settings = data[SETTINGS_KEY] || {};
  const threshold = Number(settings.warningThreshold) || 0;
  const undoAvailable = Array.isArray(data[UNDO_KEY]) && data[UNDO_KEY].length > 0;
  latestSnapshot = { history, tabs };

  applyTheme(settings.theme || "system");

  const windowCount = new Set(tabs.map(t => t.windowId)).size || 1;
  const pinnedCount = tabs.filter(t => t.pinned).length;
  const sessionPeak = history.length ? Math.max(tabs.length, history[0].peakCount || 0) : tabs.length;
  const allTimePeak = history.reduce((m, e) => Math.max(m, e.peakCount || 0), sessionPeak);
  const avgPeak = history.length
    ? Math.round((history.reduce((sum, e) => sum + (e.peakCount || 0), 0) / history.length) * 10) / 10
    : tabs.length;

  $("kpiOpen").textContent = tabs.length;
  $("kpiThreshold").textContent = threshold > 0 ? `Threshold: ${threshold}` : "Threshold: Off";
  $("openNowCard").classList.toggle("is-warning", threshold > 0 && tabs.length >= threshold);
  $("kpiWindows").textContent = windowCount;
  $("kpiPinned").textContent = `${pinnedCount} pinned tab${pinnedCount === 1 ? "" : "s"}`;
  $("kpiSessionPeak").textContent = sessionPeak;
  $("kpiSessionStart").textContent = history.length
    ? `Started ${formatTime(history[0].sessionStart)}`
    : "Current session";
  $("kpiAllTimePeak").textContent = allTimePeak;
  $("kpiTotalSessions").textContent = `${history.length} session${history.length === 1 ? "" : "s"} tracked`;
  $("kpiAvgPeak").textContent = avgPeak;

  $("clearBtn").disabled = history.length < 2;
  $("undoBtn").hidden = !undoAvailable;

  renderDailyChart(history);
  renderDomains(tabs);
  renderWindows(tabs);
  renderHistoryTable(history);
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

$("exportJsonBtn").addEventListener("click", () => {
  downloadFile(
    `tab-counter-history-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(latestSnapshot.history, null, 2),
    "application/json"
  );
  showStatus("Exported session history as JSON.");
});

$("exportCsvBtn").addEventListener("click", () => {
  const rows = [
    ["sessionStart", "lastUpdated", "windowCount", "currentCount", "peakCount"].join(",")
  ];
  for (const h of latestSnapshot.history) {
    rows.push([
      new Date(h.sessionStart).toISOString(),
      h.lastUpdated ? new Date(h.lastUpdated).toISOString() : "",
      h.windowCount || 1,
      h.currentCount ?? 0,
      h.peakCount ?? 0
    ].join(","));
  }
  downloadFile(
    `tab-counter-history-${new Date().toISOString().slice(0, 10)}.csv`,
    rows.join("\n"),
    "text/csv"
  );
  showStatus("Exported session history as CSV.");
});

$("themeBtn").addEventListener("click", async () => {
  const effective = getEffectiveTheme(document.documentElement.dataset.theme);
  const next = effective === "dark" ? "light" : "dark";
  await chrome.runtime.sendMessage({ type: "setTheme", theme: next });
  applyTheme(next);
});

$("clearBtn").addEventListener("click", async () => {
  const result = await chrome.runtime.sendMessage({ type: "clearHistory" });
  if (result?.error) return showStatus(`Error: ${result.error}`);
  showStatus("Past sessions cleared. You can undo this anytime.");
  render();
});

$("undoBtn").addEventListener("click", async () => {
  const result = await chrome.runtime.sendMessage({ type: "undoClear" });
  if (result?.error) return showStatus(`Error: ${result.error}`);
  showStatus(result?.restored ? "Past sessions restored." : "Nothing left to restore.");
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes[STORAGE_KEY] || changes[SETTINGS_KEY] || changes[UNDO_KEY])) {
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
