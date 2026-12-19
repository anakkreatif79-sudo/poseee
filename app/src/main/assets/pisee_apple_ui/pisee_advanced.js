/* Pisee Advanced Studio
 * Local offline audio, browser-side DSP for imported files, ChordPro viewer,
 * public-playlist import helpers, and native device integrations.
 */
(() => {
  "use strict";
  if (window.__PISEE_ADVANCED_STUDIO__) return;
  window.__PISEE_ADVANCED_STUDIO__ = true;

  const DB_NAME = "pisee-offline-library";
  const DB_VERSION = 1;
  const STORE = "tracks";
  const PREF_KEY = "pisee.advanced.prefs.v1";
  const CHORD_KEY = "pisee.chords.v1";
  const PLAYLIST_KEY = "pisee.service-imports.v1";
  const AUDIO_PRESETS = {
    flat: { name: "Flat", bands: [0, 0, 0, 0, 0, 0], reverb: 0, spatial: 0, rate: 1, normalize: false },
    bass: { name: "Bass kuat", bands: [5, 4, 2, 0, -1, -1], reverb: 0, spatial: 0, rate: 1, normalize: true },
    vocal: { name: "Vokal jelas", bands: [-2, -1, 1, 3, 4, 2], reverb: 0, spatial: 0, rate: 1, normalize: true },
    treble: { name: "Treble kuat", bands: [-2, -1, 0, 1, 4, 5], reverb: 0, spatial: 0, rate: 1, normalize: false },
    loFi: { name: "Lo-fi", bands: [3, 1, -2, -1, -3, -5], reverb: 0.12, spatial: 0, rate: 0.95, normalize: true },
    nightcore: { name: "Nightcore", bands: [1, 0, 0, 2, 3, 3], reverb: 0, spatial: 0, rate: 1.12, normalize: true },
    slowed: { name: "Slowed + reverb", bands: [2, 1, 0, 0, 1, -1], reverb: 0.34, spatial: 0, rate: 0.86, normalize: true },
    eightD: { name: "8D", bands: [0, 0, 0, 0, 0, 0], reverb: 0.08, spatial: 1, rate: 1, normalize: true }
  };

  const defaultPrefs = {
    preset: "flat",
    bands: [0, 0, 0, 0, 0, 0],
    reverb: 0,
    spatial: 0,
    rate: 1,
    normalize: false,
    volume: 0.95,
    crossfadeSeconds: 0
  };

  let prefs = readJson(PREF_KEY, defaultPrefs);
  prefs = Object.assign({}, defaultPrefs, prefs);
  let panelTab = "audio";
  let dbPromise = null;
  let songs = [];
  let activeSong = null;
  let activeObjectUrl = "";
  let audio = null;
  let audioContext = null;
  let mediaSource = null;
  let audioNext = null;
  let audioNextSource = null;
  let analyser = null;
  let deckGainA = null;
  let deckGainB = null;
  let nextObjectUrl = "";
  let crossfadeStarted = false;
  let crossfadeNextSong = null;
  let filters = [];
  let compressor = null;
  let dryGain = null;
  let wetGain = null;
  let convolver = null;
  let masterGain = null;
  let stereoPanner = null;
  let recordingDestination = null;
  let lfo = null;
  let lfoDepth = null;
  let dspAvailable = false;
  let chordDoc = readJson(CHORD_KEY, { title: "Lembar chord", artist: "", text: "", shift: 0 });
  let importedPlaylists = readJson(PLAYLIST_KEY, []);
  let islandEnabled = false;
  let listenBrainzToken = String(readJson("pisee.listenbrainz.token", "") || "");
  let lastScrobbledKey = "";

  function readJson(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value == null ? fallback : value;
    } catch (_) { return fallback; }
  }

  function saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { console.warn("Pisee advanced storage", error); toast("Penyimpanan perangkat tidak cukup."); }
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function host() { return document.querySelector("#pisee-native-shell .p-app"); }
  function toast(message) {
    const node = document.querySelector("#pisee-native-shell #pisee-toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove("visible"), 2600);
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error("Penyimpanan offline tidak tersedia di browser ini.")); return; }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Database offline gagal dibuka."));
    });
    return dbPromise;
  }

  async function dbRun(mode, operation) {
    const database = await openDb();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      const request = operation(store);
      let result;
      if (request) {
        request.onsuccess = () => { result = request.result; };
        request.onerror = () => reject(request.error || tx.error);
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error("Transaksi penyimpanan gagal."));
      tx.onabort = () => reject(tx.error || new Error("Transaksi penyimpanan dibatalkan."));
    });
  }

  async function refreshSongs() {
    songs = await dbRun("readonly", store => store.getAll()) || [];
    songs.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    return songs;
  }

  function createAudioElement() {
    if (audio) return audio;
    audio = document.createElement("audio");
    audio.id = "pisee-offline-audio";
    audio.preload = "metadata";
    audio.setAttribute("playsinline", "true");
    audio.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;bottom:-10px;opacity:0;pointer-events:none";
    document.body.appendChild(audio);
    attachAudioEvents(audio);
    return audio;
  }

  function attachAudioEvents(element) {
    element.addEventListener("timeupdate", () => {
      dispatchPlayerUpdate();
      if (element === audio) maybeStartCrossfade();
    });
    element.addEventListener("durationchange", dispatchPlayerUpdate);
    element.addEventListener("play", () => { updateMediaSession(); dispatchPlayerUpdate(); });
    element.addEventListener("pause", dispatchPlayerUpdate);
    element.addEventListener("ended", () => {
      if (element === audio) {
        submitListenBrainz();
        if (!crossfadeStarted) playNext();
      }
    });
  }

  function makeImpulseResponse(ctx, seconds = 2.1, decay = 2.4) {
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * seconds));
    const buffer = ctx.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const fade = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * fade;
      }
    }
    return buffer;
  }

  function initDsp() {
    if (dspAvailable) return true;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    try {
      createAudioElement();
      audioContext = new AudioContextClass();
      mediaSource = audioContext.createMediaElementSource(audio);
      deckGainA = audioContext.createGain();
      deckGainA.gain.value = 1;
      deckGainB = audioContext.createGain();
      deckGainB.gain.value = 0;
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0.72;
      const frequencies = [60, 170, 350, 1000, 3500, 10000];
      filters = frequencies.map((frequency, index) => {
        const filter = audioContext.createBiquadFilter();
        filter.frequency.value = frequency;
        filter.type = index === 0 ? "lowshelf" : index === frequencies.length - 1 ? "highshelf" : "peaking";
        filter.Q.value = index === 0 || index === frequencies.length - 1 ? 0.7 : 1.05;
        return filter;
      });
      compressor = audioContext.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 22;
      compressor.ratio.value = 2.6;
      compressor.attack.value = 0.012;
      compressor.release.value = 0.22;
      dryGain = audioContext.createGain();
      wetGain = audioContext.createGain();
      convolver = audioContext.createConvolver();
      convolver.buffer = makeImpulseResponse(audioContext);
      masterGain = audioContext.createGain();
      stereoPanner = audioContext.createStereoPanner();
      lfo = audioContext.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.11;
      lfoDepth = audioContext.createGain();
      lfoDepth.gain.value = 0;
      lfo.connect(lfoDepth);
      lfoDepth.connect(stereoPanner.pan);
      lfo.start();

      mediaSource.connect(deckGainA);
      mediaSource.connect(analyser);
      let previous = filters[0];
      deckGainA.connect(previous);
      for (let index = 0; index < filters.length - 1; index++) {
        filters[index].connect(filters[index + 1]);
      }
      previous = filters[filters.length - 1];
      previous.connect(compressor);
      compressor.connect(dryGain);
      dryGain.connect(masterGain);
      compressor.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(masterGain);
      masterGain.connect(stereoPanner);
      stereoPanner.connect(audioContext.destination);
      recordingDestination = audioContext.createMediaStreamDestination();
      // Keep the exported track sourced from the unprocessed local media element.
      // The playback DSP chain remains unchanged for normal listening.
      mediaSource.connect(recordingDestination);
      dspAvailable = true;
      applyDsp();
      return true;
    } catch (error) {
      console.warn("Pisee DSP could not initialize", error);
      dspAvailable = false;
      toast("Efek audio tidak tersedia pada sesi browser ini; musik offline tetap bisa diputar.");
      return false;
    }
  }

  function ensureNextDeck() {
    if (audioNext && audioNextSource && deckGainB) return true;
    if (!audioContext || !filters.length) return false;
    try {
      audioNext = document.createElement("audio");
      audioNext.id = "pisee-offline-audio-next";
      audioNext.preload = "auto";
      audioNext.setAttribute("playsinline", "true");
      audioNext.style.cssText = "position:fixed;width:1px;height:1px;left:-12px;bottom:-12px;opacity:0;pointer-events:none";
      document.body.appendChild(audioNext);
      attachAudioEvents(audioNext);
      audioNextSource = audioContext.createMediaElementSource(audioNext);
      audioNextSource.connect(deckGainB);
      audioNextSource.connect(analyser);
      return true;
    } catch (error) {
      console.warn("Pisee crossfade deck is unavailable", error);
      return false;
    }
  }

  function nextSongAfterCurrent() {
    if (!activeSong || !songs.length) return null;
    const index = songs.findIndex(song => song.id === activeSong.id);
    return songs[(index + 1) % songs.length] || null;
  }

  async function maybeStartCrossfade() {
    const seconds = Math.max(0, Math.min(8, Number(prefs.crossfadeSeconds) || 0));
    if (!seconds || crossfadeStarted || !audio || !Number.isFinite(audio.duration) || audio.duration < seconds + 2) return;
    if (audio.duration - audio.currentTime > seconds) return;
    const nextSong = nextSongAfterCurrent();
    if (!nextSong || nextSong.id === activeSong?.id) return;
    if (!await ensureDspReady() || !ensureNextDeck()) return;
    crossfadeStarted = true;
    crossfadeNextSong = nextSong;
    submitListenBrainz();
    if (nextObjectUrl) URL.revokeObjectURL(nextObjectUrl);
    nextObjectUrl = URL.createObjectURL(nextSong.blob);
    audioNext.src = nextObjectUrl;
    audioNext.currentTime = 0;
    try {
      await audioNext.play();
      const now = audioContext.currentTime;
      deckGainA.gain.cancelScheduledValues(now);
      deckGainB.gain.cancelScheduledValues(now);
      deckGainA.gain.setValueAtTime(deckGainA.gain.value, now);
      deckGainB.gain.setValueAtTime(0, now);
      deckGainA.gain.linearRampToValueAtTime(0, now + seconds);
      deckGainB.gain.linearRampToValueAtTime(1, now + seconds);
      window.setTimeout(() => {
        if (!crossfadeStarted || !crossfadeNextSong) return;
        const previousAudio = audio;
        const previousSource = mediaSource;
        const previousGain = deckGainA;
        const previousUrl = activeObjectUrl;
        previousAudio.pause();
        audio = audioNext;
        audioNext = previousAudio;
        mediaSource = audioNextSource;
        audioNextSource = previousSource;
        deckGainA = deckGainB;
        deckGainB = previousGain;
        activeObjectUrl = nextObjectUrl;
        nextObjectUrl = "";
        activeSong = crossfadeNextSong;
        crossfadeNextSong = null;
        crossfadeStarted = false;
        try {
          audioNext.removeAttribute("src");
          audioNext.load();
          deckGainA.gain.value = 1;
          deckGainB.gain.value = 0;
        } catch (_) {}
        if (previousUrl) URL.revokeObjectURL(previousUrl);
        updateMediaSession();
        dispatchPlayerUpdate();
      }, Math.ceil(seconds * 1000) + 100);
    } catch (error) {
      crossfadeStarted = false;
      crossfadeNextSong = null;
      if (nextObjectUrl) URL.revokeObjectURL(nextObjectUrl);
      nextObjectUrl = "";
      console.warn("Pisee crossfade could not start", error);
    }
  }

  function setCrossfade(seconds) {
    prefs.crossfadeSeconds = Math.max(0, Math.min(8, Number(seconds) || 0));
    saveJson(PREF_KEY, prefs);
    toast(prefs.crossfadeSeconds ? `Crossfade ${prefs.crossfadeSeconds} detik aktif untuk musik offline` : "Crossfade dimatikan");
  }

  function applyDsp() {
    if (!dspAvailable || !audioContext) return;
    const now = audioContext.currentTime;
    prefs.bands.forEach((value, index) => filters[index]?.gain.setTargetAtTime(Number(value) || 0, now, 0.04));
    wetGain.gain.setTargetAtTime(Math.max(0, Math.min(0.6, Number(prefs.reverb) || 0)), now, 0.05);
    dryGain.gain.setTargetAtTime(1, now, 0.05);
    masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, Number(prefs.volume) || 0)), now, 0.04);
    lfoDepth.gain.setTargetAtTime(Math.max(0, Math.min(1, Number(prefs.spatial) || 0)), now, 0.08);
    compressor.threshold.setTargetAtTime(prefs.normalize ? -25 : -6, now, 0.08);
    compressor.ratio.setTargetAtTime(prefs.normalize ? 4.5 : 1, now, 0.08);
    if (audio) {
      audio.playbackRate = Math.max(0.5, Math.min(1.5, Number(prefs.rate) || 1));
      try { audio.preservesPitch = false; audio.mozPreservesPitch = false; } catch (_) {}
    }
    saveJson(PREF_KEY, prefs);
  }

  async function ensureDspReady() {
    createAudioElement();
    if (!initDsp()) return false;
    try { await audioContext.resume(); } catch (_) {}
    return true;
  }

  function fileMetadata(file) {
    const base = file.name.replace(/\.[^.]+$/, "");
    const parts = base.split(/\s+[—–-]\s+/);
    return {
      title: parts.length > 1 ? parts.slice(1).join(" - ").trim() : base,
      artist: parts.length > 1 ? parts[0].trim() : "Artis tidak diketahui",
      album: "Musik di perangkat"
    };
  }

  async function importAudioFiles(files) {
    const list = Array.from(files || []).filter(file => file.type.startsWith("audio/") || /\.(mp3|m4a|aac|flac|wav|ogg|opus|aiff|alac)$/i.test(file.name));
    if (!list.length) { toast("Pilih file audio yang didukung."); return; }
    try {
      if (navigator.storage?.persist) await navigator.storage.persist();
      for (const file of list) {
        const meta = fileMetadata(file);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        await dbRun("readwrite", store => store.put({
          id, title: meta.title, artist: meta.artist, album: meta.album,
          fileName: file.name, mime: file.type || "audio/mpeg", size: file.size,
          blob: file, addedAt: Date.now()
        }));
      }
      await refreshSongs();
      renderPanel();
      toast(`${list.length} file disimpan untuk pemutaran offline`);
    } catch (error) {
      console.error(error);
      toast("Impor gagal. Periksa ruang penyimpanan perangkat.");
    }
  }

  function pauseYoutubeSource() {
    const video = Array.from(document.querySelectorAll("video")).find(item => !item.paused);
    if (video) video.pause();
    const button = document.querySelector("ytmusic-player-bar #play-pause-button");
    const label = (button?.getAttribute("aria-label") || "").toLowerCase();
    if (button && label.includes("pause")) button.click();
  }

  async function playSong(id) {
    const song = songs.find(item => item.id === id) || await dbRun("readonly", store => store.get(id));
    if (!song || !song.blob) { toast("File audio tidak ditemukan di penyimpanan offline."); return false; }
    crossfadeStarted = false;
    crossfadeNextSong = null;
    if (audioNext) { audioNext.pause(); audioNext.removeAttribute("src"); audioNext.load(); }
    if (nextObjectUrl) { URL.revokeObjectURL(nextObjectUrl); nextObjectUrl = ""; }
    pauseYoutubeSource();
    createAudioElement();
    if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = URL.createObjectURL(song.blob);
    activeSong = song;
    audio.src = activeObjectUrl;
    audio.currentTime = 0;
    await ensureDspReady();
    if (deckGainA && deckGainB) { deckGainA.gain.value = 1; deckGainB.gain.value = 0; }
    try {
      await audio.play();
      updateMediaSession();
      dispatchPlayerUpdate();
      return true;
    } catch (error) {
      console.warn(error);
      toast("Pemutaran gagal. Format file mungkin tidak didukung perangkat.");
      return false;
    }
  }

  function setMediaSessionAction(name, callback) {
    try { navigator.mediaSession?.setActionHandler(name, callback); } catch (_) {}
  }

  function updateMediaSession() {
    if (!activeSong || !navigator.mediaSession) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: activeSong.title,
          artist: activeSong.artist,
          album: activeSong.album || "Pisee Offline",
          artwork: []
        });
      }
      setMediaSessionAction("play", () => audio?.play());
      setMediaSessionAction("pause", () => audio?.pause());
      setMediaSessionAction("previoustrack", () => playPrevious());
      setMediaSessionAction("nexttrack", () => playNext());
      setMediaSessionAction("seekbackward", details => { if (audio) audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10)); });
      setMediaSessionAction("seekforward", details => { if (audio) audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + (details.seekOffset || 10)); });
    } catch (_) {}
  }

  function dispatchPlayerUpdate() {
    window.dispatchEvent(new CustomEvent("pisee:local-player-update"));
    updateIslandInPage();
  }

  function playNext() {
    if (!activeSong || !songs.length) return;
    const index = songs.findIndex(song => song.id === activeSong.id);
    const next = songs[(index + 1) % songs.length];
    if (next) playSong(next.id);
  }

  function playPrevious() {
    if (!activeSong || !songs.length) return;
    if (audio && audio.currentTime > 3) { audio.currentTime = 0; return; }
    const index = songs.findIndex(song => song.id === activeSong.id);
    const previous = songs[(index - 1 + songs.length) % songs.length];
    if (previous) playSong(previous.id);
  }

  function stopLocalPlayback() {
    crossfadeStarted = false;
    crossfadeNextSong = null;
    if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
    if (audioNext) { audioNext.pause(); audioNext.removeAttribute("src"); audioNext.load(); }
    if (nextObjectUrl) URL.revokeObjectURL(nextObjectUrl);
    nextObjectUrl = "";
    if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = "";
    activeSong = null;
    try {
      ["play", "pause", "previoustrack", "nexttrack", "seekbackward", "seekforward"].forEach(action => navigator.mediaSession?.setActionHandler(action, null));
      if (navigator.mediaSession) navigator.mediaSession.metadata = null;
    } catch (_) {}
    dispatchPlayerUpdate();
  }

  window.__PISEE_LOCAL_API = {
    active: () => Boolean(activeSong),
    getCurrent: () => activeSong ? ({ title: activeSong.title, artist: activeSong.artist, album: activeSong.album || "Musik di perangkat", artwork: "" }) : null,
    isPlaying: () => Boolean(audio && !audio.paused),
    play: () => audio?.play(),
    pause: () => audio?.pause(),
    toggle: () => audio && (audio.paused ? audio.play() : audio.pause()),
    next: playNext,
    previous: playPrevious,
    getProgress: () => audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration * 100 : 0,
    getCurrentTime: () => audio?.currentTime || 0,
    getDuration: () => audio?.duration || 0,
    seek: percent => { if (audio && Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Math.max(0, Math.min(1, percent / 100)); },
    getAudioElement: () => audio,
    getRecordingStream: async () => {
      if (!activeSong) return null;
      const ready = await ensureDspReady();
      if (!ready || !recordingDestination) return null;
      if (audioContext?.state === "suspended") await audioContext.resume();
      return recordingDestination.stream;
    },
    playById: id => playSong(id),
    list: () => songs.slice()
  };


  async function submitListenBrainz() {
    if (!listenBrainzToken || !activeSong || lastScrobbledKey === activeSong.id) return;
    const payload = {
      listen_type: "single",
      payload: [{
        listened_at: Math.floor(Date.now() / 1000),
        track_metadata: {
          artist_name: activeSong.artist || "Artis tidak diketahui",
          track_name: activeSong.title || "Musik offline",
          release_name: activeSong.album || "Musik di perangkat",
          additional_info: { media_player: "Pisee", submission_client: "Pisee", submission_client_version: "2.3.0" }
        }
      }]
    };
    try {
      const response = await fetch("https://api.listenbrainz.org/1/submit-listens", {
        method: "POST",
        headers: { Authorization: `Token ${listenBrainzToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (response.ok) lastScrobbledKey = activeSong.id;
      else console.warn("ListenBrainz rejected the Pisee scrobble:", response.status);
    } catch (error) {
      console.warn("ListenBrainz scrobble failed", error);
    }
  }

  function addTopButton() {
    const actions = document.querySelector("#pisee-native-shell .p-top-actions");
    if (!actions || actions.querySelector("[data-pa-open]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "p-top-button pa-open-button";
    button.dataset.paOpen = "true";
    button.setAttribute("aria-label", "Pisee Studio");
    button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5m0 14h16M8 15V9m4 6V5m4 10v-4m4 4V7"/></svg>';
    actions.insertBefore(button, actions.lastElementChild || null);
  }

  function panelMarkup() {
    return `<section class="pa-panel" id="pisee-advanced-panel" aria-hidden="true">
      <header class="pa-header"><div><span class="pa-kicker">PISEE MUSIC LAB</span><h2>Studio & fitur</h2><p>Audio, musik offline, chord, impor, dan perangkat.</p></div><button class="pa-close" data-pa-close aria-label="Tutup">×</button></header>
      <nav class="pa-tabs"><button data-pa-tab="audio">Audio</button><button data-pa-tab="offline">Offline</button><button data-pa-tab="chords">Chord</button><button data-pa-tab="creator">Kreator</button><button data-pa-tab="import">Impor</button><button data-pa-tab="devices">Perangkat</button></nav>
      <div class="pa-content" id="pisee-advanced-content"></div>
    </section>`;
  }

  function openPanel(tab = "audio") {
    const app = host();
    if (!app) return;
    if (!document.getElementById("pisee-advanced-panel")) app.insertAdjacentHTML("beforeend", panelMarkup());
    panelTab = tab;
    document.getElementById("pisee-advanced-panel").classList.add("open");
    document.getElementById("pisee-advanced-panel").setAttribute("aria-hidden", "false");
    refreshSongs().finally(renderPanel);
    renderPanel();
  }

  function closePanel() {
    const panel = document.getElementById("pisee-advanced-panel");
    if (!panel) return;
    panel.classList.remove("open");
    panel.setAttribute("aria-hidden", "true");
  }

  function audioMarkup() {
    const current = activeSong ? `${esc(activeSong.title)} · ${esc(activeSong.artist)}` : "Belum ada file offline yang diputar";
    const labels = ["60 Hz", "170 Hz", "350 Hz", "1 kHz", "3.5 kHz", "10 kHz"];
    return `<div class="pa-now-card"><div class="pa-eq-disc">♫</div><div><small>PEMUTAR OFFLINE</small><strong>${current}</strong><span>${dspAvailable ? "Audio Studio siap" : "Efek aktif saat lagu offline diputar"}</span></div></div>
      <div class="pa-section"><div class="pa-section-title"><div><h3>Equalizer 6-band</h3><p>Efek DSP diterapkan pada file lokal di Pisee.</p></div><span class="pa-state">${dspAvailable ? "AKTIF" : "SIAP"}</span></div>
        <div class="pa-preset-grid">${Object.entries(AUDIO_PRESETS).map(([key, preset]) => `<button data-pa-preset="${key}" class="${prefs.preset === key ? "selected" : ""}">${preset.name}</button>`).join("")}</div>
        <div class="pa-eq-grid">${labels.map((label, index) => `<label><span>${label}</span><input type="range" min="-12" max="12" step="1" value="${Number(prefs.bands[index] || 0)}" data-pa-band="${index}"><b>${Number(prefs.bands[index] || 0)} dB</b></label>`).join("")}</div>
      </div>
      <div class="pa-section"><h3>Efek suara</h3>
        <label class="pa-switch-row"><span><strong>Slowed / Nightcore</strong><small>Ubah tempo dan pitch file offline.</small></span><select data-pa-rate><option value="0.75" ${prefs.rate === .75 ? "selected" : ""}>0.75×</option><option value="0.86" ${prefs.rate === .86 ? "selected" : ""}>0.86×</option><option value="0.95" ${prefs.rate === .95 ? "selected" : ""}>0.95×</option><option value="1" ${prefs.rate === 1 ? "selected" : ""}>Normal</option><option value="1.12" ${prefs.rate === 1.12 ? "selected" : ""}>1.12×</option><option value="1.25" ${prefs.rate === 1.25 ? "selected" : ""}>1.25×</option><option value="1.5" ${prefs.rate === 1.5 ? "selected" : ""}>1.5×</option></select></label>
        <label class="pa-range-row"><span>Reverb</span><input type="range" min="0" max="60" step="1" value="${Math.round(prefs.reverb * 100)}" data-pa-reverb><b>${Math.round(prefs.reverb * 100)}%</b></label>
        <label class="pa-range-row"><span>8D stereo</span><input type="range" min="0" max="100" step="1" value="${Math.round(prefs.spatial * 100)}" data-pa-spatial><b>${Math.round(prefs.spatial * 100)}%</b></label>
        <label class="pa-switch-row"><span><strong>Normalisasi volume</strong><small>Kompresor ringan untuk meratakan dinamika.</small></span><input type="checkbox" data-pa-normalize ${prefs.normalize ? "checked" : ""}></label>
        <label class="pa-range-row"><span>Volume</span><input type="range" min="0" max="100" step="1" value="${Math.round(prefs.volume * 100)}" data-pa-master><b>${Math.round(prefs.volume * 100)}%</b></label>
        <label class="pa-switch-row"><span><strong>Crossfade antar lagu</strong><small>Transisi tumpang tindih untuk file offline.</small></span><select data-pa-crossfade><option value="0" ${Number(prefs.crossfadeSeconds) === 0 ? "selected" : ""}>Mati</option><option value="2" ${Number(prefs.crossfadeSeconds) === 2 ? "selected" : ""}>2 detik</option><option value="4" ${Number(prefs.crossfadeSeconds) === 4 ? "selected" : ""}>4 detik</option><option value="6" ${Number(prefs.crossfadeSeconds) === 6 ? "selected" : ""}>6 detik</option><option value="8" ${Number(prefs.crossfadeSeconds) === 8 ? "selected" : ""}>8 detik</option></select></label>
        <p class="pa-note">Catatan: EQ, bass, treble, reverb, 8D, normalisasi, dan tempo bekerja pada file audio yang kamu impor ke Pisee. Audio streaming YouTube Music tetap memakai jalur audio GeckoView dan tidak diklaim sudah diproses oleh DSP ini.</p>
      </div>
      <div class="pa-section"><div class="pa-section-title"><div><h3>ListenBrainz</h3><p>Kirim riwayat lagu offline sebagai scrobble. Token disimpan lokal di perangkat ini.</p></div></div>
        <label class="pa-field-label">User token<input id="pa-listenbrainz-token" type="password" autocomplete="off" value="${esc(listenBrainzToken)}" placeholder="Tempel token ListenBrainz"></label>
        <button class="pa-secondary" data-pa-action="save-listenbrainz">Simpan token</button>
        <p class="pa-note">Scrobble hanya dikirim untuk file lokal yang diputar sampai selesai. Buat token akun di ListenBrainz secara terpisah; jangan membagikannya.</p>
      </div>`;
  }

  function offlineMarkup() {
    const list = songs.length ? songs.map(song => `<article class="pa-song-row"><button class="pa-song-play" data-pa-play="${esc(song.id)}">▶</button><div class="pa-song-info"><strong>${esc(song.title)}</strong><small>${esc(song.artist)} · ${formatBytes(song.size)}</small></div><button class="pa-song-remove" data-pa-delete="${esc(song.id)}" aria-label="Hapus">×</button></article>`).join("") : `<div class="pa-empty"><div>♫</div><h3>Perpustakaan offline kosong</h3><p>Tambahkan file audio yang kamu miliki. File disimpan secara lokal di perangkat dan bisa diputar tanpa internet.</p></div>`;
    return `<div class="pa-section"><div class="pa-section-title"><div><h3>Musik di perangkat</h3><p>${songs.length} file tersimpan dalam penyimpanan aplikasi.</p></div><button class="pa-primary" data-pa-action="pick-audio">＋ Tambah musik</button></div><input id="pa-audio-files" type="file" accept="audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus" multiple hidden><label class="pa-field-label">Cari di perpustakaan<input id="pa-offline-search" type="search" value="" placeholder="Judul lagu atau artis"></label><div class="pa-song-list">${list}</div></div>
      ${activeSong ? `<div class="pa-local-controls"><div><small>SEDANG DIPUTAR</small><strong>${esc(activeSong.title)}</strong></div><div><button data-pa-action="previous">|◀</button><button data-pa-action="toggle">${audio && !audio.paused ? "Ⅱ" : "▶"}</button><button data-pa-action="next">▶|</button><button data-pa-action="stop">■</button></div><input type="range" min="0" max="100" value="${Math.round(window.__PISEE_LOCAL_API.getProgress())}" data-pa-seek></div>` : ""}`;
  }

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
    return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  }

  const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  let chordDetectionResult = "";

  function detectCurrentChord() {
    if (!activeSong || !audio || audio.paused || !analyser || !audioContext) {
      chordDetectionResult = "Putar file offline terlebih dahulu untuk analisis.";
      return chordDetectionResult;
    }
    const values = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(values);
    const pitchEnergy = new Float64Array(12);
    const nyquist = audioContext.sampleRate / 2;
    const binWidth = nyquist / values.length;
    for (let bin = 1; bin < values.length; bin++) {
      const frequency = bin * binWidth;
      if (frequency < 65 || frequency > 1500) continue;
      const db = values[bin];
      if (!Number.isFinite(db) || db < -85) continue;
      const midi = 69 + 12 * Math.log2(frequency / 440);
      const note = ((Math.round(midi) % 12) + 12) % 12;
      const strength = Math.pow(10, db / 20);
      pitchEnergy[note] += strength * Math.pow(frequency / 110, 0.18);
    }
    const total = pitchEnergy.reduce((sum, value) => sum + value, 0);
    if (total < 0.0001) {
      chordDetectionResult = "Sinyal terlalu lemah untuk dianalisis.";
      return chordDetectionResult;
    }
    let best = { score: -Infinity, root: 0, quality: "" };
    const templates = [
      { quality: "", notes: [0, 4, 7] },
      { quality: "m", notes: [0, 3, 7] },
      { quality: "dim", notes: [0, 3, 6] },
      { quality: "sus4", notes: [0, 5, 7] }
    ];
    for (let root = 0; root < 12; root++) {
      for (const template of templates) {
        const chordNotes = new Set(template.notes.map(offset => (root + offset) % 12));
        let inEnergy = 0;
        let outEnergy = 0;
        for (let note = 0; note < 12; note++) {
          if (chordNotes.has(note)) inEnergy += pitchEnergy[note];
          else outEnergy += pitchEnergy[note];
        }
        const score = (inEnergy / total) - (outEnergy / total) * 0.34;
        if (score > best.score) best = { score, root, quality: template.quality };
      }
    }
    const confidence = Math.max(0, Math.min(99, Math.round(best.score * 100)));
    chordDetectionResult = `${NOTE_NAMES[best.root]}${best.quality} · kecocokan spektrum ${confidence}%`;
    return chordDetectionResult;
  }

  function chordMarkup() {
    const lines = chordDoc.text ? renderChordText(chordDoc.text, chordDoc.shift || 0) : "";
    return `<div class="pa-section"><div class="pa-section-title"><div><h3>Lirik & chord gitar</h3><p>Impor file ChordPro (.pro/.cho) atau tempel chord milikmu.</p></div><button class="pa-primary" data-pa-action="pick-chord">Impor chord</button></div>
      <input id="pa-chord-file" type="file" accept=".pro,.cho,.chordpro,.txt" hidden>
      <label class="pa-field-label">Judul lagu<input id="pa-chord-title" type="text" value="${esc(chordDoc.title)}" placeholder="Judul lagu"></label>
      <label class="pa-field-label">Artis<input id="pa-chord-artist" type="text" value="${esc(chordDoc.artist)}" placeholder="Nama artis"></label>
      <label class="pa-field-label">ChordPro / teks chord<textarea id="pa-chord-source" rows="7" placeholder="{title: Judul lagu}\n{artist: Nama artis}\n[C]Baris lirik [G]dengan [Am]chord">${esc(chordDoc.text)}</textarea></label>
      <div class="pa-inline-actions"><button class="pa-primary" data-pa-action="save-chord">Simpan lembar</button><button class="pa-secondary" data-pa-action="transpose-down">− Turunkan</button><b class="pa-transpose-value">${chordDoc.shift >= 0 ? "+" : ""}${chordDoc.shift || 0} semitone</b><button class="pa-secondary" data-pa-action="transpose-up">＋ Naikkan</button></div>
      <div class="pa-inline-actions"><button class="pa-secondary" data-pa-action="detect-chord">Analisis chord audio offline</button><b class="pa-transpose-value">${esc(chordDetectionResult || "Belum dianalisis")}</b></div>
      <p class="pa-note">Analisis chord ini eksperimental: ia mencocokkan energi frekuensi ke triad sederhana dari file offline yang sedang diputar. Hasil dapat keliru pada vokal, musik padat, tuning berbeda, atau chord kompleks. ChordPro tetap menjadi sumber yang lebih dapat diandalkan.</p></div>
      <div class="pa-chord-sheet"><header><span>PISEE CHORD SHEET</span><strong>${esc(chordDoc.title || "Lembar chord")}</strong><small>${esc(chordDoc.artist || "")}</small></header><div class="pa-chord-lines">${lines || "<p class='pa-empty-inline'>Belum ada lirik/chord. Tempel atau impor file terlebih dahulu.</p>"}</div></div>`;
  }

  window.__PISEE_CHORDPRO_MARKUP = chordMarkup;

  function normaliseChord(chord) {
    return String(chord || "").replace(/♯/g, "#").replace(/♭/g, "b").trim();
  }

  function transposeName(name, shift) {
    if (!shift) return name;
    const sharp = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const flatMap = { "C#": "Db", "D#": "Eb", "F#": "Gb", "G#": "Ab", "A#": "Bb" };
    const transposeRoot = root => {
      const normalized = normaliseChord(root);
      const index = sharp.indexOf(normalized);
      if (index < 0) return root;
      const moved = sharp[(index + shift % 12 + 12) % 12];
      return root.includes("b") ? (flatMap[moved] || moved) : moved;
    };
    const match = name.match(/^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/);
    if (!match) return name;
    return `${transposeRoot(match[1])}${match[2]}${match[3] ? `/${transposeRoot(match[3])}` : ""}`;
  }

  function renderChordText(text, shift) {
    return String(text).split(/\r?\n/).map(raw => {
      const line = raw.trimEnd();
      if (!line) return "<div class='pa-chord-spacer'></div>";
      if (/^\s*\{/.test(line)) return "";
      const tokens = [];
      const regex = /\[([^\]]+)\]/g;
      let cursor = 0;
      let match;
      while ((match = regex.exec(line))) {
        const lyricPrefix = line.slice(cursor, match.index);
        if (lyricPrefix) tokens.push({ chord: "", lyric: lyricPrefix });
        tokens.push({ chord: transposeName(normaliseChord(match[1]), shift), lyric: "" });
        cursor = regex.lastIndex;
      }
      if (cursor < line.length) tokens.push({ chord: "", lyric: line.slice(cursor) });
      if (!tokens.some(token => token.chord)) return `<div class="pa-chord-text-line">${esc(line)}</div>`;
      let pendingChord = "";
      const cells = [];
      tokens.forEach(token => {
        if (token.chord) pendingChord = token.chord;
        if (token.lyric) {
          const chord = pendingChord;
          pendingChord = "";
          cells.push(`<span class="pa-chord-cell"><b>${chord ? esc(chord) : "&nbsp;"}</b><span>${esc(token.lyric)}</span></span>`);
        }
      });
      if (pendingChord) cells.push(`<span class="pa-chord-cell"><b>${esc(pendingChord)}</b><span>&nbsp;</span></span>`);
      return `<div class="pa-chord-text-line">${cells.join("")}</div>`;
    }).join("");
  }

  function importMarkup() {
    const links = importedPlaylists.length ? importedPlaylists.map((item, index) => `<article class="pa-imported-row"><div><strong>${esc(item.name || "Playlist impor")}</strong><small>${esc(item.service || "Tautan publik")} · ${(item.tracks || []).length} lagu terbaca</small></div><button data-pa-open-import="${index}">Buka</button></article>`).join("") : `<div class="pa-empty-inline">Belum ada playlist layanan yang diimpor.</div>`;
    return `<div class="pa-section"><h3>Impor dari layanan musik</h3><p>Tempel tautan publik Spotify atau Apple Music. Pisee akan mencoba membaca metadata yang tersedia tanpa API key; daftar lagu lengkap bergantung pada data publik yang disediakan layanan tersebut.</p>
      <label class="pa-field-label">Tautan playlist / album<input id="pa-service-url" type="url" placeholder="https://open.spotify.com/playlist/... atau music.apple.com/... "></label>
      <button class="pa-primary" data-pa-action="import-service-link">Coba impor tautan</button>
      <div class="pa-divider-label">ATAU TEMPEL DAFTAR LAGU</div>
      <label class="pa-field-label">Satu lagu per baris · format Judul — Artis<textarea id="pa-service-tracklist" rows="5" placeholder="Lagu pertama — Artis pertama\nLagu kedua — Artis kedua"></textarea></label>
      <button class="pa-secondary" data-pa-action="import-manual-list">Buat playlist dari teks</button>
      <p class="pa-note">Tautan privat atau katalog yang meminta login tidak dapat dibaca. Untuk Spotify/Apple Music, Pisee tidak mengakses akun atau mengambil file audio berhak cipta; setelah impor, lagu dicari di layanan pemutar.</p></div>
      <div class="pa-section"><h3>Playlist hasil impor</h3><div class="pa-import-list">${links}</div></div>`;
  }

  function devicesMarkup() {
    return `<div class="pa-device-card"><div class="pa-device-icon">◉</div><div><h3>Dynamic Island Pisee</h3><p>Tampilkan kapsul mini-player mengambang di atas aplikasi lain. Android meminta izin “Tampil di atas aplikasi lain”.</p><button class="pa-primary" data-pa-action="toggle-island">${islandEnabled ? "Matikan Dynamic Island" : "Aktifkan Dynamic Island"}</button></div></div>
      <div class="pa-device-card"><div class="pa-device-icon">🚗</div><div><h3>Android Auto</h3><p>Perpustakaan musik di penyimpanan HP diekspos melalui MediaLibraryService. Hubungkan HP ke Android Auto untuk menelusuri lagu lokal.</p><span class="pa-state">LAYANAN NATIVE DITAMBAHKAN</span></div></div>
      <div class="pa-device-card"><div class="pa-device-icon">▣</div><div><h3>Google Cast</h3><p>Buka pemilih perangkat Cast. Pengiriman audio stream web bergantung pada URL media yang bisa diakses receiver; Pisee tidak mengekstrak URL stream YouTube.</p><button class="pa-secondary" data-pa-action="open-cast">Cari perangkat Cast</button></div></div>
      <div class="pa-device-card"><div class="pa-device-icon">⌕</div><div><h3>Kenali lagu dengan Shazam</h3><p>Buka Shazam di perangkat. Integrasi pengenalan langsung di dalam Pisee memerlukan ShazamKit Android AAR dan Apple Developer Token milik pengembang.</p><button class="pa-secondary" data-pa-action="open-shazam">Buka Shazam</button></div></div>
      <p class="pa-note">Dynamic Island adalah overlay Android dan memerlukan izin khusus. Android Auto menampilkan file lokal dari MediaStore, bukan antrean YouTube Music yang berjalan di GeckoView.</p>`;
  }

  function renderPanel() {
    const content = document.getElementById("pisee-advanced-content");
    if (!content) return;
    const views = {
      audio: audioMarkup,
      offline: offlineMarkup,
      chords: () => chordMarkup() + (window.__PISEE_CREATOR_API?.chordTimelineMarkup?.() || ""),
      creator: () => window.__PISEE_CREATOR_API?.creatorMarkup?.() || "<div class='pa-empty-inline'>Kreator Pisee sedang dimuat.</div>",
      import: importMarkup,
      devices: devicesMarkup
    };
    content.innerHTML = (views[panelTab] || audioMarkup)();
    document.querySelectorAll("#pisee-advanced-panel [data-pa-tab]").forEach(button => button.classList.toggle("active", button.dataset.paTab === panelTab));
  }

  async function nativeAction(action, extra = {}) {
    try {
      if (typeof browser === "undefined" || !browser.runtime?.sendMessage) throw new Error("Jembatan native belum tersedia.");
      return await browser.runtime.sendMessage(Object.assign({ type: "pisee:native", action }, extra));
    } catch (error) {
      console.warn("Pisee native action", error);
      return { ok: false, error: error.message || "Aksi native tidak tersedia." };
    }
  }

  function applyPreset(key) {
    const preset = AUDIO_PRESETS[key];
    if (!preset) return;
    prefs = Object.assign({}, prefs, {
      preset: key,
      bands: preset.bands.slice(),
      reverb: preset.reverb,
      spatial: preset.spatial,
      rate: preset.rate,
      normalize: preset.normalize
    });
    applyDsp();
    renderPanel();
    toast(`Preset ${preset.name} diterapkan untuk musik offline`);
  }

  function updateBand(index, value) {
    prefs.bands[index] = Number(value) || 0;
    prefs.preset = "custom";
    const label = document.querySelector(`[data-pa-band="${index}"]`)?.parentElement?.querySelector("b");
    if (label) label.textContent = `${prefs.bands[index]} dB`;
    applyDsp();
  }

  function parseLineTracks(text) {
    return String(text || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean).map((line, index) => {
      const clean = line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, "");
      const parts = clean.split(/\s+[—–-]\s+/);
      return { title: (parts[0] || `Lagu ${index + 1}`).trim(), artist: (parts[1] || "Artis tidak diketahui").trim() };
    });
  }

  async function importServiceLink() {
    const input = document.getElementById("pa-service-url");
    const url = (input?.value || "").trim();
    if (!url) { toast("Masukkan tautan Spotify atau Apple Music."); return; }
    let parsed;
    try { parsed = new URL(url); } catch (_) { toast("Tautan tidak valid."); return; }
    if (!/spotify\.com$|\.spotify\.com$|music\.apple\.com$|\.apple\.com$|deezer\.com$|tidal\.com$|music\.amazon\./i.test(parsed.hostname)) {
      toast("Domain tautan belum didukung."); return;
    }
    toast("Membaca metadata playlist publik…");
    try {
      if (typeof browser === "undefined" || !browser.runtime?.sendMessage) throw new Error("Layanan ekstensi tidak tersedia.");
      const result = await browser.runtime.sendMessage({ type: "pisee:import-playlist-link", url });
      if (!result?.ok) { toast(result?.error || "Metadata tidak dapat dibaca."); return; }
      importedPlaylists.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        service: result.service || parsed.hostname,
        name: result.name || "Playlist impor",
        url,
        tracks: Array.isArray(result.tracks) ? result.tracks : [],
        importedAt: Date.now()
      });
      saveJson(PLAYLIST_KEY, importedPlaylists);
      renderPanel();
      toast(result.tracks?.length ? `${result.tracks.length} lagu terbaca dari tautan` : "Metadata ditemukan. Tempel daftar lagu untuk melengkapi playlist.");
    } catch (error) {
      toast("Tidak dapat membaca tautan. Pastikan playlist bisa dilihat publik.");
    }
  }

  function importManualPlaylist() {
    const text = document.getElementById("pa-service-tracklist")?.value || "";
    const tracks = parseLineTracks(text);
    if (!tracks.length) { toast("Tempel setidaknya satu baris lagu."); return; }
    importedPlaylists.unshift({ id: `${Date.now()}`, service: "Daftar manual", name: "Playlist impor manual", url: "", tracks, importedAt: Date.now() });
    saveJson(PLAYLIST_KEY, importedPlaylists);
    renderPanel();
    toast(`${tracks.length} lagu ditambahkan ke playlist impor`);
  }

  function searchInYoutube(track) {
    const query = `${track.title || ""} ${track.artist || ""}`.trim();
    const input = document.querySelector("ytmusic-search-box input#input, ytmusic-search-box input, input[placeholder*='Search' i], input[aria-label*='Search' i]");
    if (!input || !query) { toast("Buka layanan musik dan gunakan tab Cari."); return; }
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    if (setter) setter.call(input, query); else input.value = query;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
    closePanel();
  }

  function saveChordDoc() {
    chordDoc.title = document.getElementById("pa-chord-title")?.value.trim() || "Lembar chord";
    chordDoc.artist = document.getElementById("pa-chord-artist")?.value.trim() || "";
    chordDoc.text = document.getElementById("pa-chord-source")?.value || "";
    saveJson(CHORD_KEY, chordDoc);
    renderPanel();
    toast("Lembar chord tersimpan di perangkat");
  }

  async function importChordFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      chordDoc.title = file.name.replace(/\.[^.]+$/, "") || "Lembar chord";
      chordDoc.text = text;
      chordDoc.shift = 0;
      saveJson(CHORD_KEY, chordDoc);
      renderPanel();
      toast("File chord berhasil dibaca");
    } catch (_) { toast("File chord tidak bisa dibaca."); }
  }

  function transposeChordDoc(amount) {
    chordDoc.shift = Math.max(-11, Math.min(11, Number(chordDoc.shift || 0) + amount));
    saveJson(CHORD_KEY, chordDoc);
    renderPanel();
  }

  function renderImportDetail(index) {
    const item = importedPlaylists[index];
    if (!item) return;
    const content = document.getElementById("pisee-advanced-content");
    if (!content) return;
    content.innerHTML = `<div class="pa-section"><button class="pa-back" data-pa-tab="import">‹ Kembali</button><h3>${esc(item.name)}</h3><p>${esc(item.service)} · ${(item.tracks || []).length} lagu tersedia dari metadata publik.</p><div class="pa-import-track-list">${(item.tracks || []).map((track, i) => `<button data-pa-search-track="${index}" data-pa-track-index="${i}"><span>${i + 1}</span><div><strong>${esc(track.title)}</strong><small>${esc(track.artist || "")}</small></div><b>⌕</b></button>`).join("") || "<div class='pa-empty-inline'>Daftar lagu tidak ditampilkan oleh layanan. Tempel daftar lagu dari clipboard di tab Impor.</div>"}</div>${item.url ? `<a class="pa-source-link" href="${esc(item.url)}" target="_blank" rel="noopener">Buka sumber playlist ↗</a>` : ""}</div>`;
  }

  function updateIslandInPage() {
    const pill = document.getElementById("pa-in-app-island");
    if (!pill) return;
    const current = activeSong;
    pill.classList.toggle("visible", Boolean(current && audio && !audio.paused));
    if (current) pill.querySelector("span")?.replaceChildren(document.createTextNode(current.title));
  }

  function handleClick(event) {
    const open = event.target.closest("[data-pa-open]");
    if (open) { openPanel("audio"); return; }
    const close = event.target.closest("[data-pa-close]");
    if (close) { closePanel(); return; }
    const tab = event.target.closest("[data-pa-tab]");
    if (tab) { panelTab = tab.dataset.paTab; renderPanel(); return; }
    const preset = event.target.closest("[data-pa-preset]");
    if (preset) { applyPreset(preset.dataset.paPreset); return; }
    const play = event.target.closest("[data-pa-play]");
    if (play) { playSong(play.dataset.paPlay); return; }
    const remove = event.target.closest("[data-pa-delete]");
    if (remove) {
      const id = remove.dataset.paDelete;
      if (activeSong?.id === id) stopLocalPlayback();
      dbRun("readwrite", store => store.delete(id)).then(() => refreshSongs()).then(renderPanel).then(() => toast("File dihapus dari perpustakaan Pisee"));
      return;
    }
    const importRow = event.target.closest("[data-pa-open-import]");
    if (importRow) { renderImportDetail(Number(importRow.dataset.paOpenImport)); return; }
    const searchTrack = event.target.closest("[data-pa-search-track]");
    if (searchTrack) {
      const item = importedPlaylists[Number(searchTrack.dataset.paSearchTrack)];
      const track = item?.tracks?.[Number(searchTrack.dataset.paTrackIndex)];
      if (track) searchInYoutube(track);
      return;
    }
    const action = event.target.closest("[data-pa-action]");
    if (!action) return;
    if (window.__PISEE_CREATOR_API?.handleAction?.(action.dataset.paAction, action)) return;
    switch (action.dataset.paAction) {
      case "pick-audio": document.getElementById("pa-audio-files")?.click(); break;
      case "toggle": if (audio?.paused) audio.play(); else audio?.pause(); renderPanel(); break;
      case "next": playNext(); renderPanel(); break;
      case "previous": playPrevious(); renderPanel(); break;
      case "stop": stopLocalPlayback(); renderPanel(); break;
      case "pick-chord": document.getElementById("pa-chord-file")?.click(); break;
      case "save-chord": saveChordDoc(); break;
      case "detect-chord": chordDetectionResult = detectCurrentChord(); renderPanel(); break;
      case "transpose-up": transposeChordDoc(1); break;
      case "transpose-down": transposeChordDoc(-1); break;
      case "import-service-link": importServiceLink(); break;
      case "import-manual-list": importManualPlaylist(); break;
      case "toggle-island": nativeAction("toggle-dynamic-island").then(result => {
        if (result?.ok) { islandEnabled = Boolean(result.enabled); renderPanel(); toast(islandEnabled ? "Dynamic Island Pisee aktif" : "Dynamic Island dimatikan"); }
        else if (result?.permissionRequired) toast("Aktifkan izin Tampil di atas aplikasi, lalu tekan tombol ini lagi.");
        else toast(result?.error || "Dynamic Island tidak dapat diaktifkan.");
      }); break;
      case "open-cast": nativeAction("open-cast-picker").then(result => toast(result?.ok ? "Pilih perangkat Cast yang tersedia." : (result?.error || "Pemilih Cast tidak tersedia."))); break;
      case "open-shazam": nativeAction("open-shazam").then(result => toast(result?.ok ? "Shazam dibuka. Kenali lagu di aplikasi Shazam." : (result?.error || "Shazam tidak tersedia."))); break;
      case "save-listenbrainz": {
        listenBrainzToken = document.getElementById("pa-listenbrainz-token")?.value.trim() || "";
        saveJson("pisee.listenbrainz.token", listenBrainzToken);
        toast(listenBrainzToken ? "Token ListenBrainz disimpan lokal." : "Token ListenBrainz dihapus.");
        break;
      }
      default: break;
    }
  }

  function handleChange(event) {
    const target = event.target;
    if (target.id === "pa-audio-files") importAudioFiles(target.files);
    if (target.id === "pa-chord-file" && target.files?.[0]) importChordFile(target.files[0]);
    if (target.matches("[data-pa-band]")) updateBand(Number(target.dataset.paBand), target.value);
    if (target.matches("[data-pa-rate]")) { prefs.rate = Number(target.value); applyDsp(); }
    if (target.matches("[data-pa-reverb]")) { prefs.reverb = Number(target.value) / 100; applyDsp(); const label = target.parentElement.querySelector("b"); if (label) label.textContent = `${target.value}%`; }
    if (target.matches("[data-pa-spatial]")) { prefs.spatial = Number(target.value) / 100; applyDsp(); const label = target.parentElement.querySelector("b"); if (label) label.textContent = `${target.value}%`; }
    if (target.matches("[data-pa-master]")) { prefs.volume = Number(target.value) / 100; applyDsp(); const label = target.parentElement.querySelector("b"); if (label) label.textContent = `${target.value}%`; }
    if (target.matches("[data-pa-crossfade]")) setCrossfade(target.value);
    if (target.matches("[data-pa-normalize]")) { prefs.normalize = Boolean(target.checked); applyDsp(); }
    if (target.matches("[data-pa-seek]") && audio && Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Number(target.value) / 100;
  }

  function boot() {
    const attach = () => {
      const app = host();
      if (!app) { setTimeout(attach, 300); return; }
      addTopButton();
      app.addEventListener("click", handleClick);
      app.addEventListener("change", handleChange);
      app.addEventListener("input", event => {
        if (event.target.id !== "pa-offline-search") return;
        const query = event.target.value.trim().toLowerCase();
        app.querySelectorAll(".pa-song-row").forEach(row => {
          row.hidden = query && !row.textContent.toLowerCase().includes(query);
        });
      });
      createAudioElement();
      refreshSongs().catch(error => console.warn("Pisee offline library", error));
      if (typeof browser !== "undefined" && browser.runtime?.sendMessage) {
        browser.runtime.sendMessage({ type: "pisee:native", action: "get-dynamic-island-status" })
          .then(result => { islandEnabled = Boolean(result?.enabled); })
          .catch(() => {});
      }
      window.addEventListener("pisee:local-player-update", () => {
        if (panelTab === "offline" || panelTab === "audio") renderPanel();
      });
      const pill = document.createElement("div");
      pill.id = "pa-in-app-island";
      pill.className = "pa-in-app-island";
      pill.innerHTML = "<i></i><span>Pisee Music</span><b>♫</b>";
      app.appendChild(pill);
    };
    attach();
    let addTopButtonTimer = 0;
    const observer = new MutationObserver(() => {
      if (addTopButtonTimer) return;
      addTopButtonTimer = setTimeout(() => { addTopButtonTimer = 0; addTopButton(); }, 1200);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
