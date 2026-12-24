import { JenisMutasi, Peran } from "@prisma/client";
import { FilterBar } from "@/components/filter-bar";
import { tanggal } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const pilihan = Object.values(JenisMutasi).map((nilai) => ({
  nilai,
  label: nilai.replaceAll("_", " "),
}));

export default async function AdminMutasiPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; jenis?: string }>;
}) {
  await requireRole(Peran.admin);
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const jenis = Object.values(JenisMutasi).find((nilai) => nilai === query.jenis);
  const mutasi = await prisma.mutasi_stok.findMany({
    where: {
      ...(jenis ? { jenis } : {}),
      ...(q
        ? {
            OR: [
              { keterangan: { contains: q, mode: "insensitive" } },
              { varian_produk: { produk: { nama_produk: { contains: q, mode: "insensitive" } } } },
              { varian_produk: { ukuran: { contains: q, mode: "insensitive" } } },
              { varian_produk: { warna: { contains: q, mode: "insensitive" } } },
              { pengguna: { nama: { contains: q, mode: "insensitive" } } },
              { pengguna: { email: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: { pengguna: true, varian_produk: { include: { produk: true } } },
    orderBy: { waktu: "desc" },
    take: 200,
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Persediaan</p><h1>Mutasi stok</h1></div>
        <a className="button secondary" href="/admin">Kembali ke operasional</a>
      </header>
      <FilterBar action="/admin/mutasi" query={query} placeholder="Produk, ukuran, warna, petugas, keterangan" filters={[{ name: "jenis", label: "Jenis mutasi", options: pilihan }]} />
      {mutasi.length ? (
        <div className="table-region" tabIndex={0} role="region" aria-label="Riwayat mutasi stok">
          <table className="data-table">
            <caption>Perubahan stok fisik, terbaru hingga 200 catatan</caption>
            <thead><tr><th scope="col">Waktu</th><th scope="col">Varian</th><th scope="col">Jenis</th><th scope="col">Jumlah</th><th scope="col">Petugas</th><th scope="col">Keterangan</th></tr></thead>
            <tbody>
              {mutasi.map((item) => (
                <tr key={item.id_mutasi}>
                  <td data-label="Waktu">{tanggal(item.waktu)}</td>
                  <td data-label="Varian">{item.varian_produk.produk.nama_produk} · {item.varian_produk.ukuran} · {item.varian_produk.warna}</td>
                  <td data-label="Jenis">{item.jenis.replaceAll("_", " ")}</td>
                  <td data-label="Jumlah">{item.jenis === JenisMutasi.stok_masuk ? "+" : "−"}{item.jumlah}</td>
                  <td data-label="Petugas">{item.pengguna.nama}</td>
                  <td data-label="Keterangan">{item.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state card">Belum ada mutasi yang sesuai pencarian.</p>}
    </main>
  );
}
