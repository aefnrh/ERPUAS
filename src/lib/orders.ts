import { StatusPesanan } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

class DomainError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export { DomainError };

export async function batalkanPesananKedaluwarsa() {
  const sekarang = new Date();
  // Buka transaksi hanya jika memang ada pesanan kedaluwarsa.
  const ada = await prisma.pesanan.findFirst({
    where: { status_pesanan: StatusPesanan.menunggu_pembayaran, batas_bayar: { lte: sekarang } },
    select: { id_pesanan: true },
  });
  if (!ada) return 0;
  return prisma.$transaction(async (tx) => {
    let jumlahDibatalkan = 0;
    const kedaluwarsa = await tx.pesanan.findMany({
      where: {
        status_pesanan: StatusPesanan.menunggu_pembayaran,
        batas_bayar: { lte: sekarang },
      },
      orderBy: { id_pesanan: "asc" },
      include: { detail_pesanan: { orderBy: { id_varian: "asc" } } },
    });

    for (const pesanan of kedaluwarsa) {
      const terkunci = await kunciPesanan(tx, pesanan.id_pesanan);
      if (!terkunci) continue;
      const diubah = await tx.pesanan.updateMany({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_pesanan: StatusPesanan.menunggu_pembayaran,
          batas_bayar: { lte: sekarang },
        },
        data: { status_pesanan: StatusPesanan.dibatalkan },
      });
      if (diubah.count === 0) continue;
      jumlahDibatalkan += 1;

      for (const item of pesanan.detail_pesanan) {
        const dilepas = await tx.varian_produk.updateMany({
          where: {
            id_varian: item.id_varian,
            stok_dipesan: { gte: item.jumlah },
          },
          data: { stok_dipesan: { decrement: item.jumlah } },
        });
        if (dilepas.count !== 1) {
          throw new Error(`Reservasi stok pesanan ${pesanan.id_pesanan} tidak konsisten.`);
        }
      }
    }
    return jumlahDibatalkan;
  });
}

export async function lepasReservasiPesanan(
  tx: Prisma.TransactionClient,
  id_pesanan: string,
) {
  const detail = await tx.detail_pesanan.findMany({
    where: { id_pesanan },
    orderBy: { id_varian: "asc" },
  });
  for (const item of detail) {
    const hasil = await tx.varian_produk.updateMany({
      where: {
        id_varian: item.id_varian,
        stok_dipesan: { gte: item.jumlah },
      },
      data: { stok_dipesan: { decrement: item.jumlah } },
    });
    if (hasil.count !== 1) {
      throw new Error(`Reservasi stok varian ${item.id_varian} tidak konsisten.`);
    }
  }
}

export async function kunciPesanan(
  tx: Prisma.TransactionClient,
  id_pesanan: string,
) {
  const ditemukan = await tx.$queryRaw<{ id_pesanan: string }[]>(
    Prisma.sql`SELECT "id_pesanan" FROM "pesanan"
      WHERE "id_pesanan" = ${id_pesanan}::uuid
      FOR UPDATE`,
  );
  return ditemukan.length === 1;
}

export async function pesanStokTersedia(
  tx: Prisma.TransactionClient,
  id_varian: string,
  jumlah: number,
) {
  const hasil = await tx.$queryRaw<{ id_varian: string }[]>(
    Prisma.sql`UPDATE "varian_produk"
      SET "stok_dipesan" = "stok_dipesan" + ${jumlah}
      WHERE "id_varian" = ${id_varian}::uuid
        AND "stok_fisik" - "stok_dipesan" >= ${jumlah}
      RETURNING "id_varian"`,
  );
  return hasil.length === 1;
}

export async function potongStokFisikTerkirim(
  tx: Prisma.TransactionClient,
  id_varian: string,
  jumlah: number,
) {
  const hasil = await tx.$queryRaw<{ id_varian: string }[]>(
    Prisma.sql`UPDATE "varian_produk"
      SET "stok_fisik" = "stok_fisik" - ${jumlah},
          "stok_dipesan" = "stok_dipesan" - ${jumlah}
      WHERE "id_varian" = ${id_varian}::uuid
        AND "stok_fisik" >= ${jumlah}
        AND "stok_dipesan" >= ${jumlah}
      RETURNING "id_varian"`,
  );
  return hasil.length === 1;
}
