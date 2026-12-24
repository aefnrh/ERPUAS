"use server";

import {
  JenisMutasi,
  MetodePembayaran,
  Peran,
  Prisma,
  StatusBayar,
  StatusKirim,
  StatusPesanan,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  batalkanSnapTransaction,
  getMidtransConfig,
  MidtransApiError,
} from "@/lib/midtrans";
import { requireCustomer, requireRole } from "@/lib/permissions";
import {
  batalkanPesananKedaluwarsa,
  DomainError,
  kunciPesanan,
  lepasReservasiPesanan,
  pesanStokTersedia,
  potongStokFisikTerkirim,
} from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { ambilTarif, barangKeranjang } from "@/lib/ongkir";

function teks(formData: FormData, nama: string) {
  const nilai = formData.get(nama);
  return typeof nilai === "string" ? nilai.trim() : "";
}

function gagal(path: string, kode: string): never {
  redirect(`${path}?error=${encodeURIComponent(kode)}`);
}

function perbaruiHalamanOperasional() {
  for (const path of [
    "/",
    "/admin",
    "/admin/produk",
    "/admin/pelanggan",
    "/admin/pesanan",
    "/admin/pembayaran",
    "/admin/mutasi",
    "/admin/akun",
    "/petugas",
    "/petugas/pengiriman",
    "/pesanan",
    "/keranjang",
    "/pemilik/laporan",
  ]) {
    revalidatePath(path);
  }
  revalidatePath("/", "layout");
}

const uuid = z.string().uuid();
const jumlahSchema = z.coerce.number().int().min(1).max(100_000);

async function kunciKeranjangPelanggan(
  tx: Prisma.TransactionClient,
  id_pelanggan: string,
) {
  const terkunci = await tx.$queryRaw<{ id_pelanggan: string }[]>(
    Prisma.sql`SELECT "id_pelanggan" FROM "pelanggan"
      WHERE "id_pelanggan" = ${id_pelanggan}::uuid
      FOR UPDATE`,
  );
  if (terkunci.length !== 1) throw new DomainError("data-keranjang");
}

async function kunciVarianKeranjang(
  tx: Prisma.TransactionClient,
  id_varian: string,
) {
  const varian = await tx.$queryRaw<
    { stok_fisik: number; stok_dipesan: number; aktif: boolean }[]
  >(
    Prisma.sql`SELECT v."stok_fisik", v."stok_dipesan", p."aktif"
      FROM "varian_produk" v
      JOIN "produk" p ON p."id_produk" = v."id_produk"
      WHERE v."id_varian" = ${id_varian}::uuid
      FOR UPDATE OF v`,
  );
  return varian[0];
}

export async function tambahKeranjang(formData: FormData): Promise<{ ok: boolean; pesan: string }> {
  const pelanggan = await requireCustomer();
  const data = z.object({
    id_varian: uuid,
    jumlah: jumlahSchema.max(100),
  }).safeParse({
    id_varian: teks(formData, "id_varian"),
    jumlah: teks(formData, "jumlah"),
  });
  if (!data.success) return { ok: false, pesan: "Data produk tidak valid." };

  try {
    await prisma.$transaction(async (tx) => {
      await kunciKeranjangPelanggan(tx, pelanggan.id_pelanggan);
      const varian = await kunciVarianKeranjang(tx, data.data.id_varian);
      if (!varian || !varian.aktif) throw new DomainError("stok-habis");

      const tersedia = varian.stok_fisik - varian.stok_dipesan;
      const item = await tx.item_keranjang.findUnique({
        where: {
          id_pelanggan_id_varian: {
            id_pelanggan: pelanggan.id_pelanggan,
            id_varian: data.data.id_varian,
          },
        },
        select: { jumlah: true },
      });
      const jumlahBaru = (item?.jumlah ?? 0) + data.data.jumlah;
      if (jumlahBaru > 100) throw new DomainError("batas-jumlah");
      if (jumlahBaru > tersedia) throw new DomainError("stok-kurang");

      await tx.item_keranjang.upsert({
        where: {
          id_pelanggan_id_varian: {
            id_pelanggan: pelanggan.id_pelanggan,
            id_varian: data.data.id_varian,
          },
        },
        update: { jumlah: jumlahBaru },
        create: {
          id_pelanggan: pelanggan.id_pelanggan,
          id_varian: data.data.id_varian,
          jumlah: jumlahBaru,
        },
      });
    });
  } catch (error) {
    if (error instanceof DomainError) {
      const pesan: Record<string, string> = {
        "stok-habis": "Varian ini tidak tersedia.",
        "stok-kurang": "Jumlah melebihi stok yang tersedia.",
        "batas-jumlah": "Maksimal 100 unit per varian.",
      };
      return { ok: false, pesan: pesan[error.code] ?? "Gagal menambahkan barang." };
    }
    throw error;
  }

  revalidatePath("/", "layout");
  return { ok: true, pesan: "Ditambahkan ke keranjang." };
}

