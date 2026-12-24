// Tarif dari Biteship. Ongkir disimpan menyatu di pesanan.total.
import { prisma } from "@/lib/prisma";

export type Tarif = { kode: string; nama: string; estimasi: string; harga: number };
export type BarangKirim = { jumlah: number; nama: string; harga: number };

export async function ambilTarif(kodePos: string, barang: BarangKirim[]): Promise<Tarif[]> {
  const kunci = process.env.BITESHIP_API_KEY;
  const asal = Number(process.env.BITESHIP_ORIGIN_POSTAL_CODE);
  if (!kunci || !asal) throw new Error("Konfigurasi Biteship belum lengkap.");
  const berat = Number(process.env.BERAT_PRODUK_GRAM) || 500;

  const res = await fetch("https://api.biteship.com/v1/rates/couriers", {
    method: "POST",
    headers: { authorization: kunci, "content-type": "application/json" },
    body: JSON.stringify({
      origin_postal_code: asal,
      destination_postal_code: Number(kodePos),
      couriers: process.env.BITESHIP_COURIERS || "jne,jnt,sicepat",
      items: barang.map((b) => ({ name: b.nama.slice(0, 50), value: b.harga, weight: berat, quantity: b.jumlah })),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json();
  if (!res.ok || !Array.isArray(data.pricing)) throw new Error(`Biteship gagal: ${res.status} ${data.error ?? ""}`);

  const gratisMulai = Number(process.env.GRATIS_ONGKIR_MIN) || 0;
  const gratis = gratisMulai > 0 && barang.reduce((n, b) => n + b.harga * b.jumlah, 0) >= gratisMulai;
  return (data.pricing as Record<string, unknown>[])
    .map((p) => ({
      kode: `${p.courier_code}:${p.courier_service_code}`,
      nama: `${p.courier_name} ${p.courier_service_name}`,
      estimasi: String(p.duration ?? ""),
      harga: Math.round(Number(p.price)),
    }))
    .filter((t) => Number.isSafeInteger(t.harga) && t.harga > 0)
    .sort((a, b) => a.harga - b.harga)
    .map((t) => (gratis ? { ...t, harga: 0 } : t));
}

export async function barangKeranjang(id_pelanggan: string): Promise<BarangKirim[]> {
  const isi = await prisma.item_keranjang.findMany({
    where: { id_pelanggan },
    include: { varian_produk: { include: { produk: true } } },
  });
  return isi.map((i) => ({ jumlah: i.jumlah, nama: i.varian_produk.produk.nama_produk, harga: i.varian_produk.harga.toNumber() }));
}
