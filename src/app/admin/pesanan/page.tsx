import { Peran, StatusBayar, StatusPesanan } from "@prisma/client";
import { batalkanPesananAdmin } from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { tanggal, rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { MemuatForm } from "@/components/memuat-aksi";

const pilihan = Object.values(StatusPesanan).map((nilai) => ({
  nilai,
  label: nilai.replaceAll("_", " "),
}));

export default async function AdminPesananPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; error?: string; dibatalkan?: string }>;
}) {
  await requireRole(Peran.admin);
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const qId = z.string().uuid().safeParse(q);
  const status = Object.values(StatusPesanan).find((nilai) => nilai === query.status);
  const pesanan = await prisma.pesanan.findMany({
    where: {
      ...(status ? { status_pesanan: status } : {}),
      ...(q
        ? {
            OR: [
              ...(qId.success ? [{ id_pesanan: qId.data }] : []),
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
      pengiriman: true,
      pembayaran: { select: { status_bayar: true } },
    },
    orderBy: { tanggal_pesan: "desc" },
    take: 100,
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Operasional</p><h1>Kelola pesanan</h1></div>
        <a className="button secondary" href="/admin">Kembali ke operasional</a>
      </header>
      {query.error && (
        <p className="notice error" role="alert">
          {query.error === "pesanan-sudah-dibayar"
            ? "Pesanan tidak dapat dibatalkan di aplikasi karena pembayarannya sudah disahkan; pengembalian dana belum tersedia."
            : query.error === "midtrans-tidak-dapat-dibatalkan"
              ? "Midtrans belum dapat membatalkan transaksi aktif. Pesanan tidak dibatalkan; periksa status transaksi di dashboard Midtrans."
            : "Pesanan tidak bisa dibatalkan atau telah berubah. Periksa kembali statusnya."}
        </p>
      )}
      {query.dibatalkan && <p className="notice success" role="status">Pesanan dibatalkan dan reservasi stok dilepas.</p>}
      <FilterBar action="/admin/pesanan" query={query} placeholder="Nama, email, produk, atau ID pesanan" filters={[{ name: "status", label: "Status pesanan", options: pilihan }]} />
      {pesanan.length ? (
        <div className="table-region" tabIndex={0} role="region" aria-label="Daftar pesanan">
          <table className="data-table">
            <caption>Pesanan terbaru, maksimal 100 hasil; pesanan kedaluwarsa dilepas stoknya saat halaman diakses.</caption>
            <thead><tr><th scope="col">Pesanan</th><th scope="col">Pelanggan</th><th scope="col">Total</th><th scope="col">Status & tenggat</th><th scope="col">Barang</th><th scope="col">Aksi</th></tr></thead>
            <tbody>
              {pesanan.map((item) => (
                <tr key={item.id_pesanan}>
                  <td data-label="Pesanan">{tanggal(item.tanggal_pesan)}<br /><code>{item.id_pesanan}</code></td>
                  <td data-label="Pelanggan">{item.pelanggan.pengguna.nama}<br /><span className="muted">{item.pelanggan.pengguna.email}</span></td>
                  <td data-label="Total">{rupiah(item.total)}</td>
                  <td data-label="Status & tenggat"><StatusBadge value={item.status_pesanan} /><br /><span className="muted">{tanggal(item.batas_bayar)}</span></td>
                  <td data-label="Barang">{item.detail_pesanan.map((detail) => `${detail.varian_produk.produk.nama_produk} × ${detail.jumlah}`).join(", ")}</td>
                  <td data-label="Aksi">
                    {item.pembayaran.some((pembayaran) => pembayaran.status_bayar === StatusBayar.sah) ? (
                      <span className="muted">Pembayaran sah; pengembalian dana belum didukung</span>
                    ) : !item.pengiriman &&
                      item.status_pesanan !== StatusPesanan.selesai &&
                      item.status_pesanan !== StatusPesanan.dibatalkan && (
                        <form action={batalkanPesananAdmin}>
                          <input type="hidden" name="id_pesanan" value={item.id_pesanan} />
                          <button className="button danger button-small" type="submit" data-konfirmasi="Batalkan pesanan ini? Tindakan ini tidak bisa diurungkan.">Batalkan</button>
                          {item.pembayaran.some((pembayaran) => pembayaran.status_bayar === StatusBayar.menunggu) && (
                            <small className="muted">Pembayaran yang menunggu akan dihentikan sesuai metodenya.</small>
                          )}
                          <MemuatForm />
                        </form>
                      )}
                    {item.pengiriman && <span className="muted">Sudah dikirim</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state card">Tidak ada pesanan sesuai filter.</p>}
    </main>
  );
}
