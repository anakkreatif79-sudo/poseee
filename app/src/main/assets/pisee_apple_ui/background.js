/* Pisee extension background: LRCLIB lyrics, public playlist metadata and GeckoView native bridge. */
(() => {
  "use strict";

  const LRCLIB_GET = "https://lrclib.net/api/get";
  const ALLOWED_PLAYLIST_HOSTS = [
    "open.spotify.com",
    "music.apple.com",
    "www.deezer.com",
    "deezer.com",
    "listen.tidal.com",
    "tidal.com",
    "music.amazon.com",
    "music.amazon.co.uk"
  ];

  function safeHost(host) {
    return ALLOWED_PLAYLIST_HOSTS.some(allowed => host === allowed || host.endsWith(`.${allowed}`));
  }

  function serviceName(host) {
    if (host.includes("spotify")) return "Spotify";
    if (host.includes("apple")) return "Apple Music";
    if (host.includes("deezer")) return "Deezer";
    if (host.includes("tidal")) return "Tidal";
    if (host.includes("amazon")) return "Amazon Music";
    return host;
  }

  function parseJsonLd(html) {
    const found = [];
    const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = regex.exec(html))) {
      try {
        const value = JSON.parse(match[1].trim());
        if (Array.isArray(value)) found.push(...value);
        else found.push(value);
      } catch (_) {}
    }
    return found;
  }

  function collectTracks(value, output, depth = 0) {
    if (!value || depth > 6) return;
    if (Array.isArray(value)) {
      value.forEach(item => collectTracks(item, output, depth + 1));
      return;
    }
    if (typeof value !== "object") return;
    const type = String(value["@type"] || "").toLowerCase();
    const candidate = value.itemOffered || value.item || value.track || value.musicRecording || value;
    if ((type.includes("musicrecording") || candidate !== value) && typeof candidate === "object") {
      const title = candidate.name || candidate.title || value.name || value.title;
      if (title) {
        const artistValue = candidate.byArtist || candidate.artist || value.byArtist || value.artist;
        const artist = typeof artistValue === "string" ? artistValue : Array.isArray(artistValue)
          ? artistValue.map(item => item?.name || "").filter(Boolean).join(", ")
          : artistValue?.name || "Artis tidak diketahui";
        output.push({ title: String(title), artist: String(artist || "Artis tidak diketahui") });
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (["track", "trackList", "itemListElement", "tracks", "hasPart", "itemListElement"].includes(key)) {
        collectTracks(child, output, depth + 1);
      } else if (child && typeof child === "object" && !Array.isArray(child)) {
        if (String(child["@type"] || "").toLowerCase().includes("musicrecording")) {
          collectTracks(child, output, depth + 1);
        }
      }
    }
  }

  async function importPublicPlaylist(rawUrl) {
    let url;
    try { url = new URL(String(rawUrl || "")); }
    catch (_) { return { ok: false, error: "Tautan playlist tidak valid." }; }
    if (url.protocol !== "https:" || !safeHost(url.hostname)) {
      return { ok: false, error: "Domain layanan belum didukung atau bukan HTTPS." };
    }

    const service = serviceName(url.hostname);
    if (url.hostname.includes("spotify")) {
      const oembed = new URL("https://open.spotify.com/oembed");
      oembed.searchParams.set("url", url.toString());
      const response = await fetch(oembed.toString(), { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) return { ok: false, error: `Spotify mengembalikan status ${response.status}.` };
      const data = await response.json();
      return {
        ok: true,
        service,
        name: data.title || "Playlist Spotify",
        artwork: data.thumbnail_url || "",
        tracks: [],
        note: "Spotify oEmbed hanya memberi metadata pratinjau, bukan daftar lagu lengkap."
      };
    }

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "text/html,application/xhtml+xml" },
      cache: "no-store",
      redirect: "follow"
    });
    if (!response.ok) return { ok: false, error: `${service} mengembalikan status ${response.status}.` };
    const finalUrl = new URL(response.url);
    if (!safeHost(finalUrl.hostname)) return { ok: false, error: "Tautan dialihkan ke domain yang tidak diizinkan." };
    const html = await response.text();
    const jsonLd = parseJsonLd(html);
    const tracks = [];
    jsonLd.forEach(item => collectTracks(item, tracks));
    const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1]
      || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
      || "Playlist publik";
    const decodedTitle = ogTitle.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
    const uniqueTracks = [];
    const seen = new Set();
    for (const track of tracks) {
      const key = `${track.title.toLowerCase()}|${track.artist.toLowerCase()}`;
      if (!seen.has(key)) { seen.add(key); uniqueTracks.push(track); }
      if (uniqueTracks.length >= 500) break;
    }
    return {
      ok: true,
      service,
      name: decodedTitle,
      tracks: uniqueTracks,
      note: uniqueTracks.length ? "Daftar lagu dibaca dari metadata publik." : "Halaman hanya memberi metadata; daftar lagu perlu ditempel secara manual."
    };
  }


  async function fetchIndonesiaChart() {
    const sources = [
      {
        name: "Apple Music Indonesia",
        url: "https://rss.applemarketingtools.com/api/v2/id/music/most-played/100/songs.json",
        parse(data) {
          const feed = data?.feed || {};
          return {
            updatedAt: feed.updated || feed.date || "",
            tracks: (feed.results || []).map((item) => ({
              id: String(item.id || ""),
              title: String(item.name || "").trim(),
              artist: String(item.artistName || "Artis tidak diketahui").trim(),
              album: String(item.name || ""),
              image: String(item.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/600x600bb."),
              url: String(item.url || ""),
              genres: Array.isArray(item.genres) ? item.genres.map((g) => g.name).filter(Boolean) : []
            })).filter((item) => item.title && item.artist)
          };
        }
      },
      {
        name: "iTunes Indonesia Top Songs (cadangan)",
        url: "https://itunes.apple.com/id/rss/topsongs/limit=100/explicit=true/json",
        parse(data) {
          const feed = data?.feed || {};
          return {
            updatedAt: feed.updated?.label || feed.updated || "",
            tracks: (feed.entry || []).map((entry) => ({
              id: String(entry.id?.attributes?.["im:id"] || entry.id?.label || ""),
              title: String(entry["im:name"]?.label || "").trim(),
              artist: String(entry["im:artist"]?.label || "Artis tidak diketahui").trim(),
              album: String(entry["im:collection"]?.["im:name"]?.label || ""),
              image: String(entry["im:image"]?.slice?.(-1)?.[0]?.label || "").replace(/\/\d+x\d+bb\./, "/600x600bb."),
              url: String(entry.link?.attributes?.href || ""),
              genres: []
            })).filter((item) => item.title && item.artist)
          };
        }
      }
    ];

    let lastError = "Chart Indonesia belum bisa dimuat.";
    for (const source of sources) {
      try {
        const response = await fetch(source.url, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
          redirect: "follow"
        });
        if (!response.ok) throw new Error(`${source.name}: HTTP ${response.status}`);
        const data = await response.json();
        const parsed = source.parse(data);
        if (!parsed.tracks.length) throw new Error(`${source.name}: daftar lagu kosong`);
        return {
          ok: true, country: "ID", countryName: "Indonesia", source: source.name,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          fetchedAt: new Date().toISOString(), tracks: parsed.tracks.slice(0, 100)
        };
      } catch (error) {
        lastError = error?.message || lastError;
      }
    }
    return { ok: false, country: "ID", countryName: "Indonesia", error: lastError, tracks: [] };
  }

  async function lookupLyrics(message) {
    const track = String(message.track || "").trim();
    const artist = String(message.artist || "").trim();
    const album = String(message.album || "").trim();
    const duration = Number(message.duration || 0);
    if (!track || !artist) return { ok: false, error: "Judul lagu dan artis diperlukan." };

    const url = new URL(LRCLIB_GET);
    url.searchParams.set("track_name", track);
    url.searchParams.set("artist_name", artist);
    if (album) url.searchParams.set("album_name", album);
    if (Number.isFinite(duration) && duration > 0) url.searchParams.set("duration", String(Math.round(duration)));

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json", "User-Agent": "PiseeMusic/2.4 (Android; GeckoView)" },
      cache: "no-store"
    });
    if (response.status === 404) return { ok: false, error: "Lirik tersinkron belum ditemukan untuk lagu ini." };
    if (!response.ok) return { ok: false, error: `Layanan lirik merespons ${response.status}.` };
    const data = await response.json();
    return {
      ok: true,
      source: "LRCLIB",
      trackName: data.trackName || track,
      artistName: data.artistName || artist,
      plainLyrics: data.plainLyrics || "",
      syncedLyrics: data.syncedLyrics || ""
    };
  }

  browser.runtime.onMessage.addListener((message) => {
    if (!message || typeof message !== "object") return undefined;
    if (message.type === "pisee:indonesia-chart") {
      return fetchIndonesiaChart().catch(error => ({
        ok: false, country: "ID", countryName: "Indonesia", tracks: [],
        error: error?.message || "Chart Indonesia tidak dapat dimuat."
      }));
    }
    if (message.type === "pisee:lookup-lyrics") {
      return lookupLyrics(message).catch(error => ({ ok: false, error: error?.message || "Tidak dapat menghubungi layanan lirik." }));
    }
    if (message.type === "pisee:import-playlist-link") {
      return importPublicPlaylist(message.url).catch(error => ({ ok: false, error: error?.message || "Tidak dapat membaca tautan publik." }));
    }
    if (message.type === "pisee:native") {
      return browser.runtime.sendNativeMessage("browser", message).catch(error => ({
        ok: false,
        error: error?.message || "Jembatan Android belum tersedia."
      }));
    }
    return undefined;
  });
})();
