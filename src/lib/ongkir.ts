// Tarif dari RajaOngkir (Komerce). Ongkir disimpan menyatu di pesanan.total.
import { prisma } from "@/lib/prisma";

export type Tarif = { kode: string; nama: string; estimasi: string; harga: number };
export type BarangKirim = { jumlah: number; nama: string; harga: number };

const API = "https://rajaongkir.komerce.id/api/v1";

async function panggil(path: string, init: RequestInit & { next?: { revalidate: number } }) {
  const res = await fetch(`${API}${path}`, { ...init, signal: AbortSignal.timeout(10_000) });
  const data = await res.json();
  if (res.status === 404) return [];
  if (!res.ok || !Array.isArray(data.data)) {
    throw new Error(`RajaOngkir gagal: ${res.status} ${data.meta?.message ?? ""}`);
  }
  return data.data as Record<string, unknown>[];
}

export async function ambilTarif(kodePos: string, barang: BarangKirim[]): Promise<Tarif[]> {
  const kunci = process.env.RAJAONGKIR_API_KEY;
  const asal = process.env.RAJAONGKIR_ORIGIN_ID;
  if (!kunci || !asal) throw new Error("Konfigurasi RajaOngkir belum lengkap.");
  const berat = Number(process.env.BERAT_PRODUK_GRAM) || 500;

  // Kode pos -> ID tujuan, disimpan sehari agar hemat kuota
  const wilayah = await panggil(`/destination/domestic-destination?search=${encodeURIComponent(kodePos)}&limit=10`, {
    headers: { key: kunci },
    next: { revalidate: 86400 },
  });
  const tujuan = wilayah.find((w) => String(w.zip_code) === kodePos);
  if (!tujuan) return [];

  const hasil = await panggil("/calculate/domestic-cost", {
    method: "POST",
    headers: { key: kunci, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      origin: asal,
      destination: String(tujuan.id),
      weight: String(barang.reduce((n, b) => n + b.jumlah * berat, 0)),
      courier: process.env.RAJAONGKIR_COURIERS || "jne:jnt:sicepat",
      price: "lowest",
    }),
    cache: "no-store",
  });

  const gratisMulai = Number(process.env.GRATIS_ONGKIR_MIN) || 0;
  const gratis = gratisMulai > 0 && barang.reduce((n, b) => n + b.harga * b.jumlah, 0) >= gratisMulai;
  return hasil
    .map((p) => ({
      kode: `${p.code}:${p.service}`,
      nama: `${p.name} ${p.service}`,
      estimasi: String(p.etd ?? ""),
      harga: Math.round(Number(p.cost)),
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