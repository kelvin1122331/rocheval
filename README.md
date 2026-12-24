# KoiStream

Platform streaming **Drama China, Film, dan Musik** berbahasa Indonesia. Antarmuka sinematik gelap dengan aksen koral, responsif untuk HP, tablet, laptop, dan desktop. Tahap 1–3 diteruskan dalam repositori yang sama; katalog, database, dan fitur pengguna dipertahankan.

## Status implementasi

- Publik: beranda, jelajahi, Drama China, Film, Musik, detail/modal, favorit, riwayat, langganan, masuk, daftar, profil, bantuan, dan tentang.
- Katalog PostgreSQL: pencarian judul/artis/album/genre, filter, sorting, episode per musim, metadata film/musik, dan kategori publik yang mengikuti perubahan admin.
- Interaksi: like unik, komentar dengan username/waktu, moderasi, favorit dan riwayat terisolasi per akun, posisi video/musik tersimpan, pemutar global musik, dan video dengan Range/HEAD.
- Akses konten: tanpa langganan, 3 episode pertama setiap drama dapat ditonton gratis; film menyediakan pratinjau 1 menit lalu berhenti dan menampilkan ajakan berlangganan; musik gratis. Langganan aktif membuka semua episode dan film tanpa batas. Aturan ditegakkan di server (play/stream) dan UI.
- Langganan: lima paket harga awal, status/tanggal, stacking, permanen, transaksi, pembayaran demo, pemberian/perpanjangan/pencabutan admin, dan tanggal custom.
- Admin `/admin`: Dashboard, Manajemen Pengguna, Manajemen Langganan, Manajemen Drama China, Manajemen Film, Manajemen Musik, Manajemen Komentar, Riwayat Aktivitas, Pengaturan, dan Logout. Sidebar responsif, tabel, pencarian, filter, paginasi, form, dan upload.
- Keamanan: role database `ADMIN`, guard server halaman dan seluruh API admin, username cadangan, hash bcrypt, cookie sesi HttpOnly, blokir/unblokir, pencabutan sesi, password wajib diganti saat login pertama, audit transaksi, validasi, dan batas upload.

**Batas eksternal:** pembayaran default DEMO (tidak menagih atau mengaktifkan langganan), SMTP/gateway nyata belum diuji tanpa kredensial; tidak ada DRM, transcoding, CDN produksi, atau konten komersial pihak ketiga. Upload lokal siap dipakai; gunakan storage persisten di deployment. Tidak ada scraping.

## Teknologi

Next.js 15.5.31 App Router, React 19.1.10, TypeScript 5.8 strict, Tailwind CSS 3.4, PostgreSQL 16, Prisma 6.19.3 + adapter PostgreSQL 7.10.1, Zod 4, bcryptjs, Nodemailer, Vitest 4, Playwright, Lucide, serta font Inter/Manrope lokal. Node **20.19+** (disarankan 22), npm 10+.

## Instalasi dan menjalankan

```bash
npm ci
cp .env.example .env
# Isi DATABASE_URL dan SESSION_SECRET sesuai lingkungan.
docker compose up -d
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Buka `http://localhost:3000`. PostgreSQL diperlukan untuk katalog, akun, interaksi, riwayat, streaming, dan admin. Jangan gunakan kredensial Docker contoh di produksi.

### Perintah

```bash
npm run dev                  # Next.js, bind 0.0.0.0, port 3000
npm run build                # build produksi
npm start                    # server produksi
npm run lint
npm run format:check
npm run typecheck
npm test
npm run test:e2e             # Playwright; instal Chromium jika diperlukan
TEST_DATABASE=true npm run test:e2e
npm run db:generate
npm run db:migrate -- --name nama_perubahan
npm run db:deploy
npm run db:studio
npm run db:seed
npm run media:demo           # regenerasi media orisinal; membutuhkan ffmpeg
```

### Admin setup dan login

1. Jalankan `npm run db:seed`. Akun admin otomatis dibuat hanya jika belum ada; role database `ADMIN`.
2. Username setup/demo: **`admin00`**. Password setup/demo **sama persis dengan username** (7 karakter), hanya untuk pengembangan; tidak disimpan plaintext di Git atau frontend.
3. Buka `/masuk`, masuk dengan username tersebut, lalu `/admin`. Password baru minimal 12 karakter dan maksimal 72 byte wajib dibuat saat login pertama. Semua sesi lain dicabut setelah perubahan.
4. Produksi: set `ADMIN_PASSWORD` melalui environment/secret manager (minimal 12 karakter) sebelum seed admin pertama. `ADMIN_USERNAME` dan `ADMIN_EMAIL` opsional; default email `admin00@nova.local` (tetap untuk kompatibilitas akun yang sudah ada). Seed tidak mengubah password admin yang sudah ada.
5. Pendaftaran publik selalu `USER`; username cadangan `admin*`, `root`, `superuser`, `moderator`, `support`, `nova`, dan `koi`/`koistream` beserta varian admin ditolak. Jangan bagikan kredensial setup di publik.

