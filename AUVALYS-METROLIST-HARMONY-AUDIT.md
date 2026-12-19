# Audit referensi Pisee — Metrolist, Harmony Music, Auvalys

Tanggal audit: 19 Desember 2026

## Berkas yang diperiksa

1. `Pisee-Android-Source-v6-Oreo-Fix-v3.zip`
2. `Metrolist-main (1).zip`
3. `Harmony-Music-main.zip`
4. Situs resmi `https://auvalys.id/` dan kebijakan privasinya.

## Kondisi proyek utama Pisee

Identitas yang harus dipertahankan:
- Nama aplikasi: Pisee
- Application ID / namespace: `com.pisee.music`
- Bahasa UI: Bahasa Indonesia
- Minimum Android pada source sekarang: API 26 / Android 8.0
- Mesin online saat ini: GeckoView yang membuka YouTube Music
- UI khusus: JavaScript/CSS pada `app/src/main/assets/pisee_apple_ui/`
- Kode native: Kotlin di `app/src/main/java/com/pisee/music/`

Source yang ada sudah berisi:
- `MainActivity.kt`, `PlaybackService.kt`, `CarMediaLibraryService.kt`, `FloatingIslandService.kt`, `PiseeCastOptionsProvider.kt`
- UI JS/CSS: `apple_music.css`, `apple_music.js`, `pisee_features.js`, `pisee_advanced.js`, `background.js`, `visibility.js`
- Trending Indonesia melalui Apple Music RSS storefront `id`, dengan fallback iTunes Indonesia.
- Pemutar file lokal melalui IndexedDB.
- DSP lokal: EQ 6-band, preset, reverb, stereo panning, playback rate, compressor, crossfade.
- LRCLIB untuk lirik baris bertimestamp bila tersedia.
- Import M3U/M3U8/CSV.
- ChordPro dan deteksi triad eksperimental.
- Sleep timer, recap/streak, poster PNG, backup/restore.
- ListenBrainz opsional untuk track lokal.
- Android Auto untuk MediaStore lokal.
- Dynamic Island-style overlay dengan izin overlay.
- Google Cast sender/picker; bukan jaminan stream YouTube bisa dikirim ke receiver.
- Handoff Shazam eksternal.

## Batasan yang sudah terdokumentasi pada Pisee

- DSP tidak memproses stream YouTube yang dilindungi; hanya file lokal yang dimasukkan pengguna.
- Offline berarti file audio milik pengguna yang dipilih sendiri, bukan unduhan dari layanan streaming.
- Chart Indonesia dari Apple Music RSS/iTunes bukan agregat seluruh TikTok, YouTube Shorts, Spotify, dan seluruh internet.
- LRCLIB tidak menjamin lirik per kata atau terjemahan.
- Android Auto hanya katalog lokal.
- Cast perlu URL media kompatibel.
- ShazamKit in-app memerlukan integrasi dan token pengembang yang sah.
- Listen Together belum dibuat.
- Podcast/SponsorBlock belum dibuat.

## Referensi Metrolist

ZIP Metrolist berisi proyek multi-platform Kotlin dengan modul seperti `androidApp`, `shared`, `desktopApp`, `listenTogetherProto`, dan `opusDecoder`. README menyebut:
- YouTube Music playback, dengan/tanpa login.
- Material 3 Expressive.
- Listen Together.
- Cast ke Google Cast/F-Cast/SONOS, DLNA.
- Backup dan impor playlist dari banyak klien/layanan.
- Shazam recognition.
- Lyrics translation/romanization.
- Android/desktop video playback.
- Content filters, Canvas, custom player styles/fonts/icons.

Lisensi root: GPL-3.0. Jika kode Metrolist disalin atau diadaptasi menjadi bagian karya turunan yang didistribusikan, minta pemeriksaan kepatuhan GPL-3.0, pemberitahuan lisensi, atribusi/copyright, dan kewajiban menyediakan source sesuai lisensi. Jangan menyalin file hanya karena repositori bersifat open source.

## Referensi Harmony Music

ZIP Harmony adalah proyek Flutter, bukan modul Kotlin yang bisa ditempel langsung. README menyebut:
- Pemutaran YouTube/YouTube Music.
- Cache saat diputar, radio, background audio.
- Playlist, bookmark artist/album.
- Streaming quality controls, skip silence.
- Equalizer, Android Auto, synced/plain lyrics, sleep timer, Piped playlist integration.

