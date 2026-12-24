import Link from "next/link";
import { redirect } from "next/navigation";
import { Efek } from "@/components/efek";
import { FilterBar } from "@/components/filter-bar";
import { HeroSlider } from "@/components/hero-slider";
import { Tumbler, temaWarna } from "@/components/tumbler";
import { currentUser } from "@/lib/permissions";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

type Query = Promise<{ q?: string; ukuran?: string; warna?: string }>;

export default async function KatalogPage({
  searchParams,
}: {
  searchParams: Query;
}) {
  // Staf (admin, petugas, pemilik) tidak berbelanja: arahkan ke ruang kerjanya.
  const akun = await currentUser();
  if (akun && akun.peran !== "pelanggan") redirect("/dashboard");

  const query = await searchParams;
  await batalkanPesananKedaluwarsa();

  const q = query.q?.trim().slice(0, 100);
  const produk = await prisma.produk.findMany({
    where: {
      aktif: true,
      ...(q
        ? {
            OR: [
              { nama_produk: { contains: q, mode: "insensitive" } },
              { deskripsi: { contains: q, mode: "insensitive" } },
              { varian_produk: { some: { warna: { contains: q, mode: "insensitive" } } } },
              { varian_produk: { some: { ukuran: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {}),
      varian_produk: {
        some: {
          ...(query.ukuran ? { ukuran: query.ukuran.slice(0, 40) } : {}),
          ...(query.warna ? { warna: query.warna.slice(0, 60) } : {}),
        },
      },
    },
    include: {
      varian_produk: {
        where: {
          ...(query.ukuran ? { ukuran: query.ukuran.slice(0, 40) } : {}),
          ...(query.warna ? { warna: query.warna.slice(0, 60) } : {}),
        },
        orderBy: [{ harga: "asc" }],
      },
    },
    orderBy: { nama_produk: "asc" },
  });
  const [ukuran, warna] = await Promise.all([
    prisma.varian_produk.findMany({
      distinct: ["ukuran"],
      select: { ukuran: true },
      orderBy: { ukuran: "asc" },
    }),
    prisma.varian_produk.findMany({
      distinct: ["warna"],
      select: { warna: true },
      orderBy: { warna: "asc" },
    }),
  ]);
  // Etalase memakai satu varian per warna, maksimal 6.
  const semua = produk.flatMap((item) =>
        item.varian_produk.map((v) => ({
            id: String(v.id_varian),
            nama: item.nama_produk,
            warna: v.warna,
            deskripsi: item.deskripsi ?? "",
            harga: rupiah(v.harga),
        })),
  );
  const slides = [...new Map(semua.map((v) => [v.warna, v])).values()].slice(0, 6);

  return (
    <main id="konten" className="toko">
      {slides.length > 0 && <HeroSlider slides={slides} />}

      <div className="jalan" aria-hidden="true">
        <div>{"Gluglu • Tetap dingin • Tetap hangat • Bawa ke mana saja • ".repeat(8)}</div>
      </div>


      <section className="catalog-section" id="produk" aria-labelledby="judul-produk">
        <div className="page-heading">
          <div>
            <p className="eyebrow">Koleksi Gluglu</p>
            <h2 id="judul-produk">Pilih teman minummu</h2>
          </div>
          <p className="muted">
            {produk.reduce((jumlah, item) => jumlah + item.varian_produk.length, 0)} varian tersedia
          </p>
        </div>

        <FilterBar
          action="/"
          query={query}
          placeholder="Nama produk, warna, atau ukuran"
          filters={[
            {
              name: "ukuran",
              label: "Ukuran",
              options: ukuran.map((item) => ({ nilai: item.ukuran, label: item.ukuran })),
            },
            {
              name: "warna",
              label: "Warna",
              options: warna.map((item) => ({ nilai: item.warna, label: item.warna })),
            },
          ]}
        />
        <div className="product-grid">
          {produk.map((item) => {
            const utama = item.varian_produk.find((v) => v.stok_fisik > v.stok_dipesan) ?? item.varian_produk[0];
            const habis = item.varian_produk.every((v) => v.stok_fisik <= v.stok_dipesan);
            return (
              <article className="product-card" key={item.id_produk} style={{ background: temaWarna(utama.warna).bg }}>
                <div className="product-art" aria-hidden="true"><Tumbler warna={utama.warna} /></div>
                <div className="product-body">
                  <h3>{item.nama_produk}</h3>
                  <p className="muted">{item.deskripsi}</p>
                  <div className="product-meta">
                    {[...new Set(item.varian_produk.map((v) => v.warna))].map((w) => <span className="pill" key={w}>{w}</span>)}
                    {habis && <span className="status error">Stok habis</span>}
                  </div>
                  <p className="product-price">Mulai {rupiah(item.varian_produk[0].harga)}</p>
                  <Link className="button primary wide" href={`/produk/${item.id_produk}`}>Pilih varian</Link>
                </div>
              </article>
            );
          })}
        </div>
        {produk.length === 0 && (
          <p className="empty-state card">Produk tidak ditemukan. Coba ubah kata kunci atau filter.</p>
        )}
      </section>
      <Efek />
      <footer className="page-footer"><strong aria-hidden="true">GLUGLU</strong>Tumbler Gluglu · Toko tumbler UMKM Indonesia</footer>
    </main>
  );
}
