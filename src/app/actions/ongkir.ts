"use server";

import { ambilTarif, barangKeranjang, type Tarif } from "@/lib/ongkir";
import { requireCustomer } from "@/lib/permissions";

export async function cekOngkir(kodePos: string): Promise<{ tarif?: Tarif[]; pesan?: string }> {
  const pelanggan = await requireCustomer();
  if (!/^\d{5}$/.test(kodePos)) return { pesan: "Kode pos harus 5 angka." };
  try {
    const tarif = await ambilTarif(kodePos, await barangKeranjang(pelanggan.id_pelanggan));
    return tarif.length ? { tarif } : { pesan: "Tidak ada kurir untuk kode pos ini." };
  } catch (error) {
    console.error("[ongkir]", error);
    return { pesan: "Ongkir belum bisa dihitung. Coba lagi." };
  }
}
