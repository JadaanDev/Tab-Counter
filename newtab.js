const STORAGE_KEY = "tabCounterHistory";
const NEWTAB_PREFS_KEY = "tabCounterNewTabPrefs";
const FAST_URLS_KEY = "tabCounterFastUrls";
const NOTES_KEY = "tabCounterQuickNote";
const SNIPPETS_KEY = "tabCounterSnippets";

const BG_PRESETS = [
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

const DEFAULT_PREFS = {
  bgId: "obsidian",
  lastDarkBgId: "obsidian",
  customColor: "",
  showGrid: true,
  widgets: {
    stats: true,
    openTabs: true,
    fastOpen: true,
    mostUsed: true,
    bookmarks: true,
    notes: true
  }
};

const WIDGET_LABELS = {
  stats: "Live Tab Counter Pills",
  openTabs: "Open Tabs Search",
  fastOpen: "Fast Open URLs",
  mostUsed: "Most Used & Quick Reach",
  bookmarks: "Smart Developer Bookmarks",
  notes: "Quick Notes & Snippets"
};

const DEFAULT_FAST_URLS = [
  { id: "gh", label: "GitHub", url: "https://github.com", color: "#6e56cf" },
  { id: "mdn", label: "MDN Docs", url: "https://developer.mozilla.org", color: "#0070f3" },
  { id: "so", label: "Stack Overflow", url: "https://stackoverflow.com", color: "#f48024" },
  { id: "local", label: "Localhost", url: "http://localhost:3000", color: "#10b981" }
];

const DEFAULT_SNIPPETS = [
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

const $ = id => document.getElementById(id);

let prefs = structuredClone(DEFAULT_PREFS);
let fastUrls = [];
let snippets = [];
let allTabs = [];
let allBookmarks = [];
let activeBookmarkCategory = "All";
let activeReachMode = "top";
let noteSaveTimer = null;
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

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || url;
  } catch {
    return url;
  }
}

function safeDecodeUrl(url = "") {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}

function isPinnableUrl(url = "") {
  return /^https?:\/\//i.test(url);
}

const PIN_COLORS = ["#6e56cf", "#0070f3", "#10b981", "#f48024", "#e11d48", "#0ea5e9", "#8b5cf6"];

function pickColorForDomain(domain) {
  let hash = 0;
  for (let i = 0; i < domain.length; i++) hash = (hash * 31 + domain.charCodeAt(i)) | 0;
  return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
}

function isLightHex(hex) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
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

function applyPrefs() {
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

  const map = {
    stats: "widgetStats",
    openTabs: "widgetOpenTabs",
    fastOpen: "widgetFastOpen",
    mostUsed: "widgetMostUsed",
    bookmarks: "widgetBookmarks",
    notes: "widgetNotes"
  };

  for (const [key, elementId] of Object.entries(map)) {
    $(elementId).hidden = !prefs.widgets[key];
  }

  for (const swatch of document.querySelectorAll(".bg-swatch")) {
    swatch.classList.toggle("active", !prefs.customColor && swatch.dataset.bg === prefs.bgId);
  }
}

async function savePrefs() {
  await chrome.storage.local.set({ [NEWTAB_PREFS_KEY]: prefs });
  applyPrefs();
}

function buildCustomizeControls() {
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
      savePrefs();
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
      savePrefs();
    });
    row.append(span, input);
    toggles.append(row);
  }
}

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

  renderOpenTabsSearch();
  if (activeReachMode === "active") renderMostUsed();
}

