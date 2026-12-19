# PROMPT LANJUTAN PISEE — AUDIT, IMPLEMENTASI, DAN BUILD APK

## Status terbaru source ini (v2.7.0 / app 1.6.0)

Source Pisee pada ZIP ini sudah mendapat implementasi tambahan berikut; jangan menghapus atau menimpa modul tersebut saat melanjutkan: 
- `pisee_creator.js` dan `pisee_creator.css`: timeline chord manual per lagu, kreator video lirik WebM vertikal, serta alarm musik satu lagu lokal berbasis timer WebView.
- `pisee_advanced.js`: tab Kreator dan jalur audio capture lokal yang bercabang dari elemen sumber sebelum DSP; playback normal tetap memakai jalur DSP yang sudah ada. Editor ChordPro lama harus tetap dipertahankan.
- `manifest.json`: UI extension 2.7.0; `app/build.gradle.kts`: versionCode 7 / versionName 1.6.0.

Batasan yang wajib disebut: word reveal video lirik hanya estimasi dari timestamp per baris LRCLIB, bukan timecode per kata; audio WebM dikodekan ulang saat ekspor walaupun file sumber tidak diubah; video bersuara hanya untuk file lokal Pisee dan bukan stream YouTube; alarm timer WebView tidak menjamin berjalan setelah proses dimatikan/ditangguhkan. APK belum diuji/build sukses. `node --check` seluruh JS, parsing JSON manifest dan XML AndroidManifest telah lolos. Build lokal belum tersedia karena Android SDK tidak tersedia dan ZIP awal tidak menyertakan `gradle-wrapper.jar`; workflow membuat wrapper memakai Gradle 9.3.1.

Kamu menerima:
1. ZIP source Pisee (proyek utama).
2. ZIP source Metrolist (referensi kode/fitur GPL-3.0).
3. ZIP source Harmony Music (referensi kode/fitur GPL-3.0 dengan ketentuan tambahan dalam README).
4. Situs Auvalys: https://auvalys.id/ (referensi fitur publik; bukan source code).

JANGAN mulai dari nol. Jangan menganggap README/Feature Matrix sebagai bukti semua fitur berfungsi. Ekstrak dan baca seluruh source Pisee terlebih dahulu. Lanjutkan dari source Pisee yang dilampirkan.

## Tujuan

Kembangkan aplikasi Android bernama **Pisee** menjadi pemutar musik yang lengkap, stabil, ringan, dan berbahasa Indonesia. Pertahankan identitas:
- App label: Pisee
- Package/Application ID: `com.pisee.music`
- Bahasa utama: Indonesia
- Minimum Android saat ini: API 26 / Android 8.0
- Pertahankan fungsi yang sudah bekerja; jangan menghapus fitur tanpa alasan dan laporan.

Pengguna menginginkan bahasa visual yang sangat dekat dengan Apple Music iOS terbaru: hierarki, tata letak, warna, ikon orisinal, artwork, navigasi, mini-player, Now Playing, lirik, antrean, album, artis, playlist, pencarian, menu, sheet, pengaturan, dan animasi. Buat implementasi orisinal yang terinspirasi pola visualnya. Jangan menggunakan logo, font, aset proprietary, atau source code Apple tanpa izin. Jangan menjanjikan 100% identik. Buktikan kemiripan dengan screenshot berdampingan pada perangkat/ukuran/versi OS yang sama dan laporkan perbedaan yang masih ada.

## Wajib audit sebelum mengubah kode

Periksa:
- Semua file Kotlin di `app/src/main/java/com/pisee/music/`.
- Semua file JS/CSS di `app/src/main/assets/pisee_apple_ui/`.
- `AndroidManifest.xml`, resource ikon, semua Gradle, wrapper, workflow.
- `README.md`, `FEATURE-MATRIX.md`, `INDONESIA-TRENDING.md`, `APPLE-MUSIC-IOS26-UI-REFERENCE.md`.
- Handler tombol, event listener, callback bridge, permission, state, cache, dan error handling.

Buat daftar tiap kontrol UI dengan: sumber event, fungsi yang dipanggil, state yang diubah, dan bukti uji. Cari tombol palsu, placeholder, handler kosong, data dummy, dan klaim fitur yang belum terhubung. Jangan sekadar menghapus kata TODO atau memperbarui README.

## Arsitektur dan kompatibilitas

