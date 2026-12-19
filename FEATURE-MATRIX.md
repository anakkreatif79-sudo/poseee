# Pisee v2.7.0 — Feature Matrix

| Fitur | Status | Keterangan / batasan |
|---|---|---|
| Antarmuka Pisee | Dibuat ulang | Beranda, Jelajahi, Radio, Koleksi, Cari, mini-player, Now Playing, lirik, antrean, dan pengaturan. Terinspirasi Apple Music, bukan salinan piksel 100%. |
| Mesin pemutar online | Terintegrasi | GeckoView membuka YouTube Music di belakang antarmuka Pisee. |
| Kontrol media Android | Terintegrasi | Notifikasi, layar kunci, Play/Pause/Next/Previous mengikuti MediaSession GeckoView. |
| Lirik sinkron | Terintegrasi | Mengambil lirik baris bertimestamp dari LRCLIB tanpa API key jika tersedia. |
| Lirik per kata / terjemahan otomatis | Belum lengkap | Kreator video menampilkan reveal kata yang diperkirakan dari durasi antarbaris; belum memakai word-timecode provider. Terjemahan belum tersedia. |
| Pemutar offline | Terintegrasi | Impor file audio pilihan pengguna ke IndexedDB dan putar tanpa internet. |
| Equalizer 6-band dan preset | Terintegrasi | Flat, Bass, Vocal, Treble, Lo-fi, Nightcore, Slowed+Reverb, dan 8D-like. Untuk file lokal. |
| Reverb dan stereo movement | Terintegrasi | DSP Web Audio untuk file lokal; tidak memproses stream YouTube terlindungi. |
| Crossfade 2–8 detik | Terintegrasi | Dua audio deck dan fade antar-track pada perpustakaan lokal. |
| Kontrol playback rate / volume / kompresor | Terintegrasi | Pengaturan pemutaran lokal. |
| Sleep Timer | Terintegrasi | Menghentikan pemutaran saat hitung mundur selesai. |
| ChordPro / lembar chord / transpose | Terintegrasi | Impor/tempel file teks chord dan ubah nada. |
| Timeline chord sinkron manual | Implementasi v2.7 | Tandai chord pada posisi pemutar saat lagu berjalan; data disimpan per judul-artis dan ditampilkan pada overlay saat marker aktif. Perlu pengujian perangkat. |
| Deteksi chord otomatis | Eksperimental | Estimasi triad dari spektrum audio lokal; bukan transkripsi profesional dan dapat keliru. |
| Playlist M3U / M3U8 / CSV | Terintegrasi | Membaca metadata daftar lagu lokal. |
| Impor tautan Spotify / Apple Music / Deezer / Tidal / Amazon | Parsial | Membaca metadata publik jika halaman menyediakannya. Tidak melewati login atau API privat. |
| Recap / Streak | Terintegrasi | Statistik pemutaran yang dicatat Pisee pada perangkat. |
| Poster Studio | Terintegrasi | Membuat poster musik PNG. |
| Video lirik vertikal WebM | Implementasi v2.7, belum diuji perangkat | Animasi kata diperkirakan dari timestamp per baris. Audio dapat ditambahkan untuk file lokal melalui aliran audio mentah sebelum DSP; browser mengodekan ulang audio saat membuat WebM. Stream online dilindungi tidak direkam. |
| Alarm musik dari file lokal | Implementasi v2.7, terbatas | Menjadwalkan satu lagu lokal dengan timer WebView saat aplikasi masih berjalan. Belum memakai AlarmManager sehingga tidak dijamin ketika proses dihentikan/ditangguhkan. |
| Backup / Restore | Terintegrasi | Mencadangkan pengaturan, playlist, dan data statistik Pisee. Tidak membackup file musik/akun layanan. |
| ListenBrainz scrobbling | Opsional | Untuk track lokal; perlu token ListenBrainz milik pengguna. |
| Android Auto | Terintegrasi untuk file lokal | Browse dan search lagu, album, artis dari Android MediaStore. Tidak menampilkan antrean YouTube Music. |
| Dynamic Island-style overlay | Terintegrasi | Overlay Android opsional; memerlukan izin Tampil di atas aplikasi lain. |
| Google Cast | Parsial | Google Cast SDK dan pemilih perangkat terhubung. Receiver tetap memerlukan URL media yang kompatibel; Pisee tidak mengekstrak URL stream YouTube. |
| Pengenalan lagu Shazam | Handoff eksternal | Membuka aplikasi Shazam jika terpasang atau situs Shazam. |
| ShazamKit di dalam Pisee | Belum diaktifkan | Memerlukan SDK ShazamKit Android dan Apple Developer Token. |
| Listen Together / sinkronisasi antar pengguna | Belum dibuat | Perlu backend real-time, identitas sesi, dan sinkronisasi playback. |
| Podcast / SponsorBlock | Belum dibuat | Perlu sumber podcast, player feed, dan dukungan provider khusus. |
| Download audio dari layanan streaming | Tidak disediakan | Pisee tidak mengunduh atau melewati DRM/proteksi layanan streaming. |

