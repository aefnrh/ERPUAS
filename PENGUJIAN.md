# Rencana Pengujian Tumbler Gluglu

## Petunjuk

Lakukan setiap skenario pada lingkungan uji dengan akun dan data terpisah dari produksi. Ganti `<ID>` dengan ID data yang dibuat selama pengujian. Setiap skenario memiliki kolom **Hasil aktual** dan **Status** yang sengaja dikosongkan untuk diisi setelah pengujian mandiri.

Untuk pengujian akses kontrol, ulangi percobaan dengan keempat akun: pelanggan, admin, petugas, dan pemilik. Halaman katalog/login/registrasi bersifat publik sesuai skenario; endpoint aksi tetap harus menolak peran yang tidak berwenang.

## Functional

| Kode | Langkah | Data uji | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| F-UC01 | Daftarkan pelanggan baru melalui formulir Daftar. | Nama, email baru, telepon, alamat, kata sandi valid. | Akun berperan pelanggan dan profil pelanggan tersimpan; diarahkan ke login. |  |  |
| F-UC02 | Login dengan kredensial valid untuk setiap peran; keluar dan login akun nonaktif. | Satu akun tiap peran dan satu akun nonaktif. | Login aktif berhasil, menu sesuai peran; akun nonaktif ditolak. |  |  |
| F-UC03 | Buka katalog tanpa login, cari nama, lalu filter ukuran dan warna. | Varian contoh dengan ukuran/warna berbeda. | Katalog publik menampilkan produk aktif; pencarian dan filter bekerja bersama. |  |  |
| F-UC04 | Tambah varian ke keranjang, ubah jumlah, lalu hapus item. | Varian tersedia; jumlah 1 kemudian 2. | Isi keranjang mengikuti perubahan dan penghapusan; stok belum dipesan. |  |  |
| F-UC04A | Tambahkan varian yang sama beberapa kali dan sesuaikan jumlah dari katalog/keranjang. | Keranjang sudah berisi varian; stok dan batas 100 unit diketahui. | Katalog menunjukkan jumlah yang sudah ada; total jumlah yang diminta tidak melewati stok tersedia atau 100 unit. |  |  |
| F-UC05 | Checkout keranjang berisi satu atau lebih varian. | Alamat kirim valid, stok mencukupi, harga aktif. | Pesanan dibuat, harga satuan disimpan, total benar, batas bayar 24 jam dan stok dipesan bertambah. |  |  |
| F-UC05A | Bandingkan harga, subtotal, dan total sebelum checkout dengan rincian pesanan. | Beberapa varian, jumlah lebih dari satu, dan nominal Rupiah bulat. | Subtotal memakai harga satuan tersimpan × jumlah; total tidak memasukkan ongkos kirim yang belum tersedia dalam simulasi. |  |  |
| F-UC06 | Unggah bukti pada detail pesanan sebelum batas bayar. | File JPG/PNG/PDF valid berukuran ≤2 MiB. | Bukti tersimpan privat di Blob dan status menjadi menunggu verifikasi. |  |  |
| F-UC06A | Bayar pesanan melalui Midtrans Snap sandbox. | Server Key sandbox, URL notifikasi publik, pesanan aktif dengan nominal bulat. | Pelanggan diarahkan ke Snap; status pesanan hanya menjadi diproses setelah webhook tervalidasi dan status API Midtrans menyatakan pembayaran berhasil. |  |  |
| F-UC07 | Buka riwayat dan detail pesanan saat status berubah hingga pengiriman diterima. | Pesanan milik akun pelanggan yang login. | Pelanggan melihat status pesanan dan status pengiriman terbaru miliknya. |  |  |
| F-UC08 | Tambah produk/varian, ubah data dan harga, lalu nonaktifkan produk. | Produk, ukuran, warna, harga valid. | Data tersimpan; produk nonaktif tidak muncul di katalog, riwayat tetap ada. |  |  |
| F-UC09 | Cari pelanggan dan ubah telepon serta alamat. | Pelanggan uji dan data kontak baru valid. | Kontak/alamat pelanggan tersimpan dan daftar menampilkan data baru. |  |  |
| F-UC10 | Cari pesanan lalu batalkan sebelum pengiriman. | Pesanan belum dikirim; uji juga satu pesanan dengan bukti menunggu dan satu dengan pembayaran sah. | Status menjadi dibatalkan dan reservasi stok dilepas satu kali; bukti menunggu ditolak dengan catatan pembatalan; pesanan dengan pembayaran sah tidak dapat dibatalkan karena pengembalian dana belum didukung. |  |  |
| F-UC11 | Admin membuka bukti, lalu sahkan satu pembayaran dan tolak pembayaran lain. | Dua pesanan menunggu verifikasi. | Sah mengubah pesanan ke diproses; ditolak mengembalikan ke menunggu pembayaran dengan tenggat baru 24 jam. |  |  |
| F-UC12 | Catat stok masuk lalu stok keluar manual. | Varian dengan stok tersedia; jumlah positif dan alasan. | Stok fisik berubah sesuai arah transaksi dan mutasi tercatat. |  |  |
| F-UC13 | Kirim pesanan diproses, lalu majukan status pengiriman dua tahap. | Pesanan diproses, kurir, nomor resi. | Stok fisik dan dipesan berkurang saat dikirim; status maju satu arah; pesanan selesai saat diterima. |  |  |
| F-UC14 | Pemilik mengubah rentang tanggal laporan dan memeriksa ringkasan/grafik. | Pembayaran sah dan tidak sah pada tanggal berbeda; stok contoh. | Pendapatan hanya menghitung pembayaran sah; laporan stok, pesanan, grafik dan tabel sesuai rentang WIB. |  |  |
| F-UC15 | Admin buat, ubah, nonaktifkan akun staf dan atur ulang kata sandi; semua peran mengganti kata sandi sendiri. | Akun admin/petugas/pemilik serta kata sandi valid. | Perubahan akun tersimpan; akun nonaktif tidak dapat login; kata sandi baru berlaku. |  |  |

