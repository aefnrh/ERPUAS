"use server";

import { StatusPesanan } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCustomer } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const skema = z.object({
  id_pesanan: z.string().uuid(),
  id_produk: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  komentar: z.string().trim().max(500),
});

export async function simpanUlasan(formData: FormData) {
  const pelanggan = await requireCustomer();
  const hasil = skema.safeParse(Object.fromEntries(formData));
  if (!hasil.success) redirect("/pesanan");
  const { id_pesanan, id_produk, rating, komentar } = hasil.data;

  // Hanya produk dari pesanan milik sendiri yang sudah diterima
  const sah = await prisma.pesanan.findFirst({
    where: {
      id_pesanan,
      id_pelanggan: pelanggan.id_pelanggan,
      status_pesanan: StatusPesanan.selesai,
      detail_pesanan: { some: { varian_produk: { id_produk } } },
    },
    select: { id_pesanan: true },
  });
  if (!sah) redirect("/pesanan");

  const kunci = { id_pelanggan: pelanggan.id_pelanggan, id_produk };
  await prisma.ulasan.upsert({
    where: { id_pelanggan_id_produk: kunci },
    create: { ...kunci, rating, komentar },
    update: { rating, komentar, tanggal: new Date() },
  });
  revalidatePath(`/produk/${id_produk}`);
  redirect(`/pesanan/${id_pesanan}`);
}
