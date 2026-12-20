# Tab Counter v2.1

A lightweight Manifest V3 Chrome/Edge extension that tracks open tabs, monitors session peaks, provides a full analytics dashboard, and transforms your New Tab page into a customizable developer workspace.

## What's New in v2.1.0

- **Fast Open URLs Overhaul**
  - **Full-Width Mode**: Spans the full workspace width by default (toggleable from the card header or Customize Drawer)
  - **Automatic Favicons**: Loads site favicons via Chrome's local MV3 `_favicon` API (plus saved tab favicons or optional custom icon URL) with colored letter fallback
  - **3 View Modes**: Switch between **Icon View** (default: large icon + title, URL revealed on hover), **Card View**, and **List View**
  - **Live Search**: Instant search box inside Fast Open URLs filtering by title, domain, or URL
  - **Fast Open CSS SDK**: Full styling freedom via `--fo-*` CSS custom properties, stable `.fo-*` / `[data-fo-view]` selectors, built-in presets, and a live Custom CSS editor in the Customize Drawer
- **Cleaner Default Popup**
  - **7-Day Peak Trend**, **Browser Sessions**, and **Warning Threshold** are now toggled **off by default** for a compact, distraction-free popup — toggle any of them back on anytime via the `⚙` button in the popup header

## What's New in v2.0.0

- **Redesigned Popup UI/UX**
  - Clean token-based CSS with **System / Dark / Light** theme switcher
  - Live **warning threshold** banner & progress bar inside the popup (matches the toolbar badge)
  - Quick preset chips (`Off`, `15`, `25`, `50`) with inline save confirmation
  - **7-day proportional bar chart** for session start day peaks
  - Window totals (`This window` + total open windows) & session duration tracking
  - Persistent **Undo Clear** stored in `chrome.storage.local`
  - One-click buttons to open **Analytics Dashboard** and **New Tab Workspace**

- **Analytics Dashboard (`analytics.html`)**
  - KPI cards: Open Tabs Now, Open Windows, Session Peak, All-Time Peak, Avg Session Peak
  - **14-day Daily Peak Trend** interactive bar chart
  - **Top Open Domains** breakdown with percentage bars
  - **Open Windows** list with pinned counts, active tab preview, and **Focus** button
  - Full **Session History** table (up to 30 sessions) with relative peak bars
  - **Export JSON** and **Export CSV**

- **Developer New Tab Workspace (`newtab.html`)**
  - **Colored & Custom Backgrounds**: 8 curated dark/light gradient themes, custom hex color picker, and optional subtle dot-grid texture
  - **Live Open Tabs Search**: Filter all currently open tabs by title, URL, or domain (`/` or `Ctrl+K`), click to switch/focus, or close tabs inline
  - **Fast Open URLs**: Assignable speed-dial shortcuts (add, edit, delete, custom accent color)
  - **Most Used & Quick Reach**: Switch between browser **Top Sites** and prioritized **Active / Pinned / Audio** open tabs
  - **Smart Developer Bookmarks**: Reads your browser bookmarks and auto-categorizes them into *Repos & Git*, *Docs & Ref*, *Local & Dev*, *Tools & Design*, and *Other* with live search
  - **Quick Notes & Snippets**: Auto-saving local scratchpad plus CRUD code snippets with tags and one-click copy
  - **Customize Drawer**: Toggle any widget on/off and customize appearance anytime

## Permissions

| Permission | Why it's needed |
| --- | --- |
| `storage` | Saves session history, settings, undo backup, notes, snippets, fast-open URLs, and theme preferences locally. |
| `tabs` | Reads open tab counts, domains, titles, URLs, and lets you focus or close tabs from search and analytics. |
| `bookmarks` | Displays and smartly categorizes your existing browser bookmarks on the New Tab page. |
| `topSites` | Shows your most visited sites in the Quick Reach widget. |
| `favicon` | Loads local cached favicons for your saved Fast Open URLs via Chrome's MV3 `_favicon` endpoint. |

All data stays **100% local** in your browser — no tracking, no external servers, no CDN requests.

## Installation (Load Unpacked)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/JadaanDev/Tab-Counter.git
   ```
2. Open Chrome or Edge and navigate to:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the repository folder.
5. Pin **Tab Counter** to your toolbar!

## Running Tests

Requires Node.js 18+:

```bash
node --test tests/background.test.js
```

## Project Structure

```text
├── manifest.json                      # MV3 manifest (v2.1.0)
├── README.md
├── assets/
│   └── icons/                         # Extension icons (16, 32, 48, 128)
├── src/
│   ├── background/
│   │   └── index.js                   # Service worker: tab queue, badge, undo, messages
│   ├── shared/
│   │   ├── constants.js               # Storage keys, presets, default items
│   │   ├── format.js                  # Date, time, duration, URL & domain helpers
│   │   ├── theme.js                   # Dark/Light theme & color contrast helpers
│   │   └── styles/base.css            # Shared CSS reset & custom scrollbars
│   └── pages/
│       ├── popup/
│       │   ├── popup.html / .css / .js
│       │   └── styles/                # tokens.css, components.css
│       ├── analytics/
│       │   └── analytics.html / .css / .js
│       └── newtab/
│           ├── newtab.html / .css / .js
│           ├── styles/                # layout.css, widgets.css, overlays.css
│           └── features/              # openTabs, fastOpen, mostUsed, bookmarks, notesSnippets, customize
└── tests/
    └── background.test.js             # Node test suite for service worker logic
```

## License

MIT — feel free to customize and fork.