## Integration

| Kode | Langkah | Data uji | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| I-UC01 | Daftar akun baru, lalu periksa tabel pengguna dan pelanggan. | Email yang belum digunakan. | Satu pengguna berperan pelanggan dan satu profil pelanggan terhubung tersimpan dalam satu transaksi. |  |  |
| I-UC02 | Login untuk setiap peran, akses dashboard masing-masing, kemudian nonaktifkan akun yang sedang login. | Empat akun dan sesi aktif. | Sesi memuat identitas; setiap request berikutnya menolak akun yang telah nonaktif. |  |  |
| I-UC03 | Nonaktifkan produk melalui admin, lalu muat ulang katalog publik. | Produk aktif dengan beberapa varian. | Produk nonaktif tidak dapat dibeli; produk/varian aktif lain tetap dapat dicari dan difilter. |  |  |
| I-UC04 | Ubah item keranjang, checkout, lalu periksa item keranjang dan stok varian. | Satu varian dengan jumlah 2. | Item keranjang dihapus hanya setelah pesanan berhasil; stok dipesan bertambah sesuai jumlah. |  |  |
| I-UC05 | Dua pelanggan checkout bersamaan untuk unit stok terakhir. | Varian stok tersedia 1; dua keranjang masing-masing jumlah 1. | Hanya satu transaksi membuat pesanan; tidak ada overselling atau pelanggaran CHECK stok. |  |  |
| I-UC06 | Unggah bukti lalu buka URL bukti sebagai pemilik pesanan, admin, dan pelanggan lain. | Bukti privat dan tiga sesi berbeda. | Blob privat dapat dibaca pemilik/admin saja; pelanggan lain ditolak tanpa URL Blob terbuka. |  |  |
| I-UC06A | Selesaikan transaksi sandbox dan kirim ulang notifikasi Midtrans yang sama. | Transaksi Snap uji dengan webhook settlement. | Signature dan nominal diperiksa; status API Midtrans menjadi sumber kebenaran; notifikasi duplikat idempotent dan tidak mengubah stok lebih dari sekali. |  |  |
| I-UC07 | Perbarui status pengiriman sebagai petugas, lalu muat halaman pesanan pelanggan. | Pesanan pelanggan dengan pengiriman aktif. | Status terbaru terlihat pada akun pemilik pesanan, tidak membocorkan pesanan pelanggan lain. |  |  |
| I-UC08 | Tambahkan varian melalui admin, lalu buka katalog dan keranjang. | Varian baru dengan harga valid dan stok awal nol. | Varian tampil sebagai produk aktif tetapi tidak dapat dipesan sampai tersedia stok. |  |  |
| I-UC09 | Ubah kontak pelanggan, lalu tampilkan daftar pesanan dan halaman gudang yang memuat alamat kirim. | Pelanggan yang sudah memiliki pesanan. | Profil kontak berubah; alamat kirim pada pesanan historis tetap merupakan snapshot pesanan. |  |  |
| I-UC10 | Admin membatalkan pesanan bersamaan dengan proses pengiriman. | Satu pesanan diproses tanpa pengiriman. | Penguncian transaksi memastikan hanya satu transisi menang; reservasi tidak terlepas dua kali dan pesanan terkirim tidak dibatalkan. Pesanan yang pembayarannya sudah sah harus ditolak untuk mencegah pembatalan tanpa refund. |  |  |
| I-UC11 | Verifikasi pembayaran bersamaan dengan pembatalan admin. | Pesanan menunggu verifikasi dan satu pembayaran menunggu. | Transaksi terkunci pada pesanan; jika pembatalan menang, bukti ditolak dan pesanan dibatalkan; jika verifikasi sah menang, pembatalan ditolak. Tidak ada pembayaran menunggu yang tertinggal. |  |  |
| I-UC12 | Catat stok masuk/keluar dan periksa daftar mutasi serta nilai stok. | Varian tersedia dan petugas aktif. | Stok dan catatan mutasi commit bersama; kegagalan salah satunya membatalkan transaksi. |  |  |
| I-UC13 | Mulai pengiriman untuk pesanan diproses dan tandai diterima. | Pesanan memiliki detail multi-varian. | Semua stok dan mutasi tercatat atomik; pengiriman unik per pesanan; pesanan selesai saat diterima. |  |  |
| I-UC14 | Ubah rentang laporan; bandingkan pendapatan dengan pembayaran terverifikasi di database uji. | Pembayaran sah/ditolak dengan waktu verifikasi berbeda. | Hanya pembayaran sah dalam rentang tanggal Jakarta dihitung; nilai persediaan dan stok tersedia konsisten. |  |  |
| I-UC15 | Nonaktifkan akun staf yang memiliki mutasi/pengiriman; periksa riwayat dan login. | Akun staf dengan riwayat operasional. | Riwayat dan relasi tetap utuh; akun nonaktif tidak dapat login; data tidak terhapus. |  |  |