Lisensi: GPL-3.0 dengan ketentuan tambahan yang ditulis dalam README (larangan penggunaan salinan/modifikasi untuk tujuan non-free dan profit). Ketentuan tambahan tersebut perlu diperiksa secara hukum sebelum ada penggunaan kode. Jangan menyalin source Harmony ke Pisee sebelum lisensi dan kompatibilitasnya diselesaikan. Gunakan sebagai referensi fitur/arsitektur terlebih dahulu.

## Referensi Auvalys

Yang tersedia di input adalah situs web, bukan source code APK. Jangan mengklaim telah memeriksa implementasi internal Auvalys dan jangan menyalin aset/kode tertutupnya.

Fitur yang dipublikasikan di situs resmi:
- Lirik sinkron per baris/per kata dan pilihan sumber lirik.
- Terjemahan lirik.
- Dynamic Island overlay, lirik di island, preset dan pengaturan posisi/ukuran.
- Chord gitar sinkron, pilihan versi mudah/kunci C/asli, capo dan transpose.
- Ekspor lirik sebagai gambar/video dengan beberapa rasio dan latar.
- Impor playlist/album Spotify dan tautan Apple Music; pemutaran melalui YouTube Music.
- Poster musik dengan foto/video dan pemotongan latar.
- Recap/streak, equalizer, preset efek suara.
- Kenali musik, sleep timer, ambient, tempo/nada, radio.
- 20 pilihan ikon aplikasi.
- Offline dan musik lokal.
- Podcast, widget, alarm musik, backup/restore, CSV/M3U, sinkron PC.

Kebijakan privasi Auvalys menjelaskan penggunaan sejumlah provider pihak ketiga dan penyimpanan data lokal. Fitur yang butuh layanan/token/izin harus dirancang transparan. Jangan mengirim kredensial pengguna ke server Pisee.

## Rekomendasi arsitektur

Jangan menggabungkan tiga codebase utuh. Pisee adalah Kotlin + GeckoView + WebExtension UI; Metrolist adalah proyek Kotlin multi-modul; Harmony adalah Flutter. Pilih fitur satu per satu, dokumentasikan kontrak data, dan buat adapter yang diuji. Pertahankan mesin pemutar yang saat ini berfungsi sampai pengganti sudah terbukti.

Untuk kualitas audio:
- File lokal lossless dapat diputar tanpa transcoding tambahan oleh Pisee bila pipeline mempertahankan format dan tidak menerapkan DSP.
- Jika EQ/reverb/crossfade/tempo aktif, audio akan diproses dan hasilnya bukan bit-perfect.
- Audio YouTube Music dikirim dalam format/bitrate yang disediakan layanan. Jangan mengklaim kualitas asli lossless atau “tanpa kompresi” untuk sumber tersebut.
- Jangan mengekstrak, mengunduh, atau melewati DRM/proteksi layanan streaming.

## Status verifikasi source saat audit

- ZIP Pisee dapat dibaca dan struktur source diperiksa.
- ZIP Metrolist dapat dibaca; README, struktur modul dan LICENSE diperiksa.
- ZIP Harmony dapat dibaca; README, TODO, struktur Flutter dan LICENSE diperiksa.
- Website Auvalys dan kebijakan privasi dapat dibaca.
- Build APK Pisee belum dijalankan dalam audit ini.
- Belum ada uji perangkat fisik atau screenshot side-by-side Apple Music.
- Klaim README/feature matrix Pisee adalah dokumentasi source; bukan bukti bahwa setiap fitur lolos pengujian end-to-end.

## Implementasi lanjutan Pisee v2.7.0

Setelah audit awal, source Pisee diperluas dengan:
- Timeline chord manual per judul-artis berdasarkan posisi pemutar. Ini adalah input manual tersinkron, bukan deteksi chord otomatis yang sudah akurat.
- Kreator video lirik WebM vertikal. Karena sumber LRCLIB yang dipakai umumnya hanya bertimestamp per baris, highlight kata diestimasi secara visual di antara baris. Audio hanya dapat direkam dari pemutar file lokal Pisee, melalui cabang sebelum DSP; hasil WebM tetap dikodekan ulang. Stream online yang dilindungi tidak direkam.
- Alarm satu lagu dari koleksi lokal menggunakan timer WebView. Ini belum merupakan alarm sistem Android dan tidak dijamin bila proses dihentikan atau ditangguhkan.

Pemeriksaan statis terbaru: seluruh JavaScript lolos `node --check`; manifest JSON, AndroidManifest XML, dan workflow YAML berhasil diparse. Build Android dan pengujian perangkat masih belum dilakukan.
