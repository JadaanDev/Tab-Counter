import { PIN_COLORS } from "./constants.js";

export function formatDate(ts, withYear = false) {
  const date = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(
    undefined,
    withYear ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", day: "numeric" }
  );
}

export function formatShortDay(ts) {
  const date = new Date(ts);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  return date.toLocaleDateString(undefined, { weekday: "short" });
}

export function formatShortDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function formatDuration(startTs, endTs, fallback = "") {
  if (!endTs || endTs <= startTs) return fallback;
  const mins = Math.round((endTs - startTs) / 60000);
  if (mins < 1) return "<1m";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function getDomain(url = "", includeProtocolForInternal = false) {
  try {
    const parsed = new URL(url);
    if (
      includeProtocolForInternal &&
      (parsed.protocol === "chrome:" || parsed.protocol === "chrome-extension:")
    ) {
      return `${parsed.protocol}//${parsed.hostname || "internal"}`;
    }
    return parsed.hostname.replace(/^www\./, "") || (includeProtocolForInternal ? parsed.protocol : url);
  } catch {
    return includeProtocolForInternal ? "Other" : url;
  }
}

export function safeDecodeUrl(url = "") {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}

export function isPinnableUrl(url = "") {
  return /^https?:\/\//i.test(url);
}

export function pickColorForDomain(domain) {
  let hash = 0;
  for (let i = 0; i < domain.length; i++) hash = (hash * 31 + domain.charCodeAt(i)) | 0;
  return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
}

export function truncateLabel(title, maxLen = 28) {
  const clean = (title || "").trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

export function isPrivateHostname(hostname = "") {
  const h = hostname.toLowerCase();
  return (
    !h ||
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".localhost") ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
    h === "::1"
  );
}

export function getChromeFaviconUrl(url = "", size = 64) {
  if (!isPinnableUrl(url)) return "";
  try {
    if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
      const favUrl = new URL(chrome.runtime.getURL("/_favicon/"));
      favUrl.searchParams.set("pageUrl", url);
      favUrl.searchParams.set("size", String(size));
      return favUrl.toString();
    }
  } catch {
    // ignore outside extension context
  }
  return "";
}

export function getFaviconCandidates(url = "", savedFavIconUrl = "", liveTabFavIconUrl = "") {
  const list = [];
  const pushUnique = src => {
    const clean = (src || "").trim();
    if (clean && !list.includes(clean)) list.push(clean);
  };

  pushUnique(savedFavIconUrl);
  pushUnique(liveTabFavIconUrl);

  if (isPinnableUrl(url)) {
    try {
      const parsed = new URL(url);
      const isPrivate = isPrivateHostname(parsed.hostname);
      if (!isPrivate) {
        pushUnique(`https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(parsed.origin)}`);
      }
      pushUnique(getChromeFaviconUrl(url, 64));
      pushUnique(`${parsed.origin}/favicon.ico`);
    } catch {
      pushUnique(getChromeFaviconUrl(url, 64));
    }
  }

  return list;
}
