import { getDomain, getFaviconCandidates, safeDecodeUrl } from "../../../shared/format.js";

const $ = id => document.getElementById(id);

export function createFastOpenFeature({
  getFastUrls,
  setFastUrls,
  getTabs,
  getPrefs,
  updatePrefs,
  showToast
}) {
  function openModal(item = null) {
    $("fastUrlModalTitle").textContent = item ? "Edit Fast Open URL" : "Add Fast Open URL";
    $("fastUrlId").value = item?.id || "";
    $("fastUrlLabel").value = item?.label || "";
    $("fastUrlValue").value = item?.url || "";
    $("fastUrlIcon").value = item?.favIconUrl || "";
    $("fastUrlColor").value = item?.color || "#7c73ff";
    $("fastUrlDialog").showModal();
  }

  function findLiveTabFavicon(url) {
    const tabs = getTabs ? getTabs() : [];
    if (!tabs.length) return "";
    const exact = tabs.find(t => t.url === url && t.favIconUrl);
    if (exact) return exact.favIconUrl;
    const domain = getDomain(url);
    const sameDomain = tabs.find(t => t.favIconUrl && getDomain(t.url) === domain);
    return sameDomain?.favIconUrl || "";
  }

  function buildIconNode(item) {
    const iconWrap = document.createElement("div");
    iconWrap.className = "fo-icon";
    iconWrap.style.setProperty("--fo-accent-color", item.color || "#6e56cf");

    const fallback = document.createElement("span");
    fallback.className = "fo-fallback";
    fallback.style.background = item.color || "#6e56cf";
    fallback.textContent = (item.label || "?").charAt(0).toUpperCase();
    iconWrap.append(fallback);

    const candidates = getFaviconCandidates(
      item.url,
      item.favIconUrl,
      findLiveTabFavicon(item.url)
    );

    if (candidates.length) {
      const img = document.createElement("img");
      img.className = "fo-favicon";
      img.alt = "";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      let idx = 0;

      const tryNext = () => {
        idx += 1;
        if (idx < candidates.length) {
          img.src = candidates[idx];
        } else {
          img.remove();
          iconWrap.classList.remove("has-favicon");
        }
      };

      img.addEventListener("load", () => {
        if (img.naturalWidth > 0) {
          iconWrap.classList.add("has-favicon");
        } else {
          tryNext();
        }
      });

      img.addEventListener("error", tryNext);
      img.src = candidates[0];
      if (img.complete && img.naturalWidth > 0) {
        iconWrap.classList.add("has-favicon");
      }
      iconWrap.append(img);
    }

    return iconWrap;
  }

  function render() {
    const fastUrls = getFastUrls();
    const prefs = getPrefs();
    const view = ["icon", "card", "list"].includes(prefs.fastOpenView) ? prefs.fastOpenView : "icon";
    const q = ($("fastUrlSearchInput")?.value || "").trim().toLowerCase();

    const widget = $("widgetFastOpen");
    if (widget) widget.dataset.foView = view;

    for (const btn of document.querySelectorAll("[data-fo-view-btn]")) {
      const active = btn.dataset.foViewBtn === view;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    }

    const filtered = q
      ? fastUrls.filter(item =>
          `${item.label || ""} ${item.url || ""} ${getDomain(item.url)}`.toLowerCase().includes(q)
        )
      : fastUrls;

    const countEl = $("fastOpenCount");
    if (countEl) {
      countEl.textContent = q
        ? `${filtered.length} / ${fastUrls.length}`
        : fastUrls.length
          ? `${fastUrls.length}`
          : "";
    }

    const grid = $("fastOpenGrid");
    grid.replaceChildren();

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty-msg";
      empty.textContent = q
        ? "No Fast Open URLs match your search."
        : "No shortcuts yet. Click + Add URL to pin your favorites.";
      grid.append(empty);
      return;
    }

    for (const item of filtered) {
      const tile = document.createElement("a");
      tile.className = "fo-item dial-tile";
      tile.href = item.url;
      tile.title = item.url;
      tile.dataset.foId = item.id;

      const iconWrap = buildIconNode(item);

      const content = document.createElement("div");
      content.className = "fo-content";

      const title = document.createElement("div");
      title.className = "fo-title dial-label";
      title.textContent = item.label;

      const urlEl = document.createElement("div");
      urlEl.className = "fo-url dial-domain";
      urlEl.textContent = view === "list" ? safeDecodeUrl(item.url) : getDomain(item.url);

      content.append(title, urlEl);

      const actions = document.createElement("div");
      actions.className = "fo-actions dial-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "dial-icon-btn";
      editBtn.title = "Edit";
      editBtn.textContent = "✎";
      editBtn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        openModal(item);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "dial-icon-btn";
      delBtn.title = "Remove";
      delBtn.textContent = "×";
      delBtn.addEventListener("click", async e => {
        e.preventDefault();
        e.stopPropagation();
        await setFastUrls(getFastUrls().filter(x => x.id !== item.id));
      });

      actions.append(editBtn, delBtn);
      tile.append(iconWrap, content, actions);
      grid.append(tile);
    }
  }

  $("fastUrlSearchInput")?.addEventListener("input", render);

  for (const btn of document.querySelectorAll("[data-fo-view-btn]")) {
    btn.addEventListener("click", async () => {
      await updatePrefs({ fastOpenView: btn.dataset.foViewBtn });
      render();
    });
  }

  $("toggleFastOpenWidthBtn")?.addEventListener("click", async () => {
    const prefs = getPrefs();
    await updatePrefs({ fastOpenFullWidth: !prefs.fastOpenFullWidth });
  });

  $("addFastUrlBtn").addEventListener("click", () => openModal());
  $("cancelFastUrlBtn").addEventListener("click", () => $("fastUrlDialog").close());
  $("fastUrlForm").addEventListener("submit", async event => {
    event.preventDefault();
    const list = [...getFastUrls()];
    const id = $("fastUrlId").value || `url-${Date.now()}`;
    const next = {
      id,
      label: $("fastUrlLabel").value.trim(),
      url: $("fastUrlValue").value.trim(),
      favIconUrl: $("fastUrlIcon").value.trim(),
      color: $("fastUrlColor").value
    };
    const existingIdx = list.findIndex(x => x.id === id);
    if (existingIdx >= 0) list[existingIdx] = next;
    else list.push(next);
    await setFastUrls(list);
    $("fastUrlDialog").close();
    showToast("Shortcut saved.");
  });

  return { render };
}