function renderOpenTabsSearch() {
  const q = $("tabSearchInput").value.trim().toLowerCase();
  const filtered = q
    ? allTabs.filter(t => `${t.title || ""} ${t.url || ""}`.toLowerCase().includes(q))
    : allTabs.slice(0, 8);

  $("openTabsMatchCount").textContent = q
    ? `${filtered.length} / ${allTabs.length}`
    : `${allTabs.length} open`;

  const container = $("openTabsResults");
  container.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty-msg";
    empty.textContent = q ? "No open tabs match your search." : "No open tabs.";
    container.append(empty);
    return;
  }

  for (const tab of filtered.slice(0, 20)) {
    const item = document.createElement("div");
    item.className = "tab-item";
    item.addEventListener("click", async () => {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    });

    if (tab.favIconUrl) {
      const img = document.createElement("img");
      img.className = "tab-favicon";
      img.src = tab.favIconUrl;
      img.alt = "";
      img.addEventListener("error", () => img.remove());
      item.append(img);
    }

    const info = document.createElement("div");
    info.className = "tab-info";
    const title = document.createElement("div");
    title.className = "tab-title";
    title.textContent = tab.title || "(Untitled tab)";
    const url = document.createElement("div");
    url.className = "tab-url";
    url.textContent = safeDecodeUrl(tab.url || "");
    info.append(title, url);
    item.append(info);

    if (tab.pinned) {
      const badge = document.createElement("span");
      badge.className = "tab-badge";
      badge.textContent = "Pinned";
      item.append(badge);
    } else if (tab.audible) {
      const badge = document.createElement("span");
      badge.className = "tab-badge";
      badge.textContent = "Audio";
      item.append(badge);
    }

    if (isPinnableUrl(tab.url)) {
      const alreadyPinned = fastUrls.some(x => x.url === tab.url);
      const pinBtn = document.createElement("button");
      pinBtn.type = "button";
      pinBtn.className = `tab-pin${alreadyPinned ? " is-pinned" : ""}`;
      pinBtn.title = alreadyPinned ? "Remove from Fast Open URLs" : "Add to Fast Open URLs";
      pinBtn.textContent = alreadyPinned ? "★" : "☆";
      pinBtn.addEventListener("click", async event => {
        event.stopPropagation();
        if (alreadyPinned) {
          fastUrls = fastUrls.filter(x => x.url !== tab.url);
          showToast("Removed from Fast Open URLs.");
        } else {
          const domain = getDomain(tab.url);
          const rawTitle = (tab.title || domain).trim();
          const label = rawTitle.length > 28 ? `${rawTitle.slice(0, 27)}…` : rawTitle;
          fastUrls = [
            ...fastUrls,
            { id: `url-${Date.now()}`, label, url: tab.url, color: pickColorForDomain(domain) }
          ];
          showToast(`Added "${label}" to Fast Open URLs.`);
        }
        await chrome.storage.local.set({ [FAST_URLS_KEY]: fastUrls });
        renderFastOpen();
        renderOpenTabsSearch();
      });
      item.append(pinBtn);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "tab-close";
    closeBtn.title = "Close tab";
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", async event => {
      event.stopPropagation();
      await chrome.tabs.remove(tab.id);
    });
    item.append(closeBtn);

    container.append(item);
  }
}

function renderFastOpen() {
  const grid = $("fastOpenGrid");
  grid.replaceChildren();

  if (!fastUrls.length) {
    const empty = document.createElement("div");
    empty.className = "empty-msg";
    empty.textContent = "No shortcuts yet. Click + Add URL to pin your favorites.";
    grid.append(empty);
    return;
  }

  for (const item of fastUrls) {
    const tile = document.createElement("a");
    tile.className = "dial-tile";
    tile.href = item.url;

    const dot = document.createElement("div");
    dot.className = "dial-dot";
    dot.style.background = item.color || "#6e56cf";
    dot.textContent = (item.label || "?").charAt(0).toUpperCase();

    const label = document.createElement("div");
    label.className = "dial-label";
    label.textContent = item.label;

    const domain = document.createElement("div");
    domain.className = "dial-domain";
    domain.textContent = getDomain(item.url);

    const actions = document.createElement("div");
    actions.className = "dial-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "dial-icon-btn";
    editBtn.title = "Edit";
    editBtn.textContent = "✎";
    editBtn.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      openFastUrlModal(item);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "dial-icon-btn";
    delBtn.title = "Remove";
    delBtn.textContent = "×";
    delBtn.addEventListener("click", async e => {
      e.preventDefault();
      e.stopPropagation();
      fastUrls = fastUrls.filter(x => x.id !== item.id);
      await chrome.storage.local.set({ [FAST_URLS_KEY]: fastUrls });
      renderFastOpen();
    });

    actions.append(editBtn, delBtn);
    tile.append(dot, label, domain, actions);
    grid.append(tile);
  }
}

function openFastUrlModal(item = null) {
  $("fastUrlModalTitle").textContent = item ? "Edit Fast Open URL" : "Add Fast Open URL";
  $("fastUrlId").value = item?.id || "";
  $("fastUrlLabel").value = item?.label || "";
  $("fastUrlValue").value = item?.url || "";
  $("fastUrlColor").value = item?.color || "#7c73ff";
  $("fastUrlDialog").showModal();
}

