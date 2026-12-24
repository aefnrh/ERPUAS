import Link from "next/link";
import { redirect } from "next/navigation";
import { tambahKeranjang } from "@/app/actions/erp";
import { Efek } from "@/components/efek";
import { FilterBar } from "@/components/filter-bar";
import { HeroSlider } from "@/components/hero-slider";
import { Tumbler, temaWarna } from "@/components/tumbler";
import { currentUser, requireCustomer } from "@/lib/permissions";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { MemuatForm } from "@/components/memuat-aksi";

type Query = Promise<{ q?: string; ukuran?: string; warna?: string; error?: string }>;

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
  const pelanggan =
    akun?.peran === "pelanggan" ? await requireCustomer() : null;
  const itemKeranjang = pelanggan
    ? await prisma.item_keranjang.findMany({
        where: { id_pelanggan: pelanggan.id_pelanggan },
        select: { id_varian: true, jumlah: true },
      })
    : [];
  const jumlahDiKeranjang = new Map(
    itemKeranjang.map((item) => [item.id_varian, item.jumlah]),
  );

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
        {query.error && (
          <p className="notice error" role="alert">
            {query.error === "stok-habis"
              ? "Varian tersebut tidak tersedia untuk dibeli."
              : query.error === "stok-kurang"
                ? "Jumlah di keranjang ditambah melebihi stok yang tersedia."
                : query.error === "batas-jumlah"
                  ? "Maksimal 100 unit untuk satu varian dalam keranjang."
                  : "Data produk tidak valid."}
          </p>
        )}
        <div className="product-grid">
          {produk.flatMap((item) =>
            item.varian_produk.map((varian) => {
              const tersedia = varian.stok_fisik - varian.stok_dipesan;
              return (
                <article
                  className="product-card"
                  key={varian.id_varian}
                  style={{ background: temaWarna(varian.warna).bg }}
                >
                  <div className="product-art" aria-hidden="true">
                    <Tumbler warna={varian.warna} />
                  </div>
                  <div className="product-body">
                    <h3>{item.nama_produk}</h3>
                    <p className="muted">{item.deskripsi}</p>
                    <div className="product-meta">
                      <span className="pill">{varian.ukuran}</span>
                      <span className="pill">{varian.warna}</span>
                      {tersedia <= varian.stok_minimum && (
                        <span className="status warning">Stok menipis: {tersedia}</span>
                      )}
                    </div>
                    <p className="product-price">{rupiah(varian.harga)}</p>
                    {(jumlahDiKeranjang.get(varian.id_varian) ?? 0) > 0 && (
                      <p className="muted">
                        {jumlahDiKeranjang.get(varian.id_varian)} unit sudah di keranjang
                      </p>
                    )}
                    {tersedia < 1 ? (
                      <span className="status error">Stok habis</span>
                    ) : pelanggan ? (
                      (jumlahDiKeranjang.get(varian.id_varian) ?? 0) >= Math.min(tersedia, 100) ? (
                        <span className="status warning">Jumlah di keranjang sudah mencapai stok atau batas pembelian.</span>
                      ) : (
                        <form action={tambahKeranjang} className="inline-actions">
                          <input type="hidden" name="id_varian" value={varian.id_varian} />
                          <label className="field">
                            <span>Jumlah tambahan</span>
                            <input
                              type="number"
                              name="jumlah"
                              min={1}
                              max={Math.min(
                                tersedia - (jumlahDiKeranjang.get(varian.id_varian) ?? 0),
                                100 - (jumlahDiKeranjang.get(varian.id_varian) ?? 0),
                              )}
                              defaultValue={1}
                              required
                            />
                          </label>
                          <button className="button primary" type="submit">Tambah ke keranjang</button>
                          <MemuatForm />
                        </form>
                      )
                    ) : (
                      <Link className="button primary wide" href="/daftar">Tambah ke keranjang</Link>
                    )}
                  </div>
                </article>
              );
            }),
          )}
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
