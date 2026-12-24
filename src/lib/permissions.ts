import { Peran } from "@prisma/client";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const pengguna = await prisma.pengguna.findUnique({
    where: { id_pengguna: session.user.id },
    select: {
      id_pengguna: true,
      nama: true,
      email: true,
      peran: true,
      aktif: true,
    },
  });

  return pengguna?.aktif ? pengguna : null;
}

export async function requireUser() {
  const pengguna = await currentUser();
  if (!pengguna) redirect("/login");
  return pengguna;
}

export async function requireRole(...peran: Peran[]) {
  const pengguna = await requireUser();
  if (!peran.includes(pengguna.peran)) redirect("/akses-ditolak");
  return pengguna;
}

export async function requireCustomer() {
  // Tamu diajak mendaftar (manual atau Google), bukan sekadar disuruh masuk.
  if (!(await currentUser())) redirect("/daftar");
  const pengguna = await requireRole(Peran.pelanggan);
  const pelanggan = await prisma.pelanggan.findUnique({
    where: { id_pengguna: pengguna.id_pengguna },
    select: { id_pelanggan: true, no_telepon: true, alamat: true },
  });
  // Pendaftar lewat Google belum punya nomor telepon dan alamat.
  if (!pelanggan) redirect("/lengkapi-profil");
  return { ...pengguna, ...pelanggan };
}
