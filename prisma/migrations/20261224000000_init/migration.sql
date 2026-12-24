-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('pelanggan', 'admin', 'petugas', 'pemilik');

-- CreateEnum
CREATE TYPE "StatusPesanan" AS ENUM ('menunggu_pembayaran', 'menunggu_verifikasi', 'diproses', 'selesai', 'dibatalkan');

-- CreateEnum
CREATE TYPE "StatusBayar" AS ENUM ('menunggu', 'sah', 'ditolak');

-- CreateEnum
CREATE TYPE "StatusKirim" AS ENUM ('dikirim', 'dalam_perjalanan', 'diterima');

-- CreateEnum
CREATE TYPE "JenisMutasi" AS ENUM ('stok_masuk', 'stok_keluar_manual', 'pengiriman');

-- CreateTable
CREATE TABLE "pengguna" (
    "id_pengguna" UUID NOT NULL,
    "nama" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "kata_sandi_hash" VARCHAR(255) NOT NULL,
    "peran" "Peran" NOT NULL DEFAULT 'pelanggan',
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id_pengguna")
);

-- CreateTable
CREATE TABLE "pelanggan" (
    "id_pelanggan" UUID NOT NULL,
    "id_pengguna" UUID NOT NULL,
    "no_telepon" VARCHAR(30) NOT NULL,
    "alamat" TEXT NOT NULL,

    CONSTRAINT "pelanggan_pkey" PRIMARY KEY ("id_pelanggan")
);

-- CreateTable
CREATE TABLE "produk" (
    "id_produk" UUID NOT NULL,
    "nama_produk" VARCHAR(160) NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "gambar" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "produk_pkey" PRIMARY KEY ("id_produk")
);

-- CreateTable
CREATE TABLE "varian_produk" (
    "id_varian" UUID NOT NULL,
    "id_produk" UUID NOT NULL,
    "ukuran" VARCHAR(40) NOT NULL,
    "warna" VARCHAR(60) NOT NULL,
    "harga" DECIMAL(12,2) NOT NULL,
    "stok_fisik" INTEGER NOT NULL DEFAULT 0,
    "stok_dipesan" INTEGER NOT NULL DEFAULT 0,
    "stok_minimum" INTEGER NOT NULL DEFAULT 5,

    CONSTRAINT "varian_produk_pkey" PRIMARY KEY ("id_varian")
);

-- CreateTable
CREATE TABLE "item_keranjang" (
    "id_pelanggan" UUID NOT NULL,
    "id_varian" UUID NOT NULL,
    "jumlah" INTEGER NOT NULL,

    CONSTRAINT "item_keranjang_pkey" PRIMARY KEY ("id_pelanggan","id_varian")
);

-- CreateTable
CREATE TABLE "pesanan" (
    "id_pesanan" UUID NOT NULL,
    "id_pelanggan" UUID NOT NULL,
    "tanggal_pesan" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status_pesanan" "StatusPesanan" NOT NULL DEFAULT 'menunggu_pembayaran',
    "alamat_kirim" TEXT NOT NULL,
    "batas_bayar" TIMESTAMPTZ(3) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "pesanan_pkey" PRIMARY KEY ("id_pesanan")
);

-- CreateTable
CREATE TABLE "detail_pesanan" (
    "id_pesanan" UUID NOT NULL,
    "id_varian" UUID NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga_satuan" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "detail_pesanan_pkey" PRIMARY KEY ("id_pesanan","id_varian")
);

-- CreateTable
CREATE TABLE "pembayaran" (
    "id_pembayaran" UUID NOT NULL,
    "id_pesanan" UUID NOT NULL,
    "id_verifikator" UUID,
    "jumlah_bayar" DECIMAL(12,2) NOT NULL,
    "bukti_bayar" TEXT NOT NULL,
    "status_bayar" "StatusBayar" NOT NULL DEFAULT 'menunggu',
    "tanggal_bayar" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tanggal_verifikasi" TIMESTAMPTZ(3),
    "catatan" TEXT,

    CONSTRAINT "pembayaran_pkey" PRIMARY KEY ("id_pembayaran")
);

-- CreateTable
CREATE TABLE "pengiriman" (
    "id_pengiriman" UUID NOT NULL,
    "id_pesanan" UUID NOT NULL,
    "id_petugas" UUID NOT NULL,
    "kurir" VARCHAR(100) NOT NULL,
    "no_resi" VARCHAR(100) NOT NULL,
    "status_kirim" "StatusKirim" NOT NULL DEFAULT 'dikirim',
    "tanggal_kirim" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tanggal_diterima" TIMESTAMPTZ(3),

    CONSTRAINT "pengiriman_pkey" PRIMARY KEY ("id_pengiriman")
);

