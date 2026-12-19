# Status handoff Pisee v2.7.0

- Source utama Pisee dipertahankan dan diperluas; mesin playback GeckoView/YouTube Music tidak diganti.
- Ditambahkan `pisee_creator.js` dan `pisee_creator.css` untuk timeline chord manual, video lirik vertikal WebM, serta alarm satu lagu dari file lokal.
- Editor ChordPro, DSP offline, playback engine, dan fitur Pisee sebelumnya tetap dipertahankan.
- Audio untuk video hanya diambil dari file lokal dan bercabang sebelum DSP; file sumber tidak diubah. WebM tetap dikodekan ulang pada saat ekspor.
- Animasi kata video lirik diestimasi dari timestamp lirik per baris. Belum ada provider timestamp per kata.
- Alarm musik menggunakan timer WebView; belum menggunakan Android AlarmManager dan tidak dijamin ketika proses ditutup/dihentikan sistem.
- Metrolist dan Harmony hanya dipakai sebagai referensi fitur/arsitektur. Tidak ada source code GPL yang disalin ke Pisee.
- JavaScript diperiksa dengan `node --check`; JSON manifest, XML manifest Android, dan YAML workflow berhasil diparse.
- APK belum dibangun atau diuji pada perangkat fisik. Android SDK tidak tersedia pada lingkungan penyusunan dan wrapper JAR tidak ada pada ZIP input; workflow GitHub akan menghasilkan wrapper sebelum build.
