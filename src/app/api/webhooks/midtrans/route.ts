import {
  MetodePembayaran,
  Prisma,
  StatusBayar,
  StatusPesanan,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  ambilStatusMidtrans,
  getMidtransConfig,
  MidtransApiError,
  midtransNotificationSchema,
  verifikasiSignatureMidtrans,
} from "@/lib/midtrans";
import { batalkanPesananKedaluwarsa, kunciPesanan } from "@/lib/orders";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const batasIsi = 16 * 1024;
const statusGagal = new Set([
  "deny",
  "cancel",
  "expire",
  "failure",
  "refund",
  "partial_refund",
  "chargeback",
  "partial_chargeback",
]);

function metadataMidtrans(
  status: Awaited<ReturnType<typeof ambilStatusMidtrans>>,
) {
  return {
    midtrans_status: status.transaction_status,
    ...(status.transaction_id
      ? { midtrans_transaction_id: status.transaction_id }
      : {}),
    ...(status.payment_type ? { midtrans_payment_type: status.payment_type } : {}),
  };
}

export async function POST(request: Request) {
  const config = getMidtransConfig();
  if (!config) {
    return Response.json({ error: "Webhook Midtrans belum dikonfigurasi." }, { status: 503 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > batasIsi) {
    return Response.json({ error: "Ukuran notifikasi terlalu besar." }, { status: 413 });
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > batasIsi) {
    return Response.json({ error: "Ukuran notifikasi terlalu besar." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ error: "Format notifikasi tidak valid." }, { status: 400 });
    }
    throw error;
  }

  const parsed = midtransNotificationSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Format notifikasi tidak valid." }, { status: 400 });
  }
  if (!verifikasiSignatureMidtrans(parsed.data, config.serverKey)) {
    return Response.json({ error: "Signature notifikasi tidak valid." }, { status: 401 });
  }

  const pembayaranAwal = await prisma.pembayaran.findUnique({
    where: { midtrans_order_id: parsed.data.order_id },
    select: { id_pembayaran: true, id_pesanan: true },
  });
  if (!pembayaranAwal) return Response.json({ received: true });

  let statusMidtrans;
  try {
    statusMidtrans = await ambilStatusMidtrans(config, parsed.data.order_id);
  } catch (error) {
    if (error instanceof MidtransApiError) {
      console.error("[Midtrans] Gagal memverifikasi status transaksi.", {
        reason: error.reason,
        httpStatus: error.httpStatus,
        providerStatusCode: error.providerStatusCode,
        redirectHost: error.redirectHost,
        redirectPathPrefix: error.redirectPathPrefix,
        expectedRedirectHost: error.expectedRedirectHost,
      });
      return Response.json({ error: "Status transaksi belum dapat diverifikasi." }, { status: 503 });
    }
    throw error;
  }
  if (statusMidtrans.order_id !== parsed.data.order_id) {
    return Response.json({ error: "Identitas transaksi Midtrans tidak sesuai." }, { status: 502 });
  }

  await batalkanPesananKedaluwarsa();
  const sekarang = new Date();
  await prisma.$transaction(async (tx) => {
    const terkunci = await kunciPesanan(tx, pembayaranAwal.id_pesanan);
    if (!terkunci) return;

    const pembayaran = await tx.pembayaran.findUnique({
      where: { id_pembayaran: pembayaranAwal.id_pembayaran },
    });
    if (
      !pembayaran ||
      pembayaran.metode_pembayaran !== MetodePembayaran.midtrans
    ) {
      return;
    }

    const pesanan = await tx.pesanan.findUnique({
      where: { id_pesanan: pembayaran.id_pesanan },
      select: { status_pesanan: true, batas_bayar: true },
    });
    if (!pesanan) throw new Error("Pesanan untuk pembayaran Midtrans tidak ditemukan.");

    const metadata = metadataMidtrans(statusMidtrans);
    const nominalNotifikasi = new Prisma.Decimal(parsed.data.gross_amount);
    const nominalMidtrans = new Prisma.Decimal(statusMidtrans.gross_amount);
    if (
      !nominalNotifikasi.equals(nominalMidtrans) ||
      !nominalMidtrans.equals(pembayaran.jumlah_bayar)
    ) {
      await tx.pembayaran.update({
        where: { id_pembayaran: pembayaran.id_pembayaran },
        data: {
          ...metadata,
          status_bayar: StatusBayar.ditolak,
          id_verifikator: null,
          tanggal_verifikasi: sekarang,
          catatan: "Nominal transaksi Midtrans tidak sesuai dengan pesanan. Perlu pemeriksaan admin.",
        },
      });
      return;
    }

    const sukses =
      statusMidtrans.transaction_status === "settlement" ||
      (statusMidtrans.transaction_status === "capture" &&
        statusMidtrans.fraud_status === "accept");
    if (sukses) {
      const pesananMasihAktif =
        pesanan.status_pesanan === StatusPesanan.menunggu_pembayaran &&
        pesanan.batas_bayar > sekarang;
      const pesananSudahDiproses =
        pesanan.status_pesanan === StatusPesanan.diproses ||
        pesanan.status_pesanan === StatusPesanan.selesai;
      const pembayaranSudahSah = pembayaran.status_bayar === StatusBayar.sah;
      await tx.pembayaran.update({
        where: { id_pembayaran: pembayaran.id_pembayaran },
        data: {
          ...metadata,
          status_bayar: StatusBayar.sah,
          id_verifikator: null,
          ...(pembayaranSudahSah ? {} : { tanggal_verifikasi: sekarang }),
          catatan: pembayaranSudahSah
            ? pembayaran.catatan
            : pesananMasihAktif || pesananSudahDiproses
              ? null
              : "Pembayaran berhasil setelah pesanan tidak lagi aktif. Periksa transaksi dan hubungi pelanggan sebelum memproses.",
        },
      });

      if (pesananMasihAktif) {
        const berubah = await tx.pesanan.updateMany({
          where: {
            id_pesanan: pembayaran.id_pesanan,
            status_pesanan: StatusPesanan.menunggu_pembayaran,
            batas_bayar: { gt: sekarang },
          },
          data: { status_pesanan: StatusPesanan.diproses },
        });
        if (berubah.count !== 1) {
          throw new Error("Status pesanan berubah saat pembayaran Midtrans diproses.");
        }
      }
      return;
    }

    if (statusGagal.has(statusMidtrans.transaction_status)) {
      await tx.pembayaran.update({
        where: { id_pembayaran: pembayaran.id_pembayaran },
        data: {
          ...metadata,
          status_bayar: StatusBayar.ditolak,
          id_verifikator: null,
          tanggal_verifikasi: sekarang,
          catatan: `Transaksi Midtrans berstatus ${statusMidtrans.transaction_status}. Pelanggan dapat mencoba pembayaran baru bila pesanan masih aktif.`,
        },
      });
      return;
    }

    await tx.pembayaran.update({
      where: { id_pembayaran: pembayaran.id_pembayaran },
      data: metadata,
    });
  });

  for (const path of [
    `/pesanan/${pembayaranAwal.id_pesanan}`,
    "/pesanan",
    "/admin",
    "/admin/pesanan",
    "/admin/pembayaran",
    "/petugas/pengiriman",
    "/pemilik/laporan",
  ]) {
    revalidatePath(path);
  }
  return Response.json({ received: true });
}