-- CreateTable
CREATE TABLE "mutasi_stok" (
    "id_mutasi" UUID NOT NULL,
    "id_varian" UUID NOT NULL,
    "id_pengguna" UUID NOT NULL,
    "id_pesanan" UUID,
    "jenis" "JenisMutasi" NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "keterangan" TEXT NOT NULL,

    CONSTRAINT "mutasi_stok_pkey" PRIMARY KEY ("id_mutasi")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_email_key" ON "pengguna"("email");

-- CreateIndex
CREATE UNIQUE INDEX "pelanggan_id_pengguna_key" ON "pelanggan"("id_pengguna");

-- CreateIndex
CREATE UNIQUE INDEX "varian_produk_id_produk_ukuran_warna_key" ON "varian_produk"("id_produk", "ukuran", "warna");

-- CreateIndex
CREATE UNIQUE INDEX "pengiriman_id_pesanan_key" ON "pengiriman"("id_pesanan");

-- AddForeignKey
ALTER TABLE "pelanggan" ADD CONSTRAINT "pelanggan_id_pengguna_fkey" FOREIGN KEY ("id_pengguna") REFERENCES "pengguna"("id_pengguna") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "varian_produk" ADD CONSTRAINT "varian_produk_id_produk_fkey" FOREIGN KEY ("id_produk") REFERENCES "produk"("id_produk") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_keranjang" ADD CONSTRAINT "item_keranjang_id_pelanggan_fkey" FOREIGN KEY ("id_pelanggan") REFERENCES "pelanggan"("id_pelanggan") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_keranjang" ADD CONSTRAINT "item_keranjang_id_varian_fkey" FOREIGN KEY ("id_varian") REFERENCES "varian_produk"("id_varian") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan" ADD CONSTRAINT "pesanan_id_pelanggan_fkey" FOREIGN KEY ("id_pelanggan") REFERENCES "pelanggan"("id_pelanggan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detail_pesanan" ADD CONSTRAINT "detail_pesanan_id_pesanan_fkey" FOREIGN KEY ("id_pesanan") REFERENCES "pesanan"("id_pesanan") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detail_pesanan" ADD CONSTRAINT "detail_pesanan_id_varian_fkey" FOREIGN KEY ("id_varian") REFERENCES "varian_produk"("id_varian") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_id_pesanan_fkey" FOREIGN KEY ("id_pesanan") REFERENCES "pesanan"("id_pesanan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_id_verifikator_fkey" FOREIGN KEY ("id_verifikator") REFERENCES "pengguna"("id_pengguna") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengiriman" ADD CONSTRAINT "pengiriman_id_pesanan_fkey" FOREIGN KEY ("id_pesanan") REFERENCES "pesanan"("id_pesanan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengiriman" ADD CONSTRAINT "pengiriman_id_petugas_fkey" FOREIGN KEY ("id_petugas") REFERENCES "pengguna"("id_pengguna") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mutasi_stok" ADD CONSTRAINT "mutasi_stok_id_varian_fkey" FOREIGN KEY ("id_varian") REFERENCES "varian_produk"("id_varian") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mutasi_stok" ADD CONSTRAINT "mutasi_stok_id_pengguna_fkey" FOREIGN KEY ("id_pengguna") REFERENCES "pengguna"("id_pengguna") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mutasi_stok" ADD CONSTRAINT "mutasi_stok_id_pesanan_fkey" FOREIGN KEY ("id_pesanan") REFERENCES "pesanan"("id_pesanan") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "varian_produk"
  ADD CONSTRAINT "varian_produk_stok_fisik_nonnegatif_check" CHECK ("stok_fisik" >= 0),
  ADD CONSTRAINT "varian_produk_stok_dipesan_valid_check" CHECK ("stok_dipesan" >= 0 AND "stok_dipesan" <= "stok_fisik"),
  ADD CONSTRAINT "varian_produk_stok_minimum_nonnegatif_check" CHECK ("stok_minimum" >= 0),
  ADD CONSTRAINT "varian_produk_harga_positif_check" CHECK ("harga" > 0);

ALTER TABLE "item_keranjang"
  ADD CONSTRAINT "item_keranjang_jumlah_positif_check" CHECK ("jumlah" > 0);

ALTER TABLE "detail_pesanan"
  ADD CONSTRAINT "detail_pesanan_jumlah_positif_check" CHECK ("jumlah" > 0),
  ADD CONSTRAINT "detail_pesanan_harga_satuan_positif_check" CHECK ("harga_satuan" > 0);

ALTER TABLE "pesanan"
  ADD CONSTRAINT "pesanan_total_positif_check" CHECK ("total" > 0);

ALTER TABLE "pembayaran"
  ADD CONSTRAINT "pembayaran_jumlah_bayar_positif_check" CHECK ("jumlah_bayar" > 0);

ALTER TABLE "mutasi_stok"
  ADD CONSTRAINT "mutasi_stok_jumlah_positif_check" CHECK ("jumlah" > 0);
