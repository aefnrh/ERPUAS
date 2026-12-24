# Tumbler Gluglu

Aplikasi ERP e-commerce simulasi UMKM penjual tumbler. Antarmuka berbahasa Indonesia, harga menggunakan Rupiah, dan laporan/tanggal mengikuti zona waktu Asia/Jakarta.

## Teknologi

- Next.js App Router, TypeScript, Tailwind CSS
- Supabase PostgreSQL dan Prisma ORM
- Auth.js Credentials, sesi JWT, kata sandi bcrypt
- Vercel Blob privat untuk bukti pembayaran
- Zod untuk validasi input server
- Grafik laporan menggunakan Recharts

## Menjalankan lokal

### Prasyarat

- Node.js 20.19 atau lebih baru dan npm
- Proyek Supabase PostgreSQL
- Token Vercel Blob untuk menguji unggah bukti pembayaran

### Instalasi

1. Klon repositori dan masuk ke folder proyek.
2. Salin `.env.example` sebagai `.env`.
3. Dari **Supabase Dashboard > Project Settings > Database > Connection string**, isi:
   - `DATABASE_URL`: URL **Transaction Pooler** untuk koneksi aplikasi.
   - `DIRECT_URL`: URL koneksi **Direct** untuk migrasi Prisma.
   Tambahkan `sslmode=require` bila belum tercantum.
   Jika koneksi Direct gagal dengan P1001 pada jaringan IPv4-only, gunakan URI **Session Pooler** (port 5432) dari menu Connect Supabase sebagai `DIRECT_URL`. Jangan gunakan Transaction Pooler (port 6543) untuk migrasi.
4. Isi `NEXTAUTH_SECRET` dengan nilai acak kuat (misalnya `openssl rand -base64 32`), `NEXTAUTH_URL=http://localhost:3000`, dan `CRON_SECRET` dengan nilai acak terpisah.
5. Untuk menguji bukti pembayaran, buat Blob store pada Vercel dan isi `BLOB_READ_WRITE_TOKEN`. Unggah bukti tidak bekerja tanpa token ini; aplikasi tidak menyimpan berkas pada disk lokal.
6. Isi `PAYMENT_BANK_NAME`, `PAYMENT_ACCOUNT_NUMBER`, dan `PAYMENT_ACCOUNT_HOLDER` dengan rekening toko yang benar agar instruksi transfer tampil. Bila salah satu tidak diisi, upload bukti pembayaran dinonaktifkan dan pelanggan diberi tahu; jangan memakai rekening contoh.
7. Untuk menguji pembayaran online, isi `MIDTRANS_ENVIRONMENT=sandbox` dan `MIDTRANS_SERVER_KEY` menggunakan **Server Key sandbox** dari **Settings > Access Keys** pada dashboard Midtrans sandbox. Konfigurasikan Payment Notification URL dashboard sandbox ke `https://<domain-publik>/api/webhooks/midtrans`; localhost memerlukan HTTPS tunnel publik. Server Key hanya disimpan di environment server, tidak pernah di browser atau repositori.
8. Isi empat variabel `SEED_*_PASSWORD` dengan kata sandi sementara yang kuat.
9. Jalankan:

   ```bash
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

10. Buka `http://localhost:3000`. Periksa `.env` dan jangan bagikan atau commit berkas tersebut.

Seed membuat akun `pelanggan@tumblergluglu.local`, `admin@tumblergluglu.local`, `petugas@tumblergluglu.local`, dan `pemilik@tumblergluglu.local`. Kata sandi mengikuti environment variable masing-masing. Seed dapat dijalankan kembali tanpa menimpa akun, data pelanggan, status produk, harga varian, atau menambahkan ulang stok yang sudah ada.

## Deploy ke Vercel dengan Supabase

1. **Simpan kode di GitHub.** Buat repositori privat bila berisi data/proyek internal, lalu push seluruh kode aplikasi.
2. **Siapkan Supabase.** Buat proyek PostgreSQL dan simpan kata sandi database. Salin URL Transaction Pooler untuk aplikasi dan URL Direct untuk migrasi dari menu **Connect**; bila jaringan komputer tidak mendukung IPv6, gunakan URL **Session Pooler** untuk migrasi. Jangan gunakan `service_role` atau rahasia database di browser.
3. **Impor ke Vercel.** Pilih **Add New > Project**, impor repositori GitHub, dan gunakan perintah build bawaan (`npm run build`). Jangan menambahkan migrasi ke build aplikasi.
4. **Hubungkan Blob privat.** Pada proyek Vercel, buka **Storage**, buat atau hubungkan Blob store, lalu hubungkan integrasinya ke proyek agar `BLOB_READ_WRITE_TOKEN` tersedia. Bukti hanya dapat dibaca lewat route aplikasi yang memeriksa pemilik pesanan atau admin.
5. **Atur environment variable** pada Vercel untuk Production (dan Preview bila diperlukan):
   - `DATABASE_URL`: Supabase Transaction Pooler.
   - `DIRECT_URL`: Supabase Direct connection, atau Session Pooler port 5432 bila jaringan tidak dapat mencapai endpoint Direct.
   - `NEXTAUTH_SECRET`: rahasia acak kuat, sama pada semua instance deployment.
   - `NEXTAUTH_URL`: URL HTTPS produksi, misalnya `https://nama-proyek.vercel.app`.
   - `BLOB_READ_WRITE_TOKEN`: token store Blob yang terhubung.
   - `CRON_SECRET`: rahasia acak panjang untuk melindungi endpoint cron.
   - `MIDTRANS_ENVIRONMENT`: `sandbox` untuk pengujian atau `production` untuk transaksi nyata.
   - `MIDTRANS_SERVER_KEY`: Server Key dari dashboard Midtrans yang sesuai dengan environment. Simpan sebagai environment variable server privat; jangan gunakan Client Key sebagai pengganti.
   - `PAYMENT_BANK_NAME`, `PAYMENT_ACCOUNT_NUMBER`, `PAYMENT_ACCOUNT_HOLDER`: rekening tujuan transfer manual milik toko. Isi nilai nyata hanya pada konfigurasi Vercel yang privat; bila belum lengkap, pelanggan tidak dapat mengunggah bukti.
   - `SEED_PELANGGAN_PASSWORD`, `SEED_ADMIN_PASSWORD`, `SEED_PETUGAS_PASSWORD`, `SEED_PEMILIK_PASSWORD`: isi hanya bila seed dijalankan; jangan pakai kata sandi contoh.
