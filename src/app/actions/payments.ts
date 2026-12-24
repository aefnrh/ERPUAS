"use server";

import { del, put } from "@vercel/blob";
import {
  MetodePembayaran,
  Prisma,
  StatusBayar,
  StatusPesanan,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  buatSnapTransaction,
  getMidtransConfig,
  MidtransApiError,
  validateMidtransRedirectUrl,
  waktuMidtransJakarta,
} from "@/lib/midtrans";
import { batalkanPesananKedaluwarsa, DomainError, kunciPesanan } from "@/lib/orders";
import { getPaymentInstructions } from "@/lib/payment-instructions";
import { requireCustomer } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const batasBuktiBytes = 2 * 1024 * 1024;
const jenisBukti = {
  "image/jpeg": { ekstensi: "jpg", cocok: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ekstensi: "png", cocok: (b: Uint8Array) => b.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10" },
  "application/pdf": { ekstensi: "pdf", cocok: (b: Uint8Array) => new TextDecoder().decode(b.slice(0, 5)) === "%PDF-" },
} as const;

export async function unggahBuktiPembayaran(formData: FormData) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();

  const id_pesanan = z.string().uuid().safeParse(formData.get("id_pesanan"));
  const file = formData.get("bukti");
  if (!id_pesanan.success || !(file instanceof File) || file.size === 0) {
    redirect("/pesanan?error=bukti");
  }
  if (!getPaymentInstructions()) {
    redirect(`/pesanan/${id_pesanan.data}?error=instruksi-pembayaran-belum-tersedia`);
  }
  if (file.size > batasBuktiBytes || !(file.type in jenisBukti)) {
    redirect(`/pesanan/${id_pesanan.data}?error=jenis-atau-ukuran-bukti`);
  }

  const metadata = jenisBukti[file.type as keyof typeof jenisBukti];
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!metadata.cocok(bytes)) {
    redirect(`/pesanan/${id_pesanan.data}?error=isi-bukti-tidak-valid`);
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN wajib diatur untuk unggah bukti pembayaran.");

  const blob = await put(
    `bukti-pembayaran/${randomUUID()}.${metadata.ekstensi}`,
    file,
    {
      access: "private",
      token,
      contentType: file.type,
      addRandomSuffix: false,
    },
  );

  try {
    await prisma.$transaction(async (tx) => {
      const terkunci = await kunciPesanan(tx, id_pesanan.data);
      if (!terkunci) throw new DomainError("pesanan-tidak-ditemukan");
      const pesanan = await tx.pesanan.findFirst({
        where: {
          id_pesanan: id_pesanan.data,
          id_pelanggan: pelanggan.id_pelanggan,
        },
      });
      if (!pesanan) throw new DomainError("pesanan-tidak-ditemukan");
      if (
        pesanan.status_pesanan !== StatusPesanan.menunggu_pembayaran ||
        pesanan.batas_bayar <= new Date()
      ) {
        throw new DomainError("batas-bayar-terlewati");
      }
      const pembayaranAktif = await tx.pembayaran.findFirst({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_bayar: StatusBayar.menunggu,
          metode_pembayaran: MetodePembayaran.midtrans,
        },
        select: { id_pembayaran: true },
      });
      if (pembayaranAktif) throw new DomainError("midtrans-sedang-aktif");

      const berubah = await tx.pesanan.updateMany({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_pesanan: StatusPesanan.menunggu_pembayaran,
          batas_bayar: { gt: new Date() },
        },
        data: { status_pesanan: StatusPesanan.menunggu_verifikasi },
      });
      if (berubah.count !== 1) throw new DomainError("batas-bayar-terlewati");

      await tx.pembayaran.create({
        data: {
          id_pesanan: pesanan.id_pesanan,
          jumlah_bayar: pesanan.total,
          bukti_bayar: blob.url,
          metode_pembayaran: MetodePembayaran.transfer_manual,
          status_bayar: StatusBayar.menunggu,
        },
      });
    });
  } catch (error) {
    await del(blob.url, { token });
    if (error instanceof DomainError) {
      redirect(`/pesanan/${id_pesanan.data}?error=${encodeURIComponent(error.code)}`);
    }
    throw error;
  }

  revalidatePath("/admin/pembayaran");
  revalidatePath("/pesanan");
  revalidatePath(`/pesanan/${id_pesanan.data}`);
  redirect(`/pesanan/${id_pesanan.data}?bukti=terkirim`);
}

function urlSelesaiMidtrans(idPesanan: string, environment: "sandbox" | "production") {
  const base = process.env.NEXTAUTH_URL?.trim();
  if (!base) throw new DomainError("midtrans-belum-dikonfigurasi");

  let url: URL;
  try {
    url = new URL(base);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new DomainError("midtrans-belum-dikonfigurasi");
    }
    throw error;
  }
  if (environment === "production" && url.protocol !== "https:") {
    throw new DomainError("midtrans-belum-dikonfigurasi");
  }

  url.pathname = `/pesanan/${idPesanan}`;
  url.search = "";
  url.hash = "";
  url.searchParams.set("midtrans", "selesai");
  return url.toString();
}