## Panduan admin

- **Pengguna:** `/admin?tab=users`; cari username/email/nama, buka Detail, lihat registrasi/langganan/status, blokir atau buka blokir. Akun tidak dihapus permanen; blokir mencabut sesi aktif dan token reset. Akun sendiri tidak dapat diblokir.
- **Langganan:** `/admin?tab=subscriptions`; masukkan username, pilih 3 hari, 1 minggu, 1 bulan, 1 tahun, permanen, atau custom (tanggal mulai/selesai). Paket baru menumpuk setelah akhir aktif/terjadwal terjauh. Tombol Perpanjang menambah hari; Cabut membatalkan semua akses aktif/terjadwal pengguna. Riwayat dan admin pelaksana tercatat.
- **Drama China:** `/admin?tab=drama` → Tambah drama; isi judul, poster, deskripsi, genre (pisahkan koma), tahun, pemeran, publikasi, dan konfirmasi hak. Simpan, lalu Tambah episode: musim, nomor, judul, thumbnail, deskripsi, sumber video atau upload; durasi video terisi otomatis dari file. Episode dapat diedit/dihapus; urutan mengikuti musim dan nomor.
- **Film:** `/admin?tab=film` → Tambah film; isi judul, poster, deskripsi, genre, tahun, pemeran opsional, publikasi, dan sumber video/unggah; durasi video terisi otomatis dari file.
- **Musik:** `/admin?tab=music` → Tambah musik; isi cover, judul, artis, album, genre, sumber audio/unggah, dan publikasi; durasi audio terisi otomatis dari file.
- **Komentar:** `/admin?tab=comments`; cari isi/penulis/judul, sembunyikan, tampilkan kembali, atau hapus (soft delete).
- **Audit:** `/admin?tab=audit`; cari admin/aksi/ID. Login/logout admin, password, grant/custom/extend/revoke, blokir/unblokir, konten/episode, upload, moderasi, harga, dan pengaturan tercatat dengan waktu dan username.
- **Pengaturan:** `/admin?tab=settings`; ubah nama tampilan admin, password, tagline, email dukungan, dan pengumuman publik. Kartu Manajemen konten menyediakan pintasan Kelola dan Tambah untuk Drama China, film, dan musik; pintasan yang sama tersedia di `/profil` khusus akun admin. Kredensial server tidak ditampilkan.
- **Harga paket:** `/admin?tab=subscriptions` → Harga paket → ubah angka IDR → Simpan harga paket. Harga langsung tampil di `/langganan` dan `/api/plans`; transaksi lama tidak berubah. Alternatif kode: ubah `src/config/plans.ts` untuk seed database baru; database yang sudah ada tidak ditimpa otomatis.

### Upload dan hak

Gunakan hanya konten milik sendiri atau berlisensi. Checkbox hak wajib. File disimpan di `MEDIA_ROOT/uploads/{images|video|audio}/YYYY-MM/UUID.ext`, di luar `public/` dan diabaikan Git. Gambar: JPG/PNG/WebP maksimal 10 MB; video: MP4/WebM/Ogg maksimal 1 GB; audio: MP3/Ogg/WAV/M4A/AAC/FLAC maksimal 100 MB. Upload dialirkan ke disk dengan progres dan bisa dibatalkan; durasi MP4/M4A/MP3 terbaca otomatis dari file. MIME, signature, kategori, dan ukuran divalidasi. Gambar publik diakses lewat `/api/uploads/images/...`; video/audio hanya melalui endpoint media yang memeriksa aturan akses. URL remote harus HTTPS dan origin terdaftar di `MEDIA_ALLOWED_ORIGINS`. Batas dapat diubah via environment. Lihat `docs/ASSETS.md`.

## Paket awal

| Paket    |       Harga | Durasi            |
| -------- | ----------: | ----------------- |
| 3 Hari   |     Rp6.000 | 3 hari            |
| 1 Minggu |    Rp32.000 | 7 hari            |
| 1 Bulan  |    Rp80.000 | 30 hari           |
| 1 Tahun  | Rp1.800.000 | 365 hari          |
| Permanen | Rp5.000.000 | Tanpa kedaluwarsa |

Harga awal terpusat di `src/config/plans.ts`. Seed memperbarui fitur paket dari konfigurasi tanpa menimpa harga yang sudah diubah admin. Katalog demo hanya di-seed pertama kali; `SEED_DEMO_RESET=true npm run db:seed` memulihkan item demo yang hilang tanpa menimpa konten yang sudah ada. Admin seed tidak menimpa akun/password yang sudah ada.

## Environment

Salin `.env.example` ke `.env` (diabaikan Git). Jangan commit kredensial.

