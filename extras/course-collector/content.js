(() => {
  const STORE_KEY = "courses";
  const SETTINGS_KEY = "settings";
  const DEFAULT_MARKER = "Finished\\s*\\d+\\s*out\\s*of\\s*\\d+\\s*(lectures|lessons)";
  const LABEL = /^(you own this!?|course|bundle|path|book|game asset pack|asset pack|beginner|intermediate|advanced|all levels|\d+(\.\d+)?\s*(hrs?|hours?|mins?|minutes?)|finished.*|\d+|out of|lectures|lessons|continue|view|start)$/i;

  let marker = new RegExp(DEFAULT_MARKER, "i");
  let enabled = true;
  let badge = null;
  let scanTimer = null;

  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

  function textOf(el) {
    const parts = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) parts.push(w.currentNode.nodeValue);
    return clean(parts.join(" "));
  }

  function countMarkers(text) {
    const g = new RegExp(marker.source, "gi");
    return (text.match(g) || []).length;
  }

  // Smallest elements whose text contains the progress line.
  function markerElements() {
    const out = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (el.closest("#cc-badge")) continue;
      const raw = el.textContent;
      if (!raw || raw.length > 400 || !/out\s*of/i.test(raw)) continue;
      const t = textOf(el);
      if (!marker.test(t)) continue;
      const childHas = [...el.children].some((c) => marker.test(textOf(c)));
      if (!childHas) out.push(el);
    }
    return out;
  }

  // Climb to the largest ancestor that still holds exactly one course.
  function cardFor(el) {
    let card = el;
    while (card.parentElement && card.parentElement !== document.body) {
      if (countMarkers(textOf(card.parentElement)) !== 1) break;
      card = card.parentElement;
    }
    return card;
  }

  function titleFor(card) {
    const heads = card.querySelectorAll("h1,h2,h3,h4,h5,h6,[class*='title' i],[class*='name' i]");
    for (const h of heads) {
      const t = clean(h.getAttribute("title")) || textOf(h);
      if (t.length >= 4 && t.length <= 250 && !LABEL.test(t) && !marker.test(t)) return t;
    }
    let best = "";
    for (const el of card.querySelectorAll("*")) {
      if (el.children.length) continue;
      const t = clean(el.getAttribute("title")) || textOf(el);
      if (t.length < 6 || t.length > 250 || LABEL.test(t) || marker.test(t)) continue;
      if (t.length > best.length) best = t;
    }
    if (best) return best;
    const img = card.querySelector("img[alt]");
    return img ? clean(img.getAttribute("alt")) : null;
  }

  function detailsFor(card) {
    const text = textOf(card);
    const prog = text.match(/Finished\s*(\d+)\s*out\s*of\s*(\d+)/i);
    const hours = text.match(/(\d+(?:\.\d+)?)\s*(hrs?|hours?)/i);
    const level = text.match(/\b(Beginner|Intermediate|Advanced|All levels)\b/i);
    const type = text.match(/\b(Course|Bundle|Path|Book|Asset Pack)\b/i);
    const link = card.querySelector("a[href]") || card.closest("a[href]");
    let url = "";
    if (link) {
      try { url = new URL(link.getAttribute("href"), location.href).toString(); } catch {}
    }
    return {
      type: type ? type[1] : "",
      hours: hours ? hours[1] : "",
      level: level ? level[1] : "",
      lectures: prog ? +prog[2] : "",
      url
    };
  }

  async function scan() {
    if (!enabled || !document.body) return;
    const found = {};
    for (const el of markerElements()) {
      const card = cardFor(el);
      const title = titleFor(card);
      if (!title) continue;
      found[title.toLowerCase()] = { title, ...detailsFor(card) };
    }
    const data = await chrome.storage.local.get(STORE_KEY);
    const store = data[STORE_KEY] || {};
    const now = new Date().toISOString();
    for (const [key, c] of Object.entries(found)) {
      const old = store[key];
      const { finished: _drop, ...prev } = old || {};
      store[key] = { ...prev, ...c, firstSeen: old ? old.firstSeen : now, lastSeen: now };
    }
    if (Object.keys(found).length) await chrome.storage.local.set({ [STORE_KEY]: store });
    updateBadge(Object.keys(store).length, Object.keys(found).length);
  }

  function updateBadge(total, onPage) {
    if (!enabled) {
      if (badge) badge.remove();
      badge = null;
      return;
    }
    if (!badge) {
      badge = document.createElement("div");
      badge.id = "cc-badge";
      badge.style.cssText =
        "position:fixed;bottom:16px;left:16px;z-index:2147483647;background:#111;color:#fff;" +
        "font:13px/1.3 system-ui,sans-serif;padding:8px 12px;border-radius:8px;opacity:.85;pointer-events:none";
      document.documentElement.appendChild(badge);
    }
    badge.textContent = `Course Collector: ${total} saved (${onPage} on this page)`;
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 500);
  }

  async function autoScroll() {
    let lastHeight = -1;
    let stable = 0;
    while (stable < 4) {
      window.scrollBy(0, window.innerHeight * 0.8);
      await new Promise((r) => setTimeout(r, 900));
      await scan();
      const h = document.documentElement.scrollHeight;
      const atBottom = window.innerHeight + window.scrollY >= h - 4;
      if (atBottom && h === lastHeight) stable++;
      else stable = 0;
      lastHeight = h;
    }
  }

  chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
    if (msg && msg.type === "autoScroll") {
      autoScroll().then(() => sendResponse({ done: true }));
      return true;
    }
    if (msg && msg.type === "scanNow") {
      scan().then(() => sendResponse({ done: true }));
      return true;
    }
  });

  function applySettings(s) {
    try { marker = new RegExp((s && s.marker) || DEFAULT_MARKER, "i"); } catch { marker = new RegExp(DEFAULT_MARKER, "i"); }
    enabled = !s || s.enabled !== false;
  }

  chrome.storage.local.get(SETTINGS_KEY).then((d) => {
    applySettings(d[SETTINGS_KEY]);
    scan();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes[SETTINGS_KEY]) {
      applySettings(changes[SETTINGS_KEY].newValue);
      if (!enabled) updateBadge();
      else scheduleScan();
    }
  });

  window.addEventListener("scroll", scheduleScan, { passive: true });
  new MutationObserver((muts) => {
    if (muts.every((m) => badge && badge.contains(m.target))) return;
    scheduleScan();
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
