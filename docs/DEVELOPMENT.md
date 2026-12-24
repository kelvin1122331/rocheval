# Panduan pengembangan

## Menambah halaman dan fitur

1. Buat route di `src/app/(platform)/nama-halaman/page.tsx` dan navigasi di `src/config/site.ts` jika diperlukan. Admin memakai route `/admin` dan tab query yang diproteksi server.
2. Taruh interaksi di `src/components/<domain>`; query database hanya di server/API. Panel admin: `src/components/admin`.
3. Tambahkan model Prisma dan migrasi baru (`npm run db:migrate -- --name nama_perubahan`); jangan edit migrasi yang sudah diterapkan.
4. Validasi Zod, `handleError`, `assertSameOrigin`, dan guard yang sesuai. Jangan menerima userId dari request untuk data pribadi. Semua mutasi admin harus menulis `AuditLog` dalam transaksi jika memungkinkan.
5. Tambahkan unit/E2E, termasuk reread PostgreSQL untuk persistensi.

## Admin dan database

- `npm run db:deploy && npm run db:seed` membuat admin default `admin00` pada database baru. Password setup lokal sama dengan username (7 karakter), wajib diganti saat login pertama. Password tidak disimpan plaintext di Git/frontend; seed memakai hash bcrypt cost 12.
- Produksi: set `ADMIN_PASSWORD` rahasia minimal 12 karakter sebelum seed admin pertama. `ADMIN_USERNAME` dan `ADMIN_EMAIL` opsional. Seed tidak mengubah akun/password yang sudah ada.
- `requireAdmin` melindungi halaman `/admin`; `apiRequireAdmin` melindungi setiap API admin. Akun biasa mendapat 403, tamu 401 (halaman redirect ke `/masuk?next=/admin`). Forced password hanya dapat mengakses pengaturan baca dan endpoint ganti password.
- Blokir: update `blockedAt`, expire sesi aktif, hapus reset token, audit. Akun tidak dihapus permanen dari UI. Sesi lama tetap kedaluwarsa setelah unblock; pengguna harus login ulang.
- Seed katalog hanya sekali (`catalogSeeded`). `SEED_DEMO_RESET=true npm run db:seed` memulihkan item demo yang hilang tanpa menimpa perubahan admin. Harga paket juga tidak ditimpa pada seed ulang.

## Media

- File lokal berada di `MEDIA_ROOT` (default `media`), bukan `public/`. Upload: `uploads/{images|video|audio}/YYYY-MM/UUID.ext`; MIME/signature, kategori, dan ukuran divalidasi. Body upload dialirkan ke disk, progres tampil di admin, dan durasi MP4/M4A/MP3 dibaca otomatis dari file.
- Admin: `/admin?tab=drama`, `film`, atau `music`. Isi metadata, hak, poster/cover, sumber atau upload. Drama: simpan lalu kelola episode/musim/urutan/thumbnail. Hanya `PUBLISHED` terlihat publik.
- Endpoint `/api/media/:id/play?episode=...` memeriksa akses dan mengembalikan URL internal, durasi demo, dan posisi resume. `/api/media/:id/stream?episode=...` memeriksa akses lagi dan mendukung `Range`/`HEAD`.
- Remote: set `MEDIA_ALLOWED_ORIGINS=https://cdn.example.com` dan sumber HTTPS dari origin itu. Hanya HTTPS dan origin allowlist; respons diproxy, bukan redirect tanpa guard.
- `npm run media:demo` membutuhkan ffmpeg. Set `FFMPEG_PATH` jika binary tidak ada di PATH. File demo sudah disertakan sehingga ffmpeg tidak diperlukan untuk menjalankan aplikasi.
- Gunakan hanya konten milik sendiri atau berizin; simpan bukti lisensi di sistem internal. Tidak ada scraping.

## Pembayaran dan harga

- Default `PAYMENT_MODE=demo`: transaksi `DEMO` tidak mengaktifkan akses. UI/API memberi label eksplisit.
- Gateway: set `PAYMENT_MODE=gateway`, `PAYMENT_PROVIDER`, `PAYMENT_CHECKOUT_URL`, `PAYMENT_API_KEY`, `PAYMENT_WEBHOOK_SECRET`. Endpoint checkout menerima JSON internal dan harus mengembalikan URL HTTPS. Jangan menaruh kunci di client.
- Webhook: `X-Signature` hex HMAC-SHA256 raw body menggunakan `PAYMENT_WEBHOOK_SECRET`; payload `{ reference, status, amount, currency, providerReference? }`. Verifikasi jumlah/mata uang/referensi; event idempoten.
- Hanya `PAID` terverifikasi atau grant admin mengaktifkan. Grant melalui `/admin?tab=subscriptions` atau `POST /api/admin/subscriptions`. Custom memerlukan `startsAt` dan `endsAt` ISO; extend menerima `days` atau `endsAt`; revoke membatalkan semua akses aktif/terjadwal pengguna.
- Harga dapat diubah lewat panel Manajemen Langganan → Harga paket. Harga awal di `src/config/plans.ts`; seed database baru memakai nilai tersebut. Transaksi lama tidak berubah.

## Deployment

- `npm ci`, `npm run db:generate`, `npm run db:deploy`, `npm run db:seed`, `npm run build`, lalu `npm start`.
- PostgreSQL terkelola atau Docker; jangan gunakan kredensial contoh produksi. `APP_URL` HTTPS, `COOKIE_SECURE=true`, `SESSION_SECRET` acak minimal 32 karakter, `ADMIN_PASSWORD` rahasia.
- Prisma CLI menggunakan engine JS eksperimental; migrasi harus diuji terhadap PostgreSQL.
- Rate limit memori harus diganti Redis/edge limiter pada multi-instance. SMTP diperlukan untuk pengiriman reset; tidak ada token di UI/log.
- Jangan menyimpan file video/audio di `public/`; gunakan volume persisten atau storage object. Upload lokal tidak dipersisten antar deployment tanpa volume.

## Kualitas

`npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, dan `TEST_DATABASE=true npm run test:e2e`. E2E memakai Playwright Chromium; jalankan `npx playwright install chromium` jika belum ada. Tes integrasi membuat/menghapus akun/konten sementara dan membaca kembali PostgreSQL untuk guard, password wajib, blokir, grant/custom/extend/revoke, harga, CRUD media/episode, upload, audit, like, komentar, favorit, riwayat, transaksi, dan subscription. SMTP/gateway nyata tidak diuji tanpa kredensial.
