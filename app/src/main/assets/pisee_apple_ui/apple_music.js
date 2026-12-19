(() => {
  "use strict";

  if (window.__PISEE_UI_V2__) return;
  window.__PISEE_UI_V2__ = true;

  const APP_ID = "pisee-native-shell";
  const state = {
    tab: "listen",
    playerOpen: false,
    sheet: "",
    searchTerm: "",
    isPlaying: false,
    current: { title: "Pilih lagu untuk mulai mendengarkan", artist: "Pisee", artwork: "", album: "" },
    items: [],
    shelves: [],
    indonesiaTracks: [],
    indonesiaUpdatedAt: "",
    indonesiaSource: "",
    indonesiaLoading: false,
    indonesiaError: "",
    indonesiaExpanded: false,
    queue: [],
    currentLyric: "",
    reduceMotion: false,
    appearance: "light",
    libraryFilter: "recent",
    lastRoute: "",
    hasTrack: false,
    lite: true,
    pendingOpenPlayer: false,
    kicks: 0,
    page: null,
    feed: {
      apiOk: false,
      home: { shelves: [], loading: false, loaded: false, error: "" },
      explore: { shelves: [], loading: false, loaded: false, error: "" },
      search: { term: "", shelves: [], loading: false, error: "" }
    }
  };
  try { state.lite = localStorage.getItem("pisee:lite") !== "0"; } catch (_) { /* storage unavailable */ }

  const ICONS = {
    listen: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    browse: '<circle cx="11" cy="11" r="7.5"/><path d="m16.5 16.5 4 4"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8M2.8 2.8a13 13 0 0 0 0 18.4M21.2 2.8a13 13 0 0 1 0 18.4"/>',
    library: '<path d="M4 4v16M9 4v16M14 5v14M19 4v16"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="m16.5 16.5 4 4"/>',
    play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5h3v14H8zM15 5h3v14h-3z" fill="currentColor" stroke="none"/>',
    next: '<path d="M5 5v14l10-7zM18 5v14"/>',
    previous: '<path d="M19 5v14L9 12zM6 5v14"/>',
    shuffle: '<path d="m3 7 2-2 14 14 2-2M17 5h4v4M3 17l2 2 5-5M17 19h4v-4"/>',
    repeat: '<path d="m17 2 4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4M21 13v3a2 2 0 0 1-2 2H3"/>',
    heart: '<path d="M20.8 8.8c0 5.2-8.8 10.2-8.8 10.2S3.2 14 3.2 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    queue: '<path d="M4 6h16M4 12h16M4 18h10"/><path d="m18 16 3 2-3 2z"/>',
    lyrics: '<path d="M4 5h16M4 10h12M4 15h16M4 20h9"/>',
    cast: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 21h18M7 18l-3 3M3 15h.01"/>',
    volume: '<path d="M4 10v4h4l5 4V6l-5 4zM17 9a5 5 0 0 1 0 6M19.5 6.5a9 9 0 0 1 0 11"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.9.2l-.2.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.6-1.1 1.7 1.7 0 0 0-1.6 1.1l-.1.2H6.1l-.1-.2a1.7 1.7 0 0 0-1.9-.2l-.2.1-1.6-2.8.1-.1A1.7 1.7 0 0 0 2.7 15l-.1-.2v-3.2l.2-.1A1.7 1.7 0 0 0 3.9 10a1.7 1.7 0 0 0-1.1-1.6l-.2-.1 1.6-2.8.2.1a1.7 1.7 0 0 0 1.9-.2l.1-.2h3.2l.1.2a1.7 1.7 0 0 0 1.6 1.1 1.7 1.7 0 0 0 1.6-1.1l.1-.2h3.2l.2.2a1.7 1.7 0 0 0 1.9.2l.2-.1 1.6 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9l.1.2v3.2z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    sparkle: '<path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    dots: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    external: '<path d="M14 4h6v6M20 4 10 14"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
    moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    shuffleSmall: '<path d="m3 7 2-2 14 14 2-2M17 5h4v4M3 17l2 2 5-5"/>',
    playCircle: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z" fill="currentColor" stroke="none"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    device: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7.4 6.6 4.4"/>'
  };

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  function icon(name, size = 22, extra = "") {
    return `<svg class="p-icon ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.music}</svg>`;
  }

  function textOf(element, selectors) {
    for (const selector of selectors) {
      const found = element.querySelector(selector);
      const text = (found?.innerText || found?.textContent || "").trim();
      if (text) return text.replace(/\s+/g, " ");
    }
    return "";
  }

  function imageOf(element) {
    const img = element.querySelector("img");
    const src = img && (img.currentSrc || img.src || img.getAttribute("src"));
    return src && /^https?:/i.test(src) ? src : "";
  }

  function collectMusicData() {
    if (state.feed.apiOk) return;
    const shelfNodes = Array.from(document.querySelectorAll(
      "ytmusic-carousel-shelf-renderer, ytmusic-shelf-renderer, ytmusic-grid-renderer, ytmusic-section-list-renderer"
    ));
    const shelves = [];
    const allItems = [];
    const seen = new Set();

    shelfNodes.forEach((shelf, shelfIndex) => {
      const title = textOf(shelf, ["#title", "h2", "yt-formatted-string.title", ".title"]) ||
        (shelfIndex === 0 ? "Pilihan untukmu" : "Musik pilihan");
      const itemNodes = Array.from(shelf.querySelectorAll(
        "ytmusic-two-row-item-renderer, ytmusic-responsive-list-item-renderer, ytmusic-grid-item-renderer, ytmusic-playlist-shelf-renderer, ytmusic-rich-item-renderer"
      ));
      const items = [];
      itemNodes.forEach((node) => {
        const titleText = textOf(node, [".title", "#title", "h3", "yt-formatted-string[title]", "a[title]"]);
        if (!titleText || seen.has(titleText.toLowerCase())) return;
        seen.add(titleText.toLowerCase());
        const subtitle = textOf(node, [".subtitle", "#subtitle", ".secondary-flex-columns", "yt-formatted-string.subtitle"]);
        const image = imageOf(node);
        const clickable = node.querySelector("a[href]") || node;
        const item = { title: titleText, subtitle: subtitle || "Pisee selection", image, node: clickable, kind: node.tagName.toLowerCase() };
        items.push(item);
        allItems.push(item);
      });
      if (items.length) shelves.push({ title, items: items.slice(0, 14) });
    });

    state.shelves = shelves.slice(0, 8);
    state.items = allItems.slice(0, 60);
  }

  function currentTrack() {
    const local = window.__PISEE_LOCAL_API;
    if (local && local.active && local.active()) {
      const track = local.getCurrent ? local.getCurrent() : null;
      if (track) {
        state.current = {
          title: track.title || "Musik offline",
          artist: track.artist || "Artis tidak diketahui",
          album: track.album || "Musik di perangkat",
          artwork: track.artwork || ""
        };
        state.isPlaying = Boolean(local.isPlaying && local.isPlaying());
        state.hasTrack = true;
        return state.current;
      }
    }
    const bar = document.querySelector("ytmusic-player-bar");
    if (!bar) { state.hasTrack = false; return state.current; }
    const title = textOf(bar, [".title", "#title", ".content-info-wrapper .title", "yt-formatted-string.title"]);
    const artist = textOf(bar, [".subtitle", "#subtitle", ".content-info-wrapper .subtitle", "yt-formatted-string.subtitle"]);
    const image = imageOf(bar);
    state.hasTrack = Boolean(title);
    const video = mediaElement();
    if (video && state.hasTrack) {
      state.isPlaying = !video.paused && !video.ended;
    } else {
      const playButton = bar.querySelector("#play-pause-button, button[aria-label*=Play], button[aria-label*=Pause]");
      const label = (playButton?.getAttribute("aria-label") || "").toLowerCase();
      state.isPlaying = label.includes("pause") || playButton?.getAttribute("title")?.toLowerCase().includes("pause") || false;
    }
    if (title && title !== state.current.title) state.current.artwork = image || "";
    if (title) state.current.title = title;
    if (artist) state.current.artist = artist;
    if (image) state.current.artwork = image;
    state.current.album = textOf(bar, [".album", "[class*=album]"]) || "";
    return state.current;
  }

  function currentProgress() {
    const local = window.__PISEE_LOCAL_API;
    if (local && local.active && local.active()) return Number(local.getProgress?.() || 0);
    const media = mediaElement();
    if (media && Number.isFinite(media.duration) && media.duration > 0) {
      return Math.max(0, Math.min(100, media.currentTime / media.duration * 100));
    }
    const progress = document.querySelector("ytmusic-player-bar #progress-bar, ytmusic-player-bar #progress-bar-container, #progress-bar");
    if (!progress) return 0;
    const slider = progress.querySelector("[aria-valuenow], input[type=range]") || progress;
    const value = Number(slider.getAttribute("aria-valuenow") || slider.value || 0);
    const max = Number(slider.getAttribute("aria-valuemax") || slider.max || 100);
    return max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
  }

  function clickOriginal(selectors) {
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      if (node && node.offsetParent !== null) {
        node.click();
        return true;
      }
    }
    // Controls of the hidden player can be present but not laid out; clicking still works.
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      if (node) {
        node.click();
        return true;
      }
    }
    return false;
  }

  function findOriginalByText(text) {
    if (!text) return null;
    const candidates = Array.from(document.querySelectorAll(
      "ytmusic-two-row-item-renderer, ytmusic-responsive-list-item-renderer, ytmusic-grid-item-renderer, ytmusic-guide-entry-renderer, a"
    ));
    return candidates.find((node) => {
      const label = (node.innerText || node.textContent || "").replace(/\s+/g, " ").trim();
      return label === text || label.startsWith(`${text} `);
    }) || null;
  }

  function routeOriginal(label) {
    const aliases = {
      listen: ["Home", "Beranda", "Listen now"],
      browse: ["Explore", "Jelajahi", "Browse"],
      radio: ["Radio"],
      library: ["Library", "Koleksi"]
    };
    const options = aliases[label] || [];
    const entries = Array.from(document.querySelectorAll("ytmusic-guide-entry-renderer, a, button"));
    const target = entries.find((node) => {
      const t = (node.innerText || node.getAttribute("aria-label") || node.title || "").trim().toLowerCase();
      return options.some((name) => t === name.toLowerCase());
    });
    if (target) target.click();
    state.lastRoute = label;
    window.setTimeout(() => {
      collectMusicData();
      renderContent();
    }, 850);
  }

  function searchOriginal(term) {
    const input = document.querySelector("ytmusic-search-box input#input, ytmusic-search-box input, input[placeholder*='Search' i], input[aria-label*='Search' i]");
    if (!input) return;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (setter) setter.call(input, term); else input.value = term;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
    window.setTimeout(() => { collectMusicData(); renderContent(); }, 950);
  }

  function getLyrics() {
    const customLyrics = window.__PISEE_LYRICS_API?.getLines?.();
    if (Array.isArray(customLyrics) && customLyrics.length) return customLyrics.slice(0, 60);
    const nodes = Array.from(document.querySelectorAll(
      "ytmusic-player-page [class*=lyric], ytmusic-player-page [class*=Lyrics], [class*=lyrics] [class*=line]"
    ));
    return nodes.map((node) => (node.innerText || node.textContent || "").trim()).filter(Boolean).slice(0, 24);
  }

  function getQueue() {
    const local = window.__PISEE_LOCAL_API;
    if (local?.active?.()) {
      return (local.list?.() || []).map(item => ({ title: item.title, artist: item.artist, image: item.artwork || "" })).slice(0, 40);
    }
    const nodes = Array.from(document.querySelectorAll(
      "ytmusic-player-queue-item, ytmusic-player-queue ytmusic-responsive-list-item-renderer, ytmusic-player-queue .song-title"
    ));
    return nodes.map((node) => ({
      title: textOf(node, [".song-title", ".title", "#title"]) || (node.innerText || "").split("\n")[0],
      artist: textOf(node, [".byline", ".subtitle", "#subtitle"]),
      image: imageOf(node)
    })).filter((item) => item.title).slice(0, 40);
  }

  function artworkMarkup(image, title, extra = "") {
    if (image) return `<img class="p-artwork ${extra}" src="${esc(image)}" alt="${esc(title)}" loading="lazy">`;
    return `<div class="p-artwork p-artwork-fallback ${extra}">${icon("music", 34)}</div>`;
  }

  function cardMarkup(item, index, compact = false) {
    return `<button class="p-card ${compact ? "p-card-compact" : ""}" data-action="open-item" data-index="${index}" aria-label="Putar ${esc(item.title)}">
      ${artworkMarkup(item.image, item.title)}
      <span class="p-card-title">${esc(item.title)}</span>
      <span class="p-card-subtitle">${esc(item.subtitle || "Pisee selection")}</span>
    </button>`;
  }


  function formatChartDate(value) {
    if (!value) return "Diperbarui otomatis";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Diperbarui otomatis";
    return `Diperbarui ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date)}`;
  }

  function indonesiaTrackMarkup(track, index) {
    const artwork = track.image
      ? `<img class="p-id-track-art" src="${esc(track.image)}" alt="${esc(track.title)}" loading="lazy">`
      : `<span class="p-id-track-art p-id-track-fallback">${icon("music", 19)}</span>`;
    return `<button class="p-id-track" data-action="play-indonesia-trend" data-trend-index="${index}" aria-label="Cari ${esc(track.title)} oleh ${esc(track.artist)} di YouTube Music">
      <span class="p-id-track-rank">${index + 1}</span>${artwork}
      <span class="p-id-track-copy"><strong>${esc(track.title)}</strong><small>${esc(track.artist)}</small></span>
      <span class="p-id-track-more">${icon("playCircle", 20)}</span>
    </button>`;
  }

  function renderIndonesiaTrending() {
    const tracks = state.indonesiaTracks || [];
    const visible = state.indonesiaExpanded ? tracks : tracks.slice(0, 12);
    let body = "";
    if (state.indonesiaLoading && !tracks.length) {
      body = `<div class="p-id-loading"><span class="p-id-spinner"></span><span>Memuat chart lagu Indonesia…</span></div>`;
    } else if (tracks.length) {
      body = `<div class="p-id-track-list">${visible.map(indonesiaTrackMarkup).join("")}</div>
        <div class="p-id-chart-footer"><span>${tracks.length} lagu · ${esc(state.indonesiaSource || "Chart Indonesia")}</span>
        ${tracks.length > 12 ? `<button data-action="toggle-indonesia-chart">${state.indonesiaExpanded ? "Tampilkan lebih sedikit" : "Lihat 100 lagu"} ${icon("chevronRight", 14)}</button>` : ""}</div>`;
    } else {
      body = `<div class="p-id-empty"><p>${esc(state.indonesiaError || "Chart Indonesia belum tersedia. Periksa koneksi internet lalu coba lagi.")}</p><button data-action="refresh-indonesia-chart">Coba lagi</button></div>`;
    }
    return `<section class="p-indonesia-trending" aria-label="Trending musik Indonesia">
      <div class="p-id-heading"><div><span class="p-eyebrow">🇮🇩 INDONESIA · CHART LOKAL</span><h2>Trending Indonesia</h2><p>100 lagu terpopuler di chart musik Indonesia.</p><small>${esc(formatChartDate(state.indonesiaUpdatedAt))}</small></div>
      <button class="p-id-refresh" data-action="refresh-indonesia-chart" aria-label="Perbarui chart Indonesia">${icon("repeat", 18)}</button></div>
      ${body}
    </section>`;
  }

  function loadIndonesiaChart(force = false) {
    if (state.indonesiaLoading && !force) return;
    if (!force && state.indonesiaTracks.length && state.indonesiaLoadedAt && Date.now() - state.indonesiaLoadedAt < 30 * 60 * 1000) return;
    state.indonesiaLoading = true;
    state.indonesiaError = "";
    if (document.getElementById(APP_ID) && (state.tab === "listen" || state.tab === "browse")) renderContent();
    if (!globalThis.browser?.runtime?.sendMessage) {
      state.indonesiaLoading = false;
      state.indonesiaError = "Layanan chart tidak dapat dihubungi dari ekstensi Pisee.";
      if (document.getElementById(APP_ID)) renderContent();
      return;
    }
    browser.runtime.sendMessage({ type: "pisee:indonesia-chart" }).then((result) => {
      state.indonesiaLoading = false;
      if (result?.ok && Array.isArray(result.tracks)) {
        state.indonesiaTracks = result.tracks.map((track) => ({ ...track, subtitle: track.artist, kind: "indonesia-chart" }));
        state.indonesiaUpdatedAt = result.updatedAt || result.fetchedAt || "";
        state.indonesiaSource = result.source || "Chart Indonesia";
        state.indonesiaLoadedAt = Date.now();
        state.indonesiaError = "";
      } else {
        state.indonesiaError = result?.error || "Chart Indonesia tidak dapat dimuat saat ini.";
      }
      if (document.getElementById(APP_ID) && (state.tab === "listen" || state.tab === "browse")) renderContent();
    }).catch((error) => {
      state.indonesiaLoading = false;
      state.indonesiaError = error?.message || "Tidak dapat menghubungi chart Indonesia.";
      if (document.getElementById(APP_ID) && (state.tab === "listen" || state.tab === "browse")) renderContent();
    });
  }

  // ===== Pisee feed ====================================================
  // Loads many shelves (home, explore, moods & genres, search) straight from
  // the music service instead of scraping whatever the hidden page rendered.
  const API_BASE = "https://music.youtube.com/youtubei/v1/";
  const OPEN_PLAYER_KEY = "pisee:open-player";
  const TILE_CLASSES = ["p-tile-red", "p-tile-purple", "p-tile-orange", "p-tile-blue"];
  const feedRegistry = new Map();
  let feedSeq = 0;
  let pageToken = 0;
  let apiContextCache = null;

  const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const isVideoId = (value) => typeof value === "string" && /^[\w-]{11}$/.test(value);
  const isPlaylistId = (value) => typeof value === "string" && value.length > 2;

  function ytcfgValue(key) {
    try {
      const cfg = window.wrappedJSObject && window.wrappedJSObject.ytcfg;
      if (cfg && typeof cfg.get === "function") {
        const value = cfg.get(key);
        if (value !== undefined && value !== null) return value;
      }
    } catch (_) { /* fall through to the page scripts */ }
    try {
      const pattern = new RegExp(`"${key}":\\s*"([^"]+)"`);
      for (const script of Array.from(document.scripts)) {
        const text = script.textContent;
        if (!text || !text.includes(key)) continue;
        const match = pattern.exec(text);
        if (match) return match[1];
      }
    } catch (_) { /* no config available */ }
    return undefined;
  }

  function apiContext() {
    if (apiContextCache) return apiContextCache;
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const fallbackVersion = `1.${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}.01.00`;
    const version = String(ytcfgValue("INNERTUBE_CONTEXT_CLIENT_VERSION") || fallbackVersion);
    const visitorData = ytcfgValue("VISITOR_DATA");
    const client = { clientName: "WEB_REMIX", clientVersion: version, hl: "id", gl: "ID" };
    if (typeof visitorData === "string" && visitorData) client.visitorData = visitorData;
    apiContextCache = { client, user: {} };
    return apiContextCache;
  }

  async function sapisidAuthHeader() {
    try {
      const match = /(?:^|;\s*)(?:SAPISID|__Secure-3PAPISID)=([^;]+)/.exec(document.cookie || "");
      if (!match || !window.crypto || !window.crypto.subtle) return "";
      const stamp = Math.floor(Date.now() / 1000);
      const data = new TextEncoder().encode(`${stamp} ${match[1]} ${location.origin}`);
      const digest = await window.crypto.subtle.digest("SHA-1", data);
      const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      return `SAPISIDHASH ${stamp}_${hex}`;
    } catch (_) {
      return "";
    }
  }

  async function apiPost(endpoint, body, query = "") {
    const context = apiContext();
    const url = `${API_BASE}${endpoint}?prettyPrint=false${query}`;
    const payload = JSON.stringify({ context, ...body });
    const auth = await sapisidAuthHeader();
    const attempts = auth ? [auth, ""] : [""];
    let lastError = new Error("Layanan musik tidak merespons");
    for (const authorization of attempts) {
      const headers = {
        "Content-Type": "application/json",
        "X-Youtube-Client-Name": "67",
        "X-Youtube-Client-Version": context.client.clientVersion
      };
      if (context.client.visitorData) headers["X-Goog-Visitor-Id"] = context.client.visitorData;
      if (authorization) {
        headers.Authorization = authorization;
        headers["X-Goog-AuthUser"] = "0";
        headers["X-Origin"] = location.origin;
      }
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers,
          body: payload,
          credentials: "include",
          signal: controller.signal
        });
        if (response.ok) return await response.json();
        lastError = new Error(`HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
      } finally {
        window.clearTimeout(timer);
      }
    }
    throw lastError;
  }

  function runsText(node) {
    if (!node) return "";
    if (Array.isArray(node.runs)) return node.runs.map((run) => (run && run.text) || "").join("").trim();
    return typeof node.simpleText === "string" ? node.simpleText.trim() : "";
  }

  function findFirst(root, key, valid, limit = 800) {
    const stack = [root];
    let visited = 0;
    while (stack.length && visited++ < limit) {
      const node = stack.pop();
      if (!node || typeof node !== "object") continue;
      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0; i--) stack.push(node[i]);
        continue;
      }
      if (node[key] !== undefined && valid(node[key])) return node[key];
      const keys = Object.keys(node);
      for (let i = keys.length - 1; i >= 0; i--) {
        const child = node[keys[i]];
        if (child && typeof child === "object") stack.push(child);
      }
    }
    return undefined;
  }

  function thumbUrl(thumbs) {
    if (!Array.isArray(thumbs)) return "";
    const sorted = thumbs.filter((t) => t && t.url).sort((a, b) => (a.width || 0) - (b.width || 0));
    const pick = sorted.find((t) => (t.width || 0) >= 200) || sorted[sorted.length - 1];
    let url = (pick && pick.url) || "";
    if (url.startsWith("//")) url = `https:${url}`;
    if (!/^https?:/i.test(url)) return "";
    return url.replace(/=w\d+-h\d+/, "=w256-h256");
  }

  function playableOf(renderer) {
    const scopes = [renderer.overlay, renderer.thumbnailOverlay, renderer.navigationEndpoint, renderer.title, renderer.flexColumns];
    let videoId = renderer.playlistItemData && isVideoId(renderer.playlistItemData.videoId) ? renderer.playlistItemData.videoId : "";
    let playlistId = "";
    for (const scope of scopes) {
      if (!scope) continue;
      const watch = findFirst(scope, "watchEndpoint", isObject, 300);
      if (watch && isVideoId(watch.videoId)) {
        videoId = videoId || watch.videoId;
        playlistId = playlistId || (isPlaylistId(watch.playlistId) ? watch.playlistId : "");
        break;
      }
      const list = findFirst(scope, "watchPlaylistEndpoint", isObject, 300);
      if (list && isPlaylistId(list.playlistId)) {
        playlistId = list.playlistId;
        break;
      }
    }
    return { videoId, playlistId };
  }

  function parseFeedItem(kind, renderer) {
    if (!renderer) return null;
    let title = "";
    let subtitle = "";
    if (kind === "musicResponsiveListItemRenderer") {
      const columns = (renderer.flexColumns || []).map((col) => runsText(col && col.musicResponsiveListItemFlexColumnRenderer && col.musicResponsiveListItemFlexColumnRenderer.text));
      title = columns[0] || "";
      subtitle = columns.slice(1).filter(Boolean).join(" · ");
    } else if (kind === "musicNavigationButtonRenderer") {
      title = runsText(renderer.buttonText);
    } else {
      title = runsText(renderer.title);
      subtitle = runsText(renderer.subtitle);
    }
    if (!title) return null;
    const image = thumbUrl(findFirst(renderer, "thumbnails", Array.isArray, 400));
    const playable = playableOf(renderer);
    let api = null;
    if (playable.videoId || playable.playlistId) {
      api = { kind: "play", videoId: playable.videoId, playlistId: playable.playlistId };
    } else {
      const own = (renderer.navigationEndpoint && renderer.navigationEndpoint.browseEndpoint) ||
        (renderer.clickCommand && renderer.clickCommand.browseEndpoint) ||
        findFirst(renderer.title || renderer.flexColumns, "browseEndpoint", isObject, 300);
      if (own && typeof own.browseId === "string" && own.browseId) {
        api = { kind: "browse", browseId: own.browseId, params: typeof own.params === "string" ? own.params : "" };
      }
    }
    if (!api) return null;
    return { title, subtitle, image, kind, api, navButton: kind === "musicNavigationButtonRenderer" };
  }

  const ITEM_KEYS = ["musicTwoRowItemRenderer", "musicResponsiveListItemRenderer", "musicNavigationButtonRenderer", "musicMultiRowListItemRenderer"];
  const SHELF_KEYS = ["musicCarouselShelfRenderer", "musicImmersiveCarouselShelfRenderer", "musicShelfRenderer", "musicPlaylistShelfRenderer", "gridRenderer", "musicCardShelfRenderer"];

  function parseEntries(entries) {
    const items = [];
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      if (!isObject(entry)) return;
      for (const key of ITEM_KEYS) {
        if (entry[key]) {
          const item = parseFeedItem(key, entry[key]);
          if (item) items.push(item);
          break;
        }
      }
    });
    return items;
  }

  function parseShelf(key, shelf) {
    if (!isObject(shelf)) return null;
    let title = "";
    let items = [];
    if (key === "musicCardShelfRenderer") {
      title = runsText(shelf.header && shelf.header.musicCardShelfHeaderBasicRenderer && shelf.header.musicCardShelfHeaderBasicRenderer.title) || "Hasil teratas";
      const top = parseFeedItem("musicTwoRowItemRenderer", {
        title: shelf.title,
        subtitle: shelf.subtitle,
        thumbnail: shelf.thumbnail,
        navigationEndpoint: shelf.title && shelf.title.runs && shelf.title.runs[0] && shelf.title.runs[0].navigationEndpoint,
        thumbnailOverlay: shelf.thumbnailOverlay
      });
      if (top) items.push(top);
      items = items.concat(parseEntries(shelf.contents));
    } else {
      const header = shelf.header || {};
      title = runsText(header.musicCarouselShelfBasicHeaderRenderer && header.musicCarouselShelfBasicHeaderRenderer.title) ||
        runsText(header.musicImmersiveCarouselShelfBasicHeaderRenderer && header.musicImmersiveCarouselShelfBasicHeaderRenderer.title) ||
        runsText(header.gridHeaderRenderer && header.gridHeaderRenderer.title) ||
        runsText(header.musicShelfBasicHeaderRenderer && header.musicShelfBasicHeaderRenderer.title) ||
        runsText(shelf.title) || "";
      items = parseEntries(shelf.contents || shelf.items);
    }
    if (!items.length) return null;
    const nav = items.filter((item) => item.navButton).length;
    const list = items.filter((item) => item.kind === "musicResponsiveListItemRenderer").length;
    let layout = "cards";
    if (nav >= items.length * 0.6) layout = "tiles";
    else if (items.length >= 3 && list >= items.length * 0.6) layout = "list";
    return { title: title || "Musik pilihan", items, layout };
  }

  function extractShelves(root) {
    const shelves = [];
    const stack = [root];
    let visited = 0;
    while (stack.length && visited++ < 40000) {
      const node = stack.pop();
      if (!node || typeof node !== "object") continue;
      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0; i--) stack.push(node[i]);
        continue;
      }
      let handled = false;
      for (const key of SHELF_KEYS) {
        if (node[key]) {
          const shelf = parseShelf(key, node[key]);
          if (shelf) shelves.push(shelf);
          handled = true;
        }
      }
      if (handled) continue;
      const keys = Object.keys(node);
      for (let i = keys.length - 1; i >= 0; i--) {
        const child = node[keys[i]];
        if (child && typeof child === "object") stack.push(child);
      }
    }
    return shelves;
  }

  function findContinuation(json) {
    try {
      const direct = json.contents.singleColumnBrowseResultsRenderer.tabs[0].tabRenderer.content.sectionListRenderer.continuations[0].nextContinuationData.continuation;
      if (direct) return direct;
    } catch (_) { /* try the next shape */ }
    try {
      const more = json.continuationContents.sectionListContinuation.continuations[0].nextContinuationData.continuation;
      if (more) return more;
    } catch (_) { /* generic search below */ }
    const next = findFirst(json, "nextContinuationData", isObject, 60000);
    return (next && next.continuation) || "";
  }

  async function fetchShelves(browseId, params, options = {}) {
    const pages = options.pages || 1;
    const body = { browseId };
    if (params) body.params = params;
    let json = await apiPost("browse", body);
    let shelves = extractShelves(json);
    if (options.onPage) options.onPage(shelves);
    let token = findContinuation(json);
    for (let page = 1; token && page < pages; page++) {
      try {
        json = await apiPost("browse", body, `&ctoken=${encodeURIComponent(token)}&continuation=${encodeURIComponent(token)}`);
      } catch (_) {
        break;
      }
      shelves = shelves.concat(extractShelves(json));
      if (options.onPage) options.onPage(shelves);
      token = findContinuation(json);
    }
    return shelves;
  }

  async function fetchSearch(query) {
    const json = await apiPost("search", { query });
    return extractShelves(json);
  }

  function adoptShelves(shelves, maxShelves) {
    const out = [];
    const seenShelves = new Set();
    for (const shelf of shelves) {
      const shelfKey = `${shelf.title}|${shelf.items[0] ? shelf.items[0].title : ""}`.toLowerCase();
      if (seenShelves.has(shelfKey)) continue;
      seenShelves.add(shelfKey);
      const items = [];
      const seen = new Set();
      for (const item of shelf.items) {
        const key = `${item.title}|${item.subtitle}`.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        if (!item.id) {
          item.id = ++feedSeq;
          feedRegistry.set(item.id, item);
        }
        items.push(item);
        if (items.length >= (shelf.layout === "tiles" ? 30 : 20)) break;
      }
      if (items.length) out.push({ title: shelf.title, layout: shelf.layout, items });
      if (out.length >= maxShelves) break;
    }
    return out;
  }

  function renderIfVisible(which) {
    if (!document.getElementById(APP_ID)) return;
    if (which === "page") {
      if (state.page) renderContent();
      return;
    }
    if (state.page) return;
    const tabs = { home: ["listen", "radio"], explore: ["browse"], search: ["search"] }[which] || [];
    if (tabs.includes(state.tab)) renderContent();
  }

  function loadFeed(which, force = false) {
    const feed = state.feed[which];
    if (!feed || feed.loading) return;
    if (!force && feed.loaded) return;
    feed.loading = true;
    feed.error = "";
    const sources = which === "home" ? [["FEmusic_home", 3]] : [["FEmusic_explore", 1], ["FEmusic_moods_and_genres", 1]];
    const maxShelves = which === "home" ? 20 : 26;
    const collected = [];
    (async () => {
      let firstError = null;
      for (const [browseId, pages] of sources) {
        try {
          await fetchShelves(browseId, "", {
            pages,
            onPage: (shelves) => {
              const merged = collected.filter((entry) => entry.source !== browseId).concat(shelves.map((shelf) => ({ source: browseId, shelf })));
              collected.length = 0;
              merged.forEach((entry) => collected.push(entry));
              feed.shelves = adoptShelves(collected.map((entry) => entry.shelf), maxShelves);
              if (feed.shelves.length) {
                feed.loaded = true;
                state.feed.apiOk = true;
                renderIfVisible(which);
              }
            }
          });
        } catch (error) {
          firstError = firstError || error;
        }
      }
      feed.loading = false;
      if (!feed.shelves.length) {
        feed.error = firstError ? "Musik belum bisa dimuat. Periksa koneksi internet lalu coba lagi." : "Belum ada konten yang tersedia saat ini.";
        if (!state.feed.apiOk) collectMusicData();
      }
      renderIfVisible(which);
    })();
  }

  function openFeedItem(id) {
    const item = feedRegistry.get(Number(id));
    if (!item || !item.api) { showToast("Item musik tidak tersedia"); return; }
    if (item.api.kind === "play") playApiItem(item);
    else openFeedPage(item);
  }

  function openFeedPage(item) {
    const token = ++pageToken;
    state.page = { title: item.title, subtitle: item.subtitle || "", shelves: [], loading: true, error: "", source: item.api };
    renderContent();
    const content = document.getElementById("pisee-content");
    if (content) content.scrollTop = 0;
    fetchShelves(item.api.browseId, item.api.params, { pages: 1 }).then((shelves) => {
      if (token !== pageToken || !state.page) return;
      state.page.shelves = adoptShelves(shelves, 20);
      state.page.loading = false;
      if (!state.page.shelves.length) state.page.error = "Belum ada konten di halaman ini.";
      renderIfVisible("page");
    }).catch(() => {
      if (token !== pageToken || !state.page) return;
      state.page.loading = false;
      state.page.error = "Halaman belum bisa dimuat. Periksa koneksi internet lalu coba lagi.";
      renderIfVisible("page");
    });
  }

  function navigateTo(url) {
    if (typeof window.__PISEE_NAV === "function") window.__PISEE_NAV(url);
    else window.location.assign(url);
  }

  function playApiItem(item) {
    const api = item.api || {};
    if (!api.videoId && !api.playlistId) { showToast("Lagu belum bisa diputar"); return; }
    const url = new URL("/watch", location.origin);
    if (api.videoId) url.searchParams.set("v", api.videoId);
    if (api.playlistId) url.searchParams.set("list", api.playlistId);
    try { sessionStorage.setItem(OPEN_PLAYER_KEY, String(Date.now())); } catch (_) { /* storage unavailable */ }
    showToast(`Memutar ${item.title}…`);
    window.setTimeout(() => navigateTo(url.toString()), 120);
  }

  async function playBySearch(track) {
    const query = `${track.title} ${track.artist}`.trim();
    try {
      const shelves = await fetchSearch(query);
      const found = shelves.flatMap((shelf) => shelf.items).find((item) => item.api && item.api.kind === "play" && item.api.videoId);
      if (found) { playApiItem(found); return; }
    } catch (error) {
      console.debug("Pisee: search before play failed", error);
    }
    legacyPlayTrend(track);
  }

  function legacyPlayTrend(track) {
    const query = `${track.title} ${track.artist}`.trim();
    state.tab = "search";
    state.searchTerm = query;
    document.querySelectorAll(".p-tab, .p-tab-search").forEach((button) => button.classList.toggle("active", button.dataset.tab === "search"));
    renderContent();
    searchOriginal(query);
    window.setTimeout(() => {
      collectMusicData();
      const match = findOriginalByText(track.title);
      if (match) {
        match.click();
        window.setTimeout(() => { updatePlayback(true); openPlayer(); }, 650);
      } else {
        showToast("Lagu belum ditemukan. Coba judul atau versi lain.");
      }
    }, 1500);
  }

  function loadingMarkup(text) {
    return `<div class="p-id-loading"><span class="p-id-spinner"></span><span>${esc(text)}</span></div>`;
  }

  function feedErrorMarkup(message, feedName) {
    return `<div class="p-id-empty"><p>${esc(message)}</p><button data-action="refresh-feed" data-feed="${esc(feedName)}">Coba lagi</button></div>`;
  }

  function feedCardMarkup(item) {
    return `<button class="p-card" data-action="open-feed-item" data-feed-id="${item.id}" aria-label="${esc(item.title)}">
      ${artworkMarkup(item.image, item.title)}
      <span class="p-card-title">${esc(item.title)}</span>
      <span class="p-card-subtitle">${esc(item.subtitle || "")}</span>
    </button>`;
  }

  function feedTrackMarkup(item, index) {
    const art = item.image
      ? `<img class="p-id-track-art" src="${esc(item.image)}" alt="${esc(item.title)}" loading="lazy">`
      : `<span class="p-id-track-art p-id-track-fallback">${icon("music", 19)}</span>`;
    return `<button class="p-id-track" data-action="open-feed-item" data-feed-id="${item.id}" aria-label="Putar ${esc(item.title)}">
      <span class="p-id-track-rank">${index + 1}</span>${art}
      <span class="p-id-track-copy"><strong>${esc(item.title)}</strong><small>${esc(item.subtitle || "")}</small></span>
      <span class="p-id-track-more">${icon("playCircle", 20)}</span>
    </button>`;
  }

  function feedShelfMarkup(shelf) {
    const head = `<div class="p-section-heading"><div><h2>${esc(shelf.title)}</h2></div></div>`;
    if (shelf.layout === "tiles") {
      const caption = esc(shelf.title.toUpperCase().slice(0, 24));
      const tiles = shelf.items.map((item, index) => `<button class="p-browse-tile ${TILE_CLASSES[index % TILE_CLASSES.length]}" data-action="open-feed-item" data-feed-id="${item.id}"><span>${caption}</span><strong>${esc(item.title)}</strong></button>`).join("");
      return `<section class="p-shelf">${head}<div class="p-browse-grid">${tiles}</div></section>`;
    }
    if (shelf.layout === "list") {
      return `<section class="p-shelf">${head}<div class="p-id-track-list">${shelf.items.map(feedTrackMarkup).join("")}</div></section>`;
    }
    return `<section class="p-shelf">${head}<div class="p-card-row">${shelf.items.map(feedCardMarkup).join("")}</div></section>`;
  }

  function renderFeedPage() {
    const page = state.page;
    let body;
    if (page.loading) body = loadingMarkup("Memuat…");
    else if (page.shelves.length) body = page.shelves.map(feedShelfMarkup).join("");
    else body = `<div class="p-id-empty"><p>${esc(page.error || "Belum ada konten di halaman ini.")}</p></div>`;
    return `<div class="p-page p-feed-page">
      <button class="p-page-back" data-action="close-page"><span class="p-back-icon">${icon("chevronRight", 18)}</span>Kembali</button>
      <div class="p-feed-title"><h1>${esc(page.title)}</h1>${page.subtitle ? `<p>${esc(page.subtitle)}</p>` : ""}</div>
      ${body}
    </div>`;
  }

  function toggleLite() {
    state.lite = !state.lite;
    try { localStorage.setItem("pisee:lite", state.lite ? "1" : "0"); } catch (_) { /* storage unavailable */ }
    document.getElementById(APP_ID)?.classList.toggle("lite", state.lite);
    renderSheet();
  }

  function mediaElement() {
    return document.querySelector("ytmusic-player video, #movie_player video, video");
  }

  function formatClock(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "—:—";
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  function paintProgress() {
    const percent = currentProgress();
    document.querySelectorAll(".p-mini-progress span, .p-progress-track span").forEach((bar) => {
      bar.style.width = `${percent}%`;
    });
    const video = mediaElement();
    const labels = document.querySelectorAll(".p-time-labels span");
    if (video && labels.length === 2 && state.playerOpen) {
      labels[0].textContent = formatClock(video.currentTime);
      labels[1].textContent = formatClock(video.duration);
    }
  }
  // ===== end Pisee feed =================================================

  function sectionMarkup(section, offset) {
    const cards = section.items.map((item, index) => cardMarkup(item, state.items.indexOf(item) >= 0 ? state.items.indexOf(item) : offset + index)).join("");
    return `<section class="p-shelf"><div class="p-section-heading"><div><h2>${esc(section.title)}</h2><p>Dikurasi untukmu</p></div><button class="p-text-button" data-action="see-all">Lihat Semua ${icon("chevronRight", 16)}</button></div><div class="p-card-row">${cards}</div></section>`;
  }

  function emptyState(title, subtitle, actionLabel = "Jelajahi musik") {
    return `<div class="p-empty"><div class="p-empty-icon">${icon("music", 34)}</div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p><button class="p-primary-button" data-action="go-browse">${esc(actionLabel)}</button></div>`;
  }

  function renderListen() {
    const feed = state.feed.home;
    let shelves;
    if (feed.shelves.length) {
      shelves = feed.shelves.map(feedShelfMarkup).join("");
    } else if (feed.loading) {
      shelves = loadingMarkup("Memuat musik untukmu…");
    } else if (state.shelves.length) {
      shelves = `<div class="p-section-heading p-global-heading"><div><h2>Untukmu</h2><p>Pilihan musik dari katalog yang terhubung.</p></div></div>${state.shelves.map((s, i) => sectionMarkup(s, i * 20)).join("")}`;
    } else if (feed.error) {
      shelves = feedErrorMarkup(feed.error, "home");
    } else {
      shelves = emptyState(
        "Musik yang terasa seperti milikmu.",
        "Pilih lagu dari chart Indonesia atau jelajahi katalog musik yang terhubung.",
        "Jelajahi"
      );
    }
    return `<div class="p-page p-listen-page">
      <div class="p-page-title p-home-title"><h1>Home</h1></div>
      ${renderIndonesiaTrending()}
      ${shelves}
    </div>`;
  }

  function renderBrowse() {
    const explore = state.feed.explore;
    const shelves = state.shelves.length ? state.shelves.map((s, i) => sectionMarkup(s, i * 20)).join("") : emptyState(
      "Jelajahi musik", "Cari artis, album, playlist, dan lagu favoritmu."
    );
    if (explore.shelves.length || explore.loading) {
      return `<div class="p-page"><div class="p-page-title"><span class="p-eyebrow">TEMUKAN MUSIK BARU</span><h1>Baru</h1><p>Rilisan baru, pilihan editor, dan musik yang sedang ramai.</p></div>
      ${renderIndonesiaTrending()}
      ${explore.shelves.length ? explore.shelves.map(feedShelfMarkup).join("") : loadingMarkup("Memuat kategori musik…")}</div>`;
    }
    return `<div class="p-page"><div class="p-page-title"><span class="p-eyebrow">TEMUKAN MUSIK BARU</span><h1>Baru</h1><p>Rilisan baru, pilihan editor, dan musik yang sedang ramai.</p></div>
      ${renderIndonesiaTrending()}
      ${explore.error ? feedErrorMarkup(explore.error, "explore") : ""}
      <div class="p-browse-grid"><button class="p-browse-tile p-tile-red" data-action="browse-category" data-category="New releases"><span>RILISAN BARU</span><strong>Rilisan<br>Terbaru</strong>${icon("sparkle", 28)}</button><button class="p-browse-tile p-tile-purple" data-action="browse-category" data-category="Charts"><span>TANGGA LAGU</span><strong>Di Puncak<br>Chart</strong>${icon("music", 28)}</button><button class="p-browse-tile p-tile-orange" data-action="browse-category" data-category="Mood"><span>BERDASARKAN SUASANA</span><strong>Temukan<br>Suasana</strong>${icon("heart", 28)}</button><button class="p-browse-tile p-tile-blue" data-action="browse-category" data-category="Genres"><span>BERDASARKAN GENRE</span><strong>Jelajah<br>Genre</strong>${icon("radio", 28)}</button></div>
      ${shelves}</div>`;
  }

  function renderRadio() {
    const homeShelves = state.feed.home.shelves;
    const radioShelves = homeShelves.filter((shelf) => shelf.layout !== "tiles" && /radio|mix|campuran|stasiun|station/i.test(shelf.title));
    const radioPick = radioShelves.length ? radioShelves : homeShelves.filter((shelf) => shelf.layout === "cards").slice(0, 5);
    const shelves = radioPick.length ? radioPick.map(feedShelfMarkup).join("") : (state.feed.home.loading ? loadingMarkup("Memuat stasiun…") : (state.shelves.length ? state.shelves.map((s, i) => sectionMarkup(s, i * 20)).join("") : emptyState(
      "Radio yang selalu hidup", "Pilih musik untuk memulai stasiun personalmu."
    )));
    return `<div class="p-page"><div class="p-page-title"><span class="p-eyebrow">SEPANJANG HARI</span><h1>Radio</h1><p>Stasiun musik untuk menemani setiap suasana.</p></div>
      <div class="p-radio-hero"><div class="p-radio-art">${icon("radio", 54)}</div><div><span class="p-eyebrow">PISEE RADIO</span><h2>Temukan iramamu.</h2><p>Mulai dari lagu yang kamu sukai.</p></div></div>${shelves}</div>`;
  }

  function renderLibrary() {
    const filterLabels = { recent: "Baru Ditambahkan", playlists: "Playlist", artists: "Artis", albums: "Album", songs: "Lagu", downloads: "Diunduh" };
    const matchers = { playlists: /playlist/i, artists: /artist|artis/i, albums: /album/i, songs: /song|track|lagu/i, downloads: /download/i };
    const filtered = state.libraryFilter === "recent" ? state.shelves : state.shelves.filter((shelf) => matchers[state.libraryFilter]?.test(shelf.title));
    const shelves = filtered.length ? filtered.map((s, i) => sectionMarkup(s, i * 20)).join("") : `<div class="p-library-empty"><strong>${esc(filterLabels[state.libraryFilter] || "Koleksi")}</strong><p>Belum ada bagian ${esc((filterLabels[state.libraryFilter] || "koleksi").toLowerCase())} yang tersedia dari sumber musik.</p></div>`;
    const active = (key) => state.libraryFilter === key ? "active" : "";
    return `<div class="p-page p-library-page"><div class="p-page-title"><h1>Perpustakaan</h1></div>
      <div class="p-library-menu">
        <button class="${active("playlists")}" data-action="library-filter" data-filter="playlists">${icon("queue", 20)}<span>Playlist</span>${icon("chevronRight", 17)}</button>
        <button class="${active("artists")}" data-action="library-filter" data-filter="artists">${icon("music", 20)}<span>Artis</span>${icon("chevronRight", 17)}</button>
        <button class="${active("albums")}" data-action="library-filter" data-filter="albums">${icon("library", 20)}<span>Album</span>${icon("chevronRight", 17)}</button>
        <button class="${active("songs")}" data-action="library-filter" data-filter="songs">${icon("listen", 20)}<span>Lagu</span>${icon("chevronRight", 17)}</button>
        <button class="${active("downloads")}" data-action="library-filter" data-filter="downloads">${icon("download", 20)}<span>Diunduh</span>${icon("chevronRight", 17)}</button>
      </div>
      <div class="p-section-heading p-library-recent-heading"><div><h2>${esc(filterLabels[state.libraryFilter] || "Baru Ditambahkan")}</h2></div><button class="p-text-button" data-action="library-filter" data-filter="recent">Semua</button></div>
      <div class="p-library-filter-state" data-current-filter="${esc(state.libraryFilter)}">${shelves}</div>
      <div class="p-library-note">${icon("music", 18)} <span>Konten yang tersedia dari sumber musik yang terhubung.</span></div></div>`;
  }

  function renderSearchResults() {
    const found = state.feed.search;
    if (state.searchTerm) {
      if (found.loading) return loadingMarkup("Mencari musik…");
      if (found.shelves.length) return found.shelves.map(feedShelfMarkup).join("");
      if (found.error) return `<div class="p-id-empty"><p>${esc(found.error)}</p></div>`;
    }
    return state.shelves.length ? state.shelves.map((s, i) => sectionMarkup(s, i * 20)).join("") : emptyState("Mulai dengan pencarian", "Ketik judul lagu atau nama artis di atas.", "Jelajahi musik");
  }

  function renderSearch() {
    return `<div class="p-page p-search-page"><div class="p-page-title"><h1>Cari</h1><p>Temukan lagu, album, artis, atau playlist.</p></div>
      <form class="p-search-form" id="pisee-search-form">${icon("search", 22)}<input id="pisee-search-input" type="search" autocomplete="off" placeholder="Lagu, artis, album, dan lainnya" value="${esc(state.searchTerm)}"><button type="submit">Cari</button></form>
      ${state.searchTerm ? `<div class="p-section-heading"><div><h2>Hasil untuk “${esc(state.searchTerm)}”</h2><p>Hasil pencarian musik</p></div></div>` : `<div class="p-search-feature"><div><span class="p-eyebrow">MULAI JELAJAHI</span><h2>Ada musik<br>untuk semua.</h2></div>${icon("search", 44)}</div>`}
      ${renderSearchResults()}</div>`;
  }

  function contentForTab() {
    switch (state.tab) {
      case "browse": return renderBrowse();
      case "radio": return renderRadio();
      case "library": return renderLibrary();
      case "search": return renderSearch();
      default: return renderListen();
    }
  }

  function miniPlayerMarkup() {
    const track = currentTrack();
    if (!state.hasTrack) return `<div class="p-mini-player p-mini-empty" aria-hidden="true"></div>`;
    const progress = currentProgress();
    return `<div class="p-mini-player" role="group" aria-label="Pemutar musik">
      <button class="p-mini-track" data-action="open-player">${artworkMarkup(track.artwork, track.title)}<span class="p-mini-copy"><strong>${esc(track.title)}</strong><small>${esc(track.artist)}</small></span></button>
      <div class="p-mini-controls"><button data-action="previous" aria-label="Sebelumnya">${icon("previous", 19)}</button><button data-action="play-pause" class="p-mini-play" aria-label="${state.isPlaying ? "Jeda" : "Putar"}">${icon(state.isPlaying ? "pause" : "play", 21)}</button><button data-action="next" aria-label="Berikutnya">${icon("next", 19)}</button></div>
      <div class="p-mini-progress"><span style="width:${progress}%"></span></div>
    </div>`;
  }

  function playerMarkup() {
    const track = currentTrack();
    const lyrics = getLyrics();
    const lyricText = lyrics.length ? lyrics.slice(0, 3).join(" · ") : "Lirik akan muncul di sini ketika tersedia.";
    return `<div class="p-player-screen ${state.playerOpen ? "open" : ""}" id="pisee-player-screen" aria-hidden="${!state.playerOpen}">
      <div class="p-player-backdrop"></div><div class="p-player-top"><button data-action="close-player" aria-label="Kembali">${icon("chevronDown", 25)}</button><div><small>SEDANG DIPUTAR</small><strong>Pisee Music</strong></div><button data-action="open-settings" aria-label="Pengaturan">${icon("more", 22)}</button></div>
      <div class="p-player-body"><div class="p-player-art-wrap">${artworkMarkup(track.artwork, track.title, "p-player-art")}</div>
        <div class="p-track-head"><div><h2>${esc(track.title)}</h2><p>${esc(track.artist)}</p></div><button data-action="like" class="p-like-button" aria-label="Sukai">${icon("heart", 25)}</button></div>
        <div class="p-player-progress"><div class="p-progress-track"><span style="width:${currentProgress()}%"></span></div><div class="p-time-labels"><span>—:—</span><span>—:—</span></div></div>
        <div class="p-player-controls"><button data-action="shuffle" aria-label="Acak">${icon("shuffle", 21)}</button><button data-action="previous" aria-label="Sebelumnya">${icon("previous", 30)}</button><button class="p-main-play" data-action="play-pause" aria-label="Putar atau jeda">${icon(state.isPlaying ? "pause" : "play", 29)}</button><button data-action="next" aria-label="Berikutnya">${icon("next", 30)}</button><button data-action="repeat" aria-label="Ulangi">${icon("repeat", 21)}</button></div>
        <div class="p-player-extras"><button data-action="open-lyrics">${icon("lyrics", 20)} <span>Lirik</span></button><button data-action="open-queue">${icon("queue", 20)} <span>Berikutnya</span></button><button data-action="share">${icon("share", 19)} <span>Bagikan</span></button></div>
        <div class="p-lyric-preview"><span class="p-eyebrow">PRATINJAU LIRIK</span><p>${esc(lyricText)}</p><button data-action="open-lyrics">Lihat lirik lengkap ${icon("chevronRight", 15)}</button></div>
      </div>
    </div>`;
  }

  function sheetMarkup() {
    if (!state.sheet) return "";
    let content = "";
    if (state.sheet === "lyrics") {
      const lines = getLyrics();
      content = `<div class="p-sheet-heading"><div><span class="p-eyebrow">IKUTI LIRIK</span><h2>Lirik</h2></div><button data-action="close-sheet">${icon("close", 22)}</button></div><div class="p-lyrics-content">${lines.length ? lines.map((line, i) => `<p class="${i === 0 ? "active" : ""}">${esc(line)}</p>`).join("") : `<div class="p-empty"><h3>Lirik belum tersedia</h3><p>Lirik akan ditampilkan jika tersedia dari layanan musik.</p></div>`}</div>`;
    } else if (state.sheet === "queue") {
      const queue = getQueue();
      content = `<div class="p-sheet-heading"><div><span class="p-eyebrow">BERIKUTNYA</span><h2>Antrean</h2></div><button data-action="close-sheet">${icon("close", 22)}</button></div><div class="p-queue-list">${queue.length ? queue.map((q, i) => `<div class="p-queue-item">${artworkMarkup(q.image, q.title)}<div><strong>${esc(q.title)}</strong><small>${esc(q.artist || "")}</small></div><span>${i + 1}</span></div>`).join("") : `<div class="p-empty"><h3>Antrean kosong</h3><p>Tambahkan lagu untuk melihat antrean putar.</p></div>`}</div>`;
    } else if (state.sheet === "settings") {
      content = `<div class="p-sheet-heading"><div><span class="p-eyebrow">SESUAIKAN PISEE</span><h2>Pengaturan</h2></div><button data-action="close-sheet">${icon("close", 22)}</button></div>
        <div class="p-settings-list"><div class="p-setting-row"><div><strong>Tampilan</strong><small>Pilih tampilan Pisee</small></div><select id="pisee-appearance"><option value="light" ${state.appearance === "light" ? "selected" : ""}>Terang</option><option value="dark" ${state.appearance === "dark" ? "selected" : ""}>Gelap</option></select></div>
        <button class="p-setting-row" data-action="toggle-lite"><div><strong>Mode ringan</strong><small>Efek kaca dan blur dimatikan agar lebih lancar</small></div><span class="p-switch ${state.lite ? "on" : ""}"></span></button>
        <button class="p-setting-row" data-action="toggle-motion"><div><strong>Kurangi animasi</strong><small>Animasi antarmuka yang lebih tenang</small></div><span class="p-switch ${state.reduceMotion ? "on" : ""}"></span></button>
        <div class="p-setting-row"><div><strong>Tentang Pisee</strong><small>Versi 2.6.0 · Pisee Music</small></div>${icon("chevronRight", 18)}</div></div>`;
    } else {
      content = `<div class="p-sheet-heading"><div><span class="p-eyebrow">PISEE</span><h2>Menu</h2></div><button data-action="close-sheet">${icon("close", 22)}</button></div><div class="p-settings-list"><button class="p-setting-row" data-action="open-settings"><strong>Pengaturan</strong>${icon("chevronRight", 18)}</button><button class="p-setting-row" data-action="share"><strong>Bagikan Pisee</strong>${icon("chevronRight", 18)}</button></div>`;
    }
    return `<div class="p-sheet-backdrop" data-action="close-sheet"><div class="p-sheet" data-sheet="${state.sheet}">${content}</div></div>`;
  }

  function appTemplate() {
    return `<div class="p-app" data-appearance="${state.appearance}" id="${APP_ID}">
      <header class="p-topbar"><button class="p-brand" data-action="go-listen"><span class="p-brand-icon">${icon("music", 19)}</span><span>Pisee</span></button><div class="p-top-actions"><button class="p-top-button" data-action="open-search" aria-label="Cari">${icon("search", 21)}</button><button class="p-avatar" data-action="open-settings" aria-label="Pengaturan">P</button></div></header>
      <main class="p-content" id="pisee-content">${contentForTab()}</main>
      <div class="p-bottom-stack">${miniPlayerMarkup()}<nav class="p-tabbar" aria-label="Navigasi utama">
        <div class="p-tab-group">
          <button class="p-tab ${state.tab === "listen" ? "active" : ""}" data-tab="listen">${icon("listen", 20)}<span>Home</span></button>
          <button class="p-tab ${state.tab === "browse" ? "active" : ""}" data-tab="browse">${icon("sparkle", 20)}<span>Baru</span></button>
          <button class="p-tab ${state.tab === "radio" ? "active" : ""}" data-tab="radio">${icon("radio", 20)}<span>Radio</span></button>
          <button class="p-tab ${state.tab === "library" ? "active" : ""}" data-tab="library">${icon("library", 20)}<span>Perpustakaan</span></button>
        </div>
        <button class="p-tab-search ${state.tab === "search" ? "active" : ""}" data-tab="search" aria-label="Cari">${icon("search", 21)}</button>
      </nav></div>
      ${playerMarkup()}${sheetMarkup()}
      <div class="p-toast" id="pisee-toast" role="status"></div>
    </div>`;
  }

  function renderContent() {
    const main = document.getElementById("pisee-content");
    if (!main) return;
    main.innerHTML = state.page ? renderFeedPage() : contentForTab();
  }

  function renderPlayer() {
    const old = document.getElementById("pisee-player-screen");
    if (!old) return;
    const holder = document.createElement("div");
    holder.innerHTML = playerMarkup();
    old.replaceWith(holder.firstElementChild);
  }

  function renderMini() {
    const old = document.querySelector(".p-mini-player");
    if (!old) return;
    const holder = document.createElement("div");
    holder.innerHTML = miniPlayerMarkup();
    old.replaceWith(holder.firstElementChild);
  }

  function renderSheet() {
    const old = document.querySelector(".p-sheet-backdrop");
    old?.remove();
    if (state.sheet) {
      const holder = document.createElement("div");
      holder.innerHTML = sheetMarkup();
      document.getElementById(APP_ID)?.appendChild(holder.firstElementChild);
    }
  }

  function showToast(message) {
    const toast = document.getElementById("pisee-toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 1900);
  }

  function openPlayer() {
    state.playerOpen = true;
    document.getElementById("pisee-player-screen")?.classList.add("open");
    document.getElementById("pisee-player-screen")?.setAttribute("aria-hidden", "false");
    renderPlayer();
  }

  function closePlayer() {
    state.playerOpen = false;
    document.getElementById("pisee-player-screen")?.classList.remove("open");
    document.getElementById("pisee-player-screen")?.setAttribute("aria-hidden", "true");
  }

  function openSheet(name) {
    state.sheet = name;
    renderSheet();
  }

  function runAction(action, target) {
    switch (action) {
      case "refresh-indonesia-chart": loadIndonesiaChart(true); showToast("Memperbarui chart Indonesia…"); break;
      case "toggle-indonesia-chart": state.indonesiaExpanded = !state.indonesiaExpanded; renderContent(); break;
      case "play-indonesia-trend": {
        const track = state.indonesiaTracks[Number(target?.dataset.trendIndex)];
        if (!track) { showToast("Lagu chart tidak ditemukan"); break; }
        showToast(`Mencari ${track.title}…`);
        playBySearch(track);
        break;
      }
      case "open-feed-item": openFeedItem(target?.dataset.feedId); break;
      case "close-page": pageToken++; state.page = null; renderContent(); break;
      case "refresh-feed": {
        const which = target?.dataset.feed || "home";
        if (state.feed[which]) { state.feed[which].loaded = false; loadFeed(which, true); renderIfVisible(which); }
        break;
      }
      case "toggle-lite": toggleLite(); break;
      case "go-listen": setTab("listen"); break;
      case "go-browse": setTab("browse"); break;
      case "go-radio": setTab("radio"); break;
      case "go-library": setTab("library"); break;
      case "open-search": setTab("search"); break;
      case "open-player": openPlayer(); break;
      case "close-player": closePlayer(); break;
      case "open-settings": openSheet("settings"); break;
      case "open-lyrics":
        if (!(window.__PISEE_LOCAL_API?.active?.())) {
          clickOriginal(["ytmusic-player-bar #expand-button", "ytmusic-player-bar [aria-label*=Expand i]"]);
          window.setTimeout(() => clickOriginal([
            "ytmusic-player-page [aria-label*=Lyrics i]",
            "ytmusic-player-page [title*=Lyrics i]",
            "ytmusic-player-page tp-yt-paper-tab:nth-child(2)",
            "ytmusic-player-bar [aria-label*=Lyrics i]"
          ]), 170);
        }
        window.setTimeout(() => openSheet("lyrics"), 350);
        break;
      case "open-queue":
        if (!(window.__PISEE_LOCAL_API?.active?.())) {
          clickOriginal(["ytmusic-player-bar #queue-button", "ytmusic-player-bar [aria-label*=Queue i]", "ytmusic-player-bar [title*=Queue i]"]);
        }
        window.setTimeout(() => openSheet("queue"), 350);
        break;
      case "close-sheet": state.sheet = ""; renderSheet(); break;
      case "play-pause": {
        const local = window.__PISEE_LOCAL_API;
        const video = mediaElement();
        if (local?.active?.()) local.toggle?.();
        else if (video && state.hasTrack) {
          if (video.paused) video.play().catch(() => clickOriginal(["ytmusic-player-bar #play-pause-button", "#play-pause-button"]));
          else video.pause();
        } else clickOriginal(["ytmusic-player-bar #play-pause-button", "#play-pause-button"]);
        window.setTimeout(() => updatePlayback(true), 160);
        break;
      }
      case "next": {
        const local = window.__PISEE_LOCAL_API;
        if (local?.active?.()) local.next?.();
        else clickOriginal(["ytmusic-player-bar #next-button", "#next-button", "[aria-label*=Next track i]"]);
        window.setTimeout(() => updatePlayback(true), 450);
        break;
      }
      case "previous": {
        const local = window.__PISEE_LOCAL_API;
        if (local?.active?.()) local.previous?.();
        else clickOriginal(["ytmusic-player-bar #previous-button", "#previous-button", "[aria-label*=Previous track i]"]);
        window.setTimeout(() => updatePlayback(true), 450);
        break;
      }
      case "like": clickOriginal(["ytmusic-player-bar #like-button", "#like-button", "[aria-label*=Like i]"]); showToast("Pilihan suka diperbarui"); break;
      case "shuffle": clickOriginal(["ytmusic-player-bar #shuffle-button", "#shuffle-button"]); showToast("Mode acak diperbarui"); break;
      case "repeat": clickOriginal(["ytmusic-player-bar #repeat-button", "#repeat-button"]); showToast("Mode ulang diperbarui"); break;
      case "share": showToast("Gunakan menu bagikan dari perangkatmu"); break;
      case "toggle-motion": state.reduceMotion = !state.reduceMotion; document.getElementById(APP_ID)?.classList.toggle("reduce-motion", state.reduceMotion); renderSheet(); break;
      case "see-all": showToast("Menampilkan pilihan musik"); break;
      case "browse-category": state.searchTerm = target?.dataset.category || ""; setTab("search"); if (state.searchTerm) window.setTimeout(() => submitSearch(state.searchTerm), 100); break;
      case "open-item": {
        const item = state.items[Number(target?.dataset.index)];
        if (item?.node) {
          item.node.click();
          window.setTimeout(() => { updatePlayback(true); openPlayer(); collectMusicData(); }, 650);
        } else {
          showToast("Item musik tidak tersedia");
        }
        break;
      }
      case "library-filter":
        state.libraryFilter = target?.dataset.filter || "recent";
        renderContent();
        showToast(`Menampilkan ${state.libraryFilter === "recent" ? "koleksi terbaru" : state.libraryFilter}`);
        break;
      default: break;
    }
  }

  function setTab(tab) {
    state.tab = tab;
    pageToken++;
    state.page = null;
    if (tab !== "search") state.searchTerm = "";
    if (state.feed.apiOk) state.lastRoute = tab;
    else routeOriginal(tab);
    if (tab === "listen" || tab === "radio") loadFeed("home");
    if (tab === "browse") loadFeed("explore");
    document.querySelectorAll(".p-tab, .p-tab-search").forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
    renderContent();
    const content = document.getElementById("pisee-content");
    if (content) content.scrollTop = 0;
  }

  function submitSearch(term) {
    const value = (term || "").trim();
    if (!value) return;
    state.searchTerm = value;
    const found = state.feed.search;
    found.term = value;
    found.loading = true;
    found.error = "";
    found.shelves = [];
    renderContent();
    fetchSearch(value).then((shelves) => {
      if (found.term !== value) return;
      found.loading = false;
      found.shelves = adoptShelves(shelves, 10);
      if (!found.shelves.length) found.error = `Tidak ada hasil untuk “${value}”.`;
      renderIfVisible("search");
    }).catch(() => {
      if (found.term !== value) return;
      found.loading = false;
      found.error = "Pencarian belum bisa dimuat. Periksa koneksi internet lalu coba lagi.";
      searchOriginal(value);
      renderIfVisible("search");
    });
  }

  function bindEvents(root) {
    root.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-tab]");
      if (tab) { setTab(tab.dataset.tab); return; }
      const actionNode = event.target.closest("[data-action]");
      if (actionNode) { runAction(actionNode.dataset.action, actionNode); return; }
    });
    root.addEventListener("submit", (event) => {
      if (event.target.id === "pisee-search-form") {
        event.preventDefault();
        const value = root.querySelector("#pisee-search-input")?.value || "";
        submitSearch(value);
      }
    });
    root.addEventListener("change", (event) => {
      if (event.target.id === "pisee-appearance") {
        state.appearance = event.target.value;
        root.querySelector(".p-app")?.setAttribute("data-appearance", state.appearance);
      }
    });
  }

  function injectVisibilityShim() {
    try {
      const script = document.createElement("script");
      script.src = browser.runtime.getURL("visibility.js");
      script.async = false;
      script.addEventListener("load", () => script.remove(), { once: true });
      (document.head || document.documentElement).appendChild(script);
    } catch (error) {
      console.debug("Pisee: background visibility shim unavailable", error);
    }
  }

  function hideOriginalInterface() {
    document.documentElement.classList.add("pisee-ui-active");
    document.body.classList.add("pisee-ui-active");
  }

  function mountApp() {
    if (document.getElementById(APP_ID)) return;
    collectMusicData();
    currentTrack();
    const host = document.createElement("div");
    host.id = APP_ID;
    host.className = state.lite ? "lite" : "";
    host.classList.toggle("no-track", !state.hasTrack);
    host.innerHTML = appTemplate();
    document.body.appendChild(host);
    bindEvents(host);
    hideOriginalInterface();
  }

  function updatePlayback(force = false) {
    currentTrack();
    document.getElementById(APP_ID)?.classList.toggle("no-track", !state.hasTrack);
    const signature = [state.hasTrack, state.current.title, state.current.artist, state.current.artwork, state.isPlaying].join("|");
    if (force || signature !== updatePlayback.last) {
      updatePlayback.last = signature;
      renderMini();
      if (state.playerOpen) renderPlayer();
      if (state.sheet === "queue" || state.sheet === "lyrics") renderSheet();
      updateAtmosphere();
    } else if (state.hasTrack) {
      paintProgress();
    }
    if (state.pendingOpenPlayer) {
      const video = mediaElement();
      if (video && video.paused && state.kicks < 6) {
        state.kicks += 1;
        video.play().catch(() => {});
      }
      if (state.hasTrack) {
        state.pendingOpenPlayer = false;
        try { sessionStorage.removeItem(OPEN_PLAYER_KEY); } catch (_) { /* storage unavailable */ }
        openPlayer();
      }
    }
  }

  function observePlayerAndPage() {
    // Only watch the small player bar, and never re-render more than a few times per second.
    let timer = 0;
    const schedule = () => {
      if (timer) return;
      timer = window.setTimeout(() => { timer = 0; updatePlayback(); }, 350);
    };
    const attach = () => {
      const bar = document.querySelector("ytmusic-player-bar");
      if (!bar) { window.setTimeout(attach, 1000); return; }
      new MutationObserver(schedule).observe(bar, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["src", "aria-label", "title"]
      });
    };
    attach();
    ["play", "pause", "ended", "loadedmetadata"].forEach((name) => document.addEventListener(name, schedule, true));
  }

  function updateAtmosphere() {
    const image = state.current.artwork;
    if (!image || updateAtmosphere.last === image) return;
    updateAtmosphere.last = image;
    document.documentElement.style.setProperty("--pisee-artwork", `url("${image.replace(/["\\]/g, "\\$&")}")`);
  }

  function readPendingPlayerFlag() {
    try {
      const stamp = Number(sessionStorage.getItem(OPEN_PLAYER_KEY) || 0);
      if (stamp && Date.now() - stamp < 60000) state.pendingOpenPlayer = true;
      else sessionStorage.removeItem(OPEN_PLAYER_KEY);
    } catch (_) { /* storage unavailable */ }
  }

  function start() {
    window.addEventListener("pisee:local-player-update", () => {
      updatePlayback();
      updateAtmosphere();
    });
    const mount = () => {
      if (!document.body) return window.setTimeout(mount, 80);
      mountApp();
      injectVisibilityShim();
      readPendingPlayerFlag();
      loadIndonesiaChart(false);
      loadFeed("home");
      observePlayerAndPage();
      window.setInterval(() => updatePlayback(), 1500);
      window.setInterval(() => loadIndonesiaChart(true), 30 * 60 * 1000);
      window.setTimeout(() => {
        if (state.feed.apiOk) return;
        collectMusicData();
        renderIfVisible("home");
      }, 3000);
    };
    mount();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