async function renderMostUsed() {
  const list = $("mostUsedList");
  list.replaceChildren();

  if (activeReachMode === "top") {
    try {
      const sites = await chrome.topSites.get();
      if (!sites.length) {
        list.innerHTML = `<div class="empty-msg">No top sites recorded yet.</div>`;
        return;
      }
      for (const site of sites.slice(0, 8)) {
        const link = document.createElement("a");
        link.className = "reach-item";
        link.href = site.url;

        const info = document.createElement("div");
        info.className = "tab-info";
        const title = document.createElement("div");
        title.className = "tab-title";
        title.textContent = site.title || getDomain(site.url);
        const url = document.createElement("div");
        url.className = "tab-url";
        url.textContent = getDomain(site.url);
        info.append(title, url);
        link.append(info);
        list.append(link);
      }
    } catch (error) {
      list.textContent = `Could not load top sites: ${error.message}`;
    }
    return;
  }

  const prioritized = [...allTabs].sort((a, b) => {
    const score = t => (t.pinned ? 4 : 0) + (t.audible ? 3 : 0) + (t.active ? 2 : 0);
    return score(b) - score(a);
  });

  if (!prioritized.length) {
    list.innerHTML = `<div class="empty-msg">No open tabs.</div>`;
    return;
  }

  for (const tab of prioritized.slice(0, 8)) {
    const row = document.createElement("div");
    row.className = "reach-item";
    row.addEventListener("click", async () => {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    });

    const info = document.createElement("div");
    info.className = "tab-info";
    const title = document.createElement("div");
    title.className = "tab-title";
    title.textContent = tab.title || "(Untitled)";
    const url = document.createElement("div");
    url.className = "tab-url";
    url.textContent = getDomain(tab.url || "");
    info.append(title, url);
    row.append(info);

    if (tab.pinned) {
      const b = document.createElement("span");
      b.className = "tab-badge";
      b.textContent = "Pinned";
      row.append(b);
    } else if (tab.audible) {
      const b = document.createElement("span");
      b.className = "tab-badge";
      b.textContent = "Audio";
      row.append(b);
    }
    list.append(row);
  }
}

function classifyBookmark(bm) {
  const hay = `${bm.title} ${bm.url} ${bm.folder}`.toLowerCase();
  if (/(github|gitlab|bitbucket|codeberg|azure devops|pull\/|commit)/.test(hay)) return "Repos & Git";
  if (/(mdn|devdocs|docs\.|documentation|w3schools|react\.dev|nodejs|python\.org|api|rfc|wiki)/.test(hay)) {
    return "Docs & Ref";
  }
  if (/(localhost|127\.0\.0\.1|:\d{4}|vercel|netlify|cloudflare|render\.com|railway|dev)/.test(hay)) {
    return "Local & Dev";
  }
  if (/(figma|postman|regex|caniuse|codepen|codesandbox|excalidraw|linear|jira|notion|json)/.test(hay)) {
    return "Tools & Design";
  }
  return "Other";
}

function flattenBookmarks(nodes, folder = "", out = []) {
  for (const node of nodes) {
    if (node.url && /^https?:/.test(node.url)) {
      const entry = { title: node.title || getDomain(node.url), url: node.url, folder };
      entry.category = classifyBookmark(entry);
      out.push(entry);
    } else if (node.children) {
      flattenBookmarks(node.children, node.title || folder, out);
    }
  }
  return out;
}

async function loadBookmarks() {
  try {
    const tree = await chrome.bookmarks.getTree();
    allBookmarks = flattenBookmarks(tree);
  } catch {
    allBookmarks = [];
  }
  renderBookmarkFilters();
  renderBookmarks();
}

function renderBookmarkFilters() {
  const categories = ["All", "Repos & Git", "Docs & Ref", "Local & Dev", "Tools & Design", "Other"];
  const box = $("bookmarkFilters");
  box.replaceChildren();

  for (const cat of categories) {
    const count = cat === "All"
      ? allBookmarks.length
      : allBookmarks.filter(b => b.category === cat).length;
    if (cat !== "All" && count === 0) continue;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `filter-pill${activeBookmarkCategory === cat ? " active" : ""}`;
    btn.textContent = `${cat} (${count})`;
    btn.addEventListener("click", () => {
      activeBookmarkCategory = cat;
      renderBookmarkFilters();
      renderBookmarks();
    });
    box.append(btn);
  }
}

