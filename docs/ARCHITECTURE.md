# Arsitektur

## Keputusan

- Next.js 15 App Router + React 19 + TypeScript strict: UI, route handler, dan proteksi server dalam satu repositori.
- Tailwind CSS 3 dan token CSS: identitas utama `globals.css`, fitur tahap 2 `features.css`, panel admin `admin.css`.
- PostgreSQL 16 + Prisma 6.19.3: relasi, index, composite key, foreign key. Query memakai JavaScript engine + adapter PostgreSQL 7.10.1; CLI migrasi memakai adapter JS eksperimental. Konfigurasi menghindari unduhan native binary di lingkungan terbatas.
- Zod 4: validasi frontend/backend. bcrypt cost 12, token sesi/reset acak 256 bit, hanya hash disimpan. Cookie HttpOnly, SameSite=Lax, Secure di produksi.

## Batas modul

- `src/app`: halaman publik/admin dan API. Query database hanya di server.
- `src/components`: UI client; provider menyimpan state sesi, katalog, koleksi, dan track musik global. `components/admin` berisi dashboard, pengguna, langganan, media/episode, komentar, audit, pengaturan, dan upload.
- `src/lib/catalog`: query PostgreSQL, pencarian/filter/sort, mapping ke UI; hanya status `PUBLISHED` terlihat publik.
- `src/lib/auth`: sesi, guard, password, email, origin, rate limit. `apiRequireAdmin` memeriksa role dan status blokir; forced password hanya mengizinkan endpoint setup/password/settings baca.
- `src/lib/admin`: audit, validasi, slug, source allowlist, settings aman, upload dan signature.
- `src/lib/media`: pemeriksaan akses, file lokal/remote, Range/HEAD, validasi path.
- `src/lib/subscriptions`: window, stacking, permanen, expiry, status dan grant admin/pembayaran.
- `src/lib/payments`: verifikasi HMAC webhook.
- `src/lib/comments`: validasi; status `VISIBLE/HIDDEN/DELETED` dan metadata moderasi.
- `prisma`: schema, migrasi versioned, seed idempoten dan seed admin.

## Data dan API

- `User`: role, blockedAt/blockedReason, mustChangePassword, passwordChangedAt. Blokir mengakhiri sesi aktif (expiresAt dipindah ke masa lalu) dan menghapus reset token; akun tidak dihapus permanen. Sesi kedaluwarsa dipertahankan untuk memberi pesan blokir yang sesuai.
- `Media`: kategori, status, genre, rating, poster, artist/album, pemeran, hak, episode total, release date, popularity/trending/featured; akses mengikuti jenis konten, bukan flag per judul. `Episode`: musim dan nomor unik per media; thumbnail, deskripsi, aset terkait.
- `MediaAsset`: provider, object key, MIME, durasi, flag demo, nama asli. File upload di `MEDIA_ROOT/uploads`, bukan `public`.
- `Favorite` dan `Like`: composite key `(userId, mediaId)`; satu baris per pengguna/konten. `WatchHistory`: unik `(userId, mediaId, key)`; `key` episode ID atau `main`, posisi detik, dan `completed`.
- `Comment`: username melalui relasi User, timestamp, status moderasi, moderator dan waktu.
- `Plan`: harga IDR integer, interval/day/week/month/year/lifetime, durasi, sort order. `Subscription`: status, sumber, tanggal mulai/akhir nullable, transaksi opsional, custom/label/note, admin pemberi dan pencabut.
- `AuditLog`: actor ID/username, aksi, target type/ID, detail JSON, IP, timestamp. Relasi actor `SetNull` agar audit tetap ada jika akun dihapus oleh proses internal; UI admin tidak menghapus akun.
- `AppSetting`: hanya key aman `tagline`, `supportEmail`, `announcement` yang diekspos publik; key internal `catalogSeeded` tidak diekspos.
- Endpoint publik: `/api/catalog`, `/api/media/:id`, `/api/media/:id/comments`, `/api/media/:id/likes`, `/api/plans`, `/api/settings`.
- Endpoint sesi: `/api/favorites`, `/api/history`, `/api/subscriptions`, `/api/payments`, mutasi like/komentar.
- Endpoint admin: `/api/admin/{status,users,subscriptions,plans,media,comments,audit,settings,password,upload}` dan subroute ID/episode. Guard pada setiap handler; halaman `/admin` juga memakai `requireAdmin` server-side.
- Pemutaran: `/api/media/:id/play` menghasilkan URL internal; `/api/media/:id/stream` memeriksa akses lagi dan mendukung Range/HEAD. Akses diperiksa pada kedua endpoint: 3 episode pertama drama dan pratinjau film 1 menit gratis untuk pengguna tanpa langganan, musik selalu gratis, langganan aktif membuka akses penuh.

## Keamanan dan pembayaran

- Origin dan `sec-fetch-site` diperiksa pada mutasi; rate limit autentikasi/upload per instance, gunakan Redis/edge limiter pada multi-instance.
- Role tidak dapat dipilih publik. Username cadangan ditolak. Admin hanya melalui seed/DB; default setup lokal tidak disimpan sebagai plaintext password di Git/frontend. Produksi wajib `ADMIN_PASSWORD` rahasia.
- Favorit/riwayat/like selalu memakai ID sesi, bukan ID pengguna dari request. Provider membersihkan state ketika akun berubah.
- Pemutaran tidak mengandalkan UI: aturan akses diperiksa server-side sebelum URL stream/file diberikan; pratinjau film dibatasi di endpoint stream. File lokal tidak bisa diakses sebagai `/media/...` publik.
- Upload: MIME, signature, folder/kategori, ukuran, UUID, path traversal dan remote origin divalidasi. Hak konten wajib dikonfirmasi; tidak ada scraping.
- Demo: `status=DEMO`, `demo=true`, tidak membuat subscription. Gateway: hanya webhook HMAC valid, amount/currency/referensi cocok, dan `PAID` yang mengaktifkan; idempoten dan transaksi database atomik. Refund membatalkan subscription terkait.
- Stacking: tanggal mulai setelah tanggal akhir aktif/terjadwal terjauh; permanen `endsAt=null`. Row lock per user mencegah stacking bersamaan yang tumpang tindih. Cabut admin membatalkan semua akses aktif/terjadwal pengguna dan mencatat setiap baris.
- Popularity/trending memiliki nilai seed untuk rekomendasi awal dan bertambah saat pemutaran diizinkan; belum ada decay berbasis waktu/analitik produksi.

## Batas produksi

Tidak ada konten komersial, DRM, transcoding, CDN produksi, atau pembayaran sungguhan tanpa kredensial. SMTP dan gateway nyata belum diuji. Rate limit memori dan pencarian in-memory setelah query database cukup untuk katalog demo; gunakan indeks/full-text dan limiter bersama untuk skala produksi. Upload lokal memerlukan volume persisten atau storage object di deployment multi-instance.
