import { PrismaPg } from "@prisma/adapter-pg";
import { JenisMutasi, PrismaClient, Peran } from "@prisma/client";
import bcrypt from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL wajib diisi untuk menjalankan seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const akunSeed = [
  {
    nama: "Pelanggan Contoh",
    email: "pelanggan@tumblergluglu.local",
    peran: Peran.pelanggan,
    envPassword: "SEED_PELANGGAN_PASSWORD",
  },
  {
    nama: "Admin Contoh",
    email: "admin@tumblergluglu.local",
    peran: Peran.admin,
    envPassword: "SEED_ADMIN_PASSWORD",
  },
  {
    nama: "Petugas Contoh",
    email: "petugas@tumblergluglu.local",
    peran: Peran.petugas,
    envPassword: "SEED_PETUGAS_PASSWORD",
  },
  {
    nama: "Pemilik Contoh",
    email: "pemilik@tumblergluglu.local",
    peran: Peran.pemilik,
    envPassword: "SEED_PEMILIK_PASSWORD",
  },
] as const;

async function main() {
  const penggunaPelanggan = [];
  let penggunaAdminId: string | undefined;

  for (const akun of akunSeed) {
    const kataSandi = process.env[akun.envPassword];
    if (!kataSandi) {
      throw new Error(`${akun.envPassword} wajib diisi untuk menjalankan seed.`);
    }

    const kataSandiHash = await bcrypt.hash(kataSandi, 12);
    const pengguna = await prisma.pengguna.upsert({
      where: { email: akun.email },
      update: {},
      create: {
        nama: akun.nama,
        email: akun.email,
        kata_sandi_hash: kataSandiHash,
        peran: akun.peran,
      },
    });

    if (akun.peran === Peran.pelanggan) {
      penggunaPelanggan.push(pengguna);
    }
    if (akun.peran === Peran.admin) {
      penggunaAdminId = pengguna.id_pengguna;
    }
  }

  if (!penggunaAdminId) {
    throw new Error("Akun admin seed tidak berhasil dibuat.");
  }

  const produkContoh = [
    {
      id_produk: "ce7ca011-395d-4c8c-9844-f257fd94f65b",
      nama_produk: "Gluglu Termal",
      deskripsi: "Tumbler baja tahan karat berdinding ganda untuk minuman panas dan dingin.",
      varian: [
        { ukuran: "500 ml", warna: "Sage", harga: "129000.00", stok_fisik: 18 },
        { ukuran: "750 ml", warna: "Midnight", harga: "159000.00", stok_fisik: 12 },
      ],
    },
    {
      id_produk: "8739672d-3422-478f-9575-4bdb8741cf82",
      nama_produk: "Gluglu Sport",
      deskripsi: "Botol minum ringan dengan tutup praktis untuk aktivitas harian.",
      varian: [
        { ukuran: "650 ml", warna: "Coral", harga: "99000.00", stok_fisik: 15 },
        { ukuran: "900 ml", warna: "Ocean", harga: "119000.00", stok_fisik: 10 },
      ],
    },
  ] as const;

  for (const data of produkContoh) {
    const produk = await prisma.produk.upsert({
      where: { id_produk: data.id_produk },
      update: {},
      create: {
        id_produk: data.id_produk,
        nama_produk: data.nama_produk,
        deskripsi: data.deskripsi,
      },
    });

    for (const varian of data.varian) {
      await prisma.$transaction(async (tx) => {
        const varianTersimpan = await tx.varian_produk.findUnique({
          where: {
            id_produk_ukuran_warna: {
              id_produk: produk.id_produk,
              ukuran: varian.ukuran,
              warna: varian.warna,
            },
          },
        });
        const varianTersimpanSetelahUpsert = await tx.varian_produk.upsert({
          where: {
            id_produk_ukuran_warna: {
              id_produk: produk.id_produk,
              ukuran: varian.ukuran,
              warna: varian.warna,
            },
          },
          update: {},
          create: {
            id_produk: produk.id_produk,
            ukuran: varian.ukuran,
            warna: varian.warna,
            harga: varian.harga,
            stok_fisik: varian.stok_fisik,
          },
        });

        if (!varianTersimpan && varian.stok_fisik > 0) {
          await tx.mutasi_stok.create({
            data: {
              id_varian: varianTersimpanSetelahUpsert.id_varian,
              id_pengguna: penggunaAdminId,
              jenis: JenisMutasi.stok_masuk,
              jumlah: varian.stok_fisik,
              keterangan: "Stok awal dari data seed.",
            },
          });
        }
      });
    }
  }

  for (const pengguna of penggunaPelanggan) {
    await prisma.pelanggan.upsert({
      where: { id_pengguna: pengguna.id_pengguna },
      update: {},
      create: {
        id_pengguna: pengguna.id_pengguna,
        no_telepon: "081234567890",
        alamat: "Jl. Contoh No. 1, Jakarta",
      },
    });
  }
}

main().finally(async () => {
  await prisma.$disconnect();
});
