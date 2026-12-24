-- CreateEnum
CREATE TYPE "MetodePembayaran" AS ENUM ('transfer_manual', 'midtrans');

-- AlterTable
ALTER TABLE "pembayaran"
  ALTER COLUMN "bukti_bayar" DROP NOT NULL,
  ADD COLUMN "metode_pembayaran" "MetodePembayaran" NOT NULL DEFAULT 'transfer_manual',
  ADD COLUMN "midtrans_order_id" VARCHAR(50),
  ADD COLUMN "midtrans_transaction_id" VARCHAR(100),
  ADD COLUMN "midtrans_status" VARCHAR(50),
  ADD COLUMN "midtrans_payment_type" VARCHAR(50),
  ADD COLUMN "midtrans_redirect_url" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "pembayaran_midtrans_order_id_key" ON "pembayaran"("midtrans_order_id");

-- CreateIndex
CREATE INDEX "pembayaran_id_pesanan_metode_pembayaran_status_bayar_idx"
ON "pembayaran"("id_pesanan", "metode_pembayaran", "status_bayar");
