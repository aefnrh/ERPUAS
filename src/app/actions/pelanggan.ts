"use server";

import { MetodePembayaran, StatusBayar, StatusKirim, StatusPesanan } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { batalkanSnapTransaction, getMidtransConfig, MidtransApiError } from "@/lib/midtrans";
import { batalkanPesananKedaluwarsa, DomainError, kunciPesanan, lepasReservasiPesanan } from "@/lib/orders";
import { requireCustomer } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const uuid = z.string().uuid();

export async function batalkanPesananSaya(formData: FormData) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();
  const id = uuid.safeParse(formData.get("id_pesanan"));
  if (!id.success) redirect("/pesanan");

  try {
    await prisma.$transaction(async (tx) => {
      await kunciPesanan(tx, id.data);
      const pesanan = await tx.pesanan.findFirst({
        where: { id_pesanan: id.data, id_pelanggan: pelanggan.id_pelanggan },
        include: { pembayaran: { where: { status_bayar: { in: [StatusBayar.menunggu, StatusBayar.sah] } } } },
      });
      if (
        !pesanan ||
        pesanan.status_pesanan !== StatusPesanan.menunggu_pembayaran ||
        pesanan.pembayaran.some((p) => p.status_bayar === StatusBayar.sah)
      ) {
        throw new DomainError("tidak-bisa-dibatalkan");
      }
      const aktif = pesanan.pembayaran.find((p) => p.metode_pembayaran === MetodePembayaran.midtrans);
      if (aktif?.midtrans_order_id) {
        const config = getMidtransConfig();
        if (!config) throw new DomainError("midtrans-batal");
        const hasil = await batalkanSnapTransaction(config, aktif.midtrans_order_id);
        if (!["cancel", "expire", "deny"].includes(hasil.transaction_status)) {
          throw new DomainError("midtrans-batal");
        }
      }
      await tx.pesanan.update({
        where: { id_pesanan: id.data },
        data: { status_pesanan: StatusPesanan.dibatalkan },
      });
      await lepasReservasiPesanan(tx, id.data);
      await tx.pembayaran.updateMany({
        where: { id_pesanan: id.data, status_bayar: StatusBayar.menunggu },
        data: { status_bayar: StatusBayar.ditolak, catatan: "Pesanan dibatalkan oleh pelanggan." },
      });
    }, { maxWait: 5_000, timeout: 15_000 });
  } catch (error) {
    if (error instanceof DomainError) redirect(`/pesanan/${id.data}?error=${error.code}`);
    if (error instanceof MidtransApiError) redirect(`/pesanan/${id.data}?error=midtrans-batal`);
    throw error;
  }
  revalidatePath("/", "layout");
  redirect(`/pesanan/${id.data}`);
}

export async function terimaPesanan(formData: FormData) {
  const pelanggan = await requireCustomer();
  const id = uuid.safeParse(formData.get("id_pesanan"));
  if (!id.success) redirect("/pesanan");

  try {
    await prisma.$transaction(async (tx) => {
      await kunciPesanan(tx, id.data);
      const pesanan = await tx.pesanan.updateMany({
        where: { id_pesanan: id.data, id_pelanggan: pelanggan.id_pelanggan, status_pesanan: StatusPesanan.diproses },
        data: { status_pesanan: StatusPesanan.selesai },
      });
      const kirim = await tx.pengiriman.updateMany({
        where: { id_pesanan: id.data, status_kirim: { in: [StatusKirim.dikirim, StatusKirim.dalam_perjalanan] } },
        data: { status_kirim: StatusKirim.diterima, tanggal_diterima: new Date() },
      });
      if (pesanan.count !== 1 || kirim.count !== 1) throw new DomainError("belum-bisa-diterima");
    });
  } catch (error) {
    if (error instanceof DomainError) redirect(`/pesanan/${id.data}?error=${error.code}`);
    throw error;
  }
  revalidatePath("/", "layout");
  redirect(`/pesanan/${id.data}`);
}

// 2. Profil pelanggan
export async function ubahProfil(formData: FormData) {
  const pelanggan = await requireCustomer();
  const data = z.object({
    nama: z.string().trim().min(2).max(120),
    no_telepon: z.string().trim().min(6).max(30),
    alamat: z.string().trim().min(8).max(2000),
  }).safeParse(Object.fromEntries(formData));
  if (!data.success) redirect("/akun/profil?error=1");

  const { nama, ...kontak } = data.data;
  await prisma.$transaction([
    prisma.pengguna.update({ where: { id_pengguna: pelanggan.id_pengguna }, data: { nama } }),
    prisma.pelanggan.update({ where: { id_pelanggan: pelanggan.id_pelanggan }, data: kontak }),
  ]);
  revalidatePath("/", "layout");
  redirect("/akun/profil?tersimpan=1");
}
