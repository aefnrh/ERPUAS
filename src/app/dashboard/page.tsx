import { Peran } from "@prisma/client";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/permissions";

export default async function DashboardRedirect() {
  const pengguna = await requireUser();
  const tujuan: Record<Peran, string> = {
    pelanggan: "/pesanan",
    admin: "/admin",
    petugas: "/petugas",
    pemilik: "/pemilik/laporan",
  };
  redirect(tujuan[pengguna.peran]);
}