## Validation

| Kode | Langkah | Data uji | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| V-UC01 | Daftar dengan email sudah terpakai dan data wajib yang tidak valid. | Email duplikat, alamat pendek, kata sandi di bawah 8 karakter. | Registrasi ditolak dengan pesan kesalahan; tidak ada akun parsial atau duplikat. |  |  |
| V-UC02 | Login dengan kata sandi salah, format email tidak valid, dan akun nonaktif. | Kredensial tidak cocok atau akun nonaktif. | Login ditolak tanpa membocorkan apakah kata sandi/hash cocok; akun tidak aktif tidak dapat masuk. |  |  |
| V-UC03 | Cari dengan teks panjang/karakter khusus dan filter ukuran/warna yang tidak dikenal. | Query >100 karakter dan nilai filter tidak valid. | Input dibatasi/diabaikan dengan aman; halaman tetap berfungsi dan hanya menampilkan data cocok. |  |  |
| V-UC04 | Ubah jumlah keranjang ke 0, angka negatif, pecahan, dan >100. | `0`, `-1`, `1.5`, `101`. | Semua jumlah tidak valid ditolak server; kuantitas tersimpan tidak berubah. |  |  |
| V-UC04A | Tambahkan varian ke keranjang berulang kali sampai melewati stok/batas 100. | Stok tersedia terbatas dan keranjang sudah memiliki jumlah. | Server menolak penambahan yang melewati stok atau batas; jumlah tersimpan tidak berubah. |  |  |
| V-UC05 | Checkout jumlah negatif/lebih dari batas atau varian dengan stok tidak mencukupi. | Jumlah `-1`, `100001`, atau stok tersedia lebih kecil dari pesanan. | Validasi menolak checkout; stok tidak berubah dan tidak tercipta pesanan parsial. |  |  |
| V-UC06 | Unggah file >2 MiB, tipe selain JPG/PNG/PDF, ekstensi palsu, atau setelah tenggat. | File 2 MiB + 1 byte; MIME/isi tidak cocok; pesanan kedaluwarsa. | Bukti ditolak; pesanan kedaluwarsa tidak berubah menjadi menunggu verifikasi; reservasi hanya dilepas satu kali. |  |  |
| V-UC06A | Kirim webhook dengan signature salah, payload invalid/terlalu besar, nominal berbeda, atau Server Key tidak tersedia. | Notifikasi Midtrans palsu dan transaksi sandbox valid. | Signature salah ditolak; payload tidak valid ditolak; nominal berbeda tidak pernah memproses pesanan; kegagalan verifikasi status meminta Midtrans mencoba ulang. |  |  |
| V-UC07 | Minta detail pesanan dengan ID tidak valid, tidak ditemukan, atau milik pelanggan lain. | UUID rusak/asing dan ID milik akun lain. | Tidak ada kebocoran data; pengguna menerima halaman tidak ditemukan/akses yang sesuai. |  |  |
| V-UC08 | Simpan produk/varian dengan harga nol/negatif, nama kosong, atau ukuran/warna duplikat. | Harga `0`/`-1`, nama kosong, kombinasi varian sama. | Validasi/constraint menolak perubahan; data yang sudah tersimpan tetap konsisten. |  |  |
| V-UC09 | Ubah kontak dengan telepon terlalu pendek atau alamat kosong/pendek. | Telepon `123`, alamat kosong. | Perubahan ditolak server dan data pelanggan lama tetap utuh. |  |  |
| V-UC10 | Batalkan pesanan yang telah dikirim/selesai/dibatalkan, sudah dibayar, atau ID invalid. | Pesanan dengan status terminal, memiliki pengiriman, pembayaran sah, atau UUID rusak. | Pembatalan ditolak; stok fisik/reservasi dan riwayat pembayaran tidak berubah. |  |  |
| V-UC11 | Verifikasi pembayaran yang sudah diproses atau memakai keputusan selain sah/ditolak. | ID pembayaran lama dan keputusan manipulasi form. | Keputusan kedua ditolak; riwayat verifikasi pertama tidak berubah. |  |  |
| V-UC12 | Masukkan jumlah stok nol, negatif, pecahan, atau pengeluaran lebih besar dari stok tersedia. | `0`, `-2`, `1.5`, stok tersedia 2 dan keluar 3. | Validasi menolak jumlah tidak valid/stok kurang; stok dan mutasi tidak berubah. |  |  |
| V-UC13 | Mulai kirim pesanan belum diproses; lompat dari dikirim langsung ke diterima atau mundurkan status. | Pesanan menunggu pembayaran; permintaan status tidak berurutan. | Transisi tidak valid ditolak; status pengiriman/pesanan dan stok tetap utuh. |  |  |
| V-UC14 | Isi tanggal tidak valid, tanggal akhir sebelum awal, atau rentang lebih dari 366 hari. | String tanggal rusak, rentang terbalik, rentang >366 hari. | Laporan membatasi atau mengganti rentang dengan pesan jelas; query tetap terbatas dan aman. |  |  |
| V-UC15 | Buat staf tanpa kata sandi, pakai kata sandi pendek/email invalid, atau nonaktifkan akun admin sendiri. | Kata sandi kosong/7 karakter, email invalid, toggle akun sendiri. | Perubahan ditolak; akun admin aktif tetap dapat mengelola sistem. |  |  |

