"use server";

import bcrypt from "bcryptjs";
import { Peran, Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole, requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const daftarSchema = z.object({
  nama: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  no_telepon: z.string().trim().min(6).max(30),
  alamat: z.string().trim().min(8).max(2000),
  password: z.string().min(8).max(128),
});

export async function daftarPelanggan(formData: FormData) {
  const data = daftarSchema.safeParse(Object.fromEntries(formData));
  if (!data.success) redirect("/daftar?error=data");

  const email = data.data.email.toLowerCase();
  const existing = await prisma.pengguna.findUnique({ where: { email } });
  if (existing) redirect("/daftar?error=email-terdaftar");

  const kata_sandi_hash = await bcrypt.hash(data.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const pengguna = await tx.pengguna.create({
        data: {
          nama: data.data.nama,
          email,
          kata_sandi_hash,
          peran: Peran.pelanggan,
        },
      });
      await tx.pelanggan.create({
        data: {
          id_pengguna: pengguna.id_pengguna,
          no_telepon: data.data.no_telepon,
          alamat: data.data.alamat,
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect("/daftar?error=email-terdaftar");
    }
    throw error;
  }

  redirect("/login?terdaftar=1");
}

const profilSchema = daftarSchema.pick({ no_telepon: true, alamat: true });

export async function lengkapiProfil(formData: FormData) {
  const pengguna = await requireRole(Peran.pelanggan);
  const data = profilSchema.safeParse(Object.fromEntries(formData));
  if (!data.success) redirect("/lengkapi-profil?error=data");

  // upsert: aman bila tombol terkirim dua kali; data lama tidak ditimpa.
  await prisma.pelanggan.upsert({
    where: { id_pengguna: pengguna.id_pengguna },
    create: { id_pengguna: pengguna.id_pengguna, ...data.data },
    update: {},
  });
  redirect("/#produk");
}

const ubahKataSandiSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export async function ubahKataSandi(formData: FormData) {
  const pengguna = await requireUser();
  const data = ubahKataSandiSchema.safeParse(Object.fromEntries(formData));
  if (!data.success) redirect("/akun/kata-sandi?error=data");

  const record = await prisma.pengguna.findUnique({
    where: { id_pengguna: pengguna.id_pengguna },
    select: { kata_sandi_hash: true },
  });
  if (!record) redirect("/login");

  const cocok = await bcrypt.compare(data.data.currentPassword, record.kata_sandi_hash);
  if (!cocok) redirect("/akun/kata-sandi?error=sandi-salah");

  const kata_sandi_hash = await bcrypt.hash(data.data.newPassword, 12);
  await prisma.pengguna.update({
    where: { id_pengguna: pengguna.id_pengguna },
    data: { kata_sandi_hash },
  });
  redirect("/akun/kata-sandi?berhasil=1");
}