Pisee saat ini Kotlin + GeckoView + JavaScript/CSS. Metrolist adalah proyek Kotlin multi-modul; Harmony adalah Flutter. Jangan menggabungkan tiga aplikasi secara membabi buta. Jangan mengganti mesin pemutar online atau struktur besar sebelum membuat rencana migrasi dan menguji playback. Jika perlu, bangun adapter yang jelas dan modular.

Pertahankan GeckoView/YouTube Music selama itu masih menjadi jalur pemutaran online yang bekerja. UI Pisee harus konsisten dan tidak menampilkan branding/navigasi YouTube Music. Jika UI native dipilih, buat bridge native-WebView yang benar-benar diuji untuk metadata, artwork, playback state, play/pause, seek, previous/next, queue, lyrics, dan error. Jika data tidak tersedia, tampilkan empty/error state jujur, bukan data palsu.

## Desain dan layar

Audit serta sempurnakan semua:
1. Beranda / Dengarkan Sekarang.
2. Jelajahi / Baru.
3. Radio.
4. Perpustakaan.
5. Cari dan hasil pencarian.
6. Detail album.
7. Detail artis.
8. Detail playlist.
9. Mini-player.
10. Now Playing.
11. Lirik sinkron.
12. Antrean dan reorder.
13. Context menu / bottom sheet.
14. Pengaturan.
15. Notifikasi dan lock screen.
16. Empty/loading/offline/error/permission states.

Gunakan komponen reusable dan design tokens. Perhatikan ukuran layar, safe area, status/navigation bar, scroll performance, memory, accessibility, dark/light mode, dan touch target. Prioritaskan kelancaran scroll dan playback; hindari blur berat berlebihan.

## Trending Indonesia wajib

- Blok pertama di Beranda adalah Trending Indonesia.
- Indonesia menjadi tab/filter awal; Global kategori terpisah setelah Indonesia.
- Tampilkan ranking, artwork, judul, artis, refresh, cache, waktu pembaruan, loading/error/retry.
- Pertahankan Apple Music RSS storefront `id` dan fallback iTunes Indonesia yang sudah ada bila masih valid.
- Jangan menyebut chart Apple Music sebagai gabungan seluruh tren TikTok, Spotify, dan YouTube.
- Jika menambah chart YouTube/Spotify/TikTok, gunakan API/feeds yang sah dan jelaskan sumber, batasan, serta tanggal pembaruan. Jangan scraping yang melanggar ketentuan layanan.
- Tidak boleh ada daftar trending palsu atau hardcoded yang disamarkan sebagai data live.

## Matriks fitur target

### Mesin musik dan koleksi
- Online playback, background playback, media notification, lock screen, headset/Bluetooth controls.
- Pemutar file lokal, folder, metadata, artwork, playlist, favorites, recently played.
- Cache untuk konten yang memang boleh di-cache dan file lokal.
- Kualitas audio: jelaskan format/bitrate sumber secara jujur.
- Queue, play next, reorder, remove, clear.
- Radio berbasis lagu/artis/playlist.
- Search lagu, album, artis, playlist.
- Import/export M3U, M3U8, CSV, dan metadata playlist publik.
- Backup/restore dengan validasi versi dan pemulihan aman.
- Sleep timer dan alarm musik.
- Podcast hanya jika ada provider/feed legal dan playback yang berfungsi.

### Lirik dan chord
- LRCLIB line-synced yang sudah ada.
- Multi-provider lyric lookup hanya dengan sumber yang legal dan diizinkan; tampilkan sumber lirik.
- Word-by-word hanya jika timestamp per kata tersedia dari provider; jangan mengarang timestamp.
- Terjemahan/romanization dengan provider yang jelas, opt-in, dan privacy notice.
- ChordPro/manual chord tetap tersedia.
- Chord otomatis/sinkron hanya jika analisis benar-benar teruji; beri label eksperimental bila belum akurat.
- Transpose, capo, diagram chord, versi mudah/kunci C/asli bila datanya tersedia.

### Kreatif
- Poster PNG yang sudah ada.
- Tambahkan ekspor lirik ke gambar.
- Video lirik dengan sinkron kata hanya bila timecode per kata tersedia.
- Poster video/motion dan background removal hanya jika implementasi berjalan lokal/privasi dijelaskan; jangan klaim jika hanya placeholder.
- Uji export MP4/WebM, audio muxing, rasio 1:1, 4:5, 9:16, 16:9, dan izin simpan ke galeri.

