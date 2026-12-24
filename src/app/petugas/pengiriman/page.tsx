import { Peran, StatusKirim, StatusPesanan } from "@prisma/client";
import { lanjutkanStatusKirim, mulaiPengiriman } from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { tanggal } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MemuatForm } from "@/components/memuat-aksi";

const pilihanStatus = Object.values(StatusKirim).map((nilai) => ({
  nilai,
  label: nilai.replaceAll("_", " "),
}));

export default async function PengirimanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; error?: string; dikirim?: string }>;
}) {
  await requireRole(Peran.petugas);
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const status = Object.values(StatusKirim).find((nilai) => nilai === query.status);
  const pesananSiap = await prisma.pesanan.findMany({
    where: {
      status_pesanan: StatusPesanan.diproses,
      pengiriman: null,
      ...(q
        ? {
            OR: [
              { pelanggan: { pengguna: { nama: { contains: q, mode: "insensitive" } } } },
              { pelanggan: { pengguna: { email: { contains: q, mode: "insensitive" } } } },
              {
                detail_pesanan: {
                  some: {
                    varian_produk: {
                      produk: {
                        nama_produk: { contains: q, mode: "insensitive" },
                      },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    },
    include: {
      pelanggan: { include: { pengguna: true } },
      detail_pesanan: { include: { varian_produk: { include: { produk: true } } } },
    },
    orderBy: { tanggal_pesan: "asc" },
    take: 100,
  });
  const pengiriman = await prisma.pengiriman.findMany({
    where: {
      ...(status ? { status_kirim: status } : {}),
      ...(q
        ? {
            OR: [
              { no_resi: { contains: q, mode: "insensitive" } },
              { kurir: { contains: q, mode: "insensitive" } },
              { pesanan: { pelanggan: { pengguna: { nama: { contains: q, mode: "insensitive" } } } } },
              { pesanan: { pelanggan: { pengguna: { email: { contains: q, mode: "insensitive" } } } } },
            ],
          }
        : {}),
    },
    include: {
      pesanan: { include: { pelanggan: { include: { pengguna: true } } } },
      petugas: { select: { nama: true } },
    },
    orderBy: { tanggal_kirim: "desc" },
    take: 150,
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Gudang & distribusi</p><h1>Pengiriman</h1></div>
        <a className="button secondary" href="/petugas">Kembali ke gudang</a>
      </header>
      {query.error && <p className="notice error" role="alert">Pengiriman tidak dapat dimulai atau status tidak sesuai tahap berikutnya.</p>}
      {query.dikirim && <p className="notice success" role="status">Pesanan dikirim dan stok fisik sudah dikurangi.</p>}

      <section aria-labelledby="judul-siap-kirim">
        <div className="page-heading"><div><p className="eyebrow">Siap diproses</p><h2 id="judul-siap-kirim">Pesanan siap dikirim</h2></div></div>
        {pesananSiap.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Pesanan siap dikirim">
            <table className="data-table">
              <caption>Hanya pesanan berstatus diproses yang dapat dikirim</caption>
              <thead><tr><th scope="col">Pesanan</th><th scope="col">Pelanggan & alamat</th><th scope="col">Isi pesanan</th><th scope="col">Kurir & resi</th></tr></thead>
              <tbody>{pesananSiap.map((item) => (
                <tr key={item.id_pesanan}>
                  <td data-label="Pesanan"><code>{item.id_pesanan}</code><br />{tanggal(item.tanggal_pesan)}</td>
                  <td data-label="Pelanggan & alamat">{item.pelanggan.pengguna.nama}<br />{item.alamat_kirim}</td>
                  <td data-label="Isi pesanan">{item.detail_pesanan.map((detail) => `${detail.varian_produk.produk.nama_produk} × ${detail.jumlah}`).join(", ")}</td>
                  <td data-label="Kurir & resi">
                    <form action={mulaiPengiriman} className="form-stack">
                      <input type="hidden" name="id_pesanan" value={item.id_pesanan} />
                      <label className="field"><span>Kurir</span><input name="kurir" minLength={2} maxLength={100} required /></label>
                      <label className="field"><span>Nomor resi</span><input name="no_resi" minLength={2} maxLength={100} required /></label>
                      <button className="button primary button-small" type="submit">Kirim pesanan</button>
                      <MemuatForm />
                    </form>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="empty-state card">Belum ada pesanan siap kirim.</p>}
      </section>

      <section aria-labelledby="judul-riwayat-kirim">
        <div className="page-heading"><div><p className="eyebrow">Lacak status internal</p><h2 id="judul-riwayat-kirim">Daftar pengiriman</h2></div></div>
        <FilterBar action="/petugas/pengiriman" query={query} placeholder="Resi, kurir, nama, atau email" filters={[{ name: "status", label: "Status pengiriman", options: pilihanStatus }]} />
        {pengiriman.length ? (
          <div className="table-region" tabIndex={0} role="region" aria-label="Daftar pengiriman">
            <table className="data-table">
              <caption>Status pengiriman maju satu arah; stok dikurangi saat pesanan mulai dikirim.</caption>
              <thead><tr><th scope="col">Pesanan & pelanggan</th><th scope="col">Kurir & resi</th><th scope="col">Status & waktu</th><th scope="col">Petugas</th><th scope="col">Aksi</th></tr></thead>
              <tbody>{pengiriman.map((item) => (
                <tr key={item.id_pengiriman}>
                  <td data-label="Pesanan & pelanggan"><code>{item.id_pesanan}</code><br />{item.pesanan.pelanggan.pengguna.nama}</td>
                  <td data-label="Kurir & resi">{item.kurir}<br /><strong>{item.no_resi}</strong></td>
                  <td data-label="Status & waktu"><StatusBadge value={item.status_kirim} /><br />Dikirim {tanggal(item.tanggal_kirim)}{item.tanggal_diterima ? <><br />Diterima {tanggal(item.tanggal_diterima)}</> : null}</td>
                  <td data-label="Petugas">{item.petugas.nama}</td>
                  <td data-label="Aksi">
                    {item.status_kirim === StatusKirim.dikirim && (
                      <form action={lanjutkanStatusKirim}>
                        <input type="hidden" name="id_pengiriman" value={item.id_pengiriman} />
                        <input type="hidden" name="status_selanjutnya" value="dalam_perjalanan" />
                        <button className="button secondary button-small" type="submit">Tandai dalam perjalanan</button>
                        <MemuatForm />
                      </form>
                    )}
                    {item.status_kirim === StatusKirim.dalam_perjalanan && (
                      <form action={lanjutkanStatusKirim}>
                        <input type="hidden" name="id_pengiriman" value={item.id_pengiriman} />
                        <input type="hidden" name="status_selanjutnya" value="diterima" />
                        <button className="button primary button-small" type="submit">Tandai diterima</button>
                        <MemuatForm />
                      </form>
                    )}
                    {item.status_kirim === StatusKirim.diterima && "Selesai"}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="empty-state card">Belum ada pengiriman yang sesuai.</p>}
      </section>
    </main>
  );
}
