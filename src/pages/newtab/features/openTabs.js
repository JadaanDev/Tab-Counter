import {
  getDomain,
  safeDecodeUrl,
  isPinnableUrl,
  pickColorForDomain,
  truncateLabel
} from "../../../shared/format.js";

const $ = id => document.getElementById(id);

export function createOpenTabsFeature({ getTabs, getFastUrls, setFastUrls, showToast }) {
  function render() {
    const allTabs = getTabs();
    const fastUrls = getFastUrls();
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
            await setFastUrls(fastUrls.filter(x => x.url !== tab.url));
            showToast("Removed from Fast Open URLs.");
          } else {
            const domain = getDomain(tab.url);
            const label = truncateLabel(tab.title || domain);
            await setFastUrls([
              ...fastUrls,
              {
                id: `url-${Date.now()}`,
                label,
                url: tab.url,
                color: pickColorForDomain(domain),
                favIconUrl: tab.favIconUrl || ""
              }
            ]);
            showToast(`Added "${label}" to Fast Open URLs.`);
          }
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

  $("tabSearchInput").addEventListener("input", render);

  return { render };
}