### Audio tools
- EQ 6-band dan preset yang sudah ada.
- Reverb, stereo panning/8D-like, playback rate, compressor, crossfade.
- Mode Ambient jika ada implementasi dan sumber audio yang tepat.
- Skip silence jika pipeline bisa mendeteksi dan melewatinya.
- Tampilkan dengan jelas bahwa DSP saat ini memproses file lokal, bukan stream YouTube Music terlindungi.
- Audio file lossless boleh diputar tanpa transcoding tambahan jika pipeline mendukung. Ketika DSP aktif, hasil bukan bit-perfect.
- Jangan menyebut YouTube Music sebagai lossless atau “tanpa kompresi”; layanan menentukan codec/bitrate.

### Integrasi dan personalisasi
- ListenBrainz (token opsional), Last.fm (OAuth/API sesuai syarat).
- Listen Together memerlukan backend real-time, room/session, sinkronisasi timestamp, reconnect, dan privasi.
- Cast hanya jika receiver benar-benar dapat mengakses media yang kompatibel.
- Android Auto tetap diuji pada MediaStore lokal.
- ShazamKit/recognition memerlukan SDK dan credential yang sah.
- Pilihan ikon orisinal Pisee, theme, font/system scale, warna, widget.
- PC sync via QR hanya bila pairing terenkripsi, autentikasi, dan transfer data diuji.
- Podcast/provider hanya jika ada sumber legal.
- Tidak boleh menanam API key/token pribadi di source.

## Referensi proyek dan lisensi

### Metrolist
ZIP yang diberikan berisi source multi-modul Kotlin dan root LICENSE GPL-3.0. README menyebut YouTube Music, Material 3, Listen Together, Cast, backup/import banyak layanan, Shazam, terjemahan/romanization lirik, content filters, Canvas, dan style player. Sebelum menyalin kode, identifikasi file dan lisensi dependensi; jika mengadaptasi kode GPL, patuhi GPL-3.0 termasuk source corresponding dan notices saat distribusi.

### Harmony Music
ZIP yang diberikan berisi source Flutter dan LICENSE GPL-3.0 dengan ketentuan tambahan di README. README menyebut caching, radio, background, playlist, quality control, skip silence, EQ, Android Auto, lyrics, sleep timer, Piped playlist. Jangan copy source sebelum menilai ketentuan tambahan dan kompatibilitas. Gunakan sebagai referensi fitur/arsitektur bila ragu.

### Auvalys
Hanya situs resmi dan fitur publik yang disediakan; tidak ada source APK. Fitur publik yang ingin dijadikan target evaluasi: lirik per kata/terjemahan, Dynamic Island, chord sinkron, video lirik, import Spotify/Apple Music, poster video/background cutout, recap/streak, EQ/sound styles, music recognition, ambient, sleep timer/alarm, animated artwork, icon choices, offline/local music, podcast, widget, backup/restore, CSV/M3U, PC sync. Implementasikan versi Pisee sendiri; jangan menyalin source/aset tertutup atau mengklaim mengetahui implementasi internal Auvalys.

## Privasi, legalitas, dan kualitas audio

- Jelaskan setiap provider eksternal dan data yang dikirim.
- Simpan playlist, history, settings secara lokal secara default.
- Token OAuth/API disimpan aman dan tidak dimasukkan ke ZIP/repository.
- Jangan mengambil kredensial Google/Spotify secara manual; gunakan alur OAuth resmi.
- Jangan mengunduh atau melewati DRM/proteksi layanan streaming.
- Bedakan cache yang sah, file lokal pengguna, dan download dari streaming.
- Jangan menjanjikan “suara asli tanpa kompresi” untuk stream YouTube. Untuk file lokal FLAC/WAV/ALAC, pertahankan jalur lossless bila memungkinkan dan jelaskan kapan DSP mengubah sampel.

## Build dan GitHub Actions

- Pertahankan `com.pisee.music`.
- Periksa AGP/Gradle/JDK/SDK/GeckoView compatibility.
- Pastikan Gradle Wrapper JAR valid dan committed atau dihasilkan secara deterministik.
- Jalankan `./gradlew --no-daemon clean assembleDebug`.
- Uji `lint`/unit test bila tersedia.
- Validasi manifest, XML, JS, CSS, JSON, YAML.
- Upload artifact APK yang benar dengan nama/ABI yang jelas.
- Jangan menyatakan build sukses tanpa log build sukses.
- Jangan mengklaim sudah diuji di HP jika hanya compile.
- Jangan simpan secrets, signing key, OAuth client secret di GitHub source.

