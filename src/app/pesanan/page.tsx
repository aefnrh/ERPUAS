import Link from "next/link";
import { StatusPesanan } from "@prisma/client";
import { z } from "zod";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { tanggal, rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { requireCustomer } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const pilihanStatus = Object.values(StatusPesanan).map((nilai) => ({
  nilai,
  label: nilai.replaceAll("_", " "),
}));

export default async function PesananPelangganPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const status =
    Object.values(StatusPesanan).find((nilai) => nilai === query.status);
  const qId = z.string().uuid().safeParse(q);
  const pesanan = await prisma.pesanan.findMany({
    where: {
      id_pelanggan: pelanggan.id_pelanggan,
      ...(status ? { status_pesanan: status } : {}),
      ...(q
        ? {
            OR: [
              ...(qId.success ? [{ id_pesanan: qId.data }] : []),
              { detail_pesanan: { some: { varian_produk: { produk: { nama_produk: { contains: q, mode: "insensitive" } } } } } },
            ],
          }
        : {}),
    },
    orderBy: { tanggal_pesan: "desc" },
  });
  const pengiriman = await prisma.pengiriman.findMany({
    where: { id_pesanan: { in: pesanan.map((item) => item.id_pesanan) } },
  });
  const pengirimanByPesanan = new Map(
    pengiriman.map((item) => [item.id_pesanan, item]),
  );

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Akun pelanggan</p>
          <h1>Pesanan saya</h1>
        </div>
        <Link className="button primary" href="/">Belanja lagi</Link>
      </header>
      <FilterBar action="/pesanan" query={query} placeholder="Cari nomor pesanan atau produk" filters={[{ name: "status", label: "Status pesanan", options: pilihanStatus }]} />
      {pesanan.length ? (
        <div className="table-region" tabIndex={0} role="region" aria-label="Daftar pesanan saya">
          <table className="data-table">
            <caption>Riwayat pesanan Anda</caption>
            <thead>
              <tr><th scope="col">Tanggal</th><th scope="col">Nomor pesanan</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Pengiriman</th><th scope="col">Detail</th></tr>
            </thead>
            <tbody>
              {pesanan.map((item) => (
                <tr key={item.id_pesanan}>
                  <td data-label="Tanggal">{tanggal(item.tanggal_pesan)}</td>
                  <td data-label="Nomor pesanan">{item.id_pesanan.slice(0, 8).toUpperCase()}</td>
                  <td data-label="Total">{rupiah(item.total)}</td>
                  <td data-label="Status"><StatusBadge value={item.status_pesanan} /></td>
                  <td data-label="Pengiriman">
                    {pengirimanByPesanan.get(item.id_pesanan) ? (
                      <span>{pengirimanByPesanan.get(item.id_pesanan)?.kurir} · {pengirimanByPesanan.get(item.id_pesanan)?.no_resi} · <StatusBadge value={pengirimanByPesanan.get(item.id_pesanan)!.status_kirim} /></span>
                    ) : "Belum dikirim"}
                  </td>
                  <td data-label="Detail"><Link href={`/pesanan/${item.id_pesanan}`}>Lihat pesanan</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state card">Belum ada pesanan yang sesuai.</p>}
    </main>
  );
}