export async function ubahJumlahKeranjang(formData: FormData) {
  const pelanggan = await requireCustomer();
  const data = z.object({
    id_varian: uuid,
    jumlah: z.coerce.number().int().min(1).max(100),
  }).safeParse({
    id_varian: teks(formData, "id_varian"),
    jumlah: teks(formData, "jumlah"),
  });
  if (!data.success) gagal("/keranjang", "jumlah");

  try {
    await prisma.$transaction(async (tx) => {
      await kunciKeranjangPelanggan(tx, pelanggan.id_pelanggan);
      const varian = await kunciVarianKeranjang(tx, data.data.id_varian);
      const item = await tx.item_keranjang.findUnique({
        where: {
          id_pelanggan_id_varian: {
            id_pelanggan: pelanggan.id_pelanggan,
            id_varian: data.data.id_varian,
          },
        },
        select: { jumlah: true },
      });
      if (!varian || !item) throw new DomainError("data-keranjang");
      if (data.data.jumlah > varian.stok_fisik - varian.stok_dipesan) {
        throw new DomainError("stok-kurang");
      }

      await tx.item_keranjang.update({
        where: {
          id_pelanggan_id_varian: {
            id_pelanggan: pelanggan.id_pelanggan,
            id_varian: data.data.id_varian,
          },
        },
        data: { jumlah: data.data.jumlah },
      });
    });
  } catch (error) {
    if (error instanceof DomainError) gagal("/keranjang", error.code);
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/keranjang?diperbarui=1");
}

export async function hapusDariKeranjang(formData: FormData) {
  const pelanggan = await requireCustomer();
  const data = uuid.safeParse(teks(formData, "id_varian"));
  if (!data.success) gagal("/keranjang", "data");

  await prisma.$transaction(async (tx) => {
    await kunciKeranjangPelanggan(tx, pelanggan.id_pelanggan);
    await tx.item_keranjang.deleteMany({
      where: {
        id_pelanggan: pelanggan.id_pelanggan,
        id_varian: data.data,
      },
    });
  });
  revalidatePath("/", "layout");
  redirect("/keranjang?dihapus=1");
}

export async function buatPesanan(formData: FormData) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();
  const alamat = z.string().trim().min(8).max(2000).safeParse(teks(formData, "alamat_kirim"));
  if (!alamat.success) gagal("/keranjang", "alamat");

  // Harga ongkir dihitung ulang di server; angka dari browser tidak dipercaya.
  const kodePos = teks(formData, "kode_pos");
  if (!/^\d{5}$/.test(kodePos)) gagal("/keranjang", "ongkir");
  const barang = await barangKeranjang(pelanggan.id_pelanggan);
  if (!barang.length) gagal("/keranjang", "keranjang-kosong");
  const tarif = (await ambilTarif(kodePos, barang).catch(() => [])).find((t) => t.kode === teks(formData, "kurir"));
  if (!tarif) gagal("/keranjang", "ongkir");

  try {
    const id_pesanan = await prisma.$transaction(async (tx) => {
      await kunciKeranjangPelanggan(tx, pelanggan.id_pelanggan);
      const keranjang = await tx.item_keranjang.findMany({
        where: { id_pelanggan: pelanggan.id_pelanggan },
        orderBy: { id_varian: "asc" },
        include: {
          varian_produk: {
            include: { produk: true },
          },
        },
      });
      if (!keranjang.length) throw new DomainError("keranjang-kosong");

      const total = keranjang.reduce(
        (sum, item) =>
          sum.add(item.varian_produk.harga.mul(item.jumlah)),
        new Prisma.Decimal(0),
      );
      if (!total.greaterThan(0)) throw new DomainError("total-pesanan");
      // Keranjang berubah sejak ongkir dihitung: minta cek ulang.
      const jumlahHitung = barang.reduce((n, b) => n + b.jumlah, 0);
      if (keranjang.reduce((n, i) => n + i.jumlah, 0) !== jumlahHitung) throw new DomainError("ongkir");
      const totalBayar = total.add(tarif.harga);

      for (const item of keranjang) {
        if (!item.varian_produk.produk.aktif) throw new DomainError("produk-nonaktif");
        const tersedia = await pesanStokTersedia(
          tx,
          item.id_varian,
          item.jumlah,
        );
        if (!tersedia) throw new DomainError("stok-kurang");
      }

      const pesanan = await tx.pesanan.create({
        data: {
          id_pelanggan: pelanggan.id_pelanggan,
          alamat_kirim: `${alamat.data} (Kode pos ${kodePos} · Kurir: ${tarif.nama})`,
          batas_bayar: new Date(Date.now() + 24 * 60 * 60 * 1000),
          total: totalBayar,
          detail_pesanan: {
            create: keranjang.map((item) => ({
              id_varian: item.id_varian,
              jumlah: item.jumlah,
              harga_satuan: item.varian_produk.harga,
            })),
          },
        },
      });
      await tx.item_keranjang.deleteMany({
        where: { id_pelanggan: pelanggan.id_pelanggan },
      });
      return pesanan.id_pesanan;
    });
    perbaruiHalamanOperasional();
    redirect(`/pesanan/${id_pesanan}?dibuat=1`);
  } catch (error) {
    if (error instanceof DomainError) gagal("/keranjang", error.code);
    throw error;
  }
}

