/* Pisee Feature Pack: local library tools, synced lyrics, listening recap, timer and poster studio. */
(() => {
  "use strict";

  if (window.__PISEE_FEATURE_PACK__) return;
  window.__PISEE_FEATURE_PACK__ = true;

  const STORAGE_KEY = "pisee.feature-pack.v1";
  const DEFAULTS = {
    playbackRate: 1,
    volume: 1,
    theme: "rose",
    miniStyle: "glass",
    ambient: false,
    sleepAt: 0,
    playlists: [],
    history: [],
    daily: {},
    totalSeconds: 0,
    lastTrackKey: "",
    lastTrackPlayDate: "",
    lyricsCache: {}
  };

  let data = loadData();
  let activeTab = "overview";
  let activeLyrics = [];
  let lyricsMessage = "Tekan ‘Cari lirik’ untuk mencari lirik tersinkron.";
  let lyricsTrackKey = "";
  let lastVideoTime = null;
  let lastTrackKey = "";
  let panelTimer = 0;
  let sleepTicker = 0;
  let statsTicker = 0;
  let fileInput = null;

  function loadData() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return Object.assign({}, DEFAULTS, parsed);
    } catch (_) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn("Pisee: cannot persist feature data", error);
      toast("Penyimpanan hampir penuh atau tidak tersedia.");
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function root() {
    return document.querySelector("#pisee-native-shell .p-app") || document.getElementById("pisee-native-shell");
  }

  function currentVideo() {
    const local = window.__PISEE_LOCAL_API;
    if (local && local.active && local.active()) return local.getAudioElement?.() || null;
    const videos = Array.from(document.querySelectorAll("video"));
    return videos.find((video) => !video.paused && video.readyState > 1) ||
      videos.find((video) => video.readyState > 1) || videos[0] || null;
  }

  function getTrack() {
    const local = window.__PISEE_LOCAL_API;
    if (local && local.active && local.active()) {
      const track = local.getCurrent?.() || {};
      return {
        title: track.title || "Musik offline",
        artist: track.artist || "Artis tidak diketahui",
        album: track.album || "Musik di perangkat",
        image: track.artwork || ""
      };
    }
    const bar = document.querySelector("ytmusic-player-bar");
    const text = (selectors) => {
      for (const selector of selectors) {
        const node = bar && bar.querySelector(selector);
        const value = (node && (node.innerText || node.textContent) || "").trim();
        if (value) return value.replace(/\s+/g, " ");
      }
      return "";
    };
    const image = bar && bar.querySelector("img");
    return {
      title: text([".title", "#title", ".content-info-wrapper .title"]) || "Lagu yang sedang diputar",
      artist: text([".subtitle", "#subtitle", ".content-info-wrapper .subtitle"]) || "Artis tidak diketahui",
      album: text([".album", "[class*=album]"]),
      image: image ? (image.currentSrc || image.src || "") : ""
    };
  }

  function trackKey(track) {
    return `${track.title}::${track.artist}`.toLowerCase();
  }

  function dateKey(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatDuration(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor((value % 3600) / 60);
    const secs = value % 60;
    return hours ? `${hours} jam ${minutes} menit` : `${minutes} menit ${secs} detik`;
  }

  function toast(message) {
    const node = document.querySelector("#pisee-native-shell #pisee-toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove("visible"), 2400);
  }

  function ensureButton() {
    const actions = document.querySelector("#pisee-native-shell .p-top-actions");
    if (!actions || actions.querySelector("[data-pf-open]")) return;
    const button = document.createElement("button");
    button.className = "p-top-button p-feature-open-button";
    button.type = "button";
    button.setAttribute("aria-label", "Fitur Pisee");
    button.setAttribute("data-pf-open", "true");
    button.innerHTML = '<svg class="p-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.64 5.64l2.12 2.12m8.48 8.48 2.12 2.12m0-12.72-2.12 2.12m-8.48 8.48-2.12 2.12"/><circle cx="12" cy="12" r="4"/></svg>';
    actions.insertBefore(button, actions.lastElementChild || null);
  }

  function panelMarkup() {
    return `<section class="pf-panel" id="pisee-feature-panel" aria-hidden="true">
      <header class="pf-header"><div><span class="pf-eyebrow">PISEE MUSIC TOOLS</span><h2>Fitur & alat</h2><p>Atur pengalaman mendengarkanmu.</p></div><button class="pf-close" type="button" data-pf-close aria-label="Tutup">×</button></header>
      <nav class="pf-tabs" aria-label="Fitur Pisee">
        <button data-pf-tab="overview" class="active">Ringkasan</button><button data-pf-tab="lyrics">Lirik</button><button data-pf-tab="playback">Pemutar</button><button data-pf-tab="library">Playlist</button><button data-pf-tab="recap">Recap</button><button data-pf-tab="studio">Studio</button>
      </nav>
      <div class="pf-content" id="pisee-feature-content"></div>
    </section>`;
  }

  function openPanel(tab) {
    const host = root();
    if (!host) return;
    if (!document.getElementById("pisee-feature-panel")) host.insertAdjacentHTML("beforeend", panelMarkup());
    const panel = document.getElementById("pisee-feature-panel");
    panel.classList.add("open");
    panel.setAttribute("aria-hidden", "false");
    activeTab = tab || "overview";
    renderPanel();
    clearInterval(panelTimer);
    panelTimer = setInterval(() => {
      if (activeTab === "lyrics" && panel.classList.contains("open")) renderLyricsContent(false);
      if (activeTab === "playback" && panel.classList.contains("open")) updateSleepLabel();
    }, 650);
  }

  window.__PISEE_OPEN_FEATURE_PANEL = openPanel;

  function closePanel() {
    const panel = document.getElementById("pisee-feature-panel");
    if (!panel) return;
    panel.classList.remove("open");
    panel.setAttribute("aria-hidden", "true");
    clearInterval(panelTimer);
  }

  function tabButton(tab, label) {
    return `<button class="${activeTab === tab ? "active" : ""}" data-pf-tab="${tab}">${label}</button>`;
  }

  function overviewMarkup() {
    const track = getTrack();
    const activeTimer = data.sleepAt > Date.now();
    return `<div class="pf-current-card"><div class="pf-current-art">${track.image ? `<img src="${escapeHtml(track.image)}" alt="">` : "♫"}</div><div><small>SEDANG DIPUTAR</small><strong>${escapeHtml(track.title)}</strong><span>${escapeHtml(track.artist)}</span></div></div>
      <div class="pf-feature-grid">
        <button data-pf-tab="lyrics"><span>♫</span><strong>Lirik tersinkron</strong><small>Lirik sesuai waktu lagu</small></button>
        <button data-pf-tab="playback"><span>◷</span><strong>Timer & kecepatan</strong><small>${activeTimer ? "Timer sedang aktif" : "Atur durasi dan tempo"}</small></button>
        <button data-pf-tab="library"><span>▤</span><strong>Impor playlist</strong><small>File M3U, M3U8, CSV</small></button>
        <button data-pf-tab="recap"><span>✦</span><strong>Recap mendengarkan</strong><small>Musik dan kebiasaanmu</small></button>
        <button data-pf-tab="studio"><span>▧</span><strong>Poster lagu</strong><small>Buat gambar untuk dibagikan</small></button>
        <button data-pf-tab="studio"><span>⇧</span><strong>Backup & pemulihan</strong><small>Simpan data Pisee</small></button>
      </div>
      <p class="pf-footnote">Fitur tersimpan di perangkat ini. Pemutaran tetap menggunakan layanan musik yang sedang terhubung.</p>`;
  }

  function lyricMarkup() {
    if (!activeLyrics.length) {
      return `<div class="pf-empty"><div class="pf-empty-icon">♫</div><h3>Lirik tersinkron</h3><p>${escapeHtml(lyricsMessage)}</p><button class="pf-primary" data-pf-action="fetch-lyrics">Cari lirik untuk lagu ini</button></div>`;
    }
    const video = currentVideo();
    const now = video && Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const index = activeLyrics.reduce((found, line, i) => line.time <= now ? i : found, -1);
    return `<div class="pf-lyrics-meta">Sumber lirik: LRCLIB · ${activeLyrics.length} baris</div><div class="pf-synced-lyrics">${activeLyrics.map((line, i) => `<p class="${i === index ? "active" : i < index ? "past" : ""}" data-pf-lyric-time="${line.time}">${escapeHtml(line.text)}</p>`).join("")}</div><button class="pf-secondary" data-pf-action="fetch-lyrics">Cari ulang lirik</button>`;
  }

  function playbackMarkup() {
    const remaining = data.sleepAt > Date.now() ? Math.ceil((data.sleepAt - Date.now()) / 60000) : 0;
    return `<div class="pf-section"><h3>Kecepatan pemutaran</h3><p>Tempo video musik dapat diubah. Pitch mengikuti perilaku pemutar sumber.</p><div class="pf-choice-row">${[0.75,0.9,1,1.1,1.25,1.5].map(rate => `<button class="${Math.abs(data.playbackRate-rate)<0.01 ? "selected" : ""}" data-pf-rate="${rate}">${rate.toFixed(2).replace(/0+$/,'').replace(/\.$/,'')}×</button>`).join("")}</div></div>
      <div class="pf-section"><h3>Gaya tampilan</h3><p>Pilih warna aksen Pisee dan gaya mini-player.</p><div class="pf-choice-row">${[["rose","Merah"],["violet","Ungu"],["ocean","Biru"],["forest","Hijau"]].map(([key,label])=>`<button class="${data.theme===key?"selected":""}" data-pf-theme="${key}">${label}</button>`).join("")}</div><div class="pf-choice-row pf-mini-styles"><button class="${data.miniStyle==="glass"?"selected":""}" data-pf-mini="glass">Glass</button><button class="${data.miniStyle==="solid"?"selected":""}" data-pf-mini="solid">Solid</button><button class="${data.miniStyle==="compact"?"selected":""}" data-pf-mini="compact">Compact</button></div><button class="pf-secondary pf-ambient-toggle" data-pf-action="toggle-ambient">${data.ambient?"Matikan":"Aktifkan"} mode ambient pada Now Playing</button></div>
      <div class="pf-section"><h3>Volume pemutar</h3><div class="pf-range-row"><span>0%</span><input type="range" min="0" max="100" step="1" value="${Math.round(data.volume*100)}" data-pf-volume><strong data-pf-volume-label>${Math.round(data.volume*100)}%</strong></div></div>
      <div class="pf-section"><h3>Timer tidur</h3><p>Jeda musik setelah waktu yang dipilih. Timer berjalan selama tab pemutar aktif; Android dapat menunda JavaScript saat aplikasi dibatasi di latar belakang.</p><div class="pf-choice-row">${[15,30,45,60,90].map(minutes => `<button data-pf-timer="${minutes}">${minutes} mnt</button>`).join("")}</div><div class="pf-timer-status" id="pf-timer-status">${remaining ? `Timer aktif · sekitar ${remaining} menit tersisa` : "Belum ada timer aktif"}</div><button class="pf-text-button" data-pf-action="cancel-timer">Batalkan timer</button></div>`;
  }

  function playlistsMarkup() {
    const playlists = data.playlists || [];
    return `<div class="pf-section"><h3>Koleksi playlist lokal</h3><p>Impor metadata playlist dari file M3U/M3U8/CSV. Lagu yang dipilih akan dicari dan diputar melalui YouTube Music; file ini bukan unduhan audio offline.</p><div class="pf-import-actions"><button class="pf-primary" data-pf-action="pick-playlist">＋ Impor playlist</button><input type="file" id="pf-playlist-file" accept=".m3u,.m3u8,.csv,.txt" hidden></div></div>
      <div class="pf-playlist-list">${playlists.length ? playlists.map((playlist, index) => `<article class="pf-playlist-card"><div><strong>${escapeHtml(playlist.name)}</strong><small>${playlist.tracks.length} lagu · ${new Date(playlist.createdAt || Date.now()).toLocaleDateString("id-ID")}</small></div><div class="pf-inline-actions"><button data-pf-playlist="${index}" data-pf-action="open-playlist">Buka</button><button data-pf-playlist="${index}" data-pf-action="delete-playlist" aria-label="Hapus playlist">Hapus</button></div></article>`).join("") : `<div class="pf-empty-inline">Belum ada playlist yang diimpor.</div>`}</div>`;
  }

  function streakDays() {
    let streak = 0;
    const cursor = new Date();
    if (!data.daily[dateKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
    while (data.daily[dateKey(cursor)] && streak < 366) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function recapMarkup() {
    const top = (data.history || []).slice().sort((a,b) => (b.seconds||0) - (a.seconds||0)).slice(0,5);
    const total = data.totalSeconds || 0;
    const playCount = (data.history || []).reduce((sum, item) => sum + (item.plays || 0), 0);
    return `<div class="pf-stats-grid"><div><strong>${formatDuration(total)}</strong><small>Total waktu mendengarkan</small></div><div><strong>${streakDays()} hari</strong><small>Streak aktif</small></div><div><strong>${playCount}</strong><small>Jumlah sesi lagu</small></div></div>
      <div class="pf-section"><h3>Lagu paling sering diputar</h3>${top.length ? `<div class="pf-ranking">${top.map((item,index) => `<div><span>${index+1}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.artist)}</small></div><em>${formatDuration(item.seconds || 0)}</em></div>`).join("")}</div>` : `<p>Statistik akan muncul setelah kamu mendengarkan musik melalui Pisee.</p>`}</div>
      <p class="pf-footnote">Recap dihitung secara lokal dari sesi pemutaran yang terdeteksi di perangkat ini.</p>`;
  }

  function studioMarkup() {
    return `<div class="pf-section"><h3>Poster lagu</h3><p>Buat poster gambar dari lagu yang sedang diputar. Sampul dimuat jika sumber mengizinkan; jika tidak, Pisee membuat latar gradasi.</p><div class="pf-poster-preview" id="pf-poster-preview"><span>PISEE</span><strong>${escapeHtml(getTrack().title)}</strong><small>${escapeHtml(getTrack().artist)}</small></div><button class="pf-primary" data-pf-action="make-poster">Buat & simpan poster PNG</button></div>
      <div class="pf-section"><h3>Cadangan Pisee</h3><p>Ekspor playlist lokal, recap, dan preferensi fitur sebagai satu file JSON. Data pemutaran akun YouTube Music tidak termasuk.</p><div class="pf-import-actions"><button class="pf-primary" data-pf-action="export-backup">Ekspor backup</button><button class="pf-secondary" data-pf-action="pick-backup">Pulihkan backup</button><input type="file" id="pf-backup-file" accept=".json,application/json" hidden></div></div>`;
  }

  function renderPanel() {
    const content = document.getElementById("pisee-feature-content");
    if (!content) return;
    const views = {
      overview: overviewMarkup,
      lyrics: lyricMarkup,
      playback: playbackMarkup,
      library: playlistsMarkup,
      recap: recapMarkup,
      studio: studioMarkup
    };
    content.innerHTML = (views[activeTab] || overviewMarkup)();
    document.querySelectorAll("#pisee-feature-panel [data-pf-tab]").forEach(button => {
      button.classList.toggle("active", button.dataset.pfTab === activeTab);
    });
    updateSleepLabel();
  }

  function parseLrc(text) {
    const lines = [];
    String(text || "").split(/\r?\n/).forEach((raw) => {
      const matches = Array.from(raw.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g));
      const lyric = raw.replace(/\[[^\]]+\]/g, "").trim();
      if (!lyric) return;
      matches.forEach((match) => {
        const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
        lines.push({ time: Number(match[1]) * 60 + Number(match[2]) + fraction, text: lyric });
      });
    });
    return lines.sort((a,b) => a.time - b.time);
  }

  window.__PISEE_LYRICS_API = {
    getLines: () => activeLyrics.map(line => line.text),
    getTimedLines: () => activeLyrics.map(line => ({ time: line.time, text: line.text })),
    currentIndex: () => {
      const media = currentVideo();
      const now = media && Number.isFinite(media.currentTime) ? media.currentTime : 0;
      return activeLyrics.reduce((found, line, index) => line.time <= now ? index : found, -1);
    }
  };

  async function fetchLyrics() {
    const track = getTrack();
    const key = trackKey(track);
    if (!track.title || track.title === "Lagu yang sedang diputar") {
      lyricsMessage = "Putar lagu terlebih dahulu, lalu cari lirik.";
      renderPanel();
      return;
    }
    if (data.lyricsCache[key]) {
      activeLyrics = data.lyricsCache[key];
      lyricsTrackKey = key;
      lyricsMessage = "Lirik ditemukan dari cache lokal.";
      renderPanel();
      return;
    }
    lyricsMessage = "Sedang mencari lirik tersinkron…";
    renderPanel();
    const video = currentVideo();
    try {
      const response = await browser.runtime.sendMessage({
        type: "pisee:lookup-lyrics",
        track: track.title,
        artist: track.artist,
        album: track.album,
        duration: video && Number.isFinite(video.duration) ? video.duration : 0
      });
      if (!response || !response.ok) {
        lyricsMessage = response && response.error ? response.error : "Lirik belum tersedia.";
        activeLyrics = [];
      } else {
        const parsed = parseLrc(response.syncedLyrics);
        if (parsed.length) {
          activeLyrics = parsed;
          data.lyricsCache[key] = parsed;
          saveData();
          lyricsMessage = "Lirik tersinkron ditemukan.";
        } else if (response.plainLyrics) {
          activeLyrics = response.plainLyrics.split(/\r?\n/).filter(Boolean).map((line, index) => ({ time: index * 4, text: line }));
          lyricsMessage = "Lirik teks ditemukan; layanan tidak menyediakan penanda waktu, jadi baris ditampilkan berurutan.";
        } else {
          activeLyrics = [];
          lyricsMessage = "Layanan tidak menemukan lirik untuk lagu ini.";
        }
        lyricsTrackKey = key;
      }
    } catch (error) {
      activeLyrics = [];
      lyricsMessage = "Layanan lirik tidak dapat dihubungi. Periksa koneksi internet.";
    }
    renderPanel();
  }

  function renderLyricsContent(updateOnly) {
    const content = document.getElementById("pisee-feature-content");
    if (!content || !document.getElementById("pisee-feature-panel")?.classList.contains("open")) return;
    if (!activeLyrics.length) {
      if (!updateOnly) content.innerHTML = lyricMarkup();
      return;
    }
    const video = currentVideo();
    const now = video && Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const activeIndex = activeLyrics.reduce((found, line, index) => line.time <= now ? index : found, -1);
    const paragraphs = content.querySelectorAll(".pf-synced-lyrics p");
    paragraphs.forEach((node, index) => {
      node.classList.toggle("active", index === activeIndex);
      node.classList.toggle("past", index < activeIndex);
    });
    if (activeIndex >= 0 && paragraphs[activeIndex] && !updateOnly) {
      paragraphs[activeIndex].scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  function setPlaybackRate(rate) {
    const value = Math.max(0.5, Math.min(2, Number(rate) || 1));
    data.playbackRate = value;
    const video = currentVideo();
    if (video) {
      video.playbackRate = value;
      video.defaultPlaybackRate = value;
    }
    saveData();
    renderPanel();
    toast(`Kecepatan pemutaran ${value.toFixed(2)}×`);
  }

  function applyVisualSettings() {
    const app = document.querySelector("#pisee-native-shell .p-app");
    if (app) app.dataset.pfTheme = data.theme || "rose";
    const mini = document.querySelector("#pisee-native-shell .p-mini-player");
    if (mini) mini.dataset.pfStyle = data.miniStyle || "glass";
    const player = document.querySelector("#pisee-native-shell .p-player-screen");
    if (player) player.classList.toggle("pf-ambient", Boolean(data.ambient));
  }

  function setTheme(theme) {
    if (!["rose", "violet", "ocean", "forest"].includes(theme)) return;
    data.theme = theme;
    saveData();
    applyVisualSettings();
    renderPanel();
  }

  function setMiniStyle(style) {
    if (!["glass", "solid", "compact"].includes(style)) return;
    data.miniStyle = style;
    saveData();
    applyVisualSettings();
    renderPanel();
  }

  function toggleAmbient() {
    data.ambient = !data.ambient;
    saveData();
    applyVisualSettings();
    renderPanel();
    toast(data.ambient ? "Mode ambient aktif" : "Mode ambient nonaktif");
  }

  function setVolume(value) {
    const volume = Math.max(0, Math.min(1, Number(value) / 100));
    data.volume = volume;
    const video = currentVideo();
    if (video) video.volume = volume;
    saveData();
    const label = document.querySelector("[data-pf-volume-label]");
    if (label) label.textContent = `${Math.round(volume * 100)}%`;
  }

  function startSleepTimer(minutes) {
    const value = Math.max(1, Math.min(240, Number(minutes) || 0));
    data.sleepAt = Date.now() + value * 60000;
    saveData();
    updateSleepLabel();
    toast(`Timer tidur aktif · ${value} menit`);
  }

  function cancelSleepTimer() {
    data.sleepAt = 0;
    saveData();
    updateSleepLabel();
    toast("Timer tidur dibatalkan");
  }

  function updateSleepLabel() {
    const node = document.getElementById("pf-timer-status");
    if (!node) return;
    if (!data.sleepAt) {
      node.textContent = "Belum ada timer aktif";
    } else {
      const remaining = Math.max(0, Math.ceil((data.sleepAt - Date.now()) / 60000));
      node.textContent = remaining ? `Timer aktif · sekitar ${remaining} menit tersisa` : "Timer selesai · menghentikan musik";
    }
  }

  function pauseSourcePlayer() {
    const local = window.__PISEE_LOCAL_API;
    if (local && local.active && local.active()) {
      local.pause?.();
      return;
    }
    const button = document.querySelector("ytmusic-player-bar #play-pause-button, #play-pause-button");
    if (button) button.click();
    else {
      const video = currentVideo();
      if (video) video.pause();
    }
  }

  function checkSleepTimer() {
    if (data.sleepAt && Date.now() >= data.sleepAt) {
      data.sleepAt = 0;
      saveData();
      pauseSourcePlayer();
      toast("Timer tidur selesai · musik dijeda");
      updateSleepLabel();
    }
  }

  function recordListening() {
    const track = getTrack();
    const key = trackKey(track);
    if (!track.title || track.title === "Lagu yang sedang diputar") return;
    const video = currentVideo();
    if (!video || video.paused || video.ended) {
      lastVideoTime = null;
      return;
    }
    const now = video.currentTime;
    const today = dateKey();
    if (key !== lastTrackKey) {
      lastTrackKey = key;
      lastVideoTime = now;
      const existing = data.history.find(item => item.key === key);
      if (existing) existing.plays = (existing.plays || 0) + 1;
      else data.history.push({ key, title: track.title, artist: track.artist, seconds: 0, plays: 1 });
    } else if (lastVideoTime != null) {
      const delta = now - lastVideoTime;
      if (delta > 0.25 && delta < 15) {
        const item = data.history.find(entry => entry.key === key);
        if (item) {
          item.seconds = (item.seconds || 0) + delta;
          item.title = track.title;
          item.artist = track.artist;
        }
        data.totalSeconds += delta;
        data.daily[today] = (data.daily[today] || 0) + delta;
      }
      lastVideoTime = now;
    } else {
      lastVideoTime = now;
    }
    data.history = data.history.slice(-150);
    saveData();
  }

  function parsePlaylistFile(filename, text) {
    const ext = filename.toLowerCase().split(".").pop();
    const tracks = [];
    if (ext === "m3u" || ext === "m3u8" || /^#EXTM3U/m.test(text)) {
      let pendingTitle = "";
      text.split(/\r?\n/).forEach(line => {
        const value = line.trim();
        if (!value) return;
        if (value.startsWith("#EXTINF:")) {
          pendingTitle = value.slice(value.indexOf(",") + 1).trim();
        } else if (!value.startsWith("#")) {
          const pathName = value.split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
          const title = pendingTitle || pathName || value;
          const parts = title.split(" - ");
          tracks.push({ title: parts.length > 1 ? parts.slice(1).join(" - ").trim() : title, artist: parts.length > 1 ? parts[0].trim() : "", source: value });
          pendingTitle = "";
        }
      });
    } else {
      const rows = text.split(/\r?\n/).filter(line => line.trim());
      rows.forEach((row, index) => {
        const columns = row.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(item => item.trim().replace(/^"|"$/g, ""));
        if (index === 0 && /title|track|song/i.test(columns[0] || "")) return;
        if (columns[0]) tracks.push({ title: columns[0], artist: columns[1] || "", source: "" });
      });
    }
    return tracks.filter(track => track.title).slice(0, 1000);
  }

  function importPlaylistFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const tracks = parsePlaylistFile(file.name, String(reader.result || ""));
      if (!tracks.length) {
        toast("Tidak menemukan daftar lagu di file tersebut.");
        return;
      }
      const name = file.name.replace(/\.[^.]+$/, "") || "Playlist impor";
      data.playlists.unshift({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, name, createdAt: Date.now(), tracks });
      saveData();
      renderPanel();
      toast(`${tracks.length} lagu berhasil diimpor`);
    };
    reader.onerror = () => toast("File playlist tidak dapat dibaca.");
    reader.readAsText(file);
  }

  function searchTrack(title, artist) {
    const query = `${title} ${artist || ""}`.trim();
    const input = document.querySelector("ytmusic-search-box input#input, ytmusic-search-box input, input[placeholder*='Search' i], input[aria-label*='Search' i]");
    if (!input) {
      toast("Kolom pencarian musik belum tersedia. Buka tab Cari terlebih dahulu.");
      return;
    }
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (setter) setter.call(input, query); else input.value = query;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
    closePanel();
    toast(`Mencari: ${title}`);
  }

  function exportBackup() {
    const backup = {
      format: "pisee-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    downloadBlob(blob, `Pisee-Backup-${dateKey()}.json`);
    toast("Backup Pisee berhasil dibuat");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (parsed.format !== "pisee-backup" || !parsed.data) throw new Error("Format cadangan tidak dikenali");
        data = Object.assign({}, DEFAULTS, parsed.data);
        saveData();
        renderPanel();
        toast("Backup Pisee berhasil dipulihkan");
      } catch (error) {
        toast(error.message || "File backup tidak valid");
      }
    };
    reader.onerror = () => toast("File backup tidak dapat dibaca");
    reader.readAsText(file);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function drawPoster() {
    const track = getTrack();
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
    gradient.addColorStop(0, "#fa243c");
    gradient.addColorStop(0.55, "#763c83");
    gradient.addColorStop(1, "#15162d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawText = () => {
      ctx.fillStyle = "rgba(255,255,255,.12)";
      ctx.beginPath();
      ctx.roundRect(84, 84, 912, 1182, 48);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 34px Arial, sans-serif";
      ctx.fillText("PISEE", 118, 150);
      ctx.fillStyle = "rgba(255,255,255,.76)";
      ctx.font = "600 24px Arial, sans-serif";
      ctx.fillText("NOW PLAYING", 118, 1000);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 56px Arial, sans-serif";
      wrapCanvasText(ctx, track.title, 118, 1080, 840, 65, 2);
      ctx.fillStyle = "rgba(255,255,255,.78)";
      ctx.font = "400 34px Arial, sans-serif";
      wrapCanvasText(ctx, track.artist, 118, 1225, 840, 43, 1);
      canvas.toBlob(blob => {
        if (!blob) {
          toast("Poster tidak dapat disimpan di perangkat ini.");
          return;
        }
        downloadBlob(blob, `Pisee-Poster-${dateKey()}.png`);
        toast("Poster lagu berhasil disimpan");
      }, "image/png");
    };

    if (track.image) {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.filter = "blur(45px)";
        ctx.drawImage(image, -60, -60, 1200, 1200);
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(118, 205, 844, 700, 44);
        ctx.clip();
        ctx.drawImage(image, 118, 205, 844, 700);
        ctx.restore();
        drawText();
      };
      image.onerror = drawText;
      image.src = track.image;
    } else {
      drawText();
    }
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || "").split(/\s+/);
    let line = "";
    let lines = 0;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        line = word;
        y += lineHeight;
        lines++;
        if (lines >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line && lines < maxLines) ctx.fillText(line, x, y);
  }

  function handleClick(event) {
    const open = event.target.closest("[data-pf-open]");
    if (open) { openPanel("overview"); return; }
    const close = event.target.closest("[data-pf-close]");
    if (close) { closePanel(); return; }
    const tab = event.target.closest("[data-pf-tab]");
    if (tab) { activeTab = tab.dataset.pfTab; renderPanel(); return; }
    const rate = event.target.closest("[data-pf-rate]");
    if (rate) { setPlaybackRate(rate.dataset.pfRate); return; }
    const theme = event.target.closest("[data-pf-theme]");
    if (theme) { setTheme(theme.dataset.pfTheme); return; }
    const mini = event.target.closest("[data-pf-mini]");
    if (mini) { setMiniStyle(mini.dataset.pfMini); return; }
    const timer = event.target.closest("[data-pf-timer]");
    if (timer) { startSleepTimer(timer.dataset.pfTimer); return; }
    const action = event.target.closest("[data-pf-action]");
    if (!action) return;

    switch (action.dataset.pfAction) {
      case "fetch-lyrics": fetchLyrics(); break;
      case "cancel-timer": cancelSleepTimer(); break;
      case "toggle-ambient": toggleAmbient(); break;
      case "pick-playlist": document.getElementById("pf-playlist-file")?.click(); break;
      case "open-playlist": {
        const playlist = data.playlists[Number(action.dataset.pfPlaylist)];
        if (playlist) {
          activeTab = "library";
          const content = document.getElementById("pisee-feature-content");
          if (content) content.innerHTML = `<div class="pf-section"><button class="pf-text-button" data-pf-tab="library">‹ Kembali ke playlist</button><h3>${escapeHtml(playlist.name)}</h3><div class="pf-track-list">${playlist.tracks.map((track,index)=>`<button data-pf-track="${index}" data-pf-playlist="${data.playlists.indexOf(playlist)}"><span>${index+1}</span><div><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.artist)}</small></div><b>▶</b></button>`).join("")}</div></div>`;
          document.querySelectorAll("#pisee-feature-panel [data-pf-tab]").forEach(button => button.classList.toggle("active", button.dataset.pfTab === "library"));
        }
        break;
      }
      case "delete-playlist": {
        const index = Number(action.dataset.pfPlaylist);
        if (Number.isInteger(index) && data.playlists[index]) {
          data.playlists.splice(index, 1);
          saveData();
          renderPanel();
          toast("Playlist dihapus dari koleksi lokal");
        }
        break;
      }
      case "export-backup": exportBackup(); break;
      case "pick-backup": document.getElementById("pf-backup-file")?.click(); break;
      case "make-poster": drawPoster(); break;
      default: break;
    }
  }

  function handleTrackClick(event) {
    const trackButton = event.target.closest("[data-pf-track]");
    if (!trackButton) return;
    const playlist = data.playlists[Number(trackButton.dataset.pfPlaylist)];
    const track = playlist && playlist.tracks[Number(trackButton.dataset.pfTrack)];
    if (track) searchTrack(track.title, track.artist);
  }

  function handleChange(event) {
    if (event.target.matches("[data-pf-volume]")) setVolume(event.target.value);
    if (event.target.id === "pf-playlist-file" && event.target.files && event.target.files[0]) importPlaylistFile(event.target.files[0]);
    if (event.target.id === "pf-backup-file" && event.target.files && event.target.files[0]) importBackup(event.target.files[0]);
  }

  function applySavedPlaybackSettings() {
    const video = currentVideo();
    if (video) {
      video.playbackRate = data.playbackRate || 1;
      video.defaultPlaybackRate = data.playbackRate || 1;
      video.volume = Number.isFinite(data.volume) ? data.volume : 1;
    }
    applyVisualSettings();
  }

  function tick() {
    ensureButton();
    applySavedPlaybackSettings();
    recordListening();
    checkSleepTimer();
    if (activeTab === "lyrics") renderLyricsContent(true);
  }

  function boot() {
    const attach = () => {
      const host = root();
      if (!host) {
        setTimeout(attach, 250);
        return;
      }
      host.addEventListener("click", handleClick);
      host.addEventListener("click", handleTrackClick);
      host.addEventListener("change", handleChange);
      ensureButton();
      applySavedPlaybackSettings();
      applyVisualSettings();
      clearInterval(statsTicker);
      statsTicker = setInterval(tick, 5000);
      sleepTicker = setInterval(checkSleepTimer, 5000);
      const video = currentVideo();
      if (video) {
        video.addEventListener("timeupdate", recordListening);
        video.addEventListener("play", recordListening);
      }
      window.addEventListener("pisee:local-player-update", () => {
        const localAudio = currentVideo();
        if (localAudio && !localAudio.__piseeStatsBound) {
          localAudio.__piseeStatsBound = true;
          localAudio.addEventListener("timeupdate", recordListening);
          localAudio.addEventListener("play", recordListening);
        }
      });
    };
    attach();
    let ensureButtonTimer = 0;
    const observer = new MutationObserver(() => {
      if (ensureButtonTimer) return;
      ensureButtonTimer = setTimeout(() => { ensureButtonTimer = 0; ensureButton(); }, 1200);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