## Access control

Ulangi setiap baris dengan sesi setiap peran. Halaman publik tetap bisa dibuka tanpa login; seluruh aksi harus memeriksa peran di server.

| Kode | Langkah | Data uji | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| A-UC01 | Tanpa login buka registrasi; coba manipulasi form agar mengirim peran admin/pemilik. | Form registrasi dengan field peran tambahan yang dipalsukan. | Registrasi publik hanya menghasilkan pelanggan; peran tambahan diabaikan. |  |  |
| A-UC02 | Uji navigasi dan route dashboard menggunakan pelanggan, admin, petugas, pemilik. | Satu sesi valid per peran. | Tiap sesi hanya mendapat menu yang sesuai; pengguna tanpa sesi diminta login. |  |  |
| A-UC03 | Buka katalog tanpa login; coba panggil aksi admin simpan produk sebagai pelanggan/petugas/pemilik. | URL katalog publik dan request aksi produk. | Katalog boleh diakses publik; aksi perubahan produk hanya admin. |  |  |
| A-UC04 | Sebagai admin/petugas/pemilik coba buka keranjang pelanggan dan kirim aksi perubahan keranjang. | Sesi non-pelanggan dan ID varian valid. | Aksi keranjang menolak peran non-pelanggan; pelanggan hanya mengubah keranjang miliknya. |  |  |
| A-UC05 | Sebagai admin/petugas/pemilik panggil aksi checkout pelanggan; sebagai pelanggan coba checkout akun lain. | ID/keranjang valid milik akun berbeda. | Checkout hanya diizinkan untuk pelanggan yang login dan menggunakan keranjang sendiri. |  |  |
| A-UC06 | Coba unggah bukti sebagai peran staf dan coba membuka bukti pelanggan lain. | ID pesanan serta bukti valid. | Upload hanya pelanggan pemilik; pembacaan bukti hanya pemilik pesanan atau admin. |  |  |
| A-UC07 | Sebagai pelanggan ganti ID pesanan ke milik pelanggan lain; sebagai staf akses riwayat pelanggan. | Dua akun pelanggan dan pesanan masing-masing. | Pelanggan hanya melihat pesanan sendiri; halaman riwayat tetap mensyaratkan sesi pelanggan. |  |  |
| A-UC08 | Sebagai pelanggan, petugas, dan pemilik kirim aksi tambah/ubah/nonaktifkan produk. | Aksi produk dengan data valid. | Semua aksi ditolak; hanya admin dapat mengelola produk dan varian. |  |  |
| A-UC09 | Sebagai pelanggan, petugas, dan pemilik kirim aksi ubah profil pelanggan. | ID pelanggan dan data kontak valid. | Semua aksi ditolak; perubahan kontak pelanggan hanya admin. |  |  |
| A-UC10 | Sebagai pelanggan/petugas/pemilik buka daftar pesanan admin dan panggil aksi pembatalan. | ID pesanan aktif. | Route dan aksi pembatalan hanya admin; pesanan pelanggan hanya dapat dilihat pemiliknya. |  |  |
| A-UC11 | Sebagai pelanggan/petugas/pemilik buka verifikasi dan kirim keputusan pembayaran. | ID pembayaran menunggu. | Route dan aksi verifikasi hanya admin; tidak ada perubahan pembayaran dari peran lain. |  |  |
| A-UC12 | Sebagai pelanggan/admin/pemilik buka gudang dan kirim aksi stok. | ID varian dan jumlah valid. | Route dan perubahan stok hanya petugas; daftar mutasi administrasi hanya admin. |  |  |
| A-UC13 | Sebagai pelanggan/admin/pemilik buka pengiriman dan kirim perubahan status. | ID pesanan/pengiriman valid. | Mulai/ubah status pengiriman hanya petugas; aksi peran lain ditolak server. |  |  |
| A-UC14 | Sebagai pelanggan/admin/petugas buka laporan pemilik. | Sesi masing-masing peran non-pemilik. | Laporan hanya dapat dibuka pemilik; parameter URL tidak melewati pemeriksaan peran. |  |  |
| A-UC15 | Sebagai pelanggan/petugas/pemilik akses kelola staf; sebagai admin coba menonaktifkan diri sendiri. | Sesi tiap peran dan akun admin aktif. | Hanya admin mengelola akun staf; admin tidak dapat menonaktifkan akunnya sendiri. |  |  |