export async function batalkanPesananAdmin(formData: FormData) {
  const admin = await requireRole(Peran.admin);
  await batalkanPesananKedaluwarsa();
  const id_pesanan = uuid.safeParse(teks(formData, "id_pesanan"));
  if (!id_pesanan.success) gagal("/admin/pesanan", "data");

  try {
    await prisma.$transaction(async (tx) => {
      const terkunci = await kunciPesanan(tx, id_pesanan.data);
      if (!terkunci) throw new DomainError("pesanan-tidak-ditemukan");
      const pesanan = await tx.pesanan.findUnique({
        where: { id_pesanan: id_pesanan.data },
        include: {
          pengiriman: true,
          pembayaran: {
            select: {
              status_bayar: true,
              metode_pembayaran: true,
              midtrans_order_id: true,
            },
          },
        },
      });
      if (
        !pesanan ||
        pesanan.pengiriman ||
        pesanan.status_pesanan === StatusPesanan.selesai ||
        pesanan.status_pesanan === StatusPesanan.dibatalkan
      ) {
        throw new DomainError("pesanan-tidak-bisa-dibatalkan");
      }
      if (pesanan.pembayaran.some((pembayaran) => pembayaran.status_bayar === StatusBayar.sah)) {
        throw new DomainError("pesanan-sudah-dibayar");
      }
      const midtransAktif = pesanan.pembayaran.find(
        (pembayaran) =>
          pembayaran.metode_pembayaran === MetodePembayaran.midtrans &&
          pembayaran.status_bayar === StatusBayar.menunggu &&
          pembayaran.midtrans_order_id,
      );
      if (midtransAktif?.midtrans_order_id) {
        const config = getMidtransConfig();
        if (!config) throw new DomainError("midtrans-tidak-dapat-dibatalkan");
        try {
          const statusMidtrans = await batalkanSnapTransaction(
            config,
            midtransAktif.midtrans_order_id,
          );
          if (!["cancel", "expire", "deny"].includes(statusMidtrans.transaction_status)) {
            throw new DomainError("midtrans-tidak-dapat-dibatalkan");
          }
        } catch (error) {
          if (error instanceof MidtransApiError) {
            console.error("[Midtrans] Gagal membatalkan transaksi Snap.", {
              reason: error.reason,
              httpStatus: error.httpStatus,
              providerStatusCode: error.providerStatusCode,
              redirectHost: error.redirectHost,
              redirectPathPrefix: error.redirectPathPrefix,
              expectedRedirectHost: error.expectedRedirectHost,
            });
            throw new DomainError("midtrans-tidak-dapat-dibatalkan");
          }
          throw error;
        }
      }
      const berubah = await tx.pesanan.updateMany({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_pesanan: pesanan.status_pesanan,
        },
        data: { status_pesanan: StatusPesanan.dibatalkan },
      });
      if (berubah.count !== 1) throw new DomainError("pesanan-berubah");
      await lepasReservasiPesanan(tx, pesanan.id_pesanan);
      await tx.pembayaran.updateMany({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_bayar: StatusBayar.menunggu,
        },
        data: {
          status_bayar: StatusBayar.ditolak,
          id_verifikator: admin.id_pengguna,
          tanggal_verifikasi: new Date(),
          catatan: "Pembayaran tidak dilanjutkan karena pesanan dibatalkan oleh admin sebelum pembayaran disahkan.",
        },
      });
    }, { maxWait: 5_000, timeout: 15_000 });
  } catch (error) {
    if (error instanceof DomainError) gagal("/admin/pesanan", error.code);
    throw error;
  }
  perbaruiHalamanOperasional();
  redirect("/admin/pesanan?dibatalkan=1");
}

