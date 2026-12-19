# Referensi UI dan Proyek Open-Source untuk Pisee

Tanggal pemeriksaan: 18 Desember 2026.

## Fakta penting

Apple menyediakan MusicKit, Apple Music API, SDK dan dokumentasi integrasi, tetapi bukan source code lengkap aplikasi Apple Music resmi. Proyek GitHub di bawah ini adalah proyek komunitas, bukan rilis resmi Apple.

## Referensi yang ditemukan

### 1. Android Kotlin Apple Music Clone
https://github.com/igorqueirozzz/apple-music-clone

README menyebut Android, Kotlin, MVVM, Kotlin Flow, iTunes Search API, rekomendasi, pencarian dan player dengan warna dinamis. Tidak terlihat file LICENSE di daftar file root yang diperiksa. Jangan menyalin kode kecuali lisensi/izin resmi dapat diverifikasi. Gunakan sebagai referensi visual/arsitektur saja sampai status izin dipastikan.

### 2. Shiny — Android Music Player
https://github.com/lastdaytheOG/Shiny

Aplikasi Android open-source dengan Kotlin, Jetpack Compose dan Media3, desain terinspirasi Apple Music dan katalog YouTube Music. Repositori menunjukkan GPL-3.0. Adaptasi kode harus mematuhi seluruh kewajiban GPL-3.0.

### 3. AMLV — Apple Music-like Lyrics View
https://github.com/dokar3/amlv

Komponen tampilan lirik Jetpack Compose dengan animasi, gradient, fading edges dan kontrol pemutaran. Repositori menunjukkan Apache-2.0. Pertahankan atribusi dan lisensi jika digunakan.

### 4. MyPlaylists — Apple Music Clone (iOS)
https://github.com/aisultanios/MyPlaylists

Proyek komunitas Swift/UIKit/SwiftUI. Cocok sebagai referensi screen/interaction iOS, bukan source code Kotlin siap pakai. Verifikasi lisensi sebelum menyalin kode.

### 5. music-app-ios
https://github.com/outsource-systems/music-app-ios

Proyek SwiftUI komunitas dengan layar terinspirasi Apple Music. Bukan source resmi Apple. Verifikasi lisensi terlebih dahulu.

### 6. Official Apple MusicKit
https://developer.apple.com/musickit/
https://developer.apple.com/documentation/musickit

Dokumentasi resmi untuk katalog, playback, library, playlist dan integrasi Apple Music. Tidak menyediakan source code penuh aplikasi Apple Music.

## Catatan teknis

Pisee saat ini adalah proyek Kotlin dengan GeckoView dan UI JavaScript/CSS di `app/src/main/assets/pisee_apple_ui/`. Proyek referensi Jetpack Compose tidak bisa langsung ditempelkan ke UI WebExtension. Evaluasi arsitektur dengan hati-hati sebelum migrasi. Jangan mencampur kode lintas proyek tanpa memeriksa versi Kotlin/Gradle, dependensi, lisensi dan alur pemutaran.

### 7. Cadence — Compose Apple Music-style local player
https://github.com/greenprem/cadence

- Android, Kotlin, Jetpack Compose, Media3; current README describes Home, Recently Played, Library categories, album details, search, mini-player, lyrics and Now Playing interactions.
- Root LICENSE is Apache-2.0. If code is reused, include the license and preserve notices as required.
- Useful as a native Android visual/interaction reference. This project is not Apple's official code and is a local-file player.

### 8. Revive — Compose Apple Music-inspired local player
https://github.com/ChidcGithub/Revive

- Android, Kotlin, Jetpack Compose, Media3; MIT license is visible in the repository.
- README describes library, queue, background playback, lock-screen controls, sleep timer, Home, Library, and player interactions.
- Useful as a possible migration reference. Verify exact upstream commit, dependency compatibility and include the MIT notice before copying code.

## v2.6 visual pass

Pisee v2.6 includes an original CSS/JS restyle based on public iOS 26 Apple Music screenshots: compact Home heading, Indonesia-first chart, separate floating mini-player, four-tab Liquid Glass capsule with independent Search button, and library category rows. This is a visual approximation implemented over the existing GeckoView overlay. No upstream source code from Cadence, Revive, or Shiny was copied into this version.