function renderBookmarks() {
  const q = $("bookmarkSearchInput").value.trim().toLowerCase();
  const list = $("bookmarksList");
  list.replaceChildren();

  const filtered = allBookmarks.filter(b => {
    const matchCat = activeBookmarkCategory === "All" || b.category === activeBookmarkCategory;
    const matchQ = !q || `${b.title} ${b.url} ${b.folder}`.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty-msg";
    empty.textContent = allBookmarks.length
      ? "No bookmarks match this filter."
      : "No browser bookmarks found yet.";
    list.append(empty);
    return;
  }

  for (const bm of filtered.slice(0, 36)) {
    const a = document.createElement("a");
    a.className = "bookmark-card";
    a.href = bm.url;

    const meta = document.createElement("div");
    meta.className = "bm-meta";
    const title = document.createElement("div");
    title.className = "bm-title";
    title.textContent = bm.title;
    const sub = document.createElement("div");
    sub.className = "bm-sub";
    sub.textContent = `${bm.category} · ${getDomain(bm.url)}`;
    meta.append(title, sub);
    a.append(meta);
    list.append(a);
  }
}

function renderSnippets() {
  const q = $("snippetSearchInput").value.trim().toLowerCase();
  const list = $("snippetsList");
  list.replaceChildren();

  const filtered = snippets.filter(s =>
    !q || `${s.title} ${s.tag || ""} ${s.code}`.toLowerCase().includes(q)
  );

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty-msg";
    empty.textContent = q ? "No snippets match your search." : "No snippets yet. Create one!";
    list.append(empty);
    return;
  }

  for (const s of filtered) {
    const card = document.createElement("article");
    card.className = "snippet-card";

    const head = document.createElement("div");
    head.className = "snippet-head";
    const title = document.createElement("span");
    title.className = "snippet-title";
    title.textContent = s.title;
    head.append(title);
    if (s.tag) {
      const tag = document.createElement("span");
      tag.className = "snippet-tag";
      tag.textContent = s.tag;
      head.append(tag);
    }

    const code = document.createElement("pre");
    code.className = "snippet-code";
    code.textContent = s.code;

    const actions = document.createElement("div");
    actions.className = "snippet-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn-sm primary";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(s.code);
      showToast("Snippet copied!");
    });

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-sm";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openSnippetModal(s));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-sm danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      snippets = snippets.filter(x => x.id !== s.id);
      await chrome.storage.local.set({ [SNIPPETS_KEY]: snippets });
      renderSnippets();
    });

    actions.append(copyBtn, editBtn, delBtn);
    card.append(head, code, actions);
    list.append(card);
  }
}

function openSnippetModal(item = null) {
  $("snippetModalTitle").textContent = item ? "Edit Snippet" : "New Snippet";
  $("snippetId").value = item?.id || "";
  $("snippetTitle").value = item?.title || "";
  $("snippetTag").value = item?.tag || "";
  $("snippetCode").value = item?.code || "";
  $("snippetDialog").showModal();
}

function toggleDrawer(open) {
  $("customizeDrawer").hidden = !open;
  $("drawerBackdrop").hidden = !open;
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

  if (data[NEWTAB_PREFS_KEY]) {
    prefs = {
      ...DEFAULT_PREFS,
      ...data[NEWTAB_PREFS_KEY],
      widgets: { ...DEFAULT_PREFS.widgets, ...(data[NEWTAB_PREFS_KEY].widgets || {}) }
    };
  }

  fastUrls = Array.isArray(data[FAST_URLS_KEY]) ? data[FAST_URLS_KEY] : [...DEFAULT_FAST_URLS];
  snippets = Array.isArray(data[SNIPPETS_KEY]) ? data[SNIPPETS_KEY] : [...DEFAULT_SNIPPETS];
  $("quickNoteArea").value = typeof data[NOTES_KEY] === "string" ? data[NOTES_KEY] : "";

  buildCustomizeControls();
  applyPrefs();
  renderFastOpen();
  renderSnippets();
  await Promise.all([refreshTabsAndStats(), renderMostUsed(), loadBookmarks()]);
}

// Events
$("tabSearchInput").addEventListener("input", renderOpenTabsSearch);
$("bookmarkSearchInput").addEventListener("input", renderBookmarks);
$("snippetSearchInput").addEventListener("input", renderSnippets);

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
  savePrefs();
});