## Pengujian wajib

1. Install/start/upgrade/uninstall.
2. Play/pause/seek/next/previous/queue.
3. Background playback, screen off, notification, lock screen, Bluetooth.
4. Network slow/offline/retry/cache.
5. Trending Indonesia live dan fallback.
6. Lyrics provider unavailable, line sync, word sync only when supported.
7. Import playlist malformed/duplicate/empty.
8. EQ/DSP only on supported source.
9. Export PNG/video and storage permission.
10. Android 8 minimum and recent Android.
11. Small/large screens, safe area, orientation.
12. Memory/CPU/scroll frame stability.
13. Screenshot every major screen and compare side-by-side with reference.
14. Test all buttons; no decorative controls that pretend to work.
15. License/dependency audit.

## Hasil yang wajib diserahkan

Kerjakan source sekarang; jangan hanya memberi tutorial:
1. ZIP proyek Pisee lengkap yang siap diunggah ke root GitHub.
2. Struktur folder lengkap.
3. File kode utuh untuk file yang dibuat/diubah; jangan pernah mengganti kode dengan `// kode lainnya di sini`.
4. Prompt kelanjutan yang diperbarui.
5. Feature matrix dengan status `berfungsi teruji`, `parsial`, `butuh izin/token/provider`, `belum dibuat`, `tidak disediakan`.
6. Ringkasan semua file yang diubah.
7. Hasil build/test sebenarnya, log error yang belum selesai.
8. Instruksi singkat mengunggah ZIP dan mengambil artifact APK.

Jika tidak dapat menyelesaikan semua fitur dalam satu iterasi, prioritaskan compile, tidak merusak pemutaran, Indonesia-first, UI lengkap, dan fitur dasar yang nyata. Buat backlog yang jujur. Jangan menulis bahwa fitur selesai hanya karena tombol/tampilan sudah muncul.

## Konteks pengguna

Pengguna menginginkan hasil siap pakai dan source lengkap. Jangan meminta ulang identitas/package atau mengubah project menjadi aplikasi lain. Jangan menghapus fitur Pisee yang sudah ada. Berbahasa Indonesia. Jangan mengklaim 100% identik atau semua fitur berjalan tanpa bukti. Mulai dengan audit ZIP yang disertakan.

## Backlog setelah v2.7

Prioritaskan item ini berikutnya tanpa mengklaim selesai sebelum implementasi dan pengujian: alarm musik native memakai AlarmManager/foreground media service; provider word-level lyrics resmi dan terjemahan opt-in; video lirik dengan timecode kata nyata jika penyedia menyediakannya; perbaikan impor playlist Apple Music yang memerlukan developer token/otorisasi; Last.fm OAuth; Listen Together backend; Android Auto integration tests; podcast feed; pilihan ikon aplikasi Android via activity-alias yang diuji; dan audit tombol/halaman satu per satu. Jangan scraping layanan atau melewati DRM.


## Latest build failure and fix (v2.7.1)
The last GitHub Actions log reported Kotlin metadata mismatch: Cast Framework dependency metadata 2.4.0 / kotlin-stdlib 2.4.21 was being compiled by Kotlin compiler 2.2.0. The source now pins `org.jetbrains.kotlin.android` 2.4.21, sets `android.builtInKotlin=false` and `android.newDsl=false`, uses `compileSdk = 36`, aligns Kotlin JVM target 17 with Java 17, changes workflow SDK package to `platforms;android-36`, and uses `.add(...)` in three mutable-list locations. The Kotlin metadata fix is documented in `BUILD-FIX-2.7.1.md`; the subsequent SDK package fix is documented in `BUILD-FIX-2.7.2.md`. Neither patch has been confirmed by a full APK build here; run GitHub Actions and fix any remaining compile errors before claiming APK success.


## Latest build issue and correction (v2.7.2)
The v2.7.1 GitHub Actions log failed because `sdkmanager` could not find `platforms;android-37`. The v2.7.2 patch changes compileSdk and workflow API level to 36, has setup-android install platform-tools/platforms;android-36/build-tools;36.0.0 and accept licenses, removes the duplicate manual sdkmanager license/install commands, and adds SDK directory checks. See BUILD-FIX-2.7.2.md. Full Gradle build still must be verified by GitHub Actions.
