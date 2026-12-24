import { MetodePembayaran, Peran, StatusBayar } from "@prisma/client";
import { verifikasiPembayaran } from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { tanggal, rupiah } from "@/lib/format";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { z } from "zod";
import { MemuatForm } from "@/components/memuat-aksi";

const pilihan = Object.values(StatusBayar).map((nilai) => ({
  nilai,
  label: nilai,
}));

export default async function AdminPembayaranPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; error?: string; terverifikasi?: string }>;
}) {
  await requireRole(Peran.admin);
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const qId = z.string().uuid().safeParse(q);
  const status = Object.values(StatusBayar).find((nilai) => nilai === query.status);
  await batalkanPesananKedaluwarsa();
  const pembayaran = await prisma.pembayaran.findMany({
    where: {
      ...(status ? { status_bayar: status } : {}),
      ...(q
        ? {
            OR: [
              ...(qId.success ? [{ id_pesanan: qId.data }] : []),
              { pesanan: { pelanggan: { pengguna: { nama: { contains: q, mode: "insensitive" } } } } },
              { pesanan: { pelanggan: { pengguna: { email: { contains: q, mode: "insensitive" } } } } },
            ],
          }
        : {}),
    },
    include: {
      pesanan: { include: { pelanggan: { include: { pengguna: true } } } },
      verifikator: { select: { nama: true } },
    },
    orderBy: { tanggal_bayar: "desc" },
    take: 100,
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Riwayat dan verifikasi pembayaran</p><h1>Pembayaran</h1></div>
        <a className="button secondary" href="/admin">Kembali ke operasional</a>
      </header>
      {query.error && <p className="notice error" role="alert">Pembayaran sudah diproses atau status pesanan berubah.</p>}
      {query.terverifikasi && <p className="notice success" role="status">Keputusan pembayaran tersimpan.</p>}
      <FilterBar action="/admin/pembayaran" query={query} placeholder="Nama, email, atau ID pesanan" filters={[{ name: "status", label: "Status pembayaran", options: pilihan }]} />
      {pembayaran.length ? (
        <div className="table-region" tabIndex={0} role="region" aria-label="Daftar pembayaran">
          <table className="data-table">
            <caption>Riwayat pembayaran dan keputusan verifikasi</caption>
            <thead><tr><th scope="col">Pelanggan & pesanan</th><th scope="col">Jumlah</th><th scope="col">Bukti & status</th><th scope="col">Waktu</th><th scope="col">Keputusan admin</th></tr></thead>
            <tbody>
              {pembayaran.map((item) => (
                <tr key={item.id_pembayaran}>
                  <td data-label="Pelanggan & pesanan">{item.pesanan.pelanggan.pengguna.nama}<br />{item.pesanan.pelanggan.pengguna.email}<br /><code>{item.id_pesanan}</code></td>
                  <td data-label="Jumlah">{rupiah(item.jumlah_bayar)}</td>
                  <td data-label="Bukti & status">
                    {item.metode_pembayaran === MetodePembayaran.transfer_manual ? (
                      <a href={`/api/pembayaran/${item.id_pembayaran}/bukti`} target="_blank" rel="noreferrer">Buka bukti privat</a>
                    ) : (
                      <span>Midtrans{item.midtrans_status ? ` · ${item.midtrans_status}` : ""}</span>
                    )}
                    <br /><StatusBadge value={item.status_bayar} />{item.catatan && <p>{item.catatan}</p>}
                  </td>
                  <td data-label="Waktu">{tanggal(item.tanggal_bayar)}{item.tanggal_verifikasi && <p className="muted">Verifikasi: {tanggal(item.tanggal_verifikasi)}{item.verifikator ? ` · ${item.verifikator.nama}` : ""}</p>}</td>
                  <td data-label="Keputusan admin">
                    {item.metode_pembayaran === MetodePembayaran.transfer_manual && item.status_bayar === StatusBayar.menunggu ? (
                      <form action={verifikasiPembayaran} className="form-stack">
                        <input type="hidden" name="id_pembayaran" value={item.id_pembayaran} />
                        <label className="field"><span>Catatan (opsional)</span><textarea name="catatan" rows={2} maxLength={1000} /></label>
                        <div className="inline-actions">
                          <button className="button primary button-small" type="submit" name="keputusan" value="sah">Sahkan</button>
                          <button className="button danger button-small" type="submit" name="keputusan" value="ditolak" data-konfirmasi="Tolak pembayaran ini?">Tolak</button>
                        </div>
                        <MemuatForm />
                      </form>
                    ) : "Sudah diverifikasi"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state card">Tidak ada pembayaran yang cocok.</p>}
    </main>
  );
}
