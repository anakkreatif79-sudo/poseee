# Trending Indonesia di Pisee

Beranda Pisee menampilkan bagian **Trending Indonesia** di atas rekomendasi global.

## Sumber data

1. Apple Music RSS: `https://rss.applemarketingtools.com/api/v2/id/music/most-played/100/songs.json`
2. Fallback iTunes Top Songs: `https://itunes.apple.com/id/rss/topsongs/limit=100/explicit=true/json`

Kedua feed bersifat publik dan tidak membutuhkan API key. Chart diperbarui ketika aplikasi dibuka, tombol refresh ditekan, dan setiap 30 menit selama aplikasi aktif.

**Makna chart:** daftar most-played/top songs Indonesia dari katalog Apple. Ia bukan daftar gabungan semua lagu yang viral di TikTok, YouTube Shorts, Spotify, radio, dan layanan lain. Peringkat platform berbeda dapat berubah dan dihitung dengan metodologi masing-masing. YouTube menerbitkan chart lokal Indonesia (Top Songs, Music Videos, dan Shorts) secara terpisah: https://charts.youtube.com/charts/TopSongs/id/weekly

## Perilaku pemutaran

Saat pengguna menekan lagu, Pisee mencari judul dan artis di YouTube Music yang berjalan sebagai mesin pemutar tersembunyi. Lagu hanya mulai otomatis bila hasil yang cocok ditemukan; ketersediaan lagu ditentukan oleh YouTube Music. Pisee tidak mengunduh audio dari chart feed.

## Privasi

Permintaan chart hanya meminta daftar katalog publik storefront Indonesia. Pisee tidak mengirim kontak, lokasi, atau identitas pengguna.