$("customizeBtn").addEventListener("click", () => toggleDrawer(true));
$("closeDrawerBtn").addEventListener("click", () => toggleDrawer(false));
$("drawerBackdrop").addEventListener("click", () => toggleDrawer(false));

$("applyCustomBgBtn").addEventListener("click", () => {
  prefs.customColor = $("customBgColor").value;
  savePrefs();
  showToast("Custom background applied.");
});

$("gridToggle").addEventListener("change", () => {
  prefs.showGrid = $("gridToggle").checked;
  savePrefs();
});

$("addFastUrlBtn").addEventListener("click", () => openFastUrlModal());
$("cancelFastUrlBtn").addEventListener("click", () => $("fastUrlDialog").close());
$("fastUrlForm").addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("fastUrlId").value || `url-${Date.now()}`;
  const next = {
    id,
    label: $("fastUrlLabel").value.trim(),
    url: $("fastUrlValue").value.trim(),
    color: $("fastUrlColor").value
  };
  const existingIdx = fastUrls.findIndex(x => x.id === id);
  if (existingIdx >= 0) fastUrls[existingIdx] = next;
  else fastUrls.push(next);
  await chrome.storage.local.set({ [FAST_URLS_KEY]: fastUrls });
  $("fastUrlDialog").close();
  renderFastOpen();
  showToast("Shortcut saved.");
});

$("addSnippetBtn").addEventListener("click", () => openSnippetModal());
$("cancelSnippetBtn").addEventListener("click", () => $("snippetDialog").close());
$("snippetForm").addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("snippetId").value || `snip-${Date.now()}`;
  const next = {
    id,
    title: $("snippetTitle").value.trim(),
    tag: $("snippetTag").value.trim(),
    code: $("snippetCode").value
  };
  const idx = snippets.findIndex(x => x.id === id);
  if (idx >= 0) snippets[idx] = next;
  else snippets.unshift(next);
  await chrome.storage.local.set({ [SNIPPETS_KEY]: snippets });
  $("snippetDialog").close();
  renderSnippets();
  showToast("Snippet saved.");
});

$("quickNoteArea").addEventListener("input", () => {
  clearTimeout(noteSaveTimer);
  $("noteSavedAt").textContent = "Saving...";
  noteSaveTimer = setTimeout(async () => {
    await chrome.storage.local.set({ [NOTES_KEY]: $("quickNoteArea").value });
    $("noteSavedAt").textContent = `Saved ${new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
  }, 300);
});

$("copyNoteBtn").addEventListener("click", async () => {
  await navigator.clipboard.writeText($("quickNoteArea").value);
  showToast("Notes copied!");
});

$("clearNoteBtn").addEventListener("click", async () => {
  $("quickNoteArea").value = "";
  await chrome.storage.local.set({ [NOTES_KEY]: "" });
  $("noteSavedAt").textContent = "Cleared";
});

for (const btn of document.querySelectorAll("[data-reach]")) {
  btn.addEventListener("click", () => {
    activeReachMode = btn.dataset.reach;
    for (const b of document.querySelectorAll("[data-reach]")) {
      b.classList.toggle("active", b === btn);
    }
    renderMostUsed();
  });
}

for (const btn of document.querySelectorAll("[data-note-tab]")) {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.noteTab;
    for (const b of document.querySelectorAll("[data-note-tab]")) {
      b.classList.toggle("active", b === btn);
    }
    $("notesPanel").hidden = mode !== "notes";
    $("snippetsPanel").hidden = mode !== "snippets";
  });
}

document.addEventListener("keydown", event => {
  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA";
  if ((event.key === "/" && !typing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
    event.preventDefault();
    $("tabSearchInput").focus();
    $("tabSearchInput").select();
  }
  if (event.key === "Escape") {
    toggleDrawer(false);
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[FAST_URLS_KEY]) {
    fastUrls = Array.isArray(changes[FAST_URLS_KEY].newValue)
      ? changes[FAST_URLS_KEY].newValue
      : [];
    renderFastOpen();
    renderOpenTabsSearch();
  }
  if (changes[NEWTAB_PREFS_KEY]?.newValue) {
    prefs = {
      ...DEFAULT_PREFS,
      ...changes[NEWTAB_PREFS_KEY].newValue,
      widgets: { ...DEFAULT_PREFS.widgets, ...(changes[NEWTAB_PREFS_KEY].newValue.widgets || {}) }
    };
    applyPrefs();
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

init();