export async function mulaiPembayaranMidtrans(formData: FormData) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();

  const idPesanan = z.string().uuid().safeParse(formData.get("id_pesanan"));
  if (!idPesanan.success) redirect("/pesanan?error=pesanan-tidak-ditemukan");

  const config = getMidtransConfig();
  if (!config) redirect(`/pesanan/${idPesanan.data}?error=midtrans-belum-dikonfigurasi`);

  let redirectUrl: string;
  try {
    redirectUrl = await prisma.$transaction(
      async (tx) => {
        const terkunci = await kunciPesanan(tx, idPesanan.data);
        if (!terkunci) throw new DomainError("pesanan-tidak-ditemukan");

        const pesanan = await tx.pesanan.findFirst({
          where: {
            id_pesanan: idPesanan.data,
            id_pelanggan: pelanggan.id_pelanggan,
          },
          include: {
            pelanggan: { include: { pengguna: true } },
            detail_pesanan: {
              include: { varian_produk: { include: { produk: true } } },
              orderBy: { id_varian: "asc" },
            },
          },
        });
        if (!pesanan) throw new DomainError("pesanan-tidak-ditemukan");
        if (
          pesanan.status_pesanan !== StatusPesanan.menunggu_pembayaran ||
          pesanan.batas_bayar <= new Date()
        ) {
          throw new DomainError("batas-bayar-terlewati");
        }

        const pembayaranAktif = await tx.pembayaran.findFirst({
          where: {
            id_pesanan: pesanan.id_pesanan,
            status_bayar: StatusBayar.menunggu,
          },
          orderBy: { tanggal_bayar: "desc" },
        });
        if (pembayaranAktif) {
          if (pembayaranAktif.metode_pembayaran !== MetodePembayaran.midtrans) {
            throw new DomainError("metode-pembayaran-sedang-aktif");
          }
          const existingUrl = pembayaranAktif.midtrans_redirect_url
            ? validateMidtransRedirectUrl(
                pembayaranAktif.midtrans_redirect_url,
                config.environment,
              )
            : null;
          if (!existingUrl) throw new DomainError("midtrans-sedang-diproses");
          return existingUrl;
        }

        const amount = pesanan.total.toNumber();
        const detailTotal = pesanan.detail_pesanan.reduce(
          (total, item) =>
            total.add(item.harga_satuan.mul(item.jumlah)),
          new Prisma.Decimal(0),
        );
        if (
          !Number.isSafeInteger(amount) ||
          detailTotal.greaterThan(pesanan.total) ||
          pesanan.detail_pesanan.some(
            (item) => !Number.isSafeInteger(item.harga_satuan.toNumber()),
          )
        ) {
          throw new DomainError("total-pesanan-tidak-valid");
        }

        const now = new Date();
        const durationMinutes = Math.floor(
          (pesanan.batas_bayar.getTime() - now.getTime()) / 60_000,
        );
        if (durationMinutes < 1) {
          throw new DomainError("batas-bayar-hampir-habis");
        }
        const orderId = `TGL-${pesanan.id_pesanan}-${randomUUID().slice(0, 8)}`;
        const finishUrl = urlSelesaiMidtrans(pesanan.id_pesanan, config.environment);
        const payment = await tx.pembayaran.create({
          data: {
            id_pesanan: pesanan.id_pesanan,
            jumlah_bayar: pesanan.total,
            metode_pembayaran: MetodePembayaran.midtrans,
            midtrans_order_id: orderId,
            status_bayar: StatusBayar.menunggu,
          },
          select: { id_pembayaran: true },
        });

        const itemDetails = pesanan.detail_pesanan.map((item) => ({
          id: item.id_varian,
          price: item.harga_satuan.toNumber(),
          quantity: item.jumlah,
          name: `${item.varian_produk.produk.nama_produk} ${item.varian_produk.ukuran} ${item.varian_produk.warna}`.slice(0, 50),
        }));
        const ongkir = amount - detailTotal.toNumber();
        if (ongkir > 0) itemDetails.push({ id: "ongkir", price: ongkir, quantity: 1, name: "Ongkos kirim" });
        const redirectUrl = await buatSnapTransaction(config, {
          transaction_details: {
            order_id: orderId,
            gross_amount: amount,
          },
          item_details: itemDetails,
          customer_details: {
            first_name: pesanan.pelanggan.pengguna.nama.slice(0, 50),
            email: pesanan.pelanggan.pengguna.email,
            phone: pesanan.pelanggan.no_telepon,
          },
          callbacks: { finish: finishUrl },
          credit_card: { secure: true },
          expiry: {
            start_time: waktuMidtransJakarta(now),
            unit: "minute",
            duration: durationMinutes,
          },
        });

        await tx.pembayaran.update({
          where: { id_pembayaran: payment.id_pembayaran },
          data: { midtrans_redirect_url: redirectUrl },
        });
        return redirectUrl;
      },
      { maxWait: 5_000, timeout: 15_000 },
    );
  } catch (error) {
    if (error instanceof DomainError) {
      redirect(`/pesanan/${idPesanan.data}?error=${encodeURIComponent(error.code)}`);
    }
    if (error instanceof MidtransApiError) {
      console.error("[Midtrans] Gagal membuat transaksi Snap.", {
        reason: error.reason,
        httpStatus: error.httpStatus,
        providerStatusCode: error.providerStatusCode,
        redirectHost: error.redirectHost,
        redirectPathPrefix: error.redirectPathPrefix,
        expectedRedirectHost: error.expectedRedirectHost,
      });
      redirect(`/pesanan/${idPesanan.data}?error=midtrans-gagal`);
    }
    throw error;
  }

  revalidatePath(`/pesanan/${idPesanan.data}`);
  redirect(redirectUrl);
}