## User Acceptance Test (UAT)

| Kode | Langkah | Data uji | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| U-UC01 | Minta pengguna baru membuat akun dari formulir tanpa bantuan teknis. | Email dan profil pelanggan nyata untuk lingkungan UAT. | Pendaftaran mudah dipahami, memberi konfirmasi, dan akun dapat digunakan untuk login. |  |  |
| U-UC02 | Minta perwakilan tiap peran login dan menemukan menu kerja hariannya. | Empat akun uji dengan kredensial terpisah. | Menu berbahasa Indonesia jelas dan sesuai tanggung jawab peran. |  |  |
| U-UC03 | Minta pelanggan mencari tumbler dengan kombinasi kata dan filter. | Nama, ukuran, warna produk contoh. | Pelanggan dapat menemukan varian yang dicari tanpa bantuan admin. |  |  |
| U-UC04 | Minta pelanggan menyiapkan beberapa item dan menyesuaikan keranjang di ponsel. | Keranjang berisi dua varian. | Ringkasan, jumlah, harga Rupiah, dan hapus item mudah dipahami pada layar kecil. |  |  |
| U-UC05 | Minta pelanggan menyelesaikan checkout dan memastikan total/alamat. | Keranjang berstok cukup dan alamat pengiriman. | Ringkasan pesanan akurat dan tenggat pembayaran terlihat. |  |  |
| U-UC05A | Pastikan halaman pembayaran menunjukkan rekening tujuan dan rincian biaya. | Rekening toko dikonfigurasi; ongkos kirim belum dihitung pada simulasi. | Nominal transfer sama dengan total pesanan; pelanggan memahami ongkir belum termasuk dan tidak diarahkan ke rekening contoh. |  |  |
| U-UC06 | Minta pelanggan mengunggah bukti transfer lalu melihat konfirmasi. | Bukti transfer uji yang sah. | Instruksi format/batas ukuran jelas; status menunggu verifikasi mudah ditemukan. |  |  |
| U-UC06A | Minta pelanggan menyelesaikan pembayaran melalui Midtrans sandbox lalu kembali ke pesanan. | Pesanan uji dan metode pembayaran sandbox. | Tombol menampilkan nominal yang tepat; halaman menjelaskan status menunggu konfirmasi server dan riwayat pembayaran mudah dipahami. |  |  |
| U-UC07 | Minta pelanggan memeriksa riwayat serta status pengiriman. | Pesanan pada status pembayaran/pengiriman berbeda. | Riwayat mudah dipahami tanpa perlu menghubungi admin untuk status. |  |  |
| U-UC08 | Minta admin membuat dan menonaktifkan produk contoh. | Data produk/varian dan harga. | Admin dapat memperbarui katalog dengan percaya diri dan memahami efek nonaktif. |  |  |
| U-UC09 | Minta admin mencari pelanggan dan memperbaiki alamat. | Pelanggan dengan alamat perlu diperbarui. | Admin dapat menemukan pelanggan dan menyimpan kontak tanpa mengubah pesanan historis. |  |  |
| U-UC10 | Minta admin meninjau lalu membatalkan pesanan yang belum dikirim dan belum dibayar. | Pesanan uji tanpa pembayaran sah; sertakan bukti yang masih menunggu. | Status pembatalan, penolakan bukti yang menunggu, dan pelepasan stok jelas bagi admin; pembayaran sah tidak dapat dibatalkan tanpa proses refund. |  |  |
| U-UC11 | Minta admin memeriksa bukti dan menyetujui/menolak dua pembayaran uji. | Bukti transfer sah dan bukti yang perlu ditolak. | Bukti terbaca aman; catatan keputusan dan status berikutnya jelas. |  |  |
| U-UC12 | Minta petugas melakukan stok masuk dan stok keluar manual. | Varian persediaan dengan alasan mutasi. | Petugas memahami beda stok fisik, dipesan, dan tersedia; peringatan minimum terlihat. |  |  |
| U-UC13 | Minta petugas memproses pengiriman sampai diterima. | Pesanan diproses, nama kurir, nomor resi. | Tahapan satu arah mudah diikuti dan perubahan stok dijelaskan pada saat kirim. |  |  |
| U-UC14 | Minta pemilik memilih periode dan membaca laporan. | Rentang tanggal dengan transaksi sah dan stok. | Angka Rupiah, periode WIB, grafik, dan tabel mudah dipahami untuk keputusan usaha. |  |  |
| U-UC15 | Minta admin mengatur akun staf dan minta staf mengganti kata sandi. | Akun uji seluruh peran. | Admin mengelola akses dengan aman; pengguna dapat memperbarui kata sandi dengan petunjuk jelas. |  |  |

