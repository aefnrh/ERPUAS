import { Peran } from "@prisma/client";
import { get } from "@vercel/blob";
import { z } from "zod";
import { currentUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const pengguna = await currentUser();
  if (!pengguna) return new Response("Silakan masuk.", { status: 401 });

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return new Response("Bukti pembayaran tidak ditemukan.", { status: 404 });
  }
  const pembayaran = await prisma.pembayaran.findUnique({
    where: { id_pembayaran: id },
    include: { pesanan: { include: { pelanggan: true } } },
  });
  if (!pembayaran) return new Response("Bukti pembayaran tidak ditemukan.", { status: 404 });

  const pemilikPesanan =
    pembayaran.pesanan.pelanggan.id_pengguna === pengguna.id_pengguna;
  if (!pemilikPesanan && pengguna.peran !== Peran.admin) {
    return new Response("Akses ditolak.", { status: 403 });
  }
  if (!pembayaran.bukti_bayar) {
    return new Response("Pembayaran ini tidak memiliki bukti transfer.", { status: 404 });
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN wajib diatur untuk membaca bukti.");
  const hasil = await get(pembayaran.bukti_bayar, { access: "private", token });
  if (!hasil || hasil.statusCode !== 200) {
    return new Response("Bukti pembayaran tidak ditemukan.", { status: 404 });
  }

  return new Response(hasil.stream, {
    headers: {
      "Content-Type": hasil.blob.contentType,
      "Content-Disposition": `inline; filename="bukti-${id}.${hasil.blob.contentType === "application/pdf" ? "pdf" : "image"}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
