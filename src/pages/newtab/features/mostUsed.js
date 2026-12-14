import { getDomain } from "../../../shared/format.js";

const $ = id => document.getElementById(id);

export function createMostUsedFeature({ getTabs }) {
  let mode = "top";

  async function render() {
    const list = $("mostUsedList");
    list.replaceChildren();

    if (mode === "top") {
      try {
        const sites = await chrome.topSites.get();
        if (!sites.length) {
          const empty = document.createElement("div");
          empty.className = "empty-msg";
          empty.textContent = "No top sites recorded yet.";
          list.append(empty);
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

    const prioritized = [...getTabs()].sort((a, b) => {
      const score = t => (t.pinned ? 4 : 0) + (t.audible ? 3 : 0) + (t.active ? 2 : 0);
      return score(b) - score(a);
    });

    if (!prioritized.length) {
      const empty = document.createElement("div");
      empty.className = "empty-msg";
      empty.textContent = "No open tabs.";
      list.append(empty);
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

  for (const btn of document.querySelectorAll("[data-reach]")) {
    btn.addEventListener("click", () => {
      mode = btn.dataset.reach;
      for (const b of document.querySelectorAll("[data-reach]")) {
        b.classList.toggle("active", b === btn);
      }
      render();
    });
  }

  return { render, isActiveMode: () => mode === "active" };
}
