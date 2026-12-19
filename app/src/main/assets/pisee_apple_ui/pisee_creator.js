/* Pisee Creator: timestamped guitar chords, lyric-video export and local-track alarm. */
(() => {
  "use strict";
  if (window.__PISEE_CREATOR__) return;
  window.__PISEE_CREATOR__ = true;

  const STORAGE_KEY = "pisee.creator.features.v1";
  const DEFAULTS = { chordMaps: {}, alarm: null };
  let state = loadState();
  let alarmTimer = 0;
  let clockTimer = 0;
  let chordTimer = 0;
  let recorder = null;
  let recorderChunks = [];
  let drawFrame = 0;
  let recordingMedia = null;
  let recordingCanvas = null;
  let currentCanvasContext = null;
  let currentTrackKey = "";

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return Object.assign({}, DEFAULTS, parsed);
    } catch (_) { return Object.assign({}, DEFAULTS); }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (error) { console.warn("Pisee Creator storage", error); toast("Penyimpanan perangkat penuh atau tidak tersedia."); }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function toast(message) {
    const node = document.querySelector("#pisee-native-shell #pisee-toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove("visible"), 2800);
  }

  function localApi() { return window.__PISEE_LOCAL_API || null; }

  function getTrack() {
    const local = localApi();
    if (local?.active?.()) {
      const track = local.getCurrent?.() || {};
      return { title: track.title || "Musik offline", artist: track.artist || "Artis tidak diketahui" };
    }
    const bar = document.querySelector("ytmusic-player-bar");
    const read = selectors => {
      for (const selector of selectors) {
        const node = bar?.querySelector(selector);
        const value = (node?.innerText || node?.textContent || "").trim();
        if (value) return value.replace(/\s+/g, " ");
      }
      return "";
    };
    return {
      title: read([".title", "#title", ".content-info-wrapper .title"]) || "Lagu yang sedang diputar",
      artist: read([".subtitle", "#subtitle", ".content-info-wrapper .subtitle"]) || "Artis tidak diketahui"
    };
  }

  function trackKey(track = getTrack()) {
    return `${track.title}::${track.artist}`.toLocaleLowerCase("id-ID");
  }

  function mediaElement() {
    const local = localApi();
    if (local?.active?.()) return local.getAudioElement?.() || null;
    const videos = Array.from(document.querySelectorAll("video"));
    return videos.find(item => !item.paused && item.readyState > 1) ||
      videos.find(item => item.readyState > 1) || videos[0] || null;
  }

  function mediaTime() {
    const media = mediaElement();
    return media && Number.isFinite(media.currentTime) ? media.currentTime : 0;
  }

  function formatTime(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const secs = Math.floor(value % 60);
    const centis = Math.floor((value % 1) * 100);
    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
  }

  function mapForCurrentTrack() {
    const key = trackKey();
    if (!state.chordMaps[key]) state.chordMaps[key] = [];
    currentTrackKey = key;
    return state.chordMaps[key];
  }

  function chordTimelineMarkup() {
    const track = getTrack();
    const map = (state.chordMaps[trackKey(track)] || []).slice().sort((a, b) => a.time - b.time);
    const active = map.reduce((found, marker) => marker.time <= mediaTime() ? marker : found, null);
    return `<div class="pa-section pc-chord-editor">
      <div class="pa-section-title"><div><h3>Chord mengikuti lagu</h3><p>${escapeHtml(track.title)} · ${escapeHtml(track.artist)}</p></div><span class="pc-live-state">${active ? `Sekarang ${escapeHtml(active.chord)}` : "Belum ditandai"}</span></div>
      <p class="pa-note">Putar lagu, isi chord yang sedang terdengar, lalu tekan Tandai pada waktu ini. Penanda akan tersimpan untuk lagu tersebut dan mengikuti posisi pemutar.</p>
      <div class="pc-chord-entry"><label class="pa-field-label" for="pc-chord-input">Chord saat ini<input id="pc-chord-input" type="text" maxlength="14" placeholder="Contoh: C#m7" autocomplete="off"></label><button class="pa-primary" data-pa-action="pc-add-chord">＋ Tandai ${formatTime(mediaTime())}</button></div>
      <div class="pc-live-preview" id="pc-live-chord-preview"><small>CHORD SEKARANG</small><strong>${active ? escapeHtml(active.chord) : "—"}</strong><span>${active ? formatTime(active.time) : "Putar lagu dan tandai chord"}</span></div>
      <div class="pc-marker-heading"><strong>Timeline chord</strong><span>${map.length} penanda</span></div>
      <div class="pc-marker-list">${map.length ? map.map((marker, index) => `<article class="pc-marker-row"><time>${formatTime(marker.time)}</time><strong>${escapeHtml(marker.chord)}</strong><button type="button" aria-label="Hapus chord ${escapeHtml(marker.chord)}" data-pc-remove-chord="${index}">×</button></article>`).join("") : `<div class="pa-empty-inline">Belum ada chord untuk lagu ini. Tandai chord pertama saat lagu berjalan.</div>`}</div>
      <div class="pa-inline-actions"><button class="pa-secondary" data-pa-action="pc-clear-chords" ${map.length ? "" : "disabled"}>Hapus semua penanda lagu ini</button></div>
    </div>`;
  }

  function getTimedLyrics() {
    const api = window.__PISEE_LYRICS_API;
    if (!api?.getTimedLines) return [];
    const lines = api.getTimedLines();
    return Array.isArray(lines) ? lines.filter(line => Number.isFinite(Number(line.time)) && String(line.text || "").trim()) : [];
  }

  function localTrackOptions() {
    const tracks = localApi()?.list?.() || [];
    if (!tracks.length) return `<option value="">Belum ada musik lokal</option>`;
    return `<option value="">Pilih lagu lokal</option>${tracks.map(track => `<option value="${escapeHtml(track.id)}" ${state.alarm?.trackId === track.id ? "selected" : ""}>${escapeHtml(track.title || "Tanpa judul")} — ${escapeHtml(track.artist || "Artis tidak diketahui")}</option>`).join("")}`;
  }

  function localDateTimeValue(date) {
    const d = new Date(date);
    const pad = value => String(value).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function creatorMarkup() {
    const lyrics = getTimedLyrics();
    const track = getTrack();
    const local = localApi();
    const isLocal = Boolean(local?.active?.());
    const alarmTrack = state.alarm?.trackId || "";
    const alarmText = state.alarm ? `Alarm dijadwalkan ${new Date(state.alarm.at).toLocaleString("id-ID")} · ${escapeHtml(state.alarm.title || "Musik lokal")}` : "Belum ada alarm musik";
    return `<div class="pa-section pc-creator-section">
      <div class="pa-section-title"><div><h3>Video lirik karaoke</h3><p>Animasi lirik per kata dengan format video vertikal.</p></div><span class="pc-count-badge">${lyrics.length} baris lirik</span></div>
      <p class="pa-note">Lirik per kata dibuat dengan pembagian waktu antarbaris karena LRCLIB umumnya memberi timestamp per baris, bukan per kata. Untuk menyertakan audio asli, putar file dari koleksi Offline Pisee. Audio streaming yang dilindungi tidak direkam.</p>
      <div class="pc-creator-track"><strong>${escapeHtml(track.title)}</strong><span>${escapeHtml(track.artist)}</span></div>
      <div class="pc-creator-actions"><button class="pa-secondary" data-pa-action="pc-open-lyrics" ${lyrics.length ? "disabled" : ""}>Buka & cari lirik</button><button class="pa-primary" data-pa-action="pc-record-video" ${lyrics.length < 1 || !isLocal ? "disabled" : ""}>${recorder?.state === "recording" ? "Sedang merekam…" : "Rekam video lirik bersuara"}</button><button class="pa-secondary" data-pa-action="pc-stop-recording" ${recorder?.state === "recording" ? "" : "disabled"}>Hentikan & simpan</button></div>
      <div class="pc-record-status" id="pc-record-status">${recorder?.state === "recording" ? "Perekaman berjalan. Video disimpan sebagai WebM setelah dihentikan." : (!isLocal ? "Untuk video dengan audio asli, pilih lagu dari tab Offline dan putar terlebih dahulu." : (lyrics.length ? "Siap membuat video lirik." : "Cari lirik tersinkron dari tab Lirik terlebih dahulu."))}</div>
    </div>
    <div class="pa-section pc-alarm-section">
      <div class="pa-section-title"><div><h3>Alarm musik</h3><p>Putar lagu lokal Pisee pada waktu yang dipilih.</p></div><span class="pc-alarm-dot ${state.alarm ? "active" : ""}"></span></div>
      <label class="pa-field-label" for="pc-alarm-time">Waktu alarm<input id="pc-alarm-time" type="datetime-local" min="${localDateTimeValue(Date.now() + 60000)}" value="${state.alarm ? localDateTimeValue(state.alarm.at) : localDateTimeValue(Date.now() + 10 * 60000)}"></label>
      <label class="pa-field-label" for="pc-alarm-track">Musik alarm<select id="pc-alarm-track">${localTrackOptions()}</select></label>
      <div class="pc-creator-actions"><button class="pa-primary" data-pa-action="pc-set-alarm">Simpan alarm</button><button class="pa-secondary" data-pa-action="pc-cancel-alarm" ${state.alarm ? "" : "disabled"}>Batalkan</button></div>
      <div class="pc-alarm-status" id="pc-alarm-status">${alarmText}</div>
      <p class="pa-note">Catatan: alarm ini berjalan saat Pisee tetap aktif. Android dapat menangguhkan WebView ketika aplikasi ditutup paksa atau dibatasi sistem; ini belum menggantikan AlarmManager sistem yang dapat membangunkan aplikasi dari kondisi mati.</p>
    </div>`;
  }

  function refreshAdvancedPanel() {
    const panel = document.getElementById("pisee-advanced-panel");
    const content = document.getElementById("pisee-advanced-content");
    if (!panel?.classList.contains("open") || !content) return;
    const activeTab = panel.querySelector(".pa-tabs [data-pa-tab].active")?.dataset.paTab;
    if (activeTab === "chords") content.innerHTML = `${window.__PISEE_CHORDPRO_MARKUP?.() || ""}${chordTimelineMarkup()}`;
    if (activeTab === "creator") content.innerHTML = creatorMarkup();
  }

  function addChordMarker() {
    const input = document.getElementById("pc-chord-input");
    const chord = String(input?.value || "").trim();
    if (!chord) { toast("Masukkan nama chord terlebih dahulu."); input?.focus(); return; }
    if (getTrack().title === "Lagu yang sedang diputar") { toast("Putar lagu terlebih dahulu."); return; }
    const map = mapForCurrentTrack();
    const time = mediaTime();
    const existing = map.findIndex(item => Math.abs(item.time - time) < 0.8);
    const marker = { time: Number(time.toFixed(2)), chord: chord.slice(0, 14) };
    if (existing >= 0) map[existing] = marker;
    else map.push(marker);
    map.sort((a, b) => a.time - b.time);
    saveState();
    refreshAdvancedPanel();
    toast(`${chord} ditandai pada ${formatTime(time)}`);
  }

  function removeChordMarker(index) {
    const map = state.chordMaps[trackKey()] || [];
    const sorted = map.slice().sort((a, b) => a.time - b.time);
    if (index < 0 || index >= sorted.length) return;
    const selected = sorted[index];
    state.chordMaps[trackKey()] = map.filter(item => item !== selected);
    saveState();
    refreshAdvancedPanel();
  }

  function currentChordMarker() {
    const map = state.chordMaps[trackKey()] || [];
    return map.reduce((found, marker) => marker.time <= mediaTime() ? marker : found, null);
  }

  function updateChordOverlay() {
    const app = document.querySelector("#pisee-native-shell .p-app");
    if (!app) return;
    let overlay = document.getElementById("pc-chord-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "pc-chord-overlay";
      overlay.className = "pc-chord-overlay";
      overlay.innerHTML = "<small>CHORD</small><strong></strong>";
      app.appendChild(overlay);
    }
    const marker = currentChordMarker();
    const playing = localApi()?.isPlaying?.() || Boolean(mediaElement() && !mediaElement().paused);
    overlay.classList.toggle("visible", Boolean(marker && playing));
    if (marker) {
      const strong = overlay.querySelector("strong");
      if (strong && strong.textContent !== marker.chord) strong.textContent = marker.chord;
    }
    const preview = document.querySelector("#pc-live-chord-preview");
    if (preview && marker) {
      const chord = preview.querySelector("strong");
      const time = preview.querySelector("span");
      if (chord) chord.textContent = marker.chord;
      if (time) time.textContent = formatTime(marker.time);
    }
  }

  function setAlarm() {
    const timeInput = document.getElementById("pc-alarm-time");
    const trackInput = document.getElementById("pc-alarm-track");
    const at = Date.parse(timeInput?.value || "");
    const trackId = String(trackInput?.value || "");
    const tracks = localApi()?.list?.() || [];
    const track = tracks.find(item => String(item.id) === trackId);
    if (!Number.isFinite(at) || at <= Date.now() + 60000) { toast("Pilih waktu alarm minimal 1 menit dari sekarang."); return; }
    if (!track) { toast("Pilih lagu dari koleksi Offline Pisee."); return; }
    state.alarm = { at, trackId, title: track.title || "Musik lokal", artist: track.artist || "" };
    saveState();
    armAlarm();
    refreshAdvancedPanel();
    toast("Alarm musik berhasil disimpan.");
  }

  function cancelAlarm(showToast = true) {
    if (alarmTimer) clearTimeout(alarmTimer);
    alarmTimer = 0;
    state.alarm = null;
    saveState();
    refreshAdvancedPanel();
    if (showToast) toast("Alarm musik dibatalkan.");
  }

  function fireAlarm() {
    const alarm = state.alarm;
    if (!alarm) return;
    state.alarm = null;
    saveState();
    const local = localApi();
    if (!local?.playById) {
      toast("Alarm tiba, tetapi pemutar lokal belum siap. Buka tab Offline lalu putar lagu.");
      refreshAdvancedPanel();
      return;
    }
    Promise.resolve(local.playById(alarm.trackId)).then(played => {
      if (played) toast(`Alarm musik · ${alarm.title}`);
      else toast("Alarm tiba, tetapi file lagu tidak dapat diputar.");
      refreshAdvancedPanel();
    }).catch(error => {
      console.warn("Pisee alarm playback failed", error);
      toast("Alarm aktif, tetapi lagu tidak dapat diputar. Periksa file lokal.");
      refreshAdvancedPanel();
    });
  }

  function armAlarm() {
    if (alarmTimer) clearTimeout(alarmTimer);
    alarmTimer = 0;
    if (!state.alarm) return;
    const remaining = state.alarm.at - Date.now();
    if (remaining <= 0) {
      if (remaining > -120000) fireAlarm();
      else cancelAlarm(false);
      return;
    }
    alarmTimer = setTimeout(() => {
      if (!state.alarm) return;
      if (state.alarm.at <= Date.now()) fireAlarm();
      else armAlarm();
    }, Math.min(remaining, 2140000000));
  }

  function updateAlarmLabel() {
    const node = document.getElementById("pc-alarm-status");
    if (!node || !state.alarm) return;
    const remaining = Math.max(0, state.alarm.at - Date.now());
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    node.textContent = `Alarm ${state.alarm.title} · ${minutes} menit ${seconds} detik lagi`;
  }

  function getMediaStream() {
    const video = mediaElement();
    if (!video) return null;
    return video;
  }

  function drawKaraokeFrame(ctx, canvas, lyrics, now, track) {
    const width = canvas.width;
    const height = canvas.height;
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#101018");
    gradient.addColorStop(0.52, "#252035");
    gradient.addColorStop(1, "#08080d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(width * 0.78, height * 0.23, 20, width * 0.78, height * 0.23, width * 0.85);
    glow.addColorStop(0, "rgba(223, 80, 126, 0.32)");
    glow.addColorStop(1, "rgba(223, 80, 126, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255,255,255,0.60)";
    ctx.font = "600 30px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PISEE  •  KARAOKE", width / 2, 140);
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = "500 34px sans-serif";
    ctx.fillText(track.artist.slice(0, 42), width / 2, height - 165);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = "400 25px sans-serif";
    ctx.fillText(track.title.slice(0, 48), width / 2, height - 112);

    const activeIndex = lyrics.reduce((index, line, i) => Number(line.time) <= now ? i : index, -1);
    const previous = activeIndex > 0 ? lyrics[activeIndex - 1].text : "";
    const current = activeIndex >= 0 ? lyrics[activeIndex].text : "";
    const next = activeIndex >= 0 ? (lyrics[activeIndex + 1]?.text || "") : (lyrics[0]?.text || "");
    const activeLine = activeIndex >= 0 ? lyrics[activeIndex] : null;
    const following = activeIndex >= 0 ? lyrics[activeIndex + 1] : lyrics[0];
    const start = activeLine ? Number(activeLine.time) : 0;
    const end = following ? Number(following.time) : start + 5;
    const progress = Math.max(0, Math.min(0.98, (now - start) / Math.max(0.8, end - start)));
    const words = current.split(/\s+/).filter(Boolean);
    const wordCount = words.length ? Math.max(1, Math.ceil(progress * words.length)) : 0;
    const shownWords = words.slice(0, wordCount);

    ctx.textAlign = "center";
    ctx.font = "500 44px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    if (previous) ctx.fillText(previous.slice(0, 48), width / 2, height * 0.39, width * 0.82);

    const textY = height * 0.50;
    ctx.font = "700 57px sans-serif";
    ctx.fillStyle = "#ffffff";
    const visibleText = shownWords.join(" ");
    const waitingText = words.slice(wordCount).join(" ");
    const fullWidth = ctx.measureText(current).width;
    if (fullWidth < width * 0.86) {
      const shownWidth = ctx.measureText(visibleText).width;
      const waitWidth = ctx.measureText(waitingText).width;
      const total = shownWidth + (shownWidth && waitWidth ? ctx.measureText(" ").width : 0) + waitWidth;
      let x = (width - total) / 2;
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffb6cc";
      if (visibleText) { ctx.fillText(visibleText, x, textY); x += shownWidth; }
      if (visibleText && waitingText) x += ctx.measureText(" ").width;
      ctx.fillStyle = "rgba(255,255,255,0.48)";
      if (waitingText) ctx.fillText(waitingText, x, textY);
    } else {
      ctx.fillStyle = "#ffb6cc";
      ctx.fillText(visibleText, width / 2, textY, width * 0.86);
      ctx.fillStyle = "rgba(255,255,255,0.48)";
      ctx.font = "500 40px sans-serif";
      ctx.fillText(waitingText, width / 2, textY + 62, width * 0.86);
    }
    ctx.font = "500 40px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.52)";
    if (next) ctx.fillText(next.slice(0, 48), width / 2, height * 0.61, width * 0.82);

    const barX = width * 0.12;
    const barY = height * 0.83;
    const barW = width * 0.76;
    ctx.fillStyle = "rgba(255,255,255,0.17)";
    ctx.fillRect(barX, barY, barW, 5);
    ctx.fillStyle = "#ff8fb1";
    ctx.fillRect(barX, barY, barW * progress, 5);
  }

  async function startRecording() {
    if (recorder?.state === "recording") return;
    const local = localApi();
    if (!local?.active?.() || !local.getRecordingStream) {
      toast("Pilih dan putar lagu dari koleksi Offline Pisee agar audio asli dapat direkam.");
      return;
    }
    const lyrics = getTimedLyrics();
    if (!lyrics.length) {
      toast("Cari lirik tersinkron terlebih dahulu dari tab Lirik.");
      return;
    }
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      toast("Perekam video tidak didukung oleh versi GeckoView ini.");
      return;
    }
    try {
      if (!local.isPlaying?.()) await local.play?.();
      const audioStream = await local.getRecordingStream();
      if (!audioStream?.getAudioTracks?.().length) throw new Error("Aliran audio lokal tidak tersedia.");
      const track = getTrack();
      recordingCanvas = document.createElement("canvas");
      recordingCanvas.width = 1080;
      recordingCanvas.height = 1920;
      currentCanvasContext = recordingCanvas.getContext("2d", { alpha: false });
      if (!currentCanvasContext) throw new Error("Canvas video tidak tersedia.");
      const videoStream = recordingCanvas.captureStream(30);
      const combined = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioStream.getAudioTracks()
      ]);
      const mimeTypes = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
      const mimeType = mimeTypes.find(type => MediaRecorder.isTypeSupported(type));
      recorderChunks = [];
      recorder = mimeType ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 5000000, audioBitsPerSecond: 192000 }) : new MediaRecorder(combined);
      recordingMedia = combined;
      recorder.addEventListener("dataavailable", event => { if (event.data?.size) recorderChunks.push(event.data); });
      recorder.addEventListener("stop", () => {
        cancelAnimationFrame(drawFrame);
        const blob = new Blob(recorderChunks, { type: recorder.mimeType || "video/webm" });
        if (blob.size) {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `Pisee-Lirik-${track.title.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 48) || "video"}.webm`;
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          toast("Video lirik selesai dan disimpan sebagai WebM.");
        } else toast("Video tidak menghasilkan data. Coba rekam lagi.");
        recordingMedia?.getTracks?.().forEach(item => item.stop());
        recordingMedia = null;
        recorder = null;
        recorderChunks = [];
        refreshAdvancedPanel();
      }, { once: true });
      const draw = () => {
        if (!recorder || recorder.state !== "recording") return;
        const media = getMediaStream();
        const now = media && Number.isFinite(media.currentTime) ? media.currentTime : 0;
        drawKaraokeFrame(currentCanvasContext, recordingCanvas, lyrics, now, track);
        drawFrame = requestAnimationFrame(draw);
      };
      draw();
      recorder.start(1000);
      const media = getMediaStream();
      media?.addEventListener("ended", stopRecording, { once: true });
      toast("Perekaman video lirik dimulai.");
      refreshAdvancedPanel();
    } catch (error) {
      console.error("Pisee lyric video recording", error);
      recordingMedia?.getTracks?.().forEach(item => item.stop());
      recordingMedia = null;
      toast(error?.message || "Video lirik tidak dapat direkam.");
      recorder = null;
      refreshAdvancedPanel();
    }
  }

  function stopRecording() {
    if (recorder?.state === "recording") recorder.stop();
  }

  function handleAction(action) {
    switch (action) {
      case "pc-add-chord": addChordMarker(); return true;
      case "pc-clear-chords":
        delete state.chordMaps[trackKey()];
        saveState();
        refreshAdvancedPanel();
        toast("Semua penanda chord untuk lagu ini dihapus.");
        return true;
      case "pc-open-lyrics":
        window.__PISEE_OPEN_FEATURE_PANEL?.("lyrics");
        if (!window.__PISEE_OPEN_FEATURE_PANEL) document.querySelector("[data-pf-open]")?.click();
        return true;
      case "pc-record-video": startRecording(); return true;
      case "pc-stop-recording": stopRecording(); return true;
      case "pc-set-alarm": setAlarm(); return true;
      case "pc-cancel-alarm": cancelAlarm(); return true;
      default: return false;
    }
  }

  function handleClick(event) {
    const remove = event.target.closest("[data-pc-remove-chord]");
    if (remove) {
      removeChordMarker(Number(remove.dataset.pcRemoveChord));
      return;
    }
  }

  function boot() {
    const attach = () => {
      const app = document.querySelector("#pisee-native-shell .p-app");
      if (!app) { setTimeout(attach, 250); return; }
      app.addEventListener("click", handleClick);
      armAlarm();
      clearInterval(chordTimer);
      chordTimer = setInterval(updateChordOverlay, 160);
      clearInterval(clockTimer);
      clockTimer = setInterval(updateAlarmLabel, 1000);
      updateChordOverlay();
    };
    attach();
  }

  window.__PISEE_CREATOR_API = {
    chordTimelineMarkup,
    creatorMarkup,
    handleAction,
    refresh: refreshAdvancedPanel,
    getChordAt: currentChordMarker
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
