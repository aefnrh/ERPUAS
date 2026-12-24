CREATE TABLE "ulasan" (
    "id_ulasan" TEXT NOT NULL,
    "id_pelanggan" TEXT NOT NULL,
    "id_produk" TEXT NOT NULL,
    "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
    "komentar" TEXT,
    "tanggal" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ulasan_pkey" PRIMARY KEY ("id_ulasan")
);
CREATE UNIQUE INDEX "ulasan_id_pelanggan_id_produk_key" ON "ulasan"("id_pelanggan", "id_produk");
CREATE INDEX "ulasan_id_produk_idx" ON "ulasan"("id_produk");
ALTER TABLE "ulasan" ENABLE ROW LEVEL SECURITY;
