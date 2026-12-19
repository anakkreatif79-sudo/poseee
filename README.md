# Pisee Music — Android source v2.7.0 / app 1.6.0

Pisee adalah aplikasi Android Kotlin dengan GeckoView untuk menjalankan YouTube Music di balik antarmuka Pisee buatan sendiri. Bahasa desainnya terinspirasi Apple Music: tipografi sistem, kartu album membulat, glassmorphism, mini-player, dan layar Now Playing. Ini bukan replika piksel 100% dan tidak menyertakan aset atau font proprietary Apple.

- **Nama:** Pisee
- **Application ID:** `com.pisee.music`
- **Versi Android:** `1.6.0` (versionCode 7)
- **URL pemutar online:** `https://music.youtube.com/`
- **Minimum Android:** API 26 (Android 8.0)

## Fitur yang disertakan

- UI Pisee: Home, Baru, Radio, Perpustakaan, Cari, floating Liquid Glass navigation, mini-player, Now Playing, lirik, antrean, dan pengaturan. Tampilan v2.6 dirapikan mengikuti referensi Apple Music iOS 26. Seluruh elemen YouTube Music asli disembunyikan dari antarmuka; mesin pemutarnya tetap digunakan.
- GeckoView MediaSession bridge untuk notifikasi pemutar, layar kunci, dan kontrol Play/Pause/Next/Previous.
- uBlock Origin Firefox XPI resmi bertanda tangan diunduh oleh GitHub Actions dan SHA-256 diverifikasi sebelum build.
- Pemutar file audio lokal/offline melalui IndexedDB; pengguna memilih file sendiri.
- DSP file lokal: equalizer 6-band, preset Flat/Bass/Vocal/Treble/Lo-fi/Nightcore/Slowed+Reverb/8D-like, reverb, stereo panning, playback rate, volume, kompresor dinamis, dan crossfade 2–8 detik.
- **Trending Indonesia di posisi pertama Beranda:** feed chart Apple Music Indonesia Top 100 diambil otomatis tanpa API key, diperbarui saat aplikasi dibuka dan berkala; tersedia tombol muat ulang dan daftar hingga 100 lagu. Lagu dipilih akan dicari di YouTube Music untuk diputar. Rekomendasi katalog global diletakkan setelah chart Indonesia.
- Lirik sinkron baris dari LRCLIB tanpa API key apabila tersedia.
- Impor playlist M3U, M3U8, CSV; impor tautan layanan publik dengan metadata terbaik yang tersedia.
- ChordPro/lembar chord dan transposisi semitone tetap tersedia. Tambahan v2.7: timeline chord manual per lagu; penanda disimpan pada waktu pemutar dan chord aktif ditampilkan ketika lagu berjalan. Deteksi triad otomatis tetap eksperimental.
- Sleep Timer, Recap/Streak lokal, Poster Studio PNG, dan Backup/Restore untuk pengaturan, playlist, serta statistik Pisee.
- Kreator video lirik vertikal WebM dengan animasi kata-per-kata perkiraan dari jarak timestamp baris lirik. Audio asli file lokal dapat dimasukkan dari cabang sebelum DSP; file sumber tidak diubah. File ekspor tetap dikodekan ulang ke codec video/audio WebM.
- Alarm musik lokal: menjadwalkan satu lagu dari koleksi Offline untuk diputar saat waktu tiba selama Pisee/WebView tetap aktif.
- ListenBrainz scrobbling opsional untuk track lokal (memerlukan token yang dibuat pengguna).
- Android Auto browse/search lagu, album, dan artis dari Android MediaStore lokal.
- Dynamic Island-style overlay Android (memerlukan izin Tampil di atas aplikasi lain).
- Google Cast sender SDK dan pemilih perangkat; pemutaran di receiver tetap membutuhkan URL media yang kompatibel.
- Handoff ke aplikasi/situs Shazam untuk pengenalan lagu eksternal.

## Batasan yang perlu diketahui

