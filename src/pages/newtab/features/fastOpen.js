import { getDomain } from "../../../shared/format.js";

const $ = id => document.getElementById(id);

export function createFastOpenFeature({ getFastUrls, setFastUrls, showToast }) {
  function openModal(item = null) {
    $("fastUrlModalTitle").textContent = item ? "Edit Fast Open URL" : "Add Fast Open URL";
    $("fastUrlId").value = item?.id || "";
    $("fastUrlLabel").value = item?.label || "";
    $("fastUrlValue").value = item?.url || "";
    $("fastUrlColor").value = item?.color || "#7c73ff";
    $("fastUrlDialog").showModal();
  }

  function render() {
    const fastUrls = getFastUrls();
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
      tile.append(dot, label, domain, actions);
      grid.append(tile);
    }
  }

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
