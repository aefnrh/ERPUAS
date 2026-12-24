# Panduan Pengguna Tumbler Gluglu

## Mulai menggunakan aplikasi

1. Buka URL aplikasi, pilih **Daftar**, lalu buat akun pelanggan. Pendaftaran publik selalu membuat peran pelanggan.
2. Masuk dengan email dan kata sandi. Menu dan halaman operasional menyesuaikan peran akun.
3. Semua pengguna yang masuk dapat membuka **Kata sandi** untuk mengganti kata sandi dengan memasukkan kata sandi saat ini.
4. Gunakan **Keluar** setelah selesai, terutama pada komputer bersama.

Akun contoh dibuat hanya setelah seed dijalankan. Emailnya `pelanggan@tumblergluglu.local`, `admin@tumblergluglu.local`, `petugas@tumblergluglu.local`, dan `pemilik@tumblergluglu.local`; kata sandi ditetapkan melalui variabel `SEED_*_PASSWORD`, bukan nilai bawaan aplikasi.

## Pelanggan

1. Buka **Katalog**. Pencarian menerima nama produk, warna, atau ukuran; filter ukuran dan warna dapat digunakan bersama pencarian.
2. Pilih varian dan jumlah untuk memasukkannya ke keranjang. Menambahkan barang ke keranjang belum memesan stok.
3. Di **Keranjang**, ubah jumlah atau hapus item. Masukkan/periksa alamat kirim lalu pilih buat pesanan.
4. Sistem memeriksa ketersediaan kembali secara transaksional. Jika stok kurang, pesanan tidak dibuat dan keranjang tetap tersedia untuk disesuaikan.
5. Buka **Pesanan saya** untuk melihat nomor pesanan, detail, total, status, dan batas bayar. Stok dipesan selama pesanan menunggu pembayaran.
6. Untuk pesanan yang menunggu pembayaran, pilih Midtrans bila tersedia untuk membayar melalui halaman aman Midtrans, atau transfer ke rekening toko lalu unggah bukti JPG, PNG, atau PDF maksimal 2 MiB. Pembayaran online membutuhkan konfirmasi server; kembali dari halaman Midtrans saja belum berarti pembayaran disahkan. Transfer manual hanya tersedia jika rekening toko dikonfigurasi, dan metode pembayaran aktif untuk satu pesanan tidak dapat ditukar sebelum selesai atau ditolak.
7. Admin yang menolak bukti akan menyimpan catatan dan memberi batas pembayaran baru 24 jam; unggah bukti baru dari detail pesanan. Riwayat bukti lama tetap tersimpan.
8. Pantau status pengiriman pada daftar/detail pesanan sampai diterima.

Pesanan yang melewati batas bayar otomatis dibatalkan dan reservasi stok dilepas. Proses ini berjalan ketika data pesanan/stok dibuka dan melalui cron harian.

## Admin

1. Buka **Operasional** untuk melihat ringkasan pesanan, pembayaran menunggu tinjauan, produk aktif, pendapatan sah, dan peringatan stok minimum.
2. **Produk & varian**: tambah produk beserta varian awal, ubah nama/deskripsi, harga, ukuran, warna, dan stok minimum, tambah varian, atau nonaktifkan/aktifkan kembali produk. Produk nonaktif tidak dijual di katalog.
3. **Pelanggan**: cari berdasarkan nama, email, telepon, atau alamat, kemudian perbarui nomor telepon dan alamat.
4. **Pesanan**: cari/filter daftar, tinjau isi pesanan, dan batalkan pesanan yang belum dikirim dan belum memiliki pembayaran sah. Bukti yang masih menunggu akan ditolak dengan catatan pembatalan; pesanan yang sudah dibayar tidak dapat dibatalkan dari aplikasi karena pengembalian dana belum didukung. Pembatalan melepas jumlah stok yang dipesan.
5. **Pembayaran**: riwayat pembayaran manual dan Midtrans tampil di sini. Buka bukti transfer secara privat, periksa jumlah dan informasi pesanan, lalu sahkan atau tolak pembayaran manual. Pembayaran Midtrans diperbarui otomatis setelah notifikasi diverifikasi server dan tidak dapat disahkan manual. Tambahkan catatan/tindak lanjuti transaksi yang memerlukan pemeriksaan. Bukti transfer hanya dapat dibuka pemilik pesanan dan admin.
6. **Akun staf**: buat atau ubah akun admin, petugas, dan pemilik; atur ulang kata sandi atau nonaktifkan akun. Admin tidak dapat menonaktifkan akunnya sendiri. Akun nonaktif tidak dapat login.
7. **Mutasi stok**: cari/filter catatan perubahan stok fisik untuk audit. Perubahan stok dilakukan petugas melalui halaman gudang.

## Petugas gudang dan pengiriman

1. Di **Gudang**, cari/filter varian, lihat stok fisik, stok dipesan, stok tersedia (`fisik - dipesan`), dan peringatan saat stok tersedia kurang dari atau sama dengan stok minimum.
2. Catat **Stok masuk** untuk menambah stok fisik atau **Stok keluar manual** untuk mengurangi stok tersedia. Isi jumlah positif dan alasan. Pengeluaran yang melebihi stok tersedia ditolak.
3. Buka **Pengiriman** dan cari pesanan berstatus diproses. Isi nama kurir dan nomor resi lalu pilih **Kirim pesanan**. Stok fisik dan stok dipesan berkurang bersamaan dan mutasi pengiriman tercatat.
4. Ubah status hanya ke tahap berikutnya: dikirim → dalam perjalanan → diterima. Pesanan menjadi selesai ketika pengiriman ditandai diterima.

## Pemilik

1. Buka **Laporan** untuk melihat pendapatan sah, jumlah pesanan yang dibuat, stok tersedia, nilai persediaan fisik, dan daftar varian yang perlu diperiksa.
2. Atur tanggal mulai dan akhir. Tanggal menggunakan zona waktu Asia/Jakarta; pendapatan dihitung hanya dari pembayaran berstatus sah berdasarkan waktu verifikasi.
3. Grafik pendapatan per hari dilengkapi tabel data agar nilai tetap dapat dibaca tanpa mengandalkan grafik.

## Jika terjadi kendala

- Pesan akses ditolak berarti peran akun tidak memiliki hak ke halaman tersebut; hubungi admin untuk memeriksa peran.
- Kegagalan unggah dapat disebabkan format/ukuran file, batas bayar, atau Blob store/token yang belum dikonfigurasi.
- Bila pembayaran Midtrans berhasil tetapi pesanan telah dibatalkan/kedaluwarsa, catatan pembayaran akan meminta admin memeriksa transaksi sebelum memproses pesanan; refund belum didukung aplikasi.
- Jika stok tampak berubah, muat ulang halaman; stok tersedia dihitung dari stok fisik dikurangi reservasi pesanan yang masih aktif.
- Hubungi admin bila akun dinonaktifkan atau lupa kata sandi; admin dapat mengatur ulang kata sandi akun staf. Admin tidak dapat mengganti kata sandi pelanggan dari menu akun staf.