const produkSchema = z.object({
  id_produk: z.string().uuid().optional(),
  nama_produk: z.string().trim().min(2).max(160),
  deskripsi: z.string().trim().min(5).max(5000),
  ukuran: z.string().trim().max(40).optional(),
  warna: z.string().trim().max(60).optional(),
  harga: z.coerce.number().int().positive().max(100_000_000).optional(),
});

export async function simpanProduk(formData: FormData) {
  await requireRole(Peran.admin);
  const id_produk = teks(formData, "id_produk");
  const data = produkSchema.safeParse({
    id_produk: id_produk || undefined,
    nama_produk: teks(formData, "nama_produk"),
    deskripsi: teks(formData, "deskripsi"),
    ukuran: teks(formData, "ukuran") || undefined,
    warna: teks(formData, "warna") || undefined,
    harga: teks(formData, "harga") || undefined,
  });
  if (!data.success) gagal("/admin/produk", "data");

  const varianLengkap = data.data.ukuran && data.data.warna && data.data.harga;
  if (!data.data.id_produk && !varianLengkap) gagal("/admin/produk", "varian-wajib");
  if ((data.data.ukuran || data.data.warna || data.data.harga) && !varianLengkap) {
    gagal("/admin/produk", "varian-tidak-lengkap");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const produk = data.data.id_produk
        ? await tx.produk.update({
            where: { id_produk: data.data.id_produk },
            data: {
              nama_produk: data.data.nama_produk,
              deskripsi: data.data.deskripsi,
            },
          })
        : await tx.produk.create({
            data: {
              nama_produk: data.data.nama_produk,
              deskripsi: data.data.deskripsi,
            },
          });

      if (varianLengkap) {
        await tx.varian_produk.create({
          data: {
            id_produk: produk.id_produk,
            ukuran: data.data.ukuran!,
            warna: data.data.warna!,
            harga: data.data.harga!,
          },
        });
      }
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      gagal("/admin/produk", "varian-duplikat");
    }
    throw error;
  }

  perbaruiHalamanOperasional();
  redirect("/admin/produk?tersimpan=1");
}

