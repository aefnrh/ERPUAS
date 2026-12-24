import Link from "next/link";
import { Peran, StatusBayar, StatusPesanan } from "@prisma/client";
import { requireRole } from "@/lib/permissions";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

const navigasi = [
  { href: "/admin/produk", judul: "Produk & varian", deskripsi: "Kelola katalog, harga, ukuran, warna, dan status produk." },
  { href: "/admin/pelanggan", judul: "Pelanggan", deskripsi: "Cari pelanggan dan perbarui kontak atau alamat." },
  { href: "/admin/pesanan", judul: "Pesanan", deskripsi: "Tinjau dan batalkan pesanan sebelum dikirim." },
  { href: "/admin/pembayaran", judul: "Pembayaran", deskripsi: "Periksa bukti transfer dan verifikasi pembayaran." },
  { href: "/admin/akun", judul: "Akun staf", deskripsi: "Atur akun admin, petugas, dan pemilik." },
  { href: "/admin/mutasi", judul: "Mutasi stok", deskripsi: "Cari riwayat perubahan stok fisik." },
];

export default async function AdminPage() {
  await requireRole(Peran.admin);
  await batalkanPesananKedaluwarsa();
  const [pesananMenunggu, pembayaranMenunggu, produkAktif, stok, pendapatan] =
    await Promise.all([
      prisma.pesanan.count({
        where: {
          status_pesanan: {
            in: [StatusPesanan.menunggu_pembayaran, StatusPesanan.menunggu_verifikasi],
          },
        },
      }),
      prisma.pembayaran.count({ where: { status_bayar: StatusBayar.menunggu } }),
      prisma.produk.count({ where: { aktif: true } }),
      prisma.varian_produk.findMany({
        select: {
          stok_fisik: true,
          stok_dipesan: true,
          stok_minimum: true,
        },
      }),
      prisma.pembayaran.aggregate({
        where: { status_bayar: StatusBayar.sah },
        _sum: { jumlah_bayar: true },
      }),
    ]);
  const stokRendah = stok.filter(
    (varian) => varian.stok_fisik - varian.stok_dipesan <= varian.stok_minimum,
  ).length;

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Ruang kerja admin</p>
          <h1>Operasional Gluglu</h1>
        </div>
      </header>
      <div className="stat-grid">
        <article className="stat-card"><span className="muted">Pesanan aktif</span><strong>{pesananMenunggu}</strong></article>
        <article className="stat-card"><span className="muted">Pembayaran perlu tinjau</span><strong>{pembayaranMenunggu}</strong></article>
        <article className="stat-card"><span className="muted">Produk aktif</span><strong>{produkAktif}</strong></article>
        <article className="stat-card"><span className="muted">Pendapatan terverifikasi</span><strong>{rupiah(pendapatan._sum.jumlah_bayar ?? 0)}</strong></article>
      </div>
      <section aria-labelledby="judul-menu-admin">
        <p className="eyebrow">Menu administrator</p>
        <h2 id="judul-menu-admin">Kelola toko dan pesanan</h2>
        <div className="dashboard-grid">
          {navigasi.map((item) => (
            <Link className="card panel" href={item.href} key={item.href} style={{ textDecoration: "none" }}>
              <h3>{item.judul}</h3>
              <p className="muted">{item.deskripsi}</p>
            </Link>
          ))}
        </div>
        {stokRendah > 0 && <p className="notice error" role="status">{stokRendah} varian memiliki stok tersedia di bawah atau sama dengan stok minimum.</p>}
      </section>
    </main>
  );
}