## Native implementation

- `CarMediaLibraryService.kt` menyediakan katalog MediaStore lokal untuk Android Auto, termasuk pencarian.
- `FloatingIslandService.kt` menyediakan kapsul Dynamic Island yang tampil di atas aplikasi lain setelah izin diberikan.
- `PiseeCastOptionsProvider.kt` mendaftarkan Google Cast sender SDK dan pemilih perangkat.
- `PlaybackService.kt` menyediakan notifikasi dan kontrol MediaSessionCompat untuk kontrol Android.
- `pisee_advanced.js` menyediakan DSP audio lokal, pemutar offline, import playlist, chord tools, dan konektor perangkat.

## Build verification

- JavaScript: `node --check` lolos untuk semua file ekstensi.
- JSON manifest dan XML AndroidManifest: parsing lolos.
- APK belum dikompilasi di lingkungan ini karena Android SDK tidak tersedia dan wrapper JAR tidak disertakan dalam ZIP awal. Workflow GitHub membuat wrapper menggunakan Gradle 9.3.1 lalu menjalankan assembleDebug.
- Belum dilakukan uji langsung pada Android; fitur v2.7 yang menggunakan MediaRecorder/AudioContext/Timer perlu diuji pada APK hasil Actions.


## v2.5.0 — Trending Indonesia

- Beranda dan Jelajahi menempatkan chart Indonesia sebelum rekomendasi global.
- Data utama diambil dari Apple Music RSS storefront `id` (100 most played songs), tanpa API key.
- Fallback: iTunes Top Songs Indonesia.
- Memperbarui saat aplikasi dibuka dan setiap 30 menit, dengan tombol refresh manual.
- Memilih lagu melakukan pencarian judul + artis di YouTube Music; pemutaran hanya akan dimulai bila hasil yang cocok tersedia di halaman tersebut.
- Chart ini merepresentasikan daftar terpopuler Apple Music Indonesia, bukan seluruh tren TikTok/YouTube Shorts.


## v2.7.0 — Fitur tambahan

- Chord timeline manual per lagu, ditandai pada posisi pemutar dan ditampilkan saat marker aktif. ChordPro tetap dipertahankan.
- Kreator video lirik vertikal WebM dengan animasi kata estimasi dari timestamp baris. Rekaman audio hanya dari file lokal Pisee dan di-encode saat ekspor; jalur playback file sumber tidak diubah.
- Alarm musik lokal satu lagu melalui timer WebView. Tidak menjamin alarm ketika aplikasi dihentikan atau ditangguhkan sistem.

## v2.6.0 — Apple Music iOS 26-inspired UI refinement

- Bottom navigation is separated into a floating translucent four-tab capsule and a separate Search capsule.
- Mini-player is a separate Liquid Glass surface above navigation.
- Main tabs renamed Home, Baru, Radio, Perpustakaan, Cari.
- Home removed the large promotional hero and puts Trending Indonesia before connected catalogue shelves.
- Library destinations use separate Playlist, Artis, Album, Lagu, and Diunduh rows.
- Reduced oversized decorative cards and refined artwork, typography, glass, and Now Playing.
- This is a visual approximation, not a verified 100% pixel clone. See APPLE-MUSIC-IOS26-UI-REFERENCE.md.