## Pemeriksaan operasional

| Kode | Langkah | Data uji | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| O-CRON | Panggil `GET /api/cron/batalkan-pesanan` tanpa token, dengan token salah, lalu dengan `Authorization: Bearer <CRON_SECRET>`. | Pesanan menunggu pembayaran yang telah melewati tenggat; secret uji. | Request tanpa/salah token mendapat 401; token benar membatalkan pesanan kedaluwarsa dan melepas reservasi tepat satu kali. |  |  |
| O-MIDTRANS | Selesaikan satu transaksi sandbox dan periksa callback pada `/api/webhooks/midtrans`; uji pula pembatalan admin untuk transaksi Snap yang masih pending. | Server Key dan dashboard sandbox; webhook HTTPS publik. | Notifikasi terverifikasi; transaksi pending dibatalkan di Midtrans sebelum pesanan dibatalkan lokal; pembayaran settlement tidak dapat ditandai berhasil dari redirect browser. |  |  |
| O-STOK | Jalankan pemeriksaan database untuk seluruh varian sebelum dan setelah transaksi checkout, pembatalan, pengiriman, dan stok manual. | Database Supabase uji. | CHECK `stok_fisik >= 0` dan `0 <= stok_dipesan <= stok_fisik` selalu terpenuhi; setiap perubahan fisik memiliki mutasi. |  |  |