1. **Equalizer, reverb, 8D-like, normalisasi kompresor, playback rate, dan crossfade hanya memproses file lokal yang diimpor.** Efek ini tidak menyisip ke aliran YouTube Music yang dilindungi.
2. Pisee tidak mengunduh atau melewati DRM/proteksi dari YouTube, Spotify, Apple Music, atau layanan streaming lain. Pemutaran offline berarti file audio yang dipilih pengguna sendiri.
3. Chart Indonesia memakai Apple Music RSS feed storefront `id` dengan iTunes Indonesia Top Songs sebagai fallback; ini adalah chart paling populer Apple Music Indonesia, bukan agregat semua viral TikTok/YouTube Shorts. YouTube menerbitkan chart lokal tersendiri, tetapi tidak menyediakan endpoint publik sederhana tanpa integrasi tambahan.
4. LRCLIB menyediakan lirik bertimestamp per baris atau teks biasa jika tersedia. Animasi kata-per-kata pada video merupakan estimasi di antara timestamp baris, bukan timecode vokal per kata yang disediakan provider. Terjemahan otomatis belum disertakan.
5. Deteksi chord otomatis adalah perkiraan spektrum triad dan dapat salah pada vokal, aransemen padat, tuning tidak standar, atau chord kompleks. ChordPro tetap lebih dapat diandalkan.
6. Android Auto menampilkan katalog file lokal MediaStore, bukan antrean YouTube Music dari GeckoView.
7. Google Cast menyiapkan SDK dan pemilih perangkat. Receiver harus dapat mengakses URL media kompatibel; Pisee tidak mengambil URL stream YouTube.
8. Shazam dibuka melalui aplikasi atau situs eksternal. Pengenalan di dalam aplikasi memerlukan ShazamKit Android SDK dan Apple Developer Token.
9. Impor tautan layanan pihak ketiga bersifat best-effort. Spotify oEmbed dapat hanya memberi metadata playlist; daftar penuh/playlist privat membutuhkan API dan otorisasi penyedia layanan.
10. ListenBrainz memerlukan token pengguna dan saat ini mencatat pemutaran lokal, bukan riwayat akun YouTube/Spotify.
11. Dynamic Island memerlukan izin overlay. Alarm musik v2.7 memakai timer di WebView dan tidak dapat menjamin berbunyi saat aplikasi ditutup paksa, WebView dihentikan, atau OS menangguhkan proses. Alarm sistem native/AlarmManager belum dibuat. Listen Together, podcast/SponsorBlock, dan sinkronisasi cloud belum disertakan pada versi ini.
12. Android/GeckoView dan kebijakan baterai produsen dapat membatasi proses latar belakang. Pemutaran tanpa jeda di semua perangkat tidak bisa dijamin.

## Build APK lewat GitHub Actions

1. Buat repositori GitHub baru.
2. Ekstrak ZIP, lalu unggah **seluruh isi folder proyek** ke root repositori (termasuk folder tersembunyi `.github`).
3. Commit ke branch `main` atau `master`.
4. Buka tab **Actions**, pilih workflow **Build Pisee Android APK**. Workflow juga dapat dijalankan manual melalui **Run workflow**.
5. Setelah workflow selesai, unduh Artifact **Pisee-Music-APK**. Artifact berisi APK terpisah: `Pisee-Music-arm64-v8a.apk`, `Pisee-Music-armeabi-v7a.apk`, dan varian Intel `x86` / `x86_64`, plus panduan pemilihan.
6. Pilih **satu** APK sesuai ABI perangkat. Untuk HP Android, biasanya `arm64-v8a` (64-bit) atau `armeabi-v7a` (32-bit). Periksa melalui Device Info HW / CPU-Z pada bagian CPU atau ABI. Jangan pasang seluruh varian sekaligus.

Build menggunakan ABI splits karena GeckoView membawa library native yang sangat besar untuk beberapa arsitektur prosesor. Setiap file yang dihasilkan merupakan APK mandiri dan hanya membawa library untuk satu ABI. `minSdk = 26` berarti batas minimum tetap Android 8.0 Oreo; jangan turunkan `minSdk` karena GeckoView versi ini mensyaratkan API 26.

Workflow memakai JDK 17, Gradle 9.3.1, Android SDK API 36 / Build Tools 36.0.0, mengunduh Firefox XPI resmi uBlock Origin dan memverifikasi digest SHA-256, lalu menjalankan `assembleDebug`. Gradle Wrapper JAR dibuat otomatis oleh workflow sebelum build.

## Pemeriksaan v2.7

- `node --check` berhasil untuk seluruh file JavaScript ekstensi, termasuk `pisee_creator.js`.
- JSON manifest dan XML AndroidManifest berhasil diparse.
- Build Gradle belum dapat dijalankan di lingkungan penyusunan ini: Android SDK tidak tersedia dan ZIP awal tidak menyertakan `gradle-wrapper.jar`. Workflow GitHub memasang Gradle 9.3.1 dan membuat wrapper sebelum compile.
- Belum ada pengujian di perangkat fisik; verifikasi perekaman WebM, alarm saat layar mati, dan sinkronisasi chord tetap perlu dilakukan lewat APK pada perangkat.

AGP 9.1.1 mendukung API 37.0 dan lebih rendah; workflow ini sengaja memakai platform SDK API 36 karena paket API 37 tidak ditemukan pada SDK repository runner yang dipakai. <https://developer.android.com/build/releases/agp-9-1-0-release-notes>

## Referensi UI dan prompt kelanjutan

- `REPOSITORY-REFERENCES.md` berisi referensi komunitas GitHub dan catatan lisensi.
- `APPLE-MUSIC-IOS26-UI-REFERENCE.md` mencatat sumber screenshot/referensi serta perubahan visual v2.6.
- `NEXT-GPT-PROMPT.md` berisi konteks lengkap agar pengerjaan dapat dilanjutkan di sesi GPT lain tanpa mengulang spesifikasi.
- `IMPLEMENTATION-v2.7.md` merinci file yang diubah, fitur yang masuk, dan batasan pengujian.

Catatan: repositori clone komunitas bukan source resmi Apple Music. Target desain Pisee adalah kemiripan visual tinggi dengan pengujian screenshot; jangan mengklaim identik 100% tanpa verifikasi di perangkat.


## Build fix v2.7.1

The Kotlin compiler/metadata mismatch reported by GitHub Actions is addressed by pinning Kotlin Gradle Plugin 2.4.21 and configuring the AGP 9 compatibility opt-out. See `BUILD-FIX-2.7.1.md` for the exact cause, changes, and verification limits.
