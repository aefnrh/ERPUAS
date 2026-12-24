import { Peran, StatusPesanan } from "@prisma/client";
import { StatusBadge } from "@/components/status-badge";
import { KepalaLaporan } from "@/components/kepala-laporan";
import { rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { bacaPeriode, type QueryPeriode } from "@/lib/periode";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const waktu = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" });

export default async function LaporanPenjualanPage({ searchParams }: { searchParams: Promise<QueryPeriode> }) {
  await requireRole(Peran.pemilik);
  await batalkanPesananKedaluwarsa();
  const periode = bacaPeriode(await searchParams);
  const pesanan = await prisma.pesanan.findMany({
    where: { tanggal_pesan: { gte: periode.mulai, lt: periode.akhir } },
    include: {
      pelanggan: { select: { pengguna: { select: { nama: true } } } },
      detail_pesanan: { include: { varian_produk: { include: { produk: true } } } },
    },
    orderBy: { tanggal_pesan: "desc" },
  });

  // Terjual = pesanan yang pembayarannya sudah sah (diproses atau selesai).
  const terjual = pesanan.filter((p) => p.status_pesanan === StatusPesanan.diproses || p.status_pesanan === StatusPesanan.selesai);
  const rekap = new Map<string, { nama: string; unit: number; nilai: number }>();
  for (const item of terjual.flatMap((p) => p.detail_pesanan)) {
    const v = item.varian_produk;
    const baris = rekap.get(item.id_varian) ?? { nama: `${v.produk.nama_produk} · ${v.ukuran} · ${v.warna}`, unit: 0, nilai: 0 };
    baris.unit += item.jumlah;
    baris.nilai += item.jumlah * item.harga_satuan.toNumber();
    rekap.set(item.id_varian, baris);
  }
  const terlaris = [...rekap.values()].sort((a, b) => b.unit - a.unit || b.nilai - a.nilai).slice(0, 10);
  const unit = [...rekap.values()].reduce((t, b) => t + b.unit, 0);
  const nilai = [...rekap.values()].reduce((t, b) => t + b.nilai, 0);

  return (
    <main id="konten" className="page-wrap">
      <KepalaLaporan judul="Laporan penjualan" alamat="/pemilik/laporan/penjualan" periode={periode} />
      <div className="stat-grid">
        <article className="stat-card"><span className="muted">Pesanan dibuat</span><strong>{pesanan.length}</strong></article>
        <article className="stat-card"><span className="muted">Pesanan terjual</span><strong>{terjual.length}</strong></article>
        <article className="stat-card"><span className="muted">Unit terjual</span><strong>{unit}</strong></article>
        <article className="stat-card"><span className="muted">Nilai penjualan</span><strong>{rupiah(nilai)}</strong></article>
      </div>
      <section className="card panel">
        <h2>Produk terlaris</h2>
        {terlaris.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Produk terlaris">
            <table className="data-table">
              <caption>10 varian dengan unit terjual terbanyak</caption>
              <thead><tr><th scope="col">Produk</th><th scope="col">Unit</th><th scope="col">Nilai</th></tr></thead>
              <tbody>{terlaris.map((b) => (
                <tr key={b.nama}><th scope="row">{b.nama}</th><td data-label="Unit">{b.unit}</td><td data-label="Nilai">{rupiah(b.nilai)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">Belum ada penjualan pada periode ini.</p>}
      </section>
      <section className="card panel">
        <h2>Daftar pesanan</h2>
        {pesanan.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Daftar pesanan">
            <table className="data-table">
              <caption>Seluruh pesanan menurut tanggal pesan</caption>
              <thead><tr>{["Tanggal", "Pelanggan", "Barang", "Status", "Total"].map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead>
              <tbody>{pesanan.map((p) => (
                <tr key={p.id_pesanan}>
                  <th scope="row">{waktu.format(p.tanggal_pesan)}<br /><small>#{p.id_pesanan.slice(0, 8)}</small></th>
                  <td data-label="Pelanggan">{p.pelanggan.pengguna.nama}</td>
                  <td data-label="Barang">{p.detail_pesanan.map((d) => `${d.varian_produk.produk.nama_produk} ${d.varian_produk.ukuran} ${d.varian_produk.warna} × ${d.jumlah}`).join(", ")}</td>
                  <td data-label="Status"><StatusBadge value={p.status_pesanan} /></td>
                  <td data-label="Total">{rupiah(p.total)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">Tidak ada pesanan pada periode ini.</p>}
      </section>
    </main>
  );
}
