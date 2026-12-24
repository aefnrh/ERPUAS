import { Peran } from "@prisma/client";
import { KepalaLaporan } from "@/components/kepala-laporan";
import { rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { bacaPeriode, type QueryPeriode } from "@/lib/periode";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const waktu = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
const namaJenis = { stok_masuk: "Stok masuk", stok_keluar_manual: "Keluar manual", pengiriman: "Pengiriman" };

export default async function LaporanPersediaanPage({ searchParams }: { searchParams: Promise<QueryPeriode> }) {
  await requireRole(Peran.pemilik);
  await batalkanPesananKedaluwarsa();
  const periode = bacaPeriode(await searchParams);
  const [varian, mutasi] = await Promise.all([
    prisma.varian_produk.findMany({ include: { produk: true }, orderBy: [{ produk: { nama_produk: "asc" } }, { ukuran: "asc" }] }),
    prisma.mutasi_stok.findMany({
      where: { waktu: { gte: periode.mulai, lt: periode.akhir } },
      include: { varian_produk: { include: { produk: true } }, pengguna: { select: { nama: true } } },
      orderBy: { waktu: "desc" },
    }),
  ]);
  const fisik = varian.reduce((t, v) => t + v.stok_fisik, 0);
  const dipesan = varian.reduce((t, v) => t + v.stok_dipesan, 0);
  const rendah = varian.filter((v) => v.stok_fisik - v.stok_dipesan <= v.stok_minimum).length;
  const nilai = varian.reduce((t, v) => t + v.harga.toNumber() * v.stok_fisik, 0);

  return (
    <main id="konten" className="page-wrap">
      <KepalaLaporan judul="Persediaan dan mutasi" alamat="/pemilik/laporan/persediaan" periode={periode} />
      <div className="stat-grid">
        <article className="stat-card"><span className="muted">Stok tersedia</span><strong>{fisik - dipesan}</strong><small>Fisik {fisik} · Dipesan {dipesan}</small></article>
        <article className="stat-card"><span className="muted">Perlu restok</span><strong>{rendah}</strong><small>Tersedia ≤ minimum</small></article>
        <article className="stat-card"><span className="muted">Nilai persediaan</span><strong>{rupiah(nilai)}</strong><small>Harga jual × stok fisik</small></article>
      </div>
      <section className="card panel">
        <h2>Stok saat ini</h2>
        <p className="muted">Kondisi terkini, tidak mengikuti filter tanggal.</p>
        <div className="table-region" tabIndex={0} role="region" aria-label="Stok saat ini">
          <table className="data-table">
            <thead><tr>{["Produk", "Fisik", "Dipesan", "Tersedia", "Minimum", "Keterangan"].map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead>
            <tbody>{varian.map((v) => (
              <tr key={v.id_varian}>
                <th scope="row">{v.produk.nama_produk} · {v.ukuran} · {v.warna}</th>
                <td data-label="Fisik">{v.stok_fisik}</td>
                <td data-label="Dipesan">{v.stok_dipesan}</td>
                <td data-label="Tersedia">{v.stok_fisik - v.stok_dipesan}</td>
                <td data-label="Minimum">{v.stok_minimum}</td>
                <td data-label="Keterangan">{v.stok_fisik - v.stok_dipesan <= v.stok_minimum ? "Perlu restok" : "Aman"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <section className="card panel">
        <h2>Mutasi stok</h2>
        {mutasi.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Mutasi stok">
            <table className="data-table">
              <thead><tr>{["Waktu", "Produk", "Jenis", "Jumlah", "Oleh", "Keterangan"].map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead>
              <tbody>{mutasi.map((m) => (
                <tr key={m.id_mutasi}>
                  <th scope="row">{waktu.format(m.waktu)}</th>
                  <td data-label="Produk">{m.varian_produk.produk.nama_produk} · {m.varian_produk.ukuran} · {m.varian_produk.warna}</td>
                  <td data-label="Jenis">{namaJenis[m.jenis]}</td>
                  <td data-label="Jumlah">{m.jumlah}</td>
                  <td data-label="Oleh">{m.pengguna.nama}</td>
                  <td data-label="Keterangan">{m.keterangan}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">Tidak ada mutasi pada periode ini.</p>}
      </section>
    </main>
  );
}
