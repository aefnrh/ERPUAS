import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { modelKlasik } from "@/components/tumbler";
import { PilihVarian } from "@/components/pilih-varian";
import { rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { currentUser, requireCustomer } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function ProdukPage({ params }: { params: Promise<{ id: string }> }) {
  const akun = await currentUser();
  if (akun && akun.peran !== "pelanggan") redirect("/dashboard");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  await batalkanPesananKedaluwarsa();
  const produk = await prisma.produk.findFirst({
    where: { id_produk: id, aktif: true },
    include: { varian_produk: { orderBy: [{ harga: "asc" }] } },
  });
  if (!produk?.varian_produk.length) notFound();
  // Model klasik: gabungkan warna dan ukuran dari semua produk klasik.
  const klasik = modelKlasik(produk.nama_produk);
  const gabungan = klasik
    ? (await prisma.produk.findMany({ where: { aktif: true }, include: { varian_produk: true } })).filter((p) => modelKlasik(p.nama_produk))
    : [produk];
  const semuaVarian = gabungan
    .flatMap((p) => p.varian_produk.map((v) => ({ ...v, nama: p.nama_produk })))
    .sort((x, y) => Number(x.harga) - Number(y.harga));
  const pelanggan = akun ? await requireCustomer() : null;
  const keranjang = pelanggan
    ? await prisma.item_keranjang.findMany({ where: { id_pelanggan: pelanggan.id_pelanggan } })
    : [];

  const nilai = await prisma.ulasan.aggregate({ where: { id_produk: { in: gabungan.map((p) => p.id_produk) } }, _avg: { rating: true }, _count: true });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Detail produk</p><h1>{klasik ? "Gluglu Classic" : produk.nama_produk}</h1></div>
        <Link className="button secondary" href="/#produk">Kembali ke katalog</Link>
      </header>
      <p className="muted">{klasik ? "Pilih warna dan ukuran yang Anda inginkan." : produk.deskripsi}</p>
      <p>
        {nilai._count > 0
          ? `★ ${nilai._avg.rating?.toFixed(1)} dari 5 (${nilai._count} ulasan)`
          : "Belum ada ulasan"}
      </p>
      <PilihVarian
        pelanggan={Boolean(pelanggan)}
        varian={semuaVarian.map((v) => ({
          nama: v.nama,
          id: v.id_varian,
          warna: v.warna,
          ukuran: v.ukuran,
          harga: rupiah(v.harga),
          tersedia: v.stok_fisik - v.stok_dipesan,
          diKeranjang: keranjang.find((k) => k.id_varian === v.id_varian)?.jumlah ?? 0,
        }))}
      />
    </main>
  );
}