export async function ubahVarian(formData: FormData) {
  await requireRole(Peran.admin);
  const data = z.object({
    id_varian: uuid,
    ukuran: z.string().trim().min(1).max(40),
    warna: z.string().trim().min(1).max(60),
    harga: z.coerce.number().int().positive().max(100_000_000),
    stok_minimum: z.coerce.number().int().min(0).max(1_000_000),
  }).safeParse({
    id_varian: teks(formData, "id_varian"),
    ukuran: teks(formData, "ukuran"),
    warna: teks(formData, "warna"),
    harga: teks(formData, "harga"),
    stok_minimum: teks(formData, "stok_minimum"),
  });
  if (!data.success) gagal("/admin/produk", "varian");

  try {
    await prisma.varian_produk.update({
      where: { id_varian: data.data.id_varian },
      data: {
        ukuran: data.data.ukuran,
        warna: data.data.warna,
        harga: data.data.harga,
        stok_minimum: data.data.stok_minimum,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      gagal("/admin/produk", "varian-duplikat");
    }
    throw error;
  }
  perbaruiHalamanOperasional();
  redirect("/admin/produk?varian-diperbarui=1");
}

export async function aturAktifProduk(formData: FormData) {
  await requireRole(Peran.admin);
  const data = z.object({ id_produk: uuid, aktif: z.enum(["true", "false"]) }).safeParse({
    id_produk: teks(formData, "id_produk"),
    aktif: teks(formData, "aktif"),
  });
  if (!data.success) gagal("/admin/produk", "data");

  await prisma.produk.update({
    where: { id_produk: data.data.id_produk },
    data: { aktif: data.data.aktif === "true" },
  });
  perbaruiHalamanOperasional();
  redirect("/admin/produk?status-diperbarui=1");
}

export async function ubahPelanggan(formData: FormData) {
  await requireRole(Peran.admin);
  const data = z.object({
    id_pelanggan: uuid,
    no_telepon: z.string().trim().min(6).max(30),
    alamat: z.string().trim().min(8).max(2000),
  }).safeParse({
    id_pelanggan: teks(formData, "id_pelanggan"),
    no_telepon: teks(formData, "no_telepon"),
    alamat: teks(formData, "alamat"),
  });
  if (!data.success) gagal("/admin/pelanggan", "data");

  await prisma.pelanggan.update({
    where: { id_pelanggan: data.data.id_pelanggan },
    data: { no_telepon: data.data.no_telepon, alamat: data.data.alamat },
  });
  revalidatePath("/admin/pelanggan");
  redirect("/admin/pelanggan?diperbarui=1");
}

export async function kelolaAkunStaf(formData: FormData) {
  const admin = await requireRole(Peran.admin);
  const id_pengguna = teks(formData, "id_pengguna");
  const inputPassword = formData.get("password");
  const password = typeof inputPassword === "string" ? inputPassword : "";
  const data = z.object({
    id_pengguna: z.string().uuid().optional(),
    nama: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(255),
    peran: z.enum(["admin", "petugas", "pemilik"]),
    aktif: z.enum(["true", "false"]),
    password: z.string().min(8).max(128).optional(),
  }).safeParse({
    id_pengguna: id_pengguna || undefined,
    nama: teks(formData, "nama"),
    email: teks(formData, "email").toLowerCase(),
    peran: teks(formData, "peran"),
    aktif: teks(formData, "aktif") || "true",
    password: password || undefined,
  });
  if (!data.success) gagal("/admin/akun", "data");
  if (!data.data.id_pengguna && !data.data.password) gagal("/admin/akun", "kata-sandi-wajib");
  if (data.data.id_pengguna === admin.id_pengguna && data.data.aktif === "false") {
    gagal("/admin/akun", "tidak-bisa-nonaktifkan-diri");
  }

  const kata_sandi_hash = data.data.password
    ? await bcrypt.hash(data.data.password, 12)
    : undefined;
  const values = {
    nama: data.data.nama,
    email: data.data.email,
    peran: data.data.peran as Peran,
    aktif: data.data.aktif === "true",
    ...(kata_sandi_hash ? { kata_sandi_hash } : {}),
  };
  try {
    if (data.data.id_pengguna) {
      await prisma.pengguna.update({
        where: { id_pengguna: data.data.id_pengguna },
        data: values,
      });
    } else {
      await prisma.pengguna.create({
        data: {
          ...values,
          kata_sandi_hash: kata_sandi_hash!,
        },
      });
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      gagal("/admin/akun", "email-terdaftar");
    }
    throw error;
  }
  revalidatePath("/admin/akun");
  redirect("/admin/akun?tersimpan=1");
}

export async function aturStok(formData: FormData) {
  const petugas = await requireRole(Peran.petugas);
  await batalkanPesananKedaluwarsa();
  const data = z.object({
    id_varian: uuid,
    jenis: z.enum(["stok_masuk", "stok_keluar_manual"]),
    jumlah: jumlahSchema,
    keterangan: z.string().trim().min(3).max(500),
  }).safeParse({
    id_varian: teks(formData, "id_varian"),
    jenis: teks(formData, "jenis"),
    jumlah: teks(formData, "jumlah"),
    keterangan: teks(formData, "keterangan"),
  });
  if (!data.success) gagal("/petugas", "data-stok");

  try {
    await prisma.$transaction(async (tx) => {
      if (data.data.jenis === "stok_masuk") {
        await tx.varian_produk.update({
          where: { id_varian: data.data.id_varian },
          data: { stok_fisik: { increment: data.data.jumlah } },
        });
      } else {
        const hasil = await tx.$queryRaw<{ id_varian: string }[]>(
          Prisma.sql`UPDATE "varian_produk"
            SET "stok_fisik" = "stok_fisik" - ${data.data.jumlah}
            WHERE "id_varian" = ${data.data.id_varian}::uuid
              AND "stok_fisik" - "stok_dipesan" >= ${data.data.jumlah}
            RETURNING "id_varian"`,
        );
        if (hasil.length !== 1) throw new DomainError("stok-tersedia-kurang");
      }

      await tx.mutasi_stok.create({
        data: {
          id_varian: data.data.id_varian,
          id_pengguna: petugas.id_pengguna,
          jenis: data.data.jenis as JenisMutasi,
          jumlah: data.data.jumlah,
          keterangan: data.data.keterangan,
        },
      });
    });
  } catch (error) {
    if (error instanceof DomainError) gagal("/petugas", error.code);
    throw error;
  }
  perbaruiHalamanOperasional();
  redirect("/petugas?stok-diperbarui=1");
}

export async function verifikasiPembayaran(formData: FormData) {
  const admin = await requireRole(Peran.admin);
  const data = z.object({
    id_pembayaran: uuid,
    keputusan: z.enum(["sah", "ditolak"]),
    catatan: z.string().trim().max(1000).optional(),
  }).safeParse({
    id_pembayaran: teks(formData, "id_pembayaran"),
    keputusan: teks(formData, "keputusan"),
    catatan: teks(formData, "catatan") || undefined,
  });
  if (!data.success) gagal("/admin/pembayaran", "data");

  try {
    await prisma.$transaction(async (tx) => {
      const pembayaranAwal = await tx.pembayaran.findUnique({
        where: { id_pembayaran: data.data.id_pembayaran },
      });
      if (!pembayaranAwal) {
        throw new DomainError("pembayaran-sudah-diproses");
      }
      const terkunci = await kunciPesanan(tx, pembayaranAwal.id_pesanan);
      if (!terkunci) throw new DomainError("pesanan-tidak-ditemukan");
      const pembayaran = await tx.pembayaran.findUnique({
        where: { id_pembayaran: data.data.id_pembayaran },
      });
      if (
        !pembayaran ||
        pembayaran.metode_pembayaran !== MetodePembayaran.transfer_manual ||
        pembayaran.status_bayar !== StatusBayar.menunggu
      ) {
        throw new DomainError("pembayaran-sudah-diproses");
      }
      const pesanan = await tx.pesanan.findUnique({
        where: { id_pesanan: pembayaran.id_pesanan },
      });
      if (!pesanan || pesanan.status_pesanan !== StatusPesanan.menunggu_verifikasi) {
        throw new DomainError("status-pesanan-tidak-sesuai");
      }
      const sekarang = new Date();
      const perubahan = await tx.pembayaran.updateMany({
        where: {
          id_pembayaran: pembayaran.id_pembayaran,
          status_bayar: StatusBayar.menunggu,
        },
        data: {
          status_bayar: data.data.keputusan as StatusBayar,
          id_verifikator: admin.id_pengguna,
          tanggal_verifikasi: sekarang,
          catatan: data.data.catatan,
        },
      });
      if (perubahan.count !== 1) throw new DomainError("pembayaran-sudah-diproses");

      const pesananDiubah = await tx.pesanan.updateMany({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_pesanan: StatusPesanan.menunggu_verifikasi,
        },
        data:
          data.data.keputusan === "sah"
            ? { status_pesanan: StatusPesanan.diproses }
            : {
                status_pesanan: StatusPesanan.menunggu_pembayaran,
                batas_bayar: new Date(sekarang.getTime() + 24 * 60 * 60 * 1000),
              },
      });
      if (pesananDiubah.count !== 1) {
        throw new DomainError("status-pesanan-tidak-sesuai");
      }
    });
  } catch (error) {
    if (error instanceof DomainError) gagal("/admin/pembayaran", error.code);
    throw error;
  }
  perbaruiHalamanOperasional();
  redirect("/admin/pembayaran?terverifikasi=1");
}

export async function mulaiPengiriman(formData: FormData) {
  const petugas = await requireRole(Peran.petugas);
  const data = z.object({
    id_pesanan: uuid,
    kurir: z.string().trim().min(2).max(100),
    no_resi: z.string().trim().min(2).max(100),
  }).safeParse({
    id_pesanan: teks(formData, "id_pesanan"),
    kurir: teks(formData, "kurir"),
    no_resi: teks(formData, "no_resi"),
  });
  if (!data.success) gagal("/petugas/pengiriman", "data");

  try {
    await prisma.$transaction(async (tx) => {
      const terkunci = await kunciPesanan(tx, data.data.id_pesanan);
      if (!terkunci) throw new DomainError("pesanan-tidak-ditemukan");
      const pesanan = await tx.pesanan.findUnique({
        where: { id_pesanan: data.data.id_pesanan },
        include: {
          detail_pesanan: { orderBy: { id_varian: "asc" } },
          pengiriman: true,
          pembayaran: {
            where: { status_bayar: StatusBayar.sah },
            select: { id_pembayaran: true },
          },
        },
      });
      if (
        !pesanan ||
        pesanan.pengiriman ||
        pesanan.pembayaran.length === 0 ||
        pesanan.status_pesanan !== StatusPesanan.diproses
      ) {
        throw new DomainError("pesanan-belum-diproses");
      }

      const dibuat = await tx.pesanan.updateMany({
        where: {
          id_pesanan: pesanan.id_pesanan,
          status_pesanan: StatusPesanan.diproses,
        },
        data: { status_pesanan: StatusPesanan.diproses },
      });
      if (dibuat.count !== 1) throw new DomainError("pesanan-berubah");

      for (const item of pesanan.detail_pesanan) {
        const terkirim = await potongStokFisikTerkirim(
          tx,
          item.id_varian,
          item.jumlah,
        );
        if (!terkirim) throw new DomainError("stok-reservasi-tidak-valid");
        await tx.mutasi_stok.create({
          data: {
            id_varian: item.id_varian,
            id_pengguna: petugas.id_pengguna,
            id_pesanan: pesanan.id_pesanan,
            jenis: JenisMutasi.pengiriman,
            jumlah: item.jumlah,
            keterangan: `Stok dikurangi saat pesanan dikirim (${data.data.no_resi}).`,
          },
        });
      }

      await tx.pengiriman.create({
        data: {
          id_pesanan: pesanan.id_pesanan,
          id_petugas: petugas.id_pengguna,
          kurir: data.data.kurir,
          no_resi: data.data.no_resi,
          status_kirim: StatusKirim.dikirim,
        },
      });
    });
  } catch (error) {
    if (error instanceof DomainError) gagal("/petugas/pengiriman", error.code);
    throw error;
  }
  perbaruiHalamanOperasional();
  redirect("/petugas/pengiriman?dikirim=1");
}

export async function lanjutkanStatusKirim(formData: FormData) {
  await requireRole(Peran.petugas);
  const data = z.object({
    id_pengiriman: uuid,
    status_selanjutnya: z.enum(["dalam_perjalanan", "diterima"]),
  }).safeParse({
    id_pengiriman: teks(formData, "id_pengiriman"),
    status_selanjutnya: teks(formData, "status_selanjutnya"),
  });
  if (!data.success) gagal("/petugas/pengiriman", "data");

  const sebelumnya =
    data.data.status_selanjutnya === StatusKirim.dalam_perjalanan
      ? StatusKirim.dikirim
      : StatusKirim.dalam_perjalanan;
  try {
    await prisma.$transaction(async (tx) => {
      const perubahan = await tx.pengiriman.updateMany({
        where: {
          id_pengiriman: data.data.id_pengiriman,
          status_kirim: sebelumnya,
        },
        data: {
          status_kirim: data.data.status_selanjutnya,
          ...(data.data.status_selanjutnya === StatusKirim.diterima
            ? { tanggal_diterima: new Date() }
            : {}),
        },
      });
      if (perubahan.count !== 1) throw new DomainError("status-kirim-tidak-valid");

      if (data.data.status_selanjutnya === StatusKirim.diterima) {
        const pengiriman = await tx.pengiriman.findUniqueOrThrow({
          where: { id_pengiriman: data.data.id_pengiriman },
          select: { id_pesanan: true },
        });
        const pesanan = await tx.pesanan.updateMany({
          where: {
            id_pesanan: pengiriman.id_pesanan,
            status_pesanan: StatusPesanan.diproses,
          },
          data: { status_pesanan: StatusPesanan.selesai },
        });
        if (pesanan.count !== 1) {
          throw new DomainError("status-pesanan-tidak-valid");
        }
      }
    });
  } catch (error) {
    if (error instanceof DomainError) {
      gagal("/petugas/pengiriman", error.code);
    }
    throw error;
  }
  perbaruiHalamanOperasional();
  redirect("/petugas/pengiriman?status-diperbarui=1");
}
