import { getDomain } from "../../../shared/format.js";

const $ = id => document.getElementById(id);

const CATEGORIES = ["All", "Repos & Git", "Docs & Ref", "Local & Dev", "Tools & Design", "Other"];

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

export function createBookmarksFeature() {
  let allBookmarks = [];
  let activeCategory = "All";

  function renderFilters() {
    const box = $("bookmarkFilters");
    box.replaceChildren();

    for (const cat of CATEGORIES) {
      const count =
        cat === "All"
          ? allBookmarks.length
          : allBookmarks.filter(b => b.category === cat).length;
      if (cat !== "All" && count === 0) continue;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-pill${activeCategory === cat ? " active" : ""}`;
      btn.textContent = `${cat} (${count})`;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderFilters();
        renderList();
      });
      box.append(btn);
    }
  }

  function renderList() {
    const q = $("bookmarkSearchInput").value.trim().toLowerCase();
    const list = $("bookmarksList");
    list.replaceChildren();

    const filtered = allBookmarks.filter(b => {
      const matchCat = activeCategory === "All" || b.category === activeCategory;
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

  async function load() {
    try {
      const tree = await chrome.bookmarks.getTree();
      allBookmarks = flattenBookmarks(tree);
    } catch {
      allBookmarks = [];
    }
    renderFilters();
    renderList();
  }

  $("bookmarkSearchInput").addEventListener("input", renderList);

  return { load };
}
