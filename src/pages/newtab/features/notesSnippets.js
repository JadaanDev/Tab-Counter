import { NOTES_KEY, SNIPPETS_KEY, DEFAULT_SNIPPETS } from "../../../shared/constants.js";

const $ = id => document.getElementById(id);

export function createNotesSnippetsFeature({ showToast }) {
  let snippets = [...DEFAULT_SNIPPETS];
  let noteSaveTimer = null;

  function openSnippetModal(item = null) {
    $("snippetModalTitle").textContent = item ? "Edit Snippet" : "New Snippet";
    $("snippetId").value = item?.id || "";
    $("snippetTitle").value = item?.title || "";
    $("snippetTag").value = item?.tag || "";
    $("snippetCode").value = item?.code || "";
    $("snippetDialog").showModal();
  }

  function renderSnippets() {
    const q = $("snippetSearchInput").value.trim().toLowerCase();
    const list = $("snippetsList");
    list.replaceChildren();

    const filtered = snippets.filter(
      s => !q || `${s.title} ${s.tag || ""} ${s.code}`.toLowerCase().includes(q)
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

  function hydrate(noteValue, storedSnippets) {
    $("quickNoteArea").value = typeof noteValue === "string" ? noteValue : "";
    snippets = Array.isArray(storedSnippets) ? storedSnippets : [...DEFAULT_SNIPPETS];
    renderSnippets();
  }

  $("snippetSearchInput").addEventListener("input", renderSnippets);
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
      $("noteSavedAt").textContent = `Saved ${new Date().toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit"
      })}`;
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

  return { hydrate };
}
