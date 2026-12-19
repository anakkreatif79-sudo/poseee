# Implementasi Pisee v2.7

## File yang ditambahkan

- `app/src/main/assets/pisee_apple_ui/pisee_creator.js` — timeline chord per lagu, alarm musik lokal berbasis timer WebView, dan perekam video lirik vertikal.
- `app/src/main/assets/pisee_apple_ui/pisee_creator.css` — gaya komponen baru yang terisolasi.

## File yang diubah

- `manifest.json` — versi UI 2.7.0 dan memuat script/style Creator.
- `pisee_advanced.js` — menambahkan tab Kreator, mempertahankan editor ChordPro yang lama, dan menyiapkan aliran rekaman audio lokal tanpa mengubah jalur audio normal.
- `build.gradle.kts` — menaikkan versionCode ke 7 dan versionName ke 1.6.0.
- `README.md`, `FEATURE-MATRIX.md`, `NEXT-GPT-PROMPT.md` — status dan batasan diperbarui.

## Validasi yang dilakukan

- Semua JS diperiksa dengan `node --check`.
- JSON manifest dan XML AndroidManifest diparse.
- Build APK tidak dapat dijalankan di lingkungan ini karena SDK Android tidak tersedia dan `gradle-wrapper.jar` tidak ada dalam ZIP asal. GitHub Actions tetap menyiapkan Gradle 9.3.1 dan wrapper.

## Batasan jujur

- Timestamp LRCLIB biasanya per baris. Reveal per kata pada video adalah animasi estimasi, bukan sinkronisasi fonem/kata yang presisi.
- Video bersuara hanya mengambil audio dari koleksi file lokal Pisee. YouTube Music/stream online tidak direkam. WebM mengodekan audio/video untuk file hasil; file musik sumber tidak ditulis ulang.
- Alarm satu lagu menggunakan timer WebView dan memerlukan proses Pisee tetap berjalan. Belum terintegrasi ke AlarmManager Android.
- Belum diuji pada perangkat Android nyata.
