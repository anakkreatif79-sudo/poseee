# Test report Pisee v2.7.0

## Lulus

- `node --check` pada seluruh file `app/src/main/assets/pisee_apple_ui/*.js`.
- Parsing `manifest.json`.
- Parsing `app/src/main/AndroidManifest.xml`.
- Parsing `.github/workflows/build-apk.yml`.
- Pemeriksaan manifest memuat `pisee_creator.js` dan `pisee_creator.css`.
- Pemeriksaan aplikasi: `versionCode = 7`, `versionName = 1.6.0`.

## Belum dapat dilakukan

- `./gradlew help` gagal di lingkungan penyusunan karena ZIP input tidak berisi `gradle-wrapper.jar`; script proyek meminta wrapper JAR yang dibuat ulang oleh workflow GitHub.
- Compile APK penuh tidak dijalankan karena Android SDK/Gradle CLI tidak tersedia di lingkungan ini.
- Belum ada uji runtime pada Android fisik untuk MediaRecorder WebM, capture audio lokal, alarm ketika layar mati, atau overlay chord.

## Batasan fungsi baru

- Timestamp lirik LRCLIB masih per baris; reveal per kata adalah perkiraan visual.
- Ekspor video mengambil audio file lokal saja dan mengodekan ulang audio/video ke WebM. Tidak merekam stream YouTube Music.
- Alarm musik berbasis timer WebView dan memerlukan proses Pisee tetap aktif.
- Chord timeline ditandai manual oleh pengguna; bukan auto-chord recognition.
