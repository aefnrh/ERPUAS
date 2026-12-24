import Link from "next/link";
import {
  buatPesanan,
  hapusDariKeranjang,
  ubahJumlahKeranjang,
} from "@/app/actions/erp";
import { StatusBadge } from "@/components/status-badge";
import { requireCustomer } from "@/lib/permissions";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { MemuatForm } from "@/components/memuat-aksi";

const pesanError: Record<string, string> = {
  alamat: "Masukkan alamat pengiriman yang lengkap.",
  "keranjang-kosong": "Keranjang kosong. Pilih produk terlebih dahulu.",
  "stok-kurang": "Stok tidak cukup atau jumlah melebihi stok tersedia. Sesuaikan jumlah di keranjang lalu coba lagi.",
  "produk-nonaktif": "Ada produk yang sudah tidak aktif. Hapus dari keranjang sebelum memesan.",
  jumlah: "Jumlah harus bilangan bulat positif, maksimal 100.",
  "data-keranjang": "Item keranjang tidak ditemukan atau sudah berubah. Muat ulang halaman.",
};

export default async function KeranjangPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ditambahkan?: string }>;
}) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const items = await prisma.item_keranjang.findMany({
    where: { id_pelanggan: pelanggan.id_pelanggan },
    include: { varian_produk: { include: { produk: true } } },
    orderBy: { varian_produk: { produk: { nama_produk: "asc" } } },
  });
  const total = items.reduce(
    (sum, item) => sum + item.varian_produk.harga.toNumber() * item.jumlah,
    0,
  );

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Belanjaanmu</p>
          <h1>Keranjang</h1>
        </div>
        <Link className="button secondary" href="/">Lanjut belanja</Link>
      </header>
      {query.error && (
        <p className="notice error" role="alert">
          {pesanError[query.error] ?? "Permintaan tidak berhasil. Periksa kembali data."}
        </p>
      )}
      {query.ditambahkan && <p className="notice success" role="status">Produk ditambahkan ke keranjang.</p>}

      {items.length === 0 ? (
        <section className="card panel empty-state">
          <h2>Keranjangmu masih kosong</h2>
          <p>Temukan tumbler yang cocok untuk menemani harimu.</p>
          <Link className="button primary" href="/">Lihat katalog</Link>
        </section>
      ) : (
        <div className="split-layout">
          <section className="card panel" aria-labelledby="judul-item">
            <h2 id="judul-item">Barang pilihan</h2>
            <div className="table-region" tabIndex={0} role="region" aria-label="Daftar barang di keranjang">
              <table className="data-table">
                <caption>Isi keranjang; stok belum dipesan sampai pesanan dibuat.</caption>
                <thead>
                  <tr><th scope="col">Produk</th><th scope="col">Harga</th><th scope="col">Jumlah</th><th scope="col">Subtotal</th><th scope="col">Aksi</th></tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const tersedia = item.varian_produk.stok_fisik - item.varian_produk.stok_dipesan;
                    return (
                      <tr key={item.id_varian}>
                        <td data-label="Produk">
                          <strong>{item.varian_produk.produk.nama_produk}</strong>
                          <div className="product-meta">
                            <span className="pill">{item.varian_produk.ukuran}</span>
                            <span className="pill">{item.varian_produk.warna}</span>
                          </div>
                          {!item.varian_produk.produk.aktif && <StatusBadge value="dibatalkan" />}
                          {item.jumlah > tersedia && (
                            <span className="status error">Jumlah melebihi stok tersedia ({tersedia})</span>
                          )}
                          {tersedia <= item.varian_produk.stok_minimum && (
                            <span className="status warning">Stok tersedia {tersedia}</span>
                          )}
                        </td>
                        <td data-label="Harga">{rupiah(item.varian_produk.harga)}</td>
                        <td data-label="Jumlah">
                          <form action={ubahJumlahKeranjang} className="inline-actions">
                            <input type="hidden" name="id_varian" value={item.id_varian} />
                            <label className="field">
                              <span>Jumlah untuk {item.varian_produk.produk.nama_produk}</span>
                              <input type="number" name="jumlah" min={1} max={Math.min(tersedia, 100)} defaultValue={item.jumlah} required />
                            </label>
                            <button className="button secondary button-small" type="submit">Ubah</button>
                            <MemuatForm />
                          </form>
                        </td>
                        <td data-label="Subtotal">{rupiah(item.varian_produk.harga.toNumber() * item.jumlah)}</td>
                        <td data-label="Aksi">
                          <form action={hapusDariKeranjang}>
                            <input type="hidden" name="id_varian" value={item.id_varian} />
                            <button className="button danger button-small" type="submit">Hapus</button>
                            <MemuatForm />
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card panel" aria-labelledby="judul-checkout">
            <p className="eyebrow">Langkah berikutnya</p>
            <h2 id="judul-checkout">Buat pesanan</h2>
            <p className="muted">Stok akan dipesan setelah pesanan berhasil dibuat. Batas pembayaran adalah 24 jam.</p>
            <form action={buatPesanan} className="form-stack">
              <label className="field">
                <span>Alamat pengiriman</span>
                <textarea name="alamat_kirim" autoComplete="street-address" rows={4} minLength={8} maxLength={2000} defaultValue={pelanggan.alamat} required />
              </label>
              <div className="total-line"><span>Total saat ini</span><strong>{rupiah(total)}</strong></div>
              <button className="button primary wide" type="submit">Buat pesanan</button>
              <MemuatForm />
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
