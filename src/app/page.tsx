import Link from "next/link";
import { redirect } from "next/navigation";
import { Efek } from "@/components/efek";
import { FilterBar } from "@/components/filter-bar";
import { HeroSlider } from "@/components/hero-slider";
import { modelKlasik, modelTumbler, Tumbler, temaWarna } from "@/components/tumbler";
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
  // Model klasik digabung jadi satu; warna dan ukuran dipilih di halaman produk.
  const klasik = produk.filter((p) => modelKlasik(p.nama_produk));
  const lainnya = produk.filter((p) => !modelKlasik(p.nama_produk));
  const varianKlasik = klasik.flatMap((p) => p.varian_produk).sort((x, y) => Number(x.harga) - Number(y.harga));
  const warnaKlasik = [...new Set(varianKlasik.map((v) => v.warna))];
  const ukuranKlasik = [...new Set(varianKlasik.map((v) => v.ukuran))];
  const contoh = varianKlasik.find((v) => v.stok_fisik > v.stok_dipesan) ?? varianKlasik[0];
  const slides = [
    ...(contoh
      ? [{ id: "klasik", label: "Classic", nama: "Gluglu Classic", warna: contoh.warna, deskripsi: `Tersedia ${warnaKlasik.length} warna dan ${ukuranKlasik.length} ukuran.`, harga: `Mulai ${rupiah(varianKlasik[0].harga)}` }]
      : []),
    ...lainnya.map((p) => ({ id: p.id_produk, label: p.nama_produk.replace(/^Gluglu\s+/i, ""), nama: p.nama_produk, warna: p.varian_produk[0].warna, deskripsi: p.deskripsi ?? "", harga: `Mulai ${rupiah(p.varian_produk[0].harga)}` })),
  ];

  // Model yang belum ada di database tampil sebagai "Segera hadir", hanya saat tanpa filter.
  const segera = q || query.ukuran || query.warna
    ? []
    : modelTumbler.filter((m) => !produk.some((p) => m.cocok.test(p.nama_produk)));
  slides.push(
    ...segera.map((m) => ({ id: `model-${m.nama}`, label: m.nama, nama: m.nama, warna: m.warna, deskripsi: m.ket, harga: "Segera hadir" })),
  );

  // Produk unggulan tampil paling awal di slider.
  const unggulan = (nama: string) => modelTumbler.some((m) => m.unggulan && m.cocok.test(nama));
  const urut = slides
    .map((s) => ({ ...s, unggulan: unggulan(s.nama) }))
    .sort((x, y) => Number(y.unggulan) - Number(x.unggulan));

  return (
    <main id="konten" className="toko">
      {urut.length > 0 && <HeroSlider slides={urut} />}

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
          {contoh && (
            <article className="product-card" style={{ background: temaWarna(contoh.warna).bg }}>
              <div className="product-art" aria-hidden="true"><Tumbler warna={contoh.warna} /></div>
              <div className="product-body">
                <h3>Gluglu Classic</h3>
                <p className="muted">Tumbler klasik. Pilih warna dan ukuran sebelum masuk keranjang.</p>
                <div className="product-meta">
                  {warnaKlasik.map((w) => <span className="pill" key={w}>{w}</span>)}
                  {ukuranKlasik.map((u) => <span className="pill" key={u}>{u}</span>)}
                  {varianKlasik.every((v) => v.stok_fisik <= v.stok_dipesan) && <span className="status error">Stok habis</span>}
                </div>
                <p className="product-price">Mulai {rupiah(varianKlasik[0].harga)}</p>
                <Link className="button primary wide" href={`/produk/${klasik[0].id_produk}`}>Pilih warna dan ukuran</Link>
              </div>
            </article>
          )}
          {lainnya.map((item) => {
            const utama = item.varian_produk.find((v) => v.stok_fisik > v.stok_dipesan) ?? item.varian_produk[0];
            const habis = item.varian_produk.every((v) => v.stok_fisik <= v.stok_dipesan);
            return (
              <article className={unggulan(item.nama_produk) ? "product-card unggulan" : "product-card"} key={item.id_produk} style={{ background: temaWarna(utama.warna).bg }}>
                <div className="product-art" aria-hidden="true"><Tumbler warna={utama.warna} nama={item.nama_produk} /></div>
                <div className="product-body">
                  {unggulan(item.nama_produk) && <span className="best">★ Best Seller</span>}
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
          {segera.map((m) => (
            <article className={m.unggulan ? "product-card unggulan" : "product-card"} key={m.nama} style={{ background: m.bg }}>
              <div className="product-art" aria-hidden="true"><Tumbler warna={m.warna} nama={m.nama} /></div>
              <div className="product-body">
                {m.unggulan && <span className="best">★ Best Seller</span>}
                <h3>{m.nama}</h3>
                <p className="muted">{m.ket}</p>
                <div className="product-meta"><span className="pill">{m.warna}</span></div>
                <p className="product-price">Segera hadir</p>
              </div>
            </article>
          ))}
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