6. **Konfigurasikan notifikasi Midtrans.** Pada dashboard sandbox/production yang sesuai, atur Payment Notification URL pada pengaturan konfigurasi pembayaran menjadi `https://<domain-aplikasi>/api/webhooks/midtrans`. Gunakan HTTPS publik; URL localhost tidak dapat menerima notifikasi Midtrans.
7. **Terapkan migrasi sebelum menerima trafik.** Dari komputer tepercaya, gunakan `DIRECT_URL` proyek tujuan dan jalankan:

   ```bash
   npm run db:deploy
   ```

   Perintah ini menjalankan `prisma migrate deploy`. Jangan menjalankan `prisma migrate dev` pada database produksi.
8. **Buat data awal dengan sengaja.** Bila akun dan data demo dibutuhkan, jalankan `npm run db:seed` dari lingkungan tepercaya yang terhubung ke database tujuan dan environment `SEED_*_PASSWORD` yang telah diisi. Setelah login, ganti kata sandi seed. Jangan jalankan seed pada database yang berisi data operasional nyata kecuali memang menghendaki akun/produk contoh.
9. **Deploy dan verifikasi.** Klik Deploy, pastikan build sukses, buka URL produksi, uji login sesuai peran, katalog, pesanan, pembayaran sandbox, webhook, dan akses laporan. `npm run build` menjalankan `prisma generate`; penerapan skema tetap dilakukan lebih dahulu pada langkah 7.
10. **Periksa Cron.** `vercel.json` menjadwalkan `/api/cron/batalkan-pesanan` sekali sehari pada pukul 03.00 UTC (10.00 WIB). Vercel Cron mengirim `Authorization: Bearer <CRON_SECRET>`; request tanpa token yang cocok ditolak. Jadwal harian sesuai batas paket Hobby. Pembatalan kedaluwarsa juga diperiksa ketika halaman/aksi terkait pesanan atau stok diakses.

Mulai dari Sandbox. Pindah ke `production` hanya setelah URL notifikasi dan alur transaksi teruji; gunakan Server Key production khusus pada konfigurasi production Vercel. Redirect browser Midtrans bukan bukti pembayaran: status hanya disahkan setelah server memverifikasi notifikasi dan status transaksi langsung ke Midtrans.

## Environment variable

| Variabel | Kegunaan |
|---|---|
| `DATABASE_URL` | Koneksi Supabase Transaction Pooler untuk aplikasi dan seed |
| `DIRECT_URL` | Koneksi Supabase langsung untuk migrasi |
| `NEXTAUTH_SECRET` | Penandatanganan sesi Auth.js |
| `NEXTAUTH_URL` | URL dasar aplikasi untuk Auth.js |
| `BLOB_READ_WRITE_TOKEN` | Penyimpanan bukti pembayaran di Vercel Blob privat |
| `CRON_SECRET` | Otorisasi endpoint pembatalan otomatis |
| `MIDTRANS_ENVIRONMENT` | Environment Snap Midtrans: `sandbox` atau `production` |
| `MIDTRANS_SERVER_KEY` | Server Key rahasia untuk membuat transaksi dan memverifikasi notifikasi |
| `PAYMENT_BANK_NAME` | Nama bank rekening transfer toko |
| `PAYMENT_ACCOUNT_NUMBER` | Nomor rekening transfer toko |
| `PAYMENT_ACCOUNT_HOLDER` | Nama pemilik rekening toko |
| `SEED_PELANGGAN_PASSWORD` | Kata sandi akun seed pelanggan |
| `SEED_ADMIN_PASSWORD` | Kata sandi akun seed admin |
| `SEED_PETUGAS_PASSWORD` | Kata sandi akun seed petugas |
| `SEED_PEMILIK_PASSWORD` | Kata sandi akun seed pemilik |

## Perintah pemeriksaan

```bash
npm run lint
npm run test
npm run build
npm run db:deploy
```

Database Supabase dan token Blob nyata diperlukan untuk memverifikasi migrasi, seed, serta alur data/unggah end-to-end. Tabel skenario uji manual terdapat pada [PENGUJIAN.md](./PENGUJIAN.md); petunjuk pemakaian menurut peran terdapat pada [PANDUAN_PENGGUNA.md](./PANDUAN_PENGGUNA.md).

## Catatan skema

Kolom tambahan dari rancangan awal: `pengguna.aktif` dan `produk.aktif` untuk menonaktifkan tanpa menghapus riwayat; `produk.gambar` untuk kebutuhan katalog; serta `pengguna.dibuat_pada` sebagai waktu pembuatan akun. PostgreSQL juga memiliki CHECK constraint agar `stok_fisik >= 0` dan `0 <= stok_dipesan <= stok_fisik`.