| Variabel                                                            | Fungsi                                                                            |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                      | PostgreSQL; wajib untuk fitur database.                                           |
| `APP_URL`                                                           | URL publik untuk origin dan tautan reset.                                         |
| `SESSION_SECRET`                                                    | Rahasia minimal 32 karakter; wajib produksi.                                      |
| `COOKIE_SECURE`                                                     | `true` untuk HTTPS; otomatis secure di produksi.                                  |
| `SMTP_HOST/PORT/USER/PASSWORD/FROM`                                 | Reset password; kosong berarti tidak mengirim email.                              |
| `MEDIA_STORAGE`                                                     | `local` default; remote HTTPS terizinkan juga dapat dipakai sebagai sumber admin. |
| `MEDIA_ROOT`                                                        | Root file privat, default `media`; jangan gunakan `public/`.                      |
| `MEDIA_ALLOWED_ORIGINS`                                             | Origin HTTPS remote, dipisahkan koma.                                             |
| `UPLOAD_MAX_IMAGE_MB`, `UPLOAD_MAX_VIDEO_MB`, `UPLOAD_MAX_AUDIO_MB` | Batas upload; default 10/1024/100 MB.                                             |
| `PAYMENT_MODE/PROVIDER/CHECKOUT_URL/API_KEY/WEBHOOK_SECRET`         | Demo default; gateway memerlukan kredensial dan webhook terverifikasi.            |
| `ADMIN_USERNAME/EMAIL/PASSWORD`                                     | Setup admin; produksi wajib password rahasia minimal 12 karakter.                 |
| `SEED_DEMO_RESET`                                                   | `true` hanya untuk memulihkan item demo yang dihapus.                             |

## Pembayaran dan keamanan

- `POST /api/payments`: sesi dan `{ "planSlug": "3-hari" }`. Mode demo mengembalikan `DEMO`; mode gateway membuat transaksi `PENDING` dan memanggil `PAYMENT_CHECKOUT_URL` dengan JSON `{ reference, amount, currency, plan }`, bearer key, dan HMAC.
- `POST /api/payments/webhook`: raw JSON `{ reference, status, amount, currency, providerReference? }`, header `X-Signature` HMAC-SHA256. Hanya `PAID` terverifikasi mengaktifkan; refund membatalkan akses. Event idempoten.
- Admin API: `/api/admin/status`, `/users`, `/users/:id`, `/subscriptions`, `/subscriptions/:id`, `/plans`, `/media`, `/media/:id`, `/media/:id/episodes`, `/media/:id/episodes/:episodeId`, `/comments`, `/comments/:id`, `/audit`, `/settings`, `/password`, `/upload`. Semua memeriksa role server-side; password/setup endpoint tetap memerlukan admin.
- Mutasi memeriksa origin dan `sec-fetch-site`; proxy dapat meneruskan host/protokol berantai dan origin preview Arena dikenali hanya untuk sandbox aktif. Cookie preview memakai `SameSite=None; Secure; Partitioned`. Jika browser tetap menolak cookie iframe, sandbox menggunakan token sesi bertanda tangan (12 jam) di `sessionStorage` dan header same-origin; token tidak masuk URL, memakai header same-origin cadangan jika proxy menghapus `Authorization`, dan dicabut saat logout/perubahan password. Di luar sandbox tetap `Lax` tanpa token fallback. Rate limit memori per instance; gunakan Redis/edge limiter pada multi-instance.

## Struktur

```text
prisma/                 schema, migrasi, seed katalog/paket/admin
media/demo/             MP4/MP3 orisinal; bukan public/
media/uploads/          upload privat (diabaikan Git)
public/images/          artwork orisinal
scripts/                generator media demo
src/app/                halaman publik/admin dan route handler API
src/components/         layout, katalog, player, akun, admin
src/config/             branding, tema, harga, environment
src/data/               katalog contoh/fallback dan metadata visual
src/lib/                auth, admin, catalog, media, subscriptions, payments
tests/                  unit + E2E PostgreSQL/UI
docs/                   arsitektur, pengembangan, aset
```

- Nama/tema: `src/config/site.ts` dan token CSS/Tailwind.
- CSS admin: `src/app/admin.css`; CSS fitur lama: `src/app/features.css`.
- Jangan edit migrasi yang sudah diterapkan; gunakan migrasi baru.

## Pengujian

`npm test` mencakup auth, katalog, subscription, validasi admin, hak, slug, dan sumber media. `TEST_DATABASE=true npm run test:e2e` mencakup UI publik/admin, guard, forced password, blokir, grant/custom/extend/revoke, harga, CRUD media/episode, upload, audit, serta fitur pengguna tahap 2. Tes membaca kembali PostgreSQL dan membersihkan akun/konten sementara. SMTP dan gateway nyata belum diuji karena kredensial tidak tersedia. Lihat `docs/DEVELOPMENT.md` dan `docs/ARCHITECTURE.md`.
