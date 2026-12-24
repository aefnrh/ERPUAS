import { JenisMutasi, Peran } from "@prisma/client";
import { aturStok } from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { tanggal } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MemuatForm } from "@/components/memuat-aksi";

const pilihanJenis = Object.values(JenisMutasi).map((nilai) => ({
  nilai,
  label: nilai.replaceAll("_", " "),
}));

export default async function GudangPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; jenis?: string; error?: string; "stok-diperbarui"?: string }>;
}) {
  const petugas = await requireRole(Peran.petugas);
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const jenis = Object.values(JenisMutasi).find((nilai) => nilai === query.jenis);
  const varian = await prisma.varian_produk.findMany({
    where: q
      ? {
          OR: [
            { produk: { nama_produk: { contains: q, mode: "insensitive" } } },
            { ukuran: { contains: q, mode: "insensitive" } },
            { warna: { contains: q, mode: "insensitive" } },
          ],
        }
      : {},
    include: { produk: true },
    orderBy: [{ produk: { nama_produk: "asc" } }, { ukuran: "asc" }],
  });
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
            ],
          }
        : {}),
    },
    include: { varian_produk: { include: { produk: true } }, pengguna: true },
    orderBy: { waktu: "desc" },
    take: 100,
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Gudang</p><h1>Persediaan Gluglu</h1></div>
        <a className="button secondary" href="/petugas/pengiriman">Kelola pengiriman</a>
      </header>
      {query.error && <p className="notice error" role="alert">{query.error === "stok-tersedia-kurang" ? "Stok keluar melebihi stok tersedia. Unit yang dipesan tidak dapat dikeluarkan manual." : "Data mutasi stok tidak valid."}</p>}
      {query["stok-diperbarui"] && <p className="notice success" role="status">Mutasi stok tersimpan.</p>}

      <section className="card panel" aria-labelledby="judul-kelola-stok">
        <h2 id="judul-kelola-stok">Catat perubahan stok fisik</h2>
        <p className="muted">Stok tersedia = stok fisik − stok dipesan. Stok keluar manual tidak dapat mengambil unit yang sudah dipesan.</p>
        <form action={aturStok} className="form-grid">
          <label className="field"><span>Varian tumbler</span>
            <select name="id_varian" required defaultValue="">
              <option value="" disabled>Pilih varian</option>
              {varian.map((item) => <option key={item.id_varian} value={item.id_varian}>{item.produk.nama_produk} · {item.ukuran} · {item.warna} · tersedia {item.stok_fisik - item.stok_dipesan}</option>)}
            </select>
          </label>
          <label className="field"><span>Jenis mutasi</span><select name="jenis" required><option value="stok_masuk">Stok masuk</option><option value="stok_keluar_manual">Stok keluar manual</option></select></label>
          <label className="field"><span>Jumlah unit</span><input type="number" name="jumlah" min={1} max={100000} step={1} required /></label>
          <label className="field"><span>Keterangan</span><input name="keterangan" minLength={3} maxLength={500} required /></label>
          <button className="button primary" type="submit">Simpan mutasi</button>
          <MemuatForm />
        </form>
      </section>

      <section aria-labelledby="judul-stok">
        <div className="page-heading">
          <div><p className="eyebrow">Peringatan minimum</p><h2 id="judul-stok">Stok varian</h2></div>
          <p className="muted">{varian.length} varian · {petugas.nama}</p>
        </div>
        <FilterBar action="/petugas" query={query} placeholder="Cari produk, ukuran, warna" filters={[{ name: "jenis", label: "Jenis mutasi", options: pilihanJenis }]} />
        {varian.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Stok fisik dan stok tersedia">
            <table className="data-table">
              <caption>Varian dengan stok tersedia dihitung setelah reservasi pesanan</caption>
              <thead><tr><th scope="col">Produk</th><th scope="col">Ukuran & warna</th><th scope="col">Stok fisik</th><th scope="col">Dipesan</th><th scope="col">Tersedia</th><th scope="col">Peringatan</th></tr></thead>
              <tbody>
                {varian.map((item) => {
                  const tersedia = item.stok_fisik - item.stok_dipesan;
                  return (
                    <tr key={item.id_varian}>
                      <td data-label="Produk">{item.produk.nama_produk}</td>
                      <td data-label="Ukuran & warna">{item.ukuran} · {item.warna}</td>
                      <td data-label="Stok fisik">{item.stok_fisik}</td>
                      <td data-label="Dipesan">{item.stok_dipesan}</td>
                      <td data-label="Tersedia">{tersedia}</td>
                      <td data-label="Peringatan">{tersedia <= item.stok_minimum ? <StatusBadge value="menunggu" /> : <StatusBadge value="sah" />}{tersedia <= item.stok_minimum ? " ≤ minimum " + item.stok_minimum : " Aman"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="empty-state card">Varian tidak ditemukan.</p>}
      </section>

      <section aria-labelledby="judul-riwayat-stok">
        <h2 id="judul-riwayat-stok">Riwayat perubahan stok</h2>
        {mutasi.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Riwayat mutasi persediaan">
            <table className="data-table">
              <caption>Mutasi stok terbaru</caption>
              <thead><tr><th scope="col">Waktu</th><th scope="col">Varian</th><th scope="col">Jenis</th><th scope="col">Jumlah</th><th scope="col">Petugas</th><th scope="col">Keterangan</th></tr></thead>
              <tbody>{mutasi.map((item) => (
                <tr key={item.id_mutasi}>
                  <td data-label="Waktu">{tanggal(item.waktu)}</td>
                  <td data-label="Varian">{item.varian_produk.produk.nama_produk} · {item.varian_produk.ukuran} · {item.varian_produk.warna}</td>
                  <td data-label="Jenis">{item.jenis.replaceAll("_", " ")}</td>
                  <td data-label="Jumlah">{item.jenis === JenisMutasi.stok_masuk ? "+" : "−"}{item.jumlah}</td>
                  <td data-label="Petugas">{item.pengguna.nama}</td>
                  <td data-label="Keterangan">{item.keterangan}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="empty-state card">Belum ada riwayat stok yang sesuai.</p>}
      </section>
    </main>
  );
}
