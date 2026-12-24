# Aset dan media

## Artwork orisinal

Aset di `public/images/` adalah ilustrasi orisinal untuk KoiStream. Tidak ada poster film, logo studio, potret artis, atau sampul album pihak ketiga yang disalin. Judul, genre, rating, dan deskripsi katalog adalah contoh fiktif, bukan klaim konten komersial.

| File               | Kegunaan                            |
| ------------------ | ----------------------------------- |
| `hero-time.jpg`    | Hero utama dan artwork drama contoh |
| `drama-moon.jpg`   | Cahaya di Balik Bulan               |
| `drama-palace.jpg` | Rahasia Istana                      |
| `drama-city.jpg`   | Kota dan Kita                       |
| `drama-spring.jpg` | Musim Semi Untukmu                  |
| `drama-rain.jpg`   | Di Antara Hujan                     |
| `film-night.jpg`   | Malam Terakhir                      |
| `film-desert.jpg`  | Jejak di Pasir dan Golden Hour      |
| `music-dusk.jpg`   | After the Dusk dan Quiet Moments    |
| `music-jazz.jpg`   | Midnight Jazz                       |

## Video dan musik demo

`media/demo/` berisi media orisinal yang dibuat secara prosedural oleh `scripts/generate-demo-media.mjs`:

- `drama.mp4`: animasi orisinal 12 detik, dipakai bersama episode demo.
- `film.mp4`: animasi orisinal 75 detik, dipakai bersama film demo; pratinjau 1 menit berhenti sebelum klip selesai.
- `dusk.mp3`, `jazz.mp3`, `focus.mp3`, `golden.mp3`: nada instrumental sintetis orisinal 18 detik, bukan rekaman komersial.

File sudah disertakan agar aplikasi langsung dapat diuji. Untuk regenerasi: `npm run media:demo` (ffmpeg di PATH atau `FFMPEG_PATH`). File tidak berada di `public/`; pemutaran melalui API yang memeriksa akses. Durasi film/episode pada katalog adalah metadata fiktif; UI memberi label jelas bahwa klip adalah demo.

## Upload admin

- Folder: `MEDIA_ROOT/uploads/{images|video|audio}/YYYY-MM/UUID.ext`. Default root `media`, diabaikan Git; gunakan volume persisten di deployment.
- Gambar: JPG, PNG, WebP; default 10 MB (`UPLOAD_MAX_IMAGE_MB`).
- Video: MP4, WebM, Ogg; default 1 GB (`UPLOAD_MAX_VIDEO_MB`).
- Audio: MP3, Ogg, WAV, M4A, AAC, FLAC; default 100 MB (`UPLOAD_MAX_AUDIO_MB`).
- Upload admin memakai body biner yang dialirkan langsung ke disk (backpressure), sehingga video besar tidak dimuat seluruhnya ke memori; progres ditampilkan di UI dan bisa dibatalkan.
- Durasi MP4/M4A/MP3 dibaca otomatis dari file (tanpa ffmpeg) untuk mengisi durasi konten dan menegakkan batas pratinjau. Durasi juga dapat diisi manual.
- MIME, signature, kategori, ukuran, nama file, UUID, dan path traversal divalidasi. Gambar publik lewat `/api/uploads/images/...`; video/audio privat lewat `/api/media/:id/stream` (atau preview admin).
- Remote: URL HTTPS dan origin dalam `MEDIA_ALLOWED_ORIGINS`; tidak ada redirect tanpa guard.
- Checkbox hak wajib. Gunakan hanya konten milik sendiri atau berlisensi; simpan bukti lisensi di sistem internal. Tidak ada scraping, DRM, transcoding, atau CDN produksi.

Ikon: Lucide, lisensi ISC. Font: Inter dan Manrope melalui Fontsource, lisensi SIL OFL. Ganti artwork/media dengan konten yang hak distribusinya telah diverifikasi sebelum produksi.
